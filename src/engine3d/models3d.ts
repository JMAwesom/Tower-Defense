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

      // Bottom 1+: WW1 Trench Sandbag Parapet & Signal Flagstaff
      if (bottomLevel >= 1) {
        addPart(root, boxGeo(0.65, 0.65, 3.8), sandbagMat, 1.85, 0.72, 0);
        addPart(root, cylGeo(0.06, 0.06, 2.4, 6), steelMat, 1.45, 2.9, 1.15);
        addPart(
          root,
          boxGeo(0.06, 0.68, 1.05),
          getStdMat('#D97706', { emissive: '#B45309', emissiveIntensity: 0.6 }),
          1.45,
          3.75,
          0.65
        );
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
      // Victorian Automaton Foundry: Iron Archway + Glowing Doors + 3 Rising Pistons + Chief Engineer + Red Warning Beacon
      const emberMat = getStdMat('#FF7A1A', { emissive: '#FF5500', emissiveIntensity: 1.7 });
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
      const isHangar = silhouette === 'hangar';
      if (isHangar) {
        // Endgame GDA Airfield: Runway pad, landing lights, arched hangar bay, fuel tanks & radar
        addPart(root, boxGeo(5.2, 0.36, 5.2), darkMetal, 0, 0.18, 0);
        // Runway strip (+X) with glowing taxi lights
        addPart(root, boxGeo(4.8, 0.08, 1.9), steelMat, 0.1, 0.38, 1.25);
        for (const lx of [-1.8, -0.6, 0.6, 1.8]) {
          addPart(root, boxGeo(0.24, 0.1, 0.14), accMat, lx, 0.43, 0.35);
          addPart(root, boxGeo(0.24, 0.1, 0.14), accMat, lx, 0.43, 2.15);
        }
        // Main Armored Aircraft Bay
        addPart(root, boxGeo(3.6, 1.85, 2.4), priMat, -0.35, 1.28, -1.05);
        addPart(root, cylGeo(1.18, 1.18, 3.55, 10), secMat, -0.35, 2.1, -1.05, 0, 0, Math.PI / 2);
        // Glowing Hangar Bay Portal
        addPart(root, boxGeo(0.35, 1.4, 1.75), accMat, 1.38, 1.1, -1.05);
        // Twin Fuel Tanks
        addPart(root, cylGeo(0.36, 0.36, 1.5, 8), brassMat, -1.7, 1.1, 1.45);
        addPart(root, cylGeo(0.36, 0.36, 1.5, 8), brassMat, -1.0, 1.1, 1.45);
        // Rotating Tactical Radar Dish on roof
        const dish = new THREE.Group();
        dish.position.set(-0.6, 3.25, -1.05);
        addPart(dish, cylGeo(0.14, 0.2, 0.6, 6), steelMat, 0, -0.15, 0);
        addPart(dish, boxGeo(0.24, 0.75, 1.25), accMat, 0, 0.3, 0, 0, 0, 0.35);
        root.add(dish);
        root.userData.spinPivot = dish;
        root.userData.muzzleLocal = new THREE.Vector3(0, 3.2, 0);
        // Tier evolutions: second jet pad (Top 3+), gantry crane (Bottom 3+), twin radar dish (Bottom 5)
        if (topLevel >= 3) {
          addPart(root, boxGeo(4.4, 0.08, 1.6), steelMat, 0.2, 0.4, -2.6);
          addPart(root, boxGeo(0.25, 0.25, 0.25), accMat, 1.5, 0.5, -2.6);
        }
        if (bottomLevel >= 3) {
          addPart(root, boxGeo(0.25, 3.0, 0.25), steelMat, 2.3, 1.9, 0.9);
          addPart(root, boxGeo(0.25, 0.25, 2.4), steelMat, 2.3, 3.4, 0.2);
        }
        if (bottomLevel >= 5) {
          const dish2 = new THREE.Group();
          dish2.position.set(1.0, 3.25, -1.05);
          addPart(dish2, cylGeo(0.14, 0.2, 0.6, 6), steelMat, 0, -0.15, 0);
          addPart(dish2, boxGeo(0.24, 0.75, 1.25), accMat, 0, 0.3, 0, 0, 0, -0.35);
          root.add(dish2);
        }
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

      if (bottomLevel >= 2) {
        // Glowing Stealth Reveal Dome + Telemetry Uplink Rod
        const domeMat = getStdMat('#10B981', {
          emissive: '#10B981',
          emissiveIntensity: 1.1,
          transparent: true,
          opacity: 0.45,
        });
        addPart(root, sphereGeo(1.15, 12, 8), domeMat, 0, 2.25, 0);
      }

      if (topLevel >= 3) {
        // Dorsal Kamikaze Drone Launch Rack
        addPart(root, boxGeo(2.2, 0.25, 1.4), darkMetal, 0, 1.55, 0);
        for (const dz of [-0.45, 0.45]) {
          addPart(root, coneGeo(0.24, 0.75, 4), secMat, 0.8, 1.82, dz, 0, 0, -Math.PI / 2);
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

      if (topLevel >= 3) {
        // 30mm/40mm Tripod Rotary Autocannon
        addPart(weaponPivot, boxGeo(1.25, 0.52, 0.52), darkMetal, 0.85, -0.04, 0);
        addPart(weaponPivot, boxGeo(0.5, 0.45, 0.35), brassMat, 0.6, -0.22, -0.45);
        const spinBarrels = addMultiBarrelCluster(
          weaponPivot,
          1.7,
          -0.02,
          0,
          1.55,
          0.16,
          0.075,
          4,
          steelMat,
          accMat
        );
        root.userData.spinBarrels = spinBarrels;
        root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.55, -0.02, 0, '#F59E0B');
        root.userData.muzzleLocal = new THREE.Vector3(2.7, 1.75, 0);
      } else if (bottomLevel >= 3) {
        // Orbital Hyper-Laser Rifle
        const laserMat = getStdMat('#38BDF8', { emissive: '#06B6D4', emissiveIntensity: 1.7 });
        addPart(weaponPivot, boxGeo(1.4, 0.32, 0.3), darkMetal, 0.95, 0.08, 0.12);
        addPart(weaponPivot, cylGeo(0.08, 0.1, 2.35, 8), laserMat, 2.35, 0.1, 0.12, 0, 0, Math.PI / 2);
        addPart(weaponPivot, cylGeo(0.14, 0.14, 0.55, 8), accMat, 1.15, 0.34, 0.12, 0, 0, Math.PI / 2);
        root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 3.6, 0.1, 0.12, '#38BDF8');
        root.userData.muzzleLocal = new THREE.Vector3(3.75, 1.9, 0.12);
      } else {
        // Long Anti-Materiel Sniper Rifle + Bipod
        addPart(weaponPivot, boxGeo(1.15, 0.24, 0.24), darkMetal, 0.85, 0.08, 0.15);
        addPart(weaponPivot, cylGeo(0.06, 0.08, 1.95, 6), steelMat, 2.05, 0.1, 0.15, 0, 0, Math.PI / 2);
        addPart(weaponPivot, cylGeo(0.09, 0.09, 0.5, 8), accMat, 0.95, 0.28, 0.15, 0, 0, Math.PI / 2);
        root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 3.1, 0.1, 0.15, accentColor);
        root.userData.muzzleLocal = new THREE.Vector3(3.25, 1.9, 0.15);
      }
      break;
    }

    case 'prison': {
      // Concrete Penitentiary Compound, Chain-Link Yard, Watchtower & Cellblock Gate (Top: Guard Armory, Bottom: Riot Yard)
      const concreteMat = getStdMat('#475569', { roughness: 0.88, metalness: 0.15 });
      const sirenMat = getStdMat(bottomLevel >= 2 ? '#EF4444' : '#38BDF8', {
        emissive: bottomLevel >= 2 ? '#DC2626' : '#0EA5E9',
        emissiveIntensity: 1.5,
      });
      addPart(root, boxGeo(4.8, 0.4, 4.6), darkMetal, 0, 0.2, 0);
      addPart(root, boxGeo(3.9, 1.85, 2.2), concreteMat, -0.25, 1.32, -0.75);
      addPart(root, boxGeo(3.6, 0.28, 1.8), priMat, -0.25, 2.38, -0.75);
      // Cellblock Bars
      for (let b = -1.4; b <= 1.4; b += 0.56) {
        addPart(root, cylGeo(0.05, 0.05, 1.65, 6), steelMat, b - 0.25, 1.22, 0.4);
      }
      // Corner Watchtower + Searchlight
      addPart(root, boxGeo(1.1, 3.3, 1.1), darkMetal, 1.55, 1.85, -1.35);
      addPart(root, boxGeo(1.45, 0.95, 1.45), secMat, 1.55, 3.65, -1.35);
      const beacon = addPart(root, cylGeo(0.28, 0.28, 0.35, 8), sirenMat, 1.55, 4.3, -1.35);
      root.userData.spinPivot = beacon;
      // Front Sally-Port Gate Arch
      addPart(root, boxGeo(0.45, 1.6, 1.6), priMat, -1.75, 1.0, 1.1);
      addPart(root, boxGeo(0.45, 1.6, 1.6), priMat, 1.75, 1.0, 1.1);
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
      // Magnum Opus Apex Bombardier: Dual-Spire Siege Nuclear ICBM Mortar Platform
      const radGlow = getStdMat('#84CC16', { emissive: '#65A30D', emissiveIntensity: 1.7 });
      addPart(root, cylGeo(2.5, 2.9, 0.7, 10), darkMetal, 0, 0.35, 0);
      addPart(root, boxGeo(3.6, 0.9, 3.2), priMat, 0, 1.1, 0);
      const turret = new THREE.Group();
      turret.position.set(0, 1.7, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(2.4, 1.35, 2.2), secMat, -0.2, 0.65, 0);
      addPart(weaponPivot, cylGeo(0.42, 0.48, 3.1, 10), darkMetal, 1.15, 1.45, -0.55, 0, 0, 0.92);
      addPart(weaponPivot, cylGeo(0.42, 0.48, 3.1, 10), darkMetal, 1.15, 1.45, 0.55, 0, 0, 0.92);
      addPart(weaponPivot, sphereGeo(0.55, 10, 8), radGlow, -0.85, 1.45, 0);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 2.45, 2.35, 0, '#84CC16');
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
      // Magnum Opus Hyperion Prism Core: Concentric Rotating Floating Energy Rings + Multi-Faceted Spire
      const prismGlow = getStdMat('#38BDF8', { emissive: '#06B6D4', emissiveIntensity: 2.0 });
      addPart(root, cylGeo(2.2, 2.6, 0.7, 8), darkMetal, 0, 0.35, 0);
      addPart(root, cylGeo(1.0, 1.55, 2.6, 8), priMat, 0, 1.9, 0);
      const prismCluster = new THREE.Group();
      prismCluster.position.set(0, 4.2, 0);
      addPart(prismCluster, coneGeo(0.82, 2.2, 6), prismGlow, 0, 0.5, 0);
      addPart(prismCluster, coneGeo(0.82, 1.5, 6), prismGlow, 0, -1.0, 0, Math.PI, 0, 0);
      addPart(prismCluster, torusGeo(1.45, 0.11, 8, 24), accMat, 0, 0, 0, 0.5, 0, 0);
      addPart(prismCluster, torusGeo(1.85, 0.09, 8, 24), secMat, 0, 0, 0, -0.5, 0.7, 0);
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
      // Magnum Opus Aegis Titan-Breaker: Oversized Railgun Citadel on Tracked Chassis
      const railGlow = getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 2.0 });
      addPart(root, boxGeo(4.4, 0.7, 3.8), darkMetal, 0, 0.35, 0);
      addPart(root, boxGeo(3.6, 0.85, 3.0), priMat, 0, 1.0, 0);
      const turret = new THREE.Group();
      turret.position.set(0, 1.65, 0);
      const weaponPivot = new THREE.Group();
      turret.add(weaponPivot);
      addPart(weaponPivot, boxGeo(2.6, 1.15, 2.3), secMat, -0.35, 0.48, 0);
      // Twin Split Hyper-Magnetic Rail Bars
      addPart(weaponPivot, boxGeo(4.2, 0.32, 0.35), darkMetal, 2.2, 0.72, -0.36);
      addPart(weaponPivot, boxGeo(4.2, 0.32, 0.35), darkMetal, 2.2, 0.72, 0.36);
      addPart(weaponPivot, boxGeo(3.8, 0.18, 0.24), railGlow, 2.2, 0.72, 0);
      addPart(weaponPivot, sphereGeo(0.5, 10, 8), railGlow, -1.2, 1.15, 0);
      root.add(turret);
      root.userData.turretPivot = turret;
      root.userData.weaponPivot = weaponPivot;
      root.userData.muzzleMesh = addMuzzleFlash(weaponPivot, 4.45, 0.72, 0, '#38BDF8');
      root.userData.muzzleLocal = new THREE.Vector3(4.5, 2.35, 0);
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

  // Golden variants: gold base ring with four gold pylons, so they read as golden at a glance
  if (def.id.startsWith('golden_')) {
    const goldMat = getStdMat('#FACC15', { metalness: 0.9, roughness: 0.22, emissive: '#B45309', emissiveIntensity: 0.25 });
    const ringR = def.visualConfig.footprintRadius * WORLD_SCALE * 0.7;
    addPart(root, torusGeo(ringR, 0.1, 6, 20), goldMat, 0, 0.2, 0, Math.PI / 2, 0, 0, false);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      addPart(root, cylGeo(0.12, 0.12, 1.1, 6), goldMat, Math.cos(a) * ringR, 0.75, Math.sin(a) * ringR);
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

  // Engineer sentry pod: stationary turret on a small plinth with a glowing barrel
  if (unit.unitRole === 'sentry') {
    addPart(root, cylGeo(0.55 * s, 0.65 * s, 0.35 * s, 8), darkMat, 0, 0.18 * s, 0);
    addPart(root, boxGeo(0.9 * s, 0.55 * s, 0.8 * s), hullMat, 0, 0.6 * s, 0);
    addPart(root, boxGeo(0.35 * s, 0.3 * s, 0.3 * s), glowMat, 0.35 * s, 0.9 * s, 0);
    addPart(root, cylGeo(0.09 * s, 0.09 * s, 0.9 * s, 6), darkMat, 0.7 * s, 0.9 * s, 0, 0, 0, Math.PI / 2);
    root.userData.muzzleLocal = new THREE.Vector3(1.15 * s, 0.9 * s, 0);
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

  // 5) Flying Allied Aircraft (AC-130 Spooky, Valkyrie Gunship, Stealth VTOL, F/A-18 Jets, Stealth Bombers, AWACS, SHD Drones)
  if (unit.isFlying || unit.unitLayer === 'air') {
    const bankGroup = new THREE.Group();
    root.add(bankGroup);
    root.userData.bankGroup = bankGroup;
    const isAc130 = unit.unitRole === 'ac130' || unit.unitRole === 'gunship' || /ac-130|gunship/i.test(unit.name);
    const isVtol = unit.unitRole === 'vtol' || /vtol/i.test(unit.name);
    const isJet = unit.unitRole === 'fighter' || unit.unitRole === 'bomber' || unit.unitRole === 'awacs';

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
  if (/brute|heavy|titan|juggernaut|golem|colossus|dread|mega|warboss|stompa|nutcracker|chimera/i.test(enemy.name) && !isFlying) {
    addPart(root, boxGeo(0.7 * s, 0.5 * s, 1.5 * s), darkMat, 0, 1.92 * s, 0);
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
    }
  }

  return root;
}

function darkMatFromStd(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  return mat;
}
