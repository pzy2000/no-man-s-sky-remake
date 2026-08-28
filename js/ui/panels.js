// 面板 UI：背包 / 合成 / 跃迁 / 基地
var NMS = window.NMS = window.NMS || {};

NMS._panel = (function () {
  const $ = (id) => document.getElementById(id);
  let openPanel = null;
  const ALL = ['inv-panel', 'travel-panel', 'base-panel'];

  function show(id) {
    ALL.forEach(pid => $(pid).classList.add('hidden'));
    $(id).classList.remove('hidden');
    openPanel = id;
  }

  function close(force) {
    if (!force && !openPanel) return;
    ALL.forEach(id => $(id).classList.add('hidden'));
    openPanel = null;
    if (window.__G) {
      window.__G.baseModeActive = false;
      window.__G.baseSystem.removeGhost();
    }
  }

  function renderInventory() {
    const grid = $('inv-grid');
    grid.innerHTML = '';
    const G = window.__G;
    const entries = NMS.allItemIds().map(id => [id, G.state.get(id)]).filter(e => e[1] > 0);
    if (!entries.length) {
      grid.innerHTML = '<div class="inv-empty-hint">背包空空如也 —— 走向矿物晶体按 E 采集</div>';
      return;
    }
    for (const [id, n] of entries) {
      const it = document.createElement('div');
      it.className = 'inv-item';
      const ico = document.createElement('div');
      ico.className = 'inv-ico';
      ico.style.background = NMS.itemColor(id);
      const name = document.createElement('div');
      name.className = 'inv-name';
      name.textContent = NMS.itemName(id);
      const cnt = document.createElement('div');
      cnt.className = 'inv-count';
      cnt.textContent = '×' + n;
      it.append(ico, name, cnt);
      grid.append(it);
    }
  }

  function renderCrafting() {
    const list = $('craft-list');
    list.innerHTML = '';
    const G = window.__G;
    for (const r of NMS.RECIPES) {
      const done = r.id === 'thruster_up' && G.state.thrusterUpgraded;
      const ok = !done && NMS.canCraft(r, G.state);
      const it = document.createElement('div');
      it.className = 'craft-item';
      const icons = document.createElement('div');
      icons.className = 'craft-ico';
      icons.style.background = NMS.itemColor(r.result.item);
      const info = document.createElement('div');
      info.className = 'craft-info';
      const costs = Object.entries(r.costs).map(([id, n]) => {
        const lack = G.state.get(id) < n;
        return '<span class="' + (lack ? 'lack' : '') + '">' + NMS.itemName(id) + (lack ? ' 缺' : '') + ' ' + n + '</span>';
      }).join(' ');
      info.innerHTML = '<div class="craft-name">' + r.name + (done ? '（已完成）' : '') + '</div><div class="craft-costs">' + costs + '</div>';
      const btn = document.createElement('button');
      btn.className = 'craft-btn';
      btn.textContent = done ? '已改装' : '合成';
      btn.disabled = !ok;
      btn.onclick = () => {
        if (!G.state.pay(r.costs)) { NMS.toast('资源不足'); return; }
        NMS.applyCraftResult(r.result, G.state);
        NMS.Sfx.craft();
        NMS.toast('已合成：' + r.name);
        renderCrafting();
      };
      it.append(icons, info, btn);
      list.append(it);
    }
  }

  function renderTravel() {
    const G = window.__G;
    const list = $('travel-list');
    const info = $('travel-info');
    list.innerHTML = '';
    info.textContent = '选择目标行星进行跃迁（消耗燃料单元 ×' + NMS.CFG.WARP_FUEL_COST + '）';
    for (const star of G.stars) {
      const isCurrent = star.name === G.planetName;
      const it = document.createElement('div');
      it.className = 'travel-item' + (isCurrent ? ' current' : '');
      const hue = star.seed % 360;
      it.innerHTML =
        '<div class="travel-dot" style="color:hsl(' + hue + ' 70% 60%); background:hsl(' + hue + ' 70% 55%);"></div>' +
        '<div class="travel-info-block">' +
        '<div class="travel-name">' + star.name + (isCurrent ? '<span class="dim">（当前所在）</span>' : '') + '</div>' +
        '<div class="travel-env">' + star.biome.name + '</div>' +
        '<div class="travel-coord">SEED 0x' + star.seed.toString(16).toUpperCase() + '</div></div>';
      if (!isCurrent) {
        it.onclick = () => {
          if (G.travel.warping) return;
          if (G.state.get('fuel') < NMS.CFG.WARP_FUEL_COST) {
            NMS.Sfx.error();
            NMS.toast('燃料单元不足（' + G.state.get('fuel') + '/' + NMS.CFG.WARP_FUEL_COST + '）—— 采集钴矿石+硅晶合成');
            info.innerHTML = '<span class="warn">燃料单元不足！</span> 采集 钴矿石 和 硅晶，在合成面板制作燃料单元';
            return;
          }
          NMS.Sfx.click();
          close(true);
          NMS.toast('跃迁充能开始...');
          NMS.Sfx.warp();
          G.travel.start(star, () => G._onWarpDone(star));
        };
      }
      list.append(it);
    }
  }

  function renderBase() {
    const G = window.__G;
    const list = $('base-list');
    list.innerHTML = '';
    for (const b of NMS.BASE_ITEMS) {
      const ok = G.state.canAfford(b.cost);
      const it = document.createElement('div');
      it.className = 'base-item';
      const icon = b.id === 'light' ? '☀' : b.id === 'storage' ? '▣' : '⌂';
      const costs = Object.entries(b.cost).map(([id, n]) => {
        const lack = G.state.get(id) < n;
        return '<span class="' + (lack ? 'lack' : '') + '">' + NMS.itemName(id) + '×' + n + '</span>';
      }).join(' ');
      it.innerHTML = '<div class="base-ico">' + icon + '</div>' +
        '<div style="flex:1"><div class="base-name">' + b.name + '</div><div class="base-cost">' + costs + '</div></div>' +
        '<button class="craft-btn" ' + (ok ? '' : 'disabled') + '>建造</button>';
      const btn = it.querySelector('button');
      btn.onclick = () => {
        if (!ok) return;
        NMS.Sfx.click();
        close(true);
        G.baseSystem.enterBuildMode(b.id);
        G.baseModeActive = true;
        NMS.toast('指向地面，按 E 放置');
      };
      list.append(it);
    }
  }

  return {
    panelOpen: () => openPanel,

    close(force) { close(force); },

    toggleInventory(tab) {
      if (openPanel === 'inv-panel') { this.close(true); return; }
      const useCraft = tab === 'crafting';
      document.querySelectorAll('#inv-panel .tab').forEach(t => t.classList.toggle('active', t.dataset.tab === (useCraft ? 'crafting' : 'inventory')));
      $('tab-inventory').classList.toggle('hidden', useCraft);
      $('tab-crafting').classList.toggle('hidden', !useCraft);
      if (useCraft) renderCrafting(); else renderInventory();
      show('inv-panel');
    },

    toggleTravel() {
      if (openPanel === 'travel-panel') { this.close(true); return; }
      renderTravel();
      show('travel-panel');
    },

    toggleBase() {
      if (openPanel === 'base-panel') { this.close(true); return; }
      renderBase();
      show('base-panel');
    },

    bindTabEvents() {
      document.querySelectorAll('#inv-panel .tab').forEach(t => {
        t.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleInventory(t.dataset.tab);
        });
      });
    },
  };
})();
