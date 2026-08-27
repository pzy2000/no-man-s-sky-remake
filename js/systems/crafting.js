// 合成逻辑
const NMS = window.NMS = window.NMS || {};

NMS.canCraft = function (recipe, state) {
  if (recipe.id === 'thruster_up' && state.thrusterUpgraded) return false;
  return state.canAfford(recipe.costs);
};

NMS.applyCraftResult = function (result, state) {
  const item = result.item, count = result.count;
  if (item === 'shield_boost') state.shield = NMS.CFG.SHIELD_MAX;
  else if (item === 'thruster_upgrade') state.thrusterUpgraded = true;
  else state.add(item, count);
  state.stats.crafted++;
};
