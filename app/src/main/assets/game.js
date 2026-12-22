import * as THREE from "./three/three.module.min.js";
import { buildLobbyScene, buildMatchScene, sampleTerrainHeight } from "./world.js";
import { createOperatorRig, createTransportPlane, loadLootBoxTemplate, loadGlooWallTemplate } from "./entities.js";
import { soundEngine } from "./audio.js";

const WEAPON_STATS = {
  ar_valkyrie: { dmg: 24, rateMs: 112, mag: 30, reloadMs: 1500, spread: 0.017 },
  smg_pulse:   { dmg: 17, rateMs: 76,  mag: 36, reloadMs: 1250, spread: 0.029 },
  dmr_solaris: { dmg: 46, rateMs: 410, mag: 12, reloadMs: 1750, spread: 0.004 },
  sg_titan:    { dmg: 64, rateMs: 650, mag: 8,  reloadMs: 1950, spread: 0.068 },
};

const BOT_NAMES = [
  "Lucas_BR", "Gabriel_Pro", "Matheus09", "PedroFF", "Rafael_X",
  "Bruno_Sniper", "Thiago_RJ", "Felipe_SP", "Davi_Gamer", "Enzo_BR",
  "Caio_Elite", "Vitor_77", "Arthur_FPS", "Gustavo_MG", "Igor_Rush", "Henrique_Z",
];

const BOT_ACCENTS = [0xf59e0b, 0x22d3ee, 0xef4444, 0x10b981, 0xa855f7, 0xf97316, 0xec4899];
const BOT_SKINS = ["skin_default", "skin_solar_amber", "skin_cyber_cyan", "skin_crimson_apex"];
const BOT_WEAPONS = ["ar_valkyrie", "smg_pulse", "dmr_solaris", "sg_titan"];

const canvas = document.getElementById("gameCanvas");
const hitFlash = document.getElementById("hitFlash");
const hitMarker = document.getElementById("hitMarker");
const labelsLayer = document.getElementById("labelsLayer");
const errBanner = document.getElementById("errBanner");

window.addEventListener("error", (ev) => {
  errBanner.style.display = "block";
  errBanner.textContent = "3D: " + ev.message;
});
window.LBR_REPORT_ERROR = (msg) => {
  errBanner.style.display = "block";
  errBanner.textContent = String(msg);
};

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "default", failIfMajorPerformanceCaveat: false });
} catch (e) {
  errBanner.style.display = "block";
  errBanner.textContent = "WebGL indisponível: " + (e && e.message ? e.message : e);
  throw e;
}

const gl = renderer.getContext();
let isSoftwareGl = false;
try {
  const dbg = gl && gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
  isSoftwareGl = /swiftshader|llvmpipe|software|mesa offscreen/i.test(gpu);
} catch (_) {}

renderer.setPixelRatio(isSoftwareGl ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = !isSoftwareGl;
renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.toneMapping = isSoftwareGl ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.16;

let glLost = false;
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  glLost = true;
  errBanner.style.display = "block";
  errBanner.textContent = "Contexto 3D interrompido — tentando restaurar...";
});
canvas.addEventListener("webglcontextrestored", () => {
  glLost = false;
  errBanner.style.display = "none";
});

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 1200);

// Shared state
let mode = "LOBBY"; // "LOBBY" | "MATCH"
let lobbySubMode = "LOBBY";
let isTraining = false; // True when playing Solo/BR with smart bots
let localUid = "";
let selectedCharId = "chimpanski";
let selectedWeaponId = "ar_valkyrie";
let selectedSkinId = "skin_default";
let sensitivity = 1.0;
let autoAimEnabled = true;

// Lightweight procedural sunset environment map so J.B. Chimpanski's gold suit gleams nicely
let sharedEnvMap = null;
if (!isSoftwareGl && typeof THREE.PMREMGenerator === "function") {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x2d3560);
    const warmPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 8),
      new THREE.MeshBasicMaterial({ color: 0xffc070, side: THREE.DoubleSide })
    );
    warmPanel.position.set(0, 3, -10);
    envScene.add(warmPanel);
    const coolPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 7),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    coolPanel.position.set(8, 2, 8);
    coolPanel.lookAt(0, 0, 0);
    envScene.add(coolPanel);
    const skyPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshBasicMaterial({ color: 0xffe0b2, side: THREE.DoubleSide })
    );
    skyPanel.rotation.x = Math.PI / 2;
    skyPanel.position.y = 9;
    envScene.add(skyPanel);
    sharedEnvMap = pmrem.fromScene(envScene, 0.04).texture;
    [warmPanel, coolPanel, skyPanel].forEach((m) => {
      m.geometry.dispose();
      m.material.dispose();
    });
    pmrem.dispose();
  } catch (_) {}
}

// Lobby world
const lobbyWorld = buildLobbyScene(isSoftwareGl);
if (sharedEnvMap) lobbyWorld.scene.environment = sharedEnvMap;
const lobbyRig = createOperatorRig(selectedCharId, selectedSkinId, isSoftwareGl, true);
lobbyRig.root.position.set(0, 0.22, 0);
lobbyWorld.scene.add(lobbyRig.root);
let lobbyYaw = 0.25;
let lobbyYawVel = 0;

// Match world (created lazily on enterMatch)
let matchWorld = null;
let matchRig = null;
let planeObj = null;
const remotePlayers = new Map();
const bots = [];
const killFeed = []; // latest 3 entries { text, crit, atMs }
const tracers = [];
const particles = [];
const grenades = [];
const shockwaves = [];
const sharedSparkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
const sharedGrenadeGeo = new THREE.SphereGeometry(0.18, 10, 8);
const sharedShockGeo = new THREE.RingGeometry(0.4, 0.72, 24);

// Shared weapon reserve mags so switching feels crisp
let weaponAmmoMap = {};

// Player match physics state
const player = {
  phase: "PLANE", // PLANE | DROPPING | GROUND | ELIMINATED
  x: 0, y: 78, z: 120,
  vx: 0, vy: 0, vz: 0,
  yaw: 0,
  prevYaw: 0,
  yawVel: 0,
  pitch: -0.08,
  camHeightCur: 1.78,
  camRollCur: 0,
  camDrop: 0,
  coyoteTimer: 0,
  jumpBufferTimer: 0,
  stepDustTimer: 0,
  hp: 100, shield: 60,
  ammo: 30, reserve: 120,
  reloading: false,
  reloadTimer: 0,
  crouching: false,
  aiming: false,
  firing: false,
  sprintLocked: false,
  lastShotAt: 0,
  recoil: 0,
  camShake: 0,
  kills: 0,
  hits: 0,
  onGround: false,
  wasOnGround: false,
  joyX: 0, joyY: 0,
  zoneCenterX: 0, zoneCenterZ: 0,
  zoneRadius: 160,
  planeProgress: 0,
  planeAngle: 0.35,
  matchStartMs: 0,
  matchEnded: false,
  firedSinceSync: false,
  grenades: 3,
  glooWalls: 4,
  medkits: 2,
  healing: false,
  healTimer: 0,
  streakCount: 0,
  lastKillAt: 0,
  streakBanner: "",
  streakBannerUntil: 0,
  damageDirDeg: -1,
  damageDirUntil: 0,
};

let lastSyncMs = 0;
let lastHudMs = 0;
let lastTime = performance.now();
const raycaster = new THREE.Raycaster();
const muzzleLight = new THREE.PointLight(0xffb703, 0, 12);

// Direct canvas touch drag for smooth zero-latency camera rotation
const touchState = new Map();
canvas.addEventListener("pointerdown", (e) => {
  soundEngine.unlock();
  touchState.set(e.pointerId, { x: e.clientX, y: e.clientY });
});
canvas.addEventListener("pointermove", (e) => {
  const prev = touchState.get(e.pointerId);
  if (!prev) return;
  const dx = e.clientX - prev.x;
  const dy = e.clientY - prev.y;
  prev.x = e.clientX;
  prev.y = e.clientY;
  if (mode === "LOBBY") {
    lobbyYaw += dx * 0.011;
    lobbyYawVel = dx * 0.008;
  } else if (mode === "MATCH" && !player.matchEnded) {
    const sens = 0.0049 * sensitivity * (player.aiming ? 0.5 : 1.0);
    player.yaw -= dx * sens;
    player.pitch = THREE.MathUtils.clamp(player.pitch - dy * sens * 0.78, -0.78, 0.72);
  }
});
canvas.addEventListener("pointerup", (e) => touchState.delete(e.pointerId));
canvas.addEventListener("pointercancel", (e) => touchState.delete(e.pointerId));

window.addEventListener("resize", () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

function callAndroid(method, ...args) {
  if (window.AndroidBridge && typeof window.AndroidBridge[method] === "function") {
    try { window.AndroidBridge[method](...args); } catch (_) {}
  }
}

function pushKillFeed(text, crit = false) {
  killFeed.unshift({ text, crit, atMs: performance.now() });
  if (killFeed.length > 3) killFeed.pop();
}

function showHitMarker(isCrit = false) {
  hitMarker.classList.toggle("crit", !!isCrit);
  hitMarker.style.opacity = "1";
  setTimeout(() => { hitMarker.style.opacity = "0"; }, 120);
}

function spawnDamageNumber(worldPos, dmg, isCrit = false) {
  const proj = worldPos.clone().project(camera);
  if (proj.z > 1) return;
  const x = (proj.x * 0.5 + 0.5) * window.innerWidth + (Math.random() - 0.5) * 18;
  const y = (-proj.y * 0.5 + 0.5) * window.innerHeight - 10;
  const el = document.createElement("div");
  el.className = "dmgPop" + (isCrit ? " crit" : "");
  el.textContent = isCrit ? `-${dmg} HS!` : `-${dmg}`;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  document.body.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 660);
}

function spawnTracer(start, end, color = 0xfef08a) {
  const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 });
  const line = new THREE.Line(geo, mat);
  if (matchWorld) matchWorld.scene.add(line);
  tracers.push({ line, life: 0.1 });
}

function spawnSparks(pos, color = 0xf59e0b, count = 8, speed = 8) {
  if (!matchWorld) return;
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(sharedSparkGeo, mat);
    m.position.copy(pos);
    matchWorld.scene.add(m);
    particles.push({
      mesh: m,
      vx: (Math.random() - 0.5) * speed,
      vy: 1.4 + Math.random() * (speed * 0.65),
      vz: (Math.random() - 0.5) * speed,
      life: 0.34 + Math.random() * 0.25,
    });
  }
}

