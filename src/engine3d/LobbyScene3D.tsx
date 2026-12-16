import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getTowerById } from '../data/towers';
import { GameRealm, GraphicsQuality } from '../types/game';
import { getStdMat } from './coords';
import { buildTowerMesh3D, buildUnitMesh3D } from './models3d';
import { buildCoalGeneratorMesh, CoalGeneratorRig } from './terrain3d';

interface LobbyScene3DProps {
  realm: GameRealm;
  loadout: string[];
  armoryFocusTowerId?: string | null;
  tab?: LobbyTabName;
  graphicsQuality?: GraphicsQuality;
  onClickLoadoutSlot?: (slotIndex: number) => void;
}

type LobbyTabName = 'deploy' | 'events' | 'loadout' | 'armory' | 'audio' | 'settings';

// Camera framing for each lobby tab. The camera eases toward these each frame.
const TAB_FRAMING: Record<LobbyTabName, { pos: THREE.Vector3; look: THREE.Vector3 }> = {
  deploy: { pos: new THREE.Vector3(0, 7.6, 14.5), look: new THREE.Vector3(0, 1.4, -1.5) },
  events: { pos: new THREE.Vector3(0, 10.5, 17), look: new THREE.Vector3(0, 1.0, -3) },
  loadout: { pos: new THREE.Vector3(0, 5.2, 10.5), look: new THREE.Vector3(0, 1.6, -1.5) },
  armory: { pos: new THREE.Vector3(-1.2, 3.4, 5.5), look: new THREE.Vector3(-0.6, 1.35, -2.0) },
  audio: { pos: new THREE.Vector3(3.0, 6.5, 13.5), look: new THREE.Vector3(0, 1.5, -2.0) },
  settings: { pos: new THREE.Vector3(0, 8.6, 12.5), look: new THREE.Vector3(0, 1.4, -2.0) },
};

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
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 1280) / Math.max(1, container.clientHeight || 720),
      0.2,
      160
    );
    camera.position.set(0, 7.6, 14.5);
    camera.lookAt(0, 1.4, -1.5);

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

    const hemi = new THREE.HemisphereLight('#93c5fd', '#0f172a', 0.85);
    scene.add(hemi);
    const dirLight = new THREE.DirectionalLight('#fff1d6', 2.0);
    dirLight.position.set(14, 22, 12);
    dirLight.castShadow = graphicsQuality !== 'mobile';
    dirLight.shadow.mapSize.set(1024, 1024);
    scene.add(dirLight);

    // Environment Groups
    const stdGroup = new THREE.Group();
    const frostGroup = new THREE.Group();
    scene.add(stdGroup);
    scene.add(frostGroup);

    // --- STANDARD TDX DUSK BRIEFING COURTYARD ---
    const courtyardFloor = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(28, 30, 0.6, 32)),
      getStdMat('#16202e', { roughness: 0.88, metalness: 0.15 })
    );
    courtyardFloor.position.y = -0.3;
    courtyardFloor.receiveShadow = true;
    stdGroup.add(courtyardFloor);

    // Helipad marking
    const helipad = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(4.2, 4.4, 0.08, 28)),
      getStdMat('#1e293b', { roughness: 0.8, metalness: 0.2 })
    );
    helipad.position.set(-5.8, 0.04, -7.2);
    stdGroup.add(helipad);
    const heliRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(3.2, 3.55, 32)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#F59E0B', side: THREE.DoubleSide }))
    );
    heliRing.rotation.x = -Math.PI / 2;
    heliRing.position.set(-5.8, 0.1, -7.2);
    stdGroup.add(heliRing);

    // Rotating Radar Dish
    const radarTower = new THREE.Group();
    radarTower.position.set(6.5, 0, -8.2);
    const rPylon = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.4, 0.65, 3.8, 8)),
      getStdMat('#334155', { roughness: 0.55, metalness: 0.55 })
    );
    rPylon.position.y = 1.9;
    radarTower.add(rPylon);
    const radarDishPivot = new THREE.Group();
    radarDishPivot.position.y = 4.0;
    const dish = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.6, 0.45, 0.6, 12)),
      getStdMat('#94a3b8', { roughness: 0.35, metalness: 0.65 })
    );
    dish.rotation.x = Math.PI * 0.34;
    radarDishPivot.add(dish);
    radarTower.add(radarDishPivot);
    stdGroup.add(radarTower);

    // Glowing Command Hologram Table
    const holoTable = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(2.0, 2.2, 0.9, 12)),
      getStdMat('#0f172a', { roughness: 0.5, metalness: 0.5 })
    );
    holoTable.position.set(0, 0.45, -7.5);
    stdGroup.add(holoTable);
    const holoRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.5, 0.08, 8, 28)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.75 }))
    );
    holoRing.rotation.x = Math.PI / 2;
    holoRing.position.set(0, 1.5, -7.5);
    stdGroup.add(holoRing);

    // Background GDA Helicopter flyby
    const flybyHeli = buildUnitMesh3D({
      uid: 'lobby_flyby',
      ownerTowerUid: 'lobby',
      name: 'GDA Dropship',
      x: 0,
      y: 0,
      hp: 100,
      maxHp: 100,
      speed: 50,
      damage: 0,
      fireRate: 1,
      fireCooldown: 0,
      range: 100,
      splashRadius: 0,
      damageType: 'Bullet',
      stealthDetection: false,
      airTargeting: true,
      ignoreResistances: false,
      stunDuration: 0,
      isFlying: true,
      isDropship: true,
      pathIndex: 0,
      waypointIndex: 0,
      color: '#334155',
      size: 20,
      angle: 0,
    });
    flybyHeli.scale.setScalar(1.35);
    stdGroup.add(flybyHeli);

    // --- FROSTPUNK SNOWY GENERATOR CRATER HUB ---
    const snowFloor = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(28, 30, 0.6, 32)),
      getStdMat('#d9e6f4', { roughness: 0.92, metalness: 0.05 })
    );
    snowFloor.position.y = -0.3;
    snowFloor.receiveShadow = true;
    frostGroup.add(snowFloor);

    const generatorRig: CoalGeneratorRig = buildCoalGeneratorMesh(0, -8.5, localGeos, localMats);
    generatorRig.root.scale.setScalar(1.25);
    frostGroup.add(generatorRig.root);

    // Warm Amber Coal-Tents
    const tentPositions: [number, number, number][] = [
      [-6.8, -6.5, 0.4],
      [6.8, -6.2, -0.5],
      [-8.5, -10.5, 0.9],
      [8.4, -10.2, -0.8],
    ];
    for (const [tx, tz, ry] of tentPositions) {
      const tent = new THREE.Group();
      tent.position.set(tx, 0, tz);
      tent.rotation.y = ry;
      const roof = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(1.5, 1.8, 5)),
        getStdMat('#78350F', { roughness: 0.85, metalness: 0.08 })
      );
      roof.position.y = 0.9;
      roof.castShadow = true;
      tent.add(roof);
      const glow = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.7, 0.65, 0.4)),
        getStdMat('#F59E0B', { roughness: 0.3, metalness: 0.1, emissive: '#F97316', emissiveIntensity: 1.4 })
      );
      glow.position.set(0, 0.35, 0.65);
      tent.add(glow);
      frostGroup.add(tent);
    }

    // Patrolling 4-Legged Automaton in Background Mist
    const lobbyAutomaton = buildUnitMesh3D({
      uid: 'lobby_auto',
      ownerTowerUid: 'lobby',
      name: 'Frostpunk Automaton',
      x: 0,
      y: 0,
      hp: 4000,
      maxHp: 4000,
      speed: 40,
      damage: 0,
      fireRate: 1,
      fireCooldown: 0,
      range: 100,
      splashRadius: 0,
      damageType: 'Melee',
      stealthDetection: true,
      airTargeting: false,
      ignoreResistances: true,
      stunDuration: 0,
      isFlying: false,
      isAutomaton: true,
      isFourLegged: true,
      pathIndex: 0,
      waypointIndex: 0,
      color: '#D97706',
      size: 22,
      angle: 0,
    });
    lobbyAutomaton.scale.setScalar(1.3);
    frostGroup.add(lobbyAutomaton);

    // Lobby Falling Snow Particles
    const snowCount = graphicsQuality === 'mobile' ? 140 : 320;
    const snowPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPos[i * 3] = (Math.random() - 0.5) * 32;
      snowPos[i * 3 + 1] = Math.random() * 14;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * 28 - 4;
    }
    const snowGeo = trackGeo(new THREE.BufferGeometry());
    const snowAttr = new THREE.BufferAttribute(snowPos, 3);
    snowGeo.setAttribute('position', snowAttr);
    const snowMat = trackMat(
      new THREE.PointsMaterial({ color: '#f8fafc', size: 0.16, transparent: true, opacity: 0.85 })
    );
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    frostGroup.add(snowPoints);

    // --- PATROL JEEPS (looping the courtyard perimeter) ---
    const jeepBodyMat = getStdMat('#4D5A2E', { roughness: 0.8, metalness: 0.2 });
    const jeepGlassMat = getStdMat('#38BDF8', { emissive: '#0EA5E9', emissiveIntensity: 0.6, transparent: true, opacity: 0.7 });
    const jeepTireMat = getStdMat('#111827', { roughness: 0.95 });
    const headlampMat = getStdMat('#FEF9C3', { emissive: '#FEF08A', emissiveIntensity: 1.5 });
    const makeJeep = () => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 0.5, 0.9)), jeepBodyMat);
      body.position.y = 0.55;
      g.add(body);
      const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.45, 0.8)), jeepBodyMat);
      cabin.position.set(-0.2, 1.0, 0);
      g.add(cabin);
      const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.35, 0.7)), jeepGlassMat);
      windshield.position.set(0.25, 1.0, 0);
      g.add(windshield);
      for (const [wx, wz] of [[0.55, 0.5], [0.55, -0.5], [-0.55, 0.5], [-0.55, -0.5]]) {
        const wheel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.2, 10)), jeepTireMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.26, wz);
        g.add(wheel);
      }
      for (const hz of [0.3, -0.3]) {
        const lamp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.07, 8, 6)), headlampMat);
        lamp.position.set(0.82, 0.6, hz);
        g.add(lamp);
      }
      return g;
    };
    const jeepPatrols: { group: THREE.Group; radius: number; speed: number; phase: number }[] = [];
    for (const [radius, speed, phase] of [[21, 0.11, 0], [23.5, -0.08, Math.PI]] as const) {
      const group = makeJeep();
      stdGroup.add(group);
      jeepPatrols.push({ group, radius, speed, phase });
    }

    // --- SEARCHLIGHTS (sweeping beams at the courtyard perimeter) ---
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#FDE68A',
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    localMats.push(beamMat);
    const searchlights: { pivot: THREE.Group; head: THREE.Group; phase: number }[] = [];
    for (const [angle, phase] of [[0.9 * Math.PI, 0], [-0.1 * Math.PI, 2.1]] as const) {
      const pivot = new THREE.Group();
      pivot.position.set(Math.cos(angle) * 22, 0, Math.sin(angle) * 22);
      const mast = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.12, 0.2, 4.2, 6)),
        getStdMat('#334155', { metalness: 0.5 })
      );
      mast.position.y = 2.1;
      pivot.add(mast);
      const head = new THREE.Group();
      head.position.y = 4.3;
      const lamp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.35, 10, 8)), headlampMat);
      head.add(lamp);
      // Open cone with its apex at the lamp, extending 16 units upward.
      const beam = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.6, 16, 18, 1, true)), beamMat);
      beam.position.y = 8;
      beam.rotation.x = Math.PI;
      head.add(beam);
      pivot.add(head);
      stdGroup.add(pivot);
      searchlights.push({ pivot, head, phase });
    }

    // --- WALKING GUARDS (patrolling inside the courtyard) ---
    const makeLobbyUnit = (uid: string, name: string, extra: Partial<Parameters<typeof buildUnitMesh3D>[0]>) =>
      buildUnitMesh3D({
        uid,
        ownerTowerUid: 'lobby',
        name,
        x: 0,
        y: 0,
        hp: 100,
        maxHp: 100,
        speed: 40,
        damage: 0,
        fireRate: 1,
        fireCooldown: 0,
        range: 60,
        splashRadius: 0,
        damageType: 'Bullet',
        stealthDetection: false,
        airTargeting: false,
        ignoreResistances: false,
        stunDuration: 0,
        isFlying: false,
        pathIndex: 0,
        waypointIndex: 0,
        color: '#334155',
        size: 14,
        angle: 0,
        ...extra,
      });
    const guards = [0, 1, 2].map((i) => {
      const group = makeLobbyUnit(`lobby_guard_${i}`, 'GDA Guard', {});
      group.scale.setScalar(0.9);
      stdGroup.add(group);
      return {
        group,
        radius: 9 + i * 1.5,
        phase: (i / 3) * Math.PI * 2 + 0.7,
        speed: (i % 2 === 0 ? 1 : -1) * 0.14,
      };
    });

    // --- DROPSHIP TAKE-OFF from a landing pad, with blinking runway beacons ---
    const padMat = getStdMat('#1E293B', { roughness: 0.9 });
    const pad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.4, 3.4, 0.1, 32)), padMat);
    pad.position.set(-14, 0.06, 6);
    stdGroup.add(pad);
    const beaconMats = [0, 1, 2, 3].map(() => getStdMat('#EF4444', { emissive: '#DC2626', emissiveIntensity: 1 }));
    [[-3.2, -3.2], [3.2, -3.2], [-3.2, 3.2], [3.2, 3.2]].forEach(([bx, bz], i) => {
      const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 8, 6)), beaconMats[i]);
      beacon.position.set(-14 + bx, 0.4, 6 + bz);
      stdGroup.add(beacon);
    });
    const takeoffShip = makeLobbyUnit('lobby_takeoff', 'GDA Dropship', {
      isFlying: true,
      isDropship: true,
      size: 20,
      airTargeting: true,
    });
    takeoffShip.scale.setScalar(1.1);
    takeoffShip.visible = false;
    stdGroup.add(takeoffShip);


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
    let currentFogColor = new THREE.Color('#0B111A');

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      elapsed += dt;

      const activeRealm = realmRef.current;
      const isFrost = activeRealm === 'frostpunk';
      stdGroup.visible = !isFrost;
      frostGroup.visible = isFrost;

      const targetBg = new THREE.Color(isFrost ? '#111b29' : '#0b111a');
      currentFogColor.lerp(targetBg, 0.08);
      scene.background = currentFogColor;
      scene.fog = new THREE.FogExp2(currentFogColor.getHex(), isFrost ? 0.036 : 0.025);

      const focusId = focusRef.current;
      padGroup.visible = !focusId;
      armoryGroup.visible = Boolean(focusId);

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

      // Environment Animations
      if (!isFrost) {
        radarDishPivot.rotation.y = elapsed * 0.7;
        holoRing.rotation.z = elapsed * 0.9;
        holoRing.position.y = 1.45 + Math.sin(elapsed * 2) * 0.1;

        // Periodic Dropship Flyby
        const flyAngle = elapsed * 0.35;
        flybyHeli.position.set(Math.cos(flyAngle) * 16, 6.2 + Math.sin(elapsed * 1.4) * 0.3, -9 + Math.sin(flyAngle) * 6);
        flybyHeli.rotation.y = -flyAngle + Math.PI / 2;
        const nL = flybyHeli.userData.nacelleL as THREE.Object3D | undefined;
        const nR = flybyHeli.userData.nacelleR as THREE.Object3D | undefined;
        if (nL && nR) {
          nL.rotation.x = 0.25;
          nR.rotation.x = 0.25;
        }
        const rotor = flybyHeli.userData.rotorPivot as THREE.Object3D | undefined;
        if (rotor) rotor.rotation.y += dt * 16;
      } else {
        // Generator Turbines & Embers
        generatorRig.turbineRings.forEach((tr, idx) => {
          tr.rotation.y += dt * (idx % 2 === 0 ? 1.8 : -2.4);
        });
        generatorRig.pointLight.intensity = 3.2 + Math.sin(elapsed * 6) * 0.5;
        const eArr = generatorRig.emberPosAttr.array as Float32Array;
        for (let i = 0; i < eArr.length / 3; i++) {
          eArr[i * 3 + 1] += dt * (1.2 + (i % 4) * 0.3);
          if (eArr[i * 3 + 1] > 7.5) {
            eArr[i * 3] = generatorRig.emberBaseX + (Math.random() - 0.5) * 1.4;
            eArr[i * 3 + 1] = 1.6;
            eArr[i * 3 + 2] = generatorRig.emberBaseZ + (Math.random() - 0.5) * 1.4;
          }
        }
        generatorRig.emberPosAttr.needsUpdate = true;

        // Snow Fall
        const sArr = snowAttr.array as Float32Array;
        for (let i = 0; i < snowCount; i++) {
          sArr[i * 3 + 1] -= dt * 2.2;
          sArr[i * 3] -= dt * 0.9;
          if (sArr[i * 3 + 1] < 0) {
            sArr[i * 3] = (Math.random() - 0.5) * 32;
            sArr[i * 3 + 1] = 13.5;
            sArr[i * 3 + 2] = (Math.random() - 0.5) * 28 - 4;
          }
        }
        snowAttr.needsUpdate = true;

        // Background Automaton Patrol
        const autoAng = elapsed * 0.22;
        lobbyAutomaton.position.set(Math.cos(autoAng) * 11, 0, -9 + Math.sin(autoAng) * 3.5);
        lobbyAutomaton.rotation.y = -autoAng;
        const l1 = lobbyAutomaton.userData.legL1 as THREE.Object3D | undefined;
        const r1 = lobbyAutomaton.userData.legR1 as THREE.Object3D | undefined;
        const l2 = lobbyAutomaton.userData.legL2 as THREE.Object3D | undefined;
        const r2 = lobbyAutomaton.userData.legR2 as THREE.Object3D | undefined;
        const stride = Math.sin(elapsed * 4.2) * 0.45;
        if (l1) l1.rotation.x = stride;
        if (r2) r2.rotation.x = stride;
        if (r1) r1.rotation.x = -stride;
        if (l2) l2.rotation.x = -stride;
      }

      // Walking guards: loop inside the courtyard with a leg stride and a slight bob.
      for (const g of guards) {
        const a = g.phase + elapsed * g.speed;
        g.group.position.set(Math.cos(a) * g.radius, 0.1 + Math.abs(Math.sin(elapsed * 8 + g.phase)) * 0.05, Math.sin(a) * g.radius);
        g.group.rotation.y = a + (g.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
        const stride = Math.sin(elapsed * 6 + g.phase) * 0.5;
        const l1 = g.group.userData.legL1 as THREE.Object3D | undefined;
        const r1 = g.group.userData.legR1 as THREE.Object3D | undefined;
        if (l1) l1.rotation.x = stride;
        if (r1) r1.rotation.x = -stride;
      }

      // Dropship: climbs off the pad, banks away, then is hidden until the next cycle (28s).
      const cycle = (elapsed % 28) / 28;
      if (cycle < 0.45) {
        const k = cycle / 0.45;
        takeoffShip.visible = true;
        takeoffShip.position.set(-14 + k * 14, 0.6 + Math.pow(k, 1.6) * 9, 6 - k * 16);
        takeoffShip.rotation.y = Math.atan2(16, 14);
        takeoffShip.rotation.z = 0.12;
      } else {
        takeoffShip.visible = false;
      }

      // Runway beacons blink out of step with each other.
      beaconMats.forEach((m, i) => {
        m.emissiveIntensity = 0.2 + 1.6 * (0.5 + 0.5 * Math.sin(elapsed * 6 + i * 1.6));
      });

      for (const p of jeepPatrols) {
        const a = p.phase + elapsed * p.speed;
        p.group.position.set(Math.cos(a) * p.radius, 0, Math.sin(a) * p.radius);
        // Face along the direction of travel around the loop.
        p.group.rotation.y = a + (p.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
      }
      for (const s of searchlights) {
        s.pivot.rotation.y = Math.sin(elapsed * 0.2 + s.phase) * 0.9;
        s.head.rotation.z = Math.sin(elapsed * 0.6 + s.phase) * 0.35;
      }

      // Ease toward the framing for the current tab (or the Armory focus), with a subtle sway.
      const frame = focusId ? TAB_FRAMING.armory : TAB_FRAMING[tabRef.current] ?? TAB_FRAMING.deploy;
      const ease = 1 - Math.exp(-dt * 3);
      framePos.lerp(frame.pos, ease);
      frameLook.lerp(frame.look, ease);
      camera.position.set(framePos.x + Math.sin(elapsed * 0.25) * 0.6, framePos.y, framePos.z);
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

  return <div ref={containerRef} className="fixed inset-0 z-0" />;
};
