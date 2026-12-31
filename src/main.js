// ============================================================
// THE LAST SACRIFICE — main game (Three.js)
// Original superhero: जाल-वीर. City: Rudrapur.
// ============================================================
import * as THREE from 'three';
import { createCity, makeCharacter } from './city.js';
import { DIALOGUES, SPEAKERS, MISSION_META, CREDITS_TEXT } from './story.js';
import { gameAudio } from './audio.js';

const $ = id => document.getElementById(id);
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rand = (a, b) => a + Math.random() * (b - a);
const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const dist3D = (a, b) => a.distanceTo(b);
const SAVE_KEY = 'tls_save_v1', SET_KEY = 'tls_settings_v1';

// ---------------- settings & state ----------------
function defaultSettings() { return { quality: 'high', volMaster: 80, volMusic: 50, volSfx: 85, subtitles: true, shake: true, weather: 'clear' }; }
let SET = defaultSettings();
try { const s = JSON.parse(localStorage.getItem(SET_KEY)); if (s) SET = Object.assign(defaultSettings(), s); } catch (e) {}
function saveSettings() { try { localStorage.setItem(SET_KEY, JSON.stringify(SET)); } catch (e) {} }

function defaultState() {
  return {
    missionProgress: 1, currentMission: 1, completedMissions: [],
    kashishSaved: false, kashishRescued: false, kashishAlly: false, kashishCaptured: false,
    relationshipScore: 50, heroReputation: 0, score: 0,
    evidenceCollected: 0, identityExposure: 0,
    unlockedUpgrades: [], rahulSuspicion: false, sacrificed: false,
    endedFreeRoam: false, gameHour: 10.5,
    playerPos: null, playerYaw: 0, heroAtSave: false,
  };
}
let S = defaultState();
let hasSave = false;
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) { S = Object.assign(defaultState(), JSON.parse(raw)); hasSave = true; }
} catch (e) {}
function saveGame() {
  try {
    if (playerMesh) {
      S.playerPos = { x: playerMesh.position.x, y: playerMesh.position.y, z: playerMesh.position.z };
      S.playerYaw = playerMesh.rotation.y; S.heroAtSave = playerIsHero;
    }
    S.gameHour = gameHour;
    localStorage.setItem(SAVE_KEY, JSON.stringify(S));
    hasSave = true; refreshContinueBtn();
  } catch (e) {}
}
function eraseSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  S = defaultState(); hasSave = false; refreshContinueBtn();
}

// ---------------- renderer / scene ----------------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
$('app').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b5dd);
scene.fog = new THREE.FogExp2(0x9db8d8, 0.0016);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 900);
camera.position.set(-140, 40, 170);

const hemi = new THREE.HemisphereLight(0xbdd7ff, 0x4a4238, 0.75); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe8b8, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -95; sun.shadow.camera.right = 95; sun.shadow.camera.top = 95; sun.shadow.camera.bottom = -95;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 320; sun.shadow.bias = -0.0006;
scene.add(sun); scene.add(sun.target);
const flashLight = new THREE.PointLight(0xffaa33, 0, 30); scene.add(flashLight);

// a light for dialogue close-ups
const fillLight = new THREE.PointLight(0xffe0b8, 0, 25); scene.add(fillLight);

const city = createCity(scene);
const L = city.landmarks;

// ---------------- player ----------------
const heroMesh = makeCharacter({ hero: true, shirt: 0xb01e28, pants: 0x2742a8, maskColor: 0xb01e28 });
const civilMesh = makeCharacter({ hero: false, shirt: 0x2e5f8a, pants: 0x39435f, shoes: 0xf0f0f0, hair: 0x120c08 });
scene.add(heroMesh, civilMesh);
let playerMesh = heroMesh;
let playerIsHero = true;
heroMesh.position.set(-114, 0, 112); civilMesh.position.copy(heroMesh.position);
civilMesh.visible = false;

const P = {
  vel: V3(), grounded: false, climbing: false, walkPhase: 0,
  hp: 100, energy: 100, attackCd: 0, attackT: 0, attackIdx: 0, combo: 0, comboT: 0,
  dodgeT: 0, dodgeCd: 0, dodgeDir: V3(0, 0, 1), iframes: 0,
  lastHurtAt: -99, lastEnergyUse: -99, dead: false, shake: 0, empCd: 0,
  jumpCutDone: false,
};
let wallHit = false, wallNormal = V3();
let checkpoint = V3(-114, 0, 112);

function maxHp() { return 100 + (S.unlockedUpgrades.includes('armor') ? 30 : 0); }
function maxEnergy() { return S.unlockedUpgrades.includes('web2') ? 145 : 100; }
function attackDamage() { return S.unlockedUpgrades.includes('strike2') ? 44 : 32; }

// ---------------- named characters ----------------
function makeNamed(opts) { const m = makeCharacter(opts); m.visible = false; scene.add(m); return m; }
const kashishMesh = makeNamed({ female: true, shirt: 0xd6336c, pants: 0x2456a8, hair: 0x140a06, scale: 0.97 });
const tilluMesh = makeNamed({ shirt: 0xf2b33d, pants: 0x5d4037, hair: 0x2a1a0c, scale: 0.98 });
const jatkaMesh = makeNamed({ shirt: 0xf2f2ea, pants: 0x707b7c, hair: 0xcfcfcf, scale: 1.02 });
const chewingumMesh = makeNamed({ shirt: 0x9c8b5e, pants: 0x453c2a, hair: 0x0d0d0d, scale: 1.03 });
const rambhaMesh = makeNamed({ female: true, shirt: 0x35104f, pants: 0x17121f, hair: 0x0a0614, scale: 1.0 });
const rahulMesh = makeNamed({ shirt: 0x1b1b24, pants: 0x111116, hair: 0x0c0a08, scale: 1.06 });
const named = { kashish: kashishMesh, tillu: tilluMesh, jatka: jatkaMesh, chewingum: chewingumMesh, rambha: rambhaMesh, rahul: rahulMesh };
// accessories
{
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x8a6d3b, roughness: 0.9 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.05, 14), hatMat); brim.position.y = 0.16;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.2, 14), hatMat); top.position.y = 0.26;
  const hg = tilluMesh.userData.parts.headG; hg.add(brim, top);
  const cam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.17, 0.14), new THREE.MeshStandardMaterial({ color: 0x222831, roughness: 0.4, metalness: 0.4 }));
  cam.position.set(0, -0.62, 0.16); tilluMesh.userData.parts.armR.add(cam);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.3 });
  [-1, 1].forEach(s => { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 6, 14), glassMat); ring.position.set(s * 0.085, 0.02, 0.2); jatkaMesh.userData.parts.headG.add(ring); });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x1d3f7d, roughness: 0.8 });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.13, 14), capMat); cap.position.y = 0.19;
  const peak = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.2), capMat); peak.position.set(0, 0.14, 0.26);
  chewingumMesh.userData.parts.headG.add(cap, peak);
  const gold = new THREE.MeshStandardMaterial({ color: 0xffd700, roughness: 0.25, metalness: 0.8 });
  const circ = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 14), gold); circ.position.set(0, 0.13, 0.2); rambhaMesh.userData.parts.headG.add(circ);
  const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), new THREE.MeshStandardMaterial({ color: 0xb44dff, emissive: 0x7a00ff, emissiveIntensity: 0.9 }));
  jewel.position.set(0, 1.42, 0.22); rambhaMesh.userData.parts.body.add(jewel);
}
// hologram Rambha
const rambhaHolo = makeCharacter({ female: true, shirt: 0x6a2fb8, pants: 0x3b1254, hair: 0x2a0a44 });
rambhaHolo.visible = false; scene.add(rambhaHolo);
rambhaHolo.traverse(m => {
  if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.62; m.material.emissive = new THREE.Color(0x6622bb); m.material.emissiveIntensity = 0.55; m.castShadow = false; }
});

// Kashish cage (persistent)
const cageGroup = new THREE.Group(); cageGroup.visible = false; scene.add(cageGroup);
{
  const barMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.35, metalness: 0.85 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 3.2), new THREE.MeshStandardMaterial({ color: 0x555c63, roughness: 0.8, metalness: 0.4 }));
  base.position.y = 0.12; cageGroup.add(base);
  for (let i = -3; i <= 3; i++) {
    [-1.5, 1.5].forEach(z => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.7, 6), barMat); b.position.set(i * 0.5, 1.5, z); cageGroup.add(b); });
    [-1.5, 1.5].forEach(x => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.7, 6), barMat); b.position.set(x, 1.5, i * 0.5); cageGroup.add(b); });
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.18, 3.3), barMat); top.position.y = 2.9; cageGroup.add(top);
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.12), new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0x553300, emissiveIntensity: 0.7, metalness: 0.6 }));
  lock.position.set(0, 1.45, 1.62); cageGroup.add(lock);
  cageGroup.traverse(m => { if (m.isMesh) m.castShadow = true; });
}

// ---------------- objective marker ----------------
const markerGroup = new THREE.Group(); scene.add(markerGroup);
const markerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 34, 14, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xffcf4d, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false }));
markerBeam.position.y = 17; markerGroup.add(markerBeam);
const markerDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.58),
  new THREE.MeshStandardMaterial({ color: 0xffcf4d, emissive: 0xbb8800, emissiveIntensity: 1.4, roughness: 0.3 }));
markerDiamond.position.y = 3.4; markerGroup.add(markerDiamond);
markerGroup.visible = false;
let objectiveTarget = null;

// ---------------- effects ----------------
const effects = []; // particle bursts
function spawnBurst(pos, color = 0xffaa33, count = 16, speed = 6, life = 0.55, size = 0.17, up = 0.4) {
  const geo = new THREE.BufferGeometry();
  const arr = new Float32Array(count * 3); const vels = [];
  for (let i = 0; i < count; i++) {
    arr[i * 3] = pos.x; arr[i * 3 + 1] = pos.y; arr[i * 3 + 2] = pos.z;
    const th = rand(0, Math.PI * 2), ph = Math.acos(rand(-1, 1)), sp = speed * rand(0.3, 1);
    vels.push(V3(Math.sin(ph) * Math.cos(th) * sp, Math.abs(Math.cos(ph)) * sp * up + sp * 0.25, Math.sin(ph) * Math.sin(th) * sp));
  }
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const mat = new THREE.PointsMaterial({ color, size, transparent: true, opacity: 1, depthWrite: false });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  effects.push({ pts, vels, life, maxLife: life, gravity: -7 });
}
function spawnFlash(pos, color = 0xffaa33, power = 60) {
  flashLight.position.copy(pos); flashLight.color.setHex(color); flashLight.intensity = power;
}
const tracers = [];
function spawnTracer(a, b, color = 0xffffff) {
  const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 }));
  scene.add(line); tracers.push({ line, life: 0.16 });
}
function explosionEffect(pos) {
  spawnBurst(pos, 0xff7722, 42, 11, 0.8, 0.3); spawnBurst(pos, 0xffcc44, 26, 7, 0.6, 0.24);
  spawnFlash(pos, 0xff8833, 90); gameAudio.explosion();
}

// web swing visuals
const webAnchorBlob = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }));
webAnchorBlob.visible = false; scene.add(webAnchorBlob);
const WEB_PTS = 14;
const webGeo = new THREE.BufferGeometry();
webGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(WEB_PTS * 3), 3));
const webLine = new THREE.Line(webGeo, new THREE.LineBasicMaterial({ color: 0xf5f8ff, transparent: true, opacity: 0.96 }));
webLine.visible = false; webLine.frustumCulled = false; scene.add(webLine);

// ---------------- entities ----------------
let enemies = [];          // objects {mesh,parts,type,hp,...}
let projectiles = [];
let missionProps = [];     // {group, spin, fire?, flickerLight?}
let extraPlatforms = [];   // {mesh, collider}
let walkers = [];          // fleeing civilians {mesh,to,speed}
let currentVan = null, currentConvoy = null;
let bossEnemy = null;
const projGeo = new THREE.SphereGeometry(0.17, 10, 8);
const projMat = new THREE.MeshBasicMaterial({ color: 0xff4455 });
const projGlowMat = new THREE.MeshBasicMaterial({ color: 0xffaa33 });

function makeHealthBar() {
  const g = new THREE.Group();
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.17), new THREE.MeshBasicMaterial({ color: 0x0a0d16, transparent: true, opacity: 0.78, depthTest: false }));
  const fgGeo = new THREE.PlaneGeometry(1.17, 0.11); fgGeo.translate(0.585, 0, 0);
  const fg = new THREE.Mesh(fgGeo, new THREE.MeshBasicMaterial({ color: 0xff4757, depthTest: false }));
  fg.position.set(-0.585, 0, 0.01);
  g.add(bg, fg); g.renderOrder = 20; bg.renderOrder = 19; fg.renderOrder = 21;
  g.visible = false; scene.add(g);
  return { g, fg };
}
function makeDroneMesh() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x39424e, roughness: 0.45, metalness: 0.6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), bodyMat); body.scale.set(1.25, 0.62, 1); g.add(body);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshStandardMaterial({ color: 0xff2233, emissive: 0xff2233, emissiveIntensity: 2.2 }));
  eye.position.set(0, -0.02, 0.55); g.add(eye); g.userData.eye = eye;
  const rotors = [];
  [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]].forEach(([x, z]) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.14), bodyMat);
    arm.position.set(x * 0.75, 0.18, z * 0.75); arm.rotation.y = Math.atan2(z, x); g.add(arm);
    const rg = new THREE.Group(); rg.position.set(x, 0.32, z); g.add(rg);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 14), new THREE.MeshStandardMaterial({ color: 0x222222, transparent: true, opacity: 0.5 }));
    const bl1 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.03, 0.1), new THREE.MeshStandardMaterial({ color: 0x111111 }));
    rg.add(disc, bl1); rotors.push(rg);
  });
  g.userData.rotors = rotors;
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.55, 8), bodyMat);
  gun.rotation.x = Math.PI / 2; gun.position.set(0, -0.28, 0.45); g.add(gun);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}
function spawnEnemy(pos, opts = {}) {
  const type = opts.type || 'goon';
  let mesh, parts = null;
  if (type === 'drone') {
    mesh = makeDroneMesh();
  } else if (type === 'boss') {
    mesh = rahulMesh; // Rahul himself is the boss
    parts = mesh.userData.parts;
    mesh.visible = true;
  } else {
    const brute = type === 'brute';
    mesh = makeCharacter({
      shirt: brute ? 0x8d5a2b : pick2([0x22262e, 0x3a2c22, 0x24333f, 0x40242e]),
      pants: pick2([0x1c1f26, 0x2c2620, 0x1f2a33]),
      hair: 0x0d0a08, scale: brute ? 1.24 : rand(0.96, 1.03),
    });
    parts = mesh.userData.parts;
    // face-cover band for goons
    if (!brute) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0x8c1d18, roughness: 0.9 }));
      band.position.set(0, -0.05, 0.19); parts.headG.add(band);
    }
    scene.add(mesh);
  }
  const y = pos.y !== undefined ? pos.y : 0;
  mesh.position.set(pos.x, y, pos.z);
  if (opts.faceTo) mesh.rotation.y = Math.atan2(opts.faceTo.x - pos.x, opts.faceTo.z - pos.z);
  const hp = opts.hp || (type === 'drone' ? 55 : type === 'brute' ? 190 : type === 'boss' ? 760 : 85);
  const bar = makeHealthBar();
  const e = {
    mesh, parts, type, hp, maxHp: hp, dead: false, deathT: 0,
    vel: V3(), vy: 0, attackCd: rand(0.3, 0.9), shootCd: rand(1, 2.4), walkPhase: rand(0, 6),
    home: mesh.position.clone(), baseY: y, hitFlash: 0, stunT: 0, bar,
    stealth: !!opts.stealth, alarmed: false, patrolPoints: opts.patrolPoints || null, patrolIdx: 0,
    speed: opts.speed || (type === 'brute' ? 3.4 : type === 'drone' ? 7.5 : 4.6),
    damage: opts.damage || (type === 'brute' ? 16 : type === 'boss' ? 15 : type === 'drone' ? 8 : 10),
    isBoss: type === 'boss', phase: 1, leapT: 5, leaping: false, removeAfter: 3.2,
    burstLeft: 3, flashMats: [],
  };
  if (parts) mesh.traverse(m => { if (m.isMesh && m.material && m.material.emissive) e.flashMats.push(m.material); });
  enemies.push(e);
  return e;
}
function pick2(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function removeEnemy(e) {
  scene.remove(e.mesh);
  if (e.type !== 'boss') { /* boss mesh is rahulMesh persistent */ }
  if (e.bar) { scene.remove(e.bar.g); }
  const i = enemies.indexOf(e); if (i >= 0) enemies.splice(i, 1);
  if (bossEnemy === e) bossEnemy = null;
}
function cleanupEnemies() {
  [...enemies].forEach(e => {
    if (e.type === 'boss') { e.mesh.visible = false; if (e.bar) scene.remove(e.bar.g); }
    else removeEnemy(e);
  });
  enemies = enemies.filter(e => e.type === 'boss' && false);
  if (bossEnemy && bossEnemy.type === 'boss') { scene.remove(bossEnemy.bar.g); bossEnemy = null; }
  [...projectiles].forEach(p => scene.remove(p.mesh));
  projectiles = [];
  hideBossBar();
}
function damageEnemy(e, dmg, fromPos, knock = 6) {
  if (e.dead) return;
  e.hp -= dmg; e.hitFlash = 0.14; e.alarmed = true; e.stealth = false;
  if (e.type === 'drone') {
    spawnBurst(e.mesh.position.clone().add(V3(0, 0.2, 0)), 0xffbb33, 8, 4, 0.35, 0.13);
  }
  if (fromPos && e.type !== 'drone') {
    const dir = e.mesh.position.clone().sub(fromPos); dir.y = 0; dir.normalize();
    e.vel.add(dir.multiplyScalar(knock)); e.vel.y = Math.max(e.vel.y, 1.5);
  }
  if (e.bar) e.bar.g.visible = e.hp < e.maxHp;
  if (e.hp <= 0) killEnemy(e);
  else if (e.isBoss) checkBossPhase(e);
}
function killEnemy(e) {
  e.dead = true; e.deathT = 0;
  const p = e.mesh.position.clone(); if (e.type === 'drone') p.y += 0.3;
  spawnBurst(p, e.type === 'drone' ? 0xff7722 : 0xff5555, e.type === 'drone' ? 34 : 18, e.type === 'drone' ? 9 : 5, 0.6, 0.2);
  spawnFlash(p, 0xff8844, 50);
  if (e.type === 'drone') { gameAudio.droneDown(); addScore(60); addRep(2); }
  else if (e.isBoss) { /* handled by mission */ }
  else { gameAudio.punch(); addScore(e.type === 'brute' ? 80 : 40); }
  if (e.bar) e.bar.g.visible = false;
}
function checkBossPhase(e) {
  const frac = e.hp / e.maxHp;
  if (e.phase === 1 && frac < 0.66) {
    e.phase = 2; e.speed = 6.2; e.damage = 18;
    toast('⚔ राहुल का चरण 2 — ड्रोन बुलाए!', 3);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      spawnEnemy(V3(e.mesh.position.x + Math.cos(a) * 9, e.mesh.position.y + 12, e.mesh.position.z + Math.sin(a) * 9), { type: 'drone' });
    }
    fireDialogue('m6_phase2', { freeze: false });
  } else if (e.phase === 2 && frac < 0.33) {
    e.phase = 3; e.speed = 7.4; e.damage = 21;
    toast('🔥 राहुल का अंतिम चरण — सावधान!', 3);
    fireDialogue('m6_phase3', { freeze: false });
  }
}
function fireDialogue(id, opts) {
  // fire-and-forget dialogue (radio lines during combat); replaces current if any
  showDialogue(id, opts).catch(() => {});
}

