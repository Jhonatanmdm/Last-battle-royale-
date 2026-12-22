import * as THREE from "./three/three.module.min.js";

export const WEAPON_SKIN_COLORS = {
  skin_default: 0x475569,
  skin_solar_amber: 0xf59e0b,
  skin_cyber_cyan: 0x22d3ee,
  skin_crimson_apex: 0xef4444,
};

function makeMat(color, rough = 0.38, metal = 0.65, emissive = 0x000000, emInt = 0) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: rough,
    metalness: metal,
    emissive,
    emissiveIntensity: emInt,
  });
}

function addPart(group, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, paintable = false) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = false;
  m.receiveShadow = true;
  if (paintable) m.userData.paintable = true;
  group.add(m);
  return m;
}

export function applySkinToWeaponGroup(group, skinId = "skin_default") {
  if (!group) return;
  const col = WEAPON_SKIN_COLORS[skinId] ?? WEAPON_SKIN_COLORS.skin_default;
  group.traverse((c) => {
    if (!c.isMesh) return;
    if (c.userData.paintable || c.name.includes("Receiver") || c.name.includes("Handguard") || c.name.includes("Stock")) {
      c.material = c.material.clone();
      c.material.color.setHex(col);
      if (skinId !== "skin_default") {
        c.material.emissive.setHex(col);
        c.material.emissiveIntensity = 0.24;
      } else {
        c.material.emissive.setHex(0x000000);
        c.material.emissiveIntensity = 0;
      }
    }
  });
}

/**
 * Builds one of 4 distinct sculpted 3D FPS/Battle Royale weapons facing +Z.
 * Returns { group, muzzleOffsetZ, muzzleOffsetY }
 */
