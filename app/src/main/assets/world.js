import * as THREE from "./three/three.module.min.js";
import { loadGlbModel, createTrainingTarget } from "./entities.js";

export function sampleTerrainHeight(x, z) {
  const dist = Math.hypot(x, z);
  const islandMask = THREE.MathUtils.clamp(1.0 - (dist - 78) / 56, 0, 1);
  const smoothMask = islandMask * islandMask * (3 - 2 * islandMask);

  // Subtle flat plaza at center (Base Solaris compound)
  const centerFlat = THREE.MathUtils.clamp((dist - 18) / 28, 0, 1);

  const hills =
    Math.sin(x * 0.045) * Math.cos(z * 0.04) * 5.2 +
    Math.sin((x + z) * 0.025) * 4.5 +
    Math.cos(x * 0.09 - z * 0.07) * 1.4;

  const h = -3.8 + smoothMask * (4.6 + hills * centerFlat);
  return Math.max(-3.6, h);
}

export function createSkyDome(topHex = 0x164e87, midHex = 0x4ca1d6, horizonHex = 0xf4c48b) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(topHex) },
      midColor: { value: new THREE.Color(midHex) },
      bottomColor: { value: new THREE.Color(horizonHex) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = mix(bottomColor, midColor, smoothstep(-0.08, 0.25, h));
        col = mix(col, topColor, smoothstep(0.22, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), mat);
}

export function buildLobbyScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c192c);
  scene.fog = new THREE.FogExp2(0x162944, 0.015);
  scene.add(createSkyDome(0x0b1a30, 0x1d406b, 0x3b607e));

  // Crisp studio + golden sunset rim lighting for hero showcase
  const hemi = new THREE.HemisphereLight(0x8be9fd, 0x1e293b, 0.9);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.3);
  keyLight.position.set(6, 11, 8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 35;
  keyLight.shadow.camera.left = -8;
  keyLight.shadow.camera.right = 8;
  keyLight.shadow.camera.top = 8;
  keyLight.shadow.camera.bottom = -8;
  scene.add(keyLight);

  const rimCyan = new THREE.DirectionalLight(0x22d3ee, 1.45);
  rimCyan.position.set(-7, 5, -6);
  scene.add(rimCyan);

  const rimAmber = new THREE.PointLight(0xf59e0b, 3.2, 16);
  rimAmber.position.set(3.2, 2.8, -2.5);
  scene.add(rimAmber);

  // Elevated circular helipad deck
  const deck = new THREE.Mesh(
    new THREE.CylinderGeometry(18, 22, 1.2, 40),
    new THREE.MeshStandardMaterial({ color: 0x141d2e, roughness: 0.72, metalness: 0.35 })
  );
  deck.position.y = -0.6;
  deck.receiveShadow = true;
  scene.add(deck);

  const grid = new THREE.GridHelper(32, 24, 0x22d3ee, 0x1e293b);
  grid.position.y = 0.015;
  grid.material.opacity = 0.32;
  grid.material.transparent = true;
  scene.add(grid);

  // Central character pedestal
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 2.05, 0.22, 32),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.32, metalness: 0.75 })
  );
  pedestal.position.y = 0.11;
  pedestal.receiveShadow = true;
  scene.add(pedestal);

  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.08, 0.045, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b })
  );
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.y = 0.23;
  scene.add(outerRing);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.52, 0.03, 8, 48),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee })
  );
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = 0.24;
  scene.add(innerRing);

  // Subtle holographic backdrop ring behind character
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(3.4, 0.045, 8, 48, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.4 })
  );
  arch.position.set(0, 0.1, -3.2);
  scene.add(arch);

  // Surrounding distant hangar towers & ocean floor
  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(500, 500),
    new THREE.MeshStandardMaterial({ color: 0x0a2540, roughness: 0.25, metalness: 0.55 })
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -3.8;
  scene.add(ocean);

  const towerMat = new THREE.MeshStandardMaterial({ color: 0x111a2b, roughness: 0.6, metalness: 0.5 });
  const winMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  [
    [-14, -18, 5, 12, 5],
    [13, -20, 6, 15, 5],
    [-22, -8, 4, 8, 6],
    [22, -9, 4.5, 9, 5],
    [0, -28, 12, 6, 4],
  ].forEach(([tx, tz, sx, sy, sz]) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), towerMat);
    b.position.set(tx, sy / 2 - 2, tz);
    scene.add(b);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(sx * 0.72, 0.28, 0.15), winMat);
    strip.position.set(tx, sy - 3.2, tz + sz / 2 + 0.05);
    scene.add(strip);
  });

  // Load real GLB props around the helipad
  loadGlbModel("./models/beacon_tower.glb").then((pylon) => {
    [[-3.8, -2.5], [3.8, -2.5], [-4.8, 2.2], [4.8, 2.2]].forEach(([px, pz]) => {
      const p = pylon.clone(true);
      p.position.set(px, 0, pz);
      scene.add(p);
    });
  });

  loadGlbModel("./models/supply_crate.glb").then((crate) => {
    [[-5.4, -4.6, 0.4], [-3.8, -5.2, -0.2], [5.2, -4.2, -0.5]].forEach(([cx, cz, ry]) => {
      const c = crate.clone(true);
      c.position.set(cx, 0, cz);
      c.rotation.y = ry;
      scene.add(c);
    });
  });

  // Floating weapon showcase group (visible when Arsenal tab active)
  const weaponShowcase = new THREE.Group();
  weaponShowcase.position.set(0, 1.4, 0);
  weaponShowcase.visible = false;
  scene.add(weaponShowcase);
  loadGlbModel("./models/tactical_rifle.glb").then((rifle) => {
    rifle.scale.set(2.8, 2.8, 2.8);
    weaponShowcase.add(rifle);
  });

  // Atmospheric floating spark/dust motes
  const moteCount = 120;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 18;
    motePositions[i * 3 + 1] = Math.random() * 6;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 14 - 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({ color: 0xfacc15, size: 0.08, transparent: true, opacity: 0.65 })
  );
  scene.add(motes);

  return { scene, outerRing, innerRing, arch, motes, weaponShowcase, pedestal };
}

