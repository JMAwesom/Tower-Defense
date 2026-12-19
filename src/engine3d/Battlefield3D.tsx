import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getTowerById } from '../data/towers';
import { AbilityDefinition } from '../data/towerSchema';
import { GameSimulation } from '../engine/simulation';
import { checkTowerPlacement } from '../engine/terrain';
import { GraphicsQuality, MatchHUDState } from '../types/game';
import {
  AIR_BASE_HEIGHT,
  getGroundY,
  getStdMat,
  simToWorldX,
  simToWorldZ,
  WORLD_SCALE,
  worldToSimX,
  worldToSimY,
} from './coords';
import { buildEnemyMesh3D, buildTowerMesh3D, buildUnitMesh3D } from './models3d';
import { TacticalCameraController } from './TacticalCameraController';
import { buildTerrain3D } from './terrain3d';

export interface TargetedAbilityRequest {
  towerUid?: string;
  towerDefId: string;
  ability: AbilityDefinition;
}

interface Battlefield3DProps {
  sim: GameSimulation;
  placingTowerId: string | null;
  selectedTowerUid: string | null;
  targetingAbility?: TargetedAbilityRequest | null;
  linkingArcTowerUid?: string | null;
  graphicsQuality?: GraphicsQuality;
  touchConfirmPlacement?: boolean;
  onRegisterCameraControls?: (api: {
    rotateBy: (rad: number) => void;
    zoomBy: (factor: number) => void;
  }) => void;
  onSelectTower: (uid: string | null) => void;
  onPlaceTower: (simX: number, simY: number, shiftKey: boolean) => void;
  onExecuteTargetedAbility?: (simX: number, simY: number) => void;
  onLinkArcTarget?: (targetTowerUid: string) => void;
  onCancelAction: () => void;
  onHudUpdate: (hud: MatchHUDState) => void;
  onMatchEndCheck: (hud: MatchHUDState) => void;
}

interface ProjectedBar {
  uid: string;
  x: number;
  y: number;
  pct: number;
  shieldPct?: number;
  color: string;
  width: number;
  label?: string;
  statusTag?: string;
  statusColor?: string;
}

interface ProjectedFloatText {
  uid: string;
  x: number;
  y: number;
  text: string;
  color: string;
  opacity: number;
}

interface TowerEntry {
  mesh: THREE.Group;
  key: string;
  shadow?: THREE.Mesh;
  iceShell?: THREE.Mesh;
  timeBubbleMesh?: THREE.Mesh;
  soulOrbGroup?: THREE.Group;
  lastShotTime: number;
  muzzleTimer: number;
  recoilVal: number;
  popT: number;
  barrelSpinSpeed: number;
  leapTimer: number;
  pickFlip: number;
  steamPuffTimer: number;
}

interface UnitEntry {
  mesh: THREE.Group;
  shadow?: THREE.Mesh;
  frostShieldBubble?: THREE.Mesh;
  walkPhase: number;
  prevAngle: number;
  lastShotTime: number;
  muzzleTimer: number;
  kneelBlend: number;
  steamPuffTimer: number;
}

interface EnemyEntry {
  mesh: THREE.Group;
  shadow?: THREE.Mesh;
  walkPhase: number;
  isFlashing: boolean;
  lastAttackTimer: number;
  lungeTimer: number;
  dying?: { t: number; dur: number };
}

const LUNGE_DURATION = 0.22;
const DEATH_DURATION = 0.55;
const POP_DURATION = 0.4;

/** Overshooting ease for tower pop-in: grows past full size, then settles. */
function easeOutBack(p: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}

interface EffectEntry {
  obj: THREE.Object3D;
  kind: string;
  maxLife: number;
  radius: number;
  velocities?: THREE.Vector3[];
}

interface HazardEntry {
  grp: THREE.Group;
  outerRing: THREE.Mesh;
  innerDisc: THREE.Mesh;
  bubbles: THREE.Mesh[];
  kind:
    | 'patrol_circle'
    | 'debuff_zone'
    | 'slag_puddle'
    | 'shrapnel_zone'
    | 'radiation_cloud'
    | 'time_haste'
    | 'time_slow'
    | 'oil_spill'
    | 'barrage_balloon_zone'
    | 'drone_swarm_zone';
}

interface TinyParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

// Pre-allocated scratch vectors (zero per-frame JS GC allocations)
const _projVec = new THREE.Vector3();
const _vStart = new THREE.Vector3();
const _vEnd = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

