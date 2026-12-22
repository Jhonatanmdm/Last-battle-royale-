import * as THREE from "./three/three.module.min.js";
import { GLTFLoader } from "./three/GLTFLoader.js";
import { buildWeaponMesh, applySkinToWeaponGroup } from "./weapons.js";
import { makeGlooWallTexture } from "./textures.js";

const gltfLoader = new GLTFLoader();
const modelCache = new Map();

function reportGlbError(msg) {
  console.error(msg);
  if (typeof window !== "undefined" && typeof window.LBR_REPORT_ERROR === "function") {
    window.LBR_REPORT_ERROR(msg);
  }
}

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
            child.frustumCulled = false;
          }
        });
        resolve(gltf.scene);
      },
      undefined,
      (err) => {
        reportGlbError(`Falha ao carregar ${path}: ${(err && err.message) || err}`);
        resolve(new THREE.Group());
      }
    );
  });
  modelCache.set(path, p);
  return p.then((scene) => scene.clone(true));
}

const TEXTURE_SLOTS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "emissiveMap",
  "aoMap",
  "specularIntensityMap",
  "specularColorMap",
  "bumpMap",
  "alphaMap",
];

function clampTextureInPlace(tex, maxDim, seenImages) {
  if (!tex || !tex.image) return;
  try {
    const img = tex.image;
    if (seenImages.has(img)) {
      tex.image = seenImages.get(img);
      tex.needsUpdate = true;
      return;
    }
    const w = img.width || img.naturalWidth || 0;
    const h = img.height || img.naturalHeight || 0;
    if (w <= maxDim && h <= maxDim) {
      seenImages.set(img, img);
      return;
    }
    const scale = maxDim / Math.max(w, h);
    const nw = Math.max(1, Math.round(w * scale));
    const nh = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = nw;
    canvas.height = nh;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, nw, nh);
    seenImages.set(img, canvas);
    tex.image = canvas;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    if (typeof ImageBitmap !== "undefined" && img instanceof ImageBitmap && typeof img.close === "function") {
      try { img.close(); } catch (_) {}
    }
  } catch (_) {}
}

function cloneSkinnedRoot(source) {
  const clone = source.clone(true);
  const srcToClone = new Map();

  function mapNodes(srcNode, cloneNode) {
    srcToClone.set(srcNode, cloneNode);
    for (let i = 0; i < srcNode.children.length; i++) {
      if (cloneNode.children[i]) {
        mapNodes(srcNode.children[i], cloneNode.children[i]);
      }
    }
  }
  mapNodes(source, clone);

  srcToClone.forEach((clonedNode, srcNode) => {
    if (srcNode.isSkinnedMesh && srcNode.skeleton) {
      const remappedBones = srcNode.skeleton.bones.map((bone) => srcToClone.get(bone) || bone);
      const inverses = srcNode.skeleton.boneInverses.map((inv) => inv.clone());
      clonedNode.bind(new THREE.Skeleton(remappedBones, inverses), srcNode.bindMatrix.clone());
      clonedNode.frustumCulled = false;
    }
  });
  return clone;
}

export function loadClampedGlbModel(path, opts = {}) {
  const {
    maxTexDim = 512,
    castShadow = false,
    receiveShadow = true,
    frustumCulled = true,
    doubleSide = false,
    disableLights = true,
    cacheKey = `${path}@${maxTexDim}`,
  } = opts;
  if (modelCache.has(cacheKey)) {
    return modelCache.get(cacheKey).then((scene) => scene.clone(true));
  }
  const p = new Promise((resolve) => {
    gltfLoader.load(
      path,
      (gltf) => {
        try {
          const seenImages = new Map();
          gltf.scene.traverse((child) => {
            if (child.isLight && disableLights) {
              child.intensity = 0;
              child.visible = false;
              return;
            }
            if (!child.isMesh) return;
            child.castShadow = castShadow;
            child.receiveShadow = receiveShadow;
            child.frustumCulled = frustumCulled;
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach((mat) => {
              if (!mat) return;
              TEXTURE_SLOTS.forEach((slot) => {
                if (mat[slot]) clampTextureInPlace(mat[slot], maxTexDim, seenImages);
              });
              if (doubleSide) mat.side = THREE.DoubleSide;
              mat.needsUpdate = true;
            });
          });
          resolve(gltf.scene);
        } catch (err) {
          reportGlbError(`Erro ao preparar ${path}: ${(err && err.message) || err}`);
          resolve(new THREE.Group());
        }
      },
      undefined,
      (err) => {
        reportGlbError(`Falha ao carregar ${path}: ${(err && err.message) || err}`);
        resolve(new THREE.Group());
      }
    );
  });
  modelCache.set(cacheKey, p);
  return p.then((scene) => scene.clone(true));
}

let backpackPromise = null;
export function loadBackpackTemplate(isSoftwareGl = false) {
  if (backpackPromise) return backpackPromise.then((g) => (g ? g.clone(true) : null));
  const maxTexDim = isSoftwareGl ? 256 : 512;
  backpackPromise = new Promise((resolve) => {
    loadClampedGlbModel("./models/mochila_militar.glb", {
      maxTexDim,
      castShadow: !isSoftwareGl,
      receiveShadow: true,
      frustumCulled: false,
      doubleSide: true,
      disableLights: true,
      cacheKey: "mochila_raw_" + maxTexDim,
    }).then((raw) => {
      if (!raw || raw.children.length === 0) {
        resolve(null);
        return;
      }
      try {
        raw.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(raw);
        const size = new THREE.Vector3();
        box.getSize(size);
        const targetH = 0.46;
        const scale = Number.isFinite(size.y) && size.y > 0.01 ? targetH / size.y : 1.0;
        raw.scale.setScalar(scale);
        raw.updateMatrixWorld(true);
        const sb = new THREE.Box3().setFromObject(raw);
        const sc = new THREE.Vector3();
        sb.getCenter(sc);
        // Center horizontally & vertically, align front face toward z=0 so it hugs the character's back
        raw.position.set(-sc.x, -sc.y, -sc.z);
        const holder = new THREE.Group();
        holder.name = "mochila_militar_normalized";
        holder.add(raw);
        resolve(holder);
      } catch (err) {
        reportGlbError("Erro ao preparar mochila_militar.glb: " + ((err && err.message) || err));
        resolve(null);
      }
    });
  });
  return backpackPromise.then((g) => (g ? g.clone(true) : null));
}

let chimpanskiPromise = null;
let chimpanskiLoaded = false;
let chimpanskiData = null; // { wrapper, mixer, action }
const chimpanskiOwners = new Set();
let activeChimpanskiRig = null;

