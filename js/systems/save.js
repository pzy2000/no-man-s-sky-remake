// 存档
const NMS = window.NMS = window.NMS || {};

NMS.saveGame = function (G) {
  const data = {
    v: 1,
    seed: G.seed,
    planetName: G.planetName,
    player: { pos: G.player.pos.toArray(), yaw: G.player.yaw, pitch: G.player.pitch },
    state: G.state.serialize(),
    bases: G.baseSystem.serialize(),
    stars: G.stars.map(s => s.seed),
    time: Date.now(),
  };
  try {
    localStorage.setItem(NMS.CFG.SAVE_KEY, JSON.stringify(data));
    return true;
  } catch (e) { return false; }
};

NMS.loadGame = function () {
  try {
    const raw = localStorage.getItem(NMS.CFG.SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
};

NMS.clearSave = function () {
  try { localStorage.removeItem(NMS.CFG.SAVE_KEY); } catch (e) { /* ignore */ }
};

NMS.hasSave = function () { return !!NMS.loadGame(); };
