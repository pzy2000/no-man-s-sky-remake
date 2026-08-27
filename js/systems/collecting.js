// 采集系统
const NMS = window.NMS = window.NMS || {};

NMS.Collecting = class {
  constructor(scene, camera, player, world) {
    this.scene = scene;
    this.camera = camera;
    this.player = player;
    this.world = world;
    this.state = null;
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = NMS.CFG.PICK_RANGE;
    this.target = null;
    this.progress = 0;

    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.045, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0x7df9ff })
    );
    ring.rotation.x = Math.PI / 2;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: 0x7df9ff, wireframe: true, transparent: true, opacity: 0.3 })
    );
    g.add(ring, box);
    this.highlight = g;
    scene.add(g);
  }

  findTarget() {
    const origin = this.camera.position.clone();
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    this.raycaster.set(origin, dir);

    const candidates = [];
    for (const [, ch] of this.world.chunks) {
      const d0 = Math.max(Math.abs(ch.cx * NMS.CFG.CHUNK_SIZE + 64 - this.player.pos.x),
                          Math.abs(ch.cz * NMS.CFG.CHUNK_SIZE + 64 - this.player.pos.z));
      if (d0 > NMS.CFG.VIEW_DIST * NMS.CFG.CHUNK_SIZE + 64) continue;
      for (const m of ch.mines) if (!m.mesh.userData.broken) candidates.push(m.mesh);
      for (const f of ch.flora) if (f.mesh.visible) candidates.push(f.mesh);
    }
    if (!candidates.length) return null;

    const hits = this.raycaster.intersectObjects(candidates, true);
    if (!hits.length) return null;
    let o = hits[0].object;
    while (o && !(o.userData.mine || (o.userData.flora && o.userData.root === o))) {
      if (o.userData.root) o = o.userData.root;
      else o = o.parent;
      if (!o) return null;
    }
    if (!o) return null;
    if (o.userData.mine) return { kind: 'mine', mesh: o, type: o.userData.type };
    return { kind: 'flora', mesh: o, type: 'flora' };
  }

  update(dt, keyE) {
    const t = this.findTarget();
    if (this.target === null || t === null || t.mesh !== this.target.mesh) {
      this.target = t;
      this.progress = 0;
    }

    const s = this.highlight;
    if (this.target) {
      const box = new THREE.Box3().setFromObject(this.target.mesh);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      s.visible = true;
      s.position.copy(center);
      const base = Math.max(size.x, size.y, size.z) * 0.72;
      s.scale.setScalar(base * (0.92 + Math.sin(this.progress * 24) * 0.06));
    } else {
      s.visible = false;
    }

    if (this.target && keyE) {
      const time = (this.target.kind === 'flora') ? NMS.CFG.PICK_BREAK_TIME * 0.55 : NMS.CFG.PICK_BREAK_TIME;
      this.progress += dt / time;
      if (this.progress >= 1) {
        this.collect(this.target);
        this.target = null;
        this.progress = 0;
      }
    } else {
      this.progress = Math.max(0, this.progress - dt * 2.5);
    }

    return {
      target: this.target,
      progress: this.target ? this.progress : 0,
      targetName: this.target ? (this.target.kind === 'mine' ? NMS.RESOURCES[this.target.type].name : '植物') : null,
    };
  }

  collect(t) {
    const st = this.state;
    if (t.kind === 'mine') {
      const qty = 1 + Math.floor(Math.random() * 2);
      st.add(t.type, qty);
      st.stats.collected++;
      NMS.toast('+' + qty + ' ' + NMS.RESOURCES[t.type].name);
      if (NMS.Sfx) NMS.Sfx.pickup();
      t.mesh.userData.broken = true;
      this.breakAnim(t.mesh);
      if (NMS.particlesRef) {
        NMS.particlesRef.burst(t.mesh.position.clone(), t.mesh.material.color.getHex(), 16, 3, 0.6);
      }
    } else {
      st.add('flora', 1);
      st.stats.collected++;
      NMS.toast('+1 植物纤维');
      if (NMS.Sfx) NMS.Sfx.pickup();
      if (NMS.particlesRef) NMS.particlesRef.burst(t.mesh.position.clone(), 0x7bd45f, 12, 2.5, 0.5);
      this.breakAnim(t.mesh);
    }
  }

  breakAnim(mesh) {
    const start = performance.now();
    const dur = 260;
    const from = mesh.scale ? mesh.scale.clone() : new THREE.Vector3(1, 1, 1);
    const mat = mesh.material;
    if (mat && mat.opacity !== undefined && !mesh.userData.mine) mat.transparent = true;
    const tween = () => {
      const p = Math.min(1, (performance.now() - start) / dur);
      if (mesh.scale) mesh.scale.copy(from).multiplyScalar(1 + p * 1.4);
      if (mat && mat.opacity !== undefined) mat.opacity = 1 - p;
      if (p < 1) requestAnimationFrame(tween);
      else {
        mesh.visible = false;
        if (mesh.userData.mine && mesh.parent) mesh.parent.remove(mesh);
      }
    };
    tween();
  }
};