function spawnShockwave(pos, color = 0xf97316) {
  if (!matchWorld) return;
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(sharedShockGeo, mat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(pos.x, pos.y + 0.18, pos.z);
  matchWorld.scene.add(ring);
  shockwaves.push({ mesh: ring, life: 0.45, maxLife: 0.45 });
}

function throwGrenade() {
  if (mode !== "MATCH" || player.phase !== "GROUND" || player.matchEnded || player.grenades <= 0) return;
  player.grenades--;
  const fwdX = -Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  const mat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6, emissive: 0xef4444, emissiveIntensity: 0.4 });
  const mesh = new THREE.Mesh(sharedGrenadeGeo, mat);
  mesh.position.set(player.x + fwdX * 0.8, player.y + 1.55, player.z + fwdZ * 0.8);
  matchWorld.scene.add(mesh);
  const pitchBoost = Math.max(0.1, player.pitch + 0.35);
  grenades.push({
    mesh,
    x: mesh.position.x, y: mesh.position.y, z: mesh.position.z,
    vx: fwdX * 18.5,
    vy: 8.5 + pitchBoost * 8,
    vz: fwdZ * 18.5,
    fuse: 2.1,
    bounced: false,
  });
  soundEngine.playThrow();
  pushHud();
}

function useMedkit() {
  if (mode !== "MATCH" || player.phase !== "GROUND" || player.matchEnded) return;
  if (player.healing || player.medkits <= 0 || (player.hp >= 100 && player.shield >= 100)) return;
  player.healing = true;
  player.healTimer = 1.6;
  soundEngine.playCrouch();
  pushHud();
}

let cachedGlooTpl = null;
function ensureGlooTemplate() {
  if (cachedGlooTpl) return Promise.resolve(cachedGlooTpl);
  return loadGlooWallTemplate(isSoftwareGl).then((tpl) => {
    cachedGlooTpl = tpl;
    return tpl;
  });
}

function damageGlooWall(gw, dmg, hitPoint = null) {
  if (!gw || gw.destroyed || !matchWorld) return;
  gw.hp -= dmg;
  const hpRatio = Math.max(0.25, gw.hp / (gw.maxHp || 220));
  if (gw.mats) {
    gw.mats.forEach((m) => {
      m.opacity = 0.48 + hpRatio * 0.42;
      if (m.emissiveIntensity !== undefined) {
        m.emissiveIntensity = 0.25 + (1 - hpRatio) * 0.55;
      }
    });
  }
  const sparkPos = hitPoint || new THREE.Vector3(gw.x, gw.y + 1.1, gw.z);
  spawnSparks(sparkPos, 0x7dd3fc, 8, 9.5);
  spawnSparks(sparkPos, 0xe0f2fe, 5, 6.5);
  if (gw.hp <= 0) {
    gw.destroyed = true;
    gw.hp = 0;
    gw.mesh.visible = false;
    gw.hitMesh.visible = false;
    if (matchWorld.physics) {
      matchWorld.physics.removeBox(gw.boxRef);
      matchWorld.physics.unregisterGlbCompound(gw.compoundRef);
    }
    spawnSparks(new THREE.Vector3(gw.x, gw.y + 1.15, gw.z), 0x38bdf8, 20, 14);
    spawnSparks(new THREE.Vector3(gw.x, gw.y + 1.15, gw.z), 0xf0f9ff, 14, 10);
    soundEngine.playGlooBreak();
  }
}

let lastGlooDeployAt = 0;
function deployGlooWall() {
  if (mode !== "MATCH" || player.phase !== "GROUND" || player.matchEnded) return;
  if (player.glooWalls <= 0 || !matchWorld || !matchWorld.registerWorldGlooWall) return;
  const now = performance.now();
  if (now - lastGlooDeployAt < 280) return;
  lastGlooDeployAt = now;
  player.glooWalls--;
  // Place curved shield 2.85m straight ahead, perpendicular to player aim (classic Free Fire Gelo slam!)
  const fwdX = -Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  const gx = THREE.MathUtils.clamp(player.x + fwdX * 2.85, -162, 162);
  const gz = THREE.MathUtils.clamp(player.z + fwdZ * 2.85, -162, 162);
  const gy = matchWorld.physics
    ? matchWorld.physics.sampleFloor(gx, player.y + 0.6, gz, 1.2, false).y
    : sampleTerrainHeight(gx, gz);
  const rotY = player.yaw;

  ensureGlooTemplate().then((tpl) => {
    if (!tpl || !matchWorld || mode !== "MATCH") return;
    const wall = tpl.clone(true);
    matchWorld.registerWorldGlooWall(wall, gx, gy, gz, rotY);
    spawnSparks(new THREE.Vector3(gx, gy + 0.9, gz), 0x7dd3fc, 16, 11);
    spawnSparks(new THREE.Vector3(gx, gy + 0.5, gz), 0xf0f9ff, 10, 7);
    soundEngine.playGlooDeploy();
    player.camShake = Math.min(0.12, player.camShake + 0.045);
  });
  pushHud();
}

function explodeAt(x, y, z, radius = 11.5, sourceLabel = "Você (Granada)") {
  const pos = new THREE.Vector3(x, y, z);
  spawnShockwave(pos, 0xf97316);
  spawnSparks(pos, 0xfacc15, 22, 16);
  spawnSparks(pos, 0xef4444, 16, 12);
  soundEngine.playExplosion();

  const distP = Math.hypot(player.x - x, player.z - z);
  player.camShake = Math.min(0.28, player.camShake + Math.max(0.05, 0.28 * (1 - distP / 35)));

  if (distP < radius && player.phase === "GROUND") {
    const falloff = 1 - distP / radius;
    damagePlayer(Math.round(48 * falloff), x, z);
  }

  bots.forEach((b) => {
    if (!b.alive) return;
    const d = Math.hypot(b.x - x, b.z - z);
    if (d < radius) {
      const dmg = Math.round(135 * (1 - d / radius));
      b.hp -= dmg;
      b.rig.kickHitFlash();
      spawnDamageNumber(new THREE.Vector3(b.x, b.y + 1.5, b.z), dmg, dmg >= 80);
      if (b.hp <= 0) {
        showHitMarker(true);
        soundEngine.playHit(true, true);
        eliminateBot(b, sourceLabel, true, true);
      }
    }
  });

  // Chain-reaction detonation on nearby explosive red fuel barrels!
  if (matchWorld && matchWorld.explosiveBarrels) {
    matchWorld.explosiveBarrels.forEach((br) => {
      if (br.exploded) return;
      const db = Math.hypot(br.x - x, br.z - z);
      if (db < radius * 0.78) {
        br.hp -= 50;
        if (br.hp <= 0) {
          setTimeout(() => {
            if (!br.exploded && mode === "MATCH") {
              detonateBarrel(br);
            }
          }, 160);
        }
      }
    });
  }

  // Explosions crack or shatter nearby Free Fire Gloo Walls!
  if (matchWorld && matchWorld.glooWalls) {
    matchWorld.glooWalls.forEach((gw) => {
      if (gw.destroyed) return;
      const dg = Math.hypot(gw.x - x, gw.z - z);
      if (dg < radius * 0.9) {
        damageGlooWall(gw, Math.round(135 * (1 - dg / radius)));
      }
    });
  }
}

function detonateBarrel(barrel) {
  if (!barrel || barrel.exploded) return;
  barrel.exploded = true;
  barrel.hp = 0;
  barrel.mesh.visible = false;
  barrel.hitMesh.visible = false;
  if (barrel.boxRef) {
    barrel.boxRef.minY = -999;
    barrel.boxRef.maxY = -998;
    barrel.boxRef.topY = -999;
  }
  // Leave a subtle dark scorch mark on the ground where the barrel exploded
  if (matchWorld && matchWorld.scene) {
    const scorch = new THREE.Mesh(
      new THREE.CircleGeometry(1.75, 16),
      new THREE.MeshBasicMaterial({ color: 0x111827, transparent: true, opacity: 0.65, depthWrite: false })
    );
    scorch.rotation.x = -Math.PI / 2;
    scorch.position.set(barrel.x, barrel.y + 0.05, barrel.z);
    matchWorld.scene.add(scorch);
  }
  pushKillFeed("Barril explosivo detonado!", true);
  explodeAt(barrel.x, barrel.y + 0.6, barrel.z, 12.5, "Você (Barril)");
}

function spawnBotDropLoot(x, z) {
  if (!matchWorld) return;
  const y = matchWorld.physics
    ? matchWorld.physics.sampleFloor(x, sampleTerrainHeight(x, z) + 0.5, z, 1.0, false).y
    : sampleTerrainHeight(x, z);
  const wrap = new THREE.Group();
  wrap.position.set(x, y + 0.04, z);
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.88, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.05;
  wrap.add(halo);
  const fallback = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.45, 0.65),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.45 })
  );
  fallback.position.y = 0.24;
  wrap.add(fallback);
  matchWorld.scene.add(wrap);
  loadLootBoxTemplate(isSoftwareGl).then((tpl) => {
    if (!tpl) return;
    fallback.visible = false;
    wrap.add(tpl);
  });
  matchWorld.lootItems.push({ id: `drop_${Math.random()}`, mesh: wrap, x, z, y, active: true, kind: "MED" });
}

function clearLabels() {
  labelsLayer.innerHTML = "";
  bots.length = 0;
  killFeed.length = 0;
  remotePlayers.forEach((rp) => { rp.labelEl = null; });
}

function spawnSmartBots(count = 11) {
  if (!matchWorld) return;
  // Distribute bots purposefully across ALL 6 original 340m Ilha Solaris districts
  const districtAnchors = [
    [16, -24], [-18, 22],             // Base Solaris outskirts
    [-14, -72], [14, -72],            // Solstice Mill plaza
    [-64, 14], [-86, 6],              // Arena Solaris speedway
    [58, -38], [80, -34],             // Mirante Villa yard
    [62, 34], [78, 52],               // Porto Apex shipping yard
    [6, 76],                          // Píer Sul lookout
  ];
  const shuffled = [...BOT_NAMES].sort(() => Math.random() - 0.5);
  for (let i = 0; i < count; i++) {
    const name = shuffled[i % shuffled.length];
    const [ax, az] = districtAnchors[i % districtAnchors.length];
    const x = ax + (Math.random() - 0.5) * 10;
    const z = az + (Math.random() - 0.5) * 10;
    const groundY = sampleTerrainHeight(x, z);
    const startY = groundY + 20 + Math.random() * 30;
    const skin = BOT_SKINS[i % BOT_SKINS.length];
    const weapon = BOT_WEAPONS[i % BOT_WEAPONS.length];
    const accent = BOT_ACCENTS[i % BOT_ACCENTS.length];

    // Sleek Kaelen rig with distinct enemy tactical colors (skip heavy backpack clone per bot for smooth FPS)
    const rig = createOperatorRig("kaelen", skin, isSoftwareGl, false);
    if (typeof rig.setWeapon === "function") {
      rig.setWeapon(weapon);
    }
    if (rig.materials && rig.materials.accentMat) {
      rig.materials.accentMat.color.setHex(accent);
      rig.materials.accentMat.emissive.setHex(accent);
    }
    rig.root.position.set(x, startY, z);
    matchWorld.scene.add(rig.root);

    // Body + Head hitboxes aligned to Free Fire 1.76m operator height!
    const bodyHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 1.28, 0.84),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    bodyHit.userData = { botIndex: i, isHead: false };
    matchWorld.scene.add(bodyHit);

    const headHit = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 6),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    headHit.userData = { botIndex: i, isHead: true };
    matchWorld.scene.add(headHit);

    const el = document.createElement("div");
    el.className = "tag bot";
    el.innerHTML = `${name}<div class="hpbar"><div class="hpfill" style="width:100%"></div></div>`;
    labelsLayer.appendChild(el);

    bots.push({
      id: `bot_${i}`,
      name,
      rig,
      bodyHit,
      headHit,
      labelEl: el,
      weaponId: weapon,
      x, y: startY, z,
      yaw: Math.random() * Math.PI * 2,
      hp: 100,
      maxHp: 100,
      alive: true,
      phase: "DROPPING",
      goalX: (Math.random() - 0.5) * 60,
      goalZ: (Math.random() - 0.5) * 60,
      nextGoalAt: performance.now() + 2000 + Math.random() * 4000,
      lastShotAt: 0,
      lastPingAt: 0,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      nextStrafeAt: 0,
      deathRemoveAt: 0,
    });
  }
}

