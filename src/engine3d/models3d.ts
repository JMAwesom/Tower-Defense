import * as THREE from 'three';
import { TowerDefinition } from '../data/towerSchema';
import { ActiveEnemy, AlliedUnit } from '../types/game';
import { AIR_BASE_HEIGHT, getStdMat, WORLD_SCALE } from './coords';

// Shared geometry cache so dynamic spawning/upgrading never leaks GPU buffers
const geoCache = new Map<string, THREE.BufferGeometry>();

function boxGeo(w: number, h: number, d: number): THREE.BufferGeometry {
  const k = `box:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}`;
  let g = geoCache.get(k);
  if (!g) {
    g = new THREE.BoxGeometry(w, h, d);
    geoCache.set(k, g);
  }
  return g;
}

function cylGeo(rt: number, rb: number, h: number, seg = 10): THREE.BufferGeometry {
  const k = `cyl:${rt.toFixed(3)}:${rb.toFixed(3)}:${h.toFixed(3)}:${seg}`;
  let g = geoCache.get(k);
  if (!g) {
    g = new THREE.CylinderGeometry(rt, rb, h, seg);
    geoCache.set(k, g);
  }
  return g;
}

function sphereGeo(r: number, wSeg = 10, hSeg = 8): THREE.BufferGeometry {
  const k = `sph:${r.toFixed(3)}:${wSeg}:${hSeg}`;
  let g = geoCache.get(k);
  if (!g) {
    g = new THREE.SphereGeometry(r, wSeg, hSeg);
    geoCache.set(k, g);
  }
  return g;
}

function coneGeo(r: number, h: number, seg = 8): THREE.BufferGeometry {
  const k = `cone:${r.toFixed(3)}:${h.toFixed(3)}:${seg}`;
  let g = geoCache.get(k);
  if (!g) {
    g = new THREE.ConeGeometry(r, h, seg);
    geoCache.set(k, g);
  }
  return g;
}

function torusGeo(r: number, tube: number, rSeg = 8, tSeg = 18): THREE.BufferGeometry {
  const k = `tor:${r.toFixed(3)}:${tube.toFixed(3)}:${rSeg}:${tSeg}`;
  let g = geoCache.get(k);
  if (!g) {
    g = new THREE.TorusGeometry(r, tube, rSeg, tSeg);
    geoCache.set(k, g);
  }
  return g;
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  castShadow = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addMuzzleFlash(
  weaponGroup: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  color: string
): THREE.Group {
  const flashGrp = new THREE.Group();
  flashGrp.position.set(x, y, z);
  flashGrp.visible = false;

  const flashMat = getStdMat(color, {
    emissive: color,
    emissiveIntensity: 2.2,
    transparent: true,
    opacity: 0.92,
  });

  const core = new THREE.Mesh(sphereGeo(0.28, 6, 6), flashMat);
  const cone = new THREE.Mesh(coneGeo(0.26, 0.78, 6), flashMat);
  cone.rotation.z = -Math.PI / 2;
  cone.position.x = 0.36;

  flashGrp.add(core, cone);
  weaponGroup.add(flashGrp);
  return flashGrp;
}

function addMultiBarrelCluster(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  barrelLen: number,
  radiusSpread: number,
  barrelRadius: number,
  count: number,
  mat: THREE.Material,
  accMat: THREE.Material
): THREE.Group {
  const cluster = new THREE.Group();
  cluster.position.set(x, y, z);
  for (let b = 0; b < count; b++) {
    const ang = (b * Math.PI * 2) / count;
    addPart(
      cluster,
      cylGeo(barrelRadius, barrelRadius, barrelLen, 6),
      mat,
      0,
      Math.cos(ang) * radiusSpread,
      Math.sin(ang) * radiusSpread,
      0,
      0,
      Math.PI / 2
    );
  }
  // Collar ring holding barrels
  addPart(
    cluster,
    cylGeo(radiusSpread + barrelRadius * 1.4, radiusSpread + barrelRadius * 1.4, 0.16, 10),
    accMat,
    barrelLen * 0.25,
    0,
    0,
    0,
    0,
    Math.PI / 2
  );
  parent.add(cluster);
  return cluster;
}

/**
 * Builds a blocky Roblox R6-style humanoid (+X forward) with articulated torso/arms/legs/weaponPivot.
 */
function buildR6Soldier(
  root: THREE.Group,
  primary: string,
  secondary: string,
  accent: string,
  weaponType: 'rifle' | 'heavy' | 'sniper' | 'medic' | 'hammer' | 'shotgun',
  tierScale: number,
  isGatling = false
) {
  const baseMat = getStdMat('#1E293B', { metalness: 0.5, roughness: 0.5 });
  const armorMat = getStdMat(primary, { metalness: 0.3, roughness: 0.55 });
  const vestMat = getStdMat(secondary, { metalness: 0.45, roughness: 0.45 });
  const visorMat = getStdMat(accent, { emissive: accent, emissiveIntensity: 0.8, roughness: 0.2 });
  const skinMat = getStdMat('#E2B694', { roughness: 0.7, metalness: 0.05 });
  const gunMat = getStdMat('#0F172A', { metalness: 0.8, roughness: 0.3 });

  addPart(root, cylGeo(1.15, 1.3, 0.24, 8), baseMat, 0, 0.12, 0);

  const pivot = new THREE.Group();
  pivot.position.set(0, 0.24, 0);
  root.add(pivot);

  const legL = addPart(pivot, boxGeo(0.55, 0.95, 0.48), armorMat, 0, 0.48, -0.3);
  const legR = addPart(pivot, boxGeo(0.55, 0.95, 0.48), armorMat, 0, 0.48, 0.3);
  root.userData.leftLeg = legL;
  root.userData.rightLeg = legR;
  // Dark boots ground the figure on its base; parented to the legs so they swing with them.
  addPart(legL, boxGeo(0.6, 0.2, 0.52), gunMat, 0, -0.38, 0);
  addPart(legR, boxGeo(0.6, 0.2, 0.52), gunMat, 0, -0.38, 0);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.96, 0);
  pivot.add(torsoPivot);
  root.userData.torsoPivot = torsoPivot;

  addPart(torsoPivot, boxGeo(0.65, 1.05, 1.15), armorMat, 0, 0.52, 0);
  addPart(torsoPivot, boxGeo(0.75, 0.85, 1.0), vestMat, 0.04, 0.56, 0);

  if (tierScale >= 1.08) {
    addPart(torsoPivot, boxGeo(0.62, 0.42, 0.48), vestMat, 0, 0.96, -0.8);
    addPart(torsoPivot, boxGeo(0.62, 0.42, 0.48), vestMat, 0, 0.96, 0.8);
  }

  addPart(torsoPivot, boxGeo(0.7, 0.72, 0.7), skinMat, 0, 1.42, 0);
  addPart(torsoPivot, boxGeo(0.82, 0.48, 0.82), vestMat, -0.02, 1.62, 0);
  addPart(torsoPivot, boxGeo(0.18, 0.22, 0.64), visorMat, 0.36, 1.46, 0);

  // Helmet with a brim, so the soldier reads as a helmeted unit at a glance.
  addPart(torsoPivot, boxGeo(0.86, 0.22, 0.9), armorMat, -0.02, 1.84, 0);
  addPart(torsoPivot, boxGeo(0.5, 0.1, 0.92), armorMat, 0.26, 1.7, 0);

  // Shoulder pads in the armour colour tie the arms to the torso.
  addPart(torsoPivot, boxGeo(0.5, 0.26, 0.3), armorMat, 0, 1.2, -0.72);
  addPart(torsoPivot, boxGeo(0.5, 0.26, 0.3), armorMat, 0, 1.2, 0.72);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.15, 0.62, 0);
  torsoPivot.add(weaponPivot);
  root.userData.weaponPivot = weaponPivot;

  addPart(weaponPivot, boxGeo(0.95, 0.4, 0.4), armorMat, 0.33, 0, 0.75);
  addPart(weaponPivot, boxGeo(0.95, 0.4, 0.4), armorMat, 0.33, 0, -0.75);

  let muzzleX = 1.5;
  let muzzleY = 0.04;
  if (weaponType === 'heavy' || isGatling) {
    addPart(weaponPivot, boxGeo(1.1, 0.48, 0.48), gunMat, 0.75, -0.1, 0);
    const spinBarrels = addMultiBarrelCluster(
      weaponPivot,
      1.55,
      -0.1,
      0,
      1.2,
      0.16,
      0.075,
      6,
      gunMat,
      visorMat
    );
    root.userData.spinBarrels = spinBarrels;
    muzzleX = 2.15;
    muzzleY = -0.1;
  } else if (weaponType === 'sniper') {
    addPart(weaponPivot, boxGeo(1.0, 0.24, 0.22), gunMat, 0.85, 0.08, 0.18);
    addPart(weaponPivot, cylGeo(0.06, 0.08, 1.6, 6), gunMat, 1.85, 0.1, 0.18, 0, 0, Math.PI / 2);
    addPart(weaponPivot, cylGeo(0.09, 0.09, 0.45, 8), visorMat, 0.9, 0.27, 0.18, 0, 0, Math.PI / 2);
    muzzleX = 2.7;
    muzzleY = 0.1;
  } else if (weaponType === 'hammer') {
    addPart(weaponPivot, cylGeo(0.08, 0.08, 1.8, 6), gunMat, 0.9, -0.05, 0.45, 0, 0, -0.35);
    addPart(weaponPivot, boxGeo(0.55, 0.9, 0.55), visorMat, 1.3, 0.58, 0.45);
    muzzleX = 1.5;
  } else if (weaponType === 'medic') {
    addPart(torsoPivot, boxGeo(0.45, 0.75, 0.75), visorMat, -0.5, 0.6, 0);
    addPart(weaponPivot, cylGeo(0.14, 0.18, 0.95, 8), visorMat, 0.95, 0.02, 0.2, 0, 0, Math.PI / 2);
    muzzleX = 1.45;
  } else if (weaponType === 'shotgun') {
    addPart(weaponPivot, boxGeo(1.25, 0.28, 0.26), gunMat, 0.85, 0.02, 0.2);
    addPart(weaponPivot, cylGeo(0.09, 0.09, 0.8, 6), vestMat, 1.4, 0.05, 0.2, 0, 0, Math.PI / 2);
    muzzleX = 1.85;
  } else {
    addPart(weaponPivot, boxGeo(1.05, 0.22, 0.2), gunMat, 0.85, 0.04, 0.2);
    addPart(weaponPivot, cylGeo(0.06, 0.06, 0.7, 6), gunMat, 1.5, 0.07, 0.2, 0, 0, Math.PI / 2);
    muzzleX = 1.9;
  }

  root.userData.turretPivot = pivot;
  root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, muzzleX, muzzleY, 0.15, accent);
  root.userData.muzzleLocal = new THREE.Vector3(muzzleX + 0.15, 1.86, 0.15);
}