// ---------------- projectiles ----------------
function fireProjectile(from, toPos, speed = 19, dmg = 8, mat = projMat) {
  const mesh = new THREE.Mesh(projGeo, mat); mesh.position.copy(from); scene.add(mesh);
  const vel = toPos.clone().sub(from).normalize().multiplyScalar(speed);
  projectiles.push({ mesh, vel, life: 3.2, dmg });
}
function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i]; p.life -= dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    const pp = p.mesh.position;
    const gp = city.groundHeightAt(pp.x, pp.z, pp.y);
    let hit = p.life <= 0 || pp.y < gp + 0.15;
    if (!hit && dist3D(pp, playerMesh.position.clone().add(V3(0, 1.2, 0))) < 1.15) {
      damagePlayer(p.dmg, pp); hit = true;
    }
    if (hit) { spawnBurst(pp, 0xff6644, 8, 4, 0.35, 0.14); scene.remove(p.mesh); projectiles.splice(i, 1); }
  }
}

// ---------------- props & interactables ----------------
let activeInteract = null;
function makePropMesh(kind, color) {
  const g = new THREE.Group();
  if (kind === 'terminal') {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 0.7), new THREE.MeshStandardMaterial({ color: 0x39424e, roughness: 0.5, metalness: 0.5 }));
    ped.position.y = 0.6; g.add(ped);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0), new THREE.MeshStandardMaterial({ color: 0x0a2a33, emissive: color, emissiveIntensity: 1.3 }));
    scr.position.set(0, 1.65, 0.12); scr.rotation.x = -0.25; g.add(scr);
    const top2 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.9), ped.material); top2.position.y = 2.25; top2.rotation.x = -0.25; g.add(top2);
  } else if (kind === 'node') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 1.4, 10), new THREE.MeshStandardMaterial({ color: 0x2c2733, roughness: 0.5, metalness: 0.6 }));
    base.position.y = 0.7; g.add(base);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.8, roughness: 0.3 }));
    orb.position.y = 2.1; orb.userData.orb = true; g.add(orb);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.09, 8, 24), new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.8, roughness: 0.3 }));
    ring.position.y = 2.1; ring.rotation.x = Math.PI / 2.4; g.add(ring);
  } else if (kind === 'server') {
    for (let i = 0; i < 3; i++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.0, 0.9), new THREE.MeshStandardMaterial({ color: 0x232a35, roughness: 0.45, metalness: 0.55 }));
      box.position.set((i - 1) * 0.95, 1.0, 0); g.add(box);
      const led = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.12), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: 1.6 }));
      led.position.set((i - 1) * 0.95, 1.6, 0.46); g.add(led);
    }
  } else if (kind === 'fire') {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.0, 10), new THREE.MeshStandardMaterial({ color: 0xff6600, emissive: 0xcc4400, emissiveIntensity: 1.6, transparent: true, opacity: 0.9 }));
    cone.position.y = 1.5; cone.userData.fire = true; g.add(cone);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.0, 10), new THREE.MeshStandardMaterial({ color: 0xffcc33, emissive: 0xffaa00, emissiveIntensity: 2 }));
    inner.position.y = 1.1; inner.userData.fireInner = true; g.add(inner);
    const lt = new THREE.PointLight(0xff7722, 18, 16); lt.position.y = 2; g.add(lt); g.userData.light = lt;
  } else { // pickup diamond / phone
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.5, roughness: 0.25, metalness: 0.3 }));
    gem.position.y = 1.35; gem.userData.gem = true; g.add(gem);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.65, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0x39424e, roughness: 0.6, metalness: 0.4 }));
    ped.position.y = 0.45; g.add(ped);
  }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}
function spawnProp(pos, kind = 'pickup', color = 0xffcf4d) {
  const g = makePropMesh(kind, color);
  g.position.copy(pos); g.rotation.y = rand(0, 6.3); scene.add(g);
  const rec = { group: g, baseY: pos.y, fire: kind === 'fire' };
  missionProps.push(rec); return rec;
}
function cleanupProps() {
  missionProps.forEach(p => scene.remove(p.group));
  missionProps = [];
  extraPlatforms.forEach(p => { scene.remove(p.mesh); city.removeCollider(p.collider); });
  extraPlatforms = [];
  walkers.forEach(w => scene.remove(w.mesh)); walkers = [];
  activeInteract = null; $('interactPrompt').classList.add('hidden');
}
function addScaffold(x, y, z, w, d, color) {
  const p = city.addPlatform(x, y, z, w, d, color || 0x8a6d3b);
  extraPlatforms.push(p); return p;
}
function spawnCivilian(pos) {
  const m = makeCharacter({ shirt: pick2([0xc0392b, 0x2471a3, 0x1e8449, 0xb9770e, 0x7d3c98]), pants: pick2([0x2b3242, 0x4a3728]), female: Math.random() < 0.45 });
  m.position.copy(pos); scene.add(m); return m;
}

// ---------------- van & convoy ----------------
function makeVanMesh() {
  const g = new THREE.Group();
  const mat = (c, r = 0.6, m = 0.3) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.2, 2.3), mat(0xdfe3e8)); body.position.y = 1.55; g.add(body);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 2.2), mat(0x1b2631, 0.3, 0.6)); cab.position.set(3.2, 1.1, 0); g.add(cab);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.65, 0.5, 2.35), mat(0x922b21)); stripe.position.y = 1.15; g.add(stripe);
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12);
  const wm = mat(0x151515, 0.9, 0.05);
  [[2.2, -1.15], [2.2, 1.15], [-2.1, -1.15], [-2.1, 1.15]].forEach(([x, z]) => {
    const w = new THREE.Mesh(wheelGeo, wm); w.rotation.x = Math.PI / 2; w.position.set(x, 0.42, z); g.add(w);
  });
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}
function spawnVan(startPos, waypoints, speed = 17) {
  removeVan();
  const mesh = makeVanMesh(); mesh.position.copy(startPos); scene.add(mesh);
  currentVan = { mesh, path: waypoints.map(p => V3(p.x, 0, p.z)), idx: 0, speed, active: true, done: false, caught: false };
  return currentVan;
}
function removeVan() { if (currentVan) { scene.remove(currentVan.mesh); currentVan = null; } }
function faceMoveObj(obj, dir) { obj.rotation.y = Math.atan2(-dir.z, dir.x); }
function moveAlongPath(obj, dt) {
  if (!obj || !obj.active || obj.done) return;
  const target = obj.path[obj.idx];
  if (!target) { obj.done = true; obj.active = false; return; }
  const pos = obj.mesh.position;
  const dir = target.clone().sub(pos); dir.y = 0;
  const d = dir.length();
  if (d < 2.2) { obj.idx++; if (obj.idx >= obj.path.length) { obj.done = true; obj.active = false; } return; }
  dir.normalize();
  pos.addScaledVector(dir, obj.speed * dt);
  faceMoveObj(obj.mesh, dir);
  if (obj.onProgress) obj.onProgress(dt);
}

// ---------------- day / weather ----------------
let gameHour = S.gameHour || 10.5;
let weatherMode = SET.weather || 'clear';
let endingSunriseLock = false;
const skyDay = new THREE.Color(0x87b5dd), skyNight = new THREE.Color(0x060a16), skySunset = new THREE.Color(0xe8875a), skyRain = new THREE.Color(0x5d6d7e), skyFog = new THREE.Color(0xa8b2b8);
const tmpColor = new THREE.Color();
function setDayLighting(dt) {
  if (!endingSunriseLock) gameHour = (gameHour + dt * (24 / (20 * 60))) % 24; // 1 day = 20 min
  const t = (gameHour - 6) / 12; // 0 sunrise .. 1 sunset
  const elev = Math.sin(Math.PI * clamp(t, -0.25, 1.25)); // -ve at night
  const dayF = clamp(elev * 1.6, 0, 1);
  const azim = lerp(-Math.PI * 0.75, Math.PI * 0.75, clamp(t, 0, 1));
  const sunDir = V3(Math.cos(azim) * 0.8, Math.max(elev, -0.35), 0.55).normalize();
  const p = activePlayerPos();
  const snap = 6;
  sun.position.set(Math.round((p.x + sunDir.x * 150) / snap) * snap, Math.round((p.y + Math.abs(sunDir.y) * 150 + 20) / snap) * snap, Math.round((p.z + sunDir.z * 150) / snap) * snap);
  sun.target.position.set(p.x, p.y, p.z);
  if (elev > 0.02) {
    sun.intensity = 2.6 * clamp(elev * 1.8, 0, 1);
    sun.color.setHSL(0.1, clamp(1 - elev, 0.15, 0.75), lerp(0.62, 0.88, clamp(elev, 0, 1)));
  } else { // moonlight
    sun.intensity = 0.32; sun.color.setHex(0x8fb4e8);
    sun.position.set(p.x - 60, p.y + 130, p.z - 80);
  }
  hemi.intensity = lerp(0.16, 0.8, dayF);
  const sunsetF = clamp(1 - Math.abs(elev) * 3.2, 0, 1) * (elev > -0.15 ? 1 : 0);
  tmpColor.copy(skyNight).lerp(skyDay, dayF).lerp(skySunset, sunsetF * 0.55);
  if (weatherMode === 'rain') tmpColor.lerp(skyRain, 0.6);
  if (weatherMode === 'fog') tmpColor.lerp(skyFog, 0.55);
  scene.background.copy(tmpColor);
  scene.fog.color.copy(tmpColor);
  scene.fog.density = weatherMode === 'fog' ? 0.011 : weatherMode === 'rain' ? 0.0034 : lerp(0.0022, 0.0013, dayF);
  const nightF = clamp(1 - dayF * 1.4, 0, 1);
  city.setNightFactor(nightF);
  return nightF;
}

// ---------------- UI helpers ----------------
let toastTimer = null;
function toast(text, dur = 3.2) {
  const el = $('toast'); el.innerHTML = text; el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), dur * 1000);
}
function addScore(n) { S.score += n; }
function addRep(n) { S.heroReputation = Math.max(0, S.heroReputation + n); }
function addRel(n) { S.relationshipScore = clamp(S.relationshipScore + n, 0, 100); }
function addUpgrade(id, label) {
  if (!S.unlockedUpgrades.includes(id)) S.unlockedUpgrades.push(id);
  toast(`🔧 अपग्रेड अनलॉक: <b>${label}</b>`, 4);
  gameAudio.success();
}
function setObjective(text, target = null, sub = '') {
  $('objectiveText').textContent = text;
  $('objectiveSub').textContent = sub;
  objectiveTarget = target;
  markerGroup.visible = !!target;
}
function clearObjectiveTitle(text) { $('objectiveText').textContent = text; $('objectiveSub').textContent = ''; objectiveTarget = null; markerGroup.visible = false; }
function getTargetPos(t) {
  if (!t) return null;
  if (typeof t === 'function') return t();
  if (t.isObject3D) return t.position;
  return t;
}

// ---------------- game modes ----------------
let mode = 'loading'; // loading | menu | briefing | playing | complete | ended
let paused = false;
let dialogueFreeze = false;
let transitioning = false;
let virtualNow = 0;
let currentMissionId = 1;
let lastCompletedId = 0;
let freeRoamMode = false;
let ambientEventT = 50;
let suppressLockPause = false;
let menuCamT = 0;

function activePlayerPos() {
  if (playerIsHero || !civilMesh.visible) return heroMesh.position;
  return civilMesh.position;
}
function setCostume(hero) {
  playerIsHero = hero;
  heroMesh.visible = hero; civilMesh.visible = !hero;
  playerMesh = hero ? heroMesh : civilMesh;
  // sync transforms
  const src = hero ? civilMesh : heroMesh;
  playerMesh.position.copy(src.position); playerMesh.rotation.copy(src.rotation);
}
function syncCivilian() {
  if (playerIsHero) { civilMesh.position.copy(heroMesh.position); civilMesh.rotation.copy(heroMesh.rotation); }
  else { heroMesh.position.copy(civilMesh.position); heroMesh.rotation.copy(civilMesh.rotation); }
}
function placeChar(mesh, pos, faceTo = null, visible = true) {
  mesh.position.set(pos.x, pos.y || 0, pos.z);
  if (faceTo) mesh.rotation.y = Math.atan2(faceTo.x - pos.x, faceTo.z - pos.z);
  mesh.visible = visible;
  if (mesh.userData.resetPose) mesh.userData.resetPose();
}
function teleportPlayer(pos, faceYaw = null, faceTo = null) {
  playerMesh.position.set(pos.x, pos.y !== undefined ? pos.y : city.groundHeightAt(pos.x, pos.z, 0), pos.z);
  if (faceTo) playerMesh.rotation.y = Math.atan2(faceTo.x - pos.x, faceTo.z - pos.z);
  else if (faceYaw !== null) playerMesh.rotation.y = faceYaw;
  P.vel.set(0, 0, 0); P.grounded = true;
  syncCivilian();
  snapCameraBehind();
}
function setCheckpoint(pos) { checkpoint.set(pos.x, pos.y || city.groundHeightAt(pos.x, pos.z, 0), pos.z); }

function showFade(title, text) {
  $('fadeTitle').textContent = title; $('fadeText').textContent = text;
  const f = $('fadeScreen'); f.classList.remove('hidden'); f.style.opacity = '1';
}
function hideFade() { const f = $('fadeScreen'); f.style.opacity = '0'; setTimeout(() => f.classList.add('hidden'), 480); }
async function fadeTransition(title, text) {
  transitioning = true;
  showFade(title, text);
  await new Promise(r => setTimeout(r, 650));
  hideFade();
  await new Promise(r => setTimeout(r, 300));
  transitioning = false;
}

// pointer lock helpers
function lockPointer() {
  try {
    const el = renderer.domElement;
    if (document.pointerLockElement !== el) {
      const p = el.requestPointerLock({ unadjustedMovement: true });
      if (p && p.catch) p.catch(() => { try { el.requestPointerLock(); } catch (e) {} });
    }
  } catch (e) { try { renderer.domElement.requestPointerLock(); } catch (e2) {} }
}
function unlockPointer(intentional = true) {
  suppressLockPause = intentional;
  if (document.pointerLockElement) document.exitPointerLock();
}

// ---------------- dialogue engine ----------------
let dlg = null;
let dialogueToken = 0;
function showDialogue(idOrLines, opts = {}) {
  return new Promise(resolve => {
    const lines = typeof idOrLines === 'string' ? (DIALOGUES[idOrLines] || []) : idOrLines;
    if (!lines.length) { resolve(); return; }
    const myToken = ++dialogueToken;
    if (dlg && dlg.resolve) { const r = dlg.resolve; dlg = null; r(); }
    dlg = {
      lines, idx: 0, chars: 0, acc: 0, resolve, token: myToken,
      freeze: opts.freeze !== false,
      participants: opts.participants || [],
      orbit: !!opts.orbit,
      choiceMode: false,
    };
    dialogueFreeze = dlg.freeze;
    if (dlg.freeze) document.body.classList.add('cinematic');
    $('dialogueBox').classList.remove('hidden');
    $('choiceBox').classList.add('hidden');
    $('choiceBox').innerHTML = '';
    if (!SET.subtitles) $('dialogueBox').style.opacity = '0.25';
    startDlgLine();
    setupDialogueCamera();
  });
}
function startDlgLine() {
  if (!dlg) return;
  const line = dlg.lines[dlg.idx];
  const sp = SPEAKERS[line.s] || SPEAKERS.narrator;
  $('speakerName').textContent = sp.name;
  $('speakerName').style.color = sp.color;
  $('dialogueText').textContent = '';
  dlg.chars = 0; dlg.acc = 0;
}
function advanceDialogue() {
  if (!dlg || dlg.choiceMode) return;
  const line = dlg.lines[dlg.idx];
  const full = line.t;
  if (dlg.chars < full.length) { dlg.chars = full.length; $('dialogueText').textContent = full; return; }
  dlg.idx++;
  if (dlg.idx >= dlg.lines.length) finishDialogue();
  else startDlgLine();
}
function finishDialogue() {
  if (!dlg) return;
  const r = dlg.resolve;
  dlg = null; dialogueToken++;
  dialogueFreeze = false;
  document.body.classList.remove('cinematic');
  $('dialogueBox').classList.add('hidden');
  $('dialogueBox').style.opacity = '1';
  $('choiceBox').classList.add('hidden');
  restoreCameraFromDialogue();
  if (r) r();
}
function updateDialogue(dt) {
  if (!dlg) return;
  const line = dlg.lines[dlg.idx];
  if (!line) return;
  if (SET.subtitles) {
    if (dlg.chars < line.t.length) {
      dlg.acc += dt;
      while (dlg.acc > 0.016 && dlg.chars < line.t.length) { dlg.acc -= 0.016; dlg.chars++; }
      $('dialogueText').textContent = line.t.slice(0, dlg.chars);
    }
  } else {
    // auto-advance when subtitles off
    dlg.acc += dt;
    if (dlg.chars < line.t.length) { dlg.chars = line.t.length; $('dialogueText').textContent = line.t; }
    if (dlg.acc > 1.6 && !dlg.choiceMode) advanceDialogue();
  }
  // idle / talk animations for participants
  const t = performance.now() / 1000;
  dlg.participants.forEach((m, i) => {
    if (!m || !m.visible) return;
    const speaking = (dlg.lines[dlg.idx] && i === dlg.idx % Math.max(1, dlg.participants.length));
    if (m.userData.animateIdle) m.userData.animateIdle(t + i * 2, speaking ? 1 : 0);
  });
  // subtle camera sway / orbit
  if (dlg.freeze && dlgCamTarget) {
    const targetPos = dlg.orbit
      ? dlgCamTarget.clone().add(V3(Math.sin(t * 0.25) * 8.5, 2.4 + Math.sin(t * 0.4) * 0.5, Math.cos(t * 0.25) * 8.5))
      : dlgCamPos.clone().add(V3(Math.sin(t * 0.6) * 0.35, Math.sin(t * 0.45) * 0.2, 0));
    camera.position.lerp(targetPos, 1 - Math.pow(0.001, dt));
    camera.lookAt(dlgCamTarget.x, dlgCamTarget.y + 1.3, dlgCamTarget.z);
    if (fillLight) { fillLight.position.copy(dlgCamTarget).add(V3(2, 3.5, 3)); fillLight.intensity = 14; }
  }
}
let dlgCamPos = V3(), dlgCamTarget = null;
function setupDialogueCamera() {
  if (!dlg || !dlg.freeze) return;
  let a = playerMesh.position.clone();
  let b = null;
  const others = dlg.participants.filter(m => m && m !== playerMesh && m.visible);
  if (others.length) b = others[0].position.clone();
  if (!b) b = a.clone().add(V3(Math.sin(playerMesh.rotation.y) * 4, 0, Math.cos(playerMesh.rotation.y) * 4));
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const dir = b.clone().sub(a); dir.y = 0;
  if (dir.lengthSq() < 0.01) dir.set(1, 0, 0);
  dir.normalize();
  const side = V3(-dir.z, 0, dir.x);
  const dist = clamp(a.distanceTo(b) * 0.9 + 5.5, 8.5, 15);
  dlgCamTarget = mid.clone(); dlgCamTarget.y = Math.max(a.y, b.y) + 0.5;
  dlgCamPos = mid.clone().add(side.multiplyScalar(dist * 0.88)).add(dir.clone().multiplyScalar(-dist * 0.34));
  dlgCamPos.y = dlgCamTarget.y + 1.55;
  // keep camera out of ground
  const g = city.groundHeightAt(dlgCamPos.x, dlgCamPos.z, dlgCamPos.y);
  if (dlgCamPos.y < g + 1.2) dlgCamPos.y = g + 1.2;
  camera.position.lerp(dlgCamPos, 0.35);
}
function restoreCameraFromDialogue() {
  if (fillLight) fillLight.intensity = 0;
  const p = playerMesh.position;
  camYaw = Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
  camPitch = clamp(Math.atan2(camera.position.y - (p.y + 2), Math.hypot(camera.position.x - p.x, camera.position.z - p.z)), -0.15, 1.1);
  snapCameraBehind(true);
}
async function promptChoice(options) {
  // options: [{label, sub}]
  return new Promise(resolve => {
    const box = $('choiceBox');
    box.innerHTML = ''; box.classList.remove('hidden');
    // dialogueBox may already be hidden (previous dialogue finished) — show it again
    $('dialogueBox').classList.remove('hidden');
    $('dialogueBox').style.opacity = '1';
    document.body.classList.add('cinematic');
    dialogueFreeze = true;
    unlockPointer(true); // release cursor so the player can actually click a choice
    if (dlg) dlg.choiceMode = true;
    $('speakerName').textContent = '⚖ तुम्हारा चुनाव';
    $('speakerName').style.color = '#ffb347';
    $('dialogueText').textContent = 'यह फ़ैसला हमेशा के लिए दर्ज होगा…';
    // frame the hero for the decision shot
    setupDialogueCamera();
    options.forEach((o, i) => {
      const b = document.createElement('button');
      b.className = 'choice-btn';
      b.innerHTML = `<b>${o.label}</b>${o.sub ? `<br><small style="color:#9db0d8">${o.sub}</small>` : ''}`;
      b.addEventListener('click', ev => {
        ev.stopPropagation();
        box.classList.add('hidden'); box.innerHTML = '';
        if (dlg) dlg.choiceMode = false;
        dialogueFreeze = false;
        document.body.classList.remove('cinematic');
        $('dialogueBox').classList.add('hidden');
        restoreCameraFromDialogue();
        unlockPointer(false); // re-lock next click on canvas
        resolve(i);
      });
      box.appendChild(b);
    });
    // choice must pause any combat timers
  });
}