function enterLobby() {
  mode = "LOBBY";
  soundEngine.setPlaneAmbience(false);
  soundEngine.setWindAmbience(0);
  clearLabels();
  player.firing = false;
  player.sprintLocked = false;
  if (lobbyRig && selectedCharId === "chimpanski" && typeof lobbyRig.claimChimpanski === "function") {
    lobbyRig.claimChimpanski();
  }
}

function enterMatch(config) {
  mode = "MATCH";
  isTraining = !!config.training;
  localUid = config.uid || "";
  selectedCharId = config.characterId || selectedCharId;
  selectedWeaponId = config.weaponId || selectedWeaponId;
  selectedSkinId = config.weaponSkinId || selectedSkinId;
  sensitivity = config.sensitivity || 1.0;

  clearLabels();
  remotePlayers.clear();
  tracers.length = 0;
  particles.length = 0;
  grenades.length = 0;
  shockwaves.length = 0;

  matchWorld = buildMatchScene(isTraining, isSoftwareGl);
  if (sharedEnvMap) matchWorld.scene.environment = sharedEnvMap;
  matchRig = createOperatorRig(selectedCharId, selectedSkinId, isSoftwareGl, true);
  if (typeof matchRig.setWeapon === "function") {
    matchRig.setWeapon(selectedWeaponId);
  }
  if (selectedCharId === "chimpanski" && typeof matchRig.claimChimpanski === "function") {
    matchRig.claimChimpanski();
  }
  matchWorld.scene.add(matchRig.root);
  matchWorld.scene.add(muzzleLight);

  planeObj = createTransportPlane();
  matchWorld.scene.add(planeObj.group);

  // Initialize per-weapon magazines
  weaponAmmoMap = {};
  Object.entries(WEAPON_STATS).forEach(([id, st]) => {
    weaponAmmoMap[id] = { ammo: st.mag, reserve: st.mag * 4 };
  });

  const wStats = WEAPON_STATS[selectedWeaponId] || WEAPON_STATS.ar_valkyrie;
  player.phase = "PLANE";
  player.planeAngle = ((config.planeAngleDeg || 25) * Math.PI) / 180;
  player.planeProgress = 0;
  player.zoneCenterX = config.zoneCenterX || 0;
  player.zoneCenterZ = config.zoneCenterZ || 0;
  player.zoneRadius = config.zoneRadius || 160;
  player.hp = 100;
  player.shield = 60;
  player.ammo = wStats.mag;
  player.reserve = wStats.mag * 4;
  player.reloading = false;
  player.reloadTimer = 0;
  player.crouching = false;
  player.aiming = false;
  player.firing = false;
  player.sprintLocked = false;
  player.kills = 0;
  player.hits = 0;
  player.recoil = 0;
  player.camShake = 0;
  player.matchEnded = false;
  player.matchStartMs = performance.now();
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.yaw = 0;
  player.prevYaw = 0;
  player.yawVel = 0;
  player.pitch = -0.18;
  player.camHeightCur = 1.78;
  player.camRollCur = 0;
  player.camDrop = 0;
  player.coyoteTimer = 0;
  player.jumpBufferTimer = 0;
  player.wasOnGround = false;
  player.grenades = 3;
  player.glooWalls = 4;
  player.medkits = 2;
  ensureGlooTemplate();
  player.healing = false;
  player.healTimer = 0;
  player.streakCount = 0;
  player.lastKillAt = 0;
  player.streakBanner = "";
  player.streakBannerUntil = 0;
  player.damageDirDeg = -1;
  player.damageDirUntil = 0;

  // Populate Free Fire-style smart bots with realistic names when playing solo/BR bot mode!
  if (isTraining) {
    spawnSmartBots(11); // 11 bots + Player = 12 vivos!
  }

  soundEngine.setPlaneAmbience(true);
  soundEngine.setWindAmbience(0);
  pushHud();
}

function ejectFromPlane() {
  if (mode !== "MATCH" || player.phase !== "PLANE") return;
  player.phase = "DROPPING";
  player.vy = -12;
  player.pitch = -0.22;
  soundEngine.setPlaneAmbience(false);
  soundEngine.playJumpPlane();
  soundEngine.setWindAmbience(0.85);
  pushHud();
}

function startReload() {
  if (mode !== "MATCH" || player.phase !== "GROUND" || player.reloading) return;
  const stats = WEAPON_STATS[selectedWeaponId] || WEAPON_STATS.ar_valkyrie;
  if (player.ammo >= stats.mag || player.reserve <= 0) return;
  player.reloading = true;
  player.reloadTimer = stats.reloadMs / 1000;
  soundEngine.playReload(selectedWeaponId);
  pushHud();
}

function switchWeapon(nextWeaponId) {
  if (!WEAPON_STATS[nextWeaponId] || nextWeaponId === selectedWeaponId) return;
  // Save current ammo state
  weaponAmmoMap[selectedWeaponId] = { ammo: player.ammo, reserve: player.reserve };
  selectedWeaponId = nextWeaponId;
  const saved = weaponAmmoMap[nextWeaponId] || { ammo: WEAPON_STATS[nextWeaponId].mag, reserve: WEAPON_STATS[nextWeaponId].mag * 4 };
  player.ammo = saved.ammo;
  player.reserve = saved.reserve;
  player.reloading = false;
  player.reloadTimer = 0;
  if (matchRig && typeof matchRig.setWeapon === "function") {
    matchRig.setWeapon(nextWeaponId);
  }
  soundEngine.playWeaponSwitch();
  pushHud();
}

function damagePlayer(amount, srcX = null, srcZ = null) {
  if (player.matchEnded || player.phase === "ELIMINATED") return;
  let rem = amount;
  let hitShield = false;
  if (player.shield > 0) {
    hitShield = true;
    const absorb = Math.min(player.shield, rem * 0.7);
    player.shield = Math.max(0, player.shield - absorb);
    rem -= absorb;
  }
  player.hp = Math.max(0, player.hp - rem);
  player.camShake = Math.min(0.18, player.camShake + 0.08);
  if (srcX !== null && srcZ !== null) {
    const targetYaw = Math.atan2(-(srcX - player.x), -(srcZ - player.z));
    let rel = targetYaw - player.yaw;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    player.damageDirDeg = ((-rel * 180) / Math.PI + 360) % 360;
    player.damageDirUntil = performance.now() + 950;
    if (matchRig) {
      matchRig.kickHitFlash(Math.sin(rel), Math.cos(rel));
    }
  } else if (matchRig) {
    matchRig.kickHitFlash(0, -1);
  }
  soundEngine.playDamage(hitShield);
  hitFlash.style.opacity = "0.72";
  setTimeout(() => { hitFlash.style.opacity = "0"; }, 160);

  if (player.hp <= 0) {
    player.phase = "ELIMINATED";
    player.matchEnded = true;
    matchRig.setDead(true);
    soundEngine.playDefeat();
    soundEngine.setWindAmbience(0);
    callAndroid("onMatchEnded", false, player.kills);
    pushHud();
  }
}

function eliminateBot(bot, killerName, isPlayerKiller, isHeadshot) {
  if (!bot.alive) return;
  bot.alive = false;
  bot.hp = 0;
  bot.phase = "ELIMINATED";
  bot.rig.setDead(true);
  bot.bodyHit.visible = false;
  bot.headHit.visible = false;
  bot.deathRemoveAt = performance.now() + 3200;
  if (bot.labelEl) bot.labelEl.style.display = "none";

  spawnBotDropLoot(bot.x, bot.z);
  pushKillFeed(`${killerName} eliminou ${bot.name}${isHeadshot ? " [HS]" : ""}`, isHeadshot);
  if (isPlayerKiller) {
    player.kills++;
    const nowMs = performance.now();
    if (nowMs - player.lastKillAt < 9000) {
      player.streakCount++;
    } else {
      player.streakCount = 1;
    }
    player.lastKillAt = nowMs;
    if (player.streakCount >= 2) {
      const label = player.streakCount === 2 ? "DUPLO ABATE!"
        : player.streakCount === 3 ? "TRIPLO ABATE!"
        : player.streakCount === 4 ? "CHACINA!"
        : "IMPARÁVEL!";
      player.streakBanner = label;
      player.streakBannerUntil = nowMs + 2800;
      soundEngine.playKillStreak(player.streakCount);
    }
  }
  checkBotMatchVictory();
}

function checkBotMatchVictory() {
  if (!isTraining || player.matchEnded) return;
  const aliveBots = bots.filter((b) => b.alive).length;
  if (aliveBots === 0 && player.hp > 0) {
    player.matchEnded = true;
    soundEngine.playVictory();
    soundEngine.setWindAmbience(0);
    callAndroid("onMatchEnded", true, player.kills);
    pushHud();
  }
}

function applyAimAssist() {
  if (!autoAimEnabled || !isTraining || bots.length === 0) return;
  let bestAngleDiff = 0.09; // gentle ~5 degree magnetism cone
  let bestTargetYaw = null;
  bots.forEach((b) => {
    if (!b.alive || b.phase === "DROPPING") return;
    const dx = b.x - player.x;
    const dz = b.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 65 || dist < 1.5) return;
    const targetYaw = Math.atan2(-dx, -dz);
    let diff = targetYaw - player.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) < bestAngleDiff) {
      bestAngleDiff = Math.abs(diff);
      bestTargetYaw = player.yaw + diff * 0.22;
    }
  });
  if (bestTargetYaw !== null) player.yaw = bestTargetYaw;
}

