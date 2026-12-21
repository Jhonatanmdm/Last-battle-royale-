import * as THREE from "./three/three.module.min.js";
import { buildLobbyScene, buildMatchScene, sampleTerrainHeight } from "./world.js";
import { createOperatorRig, createTransportPlane } from "./entities.js";
import { soundEngine } from "./audio.js";

const WEAPON_STATS = {
  ar_valkyrie: { dmg: 24, rateMs: 115, mag: 30, reloadMs: 1650, spread: 0.018 },
  smg_pulse:   { dmg: 17, rateMs: 78,  mag: 36, reloadMs: 1350, spread: 0.032 },
  dmr_solaris: { dmg: 46, rateMs: 420, mag: 12, reloadMs: 1900, spread: 0.005 },
  sg_titan:    { dmg: 64, rateMs: 680, mag: 8,  reloadMs: 2100, spread: 0.075 },
};

const canvas = document.getElementById("gameCanvas");
const hitFlash = document.getElementById("hitFlash");
const hitMarker = document.getElementById("hitMarker");
const labelsLayer = document.getElementById("labelsLayer");
const errBanner = document.getElementById("errBanner");

window.addEventListener("error", (ev) => {
  errBanner.style.display = "block";
  errBanner.textContent = "3D: " + ev.message;
});

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 650);

// Shared state
let mode = "LOBBY"; // "LOBBY" | "MATCH"
let lobbySubMode = "LOBBY"; // LOBBY | CHARACTERS | ARSENAL | SHOP | etc.
let isTraining = false;
let localUid = "";
let selectedCharId = "kaelen";
let selectedWeaponId = "ar_valkyrie";
let selectedSkinId = "skin_default";
let sensitivity = 1.0;

// Lobby world
const lobbyWorld = buildLobbyScene();
const lobbyRig = createOperatorRig(selectedCharId, selectedSkinId);
lobbyRig.root.position.set(0, 0.22, 0);
lobbyWorld.scene.add(lobbyRig.root);
let lobbyYaw = 0.25;
let lobbyYawVel = 0;

// Match world (created lazily on enterMatch)
let matchWorld = null;
let matchRig = null;
let planeObj = null;
const remotePlayers = new Map(); // uid -> { rig, data, labelEl, lastFireSeq }
const targetLabels = new Map();
const tracers = [];
const particles = [];

// Player match physics state
const player = {
  phase: "PLANE", // PLANE | DROPPING | GROUND | ELIMINATED
  x: 0, y: 78, z: 120,
  vx: 0, vy: 0, vz: 0,
  yaw: 0,
  pitch: -0.08,
  hp: 100, shield: 50,
  ammo: 30, reserve: 120,
  reloading: false,
  reloadTimer: 0,
  crouching: false,
  aiming: false,
  firing: false,
  lastShotAt: 0,
  recoil: 0,
  kills: 0,
  hits: 0,
  onGround: false,
  joyX: 0, joyY: 0,
  zoneCenterX: 0, zoneCenterZ: 0,
  zoneRadius: 155,
  planeProgress: 0,
  planeAngle: 0.35,
  matchStartMs: 0,
  matchEnded: false,
  firedSinceSync: false,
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
    const sens = 0.0046 * sensitivity * (player.aiming ? 0.52 : 1.0);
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

function showHitMarker(isCrit = false) {
  hitMarker.classList.toggle("crit", !!isCrit);
  hitMarker.style.opacity = "1";
  setTimeout(() => { hitMarker.style.opacity = "0"; }, 110);
}

function spawnTracer(start, end, color = 0xfef08a) {
  const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 });
  const line = new THREE.Line(geo, mat);
  if (matchWorld) matchWorld.scene.add(line);
  tracers.push({ line, life: 0.09 });
}

function spawnSparks(pos, color = 0xf59e0b, count = 8) {
  if (!matchWorld) return;
  const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(pos);
    matchWorld.scene.add(m);
    particles.push({
      mesh: m,
      vx: (Math.random() - 0.5) * 8,
      vy: 1.5 + Math.random() * 5,
      vz: (Math.random() - 0.5) * 8,
      life: 0.35 + Math.random() * 0.25,
    });
  }
}