// ---------------- mission director utilities ----------------
let directorToken = 0;
let waiters = [];
let missionTimerActive = false, missionTimerLeft = 0, missionTimerExpired = false;
function waitUntil(pred, token = directorToken) {
  return new Promise((resolve, reject) => waiters.push({ pred, resolve, reject, token }));
}
function processWaiters() {
  for (let i = waiters.length - 1; i >= 0; i--) {
    const w = waiters[i];
    if (w.token !== directorToken) { waiters.splice(i, 1); w.reject({ cancelled: true }); continue; }
    if (missionTimerExpired && missionTimerActive) { waiters.splice(i, 1); w.reject({ timerExpired: true }); continue; }
    let ok = false;
    try { ok = w.pred(); } catch (e) { ok = false; }
    if (ok) { waiters.splice(i, 1); w.resolve(); }
  }
}
async function waitSec(sec, token = directorToken) {
  const end = virtualNow + sec;
  await waitUntil(() => virtualNow >= end, token);
}
function checkToken(token) { if (token !== directorToken) throw { cancelled: true }; }

async function gotoObjective(pos, text, radius = 9, sub = '', token = directorToken) {
  setObjective(text, V3(pos.x, pos.y || 0, pos.z), sub);
  await waitUntil(() => {
    const p = playerMesh.position;
    const dx = p.x - pos.x, dz = p.z - pos.z;
    const dyOK = pos.y === undefined || Math.abs((pos.y || 0) - p.y) < 6;
    return dyOK && Math.hypot(dx, dz) < radius;
  }, token);
}
async function interactAt(pos, label, opts = {}) {
  const duration = opts.duration || 1.6;
  const prop = opts.noProp ? null : spawnProp(V3(pos.x, pos.y || 0, pos.z), opts.kind || 'pickup', opts.color || 0xffcf4d);
  setObjective(opts.objective || `जाओ और ${label} (E दबाकर रखो)`, V3(pos.x, pos.y || 0, pos.z), opts.sub || '');
  activeInteract = { pos: V3(pos.x, pos.y || 0, pos.z), label, dur: duration, progress: 0, done: false, prop };
  try {
    await waitUntil(() => activeInteract && activeInteract.done);
  } finally {
    if (prop) { scene.remove(prop.group); missionProps = missionProps.filter(p => p !== prop); }
    if (activeInteract && activeInteract.prop === prop) activeInteract = null;
    $('interactPrompt').classList.add('hidden');
  }
  gameAudio.pickup();
}
async function fightObjective(specs, text, targetPos, sub = '', token = directorToken) {
  // clear leftovers from previous fight
  [...enemies].filter(e => !e.isBoss).forEach(e => removeEnemy(e));
  const list = specs.map(s => spawnEnemy(s.pos, s.opts || {}));
  setObjective(text, targetPos ? V3(targetPos.x, targetPos.y || 0, targetPos.z) : specs[0].pos, sub || 'दुश्मनों को हराओ — LMB टैप / F हमला, Q डोज');
  await waitUntil(() => list.every(e => e.dead), token);
  return list;
}
function showBossBar(show, frac = 1, name = 'राहुल') {
  $('bossWrap').classList.toggle('hidden', !show);
  if (show) { $('bossFill').style.width = `${clamp(frac * 100, 0, 100)}%`; $('bossName').textContent = name; }
}
function hideBossBar() { $('bossWrap').classList.add('hidden'); }