function fireWeapon() {
  if (mode !== "MATCH" || player.phase !== "GROUND" || player.reloading || player.matchEnded) return;
  const now = performance.now();
  const stats = WEAPON_STATS[selectedWeaponId] || WEAPON_STATS.ar_valkyrie;
  if (now - player.lastShotAt < stats.rateMs) return;
  if (player.ammo <= 0) {
    startReload();
    return;
  }

  applyAimAssist();
  player.lastShotAt = now;
  player.ammo--;
  player.recoil = Math.min(1.0, player.recoil + 0.65);
  player.camShake = Math.min(0.14, player.camShake + (selectedWeaponId === "sg_titan" ? 0.08 : 0.025));
  player.firedSinceSync = true;
  player.pitch = Math.min(0.72, player.pitch + (selectedWeaponId === "sg_titan" ? 0.02 : 0.0075));

  soundEngine.playShot(selectedWeaponId, 1.0);

  // Muzzle flash light
  matchRig.muzzle.visible = true;
  setTimeout(() => { if (matchRig && matchRig.muzzle) matchRig.muzzle.visible = false; }, 45);
  muzzleLight.position.set(player.x, player.y + 1.6, player.z);
  muzzleLight.intensity = 4.6;

  // Raycast from screen center with slight weapon spread
  const spread = stats.spread * (player.aiming ? 0.3 : 1.0);
  const ndc = new THREE.Vector2((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread);
  raycaster.setFromCamera(ndc, camera);

  const muzzleWorld = new THREE.Vector3();
  matchRig.muzzle.getWorldPosition(muzzleWorld);

  // Check solid WORLD walls/cover/terrain FIRST so bullets NEVER shoot through walls!
  let wallDist = 195;
  let wallHit = null;
  if (matchWorld && matchWorld.physics) {
    wallHit = matchWorld.physics.raycastWorld(raycaster.ray.origin, raycaster.ray.direction, 195, true, true);
    if (wallHit) {
      wallDist = wallHit.distance;
    }
  }

  let hitDone = false;

  // Determine nearest bot hit and nearest explosive barrel hit so whichever is closer wins!
  let nearestBotHit = null;
  if (isTraining && bots.length > 0) {
    const botMeshes = [];
    bots.forEach((b) => {
      if (b.alive) {
        botMeshes.push(b.headHit, b.bodyHit);
      }
    });
    const hits = raycaster.intersectObjects(botMeshes, false);
    if (hits.length > 0 && hits[0].distance < wallDist) {
      nearestBotHit = hits[0];
    }
  }

  let nearestBarrelHit = null;
  if (matchWorld && matchWorld.explosiveBarrels && matchWorld.explosiveBarrels.length > 0) {
    const barrelMeshes = [];
    matchWorld.explosiveBarrels.forEach((br) => {
      if (!br.exploded) barrelMeshes.push(br.hitMesh);
    });
    if (barrelMeshes.length > 0) {
      const bHits = raycaster.intersectObjects(barrelMeshes, false);
      if (bHits.length > 0 && bHits[0].distance < wallDist) {
        nearestBarrelHit = bHits[0];
      }
    }
  }

  // Detect shots striking icy Free Fire Gloo Walls so players can crack/break enemy shields!
  let nearestGlooHit = null;
  if (matchWorld && matchWorld.glooWalls && matchWorld.glooWalls.length > 0) {
    const glooMeshes = [];
    matchWorld.glooWalls.forEach((gw) => {
      if (!gw.destroyed) glooMeshes.push(gw.hitMesh);
    });
    if (glooMeshes.length > 0) {
      const gHits = raycaster.intersectObjects(glooMeshes, false);
      if (gHits.length > 0 && gHits[0].distance <= wallDist + 0.65) {
        nearestGlooHit = gHits[0];
      }
    }
  }

  if (
    nearestGlooHit &&
    (!nearestBotHit || nearestGlooHit.distance < nearestBotHit.distance) &&
    (!nearestBarrelHit || nearestGlooHit.distance < nearestBarrelHit.distance)
  ) {
    const gw = matchWorld.glooWalls[nearestGlooHit.object.userData.glooIndex];
    if (gw && !gw.destroyed) {
      hitDone = true;
      spawnTracer(muzzleWorld, nearestGlooHit.point, 0x7dd3fc);
      showHitMarker(false);
      damageGlooWall(gw, stats.dmg, nearestGlooHit.point);
    }
  }

  // Shoot explosive red fuel barrel if it's closer than any bot!
  if (!hitDone && nearestBarrelHit && (!nearestBotHit || nearestBarrelHit.distance < nearestBotHit.distance)) {
    const br = matchWorld.explosiveBarrels[nearestBarrelHit.object.userData.barrelIndex];
    if (br && !br.exploded) {
      hitDone = true;
      br.hp -= stats.dmg;
      spawnTracer(muzzleWorld, nearestBarrelHit.point, 0xfbbf24);
      spawnSparks(nearestBarrelHit.point, 0xf97316, 12, 10);
      spawnDamageNumber(nearestBarrelHit.point, stats.dmg, false);
      showHitMarker(br.hp <= 0);
      soundEngine.playHit(br.hp <= 0, false);
      if (br.hp <= 0) {
        detonateBarrel(br);
      }
    }
  }

  // Check hits on smart AI bots (only if closer than solid wall cover!)
  if (!hitDone && nearestBotHit) {
    const h = nearestBotHit;
    const bot = bots[h.object.userData.botIndex];
    if (bot && bot.alive) {
      hitDone = true;
      const isHead = !!h.object.userData.isHead;
      const dmg = isHead ? stats.dmg * 2 : stats.dmg;
      bot.hp -= dmg;
      // Physical knockback impulse away from shot direction!
      bot.vx = (bot.vx || 0) + raycaster.ray.direction.x * 3.8;
      bot.vz = (bot.vz || 0) + raycaster.ray.direction.z * 3.8;
      bot.rig.kickHitFlash(raycaster.ray.direction.x, raycaster.ray.direction.z);
      player.hits++;
      spawnTracer(muzzleWorld, h.point, isHead ? 0xf87171 : 0xfef08a);
      spawnSparks(h.point, isHead ? 0xef4444 : 0xf59e0b, isHead ? 14 : 9);
      spawnDamageNumber(h.point, dmg, isHead);

      if (bot.hp <= 0) {
        showHitMarker(true);
        soundEngine.playHit(true, isHead);
        eliminateBot(bot, "Você", true, isHead);
      } else {
        showHitMarker(isHead);
        soundEngine.playHit(false, isHead);
      }
    }
  }

  // Check hits on REAL multiplayer players synced from Firestore (blocked by walls!)
  if (!hitDone && !isTraining && remotePlayers.size > 0) {
    const remoteRoots = [];
    remotePlayers.forEach((rp, uid) => {
      if (rp.data.phase === "GROUND") {
        rp.hitBox.userData = { remoteUid: uid };
        remoteRoots.push(rp.hitBox);
      }
    });
    const hits = raycaster.intersectObjects(remoteRoots, false);
    if (hits.length > 0 && hits[0].distance < wallDist) {
      hitDone = true;
      const h = hits[0];
      const targetUid = h.object.userData.remoteUid;
      spawnTracer(muzzleWorld, h.point, 0x22d3ee);
      spawnSparks(h.point, 0xef4444, 12);
      spawnDamageNumber(h.point, stats.dmg, false);
      showHitMarker(true);
      soundEngine.playHit(false, false);
      player.hits++;
      callAndroid("onRemoteHit", targetUid, stats.dmg);
    }
  }

  if (!hitDone) {
    if (wallHit) {
      spawnTracer(muzzleWorld, wallHit.point, 0xfde68a);
      spawnSparks(wallHit.point, wallHit.isTerrain ? 0xd4b685 : 0xe2e8f0, 6, 6.5);
    } else {
      const farPoint = raycaster.ray.origin.clone().add(raycaster.ray.direction.clone().multiplyScalar(140));
      spawnTracer(muzzleWorld, farPoint, 0xfde68a);
    }
  }

  if (player.ammo === 0) startReload();
  pushHud();
}

function resolveHorizontalCollisions(nx, nz, y, radius = 0.56, allowExact = true) {
  if (matchWorld && matchWorld.physics) {
    return matchWorld.physics.resolveHorizontal(nx, y, nz, radius, 1.85, 0.85, allowExact);
  }
  return { x: nx, z: nz };
}

function updateBots(dt, now, t) {
  if (!isTraining || !matchWorld) return;
  const phys = matchWorld.physics;

  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive) {
      if (now < b.deathRemoveAt) {
        b.rig.poseMatch(t, 0, false, false, 0, false, dt, 0, 0);
      } else if (b.rig.root.visible) {
        b.rig.root.visible = false;
      }
      continue;
    }

    if (b.vx === undefined) { b.vx = 0; b.vz = 0; b.vy = 0; b.yawVel = 0; b.onGround = true; }

    const floorInfo = phys ? phys.sampleFloor(b.x, b.y, b.z, 0.9, true) : { y: Math.max(-0.2, sampleTerrainHeight(b.x, b.z)) };
    const groundY = floorInfo.y;

    // Parachute drop physics for bots (lands cleanly on roofs, decks, Mill & terrain!)
    if (b.phase === "DROPPING") {
      b.y -= 9.5 * dt;
      if (b.y <= groundY + 0.05) {
        b.y = groundY;
        b.vy = 0;
        b.onGround = true;
        b.phase = "GROUND";
        b.rig.kickLand(0.85);
      }
      b.rig.root.position.set(b.x, b.y, b.z);
      b.rig.root.rotation.y = b.yaw + Math.PI;
      b.rig.poseMatch(t, 0, false, false, 0, true, dt, 0, 0.2, 0, -9.5, false);
      b.bodyHit.position.set(b.x, b.y + 0.72, b.z);
      b.headHit.position.set(b.x, b.y + 1.54, b.z);
      continue;
    }

    // Safe zone damage on bots
    const distZone = Math.hypot(b.x - player.zoneCenterX, b.z - player.zoneCenterZ);
    if (distZone > player.zoneRadius) {
      b.hp -= dt * 3.8;
      if (b.hp <= 0) {
        eliminateBot(b, "Zona Segura", false, false);
        continue;
      }
    }

    // Find closest enemy (with periodic real line-of-sight wall check!)
    let target = null;
    let bestDist = 56;

    if (player.phase === "GROUND" && !player.matchEnded) {
      const pd = Math.hypot(player.x - b.x, player.z - b.z);
      if (pd < bestDist) {
        bestDist = pd;
        target = { isPlayer: true, x: player.x, y: player.y, z: player.z, name: "Você" };
      }
    }
    for (let j = 0; j < bots.length; j++) {
      if (i === j || !bots[j].alive || bots[j].phase !== "GROUND") continue;
      const bd = Math.hypot(bots[j].x - b.x, bots[j].z - b.z);
      if (bd < bestDist) {
        bestDist = bd;
        target = { isPlayer: false, bot: bots[j], x: bots[j].x, y: bots[j].y, z: bots[j].z, name: bots[j].name };
      }
    }

    let targetYaw = b.yaw;
    let wishVx = 0;
    let wishVz = 0;
    let strafeInput = 0;
    let aiming = false;
    const moveSpeed = 5.6;

    if (target) {
      aiming = true;
      const dx = target.x - b.x;
      const dz = target.z - b.z;
      targetYaw = Math.atan2(-dx, -dz);

      // Tactical strafing + keep comfortable combat range
      if (now > b.nextStrafeAt) {
        b.strafeDir = Math.random() > 0.5 ? 1 : -1;
        b.nextStrafeAt = now + 900 + Math.random() * 1400;
      }
      const rx = Math.cos(b.yaw) * b.strafeDir;
      const rz = -Math.sin(b.yaw) * b.strafeDir;
      strafeInput = b.strafeDir * 0.7;

      let dirX = rx * 0.85;
      let dirZ = rz * 0.85;
      if (bestDist > 26) {
        dirX += (dx / bestDist) * 0.8;
        dirZ += (dz / bestDist) * 0.8;
      } else if (bestDist < 10) {
        dirX -= (dx / bestDist) * 0.6;
        dirZ -= (dz / bestDist) * 0.6;
      }
      const len = Math.hypot(dirX, dirZ) || 1;
      wishVx = (dirX / len) * moveSpeed;
      wishVz = (dirZ / len) * moveSpeed;

      // Fire realistic bursts — RESPECTING WALLS & COVER (cannot shoot through buildings!)
      const fireCooldown = target.isPlayer ? 920 + Math.random() * 680 : 620 + Math.random() * 520;
      if (now - b.lastShotAt > fireCooldown) {
        const hasLos = !phys || phys.hasLineOfSight(b.x, b.y + 1.35, b.z, target.x, target.y + 1.25, target.z);
        b.lastShotAt = now;
        if (hasLos) {
          b.lastPingAt = now;
          const muzzleWorld = new THREE.Vector3(b.x, b.y + 1.35, b.z);
          const targetPos = new THREE.Vector3(
            target.x + (Math.random() - 0.5) * 1.4,
            target.y + 1.2 + (Math.random() - 0.5) * 0.5,
            target.z + (Math.random() - 0.5) * 1.4
          );
          spawnTracer(muzzleWorld, targetPos, 0xfb923c);
          b.rig.muzzle.visible = true;
          setTimeout(() => { if (b.rig && b.rig.muzzle) b.rig.muzzle.visible = false; }, 55);

          // Distance-attenuated gunshot audio!
          const distPlayer = Math.hypot(b.x - player.x, b.z - player.z);
          const atten = THREE.MathUtils.clamp(1.0 - distPlayer / 90, 0.0, 0.58);
          soundEngine.playShot(b.weaponId, atten);

          if (target.isPlayer) {
            if (Math.random() < 0.36) {
              damagePlayer(6 + Math.floor(Math.random() * 5), b.x, b.z);
            }
          } else {
            if (Math.random() < 0.55) {
              target.bot.hp -= 18 + Math.floor(Math.random() * 14);
              target.bot.vx = (target.bot.vx || 0) + (dx / bestDist) * 2.8;
              target.bot.vz = (target.bot.vz || 0) + (dz / bestDist) * 2.8;
              target.bot.rig.kickHitFlash(dx / bestDist, dz / bestDist);
              if (target.bot.hp <= 0) {
                eliminateBot(target.bot, b.name, false, Math.random() < 0.2);
              }
            }
          }
        } else {
          // Blocked by wall -> flip strafe to flank around cover!
          b.strafeDir = -b.strafeDir;
        }
      }
    } else {
      // Roam toward safe zone center
      if (now > b.nextGoalAt || Math.hypot(b.goalX - b.x, b.goalZ - b.z) < 4) {
        const roamR = Math.max(8, player.zoneRadius * 0.72);
        const ang = Math.random() * Math.PI * 2;
        b.goalX = player.zoneCenterX + Math.cos(ang) * Math.random() * roamR;
        b.goalZ = player.zoneCenterZ + Math.sin(ang) * Math.random() * roamR;
        b.nextGoalAt = now + 4000 + Math.random() * 5000;
      }
      const dx = b.goalX - b.x;
      const dz = b.goalZ - b.z;
      const dist = Math.hypot(dx, dz) || 1;
      targetYaw = Math.atan2(-dx, -dz);
      wishVx = (dx / dist) * moveSpeed;
      wishVz = (dz / dist) * moveSpeed;
    }

    // Smooth yaw rotation (no instant robotic snap!)
    let yawDiff = targetYaw - b.yaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    const stepYaw = yawDiff * Math.min(1, dt * 8);
    b.yaw += stepYaw;
    b.yawVel = THREE.MathUtils.lerp(b.yawVel, stepYaw / Math.max(0.008, dt), Math.min(1, dt * 10));

    // Real momentum/inertia + swept wall sliding against buildings, trees, rocks, Mill & Circuit!
    b.vx = THREE.MathUtils.lerp(b.vx, wishVx, Math.min(1, dt * 9));
    b.vz = THREE.MathUtils.lerp(b.vz, wishVz, Math.min(1, dt * 9));

    if (phys) {
      const botNearPlayer = Math.hypot(b.x - player.x, b.z - player.z) < 42;
      const moved = phys.moveHorizontalSwept(b.x, b.y, b.z, b.vx, b.vz, dt, 0.50, 1.76, 0.85, botNearPlayer);
      b.x = moved.x;
      b.z = moved.z;
      b.vx = moved.vx;
      b.vz = moved.vz;
      // Pick a new direction smoothly if blocked by a wall while roaming
      if (moved.collided && !target) {
        b.goalX = b.x + (Math.random() - 0.5) * 32;
        b.goalZ = b.z + (Math.random() - 0.5) * 32;
        b.nextGoalAt = now + 2200;
      }
      // Solid separation from player so enemies cannot walk through you!
      if (player.phase === "GROUND") {
        phys.separateActors(player, b, 1.02, 0.35);
      }
      // Solid separation between bots so they never stack on each other!
      for (let j = i + 1; j < bots.length; j++) {
        if (bots[j].alive && bots[j].phase === "GROUND") {
          phys.separateActors(b, bots[j], 0.96, 0.5);
        }
      }
    }

    // Real vertical gravity + floor/roof/stair grounding for bots
    const nextFloor = phys ? phys.sampleFloor(b.x, b.y, b.z, 0.85, Math.hypot(b.x - player.x, b.z - player.z) < 40) : { y: groundY };
    b.vy -= 24.0 * dt;
    b.y += b.vy * dt;
    if (b.y <= nextFloor.y) {
      b.y = nextFloor.y;
      b.vy = 0;
      b.onGround = true;
    } else {
      b.onGround = false;
    }

    const botSpeed = Math.hypot(b.vx, b.vz);
    b.rig.root.position.set(b.x, b.y, b.z);
    b.rig.root.rotation.y = b.yaw + Math.PI;
    b.rig.poseMatch(t, botSpeed, false, aiming, 0, false, dt, strafeInput, 1, b.yawVel, b.vy, b.onGround);
    b.bodyHit.position.set(b.x, b.y + 0.72, b.z);
    b.headHit.position.set(b.x, b.y + 1.54, b.z);
  }
}