export function loadChimpanskiTemplate(isSoftwareGl = false) {
  if (chimpanskiPromise) return chimpanskiPromise;
  const maxTexDim = isSoftwareGl ? 512 : 1024;
  chimpanskiPromise = new Promise((resolve) => {
    gltfLoader.load(
      "./models/j.b_chimpanski.glb",
      (gltf) => {
        try {
          const seenImages = new Map();
          const raw = gltf.scene;
          raw.traverse((child) => {
            if (!child.isMesh) return;
            child.castShadow = !isSoftwareGl;
            child.receiveShadow = true;
            child.frustumCulled = false;
            if (child.geometry && !child.geometry.boundingBox) {
              try { child.geometry.computeBoundingBox(); } catch (_) {}
            }
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach((mat) => {
              if (!mat) return;
              TEXTURE_SLOTS.forEach((slot) => {
                if (mat[slot]) clampTextureInPlace(mat[slot], maxTexDim, seenImages);
              });
              if (typeof mat.envMapIntensity === "number") {
                mat.envMapIntensity = isSoftwareGl ? 0.65 : 1.2;
              }
              mat.side = THREE.DoubleSide;
              mat.needsUpdate = true;
            });
          });

          raw.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(raw);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          const targetHeight = 1.76;
          let scale = 1.0;
          if (Number.isFinite(size.y) && size.y > 0.05 && size.y < 10000) {
            scale = targetHeight / size.y;
          } else {
            scale = 0.0115; // Safe fallback for 100x Sketchfab FBX scale
          }
          raw.scale.setScalar(scale);
          raw.updateMatrixWorld(true);

          const scaledBox = new THREE.Box3().setFromObject(raw);
          const scaledCenter = new THREE.Vector3();
          scaledBox.getCenter(scaledCenter);
          if (Number.isFinite(scaledBox.min.y)) {
            raw.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
          }

          const wrapper = new THREE.Group();
          wrapper.name = "chimpanski_wrapper";
          wrapper.add(raw);

          // Enable built-in mixamo animation clip if present
          let mixer = null;
          let action = null;
          if (gltf.animations && gltf.animations.length > 0) {
            mixer = new THREE.AnimationMixer(raw);
            action = mixer.clipAction(gltf.animations[0]);
            action.play();
          }

          chimpanskiLoaded = true;
          chimpanskiData = { wrapper, mixer, action };
          resolve(chimpanskiData);
        } catch (err) {
          reportGlbError("Erro ao preparar j.b_chimpanski.glb: " + ((err && err.message) || err));
          chimpanskiPromise = null;
          resolve(null);
        }
      },
      undefined,
      (err) => {
        reportGlbError("Erro ao carregar j.b_chimpanski.glb: " + ((err && err.message) || err));
        chimpanskiPromise = null;
        resolve(null);
      }
    );
  });
  return chimpanskiPromise;
}

// ---- New GitHub Free Fire GLB Templates (Clamped textures + exact grounding) ----
function createNormalizedGlbLoader(path, opts = {}) {
  let promise = null;
  return function load(isSoftwareGl = false) {
    if (promise) return promise.then((g) => (g ? g.clone(true) : null));
    const maxTexDim = isSoftwareGl ? (opts.swTexDim || 256) : (opts.hwTexDim || 512);
    promise = loadClampedGlbModel(path, {
      maxTexDim,
      castShadow: !isSoftwareGl && !!opts.castShadow,
      receiveShadow: true,
      frustumCulled: opts.frustumCulled !== false,
      doubleSide: opts.doubleSide !== false,
      disableLights: true,
      cacheKey: `${path}_norm_${maxTexDim}`,
    }).then((raw) => {
      if (!raw || raw.children.length === 0) return null;
      try {
        raw.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(raw);
        const size = new THREE.Vector3();
        box.getSize(size);
        let scale = 1.0;
        if (opts.targetHeight && Number.isFinite(size.y) && size.y > 0.01) {
          scale = opts.targetHeight / size.y;
        } else if (opts.targetWidth && Number.isFinite(size.x) && size.x > 0.01) {
          scale = opts.targetWidth / Math.max(size.x, size.z);
        } else if (opts.maxSpan) {
          const maxDim = Math.max(size.x, size.y, size.z);
          if (Number.isFinite(maxDim) && maxDim > 0.01) scale = opts.maxSpan / maxDim;
        }
        raw.scale.setScalar(scale);
        raw.updateMatrixWorld(true);
        const sb = new THREE.Box3().setFromObject(raw);
        const sc = new THREE.Vector3();
        sb.getCenter(sc);
        const yOff = opts.centerY ? -sc.y : (Number.isFinite(sb.min.y) ? -sb.min.y : 0);
        raw.position.set(-sc.x, yOff, -sc.z);
        const holder = new THREE.Group();
        holder.name = opts.name || "glb_normalized";
        holder.add(raw);
        return holder;
      } catch (err) {
        reportGlbError(`Erro ao normalizar ${path}: ${(err && err.message) || err}`);
        return null;
      }
    });
    return promise.then((g) => (g ? g.clone(true) : null));
  };
}

export const loadBonebruiserTemplate = createNormalizedGlbLoader(
  "./models/bonebruiser_scorch_bundle_free_fire.glb",
  { targetHeight: 1.76, swTexDim: 256, hwTexDim: 512, castShadow: true, frustumCulled: false, doubleSide: true, name: "bonebruiser_normalized" }
);

export const loadDefiersAnthemTemplate = createNormalizedGlbLoader(
  "./models/defiers_anthem_bundle__free_fire.glb",
  { targetHeight: 1.76, swTexDim: 256, hwTexDim: 512, castShadow: true, frustumCulled: false, doubleSide: true, name: "defiers_anthem_normalized" }
);

export const loadLootBoxTemplate = createNormalizedGlbLoader(
  "./models/free_fire_loot_box_3d_model.glb",
  { maxSpan: 0.92, swTexDim: 256, hwTexDim: 512, castShadow: false, doubleSide: true, name: "ff_loot_box_normalized" }
);

export const loadMedkitTemplate = createNormalizedGlbLoader(
  "./models/medkit_2.glb",
  { maxSpan: 0.62, centerY: true, swTexDim: 256, hwTexDim: 512, castShadow: false, doubleSide: true, name: "medkit_normalized" }
);

const _baseGlooWallLoader = createNormalizedGlbLoader(
  "./models/gloo_wall_free_fire.glb",
  { targetWidth: 3.7, swTexDim: 256, hwTexDim: 512, castShadow: true, doubleSide: true, name: "gloo_wall_normalized" }
);

let _glooIceTex = null;
function getGlooIceTexture() {
  if (!_glooIceTex) _glooIceTex = makeGlooWallTexture();
  return _glooIceTex;
}

export function createGlooIceMaterial() {
  const tex = getGlooIceTexture();
  return new THREE.MeshStandardMaterial({
    map: tex,
    color: 0xe6f9ff,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.48,
    roughness: 0.14,
    metalness: 0.24,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });
}

