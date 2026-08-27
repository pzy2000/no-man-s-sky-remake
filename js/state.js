// 游戏状态：资源、护盾、燃料、升级
const NMS = window.NMS = window.NMS || {};

NMS.GameState = class {
  constructor() { this.reset(); }

  reset() {
    this.inventory = { fuel: 3 };   // 初始 3 燃料单元
    this.shield = 100;
    this.fuel = 100;               // 护甲燃料（跳跃用，自动恢复）
    this.thrusterUpgraded = false;
    this.stats = { collected: 0, crafted: 0, warps: 0 };
  }

  get(id) { return this.inventory[id] || 0; }
  add(id, n) { this.inventory[id] = (this.inventory[id] || 0) + n; }

  remove(id, n) {
    if (this.get(id) < n) return false;
    this.inventory[id] -= n;
    if (this.inventory[id] <= 0) delete this.inventory[id];
    return true;
  }

  canAfford(costs) {
    return Object.entries(costs).every(([id, n]) => this.get(id) >= n);
  }

  pay(costs) {
    if (!this.canAfford(costs)) return false;
    for (const [id, n] of Object.entries(costs)) this.remove(id, n);
    return true;
  }

  suitFuelRegen() { return this.thrusterUpgraded ? 21 : 14; }
  jumpFuelCost() { return this.thrusterUpgraded ? 0.5 : 1; }

  update(dt) {
    if (this.shield < NMS.CFG.SHIELD_MAX) this.shield = Math.min(NMS.CFG.SHIELD_MAX, this.shield + 12 * dt);
    if (this.fuel < NMS.CFG.FUEL_MAX) this.fuel = Math.min(NMS.CFG.FUEL_MAX, this.fuel + this.suitFuelRegen() * dt);
  }

  serialize() {
    return {
      inventory: this.inventory,
      shield: this.shield, fuel: this.fuel,
      thrusterUpgraded: this.thrusterUpgraded,
      stats: this.stats,
    };
  }

  load(data) {
    this.reset();
    if (!data) return;
    this.inventory = data.inventory || {};
    this.shield = data.shield ?? 100;
    this.fuel = data.fuel ?? 100;
    this.thrusterUpgraded = !!data.thrusterUpgraded;
    this.stats = data.stats || this.stats;
  }
};