function pushHud() {
  const stats = WEAPON_STATS[selectedWeaponId] || WEAPON_STATS.ar_valkyrie;
  const distZone = Math.hypot(player.x - player.zoneCenterX, player.z - player.zoneCenterZ);
  const inZone = distZone <= player.zoneRadius;
  const aliveTargets = isTraining
    ? bots.filter((b) => b.alive).length + (player.phase !== "ELIMINATED" ? 1 : 0)
    : remotePlayers.size + (player.phase !== "ELIMINATED" ? 1 : 0);

  const now = performance.now();
  while (killFeed.length > 0 && now - killFeed[killFeed.length - 1].atMs > 6000) {
    killFeed.pop();
  }

  // Radar blips (enemies firing recently or within 42m radar range)
  const radarBlips = [];
  if (isTraining) {
    bots.forEach((b) => {
      if (!b.alive) return;
      const d = Math.hypot(b.x - player.x, b.z - player.z);
      if (d < 46 || now - b.lastPingAt < 2400) {
        radarBlips.push({
          x: Math.round(b.x * 10) / 10,
          z: Math.round(b.z * 10) / 10,
          firing: now - b.lastPingAt < 1800,
        });
      }
    });
  } else {
    remotePlayers.forEach((rp) => {
      if (rp.data.phase === "GROUND") {
        radarBlips.push({
          x: Math.round((rp.data.posX || 0) * 10) / 10,
          z: Math.round((rp.data.posZ || 0) * 10) / 10,
          firing: false,
        });
      }
    });
  }

  callAndroid("onHudUpdate", JSON.stringify({
    hp: Math.round(player.hp),
    shield: Math.round(player.shield),
    ammo: player.ammo,
    magSize: stats.mag,
    reserveAmmo: player.reserve,
    reloading: player.reloading,
    phase: player.phase,
    zoneDistance: Math.round(Math.max(0, distZone - player.zoneRadius)),
    zoneRadius: Math.round(player.zoneRadius),
    inZone,
    kills: player.kills,
    hits: player.hits,
    aliveTargets,
    matchTimerSec: mode === "MATCH" ? Math.floor((now - player.matchStartMs) / 1000) : 0,
    muted: soundEngine.muted,
    aiming: player.aiming,
    crouching: player.crouching,
    sprintLocked: player.sprintLocked,
    selectedWeaponId,
    playerX: Math.round(player.x * 10) / 10,
    playerZ: Math.round(player.z * 10) / 10,
    playerYaw: Math.round(player.yaw * 100) / 100,
    zoneCenterX: Math.round(player.zoneCenterX * 10) / 10,
    zoneCenterZ: Math.round(player.zoneCenterZ * 10) / 10,
    radarBlips,
    killFeedText: killFeed.length > 0 ? killFeed[0].text : "",
    killFeedCrit: killFeed.length > 0 ? killFeed[0].crit : false,
    grenades: player.grenades,
    glooWalls: player.glooWalls,
    medkits: player.medkits,
    healing: player.healing,
    healProgress: player.healing ? Math.min(1, 1 - player.healTimer / 1.6) : 0,
    streakBanner: now < player.streakBannerUntil ? player.streakBanner : "",
    damageDirDeg: now < player.damageDirUntil ? player.damageDirDeg : -1,
    airdropActive: !!(matchWorld && matchWorld.airdrop && !matchWorld.airdrop.looted),
    airdropX: matchWorld && matchWorld.airdrop ? Math.round(matchWorld.airdrop.x * 10) / 10 : 0,
    airdropZ: matchWorld && matchWorld.airdrop ? Math.round(matchWorld.airdrop.z * 10) / 10 : 0,
    matchEnded: player.matchEnded,
    victory: player.hp > 0 && player.matchEnded,
  }));
}

