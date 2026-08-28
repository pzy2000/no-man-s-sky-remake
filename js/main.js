// 主入口：场景 / 行星构建 / 主循环 / 菜单
import * as THREE from 'three';

window.THREE = THREE;

(function () {
  const canvas = document.getElementById('game-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 5000);
  window.__scene = scene;

  const WATER_SCALE = 26;
  const MIN_H = -6;
  const waterLevel = (planet) => MIN_H + planet.biome.water * WATER_SCALE;

  // ================= 环境 =================
  function setupEnvironment(planet) {
    const b = planet.biome;
    scene.background = new THREE.Color(b.sky);
    scene.fog = new THREE.Fog(b.fog, 90, NMS.CFG.CHUNK_SIZE * (NMS.CFG.VIEW_DIST - 0.5));

    for (const o of scene.children.slice()) {
      if (o.userData && (o.userData.isWater || o.userData.isSun || o.userData.isAmbient || o.userData.isKey)) continue;
      if (o.isLight && o.userData === undefined) continue;
      if (o.isAmbientLight || o.isHemisphereLight || o.isDirectionalLight || o.isPointLight) continue;
      if (o === camera) continue;
      scene.remove(o);
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
    }

    const amb = new THREE.HemisphereLight(b.amb, b.rock2, 1.1);
    amb.userData = { isAmbient: true };
    const key = new THREE.DirectionalLight(0xfff2dd, 2.6);
    key.position.set(120, 190, 80);
    key.userData = { isKey: true };
    scene.add(amb);
    scene.add(key);

    if (b.water > 0.01) {
      const geo = new THREE.PlaneGeometry(9000, 9000, 1, 1);
      geo.rotateX(-Math.PI / 2);
      const water = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({
        color: new THREE.Color(b.sky).lerp(new THREE.Color(0x1f5f8f), 0.45),
        transparent: true, opacity: 0.68, shininess: 140,
      }));
      water.position.y = waterLevel(planet);
      water.userData = { isWater: true };
      scene.add(water);
    }

    const sun = new THREE.Mesh(new THREE.SphereGeometry(120, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff2cc }));
    sun.position.set(1800, 2300, 1300);
    sun.userData = { isSun: true };
    scene.add(sun);
  }

  function clearWorldObjects() {
    for (const o of scene.children.slice()) {
      if (o.userData && (o.userData.isWater || o.userData.isSun || o.userData.isAmbient || o.userData.isKey)) continue;
      if (o.isLight) continue;
      if (o === camera) continue;
      scene.remove(o);
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
    }
  }

  // ================= 输入 =================
  const input = new NMS.Input(canvas);

  // ================= 构建行星 =================
  function buildPlanet(seed, keepState, spawnOverride) {
    const planet = NMS.generatePlanetMeta(seed);
    clearWorldObjects();
    setupEnvironment(planet);

    const world = new NMS.World(scene, planet);
    const spawn = world.findSpawn();

    const player = new NMS.Player(scene, world);
    player.camera = camera;
    const pos = spawnOverride || spawn;
    player.spawnAt(pos.x, pos.h + 0.4, pos.z);

    // 预生成出生点附近所有块
    world.update(spawn.x, spawn.z);
    for (let i = 0; i < Math.ceil(NMS.CFG.VIEW_DIST * 4) + 20; i++) world.update(spawn.x, spawn.z);

    // 星域目标
    const targets = [planet];
    let probe = 1;
    while (targets.length < 6) {
      const s = (seed * 31 + probe * 2654435761) >>> 0;
      if (!targets.some(t => t.seed === s)) targets.push(NMS.generatePlanetMeta(s));
      probe++;
    }

    const G = window.__G = {
      planet, seed, planetName: planet.name,
      world, player,
      state: keepState || new NMS.GameState(),
      collecting: new NMS.Collecting(scene, camera, player, world),
      baseSystem: new NMS.Base(scene, camera, player, world),
      particles: new NMS.Particles(scene),
      travel: new NMS.Travel(),
      stars: targets,
      baseModeActive: false,
    };

    G.collecting.state = G.state;
    G.baseSystem.state = G.state;
    NMS.particlesRef = G.particles;

    // 跃迁完成
    G._onWarpDone = (target) => {
      const cell = NMS.CFG.WARP_FUEL_COST;
      if (!G.state.remove('fuel', cell)) {
        NMS.toast('燃料单元不足');
        return;
      }
      G.state.stats.warps++;
      const cover = document.getElementById('warp-cover');
      cover.classList.add('on');
      setTimeout(() => {
        const keep = G.state;
        buildPlanet(target.seed, keep);
        NMS.setHint(null, '');
        NMS.toast('抵达 ' + window.__G.planetName + '（跃迁 #' + keep.stats.warps + '）');
      }, 780);
      setTimeout(() => cover.classList.remove('on'), 1400);
    };

    return G;
  }

  // ================= 菜单 / 面板控制 =================
  function showHUD() {
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('main-menu').classList.add('hidden');
    document.getElementById('pause-menu').classList.add('hidden');
    NMS._panel.close(true);
  }

  function showPause() {
    document.getElementById('pause-menu').classList.remove('hidden');
    input.releaseLock();
  }
  function hidePause() {
    document.getElementById('pause-menu').classList.add('hidden');
    input.requestLock();
  }
  function showMain() {
    document.getElementById('pause-menu').classList.add('hidden');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('main-menu').classList.remove('hidden');
    updateContinueBtn();
  }
  function updateContinueBtn() {
    document.getElementById('btn-continue').disabled = !NMS.hasSave();
  }

  function bindMenu() {
    document.getElementById('btn-new-game').onclick = () => {
      NMS.Sfx.click();
      NMS.clearSave();
      buildPlanet((Date.now() % 999999937) >>> 0);
      showHUD();
      NMS.toast('开始探索 ' + window.__G.planetName);
      input.requestLock();
    };

    document.getElementById('btn-continue').onclick = () => {
      const data = NMS.loadGame();
      if (!data) return;
      NMS.Sfx.click();
      buildPlanet(data.seed);
      const G = window.__G;
      G.state.load(data.state);
      if (data.player) {
        G.player.spawnAt(data.player.pos[0], data.player.pos[1], data.player.pos[2]);
        G.player.yaw = data.player.yaw || 0;
        G.player.pitch = data.player.pitch || 0.35;
      }
      G.baseSystem.loadBases(data.bases || []);
      if (data.stars && data.stars.length) {
        G.stars = [G.planet].concat(data.stars.map(s => NMS.generatePlanetMeta(s))).filter((t, i, a) => a.findIndex(x => x.seed === t.seed) === i && t.seed !== G.seed);
      }
      showHUD();
      NMS.toast('读取存档：' + G.planetName);
      input.requestLock();
    };

    document.getElementById('btn-resume').onclick = () => { NMS.Sfx.click(); hidePause(); };

    document.getElementById('btn-save').onclick = () => {
      const G = window.__G;
      if (G && NMS.saveGame(G)) { NMS.Sfx.click(); NMS.toast('已保存'); }
    };

    document.getElementById('btn-quit').onclick = () => {
      const G = window.__G;
      if (G) NMS.saveGame(G);
      window.__G = null;
      clearWorldObjects();
      showMain();
      NMS.toast('已保存并返回主菜单');
    };
  }

  function bindKeys() {
    document.addEventListener('keydown', (e) => {
      if (!document.getElementById('main-menu').classList.contains('hidden')) return;
      const G = window.__G;
      if (!G) return;
      const panel = NMS._panel.panelOpen();
      const paused = !document.getElementById('pause-menu').classList.contains('hidden');

      if (e.code === 'Escape') {
        if (panel) {
          NMS._panel.close(true);
          return;
        }
        if (document.pointerLockElement === canvas) {
          showPause();
          return;
        }
        return;
      }
      if (panel || paused) return;

      NMS.Sfx.click();
      if (e.code === 'Tab') NMS._panel.toggleInventory('inventory');
      else if (e.code === 'KeyC') NMS._panel.toggleInventory('crafting');
      else if (e.code === 'KeyM') NMS._panel.toggleTravel();
      else if (e.code === 'KeyB') {
        if (G.baseModeActive) {
          G.baseModeActive = false;
          G.baseSystem.removeGhost();
          NMS.toast('已退出建造模式');
        } else {
          NMS._panel.toggleBase();
        }
      }
      else if (e.code === 'KeyV') {
        G.player.thirdPerson = !G.player.thirdPerson;
        G.player.model.visible = G.player.thirdPerson;
        NMS.toast(G.player.thirdPerson ? '第三人称视角' : '第一人称视角');
      }
      else if (e.code === 'KeyF') {
        NMS.saveGame(G);
        NMS.toast('已自动保存');
      }
    });

    // 打开面板 / 暂停 → 释放鼠标
    const check = () => {
      const panel = NMS._panel.panelOpen();
      const paused = !document.getElementById('pause-menu').classList.contains('hidden');
      if ((panel || paused) && document.pointerLockElement === canvas) document.exitPointerLock();
    };
    const obs = new MutationObserver(check);
    for (const id of ['inv-panel', 'travel-panel', 'base-panel', 'pause-menu']) {
      obs.observe(document.getElementById(id), { attributes: true, attributeFilter: ['class'] });
    }
  }

  // ================= 主循环 =================
  let last = performance.now();

  function isPlaying() {
    const G = window.__G;
    if (!G) return false;
    if (!document.getElementById('main-menu').classList.contains('hidden')) return false;
    if (!document.getElementById('pause-menu').classList.contains('hidden')) return false;
    if (NMS._panel.panelOpen()) return false;
    return true;   // 移动不依赖指针锁定；视角仅锁定时响应
  }

  // ESC / 指针锁定丢失 → 自动暂停
  document.addEventListener('pointerlockchange', () => {
    if (input.locked) return;
    const G = window.__G;
    if (!G) return;
    if (!document.getElementById('main-menu').classList.contains('hidden')) return;
    if (NMS._panel.panelOpen()) return;
    if (document.getElementById('pause-menu').classList.contains('hidden')) showPause();
  });

  function loop() {
    requestAnimationFrame(loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    renderer.render(scene, camera);
    const G = window.__G;
    if (!G) return;

    const playing = isPlaying();

    // 视角
    const m = input.consumeMouse();
    if (playing) {
      G.player.yaw -= m.dx * 0.0022;
      G.player.pitch = Math.max(-1.15, Math.min(1.25, G.player.pitch + m.dy * 0.0022));
    }

    const inp = playing ? input.moveDir() : { x: 0, y: 0, sprint: false, jump: false, e: false };

    // 跳跃（消耗护甲燃料）
    if (playing && inp.jump && G.player.onGround && G.state.fuel >= G.state.jumpFuelCost()) {
      G.state.fuel -= G.state.jumpFuelCost();
    }

    if (playing) {
      G.player.update(dt, inp);
    } else {
      // 面板打开时保持相机位置
      G.player.updateCamera();
    }

    // 分块
    G.world.update(G.player.pos.x, G.player.pos.z);

    // 采集
    const c = G.collecting.update(dt, playing && inp.e);
    if (G.baseModeActive) NMS.setHint('E', '放置基地组件（指向地面）');
    else if (c.target) NMS.setHint('E', '采集「' + c.targetName + '」');
    else NMS.setHint(null, '');

    // 基地
    G.baseSystem.update(G.baseModeActive && playing, playing && inp.e);

    // 跃迁
    const tw = G.travel.update(dt);
    if (tw === 'charging') NMS.updateWarpProgress(G.travel.progress);

    // 状态恢复
    G.state.update(dt);

    // 粒子
    G.particles.update(dt);

    // HUD
    NMS.updateHUD(G);
  }

  // ================= 启动 =================
  NMS._panel.bindTabEvents();
  bindMenu();
  bindKeys();
  updateContinueBtn();
  loop();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
})();
