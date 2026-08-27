// HUD 更新
const NMS = window.NMS = window.NMS || {};

const $ = (id) => document.getElementById(id);

let _objectiveIdx = -1;
const OBJECTIVES = [
  '探索这颗行星，采集矿物资源',
  '采集 5 单位矿物',
  '打开合成面板（C）制作材料',
  '用「燃料单元」进行星际跃迁（M）',
  '自由探索宇宙吧 —— 采集、建造、跃迁',
];

NMS.updateHUD = function (G) {
  const s = G.state;
  $('bar-shield').style.width = Math.max(0, s.shield) + '%';
  $('bar-fuel').style.width = Math.max(0, s.fuel) + '%';
  $('bar-fuelcell').style.width = Math.min(100, s.get('fuel') * 20) + '%';
  $('planet-name').textContent = G.planetName || '?????';
  $('planet-env').textContent = (G.planet.biome.name || '') + ' · SEED ' + G.planet.seed.toString(16).toUpperCase();
  $('coords-box').textContent = 'X ' + (G.player.pos.x | 0) + '  Y ' + (G.player.pos.y | 0) + '  Z ' + (G.player.pos.z | 0)
    + '   跃迁 x' + s.stats.warps + ' · 采集 x' + s.stats.collected;

  // 资源条
  const row = $('resource-row');
  const show = NMS.allItemIds().filter(id => s.get(id) > 0 && id !== 'fuel');
  const ids = show.join(',');
  if (ids !== NMS._chipIds) {
    NMS._chipIds = ids;
    row.innerHTML = '';
    for (const id of show) {
      const chip = document.createElement('div');
      chip.className = 'res-chip';
      chip.id = 'chip-' + id;
      const ico = document.createElement('div');
      ico.className = 'res-ico';
      ico.style.background = NMS.itemColor(id);
      const n = document.createElement('span');
      chip.append(ico, n);
      row.append(chip);
    }
  }
  for (const id of show) {
    const chip = $('chip-' + id);
    if (chip) chip.lastChild.textContent = '×' + s.get(id);
  }

  // 燃料单元芯片
  const fuelChip = $('chip-fuel');
  if (s.get('fuel') > 0 && !fuelChip) {
    const chip = document.createElement('div');
    chip.className = 'res-chip';
    chip.id = 'chip-fuel';
    const ico = document.createElement('div');
    ico.className = 'res-ico';
    ico.style.background = NMS.itemColor('fuel');
    const n = document.createElement('span');
    n.textContent = '×' + s.get('fuel');
    chip.append(ico, n);
    row.prepend(chip);
    NMS._chipIds = (ids ? ids + ',' : '') + 'fuel';
  } else if (fuelChip) {
    fuelChip.style.display = s.get('fuel') > 0 ? '' : 'none';
    fuelChip.lastChild.textContent = '×' + s.get('fuel');
  }

  // 目标
  let idx = 0;
  if (s.stats.collected >= 5) idx = 2;
  if (s.stats.crafted >= 1) idx = 3;
  if (s.stats.warps >= 1) idx = 4;
  if (idx !== _objectiveIdx) {
    _objectiveIdx = idx;
    $('objective-text').textContent = OBJECTIVES[idx];
  }
};

NMS.toast = function (msg) {
  const box = $('toast-box');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  box.append(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 420);
  }, 2200);
};

NMS._toastFn = NMS.toast;

NMS.setHint = function (key, text) {
  const box = $('hint-box');
  if (!text) { box.classList.add('hidden'); box._last = null; return; }
  const content = key ? '<span class="key">' + key + '</span>' + text : text;
  if (box._last === content) return;
  box._last = content;
  box.classList.remove('hidden');
  box.innerHTML = content;
};

NMS.updateWarpProgress = function (p) {
  NMS.setHint('⚡', '跃迁充能中... ' + Math.floor(p * 100) + '%');
};
