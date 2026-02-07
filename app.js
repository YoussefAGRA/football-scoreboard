// ====== Storage ======
const KEY = "fifa_ligue_v1";
const loadState = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || { players: [], matches: [] };
  } catch {
    return { players: [], matches: [] };
  }
};
const saveState = (state) => localStorage.setItem(KEY, JSON.stringify(state));

// ====== State ======
let state = loadState();

// ====== DOM ======
const playerName = document.getElementById("playerName");
const addPlayerBtn = document.getElementById("addPlayerBtn");
const clearPlayersBtn = document.getElementById("clearPlayersBtn");
const resetAllBtn = document.getElementById("resetAllBtn");

const playersList = document.getElementById("playersList");
const p1Select = document.getElementById("p1Select");
const p2Select = document.getElementById("p2Select");
const s1 = document.getElementById("s1");
const s2 = document.getElementById("s2");
const addMatchBtn = document.getElementById("addMatchBtn");
const msg = document.getElementById("msg");

const standingsBody = document.getElementById("standingsBody");
const matchesBody = document.getElementById("matchesBody");
const clearMatchesBtn = document.getElementById("clearMatchesBtn");
const exportJsonBtn = document.getElementById("exportJsonBtn");
const hideEmptyPlayers = document.getElementById("hideEmptyPlayers");

// ====== Helpers ======
const nowLabel = () => new Date().toLocaleString();

function toast(text, ok = true) {
  msg.textContent = text;
  msg.style.color = ok ? "var(--ok)" : "var(--danger)";
  setTimeout(() => {
    if (msg.textContent === text) {
      msg.textContent = "";
      msg.style.color = "var(--muted)";
    }
  }, 2200);
}

function normalizeName(name) {
  return name.trim().replace(/\s+/g, " ");
}

function unique(arr) {
  return [...new Set(arr)];
}

// ====== Players UI ======
function renderPlayers() {
  playersList.innerHTML = "";
  state.players.forEach((p) => {
    const li = document.createElement("li");

    const left = document.createElement("div");
    left.innerHTML = `<strong>${p}</strong>`;

    const right = document.createElement("div");
    right.className = "row gap";
    const del = document.createElement("button");
    del.className = "secondary";
    del.textContent = "Supprimer";
    del.onclick = () => {
      // remove player + matches involving him
      state.players = state.players.filter(x => x !== p);
      state.matches = state.matches.filter(m => m.p1 !== p && m.p2 !== p);
      saveState(state);
      renderAll();
      toast(`Joueur "${p}" supprimé.`, true);
    };

    right.appendChild(del);
    li.appendChild(left);
    li.appendChild(right);
    playersList.appendChild(li);
  });

  clearPlayersBtn.disabled = state.players.length === 0;
}

function renderSelects() {
  const opts = state.players.map(p => `<option value="${p}">${p}</option>`).join("");
  p1Select.innerHTML = `<option value="">-- Choisir --</option>${opts}`;
  p2Select.innerHTML = `<option value="">-- Choisir --</option>${opts}`;
  addMatchBtn.disabled = state.players.length < 2;
}

// ====== Standings compute ======
function computeStandings() {
  const stats = {};
  state.players.forEach(p => {
    stats[p] = { joueur: p, MJ: 0, V: 0, N: 0, D: 0, BP: 0, BC: 0, Diff: 0, Pts: 0 };
  });

  for (const m of state.matches) {
    const { p1, p2, s1, s2 } = m;
    if (!stats[p1] || !stats[p2]) continue;

    stats[p1].MJ += 1;
    stats[p2].MJ += 1;

    stats[p1].BP += s1; stats[p1].BC += s2;
    stats[p2].BP += s2; stats[p2].BC += s1;

    if (s1 > s2) { stats[p1].V += 1; stats[p2].D += 1; stats[p1].Pts += 3; }
    else if (s1 < s2) { stats[p2].V += 1; stats[p1].D += 1; stats[p2].Pts += 3; }
    else { stats[p1].N += 1; stats[p2].N += 1; stats[p1].Pts += 1; stats[p2].Pts += 1; }
  }

  const arr = Object.values(stats).map(o => ({...o, Diff: o.BP - o.BC}));

  // Sort: Pts desc, Diff desc, BP desc, name asc
  arr.sort((a,b) =>
    b.Pts - a.Pts ||
    b.Diff - a.Diff ||
    b.BP - a.BP ||
    a.joueur.localeCompare(b.joueur, "fr")
  );

  return arr;
}

function renderStandings() {
  const standings = computeStandings();
  standingsBody.innerHTML = "";

  const hide = hideEmptyPlayers.checked;

  let rank = 0;
  for (const row of standings) {
    if (hide && row.MJ === 0) continue;
    rank += 1;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td class="rank">${rank}</td>
      <td><strong>${row.joueur}</strong></td>
      <td>${row.MJ}</td>
      <td>${row.V}</td>
      <td>${row.N}</td>
      <td>${row.D}</td>
      <td>${row.BP}</td>
      <td>${row.BC}</td>
      <td class="${row.Diff >= 0 ? "good" : "bad"}">${row.Diff}</td>
      <td><strong>${row.Pts}</strong></td>
    `;
    standingsBody.appendChild(tr);
  }

  if (rank === 0) {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td colspan="10" class="muted">Aucun match saisi pour le moment.</td>`;
    standingsBody.appendChild(tr);
  }
}

