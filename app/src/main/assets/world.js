import * as THREE from "./three/three.module.min.js";
import { loadGlbModel, loadClampedGlbModel, loadMedkitTemplate, loadGlooWallTemplate } from "./entities.js";
import { createPhysicsWorld } from "./physics.js";
import { buildWeaponMesh, applySkinToWeaponGroup } from "./weapons.js";
import {
  makeHelipadDeckTexture,
  makeConcreteBuildingTexture,
  makeCorrugatedContainerTexture,
  makeTerrainDetailTexture,
  makeRoadTexture,
  makeOceanWaveTexture,
  makeGlowSpriteTexture,
  makeWoodBarkTexture,
  makeStuccoVillaTexture,
  makeTerracottaRoofTexture,
  makeIndustrialWarehouseTexture,
  makeFortressBrickTexture,
  makeWoodPlankTexture,
  makeRacingCurbTexture,
} from "./textures.js";

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function sampleTerrainHeight(x, z) {
  const dist = Math.hypot(x, z);
  // Crisp 340m tropical Battle Royale island: flat playable land to 148m, golden beach taper 148-176m
  const islandMask = THREE.MathUtils.clamp(1.0 - (dist - 148) / 28, 0, 1);
  const smoothMask = islandMask * islandMask * (3 - 2 * islandMask);

  // Organized district distances (zero overlaps, crisp spacing!)
  const centerDist = Math.hypot(x, z);            // Base Solaris (0, 0)
  const millDist   = Math.hypot(x, z + 86);       // Solstice Mill (0, -86)
  const arenaDist  = Math.hypot(x + 86, z - 20);  // Arena Solaris (-86, 20)
  const villaDist  = Math.hypot(x - 72, z + 46);  // Mirante Villa (72, -46)
  const apexDist   = Math.hypot(x - 72, z - 42);  // Porto Apex (72, 42)
  const pierDist   = Math.hypot(x, z - 82);       // Píer Sul (0, 82)

  // Gentle rolling coastal hills between compounds
  const hills =
    Math.sin(x * 0.028) * Math.cos(z * 0.026) * 3.1 +
    Math.sin((x + z) * 0.017) * 2.4 +
    Math.cos(x * 0.06 - z * 0.05) * 0.7;

  let h = -3.8 + smoothMask * (4.7 + hills);

  // Smooth flat plateaus so every building, wall, container & stair sits 100% flush!
  const centerFlat = 1.0 - smoothstep(24, 38, centerDist);
  const millFlat   = 1.0 - smoothstep(32, 46, millDist);
  const arenaFlat  = 1.0 - smoothstep(34, 48, arenaDist);
  const villaFlat  = 1.0 - smoothstep(24, 36, villaDist);
  const apexFlat   = 1.0 - smoothstep(24, 36, apexDist);
  const pierFlat   = 1.0 - smoothstep(16, 26, pierDist);

  h = THREE.MathUtils.lerp(h, 0.90, centerFlat);
  h = THREE.MathUtils.lerp(h, 1.35, millFlat);
  h = THREE.MathUtils.lerp(h, 1.25, arenaFlat);
  h = THREE.MathUtils.lerp(h, 1.40, villaFlat);
  h = THREE.MathUtils.lerp(h, 1.10, apexFlat);
  h = THREE.MathUtils.lerp(h, 0.85, pierFlat);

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
        vec3 col = mix(bottomColor, midColor, smoothstep(-0.08, 0.22, h));
        col = mix(col, topColor, smoothstep(0.20, 0.82, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(430, 28, 18), mat);
}

export function buildLobbyScene(isSoftwareGl = false) {
  const scene = new THREE.Scene();
  // Warm golden-hour tropical island fortress artwork directly behind the 3D character!
  const bgLoader = new THREE.TextureLoader();
  bgLoader.load("./img_lobby_bg.jpg", (tex) => {
    if (typeof THREE.SRGBColorSpace !== "undefined") {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    scene.background = tex;
  });
  scene.background = new THREE.Color(0x132645);

  // Match sunset-gold key + cool coastal cyan rim lighting to img_lobby_bg.jpg!
  const hemi = new THREE.HemisphereLight(0xbde4ff, 0x452d1d, 1.3);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffd28e, 2.85);
  keyLight.position.set(-10, 12, 8);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(512, 512);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 35;
  keyLight.shadow.camera.left = -8;
  keyLight.shadow.camera.right = 8;
  keyLight.shadow.camera.top = 8;
  keyLight.shadow.camera.bottom = -8;
  scene.add(keyLight);

  const frontFill = new THREE.DirectionalLight(0xdbeafe, 1.65);
  frontFill.position.set(6, 7, 11);
  scene.add(frontFill);

  const rimBlue = new THREE.DirectionalLight(0x38bdf8, 2.0);
  rimBlue.position.set(8, 5, -6);
  scene.add(rimBlue);

  const rimGold = new THREE.PointLight(0xffb703, 3.8, 22);
  rimGold.position.set(-5.0, 2.8, -2.0);
  scene.add(rimGold);

  // Sleek compact character pedestal floating cleanly over the sunset helipad perspective
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 1.72, 0.22, 48),
    new THREE.MeshStandardMaterial({ color: 0x0f1c30, roughness: 0.22, metalness: 0.85, transparent: true, opacity: 0.92 })
  );
  pedestal.position.y = 0.11;
  pedestal.receiveShadow = true;
  scene.add(pedestal);

  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.70, 0.048, 10, 56),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.y = 0.22;
  scene.add(outerRing);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.26, 0.032, 8, 56),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = 0.23;
  scene.add(innerRing);

  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(3.4, 0.035, 8, 56, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.24 })
  );
  arch.position.set(0, 0.12, -3.6);
  scene.add(arch);

  // Clean subtle props flanking the pedestal so the stunning sunset background artwork shines unobstructed
  loadGlbModel("./models/beacon_tower.glb").then((pylon) => {
    [[-2.25, -1.75], [2.45, -1.75]].forEach(([px, pz]) => {
      const p = pylon.clone(true);
      p.position.set(px, 0.0, pz);
      p.scale.set(1.05, 1.05, 1.05);
      scene.add(p);
    });
  });

  loadGlbModel("./models/supply_crate.glb").then((crate) => {
    [[-2.65, -2.25, 0.45], [2.85, -2.25, -0.45]].forEach(([cx, cz, ry]) => {
      const c = crate.clone(true);
      c.position.set(cx, 0.0, cz);
      c.scale.set(0.84, 0.84, 0.84);
      c.rotation.y = ry;
      scene.add(c);
    });
  });

  // Showcase trophy pedestal cleanly positioned right-rear without overlapping crates or background fortress
  const chiselShowcase = new THREE.Group();
  chiselShowcase.name = "chisel_dream_showcase";
  chiselShowcase.position.set(1.88, 0.02, -1.32);
  scene.add(chiselShowcase);

  const chiselPed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.62, 0.16, 32),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.82 })
  );
  chiselPed.position.y = 0.08;
  chiselShowcase.add(chiselPed);

  const chiselRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.022, 8, 36),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  chiselRing.rotation.x = Math.PI / 2;
  chiselRing.position.y = 0.17;
  chiselShowcase.add(chiselRing);

  const chiselTurntable = new THREE.Group();
  chiselTurntable.position.y = 0.17;
  chiselShowcase.add(chiselTurntable);

  loadClampedGlbModel("./models/chisel_dream.glb", {
    maxTexDim: isSoftwareGl ? 256 : 512,
    castShadow: !isSoftwareGl,
    receiveShadow: true,
    frustumCulled: false,
    doubleSide: true,
    cacheKey: "chisel_dream_lobby_" + (isSoftwareGl ? "sw" : "hw"),
  }).then((raw) => {
    if (!raw || raw.children.length === 0) return;
    raw.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(raw);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = Number.isFinite(size.y) && size.y > 0.05 ? 1.25 / size.y : (maxDim > 0.05 ? 1.25 / maxDim : 1.0);
    raw.scale.setScalar(scale);
    raw.updateMatrixWorld(true);
    const sb = new THREE.Box3().setFromObject(raw);
    const sc = new THREE.Vector3();
    sb.getCenter(sc);
    raw.position.set(-sc.x, Number.isFinite(sb.min.y) ? -sb.min.y : 0, -sc.z);
    chiselTurntable.add(raw);
  });

  // Floating weapon showcase group (visible when Arsenal tab active)
  const weaponShowcase = new THREE.Group();
  weaponShowcase.position.set(0, 1.42, 0);
  weaponShowcase.visible = false;
  scene.add(weaponShowcase);

  let currentShowcaseWeaponId = "";
  let currentShowcaseSkinId = "";
  function setShowcaseWeapon(weaponId = "ar_valkyrie", skinId = "skin_default") {
    const wId = weaponId || "ar_valkyrie";
    const sId = skinId || "skin_default";
    if (wId === currentShowcaseWeaponId && weaponShowcase.children.length > 0) {
      if (sId !== currentShowcaseSkinId) {
        currentShowcaseSkinId = sId;
        applySkinToWeaponGroup(weaponShowcase.children[0], sId);
      }
      return;
    }
    currentShowcaseWeaponId = wId;
    currentShowcaseSkinId = sId;
    while (weaponShowcase.children.length > 0) {
      weaponShowcase.remove(weaponShowcase.children[0]);
    }
    const built = buildWeaponMesh(wId, sId);
    const scale = wId === "dmr_solaris" ? 2.15 : (wId === "smg_pulse" ? 2.85 : 2.5);
    built.group.scale.setScalar(scale);
    built.group.rotation.y = Math.PI * 0.5;
    built.group.updateMatrixWorld(true);
    const wb = new THREE.Box3().setFromObject(built.group);
    const wc = new THREE.Vector3();
    wb.getCenter(wc);
    built.group.position.set(-wc.x, -wc.y, -wc.z);
    weaponShowcase.add(built.group);
  }
  setShowcaseWeapon("ar_valkyrie", "skin_default");

  // Warm floating golden embers matching sunset island atmosphere
  const moteCount = 90;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 14;
    motePositions[i * 3 + 1] = Math.random() * 5.2;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 10 - 1.5;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({ color: 0xfde047, size: 0.085, transparent: true, opacity: 0.72 })
  );
  scene.add(motes);

  return {
    scene, outerRing, innerRing, arch, motes, weaponShowcase, setShowcaseWeapon, pedestal,
    chiselShowcase, chiselTurntable, chiselRing,
    lobbyPlane: null, radarDish: null, lobbyOceanTex: null, lighthouseBeam: null, towerStrobe: null, lobbyClouds: null,
  };
}

