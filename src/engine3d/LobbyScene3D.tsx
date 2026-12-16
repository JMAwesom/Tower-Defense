import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getTowerById } from '../data/towers';
import { GameRealm, GraphicsQuality } from '../types/game';
import { getStdMat } from './coords';
import { buildTowerMesh3D } from './models3d';

interface LobbyScene3DProps {
  realm: GameRealm;
  loadout: string[];
  armoryFocusTowerId?: string | null;
  tab?: LobbyTabName;
  graphicsQuality?: GraphicsQuality;
  onClickLoadoutSlot?: (slotIndex: number) => void;
}

type LobbyTabName = 'deploy' | 'events' | 'loadout' | 'armory' | 'research' | 'audio' | 'settings';

// Camera framing for each lobby tab. The camera eases toward these each frame.
const TAB_FRAMING: Record<LobbyTabName, { pos: THREE.Vector3; look: THREE.Vector3 }> = {
  deploy: { pos: new THREE.Vector3(0, 7.2, 14.2), look: new THREE.Vector3(0, 1.5, -2.2) },
  events: { pos: new THREE.Vector3(0, 8.6, 15.2), look: new THREE.Vector3(0, 1.4, -3.5) },
  loadout: { pos: new THREE.Vector3(0, 5.2, 10.6), look: new THREE.Vector3(0, 1.6, -1.6) },
  armory: { pos: new THREE.Vector3(-1.2, 3.4, 5.6), look: new THREE.Vector3(-0.9, 1.35, -0.4) },
  research: { pos: new THREE.Vector3(-1.5, 4.2, 7.0), look: new THREE.Vector3(-0.6, 1.5, -1.0) },
  audio: { pos: new THREE.Vector3(2.8, 6.2, 13.4), look: new THREE.Vector3(0, 1.5, -2.4) },
  settings: { pos: new THREE.Vector3(0, 8.2, 12.6), look: new THREE.Vector3(0, 1.4, -2.4) },
};

// Scratch colors for zero-allocation theme transitions
const _targetHoloColor = new THREE.Color('#38BDF8');
const _targetMapColor = new THREE.Color('#38BDF8');
const _targetLightColor = new THREE.Color('#38BDF8');
const _curHoloColor = new THREE.Color('#38BDF8');
const _curMapColor = new THREE.Color('#38BDF8');
const _curLightColor = new THREE.Color('#38BDF8');

const COLOR_STD_CYAN = new THREE.Color('#38BDF8');
const COLOR_FROST_AMBER = new THREE.Color('#F59E0B');
const COLOR_FROST_ICE = new THREE.Color('#7DD3FC');
const COLOR_EVENT_CRIMSON = new THREE.Color('#F43F5E');

