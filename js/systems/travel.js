// 星际跃迁
const NMS = window.NMS = window.NMS || {};

NMS.Travel = class {
  constructor() {
    this.warping = false;
    this.charge = 0;
    this.onDone = null;
  }

  canWarp(state) {
    return state.get('fuel') >= NMS.CFG.WARP_FUEL_COST;
  }

  start(target, onDone) {
    this.warping = true;
    this.charge = 0;
    this.onDone = onDone;
  }

  // null | 'charging' | 'done'
  update(dt) {
    if (!this.warping) return null;
    this.charge += dt / NMS.CFG.WARP_COOLDOWN;
    if (this.charge >= 1) {
      this.warping = false;
      const done = this.onDone;
      this.onDone = null;
      if (done) done();
      return 'done';
    }
    return 'charging';
  }

  get progress() { return Math.min(1, this.charge); }
};