export function loadGlooWallTemplate(isSoftwareGl = false) {
  return _baseGlooWallLoader(isSoftwareGl).then((tpl) => {
    if (!tpl) return null;
    const holder = new THREE.Group();
    holder.name = "gloo_wall_holder";
    // Scale vertically so the curved shield comfortably covers a 1.76m character head-to-toe (~2.25m tall)
    const rawBox = new THREE.Box3().setFromObject(tpl);
    const rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);
    if (Number.isFinite(rawSize.y) && rawSize.y > 0.1 && rawSize.y < 2.15) {
      tpl.scale.y *= 2.25 / rawSize.y;
    }
    // Rotate 180° around Y: gloo_wall_free_fire.glb convex front bulges toward +Z natively,
    // while player forward aim (-sin yaw, -cos yaw) faces -Z. Flipping ensures the shield faces the enemy
    // and the side wings curve back around the player for authentic Free Fire cover!
    tpl.rotation.y = Math.PI;
    tpl.updateMatrixWorld(true);
    const groundedBox = new THREE.Box3().setFromObject(tpl);
    const gCenter = new THREE.Vector3();
    groundedBox.getCenter(gCenter);
    tpl.position.set(-gCenter.x, Number.isFinite(groundedBox.min.y) ? -groundedBox.min.y : 0, -gCenter.z);

    const iceMat = createGlooIceMaterial();
    tpl.traverse((child) => {
      if (child.isMesh) {
        child.material = iceMat;
        child.castShadow = !isSoftwareGl;
        child.receiveShadow = true;
      }
    });
    holder.add(tpl);

    // Subtle curved frost glow tracing the base arc of the shield (never sticks out straight!)
    const frostArc = new THREE.Mesh(
      new THREE.TorusGeometry(2.05, 0.055, 6, 20, Math.PI * 0.62),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72 })
    );
    frostArc.rotation.x = Math.PI / 2;
    frostArc.rotation.z = Math.PI * 1.19;
    frostArc.position.set(0, 0.05, 1.32);
    holder.add(frostArc);
    return holder;
  });
}

export const CHARACTER_PALETTES = {
  chimpanski:     { primary: 0x262936, accent: 0xfacc15, armor: 0x3b4254, visor: 0x38bdf8, skin: 0xd4a373 },
  kaelen:         { primary: 0x1e293b, accent: 0x22d3ee, armor: 0x334155, visor: 0x38bdf8, skin: 0xd4a373 },
  bonebruiser:    { primary: 0x2b1414, accent: 0xf97316, armor: 0x451a1a, visor: 0xef4444, skin: 0xd4a373 },
  defiers_anthem: { primary: 0x1e1b4b, accent: 0xa855f7, armor: 0x312e81, visor: 0x22d3ee, skin: 0xd4a373 },
};

export const SKIN_COLORS = {
  skin_default: 0x475569,
  skin_solar_amber: 0xf59e0b,
  skin_cyber_cyan: 0x22d3ee,
  skin_crimson_apex: 0xef4444,
};

function applyWeaponSkinToMesh(weaponMesh, skinId) {
  applySkinToWeaponGroup(weaponMesh, skinId);
}

function normalizeCharId(raw) {
  if (raw === "kaelen") return "kaelen";
  if (raw === "bonebruiser") return "bonebruiser";
  if (raw === "defiers_anthem") return "defiers_anthem";
  return "chimpanski";
}

