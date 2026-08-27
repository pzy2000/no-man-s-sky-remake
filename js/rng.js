// 种子随机数 + 值噪声 + fBm
const NMS = window.NMS = window.NMS || {};

NMS.mulberry32 = function (seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

NMS.hash2 = function (x, y, seed) {
  let h = (seed | 0) ^ Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

const _smooth = (t) => t * t * (3 - 2 * t);

NMS.valueNoise = function (x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const a = NMS.hash2(xi, yi, seed);
  const b = NMS.hash2(xi + 1, yi, seed);
  const c = NMS.hash2(xi, yi + 1, seed);
  const d = NMS.hash2(xi + 1, yi + 1, seed);
  const u = _smooth(xf), v = _smooth(yf);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
};

// 分形噪声（fBm），输出 [-1, 1]
NMS.fbm = function (x, y, seed, octaves) {
  octaves = octaves || 4;
  let amp = 0.5, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * (NMS.valueNoise(x, y, seed + i * 101) * 2 - 1);
    norm += amp;
    amp *= 0.5;
    x *= 2; y *= 2;
  }
  return sum / norm;
};

// 行星生成参数
NMS.generatePlanetMeta = function (seed) {
  const rng = NMS.mulberry32(seed);
  const P1 = ['HYP', 'VOL', 'SOL', 'ARI', 'CYG', 'LYR', 'AND', 'RIG', 'NOR', 'VIA', 'KEL', 'TAU', 'DRA', 'UMA', 'PHE', 'COR', 'LUC', 'MIR', 'REG', 'SAL', 'VEL', 'ZHA', 'EQU', 'ALP'];
  const P2 = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'N', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'X', 'Z'];
  const name = P1[Math.floor(rng() * P1.length)] + P2[Math.floor(rng() * P2.length)]
    + '-' + Math.floor(rng() * 90 + 10) + P2[Math.floor(rng() * P2.length)];

  const biomes = [
    { id: 'terra', name: '类地行星', sky: 0x9fd8e8, fog: 0xa8cce0, amb: 0xbfd9e8, water: 0.34, rock1: 0x7a8a5a, rock2: 0x8a6a52, snow: 0.94, floraDensity: 0.5 },
    { id: 'arid',  name: '干旱荒漠', sky: 0xe8c890, fog: 0xd8b888, amb: 0xe8d0a8, water: 0.05, rock1: 0xc9a868, rock2: 0xa87848, snow: 1.1, floraDensity: 0.12 },
    { id: 'ice',   name: '冰封世界', sky: 0xbcd8e8, fog: 0xcde0ec, amb: 0xd8e8f2, water: 0.42, rock1: 0x9ab4c8, rock2: 0x7a94ac, snow: 0.72, floraDensity: 0.1 },
    { id: 'toxic', name: '有毒大气', sky: 0x90b878, fog: 0x98b080, amb: 0xa8c090, water: 0.3, rock1: 0x6a8a58, rock2: 0x8a9a48, snow: 1.1, floraDensity: 0.7 },
    { id: 'dusk',  name: '暮色行星', sky: 0x8a70a0, fog: 0x9880a8, amb: 0xa890b0, water: 0.28, rock1: 0x7a6888, rock2: 0x584868, snow: 1.1, floraDensity: 0.3 },
  ];
  const biome = biomes[Math.floor(rng() * biomes.length)];

  return {
    name,
    seed,
    biome,
    oreSeed: (seed + 7919) >>> 0,
    floraSeed: (seed + 15487) >>> 0,
    oreBias: {
      iron: 0.6 + rng() * 1.2,
      nickel: 0.4 + rng() * 1.4,
      copper: 0.4 + rng() * 1.4,
      cobalt: 0.3 + rng() * 1.2,
      silicon: 0.4 + rng() * 1.6,
    },
  };
};