function updateLabels() {
  if (mode !== "MATCH" || !matchWorld) return;
  const proj = new THREE.Vector3();

  bots.forEach((b) => {
    const el = b.labelEl;
    if (!el) return;
    if (!b.alive) { el.style.display = "none"; return; }
    const dist = camera.position.distanceTo(b.rig.root.position);
    if (dist > 56) { el.style.display = "none"; return; }
    proj.set(b.x, b.y + 2.02, b.z).project(camera);
    if (proj.z > 1) { el.style.display = "none"; return; }
    el.style.display = "block";
    el.style.left = `${(proj.x * 0.5 + 0.5) * window.innerWidth}px`;
    el.style.top = `${(-proj.y * 0.5 + 0.5) * window.innerHeight}px`;
    const fill = el.querySelector(".hpfill");
    if (fill) fill.style.width = `${Math.max(0, (b.hp / b.maxHp) * 100)}%`;
  });

  remotePlayers.forEach((rp) => {
    const el = rp.labelEl;
    if (!el) return;
    if (rp.data.phase === "ELIMINATED" || rp.data.phase === "LOBBY") {
      el.style.display = "none";
      return;
    }
    proj.set(rp.rig.root.position.x, rp.rig.root.position.y + 2.02, rp.rig.root.position.z).project(camera);
    if (proj.z > 1) { el.style.display = "none"; return; }
    el.style.display = "block";
    el.style.left = `${(proj.x * 0.5 + 0.5) * window.innerWidth}px`;
    el.style.top = `${(-proj.y * 0.5 + 0.5) * window.innerHeight}px`;
    const fill = el.querySelector(".hpfill");
    if (fill) fill.style.width = `${Math.max(0, rp.data.hp)}%`;
  });
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const t = now * 0.001;

  if (mode === "LOBBY") {
    lobbyYaw += lobbyYawVel;
    lobbyYawVel *= 0.9;
    if (touchState.size === 0 && Math.abs(lobbyYawVel) < 0.0005) {
      lobbyYaw += dt * 0.14;
    }

    lobbyWorld.outerRing.rotation.z = t * 0.38;
    lobbyWorld.innerRing.rotation.z = -t * 0.54;
    lobbyWorld.motes.rotation.y = t * 0.032;
    if (lobbyWorld.radarDish) {
      lobbyWorld.radarDish.rotation.y = Math.sin(t * 0.35) * 0.48;
    }
    if (lobbyWorld.towerStrobe) {
      lobbyWorld.towerStrobe.visible = Math.floor(t * 2.2) % 2 === 0;
    }
    if (lobbyWorld.lighthouseBeam) {
      lobbyWorld.lighthouseBeam.rotation.y = t * 0.55;
    }
    if (lobbyWorld.lobbyOceanTex) {
      lobbyWorld.lobbyOceanTex.offset.x = (t * 0.018) % 1;
      lobbyWorld.lobbyOceanTex.offset.y = (t * 0.012) % 1;
    }
    if (lobbyWorld.lobbyClouds) {
      lobbyWorld.lobbyClouds.forEach((c) => {
        c.group.position.x += c.speed * dt;
        if (c.group.position.x > 110) c.group.position.x = -110;
      });
    }
    if (lobbyWorld.lobbyPlane) {
      const px = 26 - ((t * 1.55) % 62);
      lobbyWorld.lobbyPlane.position.set(px, 13.5 + Math.sin(t * 0.4) * 0.4, -36);
    }

    const showWeaponOnly = lobbySubMode === "ARSENAL";
    lobbyRig.root.visible = !showWeaponOnly;
    lobbyWorld.weaponShowcase.visible = showWeaponOnly;
    if (lobbyWorld.chiselShowcase) {
      lobbyWorld.chiselShowcase.visible = !showWeaponOnly;
    }
    if (lobbyWorld.chiselTurntable) {
      lobbyWorld.chiselTurntable.rotation.y = Math.sin(t * 0.55) * 0.52 + 0.35;
    }
    if (lobbyWorld.chiselRing) {
      const rs = 1.0 + Math.sin(t * 2.5) * 0.035;
      lobbyWorld.chiselRing.scale.set(rs, rs, 1);
    }

    if (showWeaponOnly) {
      lobbyWorld.weaponShowcase.rotation.y = lobbyYaw * 1.4;
      lobbyWorld.weaponShowcase.position.y = 1.45 + Math.sin(t * 2.2) * 0.08;
      camera.fov = THREE.MathUtils.lerp(camera.fov, 54, 0.12);
      camera.updateProjectionMatrix();
      camera.position.lerp(new THREE.Vector3(0.0, 1.62, 3.85), 0.12);
      camera.lookAt(0, 1.38, 0);
    } else {
      lobbyRig.root.rotation.y = lobbyYaw;
      lobbyRig.updateAnim(dt);
      lobbyRig.poseLobby(t);
      const isClose = lobbySubMode === "CHARACTERS" || lobbySubMode === "SHOP" || lobbySubMode === "INVENTORY";
      // Classic Free Fire full-body hero lobby framing (head-to-toe clearly visible on pedestal!)
      camera.fov = THREE.MathUtils.lerp(camera.fov, 50, 0.1);
      camera.updateProjectionMatrix();
      const targetCam = isClose
        ? new THREE.Vector3(0.48, 1.22, 3.45)
        : new THREE.Vector3(0.10, 1.26, 4.45);
      camera.position.lerp(targetCam, 0.08);
      camera.lookAt(isClose ? -0.14 : -0.06, isClose ? 1.00 : 1.02, 0);
    }

    if (!glLost) renderer.render(lobbyWorld.scene, camera);
    return;
  }

  // ---- MATCH 3D LOOP ----
  if (!matchWorld || !matchRig) return;

  // Drift clouds, sway palms, circle seagulls & shimmer water
  if (matchWorld.clouds) {
    matchWorld.clouds.forEach((c) => {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 140) c.group.position.x = -140;
    });
  }
  if (matchWorld.palms) {
    matchWorld.palms.forEach((p) => {
      p.crown.rotation.z = Math.sin(t * 1.4 + p.phase) * 0.08;
      p.crown.rotation.x = Math.cos(t * 1.1 + p.phase) * 0.05;
    });
  }
  if (matchWorld.birds) {
    matchWorld.birds.forEach((b) => {
      const a = t * b.speed + b.phase;
      b.group.position.set(Math.cos(a) * b.radius, b.height + Math.sin(t * 0.8 + b.phase) * 1.4, Math.sin(a) * b.radius);
      b.group.rotation.y = -a;
      const flap = Math.sin(t * 7.5 + b.phase) * 0.42;
      b.lw.rotation.z = flap;
      b.rw.rotation.z = -flap;
    });
  }
  if (matchWorld.water) {
    matchWorld.water.position.y = -0.52 + Math.sin(t * 1.2) * 0.08;
  }
  if (matchWorld.matchOceanTex) {
    matchWorld.matchOceanTex.offset.x = (t * 0.025) % 1;
    matchWorld.matchOceanTex.offset.y = (t * 0.016) % 1;
  }
  if (matchWorld.foamRing) {
    const fScale = 1.0 + Math.sin(t * 1.5) * 0.018;
    matchWorld.foamRing.scale.set(fScale, fScale, 1);
    matchWorld.foamRing.material.opacity = 0.42 + Math.sin(t * 1.5) * 0.16;
  }
  if (matchWorld.airdrop && !matchWorld.airdrop.looted) {
    const ad = matchWorld.airdrop;
    if (!ad.landed) {
      ad.y -= 3.8 * dt;
      const dropFloor = matchWorld.physics
        ? matchWorld.physics.sampleFloor(ad.x, ad.y + 0.5, ad.z, 1.0, true).y + 0.95
        : ad.groundY;
      if (ad.y <= dropFloor) {
        ad.y = dropFloor;
        ad.landed = true;
        ad.chute.visible = false;
        spawnSparks(new THREE.Vector3(ad.x, ad.y, ad.z), 0xfacc15, 16, 11);
        soundEngine.playAirdropHorn();
        pushKillFeed("Airdrop pousou na ilha! Corra para coletar!", true);
      }
      ad.group.position.set(ad.x, ad.y, ad.z);
    }
    ad.beacon.material.opacity = 0.16 + Math.abs(Math.sin(t * 2.4)) * 0.22;
    if (player.phase === "GROUND" && Math.hypot(player.x - ad.x, player.z - ad.z) < 2.9) {
      ad.looted = true;
      ad.group.visible = false;
      player.hp = 100;
      player.shield = 100;
      player.reserve = Math.min(300, player.reserve + 90);
      player.grenades = Math.min(5, player.grenades + 2);
      player.glooWalls = Math.min(8, player.glooWalls + 2);
      player.medkits = Math.min(4, player.medkits + 1);
      soundEngine.playPickup();
      pushKillFeed("Airdrop! Vida, escudo, +2 gelos, +2 granadas e +1 kit!", true);
    }
  }

  // Spin transport plane propellers across full 340m Ilha Solaris island
  if (planeObj) {
    planeObj.props.forEach((p, idx) => { p.rotation.z += dt * (idx % 2 === 0 ? 28 : -28); });
    planeObj.strobes.forEach((s) => { s.visible = Math.floor(t * 4) % 2 === 0; });

    player.planeProgress += dt * 0.032;
    const travelDist = -170 + player.planeProgress * 340;
    const dirX = Math.sin(player.planeAngle);
    const dirZ = Math.cos(player.planeAngle);
    const px = dirX * travelDist;
    const pz = dirZ * travelDist;
    planeObj.group.position.set(px, 84, pz);
    planeObj.group.rotation.y = player.planeAngle;

    if (player.phase === "PLANE") {
      player.x = px;
      player.y = 82;
      player.z = pz;
      if (player.planeProgress >= 0.85) {
        ejectFromPlane();
      }
      const camBack = new THREE.Vector3(px - dirX * 28, 94, pz - dirZ * 28);
      camera.position.lerp(camBack, 0.1);
      camera.lookAt(px + dirX * 18, 68, pz + dirZ * 18);
      matchRig.root.visible = false;
    }
  }

  // Track smooth yaw angular velocity for Free Fire flick-turn twist & backpack swing
  let dYaw = player.yaw - player.prevYaw;
  while (dYaw > Math.PI) dYaw -= Math.PI * 2;
  while (dYaw < -Math.PI) dYaw += Math.PI * 2;
  player.prevYaw = player.yaw;
  player.yawVel = THREE.MathUtils.lerp(player.yawVel, dYaw / Math.max(0.008, dt), Math.min(1, dt * 16));

  // Dropping with parachute (Free Fire dive vs glide physics!)
  if (player.phase === "DROPPING") {
    matchRig.root.visible = true;
    const fwdX = -Math.sin(player.yaw);
    const fwdZ = -Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);
    const diveInput = THREE.MathUtils.clamp(-player.joyY, -1, 1);
    const diving = diveInput > 0.35;
    const steerSpeed = diving ? 22.5 : (diveInput < -0.25 ? 14.0 : 18.0);
    const targetVx = (fwdX * diveInput + rightX * player.joyX) * steerSpeed;
    const targetVz = (fwdZ * diveInput + rightZ * player.joyX) * steerSpeed;
    player.vx = THREE.MathUtils.lerp(player.vx, targetVx, Math.min(1, dt * 6.5));
    player.vz = THREE.MathUtils.lerp(player.vz, targetVz, Math.min(1, dt * 6.5));
    player.x += player.vx * dt;
    player.z += player.vz * dt;
    const targetFall = diving ? -19.5 : (diveInput < -0.25 ? -9.8 : -13.5);
    player.vy = THREE.MathUtils.lerp(player.vy, targetFall, Math.min(1, dt * 5));
    player.y += player.vy * dt;

    const floorDrop = matchWorld.physics
      ? matchWorld.physics.sampleFloor(player.x, player.y, player.z, 1.0, true)
      : { y: sampleTerrainHeight(player.x, player.z) };
    const groundY = floorDrop.y;
    if (player.y <= groundY + 0.05) {
      player.y = groundY;
      player.phase = "GROUND";
      player.vy = 0;
      player.onGround = true;
      player.wasOnGround = true;
      player.camDrop = 0.28;
      matchRig.kickLand(1.32);
      soundEngine.setWindAmbience(0);
      soundEngine.playLand(0.95);
      spawnSparks(new THREE.Vector3(player.x, player.y + 0.1, player.z), 0xd4b685, 12, 7);
    }

    matchRig.root.position.set(player.x, player.y, player.z);
    matchRig.root.rotation.y = player.yaw + Math.PI;
    matchRig.poseMatch(t, Math.hypot(player.vx, player.vz), false, false, 0, true, dt, player.joyX, diveInput, player.yawVel, player.vy, false);

    const dropFov = diving ? 66 : 60;
    camera.fov = THREE.MathUtils.lerp(camera.fov, dropFov, 0.1);
    camera.updateProjectionMatrix();
    const camPos = new THREE.Vector3(
      player.x - fwdX * 8.5,
      player.y + 5.8,
      player.z - fwdZ * 8.5
    );
    camera.position.lerp(camPos, 0.12);
    camera.lookAt(player.x, player.y + 1.4, player.z);
  }

  // Ground combat exploration — Real swept wall-sliding, roof/floor raycasting & Free Fire feel!
  if (player.phase === "GROUND") {
    matchRig.root.visible = true;
    const fwdX = -Math.sin(player.yaw);
    const fwdZ = -Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);

    const effectiveJoyY = player.sprintLocked ? -1.0 : player.joyY;
    const inputLen = Math.min(1, Math.hypot(player.joyX, effectiveJoyY));
    const running = inputLen > 0.72 && !player.crouching && !player.aiming;
    const maxSpeed = player.crouching ? 5.2 : (player.aiming ? 6.5 : (running ? 11.8 : 9.4));

    let wishX = fwdX * (-effectiveJoyY) + rightX * player.joyX;
    let wishZ = fwdZ * (-effectiveJoyY) + rightZ * player.joyX;
    const wishMag = Math.hypot(wishX, wishZ);
    if (wishMag > 1) {
      wishX /= wishMag;
      wishZ /= wishMag;
    }

    // Crisp Free Fire acceleration + snappy stopping friction + responsive air control
    const accel = player.onGround ? 58.0 : 22.0;
    const drag = player.onGround ? (wishMag > 0.05 ? 6.8 : 13.5) : 1.4;
    if (wishMag > 0.05) {
      const targetVx = wishX * maxSpeed;
      const targetVz = wishZ * maxSpeed;
      player.vx = THREE.MathUtils.lerp(player.vx, targetVx, Math.min(1, (accel / maxSpeed) * dt));
      player.vz = THREE.MathUtils.lerp(player.vz, targetVz, Math.min(1, (accel / maxSpeed) * dt));
    } else {
      const damp = Math.max(0, 1 - drag * dt);
      player.vx *= damp;
      player.vz *= damp;
      if (Math.hypot(player.vx, player.vz) < 0.08) {
        player.vx = 0;
        player.vz = 0;
      }
    }

    // Real anti-tunneling swept collision against ALL walls, buildings, rocks, trees, Mill & Circuit!
    if (matchWorld.physics) {
      const moved = matchWorld.physics.moveHorizontalSwept(
        player.x, player.y, player.z, player.vx, player.vz, dt, 0.50, player.crouching ? 1.22 : 1.76, 0.88, true
      );
      player.x = moved.x;
      player.z = moved.z;
      player.vx = moved.vx;
      player.vz = moved.vz;
    } else {
      player.x = THREE.MathUtils.clamp(player.x + player.vx * dt, -165, 165);
      player.z = THREE.MathUtils.clamp(player.z + player.vz * dt, -165, 165);
    }

    const speedMag = Math.hypot(player.vx, player.vz);
    // Real floor/stair/roof/deck raycasting so you walk solidly on EVERYTHING!
    const floorInfo = matchWorld.physics
      ? matchWorld.physics.sampleFloor(player.x, player.y, player.z, 0.92, true)
      : { y: Math.max(-0.2, sampleTerrainHeight(player.x, player.z)) };
    const groundY = floorInfo.y;

    player.vy -= 24.8 * dt; // Athletic Free Fire gravity arc
    player.y += player.vy * dt;
    player.wasOnGround = player.onGround;
    if (player.y <= groundY) {
      if (!player.wasOnGround && player.vy < -4.5) {
        const impact = Math.min(1.35, Math.abs(player.vy) / 13.5);
        player.camDrop = Math.min(0.28, impact * 0.16);
        matchRig.kickLand(impact);
        soundEngine.playLand(impact);
        spawnSparks(new THREE.Vector3(player.x, groundY + 0.1, player.z), 0xd4b685, 8, 5.5);
      }
      player.y = groundY;
      player.vy = 0;
      player.onGround = true;
      player.coyoteTimer = 0.13;
    } else {
      player.onGround = false;
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }

    // Execute buffered jump instantaneously upon landing or during coyote time
    if (player.jumpBufferTimer > 0) {
      player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
      if (player.coyoteTimer > 0) {
        player.vy = 10.6;
        player.onGround = false;
        player.coyoteTimer = 0;
        player.jumpBufferTimer = 0;
        player.crouching = false;
        matchRig.kickJump();
        soundEngine.playJump();
        spawnSparks(new THREE.Vector3(player.x, groundY + 0.08, player.z), 0xd4b685, 5, 4);
      }
    }

    if (speedMag > 2.0 && player.onGround) {
      soundEngine.playStep(player.crouching, running);
      if (running) {
        player.stepDustTimer -= dt;
        if (player.stepDustTimer <= 0) {
          player.stepDustTimer = 0.22;
          spawnSparks(new THREE.Vector3(player.x - fwdX * 0.25, groundY + 0.08, player.z - fwdZ * 0.25), 0xd6c39c, 2, 2.2);
        }
      }
    }

    // Reload timer
    if (player.reloading) {
      player.reloadTimer -= dt;
      if (player.reloadTimer <= 0) {
        const stats = WEAPON_STATS[selectedWeaponId] || WEAPON_STATS.ar_valkyrie;
        const need = stats.mag - player.ammo;
        const take = Math.min(need, player.reserve);
        player.ammo += take;
        player.reserve -= take;
        player.reloading = false;
      }
    }

    if (player.firing) {
      fireWeapon();
    }

    player.recoil = Math.max(0, player.recoil - dt * 5.8);
    player.camShake = Math.max(0, player.camShake - dt * 1.4);
    muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 36);

    // Quick medkit healing timer
    if (player.healing) {
      player.healTimer -= dt;
      if (Math.random() < 0.25) {
        spawnSparks(new THREE.Vector3(player.x + (Math.random() - 0.5) * 0.7, player.y + 0.5, player.z + (Math.random() - 0.5) * 0.7), 0x10b981, 1, 2.5);
      }
      if (player.healTimer <= 0) {
        player.healing = false;
        player.medkits = Math.max(0, player.medkits - 1);
        player.hp = Math.min(100, player.hp + 55);
        player.shield = Math.min(100, player.shield + 35);
        soundEngine.playHeal();
        pushKillFeed("Kit médico usado! +55 HP / +35 Escudo", false);
      }
    }

    // Loot pickups
    if (matchWorld.lootItems) {
      matchWorld.lootItems.forEach((l) => {
        if (!l.active) return;
        l.mesh.rotation.y += dt * 1.6;
        if (Math.hypot(player.x - l.x, player.z - l.z) < 2.4) {
          l.active = false;
          l.mesh.visible = false;
          if (l.kind === "AMMO") {
            player.reserve = Math.min(280, player.reserve + 50);
            player.grenades = Math.min(5, player.grenades + 1);
            player.glooWalls = Math.min(8, player.glooWalls + 1);
          } else {
            player.hp = Math.min(100, player.hp + 30);
            player.shield = Math.min(100, player.shield + 30);
            player.medkits = Math.min(4, player.medkits + 1);
          }
          soundEngine.playPickup();
        }
      });
    }

    // Safe zone shrink
    if (player.zoneRadius > 14) {
      player.zoneRadius = Math.max(14, player.zoneRadius - dt * 1.05);
    }
    const distZone = Math.hypot(player.x - player.zoneCenterX, player.z - player.zoneCenterZ);
    if (distZone > player.zoneRadius && !player.matchEnded) {
      player.hp = Math.max(0, player.hp - dt * 4.5);
      hitFlash.style.opacity = "0.55";
      soundEngine.playZoneWarning();
      if (player.hp <= 0) {
        player.phase = "ELIMINATED";
        player.matchEnded = true;
        matchRig.setDead(true);
        soundEngine.playDefeat();
        callAndroid("onMatchEnded", false, player.kills);
      }
    } else if (player.camShake < 0.02) {
      hitFlash.style.opacity = "0";
    }

    // Update character rig & over-the-shoulder Free Fire tactical camera
    matchRig.root.position.set(player.x, player.y, player.z);
    matchRig.root.rotation.y = player.yaw + Math.PI;
    matchRig.updateAnim(dt);
    matchRig.poseMatch(
      t, speedMag, player.crouching, player.aiming, player.recoil,
      false, dt, player.joyX, -effectiveJoyY, player.yawVel, player.vy, player.onGround
    );

    // Tight Free Fire over-the-shoulder tactical camera matching sleek 1.76m hero scale!
    const camBackDist = player.aiming ? 2.05 : (running ? 4.10 : 3.72);
    const camSide = player.aiming ? 0.78 : 0.62;
    const targetCamHeight = player.crouching ? 1.26 : (player.aiming ? 1.62 : 1.78);
    player.camHeightCur = THREE.MathUtils.lerp(player.camHeightCur, targetCamHeight, Math.min(1, dt * 11));
    player.camDrop = THREE.MathUtils.lerp(player.camDrop, 0, Math.min(1, dt * 10));

    const targetFov = player.aiming ? 38 : (running ? 65 : 58);
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 0.16);
    camera.updateProjectionMatrix();

    const shakeX = (Math.random() - 0.5) * player.camShake;
    const shakeY = (Math.random() - 0.5) * player.camShake;

    const shoulderAnchor = new THREE.Vector3(
      player.x + rightX * (camSide * 0.45),
      player.y + player.camHeightCur - player.camDrop - 0.15,
      player.z + rightZ * (camSide * 0.45)
    );
    const desiredEye = new THREE.Vector3(
      player.x - fwdX * camBackDist + rightX * camSide + shakeX,
      player.y + player.camHeightCur - player.camDrop - Math.sin(player.pitch) * camBackDist * 0.52 + shakeY,
      player.z - fwdZ * camBackDist + rightZ * camSide
    );

    // Real third-person camera anti-clipping (pulls forward cleanly when backing up against walls!)
    const camVec = desiredEye.clone().sub(shoulderAnchor);
    const camDist = camVec.length();
    if (matchWorld.physics && camDist > 0.2) {
      const camDir = camVec.clone().divideScalar(camDist);
      const camHit = matchWorld.physics.raycastWorld(shoulderAnchor, camDir, camDist, true, true);
      if (camHit && camHit.distance < camDist) {
        const pull = Math.max(0.55, camHit.distance - 0.38);
        desiredEye.copy(shoulderAnchor).addScaledVector(camDir, pull);
      }
    }
    const camGround = Math.max(-0.1, sampleTerrainHeight(desiredEye.x, desiredEye.z)) + 0.42;
    if (desiredEye.y < camGround) desiredEye.y = camGround;

    const lookTarget = new THREE.Vector3(
      player.x + fwdX * 18 + rightX * 0.30,
      player.y + (player.crouching ? 1.05 : 1.38) - player.camDrop * 0.5 + Math.sin(player.pitch) * 18,
      player.z + fwdZ * 18 + rightZ * 0.30
    );
    camera.position.lerp(desiredEye, 0.36);
    camera.lookAt(lookTarget);
    // Subtle athletic strafe camera roll
    const targetRoll = -player.joyX * (running ? 0.03 : 0.018);
    player.camRollCur = THREE.MathUtils.lerp(player.camRollCur, targetRoll, Math.min(1, dt * 10));
    camera.rotation.z += player.camRollCur;
  } else if (player.phase === "ELIMINATED") {
    matchRig.poseMatch(t, 0, false, false, 0, false, dt, 0, 0);
  }

  // Update zone dome visual
  matchWorld.zoneWall.position.set(player.zoneCenterX, 45, player.zoneCenterZ);
  matchWorld.zoneWall.scale.set(player.zoneRadius, 1, player.zoneRadius);
  matchWorld.zoneRing.position.set(player.zoneCenterX, 1.5, player.zoneCenterZ);
  matchWorld.zoneRing.scale.set(player.zoneRadius, player.zoneRadius, 1);

  // Update smart AI bots
  updateBots(dt, now, t);

  // Interpolate remote REAL players from Firestore
  remotePlayers.forEach((rp) => {
    const d = rp.data;
    rp.rig.root.position.lerp(new THREE.Vector3(d.posX || 0, d.posY || 0, d.posZ || 0), 0.2);
    rp.rig.root.rotation.y = (d.yaw || 0) + Math.PI;
    rp.hitBox.position.set(rp.rig.root.position.x, rp.rig.root.position.y + 1.0, rp.rig.root.position.z);
    rp.rig.root.visible = d.phase !== "ELIMINATED" && d.phase !== "LOBBY";
    rp.rig.poseMatch(t, 3, false, false, 0, d.phase === "DROPPING", dt, 0, 1);
  });

  // Update bullet tracers & spark particles
  for (let i = tracers.length - 1; i >= 0; i--) {
    tracers[i].life -= dt;
    tracers[i].line.material.opacity = Math.max(0, tracers[i].life / 0.1);
    if (tracers[i].life <= 0) {
      matchWorld.scene.remove(tracers[i].line);
      tracers[i].line.geometry.dispose();
      tracers.splice(i, 1);
    }
  }
  // Update thrown grenades with real 3D wall/roof/floor bounce physics!
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i];
    g.fuse -= dt;
    const prevPos = new THREE.Vector3(g.x, g.y, g.z);
    g.vy -= 21 * dt;
    const nextX = g.x + g.vx * dt;
    const nextY = g.y + g.vy * dt;
    const nextZ = g.z + g.vz * dt;
    const stepVec = new THREE.Vector3(nextX - prevPos.x, nextY - prevPos.y, nextZ - prevPos.z);
    const stepLen = stepVec.length();

    let bouncedThisStep = false;
    if (matchWorld.physics && stepLen > 0.01) {
      const stepDir = stepVec.clone().divideScalar(stepLen);
      const hit = matchWorld.physics.raycastWorld(prevPos, stepDir, stepLen + 0.16, true, true);
      if (hit) {
        g.x = hit.point.x + hit.normal.x * 0.2;
        g.y = hit.point.y + hit.normal.y * 0.2;
        g.z = hit.point.z + hit.normal.z * 0.2;
        const vel = new THREE.Vector3(g.vx, g.vy, g.vz);
        const vn = vel.dot(hit.normal);
        vel.addScaledVector(hit.normal, -2 * vn);
        vel.multiplyScalar(0.48);
        g.vx = vel.x;
        g.vy = vel.y;
        g.vz = vel.z;
        bouncedThisStep = true;
      }
    }

    if (!bouncedThisStep) {
      g.x = nextX;
      g.y = nextY;
      g.z = nextZ;
      const gy = sampleTerrainHeight(g.x, g.z) + 0.18;
      if (g.y <= gy) {
        g.y = gy;
        g.vy = -g.vy * 0.42;
        g.vx *= 0.65;
        g.vz *= 0.65;
        bouncedThisStep = true;
      }
    }
    if (bouncedThisStep && !g.bounced) {
      g.bounced = true;
      soundEngine.playLand(0.35);
    }

    g.mesh.position.set(g.x, g.y, g.z);
    g.mesh.rotation.x += dt * 8;
    g.mesh.material.emissiveIntensity = Math.sin(t * 24) > 0 ? 1.8 : 0.25;
    if (g.fuse <= 0) {
      matchWorld.scene.remove(g.mesh);
      grenades.splice(i, 1);
      explodeAt(g.x, g.y, g.z);
    }
  }
  // Update explosion shockwave rings
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.life -= dt;
    const p = 1 - sw.life / sw.maxLife;
    sw.mesh.scale.setScalar(1 + p * 18);
    sw.mesh.material.opacity = Math.max(0, 0.85 * (1 - p));
    if (sw.life <= 0) {
      matchWorld.scene.remove(sw.mesh);
      sw.mesh.material.dispose();
      shockwaves.splice(i, 1);
    }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.vy -= 14 * dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;
    const py = sampleTerrainHeight(p.mesh.position.x, p.mesh.position.z) + 0.06;
    if (p.mesh.position.y < py) {
      p.mesh.position.y = py;
      p.vy = -p.vy * 0.35;
      p.vx *= 0.7;
      p.vz *= 0.7;
    }
    p.mesh.scale.setScalar(Math.max(0.01, p.life * 2));
    if (p.life <= 0) {
      matchWorld.scene.remove(p.mesh);
      particles.splice(i, 1);
    }
  }

  updateLabels();

  // Push HUD back to Compose ~10x/sec
  if (now - lastHudMs > 100) {
    lastHudMs = now;
    pushHud();
  }

  // Sync local transform to Firestore ~6x/sec in real multiplayer rooms
  if (!isTraining && now - lastSyncMs > 165) {
    lastSyncMs = now;
    callAndroid(
      "onLocalTransform",
      player.phase,
      player.x,
      player.y,
      player.z,
      player.yaw,
      Math.round(player.hp),
      player.ammo,
      player.kills,
      player.firedSinceSync
    );
    player.firedSinceSync = false;
  }

  if (!glLost) renderer.render(matchWorld.scene, camera);
}

