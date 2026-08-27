// 全局配置常量
const NMS = window.NMS = window.NMS || {};

// 轻量 toast（由 HUD 模块注入实现）
NMS._toastFn = null;
NMS.toast = (msg) => { if (NMS._toastFn) NMS._toastFn(msg); };

NMS.CFG = {
  CHUNK_SIZE: 128,            // 世界单位
  CHUNK_VERTS: 41,            // 块分辨率（顶点数/边）
  VIEW_DIST: 5,               // 加载半径（块）
  UNLOAD_DIST: 7,             // 卸载距离（块）
  MAX_NEW_CHUNKS_PER_FRAME: 1,
  GRAVITY: 22,
  MOVE_SPEED: 7,
  SPRINT_MULT: 1.65,
  JUMP_VEL: 9.5,
  PICK_RANGE: 6.5,            // 采集距离
  PICK_BREAK_TIME: 0.55,      // 采集所需时间（秒）
  SHIELD_MAX: 100,
  FUEL_MAX: 100,
  WARP_COOLDOWN: 8,           // 跃迁充能秒数
  WARP_FUEL_COST: 1,          // 每次跃迁消耗的燃料单元数
  SAVE_KEY: 'nms-web-save-v1',
};

NMS.RESOURCES = {
  iron:    { id: 'iron',    name: '铁矿石',   color: '#b0688a' },
  nickel:  { id: 'nickel',  name: '镍矿石',   color: '#5f8fae' },
  copper:  { id: 'copper',  name: '铜矿石',   color: '#c97b3d' },
  cobalt:  { id: 'cobalt',  name: '钴矿石',   color: '#4db8c9' },
  silicon: { id: 'silicon', name: '硅晶',     color: '#c9e86a' },
  flora:   { id: 'flora',   name: '植物纤维', color: '#7bd45f' },
};

NMS.PRODUCTIONS = {
  metal:            { id: 'metal',            name: '金属板',       color: '#9aa5b1' },
  fuel:             { id: 'fuel',             name: '燃料单元',     color: '#ffb347' },
  shield_boost:     { id: 'shield_boost',     name: '护盾维修',     color: '#7df9ff' },
  thruster_upgrade: { id: 'thruster_upgrade', name: '推进器改装',   color: '#c9a2ff' },
};

NMS.RECIPES = [
  { id: 'metal_plate',    name: '金属板 ×10',   result: { item: 'metal', count: 10 }, costs: { iron: 1 } },
  { id: 'reinforced',     name: '强化金属板 ×5', result: { item: 'metal', count: 5 }, costs: { iron: 1, nickel: 1, copper: 1 } },
  { id: 'fuel_cell',      name: '燃料单元 ×3',  result: { item: 'fuel', count: 3 },  costs: { cobalt: 1, silicon: 1 } },
  { id: 'suit_repair',    name: '护盾维修套件', result: { item: 'shield_boost', count: 1 }, costs: { nickel: 2, cobalt: 1 } },
  { id: 'thruster_up',    name: '推进器改装',   result: { item: 'thruster_upgrade', count: 1 }, costs: { iron: 3, copper: 3, silicon: 2 } },
];

NMS.BASE_ITEMS = [
  { id: 'light',   name: '照明灯', cost: { iron: 1 } },
  { id: 'storage', name: '储物箱', cost: { iron: 2, copper: 1 } },
  { id: 'shelter', name: '栖息舱', cost: { iron: 3, nickel: 2, silicon: 1 } },
];

NMS.itemName = function (id) {
  if (NMS.RESOURCES[id]) return NMS.RESOURCES[id].name;
  if (NMS.PRODUCTIONS[id]) return NMS.PRODUCTIONS[id].name;
  return id;
};
NMS.itemColor = function (id) {
  if (NMS.RESOURCES[id]) return NMS.RESOURCES[id].color;
  if (NMS.PRODUCTIONS[id]) return NMS.PRODUCTIONS[id].color;
  return '#888888';
};
NMS.allItemIds = function () {
  return Object.keys(NMS.RESOURCES).concat(Object.keys(NMS.PRODUCTIONS).filter(x => x !== 'shield_boost' && x !== 'thruster_upgrade'));
};
