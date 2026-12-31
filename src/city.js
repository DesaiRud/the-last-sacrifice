// Rudrapur City — procedural Indian metropolis district, characters, traffic.
import * as THREE from 'three';

// ---------- deterministic random ----------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261231);
const rr = (a, b) => a + rand() * (b - a);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

// ---------- canvas textures ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function buildingTexture(base, litRatio) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    const cols = 6, rows = 9, cw = w / cols, ch = h / rows;
    for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
      const lit = Math.random() < litRatio;
      g.fillStyle = lit ? (Math.random() < 0.7 ? '#ffca6a' : '#bfe3ff') : '#1f2a3a';
      g.fillRect(x * cw + 7, y * ch + 7, cw - 14, ch - 14);
      g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(x * cw + 7, y * ch + 7, cw - 14, 4);
    }
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, h - 26, w, 26);
  });
}
function signTexture(text, bg, fg, sub = '') {
  return canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const fs = text.length > 14 ? 34 : 46;
    g.font = `bold ${fs}px "Nirmala UI","Segoe UI",sans-serif`;
    g.fillText(text, w / 2, sub ? h / 2 - 16 : h / 2);
    if (sub) { g.font = '22px sans-serif'; g.fillText(sub, w / 2, h / 2 + 30); }
  });
}
function heroSuitTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b01e28'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40,5,10,0.55)'; g.lineWidth = 3;
    for (let i = -h; i < w + h; i += 26) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke();
      g.beginPath(); g.moveTo(i + h, 0); g.lineTo(i, h); g.stroke();
    }
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  });
}

// ---------- humanoid character factory (original low-poly hero rig) ----------
const skinTones = [0x8d5524, 0xa0662f, 0x6e421f, 0xb07a45, 0x7c4a26];
export function makeCharacter(opts = {}) {
  const o = Object.assign({
    skin: pick(skinTones), hair: 0x18100c, shirt: 0x35507a, pants: 0x2b3242,
    shoes: 0x222226, hero: false, female: false, scale: 1, maskColor: 0xb01e28,
  }, opts);
  const group = new THREE.Group();
  const body = new THREE.Group(); group.add(body);
  const mat = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.05 });
  const skinMat = mat(o.skin, 0.65);
  const shirtMat = o.hero ? new THREE.MeshStandardMaterial({ map: heroSuitTexture(), roughness: 0.55, metalness: 0.1 }) : mat(o.shirt);
  const pantsMat = mat(o.pants);
  const hairMat = mat(o.hair, 0.95);

  // torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(o.female ? 0.23 : 0.26, 0.42, 6, 12), shirtMat);
  torso.position.y = 1.22; torso.scale.z = 0.78; body.add(torso);
  if (o.female) { const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.42, 12, 1, true), pantsMat); skirt.position.y = 0.88; body.add(skirt); }
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.27), o.hero ? mat(0x1d3f9e, 0.6) : pantsMat);
  pelvis.position.y = 0.94; body.add(pelvis);
  if (o.hero) {
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshStandardMaterial({ color: 0xf2f5ff, roughness: 0.25, metalness: 0.6, emissive: 0x222a44 }));
    emblem.scale.set(1, 1.5, 0.4); emblem.position.set(0, 1.34, 0.21); body.add(emblem);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.09, 0.3), mat(0xd8b13a, 0.4));
    belt.position.y = 1.03; body.add(belt);
  }
  // head group (front = +Z)
  const headG = new THREE.Group(); headG.position.y = 1.62; body.add(headG);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.205, 20, 16), o.hero ? mat(o.maskColor, 0.5) : skinMat);
  head.scale.set(0.94, 1.08, 0.98); headG.add(head);
  if (o.hero) {
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, emissive: 0x666666 });
    [-1, 1].forEach(s => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), eyeMat);
      eye.scale.set(1.5, 0.75, 0.45); eye.position.set(s * 0.085, 0.03, 0.175); eye.rotation.z = -s * 0.35; headG.add(eye);
    });
  } else {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    hair.position.y = 0.035; hair.scale.set(0.96, 1, 1); hair.rotation.x = o.female ? -0.18 : -0.05; headG.add(hair);
    if (o.female) {
      const ponytail = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.34, 4, 8), hairMat);
      ponytail.position.set(0, -0.12, -0.2); ponytail.rotation.x = 0.35; headG.add(ponytail);
    }
    const eyeMatB = mat(0x14100c, 0.4);
    [-1, 1].forEach(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), eyeMatB); e.position.set(s * 0.075, 0.02, 0.185); headG.add(e); });
  }
  // arms (pivot at shoulder)
  function makeArm(side) {
    const g = new THREE.Group(); g.position.set(side * 0.33, 1.44, 0); body.add(g);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.42, 5, 10), o.hero ? shirtMat : (o.female ? skinMat : shirtMat));
    upper.position.y = -0.3; g.add(upper);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), o.hero ? mat(o.maskColor, 0.5) : skinMat);
    hand.position.y = -0.6; g.add(hand);
    g.rotation.z = side * 0.12;
    return g;
  }
  // legs (pivot at hip)
  function makeLeg(side) {
    const g = new THREE.Group(); g.position.set(side * 0.13, 0.92, 0); body.add(g);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.5, 5, 10), o.hero ? mat(o.pants, 0.6) : pantsMat);
    leg.position.y = -0.4; g.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.09, 0.28), o.hero ? mat(o.maskColor, 0.5) : mat(o.shoes));
    shoe.position.set(0, -0.87, 0.05); g.add(shoe);
    return g;
  }
  const armL = makeArm(-1), armR = makeArm(1), legL = makeLeg(-1), legR = makeLeg(1);
  group.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; } });
  group.scale.setScalar(o.scale);
  const parts = { body, headG, armL, armR, legL, legR, torso };
  group.userData.parts = parts;
  group.userData.animateWalk = (phase, amt = 1) => {
    const s = Math.sin(phase), c = Math.cos(phase);
    legL.rotation.x = s * 0.75 * amt; legR.rotation.x = -s * 0.75 * amt;
    armL.rotation.x = -s * 0.6 * amt; armR.rotation.x = s * 0.6 * amt;
    body.position.y = Math.abs(c) * 0.055 * amt;
    headG.rotation.x = 0.03;
  };
  group.userData.animateIdle = (t, talk = 0) => {
    const b = Math.sin(t * 1.7) * 0.012;
    armL.rotation.x = b; armR.rotation.x = -b + talk * (Math.sin(t * 6) * 0.18);
    legL.rotation.x *= 0.8; legR.rotation.x *= 0.8;
    body.position.y = Math.sin(t * 1.7) * 0.008;
    headG.rotation.y = Math.sin(t * 0.5) * 0.08;
  };
  group.userData.animateFall = (t) => {
    legL.rotation.x = 0.5 + Math.sin(t * 9) * 0.25; legR.rotation.x = -0.2 + Math.cos(t * 9) * 0.25;
    armL.rotation.x = -2.4; armR.rotation.x = -2.7; armL.rotation.z = -0.7; armR.rotation.z = 0.7;
    body.rotation.x = 0.25; headG.rotation.x = -0.15;
  };
  group.userData.resetPose = () => {
    [armL, armR, legL, legR].forEach(p => { p.rotation.set(0, 0, p === armL || p === legL ? p.rotation.z : p.rotation.z); });
    armL.rotation.z = -0.12; armR.rotation.z = 0.12; body.rotation.set(0, 0, 0); body.position.y = 0; headG.rotation.set(0, 0, 0);
  };
  return group;
}

