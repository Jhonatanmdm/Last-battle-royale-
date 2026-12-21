import * as THREE from "./three/three.module.min.js";
import { GLTFLoader } from "./three/GLTFLoader.js";

const gltfLoader = new GLTFLoader();
const modelCache = new Map();

export function loadGlbModel(path) {
  if (modelCache.has(path)) {
    return modelCache.get(path).then((scene) => scene.clone(true));
  }
  const p = new Promise((resolve) => {
    gltfLoader.load(
      path,
      (gltf) => {
        gltf.scene.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        resolve(gltf.scene);
      },
      undefined,
      () => {
        // Fallback minimal placeholder group only if asset missing
        resolve(new THREE.Group());
      }
    );
  });
  modelCache.set(path, p);
  return p.then((scene) => scene.clone(true));
}

export const CHARACTER_PALETTES = {
  kaelen: { primary: 0x1e293b, accent: 0xf59e0b, armor: 0x334155, visor: 0xfacc15, skin: 0xd4a373 },
  nyx:    { primary: 0x17192b, accent: 0x22d3ee, armor: 0x2a3050, visor: 0x22d3ee, skin: 0xe6bc98 },
  bravo:  { primary: 0x2d1e18, accent: 0xff6b1a, armor: 0x4b3328, visor: 0xff6b1a, skin: 0xb9825c },
  lyra:   { primary: 0x142725, accent: 0x10b981, armor: 0x1e3f3b, visor: 0x34d399, skin: 0xddb08a },
};

export const SKIN_COLORS = {
  skin_default: 0x475569,
  skin_solar_amber: 0xf59e0b,
  skin_cyber_cyan: 0x22d3ee,
  skin_crimson_apex: 0xef4444,
};

