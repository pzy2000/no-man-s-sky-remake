// 分块世界生成：噪声地形 + 矿物 + 植物
const NMS = window.NMS = window.NMS || {};

(function () {
  const HEIGHT_SCALE = 26;
  const MIN_H = -6;

  function surfaceH(wx, wz, planet) {
    const s = planet.seed;
    const nx = wx * 0.0065, nz = wz * 0.0065;
    let h = NMS.fbm(nx, nz, s, 4);
    const ridge = Math.abs(NMS.fbm(nx * 3.1 + 90, nz * 3.1, s ^ 331, 3));
    h = h * 0.75 + (1 - ridge) * 0.3 - 0.12;
    return MIN_H + (h + 1) * 0.5 * HEIGHT_SCALE;
  }

  function makePalette(planet) {
    const b = planet.biome;
    return {
      waterLvl: MIN_H + b.water * HEIGHT_SCALE,
      low: new THREE.Color(b.rock2),
      mid: new THREE.Color(b.rock1),
      snow: new THREE.Color(0xffffff),
      rock: new THREE.Color(0x4a4a4a),
    };
  }

  function terrainColor(h, slope, wx, wz, planet, pal, c) {
    const b = planet.biome;
    if (h < pal.waterLvl - 0.4) {
      const t = Math.min(1, (pal.waterLvl - h) / 12);
      c.setRGB(0.30 - t * 0.15, 0.42 - t * 0.1, 0.48 - t * 0.08);
      if (NMS.hash2(Math.floor(wx * 0.1), Math.floor(wz * 0.1), planet.oreSeed) > 0.97) c.offsetHSL(0.08, 0.2, 0.06);
      return;
    }
    const t = Math.min(1, ((h - pal.waterLvl) / HEIGHT_SCALE) * 3 + 0.25);
    c.copy(pal.low).lerp(pal.mid, t);
    if (h > pal.waterLvl + b.snow * HEIGHT_SCALE) c.lerp(pal.snow, 0.7);
    if (slope > 0.62) c.lerp(pal.rock, Math.min(1, (slope - 0.62) * 3));
    c.offsetHSL(0, 0, (NMS.hash2(Math.floor(wx * 0.5), Math.floor(wz * 0.5), planet.seed + 77) - 0.5) * 0.1);
    if (h < pal.waterLvl + 0.6) c.multiplyScalar(0.85);
  }

  NMS.Chunk = class {
    constructor(cx, cz, planet) {
      this.cx = cx; this.cz = cz;
      this.planet = planet;
      this.group = new THREE.Group();
      this.mines = [];
      this.flora = [];
      this.terrain = null;
    }

    build() {
      const N = NMS.CFG.CHUNK_VERTS;
      const S = NMS.CFG.CHUNK_SIZE;
      const ox = this.cx * S, oz = this.cz * S;
      const p = this.planet;
      const pal = makePalette(p);

      const geo = new THREE.PlaneGeometry(S, S, N - 1, N - 1);
      geo.rotateX(-Math.PI / 2);
      geo.translate(ox, 0, oz);

      const pos = geo.attributes.position;
      const colors = new Float32Array(pos.count * 3);
      const c = new THREE.Color();

      const hs = new Float32Array(N * N);
      for (let iz = 0; iz < N; iz++) {
        for (let ix = 0; ix < N; ix++) {
          hs[iz * N + ix] = surfaceH(ox + (ix / (N - 1)) * S, oz + (iz / (N - 1)) * S, p);
        }
      }

      const eps = S / (N - 1);
      for (let iz = 0; iz < N; iz++) {
        for (let ix = 0; ix < N; ix++) {
          const i = iz * N + ix;
          const h = hs[i];
          const hl = hs[iz * N + Math.max(0, ix - 1)];
          const hr = hs[iz * N + Math.min(N - 1, ix + 1)];
          const hu = hs[Math.max(0, iz - 1) * N + ix];
          const hd = hs[Math.min(N - 1, iz + 1) * N + ix];
          const slope = Math.min(1, Math.sqrt((hr - hl) ** 2 + (hd - hu) ** 2) / (2 * eps) * 0.55);
          pos.setY(i, h);
          terrainColor(h, slope, ox + (ix / (N - 1)) * S, oz + (iz / (N - 1)) * S, p, pal, c);
          colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
        }
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      this.terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
      this.terrain.name = 'terrain';
      this.group.add(this.terrain);

      // ---- 矿物 ----
      const rng = NMS.mulberry32(p.oreSeed + Math.imul(this.cx, 73856093) + Math.imul(this.cz, 19349663));
      const oreTypes = ['iron', 'nickel', 'copper', 'cobalt', 'silicon'];
      const oreColors = { iron: 0xb0688a, nickel: 0x5f8fae, copper: 0xc97b3d, cobalt: 0x4db8c9, silicon: 0xc9e86a };
      const mineGeo = new THREE.IcosahedronGeometry(1.1, 0);
      const spawnGuard = Math.abs(this.cx) <= 1 && Math.abs(this.cz) <= 1;

      let placed = 0;
      const maxMines = 3 + Math.floor(rng() * 4);
      for (let i = 0; i < 14 && placed < maxMines; i++) {
        const x = ox + rng() * S;
        const z = oz + rng() * S;
        const h = surfaceH(x, z, p);
        if (h < pal.waterLvl + 0.8) continue;
        const type = oreTypes[Math.floor(rng() * oreTypes.length)];
        if (rng() > (p.oreBias[type] ?? 1) * 0.55) continue;
        const m = new THREE.Mesh(mineGeo, new THREE.MeshStandardMaterial({
          color: oreColors[type], flatShading: true,
          emissive: oreColors[type], emissiveIntensity: 0.35,
          roughness: 0.5, metalness: 0.35,
        }));
        const s = 0.9 + rng() * 1.4;
        m.scale.set(s, s * (0.8 + rng() * 0.7), s);
        m.position.set(x, h + s * 0.3, z);
        m.rotation.set(rng() * 3, rng() * 3, rng() * 3);
        m.userData = { mine: true, type, broken: false };
        this.group.add(m);
        this.mines.push({ mesh: m, type, pos: m.position });
        placed++;
      }

      // ---- 植物（出生点附近保证有）----
      const fRng = NMS.mulberry32(p.floraSeed + Math.imul(this.cx, 2862933555) ^ Math.imul(this.cz, 3037000493));
      const floraMax = Math.max(spawnGuard ? 4 : 0, Math.floor(p.biome.floraDensity * 10));
      let floraPlaced = 0;
      for (let i = 0; i < 20 && floraPlaced < floraMax; i++) {
        const x = ox + fRng() * S;
        const z = oz + fRng() * S;
        const h = surfaceH(x, z, p);
        if (h < pal.waterLvl + 0.6) continue;
        const t = fRng();
        const g = new THREE.Group();
        if (t < 0.4) {
          const trunkH = 1.6 + fRng() * 1.6;
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, trunkH, 5), new THREE.MeshLambertMaterial({ color: 0x6a5240 }));
          trunk.position.y = trunkH / 2;
          const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9 + fRng() * 0.7, 1), new THREE.MeshLambertMaterial({ color: new THREE.Color().setHSL(0.28 + fRng() * 0.1, 0.55, 0.4 + fRng() * 0.15) }));
          crown.position.y = trunkH + 0.5;
          crown.scale.y = 0.8;
          g.add(trunk, crown);
        } else if (t < 0.75) {
          for (let k = 0; k < 3; k++) {
            const s = 0.3 + fRng() * 0.5;
            const shard = new THREE.Mesh(new THREE.ConeGeometry(s * 0.5, s * 2.4, 5), new THREE.MeshStandardMaterial({
              color: new THREE.Color().setHSL(0.35 + fRng() * 0.25, 0.7, 0.55), roughness: 0.2, metalness: 0.2, flatShading: true,
            }));
            shard.position.set((fRng() - 0.5) * 1.1, s * 1.1, (fRng() - 0.5) * 1.1);
            shard.rotation.z = (fRng() - 0.5) * 0.5;
            g.add(shard);
          }
        } else {
          for (let k = 0; k < 4; k++) {
            const s = 0.25 + fRng() * 0.35;
            const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), new THREE.MeshLambertMaterial({ color: new THREE.Color().setHSL(0.3 + fRng() * 0.08, 0.5, 0.32) }));
            blob.position.set((fRng() - 0.5) * 1.2, s * 0.7, (fRng() - 0.5) * 1.2);
            g.add(blob);
          }
        }
        g.position.set(x, h, z);
        g.userData = { flora: true, root: g };
        g.traverse(o => { o.userData.flora = true; o.userData.root = g; });
        this.group.add(g);
        this.flora.push({ mesh: g, pos: g.position });
        floraPlaced++;
      }

      return this.group;
    }

    dispose() {
      this.group.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    }
  };

  NMS.World = class {
    constructor(scene, planet) {
      this.scene = scene;
      this.planet = planet;
      this.chunks = new Map();
      this.queue = [];
      this.pending = new Set();
      this.terrainMeshes = [];
    }

    key(cx, cz) { return cx + ',' + cz; }

    update(px, pz) {
      const pcx = Math.floor(px / NMS.CFG.CHUNK_SIZE);
      const pcz = Math.floor(pz / NMS.CFG.CHUNK_SIZE);
      const R = NMS.CFG.VIEW_DIST;

      const dists = [];
      for (let dz = -R; dz <= R; dz++) {
        for (let dx = -R; dx <= R; dx++) {
          if (Math.sqrt(dx * dx + dz * dz) > R + 0.5) continue;
          const cx = pcx + dx, cz = pcz + dz;
          const k = this.key(cx, cz);
          if (!this.chunks.has(k) && !this.pending.has(k)) {
            dists.push({ cx, cz, k, d: Math.sqrt(dx * dx + dz * dz) });
          }
        }
      }
      dists.sort((a, b) => a.d - b.d);
      for (const item of dists) { this.pending.add(item.k); this.queue.push(item); }

      // 卸载
      for (const [k, ch] of this.chunks) {
        if (Math.max(Math.abs(ch.cx - pcx), Math.abs(ch.cz - pcz)) > NMS.CFG.UNLOAD_DIST) {
          this.scene.remove(ch.group);
          ch.dispose();
          this.chunks.delete(k);
        }
      }

      // 逐帧生成
      let n = NMS.CFG.MAX_NEW_CHUNKS_PER_FRAME;
      while (n-- > 0 && this.queue.length) {
        const item = this.queue.shift();
        const ch = new NMS.Chunk(item.cx, item.cz, this.planet);
        this.scene.add(ch.build());
        this.chunks.set(item.k, ch);
        this.pending.delete(item.k);
      }

      this.terrainMeshes = [];
      for (const [, ch] of this.chunks) if (ch.terrain) this.terrainMeshes.push(ch.terrain);
    }

    groundHeight(x, z) {
      const h = surfaceH(x, z, this.planet);
      const wl = MIN_H + this.planet.biome.water * HEIGHT_SCALE;
      return Math.max(h, wl - 4);
    }

    findSpawn() {
      const p = this.planet;
      const wl = MIN_H + p.biome.water * HEIGHT_SCALE;
      let best = null;
      for (let r = 0; r < 2400; r += 12) {
        const steps = r < 1 ? 1 : Math.max(6, Math.floor(r / 15));
        for (let a = 0; a < steps; a++) {
          const ang = (a / steps) * Math.PI * 2;
          const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
          const h = surfaceH(x, z, p);
          if (h > wl + 1.2 && (!best || h > best.h + 0.001)) best = { x, z, h };
        }
        if (best && r > 100) break;
      }
      return best || { x: 0, z: 0, h: wl + 1 };
    }
  };
})();
