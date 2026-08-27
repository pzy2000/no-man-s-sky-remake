// 粒子效果
const NMS = window.NMS = window.NMS || {};

NMS.Particles = class {
  constructor(scene) {
    this.scene = scene;
    this.active = [];
  }

  burst(pos, color, count, spread, life) {
    count = count || 14; spread = spread || 3; life = life || 0.7;
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(count * 3);
    const vel = [];
    for (let i = 0; i < count; i++) {
      arr[i * 3] = pos.x + (Math.random() - 0.5);
      arr[i * 3 + 1] = pos.y + (Math.random() - 0.5);
      arr[i * 3 + 2] = pos.z + (Math.random() - 0.5);
      vel.push(new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * spread * 0.8, (Math.random() - 0.5) * spread));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.PointsMaterial({ color, size: 0.22, transparent: true, opacity: 1, depthWrite: false });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    this.active.push({ pts, vel, life, t: life });
  }

  update(dt) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const p = this.active[i];
      p.t -= dt;
      if (p.t <= 0) {
        this.scene.remove(p.pts);
        p.pts.geometry.dispose();
        p.pts.material.dispose();
        this.active.splice(i, 1);
        continue;
      }
      const attr = p.pts.geometry.attributes.position;
      for (let j = 0; j < attr.count; j++) {
        attr.setXYZ(j, attr.getX(j) + p.vel[j].x * dt, attr.getY(j) + p.vel[j].y * dt, attr.getZ(j) + p.vel[j].z * dt);
        p.vel[j].y -= 4 * dt;
      }
      attr.needsUpdate = true;
      p.pts.material.opacity = Math.max(0, p.t / p.life);
    }
  }
};