// Public API invoked from Android Compose WebView bridge
window.LBR = {
  setLobbyState(charId, weaponId, skinId, subMode, vol, muted, sens) {
    selectedCharId = charId || selectedCharId;
    selectedWeaponId = weaponId || selectedWeaponId;
    selectedSkinId = skinId || selectedSkinId;
    lobbySubMode = subMode || "LOBBY";
    sensitivity = sens || 1.0;
    soundEngine.setVolume(vol ?? 0.85, !!muted);
    lobbyRig.setCharacter(selectedCharId);
    if (typeof lobbyRig.setWeapon === "function") {
      lobbyRig.setWeapon(selectedWeaponId);
    }
    lobbyRig.setWeaponSkin(selectedSkinId);
    if (typeof lobbyWorld.setShowcaseWeapon === "function") {
      lobbyWorld.setShowcaseWeapon(selectedWeaponId, selectedSkinId);
    }
    if (mode !== "LOBBY") enterLobby();
  },
  enterLobby,
  enterMatch,
  switchWeapon,
  setSprintLock(active) {
    player.sprintLocked = !!active;
    soundEngine.playUiClick();
    pushHud();
  },
  setJoystick(jx, jy) {
    player.joyX = Math.max(-1, Math.min(1, jx));
    player.joyY = Math.max(-1, Math.min(1, jy));
    if (jy > 0.35 && player.sprintLocked) {
      player.sprintLocked = false;
    }
  },
  setFiring(active) {
    player.firing = !!active;
    if (active) fireWeapon();
  },
  toggleAim() {
    player.aiming = !player.aiming;
    soundEngine.playUiClick();
    pushHud();
  },
  toggleCrouch() {
    player.crouching = !player.crouching;
    soundEngine.playCrouch();
    pushHud();
  },
  jump() {
    if (mode === "MATCH" && player.phase === "GROUND") {
      player.jumpBufferTimer = 0.14; // Buffered jump fires instantly even if tapped right before landing!
    }
  },
  reload: startReload,
  eject: ejectFromPlane,
  throwGrenade,
  deployGlooWall,
  useMedkit,
  playUiClick: () => soundEngine.playUiClick(),
  setAudio(vol, muted) {
    soundEngine.setVolume(vol, muted);
  },
  syncRemotePlayers(listJson) {
    if (mode !== "MATCH" || !matchWorld || isTraining) return;
    let list = [];
    try { list = JSON.parse(listJson); } catch (_) { return; }
    const seen = new Set();
    list.forEach((p) => {
      if (!p.playerId || p.playerId === localUid) {
        if (p.playerId === localUid && typeof p.hp === "number" && p.hp < player.hp) {
          damagePlayer(player.hp - p.hp);
        }
        return;
      }
      seen.add(p.playerId);
      let rp = remotePlayers.get(p.playerId);
      if (!rp) {
        const rig = createOperatorRig(p.characterId || "chimpanski", p.weaponSkinId || "skin_default", isSoftwareGl);
        const hitBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 1.9, 0.9),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        matchWorld.scene.add(rig.root);
        matchWorld.scene.add(hitBox);
        const labelEl = document.createElement("div");
        labelEl.className = "tag";
        labelEl.innerHTML = `${p.displayName || "Jogador"}<div class="hpbar"><div class="hpfill" style="width:100%"></div></div>`;
        labelsLayer.appendChild(labelEl);
        rp = { rig, hitBox, data: p, labelEl, lastFireSeq: p.fireSeq || 0 };
        remotePlayers.set(p.playerId, rp);
      } else {
        if ((p.fireSeq || 0) > rp.lastFireSeq) {
          rp.lastFireSeq = p.fireSeq;
          rp.rig.muzzle.visible = true;
          setTimeout(() => { rp.rig.muzzle.visible = false; }, 60);
        }
        rp.data = p;
      }
    });
    remotePlayers.forEach((rp, uid) => {
      if (!seen.has(uid)) {
        matchWorld.scene.remove(rp.rig.root);
        matchWorld.scene.remove(rp.hitBox);
        if (rp.labelEl && rp.labelEl.parentNode) rp.labelEl.parentNode.removeChild(rp.labelEl);
        remotePlayers.delete(uid);
      }
    });
  },
};

requestAnimationFrame(animate);