function clearLabels() {
  labelsLayer.innerHTML = "";
  targetLabels.clear();
  remotePlayers.forEach((rp) => { rp.labelEl = null; });
}

function enterLobby() {
  mode = "LOBBY";
  soundEngine.setPlaneAmbience(false);
  clearLabels();
  player.firing = false;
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

  matchWorld = buildMatchScene(isTraining);
  matchRig = createOperatorRig(selectedCharId, selectedSkinId);
  matchWorld.scene.add(matchRig.root);
  matchWorld.scene.add(muzzleLight);

  planeObj = createTransportPlane();
  matchWorld.scene.add(planeObj.group);

  const wStats = WEAPON_STATS[selectedWeaponId] || WEAPON_STATS.ar_valkyrie;
  player.phase = "PLANE";
  player.planeAngle = ((config.planeAngleDeg || 25) * Math.PI) / 180;
  player.planeProgress = 0;
  player.zoneCenterX = config.zoneCenterX || 0;
  player.zoneCenterZ = config.zoneCenterZ || 0;
  player.zoneRadius = config.zoneRadius || 155;
  player.hp = 100;
  player.shield = 50;
  player.ammo = wStats.mag;
  player.reserve = wStats.mag * 4;
  player.reloading = false;
  player.reloadTimer = 0;
  player.crouching = false;
  player.aiming = false;
  player.firing = false;
  player.kills = 0;
  player.hits = 0;
  player.matchEnded = false;
  player.matchStartMs = performance.now();
  player.yaw = 0;
  player.pitch = -0.18;

  // Create target labels for training mode
  if (isTraining && matchWorld.targets) {
    matchWorld.targets.forEach((t, i) => {
      const el = document.createElement("div");
      el.className = "tag target";
      el.innerHTML = `ALVO ${i + 1}<div class="hpbar"><div class="hpfill" style="width:100%"></div></div>`;
      labelsLayer.appendChild(el);
      targetLabels.set(t.id, el);
    });
  }

  soundEngine.setPlaneAmbience(true);
  pushHud();
}

function ejectFromPlane() {
  if (mode !== "MATCH" || player.phase !== "PLANE") return;
  player.phase = "DROPPING";
  player.vy = -12;
  player.pitch = -0.22;
  soundEngine.setPlaneAmbience(false);
  soundEngine.playJumpPlane();
  pushHud();
}