export function buildTowerMesh3D(
  def: TowerDefinition,
  topLevel: number,
  bottomLevel: number
): THREE.Group {
  const root = new THREE.Group();
  const { silhouette, primaryColor, secondaryColor, accentColor } = def.visualConfig;
  const totalUpgrades = topLevel + bottomLevel;
  const tierScale = 1 + Math.min(0.32, totalUpgrades * 0.045);
  const isGatlingTower =
    def.id.includes('juggernaut') ||
    def.id.includes('sentry') ||
    def.id.includes('xwm') ||
    def.id.includes('minigun');

  const priMat = getStdMat(primaryColor, { metalness: 0.45, roughness: 0.45 });
  const secMat = getStdMat(secondaryColor, { metalness: 0.55, roughness: 0.4 });
  const accMat = getStdMat(accentColor, {
    emissive: accentColor,
    emissiveIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.35,
  });
  const darkMetal = getStdMat('#0F172A', { metalness: 0.8, roughness: 0.3 });
  const steelMat = getStdMat('#64748B', { metalness: 0.75, roughness: 0.3 });
  const brassMat = getStdMat('#D97706', { metalness: 0.82, roughness: 0.24 });

  // Special Case: Temporal Outpost (Turretless WW1 Depot / Steam Foundry / AC Dynamo -> Copper Tesla Spire at Top 3+)
  if (def.id === 'temporal_outpost') {
    const isTeslaSpire = topLevel >= 3;
    if (!isTeslaSpire) {
      const woodMat = getStdMat('#78350F', { roughness: 0.85, metalness: 0.1 });
      const sandbagMat = getStdMat('#92400E', { roughness: 0.92, metalness: 0.05 });
      const lanternGlow = getStdMat('#F59E0B', { emissive: '#F59E0B', emissiveIntensity: 1.6 });

      // Heavy rail-depot foundation slab & steel rail tie strip
      addPart(root, boxGeo(4.5, 0.44, 4.4), darkMetal, 0, 0.22, 0);
      addPart(root, boxGeo(4.6, 0.12, 0.22), steelMat, 0, 0.48, -1.65);
      addPart(root, boxGeo(4.6, 0.12, 0.22), steelMat, 0, 0.48, 1.65);

      // WW1 Timber & Brick Rail Depot Building (strictly NO turret gun & NO muzzleFlash)
      addPart(root, boxGeo(3.2, 2.0, 2.7), priMat, -0.2, 1.44, 0);
      addPart(root, boxGeo(3.55, 0.36, 3.05), woodMat, -0.2, 2.55, 0);
      // Warm depot doorway + trench watch lantern
      addPart(root, boxGeo(0.28, 1.2, 1.35), lanternGlow, 1.38, 1.05, 0);
      addPart(root, boxGeo(0.7, 0.65, 0.7), darkMetal, -1.45, 0.78, 1.15);

      // Top 1+: Steam Foundry Boiler Cylinder & Tall Smokestack
      if (topLevel >= 1) {
        addPart(root, cylGeo(0.62, 0.62, 2.1, 10), brassMat, -0.35, 3.05, -0.45, 0, 0, Math.PI / 2);
        addPart(root, cylGeo(0.32, 0.44, 2.35, 8), darkMetal, -1.1, 3.85, -0.65);
      }

      // Top 2: Glowing AC Dynamo Copper Flywheel on roof
      if (topLevel >= 2) {
        const dynamoGroup = new THREE.Group();
        dynamoGroup.position.set(0.65, 3.25, 0.45);
        addPart(dynamoGroup, torusGeo(0.75, 0.13, 6, 18), brassMat, 0, 0, 0, Math.PI / 2, 0, 0);
        addPart(dynamoGroup, sphereGeo(0.38, 8, 8), accMat, 0, 0, 0);
        root.add(dynamoGroup);
        root.userData.spinPivot = dynamoGroup;
      }

      // Bottom 1+: WW1 Trench Sandbag Parapet, Timber Duckboards, Barbed Wire & Concrete Pillbox
      if (bottomLevel >= 1) {
        const concreteMat = getStdMat('#475569', { roughness: 0.9, metalness: 0.15 });
        const wireMat = getStdMat('#94A3B8', { metalness: 0.85, roughness: 0.35 });
        // Front WW1 Sandbag Trench Wall & Timber Duckboards
        addPart(root, boxGeo(0.75, 0.72, 4.1), sandbagMat, 1.85, 0.76, 0);
        addPart(root, boxGeo(0.85, 0.14, 3.8), woodMat, 1.05, 0.5, 0);
        addPart(root, cylGeo(0.06, 0.06, 2.5, 6), steelMat, 1.45, 2.9, 1.15);
        addPart(
          root,
          boxGeo(0.06, 0.68, 1.05),
          getStdMat('#D97706', { emissive: '#B45309', emissiveIntensity: 0.6 }),
          1.45,
          3.75,
          0.65
        );
        if (bottomLevel >= 2) {
          // Concrete Machine-Gun Pillbox & Cheval-de-Frise Barbed Wire
          addPart(root, boxGeo(1.35, 1.25, 1.55), concreteMat, 1.45, 1.08, -1.05);
          addPart(root, boxGeo(1.48, 0.24, 1.68), darkMetal, 1.45, 1.78, -1.05);
          addPart(root, boxGeo(0.18, 0.24, 0.95), darkMetal, 2.12, 1.25, -1.05);
          addPart(root, cylGeo(0.05, 0.05, 0.7, 6), darkMetal, 2.35, 1.25, -1.05, 0, 0, Math.PI / 2);
          for (const wz of [-0.3, 0.5, 1.3]) {
            addPart(root, torusGeo(0.26, 0.04, 5, 10), wireMat, 2.28, 0.65, wz, 0, Math.PI / 2, 0);
          }
        }
        if (bottomLevel >= 4) {
          // Second Flank Pillbox + Heavy Siege Mortar Pit
          addPart(root, boxGeo(1.35, 1.25, 1.55), concreteMat, 1.45, 1.08, 1.05);
          addPart(root, boxGeo(1.48, 0.24, 1.68), sandbagMat, 1.45, 1.78, 1.05);
        }
      }

      root.userData.muzzleLocal = new THREE.Vector3(0, 2.6, 0);
    } else {
      const spireScale = 1 + (topLevel - 2) * 0.15;
      const copperMat = getStdMat('#D97706', { metalness: 0.82, roughness: 0.22 });
      const arcMat = getStdMat(topLevel >= 5 ? '#FACC15' : '#38BDF8', {
        emissive: topLevel >= 5 ? '#FACC15' : '#38BDF8',
        emissiveIntensity: 1.5,
        roughness: 0.2,
      });
      addPart(root, cylGeo(1.9, 2.3, 0.65, 8), darkMetal, 0, 0.32, 0);
      addPart(root, cylGeo(1.1, 1.5, 1.6 * spireScale, 10), priMat, 0, 1.3 * spireScale, 0);
      addPart(root, cylGeo(0.55, 0.85, 2.8 * spireScale, 12), copperMat, 0, 2.9 * spireScale, 0);
      const coilCount = 2 + Math.min(4, topLevel);
      for (let c = 0; c < coilCount; c++) {
        const y = (2.0 + c * 0.62) * spireScale;
        const r = 1.15 - c * 0.1;
        addPart(root, torusGeo(r, 0.14, 6, 16), copperMat, 0, y, 0, Math.PI / 2, 0, 0);
      }
      const orbGroup = new THREE.Group();
      orbGroup.position.set(0, 4.65 * spireScale, 0);
      addPart(orbGroup, sphereGeo(0.62 * spireScale, 12, 10), arcMat, 0, 0, 0);
      addPart(orbGroup, torusGeo(0.95 * spireScale, 0.08, 6, 16), arcMat, 0, 0, 0, 0.6, 0.3, 0);
      root.add(orbGroup);
      root.userData.spinPivot = orbGroup;
      root.userData.muzzleLocal = new THREE.Vector3(0, 4.65 * spireScale, 0);
    }
    return root;
  }

  // Special Case: Mega Z.E.D. (Magnum Opus) — twin treads, quad miniguns, missile racks, plasma ram shield
  if (def.id === 'mega_zed') {
    const plasmaMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const treadMat = getStdMat('#1C1917', { metalness: 0.6, roughness: 0.7 });
    const wheelMat = getStdMat('#44403C', { metalness: 0.7, roughness: 0.5 });
    const missileMat = getStdMat('#E5E7EB', { metalness: 0.5, roughness: 0.35 });

    // Twin tread bands with road wheels
    for (const side of [-1, 1]) {
      addPart(root, boxGeo(5.4, 0.95, 0.9), treadMat, 0, 0.5, side * 1.85);
      for (let w = 0; w < 5; w++) {
        addPart(root, cylGeo(0.42, 0.42, 0.95, 10), wheelMat, -2.0 + w * 1.0, 0.5, side * 1.85, Math.PI / 2, 0, 0);
      }
      addPart(root, boxGeo(5.0, 0.22, 0.18), secMat, 0, 1.0, side * 2.3);
    }

    // Hull and rear engine block
    addPart(root, boxGeo(4.8, 1.15, 3.3), priMat, 0, 1.55, 0);
    addPart(root, boxGeo(1.4, 1.0, 3.0), darkMetal, -1.6, 2.2, 0);
    addPart(root, cylGeo(0.24, 0.24, 0.9, 8), steelMat, -1.6, 2.9, 0.9);
    addPart(root, cylGeo(0.24, 0.24, 0.9, 8), steelMat, -1.6, 2.9, -0.9);

    // Turret ring + turret block
    addPart(root, cylGeo(1.35, 1.5, 0.35, 12), darkMetal, 0.1, 2.25, 0);
    addPart(root, boxGeo(2.1, 0.9, 2.2), secMat, 0.1, 2.75, 0);
    addPart(root, boxGeo(0.9, 0.5, 1.1), accMat, -0.6, 3.3, 0);

    // Quad miniguns (two stacked pairs) projecting forward
    for (const y of [2.55, 2.95]) {
      for (const z of [-0.55, 0.55]) {
        addPart(root, cylGeo(0.13, 0.15, 2.4, 6), darkMetal, 2.2, y, z, 0, 0, Math.PI / 2);
      }
    }

    // Missile racks on both rear flanks (3 tubes each)
    for (const z of [-1.55, 1.55]) {
      addPart(root, boxGeo(1.5, 0.75, 0.55), darkMetal, -0.9, 2.05, z);
      for (let t = 0; t < 3; t++) {
        addPart(root, cylGeo(0.14, 0.14, 1.4, 6), missileMat, -0.9 + (t - 1) * 0.42, 2.45, z, 0, 0, Math.PI / 2);
      }
    }

    // Glowing plasma ram shield across the front
    addPart(root, boxGeo(0.22, 2.6, 4.2), plasmaMat, 2.85, 1.7, 0, 0, 0, 0, false);
    addPart(root, boxGeo(0.12, 0.18, 4.4), accMat, 2.95, 3.05, 0, 0, 0, 0, false);

    // Higher tiers add armour plating and a second missile rack
    if (topLevel >= 3 || bottomLevel >= 3) {
      addPart(root, boxGeo(4.9, 0.25, 3.4), secMat, 0, 2.2, 0);
    }
    if (bottomLevel >= 4) {
      addPart(root, boxGeo(1.0, 0.6, 0.5), missileMat, -0.9, 3.1, 0);
    }

    root.userData.muzzleLocal = new THREE.Vector3(3.4, 2.75, 0);
    return root;
  }

  // Special Case: Engineer — rolling toolbox base with a crane arm and two deployable sentry pods
  if (def.id === 'engineer') {
    const toolMat = getStdMat('#DC2626', { metalness: 0.4, roughness: 0.5 });
    addPart(root, cylGeo(1.2, 1.35, 0.4, 10), darkMetal, 0, 0.2, 0);
    addPart(root, boxGeo(2.0, 1.2, 1.6), toolMat, 0, 1.0, 0);
    addPart(root, boxGeo(2.1, 0.18, 1.7), secMat, 0, 1.68, 0);
    // Crane arm with a wrench head
    addPart(root, cylGeo(0.12, 0.12, 1.9, 6), steelMat, -0.2, 2.5, 0, 0, 0, Math.PI / 2);
    addPart(root, boxGeo(0.45, 0.45, 0.45), brassMat, 0.75, 2.5, 0);
    // Two sentry pods that deploy from the toolbox
    for (const z of [-0.85, 0.85]) {
      addPart(root, cylGeo(0.42, 0.5, 0.35, 8), darkMetal, 0, 1.9, z);
      addPart(root, boxGeo(0.6, 0.4, 0.42), accMat, 0.05, 2.2, z);
      addPart(root, cylGeo(0.09, 0.09, 0.7, 6), darkMetal, 0.5, 2.25, z, 0, 0, Math.PI / 2);
    }
    root.userData.muzzleLocal = new THREE.Vector3(0.9, 2.25, 0);
    return root;
  }

  // Dedicated 3D Models for the 8 Custom Water & Air Towers
  if (def.id === 'sky_fortress') {
    const cyanGlow = getStdMat('#60A5FA', { emissive: '#3B82F6', emissiveIntensity: 1.65 });
    // Armored ground mooring pad + central support pylon holding the hovering Helicarrier deck
    addPart(root, cylGeo(2.3, 2.6, 0.4, 8), darkMetal, 0, 0.2, 0);
    addPart(root, cylGeo(0.55, 0.85, 2.5, 8), steelMat, 0, 1.5, 0);
    // Hovering Twin-Deck Helicarrier Superstructure
    const deck = new THREE.Group();
    deck.position.set(0, 3.1, 0);
    addPart(deck, boxGeo(5.6, 0.65, 2.6), priMat, 0, 0, 0);
    addPart(deck, boxGeo(4.8, 0.14, 1.65), secMat, 0.2, 0.4, -0.3);
    addPart(deck, boxGeo(1.35, 1.15, 0.85), darkMetal, -1.1, 0.9, 0.85); // Carrier bridge island
    const radar = addPart(deck, boxGeo(0.18, 0.14, 1.0), cyanGlow, -1.1, 1.72, 0.85);
    root.userData.spinPivot = radar;
    // Quad giant ducted tilt-thrusters with glowing repulsor rotors
    const wingRotors: THREE.Object3D[] = [];
    for (const [tx, tz] of [[-1.9, -1.85], [1.9, -1.85], [-1.9, 1.85], [1.9, 1.85]]) {
      addPart(deck, torusGeo(0.68, 0.14, 8, 16), steelMat, tx, -0.05, tz, Math.PI / 2, 0, 0);
      const fan = new THREE.Group();
      fan.position.set(tx, -0.05, tz);
      addPart(fan, boxGeo(1.15, 0.06, 0.16), cyanGlow, 0, 0, 0);
      addPart(fan, boxGeo(0.16, 0.06, 1.15), cyanGlow, 0, 0, 0);
      deck.add(fan);
      wingRotors.push(fan);
    }
    root.userData.wingRotors = wingRotors;
    if (bottomLevel >= 1) {
      // Bomber squadron bay underbelly rack
      addPart(deck, boxGeo(2.4, 0.35, 1.4), getStdMat('#F97316', { emissive: '#EA580C', emissiveIntensity: 1.1 }), 0.6, -0.45, 0);
    }
    root.add(deck);
    root.userData.bobPivot = deck;
    root.userData.muzzleLocal = new THREE.Vector3(2.5, 3.3, 0);
    return root;
  }

  if (def.id === 'zeppelin_dock') {
    const amberGlow = getStdMat('#F59E0B', { emissive: '#D97706', emissiveIntensity: 1.45 });
    const radarGlow = getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 1.7 });
    // Ground Mooring Mast & Winch Platform
    addPart(root, cylGeo(1.85, 2.2, 0.45, 8), darkMetal, 0, 0.22, 0);
    addPart(root, cylGeo(0.28, 0.52, 3.2, 8), steelMat, 0, 1.9, 0);
    addPart(root, cylGeo(0.06, 0.06, 2.4, 6), brassMat, 0, 4.1, 0);

    if (bottomLevel > topLevel && bottomLevel >= 1) {
      // Bottom Path: Tethered Steel-Net Barrage Balloons
      for (const [bx, by, bz] of [[-1.1, 5.2, -0.9], [1.2, 5.8, 0.8], [0, 6.4, -0.1]]) {
        addPart(root, cylGeo(0.03, 0.03, by - 2.0, 5), steelMat, bx * 0.5, by * 0.5 + 0.6, bz * 0.5);
        const gasbag = addPart(root, sphereGeo(0.95, 12, 10), priMat, bx, by, bz);
        gasbag.scale.set(1.45, 0.88, 0.88);
        addPart(root, torusGeo(0.85, 0.07, 6, 14), amberGlow, bx, by, bz, 0, Math.PI / 2, 0);
      }
    } else {
      // Base / Top Path: Armored Sensor Zeppelin moored overhead
      const blimp = new THREE.Group();
      blimp.position.set(0, 5.4, 0);
      const envelope = addPart(blimp, sphereGeo(1.35, 14, 10), priMat, 0, 0, 0);
      envelope.scale.set(2.35, 0.86, 0.88);
      addPart(blimp, torusGeo(1.2, 0.08, 6, 18), brassMat, 0, 0, 0, 0, Math.PI / 2, 0);
      addPart(blimp, boxGeo(2.0, 0.65, 0.9), darkMetal, 0, -1.25, 0);
      addPart(blimp, boxGeo(0.22, 1.35, 2.5), secMat, -2.2, 0, 0);
      if (topLevel >= 1) {
        const sensor = addPart(blimp, sphereGeo(0.45, 10, 8), radarGlow, 0.9, -1.45, 0);
        root.userData.spinPivot = sensor;
      }
      root.add(blimp);
      root.userData.bobPivot = blimp;
    }
    root.userData.muzzleLocal = new THREE.Vector3(0, 5.4, 0);
    return root;
  }

  if (def.id === 'awacs_command') {
    const cyanGlow = getStdMat('#22D3EE', { emissive: '#06B6D4', emissiveIntensity: 1.75 });
    addPart(root, cylGeo(1.9, 2.2, 0.35, 8), darkMetal, 0, 0.18, 0);
    addPart(root, cylGeo(0.32, 0.5, 2.6, 8), steelMat, 0, 1.5, 0);
    const plane = new THREE.Group();
    plane.position.set(0, 3.2, 0);
    addPart(plane, boxGeo(4.0, 0.72, 0.92), secMat, 0, 0, 0);
    addPart(plane, coneGeo(0.46, 1.15, 4), priMat, 2.5, 0, 0, 0, Math.PI / 4, -Math.PI / 2);
    addPart(plane, boxGeo(1.3, 0.14, 4.6), priMat, 0.1, 0.12, 0);
    addPart(plane, boxGeo(0.65, 0.85, 0.16), priMat, -1.75, 0.65, 0);
    // Signature Spinning AWACS Rotodome Strut & Disc
    addPart(plane, boxGeo(0.25, 0.6, 0.25), darkMetal, -0.35, 0.58, 0);
    const dome = new THREE.Group();
    dome.position.set(-0.35, 0.98, 0);
    addPart(dome, cylGeo(1.2, 1.2, 0.24, 16), priMat, 0, 0, 0);
    addPart(dome, boxGeo(2.3, 0.14, 0.32), cyanGlow, 0, 0.12, 0);
    plane.add(dome);
    root.userData.spinPivot = dome;
    root.add(plane);
    root.userData.bobPivot = plane;
    root.userData.muzzleLocal = new THREE.Vector3(0, 4.2, 0);
    return root;
  }

  if (def.id === 'stealth_interceptor') {
    const limeGlow = getStdMat('#A3E635', { emissive: '#84CC16', emissiveIntensity: 1.75 });
    addPart(root, boxGeo(3.6, 0.34, 3.6), darkMetal, 0, 0.17, 0);
    const jet = new THREE.Group();
    jet.position.set(0, 2.2, 0);
    addPart(jet, boxGeo(3.5, 0.45, 0.95), priMat, 0, 0, 0);
    addPart(jet, coneGeo(0.48, 1.35, 4), priMat, 2.3, 0, 0, 0, Math.PI / 4, -Math.PI / 2);
    addPart(jet, boxGeo(1.7, 0.1, 3.9), priMat, -0.25, 0, 0); // Angular delta wings
    addPart(jet, boxGeo(0.85, 0.34, 0.55), limeGlow, 0.95, 0.26, 0);
    // Canted stealth V-tail
    addPart(jet, boxGeo(0.55, 0.72, 0.1), secMat, -1.45, 0.45, -0.45, 0.35, 0, 0);
    addPart(jet, boxGeo(0.55, 0.72, 0.1), secMat, -1.45, 0.45, 0.45, -0.35, 0, 0);
    if (bottomLevel >= 1) {
      addPart(jet, boxGeo(0.95, 0.25, 1.6), limeGlow, -0.2, -0.28, 0);
    }
    root.add(jet);
    root.userData.turretPivot = jet;
    root.userData.muzzleMesh = addMuzzleFlash(jet, 2.5, 0, 0, '#A3E635');
    root.userData.muzzleLocal = new THREE.Vector3(2.5, 2.2, 0);
    return root;
  }

  if (def.id === 'aircraft_carrier') {
    const deckMat = getStdMat('#334155', { metalness: 0.45, roughness: 0.7 });
    const stripeMat = getStdMat('#FACC15', { emissive: '#EAB308', emissiveIntensity: 0.65 });
    const jetGlow = getStdMat('#A78BFA', { emissive: '#8B5CF6', emissiveIntensity: 1.5 });
    // Massive Flat-Top Naval Carrier Hull
    addPart(root, boxGeo(6.4, 1.25, 2.65), priMat, 0, 0.62, 0);
    addPart(root, boxGeo(7.0, 0.24, 3.35), deckMat, 0.1, 1.38, 0);
    addPart(root, boxGeo(6.4, 0.06, 0.18), stripeMat, 0.1, 1.52, -0.35);
    addPart(root, boxGeo(6.4, 0.06, 0.18), stripeMat, 0.1, 1.52, 0.35);
    // Starboard Island Superstructure & Spinning Radar
    addPart(root, boxGeo(1.75, 1.45, 0.78), secMat, -0.9, 2.15, -1.15);
    addPart(root, boxGeo(1.2, 0.36, 0.65), jetGlow, -0.7, 2.55, -1.15);
    const radar = addPart(root, boxGeo(0.18, 0.18, 1.15), jetGlow, -0.9, 3.15, -1.15);
    root.userData.spinPivot = radar;
    // Parked Carrier Jets on Flight Deck
    for (const [jx, jz] of [[-1.9, 0.55], [0.8, -0.45], [2.1, 0.4]]) {
      addPart(root, boxGeo(1.15, 0.22, 0.32), secMat, jx, 1.64, jz);
      addPart(root, boxGeo(0.45, 0.08, 1.05), jetGlow, jx - 0.1, 1.64, jz);
    }
    root.userData.muzzleLocal = new THREE.Vector3(2.8, 1.8, 0);
    return root;
  }

  if (def.id === 'submarine_pen') {
    const concMat = getStdMat('#475569', { roughness: 0.88, metalness: 0.2 });
    const waterGlow = getStdMat('#22D3EE', { emissive: '#06B6D4', emissiveIntensity: 1.5 });
    // Reinforced Naval Concrete U-Boat Bunker
    addPart(root, boxGeo(5.2, 0.55, 4.4), darkMetal, 0, 0.28, 0);
    addPart(root, boxGeo(4.6, 2.15, 1.1), concMat, -0.1, 1.55, -1.45);
    addPart(root, boxGeo(4.6, 2.15, 1.1), concMat, -0.1, 1.55, 1.45);
    addPart(root, boxGeo(4.8, 0.65, 4.1), concMat, -0.1, 2.85, 0);
    // Drydocked Submarine inside bay + Gantry Beacon
    addPart(root, cylGeo(0.48, 0.48, 3.1, 10), priMat, 0.2, 0.95, 0, 0, 0, Math.PI / 2);
    addPart(root, boxGeo(0.75, 0.55, 0.42), secMat, 0.4, 1.45, 0);
    const beacon = addPart(root, boxGeo(0.25, 0.25, 1.2), waterGlow, 1.8, 3.35, 0);
    root.userData.spinPivot = beacon;
    root.userData.muzzleLocal = new THREE.Vector3(2.4, 1.2, 0);
    return root;
  }

  if (def.id === 'coastal_battery') {
    const orangeGlow = getStdMat('#FB923C', { emissive: '#EA580C', emissiveIntensity: 1.5 });
    addPart(root, cylGeo(2.0, 2.35, 0.55, 8), darkMetal, 0, 0.28, 0);
    addPart(root, cylGeo(1.5, 1.8, 1.1, 8), priMat, 0, 1.0, 0);
    const turret = new THREE.Group();
    turret.position.set(0, 1.65, 0);
    const weaponPivot = new THREE.Group();
    turret.add(weaponPivot);
    addPart(weaponPivot, boxGeo(2.15, 0.95, 1.85), secMat, -0.15, 0.45, 0);
    if (bottomLevel >= 1 && bottomLevel > topLevel) {
      // Flak Mount quad elevated barrels
      for (const mz of [-0.45, 0.45]) {
        for (const my of [0.45, 0.85]) {
          addPart(weaponPivot, cylGeo(0.11, 0.14, 2.3, 8), darkMetal, 1.35, my, mz, 0, 0, 1.2);
        }
      }
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.4, 0.8, 0, '#38BDF8');
    } else {
      // Heavy Shore Rail Gun
      addPart(weaponPivot, cylGeo(0.22, 0.26, 3.2, 10), darkMetal, 1.75, 0.55, 0, 0, 0, Math.PI / 2);
      addPart(weaponPivot, boxGeo(2.6, 0.16, 0.45), orangeGlow, 1.45, 0.55, 0);
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 3.4, 0.55, 0, '#FDBA74');
    }
    root.add(turret);
    root.userData.turretPivot = turret;
    root.userData.weaponPivot = weaponPivot;
    root.userData.muzzleLocal = new THREE.Vector3(3.2, 2.2, 0);
    return root;
  }

  if (def.id === 'hydro_mine_field') {
    const mineGlow = getStdMat('#F97316', { emissive: '#EA580C', emissiveIntensity: 1.6 });
    addPart(root, cylGeo(1.7, 1.95, 0.45, 8), darkMetal, 0, 0.22, 0);
    addPart(root, cylGeo(0.9, 1.15, 1.25, 8), priMat, 0, 1.0, 0);
    const rack = new THREE.Group();
    rack.position.set(0, 1.95, 0);
    addPart(rack, cylGeo(0.75, 0.75, 0.5, 8), secMat, 0, 0, 0);
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      addPart(rack, sphereGeo(0.32, 8, 6), mineGlow, Math.cos(ang) * 1.15, -0.35, Math.sin(ang) * 1.15);
    }
    root.add(rack);
    root.userData.spinPivot = rack;
    root.userData.muzzleLocal = new THREE.Vector3(0, 2.1, 0);
    return root;
  }

  // Warhammer 40k: Imperial Bastion (Top: Cadian Fortress & Leman Russ Tank Bay | Bottom: Krieg Trench & Earthshaker Artillery)
  if (def.id === 'imperial_bastion') {
    const concMat = getStdMat('#475569', { roughness: 0.85, metalness: 0.25 });
    const isBottom = bottomLevel >= 2 && bottomLevel > topLevel;
    const isTop = topLevel >= 2 && topLevel >= bottomLevel;
    const cadianGreen = getStdMat('#166534', { roughness: 0.7 });
    const kriegGrey = getStdMat('#64748B', { roughness: 0.85 });
    const aquilaGold = getStdMat('#FACC15', { metalness: 0.85, roughness: 0.24 });

    addPart(root, boxGeo(4.8, 0.48, 4.6), darkMetal, 0, 0.24, 0);
    addPart(root, boxGeo(3.6, 2.15, 3.2), isBottom ? kriegGrey : concMat, -0.25, 1.52, 0);
    // Gothic Aquila Battlements
    for (const [bx, bz] of [[-1.7, -1.3], [-1.7, 1.3], [1.2, -1.3], [1.2, 1.3]]) {
      addPart(root, boxGeo(0.55, 2.6, 0.55), darkMetal, bx, 1.75, bz);
    }
    addPart(root, boxGeo(0.28, 0.48, 1.6), aquilaGold, 1.6, 2.25, 0);

    if (isBottom) {
      // Death Korps of Krieg Trench Sandbags & Heavy Earthshaker Siege Barrel
      const sandbagMat = getStdMat('#78716C', { roughness: 0.92 });
      addPart(root, boxGeo(0.8, 0.75, 4.2), sandbagMat, 1.85, 0.78, 0);
      addPart(root, cylGeo(0.06, 0.06, 2.6, 6), steelMat, -1.2, 3.4, 1.2);
      addPart(root, boxGeo(0.06, 0.85, 1.15), getStdMat('#94A3B8'), -1.2, 4.2, 0.65);

      const turret = new THREE.Group();
      turret.position.set(-0.15, 2.65, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(1.8, 1.0, 1.7), kriegGrey, -0.1, 0.5, 0);
      addPart(weaponPivot, cylGeo(0.3, 0.38, 3.5, 10), darkMetal, 1.5, 1.25, 0, 0, 0, 1.05);
      addPart(weaponPivot, cylGeo(0.4, 0.4, 0.4, 10), aquilaGold, 2.8, 1.9, 0, 0, 0, 1.05);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 3.1, 2.05, 0, '#F59E0B');
      root.userData.muzzleLocal = new THREE.Vector3(3.1, 4.7, 0);
    } else if (isTop) {
      // Cadian Fortress Banners + Leman Russ Tank Bay Portal + Heavy Bolter Cupola
      addPart(root, boxGeo(0.45, 1.55, 1.75), cadianGreen, 1.52, 1.25, 0);
      addPart(root, boxGeo(0.25, 1.25, 1.4), darkMetal, 1.72, 1.1, 0);
      // Cadian Banners on flanks
      for (const bz of [-1.7, 1.7]) {
        addPart(root, cylGeo(0.05, 0.05, 2.4, 6), aquilaGold, 0.6, 3.4, bz);
        addPart(root, boxGeo(0.06, 1.1, 0.72), cadianGreen, 0.6, 3.9, bz * 0.85);
      }
      const turret = new THREE.Group();
      turret.position.set(-0.2, 2.7, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(1.7, 0.85, 1.5), cadianGreen, 0, 0.42, 0);
      addPart(weaponPivot, cylGeo(0.16, 0.2, 2.2, 8), darkMetal, 1.45, 0.45, -0.35, 0, 0, Math.PI / 2);
      addPart(weaponPivot, cylGeo(0.16, 0.2, 2.2, 8), darkMetal, 1.45, 0.45, 0.35, 0, 0, Math.PI / 2);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.65, 0.45, 0, '#FACC15');
      root.userData.muzzleLocal = new THREE.Vector3(2.65, 3.15, 0);
    } else {
      // Base Aquila Heavy Bolter Cupola
      const turret = new THREE.Group();
      turret.position.set(0, 2.65, 0);
      addPart(turret, boxGeo(1.4, 0.75, 1.35), priMat, 0, 0.35, 0);
      addPart(turret, cylGeo(0.15, 0.18, 1.9, 8), darkMetal, 1.2, 0.38, 0, 0, 0, Math.PI / 2);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.muzzleMesh = addMuzzleFlash(turret, 2.25, 0.38, 0, '#FACC15');
      root.userData.muzzleLocal = new THREE.Vector3(2.25, 3.05, 0);
    }
    return root;
  }

  // Warhammer 40k: Astartes Strike Beacon (Top: Terminator Heavy Bolter & Cyclone Missiles | Bottom: Storm Shield & Orbital Lance)
  if (def.id === 'astartes_strike_beacon') {
    const plasmaGlow = getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 1.8 });
    const goldMat = getStdMat('#FACC15', { metalness: 0.88, roughness: 0.22 });
    addPart(root, cylGeo(1.65, 1.95, 0.45, 8), darkMetal, 0, 0.22, 0);
    addPart(root, cylGeo(0.75, 1.05, 1.8, 6), priMat, 0, 1.3, 0);
    const halo = addPart(root, torusGeo(1.15, 0.08, 6, 18), goldMat, 0, 2.55, 0, Math.PI / 2, 0, 0);
    root.userData.spinPivot = halo;
    if (bottomLevel >= 2 && bottomLevel > topLevel) {
      addPart(root, boxGeo(0.22, 1.65, 1.15), plasmaGlow, 1.05, 1.35, 0);
      addPart(root, cylGeo(0.14, 0.18, 2.6, 8), goldMat, -0.7, 2.55, 0);
      addPart(root, sphereGeo(0.32, 8, 8), plasmaGlow, -0.7, 3.9, 0);
    } else if (topLevel >= 2) {
      for (const pz of [-0.95, 0.95]) {
        addPart(root, boxGeo(0.95, 0.65, 0.55), secMat, 0, 2.05, pz);
        addPart(root, cylGeo(0.12, 0.12, 0.9, 6), darkMetal, 0.65, 2.05, pz, 0, 0, Math.PI / 2);
      }
    } else {
      addPart(root, coneGeo(0.42, 1.2, 6), plasmaGlow, 0, 2.8, 0);
    }
    root.userData.muzzleLocal = new THREE.Vector3(0, 3.2, 0);
    return root;
  }

  switch (silhouette) {
    case 'soldier':
      buildR6Soldier(
        root,
        primaryColor,
        secondaryColor,
        accentColor,
        def.id.includes('shotgun') ? 'shotgun' : 'rifle',
        tierScale,
        isGatlingTower
      );
      break;
    case 'heavy':
      buildR6Soldier(root, primaryColor, secondaryColor, accentColor, 'heavy', tierScale, true);
      break;
    case 'sniper':
      buildR6Soldier(root, primaryColor, secondaryColor, accentColor, 'sniper', tierScale);
      break;
    case 'medic':
      buildR6Soldier(root, primaryColor, secondaryColor, accentColor, 'medic', tierScale);
      break;
    case 'slammer':
      buildR6Soldier(root, primaryColor, secondaryColor, accentColor, 'hammer', tierScale);
      break;

    // =====================================================
    // FROSTPUNK SILHOUETTES (8 Dedicated 3D Victorian/Arctic Towers)
    // =====================================================
    case 'climber': {
      // Mountain Climber in fur-trimmed winter parka + dual ice picks + grapple pack
      const furMat = getStdMat('#E2E8F0', { roughness: 0.9 });
      const pitonMat = bottomLevel >= 1
        ? getStdMat('#FB923C', { emissive: '#EA580C', emissiveIntensity: 1.5 })
        : getStdMat('#7DD3FC', { metalness: 0.7, roughness: 0.25 });

      addPart(root, cylGeo(1.15, 1.35, 0.25, 8), darkMetal, 0, 0.12, 0);
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.25, 0);
      root.add(pivot);
      root.userData.turretPivot = pivot;

      // Legs
      addPart(pivot, boxGeo(0.52, 0.92, 0.45), darkMetal, 0, 0.46, -0.28);
      addPart(pivot, boxGeo(0.52, 0.92, 0.45), darkMetal, 0, 0.46, 0.28);

      const torso = new THREE.Group();
      torso.position.set(0, 0.95, 0);
      pivot.add(torso);
      root.userData.torsoPivot = torso;

      // Parka torso + fur hood collar + grapple backpack
      addPart(torso, boxGeo(0.72, 1.1, 1.18), priMat, 0, 0.55, 0);
      addPart(torso, boxGeo(0.85, 0.3, 1.28), furMat, 0, 1.05, 0);
      addPart(torso, boxGeo(0.7, 0.72, 0.7), secMat, 0, 1.46, 0);
      addPart(torso, boxGeo(0.2, 0.22, 0.56), accMat, 0.36, 1.5, 0);
      if (topLevel >= 2) {
        addPart(torso, cylGeo(0.28, 0.28, 0.55, 8), brassMat, -0.55, 0.72, 0, Math.PI / 2, 0, 0);
      }

      // Dual Animated Ice-Pick Arms
      const armL = new THREE.Group();
      armL.position.set(0.2, 0.85, -0.78);
      addPart(armL, boxGeo(0.9, 0.36, 0.36), priMat, 0.35, 0, 0);
      addPart(armL, cylGeo(0.06, 0.06, 1.05, 6), darkMetal, 0.85, 0.25, 0, 0, 0, -0.35);
      addPart(armL, coneGeo(0.14, 0.55, 5), pitonMat, 1.12, 0.65, 0, 0, 0, -Math.PI / 2);
      torso.add(armL);
      root.userData.leftArm = armL;

      const armR = new THREE.Group();
      armR.position.set(0.2, 0.85, 0.78);
      addPart(armR, boxGeo(0.9, 0.36, 0.36), priMat, 0.35, 0, 0);
      addPart(armR, cylGeo(0.06, 0.06, 1.05, 6), darkMetal, 0.85, 0.25, 0, 0, 0, -0.35);
      addPart(armR, coneGeo(0.14, 0.55, 5), pitonMat, 1.12, 0.65, 0, 0, 0, -Math.PI / 2);
      torso.add(armR);
      root.userData.rightArm = armR;

      root.userData.muzzleLocal = new THREE.Vector3(1.2, 1.75, 0);
      break;
    }

    case 'rifler': {
      // Mountaineer Rifler behind sandbags with long bolt-action rifle & flare tube
      addPart(root, cylGeo(1.4, 1.6, 0.25, 8), darkMetal, 0, 0.12, 0);
      addPart(root, torusGeo(1.25, 0.28, 6, 12), getStdMat('#94A3B8', { roughness: 0.9 }), 0, 0.35, 0, Math.PI / 2, 0, 0);

      const pivot = new THREE.Group();
      pivot.position.set(0, 0.25, 0);
      root.add(pivot);
      root.userData.turretPivot = pivot;

      addPart(pivot, boxGeo(0.55, 0.92, 0.45), darkMetal, 0, 0.46, -0.28);
      addPart(pivot, boxGeo(0.55, 0.92, 0.45), darkMetal, 0, 0.46, 0.28);
      const torso = new THREE.Group();
      torso.position.set(0, 0.95, 0);
      pivot.add(torso);
      root.userData.torsoPivot = torso;

      addPart(torso, boxGeo(0.7, 1.05, 1.12), priMat, 0, 0.52, 0);
      addPart(torso, boxGeo(0.7, 0.72, 0.7), secMat, 0, 1.4, 0);
      addPart(torso, boxGeo(0.95, 0.26, 0.95), darkMetal, 0, 1.72, 0); // Fur/ushanka cap
      addPart(torso, boxGeo(0.18, 0.2, 0.56), accMat, 0.36, 1.44, 0);

      const weaponPivot = new THREE.Group();
      weaponPivot.position.set(0.15, 0.62, 0);
      torso.add(weaponPivot);
      root.userData.weaponPivot = weaponPivot;

      addPart(weaponPivot, boxGeo(0.9, 0.36, 0.36), priMat, 0.35, 0, 0.68);
      addPart(weaponPivot, boxGeo(0.9, 0.36, 0.36), priMat, 0.35, 0, -0.68);
      addPart(weaponPivot, boxGeo(1.3, 0.22, 0.22), getStdMat('#78350F'), 0.95, 0.05, 0.16);
      addPart(weaponPivot, cylGeo(0.06, 0.08, 1.7, 6), darkMetal, 1.95, 0.08, 0.16, 0, 0, Math.PI / 2);
      // Shoulder flare launcher
      addPart(torso, cylGeo(0.14, 0.14, 0.85, 8), brassMat, -0.15, 1.12, -0.58, 0, 0, -0.6);

      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.85, 0.08, 0.16, accentColor);
      root.userData.muzzleLocal = new THREE.Vector3(2.9, 1.9, 0.16);
      break;
    }

    case 'camp': {
      // Workers' Camp: Warm glowing timber tent + central coal brazier + crate stack
      const woodMat = getStdMat('#78350F', { roughness: 0.88 });
      const canvasMat = getStdMat(primaryColor, { roughness: 0.85 });
      const flameMat = getStdMat('#FF7A1A', {
        emissive: '#FF5500',
        emissiveIntensity: 2.0,
        roughness: 0.2,
      });

      addPart(root, boxGeo(4.4, 0.38, 4.4), darkMetal, 0, 0.19, 0);
      // Tent roof & walls
      addPart(root, coneGeo(2.15, 2.2, 4), canvasMat, -0.65, 1.9, -0.35, 0, Math.PI / 4, 0);
      addPart(root, boxGeo(2.5, 1.1, 2.5), woodMat, -0.65, 0.9, -0.35);
      // Glowing warm tent doorway
      addPart(root, boxGeo(0.3, 0.9, 0.95), flameMat, 0.55, 0.85, -0.35);

      // Coal Brazier Pit on corner
      addPart(root, cylGeo(0.68, 0.5, 0.55, 8), darkMetal, 1.25, 0.65, 1.05);
      const flameCore = addPart(root, coneGeo(0.45, 0.85, 6), flameMat, 1.25, 1.22, 1.05);
      root.userData.flameCore = flameCore;

      // Coal crates
      addPart(root, boxGeo(0.75, 0.65, 0.75), woodMat, -1.35, 0.7, 1.35);
      addPart(root, boxGeo(0.6, 0.55, 0.6), darkMetal, -0.65, 0.65, 1.45);
      root.userData.muzzleLocal = new THREE.Vector3(0, 2.2, 0);
      break;
    }

    case 'dreadnought': {
      // Winter Siege Dreadnought Fortification: Heavy armored turret + boiler smokestacks + coal glow
      const emberMat = getStdMat('#FF6B00', { emissive: '#FF5500', emissiveIntensity: 1.8 });
      addPart(root, boxGeo(4.6, 0.65, 4.6), darkMetal, 0, 0.32, 0);
      addPart(root, boxGeo(3.6, 1.35, 3.6), priMat, 0, 1.25, 0);
      // Glowing Furnace Grate
      addPart(root, boxGeo(3.7, 0.45, 1.5), emberMat, 0, 1.05, 0);
      // Twin Steam Stacks
      addPart(root, cylGeo(0.32, 0.4, 2.1, 8), darkMetal, -1.2, 2.6, -1.1);
      addPart(root, cylGeo(0.32, 0.4, 2.1, 8), darkMetal, -1.2, 2.6, 1.1);

      const turret = new THREE.Group();
      turret.position.set(0.25, 2.0, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(2.3, 1.15, 2.0), secMat, -0.1, 0.58, 0);
      addPart(weaponPivot, cylGeo(0.2, 0.24, 2.7, 8), brassMat, 1.55, 0.65, -0.45, 0, 0, Math.PI / 2);
      addPart(weaponPivot, cylGeo(0.2, 0.24, 2.7, 8), brassMat, 1.55, 0.65, 0.45, 0, 0, Math.PI / 2);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.95, 0.65, 0, '#FB923C');
      root.userData.muzzleLocal = new THREE.Vector3(3.0, 2.65, 0);
      break;
    }

    case 'captain': {
      // Brass Command Podium + Cloaked Captain + Banner + Command Halo
      addPart(root, cylGeo(1.75, 2.05, 0.6, 8), darkMetal, 0, 0.3, 0);
      addPart(root, cylGeo(1.25, 1.45, 0.8, 8), brassMat, 0, 0.95, 0);
      const halo = addPart(root, torusGeo(1.75, 0.08, 6, 20), accMat, 0, 1.45, 0, Math.PI / 2, 0, 0);
      root.userData.spinPivot = halo;

      const pivot = new THREE.Group();
      pivot.position.set(0, 1.35, 0);
      root.add(pivot);
      root.userData.turretPivot = pivot;

      addPart(pivot, boxGeo(0.55, 0.85, 0.45), darkMetal, 0, 0.42, -0.26);
      addPart(pivot, boxGeo(0.55, 0.85, 0.45), darkMetal, 0, 0.42, 0.26);
      const torso = new THREE.Group();
      torso.position.set(0, 0.85, 0);
      pivot.add(torso);
      root.userData.torsoPivot = torso;

      addPart(torso, boxGeo(0.75, 1.1, 1.2), priMat, 0, 0.55, 0);
      addPart(torso, boxGeo(0.7, 0.7, 0.7), secMat, 0, 1.45, 0);
      addPart(torso, boxGeo(0.95, 0.35, 0.95), brassMat, 0, 1.78, 0); // Officer peaked cap
      addPart(torso, boxGeo(0.18, 0.2, 0.54), accMat, 0.36, 1.48, 0);
      // Command Flagstaff
      addPart(torso, cylGeo(0.06, 0.06, 2.6, 6), brassMat, -0.45, 1.4, -0.65);
      addPart(torso, boxGeo(0.06, 0.75, 1.1), accMat, -0.45, 2.3, -1.15);

      const weaponPivot = new THREE.Group();
      weaponPivot.position.set(0.2, 0.65, 0);
      torso.add(weaponPivot);
      root.userData.weaponPivot = weaponPivot;
      addPart(weaponPivot, boxGeo(0.75, 0.24, 0.2), darkMetal, 0.6, 0.05, 0.45);
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 1.05, 0.05, 0.45, accentColor);
      root.userData.muzzleLocal = new THREE.Vector3(1.1, 2.8, 0.45);
      break;
    }

    case 'automaton_factory': {
      // Victorian Automaton Foundry: Top (Twin-Furnace & Steam Cannons) vs Bottom (Overclocked Sawblade Strider Bay)
      const isTopPath = topLevel >= 2 && topLevel >= bottomLevel;
      const isBottomPath = bottomLevel >= 2 && bottomLevel > topLevel;
      const emberMat = getStdMat(isBottomPath ? '#38BDF8' : '#FF7A1A', {
        emissive: isBottomPath ? '#0EA5E9' : '#FF5500',
        emissiveIntensity: 1.75,
      });
      const beaconMat = new THREE.MeshStandardMaterial({
        color: '#EF4444',
        emissive: '#EF4444',
        emissiveIntensity: 0.1,
        roughness: 0.2,
      });

      addPart(root, boxGeo(4.8, 0.5, 4.8), darkMetal, 0, 0.25, 0);
      addPart(root, boxGeo(4.0, 2.5, 3.8), priMat, -0.2, 1.7, 0);
      addPart(root, boxGeo(4.3, 0.45, 4.1), brassMat, -0.2, 3.1, 0);

      // Glowing Foundry Doors (+X opening)
      const forgeDoor = addPart(root, boxGeo(0.35, 1.65, 2.2), emberMat, 1.75, 1.35, 0);
      root.userData.forgeDoor = forgeDoor;

      // 3 Vertical Steam Pistons on Roof
      const pistons: THREE.Object3D[] = [];
      for (let p = 0; p < 3; p++) {
        const pz = (p - 1) * 1.1;
        addPart(root, cylGeo(0.38, 0.42, 0.85, 8), darkMetal, -0.4, 3.65, pz);
        const rod = addPart(root, cylGeo(0.2, 0.2, 1.5, 8), brassMat, -0.4, 4.35, pz);
        pistons.push(rod);
      }
      root.userData.pistons = pistons;

      if (isTopPath) {
        // Twin Furnace Smokestacks + Roof-Mounted Brass Steam Cannon Turrets
        addPart(root, cylGeo(0.34, 0.45, 2.6, 8), darkMetal, -1.6, 4.2, -1.25);
        addPart(root, cylGeo(0.34, 0.45, 2.6, 8), darkMetal, -1.6, 4.2, 1.25);
        const turret = new THREE.Group();
        turret.position.set(0.75, 3.35, 0);
        addPart(turret, boxGeo(1.2, 0.65, 1.35), brassMat, 0, 0.3, 0);
        addPart(turret, cylGeo(0.18, 0.22, 1.9, 8), darkMetal, 1.2, 0.35, -0.38, 0, 0, Math.PI / 2);
        addPart(turret, cylGeo(0.18, 0.22, 1.9, 8), darkMetal, 1.2, 0.35, 0.38, 0, 0, Math.PI / 2);
        root.add(turret);
        root.userData.turretPivot = turret;
      } else if (isBottomPath) {
        // Overclocked Sawblade Assembly Rig + Spinning Grand Sawblade + Glowing Reactor Core
        const sawRig = new THREE.Group();
        sawRig.position.set(0.8, 3.85, 0);
        addPart(sawRig, cylGeo(1.15, 1.15, 0.14, 12), steelMat, 0, 0, 0);
        addPart(sawRig, boxGeo(2.5, 0.16, 0.22), emberMat, 0, 0, 0);
        addPart(sawRig, boxGeo(0.22, 0.16, 2.5), emberMat, 0, 0, 0);
        root.add(sawRig);
        root.userData.spinPivot = sawRig;
        addPart(root, sphereGeo(0.75, 10, 8), emberMat, -1.35, 3.7, 0);
      }

      // Red Lockout Warning Beacon
      const beacon = new THREE.Mesh(sphereGeo(0.45, 10, 8), beaconMat);
      beacon.position.set(1.25, 3.65, 1.25);
      root.add(beacon);
      root.userData.warningBeacon = beacon;

      // Chief Engineer Helper Figure standing beside doorway with Hammer
      const engGroup = new THREE.Group();
      engGroup.position.set(2.35, 0.45, 1.35);
      addPart(engGroup, boxGeo(0.45, 0.72, 0.75), brassMat, 0, 0.65, 0);
      addPart(engGroup, boxGeo(0.48, 0.48, 0.48), secMat, 0, 1.25, 0);
      const engArm = new THREE.Group();
      engArm.position.set(0.1, 0.85, 0.5);
      addPart(engArm, boxGeo(0.6, 0.22, 0.22), brassMat, 0.3, 0, 0);
      addPart(engArm, cylGeo(0.05, 0.05, 0.7, 6), darkMetal, 0.6, 0.25, 0);
      addPart(engArm, boxGeo(0.32, 0.22, 0.22), steelMat, 0.6, 0.6, 0);
      engGroup.add(engArm);
      root.add(engGroup);
      root.userData.engineerGroup = engGroup;
      root.userData.engineerArm = engArm;

      root.userData.muzzleLocal = new THREE.Vector3(2.0, 1.5, 0);
      break;
    }

    case 'balloon': {
      // Scout Balloon: Ground winch + rope tether down to ground + wicker gondola + flickering burner + gasbag
      const balloonEnvelopeMat = getStdMat(primaryColor, { roughness: 0.65, metalness: 0.1 });
      const flameMat = getStdMat('#FF8C1A', { emissive: '#FF5500', emissiveIntensity: 2.2 });

      // Gondola & Sky-Harpoon at local y=0 (Battlefield3D lifts Air towers to AIR_BASE_HEIGHT)
      const gond = new THREE.Group();
      root.add(gond);
      root.userData.gondolaGroup = gond;

      addPart(gond, boxGeo(1.75, 0.85, 1.45), getStdMat('#78350F'), 0, 0.1, 0);
      // 4 Ropes up to Balloon
      for (const sx of [-0.7, 0.7]) {
        for (const sz of [-0.55, 0.55]) {
          addPart(gond, cylGeo(0.04, 0.04, 2.3, 5), brassMat, sx * 1.1, 1.45, sz * 1.1);
        }
      }
      // Flickering Gas Burner
      const burner = addPart(gond, coneGeo(0.28, 0.65, 6), flameMat, 0, 1.2, 0);
      root.userData.burnerFlame = burner;

      // Balloon Gasbag Envelope + Brass Rib Bands
      addPart(gond, sphereGeo(2.05, 14, 12), balloonEnvelopeMat, 0, 3.85, 0);
      addPart(gond, torusGeo(2.05, 0.08, 6, 18), brassMat, 0, 3.85, 0, Math.PI / 2, 0, 0);
      addPart(gond, torusGeo(1.7, 0.08, 6, 16), accMat, 0, 2.8, 0, Math.PI / 2, 0, 0);

      // Hanging Turret Harpoon / Spotlight
      const turret = new THREE.Group();
      turret.position.set(0, -0.45, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(0.8, 0.4, 0.6), darkMetal, 0, 0, 0);
      addPart(weaponPivot, cylGeo(0.1, 0.12, 1.5, 6), brassMat, 0.8, 0, 0, 0, 0, Math.PI / 2);
      gond.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 1.65, 0, 0, accentColor);

      // Ground Tether Cable reaching down to Ground Level
      const tether = addPart(
        root,
        cylGeo(0.06, 0.06, AIR_BASE_HEIGHT, 6),
        brassMat,
        0,
        -AIR_BASE_HEIGHT / 2,
        0,
        0,
        0,
        0,
        false
      );
      root.userData.tetherMesh = tether;
      root.userData.muzzleLocal = new THREE.Vector3(1.65, -0.45, 0);
      break;
    }

    case 'steam_hub': {
      // Riveted Brass Steam Hub Tower with glowing orange heat louvers, rotating pressure wheel, and scalding nozzles
      const emberMat = getStdMat('#FF7A1A', { emissive: '#FF5500', emissiveIntensity: 1.7 });
      addPart(root, cylGeo(1.85, 2.2, 0.55, 8), darkMetal, 0, 0.28, 0);
      addPart(root, cylGeo(1.15, 1.45, 2.3, 10), priMat, 0, 1.7, 0);
      addPart(root, cylGeo(1.24, 1.24, 0.65, 10), emberMat, 0, 1.55, 0);
      addPart(root, cylGeo(0.65, 1.0, 1.5, 10), brassMat, 0, 3.5, 0);

      // Spinning Pressure Valve Wheel on Top
      const wheel = new THREE.Group();
      wheel.position.set(0, 4.45, 0);
      addPart(wheel, torusGeo(0.85, 0.1, 6, 16), accMat, 0, 0, 0, Math.PI / 2, 0, 0);
      addPart(wheel, boxGeo(1.65, 0.12, 0.14), brassMat, 0, 0, 0);
      addPart(wheel, boxGeo(0.14, 0.12, 1.65), brassMat, 0, 0, 0);
      root.add(wheel);
      root.userData.spinPivot = wheel;

      // 4 Radial Steam Vent Nozzles
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        addPart(
          root,
          cylGeo(0.18, 0.24, 0.85, 6),
          darkMetal,
          Math.cos(a) * 1.45,
          2.2,
          Math.sin(a) * 1.45,
          0,
          -a,
          Math.PI / 2.4
        );
      }
      root.userData.muzzleLocal = new THREE.Vector3(0, 4.2, 0);
      break;
    }

    case 'turret':
    case 'dual_turret': {
      addPart(root, cylGeo(1.75, 2.0, 0.65, 8), darkMetal, 0, 0.32, 0);
      addPart(root, cylGeo(1.2, 1.45, 0.85, 8), priMat, 0, 1.05, 0);
      const turret = new THREE.Group();
      turret.position.set(0, 1.55, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(1.9, 0.95, 1.75), secMat, -0.1, 0.45, 0);
      if (isGatlingTower) {
        const spinBarrels = addMultiBarrelCluster(
          weaponPivot,
          1.4,
          0.52,
          0,
          2.1,
          0.22,
          0.085,
          6,
          darkMetal,
          accMat
        );
        root.userData.spinBarrels = spinBarrels;
      } else if (silhouette === 'dual_turret' || (def.visualConfig.barrelCount ?? 1) >= 2) {
        addPart(weaponPivot, cylGeo(0.16, 0.18, 2.2, 8), darkMetal, 1.4, 0.52, -0.45, 0, 0, Math.PI / 2);
        addPart(weaponPivot, cylGeo(0.16, 0.18, 2.2, 8), darkMetal, 1.4, 0.52, 0.45, 0, 0, Math.PI / 2);
        addPart(weaponPivot, boxGeo(0.4, 0.45, 1.4), accMat, 0.5, 0.52, 0);
      } else {
        addPart(weaponPivot, cylGeo(0.2, 0.24, 2.3, 8), darkMetal, 1.4, 0.5, 0, 0, 0, Math.PI / 2);
      }
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.55, 0.52, 0, accentColor);
      root.userData.muzzleLocal = new THREE.Vector3(2.55, 2.07, 0);
      break;
    }

    case 'launcher':
    case 'artillery': {
      addPart(root, boxGeo(3.2, 0.55, 3.2), darkMetal, 0, 0.28, 0);
      addPart(root, cylGeo(1.2, 1.45, 0.75, 8), priMat, 0, 0.9, 0);
      const turret = new THREE.Group();
      turret.position.set(0, 1.35, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(2.0, 1.1, 1.85), priMat, -0.15, 0.55, 0);
      if (silhouette === 'launcher') {
        addPart(weaponPivot, boxGeo(1.4, 1.15, 1.65), secMat, 0.45, 0.85, 0, 0, 0, 0.25);
        for (const mz of [-0.45, 0.45]) {
          for (const my of [0.65, 1.05]) {
            addPart(weaponPivot, cylGeo(0.16, 0.16, 0.35, 8), accMat, 1.1, my, mz, 0, 0, Math.PI / 2);
          }
        }
        root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 1.4, 0.85, 0, accentColor);
        root.userData.muzzleLocal = new THREE.Vector3(1.4, 2.2, 0);
      } else if (bottomLevel >= 3 && bottomLevel > topLevel) {
        // Bottom Path Artillery: Rapid Thermite Cluster Battery + Autoloader Drum
        const thermiteMat = getStdMat('#FB923C', { emissive: '#EA580C', emissiveIntensity: 1.4 });
        addPart(weaponPivot, cylGeo(0.26, 0.34, 2.7, 10), darkMetal, 1.2, 1.05, 0, 0, 0, 1.05);
        addPart(weaponPivot, cylGeo(0.48, 0.48, 0.9, 10), thermiteMat, -0.7, 1.15, 0, Math.PI / 2, 0, 0);
        for (const mz of [-0.95, 0.95]) {
          addPart(weaponPivot, boxGeo(1.05, 0.65, 0.48), secMat, 0.2, 0.95, mz, 0, 0, 0.4);
          addPart(weaponPivot, sphereGeo(0.16, 6, 6), thermiteMat, 0.72, 1.15, mz);
        }
        root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.4, 1.8, 0, '#FB923C');
        root.userData.muzzleLocal = new THREE.Vector3(2.4, 3.15, 0);
      } else if (topLevel >= 3 && topLevel >= bottomLevel) {
        // Top Path Artillery: Twin Heavy Gustav / Midas Siege Barrels
        addPart(weaponPivot, cylGeo(0.26, 0.34, 3.6, 10), darkMetal, 1.55, 1.22, -0.42, 0, 0, 1.12);
        addPart(weaponPivot, cylGeo(0.26, 0.34, 3.6, 10), darkMetal, 1.55, 1.22, 0.42, 0, 0, 1.12);
        addPart(weaponPivot, cylGeo(0.36, 0.36, 0.45, 10), accMat, 2.95, 1.86, -0.42, 0, 0, 1.12);
        addPart(weaponPivot, cylGeo(0.36, 0.36, 0.45, 10), accMat, 2.95, 1.86, 0.42, 0, 0, 1.12);
        root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 3.25, 2.0, 0, accentColor);
        root.userData.muzzleLocal = new THREE.Vector3(3.25, 3.35, 0);
      } else {
        addPart(weaponPivot, cylGeo(0.28, 0.38, 3.2, 10), darkMetal, 1.4, 1.15, 0, 0, 0, 1.12);
        addPart(weaponPivot, cylGeo(0.38, 0.38, 0.45, 10), accMat, 2.65, 1.72, 0, 0, 0, 1.12);
        root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.95, 1.85, 0, accentColor);
        root.userData.muzzleLocal = new THREE.Vector3(2.95, 3.2, 0);
      }
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      break;
    }

    case 'boat':
    case 'warship': {
      const isWarship = silhouette === 'warship';
      const s = isWarship ? 1.55 : 1.0;
      const hullMat = isWarship && def.id.includes('golden')
        ? getStdMat('#FACC15', { metalness: 0.85, roughness: 0.22 })
        : priMat;

      addPart(root, boxGeo(4.0 * s, 0.9 * s, 1.7 * s), hullMat, 0, 0.45 * s, 0);
      addPart(root, coneGeo(0.85 * s, 1.5 * s, 4), hullMat, 2.6 * s, 0.45 * s, 0, 0, Math.PI / 4, -Math.PI / 2);
      addPart(root, boxGeo(1.4 * s, 1.1 * s, 1.2 * s), secMat, -0.5 * s, 1.35 * s, 0);
      const radar = addPart(root, boxGeo(0.2 * s, 0.15 * s, 0.9 * s), accMat, -0.5 * s, 2.2 * s, 0);
      root.userData.spinPivot = radar;

      const turret = new THREE.Group();
      turret.position.set(1.0 * s, 0.95 * s, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(1.1 * s, 0.65 * s, 1.0 * s), secMat, 0, 0.3 * s, 0);
      addPart(weaponPivot, cylGeo(0.14 * s, 0.18 * s, 1.8 * s, 8), darkMetal, 1.1 * s, 0.35 * s, -0.22 * s, 0, 0, Math.PI / 2);
      if (isWarship) {
        addPart(weaponPivot, cylGeo(0.14 * s, 0.18 * s, 1.8 * s, 8), darkMetal, 1.1 * s, 0.35 * s, 0.22 * s, 0, 0, Math.PI / 2);
      }
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.0 * s, 0.35 * s, 0, accentColor);
      root.userData.muzzleLocal = new THREE.Vector3(2.9 * s, 1.3 * s, 0);
      break;
    }

    case 'helicopter':
    case 'drone':
    case 'plane': {
      const isDrone = silhouette === 'drone';
      const isPlane = silhouette === 'plane';
      const isAc130 = def.id.includes('ac130');
      const aircraft = new THREE.Group();
      root.add(aircraft);
      root.userData.turretPivot = aircraft;

      const bankGroup = new THREE.Group();
      aircraft.add(bankGroup);
      root.userData.bankGroup = bankGroup;

      addPart(bankGroup, boxGeo(isDrone ? 2.1 : 3.6, 0.95, 1.15), priMat, 0, 0.5, 0);
      addPart(bankGroup, boxGeo(1.1, 0.55, 0.85), accMat, 1.25, 0.62, 0);
      addPart(bankGroup, boxGeo(1.9, 0.42, 0.42), secMat, -2.2, 0.65, 0);
      addPart(bankGroup, boxGeo(0.55, 0.85, 0.18), secMat, -2.95, 1.0, 0);

      if (isPlane) {
        addPart(bankGroup, boxGeo(1.4, 0.16, 4.4), secMat, 0.1, 0.45, 0);
        if (isAc130) {
          // Side-mounted spinning rotary cannon pod on AC-130
          const spinBarrels = addMultiBarrelCluster(
            bankGroup,
            0.4,
            0.1,
            1.15,
            1.35,
            0.15,
            0.06,
            5,
            darkMetal,
            accMat
          );
          spinBarrels.rotation.y = -Math.PI / 2;
          root.userData.spinBarrels = spinBarrels;
        }
      } else {
        addPart(bankGroup, boxGeo(0.85, 0.28, 2.5), secMat, 0.2, 0.35, 0);
        const rotor = new THREE.Group();
        rotor.position.set(0.1, 1.15, 0);
        addPart(rotor, cylGeo(0.22, 0.22, 0.32, 8), darkMetal, 0, -0.1, 0);
        addPart(rotor, boxGeo(isDrone ? 3.2 : 4.8, 0.07, 0.26), darkMetal, 0, 0.08, 0);
        addPart(rotor, boxGeo(0.26, 0.07, isDrone ? 3.2 : 4.8), darkMetal, 0, 0.08, 0);
        bankGroup.add(rotor);
        root.userData.rotorPivot = rotor;
      }

      root.userData.muzzleMesh = addMuzzleFlash(bankGroup, 2.0, 0.25, 0, accentColor);
      root.userData.muzzleLocal = new THREE.Vector3(2.0, 0.25, 0);
      break;
    }

    case 'factory':
    case 'hangar': {
      if (def.id === 'tactical_ops_center') {
        const isTop = topLevel >= 2 && topLevel >= bottomLevel;
        const isBottom = bottomLevel >= 2 && bottomLevel > topLevel;
        const cyberGlow = getStdMat('#22D3EE', { emissive: '#06B6D4', emissiveIntensity: 1.7 });

        addPart(root, boxGeo(5.2, 0.4, 5.0), darkMetal, 0, 0.2, 0);
        // Command Bunker Block
        addPart(root, boxGeo(2.8, 1.75, 2.2), priMat, -0.9, 1.25, -1.15);
        addPart(root, boxGeo(3.0, 0.28, 2.4), secMat, -0.9, 2.25, -1.15);

        if (isBottom) {
          // Bottom Path: Cybernetic Mech Assembly Gantry & Exosuit Reactor Core + VTOL Pad
          addPart(root, boxGeo(2.4, 0.2, 2.4), steelMat, 1.0, 0.45, 0.85);
          // Overhead Mech Gantry Arch
          addPart(root, boxGeo(0.4, 3.2, 0.4), darkMetal, 0.0, 1.9, -0.1);
          addPart(root, boxGeo(0.4, 3.2, 0.4), darkMetal, 0.0, 1.9, 1.9);
          addPart(root, boxGeo(0.5, 0.4, 2.5), cyberGlow, 0.0, 3.5, 0.9);
          // Suspended Battle Mech Frame in Gantry
          addPart(root, boxGeo(1.1, 1.15, 1.1), cyberGlow, 0.95, 1.95, 0.9);
          addPart(root, boxGeo(0.4, 1.0, 0.35), darkMetal, 0.95, 1.0, 0.55);
          addPart(root, boxGeo(0.4, 1.0, 0.35), darkMetal, 0.95, 1.0, 1.25);
          // VTOL Helipad Circle
          const vtolRing = addPart(root, torusGeo(0.95, 0.09, 6, 18), cyberGlow, -1.2, 2.45, -1.15, Math.PI / 2, 0, 0);
          root.userData.spinPivot = vtolRing;
        } else if (isTop) {
          // Top Path: Modern Radar Dome, Armored Tank Garage Bay & Parked Tank
          addPart(root, boxGeo(3.4, 1.65, 2.3), steelMat, 0.35, 1.15, 1.05);
          addPart(root, boxGeo(0.35, 1.25, 1.75), accMat, 2.0, 1.0, 1.05);
          // Mini Armored Tank waiting on apron
          addPart(root, boxGeo(1.3, 0.42, 0.95), secMat, 1.3, 0.62, -1.1);
          addPart(root, cylGeo(0.08, 0.09, 1.1, 6), darkMetal, 2.05, 0.85, -1.1, 0, 0, Math.PI / 2);
          // Tactical Radar Dish
          const dish = new THREE.Group();
          dish.position.set(-1.1, 2.75, -1.15);
          addPart(dish, cylGeo(0.14, 0.2, 0.6, 6), steelMat, 0, -0.2, 0);
          addPart(dish, boxGeo(0.25, 0.8, 1.35), accMat, 0, 0.3, 0, 0, 0, 0.35);
          root.add(dish);
          root.userData.spinPivot = dish;
        } else {
          // Base T.O.C.: Motor apron + Spec-ops Comms Mast
          addPart(root, boxGeo(2.8, 0.14, 2.1), steelMat, 0.7, 0.45, 1.1);
          addPart(root, cylGeo(0.08, 0.12, 2.2, 6), steelMat, -1.4, 3.2, -1.15);
          addPart(root, sphereGeo(0.2, 8, 6), accMat, -1.4, 4.35, -1.15);
        }
        root.userData.muzzleLocal = new THREE.Vector3(0, 2.8, 0);
        break;
      }

      const isHangar = silhouette === 'hangar';
      if (isHangar) {
        const isTop = topLevel >= 2 && topLevel >= bottomLevel;
        const isBottom = bottomLevel >= 2 && bottomLevel > topLevel;
        const cyanGlow = getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 1.65 });

        // Endgame GDA Airfield: Runway pad, arched hangar bay, fuel tanks & path-specific bays
        addPart(root, boxGeo(5.4, 0.36, 5.4), darkMetal, 0, 0.18, 0);
        // Runway strip (+X) with glowing taxi lights
        addPart(root, boxGeo(5.0, 0.08, 1.9), steelMat, 0.1, 0.38, 1.25);
        for (const lx of [-1.8, -0.6, 0.6, 1.8]) {
          addPart(root, boxGeo(0.24, 0.1, 0.14), accMat, lx, 0.43, 0.35);
          addPart(root, boxGeo(0.24, 0.1, 0.14), accMat, lx, 0.43, 2.15);
        }
        // Main Armored Aircraft Bay
        addPart(root, boxGeo(3.6, 1.85, 2.4), priMat, -0.35, 1.28, -1.05);
        addPart(root, cylGeo(1.18, 1.18, 3.55, 10), secMat, -0.35, 2.1, -1.05, 0, 0, Math.PI / 2);
        addPart(root, boxGeo(0.35, 1.4, 1.75), isBottom ? cyanGlow : accMat, 1.38, 1.1, -1.05);

        if (isTop) {
          // Top Path: Parked Delta-Wing Strike Fighter on Runway + Control Tower + Radar
          addPart(root, boxGeo(1.5, 0.3, 0.45), secMat, 0.6, 0.6, 1.25);
          addPart(root, boxGeo(0.55, 0.08, 1.55), accMat, 0.45, 0.58, 1.25);
          addPart(root, boxGeo(0.85, 2.2, 0.85), steelMat, -1.65, 1.5, 1.55);
          addPart(root, boxGeo(1.05, 0.45, 1.05), accMat, -1.65, 2.75, 1.55);
        } else if (isBottom) {
          // Bottom Path: Triple Drop-Pod Silo Tubes + Docked GDA Dropship Pad
          for (const px of [-1.85, -1.25, -0.65]) {
            addPart(root, cylGeo(0.28, 0.32, 1.75, 8), darkMetal, px, 1.2, 1.45);
            addPart(root, coneGeo(0.24, 0.45, 8), cyanGlow, px, 2.25, 1.45);
          }
          // Dropship Hover Pad on runway
          addPart(root, torusGeo(0.95, 0.08, 6, 18), cyanGlow, 1.1, 0.48, 1.25, Math.PI / 2, 0, 0);
          addPart(root, boxGeo(1.6, 0.48, 0.72), steelMat, 1.1, 0.95, 1.25);
        } else {
          // Twin Fuel Tanks on base
          addPart(root, cylGeo(0.36, 0.36, 1.5, 8), brassMat, -1.7, 1.1, 1.45);
          addPart(root, cylGeo(0.36, 0.36, 1.5, 8), brassMat, -1.0, 1.1, 1.45);
        }

        // Rotating Tactical Radar Dish on roof
        const dish = new THREE.Group();
        dish.position.set(-0.6, 3.25, -1.05);
        addPart(dish, cylGeo(0.14, 0.2, 0.6, 6), steelMat, 0, -0.15, 0);
        addPart(dish, boxGeo(0.24, 0.75, 1.25), accMat, 0, 0.3, 0, 0, 0, 0.35);
        root.add(dish);
        root.userData.spinPivot = dish;
        root.userData.muzzleLocal = new THREE.Vector3(0, 3.2, 0);
      } else {
        addPart(root, boxGeo(4.4, 0.45, 4.4), darkMetal, 0, 0.22, 0);
        addPart(root, boxGeo(3.8, 1.9, 3.6), priMat, -0.2, 1.38, 0);
        addPart(root, boxGeo(0.5, 1.35, 2.1), accMat, 1.65, 1.05, 0);
        addPart(root, boxGeo(2.8, 0.35, 2.6), secMat, -0.3, 2.48, 0);
        const dish = new THREE.Group();
        dish.position.set(-0.8, 2.95, 0.6);
        addPart(dish, cylGeo(0.14, 0.2, 0.6, 6), steelMat, 0, -0.15, 0);
        addPart(dish, boxGeo(0.25, 0.7, 1.1), accMat, 0, 0.3, 0, 0, 0, 0.35);
        root.add(dish);
        root.userData.spinPivot = dish;
        root.userData.muzzleLocal = new THREE.Vector3(0, 2.8, 0);
      }
      break;
    }

    case 'farm':
    case 'oil_rig':
    case 'stand': {
      if (silhouette === 'farm') {
        addPart(root, boxGeo(3.8, 0.35, 3.8), getStdMat('#5C3A21', { roughness: 0.9 }), 0, 0.18, 0);
        const cropMat = getStdMat('#22C55E', { emissive: '#16A34A', emissiveIntensity: 0.35, roughness: 0.7 });
        for (const zOff of [-1.0, 0, 1.0]) {
          addPart(root, boxGeo(2.9, 0.45, 0.55), cropMat, 0.2, 0.55, zOff);
        }
        addPart(root, cylGeo(0.65, 0.7, 2.2, 8), secMat, -1.1, 1.35, -1.0);
        addPart(root, sphereGeo(0.65, 8, 6), accMat, -1.1, 2.45, -1.0);
      } else if (silhouette === 'oil_rig') {
        addPart(root, boxGeo(3.6, 0.45, 3.6), darkMetal, 0, 0.22, 0);
        addPart(root, cylGeo(0.25, 0.95, 3.4, 4), steelMat, -0.8, 1.9, 0);
        const pump = new THREE.Group();
        pump.position.set(0.3, 2.1, 0);
        addPart(pump, boxGeo(2.6, 0.35, 0.45), accMat, 0, 0, 0);
        addPart(pump, boxGeo(0.55, 0.85, 0.55), darkMetal, 1.15, -0.25, 0);
        root.add(pump);
        root.userData.bobPivot = pump;
      } else {
        addPart(root, boxGeo(3.2, 1.2, 2.2), priMat, 0, 0.6, 0);
        addPart(root, boxGeo(3.6, 0.3, 2.7), accMat, 0, 2.35, 0);
        addPart(root, cylGeo(0.1, 0.1, 1.3, 6), steelMat, -1.4, 1.7, -0.9);
        addPart(root, cylGeo(0.1, 0.1, 1.3, 6), steelMat, 1.4, 1.7, -0.9);
        addPart(root, cylGeo(0.1, 0.1, 1.3, 6), steelMat, -1.4, 1.7, 0.9);
        addPart(root, cylGeo(0.1, 0.1, 1.3, 6), steelMat, 1.4, 1.7, 0.9);
        addPart(root, cylGeo(0.35, 0.35, 2.0, 8), getStdMat('#F59E0B'), 0, 2.8, 0, 0, 0, Math.PI / 2);
      }
      root.userData.muzzleLocal = new THREE.Vector3(0, 2.4, 0);
      break;
    }

    case 'support_dj': {
      addPart(root, cylGeo(1.9, 2.2, 0.55, 8), darkMetal, 0, 0.28, 0);
      addPart(root, boxGeo(2.5, 1.3, 2.3), priMat, 0, 1.2, 0);
      addPart(root, boxGeo(0.65, 1.8, 0.8), darkMetal, -0.95, 1.5, -1.1);
      addPart(root, boxGeo(0.65, 1.8, 0.8), darkMetal, -0.95, 1.5, 1.1);
      addPart(root, cylGeo(0.32, 0.32, 0.15, 10), accMat, -0.6, 1.8, -1.1, 0, 0, Math.PI / 2);
      addPart(root, cylGeo(0.32, 0.32, 0.15, 10), accMat, -0.6, 1.8, 1.1, 0, 0, Math.PI / 2);
      const disc = addPart(root, cylGeo(0.75, 0.75, 0.18, 12), accMat, 0, 2.0, 0);
      root.userData.spinPivot = disc;
      root.userData.muzzleLocal = new THREE.Vector3(0, 2.1, 0);
      break;
    }

    case 'shield': {
      addPart(root, cylGeo(1.7, 2.0, 0.65, 8), darkMetal, 0, 0.32, 0);
      addPart(root, cylGeo(0.65, 0.95, 1.9, 8), secMat, 0, 1.55, 0);
      const core = addPart(root, sphereGeo(0.65, 10, 8), accMat, 0, 2.8, 0);
      root.userData.spinPivot = core;
      const dome = new THREE.Mesh(
        sphereGeo(2.7, 14, 10),
        getStdMat(accentColor, {
          emissive: accentColor,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.22,
          wireframe: true,
        })
      );
      dome.position.set(0, 1.5, 0);
      root.add(dome);
      root.userData.shieldDome = dome;
      root.userData.muzzleLocal = new THREE.Vector3(0, 2.8, 0);
      break;
    }

    case 'prism': {
      addPart(root, cylGeo(1.75, 2.1, 0.65, 6), darkMetal, 0, 0.32, 0);
      addPart(root, cylGeo(0.7, 1.15, 2.4, 6), priMat, 0, 1.8, 0);
      const crystalGroup = new THREE.Group();
      crystalGroup.position.set(0, 3.65, 0);
      addPart(crystalGroup, coneGeo(0.65, 1.6, 6), accMat, 0, 0.3, 0);
      addPart(crystalGroup, torusGeo(1.05, 0.09, 6, 16), secMat, 0, 0, 0, Math.PI / 2, 0, 0);
      root.add(crystalGroup);
      root.userData.spinPivot = crystalGroup;
      root.userData.turretPivot = crystalGroup;
      root.userData.muzzleLocal = new THREE.Vector3(0, 3.7, 0);
      break;
    }

    case 'mine_layer': {
      addPart(root, boxGeo(3.0, 0.55, 3.0), darkMetal, 0, 0.28, 0);
      addPart(root, cylGeo(1.15, 1.35, 1.0, 8), priMat, 0, 1.0, 0);
      const drum = addPart(root, cylGeo(0.95, 0.95, 0.7, 8), accMat, 0, 1.8, 0);
      root.userData.spinPivot = drum;
      root.userData.muzzleLocal = new THREE.Vector3(0, 1.8, 0);
      break;
    }

    case 'bio_purifier': {
      // Twin pressurized caustic canisters, decon exhaust fan, & dual sprayer turret
      const limeGlow = getStdMat('#BEF264', { emissive: '#84CC16', emissiveIntensity: 1.4 });
      addPart(root, cylGeo(1.75, 2.05, 0.55, 8), darkMetal, 0, 0.28, 0);
      addPart(root, boxGeo(2.4, 1.25, 2.1), priMat, 0, 1.15, 0);
      addPart(root, cylGeo(0.45, 0.45, 1.75, 10), secMat, -0.75, 1.35, -0.65);
      addPart(root, cylGeo(0.45, 0.45, 1.75, 10), secMat, -0.75, 1.35, 0.65);
      addPart(root, cylGeo(0.35, 0.35, 0.35, 10), limeGlow, -0.75, 2.25, -0.65);
      addPart(root, cylGeo(0.35, 0.35, 0.35, 10), limeGlow, -0.75, 2.25, 0.65);
      const fan = addPart(root, boxGeo(0.18, 0.12, 1.15), limeGlow, -0.5, 2.35, 0);
      root.userData.spinPivot = fan;

      const turret = new THREE.Group();
      turret.position.set(0.3, 1.9, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(1.3, 0.75, 1.25), secMat, 0, 0.35, 0);
      addPart(weaponPivot, cylGeo(0.16, 0.22, 1.85, 8), darkMetal, 1.15, 0.35, -0.35, 0, 0, Math.PI / 2);
      addPart(weaponPivot, cylGeo(0.16, 0.22, 1.85, 8), darkMetal, 1.15, 0.35, 0.35, 0, 0, Math.PI / 2);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.15, 0.35, 0, '#BEF264');
      root.userData.muzzleLocal = new THREE.Vector3(2.45, 2.25, 0);
      break;
    }

    case 'quad_flak_walker': {
      // 4-legged brass/iron AA walker + quad-barrel flak cannon turret
      addPart(root, cylGeo(1.85, 2.2, 0.35, 8), darkMetal, 0, 0.18, 0);
      for (const [lx, lz] of [[1.15, -1.15], [1.15, 1.15], [-1.15, -1.15], [-1.15, 1.15]]) {
        addPart(root, boxGeo(0.38, 1.65, 0.38), brassMat, lx, 0.9, lz, 0, 0, lx > 0 ? -0.25 : 0.25);
        addPart(root, boxGeo(0.65, 0.25, 0.65), darkMetal, lx * 1.15, 0.22, lz * 1.15);
      }
      addPart(root, boxGeo(2.3, 0.8, 2.3), priMat, 0, 1.85, 0);
      const turret = new THREE.Group();
      turret.position.set(0, 2.35, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(2.0, 1.15, 1.95), secMat, -0.1, 0.58, 0);
      for (const my of [0.35, 0.85]) {
        for (const mz of [-0.48, 0.48]) {
          addPart(weaponPivot, cylGeo(0.14, 0.18, 2.6, 8), darkMetal, 1.55, my, mz, 0, 0, 1.25);
        }
      }
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.75, 0.8, 0, '#38BDF8');
      root.userData.muzzleLocal = new THREE.Vector3(2.75, 3.15, 0);
      break;
    }

    case 'soul_harbinger': {
      // Gothic obsidian obelisk + floating rotating violet crystal
      const violetGlow = getStdMat('#E879F9', { emissive: '#A855F7', emissiveIntensity: 1.75 });
      addPart(root, cylGeo(1.85, 2.25, 0.6, 6), darkMetal, 0, 0.3, 0);
      addPart(root, cylGeo(0.95, 1.45, 2.5, 6), priMat, 0, 1.8, 0);
      const soulCrown = new THREE.Group();
      soulCrown.position.set(0, 3.85, 0);
      addPart(soulCrown, coneGeo(0.7, 1.7, 6), violetGlow, 0, 0.45, 0);
      addPart(soulCrown, coneGeo(0.7, 1.3, 6), violetGlow, 0, -0.75, 0, Math.PI, 0, 0);
      addPart(soulCrown, torusGeo(1.25, 0.09, 6, 18), secMat, 0, 0, 0, Math.PI / 2, 0, 0);
      root.add(soulCrown);
      root.userData.spinPivot = soulCrown;
      root.userData.turretPivot = soulCrown;
      root.userData.muzzleLocal = new THREE.Vector3(0, 3.85, 0);
      break;
    }

    case 'thermal_mortar': {
      // Braced molten coal howitzer with glowing furnace breech
      const emberMat = getStdMat('#FF6B00', { emissive: '#FF5500', emissiveIntensity: 1.9 });
      addPart(root, boxGeo(3.7, 0.55, 3.6), darkMetal, 0, 0.28, 0);
      addPart(root, cylGeo(1.45, 1.7, 0.75, 10), priMat, 0, 0.92, 0);
      const turret = new THREE.Group();
      turret.position.set(0, 1.45, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(2.2, 1.25, 2.0), secMat, -0.2, 0.6, 0);
      addPart(weaponPivot, sphereGeo(0.68, 10, 8), emberMat, -0.95, 0.65, 0);
      addPart(weaponPivot, cylGeo(0.36, 0.46, 2.8, 10), darkMetal, 1.15, 1.25, 0, 0, 0, 0.92);
      addPart(weaponPivot, cylGeo(0.46, 0.46, 0.4, 10), accMat, 2.1, 1.9, 0, 0, 0, 0.92);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.45, 2.1, 0, '#FB923C');
      root.userData.muzzleLocal = new THREE.Vector3(2.45, 3.55, 0);
      break;
    }

    case 'chrono_sentinel': {
      // Golden-Cyan Temporal Spire with counter-rotating clockwork rings
      const chronoGlow = getStdMat('#22D3EE', { emissive: '#06B6D4', emissiveIntensity: 1.8 });
      const goldClock = getStdMat('#FACC15', { emissive: '#EAB308', emissiveIntensity: 1.2, metalness: 0.85 });
      addPart(root, cylGeo(1.8, 2.2, 0.55, 10), darkMetal, 0, 0.28, 0);
      addPart(root, cylGeo(0.8, 1.3, 2.3, 8), priMat, 0, 1.7, 0);
      const clockGrp = new THREE.Group();
      clockGrp.position.set(0, 3.8, 0);
      addPart(clockGrp, sphereGeo(0.68, 12, 10), chronoGlow, 0, 0, 0);
      addPart(clockGrp, torusGeo(1.35, 0.1, 8, 24), goldClock, 0, 0, 0, 0.45, 0.2, 0);
      addPart(clockGrp, torusGeo(1.65, 0.08, 8, 24), secMat, 0, 0, 0, -0.5, 0.6, 0);
      root.add(clockGrp);
      root.userData.spinPivot = clockGrp;
      root.userData.turretPivot = clockGrp;
      root.userData.muzzleLocal = new THREE.Vector3(0, 3.8, 0);
      break;
    }

    case 'tactical_radar': {
      // Tri-leg steel tripod, phased-array rotating dish, Stealth holo dome & optional Drone Hive Rack
      addPart(root, cylGeo(1.8, 2.15, 0.35, 8), darkMetal, 0, 0.18, 0);
      for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI * 2) / 3;
        addPart(
          root,
          cylGeo(0.16, 0.24, 2.1, 6),
          steelMat,
          Math.cos(ang) * 0.85,
          1.15,
          Math.sin(ang) * 0.85,
          Math.sin(ang) * 0.35,
          0,
          -Math.cos(ang) * 0.35
        );
      }
      addPart(root, cylGeo(0.85, 1.15, 0.75, 8), priMat, 0, 2.1, 0);

      if (bottomLevel >= 2 && bottomLevel > topLevel) {
        // Bottom Path: Glowing Emerald Stealth-Reveal Array + Offshore Naval Fire-Control Antenna
        const domeMat = getStdMat('#10B981', {
          emissive: '#10B981',
          emissiveIntensity: 1.25,
          transparent: true,
          opacity: 0.48,
        });
        addPart(root, sphereGeo(1.25, 12, 8), domeMat, 0, 2.25, 0);
        addPart(root, cylGeo(0.08, 0.12, 2.2, 6), steelMat, 1.1, 2.4, 0.9);
        addPart(root, sphereGeo(0.2, 8, 6), domeMat, 1.1, 3.55, 0.9);
      }

      if (topLevel >= 3 && topLevel >= bottomLevel) {
        // Top Path: Sky-Hive Interceptor Drone Launch Bay (4 delta drones on rails)
        addPart(root, boxGeo(2.4, 0.26, 1.75), darkMetal, 0, 1.55, 0);
        for (const [dx, dz] of [[-0.55, -0.52], [-0.55, 0.52], [0.55, -0.52], [0.55, 0.52]]) {
          addPart(root, coneGeo(0.24, 0.75, 4), secMat, dx + 0.35, 1.82, dz, 0, 0, -Math.PI / 2);
          addPart(root, boxGeo(0.18, 0.06, 0.55), accMat, dx, 1.8, dz);
        }
      }

      // Rotating Phased-Array Parabolic Dish
      const dishPivot = new THREE.Group();
      dishPivot.position.set(0, 3.15, 0);
      addPart(dishPivot, cylGeo(0.22, 0.28, 0.9, 8), darkMetal, 0, -0.3, 0);
      addPart(dishPivot, boxGeo(0.32, 1.35, 2.45), secMat, 0, 0.35, 0, 0, 0, 0.28);
      addPart(dishPivot, boxGeo(0.18, 0.16, 2.2), accMat, 0.25, 0.35, 0);
      addPart(dishPivot, cylGeo(0.08, 0.08, 1.0, 6), accMat, 0.65, 0.35, 0, 0, 0, Math.PI / 2);
      root.add(dishPivot);
      root.userData.spinPivot = dishPivot;
      root.userData.muzzleLocal = new THREE.Vector3(0, 3.5, 0);
      break;
    }

    case 'heavy_sniper': {
      // Sandbagged Sniper Nest + Heavy Rifle / 40mm Autocannon / Map-Wide Orbital Hyper-Laser
      const sandbagMat = getStdMat('#78716C', { roughness: 0.92 });
      addPart(root, cylGeo(1.55, 1.8, 0.28, 10), darkMetal, 0, 0.14, 0);
      addPart(root, torusGeo(1.42, 0.3, 6, 14), sandbagMat, 0, 0.36, 0, Math.PI / 2, 0, 0);

      if (bottomLevel >= 4) {
        // Global Satellite Uplink Dish behind nest
        addPart(root, cylGeo(0.14, 0.2, 2.9, 6), steelMat, -1.15, 1.65, -0.85);
        const satDish = new THREE.Group();
        satDish.position.set(-1.15, 3.15, -0.85);
        addPart(satDish, cylGeo(0.72, 0.18, 0.36, 10), secMat, 0, 0, 0, 0.65, 0, 0);
        addPart(satDish, sphereGeo(0.18, 8, 6), accMat, 0, 0.3, 0.2);
        root.add(satDish);
        root.userData.spinPivot = satDish;
      }

      const pivot = new THREE.Group();
      pivot.position.set(0, 0.28, 0);
      root.add(pivot);
      root.userData.turretPivot = pivot;

      // Grounded Operator Legs & Torso
      addPart(pivot, boxGeo(0.52, 0.88, 0.44), darkMetal, 0, 0.44, -0.26);
      addPart(pivot, boxGeo(0.52, 0.88, 0.44), darkMetal, 0, 0.44, 0.26);
      const torso = new THREE.Group();
      torso.position.set(0, 0.9, 0);
      pivot.add(torso);
      root.userData.torsoPivot = torso;

      addPart(torso, boxGeo(0.68, 1.0, 1.08), priMat, 0, 0.5, 0);
      addPart(torso, boxGeo(0.68, 0.68, 0.68), secMat, 0, 1.38, 0);
      addPart(torso, boxGeo(0.84, 0.26, 0.86), darkMetal, 0, 1.7, 0);
      addPart(torso, boxGeo(0.2, 0.2, 0.56), accMat, 0.35, 1.42, 0);

      const weaponPivot = new THREE.Group();
      weaponPivot.position.set(0.15, 0.6, 0);
      torso.add(weaponPivot);
      root.userData.weaponPivot = weaponPivot;

      addPart(weaponPivot, boxGeo(0.9, 0.34, 0.34), priMat, 0.32, 0, 0.64);
      addPart(weaponPivot, boxGeo(0.9, 0.34, 0.34), priMat, 0.32, 0, -0.64);

      if (topLevel >= 3 && topLevel >= bottomLevel) {
        // Top Path: 30mm/40mm Tripod Rotary Autocannon + Armored Gun Shield & Belt Box
        addPart(weaponPivot, boxGeo(1.3, 0.55, 0.55), darkMetal, 0.85, -0.04, 0);
        addPart(weaponPivot, boxGeo(0.14, 0.82, 1.05), steelMat, 1.25, 0.12, 0);
        addPart(weaponPivot, boxGeo(0.55, 0.48, 0.38), brassMat, 0.6, -0.22, -0.48);
        const spinBarrels = addMultiBarrelCluster(
          weaponPivot,
          1.75,
          -0.02,
          0,
          1.6,
          0.17,
          0.075,
          4,
          steelMat,
          accMat
        );
        root.userData.spinBarrels = spinBarrels;
        root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.65, -0.02, 0, '#F59E0B');
        root.userData.muzzleLocal = new THREE.Vector3(2.75, 1.75, 0);
      } else if (bottomLevel >= 3) {
        // Bottom Path: Prototype Cryo Rail-Laser Rifle + Glowing Coil Fins
        const laserMat = getStdMat('#38BDF8', { emissive: '#06B6D4', emissiveIntensity: 1.75 });
        addPart(weaponPivot, boxGeo(1.45, 0.34, 0.32), darkMetal, 0.95, 0.08, 0.12);
        addPart(weaponPivot, cylGeo(0.08, 0.1, 2.45, 8), laserMat, 2.4, 0.1, 0.12, 0, 0, Math.PI / 2);
        addPart(weaponPivot, boxGeo(1.5, 0.1, 0.52), secMat, 1.9, 0.1, 0.12);
        addPart(weaponPivot, cylGeo(0.14, 0.14, 0.55, 8), accMat, 1.15, 0.34, 0.12, 0, 0, Math.PI / 2);
        root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 3.65, 0.1, 0.12, '#38BDF8');
        root.userData.muzzleLocal = new THREE.Vector3(3.8, 1.9, 0.12);
      } else {
        // Base Long Anti-Materiel Sniper Rifle + Bipod
        addPart(weaponPivot, boxGeo(1.15, 0.24, 0.24), darkMetal, 0.85, 0.08, 0.15);
        addPart(weaponPivot, cylGeo(0.06, 0.08, 1.95, 6), steelMat, 2.05, 0.1, 0.15, 0, 0, Math.PI / 2);
        addPart(weaponPivot, cylGeo(0.09, 0.09, 0.5, 8), accMat, 0.95, 0.28, 0.15, 0, 0, Math.PI / 2);
        root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 3.1, 0.1, 0.15, accentColor);
        root.userData.muzzleLocal = new THREE.Vector3(3.25, 1.9, 0.15);
      }
      break;
    }

    case 'prison': {
      // Concrete Penitentiary Compound: Top (Blue/White Police Precinct + SWAT Garage) vs Bottom (Barbed-Wire Max-Security Riot Block)
      const isTop = topLevel >= 2 && topLevel >= bottomLevel;
      const isBottom = bottomLevel >= 2 && bottomLevel > topLevel;
      const concreteMat = getStdMat(isTop ? '#E2E8F0' : '#475569', { roughness: 0.85, metalness: 0.15 });
      const policeBlue = getStdMat('#2563EB', { roughness: 0.5, metalness: 0.3 });
      const wireMat = getStdMat('#94A3B8', { metalness: 0.85, roughness: 0.3 });
      const sirenMat = getStdMat(isBottom ? '#EF4444' : '#38BDF8', {
        emissive: isBottom ? '#DC2626' : '#0EA5E9',
        emissiveIntensity: 1.65,
      });

      addPart(root, boxGeo(4.8, 0.4, 4.6), darkMetal, 0, 0.2, 0);
      addPart(root, boxGeo(3.9, 1.85, 2.2), concreteMat, -0.25, 1.32, -0.75);
      addPart(root, boxGeo(3.6, 0.28, 1.8), isTop ? policeBlue : priMat, -0.25, 2.38, -0.75);
      // Cellblock Bars
      for (let b = -1.4; b <= 1.4; b += 0.56) {
        addPart(root, cylGeo(0.05, 0.05, 1.65, 6), steelMat, b - 0.25, 1.22, 0.4);
      }

      if (isTop) {
        // Blue & White Police Precinct Stripe + SWAT BearCat Garage Wing
        addPart(root, boxGeo(4.0, 0.26, 2.25), policeBlue, -0.25, 1.3, -0.75);
        addPart(root, boxGeo(1.75, 1.35, 1.65), darkMetal, -1.35, 1.05, 1.15);
        addPart(root, boxGeo(0.25, 1.05, 1.3), sirenMat, -0.45, 0.95, 1.15);
      } else if (isBottom) {
        // Barbed Wire Coils along roof & perimeter + Red Lockdown Siren Floodlights
        for (let wx = -1.6; wx <= 1.2; wx += 0.7) {
          addPart(root, torusGeo(0.32, 0.045, 5, 12), wireMat, wx, 2.68, 0.15, 0, Math.PI / 2, 0);
        }
        addPart(root, boxGeo(3.9, 0.45, 0.35), getStdMat('#DC2626', { emissive: '#991B1B', emissiveIntensity: 0.9 }), -0.25, 2.42, 0.45);
      }

      // Corner Watchtower + Searchlight
      addPart(root, boxGeo(1.1, 3.3, 1.1), darkMetal, 1.55, 1.85, -1.35);
      addPart(root, boxGeo(1.45, 0.95, 1.45), isTop ? policeBlue : secMat, 1.55, 3.65, -1.35);
      const beacon = addPart(root, cylGeo(0.28, 0.28, 0.35, 8), sirenMat, 1.55, 4.3, -1.35);
      root.userData.spinPivot = beacon;
      // Front Sally-Port Gate Arch
      addPart(root, boxGeo(0.45, 1.6, 1.6), isTop ? policeBlue : priMat, -1.75, 1.0, 1.1);
      addPart(root, boxGeo(0.45, 1.6, 1.6), isTop ? policeBlue : priMat, 1.75, 1.0, 1.1);
      addPart(root, boxGeo(3.9, 0.36, 0.55), accMat, 0, 1.9, 1.1);
      root.userData.muzzleLocal = new THREE.Vector3(1.55, 3.8, -1.35);
      break;
    }

    case 'polar_express': {
      // Heated North Pole Rail Depot + Candy-Stripe Steam Furnace + Twin Turrets
      const frostGlow = getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 1.5 });
      addPart(root, boxGeo(4.8, 0.45, 4.0), darkMetal, 0, 0.22, 0);
      addPart(root, boxGeo(4.2, 1.6, 3.1), priMat, 0, 1.25, 0);
      addPart(root, coneGeo(2.35, 1.4, 4), secMat, 0, 2.75, 0, 0, Math.PI / 4, 0);
      addPart(root, cylGeo(0.42, 0.55, 1.8, 8), brassMat, -1.3, 3.1, -0.7);
      addPart(root, sphereGeo(0.55, 10, 8), frostGlow, 1.45, 1.4, 0);
      const wheelBeacon = addPart(root, torusGeo(1.1, 0.1, 6, 18), accMat, 0, 3.8, 0, Math.PI / 2, 0, 0);
      root.userData.spinPivot = wheelBeacon;
      root.userData.muzzleLocal = new THREE.Vector3(1.8, 2.0, 0);
      break;
    }

    case 'flying_dutchman': {
      // Spectral Three-Masted Ghost Galleon with Glowing Emerald Cannons & Tattered Sails
      const ghostGlow = getStdMat('#2DD4BF', { emissive: '#14B8A6', emissiveIntensity: 1.45, transparent: true, opacity: 0.82 });
      const sailMat = getStdMat('#99F6E4', { emissive: '#0D9488', emissiveIntensity: 0.85, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
      addPart(root, boxGeo(4.8, 1.05, 1.9), priMat, 0, 1.35, 0);
      addPart(root, coneGeo(1.05, 1.8, 4), darkMetal, 3.1, 1.45, 0, 0, Math.PI / 4, -Math.PI / 2);
      addPart(root, boxGeo(1.6, 0.9, 1.75), secMat, -1.6, 2.15, 0);
      // 3 Masts & Glowing Sails
      for (const mx of [-1.2, 0.2, 1.5]) {
        addPart(root, cylGeo(0.11, 0.14, 3.8, 8), darkMetal, mx, 3.3, 0);
        addPart(root, boxGeo(0.08, 1.85, 1.65), sailMat, mx + 0.1, 3.4, 0);
      }
      // Broadside spectral cannons
      for (const cx of [-1.1, 0.0, 1.1]) {
        addPart(root, cylGeo(0.11, 0.13, 0.85, 6), ghostGlow, cx, 1.45, -1.15, Math.PI / 2, 0, 0);
        addPart(root, cylGeo(0.11, 0.13, 0.85, 6), ghostGlow, cx, 1.45, 1.15, Math.PI / 2, 0, 0);
      }
      const helm = addPart(root, torusGeo(0.75, 0.08, 6, 16), accMat, -1.6, 3.1, 0);
      root.userData.spinPivot = helm;
      root.userData.turretPivot = root;
      root.userData.muzzleLocal = new THREE.Vector3(2.8, 1.7, 0);
      break;
    }

    case 'bell_tower': {
      // North Pole Festive Carillon Belfry with Swinging Golden Bell & Frost Chime Halo
      const goldMat = getStdMat('#FACC15', { emissive: '#EAB308', emissiveIntensity: 0.9, metalness: 0.85 });
      addPart(root, boxGeo(2.9, 0.55, 2.9), darkMetal, 0, 0.28, 0);
      for (const [px, pz] of [[-0.95, -0.95], [0.95, -0.95], [-0.95, 0.95], [0.95, 0.95]]) {
        addPart(root, boxGeo(0.38, 3.8, 0.38), priMat, px, 2.35, pz);
      }
      addPart(root, coneGeo(1.85, 1.7, 4), secMat, 0, 5.0, 0, 0, Math.PI / 4, 0);
      const bell = addPart(root, coneGeo(0.68, 1.05, 12), goldMat, 0, 3.3, 0);
      root.userData.bobPivot = bell;
      const frostRing = addPart(root, torusGeo(1.35, 0.08, 6, 20), accMat, 0, 2.3, 0, Math.PI / 2, 0, 0);
      root.userData.spinPivot = frostRing;
      root.userData.muzzleLocal = new THREE.Vector3(0, 3.4, 0);
      break;
    }

    case 'watchtower': {
      // Coastal Lifeguard Wooden Watchtower with Rescue Buoy, Flare Launcher & Spotter Scope
      const whiteWood = getStdMat('#F8FAFC', { roughness: 0.72 });
      addPart(root, boxGeo(2.7, 0.35, 2.7), darkMetal, 0, 0.18, 0);
      for (const [lx, lz] of [[-0.95, -0.95], [0.95, -0.95], [-0.95, 0.95], [0.95, 0.95]]) {
        addPart(root, boxGeo(0.24, 2.4, 0.24), whiteWood, lx, 1.4, lz);
      }
      addPart(root, boxGeo(2.4, 0.25, 2.4), whiteWood, 0, 2.65, 0);
      addPart(root, boxGeo(1.75, 1.15, 1.75), priMat, 0, 3.3, 0);
      addPart(root, coneGeo(1.6, 0.95, 4), priMat, 0, 4.35, 0, 0, Math.PI / 4, 0);
      addPart(root, torusGeo(0.45, 0.12, 6, 14), priMat, 0.95, 3.1, 0, 0, Math.PI / 2, 0);
      const turret = new THREE.Group();
      turret.position.set(0, 3.4, 0);
      addPart(turret, cylGeo(0.12, 0.15, 1.35, 8), accMat, 0.9, 0.15, 0, 0, 0, Math.PI / 2);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.muzzleMesh = addMuzzleFlash(turret, 1.65, 0.15, 0, '#FACC15');
      root.userData.muzzleLocal = new THREE.Vector3(1.65, 3.55, 0);
      break;
    }

    case 'div_turret': {
      // Compact SHD Automated Tripod Assault Turret with Orange Division Beacon
      const shdGlow = getStdMat('#F97316', { emissive: '#EA580C', emissiveIntensity: 1.5 });
      addPart(root, cylGeo(1.3, 1.5, 0.28, 8), darkMetal, 0, 0.14, 0);
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        addPart(root, boxGeo(0.22, 1.3, 0.22), steelMat, Math.cos(a) * 0.72, 0.8, Math.sin(a) * 0.72);
      }
      const turret = new THREE.Group();
      turret.position.set(0, 1.6, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(1.4, 0.65, 1.05), priMat, 0, 0, 0);
      addPart(weaponPivot, torusGeo(0.24, 0.06, 6, 12), shdGlow, -0.5, 0.38, 0, Math.PI / 2, 0, 0);
      addPart(weaponPivot, cylGeo(0.1, 0.12, 1.55, 8), steelMat, 1.05, 0.04, -0.22, 0, 0, Math.PI / 2);
      addPart(weaponPivot, cylGeo(0.1, 0.12, 1.55, 8), steelMat, 1.05, 0.04, 0.22, 0, 0, Math.PI / 2);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 1.9, 0.04, 0, '#F97316');
      root.userData.muzzleLocal = new THREE.Vector3(1.9, 1.64, 0);
      break;
    }

    case 'div_hive': {
      // Hexagonal SHD Hive Dispenser with Floating Orange/Cyan Stinger Nanobots
      const hiveGlow = getStdMat(accentColor, { emissive: accentColor, emissiveIntensity: 1.6 });
      addPart(root, cylGeo(1.45, 1.7, 0.45, 6), darkMetal, 0, 0.22, 0);
      addPart(root, cylGeo(0.95, 1.15, 1.5, 6), priMat, 0, 1.15, 0);
      const swarm = new THREE.Group();
      swarm.position.set(0, 2.55, 0);
      addPart(swarm, cylGeo(0.55, 0.55, 0.4, 6), secMat, 0, -0.45, 0);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        addPart(swarm, coneGeo(0.18, 0.48, 4), hiveGlow, Math.cos(a) * 0.95, 0.2, Math.sin(a) * 0.95, 0, 0, -Math.PI / 2);
      }
      root.add(swarm);
      root.userData.spinPivot = swarm;
      root.userData.muzzleLocal = new THREE.Vector3(0, 2.6, 0);
      break;
    }

    case 'div_mortar': {
      // Massive Twin-Barrel Heavy SHD Siege Mortar Battery on Hydraulic Outriggers
      addPart(root, boxGeo(3.6, 0.5, 3.4), darkMetal, 0, 0.25, 0);
      addPart(root, cylGeo(1.35, 1.55, 0.65, 10), priMat, 0, 0.82, 0);
      const turret = new THREE.Group();
      turret.position.set(0, 1.35, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(1.9, 1.0, 1.85), secMat, -0.1, 0.45, 0);
      addPart(weaponPivot, cylGeo(0.3, 0.36, 2.5, 10), darkMetal, 1.0, 1.15, -0.45, 0, 0, 0.9);
      addPart(weaponPivot, cylGeo(0.3, 0.36, 2.5, 10), darkMetal, 1.0, 1.15, 0.45, 0, 0, 0.9);
      addPart(weaponPivot, sphereGeo(0.32, 8, 6), accMat, -0.8, 0.95, 0);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.1, 1.9, 0, '#F59E0B');
      root.userData.muzzleLocal = new THREE.Vector3(2.1, 3.25, 0);
      break;
    }

    case 'div_chopper': {
      // Airborne Black Tusk / JTF Support Helicopter Hovering Over Helipad
      const bankGroup = new THREE.Group();
      root.add(bankGroup);
      root.userData.bankGroup = bankGroup;
      addPart(root, cylGeo(1.85, 2.1, 0.28, 10), darkMetal, 0, 0.14, 0);
      addPart(bankGroup, boxGeo(3.2, 0.95, 1.25), priMat, 0, 3.6, 0);
      addPart(bankGroup, boxGeo(2.1, 0.38, 0.42), secMat, -2.2, 3.7, 0);
      addPart(bankGroup, boxGeo(0.85, 0.5, 0.95), accMat, 1.25, 3.65, 0);
      const rotor = new THREE.Group();
      rotor.position.set(0, 4.3, 0);
      addPart(rotor, boxGeo(4.8, 0.08, 0.26), steelMat, 0, 0, 0);
      addPart(rotor, boxGeo(0.26, 0.08, 4.8), steelMat, 0, 0, 0);
      bankGroup.add(rotor);
      root.userData.rotorPivot = rotor;
      root.userData.turretPivot = bankGroup;
      root.userData.muzzleMesh = addMuzzleFlash(bankGroup, 1.85, 3.2, 0, '#F97316');
      root.userData.muzzleLocal = new THREE.Vector3(1.85, 3.2, 0);
      break;
    }

    case 'div_warhound': {
      // Reprogrammed 4-Legged Boston-Dynamics Style Rail-Sniper Warhound Guarding a Terminal
      const eyeGlow = getStdMat('#EF4444', { emissive: '#DC2626', emissiveIntensity: 1.7 });
      addPart(root, boxGeo(2.8, 0.35, 2.5), darkMetal, 0, 0.18, 0);
      for (const [lx, lz] of [[-0.85, -0.7], [0.85, -0.7], [-0.85, 0.7], [0.85, 0.7]]) {
        addPart(root, boxGeo(0.24, 1.25, 0.24), steelMat, lx, 0.85, lz);
      }
      const turret = new THREE.Group();
      turret.position.set(0, 1.55, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(2.1, 0.65, 1.15), priMat, 0, 0, 0);
      addPart(weaponPivot, sphereGeo(0.22, 8, 6), eyeGlow, 1.1, 0.05, 0);
      addPart(weaponPivot, cylGeo(0.11, 0.14, 2.2, 8), secMat, 1.2, 0.5, 0, 0, 0, Math.PI / 2);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.35, 0.5, 0, '#EF4444');
      root.userData.muzzleLocal = new THREE.Vector3(2.35, 2.05, 0);
      break;
    }

    case 'div_bastion': {
      // White House Bastion Reinforced Concrete Pillbox with Dual Rotary Miniguns & Shield Dome
      const shieldGlow = getStdMat('#F59E0B', { emissive: '#D97706', emissiveIntensity: 0.7, transparent: true, opacity: 0.22, wireframe: true });
      addPart(root, cylGeo(2.4, 2.75, 0.65, 8), darkMetal, 0, 0.32, 0);
      addPart(root, cylGeo(1.85, 2.1, 1.2, 8), priMat, 0, 1.2, 0);
      const turret = new THREE.Group();
      turret.position.set(0, 1.95, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(1.9, 0.95, 1.8), secMat, 0, 0.3, 0);
      const barrels = addMultiBarrelCluster(weaponPivot, 1.4, 0.3, 0, 1.7, 0.2, 0.08, 4, steelMat, accMat);
      root.userData.spinBarrels = barrels;
      root.add(turret);
      const dome = addPart(root, sphereGeo(2.6, 12, 8), shieldGlow, 0, 1.6, 0);
      root.userData.shieldDome = dome;
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.4, 0.3, 0, '#FACC15');
      root.userData.muzzleLocal = new THREE.Vector3(2.4, 2.25, 0);
      break;
    }

    case 'mo_bombardier': {
      // Magnum Opus Apex Bombardier: Top (Thermonuclear Mini-Nuke Howitzer) vs Bottom (Cluster Homing Rocket Pods)
      const isTop = topLevel >= 3 && topLevel >= bottomLevel;
      const isBottom = bottomLevel >= 3 && bottomLevel > topLevel;
      const radGlow = getStdMat('#84CC16', { emissive: '#65A30D', emissiveIntensity: 1.8 });
      const clusterGlow = getStdMat('#FB923C', { emissive: '#EA580C', emissiveIntensity: 1.7 });

      addPart(root, cylGeo(2.5, 2.9, 0.7, 10), darkMetal, 0, 0.35, 0);
      addPart(root, boxGeo(3.6, 0.9, 3.2), priMat, 0, 1.1, 0);
      const turret = new THREE.Group();
      turret.position.set(0, 1.7, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(2.4, 1.35, 2.2), secMat, -0.2, 0.65, 0);

      if (isBottom) {
        // Bottom Path: Triple Cluster Homing Missile Pods on both shoulders + Shockwave Emitter
        for (const mz of [-1.45, 1.45]) {
          addPart(weaponPivot, boxGeo(1.75, 1.05, 0.75), darkMetal, 0.3, 1.1, mz, 0, 0, 0.35);
          for (const dy of [0.85, 1.35]) {
            for (const dz of [-0.18, 0.18]) {
              addPart(weaponPivot, cylGeo(0.14, 0.14, 0.45, 8), clusterGlow, 1.15, dy, mz + dz, 0, 0, 0.35);
            }
          }
        }
        addPart(weaponPivot, cylGeo(0.32, 0.38, 2.4, 10), darkMetal, 1.0, 1.25, 0, 0, 0, 0.92);
        addPart(weaponPivot, torusGeo(0.95, 0.1, 6, 18), clusterGlow, -0.5, 1.5, 0, Math.PI / 2, 0, 0);
        root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.1, 2.0, 0, '#FB923C');
      } else {
        // Base & Top Path: Twin Siege Mortars + Glowing Mini-Nuke Warhead Cradle (Top 3+ adds Blast Shield & Warhead)
        addPart(weaponPivot, cylGeo(0.42, 0.48, 3.1, 10), darkMetal, 1.15, 1.45, -0.55, 0, 0, 0.92);
        addPart(weaponPivot, cylGeo(0.42, 0.48, 3.1, 10), darkMetal, 1.15, 1.45, 0.55, 0, 0, 0.92);
        addPart(weaponPivot, sphereGeo(isTop ? 0.85 : 0.55, 10, 8), radGlow, -0.85, 1.55, 0);
        if (isTop) {
          addPart(weaponPivot, boxGeo(0.25, 1.4, 2.6), darkMetal, 0.9, 1.1, 0);
          addPart(weaponPivot, cylGeo(0.32, 0.32, 1.1, 8), radGlow, -1.2, 1.2, -1.2);
          addPart(weaponPivot, cylGeo(0.32, 0.32, 1.1, 8), radGlow, -1.2, 1.2, 1.2);
        }
        root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.45, 2.35, 0, '#84CC16');
      }
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleLocal = new THREE.Vector3(2.45, 4.05, 0);
      break;
    }

    case 'mo_foundry': {
      // Magnum Opus Omega War Foundry: Colossal Triple-Bay Automated Heavy Assembly Gantry
      const coreGlow = getStdMat('#FB923C', { emissive: '#F97316', emissiveIntensity: 1.8 });
      addPart(root, boxGeo(5.6, 0.5, 5.2), darkMetal, 0, 0.25, 0);
      addPart(root, boxGeo(4.8, 2.1, 1.7), priMat, 0, 1.45, -1.55);
      addPart(root, boxGeo(4.8, 2.1, 1.7), priMat, 0, 1.45, 1.55);
      addPart(root, boxGeo(5.0, 0.65, 4.8), secMat, 0, 2.8, 0);
      // Overhead Gantry Crane & Reactor Core
      addPart(root, boxGeo(1.1, 1.6, 4.2), accMat, 1.1, 3.7, 0);
      const reactor = addPart(root, sphereGeo(0.85, 12, 10), coreGlow, -1.2, 3.55, 0);
      root.userData.spinPivot = reactor;
      addPart(root, cylGeo(0.32, 0.42, 2.2, 8), darkMetal, -1.8, 4.1, -1.5);
      addPart(root, cylGeo(0.32, 0.42, 2.2, 8), darkMetal, -1.8, 4.1, 1.5);
      root.userData.muzzleLocal = new THREE.Vector3(0, 3.2, 0);
      break;
    }

    case 'mo_prism': {
      // Magnum Opus Hyperion Prism Core: Top (Helios Hyper-Lens Concentrator) vs Bottom (Orbiting Mirror Prisms + Aegis Halo)
      const isTop = topLevel >= 3 && topLevel >= bottomLevel;
      const isBottom = bottomLevel >= 3 && bottomLevel > topLevel;
      const prismGlow = getStdMat(isTop ? '#F59E0B' : '#38BDF8', {
        emissive: isTop ? '#D97706' : '#06B6D4',
        emissiveIntensity: 2.0,
      });

      addPart(root, cylGeo(2.2, 2.6, 0.7, 8), darkMetal, 0, 0.35, 0);
      addPart(root, cylGeo(1.0, 1.55, 2.6, 8), priMat, 0, 1.9, 0);
      const prismCluster = new THREE.Group();
      prismCluster.position.set(0, 4.2, 0);
      addPart(prismCluster, coneGeo(0.82, 2.2, 6), prismGlow, 0, 0.5, 0);
      addPart(prismCluster, coneGeo(0.82, 1.5, 6), prismGlow, 0, -1.0, 0, Math.PI, 0, 0);

      if (isTop) {
        // Helios Lens Concentrator Rings & Heavy Solar Emitter Barrel
        addPart(prismCluster, torusGeo(1.45, 0.14, 8, 24), accMat, 0, 0, 0, 0, Math.PI / 2, 0);
        addPart(prismCluster, torusGeo(1.95, 0.14, 8, 24), prismGlow, 0, 0, 0, 0, Math.PI / 2, 0);
        addPart(prismCluster, cylGeo(0.45, 0.65, 2.1, 8), darkMetal, 1.15, 0, 0, 0, 0, Math.PI / 2);
      } else if (isBottom) {
        // 4 Orbiting Floating Crystal Mirror Prisms around the Spire
        addPart(prismCluster, torusGeo(2.15, 0.08, 6, 24), accMat, 0, -0.2, 0, Math.PI / 2, 0, 0);
        for (let m = 0; m < 4; m++) {
          const ang = (m * Math.PI) / 2;
          addPart(
            prismCluster,
            boxGeo(0.24, 1.25, 0.75),
            prismGlow,
            Math.cos(ang) * 2.25,
            0.15,
            Math.sin(ang) * 2.25,
            0,
            -ang,
            0.15
          );
        }
      } else {
        addPart(prismCluster, torusGeo(1.45, 0.11, 8, 24), accMat, 0, 0, 0, 0.5, 0, 0);
        addPart(prismCluster, torusGeo(1.85, 0.09, 8, 24), secMat, 0, 0, 0, -0.5, 0.7, 0);
      }

      root.add(prismCluster);
      root.userData.spinPivot = prismCluster;
      root.userData.turretPivot = prismCluster;
      root.userData.muzzleLocal = new THREE.Vector3(0, 4.2, 0);
      break;
    }

    case 'mo_valkyrie': {
      // Magnum Opus Valkyrie Super-Gunship: Airborne Quad-Engine Flying Fortress with Belly Turrets
      const bankGroup = new THREE.Group();
      root.add(bankGroup);
      root.userData.bankGroup = bankGroup;
      const engineGlow = getStdMat('#FACC15', { emissive: '#F59E0B', emissiveIntensity: 1.8 });
      addPart(bankGroup, boxGeo(6.4, 1.35, 1.75), priMat, 0, 0.65, 0);
      addPart(bankGroup, coneGeo(0.88, 1.7, 4), darkMatFromStd(darkMetal), 3.9, 0.6, 0, 0, Math.PI / 4, -Math.PI / 2);
      addPart(bankGroup, boxGeo(1.3, 0.55, 1.15), engineGlow, 2.4, 1.15, 0);
      // Swept Broad Fortress Wings + Quad Turboprop Rotors
      addPart(bankGroup, boxGeo(2.0, 0.24, 8.4), secMat, 0.1, 1.1, 0);
      addPart(bankGroup, boxGeo(0.95, 1.55, 0.22), priMat, -2.9, 1.85, 0);
      const wingRotors: THREE.Object3D[] = [];
      for (const pz of [-3.3, -1.9, 1.9, 3.3]) {
        addPart(bankGroup, boxGeo(1.1, 0.42, 0.42), darkMetal, 0.85, 0.95, pz);
        const prop = new THREE.Group();
        prop.position.set(1.45, 0.95, pz);
        addPart(prop, boxGeo(0.08, 1.25, 0.16), engineGlow, 0, 0, 0);
        addPart(prop, boxGeo(0.08, 0.16, 1.25), engineGlow, 0, 0, 0);
        bankGroup.add(prop);
        wingRotors.push(prop);
      }
      root.userData.wingRotors = wingRotors;
      const turret = new THREE.Group();
      turret.position.set(0.6, -0.2, 0);
      addPart(turret, boxGeo(1.1, 0.55, 0.95), darkMetal, 0, 0, 0);
      addPart(turret, cylGeo(0.14, 0.16, 1.9, 8), accMat, 1.0, 0, 0, 0, 0, Math.PI / 2);
      bankGroup.add(turret);
      root.userData.turretPivot = turret;
      root.userData.muzzleMesh = addMuzzleFlash(turret, 2.0, 0, 0, '#FACC15');
      root.userData.muzzleLocal = new THREE.Vector3(2.2, 0.2, 0);
      break;
    }

    case 'mo_aegis': {
      // Magnum Opus Aegis Titan-Breaker: Top (Dual Executioner Hyper-Rail) vs Bottom (Orbital Lance Dish + Aegis Shield)
      const isTop = topLevel >= 3 && topLevel >= bottomLevel;
      const isBottom = bottomLevel >= 3 && bottomLevel > topLevel;
      const railGlow = getStdMat(isBottom ? '#FACC15' : '#38BDF8', {
        emissive: isBottom ? '#EAB308' : '#0EA5E9',
        emissiveIntensity: 2.0,
      });

      addPart(root, boxGeo(4.4, 0.7, 3.8), darkMetal, 0, 0.35, 0);
      addPart(root, boxGeo(3.6, 0.85, 3.0), priMat, 0, 1.0, 0);
      const turret = new THREE.Group();
      turret.position.set(0, 1.65, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(2.6, 1.15, 2.3), secMat, -0.35, 0.48, 0);

      // Twin Split Hyper-Magnetic Rail Bars (Top 3+ elongates & adds capacitor coils)
      const railLen = isTop ? 5.1 : 4.1;
      const railX = isTop ? 2.55 : 2.15;
      addPart(weaponPivot, boxGeo(railLen, 0.32, 0.35), darkMetal, railX, 0.72, -0.36);
      addPart(weaponPivot, boxGeo(railLen, 0.32, 0.35), darkMetal, railX, 0.72, 0.36);
      addPart(weaponPivot, boxGeo(railLen - 0.3, 0.18, 0.24), railGlow, railX, 0.72, 0);
      addPart(weaponPivot, sphereGeo(0.5, 10, 8), railGlow, -1.2, 1.15, 0);

      if (isTop) {
        for (const cx of [1.6, 2.9, 4.1]) {
          addPart(weaponPivot, torusGeo(0.55, 0.08, 6, 14), railGlow, cx, 0.72, 0, 0, Math.PI / 2, 0);
        }
      } else if (isBottom) {
        // Cryo Coolant Drums + Orbital Telemetry Uplink Dish + Translucent Aegis Dome
        addPart(weaponPivot, cylGeo(0.32, 0.32, 1.35, 8), railGlow, -0.9, 0.7, -1.35);
        addPart(weaponPivot, cylGeo(0.32, 0.32, 1.35, 8), railGlow, -0.9, 0.7, 1.35);
        const satDish = new THREE.Group();
        satDish.position.set(-1.1, 2.1, 0);
        addPart(satDish, cylGeo(0.85, 0.2, 0.35, 12), secMat, 0, 0, 0, 0.45, 0, 0);
        addPart(satDish, sphereGeo(0.22, 8, 6), railGlow, 0, 0.3, 0.15);
        weaponPivot.add(satDish);
        root.userData.spinPivot = satDish;

        const aegisDome = new THREE.Mesh(
          sphereGeo(3.1, 14, 10),
          getStdMat('#FACC15', {
            emissive: '#EAB308',
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0.2,
            wireframe: true,
          })
        );
        aegisDome.position.set(0, 1.6, 0);
        root.add(aegisDome);
        root.userData.shieldDome = aegisDome;
      }

      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, railX + railLen * 0.5 + 0.15, 0.72, 0, '#38BDF8');
      root.userData.muzzleLocal = new THREE.Vector3(railX + railLen * 0.5 + 0.2, 2.35, 0);
      break;
    }

    case 'evolved_ranger': {
      buildR6Soldier(root, primaryColor, secondaryColor, accentColor, 'sniper', tierScale);
      // Floating Orbital Halo Ring behind helmet
      const halo = addPart(root, torusGeo(0.72, 0.06, 6, 18), accMat, -0.25, 2.35, 0, 0, Math.PI / 2, 0);
      root.userData.spinPivot = halo;
      break;
    }

    case 'evolved_cryo': {
      const cryoGlow = getStdMat('#E0F2FE', { emissive: '#38BDF8', emissiveIntensity: 1.8 });
      buildR6Soldier(root, primaryColor, secondaryColor, accentColor, 'heavy', tierScale);
      // Twin Supercooled Back Canisters & Floating Ice Ring
      addPart(root, cylGeo(0.24, 0.24, 1.05, 8), cryoGlow, -0.58, 1.75, -0.32);
      addPart(root, cylGeo(0.24, 0.24, 1.05, 8), cryoGlow, -0.58, 1.75, 0.32);
      const cryoRing = addPart(root, torusGeo(1.05, 0.06, 6, 18), cryoGlow, 0, 2.55, 0, Math.PI / 2, 0, 0);
      root.userData.spinPivot = cryoRing;
      break;
    }

    case 'evolved_missile': {
      buildR6Soldier(root, primaryColor, secondaryColor, accentColor, 'rifle', tierScale);
      // Dual Overhead Quad-Tube Shoulder Rocket Pods
      const tp = root.userData.torsoPivot as THREE.Object3D | undefined;
      if (tp) {
        for (const pz of [-0.78, 0.78]) {
          addPart(tp, boxGeo(0.95, 0.58, 0.58), secMat, -0.05, 1.25, pz);
          addPart(tp, cylGeo(0.11, 0.11, 0.2, 6), accMat, 0.45, 1.38, pz - 0.12, 0, 0, Math.PI / 2);
          addPart(tp, cylGeo(0.11, 0.11, 0.2, 6), accMat, 0.45, 1.38, pz + 0.12, 0, 0, Math.PI / 2);
          addPart(tp, cylGeo(0.11, 0.11, 0.2, 6), accMat, 0.45, 1.12, pz - 0.12, 0, 0, Math.PI / 2);
          addPart(tp, cylGeo(0.11, 0.11, 0.2, 6), accMat, 0.45, 1.12, pz + 0.12, 0, 0, Math.PI / 2);
        }
      }
      break;
    }

    case 'evolved_medic': {
      buildR6Soldier(root, primaryColor, secondaryColor, accentColor, 'medic', tierScale);
      const aegisRing = addPart(root, torusGeo(1.15, 0.06, 6, 20), accMat, 0, 2.55, 0, Math.PI / 2, 0, 0);
      root.userData.spinPivot = aegisRing;
      break;
    }

    case 'evolved_juggernaut': {
      buildR6Soldier(root, primaryColor, secondaryColor, accentColor, 'heavy', Math.max(1.22, tierScale), true);
      const coreShield = addPart(root, torusGeo(1.25, 0.08, 6, 18), accMat, 0, 1.45, 0, Math.PI / 2, 0, 0);
      root.userData.spinPivot = coreShield;
      break;
    }

    case 'evolved_railgunner': {
      const railGlow = getStdMat('#38BDF8', { emissive: '#06B6D4', emissiveIntensity: 1.9 });
      addPart(root, cylGeo(1.7, 2.0, 0.5, 8), darkMetal, 0, 0.25, 0);
      addPart(root, cylGeo(0.95, 1.25, 1.0, 8), priMat, 0, 0.95, 0);
      const turret = new THREE.Group();
      turret.position.set(0, 1.55, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(2.0, 0.9, 1.6), secMat, -0.25, 0.4, 0);
      addPart(weaponPivot, boxGeo(3.4, 0.22, 0.24), darkMetal, 1.8, 0.55, -0.26);
      addPart(weaponPivot, boxGeo(3.4, 0.22, 0.24), darkMetal, 1.8, 0.55, 0.26);
      addPart(weaponPivot, boxGeo(3.1, 0.14, 0.16), railGlow, 1.8, 0.55, 0);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 3.6, 0.55, 0, '#38BDF8');
      root.userData.muzzleLocal = new THREE.Vector3(3.6, 2.1, 0);
      break;
    }

    case 'evolved_artillery': {
      addPart(root, boxGeo(3.6, 0.55, 3.6), darkMetal, 0, 0.28, 0);
      addPart(root, cylGeo(1.4, 1.65, 0.8, 8), priMat, 0, 0.95, 0);
      const turret = new THREE.Group();
      turret.position.set(0, 1.45, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(2.1, 1.15, 2.0), secMat, -0.2, 0.55, 0);
      addPart(weaponPivot, cylGeo(0.28, 0.34, 2.9, 10), darkMetal, 1.25, 1.25, -0.45, 0, 0, 1.05);
      addPart(weaponPivot, cylGeo(0.28, 0.34, 2.9, 10), darkMetal, 1.25, 1.25, 0.45, 0, 0, 1.05);
      addPart(weaponPivot, sphereGeo(0.42, 10, 8), accMat, -0.8, 1.15, 0);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.7, 2.05, 0, accentColor);
      root.userData.muzzleLocal = new THREE.Vector3(2.7, 3.5, 0);
      break;
    }

    case 'evolved_heli': {
      const plasmaGlow = getStdMat('#FDE047', { emissive: '#F59E0B', emissiveIntensity: 1.9 });
      const bankGroup = new THREE.Group();
      root.add(bankGroup);
      root.userData.bankGroup = bankGroup;
      addPart(bankGroup, boxGeo(4.4, 1.0, 1.35), priMat, 0, 0.55, 0);
      addPart(bankGroup, coneGeo(0.65, 1.3, 4), darkMetal, 2.7, 0.5, 0, 0, Math.PI / 4, -Math.PI / 2);
      addPart(bankGroup, boxGeo(1.15, 0.5, 0.9), plasmaGlow, 1.45, 0.85, 0);
      addPart(bankGroup, boxGeo(1.3, 0.18, 4.6), secMat, 0.1, 0.72, 0);
      addPart(bankGroup, boxGeo(0.65, 0.95, 0.16), secMat, -2.15, 0.95, 0);
      // Twin Wing Ducted Quantum Rotors
      const wingRotors: THREE.Object3D[] = [];
      for (const pz of [-2.25, 2.25]) {
        addPart(bankGroup, torusGeo(0.68, 0.12, 6, 16), secMat, 0.1, 0.75, pz, Math.PI / 2, 0, 0);
        const fan = new THREE.Group();
        fan.position.set(0.1, 0.75, pz);
        addPart(fan, boxGeo(1.15, 0.06, 0.15), plasmaGlow, 0, 0, 0);
        addPart(fan, boxGeo(0.15, 0.06, 1.15), plasmaGlow, 0, 0, 0);
        bankGroup.add(fan);
        wingRotors.push(fan);
      }
      root.userData.wingRotors = wingRotors;
      const turret = new THREE.Group();
      turret.position.set(0.9, 0.05, 0);
      addPart(turret, cylGeo(0.11, 0.13, 1.6, 8), plasmaGlow, 0.8, 0, 0, 0, 0, Math.PI / 2);
      bankGroup.add(turret);
      root.userData.turretPivot = turret;
      root.userData.muzzleMesh = addMuzzleFlash(turret, 1.7, 0, 0, '#FDE047');
      root.userData.muzzleLocal = new THREE.Vector3(2.2, 0.2, 0);
      break;
    }

    case 'boneyard': {
      const hazardMat = getStdMat('#F59E0B', { emissive: '#D97706', emissiveIntensity: 0.45 });
      const radarMat = getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 1.5 });
      // Runway tarmac apron & concrete revetments
      addPart(root, boxGeo(5.2, 0.35, 5.2), darkMetal, 0, 0.18, 0);
      addPart(root, boxGeo(4.8, 0.08, 0.32), hazardMat, 0, 0.38, -2.0);
      addPart(root, boxGeo(4.8, 0.08, 0.32), hazardMat, 0, 0.38, 2.0);
      // Salvaged Hangar Quonset Ribbed Arch & Scrap Wing Stack
      addPart(root, cylGeo(1.45, 1.45, 3.1, 10), priMat, -0.5, 1.15, -0.65, 0, 0, Math.PI / 2);
      addPart(root, boxGeo(2.8, 0.9, 1.65), steelMat, -0.5, 0.85, 1.15);
      // Salvage Crane Gantry & Control Tower
      addPart(root, boxGeo(1.15, 2.8, 1.15), darkMetal, 1.45, 1.6, -1.45);
      addPart(root, boxGeo(1.38, 0.58, 1.38), radarMat, 1.45, 2.65, -1.45);
      const dish = addPart(root, boxGeo(0.24, 0.55, 1.35), secMat, 1.45, 3.45, -1.45);
      root.userData.spinPivot = dish;
      // Parked Scrap Airframe on Deck
      addPart(root, boxGeo(2.4, 0.42, 0.55), steelMat, 0.85, 0.68, 0.85, 0, 0.3, 0);
      addPart(root, boxGeo(0.65, 0.1, 2.35), secMat, 0.85, 0.72, 0.85, 0, 0.3, 0);
      break;
    }

    case 'tiqqun': {
      const bioGlow = getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 1.75 });
      const goldMat = getStdMat('#FACC15', { emissive: '#D97706', emissiveIntensity: 0.75, metalness: 0.85 });
      // Orbital Arc-Station rotating high above battlefield
      const ringGrp = new THREE.Group();
      ringGrp.position.set(0, 1.1, 0);
      addPart(ringGrp, torusGeo(2.55, 0.32, 8, 28), priMat, 0, 0, 0, Math.PI / 2, 0, 0);
      addPart(ringGrp, torusGeo(2.55, 0.11, 6, 28), bioGlow, 0, 0.25, 0, Math.PI / 2, 0, 0);
      // 4 Sector Deck Pods along Ring
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2;
        addPart(ringGrp, boxGeo(1.15, 0.68, 0.95), secMat, Math.cos(ang) * 2.55, 0, Math.sin(ang) * 2.55, 0, -ang, 0);
      }
      // Central Vohle Engine Core & Biosphere Spire
      addPart(ringGrp, cylGeo(0.72, 0.95, 2.8, 12), steelMat, 0, 0, 0);
      addPart(ringGrp, sphereGeo(0.95, 12, 10), bioGlow, 0, 0.85, 0);
      addPart(ringGrp, cylGeo(0.24, 0.45, 1.4, 8), goldMat, 0, -1.55, 0);
      root.add(ringGrp);
      root.userData.spinPivot = ringGrp;
      break;
    }

    case 'evolved_sniper': {
      buildR6Soldier(root, primaryColor, secondaryColor, accentColor, 'sniper', Math.max(1.15, tierScale));
      const holoMat = getStdMat('#22D3EE', { emissive: '#06B6D4', emissiveIntensity: 1.9, transparent: true, opacity: 0.72 });
      const ring = addPart(root, torusGeo(0.92, 0.05, 6, 18), holoMat, 0, 2.45, 0, Math.PI / 2, 0, 0);
      root.userData.spinPivot = ring;
      break;
    }

    case 'evolved_farm': {
      const bioGlow = getStdMat('#34D399', { emissive: '#10B981', emissiveIntensity: 1.65 });
      const goldMat = getStdMat('#FACC15', { metalness: 0.85, roughness: 0.25 });
      addPart(root, cylGeo(2.2, 2.5, 0.45, 8), darkMetal, 0, 0.22, 0);
      addPart(root, boxGeo(3.2, 1.4, 2.6), priMat, 0, 1.15, 0);
      addPart(root, cylGeo(0.55, 0.55, 2.2, 10), bioGlow, -0.85, 2.1, -0.6);
      addPart(root, cylGeo(0.55, 0.55, 2.2, 10), bioGlow, 0.85, 2.1, 0.6);
      const beacon = addPart(root, sphereGeo(0.52, 10, 8), goldMat, 0, 3.15, 0);
      root.userData.bobPivot = beacon;
      break;
    }

    case 'evolved_armored_factory': {
      const holoCyan = getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 1.75 });
      addPart(root, boxGeo(5.0, 0.45, 4.8), darkMetal, 0, 0.22, 0);
      addPart(root, boxGeo(3.8, 1.9, 1.1), priMat, -0.2, 1.35, -1.65);
      addPart(root, boxGeo(3.8, 1.9, 1.1), priMat, -0.2, 1.35, 1.65);
      addPart(root, boxGeo(3.6, 0.45, 4.4), secMat, -0.2, 2.45, 0);
      addPart(root, boxGeo(1.1, 0.14, 2.8), holoCyan, 1.85, 0.48, 0);
      addPart(root, boxGeo(0.45, 0.55, 3.6), accMat, 1.35, 2.6, 0);
      break;
    }

    case 'evolved_hangar': {
      const deckGlow = getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 1.7 });
      addPart(root, boxGeo(5.4, 0.48, 5.2), darkMetal, 0, 0.24, 0);
      addPart(root, boxGeo(4.8, 0.1, 0.28), deckGlow, 0, 0.52, -0.8);
      addPart(root, boxGeo(4.8, 0.1, 0.28), deckGlow, 0, 0.52, 0.8);
      addPart(root, boxGeo(2.8, 2.2, 1.2), priMat, -1.1, 1.4, -1.85);
      addPart(root, boxGeo(2.8, 2.2, 1.2), priMat, -1.1, 1.4, 1.85);
      addPart(root, boxGeo(1.1, 3.2, 1.1), secMat, 1.5, 1.9, -1.85);
      const dish = addPart(root, torusGeo(0.55, 0.08, 6, 16), accMat, 1.5, 3.8, -1.85, 0, 0, 0);
      root.userData.spinPivot = dish;
      break;
    }

    case 'evolved_helicopter': {
      const plasmaMat = getStdMat('#22D3EE', { emissive: '#06B6D4', emissiveIntensity: 1.85 });
      const bankGroup = new THREE.Group();
      root.add(bankGroup);
      root.userData.bankGroup = bankGroup;
      addPart(bankGroup, boxGeo(4.0, 0.95, 1.25), priMat, 0, 0.55, 0);
      addPart(bankGroup, coneGeo(0.58, 1.35, 4), darkMetal, 2.55, 0.48, 0, 0, Math.PI / 4, -Math.PI / 2);
      addPart(bankGroup, boxGeo(1.15, 0.45, 0.85), plasmaMat, 1.25, 0.82, 0);
      addPart(bankGroup, boxGeo(1.2, 0.16, 4.1), secMat, 0.1, 0.65, 0);
      addPart(bankGroup, boxGeo(2.2, 0.42, 0.35), darkMetal, -2.7, 0.72, 0);
      const rotor = new THREE.Group();
      rotor.position.set(0, 1.3, 0);
      addPart(rotor, boxGeo(5.6, 0.07, 0.24), accMat, 0, 0, 0);
      addPart(rotor, boxGeo(0.24, 0.07, 5.6), accMat, 0, 0, 0);
      bankGroup.add(rotor);
      root.userData.rotorPivot = rotor;
      const turret = new THREE.Group();
      turret.position.set(1.2, 0.02, 0);
      addPart(turret, cylGeo(0.1, 0.12, 1.5, 8), plasmaMat, 0.75, 0, 0, 0, 0, Math.PI / 2);
      bankGroup.add(turret);
      root.userData.turretPivot = turret;
      root.userData.muzzleMesh = addMuzzleFlash(turret, 1.6, 0, 0, '#22D3EE');
      root.userData.muzzleLocal = new THREE.Vector3(2.4, 0.2, 0);
      break;
    }

    case 'omega_hangar': {
      const goldGlow = getStdMat('#FACC15', { emissive: '#D97706', emissiveIntensity: 1.4, metalness: 0.85 });
      const ionGlow = getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 1.9 });
      addPart(root, boxGeo(5.8, 0.55, 5.6), darkMetal, 0, 0.28, 0);
      addPart(root, boxGeo(5.2, 0.18, 4.4), priMat, 0, 0.62, 0);
      addPart(root, boxGeo(4.8, 0.09, 0.34), ionGlow, 0, 0.74, -1.0);
      addPart(root, boxGeo(4.8, 0.09, 0.34), ionGlow, 0, 0.74, 1.0);
      addPart(root, boxGeo(1.4, 3.2, 1.3), secMat, -1.8, 1.85, -1.9);
      addPart(root, boxGeo(1.4, 3.2, 1.3), secMat, -1.8, 1.85, 1.9);
      addPart(root, torusGeo(2.3, 0.12, 6, 24), goldGlow, 0, 2.2, 0, 0, Math.PI / 2, 0);
      const beacon = addPart(root, sphereGeo(0.58, 10, 8), ionGlow, 0, 3.9, 0);
      root.userData.spinPivot = beacon;
      break;
    }

    case 'archangel_ion': {
      const ionGlow = getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 2.1 });
      const goldMat = getStdMat('#FDE047', { emissive: '#F59E0B', emissiveIntensity: 1.1, metalness: 0.85 });
      addPart(root, cylGeo(2.2, 2.6, 0.55, 8), darkMetal, 0, 0.28, 0);
      addPart(root, cylGeo(1.1, 1.45, 2.2, 8), priMat, 0, 1.55, 0);
      const turret = new THREE.Group();
      turret.position.set(0, 2.75, 0);
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2;
        addPart(turret, boxGeo(0.32, 2.3, 0.65), secMat, Math.cos(ang) * 1.1, 1.0, Math.sin(ang) * 1.1, 0, -ang, -0.25);
      }
      addPart(turret, sphereGeo(0.75, 12, 10), ionGlow, 0, 1.3, 0);
      addPart(turret, torusGeo(1.35, 0.09, 6, 20), goldMat, 0, 1.95, 0, Math.PI / 2, 0, 0);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.spinPivot = turret;
      root.userData.muzzleMesh = addMuzzleFlash(turret, 0, 2.6, 0, '#38BDF8');
      root.userData.muzzleLocal = new THREE.Vector3(0, 5.2, 0);
      break;
    }

    case 'project_kronos': {
      const chronoMat = getStdMat('#22D3EE', { emissive: '#06B6D4', emissiveIntensity: 1.9 });
      const voidMat = getStdMat('#A855F7', { emissive: '#9333EA', emissiveIntensity: 2.0 });
      addPart(root, cylGeo(2.1, 2.4, 0.5, 8), darkMetal, 0, 0.25, 0);
      addPart(root, cylGeo(0.65, 1.15, 2.6, 6), priMat, 0, 1.6, 0);
      const orb = addPart(root, sphereGeo(0.78, 14, 12), voidMat, 0, 3.6, 0);
      const gyro = new THREE.Group();
      gyro.position.set(0, 3.6, 0);
      addPart(gyro, torusGeo(1.55, 0.1, 6, 22), chronoMat, 0, 0, 0, Math.PI / 3, 0, 0);
      addPart(gyro, torusGeo(1.25, 0.08, 6, 20), accMat, 0, 0, 0, -Math.PI / 3, Math.PI / 4, 0);
      root.add(gyro);
      root.userData.spinPivot = gyro;
      root.userData.bobPivot = orb;
      root.userData.muzzleMesh = addMuzzleFlash(root, 0, 3.6, 0, '#A855F7');
      root.userData.muzzleLocal = new THREE.Vector3(0, 3.6, 0);
      break;
    }

    case 'bastion_zero': {
      const shieldMat = getStdMat('#10B981', { emissive: '#059669', emissiveIntensity: 1.1, transparent: true, opacity: 0.22, wireframe: true });
      addPart(root, cylGeo(2.5, 2.8, 0.55, 8), darkMetal, 0, 0.28, 0);
      addPart(root, cylGeo(1.55, 1.85, 1.45, 8), priMat, 0, 1.25, 0);
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2 + Math.PI / 4;
        addPart(root, boxGeo(0.55, 1.9, 0.55), secMat, Math.cos(ang) * 2.1, 1.15, Math.sin(ang) * 2.1);
        addPart(root, sphereGeo(0.28, 8, 6), accMat, Math.cos(ang) * 2.1, 2.25, Math.sin(ang) * 2.1);
      }
      const turret = new THREE.Group();
      turret.position.set(0, 2.1, 0);
      addPart(turret, sphereGeo(0.82, 12, 10), secMat, 0, 0.35, 0);
      const barrels = addMultiBarrelCluster(turret, 0.95, 0.35, 0, 1.35, 0.18, 0.06, 6, darkMetal, accMat);
      root.userData.spinBarrels = barrels;
      root.add(turret);
      root.userData.turretPivot = turret;
      const dome = addPart(root, sphereGeo(2.85, 16, 12), shieldMat, 0, 1.6, 0, 0, 0, 0, false);
      root.userData.shieldDome = dome;
      root.userData.muzzleMesh = addMuzzleFlash(turret, 1.8, 0.35, 0, '#10B981');
      root.userData.muzzleLocal = new THREE.Vector3(1.8, 2.45, 0);
      break;
    }

    case 'the_titan': {
      const plasmaGlow = getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 1.95 });
      const goldMat = getStdMat('#FACC15', { metalness: 0.85, roughness: 0.22 });
      addPart(root, cylGeo(2.5, 2.8, 0.55, 8), darkMetal, 0, 0.28, 0);
      // 4 Heavy Buttress Legs
      for (const [lx, lz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) {
        addPart(root, boxGeo(0.65, 2.1, 0.65), priMat, lx, 1.25, lz);
      }
      const turret = new THREE.Group();
      turret.position.set(0, 2.45, 0);
      addPart(turret, boxGeo(2.6, 1.75, 2.4), priMat, 0, 0.8, 0);
      addPart(turret, sphereGeo(0.75, 12, 10), plasmaGlow, 0.85, 0.85, 0);
      addPart(turret, cylGeo(0.32, 0.38, 1.8, 8), darkMetal, -0.75, 2.2, -0.65);
      addPart(turret, cylGeo(0.32, 0.38, 1.8, 8), darkMetal, -0.75, 2.2, 0.65);
      addPart(turret, torusGeo(1.15, 0.1, 6, 18), goldMat, 0, 2.15, 0, Math.PI / 2, 0, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, cylGeo(0.24, 0.28, 3.1, 8), darkMetal, 1.75, 0.85, -1.45, 0, 0, Math.PI / 2);
      addPart(weaponPivot, cylGeo(0.24, 0.28, 3.1, 8), darkMetal, 1.75, 0.85, 1.45, 0, 0, Math.PI / 2);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 3.4, 0.85, 0, '#38BDF8');
      root.userData.muzzleLocal = new THREE.Vector3(3.4, 3.3, 0);
      break;
    }

    case 'warden': {
      buildR6Soldier(root, primaryColor, secondaryColor, accentColor, 'shotgun', Math.max(1.15, tierScale));
      const tp = root.userData.torsoPivot as THREE.Object3D | undefined;
      if (tp) {
        const shieldMat = getStdMat('#38BDF8', { emissive: '#0284C7', emissiveIntensity: 1.2, transparent: true, opacity: 0.78 });
        addPart(tp, boxGeo(0.16, 1.55, 1.15), shieldMat, 0.85, 0.45, -0.45);
      }
      break;
    }

    case 'snowpiercer': {
      const snowBlue = getStdMat('#38BDF8', { emissive: '#0284C7', emissiveIntensity: 1.45 });
      addPart(root, boxGeo(5.0, 0.42, 3.2), darkMetal, 0, 0.21, 0);
      addPart(root, boxGeo(4.8, 0.14, 0.22), steelMat, 0, 0.46, -0.95);
      addPart(root, boxGeo(4.8, 0.14, 0.22), steelMat, 0, 0.46, 0.95);
      addPart(root, boxGeo(3.6, 1.85, 2.3), priMat, -0.35, 1.38, 0);
      addPart(root, coneGeo(1.15, 1.35, 4), steelMat, 2.05, 1.1, 0, 0, Math.PI / 4, -Math.PI / 2);
      addPart(root, cylGeo(0.32, 0.42, 1.8, 8), darkMetal, -1.1, 2.8, 0);
      addPart(root, sphereGeo(0.45, 10, 8), snowBlue, 0.85, 2.45, 0);
      break;
    }

    case 'arc_scientist': {
      buildR6Soldier(root, primaryColor, secondaryColor, accentColor, 'medic', tierScale);
      const bioMat = getStdMat('#10B981', { emissive: '#059669', emissiveIntensity: 1.65 });
      const tp = root.userData.torsoPivot as THREE.Object3D | undefined;
      if (tp) {
        addPart(tp, cylGeo(0.34, 0.34, 1.1, 10), bioMat, -0.58, 0.65, 0);
      }
      break;
    }

    case 'medical_automaton': {
      const serumMat = getStdMat('#22D3EE', { emissive: '#10B981', emissiveIntensity: 1.75 });
      addPart(root, cylGeo(1.75, 2.05, 0.38, 8), darkMetal, 0, 0.19, 0);
      for (const [lx, lz] of [[-1.05, -1.05], [1.05, -1.05], [-1.05, 1.05], [1.05, 1.05]]) {
        addPart(root, boxGeo(0.32, 1.35, 0.32), brassMat, lx, 0.85, lz);
      }
      const turret = new THREE.Group();
      turret.position.set(0, 1.6, 0);
      addPart(turret, sphereGeo(0.85, 12, 10), priMat, 0, 0.35, 0);
      addPart(turret, cylGeo(0.3, 0.3, 0.95, 8), serumMat, -0.55, 0.75, -0.55);
      addPart(turret, cylGeo(0.3, 0.3, 0.95, 8), serumMat, -0.55, 0.75, 0.55);
      addPart(turret, cylGeo(0.14, 0.18, 1.4, 8), serumMat, 1.1, 0.35, 0, 0, 0, Math.PI / 2);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.muzzleMesh = addMuzzleFlash(turret, 1.9, 0.35, 0, '#22D3EE');
      root.userData.muzzleLocal = new THREE.Vector3(1.9, 1.95, 0);
      break;
    }

    case 'decoy':
    default: {
      // Generic twin-barrel turret on a plinth, used by any silhouette without its own model.
      addPart(root, cylGeo(1.2, 1.4, 0.35, 8), darkMetal, 0, 0.18, 0);
      addPart(root, cylGeo(0.8, 0.95, 0.7, 8), priMat, 0, 0.7, 0);
      addPart(root, boxGeo(1.3, 0.5, 1.2), secMat, 0, 1.45, 0);
      addPart(root, boxGeo(0.6, 0.4, 0.9), accMat, -0.35, 1.95, 0);
      addPart(root, cylGeo(0.14, 0.16, 1.9, 6), darkMetal, 0.95, 1.6, -0.35, 0, 0, Math.PI / 2);
      addPart(root, cylGeo(0.14, 0.16, 1.9, 6), darkMetal, 0.95, 1.6, 0.35, 0, 0, Math.PI / 2);
      root.userData.muzzleLocal = new THREE.Vector3(1.95, 1.6, 0);
      break;
    }
  }

  // Path-Distinct Silhouette Trim for remaining dual-path towers (Top 3+ Optics/Armor vs Bottom 3+ Reactor/Pod Trim)
  const hasCustomPathModel =
    def.id === 'temporal_outpost' ||
    def.id === 'heavy_sniper' ||
    def.id === 'hangar' ||
    def.id === 'tactical_ops_center' ||
    def.id === 'prison_spawner' ||
    def.id === 'tactical_radar' ||
    def.id === 'automaton_factory' ||
    def.id === 'artillery' ||
    def.id === 'golden_artillery' ||
    def.id === 'imperial_bastion' ||
    def.id === 'astartes_strike_beacon' ||
    def.id === 'apex_bombardier' ||
    def.id === 'hyperion_prism_core' ||
    def.id === 'aegis_titan_breaker' ||
    def.id === 'coastal_battery' ||
    def.id === 'zeppelin_dock';

  if (!hasCustomPathModel && !def.isSinglePath && def.terrainType !== 'Air') {
    const r = Math.max(1.2, def.visualConfig.footprintRadius * WORLD_SCALE * 0.45);
    if (topLevel >= 3 && topLevel >= bottomLevel) {
      // Top-Path Reinforced Armor Buttresses & Tactical Rangefinder Mast
      addPart(root, boxGeo(0.32, 0.85, 0.32), steelMat, -r, 0.55, -r * 0.75);
      addPart(root, boxGeo(0.32, 0.85, 0.32), steelMat, -r, 0.55, r * 0.75);
      addPart(root, cylGeo(0.06, 0.08, 1.85, 6), brassMat, -r * 0.85, 1.35, 0);
      addPart(root, boxGeo(0.32, 0.22, 0.48), accMat, -r * 0.85, 2.3, 0);
    } else if (bottomLevel >= 3 && bottomLevel > topLevel) {
      // Bottom-Path Twin Side Capacitor Pods & Glowing Stabilizer Beacons
      addPart(root, cylGeo(0.24, 0.28, 0.95, 8), secMat, -r * 0.7, 0.65, -r * 0.95);
      addPart(root, cylGeo(0.24, 0.28, 0.95, 8), secMat, -r * 0.7, 0.65, r * 0.95);
      addPart(root, sphereGeo(0.24, 8, 6), accMat, -r * 0.7, 1.22, -r * 0.95);
      addPart(root, sphereGeo(0.24, 8, 6), accMat, -r * 0.7, 1.22, r * 0.95);
    }
  }

  if (totalUpgrades >= 5 && def.terrainType !== 'Air') {
    const crownRing = addPart(
      root,
      torusGeo(def.visualConfig.footprintRadius * WORLD_SCALE * 0.62, 0.08, 6, 18),
      accMat,
      0,
      0.14,
      0,
      Math.PI / 2,
      0,
      0,
      false
    );
    crownRing.receiveShadow = false;
  }

  return root;
}

