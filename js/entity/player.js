// 玩家：模型 + 移动 + 跳跃 + 相机
var NMS = window.NMS = window.NMS || {};

NMS.Player = class {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0.35;   // >0 俯视
    this.onGround = false;
    this.thirdPerson = true;

    this.model = this.buildModel();
    scene.add(this.model);

    this.thrusterGlow = new THREE.PointLight(0x7df9ff, 0, 8);
    this.model.add(this.thrusterGlow);
    this.thrusterParticles = new THREE.Points(
      this.makeParticleGeo(20),
      new THREE.PointsMaterial({ color: 0x9ff0ff, size: 0.16, transparent: true, opacity: 0.9, depthWrite: false })
    );
    this.thrusterParticles.position.y = 0.1;
    this.model.add(this.thrusterParticles);
    this.thrusterTimer = 0;
    this.camera = null;
  }

  makeParticleGeo(n) {
    const g = new THREE.BufferGeometry();
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 0.5;
      arr[i * 3 + 1] = Math.random() * 1.6 - 0.8;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 0.5;
    }
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }

  buildModel() {
    const g = new THREE.Group();
    const suit = 0xd8e2ea;
    const accent = 0x7db8c8;
    const suitMat = new THREE.MeshStandardMaterial({ color: suit, roughness: 0.6 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.7 });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.55, 6, 14), suitMat);
    torso.position.y = 1.02; torso.scale.z = 0.72;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), suitMat);
    head.position.y = 1.62;
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshStandardMaterial({
      color: 0x2a5a6a, roughness: 0.15, metalness: 0.6, emissive: 0x1a4a5a, emissiveIntensity: 0.4,
    }));
    visor.position.set(0, 1.63, -0.09);
    visor.scale.set(1, 0.75, 0.8);
    // arms
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), accentMat);
    const armGeo = new THREE.CapsuleGeometry(0.08, 0.42, 4, 10);
    armGeo.translate(0, -0.31, 0);
    const armL = new THREE.Mesh(armGeo, suitMat);
    armL.position.set(-0.39, 1.48, 0);
    armL.add(shoulder);
    const shoulderR = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), accentMat);
    const armGeo2 = new THREE.CapsuleGeometry(0.08, 0.42, 4, 10);
    armGeo2.translate(0, -0.31, 0);
    const armR = new THREE.Mesh(armGeo2, suitMat);
    armR.position.set(0.39, 1.48, 0);
    armR.add(shoulderR);
    // legs
    const legGeo = new THREE.CapsuleGeometry(0.11, 0.5, 4, 10);
    legGeo.translate(0, -0.35, 0);
    const legL = new THREE.Mesh(legGeo, accentMat);
    legL.position.set(-0.16, 0.68, 0);
    const legGeo2 = new THREE.CapsuleGeometry(0.11, 0.5, 4, 10);
    legGeo2.translate(0, -0.35, 0);
    const legR = new THREE.Mesh(legGeo2, accentMat);
    legR.position.set(0.16, 0.68, 0);
    // 背包（局部 -Z = 前方，背包在 +Z）
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.22), new THREE.MeshStandardMaterial({ color: 0x55626e, roughness: 0.5, metalness: 0.4 }));
    pack.position.set(0, 1.05, 0.32);
    const nozL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0x8a97a2, metalness: 0.7, roughness: 0.3 }));
    nozL.position.set(-0.12, 0.72, 0.4);
    const nozR = nozL.clone(); nozR.position.x = 0.12;

    g.add(torso, head, visor, armL, armR, legL, legR, pack, nozL, nozR);
    g.position.y = 0.72;
    // children: 0 torso 1 head 2 visor 3 armL 4 armR 5 legL 6 legR 7 pack 8 nozL 9 nozR
    return g;
  }

  spawnAt(x, y, z) { this.pos.set(x, y, z); this.vel.set(0, 0, 0); }

  update(dt, input) {
    const speed = NMS.CFG.MOVE_SPEED * (input.sprint ? NMS.CFG.SPRINT_MULT : 1);
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const wish = new THREE.Vector3();
    if (input.y) wish.addScaledVector(fwd, input.y);
    if (input.x) wish.addScaledVector(right, input.x);
    if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(speed);

    const k = this.onGround ? 12 : 3.5;
    const t = 1 - Math.exp(-k * dt);
    this.vel.x += (wish.x - this.vel.x) * t;
    this.vel.z += (wish.z - this.vel.z) * t;

    this.vel.y -= NMS.CFG.GRAVITY * dt;
    if (input.jump && this.onGround) {
      this.vel.y = NMS.CFG.JUMP_VEL;
      this.onGround = false;
      this.thrusterTimer = 0.28;
    }

    this.pos.addScaledVector(this.vel, dt);

    const gh = this.world.groundHeight(this.pos.x, this.pos.z);
    if (this.pos.y <= gh) {
      this.pos.y = gh;
      this.vel.y = Math.max(0, this.vel.y);
      this.onGround = true;
    } else {
      this.onGround = false;
    }

    // 推进器动画
    this.thrusterTimer = Math.max(0, this.thrusterTimer - dt);
    this.thrusterGlow.intensity = this.thrusterTimer * 60;
    this.thrusterParticles.visible = this.thrusterTimer > 0;
    if (this.thrusterTimer > 0) {
      const attr = this.thrusterParticles.geometry.attributes.position;
      for (let i = 0; i < attr.count; i++) {
        attr.setY(i, attr.getY(i) + dt * 9);
        if (attr.getY(i) > 1) attr.setY(i, -0.6);
      }
      attr.needsUpdate = true;
    }

    // 模型朝向 + 摆动（模型局部 -Z 为前方，与运动方向一致）
    this.model.position.copy(this.pos);
    this.model.rotation.y = this.yaw;
    const moving = wish.lengthSq() > 0.01 && this.onGround;
    const swing = moving ? Math.sin(performance.now() * 0.012) * 0.38 : 0;
    this.model.children[3].rotation.x = -swing;
    this.model.children[4].rotation.x = swing;
    this.model.children[5].rotation.x = swing;
    this.model.children[6].rotation.x = -swing;

    this.updateCamera();
  }

  updateCamera() {
    if (!this.camera) return;
    if (this.thirdPerson) {
      const dist = 4.4;
      // 相机位于玩家身后（-forward 方向抬升后）
      this.camera.position.set(
        this.pos.x + Math.sin(this.yaw) * dist * Math.cos(this.pitch),
        this.pos.y + 1.0 + Math.sin(this.pitch) * dist,
        this.pos.z + Math.cos(this.yaw) * dist * Math.cos(this.pitch)
      );
      this.camera.lookAt(this.pos.x, this.pos.y + 1.25, this.pos.z);
    } else {
      this.camera.position.set(this.pos.x, this.pos.y + 1.62, this.pos.z);
      this.camera.lookAt(
        this.pos.x - Math.sin(this.yaw) * Math.cos(this.pitch),
        this.pos.y + 1.62 - Math.sin(this.pitch),
        this.pos.z - Math.cos(this.yaw) * Math.cos(this.pitch)
      );
    }
  }
};