export function createOperatorRig(charId = "chimpanski", skinId = "skin_default", isSoftwareGl = false, useRealBackpack = true) {
  let currentCharId = normalizeCharId(charId);
  const pal = CHARACTER_PALETTES[currentCharId];
  const root = new THREE.Group();

  // ---- Custom GLB Group (J.B. Chimpanski) ----
  const customGroup = new THREE.Group();
  customGroup.name = "chimpanski_group";
  root.add(customGroup);

  // Subtle holographic loading beacon shown only while the 3D GLB initializes
  const loadingRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.025, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.75 })
  );
  loadingRing.rotation.x = Math.PI / 2;
  loadingRing.position.y = 0.9;
  customGroup.add(loadingRing);

  // Unified torso pivot keeps J.B. Chimpanski, mochila_militar.glb & tactical_rifle.glb 100% locked together!
  const customTorsoPivot = new THREE.Group();
  customTorsoPivot.name = "chimpanski_torso_pivot";
  customGroup.add(customTorsoPivot);

  const customWeaponMount = new THREE.Group();
  customWeaponMount.position.set(0.28, 0.98, 0.34);
  customWeaponMount.visible = false;
  customTorsoPivot.add(customWeaponMount);

  // Real 3D Military Backpack mount attached to the same leaning torso (zero clipping/drift!)
  const customPackMount = new THREE.Group();
  customPackMount.name = "custom_backpack_mount";
  customPackMount.position.set(0, 1.14, -0.20);
  customTorsoPivot.add(customPackMount);

  const customMuzzle = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.95 })
  );
  customMuzzle.position.set(0, 0.04, 0.85);
  customMuzzle.visible = false;
  customWeaponMount.add(customMuzzle);

  let customModel = null;
  let customWeaponModel = null;
  let currentWeaponId = "ar_valkyrie";

  function claimChimpanski() {
    if (!chimpanskiData) return;
    customGroup.remove(loadingRing);
    if (chimpanskiData.wrapper.parent && chimpanskiData.wrapper.parent !== customTorsoPivot) {
      chimpanskiData.wrapper.parent.remove(chimpanskiData.wrapper);
    }
    customTorsoPivot.add(chimpanskiData.wrapper);
    customModel = chimpanskiData.wrapper;
    customModel.position.set(0, 0, 0);
    customModel.rotation.set(0, 0, 0);
    customModel.scale.set(1, 1, 1);
    activeChimpanskiRig = rig;
  }

  loadChimpanskiTemplate(isSoftwareGl).then((data) => {
    if (!data) return;
    customGroup.remove(loadingRing);
    // Attach directly to the active player rig (avoids corrupting 193-bone SkinnedMesh by premature cloning)
    if (activeChimpanskiRig === null || activeChimpanskiRig === rig || currentCharId === "chimpanski") {
      claimChimpanski();
    }
  });

  // ---- Static-GLB Free Fire Bundle Rig Helper (Bonebruiser Scorch & Defier's Anthem) ----
  function createBundleSlot(name, accentHex, loaderFn) {
    const group = new THREE.Group();
    group.name = `${name}_group`;
    group.visible = false;
    root.add(group);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.025, 8, 28),
      new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.78 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.9;
    group.add(ring);

    const torsoPivot = new THREE.Group();
    torsoPivot.name = `${name}_torso_pivot`;
    group.add(torsoPivot);

    const weaponMountSlot = new THREE.Group();
    weaponMountSlot.position.set(0.28, 0.98, 0.34);
    weaponMountSlot.visible = false;
    torsoPivot.add(weaponMountSlot);

    const packMountSlot = new THREE.Group();
    packMountSlot.position.set(0, 1.14, -0.20);
    torsoPivot.add(packMountSlot);

    const muzzleSlot = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.95 })
    );
    muzzleSlot.position.set(0, 0.04, 0.85);
    muzzleSlot.visible = false;
    weaponMountSlot.add(muzzleSlot);

    const slot = {
      group,
      ring,
      torsoPivot,
      weaponMount: weaponMountSlot,
      packMount: packMountSlot,
      muzzle: muzzleSlot,
      weaponModel: null,
      loaded: false,
      loading: false,
      ensureLoaded() {
        if (slot.loaded || slot.loading) return;
        slot.loading = true;
        loaderFn(isSoftwareGl).then((mesh) => {
          if (!mesh) return;
          group.remove(ring);
          torsoPivot.add(mesh);
          slot.loaded = true;
        });
      },
    };
    return slot;
  }

  const boneSlot = createBundleSlot("bonebruiser", CHARACTER_PALETTES.bonebruiser.accent, loadBonebruiserTemplate);
  const defierSlot = createBundleSlot("defiers_anthem", CHARACTER_PALETTES.defiers_anthem.accent, loadDefiersAnthemTemplate);
  if (currentCharId === "bonebruiser") boneSlot.ensureLoaded();
  if (currentCharId === "defiers_anthem") defierSlot.ensureLoaded();

  // ---- Procedural Articulated Group (Kaelen — Sleek Athletic Free Fire ~1.76m Proportions) ----
  const proceduralGroup = new THREE.Group();
  proceduralGroup.name = "kaelen_group";
  proceduralGroup.scale.set(0.88, 0.89, 0.88);
  root.add(proceduralGroup);

  const kaelenPal = CHARACTER_PALETTES.kaelen;
  const primaryMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.58, metalness: 0.28 });
  const hoodieMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.68, metalness: 0.12 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.34, metalness: 0.68 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: kaelenPal.accent, roughness: 0.25, metalness: 0.45, emissive: kaelenPal.accent, emissiveIntensity: 0.42
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8, roughness: 0.1, metalness: 0.92, emissive: 0x0ea5e9, emissiveIntensity: 0.9
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: kaelenPal.skin, roughness: 0.68, metalness: 0.04 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.1 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

  // Body pivot for walk/breathing/physics animation (feet grounded flush at y = 0.00m!)
  const body = new THREE.Group();
  body.position.y = 0.92;
  proceduralGroup.add(body);

  // Tapered pelvis & tactical utility belt
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.18, 12), primaryMat);
  pelvis.scale.set(1.12, 1.0, 0.72);
  pelvis.castShadow = !isSoftwareGl;
  body.add(pelvis);

  const beltTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.055, 12), accentMat);
  beltTrim.scale.set(1.12, 1.0, 0.74);
  beltTrim.position.y = 0.05;
  body.add(beltTrim);

  // Athletic tapered hoodie torso + chest plate
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.175, 0.56, 12), hoodieMat);
  torso.scale.set(1.08, 1.0, 0.66);
  torso.position.y = 0.34;
  torso.castShadow = !isSoftwareGl;
  body.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.28), armorMat);
  vest.position.y = 0.38;
  vest.castShadow = !isSoftwareGl;
  body.add(vest);

  // Dual glowing chest straps & tactical core
  [-0.13, 0.13].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.37, 0.3), accentMat);
    strap.position.set(sx, 0.38, 0);
    body.add(strap);
  });
  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), visorMat);
  chestCore.position.set(0, 0.44, 0.16);
  body.add(chestCore);

  // Dynamic backpack pivot (sways with running, jump/fall & strafe physics!)
  const proceduralPackMount = new THREE.Group();
  proceduralPackMount.name = "procedural_backpack_mount";
  proceduralPackMount.position.set(0, 0.38, -0.2);
  body.add(proceduralPackMount);

  // Fallback sleek angled backpack with live comms antenna (replaced visually when mochila_militar.glb loads)
  const fallbackPack = new THREE.Group();
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.14), primaryMat);
  pack.castShadow = !isSoftwareGl;
  fallbackPack.add(pack);
  const packCore = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.16), accentMat);
  packCore.position.set(0, 0.01, 0);
  fallbackPack.add(packCore);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.42, 6), armorMat);
  antenna.position.set(-0.1, 0.34, 0);
  fallbackPack.add(antenna);
  const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), visorMat);
  antTip.position.set(-0.1, 0.55, 0);
  fallbackPack.add(antTip);
  proceduralPackMount.add(fallbackPack);

  // Neck + sculpted head + masked face + silver tactical hair
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.12, 10), skinMat);
  neck.position.y = 0.65;
  body.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.82;
  body.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), skinMat);
  cranium.scale.set(0.95, 1.08, 1.02);
  cranium.castShadow = !isSoftwareGl;
  head.add(cranium);

  // Lower tactical mask
  const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.118, 0.12, 12), primaryMat);
  mask.position.set(0, -0.055, 0.02);
  mask.scale.set(0.96, 1.0, 1.0);
  head.add(mask);

  // Swept silver hair crown
  const hairBase = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hairBase.position.set(0, 0.035, -0.01);
  head.add(hairBase);
  for (let i = -2; i <= 2; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.14, 5), hairMat);
    spike.position.set(i * 0.045, 0.15, 0.04 - Math.abs(i) * 0.02);
    spike.rotation.x = -0.35;
    spike.rotation.z = -i * 0.18;
    head.add(spike);
  }

  // Wrap-around glowing tactical visor
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.068, 0.08), visorMat);
  visor.position.set(0, 0.02, 0.12);
  head.add(visor);

  // Rounded shoulders + articulated upper/lower arms with elbows
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.29, 0.54, 0);
  body.add(leftArmPivot);
  const leftPad = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), armorMat);
  leftPad.scale.set(1.1, 0.85, 1.0);
  leftArmPivot.add(leftPad);
  const leftUpperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.056, 0.24, 10), hoodieMat);
  leftUpperArm.position.set(-0.01, -0.12, 0.01);
  leftUpperArm.castShadow = !isSoftwareGl;
  leftArmPivot.add(leftUpperArm);
  const leftElbowPivot = new THREE.Group();
  leftElbowPivot.position.set(-0.01, -0.23, 0.01);
  leftArmPivot.add(leftElbowPivot);
  const leftForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.048, 0.22, 10), hoodieMat);
  leftForearm.position.set(0, -0.11, 0.01);
  leftElbowPivot.add(leftForearm);
  const leftBand = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.055, 10), accentMat);
  leftBand.position.set(0, -0.14, 0.01);
  leftElbowPivot.add(leftBand);
  const leftGlove = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), primaryMat);
  leftGlove.position.set(0, -0.23, 0.02);
  leftElbowPivot.add(leftGlove);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.29, 0.54, 0);
  body.add(rightArmPivot);
  const rightPad = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), armorMat);
  rightPad.scale.set(1.1, 0.85, 1.0);
  rightArmPivot.add(rightPad);
  const rightUpperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.056, 0.24, 10), hoodieMat);
  rightUpperArm.position.set(0.01, -0.12, 0.01);
  rightUpperArm.castShadow = !isSoftwareGl;
  rightArmPivot.add(rightUpperArm);
  const rightElbowPivot = new THREE.Group();
  rightElbowPivot.position.set(0.01, -0.23, 0.01);
  rightArmPivot.add(rightElbowPivot);
  const rightForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.048, 0.22, 10), hoodieMat);
  rightForearm.position.set(0, -0.11, 0.01);
  rightElbowPivot.add(rightForearm);
  const rightBand = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.055, 10), accentMat);
  rightBand.position.set(0, -0.14, 0.01);
  rightElbowPivot.add(rightBand);
  const rightGlove = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), primaryMat);
  rightGlove.position.set(0, -0.23, 0.02);
  rightElbowPivot.add(rightGlove);

  // Weapon mount locked to right forearm/hand (populated by GLTFLoader tactical_rifle.glb)
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.01, -0.16, 0.26);
  rightElbowPivot.add(weaponMount);

  const muzzle = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.95 })
  );
  muzzle.position.set(0, 0.04, 0.85);
  muzzle.visible = false;
  weaponMount.add(muzzle);

  // Sculpted articulated legs with TRUE knee hinges, calves, knee guards & grounded sneakers
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.115, -0.05, 0);
  body.add(leftLegPivot);
  const leftThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.068, 0.39, 10), primaryMat);
  leftThigh.position.y = -0.195;
  leftThigh.castShadow = !isSoftwareGl;
  leftLegPivot.add(leftThigh);
  const leftKneePivot = new THREE.Group();
  leftKneePivot.position.set(0, -0.39, 0);
  leftLegPivot.add(leftKneePivot);
  const leftKnee = new THREE.Mesh(new THREE.SphereGeometry(0.066, 8, 8), accentMat);
  leftKnee.scale.set(1.0, 1.15, 0.6);
  leftKnee.position.set(0, 0, 0.05);
  leftKneePivot.add(leftKnee);
  const leftShin = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.054, 0.37, 10), primaryMat);
  leftShin.position.y = -0.185;
  leftShin.castShadow = !isSoftwareGl;
  leftKneePivot.add(leftShin);
  const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.12, 0.25), armorMat);
  leftBoot.position.set(0, -0.39, 0.045);
  leftBoot.castShadow = !isSoftwareGl;
  leftKneePivot.add(leftBoot);
  const leftSole = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.045, 0.27), soleMat);
  leftSole.position.set(0, -0.46, 0.045);
  leftKneePivot.add(leftSole);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.115, -0.05, 0);
  body.add(rightLegPivot);
  const rightThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.068, 0.39, 10), primaryMat);
  rightThigh.position.y = -0.195;
  rightThigh.castShadow = !isSoftwareGl;
  rightLegPivot.add(rightThigh);
  const rightKneePivot = new THREE.Group();
  rightKneePivot.position.set(0, -0.39, 0);
  rightLegPivot.add(rightKneePivot);
  const rightKnee = new THREE.Mesh(new THREE.SphereGeometry(0.066, 8, 8), accentMat);
  rightKnee.scale.set(1.0, 1.15, 0.6);
  rightKnee.position.set(0, 0, 0.05);
  rightKneePivot.add(rightKnee);
  const rightShin = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.054, 0.37, 10), primaryMat);
  rightShin.position.y = -0.185;
  rightShin.castShadow = !isSoftwareGl;
  rightKneePivot.add(rightShin);
  const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.12, 0.25), armorMat);
  rightBoot.position.set(0, -0.39, 0.045);
  rightBoot.castShadow = !isSoftwareGl;
  rightKneePivot.add(rightBoot);
  const rightSole = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.045, 0.27), soleMat);
  rightSole.position.set(0, -0.46, 0.045);
  rightKneePivot.add(rightSole);

  // Parachute canopy (shared by both J.B. Chimpanski & Kaelen)
  const chute = new THREE.Group();
  chute.position.set(0, 3.1, 0);
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(2.15, 16, 9, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshStandardMaterial({ color: pal.accent, roughness: 0.52, side: THREE.DoubleSide })
  );
  canopy.scale.set(1.28, 0.65, 0.85);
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

  // Free Fire-style secondary spring physics state
  const phys = {
    squash: 0,
    squashVel: 0,
    leanX: 0,
    leanZ: 0,
    twistY: 0,
    crouchBlend: 0,
    airBlend: 0,
    packPitch: 0,
    packPitchVel: 0,
    packRoll: 0,
    packRollVel: 0,
    packBounceY: 0,
    flinchX: 0,
    flinchZ: 0,
    chuteTiltX: 0,
    chuteTiltZ: 0,
    hitFlashTimer: 0,
    dead: false,
    deathProgress: 0,
  };

  function syncActiveVisibility() {
    const isChimp = currentCharId === "chimpanski";
    const isKaelen = currentCharId === "kaelen";
    const isBone = currentCharId === "bonebruiser";
    const isDefier = currentCharId === "defiers_anthem";
    customGroup.visible = isChimp;
    proceduralGroup.visible = isKaelen;
    boneSlot.group.visible = isBone;
    defierSlot.group.visible = isDefier;
    if (isBone) boneSlot.ensureLoaded();
    if (isDefier) defierSlot.ensureLoaded();
    rig.muzzle = isChimp ? customMuzzle : (isBone ? boneSlot.muzzle : (isDefier ? defierSlot.muzzle : muzzle));
    canopy.material.color.setHex((CHARACTER_PALETTES[currentCharId] || CHARACTER_PALETTES.chimpanski).accent);
  }

  const rig = {
    root,
    body,
    head,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    weaponMount,
    muzzle: currentCharId === "chimpanski" ? customMuzzle : muzzle,
    chute,
    materials: { primaryMat, armorMat, accentMat, visorMat, skinMat },
    weaponModel: null,
    skinId,
    isChimpanskiLoaded: () => chimpanskiLoaded,
    claimChimpanski() {
      claimChimpanski();
    },
    updateAnim(dt = 0.016) {
      if (currentCharId === "chimpanski" && chimpanskiData && chimpanskiData.mixer && activeChimpanskiRig === rig) {
        chimpanskiData.mixer.update(dt);
      }
    },
    setCharacter(nextCharId) {
      currentCharId = normalizeCharId(nextCharId);
      syncActiveVisibility();
      if (currentCharId === "chimpanski" && chimpanskiData) {
        claimChimpanski();
      }
    },
    setWeapon(nextWeaponId) {
      if (!nextWeaponId) return;
      currentWeaponId = nextWeaponId;
      equipWeaponVisual(nextWeaponId);
    },
    setWeaponSkin(nextSkinId) {
      rig.skinId = nextSkinId;
      applyWeaponSkinToMesh(rig.weaponModel, nextSkinId);
      applyWeaponSkinToMesh(customWeaponModel, nextSkinId);
      applyWeaponSkinToMesh(boneSlot.weaponModel, nextSkinId);
      applyWeaponSkinToMesh(defierSlot.weaponModel, nextSkinId);
    },
    kickJump() {
      phys.squashVel = 5.4; // snappy athletic upward stretch on takeoff
      phys.packPitchVel = 3.6; // backpack dips down with inertia on jump
    },
    kickLand(strength = 1.0) {
      const s = Math.min(1.5, Math.max(0.3, strength));
      phys.squashVel = -6.2 * s; // crisp Free Fire landing compression
      phys.packPitchVel = -4.8 * s; // backpack slaps forward/down then bounces back
    },
    kickHitFlash(impulseX = 0, impulseZ = 0) {
      phys.hitFlashTimer = 0.14;
      phys.flinchX = THREE.MathUtils.clamp(-impulseZ * 0.22 - 0.12, -0.32, 0.32);
      phys.flinchZ = THREE.MathUtils.clamp(impulseX * 0.22, -0.28, 0.28);
      if (accentMat) accentMat.emissiveIntensity = 1.85;
    },
    setDead(flag) {
      phys.dead = !!flag;
      if (!phys.dead) {
        phys.deathProgress = 0;
        root.rotation.x = 0;
        root.rotation.z = 0;
      }
    },
    poseLobby(t) {
      chute.visible = false;
      root.rotation.x = 0;
      root.rotation.z = 0;
      root.scale.set(1, 1, 1);
      customGroup.position.y = 0;
      proceduralGroup.position.y = 0;
      boneSlot.group.position.y = 0;
      defierSlot.group.position.y = 0;
      customPackMount.rotation.set(Math.sin(t * 2.0) * 0.02, 0, Math.sin(t * 1.1) * 0.015);
      proceduralPackMount.rotation.set(Math.sin(t * 2.0) * 0.02, 0, Math.sin(t * 1.1) * 0.015);
      boneSlot.packMount.rotation.set(Math.sin(t * 2.0) * 0.02, 0, Math.sin(t * 1.1) * 0.015);
      defierSlot.packMount.rotation.set(Math.sin(t * 2.0) * 0.02, 0, Math.sin(t * 1.1) * 0.015);
      if (currentCharId === "chimpanski") {
        customWeaponMount.visible = false;
        if (loadingRing.parent === customGroup) {
          loadingRing.rotation.z = t * 2.2;
          loadingRing.position.y = 0.9 + Math.sin(t * 3.0) * 0.12;
        }
        if (chimpanskiData && chimpanskiData.wrapper.parent !== customTorsoPivot) {
          claimChimpanski();
        }
        customTorsoPivot.position.set(0, Math.sin(t * 2.0) * 0.012, 0);
        customTorsoPivot.rotation.set(0, Math.sin(t * 0.8) * 0.06, 0);
        customTorsoPivot.scale.set(1, 1 + Math.sin(t * 2.0) * 0.008, 1);
        customPackMount.position.set(0, 1.14, -0.20);
        return;
      }
      if (currentCharId === "bonebruiser" || currentCharId === "defiers_anthem") {
        const activeSlot = currentCharId === "bonebruiser" ? boneSlot : defierSlot;
        activeSlot.ensureLoaded();
        activeSlot.weaponMount.visible = false;
        if (activeSlot.ring.parent === activeSlot.group) {
          activeSlot.ring.rotation.z = t * 2.2;
          activeSlot.ring.position.y = 0.9 + Math.sin(t * 3.0) * 0.12;
        }
        activeSlot.torsoPivot.position.set(0, Math.sin(t * 2.0) * 0.012, 0);
        activeSlot.torsoPivot.rotation.set(0, Math.sin(t * 0.8) * 0.06, 0);
        activeSlot.torsoPivot.scale.set(1, 1 + Math.sin(t * 2.0) * 0.008, 1);
        activeSlot.packMount.position.set(0, 1.14, -0.20);
        return;
      }
      body.position.y = 0.915 + Math.sin(t * 2.1) * 0.016;
      body.rotation.y = Math.sin(t * 0.7) * 0.065;
      body.rotation.x = 0;
      body.rotation.z = 0;
      head.rotation.y = Math.sin(t * 1.1) * 0.12;
      rightArmPivot.rotation.set(-0.78 + Math.sin(t * 1.8) * 0.03, -0.18, -0.08);
      rightElbowPivot.rotation.set(-0.32, 0.05, 0);
      leftArmPivot.rotation.set(-0.68, 0.36, 0.08);
      leftElbowPivot.rotation.set(-0.42, 0.18, 0);
      leftLegPivot.rotation.set(0.05, 0, -0.05);
      leftKneePivot.rotation.set(0.08, 0, 0);
      rightLegPivot.rotation.set(-0.06, 0, 0.05);
      rightKneePivot.rotation.set(0.08, 0, 0);
      weaponMount.position.set(0.01, -0.16, 0.24);
    },
    poseMatch(t, speed, crouching, aiming, recoil, dropping, dt = 0.016, strafe = 0, fwd = 0, yawVel = 0, vy = 0, onGround = true) {
      if (phys.dead) {
        chute.visible = false;
        phys.deathProgress = Math.min(1, phys.deathProgress + dt * 3.1);
        // Smooth gravity collapse with tiny ground bounce & ground-surface lift
        const p = phys.deathProgress;
        const eased = p < 0.78
          ? (p / 0.78) * (p / 0.78) * 1.04
          : 1.04 - Math.sin(((p - 0.78) / 0.22) * Math.PI) * 0.07;
        root.rotation.x = -Math.min(1.04, eased) * (Math.PI * 0.47);
        root.rotation.z = Math.sin(p * Math.PI * 0.5) * 0.14;
        const lift = Math.min(1, eased) * 0.22;
        customGroup.position.y = lift;
        proceduralGroup.position.y = lift;
        boneSlot.group.position.y = lift;
        defierSlot.group.position.y = lift;
        return;
      }
      customGroup.position.y = 0;
      proceduralGroup.position.y = 0;
      boneSlot.group.position.y = 0;
      defierSlot.group.position.y = 0;

      const clampedDt = Math.min(0.05, Math.max(0.001, dt));

      // Spring-damped squash/stretch physics
      const stiffness = 148;
      const damping = 15;
      const force = -stiffness * phys.squash - damping * phys.squashVel;
      phys.squashVel += force * clampedDt;
      phys.squash += phys.squashVel * clampedDt;
      const airStretch = !dropping && !onGround ? THREE.MathUtils.clamp(vy * 0.012, -0.06, 0.09) : 0;
      const sy = THREE.MathUtils.clamp(1 + phys.squash * 0.22 + airStretch, 0.74, 1.24);
      const sxz = 1 / Math.sqrt(sy);
      root.scale.set(sxz, sy, sxz);

      // Hit flash + physical flinch impulse decay
      if (phys.hitFlashTimer > 0) {
        phys.hitFlashTimer -= clampedDt;
        if (phys.hitFlashTimer <= 0) accentMat.emissiveIntensity = 0.42;
      }
      phys.flinchX = THREE.MathUtils.lerp(phys.flinchX, 0, Math.min(1, clampedDt * 11));
      phys.flinchZ = THREE.MathUtils.lerp(phys.flinchZ, 0, Math.min(1, clampedDt * 11));

      // Smooth crouch & airborne blend transitions
      phys.crouchBlend = THREE.MathUtils.lerp(phys.crouchBlend, crouching ? 1 : 0, Math.min(1, clampedDt * 12));
      phys.airBlend = THREE.MathUtils.lerp(phys.airBlend, (!dropping && !onGround) ? 1 : 0, Math.min(1, clampedDt * 10));

      // Velocity banking, sprint lean & Free Fire turn-flick twist
      const moveAmt = THREE.MathUtils.clamp(speed / 10.5, 0, 1.15);
      const sprintBoost = speed > 9.6 ? 1.32 : 1.0;
      const targetLeanX = dropping
        ? fwd * 0.38
        : (crouching ? moveAmt * 0.14 : moveAmt * 0.19 * sprintBoost) * (fwd >= -0.2 ? 1 : -0.6);
      const clampedYawVel = THREE.MathUtils.clamp(yawVel, -6.5, 6.5);
      const targetLeanZ = dropping
        ? -strafe * 0.28
        : (-strafe * 0.13 + clampedYawVel * 0.022);
      const targetTwistY = THREE.MathUtils.clamp(clampedYawVel * 0.048, -0.24, 0.24);

      phys.leanX = THREE.MathUtils.lerp(phys.leanX, targetLeanX, Math.min(1, clampedDt * 10));
      phys.leanZ = THREE.MathUtils.lerp(phys.leanZ, targetLeanZ, Math.min(1, clampedDt * 10));
      phys.twistY = THREE.MathUtils.lerp(phys.twistY, targetTwistY, Math.min(1, clampedDt * 12));

      // Secondary backpack pendulum physics (lags behind jumping, landing, strafing & quick turns!)
      const cadence = speed > 9.6 ? 14.5 : 11.6;
      const cycle = Math.sin(t * cadence) * Math.min(1, moveAmt);
      const doubleCycle = Math.abs(Math.sin(t * cadence)) * Math.min(1, moveAmt);
      const targetPackPitch = dropping
        ? 0.25 + fwd * 0.22
        : (-phys.leanX * 0.6 + THREE.MathUtils.clamp(-vy * 0.026, -0.28, 0.28) + doubleCycle * 0.09);
      const targetPackRoll = THREE.MathUtils.clamp(-strafe * 0.16 - clampedYawVel * 0.04 + cycle * 0.06, -0.34, 0.34);

      phys.packPitchVel += ((targetPackPitch - phys.packPitch) * 95 - phys.packPitchVel * 11) * clampedDt;
      phys.packPitch += phys.packPitchVel * clampedDt;
      phys.packRollVel += ((targetPackRoll - phys.packRoll) * 90 - phys.packRollVel * 11) * clampedDt;
      phys.packRoll += phys.packRollVel * clampedDt;
      phys.packBounceY = THREE.MathUtils.lerp(phys.packBounceY, doubleCycle * 0.045, Math.min(1, clampedDt * 14));

      // Parachute dive / glide pendulum tilt
      chute.visible = dropping;
      if (dropping) {
        phys.chuteTiltX = THREE.MathUtils.lerp(phys.chuteTiltX, fwd * 0.26 + Math.sin(t * 2.2) * 0.04, Math.min(1, clampedDt * 7));
        phys.chuteTiltZ = THREE.MathUtils.lerp(phys.chuteTiltZ, -strafe * 0.28 + Math.cos(t * 1.7) * 0.05, Math.min(1, clampedDt * 7));
        chute.rotation.set(phys.chuteTiltX, 0, phys.chuteTiltZ);
      }

      if (currentCharId === "chimpanski") {
        customWeaponMount.visible = !dropping;
        if (loadingRing.parent === customGroup) {
          loadingRing.rotation.z = t * 2.2;
        }
        if (chimpanskiData && chimpanskiData.wrapper.parent !== customTorsoPivot) {
          claimChimpanski();
        }
        const crouchScale = THREE.MathUtils.lerp(1.0, 0.74, phys.crouchBlend);
        const bobY = dropping ? Math.sin(t * 2.8) * 0.045 : (doubleCycle * 0.08 * (1 - phys.airBlend));
        // Rotate & squash the UNIFIED torso pivot so backpack & rifle stay 100% locked to body!
        customTorsoPivot.position.set(0, bobY, 0);
        customTorsoPivot.scale.set(
          1.0 + phys.crouchBlend * 0.06,
          crouchScale,
          1.0 + phys.crouchBlend * 0.06
        );
        customTorsoPivot.rotation.set(
          phys.leanX + phys.flinchX,
          phys.twistY + Math.sin(t * 1.6) * 0.018,
          phys.leanZ + phys.flinchZ + (dropping ? 0 : cycle * 0.045)
        );
        // Subtle secondary spring sway INSIDE the locked back mount (never drifts off spine!)
        customPackMount.visible = true;
        customPackMount.position.set(0, 1.14 + phys.packBounceY, -0.20);
        customPackMount.rotation.set(phys.packPitch * 0.55, 0, phys.packRoll * 0.55);

        const swayX = Math.cos(t * cadence * 0.5) * Math.min(1, moveAmt) * 0.02 - phys.twistY * 0.07;
        const swayY = Math.sin(t * cadence) * Math.min(1, moveAmt) * 0.016;
        customWeaponMount.position.set(
          (aiming ? 0.22 : 0.30) + swayX,
          0.98 + swayY,
          (aiming ? 0.42 : 0.34) - recoil * 0.10
        );
        customWeaponMount.rotation.set(recoil * 0.16 + phys.flinchX * 0.4, -0.04 + phys.twistY * 0.5, 0);
        return;
      }

      if (currentCharId === "bonebruiser" || currentCharId === "defiers_anthem") {
        const activeSlot = currentCharId === "bonebruiser" ? boneSlot : defierSlot;
        activeSlot.ensureLoaded();
        activeSlot.weaponMount.visible = !dropping;
        if (activeSlot.ring.parent === activeSlot.group) {
          activeSlot.ring.rotation.z = t * 2.2;
        }
        const crouchScale = THREE.MathUtils.lerp(1.0, 0.74, phys.crouchBlend);
        const bobY = dropping ? Math.sin(t * 2.8) * 0.045 : (doubleCycle * 0.08 * (1 - phys.airBlend));
        activeSlot.torsoPivot.position.set(0, bobY, 0);
        activeSlot.torsoPivot.scale.set(
          1.0 + phys.crouchBlend * 0.06,
          crouchScale,
          1.0 + phys.crouchBlend * 0.06
        );
        activeSlot.torsoPivot.rotation.set(
          phys.leanX + phys.flinchX,
          phys.twistY + Math.sin(t * 1.6) * 0.018,
          phys.leanZ + phys.flinchZ + (dropping ? 0 : cycle * 0.045)
        );
        activeSlot.packMount.visible = true;
        activeSlot.packMount.position.set(0, 1.14 + phys.packBounceY, -0.20);
        activeSlot.packMount.rotation.set(phys.packPitch * 0.55, 0, phys.packRoll * 0.55);

        const swayX = Math.cos(t * cadence * 0.5) * Math.min(1, moveAmt) * 0.02 - phys.twistY * 0.07;
        const swayY = Math.sin(t * cadence) * Math.min(1, moveAmt) * 0.016;
        activeSlot.weaponMount.position.set(
          (aiming ? 0.22 : 0.30) + swayX,
          0.98 + swayY,
          (aiming ? 0.42 : 0.34) - recoil * 0.10
        );
        activeSlot.weaponMount.rotation.set(recoil * 0.16 + phys.flinchX * 0.4, -0.04 + phys.twistY * 0.5, 0);
        return;
      }

      // ---- Articulated Free Fire-Style Physics for Kaelen & Bots ----
      const baseH = THREE.MathUtils.lerp(0.915, 0.69, phys.crouchBlend);
      const bobY = dropping ? Math.sin(t * 2.8) * 0.04 : doubleCycle * 0.068 * (1 - phys.airBlend);
      body.position.y = baseH + bobY;
      body.rotation.x = phys.leanX * 0.85 + phys.flinchX;
      body.rotation.z = phys.leanZ * 0.8 + phys.flinchZ;
      body.rotation.y = phys.twistY * 0.55 + (dropping ? 0 : cycle * 0.08);
      head.rotation.y = -phys.leanZ * 0.42 + phys.twistY * 0.85;
      head.rotation.x = -phys.leanX * 0.3 + phys.flinchX * 0.45;

      // Secondary backpack sway inside torso frame
      proceduralPackMount.position.set(0, 0.38 + phys.packBounceY * 0.8, -0.2);
      proceduralPackMount.rotation.set(phys.packPitch * 0.65, -phys.twistY * 0.2, phys.packRoll * 0.65);

      // Legs with real knee hinge bending — zero stiff stick-legs & grounded crouching!
      const legStride = speed > 9.6 ? 0.92 : 0.72;
      const crouchHip = phys.crouchBlend * 0.52;
      const crouchKnee = phys.crouchBlend * 0.96;
      const airLeft = phys.airBlend * 0.52;
      const airRight = phys.airBlend * -0.26;
      const lSwing = cycle * legStride;
      const rSwing = -cycle * legStride;

      if (dropping) {
        leftLegPivot.rotation.x = 0.32 + Math.sin(t * 3.1) * 0.08;
        rightLegPivot.rotation.x = -0.18 - Math.sin(t * 3.1) * 0.08;
        leftKneePivot.rotation.x = 0.45;
        rightKneePivot.rotation.x = 0.28;
      } else {
        leftLegPivot.rotation.x = THREE.MathUtils.lerp(lSwing - crouchHip, airLeft, phys.airBlend);
        rightLegPivot.rotation.x = THREE.MathUtils.lerp(rSwing - crouchHip, airRight, phys.airBlend);
        // Knee bends backward when leg swings back or during crouch/jump!
        const lKneeRun = Math.max(0.08, -lSwing * 0.85 + Math.abs(lSwing) * 0.25);
        const rKneeRun = Math.max(0.08, -rSwing * 0.85 + Math.abs(rSwing) * 0.25);
        leftKneePivot.rotation.x = THREE.MathUtils.lerp(Math.max(lKneeRun, crouchKnee), 0.75, phys.airBlend);
        rightKneePivot.rotation.x = THREE.MathUtils.lerp(Math.max(rKneeRun, crouchKnee), 0.45, phys.airBlend);
      }

      // Arms with natural elbow curl & recoil kick
      const armPitch = aiming ? -1.35 : (speed > 9.6 ? -0.78 : -0.92);
      const armPump = (aiming ? 0.02 : 0.14) * cycle * (1 - phys.airBlend);
      rightArmPivot.rotation.set(armPitch + recoil * 0.26 + armPump, -0.1 + phys.twistY * 0.3, -phys.leanZ * 0.2);
      rightElbowPivot.rotation.set(-0.22 - recoil * 0.16, 0.05, 0);
      leftArmPivot.rotation.set(armPitch + 0.08 + recoil * 0.2 - armPump * 0.55, 0.34 + phys.twistY * 0.22, phys.airBlend * 0.16);
      leftElbowPivot.rotation.set(-0.34, 0.22, 0);
    }
  };

  syncActiveVisibility();

  function equipWeaponVisual(wId) {
    if (rig.weaponModel && rig.weaponModel.parent === weaponMount) {
      weaponMount.remove(rig.weaponModel);
    }
    if (customWeaponModel && customWeaponModel.parent === customWeaponMount) {
      customWeaponMount.remove(customWeaponModel);
    }
    if (boneSlot.weaponModel && boneSlot.weaponModel.parent === boneSlot.weaponMount) {
      boneSlot.weaponMount.remove(boneSlot.weaponModel);
    }
    if (defierSlot.weaponModel && defierSlot.weaponModel.parent === defierSlot.weaponMount) {
      defierSlot.weaponMount.remove(defierSlot.weaponModel);
    }
    const built = buildWeaponMesh(wId, rig.skinId);
    built.group.scale.set(0.92, 0.92, 0.92);
    weaponMount.add(built.group);
    rig.weaponModel = built.group;
    muzzle.position.set(0, built.muzzleY, built.muzzleZ);

    const built2 = buildWeaponMesh(wId, rig.skinId);
    built2.group.scale.set(0.96, 0.96, 0.96);
    customWeaponMount.add(built2.group);
    customWeaponModel = built2.group;
    customMuzzle.position.set(0, built2.muzzleY, built2.muzzleZ);

    const built3 = buildWeaponMesh(wId, rig.skinId);
    built3.group.scale.set(0.96, 0.96, 0.96);
    boneSlot.weaponMount.add(built3.group);
    boneSlot.weaponModel = built3.group;
    boneSlot.muzzle.position.set(0, built3.muzzleY, built3.muzzleZ);

    const built4 = buildWeaponMesh(wId, rig.skinId);
    built4.group.scale.set(0.96, 0.96, 0.96);
    defierSlot.weaponMount.add(built4.group);
    defierSlot.weaponModel = built4.group;
    defierSlot.muzzle.position.set(0, built4.muzzleY, built4.muzzleZ);
  }
  equipWeaponVisual(currentWeaponId);

  // Equip real 3D military backpack (mochila_militar.glb) onto all operators
  if (useRealBackpack) {
    loadBackpackTemplate(isSoftwareGl).then((packMesh) => {
      if (!packMesh) return;
      const pChimp = packMesh.clone(true);
      pChimp.scale.set(1.02, 1.02, 1.02);
      customPackMount.add(pChimp);
      const pBone = packMesh.clone(true);
      pBone.scale.set(1.02, 1.02, 1.02);
      boneSlot.packMount.add(pBone);
      const pDefier = packMesh.clone(true);
      pDefier.scale.set(1.02, 1.02, 1.02);
      defierSlot.packMount.add(pDefier);
      const pKaelen = packMesh.clone(true);
      pKaelen.scale.set(0.92, 0.92, 0.92);
      proceduralPackMount.add(pKaelen);
      fallbackPack.visible = false;
    });
  }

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