// mission timer
function startMissionTimer(seconds) {
  missionTimerActive = true; missionTimerLeft = seconds; missionTimerExpired = false;
  $('missionTimer').classList.remove('hidden'); $('missionTimer').classList.remove('warn');
}
function stopMissionTimer() {
  missionTimerActive = false; missionTimerExpired = false;
  $('missionTimer').classList.add('hidden');
}
function updateMissionTimer(dt) {
  if (!missionTimerActive) return;
  if (dialogueFreeze || paused) return;
  missionTimerLeft -= dt;
  const t = Math.max(0, Math.ceil(missionTimerLeft));
  $('missionTimer').textContent = `⏱ ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  $('missionTimer').classList.toggle('warn', missionTimerLeft < 30);
  if (missionTimerLeft <= 0 && !missionTimerExpired) {
    missionTimerExpired = true;
    toast('⏱ समय ख़त्म!', 2.5);
  }
}

// ---------------- camera & input ----------------
let camYaw = 2.6, camPitch = 0.32, camDist = 8.5;
let keys = new Set();
let lmbDownAt = 0, lmbHeld = false, rmbDownAt = 0, rmbHeld = false;
let mouseAttackConsumedByDialogue = false;
let jumpQueued = false;

function snapCameraBehind(instant = false) {
  const p = playerMesh.position.clone().add(V3(0, 2.1, 0));
  const off = V3(Math.sin(camYaw) * Math.cos(camPitch), Math.sin(camPitch), Math.cos(camYaw) * Math.cos(camPitch));
  const desired = p.clone().addScaledVector(off, camDist === undefined ? 8.5 : camDist);
  if (instant) camera.position.copy(desired); else camera.position.lerp(desired, 0.55);
  camera.lookAt(p);
}
function camBasis() {
  const fwd = V3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  const right = V3(Math.cos(camYaw), 0, -Math.sin(camYaw));
  return { fwd, right };
}

window.addEventListener('keydown', e => {
  if (e.code === 'Space') e.preventDefault();
  if (dlg && (e.code === 'Space' || e.code === 'Enter') && !e.repeat) { advanceDialogue(); return; }
  if (e.code === 'KeyP' && mode === 'playing' && !e.repeat) { togglePause(); return; }
  keys.add(e.code);
  if (e.code === 'Space' && !e.repeat) {
    if (swinging) releaseSwing(true);
    else jumpQueued = true;
  }
  if (mode !== 'playing' || paused || dialogueFreeze) return;
  if (e.repeat) return;
  if (e.code === 'KeyF') doAttack();
  if (e.code === 'KeyQ') doDodge();
  if (e.code === 'KeyR') doWebZip();
  if (e.code === 'KeyG') doEMP();
});
window.addEventListener('keyup', e => {
  keys.delete(e.code);
  if (e.code === 'Space' && P.vel.y > 5 && !swinging) P.vel.y = 5;
});
window.addEventListener('blur', () => keys.clear());

renderer.domElement.addEventListener('click', () => {
  if (mode === 'playing' && !paused && !dlg && document.pointerLockElement !== renderer.domElement) lockPointer();
});
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === renderer.domElement;
  if (!locked && mode === 'playing' && !paused && !suppressLockPause && !dlg) {
    // Esc pressed -> pause (only if we were locked before)
    if (wasLocked) openPause();
  }
  if (locked) suppressLockPause = false;
  wasLocked = locked;
});
let wasLocked = false;
document.addEventListener('mousemove', e => {
  if (document.pointerLockElement === renderer.domElement && mode === 'playing' && !paused) {
    camYaw -= e.movementX * 0.0024;
    camPitch = clamp(camPitch + e.movementY * 0.0022, -0.25, 1.25);
  } else if (e.buttons & 2 && mode === 'playing' && !paused && !document.pointerLockElement) {
    // fallback drag-look with right mouse when pointer lock unavailable
    camYaw -= (e.movementX || 0) * 0.006;
    camPitch = clamp(camPitch + (e.movementY || 0) * 0.005, -0.25, 1.25);
  }
});
document.addEventListener('mousedown', e => {
  if (dlg) {
    if (e.target.closest && e.target.closest('#dialogueBox')) return;
    mouseAttackConsumedByDialogue = true;
    advanceDialogue();
    return;
  }
  if (mode !== 'playing' || paused) return;
  if (e.target !== renderer.domElement && document.pointerLockElement !== renderer.domElement) return;
  if (e.button === 0) { lmbHeld = true; lmbDownAt = performance.now(); }
  if (e.button === 2) { rmbHeld = true; rmbDownAt = performance.now(); }
});
document.addEventListener('mouseup', e => {
  if (e.button === 0) {
    if (lmbHeld && !mouseAttackConsumedByDialogue && mode === 'playing' && !paused && !dlg) {
      const heldMs = performance.now() - lmbDownAt;
      if (swinging) releaseSwing(false);
      else if (heldMs < 230) doAttack();
    }
    lmbHeld = false; mouseAttackConsumedByDialogue = false;
  }
  if (e.button === 2) {
    if (rmbHeld && mode === 'playing' && !paused && !dlg) {
      const heldMs = performance.now() - rmbDownAt;
      if (heldMs < 230 && !swinging) doDodge();
    }
    rmbHeld = false;
  }
});
document.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('wheel', e => {
  if (mode === 'playing' && !paused) camDist = clamp(camDist + Math.sign(e.deltaY) * 1.2, 4.2, 15);
}, { passive: true });
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------------- player physics ----------------
let swinging = false, swingAnchor = V3(), ropeLen = 20, swingT = 0, swingMaxLen = 30;
let swingHintAt = 0;
function playerForward() { return V3(Math.sin(playerMesh.rotation.y), 0, Math.cos(playerMesh.rotation.y)); }
function findSwingAnchor() {
  const p = playerMesh.position.clone().add(V3(0, 1.6, 0));
  const aim = new THREE.Vector3(); camera.getWorldDirection(aim);
  let best = null, bestScore = 1e9;
  for (const a of city.anchors) {
    const to = a.clone().sub(p); const d = to.length();
    if (d < 8 || d > 78) continue;
    const dir = to.clone().normalize();
    const ang = Math.acos(clamp(dir.dot(aim), -1, 1)) * 180 / Math.PI;
    if (ang > 75 && a.y < p.y + 4) continue;
    let score = d * 0.5 + ang * 0.85;
    if (a.y > p.y) score -= (a.y - p.y) * 0.35;
    else score += (p.y - a.y) * 0.8;
    if (score < bestScore) { bestScore = score; best = a; }
  }
  return best;
}
function attachSwing(anchor) {
  const p = playerMesh.position.clone().add(V3(0, 1.5, 0));
  const d = p.distanceTo(anchor);
  swingAnchor.copy(anchor);
  ropeLen = clamp(d * 0.94, 7, 60);
  swingMaxLen = clamp(d * 1.35, 10, 80);
  swinging = true; swingT = 0;
  P.grounded = false;
  webAnchorBlob.position.copy(anchor); webAnchorBlob.visible = true;
  webLine.visible = true;
  gameAudio.webAttach();
  if (P.vel.length() < 4) {
    const f = playerForward();
    P.vel.add(f.multiplyScalar(7)); P.vel.y = Math.max(P.vel.y, 6);
  }
}
function releaseSwing(boost) {
  if (!swinging) return;
  swinging = false;
  webAnchorBlob.visible = false; webLine.visible = false;
  if (boost) {
    const horiz = V3(P.vel.x, 0, P.vel.z);
    const hl = horiz.length();
    if (hl > 2) horiz.normalize().multiplyScalar(Math.min(hl * 1.12, 34));
    P.vel.x = horiz.x; P.vel.z = horiz.z;
    P.vel.y = Math.max(P.vel.y + 3.2, hl * 0.32);
    gameAudio.swingWhoosh();
  }
}
function doWebZip() {
  if (P.empCd > 0 && false) return;
  if (P.energy < 18) { toast('🕸 वेब ऊर्जा कम है!', 1.6); return; }
  let target = null;
  if (objectiveTarget) { const tp = getTargetPos(objectiveTarget); if (tp) target = V3(tp.x, tp.y + 6, tp.z); }
  if (!target) { const a = findSwingAnchor(); if (a) target = a.clone(); }
  if (!target) { toast('🕸 ज़िप के लिए कोई ऊँची जगह / निशाना नहीं मिला', 2); return; }
  P.energy -= 18; P.lastEnergyUse = virtualNow;
  const from = playerMesh.position.clone().add(V3(0, 1.5, 0));
  spawnTracer(from, target.clone(), 0xdfe9ff);
  spawnBurst(target, 0xffffff, 10, 3, 0.4, 0.14);
  const dir = target.clone().sub(from);
  const d = dir.length(); dir.normalize();
  if (swinging) releaseSwing(false);
  // slingshot toward target
  P.vel.copy(dir.multiplyScalar(clamp(d * 1.15, 14, 40)));
  P.vel.y += clamp(d * 0.35, 2, 10);
  P.grounded = false;
  attachSwing(target);
  ropeLen = Math.max(6, d * 0.45);
  gameAudio.webShoot();
  toast('🕸 वेब-ज़िप!', 1.2);
}
function resolveCollisions(pos, radius = 0.5) {
  wallHit = false;
  for (const c of city.colliders) {
    if (c.flyover) continue;
    if (pos.y >= c.top - 0.42) continue;
    if (pos.y < -1) continue;
    const cx = clamp(pos.x, c.x1, c.x2), cz = clamp(pos.z, c.z1, c.z2);
    let dx = pos.x - cx, dz = pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 > radius * radius) continue;
    if (d2 > 0.0001) {
      const d = Math.sqrt(d2);
      pos.x += (dx / d) * (radius - d); pos.z += (dz / d) * (radius - d);
      wallNormal.set(dx / d, 0, dz / d); wallHit = true;
    } else {
      // inside: push along smallest penetration
      const pl = pos.x - c.x1, pr = c.x2 - pos.x, pt = pos.z - c.z1, pb = c.z2 - pos.z;
      const m = Math.min(pl, pr, pt, pb);
      if (m === pl) { pos.x = c.x1 - radius; wallNormal.set(-1, 0, 0); }
      else if (m === pr) { pos.x = c.x2 + radius; wallNormal.set(1, 0, 0); }
      else if (m === pt) { pos.z = c.z1 - radius; wallNormal.set(0, 0, -1); }
      else { pos.z = c.z2 + radius; wallNormal.set(0, 0, 1); }
      wallHit = true;
    }
  }
}
function inputDir() {
  const { fwd, right } = camBasis();
  const d = V3();
  if (keys.has('KeyW') || keys.has('ArrowUp')) d.add(fwd);
  if (keys.has('KeyS') || keys.has('ArrowDown')) d.sub(fwd);
  if (keys.has('KeyA')) d.sub(right);
  if (keys.has('KeyD')) d.add(right);
  // arrow left/right rotate handled separately
  if (d.lengthSq() > 0) d.normalize();
  return d;
}
function updatePlayer(dt) {
  if (keys.has('ArrowLeft')) camYaw += 1.9 * dt;
  if (keys.has('ArrowRight')) camYaw -= 1.9 * dt;
  const pos = playerMesh.position;
  const now = virtualNow;
  P.attackCd -= dt; P.empCd -= dt; P.dodgeCd -= dt; P.iframes -= dt; P.comboT -= dt;
  if (P.comboT <= 0) P.combo = 0;
  P.energy = clamp(P.energy, 0, maxEnergy());
  if (now - P.lastEnergyUse > 1 && !swinging) P.energy = clamp(P.energy + 20 * dt, 0, maxEnergy());
  if (now - P.lastHurtAt > 6 && P.hp > 0) P.hp = clamp(P.hp + 7 * dt, 0, maxHp());
  if (keys.has('KeyE') && activeInteract && !activeInteract.done) {
    // handled in updateInteract
  }
  const move = inputDir();
  const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const speed = sprint ? 11.5 : 6.2;

  // start swing when LMB held beyond threshold
  if (lmbHeld && !swinging && !dlg && mode === 'playing' && !paused) {
    if (performance.now() - lmbDownAt > 170) {
      const a = findSwingAnchor();
      if (a) attachSwing(a);
      else if (now - swingHintAt > 4) { swingHintAt = now; toast('🕸 कैमरा किसी ऊँची बिल्डिंग की ओर करो, फिर LMB दबाकर रखो!', 2.6); }
    }
  }

  // dodge movement override
  if (P.dodgeT > 0) {
    P.dodgeT -= dt;
    P.vel.x = P.dodgeDir.x * 21; P.vel.z = P.dodgeDir.z * 21;
    if (P.grounded) P.vel.y = 0;
    spawnBurst(pos.clone().add(V3(0, 1, 0)), 0x66d9ff, 2, 1.2, 0.3, 0.15);
  } else if (swinging) {
    handleSwingPhysics(dt, move);
  } else {
    // normal locomotion
    const target = move.clone().multiplyScalar(speed);
    const accel = P.grounded ? 14 : 3.2;
    P.vel.x = lerp(P.vel.x, target.x, 1 - Math.exp(-accel * dt));
    P.vel.z = lerp(P.vel.z, target.z, 1 - Math.exp(-accel * dt));
  }

  // jump
  if (jumpQueued) {
    jumpQueued = false;
    if (P.grounded && !swinging && P.dodgeT <= 0) {
      P.vel.y = 11.8; P.grounded = false; gameAudio.jump();
      spawnBurst(pos.clone(), 0xcccccc, 6, 2.5, 0.35, 0.13);
    }
  }

  // gravity (swing handled inside with its own)
  if (!swinging) {
    const prevY = pos.y;
    P.vel.y -= 30 * dt;
    P.vel.y = Math.max(P.vel.y, -42);
    // wall climb: holding Space against a wall pushes up
    const climbingNow = wallHit && keys.has('Space') && move.lengthSq() > 0 && move.dot(wallNormal.clone().multiplyScalar(-1)) > 0.25 && !P.grounded;
    if (climbingNow) {
      P.climbing = true;
      P.vel.y = 4.6;
      P.vel.x += wallNormal.x * 2 * dt * 8; P.vel.z += wallNormal.z * 2 * dt * 8;
    } else P.climbing = false;
    void prevY;
  }

  // integrate with substeps to avoid tunneling at swing speed.
  // Landing uses a swept test (previous Y) so a fast fall cannot sink
  // below a roof surface within one substep and get ejected by collision.
  const steps = clamp(Math.ceil(P.vel.length() * dt / 0.9), 1, 8);
  const sdt = dt / steps;
  for (let s = 0; s < steps; s++) {
    const prevY = pos.y;
    pos.addScaledVector(P.vel, sdt);
    pos.x = clamp(pos.x, -248, 248); pos.z = clamp(pos.z, -248, 248);
    if (!swinging) {
      const g = city.groundHeightAt(pos.x, pos.z, prevY + 0.05);
      if (P.vel.y <= 0.5 && prevY >= g - 0.05 && pos.y <= g + 0.02) {
        if (!P.grounded && P.vel.y < -14) { spawnBurst(pos.clone(), 0xbbbbbb, 10, 3, 0.4, 0.15); }
        if (P.vel.y < -3 && !P.grounded) gameAudio.tone(140, 0.08, 0.08, 'sine', 80);
        pos.y = g; P.vel.y = 0; P.grounded = true;
      } else if (pos.y > g + 0.08) {
        P.grounded = false;
      }
    }
    resolveCollisions(pos);
    if (swinging) {
      // while swinging, ground contact cancels swing
      const g = city.groundHeightAt(pos.x, pos.z, prevY + 0.05);
      if (prevY >= g - 0.05 && pos.y <= g + 0.05 && P.vel.y <= 0) {
        pos.y = g; P.grounded = true;
        releaseSwing(false);
        break;
      }
      if (wallHit) { releaseSwing(false); break; }
    }
  }
  if (P.grounded && !swinging) P.climbing = false;

  // fallen out of world safety
  if (pos.y < -30) respawnPlayer();

  // facing
  const hSpeed = Math.hypot(P.vel.x, P.vel.z);
  const parts = playerMesh.userData.parts;
  if (swinging) {
    playerMesh.rotation.y = Math.atan2(P.vel.x, P.vel.z);
  } else if (move.lengthSq() > 0.02 && hSpeed > 0.6) {
    const targetRot = Math.atan2(move.x, move.z);
    let diff = targetRot - playerMesh.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    playerMesh.rotation.y += diff * Math.min(1, dt * 14);
  } else if (P.attackT > 0.05) {
    const { fwd } = camBasis();
    playerMesh.rotation.y = Math.atan2(fwd.x, fwd.z);
  }

  // animation
  const t = performance.now() / 1000;
  if (P.attackT > 0) {
    P.attackT -= dt;
    const ph = 1 - Math.max(0, P.attackT) / 0.24;
    const swing = Math.sin(ph * Math.PI);
    if (P.attackIdx === 2) { // kick
      parts.legR.rotation.x = -1.25 * swing; parts.armL.rotation.x = -0.5 * swing; parts.armR.rotation.x = 0.4 * swing; parts.legL.rotation.x = 0.15;
    } else if (P.attackIdx === 0) {
      parts.armR.rotation.x = -1.7 * swing; parts.armR.rotation.z = 0.3 * swing; parts.armL.rotation.x = 0.5 * swing; parts.legL.rotation.x = -0.2 * swing;
    } else {
      parts.armL.rotation.x = -1.7 * swing; parts.armL.rotation.z = -0.3 * swing; parts.armR.rotation.x = 0.5 * swing; parts.legR.rotation.x = -0.2 * swing;
    }
    parts.body.rotation.y = (P.attackIdx === 0 ? -0.5 : 0.4) * swing;
  } else if (swinging) {
    playerMesh.userData.animateFall && playerMesh.userData.animateFall(t);
  } else if (P.climbing) {
    const ph = t * 7;
    parts.armL.rotation.x = -2.2 + Math.sin(ph) * 0.5; parts.armR.rotation.x = -2.2 - Math.sin(ph) * 0.5;
    parts.legL.rotation.x = Math.sin(ph) * 0.7; parts.legR.rotation.x = -Math.sin(ph) * 0.7;
    parts.body.rotation.x = 0.12;
  } else if (hSpeed > 0.8 && P.grounded) {
    P.walkPhase += dt * (sprint ? 13 : 9.5) * clamp(hSpeed / 6, 0.6, 1.8);
    parts.body.rotation.x = 0;
    playerMesh.userData.animateWalk(P.walkPhase, sprint ? 1.15 : 0.85);
  } else if (!P.grounded) {
    parts.armL.rotation.x = -2.5; parts.armR.rotation.x = -2.5;
    parts.armL.rotation.z = -0.55; parts.armR.rotation.z = 0.55;
    parts.legL.rotation.x = 0.45; parts.legR.rotation.x = -0.25;
    parts.body.rotation.x = 0.18;
  } else {
    playerMesh.userData.animateIdle(t);
  }
  if (P.attackT <= 0) parts.body.rotation.y *= 0.8;
  syncCivilian();
}
function handleSwingPhysics(dt, move) {
  swingT += dt;
  P.energy -= 5.5 * dt; P.lastEnergyUse = virtualNow;
  if (P.energy <= 0) { P.energy = 0; releaseSwing(false); return; }
  const { right } = camBasis();
  // steering & rope adjust
  if (keys.has('KeyW')) ropeLen = Math.max(6, ropeLen - 17 * dt);
  if (keys.has('KeyS')) ropeLen = Math.min(swingMaxLen, ropeLen + 15 * dt);
  const steer = (move.dot(right));
  P.vel.addScaledVector(right, steer * 13 * dt);
  if (move.lengthSq() > 0) {
    const fwd = V3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const fAmt = move.dot(fwd);
    P.vel.addScaledVector(fwd, fAmt * 5 * dt);
  }
  P.vel.y -= 24 * dt;
  // constraint is applied after integration in substeps via re-constrain here each frame (position already moved below)
  // We do full integration here instead: move and constrain, then flag physics loop will move again slightly — compensate by integrating manually:
  // Simpler model: this function performs the swing integration entirely; the generic loop adds velocity*sdt again, so we zero it by splitting:
  // To avoid double integration, perform constraint-only and let generic loop integrate:
  const p = playerMesh.position.clone().add(V3(0, 1.5, 0));
  const toAnchor = p.clone().sub(swingAnchor);
  const d = toAnchor.length();
  if (d > ropeLen && d > 0.001) {
    // remove outward radial velocity
    const n = toAnchor.clone().normalize();
    const radial = n.dot(P.vel);
    if (radial > 0) P.vel.addScaledVector(n, -radial);
  }
  P.grounded = false;
  // position constraint happens post-integration in updatePlayer substep? We enforce by adjusting velocity toward feasible region:
  if (d > ropeLen) {
    const excess = d - ropeLen;
    const n = toAnchor.normalize();
    P.vel.addScaledVector(n, -excess * 6 * dt * 10 - 2);
  }
}
function updateWebVisual() {
  if (!swinging) return;
  const hand = playerMesh.position.clone().add(V3(0, 1.85, 0));
  const arr = webGeo.attributes.position.array;
  const d = hand.distanceTo(swingAnchor);
  const slack = clamp((ropeLen - d) / ropeLen, 0, 1);
  for (let i = 0; i < WEB_PTS; i++) {
    const t = i / (WEB_PTS - 1);
    const x = lerp(hand.x, swingAnchor.x, t), y = lerp(hand.y, swingAnchor.y, t), z = lerp(hand.z, swingAnchor.z, t);
    const sag = Math.sin(t * Math.PI) * slack * 2.2;
    arr[i * 3] = x; arr[i * 3 + 1] = y - sag; arr[i * 3 + 2] = z;
  }
  webGeo.attributes.position.needsUpdate = true;
  webGeo.setDrawRange(0, WEB_PTS);
}

// ---------------- combat ----------------
function nearestEnemyInFront(maxDist, maxAngDeg = 80) {
  const p = playerMesh.position;
  const f = playerForward();
  let best = null, bd = maxDist;
  for (const e of enemies) {
    if (e.dead) continue;
    const ep = e.mesh.position.clone(); if (e.type === 'drone') ep.y += 0;
    const d = dist3D(V3(p.x, p.y + 1.2, p.z), ep.clone().add(V3(0, e.type === 'drone' ? 0.3 : 1.1, 0)));
    if (d > maxDist || d >= bd) continue;
    const to = V3(ep.x - p.x, 0, ep.z - p.z);
    if (to.lengthSq() > 0.4) {
      to.normalize();
      const ang = Math.acos(clamp(to.dot(f), -1, 1)) * 180 / Math.PI;
      if (ang > maxAngDeg) continue;
    }
    bd = d; best = e;
  }
  return best;
}
function doAttack() {
  if (mode !== 'playing' || paused || dlg || P.dead) return;
  if (P.attackCd > 0 && P.attackT <= 0) return;
  if (swinging) releaseSwing(true);
  P.attackCd = 0.36; P.attackT = 0.24;
  P.attackIdx = P.attackIdx % 3;
  const p = playerMesh.position;
  const chest = p.clone().add(V3(0, 1.3, 0));
  gameAudio.swingWhoosh();
  const melee = nearestEnemyInFront(3.3, 85);
  if (melee) {
    const ep = melee.mesh.position.clone().add(V3(0, melee.type === 'drone' ? 0.3 : 1.1, 0));
    damageEnemy(melee, attackDamage(), chest, melee.type === 'brute' || melee.isBoss ? 3 : 8);
    spawnBurst(ep, 0xffaa33, 14, 5.5, 0.45, 0.18);
    spawnFlash(ep, 0xff9933, 40);
    gameAudio.punch();
    if (SET.shake) P.shake = Math.max(P.shake, 0.22);
    bumpCombo();
    return;
  }
  const ranged = nearestEnemyInFront(14, 55);
  if (ranged && P.energy >= 9) {
    P.energy -= 9; P.lastEnergyUse = virtualNow;
    const ep = ranged.mesh.position.clone().add(V3(0, ranged.type === 'drone' ? 0.3 : 1.15, 0));
    const hand = chest.clone().add(playerForward().multiplyScalar(0.6)).add(V3(0, 0.2, 0));
    spawnTracer(hand, ep, 0xeaf2ff);
    spawnBurst(ep, 0xffffff, 10, 3.5, 0.4, 0.15);
    damageEnemy(ranged, Math.round(attackDamage() * 0.55), chest, 2);
    gameAudio.webShoot();
    P.attackIdx = (P.attackIdx + 1) % 3;
    bumpCombo();
    return;
  }
  // whiff
  spawnBurst(chest.clone().add(playerForward().multiplyScalar(1.6)), 0x9db8e8, 5, 2.2, 0.3, 0.11);
  P.attackIdx = (P.attackIdx + 1) % 3;
}
function bumpCombo() {
  P.combo++; P.comboT = 2.6;
  addScore(5 + P.combo * 2);
  const el = $('comboText');
  if (P.combo >= 3) { el.classList.remove('hidden'); el.innerHTML = `${P.combo}<small>COMBO</small>`; }
}
function doDodge() {
  if (mode !== 'playing' || paused || dlg || P.dead) return;
  if (P.dodgeCd > 0 || P.energy < 12) return;
  if (swinging) releaseSwing(false);
  const move = inputDir();
  P.dodgeDir = move.lengthSq() > 0.1 ? move.clone() : playerForward();
  P.dodgeT = 0.22; P.dodgeCd = 0.75; P.iframes = Math.max(P.iframes, 0.3);
  P.energy -= 12; P.lastEnergyUse = virtualNow;
  if (!P.grounded) P.vel.y = Math.max(P.vel.y, 2);
  gameAudio.swingWhoosh();
}
function doEMP() {
  if (mode !== 'playing' || paused || dlg) return;
  if (!S.unlockedUpgrades.includes('emp')) { toast('🔌 EMP गैजेट अभी अनलॉक नहीं है (Mission 3 पूरा करो)', 2.4); return; }
  if (P.empCd > 0) { toast(`🔌 EMP चार्ज हो रहा है… ${Math.ceil(P.empCd)}s`, 1.2); return; }
  P.empCd = 11;
  gameAudio.emp();
  const c = playerMesh.position.clone().add(V3(0, 1.3, 0));
  spawnFlash(c, 0x66ccff, 90);
  spawnBurst(c, 0x66ccff, 40, 13, 0.6, 0.2);
  // expanding ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.12, 8, 40), new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0.9 }));
  ring.position.copy(c); ring.rotation.x = Math.PI / 2; scene.add(ring);
  tracers.push({ line: ring, life: 0.45, ring: true });
  let hitAny = false;
  for (const e of enemies) {
    if (e.dead) continue;
    const d = dist3D(c, e.mesh.position.clone().add(V3(0, 1, 0)));
    if (d < 15) {
      hitAny = true;
      if (e.type === 'drone') damageEnemy(e, 70, c, 0);
      else { e.stunT = 2.2; damageEnemy(e, 12, c, 1); }
    }
  }
  if (hitAny) { addScore(50); toast('⚡ EMP विस्फोट!', 1.8); }
  else toast('⚡ EMP — कोई दुश्मन पास नहीं था', 1.8);
}
function damagePlayer(dmg, fromPos = null) {
  if (P.dead || P.iframes > 0 || P.dodgeT > 0) return;
  if (mode !== 'playing') return;
  P.hp -= dmg; P.lastHurtAt = virtualNow;
  P.combo = 0; $('comboText').classList.add('hidden');
  $('damageVignette').style.opacity = '1';
  setTimeout(() => $('damageVignette').style.opacity = '0', 160);
  if (SET.shake) P.shake = Math.max(P.shake, 0.4);
  gameAudio.hurt();
  S.identityExposure = clamp(S.identityExposure + 1, 0, 100);
  if (P.hp <= 0) { P.hp = 0; playerDie(); }
}
async function playerDie() {
  if (P.dead) return;
  P.dead = true;
  swinging = false; webLine.visible = false; webAnchorBlob.visible = false;
  const tk = directorToken;
  showFade('रुद्र गिर गया…', 'लेकिन रुद्रपुर अभी सुरक्षित नहीं है। उठो, हीरो!');
  gameAudio.fail();
  await new Promise(r => setTimeout(r, 1400));
  if (tk !== directorToken) { hideFade(); P.dead = false; P.hp = maxHp(); return; }
  P.hp = maxHp(); P.energy = maxEnergy();
  projectiles.forEach(p => scene.remove(p.mesh)); projectiles = [];
  teleportPlayer(checkpoint.clone());
  P.dead = false;
  hideFade();
  toast('🕸 तुम फिर खड़े हो गए — शहर को तुम पर गर्व है!', 3);
}
function respawnPlayer() {
  teleportPlayer(checkpoint.clone());
  P.vel.set(0, 0, 0);
}

// ---------------- enemies update ----------------
function updateEnemies(dt) {
  const playerPos = playerMesh.position;
  const t = performance.now() / 1000;
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    const m = e.mesh;
    // health bar
    if (e.bar && !e.dead) {
      e.bar.g.visible = e.hp < e.maxHp;
      if (e.bar.g.visible) {
        e.bar.g.position.copy(m.position).add(V3(0, e.type === 'drone' ? 1.4 : 2.35, 0));
        e.bar.g.lookAt(camera.position);
        e.bar.fg.scale.x = clamp(e.hp / e.maxHp, 0, 1);
      }
    }
    if (e.hitFlash > 0) {
      e.hitFlash -= dt;
      e.flashMats.forEach(mt => { if (mt.emissive) { mt.emissive.setHex(0xff2222); mt.emissiveIntensity = 0.55; } });
    } else if (e.flashMats.length) {
      e.flashMats.forEach(mt => { if (mt.emissiveIntensity > 0.05 && mt.emissive && mt.emissive.getHex() === 0xff2222) { mt.emissiveIntensity = 0; } });
    }
    if (e.dead) {
      e.deathT += dt;
      if (e.type === 'drone') {
        m.position.y -= dt * 7; m.rotation.z += dt * 9; m.rotation.x += dt * 5;
        if (Math.random() < 0.35) spawnBurst(m.position.clone(), 0xff7722, 3, 3, 0.3, 0.14);
        if (e.deathT > 0.65) { spawnBurst(m.position.clone(), 0xffaa33, 18, 6, 0.5, 0.2); removeEnemy(e); }
      } else {
        const p = m.userData.parts;
        if (p) { p.body.rotation.x = lerp(p.body.rotation.x, -Math.PI / 2 + 0.12, dt * 8); p.body.position.y = lerp(p.body.position.y, 0.25, dt * 8); }
        if (e.isBoss) { /* body stays for ending */ }
        else if (e.deathT > e.removeAfter) removeEnemy(e);
      }
      continue;
    }
    if (e.stunT > 0) {
      e.stunT -= dt;
      if (e.parts) { e.parts.armL.rotation.x = -0.4; e.parts.armR.rotation.x = -0.4; }
      continue;
    }
    const toPlayer = V3(playerPos.x - m.position.x, 0, playerPos.z - m.position.z);
    const distP = toPlayer.length();
    const dirP = distP > 0.01 ? toPlayer.clone().normalize() : V3(1, 0, 0);
    e.attackCd -= dt; e.shootCd -= dt;

    if (e.type === 'drone') {
      const desiredY = playerPos.y + (e.phase && e.isBoss ? 5 : randSpread(e) + 4.5);
      const target = V3(playerPos.x, playerPos.y + desiredYOffset(e), playerPos.z);
      // keep preferred range
      let moveDir = V3();
      if (distP > 12) moveDir = dirP.clone();
      else if (distP < 7) moveDir = dirP.clone().multiplyScalar(-0.7);
      if (Math.abs(distP - 9.5) > 1 && distP >= 7 && distP <= 12) moveDir.set(0, 0, 0);
      const hoverY = (e.hoverBase !== undefined ? e.hoverBase : (e.home.y > 2 ? e.home.y : playerPos.y + 6));
      const ty = distP < 30 ? playerPos.y + 5 + Math.sin(t * 2 + e.walkPhase) * 0.6 : hoverY + Math.sin(t * 2 + e.walkPhase) * 0.6;
      m.position.addScaledVector(moveDir, e.speed * dt * 0.55);
      m.position.y = lerp(m.position.y, ty, dt * 2.2);
      m.position.x += Math.sin(t * 1.3 + e.walkPhase) * dt * 1.2;
      m.position.z += Math.cos(t * 1.1 + e.walkPhase) * dt * 1.2;
      m.rotation.y = Math.atan2(dirP.x, dirP.z);
      if (m.userData.rotors) m.userData.rotors.forEach(r => { r.rotation.y += dt * 38; });
      if (m.userData.eye) m.userData.eye.material.emissiveIntensity = 1.6 + Math.sin(t * 6) * 0.7;
      if (e.shootCd <= 0 && distP < 27 && Math.abs(playerPos.y - m.position.y) < 16) {
        e.shootCd = rand(1.9, 2.8);
        const from = m.position.clone(); from.y -= 0.3;
        const aim = playerMesh.position.clone().add(V3(rand(-1.2, 1.2), 1.3 + rand(-0.3, 0.5), rand(-1.2, 1.2)));
        fireProjectile(from, aim, 20, 8);
        spawnBurst(from, 0xff4455, 5, 2, 0.25, 0.12);
      }
      continue;
    }

    // ground enemies
    let aggroRange = 19;
    if (e.isBoss) aggroRange = 999;
    const stealthIdle = e.stealth && !e.alarmed;
    if (stealthIdle && e.patrolPoints) {
      const target = e.patrolPoints[e.patrolIdx % e.patrolPoints.length];
      const to = V3(target.x - m.position.x, 0, target.z - m.position.z);
      if (to.length() < 1.6) e.patrolIdx++;
      else {
        to.normalize();
        m.position.addScaledVector(to, 2.1 * dt);
        m.rotation.y = Math.atan2(to.x, to.z);
        e.walkPhase += dt * 8;
        m.userData.animateWalk && m.userData.animateWalk(e.walkPhase, 0.7);
      }
      settleOnGround(e, dt);
      if (distP < 4.2) { e.alarmed = true; e.stealth = false; triggerStealthAlarm(true); }
      continue;
    }
    const aggro = distP < aggroRange || e.alarmed || e.isBoss;
    if (aggro) {
      m.rotation.y = Math.atan2(dirP.x, dirP.z);
      const reach = e.isBoss ? 2.9 : e.type === 'brute' ? 2.5 : 2.15;
      if (distP > reach) {
        m.position.addScaledVector(dirP, e.speed * dt);
        e.walkPhase += dt * (e.speed > 5 ? 11 : 8.5);
        if (m.userData.animateWalk) m.userData.animateWalk(e.walkPhase, e.speed > 5 ? 1.1 : 0.9);
      } else {
        if (m.userData.animateIdle) m.userData.animateIdle(t + e.walkPhase, 0);
        if (e.attackCd <= 0 && !P.dead) {
          e.attackCd = e.isBoss ? 1.0 : rand(1.05, 1.5);
          if (e.parts) { e.parts.armR.rotation.x = -2.0; e.parts.armL.rotation.x = -0.5; }
          // boss leap for phase 3
          if (e.isBoss && e.phase === 3 && Math.random() < 0.3) startBossLeap(e);
          else {
            setTimeout(() => {
              if (!e.dead && dist3D(playerMesh.position, m.position) < reach + 1.1) {
                damagePlayer(e.damage, m.position);
                spawnBurst(playerMesh.position.clone().add(V3(0, 1.3, 0)), 0xff5555, 8, 3.5, 0.35, 0.14);
              }
            }, 180);
          }
        } else if (e.parts) {
          e.parts.armR.rotation.x *= 0.85; e.parts.armL.rotation.x *= 0.85;
        }
      }
      // boss ranged web-blast in phase 2+
      if (e.isBoss && e.phase >= 2 && e.shootCd <= 0 && distP > 5 && distP < 26) {
        e.shootCd = 2.6;
        const from = m.position.clone().add(V3(0, 1.6, 0));
        for (let k = -1; k <= 1; k++) {
          const aim = playerMesh.position.clone().add(V3(k * 1.6, 1.3, k * 0.8));
          fireProjectile(from, aim, 21, 10, projGlowMat);
        }
        gameAudio.webShoot();
      }
      if (e.isBoss) updateBossBar(e);
    } else {
      if (m.userData.animateIdle) m.userData.animateIdle(t + e.walkPhase);
    }
    // knockback decay
    if (e.vel.lengthSq() > 0.01) {
      m.position.addScaledVector(e.vel, dt);
      e.vel.y -= 18 * dt;
      e.vel.multiplyScalar(Math.max(0, 1 - dt * 5));
    }
    settleOnGround(e, dt);
  }
}
function randSpread(e) { return Math.sin(e.walkPhase * 7) * 1.2; }
function desiredYOffset(e) { return 5; }
function settleOnGround(e, dt) {
  const m = e.mesh;
  if (e.leaping) return;
  const g = city.groundHeightAt(m.position.x, m.position.z, m.position.y + 0.05);
  if (m.position.y > g) m.position.y = Math.max(g, m.position.y - 22 * dt);
  else m.position.y = g;
}
function startBossLeap(e) {
  e.leaping = true;
  const from = e.mesh.position.clone();
  const to = playerMesh.position.clone();
  const mid = from.clone().add(to).multiplyScalar(0.5); mid.y = Math.max(from.y, to.y) + 7;
  e.leap = { t: 0, dur: 0.85, from, mid, to: to.clone() };
  gameAudio.jump();
  toast('⚠ राहुल कूदने वाला है — दूर हटो!', 1.6);
}
function updateBossLeap(e, dt) {
  if (!e.leaping || !e.leap) return;
  e.leap.t += dt / e.leap.dur;
  const t = clamp(e.leap.t, 0, 1);
  const a = e.leap.from.clone().lerp(e.leap.mid, t);
  const b = e.leap.mid.clone().lerp(e.leap.to, t);
  e.mesh.position.copy(a.lerp(b, t));
  if (e.leap.t >= 1) {
    e.leaping = false;
    spawnBurst(e.mesh.position.clone().add(V3(0, 0.4, 0)), 0xffaa33, 26, 8, 0.55, 0.22);
    spawnFlash(e.mesh.position.clone(), 0xff8833, 50);
    gameAudio.explosion();
    if (SET.shake) P.shake = Math.max(P.shake, 0.5);
    if (dist2D(playerMesh.position, e.mesh.position) < 3.6) damagePlayer(20, e.mesh.position);
    e.mesh.position.y = city.groundHeightAt(e.mesh.position.x, e.mesh.position.z, e.mesh.position.y + 0.1);
  }
}
function updateBossBar(e) {
  if (!e.isBoss) return;
  showBossBar(true, e.hp / e.maxHp, 'राहुल — आख़िरी लड़ाई');
}

// stealth (Mission 5)
let stealthActive = false, detection = 0;
function updateStealth(dt) {
  const wrap = $('detectionWrap');
  if (!stealthActive || dialogueFreeze) { wrap.classList.add('hidden'); detection = Math.max(0, detection - dt * 0.4); return; }
  const p = playerMesh.position;
  let seen = false;
  for (const e of enemies) {
    if (e.dead || !e.stealth || e.alarmed) continue;
    const to = V3(p.x - e.mesh.position.x, 0, p.z - e.mesh.position.z);
    const d = to.length();
    if (d > 21) continue;
    const facing = V3(Math.sin(e.mesh.rotation.y), 0, Math.cos(e.mesh.rotation.y));
    const ang = Math.acos(clamp(to.normalize().dot(facing), -1, 1));
    if (ang < 1.05 || d < 5) {
      seen = true;
      detection += dt * clamp(1.5 - d * 0.045, 0.25, 1.4);
    }
  }
  if (!seen) detection = Math.max(0, detection - dt * 0.28);
  wrap.classList.toggle('hidden', detection < 0.02);
  $('detectionFill').style.width = `${clamp(detection * 100, 0, 100)}%`;
  if (detection >= 1) triggerStealthAlarm(false);
}
function triggerStealthAlarm(direct) {
  if (!stealthActive && !direct) return;
  enemies.forEach(e => { if (e.stealth) { e.alarmed = true; e.stealth = false; } });
  detection = 0.25;
  S.identityExposure = clamp(S.identityExposure + 5, 0, 100);
  toast(direct ? '🚨 गार्ड ने तुम्हें देख लिया!' : '🚨 पहचान खतरा! सुरक्षा अलर्ट!', 3);
  gameAudio.fail();
  stealthActive = false;
  $('detectionWrap').classList.add('hidden');
}

// ---------------- camera update ----------------
function updateCamera(dt) {
  if (mode === 'menu') {
    menuCamT += dt * 0.05;
    const cx = Math.sin(menuCamT) * 135, cz = Math.cos(menuCamT * 0.8) * 135;
    camera.position.lerp(V3(cx, 42 + Math.sin(menuCamT * 1.7) * 8, cz), 1 - Math.pow(0.01, dt));
    camera.lookAt(20, 18, -10);
    camera.fov = lerp(camera.fov, 55, dt * 2); camera.updateProjectionMatrix();
    return;
  }
  if (mode === 'ended') {
    const t = performance.now() / 1000;
    const p = playerMesh.position;
    camera.position.lerp(V3(p.x + Math.sin(t * 0.22) * 9, p.y + 3.2, p.z + Math.cos(t * 0.22) * 9), 1 - Math.pow(0.02, dt));
    camera.lookAt(p.x, p.y + 1.5, p.z);
    return;
  }
  if (dlg && dlg.freeze) return; // handled in updateDialogue
  const p = playerMesh.position.clone().add(V3(0, 2.1, 0));
  const offDir = V3(Math.sin(camYaw) * Math.cos(camPitch), Math.sin(camPitch), Math.cos(camYaw) * Math.cos(camPitch));
  let dist = camDist;
  // camera collision: shorten if inside a building
  for (let f = 1; f >= 0.25; f -= 0.15) {
    const test = p.clone().addScaledVector(offDir, dist * f);
    let blocked = false;
    for (const c of city.colliders) {
      if (c.flyover) continue;
      if (test.y < c.top - 0.3 && test.x > c.x1 - 0.4 && test.x < c.x2 + 0.4 && test.z > c.z1 - 0.4 && test.z < c.z2 + 0.4) { blocked = true; break; }
    }
    if (!blocked) { dist *= f; break; }
    if (f <= 0.26) dist *= 0.22;
  }
  const desired = p.clone().addScaledVector(offDir, dist);
  const gHere = city.groundHeightAt(desired.x, desired.z, desired.y);
  if (desired.y < gHere + 0.5) desired.y = gHere + 0.5;
  camera.position.lerp(desired, 1 - Math.pow(0.0001, dt));
  // shake
  if (P.shake > 0.001) {
    camera.position.x += rand(-1, 1) * P.shake * 0.22;
    camera.position.y += rand(-1, 1) * P.shake * 0.22;
    P.shake *= Math.pow(0.001, dt);
  }
  camera.lookAt(p.x + (swinging ? P.vel.x * 0.08 : 0), p.y, p.z + (swinging ? P.vel.z * 0.08 : 0));
  // speed FOV
  const sp = P.vel.length();
  const targetFov = swinging && sp > 16 ? clamp(60 + (sp - 16) * 0.55, 60, 74) : 60;
  if (Math.abs(camera.fov - targetFov) > 0.15) { camera.fov = lerp(camera.fov, targetFov, dt * 5); camera.updateProjectionMatrix(); }
}

// ---------------- minimap ----------------
let minimapT = 0;
function drawMinimap() {
  const cv = $('minimap'); const g = cv.getContext('2d');
  const W = cv.width, ext = 245;
  const mx = x => (x + ext) / (ext * 2) * W, mz = z => (z + ext) / (ext * 2) * W;
  g.fillStyle = '#131a26'; g.fillRect(0, 0, W, W);
  g.fillStyle = '#1d2839';
  g.fillRect(mx(-72), mz(-72), mx(72) - mx(-72), mz(72) - mz(-72));
  g.strokeStyle = '#46597c'; g.lineWidth = 10;
  [-160, -80, 0, 80, 160].forEach(c => {
    g.beginPath(); g.moveTo(mx(c), 0); g.lineTo(mx(c), W); g.stroke();
    g.beginPath(); g.moveTo(0, mz(c)); g.lineTo(W, mz(c)); g.stroke();
  });
  const lm = [
    [L.market, '#ffd166', 'M'], [L.police, '#5aa2ff', 'P'], [L.lab, '#5affd4', 'L'],
    [L.hospital, '#ffffff', 'H'], [L.warehouse, '#ff9d5c', 'W'], [L.towerBase, '#d9a5ff', 'T'], [L.park, '#7bed9f', '♣'],
  ];
  g.font = 'bold 17px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  lm.forEach(([pos, col, ch]) => {
    g.fillStyle = col; g.beginPath(); g.arc(mx(pos.x), mz(pos.z), 11, 0, 7); g.fill();
    g.fillStyle = '#10141f'; g.fillText(ch, mx(pos.x), mz(pos.z) + 1);
  });
  // enemies
  g.fillStyle = '#ff4757';
  enemies.forEach(e => { if (!e.dead) { g.beginPath(); g.arc(mx(e.mesh.position.x), mz(e.mesh.position.z), 4.5, 0, 7); g.fill(); } });
  // objective
  const tp = getTargetPos(objectiveTarget);
  if (tp && markerGroup.visible) {
    const pulse = 8 + Math.sin(performance.now() / 180) * 2.5;
    g.strokeStyle = '#ffd166'; g.lineWidth = 3.5;
    g.beginPath(); g.arc(mx(tp.x), mz(tp.z), pulse + 6, 0, 7); g.stroke();
    g.fillStyle = '#ffd166'; g.beginPath(); g.arc(mx(tp.x), mz(tp.z), 5, 0, 7); g.fill();
  }
  // player arrow
  const p = playerMesh.position;
  const ang = Math.atan2(Math.cos(playerMesh.rotation.y), Math.sin(playerMesh.rotation.y)); // canvas angle: x=sin, z(down)=cos
  g.save(); g.translate(mx(p.x), mz(p.z)); g.rotate(ang);
  g.fillStyle = '#ff4757'; g.strokeStyle = '#fff'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, -11); g.lineTo(7.5, 9); g.lineTo(0, 4.5); g.lineTo(-7.5, 9); g.closePath(); g.fill(); g.stroke();
  g.restore();
}

// ---------------- HUD ----------------
function updateHUD() {
  $('healthFill').style.width = `${clamp(P.hp / maxHp() * 100, 0, 100)}%`;
  $('energyFill').style.width = `${clamp(P.energy / maxEnergy() * 100, 0, 100)}%`;
  $('repVal').textContent = S.heroReputation;
  $('relVal').textContent = Math.round(S.relationshipScore);
  $('scoreVal').textContent = S.score;
  let gadget = '🕸 वेब-शूटर तैयार';
  if (swinging) gadget = '🕸 स्विंगिंग… (W≈रस्सी छोटी, S≈लंबी, SPACE छोड़ो+बूस्ट)';
  else if (S.unlockedUpgrades.includes('emp')) gadget = P.empCd > 0 ? `⚡ EMP चार्ज… ${Math.ceil(P.empCd)}s (G)` : '⚡ EMP तैयार (G)';
  if (P.dodgeCd > 0) gadget += ' • डोज कूलडाउन';
  $('gadgetLine').textContent = gadget;
  // crosshair hot
  const hot = !dlg && nearestEnemyInFront(14, 60);
  $('crosshair').classList.toggle('hot', !!hot);
  if (P.combo < 3) $('comboText').classList.add('hidden');
}
function updateInteract(dt) {
  const el = $('interactPrompt');
  if (!activeInteract || activeInteract.done) { el.classList.add('hidden'); return; }
  const p = playerMesh.position;
  const d = dist3D(p.clone().add(V3(0, 1, 0)), activeInteract.pos.clone().add(V3(0, 1, 0)));
  $('interactLabel').textContent = activeInteract.label;
  el.classList.remove('hidden');
  if (d < 4.2 && keys.has('KeyE')) {
    activeInteract.progress += dt / activeInteract.dur;
    if (activeInteract.progress >= 1) {
      activeInteract.done = true;
      spawnBurst(activeInteract.pos.clone().add(V3(0, 1.2, 0)), 0xffcf4d, 16, 4, 0.5, 0.16);
      el.classList.add('hidden');
    }
  } else {
    activeInteract.progress = Math.max(0, activeInteract.progress - dt * 0.35);
  }
  $('interactFill').style.width = `${clamp(activeInteract.progress * 100, 0, 100)}%`;
}

// ---------------- mission cleanup ----------------
function cleanupMissionWorld() {
  const tk = ++directorToken;
  waiters.forEach(w => w.reject({ cancelled: true })); waiters = [];
  if (dlg) finishDialogue();
  cleanupEnemies();
  cleanupProps();
  removeVan();
  if (currentConvoy) { city.policeCar.visible = false; currentConvoy = null; }
  cageGroup.visible = false;
  stealthActive = false; detection = 0;
  $('detectionWrap').classList.add('hidden');
  stopMissionTimer();
  hideBossBar();
  [kashishMesh, tilluMesh, jatkaMesh, chewingumMesh, rambhaMesh, rahulMesh, rambhaHolo].forEach(m => m.visible = false);
  if (swinging) releaseSwing(false);
  P.vel.set(0, 0, 0); P.shake = 0;
  $('interactPrompt').classList.add('hidden');
  return tk;
}
function healPlayerFull() { P.hp = maxHp(); P.energy = maxEnergy(); P.dead = false; }
function setMissionHeader(id) {
  const meta = MISSION_META[id - 1];
  $('missionTitle').textContent = `MISSION ${id} — ${meta.title.toUpperCase()}`;
}

// ============================================================
// MISSIONS
// ============================================================
async function mission1(token) {
  setCostume(false);
  setMissionHeader(1);
  const bench = L.parkBench;
  teleportPlayer(bench, null, V3(-111, 0, 109));
  setCheckpoint(bench);
  placeChar(kashishMesh, V3(-111, 0, 109.5), bench);
  placeChar(civilMesh, bench, kashishMesh.position); // Rudra himself
  heroMesh.position.copy(bench);
  healPlayerFull();
  setObjective('कशिश से बात करो', kashishMesh.position);
  await showDialogue('m1_intro', { freeze: true, participants: [civilMesh, kashishMesh] });
  await showDialogue('m1_alarm', { freeze: false });
  // suitcase alley west of market
  const suitPos = V3(-76, 0, 54);
  await interactAt(suitPos, 'सूट पहनो', { kind: 'pickup', color: 0xe23237, objective: 'गली में छिपा सूट — बैग खोलो (E)' });
  await fadeTransition('जाल-वीर', 'मुखौटा पहना… आवाज़-मॉड्यूल चालू… रुद्र गायब, हीरो हाज़िर।');
  setCostume(true);
  teleportPlayer(V3(-76, 0, 54), null, L.market);
  setCheckpoint(suitPos);
  await showDialogue('m1_suit', { freeze: true, participants: [heroMesh] });
  addUpgrade('web', 'वेब-शूटर');
  // swing tutorial along west road
  setObjective('वेब-स्विंग सीखो — LMB दबाकर रखो, SPACE से छलांग!', V3(-80, 0, 84), 'ऊँची बिल्डिंग्स की ओर कैमरा घुमाओ');
  const ring1 = V3(-80, 0, 84);
  await gotoObjective(ring1, 'वेब-स्विंग करो! (LMB होल्ड) — अगला निशाना मार्केट की ओर', 12, 'माउस से कैमरा घुमाओ • W/S रस्सी छोटी-लंबी करो');
  await gotoObjective(V3(-80, 0, 10), 'स्विंग जारी रखो — मार्केट करीब है!', 12, 'उतरो तो SPACE टैप करके फिर कूदो');
  await gotoObjective(V3(-52, 0, 34), 'मार्केट पहुँचे — हमला शुरू!', 10);
  // market attack
  placeChar(tilluMesh, V3(-31, 0, 47), L.market);
  const victim = spawnCivilian(V3(-47, 0, 31));
  placeChar(victim, victim.position, L.market);
  setCheckpoint(L.market);
  await showDialogue('m1_market_fight', { freeze: true, participants: [heroMesh, tilluMesh] });
  const specs = [
    { pos: V3(-34, 0, 36) }, { pos: V3(-48, 0, 46) }, { pos: V3(-40, 0, 30) }, { pos: V3(-26, 0, 40), opts: { type: 'brute' } },
  ];
  await fightObjective(specs, 'मार्केट के गुंडों को हराओ!', L.marketCenter, 'LMB टैप / F — कॉम्बो मारो • Q — डोज');
  addRep(10); addRel(3);
  await interactAt(V3(-47, 0, 31), 'नागरिक को बचाओ', { duration: 1.6, kind: 'pickup', color: 0x7bed9f, objective: 'फँसे नागरिक को सुरक्षित करो (E)' });
  walkers.push({ mesh: victim, to: V3(-56, 0, 20), speed: 3.4, phase: 0 });
  placeChar(chewingumMesh, V3(-36, 0, 39), heroMesh.position);
  await showDialogue('m1_chewingum', { freeze: true, participants: [heroMesh, chewingumMesh, tilluMesh] });
  // Rahul on a market shop roof
  const roofY = city.groundHeightAt(-56, 69, 999);
  placeChar(rahulMesh, V3(-56, roofY, 69), heroMesh.position);
  await showDialogue('m1_rahul_end', { freeze: true, participants: [heroMesh, rahulMesh] });
  S.rahulSuspicion = true;
  toast('🎯 राहुल ने जाल-वीर को पहचानने की कोशिश की… राज़ सलामत रखना!', 4);
  saveGame();
}

async function mission2(token) {
  setCostume(true);
  setMissionHeader(2);
  const bench = L.parkBench;
  teleportPlayer(bench, null, V3(-111, 0, 109));
  setCheckpoint(bench);
  healPlayerFull();
  // Kashish cage at warehouse yard (far)
  const cagePos = V3(173, 0, 112);
  cageGroup.position.copy(cagePos); cageGroup.visible = true;
  placeChar(kashishMesh, V3(cagePos.x, 0, cagePos.z), V3(0, 0, 0));
  kashishMesh.rotation.y = Math.PI; // face south
  placeChar(kashishMesh, cagePos, V3(cagePos.x - 10, 0, cagePos.z));
  await showDialogue('m2_kidnap', { freeze: true, participants: [heroMesh, tilluMesh] });
  placeChar(tilluMesh, V3(-108, 0, 116), bench);
  // spawn fleeing van seen from park
  const van = spawnVan(V3(-80, 0, 128), [V3(-80, 0, -80), V3(160, 0, -80), V3(160, 0, 123), V3(172, 0, 123)], 18);
  setObjective('⏱ सुराग़ ढूँढो — कशिश को बचाओ!', V3(-40, 0, 40), 'समय पर बचाया तो कहानी खुशी से बदलेगी…');
  startMissionTimer(210);
  let rescued = false;
  try {
    await interactAt(V3(-40, 0, 40), 'चूड़ी का सुराग़ उठाओ', { kind: 'pickup', color: 0xffb3d9, objective: 'सुराग़ 1/3 — मार्केट में कशिश की चूड़ी' });
    S.evidenceCollected++;
    await showDialogue('m2_clue1', { freeze: true, participants: [heroMesh] });
    await interactAt(V3(-100, 0, 138), 'टूटा शीशा जांचो', { kind: 'pickup', color: 0x9fd4ff, objective: 'सुराग़ 2/3 — पार्क के तालाब के पास' });
    S.evidenceCollected++;
    await showDialogue('m2_clue2', { freeze: true, participants: [heroMesh] });
    placeChar(chewingumMesh, V3(-120, 0, -14), L.police);
    await interactAt(V3(-120, 0, -16), 'पुलिस कैमरा फ़ुटेज लो', { kind: 'terminal', color: 0x5aa2ff, objective: 'सुराग़ 3/3 — पुलिस थाने के सामने' });
    S.evidenceCollected++;
    await showDialogue('m2_clue3', { freeze: true, participants: [heroMesh, chewingumMesh] });
    // chase
    setObjective('वैन का पीछा करो! पास पहुँचो (13m)', van.mesh, 'वेब-स्विंग से काटो — रास्ता छोटा करो!');
    await showDialogue('m2_chase', { freeze: true, participants: [heroMesh] });
    van.caught = false;
    await waitUntil(() => {
      if (dist3D(playerMesh.position, van.mesh.position) < 13) { van.caught = true; return true; }
      return van.done;
    }, token);
    if (van.caught && !van.done) {
      // latch onto van, teleport behind it, then follow to warehouse
      const behind = van.mesh.position.clone();
      const dir = van.mesh.rotation.y;
      teleportPlayer(V3(behind.x - Math.cos(dir) * -0 + Math.sin(van.mesh.rotation.y) * -10, 0, behind.z + Math.cos(van.mesh.rotation.y) * -10));
      // place behind van relative to its heading (local +X)
      const fwd = V3(Math.cos(van.mesh.rotation.y), 0, -Math.sin(van.mesh.rotation.y));
      const bp = van.mesh.position.clone().addScaledVector(fwd, -11); bp.y = 0;
      teleportPlayer(bp);
      setObjective('वैन गोदाम जा रही है — पीछे रहो!', van.mesh);
      await waitUntil(() => van.done, token);
    }
    // warehouse arrival
    if (currentVan) { currentVan.active = false; }
    teleportPlayer(V3(166, 0, 118), null, L.warehouseYard);
    setCheckpoint(L.warehouseYard);
    placeChar(tilluMesh, V3(168, 0, 128), L.warehouse);
    await showDialogue('m2_warehouse', { freeze: true, participants: [heroMesh, tilluMesh] });
    const roofY = city.groundHeightAt(192, 123, 999);
    const specs = [
      { pos: V3(176, 0, 118) }, { pos: V3(180, 0, 130) }, { pos: V3(186, 0, 136) },
      { pos: V3(168, 0, 112), opts: { type: 'brute' } },
      { pos: V3(182, roofY + 3, 116), opts: { type: 'drone' } }, { pos: V3(198, roofY + 3, 130), opts: { type: 'drone' } },
    ];
    await fightObjective(specs, 'गोदाम के गार्ड्स को हराओ!', cagePos, 'कशिश कैज के पास है…');
    await interactAt(cagePos.clone().add(V3(0, 0, 2.6)), 'कशिश को बचाओ', { duration: 2.6, kind: 'terminal', color: 0xffb3d9, objective: 'ताला खोलो — कशिश को आज़ाद करो (E दबाकर रखो)' });
    rescued = true;
  } catch (err) {
    if (err && err.timerExpired) {
      // ---- BRANCH B ----
      stopMissionTimer();
      await fadeTransition('समय निकल गया…', 'राहुल वैन लेकर निकल गया। कशिश उसकी क़ैद में है…');
      if (currentVan) { currentVan.mesh.position.set(172, 0, 123); currentVan.active = false; }
      placeChar(rahulMesh, V3(168, 0, 119), heroMesh.position);
      teleportPlayer(V3(166, 0, 126), null, rahulMesh.position);
      placeChar(kashishMesh, V3(172, 0, 123), V3(0, 0, 0)); kashishMesh.visible = false; // inside van
      await showDialogue('m2_branchB_fail', { freeze: true, participants: [heroMesh, rahulMesh] });
      // Rahul escapes
      rahulMesh.visible = false;
      if (currentVan) { currentVan.path = [V3(160, 0, 123), V3(160, 0, -80), V3(-80, 0, -80)]; currentVan.idx = 0; currentVan.active = true; currentVan.done = false; currentVan.speed = 20; }
      await waitSec(3.2, token);
      removeVan();
      cageGroup.visible = false;
      placeChar(tilluMesh, V3(168, 0, 130), heroMesh.position);
      await showDialogue('m2_branchB_tillu', { freeze: true, participants: [heroMesh, tilluMesh] });
      S.kashishSaved = false; S.kashishRescued = false; S.kashishCaptured = true;
      addRel(-12); addRep(4);
      S.evidenceCollected += 1; // Kashish's clue
      saveGame();
      setCheckpoint(L.warehouseYard);
      return;
    }
    throw err;
  }
  stopMissionTimer();
  // ---- BRANCH A ----
  S.kashishSaved = true; S.kashishRescued = true; S.kashishAlly = true; S.kashishCaptured = false;
  addRel(25); addRep(18); S.identityExposure = clamp(S.identityExposure + 10, 0, 100);
  cageGroup.visible = false;
  placeChar(kashishMesh, cagePos.clone().add(V3(3.5, 0, 2)), heroMesh.position);
  kashishMesh.rotation.y = Math.atan2(heroMesh.position.x - kashishMesh.position.x, heroMesh.position.z - kashishMesh.position.z);
  await showDialogue('m2_branchA_rescue', { freeze: true, participants: [heroMesh, kashishMesh] });
  await showDialogue('m2_branchA_end', { freeze: true, participants: [heroMesh, kashishMesh] });
  addUpgrade('web2', 'वेब-ऊर्जा बढ़ी (+45)');
  setCheckpoint(cagePos);
  saveGame();
}

async function mission3(token) {
  setCostume(true); setMissionHeader(3);
  healPlayerFull();
  placeChar(jatkaMesh, V3(120, 0, 57), V3(120, 0, 64));
  teleportPlayer(V3(120, 0, 64), null, jatkaMesh.position);
  setCheckpoint(L.labDoor);
  await showDialogue('m3_intro', { freeze: true, participants: [heroMesh, jatkaMesh] });
  await showDialogue('m3_history', { freeze: true, participants: [heroMesh, jatkaMesh] });
  if (S.kashishSaved) {
    await showDialogue('m3_branchA', { freeze: false });
  } else {
    placeChar(tilluMesh, V3(115, 0, 60), heroMesh.position);
    await showDialogue('m3_branchB', { freeze: true, participants: [heroMesh, tilluMesh] });
  }
  // evidence 1
  await interactAt(V3(104, 0, 58), 'टर्मिनल-1 हैक करो', { kind: 'terminal', color: 0x5affd4, duration: 2.2, objective: 'सबूत 1/3 — लैब का पहला टर्मिनल (E)' });
  S.evidenceCollected++;
  await fightObjective([
    { pos: V3(108, 0, 64) }, { pos: V3(118, 0, 68) }, { pos: V3(128, 0, 62), opts: { type: 'brute' } },
  ], 'सुरक्षा गार्ड्स आ गए!', V3(120, 0, 62));
  await interactAt(V3(136, 0, 58), 'टर्मिनल-2 हैक करो', { kind: 'terminal', color: 0x5affd4, duration: 2.2, objective: 'सबूत 2/3 — दूसरा टर्मिनल (E)' });
  S.evidenceCollected++;
  const dy = 16;
  await fightObjective([
    { pos: V3(128, dy, 66), opts: { type: 'drone' } }, { pos: V3(112, dy, 60), opts: { type: 'drone' } }, { pos: V3(120, dy + 2, 78), opts: { type: 'drone' } },
  ], 'प्रयोगात्मक ड्रोन!', V3(120, 0, 62), 'EMP अभी नहीं… वेब-शॉट (F) से गिराओ');
  await interactAt(V3(120, 0, 76), 'मुख्य सर्वर खोलो', { kind: 'server', color: 0x5affd4, duration: 2.6, objective: 'सबूत 3/3 — मुख्य सर्वर (E)' });
  S.evidenceCollected++;
  // Rambha on lab roof
  const labTop = city.groundHeightAt(120, 40, 999);
  placeChar(rambhaMesh, V3(120, labTop, 50), heroMesh.position);
  await showDialogue('m3_rambha_tease', { freeze: true, participants: [heroMesh, rambhaMesh] });
  addUpgrade('emp', 'EMP गैजेट (G कुंजी)');
  addUpgrade('strike2', 'मज़बूत वेब-स्ट्राइक (+दाद)');
  addRep(12);
  setCheckpoint(L.labDoor);
  saveGame();
}

async function mission4(token) {
  setCostume(true); setMissionHeader(4);
  healPlayerFull();
  placeChar(chewingumMesh, V3(-120, 0, -14), V3(-120, 0, -4));
  teleportPlayer(V3(-120, 0, -8), null, chewingumMesh.position);
  setCheckpoint(L.police);
  await showDialogue('m4_intro', { freeze: true, participants: [heroMesh, chewingumMesh] });
  // rescues
  const rescues = [
    { pos: V3(-52, 0, 55), name: 'मार्केट' },
    { pos: V3(120, 0, -100), name: 'अस्पताल के पास' },
    { pos: V3(190, 0, -30), name: 'निर्माण स्थल' },
  ];
  for (let i = 0; i < rescues.length; i++) {
    const r = rescues[i];
    const civ = spawnCivilian(r.pos.clone().add(V3(1.5, 0, 1)));
    spawnProp(r.pos, 'fire', 0xff6600);
    await interactAt(r.pos, 'नागरिक को बचाओ', { duration: 2.0, noProp: true, objective: `बचाव ${i + 1}/3 — ${r.name} में फँसा नागरिक (E)` });
    addRep(8); addRel(2);
    walkers.push({ mesh: civ, to: V3(r.pos.x + 14, 0, r.pos.z + 10), speed: 3.6, phase: 0 });
    // remove the fire prop (last matching)
    const fi = missionProps.findIndex(p => p.fire);
    if (fi >= 0) { scene.remove(missionProps[fi].group); missionProps.splice(fi, 1); }
    await showDialogue('m4_rescue', { freeze: false });
  }
  // drones
  await fightObjective([
    { pos: V3(-20, 22, -20), opts: { type: 'drone' } }, { pos: V3(25, 26, 15), opts: { type: 'drone' } },
    { pos: V3(-45, 20, 60), opts: { type: 'drone' } }, { pos: V3(60, 24, -45), opts: { type: 'drone' } },
    { pos: V3(0, 28, -70), opts: { type: 'drone' } }, { pos: V3(-90, 22, -10), opts: { type: 'drone' } },
  ], 'छह ड्रोन गिराओ!', V3(0, 0, 0), 'वेब-शॉट (F) या पास जाकर मारो • EMP (G) भी चलेगा');
  addRep(10);
  // convoy escort
  const car = city.policeCar; car.visible = true;
  car.position.set(185, 0, 4); car.rotation.y = Math.PI;
  currentConvoy = { mesh: car, path: [V3(-120, 0, 4), V3(-120, 0, -16)], idx: 0, speed: 8.5, active: true, done: false, travelled: 0, nextWave: 60 };
  currentConvoy.onProgress = dt => {
    currentConvoy.travelled += dt * currentConvoy.speed;
    if (currentConvoy.travelled > currentConvoy.nextWave && currentConvoy.idx === 0) {
      currentConvoy.nextWave += 95;
      const cp = car.position.clone();
      spawnEnemy(V3(cp.x + rand(-14, 14), 20, cp.z + rand(-16, -9)), { type: 'drone' });
      spawnEnemy(V3(cp.x + rand(-14, 14), 22, cp.z + rand(9, 16)), { type: 'drone' });
      toast('🚨 काफ़िले पर ड्रोन हमला!', 2.4);
    }
  };
  setCheckpoint(V3(185, 0, 4));
  await showDialogue('m4_convoy', { freeze: false });
  setObjective('🚔 पुलिस काफ़िले की रक्षा करो — थाने तक पहुँचाओ!', car, 'ट्रक के पास रहो, ड्रोन गिराओ');
  await waitUntil(() => currentConvoy && currentConvoy.done, token);
  addRep(18);
  toast('✅ काफ़िला थाने पहुँचा!', 3);
  // control node at construction
  teleportPlayer(V3(184, 0, -28), null, L.construction);
  setCheckpoint(L.construction);
  await fightObjective([
    { pos: V3(188, 0, -36) }, { pos: V3(196, 0, -44) }, { pos: V3(192, 0, -52), opts: { type: 'brute' } }, { pos: V3(202, 0, -34) },
  ], 'कंट्रोल-नोड के गार्ड्स!', L.construction);
  await interactAt(V3(192, 0, -40), 'कंट्रोल-नोड नष्ट करो', { kind: 'node', color: 0xb44dff, duration: 3.2, objective: 'नोड को नष्ट करो (E दबाकर रखो) — EMP (G) से मदद लो' });
  gameAudio.explosion();
  spawnBurst(V3(192, 2, -40), 0xb44dff, 36, 9, 0.7, 0.22);
  placeChar(chewingumMesh, V3(189, 0, -36), heroMesh.position);
  await showDialogue('m4_control', { freeze: true, participants: [heroMesh, chewingumMesh] });
  addUpgrade('armor', 'कवच अपग्रेड (+30 HP)');
  P.hp = clamp(P.hp + 30, 0, maxHp());
  addRep(15);
  saveGame();
}

async function mission5(token) {
  setCostume(true); setMissionHeader(5);
  healPlayerFull();
  teleportPlayer(V3(40, 0, 2), null, L.tower);
  setCheckpoint(L.towerPlaza);
  await showDialogue('m5_intro', { freeze: true, participants: [heroMesh] });
  // scaffolds visual around tower base
  addScaffold(18, 3, -40, 6, 14, 0x8a8d94);
  addScaffold(62, 3, -40, 6, 14, 0x8a8d94);
  addScaffold(40, 3, -62, 14, 6, 0x8a8d94);
  // patrol guards
  stealthActive = true; detection = 0;
  const patrol = [V3(24, 0, -14), V3(56, 0, -14), V3(56, 0, -66), V3(24, 0, -66)];
  const guards = patrol.map((p, i) => spawnEnemy(p, { stealth: true, patrolPoints: patrol, speed: 2.2 }));
  toast('🕵️ चुपके से घुसो — गार्ड्स की नज़र से बचो! (दिखे तो पहचान-खतरा बढ़ेगा)', 5);
  const serverSpots = [V3(22, 0, -25), V3(58, 0, -34), V3(40, 0, -64)];
  for (let i = 0; i < serverSpots.length; i++) {
    await interactAt(serverSpots[i], 'सर्वर सबूत लो', { kind: 'server', color: 0xff9d5c, duration: 2.4, objective: `सबूत ${i + 1}/3 — सर्वर से डेटा चुराओ (E) • चुपके से!` });
    S.evidenceCollected++;
    if (i === 1) await showDialogue('m5_servers', { freeze: true, participants: [heroMesh] });
  }
  stealthActive = false;
  placeChar(tilluMesh, V3(40, 0, 4), L.tower);
  await showDialogue('m5_hack', { freeze: true, participants: [heroMesh, tilluMesh] });
  // hack terminal with drone pressure
  const hackPromise = interactAt(V3(40, 0, -20), 'मुख्य टर्मिनल हैक करो', { kind: 'terminal', color: 0xb44dff, duration: 4.5, objective: 'मुख्य टर्मिनल हैक करो (E दबाकर रखो)!' });
  setTimeout(() => {
    if (directorToken !== token) return;
    spawnEnemy(V3(30, 18, -30), { type: 'drone' }); spawnEnemy(V3(52, 20, -48), { type: 'drone' });
    toast('🚨 राम्भा ने ड्रोन भेजे — हैक जारी रखो!', 3);
  }, 2200);
  await hackPromise;
  S.evidenceCollected += 2;
  // Rambha hologram at tower base
  placeChar(rambhaHolo, V3(40, 0, -23), heroMesh.position);
  rambhaHolo.visible = true;
  await showDialogue('m5_rambha', { freeze: true, participants: [heroMesh, rambhaHolo] });
  rambhaHolo.visible = false;
  await fightObjective([
    { pos: V3(34, 18, -30), opts: { type: 'drone' } }, { pos: V3(48, 20, -44), opts: { type: 'drone' } },
    { pos: V3(40, 24, -16), opts: { type: 'drone' } }, { pos: V3(28, 0, -22) },
  ], 'राम्भा के अंतिम ड्रोन!', L.towerBase);
  addRep(20);
  setCheckpoint(L.towerBase);
  saveGame();
}

async function mission6(token) {
  setCostume(true); setMissionHeader(6);
  healPlayerFull();
  endingSunriseLock = false;
  teleportPlayer(V3(40, 0, 2), null, L.tower);
  setCheckpoint(L.towerPlaza);
  await showDialogue('m6_intro', { freeze: true, participants: [heroMesh] });
  // Branch B: rescue Kashish first
  if (!S.kashishSaved && !S.kashishRescued) {
    const cagePos = V3(16, 0, -44);
    cageGroup.position.copy(cagePos); cageGroup.visible = true;
    placeChar(kashishMesh, cagePos, V3(cagePos.x + 10, 0, cagePos.z));
    await fightObjective([
      { pos: V3(20, 0, -40) }, { pos: V3(14, 0, -50) }, { pos: V3(22, 0, -48), opts: { type: 'brute' } }, { pos: V3(12, 0, -38) },
    ], 'कैज के गार्ड्स को हराओ — कशिश अंदर है!', cagePos);
    await interactAt(cagePos.clone().add(V3(0, 0, 2.4)), 'कशिश को आज़ाद करो', { duration: 2.6, kind: 'terminal', color: 0xffb3d9, objective: 'कशिश को बचाओ (E)' });
    S.kashishRescued = true; S.kashishCaptured = false; addRel(22); addRep(12);
    cageGroup.visible = false;
    placeChar(kashishMesh, cagePos.clone().add(V3(3, 0, 2)), heroMesh.position);
    await showDialogue('m6_rescueB', { freeze: true, participants: [heroMesh, kashishMesh] });
    placeChar(kashishMesh, V3(34, 0, -6), L.tower); // safe waiting spot
  }
  await showDialogue('m6_nodes', { freeze: false });
  // Node 1: south base
  const node1 = V3(40, 0, -18);
  await interactAt(node1, 'नोड-1 बंद करो', { kind: 'node', color: 0xff3355, duration: 2.8, objective: 'मशीन नोड 1/3 — टावर के दक्षिण आधार पर (E)' });
  gameAudio.emp();
  await fightObjective([
    { pos: V3(34, 0, -10) }, { pos: V3(46, 0, -12) }, { pos: V3(40, 0, -2), opts: { type: 'brute' } },
  ], 'गार्ड्स मशीन की रक्षा कर रहे हैं!', L.towerPlaza);
  // Node 2: east base
  const node2 = V3(60, 0, -40);
  await interactAt(node2, 'नोड-2 बंद करो', { kind: 'node', color: 0xff3355, duration: 2.8, objective: 'मशीन नोड 2/3 — पूर्वी आधार पर (E)' });
  gameAudio.emp();
  await fightObjective([
    { pos: V3(62, 18, -30), opts: { type: 'drone' } }, { pos: V3(66, 20, -48), opts: { type: 'drone' } }, { pos: V3(58, 22, -40), opts: { type: 'drone' } },
  ], 'ड्रोन मशीन की रक्षा कर रहे हैं!', node2);
  // Node 3: roof (south-west corner, away from the central spire/beacon)
  teleportPlayer(V3(35, 92, -44), null, L.towerRoof); // swung up cinematically for pacing
  setCheckpoint(L.towerRoof);
  await interactAt(V3(34, 92, -46), 'नोड-3 बंद करो', { kind: 'node', color: 0xff3355, duration: 3.2, objective: 'मशीन नोड 3/3 — छत पर! (E) — वेब से टावर तक उड़ो 🕸', noProp: false });
  gameAudio.emp();
  // Boss: Rahul on the roof
  const roofPos = V3(46, 92, -46); // opposite corner from node-3, clear of the spire
  const boss = spawnEnemy(roofPos, { type: 'boss', hp: 780, faceTo: heroMesh.position });
  bossEnemy = boss;
  showBossBar(true, 1);
  await showDialogue('m6_boss_intro', { freeze: true, participants: [heroMesh, rahulMesh] });
  setObjective('⚔ राहुल को हराओ! (3 चरण)', boss.mesh, 'कॉम्बो मारो • Q डोज • G EMP • छत से मत गिरो!');
  await waitUntil(() => boss.dead, token);
  showBossBar(false);
  addScore(500); addRep(30);
  await waitSec(1.2, token);
  await showDialogue('m6_boss_down', { freeze: true, participants: [heroMesh, rahulMesh] });
  // final choice
  await showDialogue('m6_choice_intro', { freeze: true, participants: [heroMesh] });
  const choice = await promptChoice([
    { label: '🕸 वेब-कोर कुर्बान करो — गैजेट्स जाएंगे, पहचान बचेगी', sub: 'आख़िरी कुर्बानी: ताक़त जाएगी, राज़ सलामत रहेगा' },
    { label: '🔥 गैजेट्स रखो — मशीन हाथों से रोको', sub: 'जोखिम: कैमरों के सामने पहचान ख़तरे में पड़ सकती है' },
  ]);
  if (choice === 0) {
    S.sacrificed = true;
    S.unlockedUpgrades = S.unlockedUpgrades.filter(u => u !== 'emp' && u !== 'strike2');
    P.energy = maxEnergy();
    spawnBurst(playerMesh.position.clone().add(V3(0, 1.5, 0)), 0xaaddff, 50, 9, 0.9, 0.24);
    spawnFlash(playerMesh.position.clone(), 0x88bbff, 100);
    gameAudio.explosion();
    await showDialogue('m6_sacrifice', { freeze: true, participants: [heroMesh], orbit: true });
  } else {
    S.identityExposure = clamp(S.identityExposure + 32, 0, 100);
    spawnBurst(playerMesh.position.clone().add(V3(0, 1.5, 0)), 0xffaa33, 50, 9, 0.9, 0.24);
    spawnFlash(playerMesh.position.clone(), 0xff8833, 100);
    gameAudio.explosion();
    await showDialogue('m6_risky', { freeze: true, participants: [heroMesh], orbit: true });
  }
  // ending cinematic at sunrise
  endingSunriseLock = true; gameHour = 6.15;
  if (S.kashishSaved || S.kashishRescued) {
    placeChar(kashishMesh, playerMesh.position.clone().add(V3(2.5, 0, 1.5)), heroMesh.position);
    await showDialogue(S.kashishSaved ? 'm6_endingA' : 'm6_endingB', { freeze: true, participants: [heroMesh, kashishMesh], orbit: true });
  } else {
    await showDialogue('m6_endingA', { freeze: true, participants: [heroMesh], orbit: true });
  }
  if (!S.completedMissions.includes(6)) S.completedMissions.push(6);
  S.missionProgress = 7; S.currentMission = 6;
  saveGame();
  showEndScreen();
}

const MISSION_FUNCS = { 1: mission1, 2: mission2, 3: mission3, 4: mission4, 5: mission5, 6: mission6 };

async function beginMission(id) {
  const token = cleanupMissionWorld();
  currentMissionId = id;
  S.currentMission = id;
  freeRoamMode = false; endingSunriseLock = false;
  mode = 'playing'; paused = false;
  $('mainMenu').classList.add('hidden');
  $('briefingScreen').classList.add('hidden');
  $('completeScreen').classList.add('hidden');
  $('endScreen').classList.add('hidden');
  $('pauseMenu').classList.add('hidden');
  $('hud').classList.remove('hidden');
  healPlayerFull();
  lockPointer();
  const meta = MISSION_META[id - 1];
  toast(`🎬 MISSION ${id}: ${meta.title}`, 3.5);
  try {
    await MISSION_FUNCS[id](token);
  } catch (err) {
    if (err && err.cancelled) return;
    console.error('Mission error', err);
    toast('⚠ मिशन में गड़बड़ हुई — रीस्टार्ट करने की कोशिश करो (P → रीस्टार्ट)', 5);
    return;
  }
  if (token !== directorToken) return;
  if (id === 6) return; // ending handled inside
  completeMission(id);
}
function completeMission(id) {
  if (!S.completedMissions.includes(id)) S.completedMissions.push(id);
  S.missionProgress = Math.max(S.missionProgress, id + 1);
  S.currentMission = Math.min(6, id + 1);
  lastCompletedId = id;
  saveGame();
  gameAudio.success();
  addScore(200);
  unlockPointer(true);
  mode = 'complete';
  const meta = MISSION_META[id - 1];
  $('completeTitle').textContent = `MISSION ${id} पूर्ण — ${meta.title}`;
  $('completeDesc').textContent = id === 2
    ? (S.kashishSaved ? 'कशिश सुरक्षित है — और अब तुम्हारी गुप्त सहयोगी। लेकिन राहुल का बदला बाक़ी है…' : 'कशिश अभी राहुल की क़ैद में है — पर उम्मीद ज़िंदा है। Mission 6 में बचाव होगा!')
    : 'रुद्रपुर तुम पर गर्व करता है, जाल-वीर!';
  $('completeStats').innerHTML = statCells();
  $('btnNextMission').classList.toggle('hidden', id >= 6);
  $('completeScreen').classList.remove('hidden');
  clearObjectiveTitle('मिशन पूर्ण!');
}
function statCells() {
  const cell = (v, l) => `<div class="stat-cell"><b>${v}</b><span>${l}</span></div>`;
  return cell(S.score, 'स्कोर') + cell(S.heroReputation, 'हीरो रेपुटेशन') +
    cell(`${Math.round(S.relationshipScore)}`, 'रिश्ता स्कोर') + cell(S.evidenceCollected, 'सबूत इकट्ठा') +
    cell(`${S.identityExposure}%`, 'पहचान खतरा') + cell(S.unlockedUpgrades.length, 'अपग्रेड्स') +
    cell(S.kashishSaved ? (S.kashishAlly ? 'सहयोगी ✓' : 'बच गई ✓') : (S.kashishRescued ? 'M6 में बची ✓' : 'क़ैद में…'), 'कशिश') +
    cell(S.completedMissions.length + '/6', 'मिशन पूरे');
}
function showEndScreen() {
  mode = 'ended';
  unlockPointer(true);
  $('hud').classList.add('hidden');
  $('endTitle').textContent = S.sacrificed ? 'कुर्बानी स्वीकार हुई 🌅' : 'शहर बचा — राज़ डगमगाया 🌅';
  $('endDesc').textContent = S.kashishSaved
    ? 'कशिश तुम्हारी गुप्त सहयोगी है — मास्क का राज़ उसके दिल में सुरक्षित है। गैजेट्स गए, लेकिन रुद्रपुर हमेशा तुम्हारा शुक्रगुज़ार रहेगा।'
    : 'कशिश आज़ाद है, राहुल सलाखों के पीछे जाएगा, और राम्भा फ़रार है — लेकिन रुद्रपुर बचा लिया तुमने। यही सबसे बड़ी जीत है।';
  $('endStats').innerHTML = statCells();
  $('endCredits').textContent = CREDITS_TEXT;
  $('endScreen').classList.remove('hidden');
  gameAudio.success();
  saveGame();
}
function startFreeRoam(fromPos = null) {
  const token = cleanupMissionWorld();
  freeRoamMode = true; currentMissionId = 0;
  endingSunriseLock = false;
  mode = 'playing'; paused = false;
  setCostume(true);
  $('mainMenu').classList.add('hidden');
  $('briefingScreen').classList.add('hidden');
  $('completeScreen').classList.add('hidden');
  $('endScreen').classList.add('hidden');
  $('pauseMenu').classList.add('hidden');
  $('hud').classList.remove('hidden');
  $('missionTitle').textContent = 'FREE ROAM — रुद्रपुर';
  clearObjectiveTitle('शहर में घूमो, वेब से उड़ो! 🕸');
  $('objectiveSub').textContent = 'नागरिकों की मदद करो, ड्रोन गिराओ — P से पॉज़, मेनू से कोई भी मिशन दोबारा खेलो';
  if (fromPos) teleportPlayer(fromPos);
  else if (S.playerPos) teleportPlayer(V3(S.playerPos.x, S.playerPos.y, S.playerPos.z), S.playerYaw || 0);
  else teleportPlayer(L.parkBench);
  setCheckpoint(playerMesh.position.clone());
  if (S.kashishSaved || S.kashishRescued) {
    placeChar(kashishMesh, playerMesh.position.clone().add(V3(3, 0, 2)), playerMesh.position);
  }
  ambientEventT = 35;
  S.endedFreeRoam = true;
  saveGame();
  lockPointer();
  toast('🏙 फ्री रोम — रुद्रपुर तुम्हारा है, जाल-वीर!', 3.5);
  fireDialogue('free_roam_tip', { freeze: false });
}
function toMenu() {
  cleanupMissionWorld();
  mode = 'menu'; paused = false; freeRoamMode = false;
  $('hud').classList.add('hidden');
  $('completeScreen').classList.add('hidden');
  $('endScreen').classList.add('hidden');
  $('pauseMenu').classList.add('hidden');
  $('briefingScreen').classList.add('hidden');
  $('mainMenu').classList.remove('hidden');
  unlockPointer(true);
  refreshContinueBtn();
  saveGame();
}

// ---------------- briefing ----------------
let briefingMissionId = 1;
function showBriefing(id) {
  briefingMissionId = id;
  const meta = MISSION_META[id - 1];
  $('briefKicker').textContent = `MISSION ${id} • ${meta.en}`;
  $('briefTitle').textContent = meta.title;
  $('briefDesc').textContent = meta.desc;
  $('briefList').innerHTML = meta.points.map(p => `<li>${p}</li>`).join('');
  $('mainMenu').classList.add('hidden');
  $('pauseMenu').classList.add('hidden');
  $('missionModal').classList.add('hidden');
  $('briefingScreen').classList.remove('hidden');
  const prevMode = mode;
  if (mode === 'playing') mode = 'briefing';
  else if (mode === 'menu') mode = 'briefing';
  void prevMode;
  unlockPointer(true);
}
function unlockedUpTo() {
  let max = 1;
  for (let i = 1; i <= 6; i++) if (S.completedMissions.includes(i)) max = Math.max(max, i + 1);
  return Math.min(6, max);
}
function nextUncompleted() {
  for (let i = 1; i <= 6; i++) if (!S.completedMissions.includes(i)) return i;
  return 6;
}
function refreshContinueBtn() {
  const b = $('btnContinue');
  if (!hasSave || S.completedMissions.length === 0 && !S.playerPos) {
    b.disabled = true;
    $('continueSub').textContent = hasSave ? 'सेव मिला — नया खेल सुझाया जाता है' : 'कोई सेव नहीं मिला';
    if (hasSave) { b.disabled = false; $('continueSub').textContent = 'सहेजी गई प्रगति से जारी रखो'; }
  } else {
    b.disabled = false;
    $('continueSub').textContent = S.endedFreeRoam && S.completedMissions.includes(6)
      ? 'फ्री रोम — रुद्रपुर में घूमो'
      : `Mission ${nextUncompleted()} से जारी रखो • स्कोर ${S.score}`;
  }
}
function renderMissionList() {
  const list = $('missionList'); list.innerHTML = '';
  const upTo = unlockedUpTo();
  MISSION_META.forEach(m => {
    const done = S.completedMissions.includes(m.id);
    const locked = m.id > upTo;
    const b = document.createElement('button');
    b.className = 'mission-item'; b.disabled = locked;
    b.innerHTML = `<div><b>${m.id}. ${m.title}</b><span>${m.en}</span></div><span class="badge ${done ? 'done' : locked ? 'lock' : ''}">${done ? '✓ पूर्ण' : locked ? '🔒 लॉक' : '▶ खेलो'}</span>`;
    b.addEventListener('click', () => { gameAudio.init(); showBriefing(m.id); });
    list.appendChild(b);
  });
}

// ---------------- pause ----------------
function openPause() {
  if (mode !== 'playing' || paused) return;
  paused = true;
  unlockPointer(true);
  $('pauseStats').innerHTML = statCells();
  const labels = { web: 'वेब-शूटर', web2: 'वेब-ऊर्जा+', emp: 'EMP गैजेट (G)', strike2: 'स्ट्राइक+', armor: 'कवच (+HP)' };
  $('pauseUpgrades').innerHTML = `<b>🔧 अपग्रेड्स:</b> ${S.unlockedUpgrades.length ? S.unlockedUpgrades.map(u => labels[u] || u).join(' • ') : 'कोई नहीं'}<br><b>🕵 पहचान खतरा:</b> ${S.identityExposure}% — राज़ बचाए रखो!<br><b>❤️ कशिश:</b> ${S.kashishSaved ? 'सुरक्षित + सहयोगी' : S.kashishRescued ? 'Mission 6 में बचाई गई' : 'अभी क़ैद में (Branch B)'}`;
  $('pauseMenu').classList.remove('hidden');
  document.exitPointerLock && document.pointerLockElement && document.exitPointerLock();
}
function closePause() {
  paused = false;
  $('pauseMenu').classList.add('hidden');
  lockPointer();
}
function togglePause() { if (paused) closePause(); else openPause(); }

// ---------------- settings apply ----------------
function applyQuality() {
  const q = SET.quality;
  if (q === 'low') {
    renderer.setPixelRatio(1); sun.castShadow = false;
  } else if (q === 'medium') {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); sun.castShadow = true;
    setShadowSize(1024);
  } else {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); sun.castShadow = true;
    setShadowSize(2048);
  }
  renderer.setSize(innerWidth, innerHeight);
}
function setShadowSize(n) {
  if (sun.shadow.mapSize.x !== n) {
    sun.shadow.mapSize.set(n, n);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
}
function applyWeather() {
  weatherMode = SET.weather || 'clear';
  city.setWeather(weatherMode);
}
function applySettingsToUI() {
  $('setQuality').value = SET.quality;
  $('setVolMaster').value = SET.volMaster; $('volMasterVal').textContent = SET.volMaster + '%';
  $('setVolMusic').value = SET.volMusic; $('volMusicVal').textContent = SET.volMusic + '%';
  $('setVolSfx').value = SET.volSfx; $('volSfxVal').textContent = SET.volSfx + '%';
  $('setSubtitles').checked = !!SET.subtitles;
  $('setShake').checked = !!SET.shake;
  $('setWeather').value = weatherMode;
}
function syncAudioVolumes() {
  gameAudio.setVolumes({ master: SET.volMaster / 100, music: SET.volMusic / 100, sfx: SET.volSfx / 100 });
}

// ---------------- wire UI ----------------
function wireUI() {
  $('btnNew').addEventListener('click', () => {
    gameAudio.init(); syncAudioVolumes();
    eraseSave();
    if (S.playerPos) S.playerPos = null;
    gameHour = 10.5;
    showBriefing(1);
  });
  $('btnContinue').addEventListener('click', () => {
    gameAudio.init(); syncAudioVolumes();
    gameHour = S.gameHour || 10.5;
    if (S.endedFreeRoam && S.completedMissions.includes(6)) { startFreeRoam(); return; }
    showBriefing(nextUncompleted());
  });
  $('btnMissions').addEventListener('click', () => { renderMissionList(); $('missionModal').classList.remove('hidden'); });
  $('btnSettings').addEventListener('click', () => { applySettingsToUI(); $('settingsModal').classList.remove('hidden'); });
  $('btnCredits').addEventListener('click', () => { $('creditsText').textContent = CREDITS_TEXT; $('creditsModal').classList.remove('hidden'); });
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => $(b.dataset.close).classList.add('hidden')));
  $('btnSettingsDone').addEventListener('click', () => { $('settingsModal').classList.add('hidden'); saveSettings(); });
  $('setQuality').addEventListener('change', e => { SET.quality = e.target.value; applyQuality(); saveSettings(); });
  $('setVolMaster').addEventListener('input', e => { SET.volMaster = +e.target.value; $('volMasterVal').textContent = SET.volMaster + '%'; syncAudioVolumes(); saveSettings(); });
  $('setVolMusic').addEventListener('input', e => { SET.volMusic = +e.target.value; $('volMusicVal').textContent = SET.volMusic + '%'; syncAudioVolumes(); saveSettings(); });
  $('setVolSfx').addEventListener('input', e => { SET.volSfx = +e.target.value; $('volSfxVal').textContent = SET.volSfx + '%'; syncAudioVolumes(); saveSettings(); });
  $('setSubtitles').addEventListener('change', e => { SET.subtitles = e.target.checked; saveSettings(); });
  $('setShake').addEventListener('change', e => { SET.shake = e.target.checked; saveSettings(); });
  $('setWeather').addEventListener('change', e => { SET.weather = e.target.value; weatherMode = e.target.value; applyWeather(); saveSettings(); });

  $('btnStartBriefing').addEventListener('click', () => {
    gameAudio.init(); syncAudioVolumes();
    beginMission(briefingMissionId);
  });
  $('btnCloseBriefing').addEventListener('click', () => {
    $('briefingScreen').classList.add('hidden');
    if (S.completedMissions.length || hasSave) { mode = 'menu'; $('mainMenu').classList.remove('hidden'); }
    else { mode = 'menu'; $('mainMenu').classList.remove('hidden'); }
  });
  $('btnNextMission').addEventListener('click', () => {
    $('completeScreen').classList.add('hidden');
    showBriefing(Math.min(6, lastCompletedId + 1));
  });
  $('btnFreeRoam').addEventListener('click', () => startFreeRoam(playerMesh.position.clone()));
  $('btnToMenu').addEventListener('click', () => toMenu());
  $('btnEndFreeRoam').addEventListener('click', () => startFreeRoam(playerMesh.position.clone()));
  $('btnEndMenu').addEventListener('click', () => toMenu());
  $('btnResume').addEventListener('click', closePause);
  $('btnRestartMission').addEventListener('click', () => {
    $('pauseMenu').classList.add('hidden'); paused = false;
    if (freeRoamMode) startFreeRoam(playerMesh.position.clone());
    else beginMission(currentMissionId);
  });
  $('btnPauseSettings').addEventListener('click', () => { applySettingsToUI(); $('settingsModal').classList.remove('hidden'); });
  $('btnSaveMenu').addEventListener('click', () => { saveGame(); toMenu(); });
  $('btnNextLine').addEventListener('click', ev => { ev.stopPropagation(); advanceDialogue(); });
  $('btnSkipDialogue').addEventListener('click', ev => { ev.stopPropagation(); if (dlg && !dlg.choiceMode) finishDialogue(); });
  $('dialogueBox').addEventListener('click', ev => { if (!ev.target.closest('button') && !ev.target.closest('#choiceBox')) advanceDialogue(); });
}

// ---------------- main loop ----------------
const clock = new THREE.Clock();
let elapsed = 0;
let timeScale = 1; // test/debug speed multiplier (console __TLS.setTimeScale)
function animate() {
  requestAnimationFrame(animate);
  const rawDt = Math.min(clock.getDelta(), 0.05);
  const dt = paused ? 0 : rawDt * timeScale;
  elapsed += dt;
  if (mode === 'playing' && !paused) virtualNow += dt;

  // swing rope constraint (proper pendulum): enforce after movement integration
  // (handled below post player update)

  if (!paused) {
    // city always alive (except boss-leap sub-updates need dt)
    const pp = playerMesh.position;
    if (!(dlg && dlg.freeze)) city.update(dt, elapsed, pp);
    else city.update(dt * 0.35, elapsed, pp);

    if (mode === 'playing') {
      if (!transitioning && !P.dead) {
        if (dialogueFreeze) {
          // freeze world actors, idle player (also during choice prompt)
          const t = performance.now() / 1000;
          if (playerMesh.userData.animateIdle) playerMesh.userData.animateIdle(t);
          syncCivilian();
        } else {
          updatePlayer(dt);
          // proper swing pendulum constraint after integration:
          if (swinging) {
            const chestPos = playerMesh.position.clone().add(V3(0, 1.5, 0));
            const toA = chestPos.clone().sub(swingAnchor);
            const d = toA.length();
            if (d > ropeLen && d > 0.001) {
              const n = toA.normalize();
              const corrected = swingAnchor.clone().addScaledVector(n, ropeLen);
              playerMesh.position.copy(corrected.add(V3(0, -1.5, 0)));
              const radial = n.dot(P.vel);
              if (radial > 0) P.vel.addScaledVector(n, -radial);
            }
            updateWebVisual();
          }
          updateEnemies(dt);
          // boss leap sub-update
          if (bossEnemy) updateBossLeap(bossEnemy, dt);
          updateProjectiles(dt);
          updateInteract(dt);
          updateStealth(dt);
          // van / convoy movement (not while frozen)
          if (!(dlg && dlg.freeze)) {
            if (currentVan) moveAlongPath(currentVan, dt);
            if (currentConvoy) moveAlongPath(currentConvoy, dt);
            // fire props flicker particles
            missionProps.forEach(pr => {
              if (pr.fire && Math.random() < 0.12) {
                spawnBurst(pr.group.position.clone().add(V3(rand(-0.7, 0.7), 1.2, rand(-0.7, 0.7))), 0xff8833, 1, 1.5, 0.5, 0.2, 1.4);
              }
            });
          }
          // walkers fleeing
          for (let i = walkers.length - 1; i >= 0; i--) {
            const w = walkers[i];
            const to = V3(w.to.x - w.mesh.position.x, 0, w.to.z - w.mesh.position.z);
            if (to.length() < 1.2) { scene.remove(w.mesh); walkers.splice(i, 1); continue; }
            to.normalize();
            w.mesh.position.addScaledVector(to, w.speed * dt);
            w.mesh.rotation.y = Math.atan2(to.x, to.z);
            w.phase += dt * 9;
            w.mesh.userData.animateWalk(w.phase, 1);
          }
        }
      }
      updateMissionTimer(dt);
      processWaiters();
    }

    // dialogue typing & camera
    if (dlg) updateDialogue(dt);
    // named characters idle when visible & no dialogue control
    if (!dlg) {
      const t = performance.now() / 1000;
      [kashishMesh, tilluMesh, jatkaMesh, chewingumMesh, rambhaMesh, rahulMesh].forEach((m, i) => {
        if (m.visible && m.userData.animateIdle) m.userData.animateIdle(t + i * 1.7);
      });
      if (rambhaHolo.visible) {
        rambhaHolo.userData.animateIdle && rambhaHolo.userData.animateIdle(t);
        rambhaHolo.position.y = Math.sin(t * 2) * 0.15;
      }
    }
    // boss bar live
    if (bossEnemy && !bossEnemy.dead) updateBossBar(bossEnemy);
    // props spin/bob
    missionProps.forEach(pr => {
      pr.group.traverse(m => {
        if (m.userData && m.userData.gem) { m.rotation.y += dt * 2.4; m.position.y = 1.35 + Math.sin(elapsed * 2.6 + pr.baseY) * 0.18; }
        if (m.userData && m.userData.orb) { m.rotation.y += dt * 1.8; }
        if (m.userData && m.userData.fire) { const s = 1 + Math.sin(elapsed * 11 + pr.baseY) * 0.13; m.scale.set(s, 1 + Math.sin(elapsed * 13) * 0.16, s); }
      });
    });
    // effects
    for (let i = effects.length - 1; i >= 0; i--) {
      const ef = effects[i]; ef.life -= dt;
      const arr = ef.pts.geometry.attributes.position.array;
      for (let j = 0; j < ef.vels.length; j++) {
        const v = ef.vels[j]; v.y += ef.gravity * dt; v.multiplyScalar(1 - dt * 1.4);
        arr[j * 3] += v.x * dt; arr[j * 3 + 1] += v.y * dt; arr[j * 3 + 2] += v.z * dt;
      }
      ef.pts.geometry.attributes.position.needsUpdate = true;
      ef.pts.material.opacity = clamp(ef.life / ef.maxLife, 0, 1);
      if (ef.life <= 0) { scene.remove(ef.pts); ef.pts.geometry.dispose(); ef.pts.material.dispose(); effects.splice(i, 1); }
    }
    for (let i = tracers.length - 1; i >= 0; i--) {
      const tr = tracers[i]; tr.life -= dt;
      if (tr.line.material && tr.line.material.opacity !== undefined) tr.line.material.opacity = clamp(tr.life * 4, 0, 1);
      if (tr.ring) { const s = 1 + (0.45 - tr.life) * 26; tr.line.scale.set(s, s, 1); }
      if (tr.life <= 0) { scene.remove(tr.line); if (tr.line.geometry) tr.line.geometry.dispose(); tracers.splice(i, 1); }
    }
    if (flashLight.intensity > 0) flashLight.intensity = Math.max(0, flashLight.intensity - dt * 260);
  }

  // lighting / day cycle (even in menu for a living backdrop)
  setDayLighting(paused ? 0 : dt);

  // objective marker follow (hidden during frozen dialogue close-ups)
  const tp = getTargetPos(objectiveTarget);
  markerGroup.visible = !!tp && !(dlg && dlg.freeze);
  if (tp && markerGroup.visible) {
    markerGroup.position.set(tp.x, tp.y || 0, tp.z);
    // ground the beam visually on roofs/ground under target
    const gy = city.groundHeightAt(tp.x, tp.z, (tp.y || 0) + 0.5);
    markerGroup.position.y = Math.min(tp.y || 0, gy + ((tp.y || 0) - gy) * 0 + (tp.y || 0));
    markerDiamond.rotation.y += dt * 2.4;
    markerDiamond.position.y = 3.4 + Math.sin(elapsed * 2.2) * 0.35;
  }

  // free-roam ambient events
  if (mode === 'playing' && freeRoamMode && !paused && !dlg) {
    ambientEventT -= dt;
    if (ambientEventT <= 0) {
      ambientEventT = rand(45, 80);
      if (enemies.filter(e => !e.dead).length === 0) {
        const p = playerMesh.position;
        for (let i = 0; i < 2; i++) spawnEnemy(V3(p.x + rand(-26, 26), p.y + rand(14, 22), p.z + rand(-26, 26)), { type: 'drone' });
        toast('🚨 रेडियो: पास में ड्रोन देखे गए — गिरा दो, हीरो!', 3.5);
        gameAudio.tone(660, 0.2, 0.12, 'square');
      }
    }
    if (Math.random() < dt * 0.02 && enemies.length === 0) saveGame();
  }

  updateCamera(paused ? 0.0001 : dt);
  if (mode === 'playing' && !paused) {
    updateHUD();
    minimapT -= dt;
    if (minimapT <= 0) { minimapT = 0.12; drawMinimap(); }
  }
  if (flashLight.intensity > 0 && paused) flashLight.intensity = 0;
  renderer.render(scene, camera);
}

// debug/test handle (also handy in browser console)
window.__TLS = {
  teleport: (x, z, y) => teleportPlayer(V3(x, y === undefined ? city.groundHeightAt(x, z, 999) : y, z)),
  pos: () => playerMesh.position.toArray(),
  enemies: () => enemies.map(e => ({ type: e.type, hp: e.hp, dead: e.dead, pos: e.mesh.position.toArray() })),
  killAll: () => enemies.filter(e => !e.dead).forEach(e => damageEnemy(e, 999999, playerMesh.position.clone(), 0)),
  state: () => S,
  startMission: id => { beginMission(id); }, // fire-and-forget (returns undefined)
  startFreeRoam: () => startFreeRoam(),
  swinging: () => swinging,
  interact: () => activeInteract ? { progress: activeInteract.progress, done: activeInteract.done, label: activeInteract.label, pos: activeInteract.pos.toArray() } : null,
  keysDown: () => [...keys],
  dlgState: () => dlg ? { idx: dlg.idx, lines: dlg.lines.length, choiceMode: dlg.choiceMode, chars: dlg.chars } : null,
  missionToken: () => directorToken,
  setTimeScale: n => { timeScale = n; },
  getTimeScale: () => timeScale,
  vanPos: () => currentVan ? currentVan.mesh.position.toArray() : null,
  vanDone: () => currentVan ? currentVan.done : null,
  expireTimer: () => { missionTimerLeft = 0.01; },
  timerLeft: () => missionTimerLeft,
  trySwing: () => { const a = findSwingAnchor(); if (a) { attachSwing(a); return swingAnchor.toArray(); } return null; },
  hp: () => P.hp, energy: () => P.energy, vel: () => P.vel.length(),
  mode: () => mode,
};

// ---------------- init ----------------
async function init() {
  const bar = $('loadBar'), txt = $('loadText');
  const setProgress = async (p, t) => { bar.style.width = p + '%'; txt.textContent = t; await new Promise(r => requestAnimationFrame(r)); };
  await setProgress(15, 'रुद्रपुर की सड़कें बन रही हैं…');
  city.setWeather(weatherMode);
  applyQuality();
  await setProgress(40, 'बिल्डिंग्स, मार्केट और टावर खड़े हो रहे हैं…');
  // named characters start hidden in park scene for backdrop
  placeChar(kashishMesh, V3(-111, 0, 109.5), V3(-114, 0, 112), false);
  await setProgress(65, 'जाल-वीर तैयार हो रहा है…');
  wireUI();
  applySettingsToUI();
  refreshContinueBtn();
  $('creditsText').textContent = CREDITS_TEXT;
  renderMissionList();
  // place player for menu backdrop
  setCostume(true);
  teleportPlayer(V3(-114, 0, 112), null, V3(-111, 0, 109));
  if (hasSave && S.playerPos && !S.endedFreeRoam) { /* continue uses mission spawn */ }
  healPlayerFull();
  await setProgress(85, 'वेब-शूटर में जाला लोड हो रहा है…');
  syncAudioVolumes();
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  animate();
  await setProgress(100, 'हो गया! रुद्रपुर तुम्हारा इंतज़ार कर रहा है।');
  setTimeout(() => {
    $('loadingScreen').classList.add('hidden');
    mode = 'menu';
    $('mainMenu').classList.remove('hidden');
  }, 450);
}
init().catch(err => {
  console.error(err);
  $('loadText').textContent = 'लोड होने में गड़बड़: ' + (err && err.message ? err.message : err) + ' — पेज रीफ़्रेश करो।';
});