/**
 * Builds procedural 3D meshes for Allied Spawner Units (Trains, 4-Legged Automatons, Mechs, Tanks, Aircraft, Infantry)
 */
export function buildUnitMesh3D(unit: AlliedUnit): THREE.Group {
  const root = new THREE.Group();
  const s = Math.max(0.75, unit.size / 14);
  const hullMat = getStdMat(unit.color, { metalness: 0.55, roughness: 0.38 });
  const darkMat = getStdMat('#0F172A', { metalness: 0.75, roughness: 0.35 });
  const steelMat = getStdMat('#94A3B8', { metalness: 0.85, roughness: 0.25 });
  const brassMat = getStdMat('#D97706', { metalness: 0.82, roughness: 0.26 });
  const glowMat = getStdMat('#FACC15', { emissive: '#F59E0B', emissiveIntensity: 1.0 });

  // 0a) Naval Water-Lane Attack Submarine
  if (unit.unitRole === 'submarine') {
    const subMat = getStdMat(unit.color, {
      metalness: 0.7,
      roughness: 0.3,
      transparent: true,
      opacity: unit.isSubmerged ? 0.62 : 0.96,
    });
    root.userData.hullMat = subMat;
    const sonarMat = getStdMat('#22D3EE', { emissive: '#06B6D4', emissiveIntensity: 1.7 });
    addPart(root, cylGeo(0.55 * s, 0.55 * s, 3.3 * s, 10), subMat, 0, 0.45 * s, 0, 0, 0, Math.PI / 2);
    addPart(root, coneGeo(0.55 * s, 1.05 * s, 8), subMat, 2.15 * s, 0.45 * s, 0, 0, 0, -Math.PI / 2);
    addPart(root, boxGeo(1.05 * s, 0.72 * s, 0.45 * s), subMat, 0.35 * s, 1.05 * s, 0);
    addPart(root, cylGeo(0.06 * s, 0.06 * s, 0.75 * s, 6), steelMat, 0.45 * s, 1.62 * s, 0);
    addPart(root, sphereGeo(0.11 * s, 6, 6), sonarMat, 0.52 * s, 1.98 * s, 0);
    addPart(root, boxGeo(0.45 * s, 0.1 * s, 1.35 * s), darkMat, -1.35 * s, 0.45 * s, 0);
    root.userData.muzzleMesh = addMuzzleFlash(root, 2.75 * s, 0.45 * s, 0, '#22D3EE');
    return root;
  }

  // 0b) Naval Water-Lane Surface Gunboat
  if (unit.unitRole === 'boat') {
    addPart(root, boxGeo(3.2 * s, 0.65 * s, 1.35 * s), hullMat, 0, 0.42 * s, 0);
    addPart(root, coneGeo(0.68 * s, 1.2 * s, 4), hullMat, 2.15 * s, 0.45 * s, 0, 0, Math.PI / 4, -Math.PI / 2);
    addPart(root, boxGeo(1.0 * s, 0.68 * s, 0.9 * s), steelMat, -0.45 * s, 1.02 * s, 0);
    const turret = new THREE.Group();
    turret.position.set(0.85 * s, 0.9 * s, 0);
    addPart(turret, boxGeo(0.75 * s, 0.42 * s, 0.72 * s), darkMat, 0, 0.12 * s, 0);
    addPart(turret, cylGeo(0.09 * s, 0.11 * s, 1.25 * s, 6), steelMat, 0.75 * s, 0.16 * s, 0, 0, 0, Math.PI / 2);
    root.add(turret);
    root.userData.turretPivot = turret;
    root.userData.muzzleMesh = addMuzzleFlash(turret, 1.45 * s, 0.16 * s, 0, '#38BDF8');
    return root;
  }

  // 0c) Lead Research Scientist Escort Convoy (Operation: Evolutions)
  if (unit.unitRole === 'scientist_convoy') {
    const bioGlow = getStdMat('#22D3EE', { emissive: '#06B6D4', emissiveIntensity: 1.9 });
    const whiteArmour = getStdMat('#E2E8F0', { metalness: 0.45, roughness: 0.35 });
    addPart(root, boxGeo(3.4 * s, 0.55 * s, 1.7 * s), darkMat, 0, 0.38 * s, 0);
    addPart(root, boxGeo(3.0 * s, 0.95 * s, 1.55 * s), whiteArmour, 0, 1.05 * s, 0);
    addPart(root, boxGeo(1.4 * s, 0.65 * s, 1.25 * s), bioGlow, -0.25 * s, 1.68 * s, 0);
    addPart(root, sphereGeo(0.28 * s, 10, 8), bioGlow, 0.95 * s, 1.8 * s, 0);
    return root;
  }

  // 1) 4-Legged Brass Frostpunk Automaton Walker
  if (unit.isFourLegged) {
    const furnaceMat = getStdMat('#FF7A1A', { emissive: '#FF5500', emissiveIntensity: 1.9 });
    const legConfigs = [
      { key: 'legFL', x: 1.15 * s, z: -1.1 * s },
      { key: 'legFR', x: 1.15 * s, z: 1.1 * s },
      { key: 'legBL', x: -1.15 * s, z: -1.1 * s },
      { key: 'legBR', x: -1.15 * s, z: 1.1 * s },
    ];
    for (const lc of legConfigs) {
      const legPivot = new THREE.Group();
      legPivot.position.set(lc.x * 0.55, 2.25 * s, lc.z * 0.55);
      // Upper thigh strut angling outward
      addPart(legPivot, boxGeo(0.36 * s, 1.35 * s, 0.36 * s), brassMat, lc.x * 0.35, -0.45 * s, lc.z * 0.35, 0, 0, lc.x > 0 ? -0.32 : 0.32);
      // Lower iron shin to ground
      addPart(legPivot, cylGeo(0.18 * s, 0.26 * s, 1.55 * s, 8), darkMat, lc.x * 0.55, -1.45 * s, lc.z * 0.55);
      addPart(legPivot, boxGeo(0.55 * s, 0.22 * s, 0.55 * s), steelMat, lc.x * 0.55, -2.18 * s, lc.z * 0.55);
      root.add(legPivot);
      root.userData[lc.key] = legPivot;
    }

    const chassis = new THREE.Group();
    chassis.position.set(0, 2.6 * s, 0);
    root.add(chassis);
    root.userData.chassisGroup = chassis;

    // Towering Brass Boiler Hull & Furnace Chest
    addPart(chassis, boxGeo(1.85 * s, 1.35 * s, 1.7 * s), brassMat, 0, 0.3 * s, 0);
    addPart(chassis, sphereGeo(0.62 * s, 10, 8), furnaceMat, 0.65 * s, 0.22 * s, 0);
    addPart(chassis, cylGeo(0.24 * s, 0.3 * s, 1.3 * s, 8), darkMat, -0.55 * s, 1.35 * s, -0.45 * s);
    addPart(chassis, cylGeo(0.24 * s, 0.3 * s, 1.3 * s, 8), darkMat, -0.55 * s, 1.35 * s, 0.45 * s);
    addPart(chassis, boxGeo(0.8 * s, 0.65 * s, 0.85 * s), steelMat, 0.2 * s, 1.25 * s, 0);

    if (unit.isSawblade) {
      // Giant Spinning Circular Sawblade Arm
      const sawPivot = new THREE.Group();
      sawPivot.position.set(1.55 * s, -0.1 * s, 0);
      addPart(sawPivot, cylGeo(0.92 * s, 0.92 * s, 0.14 * s, 12), steelMat, 0, 0, 0, Math.PI / 2, 0, 0);
      addPart(sawPivot, boxGeo(1.95 * s, 0.22 * s, 0.16 * s), furnaceMat, 0, 0, 0);
      addPart(sawPivot, boxGeo(0.22 * s, 1.95 * s, 0.16 * s), furnaceMat, 0, 0, 0);
      chassis.add(sawPivot);
      root.userData.sawbladePivot = sawPivot;
    } else {
      // Steam Cannon Arm
      addPart(chassis, cylGeo(0.18 * s, 0.24 * s, 1.5 * s, 8), darkMat, 1.35 * s, 0.3 * s, 0.9 * s, 0, 0, Math.PI / 2);
      addPart(chassis, cylGeo(0.18 * s, 0.24 * s, 1.5 * s, 8), darkMat, 1.35 * s, 0.3 * s, -0.9 * s, 0, 0, Math.PI / 2);
    }
    return root;
  }

  // 2) Trains (Temporal Outpost Steam/Electro Trains)
  if (unit.isTrain) {
    const isElectro = /electro|rail|temporal/i.test(unit.name) || unit.color === '#38BDF8';
    const chassis = new THREE.Group();
    root.add(chassis);
    root.userData.chassisGroup = chassis;
    root.userData.isElectroTrain = isElectro;

    // 6 Spinning Wheel Bogies
    const wheelBogies: THREE.Object3D[] = [];
    const wheelXs = [1.8 * s, 0.6 * s, -0.6 * s, -2.0 * s, -3.0 * s, -3.8 * s];
    for (const wx of wheelXs) {
      const axle = new THREE.Group();
      axle.position.set(wx, 0.28 * s, 0);
      addPart(axle, cylGeo(0.28 * s, 0.28 * s, 0.16 * s, 10), steelMat, 0, 0, -0.78 * s, Math.PI / 2, 0, 0);
      addPart(axle, cylGeo(0.28 * s, 0.28 * s, 0.16 * s, 10), steelMat, 0, 0, 0.78 * s, Math.PI / 2, 0, 0);
      root.add(axle);
      wheelBogies.push(axle);
    }
    root.userData.wheelBogies = wheelBogies;

    addPart(chassis, boxGeo(3.2 * s, 0.65 * s, 1.55 * s), darkMat, 0.9 * s, 0.55 * s, 0);
    addPart(chassis, cylGeo(0.58 * s, 0.58 * s, 2.1 * s, 10), hullMat, 1.15 * s, 1.32 * s, 0, 0, 0, Math.PI / 2);
    addPart(chassis, boxGeo(1.15 * s, 1.5 * s, 1.5 * s), hullMat, -0.35 * s, 1.42 * s, 0);
    addPart(chassis, cylGeo(0.28 * s, 0.2 * s, 1.0 * s, 8), darkMat, 1.85 * s, 2.08 * s, 0);
    addPart(chassis, coneGeo(0.75 * s, 0.9 * s, 4), steelMat, 2.85 * s, 0.52 * s, 0, 0, Math.PI / 4, -Math.PI / 2);
    addPart(chassis, sphereGeo(0.24 * s, 8, 6), isElectro ? getStdMat('#38BDF8', { emissive: '#38BDF8', emissiveIntensity: 2 }) : glowMat, 2.25 * s, 1.42 * s, 0);

    addPart(chassis, boxGeo(2.8 * s, 0.75 * s, 1.45 * s), darkMat, -2.85 * s, 0.62 * s, 0);
    addPart(chassis, boxGeo(2.4 * s, 0.65 * s, 1.3 * s), hullMat, -2.85 * s, 1.22 * s, 0);
    const turret = new THREE.Group();
    turret.position.set(-2.85 * s, 1.62 * s, 0);
    addPart(turret, boxGeo(0.95 * s, 0.5 * s, 0.85 * s), steelMat, 0, 0.2, 0);
    addPart(turret, cylGeo(0.11 * s, 0.13 * s, 1.35 * s, 8), darkMat, 0.85 * s, 0.25 * s, 0, 0, 0, Math.PI / 2);
    chassis.add(turret);
    root.userData.turretPivot = turret;
    return root;
  }

  // 3) Bipedal Battle Mech
  if (unit.isMech) {
    const leftLeg = new THREE.Group();
    leftLeg.position.set(0, 1.3 * s, -0.55 * s);
    addPart(leftLeg, boxGeo(0.65 * s, 1.35 * s, 0.52 * s), darkMat, 0, -0.65 * s, 0);
    addPart(leftLeg, boxGeo(0.95 * s, 0.35 * s, 0.65 * s), hullMat, 0.12 * s, -1.2 * s, 0);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0, 1.3 * s, 0.55 * s);
    addPart(rightLeg, boxGeo(0.65 * s, 1.35 * s, 0.52 * s), darkMat, 0, -0.65 * s, 0);
    addPart(rightLeg, boxGeo(0.95 * s, 0.35 * s, 0.65 * s), hullMat, 0.12 * s, -1.2 * s, 0);

    root.add(leftLeg, rightLeg);
    root.userData.leftLeg = leftLeg;
    root.userData.rightLeg = rightLeg;

    const torso = new THREE.Group();
    torso.position.set(0, 2.05 * s, 0);
    addPart(torso, boxGeo(1.45 * s, 1.4 * s, 1.55 * s), hullMat, 0, 0, 0);
    addPart(torso, boxGeo(0.35 * s, 0.45 * s, 0.95 * s), glowMat, 0.72 * s, 0.2 * s, 0);
    addPart(torso, cylGeo(0.18 * s, 0.22 * s, 1.5 * s, 8), darkMat, 0.95 * s, -0.1 * s, -0.95 * s, 0, 0, Math.PI / 2);
    addPart(torso, cylGeo(0.18 * s, 0.22 * s, 1.5 * s, 8), darkMat, 0.95 * s, -0.1 * s, 0.95 * s, 0, 0, Math.PI / 2);
    root.add(torso);
    root.userData.torsoPivot = torso;
    return root;
  }

  // 4) GDA Dropship (Twin-tilt-thruster engine nacelles, opening rear cargo ramp, chin/door guns)
  if (unit.isDropship) {
    const shipGroup = new THREE.Group();
    root.add(shipGroup);
    root.userData.bankGroup = shipGroup;

    // Main Armored Cargo Fuselage (+X nose)
    addPart(shipGroup, boxGeo(3.6 * s, 1.2 * s, 1.65 * s), hullMat, 0, 0.7 * s, 0);
    addPart(shipGroup, coneGeo(0.82 * s, 1.45 * s, 4), darkMat, 2.45 * s, 0.65 * s, 0, 0, Math.PI / 4, -Math.PI / 2);
    // Cockpit Canopy
    addPart(shipGroup, boxGeo(1.05 * s, 0.55 * s, 1.15 * s), glowMat, 1.55 * s, 1.05 * s, 0);
    // Stub Wings holding Tilt-Thruster Nacelles
    addPart(shipGroup, boxGeo(1.1 * s, 0.24 * s, 3.8 * s), steelMat, 0.15 * s, 0.95 * s, 0);

    // Left & Right Rotating Tilt-Thruster Engine Nacelles
    const nacelleL = new THREE.Group();
    nacelleL.position.set(0.15 * s, 0.95 * s, -2.05 * s);
    addPart(nacelleL, boxGeo(1.35 * s, 0.65 * s, 0.68 * s), darkMat, 0, 0, 0);
    addPart(nacelleL, cylGeo(0.28 * s, 0.34 * s, 0.45 * s, 8), glowMat, -0.78 * s, 0, 0, 0, 0, Math.PI / 2);
    shipGroup.add(nacelleL);
    root.userData.nacelleL = nacelleL;

    const nacelleR = new THREE.Group();
    nacelleR.position.set(0.15 * s, 0.95 * s, 2.05 * s);
    addPart(nacelleR, boxGeo(1.35 * s, 0.65 * s, 0.68 * s), darkMat, 0, 0, 0);
    addPart(nacelleR, cylGeo(0.28 * s, 0.34 * s, 0.45 * s, 8), glowMat, -0.78 * s, 0, 0, 0, 0, Math.PI / 2);
    shipGroup.add(nacelleR);
    root.userData.nacelleR = nacelleR;

    // Hinged Opening Rear Cargo Ramp
    const cargoRamp = new THREE.Group();
    cargoRamp.position.set(-1.8 * s, 0.25 * s, 0);
    addPart(cargoRamp, boxGeo(1.35 * s, 0.16 * s, 1.35 * s), steelMat, -0.65 * s, 0.45 * s, 0, 0, 0, 1.2);
    shipGroup.add(cargoRamp);
    root.userData.cargoRamp = cargoRamp;

    // Chin Turret + Door Minigun Flash
    const turret = new THREE.Group();
    turret.position.set(1.65 * s, 0.05 * s, 0);
    addPart(turret, boxGeo(0.65 * s, 0.35 * s, 0.55 * s), darkMat, 0, 0, 0);
    addPart(turret, cylGeo(0.09 * s, 0.09 * s, 1.05 * s, 6), steelMat, 0.65 * s, 0, 0, 0, 0, Math.PI / 2);
    shipGroup.add(turret);
    root.userData.turretPivot = turret;
    root.userData.muzzleMesh = addMuzzleFlash(turret, 1.25 * s, 0, 0, '#38BDF8');
    return root;
  }

  // 4b) Airborne Kamikaze Interceptor / Seeker Drone
  if (unit.isKamikazeDrone || unit.unitRole === 'kamikaze_drone') {
    const bankGroup = new THREE.Group();
    root.add(bankGroup);
    root.userData.bankGroup = bankGroup;

    const warheadMat = getStdMat('#F59E0B', { emissive: '#EF4444', emissiveIntensity: 1.65 });
    addPart(bankGroup, boxGeo(1.35 * s, 0.28 * s, 0.45 * s), hullMat, 0, 0.25 * s, 0);
    addPart(bankGroup, coneGeo(0.24 * s, 0.65 * s, 4), warheadMat, 0.9 * s, 0.25 * s, 0, 0, Math.PI / 4, -Math.PI / 2);
    // Swept delta wings
    addPart(bankGroup, boxGeo(0.7 * s, 0.08 * s, 1.85 * s), steelMat, -0.15 * s, 0.25 * s, 0);
    // Top micro rotor & rear thruster glow
    const rotor = new THREE.Group();
    rotor.position.set(0, 0.45 * s, 0);
    addPart(rotor, boxGeo(1.15 * s, 0.05, 0.14 * s), darkMat, 0, 0, 0);
    addPart(rotor, boxGeo(0.14 * s, 0.05, 1.15 * s), darkMat, 0, 0, 0);
    bankGroup.add(rotor);
    root.userData.rotorPivot = rotor;
    addPart(bankGroup, cylGeo(0.14 * s, 0.1 * s, 0.24 * s, 6), glowMat, -0.78 * s, 0.25 * s, 0, 0, 0, Math.PI / 2);
    return root;
  }

  // 4c) 4-Legged Black Tusk Warhound & K9 Attack Hound
  if (unit.unitRole === 'warhound' || unit.unitRole === 'k9') {
    const isDog = unit.unitRole === 'k9';
    const visorMat = getStdMat(isDog ? '#38BDF8' : '#EF4444', { emissive: isDog ? '#0EA5E9' : '#DC2626', emissiveIntensity: 1.6 });
    const legConfigs = [
      { key: 'legFL', x: 0.7 * s, z: -0.45 * s },
      { key: 'legFR', x: 0.7 * s, z: 0.45 * s },
      { key: 'legBL', x: -0.7 * s, z: -0.45 * s },
      { key: 'legBR', x: -0.7 * s, z: 0.45 * s },
    ];
    for (const lc of legConfigs) {
      const lp = new THREE.Group();
      lp.position.set(lc.x, 0.95 * s, lc.z);
      addPart(lp, boxGeo(0.22 * s, 0.95 * s, 0.22 * s), darkMat, 0, -0.45 * s, 0);
      root.add(lp);
      root.userData[lc.key] = lp;
    }
    const chassis = new THREE.Group();
    chassis.position.set(0, 1.15 * s, 0);
    addPart(chassis, boxGeo(1.75 * s, 0.58 * s, 0.85 * s), hullMat, 0, 0, 0);
    addPart(chassis, boxGeo(0.55 * s, 0.45 * s, 0.55 * s), darkMat, 0.95 * s, 0.22 * s, 0);
    addPart(chassis, sphereGeo(0.14 * s, 8, 6), visorMat, 1.22 * s, 0.25 * s, 0);
    if (!isDog) {
      addPart(chassis, cylGeo(0.1 * s, 0.12 * s, 1.45 * s, 6), steelMat, 0.55 * s, 0.52 * s, 0, 0, 0, Math.PI / 2);
    }
    root.add(chassis);
    root.userData.chassisGroup = chassis;
    root.userData.muzzleMesh = addMuzzleFlash(chassis, 1.4 * s, 0.45 * s, 0, '#EF4444');
    return root;
  }

  // 4d) Ghost Ship Fleet Vessel (Flying Dutchman)
  if (unit.unitRole === 'ghost_ship') {
    const spectralMat = getStdMat('#2DD4BF', { emissive: '#14B8A6', emissiveIntensity: 1.35, transparent: true, opacity: 0.82 });
    const sailMat = getStdMat('#99F6E4', { emissive: '#0D9488', emissiveIntensity: 0.8, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
    addPart(root, boxGeo(3.2 * s, 0.85 * s, 1.3 * s), hullMat, 0, 0.85 * s, 0);
    addPart(root, coneGeo(0.68 * s, 1.35 * s, 4), spectralMat, 2.15 * s, 0.92 * s, 0, 0, Math.PI / 4, -Math.PI / 2);
    addPart(root, cylGeo(0.08 * s, 0.1 * s, 2.5 * s, 6), darkMat, 0.1 * s, 2.2 * s, 0);
    addPart(root, boxGeo(0.06 * s, 1.4 * s, 1.3 * s), sailMat, 0.18 * s, 2.3 * s, 0);
    root.userData.muzzleMesh = addMuzzleFlash(root, 2.6 * s, 0.9 * s, 0, '#2DD4BF');
    return root;
  }

  // 4e) Refugee Convoy & Medical Serum Drone
  if (unit.unitRole === 'refugee_group') {
    const lanternMat = getStdMat('#F59E0B', { emissive: '#EA580C', emissiveIntensity: 1.5 });
    for (const [rx, rz] of [[-0.6, -0.4], [0.4, 0.35], [0.1, -0.45]]) {
      addPart(root, boxGeo(0.45 * s, 0.95 * s, 0.48 * s), hullMat, rx * s, 0.55 * s, rz * s);
      addPart(root, sphereGeo(0.24 * s, 8, 6), darkMat, rx * s, 1.2 * s, rz * s);
    }
    addPart(root, sphereGeo(0.18 * s, 8, 6), lanternMat, 0.65 * s, 0.95 * s, 0.45 * s);
    return root;
  }

  if (unit.unitRole === 'repair_drone' || unit.unitRole === 'serum_drone') {
    const serumGlow = getStdMat('#22D3EE', { emissive: '#10B981', emissiveIntensity: 1.8 });
    const bankGroup = new THREE.Group();
    root.add(bankGroup);
    root.userData.bankGroup = bankGroup;
    addPart(bankGroup, sphereGeo(0.55 * s, 10, 8), hullMat, 0, 0.5 * s, 0);
    addPart(bankGroup, boxGeo(1.75 * s, 0.1 * s, 0.18 * s), darkMat, 0, 0.65 * s, 0);
    addPart(bankGroup, boxGeo(0.18 * s, 0.1 * s, 1.75 * s), darkMat, 0, 0.65 * s, 0);
    addPart(bankGroup, sphereGeo(0.28 * s, 8, 6), serumGlow, 0, 0.18 * s, 0);
    return root;
  }

  // 5) Flying Allied Aircraft (AC-130 Spooky, A-10 Warthog, Stealth Bomber, Sky-Dreadnought, Valkyrie Gunship, Stealth VTOL, F/A-18/Orbital Jets, AWACS, SHD Drones)
  if (unit.isFlying || unit.unitLayer === 'air') {
    const bankGroup = new THREE.Group();
    root.add(bankGroup);
    root.userData.bankGroup = bankGroup;
    const isAc130 = unit.unitRole === 'ac130' || unit.unitRole === 'gunship' || /ac-130|gunship/i.test(unit.name);
    const isA10 = unit.unitRole === 'a10_warthog';
    const isStealthBomber = unit.unitRole === 'stealth_bomber';
    const isSkyDread = unit.unitRole === 'sky_dreadnought';
    const isVtol = unit.unitRole === 'vtol' || /vtol/i.test(unit.name);
    const isJet =
      unit.unitRole === 'fighter' ||
      unit.unitRole === 'bomber' ||
      unit.unitRole === 'awacs' ||
      unit.unitRole === 'orbital_interceptor';

    if (isA10) {
      // A-10 Warthog Close Air Support Jet: Straight Wings, Twin Dorsal Engines & Nose GAU-8 Cannon
      addPart(bankGroup, boxGeo(3.6 * s, 0.62 * s, 0.85 * s), hullMat, 0, 0.45 * s, 0);
      addPart(bankGroup, coneGeo(0.45 * s, 1.05 * s, 4), darkMat, 2.25 * s, 0.45 * s, 0, 0, Math.PI / 4, -Math.PI / 2);
      addPart(bankGroup, boxGeo(1.15 * s, 0.14 * s, 4.6 * s), steelMat, 0.1 * s, 0.35 * s, 0);
      addPart(bankGroup, boxGeo(0.8 * s, 0.42 * s, 0.62 * s), glowMat, 0.9 * s, 0.82 * s, 0);
      // Twin dorsal engine pods & H-tail stabilizers
      addPart(bankGroup, cylGeo(0.28 * s, 0.28 * s, 1.25 * s, 8), darkMat, -1.05 * s, 0.92 * s, -0.58 * s, 0, 0, Math.PI / 2);
      addPart(bankGroup, cylGeo(0.28 * s, 0.28 * s, 1.25 * s, 8), darkMat, -1.05 * s, 0.92 * s, 0.58 * s, 0, 0, Math.PI / 2);
      addPart(bankGroup, boxGeo(0.55 * s, 0.72 * s, 0.12 * s), hullMat, -1.55 * s, 0.88 * s, -0.95 * s);
      addPart(bankGroup, boxGeo(0.55 * s, 0.72 * s, 0.12 * s), hullMat, -1.55 * s, 0.88 * s, 0.95 * s);
      addPart(bankGroup, cylGeo(0.14 * s, 0.16 * s, 1.15 * s, 8), darkMat, 2.3 * s, 0.22 * s, 0, 0, 0, Math.PI / 2);
      root.userData.muzzleMesh = addMuzzleFlash(bankGroup, 2.9 * s, 0.22 * s, 0, '#FACC15');
      return root;
    }

    if (isStealthBomber) {
      // B-2 Flying Wing Stealth Bomber
      const stealthMat = getStdMat('#0F172A', { metalness: 0.72, roughness: 0.38 });
      addPart(bankGroup, boxGeo(2.3 * s, 0.38 * s, 4.8 * s), stealthMat, -0.15 * s, 0.45 * s, 0);
      addPart(bankGroup, coneGeo(1.15 * s, 2.1 * s, 4), stealthMat, 1.3 * s, 0.45 * s, 0, 0, Math.PI / 4, -Math.PI / 2);
      addPart(bankGroup, boxGeo(0.75 * s, 0.24 * s, 1.1 * s), glowMat, 0.75 * s, 0.68 * s, 0);
      root.userData.muzzleMesh = addMuzzleFlash(bankGroup, 1.9 * s, 0.3 * s, 0, '#F97316');
      return root;
    }

    if (isSkyDread) {
      // Magnum Opus Golden Sky-Dreadnought Flagship
      const ionMat = getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 1.9 });
      addPart(bankGroup, boxGeo(5.2 * s, 1.25 * s, 2.1 * s), hullMat, 0, 0.7 * s, 0);
      addPart(bankGroup, coneGeo(1.05 * s, 1.65 * s, 4), steelMat, 3.2 * s, 0.68 * s, 0, 0, Math.PI / 4, -Math.PI / 2);
      addPart(bankGroup, boxGeo(2.1 * s, 0.22 * s, 5.8 * s), hullMat, -0.2 * s, 0.85 * s, 0);
      addPart(bankGroup, boxGeo(1.25 * s, 0.58 * s, 1.25 * s), ionMat, 1.65 * s, 1.35 * s, 0);
      addPart(bankGroup, torusGeo(1.35 * s, 0.1 * s, 6, 18), ionMat, 0, 0.8 * s, 0, Math.PI / 2, 0, 0);
      root.userData.muzzleMesh = addMuzzleFlash(bankGroup, 3.8 * s, 0.68 * s, 0, '#FACC15');
      return root;
    }

    if (isAc130) {
      // Heavy 4-Engine Turboprop Gunship
      addPart(bankGroup, boxGeo(4.5 * s, 1.05 * s, 1.15 * s), hullMat, 0, 0.55 * s, 0);
      addPart(bankGroup, coneGeo(0.62 * s, 1.2 * s, 4), darkMat, 2.7 * s, 0.48 * s, 0, 0, Math.PI / 4, -Math.PI / 2);
      addPart(bankGroup, boxGeo(0.85 * s, 0.42 * s, 0.85 * s), glowMat, 1.65 * s, 0.92 * s, 0);
      // High broad gunship wings + horizontal stabilizer + tall vertical fin
      addPart(bankGroup, boxGeo(1.45 * s, 0.16 * s, 5.8 * s), steelMat, 0.15 * s, 1.0 * s, 0);
      addPart(bankGroup, boxGeo(0.65 * s, 0.12 * s, 2.2 * s), steelMat, -2.0 * s, 0.95 * s, 0);
      addPart(bankGroup, boxGeo(0.85 * s, 1.15 * s, 0.14 * s), hullMat, -2.05 * s, 1.55 * s, 0);
      // 4 Wing Turboprop Nacelles + Spinning Propellers
      const wingRotors: THREE.Object3D[] = [];
      for (const pz of [-2.15 * s, -1.2 * s, 1.2 * s, 2.15 * s]) {
        addPart(bankGroup, boxGeo(0.9 * s, 0.34 * s, 0.34 * s), darkMat, 0.45 * s, 0.85 * s, pz);
        const prop = new THREE.Group();
        prop.position.set(0.95 * s, 0.85 * s, pz);
        addPart(prop, boxGeo(0.06 * s, 0.9 * s, 0.12 * s), glowMat, 0, 0, 0);
        addPart(prop, boxGeo(0.06 * s, 0.12 * s, 0.9 * s), glowMat, 0, 0, 0);
        bankGroup.add(prop);
        wingRotors.push(prop);
      }
      root.userData.wingRotors = wingRotors;
      // Port-side 105mm & 40mm side-firing barrels
      addPart(bankGroup, cylGeo(0.08 * s, 0.1 * s, 1.2 * s, 6), darkMat, 0.5 * s, 0.22 * s, 0.85 * s, 0.35, 0, 0);
      addPart(bankGroup, cylGeo(0.06 * s, 0.08 * s, 1.0 * s, 6), glowMat, -0.35 * s, 0.22 * s, 0.85 * s, 0.35, 0, 0);
      root.userData.muzzleMesh = addMuzzleFlash(bankGroup, 0.5 * s, 0.05 * s, 1.35 * s, '#FACC15');
    } else if (isVtol) {
      // Faceted Stealth VTOL Gunship with Twin Ducted-Fan Pods
      addPart(bankGroup, boxGeo(3.2 * s, 0.68 * s, 1.05 * s), hullMat, 0, 0.5 * s, 0);
      addPart(bankGroup, coneGeo(0.52 * s, 1.2 * s, 4), darkMat, 2.05 * s, 0.45 * s, 0, 0, Math.PI / 4, -Math.PI / 2);
      addPart(bankGroup, boxGeo(0.85 * s, 0.4 * s, 0.66 * s), glowMat, 0.95 * s, 0.78 * s, 0);
      addPart(bankGroup, boxGeo(1.0 * s, 0.15 * s, 3.8 * s), steelMat, 0, 0.6 * s, 0);
      addPart(bankGroup, boxGeo(0.55 * s, 0.68 * s, 0.12 * s), hullMat, -1.35 * s, 0.88 * s, -0.45 * s, 0.32, 0, 0);
      addPart(bankGroup, boxGeo(0.55 * s, 0.68 * s, 0.12 * s), hullMat, -1.35 * s, 0.88 * s, 0.45 * s, -0.32, 0, 0);
      const wingRotors: THREE.Object3D[] = [];
      for (const pz of [-1.95 * s, 1.95 * s]) {
        addPart(bankGroup, torusGeo(0.46 * s, 0.11 * s, 6, 14), darkMat, 0, 0.58 * s, pz, Math.PI / 2, 0, 0);
        const fan = new THREE.Group();
        fan.position.set(0, 0.58 * s, pz);
        addPart(fan, boxGeo(0.75 * s, 0.05, 0.12 * s), glowMat, 0, 0, 0);
        addPart(fan, boxGeo(0.12 * s, 0.05, 0.75 * s), glowMat, 0, 0, 0);
        bankGroup.add(fan);
        wingRotors.push(fan);
      }
      root.userData.wingRotors = wingRotors;
      root.userData.muzzleMesh = addMuzzleFlash(bankGroup, 2.1 * s, 0.35 * s, 0, '#38BDF8');
    } else if (isJet) {
      addPart(bankGroup, boxGeo(3.2 * s, 0.52 * s, 0.85 * s), hullMat, 0, 0.45 * s, 0);
      addPart(bankGroup, coneGeo(0.48 * s, 1.25 * s, 4), hullMat, 2.0 * s, 0.45 * s, 0, 0, Math.PI / 4, -Math.PI / 2);
      addPart(bankGroup, boxGeo(1.35 * s, 0.12 * s, 3.6 * s), steelMat, -0.15 * s, 0.42 * s, 0);
      addPart(bankGroup, boxGeo(0.75 * s, 0.38 * s, 0.58 * s), glowMat, 0.9 * s, 0.72 * s, 0);
      // Twin canted tail fins
      addPart(bankGroup, boxGeo(0.55 * s, 0.72 * s, 0.12 * s), hullMat, -1.3 * s, 0.82 * s, -0.38 * s, 0.28, 0, 0);
      addPart(bankGroup, boxGeo(0.55 * s, 0.72 * s, 0.12 * s), hullMat, -1.3 * s, 0.82 * s, 0.38 * s, -0.28, 0, 0);
      // Afterburner glow
      addPart(bankGroup, cylGeo(0.22 * s, 0.16 * s, 0.35 * s, 8), glowMat, -1.7 * s, 0.45 * s, 0, 0, 0, Math.PI / 2);

      if (unit.unitRole === 'awacs') {
        const radome = addPart(bankGroup, cylGeo(0.95 * s, 0.95 * s, 0.18 * s, 12), glowMat, -0.2 * s, 1.15 * s, 0);
        root.userData.rotorPivot = radome;
      }
      root.userData.muzzleMesh = addMuzzleFlash(bankGroup, 2.2 * s, 0.4 * s, 0, '#38BDF8');
    } else {
      addPart(bankGroup, boxGeo(2.8 * s, 0.75 * s, 1.15 * s), hullMat, 0, 0.4 * s, 0);
      addPart(bankGroup, boxGeo(0.95 * s, 0.4 * s, 3.2 * s), steelMat, 0, 0.45 * s, 0);
      addPart(bankGroup, boxGeo(0.9 * s, 0.45 * s, 0.75 * s), glowMat, 1.0 * s, 0.55 * s, 0);
      const rotor = new THREE.Group();
      rotor.position.set(0, 0.9 * s, 0);
      addPart(rotor, boxGeo(3.2 * s, 0.06, 0.22), darkMat, 0, 0, 0);
      addPart(rotor, boxGeo(0.22, 0.06, 3.2 * s), darkMat, 0, 0, 0);
      bankGroup.add(rotor);
      root.userData.rotorPivot = rotor;
      root.userData.muzzleMesh = addMuzzleFlash(bankGroup, 1.7 * s, 0.3 * s, 0, '#FACC15');
    }
    return root;
  }

  // 5a) Armored Frostpunk Coal Sled Convoy
  if (unit.isCoalSled) {
    const emberMat = getStdMat('#FF6B00', { emissive: '#FF5500', emissiveIntensity: 1.8 });
    addPart(root, boxGeo(2.8 * s, 0.28 * s, 0.28 * s), steelMat, 0, 0.16 * s, -0.78 * s);
    addPart(root, boxGeo(2.8 * s, 0.28 * s, 0.28 * s), steelMat, 0, 0.16 * s, 0.78 * s);
    addPart(root, boxGeo(2.5 * s, 0.85 * s, 1.65 * s), hullMat, 0, 0.72 * s, 0);
    addPart(root, sphereGeo(0.55 * s, 8, 6), emberMat, -0.25 * s, 1.25 * s, 0);
    addPart(root, sphereGeo(0.45 * s, 8, 6), glowMat, 0.45 * s, 1.2 * s, 0.2 * s);
    return root;
  }

  // 5b) Prison Bus, SWAT Bearcat & Armored Military Vehicles
  if (
    unit.unitRole === 'prison_bus' ||
    unit.unitRole === 'bearcat' ||
    /tank|humvee|stryker|bradley|abrams|behemoth|jltv|ifv|scout|bus|bearcat/i.test(unit.name)
  ) {
    const isBus = unit.unitRole === 'prison_bus';
    const isBearcat = unit.unitRole === 'bearcat';
    if (isBus) {
      addPart(root, boxGeo(3.6 * s, 0.5 * s, 1.55 * s), darkMat, 0, 0.35 * s, 0);
      addPart(root, boxGeo(3.5 * s, 1.15 * s, 1.5 * s), hullMat, 0, 1.15 * s, 0);
      addPart(root, boxGeo(0.45 * s, 0.55 * s, 1.45 * s), glowMat, 1.6 * s, 1.25 * s, 0);
      addPart(root, sphereGeo(0.2 * s, 8, 6), getStdMat('#EF4444', { emissive: '#DC2626', emissiveIntensity: 1.6 }), 1.2 * s, 1.85 * s, 0);
      return root;
    }
    if (isBearcat) {
      addPart(root, boxGeo(2.8 * s, 0.55 * s, 1.65 * s), darkMat, 0, 0.35 * s, 0);
      addPart(root, boxGeo(2.5 * s, 0.88 * s, 1.5 * s), hullMat, 0, 0.98 * s, 0);
      addPart(root, sphereGeo(0.18 * s, 8, 6), getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 1.8 }), 0.7 * s, 1.55 * s, 0);
      const turret = new THREE.Group();
      turret.position.set(-0.2 * s, 1.5 * s, 0);
      addPart(turret, boxGeo(0.75 * s, 0.38 * s, 0.75 * s), steelMat, 0, 0.15 * s, 0);
      addPart(turret, cylGeo(0.08 * s, 0.1 * s, 1.2 * s, 6), darkMat, 0.8 * s, 0.18 * s, 0, 0, 0, Math.PI / 2);
      root.add(turret);
      root.userData.turretPivot = turret;
      return root;
    }
    addPart(root, boxGeo(2.6 * s, 0.55 * s, 1.75 * s), darkMat, 0, 0.35 * s, 0);
    addPart(root, boxGeo(2.3 * s, 0.65 * s, 1.45 * s), hullMat, 0, 0.85 * s, 0);
    const turret = new THREE.Group();
    turret.position.set(0.1 * s, 1.25 * s, 0);
    addPart(turret, boxGeo(1.15 * s, 0.48 * s, 0.95 * s), hullMat, 0, 0.22 * s, 0);
    addPart(turret, cylGeo(0.12 * s, 0.14 * s, 1.65 * s, 8), darkMat, 1.05 * s, 0.25 * s, 0, 0, 0, Math.PI / 2);
    root.add(turret);
    root.userData.turretPivot = turret;
    return root;
  }

  // 6) Articulated Allied Infantry (Workers, Loyal Guards, WW1 Soldiers, Trench Runners, Exosuits)
  // Legs use a lightened tint of the unit colour so they read against the battlefield.
  const legTint = new THREE.Color(unit.color).lerp(new THREE.Color('#0F172A'), 0.5);
  const legMat = getStdMat(`#${legTint.getHexString()}`, { metalness: 0.4, roughness: 0.6 });
  const legL = addPart(root, boxGeo(0.45 * s, 0.85 * s, 0.38 * s), legMat, 0, 0.42 * s, -0.25 * s);
  const legR = addPart(root, boxGeo(0.45 * s, 0.85 * s, 0.38 * s), legMat, 0, 0.42 * s, 0.25 * s);
  // Dark boots, parented to the legs so they swing with the walk cycle.
  addPart(legL, boxGeo(0.5 * s, 0.2 * s, 0.44 * s), darkMat, 0, -0.42 * s, 0);
  addPart(legR, boxGeo(0.5 * s, 0.2 * s, 0.44 * s), darkMat, 0, -0.42 * s, 0);
  root.userData.leftLeg = legL;
  root.userData.rightLeg = legR;

  const torso = new THREE.Group();
  torso.position.set(0, 0.85 * s, 0);
  root.add(torso);
  root.userData.torsoPivot = torso;
  root.userData.baseTorsoY = 0.85 * s;

  addPart(torso, boxGeo(0.58 * s, 0.92 * s, 0.95 * s), hullMat, 0, 0.42 * s, 0);
  addPart(torso, boxGeo(0.62 * s, 0.62 * s, 0.62 * s), hullMat, 0, 1.18 * s, 0);
  addPart(torso, boxGeo(0.16 * s, 0.2 * s, 0.5 * s), glowMat, 0.3 * s, 1.2 * s, 0);
  // Helmet and backpack give infantry a readable silhouette at a glance.
  addPart(torso, boxGeo(0.7 * s, 0.24 * s, 0.72 * s), steelMat, 0, 1.4 * s, 0);
  addPart(torso, boxGeo(0.36 * s, 0.7 * s, 0.6 * s), legMat, -0.45 * s, 0.45 * s, 0);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.2 * s, 0.5 * s, 0);
  torso.add(weaponPivot);
  root.userData.weaponPivot = weaponPivot;

  addPart(weaponPivot, boxGeo(0.95 * s, 0.22 * s, 0.22 * s), darkMat, 0.52 * s, 0, 0.2 * s);
  if (unit.unitRole === 'riot_shield' || unit.unitRole === 'riot_police' || /riot/i.test(unit.name)) {
    const shieldMat = getStdMat('#38BDF8', {
      emissive: '#0EA5E9',
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.82,
    });
    addPart(torso, boxGeo(0.14 * s, 1.35 * s, 0.95 * s), shieldMat, 0.68 * s, 0.35 * s, -0.35 * s);
  }
  if (unit.unitRole === 'pyromaniac') {
    const tankGlow = getStdMat('#F97316', { emissive: '#EA580C', emissiveIntensity: 1.4 });
    addPart(torso, cylGeo(0.2 * s, 0.2 * s, 0.75 * s, 8), tankGlow, -0.45 * s, 0.48 * s, -0.18 * s);
    addPart(torso, cylGeo(0.2 * s, 0.2 * s, 0.75 * s, 8), tankGlow, -0.45 * s, 0.48 * s, 0.18 * s);
  }
  root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 1.05 * s, 0, 0.2 * s, '#FACC15');

  return root;
}