export const LobbyScene3D: React.FC<LobbyScene3DProps> = ({
  realm,
  loadout,
  armoryFocusTowerId = null,
  tab = 'deploy',
  graphicsQuality = 'high',
  onClickLoadoutSlot,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const realmRef = useRef<GameRealm>(realm);
  realmRef.current = realm;
  const loadoutRef = useRef<string[]>(loadout);
  loadoutRef.current = loadout;
  const focusRef = useRef<string | null>(armoryFocusTowerId);
  focusRef.current = armoryFocusTowerId;
  const tabRef = useRef<LobbyTabName>(tab);
  tabRef.current = tab;
  const onClickPadRef = useRef(onClickLoadoutSlot);
  onClickPadRef.current = onClickLoadoutSlot;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: graphicsQuality !== 'mobile',
      powerPreference: 'high-performance',
    });
    const dprCap = graphicsQuality === 'high' ? 2 : graphicsQuality === 'balanced' ? 1.5 : 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    renderer.shadowMap.enabled = graphicsQuality !== 'mobile';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bunkerBackdrop = new THREE.Color('#070b12');
    scene.background = bunkerBackdrop;
    scene.fog = new THREE.FogExp2(0x070b12, 0.032);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 1280) / Math.max(1, container.clientHeight || 720),
      0.2,
      140
    );
    camera.position.set(0, 7.2, 14.2);
    camera.lookAt(0, 1.5, -2.2);

    const localGeos: THREE.BufferGeometry[] = [];
    const localMats: THREE.Material[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      localGeos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      localMats.push(m);
      return m;
    };

    // --- BUNKER LIGHTING ---
    const hemi = new THREE.HemisphereLight('#94a3b8', '#05070c', 0.52);
    scene.add(hemi);

    const dirLight = new THREE.DirectionalLight('#dbeafe', 0.95);
    dirLight.position.set(8, 16, 10);
    dirLight.castShadow = graphicsQuality !== 'mobile';
    dirLight.shadow.mapSize.set(1024, 1024);
    scene.add(dirLight);

    // Overhead Command Spotlight focused cleanly on the War Table & flanking Commanders
    const commandSpot = new THREE.SpotLight('#e2e8f0', 42, 34, Math.PI / 4.2, 0.55, 1.2);
    commandSpot.position.set(0, 11.5, -3.5);
    commandSpot.target.position.set(0, 1.1, -5.2);
    if (graphicsQuality !== 'mobile') {
      commandSpot.castShadow = true;
      commandSpot.shadow.mapSize.set(1024, 1024);
    }
    scene.add(commandSpot);
    scene.add(commandSpot.target);

    // Upward Hologram Table Glow Light (tints dynamically with active realm / events tab)
    const tableGlowLight = new THREE.PointLight('#38BDF8', 4.6, 12, 1.6);
    tableGlowLight.position.set(0, 2.0, -5.2);
    scene.add(tableGlowLight);

    // --- COMMAND BUNKER / WAR ROOM ENVIRONMENT ---
    const warRoomGroup = new THREE.Group();
    scene.add(warRoomGroup);

    // Armored steel deck floor
    const bunkerFloor = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(28, 30, 0.6, 36)),
      getStdMat('#0b111c', { roughness: 0.82, metalness: 0.35 })
    );
    bunkerFloor.position.y = -0.3;
    bunkerFloor.receiveShadow = true;
    warRoomGroup.add(bunkerFloor);

    // Octagonal command dais under War Table & Commanders
    const commandDais = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(6.8, 7.35, 0.24, 8)),
      getStdMat('#131d2d', { roughness: 0.6, metalness: 0.55 })
    );
    commandDais.position.set(0, 0.12, -5.2);
    commandDais.receiveShadow = true;
    warRoomGroup.add(commandDais);

    // Dynamic accent materials for tabletop & bunker trim
    const holoGridMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        wireframe: true,
        transparent: true,
        opacity: 0.32,
      })
    );
    const holoLineMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        emissive: '#38BDF8',
        emissiveIntensity: 1.45,
        transparent: true,
        opacity: 0.85,
        roughness: 0.2,
      })
    );
    const holoRingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        emissive: '#38BDF8',
        emissiveIntensity: 1.65,
        transparent: true,
        opacity: 0.82,
        roughness: 0.18,
      })
    );

    // Recessed bunker bulkhead ribs & wall pillars in deep backdrop
    const bulkheadMat = getStdMat('#111827', { roughness: 0.72, metalness: 0.62 });
    const ribMat = getStdMat('#1e293b', { roughness: 0.55, metalness: 0.7 });
    const wallRadius = 15.5;
    for (let i = -3; i <= 3; i++) {
      const ang = i * 0.24;
      const px = Math.sin(ang) * wallRadius;
      const pz = -3.0 - Math.cos(ang) * wallRadius * 0.82;
      const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 9.5, 1.4)), bulkheadMat);
      pillar.position.set(px, 4.75, pz);
      pillar.rotation.y = -ang;
      warRoomGroup.add(pillar);

      const brace = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 7.5, 0.35)), ribMat);
      brace.position.set(px * 0.96, 4.1, pz + 0.55);
      brace.rotation.y = -ang;
      warRoomGroup.add(brace);

      const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 4.2, 0.14)), holoRingMat);
      strip.position.set(px * 0.94, 4.0, pz + 0.75);
      strip.rotation.y = -ang;
      warRoomGroup.add(strip);
    }

    // Overhead steel gantry beam framing the Command War Room
    const gantry = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(18, 0.7, 1.4)), bulkheadMat);
    gantry.position.set(0, 9.4, -7.2);
    warRoomGroup.add(gantry);

    // --- TACTICAL 3D WAR TABLE ---
    const warTableGroup = new THREE.Group();
    warTableGroup.position.set(0, 0.24, -5.2);
    warRoomGroup.add(warTableGroup);

    const gunmetalMat = getStdMat('#1e293b', { roughness: 0.42, metalness: 0.72 });
    const darkSteelMat = getStdMat('#0f172a', { roughness: 0.55, metalness: 0.68 });
    const brassTrimMat = getStdMat('#b45309', { roughness: 0.35, metalness: 0.8 });

    // Heavy pedestal + flared base
    const tablePedestal = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.5, 0.72, 2.0)), darkSteelMat);
    tablePedestal.position.y = 0.36;
    tablePedestal.castShadow = true;
    tablePedestal.receiveShadow = true;
    warTableGroup.add(tablePedestal);

    // Chamfered armored tabletop rim
    const tableSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.9, 0.26, 3.05)), gunmetalMat);
    tableSlab.position.y = 0.85;
    tableSlab.castShadow = true;
    tableSlab.receiveShadow = true;
    warTableGroup.add(tableSlab);

    // Corner chamfer bumpers + recessed dark glass map tray
    const mapTray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.35, 0.08, 2.52)), darkSteelMat);
    mapTray.position.y = 0.98;
    warTableGroup.add(mapTray);

    const rimTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.55, 0.06, 2.72)), holoRingMat);
    rimTrim.position.y = 0.96;
    warTableGroup.add(rimTrim);

    // Holographic Map & Route Grid projecting upward from the table
    const holoMapGroup = new THREE.Group();
    holoMapGroup.position.set(0, 1.1, 0);
    warTableGroup.add(holoMapGroup);

    const holoGrid = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.1, 2.3, 14, 8)), holoGridMat);
    holoGrid.rotation.x = -Math.PI / 2;
    holoMapGroup.add(holoGrid);

    // Stylized holographic cliff plateaus & strategic structures
    const plateauConfigs: [number, number, number, number, number, number][] = [
      [-1.35, 0.18, -0.55, 0.75, 0.36, 0.65],
      [0.25, 0.22, -0.62, 0.65, 0.44, 0.55],
      [1.35, 0.16, 0.55, 0.7, 0.32, 0.6],
      [-0.65, 0.14, 0.62, 0.55, 0.28, 0.5],
    ];
    for (const [hx, hy, hz, w, h, d] of plateauConfigs) {
      const blk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), holoLineMat);
      blk.position.set(hx, hy, hz);
      holoMapGroup.add(blk);
    }

    // Glowing holographic tactical lane / route segments across the tabletop
    const routePts = [
      new THREE.Vector3(-1.85, 0.12, 0.65),
      new THREE.Vector3(-0.95, 0.12, 0.05),
      new THREE.Vector3(-0.25, 0.12, -0.2),
      new THREE.Vector3(0.75, 0.12, 0.35),
      new THREE.Vector3(1.75, 0.12, -0.35),
    ];
    const routeCurve = new THREE.CatmullRomCurve3(routePts);
    const routeTube = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(routeCurve, 28, 0.055, 6, false)),
      holoRingMat
    );
    holoMapGroup.add(routeTube);

    // Central rotating tactical hologram objective beacon & scan ring
    const holoCore = new THREE.Group();
    holoCore.position.set(0, 0.55, 0);
    const holoDiamond = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.28, 0)), holoRingMat);
    const holoScanRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.95, 0.03, 6, 32)), holoRingMat);
    holoScanRing.rotation.x = Math.PI / 2;
    holoCore.add(holoDiamond, holoScanRing);
    holoMapGroup.add(holoCore);

    // --- GROUNDED ARTICULATED 3D COMMANDER (LEFT) & FROSTPUNK CAPTAIN (RIGHT) ---
    interface CharacterRig {
      root: THREE.Group;
      torso: THREE.Group;
      head: THREE.Group;
      armL: THREE.Group;
      armR: THREE.Group;
    }

    const buildCommanderCharacter = (variant: 'gda_commander' | 'frost_captain'): CharacterRig => {
      const charRoot = new THREE.Group();
      const isGda = variant === 'gda_commander';
      const coatMat = getStdMat(isGda ? '#1e3a5f' : '#4a2c18', { roughness: 0.62, metalness: 0.28 });
      const armorMat = getStdMat(isGda ? '#334155' : '#292524', { roughness: 0.48, metalness: 0.58 });
      const trimMat = isGda ? getStdMat('#38bdf8', { emissive: '#0ea5e9', emissiveIntensity: 0.9 }) : brassTrimMat;
      const visorMat = getStdMat(isGda ? '#38bdf8' : '#fbbf24', {
        emissive: isGda ? '#38bdf8' : '#f59e0b',
        emissiveIntensity: 1.35,
      });
      const skinMat = getStdMat('#dcb496', { roughness: 0.72, metalness: 0.05 });
      const bootMat = getStdMat('#0f172a', { roughness: 0.85, metalness: 0.25 });
      const furMat = getStdMat('#e2e8f0', { roughness: 0.92, metalness: 0.02 });

      // Grounded legs + dark armored boots resting squarely on dais y=0
      for (const lz of [-0.26, 0.26]) {
        const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.88, 0.36)), armorMat);
        leg.position.set(0, 0.44, lz);
        leg.castShadow = true;
        charRoot.add(leg);
        const boot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.2, 0.4)), bootMat);
        boot.position.set(0.03, 0.1, lz);
        boot.castShadow = true;
        charRoot.add(boot);
      }

      // Articulated torso pivot
      const torso = new THREE.Group();
      torso.position.set(0, 0.88, 0);
      charRoot.add(torso);

      const chest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.92, 0.92)), coatMat);
      chest.position.set(0, 0.46, 0);
      chest.castShadow = true;
      torso.add(chest);

      // Tactical chest harness / Greatcoat sash
      const harness = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.64, 0.64, 0.76)), armorMat);
      harness.position.set(0.02, 0.5, 0);
      torso.add(harness);

      // Shoulder pads / Fur collar
      if (isGda) {
        for (const sz of [-0.62, 0.62]) {
          const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.24, 0.32)), armorMat);
          pad.position.set(0, 0.82, sz);
          torso.add(pad);
        }
        // Shoulder comms antenna
        const ant = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.035, 0.65, 6)), trimMat);
        ant.position.set(-0.22, 1.15, -0.58);
        torso.add(ant);
      } else {
        const furCollar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.72, 0.24, 1.04)), furMat);
        furCollar.position.set(0, 0.86, 0);
        torso.add(furCollar);
        for (const sz of [-0.56, 0.56]) {
          const epaulet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.12, 0.28)), brassTrimMat);
          epaulet.position.set(0, 0.96, sz);
          torso.add(epaulet);
        }
      }

      // Cape / trenchcoat tail behind torso
      const cape = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 1.15, 0.88)), coatMat);
      cape.position.set(-0.34, 0.25, 0);
      cape.rotation.z = 0.12;
      torso.add(cape);

      // Head + Cap/Helmet + Visor
      const head = new THREE.Group();
      head.position.set(0, 0.95, 0);
      torso.add(head);

      const skull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.58, 0.56)), skinMat);
      skull.position.y = 0.29;
      skull.castShadow = true;
      head.add(skull);

      const visor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.14, 0.48)), visorMat);
      visor.position.set(0.26, 0.32, 0);
      head.add(visor);

      if (isGda) {
        // Tactical GDA Beret / Commander Headset Cap
        const beret = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.64, 0.22, 0.64)), armorMat);
        beret.position.set(-0.02, 0.62, 0);
        beret.rotation.z = -0.08;
        head.add(beret);
        const crest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.14, 0.14)), trimMat);
        crest.position.set(0.32, 0.62, 0.12);
        head.add(crest);
      } else {
        // Victorian Frostpunk Officer Peaked Cap with Brass Badge
        const capCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.24, 0.68)), coatMat);
        capCrown.position.set(-0.02, 0.64, 0);
        head.add(capCrown);
        const capPeak = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.08, 0.62)), bootMat);
        capPeak.position.set(0.28, 0.52, 0);
        head.add(capPeak);
        const badge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.14, 0.16)), brassTrimMat);
        badge.position.set(0.33, 0.64, 0);
        head.add(badge);
      }

      // Left & Right Arms
      const armL = new THREE.Group();
      armL.position.set(0, 0.78, -0.62);
      const meshL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.78, 0.32)), coatMat);
      meshL.position.y = -0.34;
      meshL.castShadow = true;
      armL.add(meshL);
      torso.add(armL);

      const armR = new THREE.Group();
      armR.position.set(0, 0.78, 0.62);
      const meshR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.78, 0.32)), coatMat);
      meshR.position.y = -0.34;
      meshR.castShadow = true;
      armR.add(meshR);
      if (!isGda) {
        // Officer brass-hilted baton / saber in hand
        const baton = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.68, 6)), brassTrimMat);
        baton.position.set(0.25, -0.68, 0);
        baton.rotation.z = Math.PI / 2.2;
        armR.add(baton);
      }
      torso.add(armR);

      return { root: charRoot, torso, head, armL, armR };
    };

    const gdaCommander = buildCommanderCharacter('gda_commander');
    gdaCommander.root.position.set(-2.95, 0.24, -5.2);
    gdaCommander.root.rotation.y = 0.08;
    gdaCommander.root.scale.setScalar(1.22);
    warRoomGroup.add(gdaCommander.root);

    const frostCaptain = buildCommanderCharacter('frost_captain');
    frostCaptain.root.position.set(2.95, 0.24, -5.2);
    frostCaptain.root.rotation.y = Math.PI - 0.08;
    frostCaptain.root.scale.setScalar(1.22);
    warRoomGroup.add(frostCaptain.root);

    // --- 6 LOADOUT SHOWCASE PADS ---
    const padGroup = new THREE.Group();
    scene.add(padGroup);
    const padHitMeshes: THREE.Mesh[] = [];
    const padGroups: THREE.Group[] = [];
    const padTowerMeshes: (THREE.Group | null)[] = new Array(6).fill(null);
    const padTowerIds: string[] = new Array(6).fill('');

    for (let i = 0; i < 6; i++) {
      const slotGrp = new THREE.Group();
      const angle = ((i - 2.5) / 5) * 0.9;
      const px = Math.sin(angle) * 8.4;
      const pz = 2.4 - Math.cos(angle) * 2.1;
      slotGrp.position.set(px, 0, pz);

      const pedestal = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(1.05, 1.25, 0.36, 16)),
        getStdMat('#1e293b', { roughness: 0.45, metalness: 0.55 })
      );
      pedestal.position.y = 0.18;
      pedestal.receiveShadow = true;
      slotGrp.add(pedestal);

      const glowRing = new THREE.Mesh(
        trackGeo(new THREE.RingGeometry(0.95, 1.12, 24)),
        trackMat(new THREE.MeshBasicMaterial({ color: '#F59E0B', side: THREE.DoubleSide }))
      );
      glowRing.rotation.x = -Math.PI / 2;
      glowRing.position.y = 0.37;
      slotGrp.add(glowRing);

      const hitCyl = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(1.2, 1.2, 2.4, 12)),
        trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitCyl.position.y = 1.2;
      hitCyl.userData.slotIndex = i;
      slotGrp.add(hitCyl);
      padHitMeshes.push(hitCyl);
      padGroups.push(slotGrp);
      padGroup.add(slotGrp);
    }

    // --- ARMORY SINGLE-TOWER SHOWCASE TURNTABLE ---
    const armoryGroup = new THREE.Group();
    armoryGroup.position.set(-2.2, 0.35, 3.2);
    scene.add(armoryGroup);
    const armoryBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.7, 1.95, 0.4, 24)),
      getStdMat('#1e293b', { roughness: 0.35, metalness: 0.65, emissive: '#38bdf8', emissiveIntensity: 0.3 })
    );
    armoryBase.position.y = 0.2;
    armoryGroup.add(armoryBase);
    let armoryMesh: THREE.Group | null = null;
    let armoryLoadedId: string | null = null;

    // Click raycasting on loadout pads
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      if (focusRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(padHitMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.slotIndex as number;
        onClickPadRef.current?.(idx);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let prevTime = performance.now();
    const framePos = TAB_FRAMING.deploy.pos.clone();
    const frameLook = TAB_FRAMING.deploy.look.clone();
    let elapsed = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      elapsed += dt;

      const activeRealm = realmRef.current;
      const activeTab = tabRef.current;
      const focusId = focusRef.current;

      padGroup.visible = !focusId;
      armoryGroup.visible = Boolean(focusId);

      // Smoothly lerp War Table Hologram color accents:
      // Events tab -> Event Crimson (#F43F5E)
      // Frostpunk realm -> Warm Amber (#F59E0B) + Ice Blue (#7DD3FC)
      // Standard realm -> GDA Cyan (#38BDF8)
      if (activeTab === 'events') {
        _targetHoloColor.copy(COLOR_EVENT_CRIMSON);
        _targetMapColor.copy(COLOR_EVENT_CRIMSON);
        _targetLightColor.copy(COLOR_EVENT_CRIMSON);
      } else if (activeRealm === 'frostpunk') {
        _targetHoloColor.copy(COLOR_FROST_AMBER);
        _targetMapColor.copy(COLOR_FROST_ICE);
        _targetLightColor.copy(COLOR_FROST_AMBER);
      } else {
        _targetHoloColor.copy(COLOR_STD_CYAN);
        _targetMapColor.copy(COLOR_STD_CYAN);
        _targetLightColor.copy(COLOR_STD_CYAN);
      }

      const colorAlpha = 1 - Math.exp(-dt * 4.5);
      _curHoloColor.lerp(_targetHoloColor, colorAlpha);
      _curMapColor.lerp(_targetMapColor, colorAlpha);
      _curLightColor.lerp(_targetLightColor, colorAlpha);

      holoRingMat.color.copy(_curHoloColor);
      holoRingMat.emissive.copy(_curHoloColor);
      holoLineMat.color.copy(_curMapColor);
      holoLineMat.emissive.copy(_curMapColor);
      holoGridMat.color.copy(_curMapColor);
      tableGlowLight.color.copy(_curLightColor);
      tableGlowLight.intensity = 4.4 + Math.sin(elapsed * 3.1) * 0.45;

      // Sync 6 Loadout Showcase Towers
      if (!focusId) {
        const deck = loadoutRef.current;
        for (let i = 0; i < 6; i++) {
          const tid = deck[i] ?? '';
          if (tid !== padTowerIds[i]) {
            if (padTowerMeshes[i]) {
              padGroups[i].remove(padTowerMeshes[i]!);
              padTowerMeshes[i] = null;
            }
            padTowerIds[i] = tid;
            const def = tid ? getTowerById(tid) : undefined;
            if (def) {
              const m = buildTowerMesh3D(def, 0, 0);
              m.position.y = 0.36;
              m.scale.setScalar(1.35);
              padGroups[i].add(m);
              padTowerMeshes[i] = m;
            }
          }
          const tm = padTowerMeshes[i];
          if (tm) {
            const turret = tm.userData.turretPivot as THREE.Object3D | undefined;
            if (turret) turret.rotation.y = Math.sin(elapsed * 0.7 + i) * 0.45;
            const spin = tm.userData.spinPivot as THREE.Object3D | undefined;
            if (spin) spin.rotation.y += dt * 1.4;
            const balloon = tm.userData.balloonPivot as THREE.Object3D | undefined;
            if (balloon) balloon.position.y = Math.sin(elapsed * 1.8 + i) * 0.14;
            const blade = tm.userData.bladePivot as THREE.Object3D | undefined;
            if (blade) blade.rotation.y += dt * 7;
          }
        }
      } else {
        // Sync Armory Turntable Preview
        if (focusId !== armoryLoadedId) {
          if (armoryMesh) {
            armoryGroup.remove(armoryMesh);
            armoryMesh = null;
          }
          armoryLoadedId = focusId;
          const def = getTowerById(focusId);
          if (def) {
            const m = buildTowerMesh3D(def, 2, 0);
            m.position.y = 0.42;
            m.scale.setScalar(2.15);
            armoryGroup.add(m);
            armoryMesh = m;
          }
        }
        if (armoryMesh) {
          armoryMesh.rotation.y = elapsed * 0.6;
          const spin = armoryMesh.userData.spinPivot as THREE.Object3D | undefined;
          if (spin) spin.rotation.y += dt * 1.8;
          const blade = armoryMesh.userData.bladePivot as THREE.Object3D | undefined;
          if (blade) blade.rotation.y += dt * 8;
        }
      }

      // Hologram War Table & Commander / Captain dt-driven Animations
      holoDiamond.rotation.y = elapsed * 1.1;
      holoDiamond.position.y = Math.sin(elapsed * 2.2) * 0.08;
      holoScanRing.rotation.z = -elapsed * 0.65;
      holoMapGroup.position.y = 1.1 + Math.sin(elapsed * 1.6) * 0.03;

      // GDA Commander idle breathing & tactical pointing gesture
      gdaCommander.torso.position.y = 0.88 + Math.sin(elapsed * 1.9) * 0.02;
      gdaCommander.torso.rotation.z = -0.06 + Math.sin(elapsed * 0.9) * 0.03;
      gdaCommander.head.rotation.y = Math.sin(elapsed * 0.65) * 0.18;
      gdaCommander.armR.rotation.z = 0.55 + Math.sin(elapsed * 1.45) * 0.18;
      gdaCommander.armL.rotation.z = 0.15 + Math.cos(elapsed * 1.1) * 0.06;

      // Frostpunk Captain idle stance, cane rest & deliberate map scan
      frostCaptain.torso.position.y = 0.88 + Math.sin(elapsed * 1.7 + 1.2) * 0.02;
      frostCaptain.torso.rotation.z = -0.05 + Math.sin(elapsed * 0.8 + 0.9) * 0.025;
      frostCaptain.head.rotation.y = Math.sin(elapsed * 0.58 + 1.5) * 0.16;
      frostCaptain.armL.rotation.z = 0.48 + Math.sin(elapsed * 1.3 + 2.0) * 0.16;
      frostCaptain.armR.rotation.z = 0.12 + Math.sin(elapsed * 0.9) * 0.05;

      // Ease camera toward current tab framing with subtle command sway
      const frame = focusId ? TAB_FRAMING.armory : TAB_FRAMING[activeTab] ?? TAB_FRAMING.deploy;
      const ease = 1 - Math.exp(-dt * 3);
      framePos.lerp(frame.pos, ease);
      frameLook.lerp(frame.look, ease);
      camera.position.set(framePos.x + Math.sin(elapsed * 0.25) * 0.45, framePos.y, framePos.z);
      camera.lookAt(frameLook);

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      for (const g of localGeos) g.dispose();
      for (const m of localMats) m.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [graphicsQuality]);

  return <div ref={containerRef} className="fixed inset-0 z-0" style={{ touchAction: 'none' }} />;
};