// ====== Matches UI ======
function renderMatches() {
  matchesBody.innerHTML = "";

  if (state.matches.length === 0) {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td colspan="5" class="muted">Aucun match.</td>`;
    matchesBody.appendChild(tr);
    clearMatchesBtn.disabled = true;
    return;
  }
  clearMatchesBtn.disabled = false;

  state.matches.forEach((m, idx) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${m.date}</td>
      <td><strong>${m.p1}</strong></td>
      <td>${m.s1} - ${m.s2}</td>
      <td><strong>${m.p2}</strong></td>
      <td>
        <button class="secondary" data-edit="${idx}">Modifier</button>
        <button class="danger" data-del="${idx}">Supprimer</button>
      </td>
    `;
    matchesBody.appendChild(tr);
  });

  // actions
  matchesBody.querySelectorAll("[data-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.del);
      state.matches.splice(idx, 1);
      saveState(state);
      renderAll();
      toast("Match supprimé.", true);
    });
  });

  matchesBody.querySelectorAll("[data-edit]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.edit);
      const m = state.matches[idx];
      // Load in form
      p1Select.value = m.p1;
      p2Select.value = m.p2;
      s1.value = m.s1;
      s2.value = m.s2;

      // Replace add behavior temporarily
      addMatchBtn.textContent = "Mettre à jour le match";
      addMatchBtn.onclick = () => {
        const p1 = p1Select.value;
        const p2 = p2Select.value;
        const sc1 = Number(s1.value);
        const sc2 = Number(s2.value);

        if (!p1 || !p2) return toast("Choisis 2 joueurs.", false);
        if (p1 === p2) return toast("Les deux joueurs doivent être différents.", false);
        if (!Number.isInteger(sc1) || sc1 < 0 || !Number.isInteger(sc2) || sc2 < 0) {
          return toast("Scores invalides.", false);
        }

        state.matches[idx] = { ...m, p1, p2, s1: sc1, s2: sc2 };
        saveState(state);
        // restore
        addMatchBtn.textContent = "Enregistrer le match";
        wireAddMatchButton();
        renderAll();
        toast("Match mis à jour.", true);
      };

      toast("Mode modification activé.", true);
    });
  });
}

function wireAddMatchButton() {
  addMatchBtn.onclick = () => {
    const p1 = p1Select.value;
    const p2 = p2Select.value;
    const sc1 = Number(s1.value);
    const sc2 = Number(s2.value);

    if (state.players.length < 2) return toast("Ajoute au moins 2 joueurs.", false);
    if (!p1 || !p2) return toast("Choisis 2 joueurs.", false);
    if (p1 === p2) return toast("Les deux joueurs doivent être différents.", false);
    if (!Number.isInteger(sc1) || sc1 < 0 || !Number.isInteger(sc2) || sc2 < 0) {
      return toast("Scores invalides.", false);
    }

    state.matches.unshift({ date: nowLabel(), p1, p2, s1: sc1, s2: sc2 });
    saveState(state);
    renderAll();
    toast("Match enregistré.", true);
  };
}

// ====== Events ======
addPlayerBtn.addEventListener("click", () => {
  const name = normalizeName(playerName.value);
  if (!name) return toast("Entre un nom.", false);

  // prevent duplicates (case-insensitive)
  const exists = state.players.some(p => p.toLowerCase() === name.toLowerCase());
  if (exists) return toast("Ce joueur existe déjà.", false);

  state.players.push(name);
  state.players = unique(state.players);
  saveState(state);

  playerName.value = "";
  renderAll();
  toast(`Joueur "${name}" ajouté.`, true);
});

playerName.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addPlayerBtn.click();
});

clearPlayersBtn.addEventListener("click", () => {
  if (!confirm("Supprimer tous les joueurs ? (les matchs seront aussi supprimés)")) return;
  state.players = [];
  state.matches = [];
  saveState(state);
  renderAll();
  toast("Joueurs supprimés.", true);
});

clearMatchesBtn.addEventListener("click", () => {
  if (!confirm("Supprimer tous les matchs ?")) return;
  state.matches = [];
  saveState(state);
  renderAll();
  toast("Matchs supprimés.", true);
});

resetAllBtn.addEventListener("click", () => {
  if (!confirm("Réinitialiser TOUT (joueurs + matchs) ?")) return;
  localStorage.removeItem(KEY);
  state = { players: [], matches: [] };
  renderAll();
  toast("Réinitialisation terminée.", true);
});

hideEmptyPlayers.addEventListener("change", renderStandings);

exportJsonBtn.addEventListener("click", () => {
  const data = {
    exportedAt: new Date().toISOString(),
    ...state
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "tournoi_fifa_ligue.json";
  a.click();
  URL.revokeObjectURL(url);
});

// ====== Render all ======
function renderAll() {
  renderPlayers();
  renderSelects();
  renderStandings();
  renderMatches();
  wireAddMatchButton();
}
renderAll();
