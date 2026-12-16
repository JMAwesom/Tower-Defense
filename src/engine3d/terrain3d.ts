import * as THREE from 'three';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../data/maps';
import { MapDefinition, Vec2 } from '../types/game';
import { getTerrainAtPoint, isPointOnTrack } from '../engine/terrain';
import {
  CLIFF_HEIGHT,
  getStdMat,
  HALF_H,
  HALF_W,
  ROAD_HEIGHT,
  simToWorldX,
  simToWorldZ,
  WATER_LEVEL,
  WORLD_SCALE,
} from './coords';

export interface CoalGeneratorRig {
  root: THREE.Group;
  coreMesh: THREE.Mesh;
  turbineRings: THREE.Object3D[];
  pointLight: THREE.PointLight;
  emberPoints: THREE.Points;
  emberPosAttr: THREE.BufferAttribute;
  emberBaseX: number;
  emberBaseZ: number;
}

export interface SnowSystem {
  points: THREE.Points;
  geometry: THREE.BufferGeometry;
  material: THREE.PointsMaterial;
  posAttr: THREE.BufferAttribute;
  maxCount: number;
  speeds: Float32Array;
}

export interface BuiltTerrain3D {
  root: THREE.Group;
  groundPickPlanes: THREE.Object3D[];
  waterMeshes: THREE.Mesh[];
  portalRings: THREE.Object3D[];
  railGroup: THREE.Group;
  generatorRig: CoalGeneratorRig | null;
  snowSystem: SnowSystem | null;
  disposables: {
    geometries: THREE.BufferGeometry[];
    textures: THREE.Texture[];
    materials: THREE.Material[];
  };
}