function startReload() {
  if (mode !== "MATCH" || player.phase !== "GROUND" || player.reloading) return;
  const stats = WEAPON_STATS[selectedWeaponId] || WEAPON_STATS.ar_valkyrie;
  if (player.ammo >= stats.mag || player.reserve <= 0) return;
  player.reloading = true;
  player.reloadTimer = stats.reloadMs / 1000;
  soundEngine.playReload();
  pushHud();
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

  player.lastShotAt = now;
  player.ammo--;
  player.recoil = Math.min(1.0, player.recoil + 0.65);
  player.firedSinceSync = true;
  player.pitch = Math.min(0.72, player.pitch + 0.0085);

  soundEngine.playShot(selectedWeaponId);

  // Muzzle flash light
  matchRig.muzzle.visible = true;
  setTimeout(() => { if (matchRig) matchRig.muzzle.visible = false; }, 45);
  muzzleLight.position.set(player.x, player.y + 1.6, player.z);
  muzzleLight.intensity = 4.2;

  // Raycast from screen center with slight weapon spread
  const spread = stats.spread * (player.aiming ? 0.35 : 1.0);
  const ndc = new THREE.Vector2((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread);
  raycaster.setFromCamera(ndc, camera);

  const muzzleWorld = new THREE.Vector3();
  matchRig.muzzle.getWorldPosition(muzzleWorld);

  // Check hits on training targets
  let hitDone = false;
  if (isTraining && matchWorld.targets) {
    const tMeshes = matchWorld.targets.filter((t) => t.alive).flatMap((t) => t.meshes);
    const hits = raycaster.intersectObjects(tMeshes, false);
    if (hits.length > 0 && hits[0].distance < 190) {
      const h = hits[0];
      const target = matchWorld.targets.find((t) => t.id === h.object.userData.targetId);
      if (target && target.alive) {
        hitDone = true;
        const dmg = h.object.userData.isHead ? stats.dmg * 2 : stats.dmg;
        target.hp -= dmg;
        player.hits++;
        spawnTracer(muzzleWorld, h.point, 0xfef08a);
        spawnSparks(h.point, h.object.userData.isHead ? 0xef4444 : 0xf59e0b, 10);
        if (target.hp <= 0) {
          target.alive = false;
          target.group.visible = false;
          target.respawnAt = performance.now() + 3500;
          player.kills++;
          showHitMarker(true);
          soundEngine.playHit(true);
        } else {
          showHitMarker(false);
          soundEngine.playHit(false);
        }
      }
    }
  }

  // Check hits on REAL multiplayer players synced from Firestore
  if (!hitDone && !isTraining && remotePlayers.size > 0) {
    const remoteRoots = [];
    remotePlayers.forEach((rp, uid) => {
      if (rp.data.phase === "GROUND") {
        rp.hitBox.userData = { remoteUid: uid };
        remoteRoots.push(rp.hitBox);
      }
    });
    const hits = raycaster.intersectObjects(remoteRoots, false);
    if (hits.length > 0 && hits[0].distance < 190) {
      hitDone = true;
      const h = hits[0];
      const targetUid = h.object.userData.remoteUid;
      spawnTracer(muzzleWorld, h.point, 0x22d3ee);
      spawnSparks(h.point, 0xef4444, 12);
      showHitMarker(true);
      soundEngine.playHit(false);
      player.hits++;
      callAndroid("onRemoteHit", targetUid, stats.dmg);
    }
  }

  if (!hitDone) {
    const farPoint = raycaster.ray.origin.clone().add(raycaster.ray.direction.clone().multiplyScalar(140));
    spawnTracer(muzzleWorld, farPoint, 0xfde68a);
  }

  if (player.ammo === 0) startReload();
  pushHud();
}

function resolveHorizontalCollisions(nx, nz, y) {
  let x = nx, z = nz;
  const radius = 0.55;
  for (const c of matchWorld.colliders) {
    if (y > c.topY - 0.15) continue;
    const closestX = THREE.MathUtils.clamp(x, c.minX, c.maxX);
    const closestZ = THREE.MathUtils.clamp(z, c.minZ, c.maxZ);
    const dx = x - closestX;
    const dz = z - closestZ;
    const d2 = dx * dx + dz * dz;
    if (d2 < radius * radius) {
      const dist = Math.sqrt(d2) || 0.0001;
      const push = radius - dist;
      x += (dx / dist) * push;
      z += (dz / dist) * push;
    }
  }
  return { x, z };
}

function pushHud() {
  const stats = WEAPON_STATS[selectedWeaponId] || WEAPON_STATS.ar_valkyrie;
  const distZone = Math.hypot(player.x - player.zoneCenterX, player.z - player.zoneCenterZ);
  const inZone = distZone <= player.zoneRadius;
  const aliveTargets = isTraining
    ? (matchWorld ? matchWorld.targets.filter((t) => t.alive).length : 0)
    : remotePlayers.size + (player.phase !== "ELIMINATED" ? 1 : 0);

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
    matchTimerSec: mode === "MATCH" ? Math.floor((performance.now() - player.matchStartMs) / 1000) : 0,
    muted: soundEngine.muted,
    aiming: player.aiming,
    crouching: player.crouching,
    matchEnded: player.matchEnded,
    victory: player.hp > 0 && player.matchEnded,
  }));
}