export function buildWeaponMesh(weaponId = "ar_valkyrie", skinId = "skin_default") {
  const g = new THREE.Group();
  g.name = "weapon_" + weaponId;

  const darkMetal = makeMat(0x1e2430, 0.34, 0.82);
  const paintMat = makeMat(0x475569, 0.4, 0.58);
  const gripMat = makeMat(0x141820, 0.82, 0.14);
  const accentMat = makeMat(0xf59e0b, 0.3, 0.55, 0xf59e0b, 0.22);
  const lensMat = makeMat(0x38bdf8, 0.08, 0.9, 0x0ea5e9, 0.95);
  const shellRed = makeMat(0xdc2626, 0.45, 0.2);

  let muzzleZ = 0.85;
  let muzzleY = 0.04;

  if (weaponId === "smg_pulse") {
    // Compact CQB tactical SMG with integrated suppressor & glowing reflex sight
    const cyanGlow = makeMat(0x22d3ee, 0.25, 0.5, 0x22d3ee, 0.6);
    addPart(g, new THREE.BoxGeometry(0.075, 0.125, 0.36), paintMat, 0, 0.04, 0.04, 0, 0, 0, true);
    addPart(g, new THREE.BoxGeometry(0.068, 0.032, 0.28), darkMetal, 0, 0.112, 0.06);
    // Integrated suppressor barrel
    addPart(g, new THREE.CylinderGeometry(0.029, 0.029, 0.28, 10), darkMetal, 0, 0.055, 0.34, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.031, 0.031, 0.02, 10), cyanGlow, 0, 0.055, 0.44, Math.PI / 2);
    // Grip + vertical foregrip
    addPart(g, new THREE.BoxGeometry(0.048, 0.14, 0.065), gripMat, 0, -0.07, -0.06, -0.22);
    addPart(g, new THREE.BoxGeometry(0.04, 0.11, 0.044), gripMat, 0, -0.04, 0.18);
    // Extended SMG magazine
    addPart(g, new THREE.BoxGeometry(0.042, 0.24, 0.058), darkMetal, 0, -0.1, 0.08, 0.14);
    // Wire folding stock
    addPart(g, new THREE.BoxGeometry(0.048, 0.022, 0.24), darkMetal, 0, 0.055, -0.24);
    addPart(g, new THREE.BoxGeometry(0.052, 0.12, 0.035), gripMat, 0, 0.02, -0.36);
    // Micro red-dot / cyan reflex
    addPart(g, new THREE.BoxGeometry(0.048, 0.048, 0.065), darkMetal, 0, 0.148, 0.02);
    addPart(g, new THREE.BoxGeometry(0.034, 0.032, 0.01), lensMat, 0, 0.15, 0.052);
    muzzleZ = 0.50;
    muzzleY = 0.055;
  } else if (weaponId === "dmr_solaris") {
    // Heavy Marksman Sniper DMR with long fluted barrel, 8x optical scope & bipod
    addPart(g, new THREE.BoxGeometry(0.082, 0.13, 0.52), paintMat, 0, 0.04, 0.06, 0, 0, 0, true);
    addPart(g, new THREE.BoxGeometry(0.07, 0.09, 0.34), paintMat, 0, 0.05, 0.42, 0, 0, 0, true);
    // Long fluted barrel + heavy suppressor
    addPart(g, new THREE.CylinderGeometry(0.018, 0.022, 0.62, 10), darkMetal, 0, 0.055, 0.72, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10), darkMetal, 0, 0.055, 1.04, Math.PI / 2);
    addPart(g, new THREE.BoxGeometry(0.078, 0.025, 0.34), accentMat, 0, 0.115, 0.08);
    // Large 8x Sniper Scope with glowing glass lens
    addPart(g, new THREE.BoxGeometry(0.028, 0.055, 0.04), darkMetal, 0, 0.135, 0.02);
    addPart(g, new THREE.BoxGeometry(0.028, 0.055, 0.04), darkMetal, 0, 0.135, 0.18);
    addPart(g, new THREE.CylinderGeometry(0.034, 0.034, 0.28, 12), darkMetal, 0, 0.18, 0.1, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.046, 0.036, 0.1, 12), darkMetal, 0, 0.18, 0.28, Math.PI / 2);
    addPart(g, new THREE.CircleGeometry(0.04, 12), lensMat, 0, 0.18, 0.332);
    // Sniper stock + cheek riser + box mag + bipod
    addPart(g, new THREE.BoxGeometry(0.068, 0.13, 0.34), gripMat, 0, 0.02, -0.34);
    addPart(g, new THREE.BoxGeometry(0.058, 0.032, 0.18), paintMat, 0, 0.095, -0.31, 0, 0, 0, true);
    addPart(g, new THREE.BoxGeometry(0.05, 0.16, 0.08), darkMetal, 0, -0.07, 0.12);
    addPart(g, new THREE.BoxGeometry(0.05, 0.15, 0.065), gripMat, 0, -0.07, -0.1, -0.2);
    addPart(g, new THREE.CylinderGeometry(0.009, 0.011, 0.26, 6), darkMetal, -0.045, -0.08, 0.56, 0.35, 0, 0.22);
    addPart(g, new THREE.CylinderGeometry(0.009, 0.011, 0.26, 6), darkMetal, 0.045, -0.08, 0.56, 0.35, 0, -0.22);
    muzzleZ = 1.18;
    muzzleY = 0.055;
  } else if (weaponId === "sg_titan") {
    // Heavy Combat Pump Shotgun with twin barrel/tube, heat shield & shell rack
    addPart(g, new THREE.BoxGeometry(0.095, 0.135, 0.42), paintMat, 0, 0.04, 0.05, 0, 0, 0, true);
    // Heavy top barrel + lower shell tube
    addPart(g, new THREE.CylinderGeometry(0.029, 0.032, 0.62, 10), darkMetal, 0, 0.072, 0.48, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.024, 0.024, 0.52, 10), darkMetal, 0, 0.018, 0.44, Math.PI / 2);
    // Chunky pump forend grip
    addPart(g, new THREE.BoxGeometry(0.082, 0.072, 0.2), gripMat, 0, 0.008, 0.36);
    // Perforated heat shield highlight
    addPart(g, new THREE.BoxGeometry(0.068, 0.026, 0.34), accentMat, 0, 0.105, 0.42);
    // Side-saddle carrying 4 red shotgun shells
    for (let i = 0; i < 4; i++) {
      addPart(g, new THREE.CylinderGeometry(0.014, 0.014, 0.062, 8), shellRed, -0.056, 0.045, -0.03 + i * 0.042);
    }
    // Wide tactical stock & grip
    addPart(g, new THREE.BoxGeometry(0.056, 0.145, 0.072), gripMat, 0, -0.075, -0.1, -0.28);
    addPart(g, new THREE.BoxGeometry(0.082, 0.145, 0.32), paintMat, 0, 0.01, -0.3, 0, 0, 0, true);
    addPart(g, new THREE.BoxGeometry(0.086, 0.16, 0.036), gripMat, 0, 0.0, -0.46);
    muzzleZ = 0.80;
    muzzleY = 0.072;
  } else {
    // ar_valkyrie — Balanced Tactical Assault Rifle with holo sight, curved mag & angled foregrip
    addPart(g, new THREE.BoxGeometry(0.082, 0.135, 0.46), paintMat, 0, 0.04, 0.04, 0, 0, 0, true);
    addPart(g, new THREE.BoxGeometry(0.072, 0.095, 0.32), paintMat, 0, 0.048, 0.36, 0, 0, 0, true);
    // Top picatinny rail
    addPart(g, new THREE.BoxGeometry(0.056, 0.024, 0.56), darkMetal, 0, 0.118, 0.18);
    // Barrel & muzzle brake
    addPart(g, new THREE.CylinderGeometry(0.019, 0.022, 0.34, 10), darkMetal, 0, 0.055, 0.65, Math.PI / 2);
    addPart(g, new THREE.BoxGeometry(0.044, 0.044, 0.08), darkMetal, 0, 0.055, 0.81);
    // Curved 30-round tactical mag
    addPart(g, new THREE.BoxGeometry(0.048, 0.22, 0.078), darkMetal, 0, -0.09, 0.16, 0.22);
    addPart(g, new THREE.BoxGeometry(0.052, 0.026, 0.084), accentMat, 0, -0.19, 0.185, 0.22);
    // Grip + angled foregrip
    addPart(g, new THREE.BoxGeometry(0.05, 0.145, 0.068), gripMat, 0, -0.07, -0.08, -0.22);
    addPart(g, new THREE.BoxGeometry(0.046, 0.09, 0.055), gripMat, 0, -0.025, 0.36, 0.45);
    // Adjustable stock
    addPart(g, new THREE.BoxGeometry(0.062, 0.12, 0.26), paintMat, 0, 0.025, -0.28, 0, 0, 0, true);
    addPart(g, new THREE.BoxGeometry(0.068, 0.15, 0.042), gripMat, 0, 0.015, -0.42);
    // Holographic sight
    addPart(g, new THREE.BoxGeometry(0.064, 0.062, 0.1), darkMetal, 0, 0.156, 0.06);
    addPart(g, new THREE.BoxGeometry(0.044, 0.042, 0.01), lensMat, 0, 0.158, 0.112);
    muzzleZ = 0.86;
    muzzleY = 0.055;
  }

  applySkinToWeaponGroup(g, skinId);
  return { group: g, muzzleZ, muzzleY };
}