export function buildMatchScene(isTraining = false, isSoftwareGl = false) {
  const scene = new THREE.Scene();
  const physics = createPhysicsWorld(sampleTerrainHeight);
  scene.background = new THREE.Color(0x52a8e8);
  scene.fog = new THREE.FogExp2(0x9dd1f0, 0.0022);
  scene.add(createSkyDome(0x0c4a8c, 0x4ca9e6, 0xfad7a0));

  // Crisp golden afternoon sun orb + soft atmospheric bloom
  const matchSunOrb = new THREE.Mesh(
    new THREE.CircleGeometry(24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfffbeb, fog: false })
  );
  matchSunOrb.position.set(220, 175, -260);
  matchSunOrb.lookAt(0, 0, 0);
  scene.add(matchSunOrb);

  const matchSunHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeGlowSpriteTexture("rgba(255,255,230,0.9)", "rgba(255,212,115,0.32)"),
      transparent: true,
      depthWrite: false,
      fog: false,
    })
  );
  matchSunHalo.scale.set(145, 145, 1);
  matchSunHalo.position.set(216, 172, -264);
  scene.add(matchSunHalo);

  // Rich sunlit tropical Battle Royale lighting
  const hemi = new THREE.HemisphereLight(0xcbeeff, 0x485e36, 1.15);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4d6, 2.35);
  sun.position.set(140, 195, 95);
  sun.castShadow = true;
  sun.shadow.mapSize.set(isSoftwareGl ? 512 : 1024, isSoftwareGl ? 512 : 1024);
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 440;
  const d = 160;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  scene.add(sun);

  // 390m terrain mesh (340m playable land + golden beach + seabed) with crisp vertex biomes
  const size = 390;
  const segs = isSoftwareGl ? 72 : 92;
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
    const inBase = Math.hypot(x, z) < 22;
    const inMill = Math.hypot(x, z + 86) < 28;
    const inApex = Math.hypot(x - 72, z - 42) < 22;
    if (y < -0.35) {
      col.setHex(0xcab07a); // wet sand
    } else if (y < 0.72) {
      col.setHex(0xf3dba5); // sunlit tropical beach
    } else if (inBase || inMill || inApex) {
      col.setHex(0x6b7785); // clean concrete compound pad
    } else if (y > 5.4) {
      col.setHex(0x7c8691); // rocky ridge
    } else {
      const patch = Math.sin(x * 0.08) * Math.cos(z * 0.08);
      col.setHex(patch > 0.16 ? 0x3f7d34 : 0x5aa340); // lush tropical grass
    }
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  terrainGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      map: makeTerrainDetailTexture(),
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.04,
    })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);
  physics.setTerrainMesh(terrain);

  // Double-lane asphalt highway network draped cleanly on the terrain (+Y normals, DoubleSide)
  const roadTex = makeRoadTexture();
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.82,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const roadSegments = [];
  function addRoadStrip(x1, z1, x2, z2, width = 6.2) {
    roadSegments.push([x1, z1, x2, z2, width]);
    const len = Math.hypot(x2 - x1, z2 - z1);
    const segsLen = Math.max(6, Math.ceil(len / 4.5));
    const geo = new THREE.PlaneGeometry(width, len, 2, segsLen);
    const mx = (x1 + x2) / 2;
    const mz = (z1 + z2) / 2;
    const angle = Math.atan2(x2 - x1, z2 - z1);
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const rPos = geo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const lx = rPos.getX(i);
      const ly = rPos.getY(i);
      const wx = mx + lx * cosA + ly * sinA;
      const wz = mz - lx * sinA + ly * cosA;
      rPos.setXYZ(i, wx, sampleTerrainHeight(wx, wz) + 0.10, wz);
    }
    if (geo.index) {
      const idx = geo.index.array;
      for (let i = 0; i < idx.length; i += 3) {
        const tmp = idx[i + 1];
        idx[i + 1] = idx[i + 2];
        idx[i + 2] = tmp;
      }
      geo.index.needsUpdate = true;
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, roadMat);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  function isOnRoad(x, z, pad = 3.2) {
    for (let i = 0; i < roadSegments.length; i++) {
      const [x1, z1, x2, z2, w] = roadSegments[i];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const lenSq = dx * dx + dz * dz || 1;
      const t = THREE.MathUtils.clamp(((x - x1) * dx + (z - z1) * dz) / lenSq, 0, 1);
      const px = x1 + t * dx;
      const pz = z1 + t * dz;
      if (Math.hypot(x - px, z - pz) < w * 0.5 + pad) return true;
    }
    return false;
  }

  // Clean connected roads linking all 6 bug-free original districts!
  addRoadStrip(0, -10, 0, -64, 6.4);       // North Highway: Base Solaris -> Solstice Mill
  addRoadStrip(12, 6, 62, 36, 6.2);        // SE Highway: Base Solaris -> Porto Apex
  addRoadStrip(14, -10, 58, -36, 6.2);     // NE Highway: Base Solaris -> Mirante Villa
  addRoadStrip(0, 12, 0, 74, 6.2);         // South Highway: Base Solaris -> Píer Sul
  addRoadStrip(-14, 4, -56, 16, 6.4);      // West Highway: Base Solaris -> Arena Solaris
  addRoadStrip(72, -26, 72, 24, 5.8);      // East Loop: Mirante Villa <-> Porto Apex
  addRoadStrip(26, -78, 56, -54, 5.6);     // NE Bypass: Solstice Mill <-> Mirante Villa

  // Animated turquoise ocean surrounding the island
  const matchOceanTex = makeOceanWaveTexture();
  matchOceanTex.repeat.set(24, 24);
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(1200, 1200),
    new THREE.MeshStandardMaterial({
      map: matchOceanTex,
      color: 0x0ea5e9,
      roughness: 0.16,
      metalness: 0.48,
      transparent: true,
      opacity: 0.86,
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.52;
  scene.add(water);

  // White coastal sea-foam ring hugging the shoreline
  const foamRing = new THREE.Mesh(
    new THREE.TorusGeometry(156, 2.0, 6, 88),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.52, depthWrite: false })
  );
  foamRing.rotation.x = Math.PI / 2;
  foamRing.position.y = -0.44;
  scene.add(foamRing);

  // ---- Cohesive High-Craft PBR Architectural Material Library ----
  const colliders = [];
  const glooWalls = [];
  const concreteMat = new THREE.MeshStandardMaterial({ map: makeConcreteBuildingTexture(), roughness: 0.72, metalness: 0.14 });
  const roofDarkMat = new THREE.MeshStandardMaterial({ color: 0x263447, roughness: 0.55, metalness: 0.38 });
  const stuccoMat = new THREE.MeshStandardMaterial({ map: makeStuccoVillaTexture(), roughness: 0.82, metalness: 0.05 });
  const terracottaMat = new THREE.MeshStandardMaterial({ map: makeTerracottaRoofTexture(), roughness: 0.78, metalness: 0.08 });
  const whAmberMat = new THREE.MeshStandardMaterial({ map: makeIndustrialWarehouseTexture("#3f4c5e", "#f59e0b", "#1e293b"), roughness: 0.52, metalness: 0.42 });
  const whCyanMat = new THREE.MeshStandardMaterial({ map: makeIndustrialWarehouseTexture("#36495c", "#0ea5e9", "#0f172a"), roughness: 0.52, metalness: 0.42 });
  const brickMat = new THREE.MeshStandardMaterial({ map: makeFortressBrickTexture(), roughness: 0.88, metalness: 0.06 });
  const woodPlankMat = new THREE.MeshStandardMaterial({ map: makeWoodPlankTexture(), roughness: 0.85, metalness: 0.05 });
  const curbMat = new THREE.MeshStandardMaterial({ map: makeRacingCurbTexture(), roughness: 0.75 });
  const containerAmber = new THREE.MeshStandardMaterial({ map: makeCorrugatedContainerTexture("#d97706", "#92400e", "SOLARIS"), roughness: 0.48, metalness: 0.42 });
  const containerCyan = new THREE.MeshStandardMaterial({ map: makeCorrugatedContainerTexture("#0284c7", "#075985", "APEX-01"), roughness: 0.48, metalness: 0.42 });
  const containerCrimson = new THREE.MeshStandardMaterial({ map: makeCorrugatedContainerTexture("#b91c1c", "#7f1d1d", "CRANE-7"), roughness: 0.5, metalness: 0.4 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.38, metalness: 0.72 });
  const siloMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.36, metalness: 0.56 });
  const craneRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.5 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.86, metalness: 0.08 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92 });
  const barkTex = makeWoodBarkTexture();
  const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.92 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2a6f42, roughness: 0.8 });
  const foliageLightMat = new THREE.MeshStandardMaterial({ color: 0x3b8f54, roughness: 0.8 });
  const acUnitMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.5 });

  function addBoxObstacle(x, z, w, h, d, mat, yBase = null) {
    const gy = yBase !== null ? yBase : sampleTerrainHeight(x, z);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, gy + h / 2, z);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    scene.add(mesh);
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: gy, maxY: gy + h, minZ: z - d / 2, maxZ: z + d / 2, topY: gy + h });
    physics.addCenteredBox(x, gy, z, w, h, d, "obstacle");
    physics.addMeshCollider(mesh, { tag: "obstacle" });
    return mesh;
  }

  function addPitchedRoof(x, yBase, z, w, h, d, mat) {
    // Clean triangular prism gable roof with overhang
    const rW = w + 1.0;
    const rD = d + 1.0;
    const shape = new THREE.Shape();
    shape.moveTo(-rW / 2, 0);
    shape.lineTo(0, h);
    shape.lineTo(rW / 2, 0);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: rD, bevelEnabled: false });
    geo.translate(0, 0, -rD / 2);
    const roof = new THREE.Mesh(geo, mat);
    roof.position.set(x, yBase, z);
    roof.castShadow = !isSoftwareGl;
    roof.receiveShadow = true;
    scene.add(roof);
    physics.addMeshCollider(roof, { tag: "roof" });
  }

  function addBuilding(x, z, w, h, d, mat = concreteMat, roofM = roofDarkMat, pitched = false) {
    const gy = sampleTerrainHeight(x, z);
    addBoxObstacle(x, z, w, h, d, mat, gy);
    if (pitched) {
      addPitchedRoof(x, gy + h, z, w, 1.9, d, roofM);
    } else {
      addBoxObstacle(x, z, w + 0.8, 0.55, d + 0.8, roofM, gy + h);
      const ac = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 1.1), acUnitMat);
      ac.position.set(x - w * 0.2, gy + h + 0.95, z);
      scene.add(ac);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.0, 6), steelMat);
      ant.position.set(x + w * 0.28, gy + h + 2.0, z - d * 0.2);
      scene.add(ant);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      bulb.position.set(x + w * 0.28, gy + h + 3.55, z - d * 0.2);
      scene.add(bulb);
    }
  }

  // Solid walkable staircase from ground up to balcony/roof height
  function addWalkableStairs(x, z, yBase, totalH, dirX, dirZ, width = 2.6, steps = 8) {
    const stepH = totalH / steps;
    const stepLen = 0.68;
    for (let i = 0; i < steps; i++) {
      const hCur = stepH * (i + 1);
      const dist = stepLen * (i + 0.5);
      const sx = x + dirX * dist;
      const sz = z + dirZ * dist;
      const w = Math.abs(dirZ) > 0.5 ? width : stepLen + 0.08;
      const dp = Math.abs(dirX) > 0.5 ? width : stepLen + 0.08;
      addBoxObstacle(sx, sz, w, hCur, dp, brickMat, yBase);
    }
  }

  // =========================================================================
  // DISTRICT 1: BASE SOLARIS — Central Tactical Helipad Hub (0, 0)
  // =========================================================================
  const helipad = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 7.6, 0.16, 40),
    new THREE.MeshStandardMaterial({ map: makeHelipadDeckTexture(), roughness: 0.62, metalness: 0.25 })
  );
  helipad.position.set(0, sampleTerrainHeight(0, 0) + 0.06, 0);
  helipad.receiveShadow = true;
  scene.add(helipad);

  addBuilding(-14.5, -13, 10.2, 5.2, 7.2, whAmberMat, roofDarkMat, true);
  addBuilding(15.5, -13.5, 9.2, 5.6, 8.6, concreteMat, roofDarkMat, false);
  addBoxObstacle(-11.5, 14.5, 6.2, 2.8, 2.5, containerAmber);
  addBoxObstacle(11.5, 14.5, 6.2, 2.8, 2.5, containerCyan);
  addBoxObstacle(-17.5, 2.5, 2.5, 2.8, 6.0, containerCrimson);
  addBoxObstacle(17.5, -1.5, 2.5, 2.8, 6.0, containerAmber);

  // =========================================================================
  // DISTRICT 2: SOLSTICE MILL (North: 0, -86) — Original Industrial Complex
  // =========================================================================
  const millX = 0;
  const millZ = -86;
  const millY = sampleTerrainHeight(millX, millZ);

  // Concrete factory courtyard slab (sits cleanly 0.08m above plateau — zero Z-fighting!)
  const millPad = new THREE.Mesh(new THREE.BoxGeometry(50, 0.18, 42), padMat);
  millPad.position.set(millX, millY + 0.05, millZ);
  millPad.receiveShadow = true;
  scene.add(millPad);

  // Two large pitched-roof steel warehouses framing the courtyard
  addBuilding(-13, -91, 14.5, 7.0, 12.0, whAmberMat, roofDarkMat, true);
  addBuilding(13, -91, 14.5, 7.0, 12.0, whCyanMat, roofDarkMat, true);

  // Iconic twin cylindrical industrial silos + overhead steel catwalk bridge
  [[-6.5, -104], [6.5, -104]].forEach(([sx, sz]) => {
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 13.5, 20), siloMat);
    silo.position.set(sx, millY + 6.75, sz);
    silo.castShadow = !isSoftwareGl;
    silo.receiveShadow = true;
    scene.add(silo);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.8, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), steelMat);
    dome.position.set(sx, millY + 13.5, sz);
    scene.add(dome);
    physics.addCenteredBox(sx, millY, sz, 6.8, 13.8, 6.8, "silo");
  });
  addBoxObstacle(0, -104, 12.0, 0.45, 2.2, steelMat, millY + 11.4);

  // Mill courtyard cover containers & low perimeter walls
  addBoxObstacle(0, -76, 6.6, 2.8, 2.6, containerAmber, millY + 0.1);
  addBoxObstacle(-14, -74, 6.2, 2.8, 2.5, containerCrimson, millY + 0.1);
  addBoxObstacle(14, -74, 6.2, 2.8, 2.5, containerCyan, millY + 0.1);
  addBoxObstacle(-24, -86, 1.2, 2.0, 34, brickMat, millY);
  addBoxObstacle(24, -86, 1.2, 2.0, 34, brickMat, millY);

  // =========================================================================
  // DISTRICT 3: ARENA SOLARIS / SPEEDWAY (West: -86, 20) — Original Track Arena
  // =========================================================================
  const arenaX = -86;
  const arenaZ = 20;
  const arenaY = sampleTerrainHeight(arenaX, arenaZ);

  // Clean asphalt speedway apron
  const arenaPad = new THREE.Mesh(new THREE.BoxGeometry(58, 0.18, 52), padMat);
  arenaPad.position.set(arenaX, arenaY + 0.05, arenaZ);
  arenaPad.receiveShadow = true;
  scene.add(arenaPad);

  // Red/white racing curbs framing the track lanes
  addBoxObstacle(arenaX, arenaZ - 24, 54, 0.25, 1.0, curbMat, arenaY + 0.14);
  addBoxObstacle(arenaX, arenaZ + 24, 54, 0.25, 1.0, curbMat, arenaY + 0.14);

  // Checkered start/finish steel gantry arch over the arena center!
  const gantryY = arenaY + 0.14;
  addBoxObstacle(arenaX - 10, arenaZ - 6, 1.4, 7.6, 1.4, steelMat, gantryY);
  addBoxObstacle(arenaX - 10, arenaZ + 6, 1.4, 7.6, 1.4, steelMat, gantryY);
  addBoxObstacle(arenaX - 10, arenaZ, 1.6, 1.6, 13.8, containerCrimson, gantryY + 7.2);

  // Covered pit-lane garages on North edge
  addBuilding(arenaX + 10, arenaZ - 16, 12.0, 4.6, 7.2, whCyanMat, roofDarkMat, false);
  addBuilding(arenaX - 12, arenaZ - 16, 12.0, 4.6, 7.2, whAmberMat, roofDarkMat, false);

  // Elevated spectator grandstand on South edge with sloped roof
  addBoxObstacle(arenaX, arenaZ + 17, 24.0, 1.4, 8.5, brickMat, gantryY);
  addBoxObstacle(arenaX, arenaZ + 19, 24.0, 1.6, 5.2, brickMat, gantryY + 1.4);
  addBoxObstacle(arenaX, arenaZ + 20.5, 24.0, 1.8, 2.8, concreteMat, gantryY + 3.0);
  addBoxObstacle(arenaX, arenaZ + 17.5, 25.0, 0.45, 9.5, roofDarkMat, gantryY + 6.8);
  addBoxObstacle(arenaX - 11.4, arenaZ + 13.5, 0.6, 6.8, 0.6, steelMat, gantryY);
  addBoxObstacle(arenaX + 11.4, arenaZ + 13.5, 0.6, 6.8, 0.6, steelMat, gantryY);

  // Mid-track tactical cover containers
  addBoxObstacle(arenaX + 12, arenaZ + 2, 3.0, 2.8, 7.0, containerAmber, gantryY);
  addBoxObstacle(arenaX - 2, arenaZ + 4, 6.4, 2.8, 2.8, containerCyan, gantryY);

  // =========================================================================
  // DISTRICT 4: MIRANTE VILLA (NE: 72, -46) — 2-Story Mediterranean Villa
  // =========================================================================
  const villaX = 72;
  const villaZ = -46;
  const villaY = sampleTerrainHeight(villaX, villaZ);

  // Main 2-story sunlit cream stucco villa + terracotta barrel-tile roof
  addBuilding(villaX, villaZ, 16.5, 6.6, 11.5, stuccoMat, terracottaMat, true);
  // Side wing & balcony terrace deck
  addBuilding(villaX - 11.5, villaZ + 1.5, 6.5, 3.8, 8.5, stuccoMat, roofDarkMat, false);
  // Walkable exterior staircase right up onto the side terrace roof!
  addWalkableStairs(villaX - 11.5, villaZ + 6.0, villaY, 4.35, 0, 1, 2.6, 7);

  // Cozy courtyard low garden wall with open entrances
  addBoxObstacle(villaX + 2, villaZ + 11.5, 14.0, 1.4, 0.9, brickMat, villaY);
  addBoxObstacle(villaX + 12.5, villaZ + 2, 0.9, 1.4, 15.0, brickMat, villaY);
  addBuilding(villaX + 9.5, villaZ - 14.5, 7.2, 4.2, 6.0, stuccoMat, terracottaMat, true);

  // =========================================================================
  // DISTRICT 5: PORTO APEX (SE: 72, 42) — Coastal Shipping Yard & Gantry Crane
  // =========================================================================
  const apexX = 72;
  const apexZ = 42;
  const apexY = sampleTerrainHeight(apexX, apexZ);

  const apexPad = new THREE.Mesh(new THREE.BoxGeometry(42, 0.18, 38), padMat);
  apexPad.position.set(apexX, apexY + 0.05, apexZ);
  apexPad.receiveShadow = true;
  scene.add(apexPad);

  // Towering red industrial gantry crane silhouette
  const cY = apexY + 0.14;
  addBoxObstacle(apexX - 8, apexZ - 10, 1.2, 13.0, 1.2, craneRedMat, cY);
  addBoxObstacle(apexX + 8, apexZ - 10, 1.2, 13.0, 1.2, craneRedMat, cY);
  addBoxObstacle(apexX, apexZ - 10, 22.0, 1.5, 2.0, craneRedMat, cY + 12.8);
  addBoxObstacle(apexX, apexZ - 10, 2.4, 1.8, 2.4, roofDarkMat, cY + 11.2);

  // Layered container maze + harbor office
  addBuilding(84, 34, 8.6, 5.2, 7.2, concreteMat, roofDarkMat, false);
  addBoxObstacle(62, 34, 3.0, 2.8, 7.2, containerAmber, cY);
  addBoxObstacle(72, 48, 7.2, 2.8, 2.8, containerCyan, cY);
  addBoxObstacle(72, 48, 7.2, 2.8, 2.8, containerCrimson, cY + 2.8); // double-stacked!
  addBoxObstacle(83, 48, 3.0, 2.8, 7.2, containerAmber, cY);
  addBoxObstacle(64, 46, 3.0, 2.8, 6.4, containerCyan, cY);

  // =========================================================================
  // DISTRICT 6: PÍER SUL (South: 0, 82) — Wooden Coastal Pier & Beacon Tower
  // =========================================================================
  const pierX = 0;
  const pierZ = 82;
  const pierY = sampleTerrainHeight(pierX, pierZ);

  // Warm weathered-wood boardwalk deck extending out to the south shoreline
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.35, 30.0), woodPlankMat);
  pierDeck.position.set(pierX, pierY + 0.14, pierZ + 8.0);
  pierDeck.receiveShadow = true;
  scene.add(pierDeck);
  physics.addCenteredBox(pierX, pierY, pierZ + 8.0, 11.0, 0.32, 30.0, "pier_deck");

  addBuilding(-11, 78, 7.8, 4.4, 6.0, stuccoMat, terracottaMat, true);
  addBoxObstacle(11, 78, 6.2, 2.8, 2.6, containerCyan);

  loadGlbModel("./models/beacon_tower.glb").then((tower) => {
    const tMesh = tower.clone(true);
    tMesh.position.set(0, pierY + 0.32, pierZ + 20.5);
    tMesh.scale.set(3.4, 3.4, 3.4);
    scene.add(tMesh);
    physics.addCenteredBox(0, pierY, pierZ + 20.5, 2.4, 6.0, 2.4, "beacon_tower");
  });

  function isBlockedForFoliage(x, z) {
    if (Math.hypot(x, z) < 26) return true;
    if (Math.hypot(x - millX, z - millZ) < 34) return true;
    if (Math.hypot(x - arenaX, z - arenaZ) < 36) return true;
    if (Math.hypot(x - villaX, z - villaZ) < 24) return true;
    if (Math.hypot(x - apexX, z - apexZ) < 25) return true;
    if (Math.hypot(x - pierX, z - pierZ) < 18) return true;
    if (isOnRoad(x, z, 3.4)) return true;
    return false;
  }

  // Lush Tropical Island Forest (84 pine trees & boulders, zero overlaps with roads/districts!)
  const pineCount = isSoftwareGl ? 62 : 84;
  for (let i = 0; i < pineCount; i++) {
    const angle = (i * 2.39996) % (Math.PI * 2);
    const radius = 28 + ((i * 2.1) % 116);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = sampleTerrainHeight(x, z);
    if (y < 0.72) continue;
    if (isBlockedForFoliage(x, z)) continue;

    if (i % 4 === 0) {
      const rockR = 1.5 + (i % 3) * 0.5;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rockR, 0), rockMat);
      rock.position.set(x, y + rockR * 0.45, z);
      rock.castShadow = !isSoftwareGl;
      rock.receiveShadow = true;
      scene.add(rock);
      colliders.push({ minX: x - rockR * 0.8, maxX: x + rockR * 0.8, minY: y, maxY: y + rockR * 1.2, minZ: z - rockR * 0.8, maxZ: z + rockR * 0.8, topY: y + rockR * 1.2 });
      physics.addCenteredBox(x, y, z, rockR * 1.6, rockR * 1.2, rockR * 1.6, "rock");
      physics.addMeshCollider(rock, { tag: "rock" });
    } else {
      const scaleH = 0.92 + (i % 4) * 0.14;
      const tree = new THREE.Group();
      tree.position.set(x, y, z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.36, 3.1 * scaleH, 7), trunkMat);
      trunk.position.y = 1.55 * scaleH;
      trunk.castShadow = !isSoftwareGl;
      tree.add(trunk);
      const crown1 = new THREE.Mesh(new THREE.ConeGeometry(2.3 * scaleH, 4.0 * scaleH, 8), foliageMat);
      crown1.position.y = 4.1 * scaleH;
      crown1.castShadow = !isSoftwareGl;
      tree.add(crown1);
      const crown2 = new THREE.Mesh(new THREE.ConeGeometry(1.55 * scaleH, 2.9 * scaleH, 8), foliageLightMat);
      crown2.position.y = 5.9 * scaleH;
      crown2.castShadow = !isSoftwareGl;
      tree.add(crown2);
      scene.add(tree);
      physics.addCenteredBox(x, y, z, 0.82, 3.6 * scaleH, 0.82, "tree_trunk");
      physics.addMeshCollider(trunk, { tag: "tree_trunk", exactFloor: false });
    }
  }

  // Supply crates across all 6 districts WITH solid physics boxes
  const lootItems = [];
  loadGlbModel("./models/supply_crate.glb").then((crate) => {
    [
      [6, -3], [-8, -19], [16, 8],          // Base Solaris
      [-8, -72], [8, -72],                  // Solstice Mill courtyard
      [-64, 14], [-80, 12],                 // Arena Solaris
      [58, -42],                            // Mirante Villa courtyard
      [68, 40], [79, 42],                   // Porto Apex
      [-3, 74],                             // Píer Sul
    ].forEach(([x, z]) => {
      const cy = sampleTerrainHeight(x, z);
      const c = crate.clone(true);
      c.position.set(x, cy, z);
      c.scale.set(1.65, 1.65, 1.65);
      scene.add(c);
      physics.addCenteredBox(x, cy, z, 1.55, 1.25, 1.55, "supply_crate");
      physics.registerGlbCompound(c, "supply_crate", { addPropBoxes: false });
    });
  });

  // Ground loot pickups across every district (AMMO+GELO = loot_case.glb, MED = medkit_2.glb)
  const lootCoords = [
    [5, 4], [-6, -5], [9, -6], [-6, 11],       // Base Solaris
    [-5, -62], [5, -62], [0, -82], [0, -96],   // Solstice Mill
    [-68, 22], [-86, 20], [-96, 8],            // Arena Solaris
    [60, -34], [72, -32], [84, -36],           // Mirante Villa
    [66, 36], [76, 52], [82, 42],              // Porto Apex
    [-3, 66], [4, 78], [32, -20],              // Píer Sul + crossroads
  ];
  const haloMatBase = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.58, side: THREE.DoubleSide });
  Promise.all([
    loadGlbModel("./models/loot_case.glb"),
    loadMedkitTemplate(isSoftwareGl),
  ]).then(([caseMesh, medMesh]) => {
    lootCoords.forEach(([x, z], idx) => {
      const isAmmo = idx % 2 === 0;
      const y = sampleTerrainHeight(x, z);
      const wrap = new THREE.Group();
      if (isAmmo) {
        const item = caseMesh.clone(true);
        item.scale.set(1.85, 1.85, 1.85);
        wrap.add(item);
      } else if (medMesh) {
        const item = medMesh.clone(true);
        item.position.y = 0.36;
        wrap.add(item);
      } else {
        const fallback = caseMesh.clone(true);
        fallback.scale.set(1.65, 1.65, 1.65);
        wrap.add(fallback);
      }
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.72, 0.96, 24),
        haloMatBase.clone()
      );
      halo.material.color.setHex(isAmmo ? 0xfacc15 : 0x10b981);
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.08;
      wrap.add(halo);
      wrap.position.set(x, y + 0.16, z);
      scene.add(wrap);
      lootItems.push({ id: `loot_${idx}`, mesh: wrap, x, z, y, active: true, kind: isAmmo ? "AMMO" : "MED" });
    });
  });

  // Shrinking tactical safe zone dome
  const zoneWall = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 175, 64, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
  );
  zoneWall.position.y = 60;
  scene.add(zoneWall);

  const zoneRing = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.015, 6, 80),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85 })
  );
  zoneRing.rotation.x = Math.PI / 2;
  zoneRing.position.y = 1.6;
  scene.add(zoneRing);

  // Drifting sunlit clouds
  const clouds = [];
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 });
  for (let i = 0; i < 16; i++) {
    const cGroup = new THREE.Group();
    const puffs = 2 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(5.0 + Math.random() * 3.0, 8, 6), cloudMat);
      m.scale.set(1.7, 0.5, 1.2);
      m.position.set(p * 5.5 - 3.5, (p % 2) * 1.0, (Math.random() - 0.5) * 3.0);
      cGroup.add(m);
    }
    cGroup.position.set((Math.random() - 0.5) * 360, 96 + Math.random() * 28, (Math.random() - 0.5) * 360);
    scene.add(cGroup);
    clouds.push({ group: cGroup, speed: 1.7 + Math.random() * 1.9 });
  }

  // Golden parachute Airdrop crate over open crossroads between Base Solaris, Mill & Villa
  const airdropGroup = new THREE.Group();
  const dropBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 2.1, 2.3),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.45 })
  );
  dropBox.castShadow = true;
  airdropGroup.add(dropBox);
  const dropStripe = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.48, 2.4),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.55 })
  );
  airdropGroup.add(dropStripe);
  const dropChute = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, side: THREE.DoubleSide, roughness: 0.45 })
  );
  dropChute.position.y = 3.5;
  dropChute.scale.set(1.3, 0.65, 1.0);
  airdropGroup.add(dropChute);
  const dropBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.85, 95, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })
  );
  dropBeacon.position.y = 48;
  airdropGroup.add(dropBeacon);

  const dropX = 24;
  const dropZ = -38;
  const dropGroundY = sampleTerrainHeight(dropX, dropZ) + 1.0;
  airdropGroup.position.set(dropX, 88, dropZ);
  scene.add(airdropGroup);

  const airdrop = {
    group: airdropGroup,
    chute: dropChute,
    beacon: dropBeacon,
    x: dropX,
    z: dropZ,
    y: 88,
    groundY: dropGroundY,
    landed: false,
    looted: false,
  };

  // Extra low cover bushes scattered between compounds (never inside roads or buildings!)
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x3b8a54, roughness: 0.88 });
  for (let i = 0; i < 42; i++) {
    const angle = (i * 1.97) % (Math.PI * 2);
    const radius = 26 + ((i * 4.4) % 120);
    const bx = Math.cos(angle) * radius;
    const bz = Math.sin(angle) * radius;
    const by = sampleTerrainHeight(bx, bz);
    if (by < 0.72) continue;
    if (isBlockedForFoliage(bx, bz)) continue;
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0 + (i % 2) * 0.3, 0), bushMat);
    bush.position.set(bx, by + 0.45, bz);
    bush.scale.set(1.35, 0.78, 1.25);
    scene.add(bush);
  }

  // Coastal swaying palm trees lining the golden beach perimeter
  const palms = [];
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x2e8555, roughness: 0.78, side: THREE.DoubleSide });
  for (let i = 0; i < 30; i++) {
    const ang = (i / 30) * Math.PI * 2 + 0.08;
    const r = 138 + (i % 3) * 9;
    const px = Math.cos(ang) * r;
    const pz = Math.sin(ang) * r;
    const py = sampleTerrainHeight(px, pz);
    if (py < -0.1) continue;
    const pGroup = new THREE.Group();
    pGroup.position.set(px, py, pz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 5.2, 7), trunkMat);
    trunk.position.y = 2.6;
    trunk.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.16;
    pGroup.add(trunk);
    const crown = new THREE.Group();
    crown.position.set((i % 2 === 0 ? -0.4 : 0.4), 5.0, 0);
    for (let f = 0; f < 6; f++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.48, 2.9, 4), palmLeafMat);
      frond.rotation.z = Math.PI * 0.4;
      frond.rotation.y = (f / 6) * Math.PI * 2;
      frond.position.set(Math.cos((f / 6) * Math.PI * 2) * 1.05, 0.12, Math.sin((f / 6) * Math.PI * 2) * 1.05);
      crown.add(frond);
    }
    pGroup.add(crown);
    scene.add(pGroup);
    palms.push({ crown, phase: i * 0.7 });
    physics.addCenteredBox(px, py, pz, 0.7, 4.6, 0.7, "palm_trunk");
  }

  // Circling seagulls above the island
  const birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide });
  for (let i = 0; i < 8; i++) {
    const bGroup = new THREE.Group();
    const lw = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.26), birdMat);
    lw.position.x = -0.48;
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.26), birdMat);
    rw.position.x = 0.48;
    lw.rotation.x = Math.PI / 2;
    rw.rotation.x = Math.PI / 2;
    bGroup.add(lw, rw);
    scene.add(bGroup);
    birds.push({
      group: bGroup, lw, rw,
      radius: 38 + i * 12,
      height: 46 + (i % 3) * 9,
      speed: 0.19 + (i % 4) * 0.04,
      phase: i * 1.1,
    });
  }

  // ---- TACTICAL PROPS: Explosive Red Fuel Barrels, Jersey Barriers, Sandbags & Floodlights ----
  const explosiveBarrels = [];
  const barrelRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.52 });
  const barrelStripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.25, emissive: 0xca8a04, emissiveIntensity: 0.14 });
  const barrelRimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.36, metalness: 0.8 });
  const concreteBarrierMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.86, metalness: 0.08 });
  const hazardYellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55, metalness: 0.15 });
  const sandbagMat = new THREE.MeshStandardMaterial({ color: 0xb89f72, roughness: 0.94, metalness: 0.04 });
  const sandbagAltMat = new THREE.MeshStandardMaterial({ color: 0xa38b61, roughness: 0.95, metalness: 0.04 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.75 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });

  const barrelBodyGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.18, 14);
  const barrelRimGeo = new THREE.TorusGeometry(0.425, 0.035, 6, 14);
  const barrelStripeGeo = new THREE.CylinderGeometry(0.432, 0.432, 0.2, 14);
  const barrelCapGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.06, 8);
  const barrelHitGeo = new THREE.CylinderGeometry(0.48, 0.48, 1.28, 10);
  const barrelHitMat = new THREE.MeshBasicMaterial({ visible: false });

  function addExplosiveBarrel(x, z) {
    const gy = sampleTerrainHeight(x, z);
    const idx = explosiveBarrels.length;
    const g = new THREE.Group();
    g.position.set(x, gy, z);
    const body = new THREE.Mesh(barrelBodyGeo, barrelRedMat);
    body.position.y = 0.59;
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = true;
    g.add(body);
    const stripe = new THREE.Mesh(barrelStripeGeo, barrelStripeMat);
    stripe.position.y = 0.62;
    g.add(stripe);
    [0.12, 0.42, 0.82, 1.14].forEach((ry) => {
      const rim = new THREE.Mesh(barrelRimGeo, barrelRimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = ry;
      g.add(rim);
    });
    const cap = new THREE.Mesh(barrelCapGeo, barrelRimMat);
    cap.position.set(0.18, 1.2, 0.08);
    g.add(cap);
    const hitMesh = new THREE.Mesh(barrelHitGeo, barrelHitMat);
    hitMesh.position.set(x, gy + 0.64, z);
    hitMesh.userData = { barrelIndex: idx };
    scene.add(hitMesh);
    scene.add(g);
    const boxRef = physics.addCenteredBox(x, gy, z, 0.88, 1.22, 0.88, "explosive_barrel");
    colliders.push(boxRef);
    explosiveBarrels.push({ id: `barrel_${idx}`, mesh: g, hitMesh, boxRef, x, y: gy, z, hp: 40, exploded: false });
  }

  function addJerseyBarrier(x, z, rotY = 0) {
    const gy = sampleTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, gy, z);
    g.rotation.y = rotY;
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.34, 0.84), concreteBarrierMat);
    base.position.y = 0.17;
    base.castShadow = !isSoftwareGl;
    base.receiveShadow = true;
    g.add(base);
    const mid = new THREE.Mesh(new THREE.BoxGeometry(3.36, 0.48, 0.56), concreteBarrierMat);
    mid.position.y = 0.58;
    mid.castShadow = !isSoftwareGl;
    mid.receiveShadow = true;
    g.add(mid);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.34, 0.34), concreteBarrierMat);
    cap.position.y = 0.99;
    cap.castShadow = !isSoftwareGl;
    cap.receiveShadow = true;
    g.add(cap);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.12, 0.37), hazardYellowMat);
    strip.position.y = 1.01;
    g.add(strip);
    scene.add(g);
    g.updateMatrixWorld(true);
    [base, mid, cap].forEach((part) => physics.addMeshCollider(part, { tag: "jersey_barrier" }));
    const wb = new THREE.Box3().setFromObject(g);
    physics.addBox(wb.min.x, wb.max.x, wb.min.y, wb.max.y, wb.min.z, wb.max.z, "jersey_barrier");
  }

  function addSandbagWall(x, z, rotY = 0) {
    const gy = sampleTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, gy, z);
    g.rotation.y = rotY;
    const bagGeo = new THREE.BoxGeometry(0.76, 0.28, 0.42);
    for (let row = 0; row < 3; row++) {
      const count = 4 - (row === 2 ? 1 : 0);
      const offsetX = row === 1 ? 0.18 : 0;
      for (let colIdx = 0; colIdx < count; colIdx++) {
        const bag = new THREE.Mesh(bagGeo, (row + colIdx) % 2 === 0 ? sandbagMat : sandbagAltMat);
        bag.position.set((colIdx - (count - 1) / 2) * 0.72 + offsetX * (colIdx % 2 === 0 ? 1 : -1), 0.14 + row * 0.26, (row % 2) * 0.04);
        bag.rotation.y = ((colIdx + row) % 2 === 0 ? 0.06 : -0.06);
        bag.receiveShadow = true;
        g.add(bag);
      }
    }
    scene.add(g);
    g.updateMatrixWorld(true);
    const wb = new THREE.Box3().setFromObject(g);
    const hitBlock = new THREE.Mesh(
      new THREE.BoxGeometry(wb.max.x - wb.min.x, wb.max.y - wb.min.y, wb.max.z - wb.min.z),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBlock.position.set((wb.min.x + wb.max.x) / 2, (wb.min.y + wb.max.y) / 2, (wb.min.z + wb.max.z) / 2);
    scene.add(hitBlock);
    physics.addMeshCollider(hitBlock, { tag: "sandbag_wall" });
    physics.addBox(wb.min.x, wb.max.x, wb.min.y, wb.max.y, wb.min.z, wb.max.z, "sandbag_wall");
  }

  function addFloodlight(x, z, rotY = 0) {
    const gy = sampleTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, gy, z);
    g.rotation.y = rotY;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.45, 8), concreteBarrierMat);
    base.position.y = 0.22;
    g.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.8, 8), poleMat);
    pole.position.y = 3.5;
    g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 1.35), poleMat);
    arm.position.set(0, 6.82, 0.55);
    g.add(arm);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 0.48), poleMat);
    head.position.set(0, 6.78, 1.15);
    head.rotation.x = 0.45;
    g.add(head);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 0.08), lampGlowMat);
    bulb.position.set(0, 6.68, 1.33);
    bulb.rotation.x = 0.45;
    g.add(bulb);
    scene.add(g);
    physics.addCenteredBox(x, gy, z, 0.5, 6.8, 0.5, "floodlight_pole");
  }

  // 16 Explosive Red Fuel Barrels positioned cleanly across compounds
  [
    [-8.5, -7.2], [-7.5, -6.8],
    [9.8, -7.4], [10.4, 9.2],
    [-14.2, 8.6], [13.5, 5.2],
    [-5.5, -70.0], [5.5, -70.0],
    [-6.0, -86.0], [6.0, -86.0],
    [-70.0, 22.0], [-92.0, 14.0],
    [60.0, -38.0], [68.0, 44.0],
    [79.0, 46.0], [3.5, 76.0],
  ].forEach(([bx, bz]) => addExplosiveBarrel(bx, bz));

  // 12 Concrete Jersey Barriers along checkpoints
  [
    [-5.6, -20.0, 0], [5.6, -20.0, 0],
    [-5.6, -54.0, 0.1], [5.6, -54.0, -0.1],
    [-26.0, 10.5, -0.3], [-44.0, 14.5, 0.25],
    [28.0, 18.0, 0.55], [46.0, 29.0, 0.55],
    [30.0, -22.0, -0.55], [46.0, -31.0, -0.55],
    [-5.5, 42.0, 0], [5.5, 42.0, 0],
  ].forEach(([jx, jz, ry]) => addJerseyBarrier(jx, jz, ry));

  // 10 Sandbag Bunkers framing tactical lanes
  [
    [-7.2, 4.5, -0.5], [7.8, 3.8, 0.5],
    [11.2, -3.2, 1.1], [-12.0, -18.5, 0.25],
    [-9.5, -79.0, 0.2], [9.5, -79.0, -0.2],
    [-76.0, 28.0, -0.3], [59.0, -40.0, -0.4],
    [63.0, 39.0, 0.9], [4.5, 70.0, -0.15],
  ].forEach(([sx, sz, ry]) => addSandbagWall(sx, sz, ry));

  // 6 Tactical Floodlights framing Base Solaris & Porto Apex
  [
    [-16.5, 16.5, Math.PI * 0.75],
    [16.5, 16.5, -Math.PI * 0.75],
    [-20.5, -16.5, Math.PI * 0.25],
    [21.5, -17.5, -Math.PI * 0.25],
    [58.0, 32.0, 0.6],
    [86.0, 52.0, -2.4],
  ].forEach(([lx, lz, ry]) => addFloodlight(lx, lz, ry));

  // Breakable crystalline icy-cyan Gloo Wall registration (now rotated 180° properly!)
  const glooHitGeo = new THREE.BoxGeometry(3.75, 2.3, 0.75);
  const glooHitMat = new THREE.MeshBasicMaterial({ visible: false });

  function registerWorldGlooWall(wall, gx, gy, gz, ry) {
    wall.position.set(gx, gy, gz);
    wall.rotation.y = ry;
    scene.add(wall);
    wall.updateMatrixWorld(true);
    const wb = new THREE.Box3().setFromObject(wall);
    const boxRef = physics.addBox(wb.min.x, wb.max.x, wb.min.y, wb.max.y, wb.min.z, wb.max.z, "gloo_wall");
    const compoundRef = physics.registerGlbCompound(wall, "gloo_wall", { doubleSideWalls: true, addPropBoxes: false });
    const idx = glooWalls.length;
    const hitMesh = new THREE.Mesh(glooHitGeo, glooHitMat);
    hitMesh.position.set(gx, gy + 1.15, gz);
    hitMesh.rotation.y = ry;
    hitMesh.userData = { glooIndex: idx };
    scene.add(hitMesh);
    const mats = [];
    wall.traverse((c) => {
      if (c.isMesh && c.material && c.material.transparent) {
        c.material = c.material.clone();
        mats.push(c.material);
      }
    });
    const entry = {
      id: `gloo_${idx}`,
      mesh: wall,
      hitMesh,
      boxRef,
      compoundRef,
      mats,
      x: gx,
      y: gy,
      z: gz,
      hp: 220,
      maxHp: 220,
      destroyed: false,
    };
    glooWalls.push(entry);
    return entry;
  }

  // Place 2 properly oriented showcase Gloo Walls facing outward from Base Solaris plaza
  loadGlooWallTemplate(isSoftwareGl).then((glooTpl) => {
    if (!glooTpl) return;
    [
      [-3.8, 7.6, Math.PI],     // curved outer shield faces south (outward from helipad!)
      [7.4, -7.8, -0.58],       // curved outer shield faces NE (toward Villa approach!)
    ].forEach(([gx, gz, ry]) => {
      registerWorldGlooWall(glooTpl.clone(true), gx, sampleTerrainHeight(gx, gz), gz, ry);
    });
  });

  const targets = [];

  return {
    scene, physics, colliders, lootItems, explosiveBarrels, glooWalls, registerWorldGlooWall,
    targets, zoneWall, zoneRing, water, matchOceanTex, foamRing, clouds, airdrop, palms, birds,
  };
}