function updateLabels() {
  if (mode !== "MATCH" || !matchWorld) return;
  const proj = new THREE.Vector3();

  if (isTraining && matchWorld.targets) {
    matchWorld.targets.forEach((t) => {
      const el = targetLabels.get(t.id);
      if (!el) return;
      if (!t.alive) { el.style.display = "none"; return; }
      proj.set(t.group.position.x, t.group.position.y + 2.75, t.group.position.z).project(camera);
      if (proj.z > 1) { el.style.display = "none"; return; }
      const dist = camera.position.distanceTo(t.group.position);
      if (dist > 65) { el.style.display = "none"; return; }
      el.style.display = "block";
      el.style.left = `${(proj.x * 0.5 + 0.5) * window.innerWidth}px`;
      el.style.top = `${(-proj.y * 0.5 + 0.5) * window.innerHeight}px`;
      const fill = el.querySelector(".hpfill");
      if (fill) fill.style.width = `${Math.max(0, (t.hp / t.maxHp) * 100)}%`;
    });
  }

  remotePlayers.forEach((rp) => {
    const el = rp.labelEl;
    if (!el) return;
    if (rp.data.phase === "ELIMINATED" || rp.data.phase === "LOBBY") {
      el.style.display = "none";
      return;
    }
    proj.set(rp.rig.root.position.x, rp.rig.root.position.y + 2.25, rp.rig.root.position.z).project(camera);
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
      lobbyYaw += dt * 0.12;
    }

    lobbyWorld.outerRing.rotation.z = t * 0.35;
    lobbyWorld.innerRing.rotation.z = -t * 0.5;
    lobbyWorld.motes.rotation.y = t * 0.03;

    const showWeaponOnly = lobbySubMode === "ARSENAL";
    lobbyRig.root.visible = !showWeaponOnly;
    lobbyWorld.weaponShowcase.visible = showWeaponOnly;

    if (showWeaponOnly) {
      lobbyWorld.weaponShowcase.rotation.y = lobbyYaw * 1.4;
      lobbyWorld.weaponShowcase.position.y = 1.45 + Math.sin(t * 2.2) * 0.08;
      camera.position.lerp(new THREE.Vector3(0.0, 1.75, 4.1), 0.12);
      camera.lookAt(0, 1.38, 0);
    } else {
      lobbyRig.root.rotation.y = lobbyYaw;
      lobbyRig.poseLobby(t);
      const isClose = lobbySubMode === "CHARACTERS" || lobbySubMode === "SHOP" || lobbySubMode === "INVENTORY";
      const targetCam = isClose
        ? new THREE.Vector3(0.65, 1.55, 3.65)
        : new THREE.Vector3(0.35, 1.75, 5.15);
      camera.position.lerp(targetCam, 0.08);
      camera.lookAt(isClose ? -0.35 : 0.0, 1.25, 0);
    }

    renderer.render(lobbyWorld.scene, camera);
    return;
  }

  // ---- MATCH 3D LOOP ----
  if (!matchWorld || !matchRig) return;

  // Spin transport plane propellers
  if (planeObj) {
    planeObj.props.forEach((p, idx) => { p.rotation.z += dt * (idx % 2 === 0 ? 28 : -28); });
    planeObj.strobes.forEach((s) => { s.visible = Math.floor(t * 4) % 2 === 0; });

    player.planeProgress += dt * 0.038;
    const travelDist = -135 + player.planeProgress * 270;
    const dirX = Math.sin(player.planeAngle);
    const dirZ = Math.cos(player.planeAngle);
    const px = dirX * travelDist;
    const pz = dirZ * travelDist;
    planeObj.group.position.set(px, 76, pz);
    planeObj.group.rotation.y = player.planeAngle;

    if (player.phase === "PLANE") {
      player.x = px;
      player.y = 74;
      player.z = pz;
      if (player.planeProgress >= 0.88) {
        ejectFromPlane();
      }
      const camBack = new THREE.Vector3(px - dirX * 26, 86, pz - dirZ * 26);
      camera.position.lerp(camBack, 0.1);
      camera.lookAt(px + dirX * 16, 62, pz + dirZ * 16);
      matchRig.root.visible = false;
    }
  }

  // Dropping with parachute
  if (player.phase === "DROPPING") {
    matchRig.root.visible = true;
    const fwdX = -Math.sin(player.yaw);
    const fwdZ = -Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);
    const steerSpeed = 16;
    player.x += (fwdX * (-player.joyY) + rightX * player.joyX) * steerSpeed * dt;
    player.z += (fwdZ * (-player.joyY) + rightZ * player.joyX) * steerSpeed * dt;
    player.y -= 13.5 * dt;

    const groundY = sampleTerrainHeight(player.x, player.z);
    if (player.y <= groundY + 0.05) {
      player.y = groundY;
      player.phase = "GROUND";
      player.vy = 0;
      soundEngine.playPickup();
    }

    matchRig.root.position.set(player.x, player.y, player.z);
    matchRig.root.rotation.y = player.yaw + Math.PI;
    matchRig.poseMatch(t, 0, false, false, 0, true);

    const camPos = new THREE.Vector3(
      player.x - fwdX * 8.5,
      player.y + 5.8,
      player.z - fwdZ * 8.5
    );
    camera.position.lerp(camPos, 0.12);
    camera.lookAt(player.x, player.y + 1.4, player.z);
  }

  // Ground combat exploration
  if (player.phase === "GROUND") {
    matchRig.root.visible = true;
    const fwdX = -Math.sin(player.yaw);
    const fwdZ = -Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);

    const moveSpeed = player.crouching ? 5.2 : (player.aiming ? 6.4 : 10.2);
    const wishX = fwdX * (-player.joyY) + rightX * player.joyX;
    const wishZ = fwdZ * (-player.joyY) + rightZ * player.joyX;
    const speedMag = Math.hypot(wishX, wishZ) * moveSpeed;

    let nx = player.x + wishX * moveSpeed * dt;
    let nz = player.z + wishZ * moveSpeed * dt;
    nx = THREE.MathUtils.clamp(nx, -110, 110);
    nz = THREE.MathUtils.clamp(nz, -110, 110);

    const resolved = resolveHorizontalCollisions(nx, nz, player.y);
    player.x = resolved.x;
    player.z = resolved.z;

    const groundY = Math.max(-0.2, sampleTerrainHeight(player.x, player.z));
    player.vy -= 22.0 * dt;
    player.y += player.vy * dt;
    if (player.y <= groundY) {
      player.y = groundY;
      player.vy = 0;
      player.onGround = true;
    } else {
      player.onGround = false;
    }

    if (speedMag > 2.2 && player.onGround) {
      soundEngine.playStep();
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

    player.recoil = Math.max(0, player.recoil - dt * 5.5);
    muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 36);

    // Loot pickups
    if (matchWorld.lootItems) {
      matchWorld.lootItems.forEach((l) => {
        if (!l.active) return;
        l.mesh.rotation.y += dt * 1.4;
        if (Math.hypot(player.x - l.x, player.z - l.z) < 2.2) {
          l.active = false;
          l.mesh.visible = false;
          if (l.kind === "AMMO") {
            player.reserve = Math.min(240, player.reserve + 45);
          } else {
            player.hp = Math.min(100, player.hp + 25);
            player.shield = Math.min(100, player.shield + 25);
          }
          soundEngine.playPickup();
        }
      });
    }

    // Zone shrink in combat
    if (!isTraining && player.zoneRadius > 18) {
      player.zoneRadius = Math.max(18, player.zoneRadius - dt * 1.15);
    }
    const distZone = Math.hypot(player.x - player.zoneCenterX, player.z - player.zoneCenterZ);
    if (!isTraining && distZone > player.zoneRadius && !player.matchEnded) {
      player.hp = Math.max(0, player.hp - dt * 4.5);
      hitFlash.style.opacity = "0.55";
      if (player.hp <= 0) {
        player.phase = "ELIMINATED";
        player.matchEnded = true;
        callAndroid("onMatchEnded", false, player.kills);
      }
    } else {
      hitFlash.style.opacity = "0";
    }

    // Update character rig & over-the-shoulder tactical camera
    matchRig.root.position.set(player.x, player.y, player.z);
    matchRig.root.rotation.y = player.yaw + Math.PI;
    matchRig.poseMatch(t, speedMag, player.crouching, player.aiming, player.recoil, false);

    const camBackDist = player.aiming ? 2.4 : 4.6;
    const camSide = player.aiming ? 0.92 : 0.72;
    const camHeight = player.crouching ? 1.55 : (player.aiming ? 1.92 : 2.25);

    const targetFov = player.aiming ? 40 : 58;
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 0.16);
    camera.updateProjectionMatrix();

    const eyePos = new THREE.Vector3(
      player.x - fwdX * camBackDist + rightX * camSide,
      player.y + camHeight - Math.sin(player.pitch) * camBackDist * 0.52,
      player.z - fwdZ * camBackDist + rightZ * camSide
    );
    const lookTarget = new THREE.Vector3(
      player.x + fwdX * 18 + rightX * 0.35,
      player.y + 1.6 + Math.sin(player.pitch) * 18,
      player.z + fwdZ * 18 + rightZ * 0.35
    );
    camera.position.lerp(eyePos, 0.32);
    camera.lookAt(lookTarget);
  }

  // Update zone dome visual
  matchWorld.zoneWall.position.set(player.zoneCenterX, 45, player.zoneCenterZ);
  matchWorld.zoneWall.scale.set(player.zoneRadius, 1, player.zoneRadius);
  matchWorld.zoneRing.position.set(player.zoneCenterX, 1.5, player.zoneCenterZ);
  matchWorld.zoneRing.scale.set(player.zoneRadius, player.zoneRadius, 1);

  // Training target gentle sway & respawn
  if (isTraining && matchWorld.targets) {
    matchWorld.targets.forEach((tg, i) => {
      if (!tg.alive && now >= tg.respawnAt) {
        tg.alive = true;
        tg.hp = tg.maxHp;
        tg.group.visible = true;
      }
      if (tg.alive && i % 2 === 1) {
        tg.group.position.x = tg.baseX + Math.sin(t * 1.4 + i) * 3.2;
      }
    });
  }

  // Interpolate remote REAL players from Firestore
  remotePlayers.forEach((rp) => {
    const d = rp.data;
    rp.rig.root.position.lerp(new THREE.Vector3(d.posX || 0, d.posY || 0, d.posZ || 0), 0.2);
    rp.rig.root.rotation.y = (d.yaw || 0) + Math.PI;
    rp.hitBox.position.set(rp.rig.root.position.x, rp.rig.root.position.y + 1.0, rp.rig.root.position.z);
    rp.rig.root.visible = d.phase !== "ELIMINATED" && d.phase !== "LOBBY";
    rp.rig.poseMatch(t, 3, false, false, 0, d.phase === "DROPPING");
  });

  // Update bullet tracers & spark particles
  for (let i = tracers.length - 1; i >= 0; i--) {
    tracers[i].life -= dt;
    tracers[i].line.material.opacity = Math.max(0, tracers[i].life / 0.09);
    if (tracers[i].life <= 0) {
      matchWorld.scene.remove(tracers[i].line);
      tracers[i].line.geometry.dispose();
      tracers.splice(i, 1);
    }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.vy -= 14 * dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;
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

  renderer.render(matchWorld.scene, camera);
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
    lobbyRig.setWeaponSkin(selectedSkinId);
    if (lobbyWorld.weaponShowcase.children[0]) {
      const col = { skin_default: 0x475569, skin_solar_amber: 0xf59e0b, skin_cyber_cyan: 0x22d3ee, skin_crimson_apex: 0xef4444 }[selectedSkinId] || 0x475569;
      lobbyWorld.weaponShowcase.children[0].traverse((c) => {
        if (c.isMesh && (c.name.includes("Receiver") || c.name.includes("Handguard") || c.name.includes("Stock"))) {
          c.material = c.material.clone();
          c.material.color.setHex(col);
        }
      });
    }
    if (mode !== "LOBBY") enterLobby();
  },
  enterLobby,
  enterMatch,
  setJoystick(jx, jy) {
    player.joyX = Math.max(-1, Math.min(1, jx));
    player.joyY = Math.max(-1, Math.min(1, jy));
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
    soundEngine.playUiClick();
    pushHud();
  },
  jump() {
    if (mode === "MATCH" && player.phase === "GROUND" && player.onGround) {
      player.vy = 9.2;
      player.onGround = false;
      player.crouching = false;
    }
  },
  reload: startReload,
  eject: ejectFromPlane,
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
          player.hp = p.hp;
          hitFlash.style.opacity = "0.7";
          setTimeout(() => { hitFlash.style.opacity = "0"; }, 180);
        }
        return;
      }
      seen.add(p.playerId);
      let rp = remotePlayers.get(p.playerId);
      if (!rp) {
        const rig = createOperatorRig(p.characterId || "kaelen", p.weaponSkinId || "skin_default");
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
