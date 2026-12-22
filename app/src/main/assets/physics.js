import * as THREE from "./three/three.module.min.js";

const _raycaster = new THREE.Raycaster();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _tmpBox = new THREE.Box3();
const _tmpNormal = new THREE.Vector3();
const _tmpNormalMatrix = new THREE.Matrix3();
const _hitList = [];
const _testMeshes = [];

const HORIZ_DIRS_8 = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071],
];

const HORIZ_DIRS_4 = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
];

function getWorldNormal(hit, out) {
  if (!hit.face) {
    return out.set(0, 1, 0);
  }
  _tmpNormalMatrix.getNormalMatrix(hit.object.matrixWorld);
  out.copy(hit.face.normal).applyMatrix3(_tmpNormalMatrix).normalize();
  // Flip normal to always oppose ray direction so two-sided walls push cleanly outward
  if (out.dot(_raycaster.ray.direction) > 0) {
    out.negate();
  }
  return out;
}

export function createPhysicsWorld(terrainHeightFn) {
  // Simple AABB colliders: { minX, maxX, minY, maxY, minZ, maxZ, topY, tag }
  const colliders = [];
  // Real 3D meshes with cached world bounding boxes for fast broadphase triangle raycasting
  // Entry: { mesh, box, exactWall, exactFloor, tag }
  const solidMeshes = [];
  // Compound macro bounds so we skip raycasting entirely when player is outside a GLB zone
  const compoundBounds = [];
  // Terrain mesh reference for bullet/grenade/camera hits
  let terrainMesh = null;

  function setTerrainMesh(mesh) {
    terrainMesh = mesh;
  }

  function addBox(minX, maxX, minY, maxY, minZ, maxZ, tag = "box") {
    const c = { minX, maxX, minY, maxY, minZ, maxZ, topY: maxY, tag };
    colliders.push(c);
    return c;
  }

  function addCenteredBox(x, yBase, z, w, h, d, tag = "box") {
    return addBox(x - w / 2, x + w / 2, yBase, yBase + h, z - d / 2, z + d / 2, tag);
  }

  function addMeshCollider(mesh, opts = {}) {
    if (!mesh || !mesh.isMesh || !mesh.geometry) return;
    mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mesh);
    if (!Number.isFinite(box.min.x) || box.isEmpty()) return;
    const entry = {
      mesh,
      box,
      exactWall: opts.exactWall !== false,
      exactFloor: opts.exactFloor !== false,
      tag: opts.tag || mesh.name || "mesh",
    };
    solidMeshes.push(entry);
    return entry;
  }

  /**
   * Registers every mesh of a loaded GLB compound (free_fire_mill, burmuda_circuit, crates)
   * with world-space Box3 broadphase culling & two-sided raycast collision so players, bots,
   * bullets, grenades, and the camera NEVER clip through walls or fall through floors.
   */
  function registerGlbCompound(rootObj, tag = "glb", opts = {}) {
    if (!rootObj) return null;
    rootObj.updateMatrixWorld(true);
    const macroBox = new THREE.Box3().setFromObject(rootObj);
    if (macroBox.isEmpty() || !Number.isFinite(macroBox.min.x)) return null;

    const addPropBoxes = !!opts.addPropBoxes;
    const doubleSideWalls = opts.doubleSideWalls !== false;
    const meshList = [];

    rootObj.traverse((child) => {
      if (!child.isMesh || !child.geometry) return;
      // Ensure raycasts hit both outside and inside of thin architectural walls
      if (doubleSideWalls && child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (m && m.side !== THREE.DoubleSide) {
            m.side = THREE.DoubleSide;
          }
        });
      }
      child.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(child);
      if (b.isEmpty() || !Number.isFinite(b.min.x)) return;

      const size = new THREE.Vector3();
      b.getSize(size);
      // Skip microscopic decorative decals (< 0.12m across all axes)
      if (size.x < 0.12 && size.y < 0.12 && size.z < 0.12) return;

      // Skip huge flat ground skirts from wall rays (still used for floor rays!)
      const isFlatPlane = size.y < 0.45 && Math.max(size.x, size.z) > 6.0;
      const entry = {
        mesh: child,
        box: b,
        exactWall: !isFlatPlane,
        exactFloor: true,
        tag,
      };
      solidMeshes.push(entry);
      meshList.push(entry);

      if (addPropBoxes && size.y >= 0.45) {
        addBox(b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z, tag);
      }
    });

    const macro = {
      tag,
      box: macroBox.clone().expandByScalar(2.0),
      meshes: meshList,
    };
    compoundBounds.push(macro);
    return macro;
  }

  function isNearCompound(x, z, pad = 1.5) {
    for (let i = 0; i < compoundBounds.length; i++) {
      const b = compoundBounds[i].box;
      if (x >= b.min.x - pad && x <= b.max.x + pad && z >= b.min.z - pad && z <= b.max.z + pad) {
        return true;
      }
    }
    return false;
  }

  function collectNearbyMeshes(x, y, z, padXZ, padY, forFloor = false) {
    _testMeshes.length = 0;
    for (let i = 0; i < solidMeshes.length; i++) {
      const e = solidMeshes[i];
      if (forFloor ? !e.exactFloor : !e.exactWall) continue;
      const b = e.box;
      if (
        x >= b.min.x - padXZ && x <= b.max.x + padXZ &&
        z >= b.min.z - padXZ && z <= b.max.z + padXZ &&
        y >= b.min.y - padY && y <= b.max.y + padY
      ) {
        _testMeshes.push(e.mesh);
      }
    }
    return _testMeshes;
  }

  /**
   * Samples exact floor/roof/stair height beneath (x, y, z).
   * Checks terrain + solid AABBs + real GLB meshes (Mill/Circuit decks, ramps, roofs, crates).
   */
  function sampleFloor(x, y, z, stepUp = 0.95, checkExactMeshes = true) {
    const terrainY = Math.max(-0.2, terrainHeightFn(x, z));
    let bestY = terrainY;
    let onSolid = false;

    // 1. Check solid box tops (buildings, containers, rocks, crates, platforms)
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (x >= c.minX - 0.25 && x <= c.maxX + 0.25 && z >= c.minZ - 0.25 && z <= c.maxZ + 0.25) {
        if (c.topY <= y + stepUp && c.topY > bestY) {
          bestY = c.topY;
          onSolid = true;
        }
      }
    }

    // 2. Check exact GLB floors/stairs/ramps/roofs (fast broadphase skip outside compounds)
    if (checkExactMeshes && isNearCompound(x, z, 1.0)) {
      const nearby = collectNearbyMeshes(x, y, z, 0.35, Math.max(4.0, stepUp + 2.5), true);
      if (nearby.length > 0) {
        _rayOrigin.set(x, y + stepUp, z);
        _rayDir.set(0, -1, 0);
        _raycaster.set(_rayOrigin, _rayDir);
        _raycaster.near = 0;
        _raycaster.far = stepUp + 6.5;
        _hitList.length = 0;
        _raycaster.intersectObjects(nearby, false, _hitList);
        for (let i = 0; i < _hitList.length; i++) {
          const hit = _hitList[i];
          if (hit.point.y <= bestY) continue;
          getWorldNormal(hit, _tmpNormal);
          // Only accept walkable upward surfaces (floors, ramps, stairs, roofs — reject sheer walls!)
          if (_tmpNormal.y >= 0.45) {
            bestY = hit.point.y;
            onSolid = true;
            break; // hits sorted closest first -> highest walkable surface under rayOrigin
          }
        }
      }
    }

    return { y: bestY, onSolid, terrainY };
  }

  /**
   * Resolves horizontal capsule pushback against ALL AABB props (buildings, containers,
   * rocks, tree trunks, crates) AND exact GLB wall meshes (Mill, Bermuda Circuit) with smooth sliding.
   */
  function resolveHorizontal(nx, y, nz, radius = 0.56, actorHeight = 1.85, stepUp = 0.85, allowExactRays = true, vxRef = null, vzRef = null) {
    let x = nx;
    let z = nz;
    let collided = false;

    // 2 relaxation passes prevent corner tunneling
    for (let pass = 0; pass < 2; pass++) {
      // 1. Circle-vs-AABB collision against all solid boxes, rocks, containers & tree trunks
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        // Standing on top OR completely underneath overhang
        if (y >= c.topY - 0.18 || y + actorHeight <= c.minY + 0.12) continue;

        const cx = THREE.MathUtils.clamp(x, c.minX, c.maxX);
        const cz = THREE.MathUtils.clamp(z, c.minZ, c.maxZ);
        const dx = x - cx;
        const dz = z - cz;
        const d2 = dx * dx + dz * dz;

        if (d2 < radius * radius) {
          collided = true;
          if (d2 > 0.000001) {
            const dist = Math.sqrt(d2);
            const push = radius - dist;
            const nrx = dx / dist;
            const nrz = dz / dist;
            x += nrx * push;
            z += nrz * push;
            if (vxRef && vzRef) {
              const dot = vxRef.v * nrx + vzRef.v * nrz;
              if (dot < 0) {
                vxRef.v -= dot * nrx;
                vzRef.v -= dot * nrz;
              }
            }
          } else {
            // Actor center is inside the box -> push out via nearest face!
            const dl = Math.abs(x - c.minX);
            const dr = Math.abs(c.maxX - x);
            const dt = Math.abs(z - c.minZ);
            const db = Math.abs(c.maxZ - z);
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) x = c.minX - radius;
            else if (m === dr) x = c.maxX + radius;
            else if (m === dt) z = c.minZ - radius;
            else z = c.maxZ + radius;
          }
        }
      }

      // 2. Real GLB mesh horizontal rays (Mill & Bermuda Circuit walls, pillars, trucks, garages)
      if (allowExactRays && isNearCompound(x, z, radius + 1.2)) {
        const nearby = collectNearbyMeshes(x, y + 1.0, z, radius + 0.85, actorHeight + 0.6, false);
        if (nearby.length > 0) {
          // Cast at waist height (above step-up stairs) and chest height
          const rayHeights = pass === 0 ? [stepUp + 0.18, 1.38] : [1.05];
          const dirs = pass === 0 ? HORIZ_DIRS_8 : HORIZ_DIRS_4;
          const maxCheck = radius + 0.08;

          for (let hIdx = 0; hIdx < rayHeights.length; hIdx++) {
            const ry = y + rayHeights[hIdx];
            for (let dIdx = 0; dIdx < dirs.length; dIdx++) {
              const dir = dirs[dIdx];
              _rayOrigin.set(x, ry, z);
              _rayDir.set(dir[0], 0, dir[1]);
              _raycaster.set(_rayOrigin, _rayDir);
              _raycaster.near = 0.01;
              _raycaster.far = maxCheck;
              _hitList.length = 0;
              _raycaster.intersectObjects(nearby, false, _hitList);
              if (_hitList.length > 0) {
                const hit = _hitList[0];
                getWorldNormal(hit, _tmpNormal);
                // Ignore gentle walkable ramps/floors so stairs never push the player backward!
                if (Math.abs(_tmpNormal.y) > 0.58) continue;
                const push = radius - hit.distance;
                if (push > 0.002) {
                  collided = true;
                  // Push along opposite ray direction or horizontal surface normal for silky wall-sliding
                  let nrx = _tmpNormal.x;
                  let nrz = _tmpNormal.z;
                  const nLen = Math.hypot(nrx, nrz);
                  if (nLen > 0.1) {
                    nrx /= nLen;
                    nrz /= nLen;
                  } else {
                    nrx = -dir[0];
                    nrz = -dir[1];
                  }
                  x += nrx * push * 0.92;
                  z += nrz * push * 0.92;
                  if (vxRef && vzRef) {
                    const dot = vxRef.v * nrx + vzRef.v * nrz;
                    if (dot < 0) {
                      vxRef.v -= dot * nrx;
                      vzRef.v -= dot * nrz;
                    }
                  }
                }
              }
            }
          }
        }
      }
    }

    return { x, z, collided };
  }

  /**
   * Anti-tunneling segment sweep for fast movement (prevents sprinting/falling through thin walls).
   */
  function moveHorizontalSwept(prevX, y, prevZ, vx, vz, dt, radius = 0.56, actorHeight = 1.85, stepUp = 0.85, allowExactRays = true) {
    const moveDist = Math.hypot(vx * dt, vz * dt);
    const steps = Math.max(1, Math.min(3, Math.ceil(moveDist / (radius * 0.8))));
    const subDt = dt / steps;
    let x = prevX;
    let z = prevZ;
    const vxRef = { v: vx };
    const vzRef = { v: vz };
    let collided = false;

    for (let s = 0; s < steps; s++) {
      const targetX = THREE.MathUtils.clamp(x + vxRef.v * subDt, -108, 108);
      const targetZ = THREE.MathUtils.clamp(z + vzRef.v * subDt, -108, 108);
      const res = resolveHorizontal(targetX, y, targetZ, radius, actorHeight, stepUp, allowExactRays, vxRef, vzRef);
      x = res.x;
      z = res.z;
      if (res.collided) collided = true;
    }

    return { x, z, vx: vxRef.v, vz: vzRef.v, collided };
  }

  /**
   * Casts a ray against ALL solid buildings, containers, Mill, Circuit, rocks, tree trunks & terrain.
   * Used for bullets, bot line-of-sight, grenades & third-person camera occlusion!
   */
  function raycastWorld(origin, dir, maxDist = 200, includeTerrain = true, skipExactFar = false) {
    _raycaster.set(origin, dir);
    _raycaster.near = 0.05;
    _raycaster.far = maxDist;

    _testMeshes.length = 0;
    const ray = _raycaster.ray;
    const farDistSq = maxDist * maxDist;

    for (let i = 0; i < solidMeshes.length; i++) {
      const e = solidMeshes[i];
      if (skipExactFar && e.box.distanceToPoint(origin) > maxDist) continue;
      // Fast Box3 broadphase check
      if (ray.intersectsBox(e.box)) {
        _testMeshes.push(e.mesh);
      }
    }
    if (includeTerrain && terrainMesh) {
      _testMeshes.push(terrainMesh);
    }

    let bestHit = null;
    if (_testMeshes.length > 0) {
      _hitList.length = 0;
      _raycaster.intersectObjects(_testMeshes, false, _hitList);
      if (_hitList.length > 0) {
        const h = _hitList[0];
        if (h.distance <= maxDist) {
          const normal = new THREE.Vector3();
          getWorldNormal(h, normal);
          bestHit = {
            point: h.point.clone(),
            distance: h.distance,
            normal,
            isTerrain: h.object === terrainMesh,
            object: h.object,
          };
        }
      }
    }

    // Fallback analytic terrain check if ray hits hill outside terrainMesh triangulation
    if (includeTerrain && !bestHit && dir.y < 0.15) {
      const steps = Math.min(24, Math.ceil(maxDist / 6));
      const stepLen = maxDist / steps;
      for (let i = 1; i <= steps; i++) {
        const d = i * stepLen;
        const px = origin.x + dir.x * d;
        const py = origin.y + dir.y * d;
        const pz = origin.z + dir.z * d;
        const ty = terrainHeightFn(px, pz);
        if (py <= ty) {
          bestHit = {
            point: new THREE.Vector3(px, ty, pz),
            distance: d,
            normal: new THREE.Vector3(0, 1, 0),
            isTerrain: true,
            object: null,
          };
          break;
        }
      }
    }

    // Suppress unused warning
    void farDistSq;
    void _tmpBox;
    return bestHit;
  }

  /**
   * Solid pushback between two circular actors (player <-> bot or bot <-> bot)
   * so characters physically bump/block each other instead of ghosting through.
   */
  function separateActors(a, b, minDist = 0.96, aWeight = 0.5) {
    if (Math.abs((a.y || 0) - (b.y || 0)) > 1.7) return false;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const d2 = dx * dx + dz * dz;
    if (d2 >= minDist * minDist || d2 < 0.00001) return false;
    const dist = Math.sqrt(d2);
    const overlap = minDist - dist;
    const nx = dx / dist;
    const nz = dz / dist;
    const bWeight = 1.0 - aWeight;
    a.x -= nx * overlap * aWeight;
    a.z -= nz * overlap * aWeight;
    b.x += nx * overlap * bWeight;
    b.z += nz * overlap * bWeight;
    return true;
  }

  /**
   * Returns true if a clear line of sight exists between two 3D points (no wall/hill blocking).
   */
  function hasLineOfSight(ax, ay, az, bx, by, bz) {
    const start = _rayOrigin.set(ax, ay, az);
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.5) return true;
    _rayDir.set(dx / dist, dy / dist, dz / dist);
    const hit = raycastWorld(start, _rayDir, dist - 0.35, true, true);
    return !hit;
  }

  function removeBox(boxRef) {
    if (!boxRef) return;
    const idx = colliders.indexOf(boxRef);
    if (idx !== -1) colliders.splice(idx, 1);
  }

  function unregisterGlbCompound(macro) {
    if (!macro) return;
    if (Array.isArray(macro.meshes)) {
      for (let i = 0; i < macro.meshes.length; i++) {
        const sIdx = solidMeshes.indexOf(macro.meshes[i]);
        if (sIdx !== -1) solidMeshes.splice(sIdx, 1);
      }
    }
    const cIdx = compoundBounds.indexOf(macro);
    if (cIdx !== -1) compoundBounds.splice(cIdx, 1);
  }

  return {
    colliders,
    solidMeshes,
    compoundBounds,
    setTerrainMesh,
    addBox,
    removeBox,
    addCenteredBox,
    addMeshCollider,
    registerGlbCompound,
    unregisterGlbCompound,
    sampleFloor,
    resolveHorizontal,
    moveHorizontalSwept,
    raycastWorld,
    separateActors,
    hasLineOfSight,
  };
}