/**
 * Builds procedural Roblox-style Enemy & Boss 3D figures (+X forward)
 */
export function buildEnemyMesh3D(enemy: ActiveEnemy): THREE.Group {
  const root = new THREE.Group();
  const isBoss = enemy.traits.includes('Boss');
  const isStealth = enemy.traits.includes('Stealth');
  const isFlying = enemy.traits.includes('Flying');
  const isArmored = enemy.traits.includes('Armored');

  const s = Math.max(0.7, enemy.radius / 13);
  // Per-enemy material instance for crisp isolated hit-flash reactions
  const bodyMat = new THREE.MeshStandardMaterial({
    color: enemy.color,
    metalness: isArmored ? 0.72 : 0.25,
    roughness: isArmored ? 0.35 : 0.65,
    transparent: isStealth,
    opacity: isStealth ? 0.52 : 1,
  });
  root.userData.bodyMat = bodyMat;

  const accMat = getStdMat(enemy.accentColor, {
    emissive: enemy.accentColor,
    emissiveIntensity: isBoss ? 1.2 : 0.75,
    roughness: 0.3,
    transparent: isStealth,
    opacity: isStealth ? 0.65 : 1,
  });
  const darkMat = getStdMat('#0F172A', { metalness: 0.6, roughness: 0.4 });

  // Steampunk Zeppelins, Sky-Kaiser Dirigible & Bliss Gunship Helicopter
  if (
    enemy.archetypeId === 'steampunk_zeppelin' ||
    enemy.archetypeId === 'boss_sky_kaiser' ||
    enemy.archetypeId === 'boss_bliss_chopper'
  ) {
    if (enemy.archetypeId === 'boss_bliss_chopper') {
      addPart(root, boxGeo(4.6 * s, 1.35 * s, 1.65 * s), bodyMat, 0, 2.2 * s, 0);
      addPart(root, boxGeo(2.8 * s, 0.5 * s, 0.5 * s), darkMat, -3.2 * s, 2.4 * s, 0);
      addPart(root, boxGeo(1.1 * s, 0.6 * s, 1.15 * s), accMat, 1.8 * s, 2.35 * s, 0);
      addPart(root, boxGeo(1.3 * s, 0.22 * s, 3.8 * s), darkMat, 0.3 * s, 2.1 * s, 0);
      const rotor = new THREE.Group();
      rotor.position.set(0, 3.15 * s, 0);
      addPart(rotor, boxGeo(6.4 * s, 0.1 * s, 0.32 * s), accMat, 0, 0, 0);
      addPart(rotor, boxGeo(0.32 * s, 0.1 * s, 6.4 * s), accMat, 0, 0, 0);
      root.add(rotor);
      root.userData.rotorPivot = rotor;
      return root;
    }
    const zLen = isBoss ? 5.6 * s : 4.2 * s;
    addPart(root, sphereGeo(1.35 * s, 12, 10), bodyMat, 0, 2.35 * s, 0).scale.set(zLen / (2.5 * s), 0.78, 0.85);
    addPart(root, torusGeo(1.12 * s, 0.1 * s, 6, 16), accMat, 0, 2.35 * s, 0, 0, Math.PI / 2, 0);
    addPart(root, boxGeo(2.1 * s, 0.8 * s, 1.0 * s), darkMat, 0, 0.85 * s, 0);
    addPart(root, boxGeo(0.25 * s, 1.4 * s, 2.8 * s), accMat, -1.6 * s, 2.2 * s, 0);
    if (isBoss) {
      addPart(root, cylGeo(0.16 * s, 0.18 * s, 1.8 * s, 6), accMat, 1.2 * s, 0.8 * s, -0.75 * s, 0, 0, Math.PI / 2);
      addPart(root, cylGeo(0.16 * s, 0.18 * s, 1.8 * s, 6), accMat, 1.2 * s, 0.8 * s, 0.75 * s, 0, 0, Math.PI / 2);
    }
    return root;
  }

  // Quadruped / Robotic Bosses (Razorback Proto & Black Tusk Robot)
  if (enemy.archetypeId === 'boss_razorback_proto' || enemy.archetypeId === 'black_tusk_robot') {
    addPart(root, boxGeo(2.4 * s, 0.9 * s, 2.0 * s), bodyMat, 0, 1.35 * s, 0);
    for (const [lx, lz] of [[-0.9 * s, -0.9 * s], [0.9 * s, -0.9 * s], [-0.9 * s, 0.9 * s], [0.9 * s, 0.9 * s]]) {
      addPart(root, boxGeo(0.32 * s, 1.2 * s, 0.32 * s), darkMat, lx, 0.6 * s, lz);
    }
    addPart(root, sphereGeo(0.45 * s, 10, 8), accMat, 0.95 * s, 1.4 * s, 0);
    addPart(root, cylGeo(0.2 * s, 0.22 * s, 1.7 * s, 8), darkMat, 1.05 * s, 2.0 * s, 0, 0, 0, Math.PI / 2);
    return root;
  }

  // Summer Abyssal Crustaceans, Sharks & Kraken King
  if (enemy.archetypeId === 'crab_crawler' || enemy.archetypeId === 'boss_shark_titan' || enemy.archetypeId === 'boss_kraken_king') {
    if (enemy.archetypeId === 'crab_crawler') {
      addPart(root, cylGeo(1.05 * s, 1.25 * s, 0.65 * s, 8), bodyMat, 0, 0.65 * s, 0);
      addPart(root, boxGeo(0.8 * s, 0.4 * s, 0.45 * s), accMat, 0.9 * s, 0.6 * s, -0.75 * s);
      addPart(root, boxGeo(0.8 * s, 0.4 * s, 0.45 * s), accMat, 0.9 * s, 0.6 * s, 0.75 * s);
      return root;
    }
    if (enemy.archetypeId === 'boss_shark_titan') {
      addPart(root, boxGeo(3.6 * s, 1.15 * s, 1.45 * s), bodyMat, 0, 1.35 * s, 0);
      addPart(root, coneGeo(0.75 * s, 1.55 * s, 4), bodyMat, 2.4 * s, 1.35 * s, 0, 0, Math.PI / 4, -Math.PI / 2);
      addPart(root, coneGeo(0.55 * s, 1.35 * s, 4), accMat, -0.1 * s, 2.35 * s, 0);
      addPart(root, boxGeo(0.35 * s, 0.14 * s, 2.9 * s), darkMat, 0.3 * s, 1.2 * s, 0);
      return root;
    }
    // Kraken King: Towering Tentacled Leviathan
    addPart(root, coneGeo(1.4 * s, 3.2 * s, 8), bodyMat, 0, 2.4 * s, 0);
    addPart(root, sphereGeo(0.55 * s, 10, 8), accMat, 0.85 * s, 2.1 * s, 0);
    for (let t = 0; t < 6; t++) {
      const ang = (t / 6) * Math.PI * 2;
      addPart(root, cylGeo(0.18 * s, 0.32 * s, 1.85 * s, 6), accMat, Math.cos(ang) * 1.1 * s, 0.85 * s, Math.sin(ang) * 1.1 * s, Math.sin(ang) * 0.4, 0, -Math.cos(ang) * 0.4);
    }
    return root;
  }

  // Anti-Air Dedicated Enemies & Horizon Space Station Security
  if (
    enemy.archetypeId === 'sam_carrier' ||
    enemy.archetypeId === 'orbital_aa_phalanx' ||
    enemy.archetypeId === 'sky_hunter_drone'
  ) {
    if (enemy.archetypeId === 'sky_hunter_drone') {
      addPart(root, boxGeo(2.2 * s, 0.38 * s, 0.65 * s), bodyMat, 0, 1.6 * s, 0);
      addPart(root, boxGeo(0.85 * s, 0.12 * s, 2.8 * s), accMat, -0.1 * s, 1.6 * s, 0);
      addPart(root, cylGeo(0.12 * s, 0.14 * s, 1.15 * s, 6), darkMat, 1.15 * s, 1.48 * s, 0, 0, 0, Math.PI / 2);
      return root;
    }
    if (enemy.archetypeId === 'sam_carrier') {
      addPart(root, boxGeo(2.9 * s, 0.68 * s, 1.65 * s), darkMat, 0, 0.45 * s, 0);
      addPart(root, boxGeo(2.6 * s, 0.72 * s, 1.5 * s), bodyMat, 0, 1.05 * s, 0);
      // Angled 4-Tube SAM Missile Rack
      addPart(root, boxGeo(1.45 * s, 0.75 * s, 1.15 * s), accMat, -0.3 * s, 1.75 * s, 0, 0, 0, 0.45);
      return root;
    }
    // orbital_aa_phalanx
    addPart(root, boxGeo(3.2 * s, 0.85 * s, 2.1 * s), darkMat, 0, 0.52 * s, 0);
    addPart(root, sphereGeo(0.88 * s, 10, 8), bodyMat, 0, 1.65 * s, 0);
    addPart(root, cylGeo(0.14 * s, 0.16 * s, 1.9 * s, 6), accMat, 1.15 * s, 1.45 * s, -0.45 * s, 0, 0, Math.PI / 2);
    addPart(root, cylGeo(0.14 * s, 0.16 * s, 1.9 * s, 6), accMat, 1.15 * s, 1.45 * s, 0.45 * s, 0, 0, Math.PI / 2);
    return root;
  }

  // Horizon Hostile Evolved Tower Emplacements (Space Station perimeter security)
  if (enemy.isHostileTower || enemy.archetypeId.startsWith('hostile_evolved_')) {
    const crimsonGlow = getStdMat('#EF4444', { emissive: '#DC2626', emissiveIntensity: 1.9 });
    addPart(root, cylGeo(1.7 * s, 2.0 * s, 0.52 * s, 8), darkMat, 0, 0.26, 0);
    addPart(root, cylGeo(1.05 * s, 1.3 * s, 1.35 * s, 8), bodyMat, 0, 1.15 * s, 0);
    addPart(root, boxGeo(1.7 * s, 0.78 * s, 1.4 * s), accMat, 0, 2.15 * s, 0);
    addPart(root, cylGeo(0.18 * s, 0.22 * s, 2.4 * s, 8), crimsonGlow, 1.35 * s, 2.2 * s, -0.35 * s, 0, 0, Math.PI / 2);
    addPart(root, cylGeo(0.18 * s, 0.22 * s, 2.4 * s, 8), crimsonGlow, 1.35 * s, 2.2 * s, 0.35 * s, 0, 0, Math.PI / 2);
    return root;
  }

  // Legs use a lightened tint of the body colour instead of near-black, so
  // figures stay readable against the dark battlefield.
  const legTint = new THREE.Color(enemy.color).lerp(new THREE.Color('#0F172A'), 0.55);
  const legMat = getStdMat(`#${legTint.getHexString()}`, { metalness: 0.45, roughness: 0.55 });
  const legL = addPart(root, boxGeo(0.5 * s, 0.9 * s, 0.44 * s), legMat, 0, 0.45 * s, -0.28 * s);
  const legR = addPart(root, boxGeo(0.5 * s, 0.9 * s, 0.44 * s), legMat, 0, 0.45 * s, 0.28 * s);
  root.userData.leftLeg = legL;
  root.userData.rightLeg = legR;

  addPart(root, boxGeo(0.75 * s, 1.05 * s, 1.15 * s), bodyMat, 0, 1.38 * s, 0);
  addPart(root, boxGeo(0.95 * s, 0.38 * s, 0.38 * s), bodyMat, 0.52 * s, 1.55 * s, -0.72 * s);
  addPart(root, boxGeo(0.95 * s, 0.38 * s, 0.38 * s), bodyMat, 0.52 * s, 1.55 * s, 0.72 * s);

  addPart(root, boxGeo(0.72 * s, 0.72 * s, 0.72 * s), bodyMat, 0, 2.25 * s, 0);
  addPart(root, boxGeo(0.14 * s, 0.16 * s, 0.52 * s), accMat, 0.35 * s, 2.28 * s, 0);

  // Backpack gives ground infantry a readable side profile; drones skip it.
  if (!isFlying) {
    addPart(root, boxGeo(0.42 * s, 0.9 * s, 0.9 * s), darkMat, -0.5 * s, 1.4 * s, 0);
  }

  // Fish-People dorsal fin
  if (enemy.archetypeId === 'fish_person_raider' || enemy.archetypeId === 'abyssal_harpooner') {
    addPart(root, coneGeo(0.28 * s, 0.9 * s, 4), accMat, -0.25 * s, 2.2 * s, 0, 0, 0, 0.4);
  }

  // Heavy units get bulkier shoulder pads so brutes read apart from grunts.
  if (/brute|heavy|titan|juggernaut|golem|colossus|dread|mega|warboss|stompa|nutcracker|chimera|exosuit|enforcer/i.test(enemy.name) && !isFlying) {
    addPart(root, boxGeo(0.7 * s, 0.5 * s, 1.5 * s), darkMat, 0, 1.92 * s, 0);
  }

  if (enemy.archetypeId === 'flak_trooper') {
    addPart(root, cylGeo(0.12 * s, 0.12 * s, 1.3 * s, 6), accMat, 0.35 * s, 2.15 * s, -0.68 * s, 0, 0, 0.55);
    addPart(root, cylGeo(0.12 * s, 0.12 * s, 1.3 * s, 6), accMat, 0.35 * s, 2.15 * s, 0.68 * s, 0, 0, 0.55);
  }

  if (enemy.archetypeId === 'rebel_convict' || enemy.archetypeId === 'rebel_exosuit_breaker') {
    addPart(root, boxGeo(0.16 * s, 1.35 * s, 0.95 * s), darkMat, 0.85 * s, 1.35 * s, -0.45 * s);
  }

  if (isArmored) {
    addPart(root, boxGeo(0.88 * s, 0.75 * s, 1.28 * s), darkMat, 0, 1.45 * s, 0);
    addPart(root, boxGeo(0.55 * s, 0.4 * s, 0.48 * s), accMat, 0, 1.85 * s, -0.82 * s);
    addPart(root, boxGeo(0.55 * s, 0.4 * s, 0.48 * s), accMat, 0, 1.85 * s, 0.82 * s);
  }

  if (isFlying) {
    addPart(root, boxGeo(0.55 * s, 0.15 * s, 2.7 * s), accMat, -0.2 * s, 1.65 * s, 0);
  }

  if (isBoss) {
    addPart(root, boxGeo(0.9 * s, 0.65 * s, 0.72 * s), accMat, 0, 1.95 * s, -0.95 * s);
    addPart(root, boxGeo(0.9 * s, 0.65 * s, 0.72 * s), accMat, 0, 1.95 * s, 0.95 * s);
    addPart(root, sphereGeo(0.34 * s, 10, 8), accMat, 0.38 * s, 1.45 * s, 0);
    addPart(root, coneGeo(0.16 * s, 0.75 * s, 5), accMat, 0, 2.85 * s, -0.28 * s, 0, 0, -0.2);
    addPart(root, coneGeo(0.16 * s, 0.75 * s, 5), accMat, 0, 2.85 * s, 0.28 * s, 0, 0, -0.2);

    if (enemy.archetypeId === 'boss_general_fallout') {
      const nukeMat = getStdMat('#84CC16', { emissive: '#84CC16', emissiveIntensity: 1.6 });
      addPart(root, cylGeo(0.28 * s, 0.28 * s, 1.25 * s, 8), nukeMat, -0.45 * s, 1.95 * s, -0.55 * s);
      addPart(root, cylGeo(0.28 * s, 0.28 * s, 1.25 * s, 8), nukeMat, -0.45 * s, 1.95 * s, 0.55 * s);
    } else if (enemy.archetypeId === 'boss_chronos_apex') {
      const halo = addPart(root, torusGeo(1.75 * s, 0.12 * s, 8, 24), accMat, -0.3 * s, 2.2 * s, 0, 0, Math.PI / 2, 0);
      root.userData.chronoHalo = halo;
    } else if (enemy.archetypeId === 'boss_mastermind_helena') {
      const halo = addPart(root, torusGeo(1.95 * s, 0.14 * s, 8, 24), accMat, 0, 2.4 * s, 0, 0, Math.PI / 2, 0);
      root.userData.chronoHalo = halo;
      addPart(root, boxGeo(1.9 * s, 0.22 * s, 0.22 * s), accMat, 1.15 * s, 1.6 * s, -0.85 * s);
      addPart(root, boxGeo(1.9 * s, 0.22 * s, 0.22 * s), accMat, 1.15 * s, 1.6 * s, 0.85 * s);
    } else if (enemy.archetypeId === 'boss_strike_leader') {
      const coalGlow = getStdMat('#F97316', { emissive: '#EA580C', emissiveIntensity: 1.8 });
      addPart(root, cylGeo(0.45 * s, 0.52 * s, 1.6 * s, 8), coalGlow, -0.65 * s, 1.8 * s, 0);
      addPart(root, boxGeo(0.55 * s, 1.15 * s, 0.55 * s), accMat, 1.2 * s, 1.55 * s, 0.72 * s);
    } else if (enemy.archetypeId === 'boss_rebellion_warden') {
      addPart(root, boxGeo(0.24 * s, 2.2 * s, 1.6 * s), darkMat, 1.05 * s, 1.55 * s, -0.55 * s);
      addPart(root, cylGeo(0.2 * s, 0.24 * s, 1.75 * s, 8), accMat, 1.05 * s, 1.65 * s, 0.8 * s, 0, 0, Math.PI / 2);
    } else if (enemy.archetypeId === 'boss_permafrost_leviathan') {
      addPart(root, coneGeo(0.32 * s, 1.35 * s, 5), accMat, -0.35 * s, 2.5 * s, 0, 0, 0, 0.35);
    } else if (enemy.archetypeId === 'boss_hollow_warden') {
      addPart(root, torusGeo(1.1 * s, 0.09 * s, 6, 18), accMat, 0, 2.85 * s, 0, Math.PI / 2, 0, 0);
    } else if (enemy.archetypeId === 'boss_joe_ferro') {
      const tankGlow = getStdMat('#F97316', { emissive: '#EA580C', emissiveIntensity: 1.6 });
      addPart(root, cylGeo(0.34 * s, 0.34 * s, 1.45 * s, 8), tankGlow, -0.55 * s, 1.75 * s, -0.4 * s);
      addPart(root, cylGeo(0.34 * s, 0.34 * s, 1.45 * s, 8), tankGlow, -0.55 * s, 1.75 * s, 0.4 * s);
    } else if (enemy.archetypeId === 'boss_plague_krampus') {
      const plagueMat = getStdMat('#84CC16', { emissive: '#65A30D', emissiveIntensity: 1.5 });
      addPart(root, boxGeo(0.8 * s, 1.4 * s, 1.1 * s), plagueMat, -0.65 * s, 1.6 * s, 0);
      addPart(root, coneGeo(0.22 * s, 1.15 * s, 5), accMat, 0.15 * s, 3.05 * s, -0.4 * s, -0.3, 0, 0);
      addPart(root, coneGeo(0.22 * s, 1.15 * s, 5), accMat, 0.15 * s, 3.05 * s, 0.4 * s, 0.3, 0, 0);
    } else if (enemy.archetypeId === 'boss_chimera_titan') {
      addPart(root, cylGeo(0.22 * s, 0.24 * s, 1.8 * s, 8), accMat, 0.9 * s, 1.9 * s, -0.8 * s, 0, 0, Math.PI / 2);
      addPart(root, cylGeo(0.22 * s, 0.24 * s, 1.8 * s, 8), accMat, 0.9 * s, 1.9 * s, 0.8 * s, 0, 0, Math.PI / 2);
    } else if (enemy.archetypeId === 'boss_air_raid_ace') {
      const skyGlow = getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 1.7 });
      addPart(root, boxGeo(3.6 * s, 0.65 * s, 1.35 * s), darkMat, 0, 2.35 * s, 0);
      addPart(root, boxGeo(1.35 * s, 0.2 * s, 4.8 * s), bodyMat, -0.15 * s, 2.4 * s, 0);
      addPart(root, cylGeo(0.45 * s, 0.5 * s, 1.25 * s, 8), skyGlow, -0.2 * s, 2.4 * s, -1.75 * s, 0, 0, Math.PI / 2);
      addPart(root, cylGeo(0.45 * s, 0.5 * s, 1.25 * s, 8), skyGlow, -0.2 * s, 2.4 * s, 1.75 * s, 0, 0, Math.PI / 2);
      addPart(root, cylGeo(0.18 * s, 0.22 * s, 1.8 * s, 8), skyGlow, 1.45 * s, 2.05 * s, 0, 0, 0, Math.PI / 2);
    } else if (enemy.archetypeId === 'boss_air_sniper') {
      const sniperLaser = getStdMat('#EF4444', { emissive: '#DC2626', emissiveIntensity: 2.0 });
      addPart(root, boxGeo(2.8 * s, 0.58 * s, 1.1 * s), darkMat, 0, 2.45 * s, 0);
      addPart(root, boxGeo(0.95 * s, 0.16 * s, 4.4 * s), accMat, -0.35 * s, 2.48 * s, 0);
      addPart(root, cylGeo(0.14 * s, 0.2 * s, 3.2 * s, 8), sniperLaser, 1.9 * s, 2.35 * s, 0, 0, 0, Math.PI / 2);
      addPart(root, sphereGeo(0.38 * s, 10, 8), sniperLaser, 0.9 * s, 2.55 * s, 0);
    } else if (enemy.archetypeId === 'boss_trio_fast') {
      const speedGlow = getStdMat('#7DD3FC', { emissive: '#38BDF8', emissiveIntensity: 1.8 });
      addPart(root, boxGeo(0.25 * s, 0.9 * s, 1.9 * s), speedGlow, -0.55 * s, 1.75 * s, 0, 0, 0, -0.35);
      addPart(root, boxGeo(1.7 * s, 0.16 * s, 0.24 * s), speedGlow, 1.05 * s, 1.45 * s, -0.8 * s);
      addPart(root, boxGeo(1.7 * s, 0.16 * s, 0.24 * s), speedGlow, 1.05 * s, 1.45 * s, 0.8 * s);
    } else if (enemy.archetypeId === 'boss_trio_tank') {
      const amberMat = getStdMat('#F59E0B', { emissive: '#D97706', emissiveIntensity: 1.4 });
      addPart(root, boxGeo(1.35 * s, 1.55 * s, 2.15 * s), darkMat, 0, 1.65 * s, 0);
      addPart(root, boxGeo(0.32 * s, 2.2 * s, 1.85 * s), amberMat, 1.05 * s, 1.45 * s, 0);
      addPart(root, cylGeo(0.28 * s, 0.32 * s, 1.6 * s, 8), darkMat, 0.55 * s, 2.35 * s, -1.05 * s, 0, 0, Math.PI / 2);
      addPart(root, cylGeo(0.28 * s, 0.32 * s, 1.6 * s, 8), darkMat, 0.55 * s, 2.35 * s, 1.05 * s, 0, 0, Math.PI / 2);
    } else if (enemy.archetypeId === 'boss_the_emperor') {
      const emperorGold = getStdMat('#FACC15', { emissive: '#EAB308', emissiveIntensity: 1.75, metalness: 0.9, roughness: 0.18 });
      const emperorCrimson = getStdMat('#EF4444', { emissive: '#B91C1C', emissiveIntensity: 1.65 });
      const halo = addPart(root, torusGeo(2.25 * s, 0.16 * s, 8, 28), emperorGold, -0.25 * s, 2.35 * s, 0, 0, Math.PI / 2, 0);
      root.userData.chronoHalo = halo;
      addPart(root, boxGeo(1.4 * s, 2.15 * s, 1.85 * s), emperorCrimson, 0, 1.8 * s, 0);
      addPart(root, coneGeo(0.45 * s, 1.25 * s, 6), emperorGold, 0, 3.35 * s, 0);
      addPart(root, coneGeo(0.22 * s, 1.15 * s, 5), emperorGold, 0.1 * s, 3.25 * s, -0.45 * s, -0.28, 0, 0);
      addPart(root, coneGeo(0.22 * s, 1.15 * s, 5), emperorGold, 0.1 * s, 3.25 * s, 0.45 * s, 0.28, 0, 0);
      addPart(root, cylGeo(0.26 * s, 0.32 * s, 2.3 * s, 8), emperorGold, 1.15 * s, 1.95 * s, -1.05 * s, 0, 0, Math.PI / 2);
      addPart(root, cylGeo(0.26 * s, 0.32 * s, 2.3 * s, 8), emperorGold, 1.15 * s, 1.95 * s, 1.05 * s, 0, 0, Math.PI / 2);
    }
  }

  return root;
}