export function buildMatchScene(isTraining = false) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x63a9da);
  scene.fog = new THREE.FogExp2(0x9bc7e6, 0.0042);
  scene.add(createSkyDome(0x134e8e, 0x4b9fd4, 0xf2c894));

  // Bright natural daylight + crisp shadows
  const hemi = new THREE.HemisphereLight(0xbbe9ff, 0x4c5a3a, 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4dd, 2.0);
  sun.position.set(110, 145, 75);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 380;
  const d = 135;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  scene.add(sun);

  // Terrain mesh with vertex-colored coastal biomes
  const size = 280;
  const segs = 72;
  const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = sampleTerrainHeight(x, z);
    posAttr.setY(i, y);
    if (y < -0.4) {
      col.setHex(0xd4b685); // underwater sand
    } else if (y < 0.75) {
      col.setHex(0xe2c792); // sunny beach
    } else if (Math.hypot(x, z) < 20) {
      col.setHex(0x6c757d); // concrete Base Solaris pad
    } else if (y > 6.0) {
      col.setHex(0x6e7378); // rocky ridges
    } else {
      const patch = Math.sin(x * 0.11) * Math.cos(z * 0.11);
      col.setHex(patch > 0.2 ? 0x4f7c3c : 0x5d8c44); // lush sunlit meadow
    }
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  terrainGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.04 })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Turquoise coastal ocean surrounding the island
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(760, 760),
    new THREE.MeshStandardMaterial({
      color: 0x0e7490, roughness: 0.22, metalness: 0.45, transparent: true, opacity: 0.88
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.55;
  scene.add(water);

  // Collidable obstacles list (simple AABB boxes for reliable collision & smooth movement)
  const colliders = [];
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
  const containerAmber = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55, metalness: 0.35 });
  const containerCyan = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55, metalness: 0.35 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.95 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.82 });

  function addBoxObstacle(x, z, w, h, d, mat, yBase = null) {
    const gy = yBase !== null ? yBase : sampleTerrainHeight(x, z);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, gy + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, topY: gy + h });
    return mesh;
  }

  // Compound 1: Central Base Solaris Hangars & Cover
  addBoxObstacle(-12, -10, 9, 4.8, 6, wallMat);
  addBoxObstacle(-12, -10, 9.6, 0.55, 6.6, roofMat, sampleTerrainHeight(-12, -10) + 4.8);
  addBoxObstacle(14, -12, 8, 5.2, 8, wallMat);
  addBoxObstacle(14, -12, 8.6, 0.55, 8.6, roofMat, sampleTerrainHeight(14, -12) + 5.2);
  addBoxObstacle(0, 14, 6.5, 2.8, 2.4, containerAmber);
  addBoxObstacle(-9, 8, 5.4, 2.8, 2.4, containerCyan);
  addBoxObstacle(8, 6, 4.8, 2.8, 2.4, containerAmber);
  addBoxObstacle(0, -18, 7.5, 2.1, 1.4, wallMat);

  // Compound 2: North Outpost & Watchtower
  addBoxObstacle(-6, -42, 4.2, 9.5, 4.2, roofMat);
  addBoxObstacle(12, -46, 9, 4.2, 6, wallMat);
  addBoxObstacle(-16, -44, 6, 2.8, 2.5, containerCyan);

  // Compound 3: East Porto Apex containers
  addBoxObstacle(42, 4, 3, 2.8, 7, containerAmber);
  addBoxObstacle(47, 12, 3, 2.8, 7, containerCyan);
  addBoxObstacle(38, 16, 6, 4.4, 6, wallMat);

  // Compound 4: West Camp
  addBoxObstacle(-44, 10, 8, 4.2, 6, wallMat);
  addBoxObstacle(-38, -8, 6, 2.8, 2.6, containerAmber);

  // Pine trees & boulders across the island
  for (let i = 0; i < 42; i++) {
    const angle = (i * 2.39996) % (Math.PI * 2);
    const radius = 24 + (i * 1.42) % 58;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = sampleTerrainHeight(x, z);
    if (y < 0.7) continue;

    if (i % 5 === 0) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + (i % 3) * 0.4, 0), rockMat);
      rock.position.set(x, y + 0.7, z);
      rock.castShadow = true;
      rock.receiveShadow = true;
      scene.add(rock);
      colliders.push({ minX: x - 1.2, maxX: x + 1.2, minZ: z - 1.2, maxZ: z + 1.2, topY: y + 1.6 });
    } else {
      const tree = new THREE.Group();
      tree.position.set(x, y, z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 2.6, 7), trunkMat);
      trunk.position.y = 1.3;
      trunk.castShadow = true;
      tree.add(trunk);
      const crown1 = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.8, 8), foliageMat);
      crown1.position.y = 3.8;
      crown1.castShadow = true;
      tree.add(crown1);
      const crown2 = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.8, 8), foliageMat);
      crown2.position.y = 5.4;
      crown2.castShadow = true;
      tree.add(crown2);
      scene.add(tree);
    }
  }

  // Load real GLB supply crates (airdrops) across map landmarks
  const lootItems = [];
  loadGlbModel("./models/supply_crate.glb").then((crate) => {
    [[2, -2], [-22, -28], [26, -24], [32, 12], [-28, 22]].forEach(([x, z]) => {
      const c = crate.clone(true);
      c.position.set(x, sampleTerrainHeight(x, z), z);
      c.scale.set(1.25, 1.25, 1.25);
      scene.add(c);
    });
  });

  // Load real GLB loot cases for ammo/shield pickups
  const lootCoords = [
    [4, 2], [-6, -4], [9, -6], [-4, 10], [16, -2],
    [-12, -32], [22, -32], [36, 8], [-32, 12], [0, -24]
  ];
  loadGlbModel("./models/loot_case.glb").then((caseMesh) => {
    lootCoords.forEach(([x, z], idx) => {
      const y = sampleTerrainHeight(x, z);
      const item = caseMesh.clone(true);
      item.position.set(x, y + 0.15, z);
      scene.add(item);
      lootItems.push({ id: `loot_${idx}`, mesh: item, x, z, y, active: true, kind: idx % 2 === 0 ? "AMMO" : "MED" });
    });
  });

  // Shrinking tactical safe zone dome
  const zoneWall = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 140, 48, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false
    })
  );
  zoneWall.position.y = 45;
  scene.add(zoneWall);

  const zoneRing = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.015, 6, 64),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.7 })
  );
  zoneRing.rotation.x = Math.PI / 2;
  zoneRing.position.y = 1.5;
  scene.add(zoneRing);

  // Training range targets (EXPLICITLY labeled as training targets in solo training mode, NEVER fake multiplayer players!)
  const targets = [];
  if (isTraining) {
    const targetSpots = [
      [0, -14], [-6, -22], [7, -21], [-18, -3], [22, 0], [12, 18], [-15, 16], [2, -32]
    ];
    targetSpots.forEach(([tx, tz], i) => {
      const t = createTrainingTarget(`alvo_${i + 1}`, tx, sampleTerrainHeight(tx, tz), tz);
      scene.add(t.group);
      targets.push(t);
    });
  }

  return { scene, colliders, lootItems, targets, zoneWall, zoneRing, water };
}