// simplified pedestrian
function makeSimplePedestrian() {
  const g = new THREE.Group();
  const cols = [0xc0392b, 0x2775b6, 0x1e8449, 0xb9770e, 0x7d3c98, 0xba4a00, 0x2e4053, 0x943126];
  const shirt = new THREE.MeshStandardMaterial({ color: pick(cols), roughness: 0.9 });
  const pants = new THREE.MeshStandardMaterial({ color: pick([0x2b3242, 0x4a3728, 0x1b2631, 0x616a6b]), roughness: 0.95 });
  const skin = new THREE.MeshStandardMaterial({ color: pick(skinTones), roughness: 0.7 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.4, 4, 10), shirt); torso.position.y = 1.2; g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), skin); head.position.y = 1.62; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: 0x18100c })); hair.position.y = 1.66; g.add(hair);
  const legs = [];
  [-1, 1].forEach(s => {
    const lg = new THREE.Group(); lg.position.set(s * 0.12, 0.9, 0); g.add(lg);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.5, 4, 8), pants); leg.position.y = -0.38; lg.add(leg);
    legs.push(lg);
  });
  g.userData.legs = legs;
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}

// ---------- vehicles ----------
function makeVehicleMesh(type) {
  const g = new THREE.Group();
  const mat = (c, r = 0.5, m = 0.4) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12);
  const wheelMat = mat(0x151515, 0.9, 0.1);
  const wheels = [];
  function wheel(x, y, z, r = 0.34) {
    const w = new THREE.Mesh(wheelGeo, wheelMat); w.rotation.z = Math.PI / 2; w.position.set(x, y, z); w.scale.setScalar(r / 0.34); g.add(w); wheels.push(w); return w;
  }
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff2b0, emissive: 0xffdf80, emissiveIntensity: 0.4 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 0.5 });
  g.userData.lights = { headMat, tailMat };
  if (type === 'car' || type === 'police') {
    const col = type === 'police' ? 0xe8ecf2 : pick([0xb03a2e, 0x2471a3, 0x707b7c, 0xba4a00, 0x1e8449, 0xf4f6f7, 0x2e4053]);
    const b = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 1.9), mat(col)); b.position.y = 0.78; g.add(b);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.75, 1.7), mat(0x1b2631, 0.25, 0.7)); cab.position.set(-0.2, 1.5, 0); g.add(cab);
    [-1.35, 1.35].forEach(x => [-0.95, 0.95].forEach(z => wheel(x, 0.34, z)));
    [-0.7, -0.25, 0.2, 0.65].forEach(x => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 1.92), mat(0x1d6fb8)); s.position.set(x, 1.28, 0); if (type === 'police') g.add(s); });
    if (type === 'police') { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.4), new THREE.MeshStandardMaterial({ color: 0x2244ff, emissive: 0x2244ff, emissiveIntensity: 1.2 })); bar.position.set(-0.2, 2.0, 0); g.add(bar); g.userData.policeBar = bar; }
  } else if (type === 'auto') {
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.7, 1.5), mat(0x27ae60)); b.position.y = 0.65; g.add(b);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 1.3), mat(0xf1c40f)); hood.position.set(1.45, 0.72, 0); g.add(hood);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 1.5), mat(0x141414, 0.9, 0)); canopy.position.set(-0.25, 1.75, 0); g.add(canopy);
    [-0.8, 0.9].forEach(x => [-0.75, 0.75].forEach(z => wheel(x, 0.3, z, 0.3)));
    wheel(1.65, 0.3, 0, 0.3);
    const shield = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.7), new THREE.MeshStandardMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
    shield.position.set(1.05, 1.35, 0); shield.rotation.z = -0.25; shield.rotation.y = Math.PI / 2; g.add(shield);
  } else if (type === 'bus') {
    const b = new THREE.Mesh(new THREE.BoxGeometry(9, 2.4, 2.5), mat(pick([0x2874a6, 0x1e8449, 0xba4a00]))); b.position.y = 1.7; g.add(b);
    const win = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.8, 2.54), mat(0x1b2631, 0.25, 0.7)); win.position.y = 2.25; g.add(win);
    [-3.2, 3.2].forEach(x => [-1.25, 1.25].forEach(z => wheel(x, 0.5, z, 0.5)));
  } else { // motorcycle
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 0.45), mat(pick([0x922b21, 0x1a5276, 0x111111]))); b.position.y = 0.62; g.add(b);
    wheel(0.85, 0.32, 0, 0.32); wheel(-0.85, 0.32, 0, 0.32);
    const rider = makeSimplePedestrian(); rider.position.y = 0.55; rider.scale.setScalar(0.95); g.add(rider); g.userData.rider = rider;
  }
  // headlights front (+X local forward for vehicles)
  [-0.6, 0.6].forEach(z => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.4), headMat);
    hl.position.set(type === 'bus' ? 4.55 : type === 'auto' ? 1.9 : type === 'bike' ? 1.0 : 2.12, 0.75, z); g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.38), tailMat);
    tl.position.set(type === 'bus' ? -4.55 : type === 'auto' ? -1.3 : type === 'bike' ? -1.0 : -2.12, 0.8, z); g.add(tl);
  });
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; } });
  g.userData.wheels = wheels;
  return g;
}