export function createOperatorRig(charId = "kaelen", skinId = "skin_default") {
  const pal = CHARACTER_PALETTES[charId] || CHARACTER_PALETTES.kaelen;
  const root = new THREE.Group();

  const primaryMat = new THREE.MeshStandardMaterial({ color: pal.primary, roughness: 0.65, metalness: 0.25 });
  const armorMat = new THREE.MeshStandardMaterial({ color: pal.armor, roughness: 0.35, metalness: 0.65 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: pal.accent, roughness: 0.3, metalness: 0.45, emissive: pal.accent, emissiveIntensity: 0.35
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: pal.visor, roughness: 0.12, metalness: 0.9, emissive: pal.visor, emissiveIntensity: 0.85
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: pal.skin, roughness: 0.72, metalness: 0.05 });

  // Body pivot for walk/breathing animation
  const body = new THREE.Group();
  body.position.y = 0.96;
  root.add(body);

  // Pelvis / belt
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.24), primaryMat);
  pelvis.castShadow = true;
  body.add(pelvis);

  const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.05, 0.27), accentMat);
  beltTrim.position.y = 0.05;
  body.add(beltTrim);

  // Torso jacket + tactical vest
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.27), primaryMat);
  torso.position.y = 0.35;
  torso.castShadow = true;
  body.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.36, 0.31), armorMat);
  vest.position.y = 0.39;
  vest.castShadow = true;
  body.add(vest);

  const chestCore = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.04), accentMat);
  chestCore.position.set(0, 0.44, 0.16);
  body.add(chestCore);

  // Backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.16), armorMat);
  pack.position.set(0, 0.4, -0.21);
  pack.castShadow = true;
  body.add(pack);
  const packStripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.18), accentMat);
  packStripe.position.set(0, 0.4, -0.21);
  body.add(packStripe);

  // Neck + head + tactical helmet
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.12, 10), skinMat);
  neck.position.y = 0.67;
  body.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.84;
  body.add(head);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), armorMat);
  cranium.castShadow = true;
  head.add(cranium);

  const helmetTop = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.15, 0.33), primaryMat);
  helmetTop.position.set(0, 0.09, -0.01);
  helmetTop.castShadow = true;
  head.add(helmetTop);

  const helmetStripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.17, 0.34), accentMat);
  helmetStripe.position.set(0, 0.09, -0.01);
  head.add(helmetStripe);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.09, 0.06), visorMat);
  visor.position.set(0, 0.02, 0.145);
  head.add(visor);

  // Shoulder pads + articulated arms
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.31, 0.56, 0);
  body.add(leftArmPivot);
  const leftPad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.24), armorMat);
  leftPad.position.set(-0.02, 0.04, 0);
  leftArmPivot.add(leftPad);
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.44, 0.14), primaryMat);
  leftArm.position.set(-0.02, -0.2, 0.02);
  leftArm.castShadow = true;
  leftArmPivot.add(leftArm);
  const leftGlove = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.12), accentMat);
  leftGlove.position.set(-0.02, -0.44, 0.04);
  leftArmPivot.add(leftGlove);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.31, 0.56, 0);
  body.add(rightArmPivot);
  const rightPad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.24), armorMat);
  rightPad.position.set(0.02, 0.04, 0);
  rightArmPivot.add(rightPad);
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.44, 0.14), primaryMat);
  rightArm.position.set(0.02, -0.2, 0.02);
  rightArm.castShadow = true;
  rightArmPivot.add(rightArm);
  const rightGlove = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.12), accentMat);
  rightGlove.position.set(0.02, -0.44, 0.04);
  rightArmPivot.add(rightGlove);

  // Weapon mount (populated by GLTFLoader tactical_rifle.glb)
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.02, -0.34, 0.3);
  weaponMount.rotation.set(0, 0, 0);
  rightArmPivot.add(weaponMount);

  // Muzzle flash sprite-like mesh
  const muzzle = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.95 })
  );
  muzzle.position.set(0, 0.04, 0.85);
  muzzle.visible = false;
  weaponMount.add(muzzle);

  // Articulated legs
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.12, -0.06, 0);
  body.add(leftLegPivot);
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.18), primaryMat);
  leftLeg.position.y = -0.36;
  leftLeg.castShadow = true;
  leftLegPivot.add(leftLeg);
  const leftKnee = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.14, 0.06), accentMat);
  leftKnee.position.set(0, -0.35, 0.1);
  leftLegPivot.add(leftKnee);
  const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.28), armorMat);
  leftBoot.position.set(0, -0.78, 0.04);
  leftBoot.castShadow = true;
  leftLegPivot.add(leftBoot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.12, -0.06, 0);
  body.add(rightLegPivot);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.18), primaryMat);
  rightLeg.position.y = -0.36;
  rightLeg.castShadow = true;
  rightLegPivot.add(rightLeg);
  const rightKnee = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.14, 0.06), accentMat);
  rightKnee.position.set(0, -0.35, 0.1);
  rightLegPivot.add(rightKnee);
  const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.28), armorMat);
  rightBoot.position.set(0, -0.78, 0.04);
  rightBoot.castShadow = true;
  rightLegPivot.add(rightBoot);

  // Parachute canopy (shown while dropping)
  const chute = new THREE.Group();
  chute.position.set(0, 3.1, 0);
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshStandardMaterial({ color: pal.accent, roughness: 0.55, side: THREE.DoubleSide })
  );
  canopy.scale.set(1.25, 0.65, 0.85);
  chute.add(canopy);
  const cordMat = new THREE.LineBasicMaterial({ color: 0xe2e8f0 });
  [[-1.8, -0.8], [1.8, -0.8], [-1.8, 0.8], [1.8, 0.8]].forEach(([cx, cz]) => {
    const geom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(cx, 0.15, cz),
      new THREE.Vector3(0, -1.6, 0),
    ]);
    chute.add(new THREE.Line(geom, cordMat));
  });
  chute.visible = false;
  root.add(chute);

  // Load real GLB tactical rifle into weaponMount
  const rig = {
    root,
    body,
    head,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    weaponMount,
    muzzle,
    chute,
    materials: { primaryMat, armorMat, accentMat, visorMat, skinMat },
    weaponModel: null,
    skinId,
    setCharacter(nextCharId) {
      const p = CHARACTER_PALETTES[nextCharId] || CHARACTER_PALETTES.kaelen;
      primaryMat.color.setHex(p.primary);
      armorMat.color.setHex(p.armor);
      accentMat.color.setHex(p.accent);
      accentMat.emissive.setHex(p.accent);
      visorMat.color.setHex(p.visor);
      visorMat.emissive.setHex(p.visor);
      skinMat.color.setHex(p.skin);
      canopy.material.color.setHex(p.accent);
    },
    setWeaponSkin(nextSkinId) {
      rig.skinId = nextSkinId;
      const col = SKIN_COLORS[nextSkinId] ?? SKIN_COLORS.skin_default;
      if (rig.weaponModel) {
        rig.weaponModel.traverse((c) => {
          if (c.isMesh && (c.name.includes("Receiver") || c.name.includes("Handguard") || c.name.includes("Stock"))) {
            c.material = c.material.clone();
            c.material.color.setHex(col);
            if (nextSkinId !== "skin_default") {
              c.material.emissive.setHex(col);
              c.material.emissiveIntensity = 0.22;
            }
          }
        });
      }
    },
    poseLobby(t) {
      chute.visible = false;
      body.position.y = 0.96 + Math.sin(t * 2.1) * 0.02;
      body.rotation.y = Math.sin(t * 0.7) * 0.06;
      head.rotation.y = Math.sin(t * 1.1) * 0.1;
      rightArmPivot.rotation.set(-0.95 + Math.sin(t * 1.8) * 0.03, -0.25, -0.1);
      leftArmPivot.rotation.set(-0.85, 0.42, 0.1);
      leftLegPivot.rotation.set(0.06, 0, -0.05);
      rightLegPivot.rotation.set(-0.08, 0, 0.05);
      weaponMount.position.set(0.02, -0.36, 0.25);
    },
    poseMatch(t, speed, crouching, aiming, recoil, dropping) {
      chute.visible = dropping;
      const baseH = crouching ? 0.68 : 0.96;
      const moveAmt = Math.min(1, speed / 9);
      const cycle = Math.sin(t * 11.5) * moveAmt;
      body.position.y = baseH + Math.abs(cycle) * 0.05;
      leftLegPivot.rotation.x = dropping ? 0.25 : cycle * 0.65;
      rightLegPivot.rotation.x = dropping ? -0.2 : -cycle * 0.65;
      const armPitch = aiming ? -1.48 : -1.05;
      rightArmPivot.rotation.set(armPitch + recoil * 0.24, -0.12, 0);
      leftArmPivot.rotation.set(armPitch + 0.08 + recoil * 0.18, 0.35, 0);
    }
  };

  loadGlbModel("./models/tactical_rifle.glb").then((mesh) => {
    mesh.scale.set(1.05, 1.05, 1.05);
    weaponMount.add(mesh);
    rig.weaponModel = mesh;
    rig.setWeaponSkin(rig.skinId);
  });

  return rig;
}