function darkMatFromStd(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  return mat;
}

/**
 * Progressive 3D facility preview for the Evolved Research Lab (Tier 0 Outpost -> Tier 4 Orbiting Space Station).
 */
export function buildLabFacilityMesh3D(
  labLevel: number,
  options?: { moonBaseLevel?: number; dataCoreLevel?: number; passiveUpgradeLevel?: number }
): THREE.Group {
  const root = new THREE.Group();
  const lvl = Math.max(0, Math.min(4, Math.floor(labLevel)));
  const moonLv = Math.max(0, Math.min(2, Math.floor(options?.moonBaseLevel ?? 0)));
  const dcLv = Math.max(0, Math.min(3, Math.floor(options?.dataCoreLevel ?? 0)));
  const passiveLv = Math.max(1, Math.min(5, Math.floor(options?.passiveUpgradeLevel ?? 1)));

  const darkMetal = getStdMat('#0F172A', { metalness: 0.82, roughness: 0.28 });
  const steelMat = getStdMat('#64748B', { metalness: 0.72, roughness: 0.32 });
  const whiteLab = getStdMat('#E2E8F0', { metalness: 0.35, roughness: 0.4 });
  const goldMat = getStdMat('#FACC15', { metalness: 0.88, roughness: 0.22 });
  const crystalGlow = getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 1.75 });
  const plasmaGlow = getStdMat('#A855F7', { emissive: '#9333EA', emissiveIntensity: 1.85 });
  const regolithMat = getStdMat('#94A3B8', { metalness: 0.15, roughness: 0.85 });

  // Attach Data-Core Reactors (rings/pillars around base) & Passive Defense Array turrets
  const attachPeripheralModules = (host: THREE.Group, baseY: number) => {
    for (let i = 0; i < dcLv; i++) {
      const ang = (i * Math.PI * 2) / 3 - Math.PI / 6;
      const rx = Math.cos(ang) * 2.75;
      const rz = Math.sin(ang) * 2.75;
      addPart(host, cylGeo(0.24, 0.28, 1.35, 8), darkMetal, rx, baseY + 0.68, rz);
      addPart(host, cylGeo(0.18, 0.18, 0.65, 8), crystalGlow, rx, baseY + 1.45, rz);
    }
    if (passiveLv >= 2) {
      // Passive Defense Array satellite/laser turret
      const turretColor = passiveLv >= 5 ? goldMat : passiveLv >= 3 ? plasmaGlow : crystalGlow;
      addPart(host, cylGeo(0.35, 0.42, 0.45, 8), darkMetal, -2.55, baseY + 0.22, 1.85);
      addPart(host, boxGeo(0.42, 0.35, 0.55), steelMat, -2.55, baseY + 0.6, 1.85);
      addPart(host, cylGeo(0.08, 0.08, 0.85, 6), turretColor, -2.55, baseY + 0.72, 2.25, Math.PI / 2, 0, 0);
    }
    if (moonLv >= 1) {
      // Floating Lunar Outpost / Magnum Opus Research Bay satellite platform
      const lunar = new THREE.Group();
      lunar.position.set(2.55, baseY + 3.05, -1.75);
      addPart(lunar, sphereGeo(0.92, 14, 10), regolithMat, 0, 0, 0);
      addPart(lunar, cylGeo(0.52, 0.68, 0.38, 8), whiteLab, 0, 0.85, 0);
      addPart(lunar, sphereGeo(0.34, 10, 8), crystalGlow, 0, 1.15, 0);
      if (moonLv >= 2) {
        addPart(lunar, torusGeo(1.25, 0.07, 6, 20), goldMat, 0, 0.9, 0, Math.PI / 2, 0, 0);
        addPart(lunar, cylGeo(0.09, 0.14, 0.85, 6), plasmaGlow, 0, 1.55, 0);
      }
      host.add(lunar);
    }
  };

  if (lvl === 4) {
    // Tier 4: Orbiting Space Station above a holographic planetary arc
    const planetGlow = getStdMat('#0284C7', {
      emissive: '#0369A1',
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.48,
      wireframe: true,
    });
    addPart(root, sphereGeo(2.8, 16, 12), planetGlow, 0, -2.55, 0);

    const station = new THREE.Group();
    station.position.set(0, 1.55, 0);
    // Central Zero-G Reactor Spire + Habitat Torus Ring
    addPart(station, cylGeo(0.55, 0.72, 3.8, 12), whiteLab, 0, 0, 0);
    addPart(station, sphereGeo(0.75, 14, 10), plasmaGlow, 0, 0.2, 0);
    addPart(station, torusGeo(2.15, 0.26, 10, 28), steelMat, 0, 0, 0, Math.PI / 2, 0, 0);
    addPart(station, torusGeo(2.15, 0.09, 8, 28), crystalGlow, 0, 0.22, 0, Math.PI / 2, 0, 0);
    // 4 Quad Solar Array Wings
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const wing = new THREE.Group();
      wing.rotation.y = ang;
      addPart(wing, boxGeo(2.4, 0.08, 0.95), darkMetal, 2.95, 0.1, 0);
      addPart(wing, boxGeo(2.25, 0.09, 0.82), crystalGlow, 2.95, 0.11, 0);
      station.add(wing);
    }
    // Top Golden Telemetry Spire
    addPart(station, cylGeo(0.08, 0.2, 1.5, 8), goldMat, 0, 2.5, 0);
    attachPeripheralModules(station, -0.35);
    root.add(station);
    return root;
  }

  // Ground Lab Foundation Pad (Levels 0..3)
  addPart(root, cylGeo(3.2, 3.6, 0.45, 8), darkMetal, 0, 0.22, 0);

  if (lvl === 0) {
    // Tier 0: Field Outpost Trailer + Whip Antenna
    addPart(root, boxGeo(3.0, 1.45, 2.1), steelMat, 0, 1.15, 0);
    addPart(root, boxGeo(3.15, 0.22, 2.25), darkMetal, 0, 1.95, 0);
    addPart(root, cylGeo(0.06, 0.09, 2.1, 6), goldMat, -1.0, 3.0, -0.6);
    addPart(root, sphereGeo(0.22, 8, 6), crystalGlow, -1.0, 4.1, -0.6);
    attachPeripheralModules(root, 0.25);
    return root;
  }

  // Tier 1+: Armored White/Slate Modular R&D Building
  addPart(root, boxGeo(3.9, 1.65, 3.2), whiteLab, -0.15, 1.25, 0);
  addPart(root, boxGeo(4.1, 0.28, 3.4), darkMetal, -0.15, 2.18, 0);
  addPart(root, boxGeo(0.45, 0.95, 1.25), crystalGlow, 1.72, 1.05, 0);

  if (lvl >= 2) {
    // Tier 2+: Twin Crystal Energy Conduits & Cleanroom Dome
    addPart(root, sphereGeo(1.15, 14, 10), crystalGlow, -0.3, 2.45, 0);
    addPart(root, cylGeo(0.32, 0.38, 2.2, 8), steelMat, -1.55, 1.55, -1.15);
    addPart(root, cylGeo(0.32, 0.38, 2.2, 8), steelMat, -1.55, 1.55, 1.15);
  }

  if (lvl >= 3) {
    // Tier 3: Orbital Uplink Phased-Array Dish & Plasma Halo
    addPart(root, torusGeo(1.7, 0.08, 6, 22), plasmaGlow, 0, 3.35, 0, Math.PI / 2, 0, 0);
    addPart(root, cylGeo(0.18, 0.28, 1.6, 8), goldMat, 1.15, 2.95, -0.8);
    addPart(root, coneGeo(0.95, 0.55, 12), whiteLab, 1.15, 3.85, -0.8, 0.45, 0, 0);
    addPart(root, sphereGeo(0.24, 8, 6), plasmaGlow, 1.15, 4.15, -0.6);
  }

  attachPeripheralModules(root, 0.25);
  return root;
}