// ---------- city ----------
export function createCity(scene) {
  const colliders = [];   // {x1,x2,z1,z2,top}
  const anchors = [];     // Vector3 web points
  const landmarks = {};
  const cityGroup = new THREE.Group(); scene.add(cityGroup);
  const ROADS = [-160, -80, 0, 80, 160];
  const EXT = 232;

  const buildingVariants = [
    buildingTexture('#8a7f72', 0.32), buildingTexture('#6b7a8d', 0.26),
    buildingTexture('#9c8b78', 0.38), buildingTexture('#5f6d7a', 0.22),
    buildingTexture('#7d6a5f', 0.3),
  ].map(t => new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 }));
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3d434c, roughness: 1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x22262d, roughness: 1 });

  function addCollider(x, z, w, d, top) {
    const c = { x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2, top };
    colliders.push(c); return c;
  }
  function addAnchors(x, z, w, d, h) {
    const pts = [[-w/2+1,-d/2+1],[w/2-1,-d/2+1],[-w/2+1,d/2-1],[w/2-1,d/2-1],[0,-d/2+1],[0,d/2-1],[-w/2+1,0],[w/2-1,0]];
    pts.forEach(([dx, dz]) => anchors.push(new THREE.Vector3(x + dx, h + 0.6, z + dz)));
    if (h > 55) for (let y = 18; y < h; y += 16) {
      anchors.push(new THREE.Vector3(x - w/2 - 1, y, z - d/4), new THREE.Vector3(x + w/2 + 1, y, z + d/4),
                   new THREE.Vector3(x - w/4, y, z - d/2 - 1), new THREE.Vector3(x + w/4, y, z + d/2 + 1));
    }
  }
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.8 });
  function rooftopProps(x, z, w, d, h) {
    if (rand() < 0.65) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(rr(1.1, 1.8), rr(1.1, 1.8), rr(1.6, 2.4), 12), tankMat);
      tank.position.set(x + rr(-w/3, w/3), h + 1.1, z + rr(-d/3, d/3)); tank.castShadow = true; cityGroup.add(tank);
    }
    if (rand() < 0.4) {
      const hut = new THREE.Mesh(new THREE.BoxGeometry(rr(2, 3.4), rr(1.8, 2.4), rr(2, 3)), new THREE.MeshStandardMaterial({ color: pick([0x8a7f72, 0x707b7c, 0x9c8b78]), roughness: 0.95 }));
      hut.position.set(x + rr(-w/3, w/3), h + 1.1, z + rr(-d/3, d/3)); hut.castShadow = true; cityGroup.add(hut);
    }
    if (rand() < 0.3) {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, rr(4, 8), 6), darkMat);
      ant.position.set(x + rr(-w/3, w/3), h + 3, z + rr(-d/3, d/3)); cityGroup.add(ant);
    }
  }
  function building(x, z, w, d, h, matIdx = null, sign = null) {
    const m = matIdx === null ? pick(buildingVariants) : buildingVariants[matIdx % buildingVariants.length];
    const mats = [m, m, roofMat, darkMat, m, m];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
    mesh.position.set(x, h / 2, z); mesh.castShadow = true; mesh.receiveShadow = true;
    cityGroup.add(mesh);
    addCollider(x, z, w, d, h); addAnchors(x, z, w, d, h);
    rooftopProps(x, z, w, d, h);
    if (sign) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w * 0.92, 20), 3.4),
        new THREE.MeshStandardMaterial({ map: signTexture(sign.text, sign.bg, sign.fg, sign.sub || ''), emissive: 0xffffff, emissiveMap: signTexture(sign.text, sign.bg, sign.fg, sign.sub || ''), emissiveIntensity: 0.55 }));
      s.position.set(x, Math.min(h - 3, 9), z + d / 2 + 0.08); cityGroup.add(s);
    }
    return mesh;
  }

  // ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(560, 560), new THREE.MeshStandardMaterial({ color: 0x55604f, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; cityGroup.add(ground);

  // roads
  const asphaltTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#33373d'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${Math.random()<0.5?'0,0,0':'255,255,255'},${Math.random()*0.09})`; g.fillRect(Math.random()*w, Math.random()*h, 2, 2); }
  });
  const roadMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 1 });
  asphaltTex.repeat.set(3, 60);
  const roadLineMat = new THREE.MeshStandardMaterial({ color: 0xf5d76e, roughness: 0.9 });
  ROADS.forEach(c => {
    const rv = new THREE.Mesh(new THREE.PlaneGeometry(17, EXT * 2 + 10), roadMat);
    rv.rotation.x = -Math.PI / 2; rv.rotation.z = Math.PI / 2; rv.position.set(c, 0.03, 0); rv.receiveShadow = true; cityGroup.add(rv);
    const rh = new THREE.Mesh(new THREE.PlaneGeometry(EXT * 2 + 10, 17), roadMat);
    rh.rotation.x = -Math.PI / 2; rh.position.set(0, 0.035, c); rh.receiveShadow = true; cityGroup.add(rh);
    // centre dashes
    for (let p = -EXT; p < EXT; p += 12) {
      const d1 = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 5), roadLineMat);
      d1.rotation.x = -Math.PI / 2; d1.position.set(c, 0.055, p); cityGroup.add(d1);
      const d2 = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.35), roadLineMat);
      d2.rotation.x = -Math.PI / 2; d2.position.set(p, 0.056, c); cityGroup.add(d2);
    }
    // sidewalks
    [-10.2, 10.2].forEach(off => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(3, 0.14, EXT * 2), new THREE.MeshStandardMaterial({ color: 0x9aa0a3, roughness: 1 }));
      sw.position.set(c + off, 0.07, 0); sw.receiveShadow = true; cityGroup.add(sw);
      const sw2 = new THREE.Mesh(new THREE.BoxGeometry(EXT * 2, 0.14, 3), sw.material);
      sw2.position.set(off, 0.07, c); cityGroup.add(sw2);
    });
    // street lights
  });
  const lampPositions = [];
  ROADS.forEach(c => { for (let p = -220; p <= 220; p += 44) { lampPositions.push([c - 9.5, p]); lampPositions.push([c + 9.5, p + 22]); lampPositions.push([p, c - 9.5]); lampPositions.push([p + 22, c + 9.5]); } });
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.13, 6.2, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.7, metalness: 0.5 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampPositions.length);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffca6a, emissiveIntensity: 0.0 });
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.32, 10, 8), bulbMat, lampPositions.length);
  { const dummy = new THREE.Object3D();
    lampPositions.forEach(([x, z], i) => {
      dummy.position.set(x, 3.1, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); poles.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, 6.35, z); dummy.updateMatrix(); bulbs.setMatrixAt(i, dummy.matrix);
    });
  }
  cityGroup.add(poles, bulbs);

  // trees (instanced)
  const treeSpots = [];
  ROADS.forEach(c => { for (let p = -218; p <= 218; p += 27) { if (Math.abs(p % 80) > 14) treeSpots.push([c + pick([-12.5, 12.5]), p + rr(-3, 3)]); if (Math.abs(p % 80) > 14) treeSpots.push([p + rr(-3, 3), c + pick([-12.5, 12.5])]); } });
  for (let i = 0; i < 26; i++) treeSpots.push([-120 + rr(-26, 26), 120 + rr(-26, 26)]); // park
  const trunkIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 2.4, 7), new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 1 }), treeSpots.length);
  const folIM = new THREE.InstancedMesh(new THREE.SphereGeometry(1.7, 10, 8), new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 1 }), treeSpots.length);
  const fol2IM = new THREE.InstancedMesh(new THREE.SphereGeometry(1.25, 10, 8), new THREE.MeshStandardMaterial({ color: 0x388e3c, roughness: 1 }), treeSpots.length);
  { const dummy = new THREE.Object3D();
    treeSpots.forEach(([x, z], i) => {
      const s = rr(0.85, 1.5);
      dummy.position.set(x, 1.2 * s, z); dummy.scale.setScalar(s); dummy.rotation.set(0, rr(0, 3), 0); dummy.updateMatrix(); trunkIM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, (2.4 + 1.3) * s, z); dummy.updateMatrix(); folIM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x + rr(-0.7, 0.7), (2.4 + 2.6) * s, z + rr(-0.7, 0.7)); dummy.scale.setScalar(s * rr(0.8, 1.1)); dummy.updateMatrix(); fol2IM.setMatrixAt(i, dummy.matrix);
    });
  }
  trunkIM.castShadow = folIM.castShadow = true;
  cityGroup.add(trunkIM, folIM, fol2IM);

  // flyover across north road z=-160
  const flyMat = new THREE.MeshStandardMaterial({ color: 0x6d747c, roughness: 0.95 });
  const fly = new THREE.Mesh(new THREE.BoxGeometry(EXT * 2, 0.7, 13), flyMat);
  fly.position.set(0, 10, -160); fly.castShadow = true; fly.receiveShadow = true; cityGroup.add(fly);
  const flyEdge = new THREE.Mesh(new THREE.BoxGeometry(EXT * 2, 0.8, 0.4), new THREE.MeshStandardMaterial({ color: 0xe23237 }));
  flyEdge.position.set(0, 10.7, -166.4); cityGroup.add(flyEdge);
  const flyEdge2 = flyEdge.clone(); flyEdge2.position.z = -153.6; cityGroup.add(flyEdge2);
  for (let x = -220; x <= 220; x += 36) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(2.2, 10, 9), flyMat);
    pil.position.set(x, 5, -160); pil.castShadow = true; cityGroup.add(pil);
    addCollider(x, -160, 2.6, 9.4, 10);
  }
  colliders.push({ x1: -EXT, x2: EXT, z1: -166.5, z2: -153.5, top: 10.35, flyover: true });

  // reserved areas
  const reserved = [
    { x1: -152, x2: -88, z1: 88, z2: 152 },    // park SW
    { x1: -72, x2: -8, z1: 8, z2: 72 },        // market
    { x1: 92, x2: 148, z1: 12, z2: 68 },       // lab
    { x1: -148, x2: -92, z1: -68, z2: -12 },   // police
    { x1: 92, x2: 148, z1: -148, z2: -92 },    // hospital
    { x1: 166, x2: 218, z1: 92, z2: 154 },     // warehouse
    { x1: 12, x2: 68, z1: -68, z2: -12 },      // tower
    { x1: 166, x2: 218, z1: -68, z2: -12 },    // construction
  ];
  const inReserved = (x, z, pad = 4) => reserved.some(r => x > r.x1 - pad && x < r.x2 + pad && z > r.z1 - pad && z < r.z2 + pad);

  // generic buildings in block cells
  const segments = [[-215, -171], [-149, -91], [-69, -11], [11, 69], [91, 149], [171, 215]];
  segments.forEach(([sx1, sx2]) => segments.forEach(([sz1, sz2]) => {
    const cx = (sx1 + sx2) / 2, cz = (sz1 + sz2) / 2;
    const cells = [[-14, -14], [14, -14], [-14, 14], [14, 14]];
    cells.forEach(([ox, oz]) => {
      const x = cx + ox + rr(-3, 3), z = cz + oz + rr(-3, 3);
      if (inReserved(x, z, 16)) return;
      if (rand() < 0.18) return; // empty plot
      const bioc = Math.hypot(x, z);
      const hBase = THREE.MathUtils.clamp(52 - bioc * 0.16, 11, 46);
      const h = rr(hBase * 0.55, hBase * 1.25);
      const w = rr(15, 24), d = rr(15, 24);
      building(x, z, w, d, h);
    });
  }));

  // ---- landmarks ----
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf2b33d, roughness: 0.4, emissive: 0x442a00, emissiveIntensity: 0.4 });
  // Police station
  building(-120, -40, 30, 22, 17, 1, { text: 'रुद्रपुर पुलिस थाना', bg: '#123a7d', fg: '#ffffff', sub: 'POLICE STATION' });
  landmarks.police = new THREE.Vector3(-120, 0, -22);
  // Hospital
  building(120, -120, 30, 24, 26, 2, { text: 'सिविल अस्पताल', bg: '#f4f6f7', fg: '#c0392b' });
  { const cross = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: 0xe23237, emissive: 0x660000, emissiveIntensity: 0.6 });
    const a = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.4, 0.4), m); const b = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.4, 0.4), m);
    cross.add(a, b); cross.position.set(120, 28.5, -107.7); cityGroup.add(cross); }
  landmarks.hospital = new THREE.Vector3(120, 0, -102);
  // Lab
  building(120, 40, 28, 24, 21, 3, { text: 'रुद्रपुर रिसर्च लैब', bg: '#0f3d3e', fg: '#7dffd4', sub: 'DR. JHATKA LAB' });
  landmarks.lab = new THREE.Vector3(120, 0, 58);
  landmarks.labDoor = new THREE.Vector3(120, 0, 53);
  // Warehouse (wide, corrugated)
  {
    const corrTex = canvasTex(256, 128, (g, w, h) => {
      g.fillStyle = '#7a6a58'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 14) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, 0, 5, h); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 6, 0, 3, h); }
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(90,40,10,${Math.random()*0.25})`; g.fillRect(Math.random()*w, Math.random()*h, 8, 5); }
    });
    const wm = new THREE.MeshStandardMaterial({ map: corrTex, roughness: 0.9, metalness: 0.25 });
    const wh = new THREE.Mesh(new THREE.BoxGeometry(38, 10, 26), [wm, wm, roofMat, darkMat, wm, wm]);
    wh.position.set(192, 5, 123); wh.castShadow = true; wh.receiveShadow = true; cityGroup.add(wh);
    addCollider(192, 123, 38, 26, 10); addAnchors(192, 123, 38, 26, 10);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.2), new THREE.MeshStandardMaterial({ map: signTexture('गोदाम क्षेत्र', '#5b3413', '#ffd9a0', 'NO ENTRY'), emissive: 0xffffff, emissiveMap: signTexture('गोदाम क्षेत्र', '#5b3413', '#ffd9a0', 'NO ENTRY'), emissiveIntensity: 0.4 }));
    s.rotation.y = -Math.PI / 2; s.position.set(172.9, 8, 123); cityGroup.add(s);
    // crates & barrels yard
    for (let i = 0; i < 10; i++) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(rr(1.4, 2.2), rr(1.2, 2), rr(1.4, 2.2)), new THREE.MeshStandardMaterial({ color: pick([0x8a6d3b, 0x707b7c, 0x935116]), roughness: 1 }));
      crate.position.set(rr(168, 178), 1, rr(100, 146)); crate.rotation.y = rr(0, 3); crate.castShadow = true; cityGroup.add(crate);
      addCollider(crate.position.x, crate.position.z, 2, 2, crate.position.y + 1);
    }
  }
  landmarks.warehouse = new THREE.Vector3(176, 0, 123);
  landmarks.warehouseYard = new THREE.Vector3(170, 0, 123);
  // Tower (Rambha HQ / final machine) — tallest
  {
    const glassTex = buildingTexture('#2c3550', 0.45);
    const gm = new THREE.MeshStandardMaterial({ map: glassTex, roughness: 0.35, metalness: 0.55 });
    const tw = new THREE.Mesh(new THREE.BoxGeometry(24, 92, 24), [gm, gm, roofMat, darkMat, gm, gm]);
    tw.position.set(40, 46, -40); tw.castShadow = true; tw.receiveShadow = true; cityGroup.add(tw);
    addCollider(40, -40, 24, 24, 92); addAnchors(40, -40, 24, 24, 92);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(18, 3.4), new THREE.MeshStandardMaterial({ map: signTexture('राम्भा टावर', '#2b1055', '#e6ccff'), emissive: 0x9b59ff, emissiveMap: signTexture('राम्भा टावर', '#2b1055', '#e6ccff'), emissiveIntensity: 0.5 }));
    s.position.set(40, 80, -27.9); cityGroup.add(s);
    const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff2244, emissive: 0xff2244, emissiveIntensity: 2 });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 10), beaconMat);
    beacon.position.set(40, 94.5, -40); cityGroup.add(beacon);
    cityGroup.userData.towerBeaconMat = beaconMat;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.7, 7, 8), darkMat);
    spire.position.set(40, 95, -40); cityGroup.add(spire);
    anchors.push(new THREE.Vector3(40, 97, -40));
  }
  landmarks.tower = new THREE.Vector3(40, 0, -40);
  landmarks.towerBase = new THREE.Vector3(40, 0, -16);
  landmarks.towerRoof = new THREE.Vector3(40, 92, -40);
  landmarks.towerPlaza = new THREE.Vector3(40, 0, -8);

  // construction site (tower scaffolds area, mission5 platforms region keep simple)
  {
    const craneBase = new THREE.Mesh(new THREE.BoxGeometry(4, 30, 4), new THREE.MeshStandardMaterial({ color: 0xd68910, roughness: 0.7 }));
    craneBase.position.set(200, 15, -55); craneBase.castShadow = true; cityGroup.add(craneBase);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(26, 1.2, 1.2), craneBase.material);
    arm.position.set(190, 30, -55); cityGroup.add(arm);
    addCollider(200, -55, 4.4, 4.4, 30);
    for (let i = 0; i < 6; i++) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(rr(4, 7), rr(2, 4), rr(3, 5)), new THREE.MeshStandardMaterial({ color: 0x99a3a4, roughness: 1 }));
      block.position.set(rr(175, 212), 1.5, rr(-62, -18)); block.castShadow = true; cityGroup.add(block);
      addCollider(block.position.x, block.position.z, 6, 4, 3);
    }
  }
  landmarks.construction = new THREE.Vector3(192, 0, -40);

  // ---- park (SW) ----
  landmarks.park = new THREE.Vector3(-120, 0, 120);
  landmarks.parkBench = new THREE.Vector3(-114, 0, 112);
  {
    const pathMat = new THREE.MeshStandardMaterial({ color: 0xcbb59a, roughness: 1 });
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(56, 5), pathMat); p1.rotation.x = -Math.PI/2; p1.position.set(-120, 0.045, 120); p1.receiveShadow = true; cityGroup.add(p1);
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(5, 56), pathMat); p2.rotation.x = -Math.PI/2; p2.position.set(-120, 0.045, 120); cityGroup.add(p2);
    const pond = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshStandardMaterial({ color: 0x2e86c1, roughness: 0.25, metalness: 0.4, transparent: true, opacity: 0.9 }));
    pond.rotation.x = -Math.PI/2; pond.position.set(-100, 0.05, 138); cityGroup.add(pond);
    for (let i = 0; i < 7; i++) {
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.7), new THREE.MeshStandardMaterial({ color: 0x7b4b26, roughness: 0.9 })); seat.position.y = 0.55;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 0.12), seat.material); back.position.set(0, 1.0, -0.32);
      bench.add(seat, back); bench.position.set(-120 + rr(-24, 24), 0, 120 + rr(-24, 24)); bench.rotation.y = rr(0, 6.3);
      bench.traverse(m => { if (m.isMesh) m.castShadow = true; }); cityGroup.add(bench);
    }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.6), new THREE.MeshStandardMaterial({ map: signTexture('रुद्र पार्क', '#14532d', '#d9f99d'), emissive: 0xffffff, emissiveMap: signTexture('रुद्र पार्क', '#14532d', '#d9f99d'), emissiveIntensity: 0.35, side: THREE.DoubleSide }));
    sign.position.set(-120, 3.4, 92.5); cityGroup.add(sign);
    [-4, 4].forEach(dx => { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.4, 8), poleMat); post.position.set(-120 + dx, 1.7, 92.5); cityGroup.add(post); });
  }

  // ---- market (shops + stalls) ----
  landmarks.market = new THREE.Vector3(-40, 0, 40);
  landmarks.marketCenter = new THREE.Vector3(-40, 0, 40);
  {
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(58, 58), new THREE.MeshStandardMaterial({ color: 0xa08b6d, roughness: 1 }));
    plaza.rotation.x = -Math.PI/2; plaza.position.set(-40, 0.04, 40); plaza.receiveShadow = true; cityGroup.add(plaza);
    const shopNames = [['चाय भंडार','chाय'],['मोबाइल ज़ोन',''],['कपड़े घर',''],['मिठाई महल',''],['फूल बाज़ार',''],['इलेक्ट्रॉनिक्स',''],['जूते चप्पल',''],['मसाला हाट','']];
    const shopCols = [['#b03a2e','#ffe9c9'],['#1a5276','#d6eaf8'],['#7d3c98','#f5d7ff'],['#935116','#ffe9b0'],['#b9770e','#fff3c4'],['#117864','#c8f7dc'],['#884ea0','#fdebd0'],['#ba4a00','#ffe5b4']];
    // perimeter low shops
    for (let i = 0; i < 8; i++) {
      const side = i % 4, k = Math.floor(i / 4);
      const off = -16 + k * 32;
      let x = -40, z = 40;
      if (side === 0) { x = -40 + off; z = 11; } if (side === 1) { x = -40 + off; z = 69; }
      if (side === 2) { x = -69; z = 40 + off; } if (side === 3) { x = -11; z = 40 + off; }
      const w = side < 2 ? 22 : 9, d = side < 2 ? 9 : 22;
      const [bg, fg] = shopCols[i];
      const b = building(x, z, w, d, rr(7, 10), i, { text: shopNames[i][0], bg, fg });
      b.rotation.y = 0;
    }
    // stalls with colourful canopies & fruit piles
    const canopyCols = [0xe74c3c, 0xf39c12, 0x2ecc71, 0x3498db, 0x9b59b6, 0xe67e22];
    for (let i = 0; i < 9; i++) {
      const x = -40 + rr(-20, 20), z = 40 + rr(-20, 20);
      if (Math.hypot(x + 40, z - 40) < 7) continue;
      const stall = new THREE.Group(); stall.position.set(x, 0, z); stall.rotation.y = rr(0, Math.PI);
      const table = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 1.8), new THREE.MeshStandardMaterial({ color: 0x7b4b26, roughness: 1 }));
      table.position.y = 0.5; stall.add(table);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 2.6), new THREE.MeshStandardMaterial({ color: canopyCols[i % canopyCols.length], roughness: 0.9 }));
      canopy.position.y = 2.6; canopy.rotation.z = 0.12; stall.add(canopy);
      [-1.7, 1.7].forEach(dx => [-0.9, 0.9].forEach(dz => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), poleMat); pole.position.set(dx, 1.3, dz); stall.add(pole);
      }));
      for (let f = 0; f < 7; f++) {
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshStandardMaterial({ color: pick([0xff8c00, 0xff2222, 0x7bed9f, 0xffd32a]), roughness: 0.6 }));
        fruit.position.set(rr(-1.3, 1.3), 1.12, rr(-0.6, 0.6)); stall.add(fruit);
      }
      stall.traverse(m => { if (m.isMesh) m.castShadow = true; });
      cityGroup.add(stall);
      addCollider(x, z, 3.6, 2.2, 1.05);
    }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 3), new THREE.MeshStandardMaterial({ map: signTexture('रुद्रपुर मार्केट', '#7b1a1a', '#ffd98a'), emissive: 0xffffff, emissiveMap: signTexture('रुद्रपुर मार्केट', '#7b1a1a', '#ffd98a'), emissiveIntensity: 0.45, side: THREE.DoubleSide }));
    sign.position.set(-40, 5.2, 8.2); cityGroup.add(sign);
  }

  // clouds
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });
  for (let i = 0; i < 10; i++) {
    const cl = new THREE.Group();
    for (let j = 0; j < 4; j++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(rr(5, 11), 10, 8), cloudMat);
      s.position.set(j * rr(4, 7) - 8, rr(-1, 1), rr(-3, 3)); s.scale.y = 0.42; cl.add(s);
    }
    cl.position.set(rr(-260, 260), rr(105, 140), rr(-260, 260)); clouds.add(cl);
  }
  cityGroup.add(clouds);
  landmarks.cloudMat = cloudMat;

  // rain
  const RAIN_N = 1600;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(RAIN_N * 3);
  for (let i = 0; i < RAIN_N; i++) { rainPos[i*3] = rr(-45, 45); rainPos[i*3+1] = rr(0, 45); rainPos[i*3+2] = rr(-45, 45); }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xaac8e8, size: 0.14, transparent: true, opacity: 0.75 }));
  rain.visible = false; rain.frustumCulled = false; scene.add(rain);

  // traffic
  const vehicles = [];
  function addTraffic(type, count) {
    for (let i = 0; i < count; i++) {
      const mesh = makeVehicleMesh(type);
      scene.add(mesh);
      const vertical = rand() < 0.55;
      const road = pick(ROADS);
      const dir = rand() < 0.5 ? 1 : -1;
      const lane = (vertical ? 1 : -1) * dir * 4.2; // right-hand-ish
      const v = {
        mesh, type, vertical, dir,
        fixed: road + lane,
        pos: rr(-225, 225),
        speed: type === 'bus' ? rr(7, 9.5) : type === 'bike' ? rr(11, 15) : type === 'auto' ? rr(7.5, 10.5) : rr(9, 13),
      };
      vehicles.push(v);
    }
  }
  addTraffic('car', 15); addTraffic('auto', 9); addTraffic('bus', 3); addTraffic('bike', 6);
  const policeCar = makeVehicleMesh('police'); scene.add(policeCar);

  // pedestrians
  const pedestrians = [];
  for (let i = 0; i < 18; i++) {
    const mesh = makeSimplePedestrian(); scene.add(mesh);
    const cx = pick([-120, -40, 40, 120, 190]), cz = pick([-120, -40, 40, 120]);
    pedestrians.push({
      mesh, cx: cx + rr(-6, 6), cz: cz + rr(-6, 6),
      hw: rr(20, 30), hd: rr(20, 30), t: rand(), speed: rr(0.008, 0.016) * (rand() < 0.5 ? 1 : -1),
      phase: rr(0, 6.3),
    });
  }

  function groundHeightAt(x, z, feetY) {
    let g = 0;
    for (const c of colliders) {
      if (x >= c.x1 - 0.3 && x <= c.x2 + 0.3 && z >= c.z1 - 0.3 && z <= c.z2 + 0.3) {
        if (c.top <= feetY + 0.75 && c.top > g) g = c.top;
      }
    }
    return g;
  }

  let rainOn = false;
  function update(dt, elapsed, playerPos) {
    // traffic
    for (const v of vehicles) {
      v.pos += v.dir * v.speed * dt;
      if (v.pos > EXT + 14) v.pos = -EXT - 14;
      if (v.pos < -EXT - 14) v.pos = EXT + 14;
      if (v.vertical) {
        v.mesh.position.set(v.fixed, 0, v.pos);
        v.mesh.rotation.y = v.dir > 0 ? Math.PI / 2 : -Math.PI / 2; // local +X forward -> -Z/+Z
        // vehicle forward local +X: rotate so +X maps to dir*Z
        v.mesh.rotation.y = v.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        v.mesh.position.set(v.pos, 0, v.fixed);
        v.mesh.rotation.y = v.dir > 0 ? 0 : Math.PI;
      }
      if (v.mesh.userData.wheels) v.mesh.userData.wheels.forEach(w => { w.rotation.x += (v.speed * dt) / 0.34; });
      if (v.mesh.userData.rider) { const ph = elapsed * 9 + v.pos; v.mesh.userData.rider.userData.legs[0].rotation.x = Math.sin(ph) * 0.5; v.mesh.userData.rider.userData.legs[1].rotation.x = -Math.sin(ph) * 0.5; }
    }
    if (policeCar.userData.policeBar) policeCar.userData.policeBar.material.emissiveIntensity = (Math.sin(elapsed * 8) > 0 ? 2.2 : 0.25);
    // pedestrians perimeter walk
    for (const p of pedestrians) {
      p.t += p.speed * dt * 2.2;
      const per = 2 * (2 * p.hw + 2 * p.hd); let d = ((p.t % 1) + 1) % 1 * ((2 * p.hw + 2 * p.hd) * 2);
      if (p.speed < 0) d = ((2 * p.hw + 2 * p.hd) * 2) - d;
      let x, z, ang;
      const segW = 2 * p.hw, segD = 2 * p.hd;
      if (d < segW) { x = p.cx - p.hw + d; z = p.cz - p.hd; ang = Math.PI / 2; }
      else if (d < segW + segD) { x = p.cx + p.hw; z = p.cz - p.hd + (d - segW); ang = Math.PI; }
      else if (d < segW * 2 + segD) { x = p.cx + p.hw - (d - segW - segD); z = p.cz + p.hd; ang = -Math.PI / 2; }
      else { x = p.cx - p.hw; z = p.cz + p.hd - (d - segW * 2 - segD); ang = 0; }
      p.mesh.position.set(x, 0, z); p.mesh.rotation.y = ang;
      const ph = elapsed * 8 * Math.abs(p.speed) * 60 + p.phase;
      p.mesh.userData.legs[0].rotation.x = Math.sin(ph) * 0.55;
      p.mesh.userData.legs[1].rotation.x = -Math.sin(ph) * 0.55;
    }
    // clouds drift
    clouds.children.forEach((cl, i) => { cl.position.x += dt * (1 + i * 0.12); if (cl.position.x > 300) cl.position.x = -300; });
    // tower beacon pulse
    if (cityGroup.userData.towerBeaconMat) cityGroup.userData.towerBeaconMat.emissiveIntensity = 1.1 + Math.sin(elapsed * 2.4) * 0.9;
    // rain follow player
    if (rainOn && playerPos) {
      rain.position.set(playerPos.x, playerPos.y, playerPos.z);
      const arr = rainGeo.attributes.position.array;
      for (let i = 0; i < RAIN_N; i++) {
        arr[i*3+1] -= dt * 34;
        if (arr[i*3+1] < -playerPos.y - 2) { arr[i*3+1] = rr(28, 45); arr[i*3] = rr(-45, 45); arr[i*3+2] = rr(-45, 45); }
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
  }

  function setNightFactor(f) {
    bulbMat.emissiveIntensity = f * 2.4;
    vehicles.forEach(v => { const L = v.mesh.userData.lights; if (L) { L.headMat.emissiveIntensity = 0.4 + f * 2.2; L.tailMat.emissiveIntensity = 0.5 + f * 1.6; } });
    cloudMat.opacity = 0.55 - f * 0.3;
    cloudMat.color.setRGB(1 - f * 0.55, 1 - f * 0.5, 1 - f * 0.38);
  }
  function setWeather(mode) {
    rainOn = mode === 'rain'; rain.visible = rainOn;
  }

  // extra platform helper (scaffolds for missions)
  function addPlatform(x, y, z, w, d, color = 0x8a6d3b) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
    m.position.set(x, y - 0.18, z); m.castShadow = true; m.receiveShadow = true; scene.add(m);
    const c = { x1: x - w/2, x2: x + w/2, z1: z - d/2, z2: z + d/2, top: y };
    colliders.push(c);
    return { mesh: m, collider: c };
  }
  function removeCollider(c) { const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1); }

  return {
    colliders, anchors, landmarks, vehicles, policeCar,
    groundHeightAt, update, setNightFactor, setWeather, addPlatform, removeCollider,
    bulbMat,
  };
}