function createGridTexture(baseHex: string, accentHex: string, isFrostpunk: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = accentHex;
  for (let x = 0; x < 256; x += 64) {
    for (let y = 0; y < 256; y += 64) {
      if (((x + y) / 64) % 2 === 0) {
        ctx.globalAlpha = isFrostpunk ? 0.25 : 0.35;
        ctx.fillRect(x, y, 64, 64);
      }
    }
  }
  ctx.globalAlpha = isFrostpunk ? 0.14 : 0.16;
  ctx.strokeStyle = isFrostpunk ? '#64748B' : '#94a3b8';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(15, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoadTexture(roadHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = roadHex;
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 60; i++) {
    ctx.fillRect((i * 37) % 124, (i * 53) % 124, 3, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildCoalGeneratorMesh(
  gx: number,
  gz: number,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): CoalGeneratorRig {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const genGroup = new THREE.Group();
  genGroup.position.set(gx, 0, gz);

  const ironMat = getStdMat('#1E293B', { metalness: 0.78, roughness: 0.35 });
  const brassMat = getStdMat('#D97706', { metalness: 0.85, roughness: 0.25 });
  const steelMat = getStdMat('#475569', { metalness: 0.7, roughness: 0.38 });
  const coreMat = new THREE.MeshStandardMaterial({
    color: '#FF7A1A',
    emissive: '#FF5500',
    emissiveIntensity: 2.0,
    roughness: 0.2,
    metalness: 0.1,
  });
  materials.push(coreMat);

  // Heavy Crater Foundation Plate
  const basePlate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.4, 5.2, 0.7, 12)), ironMat);
  basePlate.position.y = 0.35;
  basePlate.castShadow = true;
  basePlate.receiveShadow = true;
  genGroup.add(basePlate);

  const innerPad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.4, 3.8, 0.55, 12)), steelMat);
  innerPad.position.y = 0.95;
  innerPad.castShadow = true;
  genGroup.add(innerPad);

  // Molten Glowing Core Furnace
  const coreMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.75, 2.0, 3.6, 12)), coreMat);
  coreMesh.position.y = 2.85;
  genGroup.add(coreMesh);

  // 4 Buttress Ribs + Brass Steam Pipes around the Core
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rx = Math.cos(a) * 2.25;
    const rz = Math.sin(a) * 2.25;
    const strut = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 4.4, 0.55)), ironMat);
    strut.position.set(rx, 3.0, rz);
    strut.rotation.y = -a;
    strut.castShadow = true;
    genGroup.add(strut);

    if (i % 2 === 0) {
      const pipe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 3.4, 8)), brassMat);
      pipe.position.set(Math.cos(a) * 2.75, 2.4, Math.sin(a) * 2.75);
      pipe.castShadow = true;
      genGroup.add(pipe);
    }
  }

  // Spinning Brass Turbine Rings
  const turbineRings: THREE.Object3D[] = [];
  for (let r = 0; r < 2; r++) {
    const ringPivot = new THREE.Group();
    ringPivot.position.y = 2.4 + r * 1.45;
    const torus = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(2.55 - r * 0.25, 0.16, 8, 24)),
      brassMat
    );
    torus.rotation.x = Math.PI / 2;
    ringPivot.add(torus);
    // Turbine paddles on ring
    for (let p = 0; p < 4; p++) {
      const pa = (p * Math.PI) / 2;
      const fin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.32, 0.18)), brassMat);
      fin.position.set(Math.cos(pa) * (2.55 - r * 0.25), 0, Math.sin(pa) * (2.55 - r * 0.25));
      fin.rotation.y = -pa;
      ringPivot.add(fin);
    }
    genGroup.add(ringPivot);
    turbineRings.push(ringPivot);
  }

  // Upper Chimney Stack Crown
  const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.5, 2.45, 1.3, 12)), ironMat);
  crown.position.y = 5.1;
  crown.castShadow = true;
  genGroup.add(crown);

  const stack = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.05, 1.3, 2.5, 10)), ironMat);
  stack.position.y = 6.95;
  stack.castShadow = true;
  genGroup.add(stack);

  const stackGlow = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.92, 0.92, 0.25, 10)), coreMat);
  stackGlow.position.y = 8.15;
  genGroup.add(stackGlow);

  // Warm Furnace Light
  const pointLight = new THREE.PointLight('#FF7A1A', 5.2, 46, 1.6);
  pointLight.position.set(0, 4.2, 0);
  genGroup.add(pointLight);

  // Rising Ember Particles
  const emberCount = 48;
  const emberPos = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    emberPos[i * 3] = (Math.random() - 0.5) * 3.0;
    emberPos[i * 3 + 1] = 2.0 + Math.random() * 9.5;
    emberPos[i * 3 + 2] = (Math.random() - 0.5) * 3.0;
  }
  const emberGeo = trackGeo(new THREE.BufferGeometry());
  const emberPosAttr = new THREE.BufferAttribute(emberPos, 3);
  emberGeo.setAttribute('position', emberPosAttr);
  const emberMat = new THREE.PointsMaterial({
    color: '#FB923C',
    size: 0.42,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  materials.push(emberMat);
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  genGroup.add(emberPoints);

  return {
    root: genGroup,
    coreMesh,
    turbineRings,
    pointLight,
    emberPoints,
    emberPosAttr,
    emberBaseX: gx,
    emberBaseZ: gz,
  };
}

function buildSnowSystem(
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): SnowSystem {
  const maxCount = 1200;
  const positions = new Float32Array(maxCount * 3);
  const speeds = new Float32Array(maxCount);

  for (let i = 0; i < maxCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 155;
    positions[i * 3 + 1] = Math.random() * 34;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 105;
    speeds[i] = 4.5 + Math.random() * 5.5;
  }

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute('position', posAttr);
  geometries.push(geometry);

  const material = new THREE.PointsMaterial({
    color: '#E0F2FE',
    size: 0.42,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  materials.push(material);

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return { points, geometry, material, posAttr, maxCount, speeds };
}

export function buildTerrain3D(map: MapDefinition): BuiltTerrain3D {
  const isFrostpunk = map.realm === 'frostpunk';
  const root = new THREE.Group();
  const groundPickPlanes: THREE.Object3D[] = [];
  const waterMeshes: THREE.Mesh[] = [];
  const portalRings: THREE.Object3D[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  // 1. Vast Outer Horizon Skirt
  const outerMat = getStdMat(map.theme.groundColor, { roughness: 0.95, metalness: 0.05 });
  const outerGeo = trackGeo(new THREE.PlaneGeometry(480, 480));
  outerGeo.rotateX(-Math.PI / 2);
  const outerFloor = new THREE.Mesh(outerGeo, outerMat);
  outerFloor.position.y = -0.18;
  outerFloor.receiveShadow = true;
  root.add(outerFloor);

  // 2. Playable Tactical Arena Ground Slab (120 x 72)
  const groundTex = createGridTexture(map.theme.groundColor, map.theme.groundAccent, isFrostpunk);
  textures.push(groundTex);
  const arenaMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: isFrostpunk ? 0.72 : 0.88,
    metalness: 0.08,
  });
  materials.push(arenaMat);
  const arenaGeo = trackGeo(new THREE.BoxGeometry(HALF_W * 2, 0.4, HALF_H * 2));
  const arenaMesh = new THREE.Mesh(arenaGeo, arenaMat);
  arenaMesh.position.set(0, -0.2, 0);
  arenaMesh.receiveShadow = true;
  root.add(arenaMesh);
  groundPickPlanes.push(arenaMesh);

  // Border curb frame around playable 120 x 72 battlefield
  const borderMat = getStdMat(isFrostpunk ? '#334155' : '#1E293B', { metalness: 0.55, roughness: 0.4 });
  const topBorderGeo = trackGeo(new THREE.BoxGeometry(HALF_W * 2 + 1.2, 0.45, 0.6));
  const sideBorderGeo = trackGeo(new THREE.BoxGeometry(0.6, 0.45, HALF_H * 2));
  const bN = new THREE.Mesh(topBorderGeo, borderMat);
  bN.position.set(0, 0.05, -HALF_H - 0.3);
  const bS = new THREE.Mesh(topBorderGeo, borderMat);
  bS.position.set(0, 0.05, HALF_H + 0.3);
  const bW = new THREE.Mesh(sideBorderGeo, borderMat);
  bW.position.set(-HALF_W - 0.3, 0.05, 0);
  const bE = new THREE.Mesh(sideBorderGeo, borderMat);
  bE.position.set(HALF_W + 0.3, 0.05, 0);
  root.add(bN, bS, bW, bE);

  // 3. Terrain Zones: Naval Water Basins & Elevated Cliffs
  for (const zone of map.zones) {
    if (zone.shape !== 'rect') continue;
    const w = (zone.w ?? 100) * WORLD_SCALE;
    const h = (zone.h ?? 100) * WORLD_SCALE;
    const cx = simToWorldX((zone.x ?? 0) + (zone.w ?? 0) / 2);
    const cz = simToWorldZ((zone.y ?? 0) + (zone.h ?? 0) / 2);

    if (zone.type === 'Naval') {
      const basinGeo = trackGeo(new THREE.BoxGeometry(w, 0.3, h));
      const basinMesh = new THREE.Mesh(
        basinGeo,
        getStdMat('#061D2E', { roughness: 0.9, metalness: 0.1 })
      );
      basinMesh.position.set(cx, -1.15, cz);
      basinMesh.receiveShadow = true;
      root.add(basinMesh);

      const wallMat = getStdMat('#334155', { roughness: 0.6, metalness: 0.35 });
      const wallThickness = 0.55;
      const wallH = 0.9;
      const wN = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 1, wallH, wallThickness)), wallMat);
      wN.position.set(cx, -0.35, cz - h / 2);
      const wS = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 1, wallH, wallThickness)), wallMat);
      wS.position.set(cx, -0.35, cz + h / 2);
      const wW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallThickness, wallH, h)), wallMat);
      wW.position.set(cx - w / 2, -0.35, cz);
      const wE = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallThickness, wallH, h)), wallMat);
      wE.position.set(cx + w / 2, -0.35, cz);
      for (const wall of [wN, wS, wW, wE]) {
        wall.castShadow = true;
        wall.receiveShadow = true;
        root.add(wall);
      }

      const waterGeo = trackGeo(new THREE.PlaneGeometry(w, h, 8, 8));
      waterGeo.rotateX(-Math.PI / 2);
      const waterMat = new THREE.MeshStandardMaterial({
        color: map.theme.waterColor,
        metalness: 0.65,
        roughness: 0.18,
        transparent: true,
        opacity: 0.84,
      });
      materials.push(waterMat);
      const waterMesh = new THREE.Mesh(waterGeo, waterMat);
      waterMesh.position.set(cx, WATER_LEVEL, cz);
      waterMesh.receiveShadow = true;
      root.add(waterMesh);
      waterMeshes.push(waterMesh);
      groundPickPlanes.push(waterMesh);
    } else if (zone.type === 'Cliff') {
      const rockGeo = trackGeo(new THREE.BoxGeometry(w - 0.3, CLIFF_HEIGHT - 0.2, h - 0.3));
      const rockMesh = new THREE.Mesh(
        rockGeo,
        getStdMat(map.theme.cliffColor, { roughness: 0.85, metalness: 0.15 })
      );
      rockMesh.position.set(cx, (CLIFF_HEIGHT - 0.2) / 2, cz);
      rockMesh.castShadow = true;
      rockMesh.receiveShadow = true;
      root.add(rockMesh);

      const topGeo = trackGeo(new THREE.BoxGeometry(w + 0.35, 0.32, h + 0.35));
      const topMesh = new THREE.Mesh(
        topGeo,
        getStdMat(isFrostpunk ? '#E2E8F0' : '#3F6212', {
          roughness: isFrostpunk ? 0.68 : 0.78,
          metalness: 0.08,
        })
      );
      topMesh.position.set(cx, CLIFF_HEIGHT - 0.16, cz);
      topMesh.castShadow = true;
      topMesh.receiveShadow = true;
      root.add(topMesh);
      groundPickPlanes.push(topMesh);

      const trimMat = getStdMat(isFrostpunk ? '#38BDF8' : '#F59E0B', {
        emissive: isFrostpunk ? '#38BDF8' : '#F59E0B',
        emissiveIntensity: 0.7,
        roughness: 0.3,
      });
      const cornerGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.18, 0.45));
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const post = new THREE.Mesh(cornerGeo, trimMat);
          post.position.set(cx + sx * (w / 2 - 0.15), CLIFF_HEIGHT + 0.08, cz + sz * (h / 2 - 0.15));
          root.add(post);
        }
      }

      const rampGeo = trackGeo(new THREE.BoxGeometry(Math.min(3.5, w * 0.35), 0.3, CLIFF_HEIGHT * 1.35));
      const ramp = new THREE.Mesh(
        rampGeo,
        getStdMat('#475569', { roughness: 0.7, metalness: 0.3 })
      );
      ramp.position.set(cx, CLIFF_HEIGHT * 0.48, cz + h / 2 + CLIFF_HEIGHT * 0.45);
      ramp.rotation.x = Math.atan2(CLIFF_HEIGHT, CLIFF_HEIGHT * 1.15);
      ramp.castShadow = true;
      ramp.receiveShadow = true;
      root.add(ramp);
    }
  }

  // 4. Road & Steel Rail Track (for Trains & Dreadnoughts)
  const roadTex = createRoadTexture(map.theme.roadColor);
  textures.push(roadTex);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.85,
    metalness: 0.12,
  });
  materials.push(roadMat);
  const curbMat = getStdMat(map.theme.roadBorder, { roughness: 0.75, metalness: 0.25 });
  const roadW = map.trackWidth * WORLD_SCALE;

  const railGroup = new THREE.Group();
  const railTiePositions: { x: number; z: number; angle: number }[] = [];
  const railMat = getStdMat('#94A3B8', { metalness: 0.85, roughness: 0.25 });

  for (const path of map.paths) {
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      const ax = simToWorldX(a.x);
      const az = simToWorldZ(a.y);
      const bx = simToWorldX(b.x);
      const bz = simToWorldZ(b.y);
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 0.1) continue;

      const angle = Math.atan2(dx, dz);
      const midX = (ax + bx) / 2;
      const midZ = (az + bz) / 2;

      const segGeo = trackGeo(new THREE.BoxGeometry(roadW, 0.14, len + roadW * 0.55));
      const seg = new THREE.Mesh(segGeo, roadMat);
      seg.position.set(midX, ROAD_HEIGHT - 0.04, midZ);
      seg.rotation.y = angle;
      seg.receiveShadow = true;
      root.add(seg);

      const curbGeo = trackGeo(new THREE.BoxGeometry(0.4, 0.24, len + roadW * 0.45));
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(curbGeo, curbMat);
        const offsetX = Math.cos(angle) * side * (roadW / 2 + 0.18);
        const offsetZ = -Math.sin(angle) * side * (roadW / 2 + 0.18);
      curb.position.set(midX + offsetX, 0.1, midZ + offsetZ);
      curb.rotation.y = angle;
      curb.receiveShadow = true;
      curb.castShadow = true;
      root.add(curb);
    }
  }
}

  // Dedicated Railroad Tracks (strictly on maps with hasRailroad === true)
  if (map.hasRailroad) {
    const railTracks = map.railPaths && map.railPaths.length > 0 ? map.railPaths : map.paths;
    const ballastMat = getStdMat('#3B3632', { roughness: 0.95, metalness: 0.08 });
    for (const rPath of railTracks) {
      for (let i = 0; i < rPath.length - 1; i++) {
        const a = rPath[i];
        const b = rPath[i + 1];
        const ax = simToWorldX(a.x);
        const az = simToWorldZ(a.y);
        const bx = simToWorldX(b.x);
        const bz = simToWorldZ(b.y);
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len < 0.1) continue;

        const angle = Math.atan2(dx, dz);
        const midX = (ax + bx) / 2;
        const midZ = (az + bz) / 2;

        // Crushed gravel ballast strip
        const ballast = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.08, len + 0.8)), ballastMat);
        ballast.position.set(midX, ROAD_HEIGHT + 0.01, midZ);
        ballast.rotation.y = angle;
        ballast.receiveShadow = true;
        railGroup.add(ballast);

        const railGeo = trackGeo(new THREE.BoxGeometry(0.15, 0.1, len));
        for (const side of [-1, 1]) {
          const rail = new THREE.Mesh(railGeo, railMat);
          const offsetX = Math.cos(angle) * side * 0.72;
          const offsetZ = -Math.sin(angle) * side * 0.72;
          rail.position.set(midX + offsetX, ROAD_HEIGHT + 0.09, midZ + offsetZ);
          rail.rotation.y = angle;
          railGroup.add(rail);
        }

        const tieSteps = Math.max(2, Math.floor(len / 1.15));
        for (let s = 0; s <= tieSteps; s++) {
          const t = s / tieSteps;
          railTiePositions.push({
            x: ax + dx * t,
            z: az + dz * t,
            angle,
          });
        }
      }
    }

    if (railTiePositions.length > 0) {
      const tieGeo = trackGeo(new THREE.BoxGeometry(2.15, 0.06, 0.3));
      const tieMat = getStdMat('#5C3A21', { roughness: 0.9, metalness: 0.05 });
      const tieInst = new THREE.InstancedMesh(tieGeo, tieMat, railTiePositions.length);
      const dummy = new THREE.Object3D();
      railTiePositions.forEach((tp, idx) => {
        dummy.position.set(tp.x, ROAD_HEIGHT + 0.05, tp.z);
        dummy.rotation.set(0, tp.angle, 0);
        dummy.updateMatrix();
        tieInst.setMatrixAt(idx, dummy.matrix);
      });
      tieInst.instanceMatrix.needsUpdate = true;
      tieInst.computeBoundingSphere();
      railGroup.add(tieInst);
    }
  }
  root.add(railGroup);

  // 5. Enemy Spawn Portal(s) at path[0]
  for (const path of map.paths) {
    const start = path[0];
    const next = path[1] ?? start;
    const sx = simToWorldX(Math.max(12, Math.min(ARENA_WIDTH - 12, start.x)));
    const sz = simToWorldZ(Math.max(12, Math.min(ARENA_HEIGHT - 12, start.y)));
    const angle = Math.atan2(next.x - start.x, next.y - start.y);

    const portal = new THREE.Group();
    portal.position.set(sx, 0, sz);
    portal.rotation.y = angle;

    const archMat = getStdMat(isFrostpunk ? '#0C4A6E' : '#1E1B2E', { metalness: 0.6, roughness: 0.4 });
    const pillarGeo = trackGeo(new THREE.BoxGeometry(1.1, 5.2, 1.1));
    const pL = new THREE.Mesh(pillarGeo, archMat);
    pL.position.set(-2.5, 2.6, 0);
    pL.castShadow = true;
    const pR = new THREE.Mesh(pillarGeo, archMat);
    pR.position.set(2.5, 2.6, 0);
    pR.castShadow = true;
    const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 1.1, 1.3)), archMat);
    lintel.position.set(0, 5.4, 0);
    lintel.castShadow = true;
    portal.add(pL, pR, lintel);

    const ringGeo = trackGeo(new THREE.TorusGeometry(2.0, 0.24, 8, 24));
    const ringMat = getStdMat(isFrostpunk ? '#38BDF8' : '#F43F5E', {
      emissive: isFrostpunk ? '#0EA5E9' : '#E11D48',
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(0, 2.8, 0);
    portal.add(ringMesh);
    portalRings.push(ringMesh);

    const coreGeo = trackGeo(new THREE.CircleGeometry(1.85, 20));
    const coreMat = getStdMat(isFrostpunk ? '#0284C7' : '#7C3AED', {
      emissive: isFrostpunk ? '#7DD3FC' : '#A855F7',
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(0, 2.8, 0);
    portal.add(core);
    root.add(portal);
  }

  // 6. Base Structure: Coal Generator (Frostpunk) OR GDA Exit Fortress (Standard TDX)
  let generatorRig: CoalGeneratorRig | null = null;
  if (isFrostpunk && map.generatorPos) {
    generatorRig = buildCoalGeneratorMesh(
      simToWorldX(map.generatorPos.x),
      simToWorldZ(map.generatorPos.y),
      geometries,
      materials
    );
    root.add(generatorRig.root);
  } else {
    const exitPath = map.paths[0];
    const exitPt = exitPath[exitPath.length - 1];
    const prevPt = exitPath[exitPath.length - 2] ?? exitPt;
    const ex = simToWorldX(Math.max(18, Math.min(ARENA_WIDTH - 18, exitPt.x)));
    const ez = simToWorldZ(Math.max(18, Math.min(ARENA_HEIGHT - 18, exitPt.y)));
    const exitAngle = Math.atan2(exitPt.x - prevPt.x, exitPt.y - prevPt.y);

    const fortress = new THREE.Group();
    fortress.position.set(ex, 0, ez);
    fortress.rotation.y = exitAngle;

    const bunkerMat = getStdMat('#334155', { metalness: 0.55, roughness: 0.45 });
    const trimCyan = getStdMat('#38BDF8', {
      emissive: '#0EA5E9',
      emissiveIntensity: 1.1,
      roughness: 0.25,
    });

    const wallL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 4.2, 4.4)), bunkerMat);
    wallL.position.set(-3.1, 2.1, 0);
    wallL.castShadow = true;
    const wallR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 4.2, 4.4)), bunkerMat);
    wallR.position.set(3.1, 2.1, 0);
    wallR.castShadow = true;
    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.2, 1.0, 4.6)), bunkerMat);
    roof.position.set(0, 4.6, 0);
    roof.castShadow = true;
    const shieldGate = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(4.6, 3.6)),
      getStdMat('#0EA5E9', {
        emissive: '#38BDF8',
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })
    );
    shieldGate.position.set(0, 2.0, 0);
    const beacon = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.65, 1.2, 8)), trimCyan);
    beacon.position.set(0, 5.6, 0);
    fortress.add(wallL, wallR, roof, shieldGate, beacon);
    root.add(fortress);
  }

  // 7. Instanced Stylized Trees & Rocks (Snow-Dusted in Frostpunk)
  const propCoords: { x: number; z: number; s: number; isTree: boolean }[] = [];
  for (let idx = 0; idx < 95; idx++) {
    const angle = idx * 2.39996;
    const dist = 42 + ((idx * 19) % 45);
    const sx = ARENA_WIDTH / 2 + Math.cos(angle) * dist * 13.5;
    const sy = ARENA_HEIGHT / 2 + Math.sin(angle) * dist * 8.5;
    const insidePlayable = sx > 35 && sx < ARENA_WIDTH - 35 && sy > 35 && sy < ARENA_HEIGHT - 35;
    if (insidePlayable) {
      if (isPointOnTrack(sx, sy, map, 45)) continue;
      if (getTerrainAtPoint(sx, sy, map) !== 'Land') continue;
      if (isFrostpunk && map.generatorPos && Math.hypot(sx - map.generatorPos.x, sy - map.generatorPos.y) < 110) continue;
      if (idx % 3 !== 0) continue;
    }
    propCoords.push({
      x: simToWorldX(sx),
      z: simToWorldZ(sy),
      s: 0.8 + ((idx * 7) % 10) * 0.08,
      isTree: idx % 4 !== 0,
    });
  }

  const trees = propCoords.filter((p) => p.isTree);
  const rocks = propCoords.filter((p) => !p.isTree);

  if (trees.length > 0) {
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.42, 1.8, 6));
    const crownGeo = trackGeo(new THREE.ConeGeometry(1.5, 3.6, 6));
    const trunkInst = new THREE.InstancedMesh(
      trunkGeo,
      getStdMat('#5C3A21', { roughness: 0.9 }),
      trees.length
    );
    const crownColor = isFrostpunk
      ? '#1E3A5F'
      : map.id === 'castellan_reach'
      ? '#312E81'
      : '#15803D';
    const crownInst = new THREE.InstancedMesh(
      crownGeo,
      getStdMat(crownColor, { roughness: 0.82 }),
      trees.length
    );
    const dummy = new THREE.Object3D();
    trees.forEach((p, i) => {
      dummy.position.set(p.x, 0.9 * p.s, p.z);
      dummy.scale.setScalar(p.s);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x, 3.2 * p.s, p.z);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);
    });
    trunkInst.castShadow = true;
    crownInst.castShadow = true;
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();
    root.add(trunkInst, crownInst);

    if (isFrostpunk) {
      const snowCapGeo = trackGeo(new THREE.ConeGeometry(0.95, 1.5, 6));
      const snowCapInst = new THREE.InstancedMesh(
        snowCapGeo,
        getStdMat('#F1F5F9', { roughness: 0.6 }),
        trees.length
      );
      trees.forEach((p, i) => {
        dummy.position.set(p.x, 4.35 * p.s, p.z);
        dummy.scale.setScalar(p.s);
        dummy.rotation.set(0, i * 0.9, 0);
        dummy.updateMatrix();
        snowCapInst.setMatrixAt(i, dummy.matrix);
      });
      snowCapInst.instanceMatrix.needsUpdate = true;
      snowCapInst.computeBoundingSphere();
      root.add(snowCapInst);
    }
  }

  if (rocks.length > 0) {
    const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1.2, 0));
    const rockInst = new THREE.InstancedMesh(
      rockGeo,
      getStdMat(isFrostpunk ? '#64748B' : '#475569', { roughness: 0.9, metalness: 0.1 }),
      rocks.length
    );
    const dummy = new THREE.Object3D();
    rocks.forEach((p, i) => {
      dummy.position.set(p.x, 0.55 * p.s, p.z);
      dummy.scale.set(p.s * 1.3, p.s * 0.8, p.s * 1.1);
      dummy.rotation.set(i * 0.4, i * 1.1, 0);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    });
    rockInst.castShadow = true;
    rockInst.receiveShadow = true;
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.computeBoundingSphere();
    root.add(rockInst);
  }

  // 8. Snow / Blizzard Particle System on Frostpunk Maps
  let snowSystem: SnowSystem | null = null;
  if (isFrostpunk) {
    snowSystem = buildSnowSystem(geometries, materials);
    root.add(snowSystem.points);
  }

  // 9. Event Map & Railroad Landmarks
  if (map.eventId === 'event_red_dawn') {
    const radGlowMat = getStdMat('#84CC16', { emissive: '#65A30D', emissiveIntensity: 1.5, roughness: 0.25 });
    const concreteMat = getStdMat('#3F3F46', { roughness: 0.88, metalness: 0.2 });
    const craterPts = [
      { x: 150, y: 420 },
      { x: 460, y: 120 },
      { x: 1020, y: 580 },
    ];
    for (const cp of craterPts) {
      const cx = simToWorldX(cp.x);
      const cz = simToWorldZ(cp.y);
      const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.6, 0.45, 7, 16)), concreteMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(cx, 0.15, cz);
      const pool = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(2.3, 16)), radGlowMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(cx, 0.12, cz);
      root.add(rim, pool);
    }
    // GDA Missile Silo Hatch Spire
    const sx = simToWorldX(1110);
    const sz = simToWorldZ(600);
    const silo = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.2, 3.8, 1.4, 12)), concreteMat);
    silo.position.set(sx, 0.7, sz);
    const warhead = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.1, 4.2, 10)), getStdMat('#EF4444', { emissive: '#DC2626', emissiveIntensity: 0.8 }));
    warhead.position.set(sx, 2.6, sz);
    root.add(silo, warhead);
  } else if (map.eventId === 'event_iron_empire') {
    // Cloud sea layers & Brass Sky-Arch Trusses
    const cloudMat = getStdMat('#E2E8F0', { transparent: true, opacity: 0.22, roughness: 1 });
    const cloudFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(360, 360)), cloudMat);
    cloudFloor.rotation.x = -Math.PI / 2;
    cloudFloor.position.y = -4.2;
    root.add(cloudFloor);
    const brassMat = getStdMat('#D97706', { metalness: 0.8, roughness: 0.28 });
    for (const px of [250, 600, 930]) {
      const wx = simToWorldX(px);
      const wz = simToWorldZ(360);
      const stack = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.55, 6.2, 8)), brassMat);
      stack.position.set(wx, 2.8, wz - 6.5);
      stack.castShadow = true;
      root.add(stack);
    }
  } else if (map.eventId === 'event_hollowed') {
    const stoneMat = getStdMat('#2E293B', { roughness: 0.9, metalness: 0.15 });
    const spectralMat = getStdMat('#A855F7', { emissive: '#9333EA', emissiveIntensity: 1.1 });
    const graves = [
      { x: 105, y: 240 },
      { x: 135, y: 310 },
      { x: 375, y: 605 },
      { x: 675, y: 615 },
      { x: 965, y: 95 },
      { x: 1105, y: 590 },
    ];
    for (const g of graves) {
      const gx = simToWorldX(g.x);
      const gz = simToWorldZ(g.y);
      const stone = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 1.8, 0.45)), stoneMat);
      stone.position.set(gx, 0.9, gz);
      stone.castShadow = true;
      const rune = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.35, 0.5, 0.5)), spectralMat);
      rune.position.set(gx, 1.0, gz);
      root.add(stone, rune);
    }
    // Cathedral Spire Framing Exit
    const spX = simToWorldX(1135);
    const spZ = simToWorldZ(215);
    const spire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.1, 9.5, 6)), stoneMat);
    spire.position.set(spX, 4.75, spZ);
    spire.castShadow = true;
    root.add(spire);
  } else if (map.eventId === 'event_great_whiteout') {
    // Perimeter Glacial Ice Walls
    const iceMat = getStdMat('#BAE6FD', { emissive: '#0284C7', emissiveIntensity: 0.35, roughness: 0.25, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 8; i++) {
      const wx = -HALF_W + 10 + i * 14;
      const spikeN = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.6, 7.5 + (i % 3) * 2.5, 5)), iceMat);
      spikeN.position.set(wx, 3.6, -HALF_H - 3.5);
      const spikeS = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.6, 7.5 + ((i + 1) % 3) * 2.5, 5)), iceMat);
      spikeS.position.set(wx, 3.6, HALF_H + 3.5);
      root.add(spikeN, spikeS);
    }
  } else if (map.eventId === 'event_paradox_protocol') {
    // 3 Colliding Eras: Metro Skyscrapers (Left), WW1 Trenches (Center), Neon Cyber Grid Pillars (Right)
    const cityMat = getStdMat('#334155', { roughness: 0.65, metalness: 0.35 });
    const winMat = getStdMat('#FACC15', { emissive: '#F59E0B', emissiveIntensity: 0.9 });
    for (const [cx, cz, h] of [[-54, -26, 8], [-50, 26, 10]]) {
      const bldg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.5, h, 4.5)), cityMat);
      bldg.position.set(cx, h / 2, cz);
      const crown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 0.5, 4.6)), winMat);
      crown.position.set(cx, h - 0.8, cz);
      root.add(bldg, crown);
    }
    const neonMat = getStdMat('#22D3EE', { emissive: '#06B6D4', emissiveIntensity: 1.8 });
    for (const [nx, nz] of [[48, -28], [54, 4], [48, 29]]) {
      const pylon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 7.5, 1.1)), neonMat);
      pylon.position.set(nx, 3.75, nz);
      root.add(pylon);
    }
  }

  return {
    root,
    groundPickPlanes,
    waterMeshes,
    portalRings,
    railGroup,
    generatorRig,
    snowSystem,
    disposables: { geometries, textures, materials },
  };
}

export function getZoneHeightSample(map: MapDefinition, worldX: number, worldZ: number): number {
  const simX = worldX / WORLD_SCALE + ARENA_WIDTH / 2;
  const simY = worldZ / WORLD_SCALE + ARENA_HEIGHT / 2;
  const terrain = getTerrainAtPoint(simX, simY, map);
  if (terrain === 'Cliff') return CLIFF_HEIGHT;
  if (terrain === 'Naval') return WATER_LEVEL;
  if (isPointOnTrack(simX, simY, map, 0)) return ROAD_HEIGHT;
  return 0;
}

export function getNearestPathPoint(_pt: Vec2): number {
  return 0;
}