function detectSoftwareWebGL(): boolean {
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

export const Battlefield3D: React.FC<Battlefield3DProps> = ({
  sim,
  placingTowerId,
  selectedTowerUid,
  targetingAbility = null,
  linkingArcTowerUid = null,
  graphicsQuality = 'high',
  touchConfirmPlacement = false,
  onRegisterCameraControls,
  onSelectTower,
  onPlaceTower,
  onExecuteTargetedAbility,
  onLinkArcTarget,
  onCancelAction,
  onHudUpdate,
  onMatchEndCheck,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [overlayBars, setOverlayBars] = useState<ProjectedBar[]>([]);
  const [overlayTexts, setOverlayTexts] = useState<ProjectedFloatText[]>([]);
  const [placementTooltip, setPlacementTooltip] = useState<{
    x: number;
    y: number;
    text: string;
    valid: boolean;
  } | null>(null);

  const [pendingTouchPlace, setPendingTouchPlace] = useState<{
    simX: number;
    simY: number;
    screenX: number;
    screenY: number;
    valid: boolean;
    reason?: string;
  } | null>(null);

  // Latest prop refs for imperative 60fps loop
  const simRef = useRef(sim);
  simRef.current = sim;
  const placingIdRef = useRef(placingTowerId);
  placingIdRef.current = placingTowerId;
  const targetingAbilityRef = useRef(targetingAbility);
  targetingAbilityRef.current = targetingAbility;
  const linkingArcRef = useRef(linkingArcTowerUid);
  linkingArcRef.current = linkingArcTowerUid;
  const selectedUidRef = useRef(selectedTowerUid);
  selectedUidRef.current = selectedTowerUid;
  const qualityRef = useRef<GraphicsQuality>(graphicsQuality);
  qualityRef.current = graphicsQuality;
  const touchConfirmRef = useRef<boolean>(touchConfirmPlacement);
  touchConfirmRef.current = touchConfirmPlacement;
  const pendingTouchRef = useRef(pendingTouchPlace);
  pendingTouchRef.current = pendingTouchPlace;

  const callbacksRef = useRef({
    onSelectTower,
    onPlaceTower,
    onExecuteTargetedAbility,
    onLinkArcTarget,
    onCancelAction,
    onHudUpdate,
    onMatchEndCheck,
    onRegisterCameraControls,
  });
  callbacksRef.current = {
    onSelectTower,
    onPlaceTower,
    onExecuteTargetedAbility,
    onLinkArcTarget,
    onCancelAction,
    onHudUpdate,
    onMatchEndCheck,
    onRegisterCameraControls,
  };

  useEffect(() => {
    if (!placingTowerId) {
      setPendingTouchPlace(null);
    }
  }, [placingTowerId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const isFrostpunk = simRef.current.realm === 'frostpunk';
    const width = container.clientWidth || 1280;
    const height = container.clientHeight || 720;

    // 1. Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && qualityRef.current !== 'mobile',
      powerPreference: 'high-performance',
    });
    const applyQualitySettings = () => {
      const q = qualityRef.current;
      const dpr = isSoftwareGl
        ? 1
        : q === 'mobile'
        ? 1
        : q === 'balanced'
        ? Math.min(window.devicePixelRatio, 1.5)
        : Math.min(window.devicePixelRatio, 2);
      renderer.setPixelRatio(dpr);
      renderer.shadowMap.enabled = !isSoftwareGl && q !== 'mobile';
    };
    applyQualitySettings();
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isFrostpunk ? 1.12 : 1.05;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 2. Scene, Sky & Atmospheric Fog
    const calmBg = new THREE.Color(isFrostpunk ? '#132238' : '#0B121D');
    const stormBg = new THREE.Color('#091322');
    const eclipseBg = new THREE.Color('#1F0812');
    const ww1Bg = new THREE.Color('#1C1712');
    const cyberBg = new THREE.Color('#081726');
    const scene = new THREE.Scene();
    scene.background = calmBg.clone();
    const fog = new THREE.FogExp2(isFrostpunk ? '#132238' : '#0B121D', isFrostpunk ? 0.0048 : 0.0042);
    scene.fog = fog;

    // 3. Procedural IBL Reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();

    // 4. Lighting
    const hemi = new THREE.HemisphereLight(
      isFrostpunk ? '#D6EAFF' : '#B8D4F5',
      isFrostpunk ? '#334155' : '#1E293B',
      isFrostpunk ? 0.92 : 0.85
    );
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(isFrostpunk ? '#E6F2FF' : '#FFF3DC', isFrostpunk ? 1.55 : 1.85);
    sun.position.set(42, 68, 36);
    if (!isSoftwareGl) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.left = -74;
      sun.shadow.camera.right = 74;
      sun.shadow.camera.top = 50;
      sun.shadow.camera.bottom = -50;
      sun.shadow.camera.near = 10;
      sun.shadow.camera.far = 175;
      sun.shadow.bias = -0.0005;
    }
    scene.add(sun);

    // 5. Camera + Controller
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 420);
    const camCtrl = new TacticalCameraController(renderer.domElement);
    callbacksRef.current.onRegisterCameraControls?.({
      rotateBy: (rad: number) => camCtrl.rotateBy(rad),
      zoomBy: (factor: number) => camCtrl.zoomBy(factor),
    });

    // 6. Build 3D Terrain for current map
    const terrain = buildTerrain3D(simRef.current.map);
    scene.add(terrain.root);

    const flatPickPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    // 7. Dynamic Scene Layers
    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    const towerEntries = new Map<string, TowerEntry>();
    const unitEntries = new Map<string, UnitEntry>();
    const enemyEntries = new Map<string, EnemyEntry>();
    const dyingEnemies: EnemyEntry[] = [];
    const mineMeshes = new Map<string, THREE.Mesh>();
    const projMeshes = new Map<string, THREE.Mesh>();
    const beamMeshes = new Map<string, THREE.Mesh>();
    const effectEntries = new Map<string, EffectEntry>();
    const hazardEntries = new Map<string, HazardEntry>();

    // Warmth Zone Glow Rings Pool (Frostpunk)
    const warmthRingPool: THREE.Mesh[] = [];
    const warmthRingGeo = new THREE.RingGeometry(0.95, 1.0, 48);
    warmthRingGeo.rotateX(-Math.PI / 2);
    const warmthRingMat = new THREE.MeshBasicMaterial({
      color: '#F97316',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Jagged Ice Crystal Shell Geo/Mats for Chilled / Frozen Towers
    const iceCrystalGeo = new THREE.DodecahedronGeometry(2.3, 0);
    const chilledMat = new THREE.MeshStandardMaterial({
      color: '#7DD3FC',
      emissive: '#0EA5E9',
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.28,
      roughness: 0.15,
      metalness: 0.2,
    });
    const frozenMat = new THREE.MeshStandardMaterial({
      color: '#BAE6FD',
      emissive: '#38BDF8',
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.52,
      roughness: 0.1,
      metalness: 0.25,
    });
    const permanentlyFrozenMat = new THREE.MeshStandardMaterial({
      color: '#0284C7',
      emissive: '#0369A1',
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.78,
      roughness: 0.08,
      metalness: 0.55,
    });

    // Time-Bubble & Soul Orb Shared Geometries/Materials
    const timeBubbleGeo = new THREE.SphereGeometry(2.7, 14, 10);
    const timeBubbleMat = new THREE.MeshStandardMaterial({
      color: '#22D3EE',
      emissive: '#06B6D4',
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.36,
      wireframe: true,
    });
    const soulOrbGeo = new THREE.SphereGeometry(0.24, 8, 6);
    const soulOrbMat = new THREE.MeshBasicMaterial({ color: '#E879F9' });

    // Ancient Lantern Pylons (Night of the Hollowed)
    interface LanternVisual {
      uid: string;
      grp: THREE.Group;
      bulbMat: THREE.MeshStandardMaterial;
      radiusRing: THREE.Mesh;
      radiusRingMat: THREE.MeshBasicMaterial;
      pointLight: THREE.PointLight;
    }
    const lanternVisuals: LanternVisual[] = [];
    const lanternPostGeo = new THREE.CylinderGeometry(0.18, 0.28, 3.6, 8);
    const lanternBulbGeo = new THREE.SphereGeometry(0.52, 10, 8);
    const lanternRingGeo = new THREE.RingGeometry(0.95, 1.0, 44);
    lanternRingGeo.rotateX(-Math.PI / 2);

    for (const lp of simRef.current.lanternPylons) {
      const grp = new THREE.Group();
      const gy = getGroundY(simRef.current.map, lp.x, lp.y);
      grp.position.set(simToWorldX(lp.x), gy, simToWorldZ(lp.y));
      grp.userData.lanternUid = lp.uid;

      const post = new THREE.Mesh(
        lanternPostGeo,
        getStdMat('#1E1B4B', { metalness: 0.75, roughness: 0.35 })
      );
      post.position.y = 1.8;
      post.castShadow = !isSoftwareGl;
      post.userData.lanternUid = lp.uid;
      grp.add(post);

      const bulbMat = new THREE.MeshStandardMaterial({
        color: '#A855F7',
        emissive: '#7E22CE',
        emissiveIntensity: 0.7,
      });
      const bulb = new THREE.Mesh(lanternBulbGeo, bulbMat);
      bulb.position.y = 3.8;
      bulb.userData.lanternUid = lp.uid;
      grp.add(bulb);

      const radiusRingMat = new THREE.MeshBasicMaterial({
        color: '#F59E0B',
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const radiusRing = new THREE.Mesh(lanternRingGeo, radiusRingMat);
      radiusRing.position.y = 0.16;
      radiusRing.scale.setScalar(lp.radius * WORLD_SCALE);
      grp.add(radiusRing);

      const pointLight = new THREE.PointLight('#F59E0B', 0.4, 24, 1.5);
      pointLight.position.y = 4.0;
      grp.add(pointLight);

      scene.add(grp);
      lanternVisuals.push({ uid: lp.uid, grp, bulbMat, radiusRing, radiusRingMat, pointLight });
    }

    // Frostpunk Story Props (5 Seedling Arks, Barricade Wall, Site 113 Generator Core, 10 Cut Trains)
    const arkVisuals: { uid: string; grp: THREE.Group; domeMat: THREE.MeshStandardMaterial }[] = [];
    const arkBaseGeo = new THREE.CylinderGeometry(2.1, 2.4, 0.45, 8);
    const arkDomeGeo = new THREE.SphereGeometry(1.75, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    for (const ark of simRef.current.seedlingArks) {
      const grp = new THREE.Group();
      const gy = getGroundY(simRef.current.map, ark.x, ark.y);
      grp.position.set(simToWorldX(ark.x), gy, simToWorldZ(ark.y));
      const base = new THREE.Mesh(arkBaseGeo, getStdMat('#334155', { metalness: 0.7, roughness: 0.35 }));
      base.position.y = 0.22;
      grp.add(base);
      const domeMat = new THREE.MeshStandardMaterial({
        color: '#10B981',
        emissive: '#059669',
        emissiveIntensity: 0.95,
        transparent: true,
        opacity: 0.78,
        roughness: 0.15,
      });
      const dome = new THREE.Mesh(arkDomeGeo, domeMat);
      dome.position.y = 0.42;
      grp.add(dome);
      scene.add(grp);
      arkVisuals.push({ uid: ark.uid, grp, domeMat });
    }

    let barricadeGroup: THREE.Group | null = null;
    if (simRef.current.eventId === 'event_fp_refugees') {
      barricadeGroup = new THREE.Group();
      const bPt = { x: 850, y: 360 };
      const bGy = getGroundY(simRef.current.map, bPt.x, bPt.y);
      barricadeGroup.position.set(simToWorldX(bPt.x), bGy, simToWorldZ(bPt.y));
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 2.8, 9.2),
        getStdMat('#475569', { metalness: 0.65, roughness: 0.45 })
      );
      wall.position.y = 1.4;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.36, 9.3),
        getStdMat('#F59E0B', { emissive: '#D97706', emissiveIntensity: 0.8 })
      );
      stripe.position.y = 2.2;
      barricadeGroup.add(wall, stripe);
      scene.add(barricadeGroup);
    }

    let site113CoreGroup: THREE.Group | null = null;
    let site113CrownRings: THREE.Mesh[] = [];
    if (simRef.current.eventId === 'event_fp_last_autumn') {
      site113CoreGroup = new THREE.Group();
      const gPt = simRef.current.map.generatorPos ?? { x: 600, y: 360 };
      const gGy = getGroundY(simRef.current.map, gPt.x, gPt.y);
      site113CoreGroup.position.set(simToWorldX(gPt.x), gGy, simToWorldZ(gPt.y));
      for (let lvl = 1; lvl <= 5; lvl++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(2.6 + lvl * 0.35, 0.14, 6, 22),
          getStdMat('#F59E0B', { emissive: '#EA580C', emissiveIntensity: 1.5 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 1.4 + lvl * 1.15;
        ring.visible = lvl <= simRef.current.site113GeneratorLevel;
        site113CoreGroup.add(ring);
        site113CrownRings.push(ring);
      }
      scene.add(site113CoreGroup);
    }

    const cutTrainVisuals: { uid: string; grp: THREE.Group; glowMat: THREE.MeshStandardMaterial }[] = [];
    const cutCarGeo = new THREE.BoxGeometry(3.4, 1.45, 1.65);
    for (const ct of simRef.current.cutTrains) {
      const grp = new THREE.Group();
      const gy = getGroundY(simRef.current.map, ct.x, ct.y);
      grp.position.set(simToWorldX(ct.x), gy + 0.75, simToWorldZ(ct.y));
      const body = new THREE.Mesh(cutCarGeo, getStdMat('#334155', { metalness: 0.7, roughness: 0.4 }));
      const glowMat = new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#0EA5E9', emissiveIntensity: 0.45 });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 6), glowMat);
      lamp.position.y = 1.05;
      grp.add(body, lamp);
      scene.add(grp);
      cutTrainVisuals.push({ uid: ct.uid, grp, glowMat });
    }

    const frostShieldBubbleGeo = new THREE.SphereGeometry(1.55, 12, 10);
    const frostShieldBubbleMat = new THREE.MeshStandardMaterial({
      color: '#7DD3FC',
      emissive: '#38BDF8',
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.24,
      wireframe: true,
    });
    const tetherBeamMeshes = new Map<string, THREE.Mesh>();

    // Supply crates dropped from the sky by top-path farms (sim coords; click pick is in onClick)
    const crateVisuals = new Map<string, { grp: THREE.Group; chute: THREE.Mesh }>();
    const crateBoxGeo = new THREE.BoxGeometry(2.2, 1.8, 2.2);
    const crateChuteGeo = new THREE.ConeGeometry(2.6, 1.6, 12, 1, true);
    const crateBoxMat = getStdMat('#78350F', { metalness: 0.2, roughness: 0.7 });
    const crateBandMat = getStdMat('#FACC15', { metalness: 0.6, roughness: 0.4 });
    const crateChuteMat = new THREE.MeshBasicMaterial({ color: '#E2E8F0', transparent: true, opacity: 0.85, side: THREE.DoubleSide });

    // General Fallout Mini-Nuke Target Reticle
    const nukeReticleGroup = new THREE.Group();
    nukeReticleGroup.visible = false;
    const nukeOuterMat = new THREE.MeshBasicMaterial({
      color: '#EF4444',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const nukeInnerMat = new THREE.MeshBasicMaterial({
      color: '#F97316',
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const nukeOuterRing = new THREE.Mesh(lanternRingGeo, nukeOuterMat);
    const nukeShrinkRing = new THREE.Mesh(lanternRingGeo, nukeOuterMat);
    const nukeFillDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), nukeInnerMat);
    nukeReticleGroup.add(nukeOuterRing, nukeShrinkRing, nukeFillDisc);
    scene.add(nukeReticleGroup);

    // Pooled Boss Attack Telegraph Warning Rings (2.0s–3.5s telegraphs) & Sniper Lock Beams
    const bossTelegraphFillGeo = new THREE.CircleGeometry(1, 32);
    bossTelegraphFillGeo.rotateX(-Math.PI / 2);
    const sniperBeamGeo = new THREE.CylinderGeometry(0.16, 0.16, 1, 8);
    const tmpSniperStart = new THREE.Vector3();
    const tmpSniperEnd = new THREE.Vector3();
    const tmpSniperDir = new THREE.Vector3();
    const tmpSniperUp = new THREE.Vector3(0, 1, 0);
    interface BossTelegraphVisual {
      grp: THREE.Group;
      outerRing: THREE.Mesh;
      shrinkRing: THREE.Mesh;
      fillDisc: THREE.Mesh;
      outerMat: THREE.MeshBasicMaterial;
      fillMat: THREE.MeshBasicMaterial;
      sniperBeam: THREE.Mesh;
      sniperBeamMat: THREE.MeshBasicMaterial;
    }
    const bossTelegraphPool: BossTelegraphVisual[] = [];

    // Pooled Tiny 3D Particles (Brass Shell Casings, Steam/Smoke Puffs, Welding Sparks)
    const tinyParticles: TinyParticle[] = [];
    const shellGeo = new THREE.BoxGeometry(0.12, 0.08, 0.22);
    const puffGeo = new THREE.SphereGeometry(0.32, 6, 5);
    const sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const shellMat = new THREE.MeshStandardMaterial({ color: '#FACC15', metalness: 0.9, roughness: 0.2 });
    const steamMat = new THREE.MeshBasicMaterial({ color: '#E2E8F0', transparent: true, opacity: 0.6 });
    const smokeMat = new THREE.MeshBasicMaterial({ color: '#334155', transparent: true, opacity: 0.7 });
    const sparkMat = new THREE.MeshBasicMaterial({ color: '#FB923C', transparent: true, opacity: 0.95 });

    const spawnTinyParticle = (
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      kind: 'shell' | 'steam' | 'smoke' | 'spark',
      life: number
    ) => {
      const cap = qualityRef.current === 'mobile' ? 40 : qualityRef.current === 'balanced' ? 85 : 140;
      if (tinyParticles.length >= cap) return;
      const geo = kind === 'shell' ? shellGeo : kind === 'spark' ? sparkGeo : puffGeo;
      const mat =
        kind === 'shell'
          ? shellMat
          : kind === 'spark'
          ? sparkMat
          : kind === 'smoke'
          ? smokeMat
          : steamMat;
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      dynamicGroup.add(m);
      tinyParticles.push({
        mesh: m,
        vel: new THREE.Vector3(vx, vy, vz),
        life,
        maxLife: life,
        gravity: kind === 'shell' || kind === 'spark' ? 18 : -1.5,
      });
    };

    // Shared indicator rings
    const ringGeo = new THREE.RingGeometry(0.92, 1.0, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const selectRangeMat = new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
    });
    const selectRangeMesh = new THREE.Mesh(ringGeo, selectRangeMat);
    selectRangeMesh.visible = false;
    scene.add(selectRangeMesh);

    const selectFootGeo = new THREE.RingGeometry(0.85, 1.08, 32);
    selectFootGeo.rotateX(-Math.PI / 2);
    const selectFootMesh = new THREE.Mesh(
      selectFootGeo,
      new THREE.MeshBasicMaterial({ color: '#FACC15', side: THREE.DoubleSide })
    );
    selectFootMesh.visible = false;
    scene.add(selectFootMesh);

    const hoverRingMesh = new THREE.Mesh(
      selectFootGeo,
      new THREE.MeshBasicMaterial({
        color: '#94A3B8',
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    hoverRingMesh.visible = false;
    scene.add(hoverRingMesh);

    // Targeted Ability Reticle Ring
    const abilityReticleMat = new THREE.MeshBasicMaterial({
      color: '#22D3EE',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    const abilityReticleMesh = new THREE.Mesh(ringGeo, abilityReticleMat);
    abilityReticleMesh.visible = false;
    scene.add(abilityReticleMesh);

    // Placement Ghost Group + Range Sphere/Ring
    const ghostContainer = new THREE.Group();
    ghostContainer.visible = false;
    scene.add(ghostContainer);
    let ghostDefId: string | null = null;
    let ghostModel: THREE.Group | null = null;
    const ghostRangeMat = new THREE.MeshBasicMaterial({
      color: '#10B981',
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
    });
    const ghostRangeMesh = new THREE.Mesh(ringGeo, ghostRangeMat);
    ghostContainer.add(ghostRangeMesh);

    const ghostSphereMat = new THREE.MeshBasicMaterial({
      color: '#10B981',
      transparent: true,
      opacity: 0.1,
      wireframe: true,
    });
    const ghostSphere = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), ghostSphereMat);
    ghostContainer.add(ghostSphere);

    const shadowCircleGeo = new THREE.CircleGeometry(1, 18);
    shadowCircleGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: '#000000',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    const unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
    const unitSphereGeo = new THREE.SphereGeometry(1, 10, 8);
    const unitRingGeo = new THREE.RingGeometry(0.84, 1.0, 32);
    unitRingGeo.rotateX(-Math.PI / 2);
    const unitDiscGeo = new THREE.CircleGeometry(1, 28);
    unitDiscGeo.rotateX(-Math.PI / 2);
    const debrisBoxGeo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
    const dropPodGeo = new THREE.CylinderGeometry(0.75, 1.15, 2.5, 8);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerScreen = { x: 0, y: 0 };
    let pointerInside = false;
    let hoveredSimPt = { x: -999, y: -999 };
    let hoveredTowerUid: string | null = null;

    const updateGhostForTower = (defId: string | null) => {
      if (ghostDefId === defId) return;
      ghostDefId = defId;
      if (ghostModel) {
        ghostContainer.remove(ghostModel);
        ghostModel = null;
      }
      if (!defId) {
        ghostContainer.visible = false;
        return;
      }
      const def = getTowerById(defId);
      if (!def) return;
      ghostModel = buildTowerMesh3D(def, 0, 0);
      ghostModel.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.castShadow = false;
          child.receiveShadow = false;
        }
      });
      ghostContainer.add(ghostModel);
    };

    const raycastArena = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerScreen = { x: clientX - rect.left, y: clientY - rect.top };
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const hits = raycaster.intersectObjects(terrain.groundPickPlanes, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        return {
          simX: worldToSimX(pt.x),
          simY: worldToSimY(pt.z),
          worldPt: pt,
          screenX: pointerScreen.x,
          screenY: pointerScreen.y,
        };
      }
      const hitPt = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(flatPickPlane, hitPt)) {
        return {
          simX: worldToSimX(hitPt.x),
          simY: worldToSimY(hitPt.z),
          worldPt: hitPt,
          screenX: pointerScreen.x,
          screenY: pointerScreen.y,
        };
      }
      return null;
    };

    const findTowerUnderRay = (): string | null => {
      const towerObjs: THREE.Object3D[] = [];
      for (const [, entry] of towerEntries) {
        towerObjs.push(entry.mesh);
      }
      const hits = raycaster.intersectObjects(towerObjs, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj) {
          if (obj.userData?.towerUid) {
            return obj.userData.towerUid as string;
          }
          obj = obj.parent;
        }
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerInside = true;
      const res = raycastArena(e.clientX, e.clientY);
      if (res) {
        hoveredSimPt = { x: res.simX, y: res.simY };
      }
      if (!placingIdRef.current && !targetingAbilityRef.current) {
        hoveredTowerUid = findTowerUnderRay();
      } else {
        hoveredTowerUid = null;
      }
    };

    const onPointerLeave = () => {
      pointerInside = false;
      hoveredTowerUid = null;
      setPlacementTooltip(null);
    };

    let pointerDownXY = { x: 0, y: 0 };
    let lastPointerType = 'mouse';
    const onPointerDown = (e: PointerEvent) => {
      pointerDownXY = { x: e.clientX, y: e.clientY };
      lastPointerType = e.pointerType || 'mouse';
    };

    const onClick = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (Math.hypot(e.clientX - pointerDownXY.x, e.clientY - pointerDownXY.y) > 9) return;

      const res = raycastArena(e.clientX, e.clientY);
      if (!res) return;

      // Arc Scientist Link-Tower Target Mode
      if (linkingArcRef.current) {
        const hitUid = findTowerUnderRay();
        let targetUid = hitUid;
        if (!targetUid) {
          const s = simRef.current;
          let minD = 38;
          for (const t of s.towers) {
            if (t.uid === linkingArcRef.current) continue;
            const d = Math.hypot(t.x - res.simX, t.y - res.simY);
            if (d < minD) {
              minD = d;
              targetUid = t.uid;
            }
          }
        }
        if (targetUid && targetUid !== linkingArcRef.current) {
          callbacksRef.current.onLinkArcTarget?.(targetUid);
        }
        return;
      }

      // Targeted Ability Execution
      if (targetingAbilityRef.current) {
        callbacksRef.current.onExecuteTargetedAbility?.(res.simX, res.simY);
        return;
      }

      // Clickable Ancient Lantern Pylons (Night of the Hollowed)
      if (!placingIdRef.current && sRefHasLanterns()) {
        const s = simRef.current;
        for (const lp of s.lanternPylons) {
          if (Math.hypot(lp.x - res.simX, lp.y - res.simY) <= 32) {
            if (s.igniteLantern(lp.uid)) {
              callbacksRef.current.onHudUpdate(s.getHUDState());
            }
            return;
          }
        }
      }

      // Sky supply crates: click near the crate's ground point to collect it (before placement)
      {
        const cs = simRef.current;
        let crateUid: string | null = null;
        let bestD = 36;
        for (const c of cs.supplyCrates) {
          const d = Math.hypot(c.x - res.simX, c.y - res.simY);
          if (d < bestD) {
            bestD = d;
            crateUid = c.uid;
          }
        }
        if (crateUid) {
          if (cs.collectSupplyCrate(crateUid)) {
            callbacksRef.current.onHudUpdate(cs.getHUDState());
          }
          return;
        }
      }

      if (placingIdRef.current) {
        const useTouchPreview = touchConfirmRef.current || lastPointerType === 'touch';
        if (useTouchPreview) {
          const def = getTowerById(placingIdRef.current);
          if (def) {
            const check = checkTowerPlacement(
              res.simX,
              res.simY,
              def,
              simRef.current.map,
              simRef.current.towers,
              simRef.current.cash
            );
            setPendingTouchPlace({
              simX: res.simX,
              simY: res.simY,
              screenX: res.screenX,
              screenY: res.screenY,
              valid: check.valid,
              reason: check.reason,
            });
          }
          return;
        }
        callbacksRef.current.onPlaceTower(res.simX, res.simY, e.shiftKey);
        return;
      }

      const hitUid = findTowerUnderRay();
      if (hitUid) {
        callbacksRef.current.onSelectTower(hitUid);
      } else {
        const s = simRef.current;
        let closestUid: string | null = null;
        let minD = 34;
        for (const t of s.towers) {
          const d = Math.hypot(t.x - res.simX, t.y - res.simY);
          if (d < minD) {
            minD = d;
            closestUid = t.uid;
          }
        }
        callbacksRef.current.onSelectTower(closestUid);
      }
    };

    const sRefHasLanterns = () => simRef.current.lanternPylons.length > 0;

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      if (!camCtrl.rightDragMoved) {
        setPendingTouchPlace(null);
        callbacksRef.current.onCancelAction();
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('click', onClick);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const gl2 = isSoftwareGl ? (renderer.getContext() as WebGL2RenderingContext) : null;
    let fence: WebGLSync | null = null;
    let disposed = false;
    let rafId = 0;
    let lastTime = performance.now();
    let hudAcc = 0;
    let barAcc = 0;
    let prevQuality = qualityRef.current;

    const orientCylinderBetween = (
      mesh: THREE.Mesh,
      x1: number,
      y1: number,
      z1: number,
      x2: number,
      y2: number,
      z2: number,
      radius: number
    ) => {
      _vStart.set(x1, y1, z1);
      _vEnd.set(x2, y2, z2);
      const len = _vStart.distanceTo(_vEnd);
      if (len < 0.05) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      _vMid.addVectors(_vStart, _vEnd).multiplyScalar(0.5);
      _vDir.subVectors(_vEnd, _vStart).normalize();
      _quat.setFromUnitVectors(_vUp, _vDir);
      mesh.position.copy(_vMid);
      mesh.quaternion.copy(_quat);
      mesh.scale.set(radius, len, radius);
    };

    const syncEntitiesAndAnimate = (rawDt: number, nowSec: number) => {
      const s = simRef.current;

      if (prevQuality !== qualityRef.current) {
        prevQuality = qualityRef.current;
        applyQualitySettings();
      }

      // Weather, Eclipse, Paradox Era & Coal Generator Animation
      const isStorm = s.isStormWave;
      if (isFrostpunk) {
        scene.background = isStorm ? stormBg : calmBg;
        fog.color.copy(isStorm ? stormBg : calmBg);
        const isDeepWhiteout = s.eventId === 'event_great_whiteout' && s.coldStageTemp <= -100;
        fog.density = isDeepWhiteout ? 0.0098 : isStorm ? 0.0086 : 0.0048;
        sun.intensity = isStorm ? 0.95 : 1.55;
      } else if (s.isBloodEclipse) {
        scene.background = eclipseBg;
        fog.color.copy(eclipseBg);
        fog.density = 0.0068;
        sun.intensity = 0.72;
      } else if (s.eventId === 'event_paradox_protocol') {
        const eraBg =
          s.activeEra === 'WW1 Artillery Blitz'
            ? ww1Bg
            : s.activeEra === 'Future Cyber Rush'
            ? cyberBg
            : calmBg;
        scene.background = eraBg;
        fog.color.copy(eraBg);
        fog.density = 0.0046;
        sun.intensity = 1.65;
      } else if (s.eventId === 'event_space_station') {
        const spaceBg = new THREE.Color('#040812');
        scene.background = spaceBg;
        fog.color.copy(spaceBg);
        fog.density = 0.0028;
        sun.intensity = 1.95;
      } else {
        scene.background = calmBg;
        fog.color.copy(calmBg);
        fog.density = 0.0042;
        sun.intensity = 1.85;
      }

      // Sync Frostpunk Story Event Props
      for (let i = 0; i < arkVisuals.length; i++) {
        const av = arkVisuals[i];
        const ark = s.seedlingArks.find((a) => a.uid === av.uid);
        if (!ark) continue;
        if (ark.alive) {
          av.domeMat.color.set('#10B981');
          av.domeMat.emissive.set('#059669');
          av.domeMat.emissiveIntensity = 0.85 + Math.sin(nowSec * 3.5 + i) * 0.25;
        } else {
          av.domeMat.color.set('#64748B');
          av.domeMat.emissive.set('#0EA5E9');
          av.domeMat.emissiveIntensity = 0.15;
        }
      }
      if (barricadeGroup) {
        barricadeGroup.visible = s.barricadeWallHp > 0;
      }
      for (let lvl = 0; lvl < site113CrownRings.length; lvl++) {
        const ring = site113CrownRings[lvl];
        ring.visible = lvl + 1 <= s.site113GeneratorLevel;
        if (ring.visible) ring.rotation.z += rawDt * (0.6 + lvl * 0.2);
      }
      for (let i = 0; i < cutTrainVisuals.length; i++) {
        const cv = cutTrainVisuals[i];
        const ct = s.cutTrains.find((c) => c.uid === cv.uid);
        if (!ct) continue;
        cv.glowMat.color.set(ct.rescued ? '#10B981' : '#F59E0B');
        cv.glowMat.emissive.set(ct.rescued ? '#059669' : '#EA580C');
        cv.glowMat.emissiveIntensity = ct.rescued ? 1.8 : 0.7 + Math.sin(nowSec * 5 + i) * 0.3;
      }

      // Sync Ancient Lantern Pylons
      for (let i = 0; i < lanternVisuals.length; i++) {
        const lv = lanternVisuals[i];
        const lp = s.lanternPylons.find((p) => p.uid === lv.uid);
        if (!lp) continue;
        const lit = lp.litTimer > 0;
        lv.bulbMat.color.set(lit ? '#FDE047' : '#A855F7');
        lv.bulbMat.emissive.set(lit ? '#F59E0B' : '#6B21A8');
        lv.bulbMat.emissiveIntensity = lit ? 2.1 + Math.sin(nowSec * 6 + i) * 0.3 : 0.65;
        lv.pointLight.intensity = lit ? 4.4 : 0.35;
        lv.radiusRingMat.color.set(lit ? '#F59E0B' : '#9333EA');
        lv.radiusRingMat.opacity = lit ? 0.36 : 0.1;
      }

      // Sync sky-dropped supply crates: fall for ~1.2s, then hover on the ground
      const liveCrates = new Set<string>();
      for (const c of s.supplyCrates) {
        liveCrates.add(c.uid);
        let cv = crateVisuals.get(c.uid);
        if (!cv) {
          const grp = new THREE.Group();
          const box = new THREE.Mesh(crateBoxGeo, crateBoxMat);
          box.position.y = 0.9;
          box.castShadow = !isSoftwareGl;
          grp.add(box);
          const band = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.25, 2.3), crateBandMat);
          band.position.y = 1.2;
          grp.add(band);
          const chute = new THREE.Mesh(crateChuteGeo, crateChuteMat);
          chute.position.y = 3.6;
          grp.add(chute);
          scene.add(grp);
          cv = { grp, chute };
          crateVisuals.set(c.uid, cv);
        }
        const age = Math.max(0, 20 - c.life); // crates are created with a 20s life
        const fall = Math.max(0, 1 - age / 1.2);
        const gy = getGroundY(s.map, c.x, c.y);
        cv.grp.position.set(simToWorldX(c.x), gy + 0.3 + fall * 28 + Math.sin(nowSec * 3 + c.x) * 0.12 * (1 - fall), simToWorldZ(c.y));
        cv.chute.visible = fall > 0;
        cv.grp.rotation.y = nowSec * 0.6;
      }
      for (const [uid, cv] of crateVisuals) {
        if (!liveCrates.has(uid)) {
          scene.remove(cv.grp);
          crateVisuals.delete(uid);
        }
      }

      // Sync General Fallout 4s Mini-Nuke Target Reticle
      if (s.nuclearTarget) {
        const nt = s.nuclearTarget;
        const gy = getGroundY(s.map, nt.x, nt.y);
        const rWorld = nt.radius * WORLD_SCALE;
        const frac = Math.max(0.05, nt.countdown / Math.max(0.1, nt.maxCountdown));
        nukeReticleGroup.visible = true;
        nukeReticleGroup.position.set(simToWorldX(nt.x), gy + 0.28, simToWorldZ(nt.y));
        nukeOuterRing.scale.setScalar(rWorld);
        nukeShrinkRing.scale.setScalar(rWorld * frac);
        nukeFillDisc.scale.setScalar(rWorld * (0.95 + Math.sin(nowSec * 14) * 0.03));
        nukeReticleGroup.rotation.y += rawDt * 2.4;
      } else {
        nukeReticleGroup.visible = false;
      }

      // Sync Boss Attack Telegraph Warning Rings
      const activeTelegraphs = s.bossTelegraphs ?? [];
      while (bossTelegraphPool.length < activeTelegraphs.length) {
        const outerMat = new THREE.MeshBasicMaterial({
          color: '#F43F5E',
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const fillMat = new THREE.MeshBasicMaterial({
          color: '#FB7185',
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const grp = new THREE.Group();
        const outerRing = new THREE.Mesh(lanternRingGeo, outerMat);
        const shrinkRing = new THREE.Mesh(lanternRingGeo, outerMat);
        const fillDisc = new THREE.Mesh(bossTelegraphFillGeo, fillMat);
        grp.add(outerRing, shrinkRing, fillDisc);
        grp.visible = false;
        scene.add(grp);
        const sniperBeamMat = new THREE.MeshBasicMaterial({
          color: '#EF4444',
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        });
        const sniperBeam = new THREE.Mesh(sniperBeamGeo, sniperBeamMat);
        sniperBeam.visible = false;
        scene.add(sniperBeam);
        bossTelegraphPool.push({
          grp,
          outerRing,
          shrinkRing,
          fillDisc,
          outerMat,
          fillMat,
          sniperBeam,
          sniperBeamMat,
        });
      }
      for (let i = 0; i < bossTelegraphPool.length; i++) {
        const btVis = bossTelegraphPool[i];
        if (i < activeTelegraphs.length) {
          const bt = activeTelegraphs[i];
          const gy = getGroundY(s.map, bt.x, bt.y);
          const rWorld = bt.radius * WORLD_SCALE;
          const frac = Math.max(0.05, Math.min(1, bt.countdown / Math.max(0.1, bt.maxCountdown)));
          btVis.grp.visible = true;
          btVis.grp.position.set(simToWorldX(bt.x), gy + 0.24, simToWorldZ(bt.y));
          btVis.outerMat.color.set(bt.color);
          btVis.fillMat.color.set(bt.color);
          btVis.fillMat.opacity = 0.16 + (1 - frac) * 0.22 + Math.sin(nowSec * 12) * 0.04;
          btVis.outerRing.scale.setScalar(rWorld);
          btVis.shrinkRing.scale.setScalar(rWorld * (1 - frac * 0.85));
          btVis.fillDisc.scale.setScalar(rWorld * 0.96);

          if (bt.isSniperTelegraph && bt.sourceX !== undefined && bt.sourceY !== undefined) {
            const gySrc = getGroundY(s.map, bt.sourceX, bt.sourceY);
            tmpSniperStart.set(simToWorldX(bt.sourceX), gySrc + 6.8, simToWorldZ(bt.sourceY));
            tmpSniperEnd.set(simToWorldX(bt.x), gy + 1.4, simToWorldZ(bt.y));
            tmpSniperDir.subVectors(tmpSniperEnd, tmpSniperStart);
            const beamLen = Math.max(0.2, tmpSniperDir.length());
            tmpSniperDir.normalize();
            btVis.sniperBeam.visible = true;
            btVis.sniperBeam.position.copy(tmpSniperStart).addScaledVector(tmpSniperDir, beamLen * 0.5);
            btVis.sniperBeam.quaternion.setFromUnitVectors(tmpSniperUp, tmpSniperDir);
            const pulse = 0.7 + (1 - frac) * 0.85 + Math.sin(nowSec * 18) * 0.2;
            btVis.sniperBeam.scale.set(pulse, beamLen, pulse);
            btVis.sniperBeamMat.opacity = 0.55 + (1 - frac) * 0.42;
          } else {
            btVis.sniperBeam.visible = false;
          }
        } else {
          btVis.grp.visible = false;
          btVis.sniperBeam.visible = false;
        }
      }

      if (terrain.generatorRig) {
        const gen = terrain.generatorRig;
        const overdriveBoost = s.overdriveActiveTimer > 0 ? 2.4 : 1.0;
        for (let r = 0; r < gen.turbineRings.length; r++) {
          gen.turbineRings[r].rotation.y += rawDt * (r % 2 === 0 ? 1.5 : -2.1) * overdriveBoost;
        }
        const flamePulse = 1.65 + Math.sin(nowSec * 9) * 0.35 + (s.overdriveActiveTimer > 0 ? 1.4 : 0);
        (gen.coreMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = flamePulse;
        gen.pointLight.intensity = 4.6 + Math.sin(nowSec * 8) * 0.9 + (s.overdriveActiveTimer > 0 ? 4.0 : 0);

        const attr = gen.emberPosAttr;
        const arr = attr.array as Float32Array;
        const count = arr.length / 3;
        for (let i = 0; i < count; i++) {
          arr[i * 3 + 1] += rawDt * (3.2 + (i % 4) * 0.8) * overdriveBoost;
          arr[i * 3] += Math.sin(nowSec * 3 + i) * rawDt * 0.6;
          if (arr[i * 3 + 1] > 12.5) {
            arr[i * 3] = (Math.random() - 0.5) * 2.6;
            arr[i * 3 + 1] = 2.0;
            arr[i * 3 + 2] = (Math.random() - 0.5) * 2.6;
          }
        }
        attr.needsUpdate = true;
      }

      if (terrain.snowSystem) {
        const snow = terrain.snowSystem;
        const qFactor = qualityRef.current === 'mobile' ? 0.3 : qualityRef.current === 'balanced' ? 0.6 : 1.0;
        const activeCount = Math.floor(snow.maxCount * qFactor * (isStorm ? 1.0 : 0.65));
        snow.geometry.setDrawRange(0, activeCount);
        snow.material.opacity = isStorm ? 0.88 : 0.58;
        snow.material.size = isStorm ? 0.52 : 0.38;

        const arr = snow.posAttr.array as Float32Array;
        const windX = isStorm ? 26 : 3.5;
        const windZ = isStorm ? 11 : 1.5;
        const fallMult = isStorm ? 2.1 : 1.0;
        for (let i = 0; i < activeCount; i++) {
          arr[i * 3] += windX * rawDt;
          arr[i * 3 + 1] -= snow.speeds[i] * fallMult * rawDt;
          arr[i * 3 + 2] += windZ * rawDt;
          if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 34;
          if (arr[i * 3] > 78) arr[i * 3] -= 156;
          if (arr[i * 3 + 2] > 52) arr[i * 3 + 2] -= 104;
        }
        snow.posAttr.needsUpdate = true;
      }

      // Warmth Zone Rings (Frostpunk + Standard TDX when Frostpunk warmth towers are deployed)
      const warmthZones = s.getWarmthZones();
      while (warmthRingPool.length < warmthZones.length) {
        const rMesh = new THREE.Mesh(warmthRingGeo, warmthRingMat);
        rMesh.position.y = 0.14;
        dynamicGroup.add(rMesh);
        warmthRingPool.push(rMesh);
      }
      for (let i = 0; i < warmthRingPool.length; i++) {
        const rm = warmthRingPool[i];
        if (i < warmthZones.length) {
          const wz = warmthZones[i];
          rm.visible = true;
          const pulse = 1 + Math.sin(nowSec * 3.2 + i) * 0.02;
          rm.position.set(simToWorldX(wz.x), 0.14, simToWorldZ(wz.y));
          rm.scale.setScalar(wz.radius * WORLD_SCALE * pulse);
        } else {
          rm.visible = false;
        }
      }

      // Multi-layered Water Surface Wave Ripples & Portal Spin
      for (const wm of terrain.waterMeshes) {
        wm.mesh.position.y = wm.baseY + Math.sin(nowSec * 1.6 + wm.phase) * 0.03;
        const posAttr = wm.mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
        if (posAttr && wm.basePos.length === posAttr.array.length && wm.amp > 0) {
          const arr = posAttr.array as Float32Array;
          for (let v = 0; v < arr.length; v += 3) {
            const vx = wm.basePos[v];
            const vz = wm.basePos[v + 2];
            arr[v + 1] =
              wm.basePos[v + 1] +
              Math.sin(vx * 0.42 + nowSec * 2.1 + wm.phase) * wm.amp +
              Math.cos(vz * 0.48 - nowSec * 1.7 + wm.phase) * (wm.amp * 0.7);
          }
          posAttr.needsUpdate = true;
        }
      }
      for (const ring of terrain.portalRings) {
        ring.rotation.z = nowSec * 1.6;
      }

      // --- 1. SYNC TOWERS ---
      const activeTowerIds = new Set<string>();
      for (const t of s.towers) {
        activeTowerIds.add(t.uid);
        const def = getTowerById(t.defId)!;
        const key = `${t.defId}:${t.topLevel}:${t.bottomLevel}`;
        let entry = towerEntries.get(t.uid);

        if (!entry || entry.key !== key) {
          if (entry) {
            dynamicGroup.remove(entry.mesh);
            if (entry.shadow) dynamicGroup.remove(entry.shadow);
            if (entry.iceShell) dynamicGroup.remove(entry.iceShell);
          }
          const mesh = buildTowerMesh3D(def, t.topLevel, t.bottomLevel);
          mesh.scale.setScalar(0.01);
          mesh.traverse((c) => {
            c.userData.towerUid = t.uid;
          });
          mesh.userData.towerUid = t.uid;
          dynamicGroup.add(mesh);

          let shadow: THREE.Mesh | undefined;
          if (def.terrainType === 'Air') {
            shadow = new THREE.Mesh(shadowCircleGeo, shadowMat);
            shadow.scale.setScalar(2.2);
            dynamicGroup.add(shadow);
          }

          entry = {
            mesh,
            key,
            shadow,
            lastShotTime: t.lastShotTime ?? -10,
            muzzleTimer: 0,
            recoilVal: 0,
            barrelSpinSpeed: 0,
            leapTimer: 0,
            pickFlip: 1,
            steamPuffTimer: 0,
            popT: 0,
          };
          towerEntries.set(t.uid, entry);
        }

        const wx = simToWorldX(t.x);
        const wz = simToWorldZ(t.y);
        const groundY = getGroundY(s.map, t.x, t.y);
        if (entry.popT < POP_DURATION) {
          entry.popT += rawDt;
          const p = Math.min(1, entry.popT / POP_DURATION);
          entry.mesh.scale.setScalar(Math.max(0.01, easeOutBack(p)));
        }
        const isAir = def.terrainType === 'Air' || Boolean(t.isOrbitalStationMode);
        const windSway =
          def.id === 'scout_balloon'
            ? Math.sin(nowSec * (isStorm ? 4.8 : 1.9) + t.x) * (isStorm ? 0.55 : 0.22)
            : 0;

        let wy = isAir
          ? (t.isOrbitalStationMode
              ? 13.5
              : def.id === 'tiqqun'
              ? 12.5
              : def.id === 'valkyrie_super_gunship'
              ? 10.5
              : AIR_BASE_HEIGHT + (def.id === 'aviator' ? 1.8 : 0)) +
            Math.sin(nowSec * 2.5 + t.x) * 0.25
          : groundY;

        // Mountain Climber Bottom Path Leap-and-Slam jump arc
        if (entry.leapTimer > 0) {
          entry.leapTimer = Math.max(0, entry.leapTimer - rawDt);
          const p = 1 - entry.leapTimer / 0.34;
          wy += Math.sin(p * Math.PI) * 2.6;
        }

        entry.mesh.position.set(wx + windSway, wy, wz);
        entry.mesh.visible = t.rebuildTimer <= 0;

        if (entry.shadow) {
          entry.shadow.position.set(wx + windSway, Math.max(0.08, groundY + 0.08), wz);
          entry.shadow.visible = t.rebuildTimer <= 0;
        }

        const isPermFrozen = Boolean(t.permanentlyFrozen);
        const isFrozen = t.chillLevel >= 100 || isPermFrozen;
        const isChilled = !isPermFrozen && t.chillLevel >= 40 && t.chillLevel < 100;
        if ((isChilled || isFrozen) && t.rebuildTimer <= 0) {
          const targetMat = isPermFrozen ? permanentlyFrozenMat : isFrozen ? frozenMat : chilledMat;
          if (!entry.iceShell) {
            entry.iceShell = new THREE.Mesh(iceCrystalGeo, targetMat);
            dynamicGroup.add(entry.iceShell);
          }
          entry.iceShell.visible = true;
          entry.iceShell.material = targetMat;
          entry.iceShell.position.set(wx + windSway, wy + 1.6, wz);
          entry.iceShell.scale.setScalar(isPermFrozen ? 1.24 : isFrozen ? 1.12 : 0.85);
          if (!isPermFrozen) {
            entry.iceShell.rotation.y += rawDt * 0.25;
          }
        } else if (entry.iceShell) {
          entry.iceShell.visible = false;
        }

        // Chronos Apex Time-Bubble Stasis Dome
        if ((t.timeBubbleTimer ?? 0) > 0 && t.rebuildTimer <= 0) {
          if (!entry.timeBubbleMesh) {
            entry.timeBubbleMesh = new THREE.Mesh(timeBubbleGeo, timeBubbleMat);
            dynamicGroup.add(entry.timeBubbleMesh);
          }
          entry.timeBubbleMesh.visible = true;
          entry.timeBubbleMesh.position.set(wx + windSway, wy + 1.8, wz);
          entry.timeBubbleMesh.rotation.y += rawDt * 1.4;
        } else if (entry.timeBubbleMesh) {
          entry.timeBubbleMesh.visible = false;
        }

        // Soul Harbinger Orbiting Violet Soul Orbs
        if (t.defId === 'soul_harbinger' && (t.souls ?? 0) > 0 && t.rebuildTimer <= 0) {
          if (!entry.soulOrbGroup) {
            entry.soulOrbGroup = new THREE.Group();
            for (let k = 0; k < 6; k++) {
              const orb = new THREE.Mesh(soulOrbGeo, soulOrbMat);
              entry.soulOrbGroup.add(orb);
            }
            dynamicGroup.add(entry.soulOrbGroup);
          }
          entry.soulOrbGroup.visible = true;
          entry.soulOrbGroup.position.set(wx, wy + 2.6, wz);
          const visibleOrbs = Math.min(6, Math.ceil((t.souls ?? 0) / 8));
          entry.soulOrbGroup.children.forEach((c, idx) => {
            c.visible = idx < visibleOrbs;
            const ang = nowSec * 2.6 + (idx * Math.PI * 2) / Math.max(1, visibleOrbs);
            c.position.set(Math.cos(ang) * 1.75, Math.sin(nowSec * 3.4 + idx) * 0.35, Math.sin(ang) * 1.75);
          });
        } else if (entry.soulOrbGroup) {
          entry.soulOrbGroup.visible = false;
        }

        // Detect new shot fired by tower
        const shotTime = t.lastShotTime ?? -10;
        if (shotTime > entry.lastShotTime) {
          entry.lastShotTime = shotTime;
          entry.muzzleTimer = 0.085;
          entry.recoilVal = 1.0;
          entry.barrelSpinSpeed = Math.min(28, entry.barrelSpinSpeed + 16);
          entry.pickFlip *= -1;
          if (t.defId === 'mountain_climber' && t.bottomLevel >= 3) {
            entry.leapTimer = 0.34;
          }
          if (def.visualConfig.silhouette === 'soldier' || def.visualConfig.silhouette === 'heavy' || def.visualConfig.silhouette === 'rifler') {
            spawnTinyParticle(
              wx + Math.cos(-t.angle) * 0.6,
              wy + 1.85,
              wz + Math.sin(-t.angle) * 0.6,
              (Math.random() - 0.5) * 4,
              3.5 + Math.random() * 2,
              (Math.random() - 0.5) * 4,
              'shell',
              0.55
            );
          }
        }

        // Rotate turret & recoil
        const turretPivot = entry.mesh.userData.turretPivot as THREE.Object3D | undefined;
        if (turretPivot && !isFrozen && t.disabledLockTimer <= 0) {
          turretPivot.rotation.y = -t.angle;
        }
        const weaponPivot = entry.mesh.userData.weaponPivot as THREE.Object3D | undefined;
        if (weaponPivot) {
          entry.recoilVal = Math.max(0, entry.recoilVal - rawDt * 7.5);
          weaponPivot.position.x = 0.15 - entry.recoilVal * 0.35;
        }

        // Multi-barrel spin-up (Juggernaut, XWM, Sentry, AC-130)
        const spinBarrels = entry.mesh.userData.spinBarrels as THREE.Object3D | undefined;
        if (spinBarrels) {
          entry.barrelSpinSpeed = Math.max(0, entry.barrelSpinSpeed - rawDt * 12);
          spinBarrels.rotation.x += entry.barrelSpinSpeed * rawDt;
        }

        // Mountain Climber ice-pick swings
        const armL = entry.mesh.userData.leftArm as THREE.Object3D | undefined;
        const armR = entry.mesh.userData.rightArm as THREE.Object3D | undefined;
        if (armL && armR && t.defId === 'mountain_climber') {
          const swing = entry.recoilVal * 1.15;
          armL.rotation.z = entry.pickFlip > 0 ? -swing : swing * 0.3;
          armR.rotation.z = entry.pickFlip < 0 ? -swing : swing * 0.3;
        }

        // Scout Balloon burner flame + tether sway
        const burner = entry.mesh.userData.burnerFlame as THREE.Object3D | undefined;
        if (burner) {
          burner.scale.setScalar(0.85 + Math.sin(nowSec * 18) * 0.25);
        }
        const tether = entry.mesh.userData.tetherMesh as THREE.Object3D | undefined;
        if (tether) {
          tether.rotation.z = windSway * 0.05;
        }

        // Workers' Camp brazier flame flicker
        const flameCore = entry.mesh.userData.flameCore as THREE.Object3D | undefined;
        if (flameCore) {
          flameCore.scale.set(1, 0.8 + Math.sin(nowSec * 14 + t.x) * 0.28, 1);
        }

        // Automaton Factory: Pistons + Chief Engineer Welding + 2-Min Shutdown Lockout
        const pistons = entry.mesh.userData.pistons as THREE.Object3D[] | undefined;
        const engGrp = entry.mesh.userData.engineerGroup as THREE.Object3D | undefined;
        const engArm = entry.mesh.userData.engineerArm as THREE.Object3D | undefined;
        const beacon = entry.mesh.userData.warningBeacon as THREE.Mesh | undefined;
        if (pistons) {
          if (t.disabledLockTimer > 0) {
            // Shutdown pose: stalled pistons, flashing red beacon, dark exhaust smoke
            if (beacon) {
              const mat = beacon.material as THREE.MeshStandardMaterial;
              mat.emissiveIntensity = Math.sin(nowSec * 12) > 0 ? 2.4 : 0.2;
            }
            entry.steamPuffTimer -= rawDt;
            if (entry.steamPuffTimer <= 0) {
              entry.steamPuffTimer = 0.4;
              spawnTinyParticle(wx, wy + 4.0, wz, (Math.random() - 0.5) * 1.2, 2.2, (Math.random() - 0.5) * 1.2, 'smoke', 1.1);
            }
          } else {
            const speedMult = t.engineerBoostTimer > 0 ? 3.4 : 1.0;
            for (let p = 0; p < pistons.length; p++) {
              pistons[p].position.y = 4.2 + Math.sin(nowSec * 4.5 * speedMult + p * 2.1) * 0.35;
            }
            if (beacon) {
              (beacon.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.08;
            }
            if (engGrp && engArm) {
              engGrp.visible = t.engineerBoostTimer > 0;
              if (t.engineerBoostTimer > 0) {
                engArm.rotation.z = Math.sin(nowSec * 22) * 0.75;
                entry.steamPuffTimer -= rawDt;
                if (entry.steamPuffTimer <= 0) {
                  entry.steamPuffTimer = 0.14;
                  spawnTinyParticle(
                    wx + 2.2,
                    wy + 1.3,
                    wz + 1.2,
                    (Math.random() - 0.5) * 5,
                    3 + Math.random() * 3,
                    (Math.random() - 0.5) * 5,
                    'spark',
                    0.35
                  );
                }
              }
            }
          }
        }

        const rotorPivot = entry.mesh.userData.rotorPivot as THREE.Object3D | undefined;
        if (rotorPivot && !isFrozen) rotorPivot.rotation.y += rawDt * 18;
        const spinPivot = entry.mesh.userData.spinPivot as THREE.Object3D | undefined;
        if (spinPivot && !isFrozen && t.disabledLockTimer <= 0) spinPivot.rotation.y += rawDt * 2.8;
        const bobPivot = entry.mesh.userData.bobPivot as THREE.Object3D | undefined;
        if (bobPivot && !isFrozen) bobPivot.rotation.z = Math.sin(nowSec * 2.4) * 0.28;
        const shieldDome = entry.mesh.userData.shieldDome as THREE.Mesh | undefined;
        if (shieldDome) shieldDome.rotation.y += rawDt * 0.6;

        // Aircraft tower banking
        const bankGroup = entry.mesh.userData.bankGroup as THREE.Object3D | undefined;
        if (bankGroup && def.terrainType === 'Air') {
          bankGroup.rotation.x = Math.sin(nowSec * 1.4 + t.x) * 0.18;
        }

        const muzzleMesh = entry.mesh.userData.muzzleMesh as THREE.Object3D | undefined;
        if (muzzleMesh) {
          if (entry.muzzleTimer > 0) {
            entry.muzzleTimer -= rawDt;
            muzzleMesh.visible = true;
            muzzleMesh.scale.setScalar(0.85 + Math.random() * 0.55);
          } else {
            muzzleMesh.visible = false;
          }
        }

        // Continuous Laser Beam
        const beamKey = `beam:${t.uid}`;
        let beamMesh = beamMeshes.get(beamKey);
        if (t.beamTargetId && t.rebuildTimer <= 0) {
          const targetE = s.enemies.find((en) => en.uid === t.beamTargetId);
          if (targetE) {
            if (!beamMesh) {
              beamMesh = new THREE.Mesh(
                unitCylGeo,
                getStdMat(def.visualConfig.accentColor, {
                  emissive: def.visualConfig.accentColor,
                  emissiveIntensity: 1.8,
                  transparent: true,
                  opacity: 0.9,
                })
              );
              dynamicGroup.add(beamMesh);
              beamMeshes.set(beamKey, beamMesh);
            }
            const tGround = getGroundY(s.map, targetE.x, targetE.y);
            const tY = targetE.traits.includes('Flying') ? 7.2 : tGround + 1.4;
            const tStats = s.getEffectiveTowerStats(t);
            const radius = tStats.prismRampWidthBonus
              ? 0.16 + Math.min(0.85, t.beamRampTime * 0.16)
              : 0.14 + Math.min(0.28, t.beamRampTime * 0.07);
            orientCylinderBetween(
              beamMesh,
              wx,
              wy + 2.4,
              wz,
              simToWorldX(targetE.x),
              tY,
              simToWorldZ(targetE.y),
              radius
            );
          } else if (beamMesh) {
            beamMesh.visible = false;
          }
        } else if (beamMesh) {
          beamMesh.visible = false;
        }
        // Arc Scientist & Medical Automaton Tether Beams (lastBeamTargets)
        const beamTargets = t.lastBeamTargets ?? [];
        const maxTetherSlots = 4;
        for (let bi = 0; bi < maxTetherSlots; bi++) {
          const tKey = `tether:${t.uid}:${bi}`;
          let tm = tetherBeamMeshes.get(tKey);
          const bt = t.rebuildTimer <= 0 ? beamTargets[bi] : undefined;
          if (bt) {
            if (!tm) {
              const tCol = t.defId === 'arc_scientist' ? '#10B981' : '#22D3EE';
              tm = new THREE.Mesh(
                unitCylGeo,
                getStdMat(tCol, { emissive: tCol, emissiveIntensity: 1.9, transparent: true, opacity: 0.85 })
              );
              dynamicGroup.add(tm);
              tetherBeamMeshes.set(tKey, tm);
            }
            const btGy = getGroundY(s.map, bt.x, bt.y);
            orientCylinderBetween(
              tm,
              wx,
              wy + 2.1,
              wz,
              simToWorldX(bt.x),
              btGy + 1.5,
              simToWorldZ(bt.y),
              t.defId === 'arc_scientist' ? 0.14 : 0.11
            );
          } else if (tm) {
            tm.visible = false;
          }
        }
      }

      for (const [uid, entry] of towerEntries) {
        if (!activeTowerIds.has(uid)) {
          dynamicGroup.remove(entry.mesh);
          if (entry.shadow) dynamicGroup.remove(entry.shadow);
          if (entry.iceShell) dynamicGroup.remove(entry.iceShell);
          if (entry.timeBubbleMesh) dynamicGroup.remove(entry.timeBubbleMesh);
          if (entry.soulOrbGroup) dynamicGroup.remove(entry.soulOrbGroup);
          towerEntries.delete(uid);
          const bm = beamMeshes.get(`beam:${uid}`);
          if (bm) {
            dynamicGroup.remove(bm);
            beamMeshes.delete(`beam:${uid}`);
          }
          for (let bi = 0; bi < 4; bi++) {
            const tm = tetherBeamMeshes.get(`tether:${uid}:${bi}`);
            if (tm) {
              dynamicGroup.remove(tm);
              tetherBeamMeshes.delete(`tether:${uid}:${bi}`);
            }
          }
        }
      }

      // --- 2. SYNC ALLIED UNITS (Dropships, Aircraft, Automatons, Trains, Soldiers) ---
      const activeUnitIds = new Set<string>();
      for (const u of s.units) {
        activeUnitIds.add(u.uid);
        let entry = unitEntries.get(u.uid);
        if (!entry) {
          const mesh = buildUnitMesh3D(u);
          dynamicGroup.add(mesh);
          let shadow: THREE.Mesh | undefined;
          const isAirUnit = Boolean(u.isFlying || u.isDropship || u.unitLayer === 'air');
          if (isAirUnit) {
            shadow = new THREE.Mesh(shadowCircleGeo, shadowMat);
            const shadowScale =
              u.unitRole === 'ac130'
                ? 3.2
                : u.isDropship
                ? 2.8
                : u.isKamikazeDrone
                ? 0.95
                : 1.8;
            shadow.scale.setScalar(shadowScale);
            dynamicGroup.add(shadow);
          }
          entry = {
            mesh,
            shadow,
            walkPhase: Math.random() * 6,
            prevAngle: u.angle,
            lastShotTime: u.lastShotTime ?? -10,
            muzzleTimer: 0,
            kneelBlend: 0,
            steamPuffTimer: 0,
          };
          unitEntries.set(u.uid, entry);
        }

        const ux = simToWorldX(u.x);
        const uz = simToWorldZ(u.y);
        const groundY = getGroundY(s.map, u.x, u.y);
        const isAirUnit = Boolean(u.isFlying || u.isDropship || u.unitLayer === 'air');
        const isWaterUnit = u.unitLayer === 'water';
        const hoverBob = u.isDropship && u.isHovering ? Math.sin(nowSec * 3.5) * 0.28 : 0;
        const baseAirAlt =
          u.flightAltitude ?? (u.isDropship ? (u.isHovering ? 5.6 : 8.4) : 7.8);
        const uy = isAirUnit
          ? baseAirAlt + (u.isDropship ? hoverBob : Math.sin(nowSec * 2.8 + u.x) * 0.22)
          : isWaterUnit
          ? (u.isSubmerged ? -0.35 : 0.08 + Math.sin(nowSec * 2.4 + u.x) * 0.06)
          : groundY + 0.05;

        entry.mesh.position.set(ux, uy, uz);
        entry.mesh.rotation.y = -u.angle;

        if (u.isSubmerged || (u.isCloakedTimer ?? 0) > 0) {
          const targetOp = (u.isCloakedTimer ?? 0) > 0 ? 0.34 : 0.65;
          entry.mesh.traverse((ch) => {
            if (ch instanceof THREE.Mesh && ch.material instanceof THREE.MeshStandardMaterial) {
              if (!ch.userData.clonedAlphaMat) {
                ch.material = ch.material.clone();
                ch.userData.clonedAlphaMat = true;
              }
              ch.material.transparent = true;
              ch.material.opacity = targetOp;
            }
          });
        } else if (entry.mesh.userData.wasCloakedOrSubmerged) {
          entry.mesh.traverse((ch) => {
            if (ch instanceof THREE.Mesh && ch.userData.clonedAlphaMat && ch.material instanceof THREE.MeshStandardMaterial) {
              ch.material.transparent = false;
              ch.material.opacity = 1;
            }
          });
        }
        entry.mesh.userData.wasCloakedOrSubmerged = Boolean(u.isSubmerged || (u.isCloakedTimer ?? 0) > 0);

        if (entry.shadow) {
          entry.shadow.position.set(ux, isWaterUnit ? 0.02 : Math.max(0.08, groundY + 0.08), uz);
          entry.shadow.visible = !u.isSubmerged;
        }

        // Allied Unit Frost Shield Overlay Bubble
        if ((u.shield ?? 0) > 0 && !u.isSubmerged) {
          if (!entry.frostShieldBubble) {
            entry.frostShieldBubble = new THREE.Mesh(frostShieldBubbleGeo, frostShieldBubbleMat);
            dynamicGroup.add(entry.frostShieldBubble);
          }
          entry.frostShieldBubble.visible = true;
          entry.frostShieldBubble.position.set(ux, uy + 0.9, uz);
          entry.frostShieldBubble.rotation.y += rawDt * 1.1;
        } else if (entry.frostShieldBubble) {
          entry.frostShieldBubble.visible = false;
        }

        // GDA Dropship Tilt-Nacelles + Opening Rear Cargo Ramp
        if (u.isDropship) {
          const nacL = entry.mesh.userData.nacelleL as THREE.Object3D | undefined;
          const nacR = entry.mesh.userData.nacelleR as THREE.Object3D | undefined;
          const ramp = entry.mesh.userData.cargoRamp as THREE.Object3D | undefined;
          const targetTilt = u.isHovering ? Math.PI / 2.2 : 0.15;
          if (nacL && nacR) {
            nacL.rotation.z = THREE.MathUtils.damp(nacL.rotation.z, targetTilt, 7, rawDt);
            nacR.rotation.z = THREE.MathUtils.damp(nacR.rotation.z, targetTilt, 7, rawDt);
          }
          if (ramp) {
            const rampRot = u.isHovering || u.hasUnloaded ? -1.15 : 0;
            ramp.rotation.z = THREE.MathUtils.damp(ramp.rotation.z, rampRot, 6, rawDt);
          }
        }

        // Turn banking for aircraft / fighters / dropships / AC-130 / VTOL / Drones
        const bankGrp = entry.mesh.userData.bankGroup as THREE.Object3D | undefined;
        if (bankGrp) {
          let dAng = u.angle - entry.prevAngle;
          while (dAng > Math.PI) dAng -= Math.PI * 2;
          while (dAng < -Math.PI) dAng += Math.PI * 2;
          const targetRoll = THREE.MathUtils.clamp(dAng * 12, -0.45, 0.45);
          bankGrp.rotation.x = THREE.MathUtils.damp(bankGrp.rotation.x, targetRoll, 8, rawDt);
        }
        entry.prevAngle = u.angle;

        const rotor = entry.mesh.userData.rotorPivot as THREE.Object3D | undefined;
        if (rotor) rotor.rotation.y += rawDt * 20;

        const wingRotors = entry.mesh.userData.wingRotors as THREE.Object3D[] | undefined;
        if (wingRotors) {
          for (const wr of wingRotors) {
            wr.rotation.x += rawDt * 24;
          }
        }

        // Unit shooting muzzle flash & recoil
        if ((u.lastShotTime ?? -10) > entry.lastShotTime) {
          entry.lastShotTime = u.lastShotTime ?? -10;
          entry.muzzleTimer = 0.075;
        }
        const uMuzzle = entry.mesh.userData.muzzleMesh as THREE.Object3D | undefined;
        if (uMuzzle) {
          if (entry.muzzleTimer > 0) {
            entry.muzzleTimer -= rawDt;
            uMuzzle.visible = true;
          } else {
            uMuzzle.visible = false;
          }
        }

        // 4-Legged Frostpunk Automaton Walker Gait + Sawblade + Steam
        if (u.isFourLegged) {
          entry.walkPhase += rawDt * (u.speed * 0.19);
          const legFL = entry.mesh.userData.legFL as THREE.Object3D | undefined;
          const legFR = entry.mesh.userData.legFR as THREE.Object3D | undefined;
          const legBL = entry.mesh.userData.legBL as THREE.Object3D | undefined;
          const legBR = entry.mesh.userData.legBR as THREE.Object3D | undefined;
          const swing = Math.sin(entry.walkPhase) * 0.38;
          if (legFL && legFR && legBL && legBR) {
            legFL.rotation.z = swing;
            legBR.rotation.z = swing;
            legFR.rotation.z = -swing;
            legBL.rotation.z = -swing;
          }
          const saw = entry.mesh.userData.sawbladePivot as THREE.Object3D | undefined;
          if (saw) saw.rotation.z += rawDt * 18;
          entry.steamPuffTimer -= rawDt;
          if (entry.steamPuffTimer <= 0) {
            entry.steamPuffTimer = 0.35;
            spawnTinyParticle(ux, uy + 4.1, uz, (Math.random() - 0.5) * 1.2, 2.5, (Math.random() - 0.5) * 1.2, 'steam', 0.85);
          }
        } else if (u.isTrain) {
          // Train Wheel Bogies + Track Bounce + Steam Puffs
          entry.walkPhase += rawDt * (u.speed * 0.22);
          const bogies = entry.mesh.userData.wheelBogies as THREE.Object3D[] | undefined;
          if (bogies) {
            for (const b of bogies) b.rotation.z -= rawDt * (u.speed * 0.14);
          }
          const chassis = entry.mesh.userData.chassisGroup as THREE.Object3D | undefined;
          if (chassis) chassis.position.y = Math.sin(entry.walkPhase * 2) * 0.07;
          entry.steamPuffTimer -= rawDt;
          if (entry.steamPuffTimer <= 0) {
            entry.steamPuffTimer = 0.22;
            spawnTinyParticle(ux, uy + 2.4, uz, (Math.random() - 0.5) * 1.5, 3.0, (Math.random() - 0.5) * 1.5, 'steam', 0.8);
          }
        } else {
          // Infantry Stride, Trench Runner Forward Sprint Lean, and Captain Hold the Line Kneeling!
          const isTrenchRunner = /trench runner/i.test(u.name);
          const speedMult = isTrenchRunner ? 0.26 : 0.17;
          if (!u.isHoldingLine) {
            entry.walkPhase += rawDt * (u.speed * speedMult);
          }

          entry.kneelBlend = THREE.MathUtils.damp(entry.kneelBlend, u.isHoldingLine ? 1 : 0, 10, rawDt);

          const legL = entry.mesh.userData.leftLeg as THREE.Object3D | undefined;
          const legR = entry.mesh.userData.rightLeg as THREE.Object3D | undefined;
          if (legL && legR) {
            const strideAmp = u.isHoldingLine ? 0 : isTrenchRunner ? 0.72 : 0.48;
            legL.rotation.z = Math.sin(entry.walkPhase) * strideAmp + entry.kneelBlend * 0.65;
            legR.rotation.z = -Math.sin(entry.walkPhase) * strideAmp - entry.kneelBlend * 0.45;
          }

          const torso = entry.mesh.userData.torsoPivot as THREE.Object3D | undefined;
          const baseTorsoY = (entry.mesh.userData.baseTorsoY as number | undefined) ?? 0.85;
          if (torso) {
            torso.position.y = baseTorsoY - entry.kneelBlend * 0.34;
            torso.rotation.z = isTrenchRunner && !u.isHoldingLine ? -0.32 : -entry.kneelBlend * 0.14;
          }
        }
      }
      for (const [uid, entry] of unitEntries) {
        if (!activeUnitIds.has(uid)) {
          dynamicGroup.remove(entry.mesh);
          if (entry.shadow) dynamicGroup.remove(entry.shadow);
          if (entry.frostShieldBubble) dynamicGroup.remove(entry.frostShieldBubble);
          unitEntries.delete(uid);
        }
      }

      // --- 3. SYNC ENEMIES & BOSSES ---
      const activeEnemyIds = new Set<string>();
      for (const e of s.enemies) {
        activeEnemyIds.add(e.uid);
        let entry = enemyEntries.get(e.uid);
        if (!entry) {
          const mesh = buildEnemyMesh3D(e);
          dynamicGroup.add(mesh);
          let shadow: THREE.Mesh | undefined;
          if (e.traits.includes('Flying')) {
            shadow = new THREE.Mesh(shadowCircleGeo, shadowMat);
            shadow.scale.setScalar(1.5);
            dynamicGroup.add(shadow);
          }
          entry = {
            mesh,
            shadow,
            walkPhase: Math.random() * 6,
            isFlashing: false,
            lastAttackTimer: e.attackTimer ?? 0,
            lungeTimer: 0,
          };
          enemyEntries.set(e.uid, entry);
        }

        const path = s.map.paths[e.pathIndex];
        const wp = path[Math.min(e.waypointIndex, path.length - 1)];
        const headingAngle = Math.atan2(wp.y - e.y, wp.x - e.x);

        const ex = simToWorldX(e.x);
        const ez = simToWorldZ(e.y);
        const groundY = getGroundY(s.map, e.x, e.y);
        const isFly = e.traits.includes('Flying');
        const ey = isFly ? 6.8 + Math.sin(nowSec * 3.5 + e.x) * 0.28 : groundY + 0.05;

        entry.mesh.position.set(ex, ey, ez);
        entry.mesh.rotation.y = -headingAngle;

        // Attack lunge: the cooldown timer jumps up when an attack fires.
        if (e.attackTimer > entry.lastAttackTimer + 0.01) entry.lungeTimer = LUNGE_DURATION;
        entry.lastAttackTimer = e.attackTimer;
        if (entry.lungeTimer > 0) entry.lungeTimer = Math.max(0, entry.lungeTimer - rawDt);
        const lunge = entry.lungeTimer > 0 ? Math.sin((entry.lungeTimer / LUNGE_DURATION) * Math.PI) : 0;
        entry.mesh.rotation.x = -lunge * 0.16;

        if (entry.shadow) {
          entry.shadow.position.set(ex, Math.max(0.08, groundY + 0.08), ez);
        }

        // Hit-flash reaction
        const shouldFlash = (e.hitFlashTimer ?? 0) > 0;
        if (shouldFlash !== entry.isFlashing) {
          entry.isFlashing = shouldFlash;
          const bMat = entry.mesh.userData.bodyMat as THREE.MeshStandardMaterial | undefined;
          if (bMat) {
            if (shouldFlash) {
              bMat.emissive.set('#FFFFFF');
              bMat.emissiveIntensity = 0.95;
            } else {
              bMat.emissive.set('#000000');
              bMat.emissiveIntensity = 0;
            }
          }
        }

        const moving = e.freezeTimer <= 0 && e.stunTimer <= 0;
        if (moving) entry.walkPhase += rawDt * (e.speed * 0.14);
        const legL = entry.mesh.userData.leftLeg as THREE.Object3D | undefined;
        const legR = entry.mesh.userData.rightLeg as THREE.Object3D | undefined;
        if (legL && legR) {
          legL.rotation.z = moving ? Math.sin(entry.walkPhase) * 0.5 : 0;
          legR.rotation.z = moving ? -Math.sin(entry.walkPhase) * 0.5 : 0;
        }
        const chronoHalo = entry.mesh.userData.chronoHalo as THREE.Object3D | undefined;
        if (chronoHalo) {
          chronoHalo.rotation.x += rawDt * ((e.rewindChannelTimer ?? 0) > 0 ? 7.5 : 1.6);
        }
      }
      for (const [uid, entry] of enemyEntries) {
        if (!activeEnemyIds.has(uid)) {
          // Keep the body on screen briefly: it topples and shrinks before it is removed.
          if (entry.shadow) dynamicGroup.remove(entry.shadow);
          entry.dying = { t: 0, dur: DEATH_DURATION };
          dyingEnemies.push(entry);
          enemyEntries.delete(uid);
        }
      }

      // Update enemies that are dying: topple forward and shrink, then dispose.
      for (let i = dyingEnemies.length - 1; i >= 0; i--) {
        const d = dyingEnemies[i];
        const dy = d.dying!;
        dy.t += rawDt;
        const p = Math.min(1, dy.t / dy.dur);
        d.mesh.rotation.x = -p * 1.1;
        d.mesh.scale.setScalar(Math.max(0.01, 1 - p * p));
        if (p >= 1) {
          dynamicGroup.remove(d.mesh);
          const bMat = d.mesh.userData.bodyMat as THREE.MeshStandardMaterial | undefined;
          if (bMat) bMat.dispose();
          dyingEnemies.splice(i, 1);
        }
      }

      // --- 4. SYNC MINES ---
      const activeMineIds = new Set<string>();
      for (const m of s.mines) {
        activeMineIds.add(m.uid);
        let mesh = mineMeshes.get(m.uid);
        if (!mesh) {
          mesh = new THREE.Mesh(
            unitCylGeo,
            getStdMat(m.color, { emissive: m.color, emissiveIntensity: 0.75, metalness: 0.5 })
          );
          mesh.scale.set(0.65, 0.2, 0.65);
          dynamicGroup.add(mesh);
          mineMeshes.set(m.uid, mesh);
        }
        const gy = getGroundY(s.map, m.x, m.y);
        mesh.position.set(simToWorldX(m.x), gy + 0.12, simToWorldZ(m.y));
      }
      for (const [uid, mesh] of mineMeshes) {
        if (!activeMineIds.has(uid)) {
          dynamicGroup.remove(mesh);
          mineMeshes.delete(uid);
        }
      }

      // --- 5. SYNC PROJECTILES ---
      const activeProjIds = new Set<string>();
      for (const p of s.projectiles) {
        activeProjIds.add(p.uid);
        let mesh = projMeshes.get(p.uid);
        if (!mesh) {
          mesh = new THREE.Mesh(
            unitSphereGeo,
            getStdMat(p.color, {
              emissive: p.color,
              emissiveIntensity: 1.35,
              roughness: 0.2,
            })
          );
          mesh.scale.setScalar(Math.max(0.24, p.radius * WORLD_SCALE * 0.8));
          dynamicGroup.add(mesh);
          projMeshes.set(p.uid, mesh);
        }
        const gy = getGroundY(s.map, p.x, p.y);
        mesh.position.set(simToWorldX(p.x), Math.max(1.2, gy + 1.5), simToWorldZ(p.y));
      }
      for (const [uid, mesh] of projMeshes) {
        if (!activeProjIds.has(uid)) {
          dynamicGroup.remove(mesh);
          projMeshes.delete(uid);
        }
      }

      // --- 6. SYNC HAZARD ZONES (Circle Patrols & Paid Debuff Strike Zones) ---
      const activeHazardIds = new Set<string>();
      for (const hz of s.hazardZones) {
        activeHazardIds.add(hz.uid);
        let entry = hazardEntries.get(hz.uid);
        const rWorld = hz.radius * WORLD_SCALE;
        const wx = simToWorldX(hz.x);
        const wz = simToWorldZ(hz.y);
        const gy = getGroundY(s.map, hz.x, hz.y);

        if (!entry) {
          const grp = new THREE.Group();
          grp.position.set(wx, gy + 0.18, wz);
          const color =
            hz.kind === 'patrol_circle'
              ? '#22D3EE'
              : hz.kind === 'slag_puddle'
              ? '#FB923C'
              : hz.kind === 'shrapnel_zone'
              ? '#EF4444'
              : hz.kind === 'radiation_cloud'
              ? '#BEF264'
              : hz.kind === 'time_haste'
              ? '#FACC15'
              : hz.kind === 'time_slow'
              ? '#22D3EE'
              : hz.kind === 'oil_spill'
              ? '#64748B'
              : hz.kind === 'barrage_balloon_zone'
              ? '#F59E0B'
              : hz.kind === 'drone_swarm_zone'
              ? '#38BDF8'
              : '#A855F7';
          const discColor =
            hz.kind === 'patrol_circle'
              ? '#06B6D4'
              : hz.kind === 'slag_puddle'
              ? '#EA580C'
              : hz.kind === 'shrapnel_zone'
              ? '#991B1B'
              : hz.kind === 'radiation_cloud'
              ? '#65A30D'
              : hz.kind === 'time_haste'
              ? '#EAB308'
              : hz.kind === 'time_slow'
              ? '#0891B2'
              : hz.kind === 'oil_spill'
              ? '#1E293B'
              : hz.kind === 'barrage_balloon_zone'
              ? '#D97706'
              : hz.kind === 'drone_swarm_zone'
              ? '#0284C7'
              : '#22C55E';

          const outerRing = new THREE.Mesh(
            unitRingGeo,
            new THREE.MeshBasicMaterial({
              color,
              transparent: true,
              opacity: 0.85,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          outerRing.scale.setScalar(rWorld);
          grp.add(outerRing);

          const innerDisc = new THREE.Mesh(
            unitDiscGeo,
            new THREE.MeshBasicMaterial({
              color: discColor,
              transparent: true,
              opacity:
                hz.kind === 'patrol_circle' || hz.kind === 'barrage_balloon_zone' || hz.kind === 'drone_swarm_zone'
                  ? 0.14
                  : hz.kind === 'slag_puddle'
                  ? 0.44
                  : 0.28,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          innerDisc.scale.setScalar(rWorld * 0.94);
          grp.add(innerDisc);

          const bubbles: THREE.Mesh[] = [];
          if (
            hz.kind === 'debuff_zone' ||
            hz.kind === 'radiation_cloud' ||
            hz.kind === 'slag_puddle' ||
            hz.kind === 'oil_spill' ||
            hz.kind === 'barrage_balloon_zone' ||
            hz.kind === 'drone_swarm_zone'
          ) {
            const count = hz.kind === 'barrage_balloon_zone' ? 4 : 6;
            for (let b = 0; b < count; b++) {
              const bColor =
                hz.kind === 'radiation_cloud'
                  ? b % 2 === 0
                    ? '#84CC16'
                    : '#BEF264'
                  : hz.kind === 'slag_puddle'
                  ? b % 2 === 0
                    ? '#F97316'
                    : '#FDE047'
                  : hz.kind === 'oil_spill'
                  ? b % 2 === 0
                    ? '#F97316'
                    : '#FACC15'
                  : hz.kind === 'barrage_balloon_zone'
                  ? '#FDE047'
                  : hz.kind === 'drone_swarm_zone'
                  ? '#22D3EE'
                  : b % 2 === 0
                  ? '#A855F7'
                  : '#4ADE80';
              const bMesh = new THREE.Mesh(
                unitSphereGeo,
                new THREE.MeshBasicMaterial({
                  color: bColor,
                  transparent: true,
                  opacity:
                    hz.kind === 'radiation_cloud'
                      ? 0.45
                      : hz.kind === 'barrage_balloon_zone' || hz.kind === 'drone_swarm_zone'
                      ? 0.9
                      : 0.72,
                })
              );
              const ang = (b / count) * Math.PI * 2;
              const radFrac =
                hz.kind === 'barrage_balloon_zone' || hz.kind === 'drone_swarm_zone'
                  ? 0.62
                  : 0.28 + (b % 3) * 0.22;
              bMesh.position.set(
                Math.cos(ang) * rWorld * radFrac,
                hz.kind === 'barrage_balloon_zone'
                  ? 7.2
                  : hz.kind === 'drone_swarm_zone'
                  ? 5.8
                  : hz.kind === 'radiation_cloud'
                  ? 1.4
                  : 0.35,
                Math.sin(ang) * rWorld * radFrac
              );
              bMesh.scale.setScalar(
                hz.kind === 'barrage_balloon_zone'
                  ? 0.95
                  : hz.kind === 'drone_swarm_zone'
                  ? 0.42
                  : hz.kind === 'radiation_cloud'
                  ? 1.1
                  : 0.35
              );
              if (hz.kind === 'oil_spill') {
                bMesh.visible = hz.damagePerSec > 0;
              }
              grp.add(bMesh);
              bubbles.push(bMesh);
            }
          }

          dynamicGroup.add(grp);
          entry = { grp, outerRing, innerDisc, bubbles, kind: hz.kind };
          hazardEntries.set(hz.uid, entry);
        }

        entry.grp.position.set(wx, gy + 0.18, wz);
        entry.outerRing.rotation.z +=
          rawDt *
          (entry.kind === 'patrol_circle' || entry.kind === 'drone_swarm_zone' ? 1.8 : -1.2);
        const pulse = 1 + Math.sin(nowSec * 4) * 0.03;
        entry.innerDisc.scale.setScalar(rWorld * 0.94 * pulse);

        if (entry.kind === 'oil_spill') {
          const ignited = hz.damagePerSec > 0;
          const ringMat = entry.outerRing.material as THREE.MeshBasicMaterial;
          const discMat = entry.innerDisc.material as THREE.MeshBasicMaterial;
          ringMat.color.set(ignited ? '#F97316' : '#64748B');
          discMat.color.set(ignited ? '#EA580C' : '#1E293B');
          discMat.opacity = ignited ? 0.48 : 0.32;
          for (let b = 0; b < entry.bubbles.length; b++) {
            const bm = entry.bubbles[b];
            bm.visible = ignited;
            if (ignited) {
              const phase = (nowSec * 3.1 + b * 0.7) % 1;
              bm.position.y = 0.25 + phase * 1.6;
              bm.scale.setScalar(0.28 + Math.sin(phase * Math.PI) * 0.34);
            }
          }
        } else if (entry.kind === 'barrage_balloon_zone') {
          for (let b = 0; b < entry.bubbles.length; b++) {
            const bm = entry.bubbles[b];
            const ang = (b / entry.bubbles.length) * Math.PI * 2 + nowSec * 0.18;
            bm.position.set(
              Math.cos(ang) * rWorld * 0.62,
              7.2 + Math.sin(nowSec * 1.8 + b) * 0.45,
              Math.sin(ang) * rWorld * 0.62
            );
            bm.scale.set(0.85, 0.55, 1.35);
            bm.rotation.y = -ang;
          }
        } else if (entry.kind === 'drone_swarm_zone') {
          for (let b = 0; b < entry.bubbles.length; b++) {
            const bm = entry.bubbles[b];
            const ang = (b / entry.bubbles.length) * Math.PI * 2 + nowSec * 2.8;
            bm.position.set(
              Math.cos(ang) * rWorld * 0.58,
              5.8 + Math.sin(nowSec * 4.5 + b) * 0.5,
              Math.sin(ang) * rWorld * 0.58
            );
            bm.scale.setScalar(0.38);
          }
        } else {
          for (let b = 0; b < entry.bubbles.length; b++) {
            const bm = entry.bubbles[b];
            const phase = (nowSec * 2.2 + b * 0.8) % 1;
            bm.position.y = 0.2 + phase * 1.4;
            bm.scale.setScalar(0.24 + Math.sin(phase * Math.PI) * 0.28);
          }
        }
      }
      for (const [uid, entry] of hazardEntries) {
        if (!activeHazardIds.has(uid)) {
          dynamicGroup.remove(entry.grp);
          (entry.outerRing.material as THREE.Material).dispose();
          (entry.innerDisc.material as THREE.Material).dispose();
          for (const bm of entry.bubbles) (bm.material as THREE.Material).dispose();
          hazardEntries.delete(uid);
        }
      }

      // --- 7. SYNC 3D VISUAL EFFECTS ---
      const activeFxIds = new Set<string>();
      for (const fx of s.effects) {
        activeFxIds.add(fx.uid);
        let entry = effectEntries.get(fx.uid);
        const tNorm = 1 - Math.max(0, fx.life / fx.maxLife);

        if (!entry) {
          const gy = getGroundY(s.map, fx.x, fx.y);
          const wx = simToWorldX(fx.x);
          const wz = simToWorldZ(fx.y);

          if (
            fx.type === 'overdrive_explosion' ||
            fx.type === 'nuclear_blast' ||
            fx.type === 'soul_nova' ||
            fx.type === 'solar_flare'
          ) {
            if (fx.type === 'overdrive_explosion' || fx.type === 'nuclear_blast') {
              camCtrl.triggerShake(fx.type === 'nuclear_blast' ? 2.2 : 1.75);
            }
            const domeColor =
              fx.type === 'nuclear_blast'
                ? '#84CC16'
                : fx.type === 'soul_nova'
                ? '#A855F7'
                : fx.type === 'solar_flare'
                ? '#FDE047'
                : '#F97316';
            const dome = new THREE.Mesh(
              unitSphereGeo,
              new THREE.MeshBasicMaterial({
                color: domeColor,
                transparent: true,
                opacity: 0.78,
                wireframe: false,
              })
            );
            dome.position.set(wx, gy + 1.0, wz);
            dynamicGroup.add(dome);
            entry = { obj: dome, kind: 'explosion', maxLife: fx.maxLife, radius: fx.radius * WORLD_SCALE };
          } else if (fx.type === 'temporal_rewind' || fx.type === 'stealth_pulse') {
            const rng = new THREE.Mesh(
              unitRingGeo,
              new THREE.MeshBasicMaterial({
                color: fx.type === 'stealth_pulse' ? fx.color : '#22D3EE',
                transparent: true,
                opacity: 0.9,
                side: THREE.DoubleSide,
              })
            );
            rng.position.set(wx, gy + 0.35, wz);
            dynamicGroup.add(rng);
            entry = { obj: rng, kind: 'ring', maxLife: fx.maxLife, radius: fx.radius * WORLD_SCALE };
          } else if (fx.type === 'naval_shell') {
            const startY = gy + (fx.zHeight ?? 20);
            const shell = new THREE.Mesh(
              unitCylGeo,
              getStdMat(fx.color || '#F59E0B', {
                emissive: '#FB923C',
                emissiveIntensity: 2.0,
              })
            );
            shell.scale.set(0.32, 1.85, 0.32);
            shell.position.set(wx, startY, wz);
            dynamicGroup.add(shell);
            entry = { obj: shell, kind: 'naval_shell', maxLife: fx.maxLife, radius: gy };
          } else if (fx.type === 'drop_pod') {
            // Slams down from orbit onto the track
            const pod = new THREE.Mesh(
              dropPodGeo,
              getStdMat('#1E293B', { emissive: '#38BDF8', emissiveIntensity: 0.85, metalness: 0.75 })
            );
            pod.position.set(wx, gy + 18, wz);
            dynamicGroup.add(pod);
            entry = { obj: pod, kind: 'drop_pod', maxLife: fx.maxLife, radius: gy };
          } else if (fx.type === 'lightning' && fx.x2 !== undefined && fx.y2 !== undefined) {
            const gx2 = getGroundY(s.map, fx.x2, fx.y2);
            const wx2 = simToWorldX(fx.x2);
            const wz2 = simToWorldZ(fx.y2);
            const pts: THREE.Vector3[] = [];
            const segments = 6;
            const startY = gy + 4.4;
            const endY = gx2 + 1.4;
            for (let k = 0; k <= segments; k++) {
              const frac = k / segments;
              const jitter = k === 0 || k === segments ? 0 : 0.9;
              pts.push(
                new THREE.Vector3(
                  wx + (wx2 - wx) * frac + (Math.random() - 0.5) * jitter,
                  startY + (endY - startY) * frac + (Math.random() - 0.5) * jitter * 0.7,
                  wz + (wz2 - wz) * frac + (Math.random() - 0.5) * jitter
                )
              );
            }
            const boltGeo = new THREE.BufferGeometry().setFromPoints(pts);
            const boltMat = new THREE.LineBasicMaterial({ color: fx.color });
            const line = new THREE.Line(boltGeo, boltMat);
            dynamicGroup.add(line);
            entry = { obj: line, kind: 'lightning', maxLife: fx.maxLife, radius: fx.radius };
          } else if (
            (fx.type === 'tracer' ||
              fx.type === 'beam' ||
              fx.type === 'grapple' ||
              fx.type === 'prism_beam' ||
              fx.type === 'rail_lance') &&
            fx.x2 !== undefined &&
            fx.y2 !== undefined
          ) {
            const gx2 = getGroundY(s.map, fx.x2, fx.y2);
            const startY = fx.type === 'rail_lance' ? gy + 26 : gy + 1.7;
            const cyl = new THREE.Mesh(
              unitCylGeo,
              getStdMat(fx.color, {
                emissive: fx.color,
                emissiveIntensity: fx.type === 'rail_lance' || fx.type === 'prism_beam' ? 2.4 : 1.8,
                transparent: true,
                opacity: 0.92,
              })
            );
            orientCylinderBetween(
              cyl,
              wx,
              startY,
              wz,
              simToWorldX(fx.x2),
              gx2 + 1.4,
              simToWorldZ(fx.y2),
              fx.type === 'rail_lance'
                ? 0.65
                : fx.type === 'prism_beam'
                ? 0.42
                : fx.type === 'beam'
                ? 0.24
                : fx.type === 'grapple'
                ? 0.12
                : 0.08
            );
            dynamicGroup.add(cyl);
            entry = { obj: cyl, kind: 'tracer', maxLife: fx.maxLife, radius: fx.radius };
          } else if (
            fx.type === 'broadside' ||
            fx.type === 'frost_bell' ||
            fx.type === 'frost_shield_burst'
          ) {
            const rng = new THREE.Mesh(
              unitRingGeo,
              new THREE.MeshBasicMaterial({
                color:
                  fx.type === 'broadside'
                    ? '#2DD4BF'
                    : fx.type === 'frost_shield_burst'
                    ? '#7DD3FC'
                    : fx.color || '#7DD3FC',
                transparent: true,
                opacity: 0.9,
                side: THREE.DoubleSide,
              })
            );
            rng.position.set(wx, gy + 0.35, wz);
            dynamicGroup.add(rng);
            entry = { obj: rng, kind: 'ring', maxLife: fx.maxLife, radius: fx.radius * WORLD_SCALE };
          } else if (
            (fx.type === 'bio_tether' || fx.type === 'serum_beam') &&
            fx.x2 !== undefined &&
            fx.y2 !== undefined
          ) {
            const gx2 = getGroundY(s.map, fx.x2, fx.y2);
            const tCol = fx.type === 'bio_tether' ? '#10B981' : '#22D3EE';
            const cyl = new THREE.Mesh(
              unitCylGeo,
              getStdMat(tCol, { emissive: tCol, emissiveIntensity: 2.0, transparent: true, opacity: 0.9 })
            );
            orientCylinderBetween(cyl, wx, gy + 1.8, wz, simToWorldX(fx.x2), gx2 + 1.5, simToWorldZ(fx.y2), 0.14);
            dynamicGroup.add(cyl);
            entry = { obj: cyl, kind: 'tracer', maxLife: fx.maxLife, radius: fx.radius };
          } else if (fx.type === 'debris') {
            const grp = new THREE.Group();
            grp.position.set(wx, gy + 0.6, wz);
            const velocities: THREE.Vector3[] = [];
            const debMat = getStdMat(fx.color, { metalness: 0.5, roughness: 0.5 });
            for (let d = 0; d < 8; d++) {
              const chunk = new THREE.Mesh(debrisBoxGeo, debMat);
              chunk.castShadow = !isSoftwareGl;
              grp.add(chunk);
              velocities.push(
                new THREE.Vector3(
                  (Math.random() - 0.5) * 14,
                  5 + Math.random() * 9,
                  (Math.random() - 0.5) * 14
                )
              );
            }
            dynamicGroup.add(grp);
            entry = { obj: grp, kind: 'debris', maxLife: fx.maxLife, radius: fx.radius, velocities };
          } else if (fx.type === 'explosion') {
            const sph = new THREE.Mesh(
              unitSphereGeo,
              new THREE.MeshBasicMaterial({
                color: fx.color,
                transparent: true,
                opacity: 0.78,
              })
            );
            sph.position.set(wx, gy + 0.9, wz);
            dynamicGroup.add(sph);
            entry = { obj: sph, kind: 'explosion', maxLife: fx.maxLife, radius: fx.radius * WORLD_SCALE };
          } else {
            const rng = new THREE.Mesh(
              unitRingGeo,
              new THREE.MeshBasicMaterial({
                color: fx.color,
                transparent: true,
                opacity: 0.85,
                side: THREE.DoubleSide,
              })
            );
            rng.position.set(wx, gy + 0.2, wz);
            dynamicGroup.add(rng);
            entry = { obj: rng, kind: 'ring', maxLife: fx.maxLife, radius: fx.radius * WORLD_SCALE };
          }
          effectEntries.set(fx.uid, entry);
        }

        if (entry.kind === 'drop_pod') {
          const baseGround = entry.radius;
          const dropFrac = Math.min(1, tNorm * 3.5);
          entry.obj.position.y = baseGround + 1.25 + (1 - dropFrac) * 18;
        } else if (entry.kind === 'naval_shell') {
          const baseGround = entry.radius;
          const fallFrac = Math.min(1, tNorm * 1.15);
          entry.obj.position.y = baseGround + 0.6 + (1 - fallFrac) * 20;
        } else if (entry.kind === 'explosion') {
          const r = Math.max(0.4, entry.radius * (0.35 + tNorm * 0.75));
          entry.obj.scale.setScalar(r);
          const mat = (entry.obj as THREE.Mesh).material as THREE.MeshBasicMaterial;
          mat.opacity = Math.max(0, (1 - tNorm) * 0.75);
        } else if (entry.kind === 'ring') {
          const r = Math.max(0.5, entry.radius * (0.25 + tNorm * 0.85));
          entry.obj.scale.setScalar(r);
          const mat = (entry.obj as THREE.Mesh).material as THREE.MeshBasicMaterial;
          mat.opacity = Math.max(0, (1 - tNorm) * 0.85);
        } else if (entry.kind === 'debris' && entry.velocities) {
          const children = entry.obj.children;
          for (let c = 0; c < children.length; c++) {
            const vel = entry.velocities[c];
            children[c].position.x += vel.x * rawDt;
            children[c].position.y = Math.max(0, children[c].position.y + vel.y * rawDt);
            children[c].position.z += vel.z * rawDt;
            vel.y -= 24 * rawDt;
            children[c].rotation.x += rawDt * 6;
            children[c].rotation.y += rawDt * 5;
          }
        }
      }
      for (const [uid, entry] of effectEntries) {
        if (!activeFxIds.has(uid)) {
          dynamicGroup.remove(entry.obj);
          if (entry.kind === 'lightning') {
            (entry.obj as THREE.Line).geometry.dispose();
            ((entry.obj as THREE.Line).material as THREE.Material).dispose();
          } else if (entry.kind === 'explosion' || entry.kind === 'ring') {
            ((entry.obj as THREE.Mesh).material as THREE.Material).dispose();
          }
          effectEntries.delete(uid);
        }
      }

      // Update tiny particle pool (shells, steam, smoke, welding sparks)
      for (let i = tinyParticles.length - 1; i >= 0; i--) {
        const tp = tinyParticles[i];
        tp.life -= rawDt;
        if (tp.life <= 0) {
          dynamicGroup.remove(tp.mesh);
          tinyParticles.splice(i, 1);
          continue;
        }
        tp.mesh.position.x += tp.vel.x * rawDt;
        tp.mesh.position.y = Math.max(0.06, tp.mesh.position.y + tp.vel.y * rawDt);
        tp.mesh.position.z += tp.vel.z * rawDt;
        tp.vel.y -= tp.gravity * rawDt;
        tp.mesh.scale.setScalar(Math.max(0.2, tp.life / tp.maxLife));
      }

      // --- 8. SELECTION, HOVER, ABILITY TARGETING & PLACEMENT GHOST ---
      const selUid = selectedUidRef.current;
      const selTower = selUid ? s.towers.find((t) => t.uid === selUid) : null;
      if (selTower) {
        const stats = s.getEffectiveTowerStats(selTower);
        const def = getTowerById(selTower.defId)!;
        const gy = getGroundY(s.map, selTower.x, selTower.y);
        const wx = simToWorldX(selTower.x);
        const wz = simToWorldZ(selTower.y);
        const isMapWide = Boolean(stats.mapWideRange || stats.range >= 999);
        const displayRngWorld = isMapWide
          ? Math.max(2.8, def.visualConfig.footprintRadius * WORLD_SCALE * 2.2)
          : Math.max(1, stats.range * WORLD_SCALE);
        selectRangeMesh.visible = true;
        selectRangeMesh.position.set(wx, gy + 0.16, wz);
        selectRangeMesh.scale.setScalar(displayRngWorld);

        selectFootMesh.visible = true;
        selectFootMesh.position.set(wx, gy + 0.18, wz);
        selectFootMesh.scale.setScalar(def.visualConfig.footprintRadius * WORLD_SCALE * 1.15);
      } else {
        selectRangeMesh.visible = false;
        selectFootMesh.visible = false;
      }

      if (!placingIdRef.current && !targetingAbilityRef.current && hoveredTowerUid && hoveredTowerUid !== selUid) {
        const ht = s.towers.find((t) => t.uid === hoveredTowerUid);
        if (ht) {
          const def = getTowerById(ht.defId)!;
          const gy = getGroundY(s.map, ht.x, ht.y);
          hoverRingMesh.visible = true;
          hoverRingMesh.position.set(simToWorldX(ht.x), gy + 0.17, simToWorldZ(ht.y));
          hoverRingMesh.scale.setScalar(def.visualConfig.footprintRadius * WORLD_SCALE * 1.1);
        } else {
          hoverRingMesh.visible = false;
        }
      } else {
        hoverRingMesh.visible = false;
      }

      // Targeted Hangar Ability Reticle
      const activeTargetReq = targetingAbilityRef.current;
      if (activeTargetReq && pointerInside) {
        const wx = simToWorldX(hoveredSimPt.x);
        const wz = simToWorldZ(hoveredSimPt.y);
        const gy = getGroundY(s.map, hoveredSimPt.x, hoveredSimPt.y);
        const rW = (activeTargetReq.ability.radius ?? 105) * WORLD_SCALE;
        abilityReticleMesh.visible = true;
        abilityReticleMesh.position.set(wx, gy + 0.25, wz);
        abilityReticleMesh.scale.setScalar(rW);
        abilityReticleMat.color.set(
          activeTargetReq.ability.effectType === 'hangar_debuff_zone' ? '#A855F7' : '#22D3EE'
        );
        const costTag = activeTargetReq.ability.cashCost
          ? ` [$${activeTargetReq.ability.cashCost.toLocaleString()}]`
          : ' [FREE]';
        setPlacementTooltip({
          x: pointerScreen.x,
          y: pointerScreen.y,
          text: `CLICK TO DEPLOY: ${activeTargetReq.ability.name}${costTag}`,
          valid: true,
        });
      } else {
        abilityReticleMesh.visible = false;
      }

      const placingId = placingIdRef.current;
      const pendingTouch = pendingTouchRef.current;
      updateGhostForTower(placingId);

      const previewPt = pendingTouch
        ? { x: pendingTouch.simX, y: pendingTouch.simY }
        : pointerInside
        ? hoveredSimPt
        : null;

      if (!activeTargetReq && placingId && previewPt) {
        const def = getTowerById(placingId);
        if (def) {
          const check = checkTowerPlacement(
            previewPt.x,
            previewPt.y,
            def,
            s.map,
            s.towers,
            s.cash
          );
          const wx = simToWorldX(previewPt.x);
          const wz = simToWorldZ(previewPt.y);
          const gy = getGroundY(s.map, previewPt.x, previewPt.y);
          const wy =
            def.terrainType === 'Air'
              ? def.id === 'valkyrie_super_gunship'
                ? 10.5
                : AIR_BASE_HEIGHT
              : gy;

          ghostContainer.visible = true;
          ghostContainer.position.set(wx, wy, wz);
          const tint = check.valid ? '#10B981' : '#EF4444';
          ghostRangeMat.color.set(tint);
          ghostSphereMat.color.set(tint);

          const isBaseMapWide = Boolean(def.baseStats.mapWideRange || def.baseStats.range >= 999);
          const baseRng = isBaseMapWide
            ? Math.max(2.8, def.visualConfig.footprintRadius * WORLD_SCALE * 2.2)
            : def.baseStats.range * (check.terrain === 'Cliff' ? 1.15 : 1) * WORLD_SCALE;
          ghostRangeMesh.position.set(0, gy - wy + 0.2, 0);
          ghostRangeMesh.scale.setScalar(Math.max(1, baseRng));
          ghostSphere.scale.setScalar(Math.max(1, baseRng));

          if (ghostModel) {
            ghostModel.traverse((c) => {
              if (c instanceof THREE.Mesh) {
                const ghostTintMat = getStdMat(tint, {
                  emissive: tint,
                  emissiveIntensity: 0.45,
                  transparent: true,
                  opacity: 0.58,
                });
                c.material = ghostTintMat;
              }
            });
          }

          if (!pendingTouch) {
            setPlacementTooltip({
              x: pointerScreen.x,
              y: pointerScreen.y,
              text: check.valid
                ? `${def.name} · $${def.placementCost}${check.terrain === 'Cliff' ? ' (Cliff +15% RNG)' : ''}`
                : check.reason || 'Invalid Terrain',
              valid: check.valid,
            });
          } else {
            setPlacementTooltip(null);
          }
        }
      } else if (!activeTargetReq) {
        ghostContainer.visible = false;
        setPlacementTooltip(null);
      } else {
        ghostContainer.visible = false;
      }
    };

    const projectOverlayIndicators = () => {
      const s = simRef.current;
      const w = renderer.domElement.clientWidth;
      const h = renderer.domElement.clientHeight;
      if (w <= 0 || h <= 0) return;

      const bars: ProjectedBar[] = [];

      // Towers (HP bars + Frostpunk Chill/Morale/Engineer/Lockout status badges)
      for (const t of s.towers) {
        let statusTag: string | undefined;
        let statusColor: string | undefined;
        if (t.disabledLockTimer > 0) {
          const secs = Math.ceil(t.disabledLockTimer);
          const mins = Math.floor(secs / 60);
          const rem = secs % 60;
          statusTag = `LOCKED: ${mins}:${rem.toString().padStart(2, '0')}`;
          statusColor = '#FB7185';
        } else if ((t.timeBubbleTimer ?? 0) > 0) {
          statusTag = `STASIS ${Math.ceil(t.timeBubbleTimer!)}s`;
          statusColor = '#22D3EE';
        } else if ((t.dreadCurseTimer ?? 0) > 0) {
          statusTag = `CURSED -35%`;
          statusColor = '#E879F9';
        } else if ((t.radiationTimer ?? 0) > 0) {
          statusTag = 'RADIATED';
          statusColor = '#BEF264';
        } else if (t.engineerBoostTimer > 0) {
          statusTag = `ENG 4X ${Math.ceil(t.engineerBoostTimer)}s`;
          statusColor = '#FBBF24';
        } else if (t.permanentlyFrozen) {
          statusTag = 'FROZEN SOLID';
          statusColor = '#38BDF8';
        } else if (t.chillLevel >= 100) {
          statusTag = 'FROZEN';
          statusColor = '#7DD3FC';
        } else if (t.chillLevel >= 40) {
          statusTag = 'CHILLED -30%';
          statusColor = '#38BDF8';
        } else if (t.lowMoraleTimer > 0) {
          statusTag = 'MORALE -25%';
          statusColor = '#F87171';
        } else if (t.defId === 'soul_harbinger') {
          statusTag = `SOULS ${t.souls ?? 0}`;
          statusColor = '#E879F9';
        }

        if (t.hp < t.maxHp || t.shield > 0 || t.rebuildTimer > 0 || statusTag) {
          const gy = getGroundY(s.map, t.x, t.y);
          const def = getTowerById(t.defId)!;
          const yOff = (def.terrainType === 'Air' ? AIR_BASE_HEIGHT : gy) + 3.6;
          _projVec.set(simToWorldX(t.x), yOff, simToWorldZ(t.y));
          _projVec.project(camera);
          if (_projVec.z < 1) {
            const sx = (_projVec.x * 0.5 + 0.5) * w;
            const sy = (-_projVec.y * 0.5 + 0.5) * h;
            bars.push({
              uid: t.uid,
              x: sx,
              y: sy,
              pct: t.rebuildTimer > 0 ? 0 : Math.max(0, t.hp / t.maxHp),
              shieldPct: t.maxShield > 0 ? Math.min(1, t.shield / t.maxShield) : 0,
              color: t.rebuildTimer > 0 ? '#38BDF8' : t.hp / t.maxHp > 0.45 ? '#10B981' : '#EF4444',
              width: 44,
              label: t.rebuildTimer > 0 ? `${Math.ceil(t.rebuildTimer)}s` : undefined,
              statusTag,
              statusColor,
            });
          }
        }
      }

      // Enemies (Bosses always, others when damaged)
      for (const e of s.enemies) {
        const isBoss = e.traits.includes('Boss');
        if (!isBoss && e.hp >= e.maxHp) continue;
        const gy = getGroundY(s.map, e.x, e.y);
        const yOff = (e.traits.includes('Flying') ? 7.2 : gy) + Math.max(2.6, e.radius * 0.2);
        _projVec.set(simToWorldX(e.x), yOff, simToWorldZ(e.y));
        _projVec.project(camera);
        if (_projVec.z < 1) {
          const sx = (_projVec.x * 0.5 + 0.5) * w;
          const sy = (-_projVec.y * 0.5 + 0.5) * h;
          bars.push({
            uid: e.uid,
            x: sx,
            y: sy,
            pct: Math.max(0, e.hp / e.maxHp),
            color: e.freezeTimer > 0 ? '#38BDF8' : isBoss ? '#F43F5E' : '#EF4444',
            width: isBoss ? 68 : 36,
          });
        }
      }

      // Allied Units HP bars + Hold the Line tag
      for (const u of s.units) {
        const showHold = Boolean(u.isHoldingLine);
        const isBigAir = u.unitRole === 'ac130' || u.unitRole === 'vtol';
        if (!u.isTrain && !u.isMech && !u.isAutomaton && !u.isDropship && !isBigAir && u.hp >= u.maxHp && !showHold) continue;
        const gy = getGroundY(s.map, u.x, u.y);
        const yOff =
          (u.flightAltitude !== undefined
            ? u.flightAltitude
            : u.isDropship
            ? 8.2
            : u.isFlying || u.unitLayer === 'air'
            ? 7.6
            : gy) + 2.9;
        _projVec.set(simToWorldX(u.x), yOff, simToWorldZ(u.y));
        _projVec.project(camera);
        if (_projVec.z < 1) {
          const sx = (_projVec.x * 0.5 + 0.5) * w;
          const sy = (-_projVec.y * 0.5 + 0.5) * h;
          bars.push({
            uid: u.uid,
            x: sx,
            y: sy,
            pct: Math.max(0, u.hp / u.maxHp),
            color: u.isDropship || isBigAir ? '#F59E0B' : '#38BDF8',
            width: u.isTrain || u.isDropship || isBigAir ? 52 : 34,
            statusTag: showHold ? 'HOLD' : undefined,
            statusColor: showHold ? '#FBBF24' : undefined,
          });
        }
      }

      setOverlayBars(bars);

      const floats: ProjectedFloatText[] = [];
      for (const ft of s.floatingTexts) {
        const gy = getGroundY(s.map, ft.x, ft.y);
        _projVec.set(simToWorldX(ft.x), gy + 2.6 + (1 - ft.life / ft.maxLife) * 2.2, simToWorldZ(ft.y));
        _projVec.project(camera);
        if (_projVec.z < 1) {
          floats.push({
            uid: ft.uid,
            x: (_projVec.x * 0.5 + 0.5) * w,
            y: (-_projVec.y * 0.5 + 0.5) * h,
            text: ft.text,
            color: ft.color,
            opacity: Math.max(0, Math.min(1, ft.life / ft.maxLife)),
          });
        }
      }
      setOverlayTexts(floats);
    };

    const tick = (nowMs: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(tick);

      if (contextLost) return;
      if (gl2 && fence) {
        const res = gl2.clientWaitSync(fence, 0, 0);
        if (res === gl2.TIMEOUT_EXPIRED) return;
        gl2.deleteSync(fence);
        fence = null;
      }

      const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - lastTime) / 1000));
      lastTime = nowMs;

      const s = simRef.current;
      s.update(rawDt);
      camCtrl.update(rawDt, camera);
      syncEntitiesAndAnimate(rawDt, nowMs / 1000);

      renderer.render(scene, camera);

      if (gl2) {
        fence = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl2.flush();
      }

      barAcc += rawDt;
      if (barAcc >= 0.04) {
        barAcc = 0;
        projectOverlayIndicators();
      }

      hudAcc += rawDt;
      if (hudAcc >= 0.08) {
        hudAcc = 0;
        const nextHud = s.getHUDState();
        callbacksRef.current.onHudUpdate(nextHud);
        callbacksRef.current.onMatchEndCheck(nextHud);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      camCtrl.dispose();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('click', onClick);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      if (gl2 && fence) gl2.deleteSync(fence);

      for (const g of terrain.disposables.geometries) g.dispose();
      for (const tx of terrain.disposables.textures) tx.dispose();
      for (const m of terrain.disposables.materials) m.dispose();
      for (const [, entry] of enemyEntries) {
        const bMat = entry.mesh.userData.bodyMat as THREE.MeshStandardMaterial | undefined;
        if (bMat) bMat.dispose();
      }
      warmthRingGeo.dispose();
      warmthRingMat.dispose();
      iceCrystalGeo.dispose();
      chilledMat.dispose();
      frozenMat.dispose();
      timeBubbleGeo.dispose();
      timeBubbleMat.dispose();
      soulOrbGeo.dispose();
      soulOrbMat.dispose();
      lanternPostGeo.dispose();
      lanternBulbGeo.dispose();
      lanternRingGeo.dispose();
      for (const lv of lanternVisuals) {
        lv.bulbMat.dispose();
        lv.radiusRingMat.dispose();
      }
      nukeOuterMat.dispose();
      nukeInnerMat.dispose();
      nukeFillDisc.geometry.dispose();
      bossTelegraphFillGeo.dispose();
      for (const btv of bossTelegraphPool) {
        btv.outerMat.dispose();
        btv.fillMat.dispose();
      }
      shellGeo.dispose();
      puffGeo.dispose();
      sparkGeo.dispose();
      shellMat.dispose();
      steamMat.dispose();
      smokeMat.dispose();
      sparkMat.dispose();
      ringGeo.dispose();
      selectRangeMat.dispose();
      selectFootGeo.dispose();
      (selectFootMesh.material as THREE.Material).dispose();
      (hoverRingMesh.material as THREE.Material).dispose();
      abilityReticleMat.dispose();
      ghostRangeMat.dispose();
      ghostSphereMat.dispose();
      ghostSphere.geometry.dispose();
      shadowCircleGeo.dispose();
      shadowMat.dispose();
      unitCylGeo.dispose();
      unitSphereGeo.dispose();
      unitRingGeo.dispose();
      unitDiscGeo.dispose();
      debrisBoxGeo.dispose();
      dropPodGeo.dispose();
      arkBaseGeo.dispose();
      arkDomeGeo.dispose();
      for (const av of arkVisuals) av.domeMat.dispose();
      for (const cv of cutTrainVisuals) cv.glowMat.dispose();
      frostShieldBubbleGeo.dispose();
      frostShieldBubbleMat.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, [sim]);

  return (
    <div className="relative flex-1 min-h-0 w-full h-full overflow-hidden bg-[#080D14]">
      <div
        ref={mountRef}
        className={`w-full h-full touch-none ${
          placingTowerId || targetingAbility || linkingArcTowerUid ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
        }`}
      />

      {/* World-Projected 3D Health Bars, Status Badges & Damage Numbers (No backdrop-blur over WebGL) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {overlayBars.map((b) => (
          <div
            key={b.uid}
            style={{
              transform: `translate(${b.x - b.width / 2}px, ${b.y}px)`,
              width: b.width,
            }}
            className="absolute top-0 left-0 flex flex-col items-center gap-0.5"
          >
            {b.statusTag && (
              <div
                style={{ color: b.statusColor || '#FACC15' }}
                className="text-[9px] font-mono font-bold bg-slate-950/90 border border-slate-700 px-1 rounded whitespace-nowrap"
              >
                {b.statusTag}
              </div>
            )}
            {b.label ? (
              <div className="text-[10px] font-mono font-bold text-sky-300 text-center bg-slate-950/90 px-1 rounded w-full">
                {b.label}
              </div>
            ) : b.pct < 1 || (b.shieldPct && b.shieldPct > 0) ? (
              <div className="w-full h-1.5 bg-slate-950 border border-slate-800 rounded-xs overflow-hidden flex flex-col">
                <div
                  style={{ width: `${b.pct * 100}%`, backgroundColor: b.color }}
                  className="h-full"
                />
                {b.shieldPct && b.shieldPct > 0 ? (
                  <div
                    style={{ width: `${b.shieldPct * 100}%` }}
                    className="h-0.5 bg-sky-400"
                  />
                ) : null}
              </div>
            ) : null}
          </div>
        ))}

        {overlayTexts.map((ft) => (
          <div
            key={ft.uid}
            style={{
              transform: `translate(${ft.x}px, ${ft.y}px) translateX(-50%)`,
              color: ft.color,
              opacity: ft.opacity,
            }}
            className="absolute top-0 left-0 text-xs font-mono font-bold whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
          >
            {ft.text}
          </div>
        ))}

        {placementTooltip && (() => {
          const boxW = mountRef.current?.clientWidth ?? 1280;
          const boxH = mountRef.current?.clientHeight ?? 720;
          const clampedX = Math.max(12, Math.min(boxW - 260, placementTooltip.x + 14));
          const clampedY = Math.max(56, Math.min(boxH - 48, placementTooltip.y - 18));
          return (
            <div
              style={{
                transform: `translate(${clampedX}px, ${clampedY}px)`,
              }}
              className={`absolute top-0 left-0 px-2.5 py-1 rounded text-xs font-mono font-semibold border whitespace-nowrap max-w-[248px] truncate ${
                placementTooltip.valid
                  ? 'bg-[#0F1724] border-emerald-500 text-emerald-300'
                  : 'bg-[#1A0D12] border-rose-500 text-rose-300'
              }`}
            >
              {placementTooltip.text}
            </div>
          );
        })()}
      </div>

      {/* Mobile Touch Confirm / Cancel Placement Floating Controls */}
      {pendingTouchPlace && placingTowerId && (
        <div
          style={{
            left: Math.max(80, Math.min(window.innerWidth - 80, pendingTouchPlace.screenX)),
            top: Math.max(70, pendingTouchPlace.screenY - 56),
          }}
          className="absolute -translate-x-1/2 z-30 flex items-center gap-2 bg-[#0F1724] border border-slate-700 rounded-md px-2 py-1.5 shadow-xl"
        >
          <button
            type="button"
            disabled={!pendingTouchPlace.valid}
            onClick={() => {
              if (pendingTouchPlace.valid) {
                onPlaceTower(pendingTouchPlace.simX, pendingTouchPlace.simY, false);
                setPendingTouchPlace(null);
              }
            }}
            className={`px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider ${
              pendingTouchPlace.valid
                ? 'bg-emerald-600 text-white active:bg-emerald-500'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            ✓ {pendingTouchPlace.valid ? 'Deploy' : pendingTouchPlace.reason || 'Blocked'}
          </button>
          <button
            type="button"
            onClick={() => {
              setPendingTouchPlace(null);
              onCancelAction();
            }}
            className="px-2.5 py-1.5 rounded bg-rose-900/90 text-rose-200 text-xs font-bold"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
};