export function createTransportPlane() {
  const plane = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.7 });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b, roughness: 0.35, metalness: 0.35, emissive: 0xf59e0b, emissiveIntensity: 0.2
  });
  const glowCyan = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const glowRed = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  // Main fuselage
  const fuse = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.2, 18.0), hullMat);
  fuse.castShadow = true;
  plane.add(fuse);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.2, 8), darkMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 11.5;
  plane.add(nose);

  const cockpitGlass = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 2.6), glowCyan);
  cockpitGlass.position.set(0, 1.25, 9.2);
  plane.add(cockpitGlass);

  // Orange livery stripes
  const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 16.5), stripeMat);
  stripeL.position.set(-2.45, 0.2, -0.5);
  plane.add(stripeL);
  const stripeR = stripeL.clone();
  stripeR.position.x = 2.45;
  plane.add(stripeR);

  // Open rear ramp glow
  const rampGlow = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.2, 0.3), stripeMat);
  rampGlow.position.set(0, -0.5, -9.05);
  plane.add(rampGlow);

  // High wings
  const wing = new THREE.Mesh(new THREE.BoxGeometry(26.0, 0.55, 4.2), hullMat);
  wing.position.set(0, 2.1, 1.4);
  wing.castShadow = true;
  plane.add(wing);

  // Tail fin + horizontal stabilizer
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.8, 3.8), stripeMat);
  tailFin.position.set(0, 4.2, -7.8);
  plane.add(tailFin);
  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.4, 2.6), hullMat);
  tailWing.position.set(0, 2.6, -7.8);
  plane.add(tailWing);

  // 4 turboprop engines + spinning blades
  const props = [];
  [-9.5, -5.0, 5.0, 9.5].forEach((xPos) => {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 3.2, 10), darkMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(xPos, 1.4, 2.8);
    plane.add(nacelle);

    const bladeGroup = new THREE.Group();
    bladeGroup.position.set(xPos, 1.4, 4.55);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.2, 0.08), stripeMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.0, 0.08), stripeMat);
    bladeGroup.add(blade1, blade2);
    plane.add(bladeGroup);
    props.push(bladeGroup);
  });

  // Wingtip strobe lights
  const strobeL = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), glowRed);
  strobeL.position.set(-13.1, 2.1, 1.4);
  plane.add(strobeL);
  const strobeR = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), glowCyan);
  strobeR.position.set(13.1, 2.1, 1.4);
  plane.add(strobeR);

  return { group: plane, props, strobes: [strobeL, strobeR] };
}

export function createTrainingTarget(id, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.2, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
  );
  stand.position.y = 0.1;
  g.add(stand);

  const post = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 1.1, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x475569 })
  );
  post.position.y = 0.75;
  g.add(post);

  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.25, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.2 })
  );
  plate.position.y = 1.45;
  plate.castShadow = true;
  plate.userData = { targetId: id, isTarget: true };
  g.add(plate);

  const bullseye = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.45, 0.21),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.35 })
  );
  bullseye.position.y = 1.5;
  bullseye.userData = { targetId: id, isTarget: true };
  g.add(bullseye);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.36, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xfacc15 })
  );
  head.position.y = 2.25;
  head.userData = { targetId: id, isTarget: true, isHead: true };
  g.add(head);

  return { id, group: g, meshes: [plate, bullseye, head], hp: 100, maxHp: 100, baseX: x, alive: true, respawnAt: 0 };
}
