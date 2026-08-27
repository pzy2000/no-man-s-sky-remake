// 基地建造
const NMS = window.NMS = window.NMS || {};

NMS.makeBaseMesh = function (type) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xb8c4cc, roughness: 0.4, metalness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x4a555e, roughness: 0.6, metalness: 0.3 });
  if (type === 'light') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 2.2, 8), dark);
    pole.position.y = 1.1;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff4c8, emissive: 0xffe8a0, emissiveIntensity: 1.2 }));
    head.position.y = 2.25;
    const light = new THREE.PointLight(0xffe8a0, 1.2, 14);
    light.position.y = 2.4;
    g.add(pole, head, light);
  } else if (type === 'storage') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.4), metal);
    box.position.y = 0.45;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.14, 1.46), dark);
    lid.position.y = 0.95;
    g.add(box, lid);
  } else if (type === 'shelter') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({
      color: 0xc8d4dc, roughness: 0.35, metalness: 0.4, side: THREE.DoubleSide,
    }));
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 0.15), dark);
    door.position.set(0, 0.7, 1.85);
    g.add(dome, door);
  }
  g.userData.baseStruct = true;
  return g;
};

NMS.Base = class {
  constructor(scene, camera, player, world) {
    this.scene = scene;
    this.camera = camera;
    this.player = player;
    this.world = world;
    this.state = null;
    this.built = [];
    this.buildMode = null;
    this.ghost = null;
  }

  enterBuildMode(type) {
    this.buildMode = type;
    this.removeGhost();
    if (!type) return;
    const g = NMS.makeBaseMesh(type);
    g.traverse(o => {
      if (o.material) {
        o.material = o.material.clone();
        o.material.transparent = true;
        o.material.opacity = 0.5;
        o.material.depthWrite = false;
      }
    });
    this.ghost = g;
    this.scene.add(g);
  }

  removeGhost() {
    if (this.ghost) {
      this.scene.remove(this.ghost);
      this.ghost.traverse(o => { if (o.material) o.material.dispose(); });
      this.ghost = null;
    }
  }

  update(active, keyE) {
    if (!this.buildMode || !active) { this.removeGhost(); return; }

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const ray = new THREE.Raycaster(this.camera.position.clone(), dir, 0, 45);
    const hits = ray.intersectObjects(this.world.terrainMeshes, false);
    if (!hits.length) { this.ghost.visible = false; return; }

    const p = hits[0].point;
    const ok = p.distanceTo(this.player.pos) < 9;
    this.ghost.visible = true;
    this.ghost.position.set(p.x, p.y - 0.02, p.z);
    this.ghost.traverse(o => {
      if (o.material && o.material.emissive) o.material.emissive.set(ok ? 0x1a5a4a : 0x5a1a1a);
    });

    if (keyE && ok) this.place();
  }

  place() {
    const item = NMS.BASE_ITEMS.find(b => b.id === this.buildMode);
    if (!item || !this.state.pay(item.cost)) {
      NMS.toast('资源不足');
      if (NMS.Sfx) NMS.Sfx.error();
      return false;
    }
    const p = this.ghost.position.clone();
    this.built.push({ type: this.buildMode, x: p.x, y: p.y, z: p.z });
    const mesh = NMS.makeBaseMesh(this.buildMode);
    mesh.position.copy(p);
    this.scene.add(mesh);
    if (NMS.Sfx) NMS.Sfx.place();
    NMS.toast('已建造：' + item.name);
    this.removeGhost();
    return true;
  }

  loadBases(bases) {
    this.built = (bases || []).slice();
    this.scene.children.slice().forEach(o => {
      if (o.userData && o.userData.baseStruct) this.scene.remove(o);
    });
    for (const b of this.built) {
      const m = NMS.makeBaseMesh(b.type);
      m.position.set(b.x, b.y, b.z);
      this.scene.add(m);
    }
  }

  serialize() { return this.built; }
};
