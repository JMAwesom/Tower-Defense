import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../data/maps';
import { MapDefinition, Vec2 } from '../types/game';

/** Total length of the primary track, in arena units (pixels in the 1220x720 arena). */
export function trackLength(map: MapDefinition): number {
  const path = map.paths[0] ?? [];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    total += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
  }
  return Math.round(total);
}

interface MapPreview3DProps {
  map: MapDefinition;
  height?: number;
}

/**
 * Slowly orbiting aerial 3D view of a battlefield: ground, lanes, cliff blocks,
 * naval basins, and railroad tracks. Uses the arena's own coordinates so it lines up
 * with the in-game map. Geometry is disposed when the map changes or the view unmounts.
 */
export function MapPreview3D({ map, height = 280 }: MapPreview3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 480;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(map.theme.groundColor);
    scene.add(new THREE.HemisphereLight(0xe2e8f0, 0x0f172a, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(400, 900, 300);
    scene.add(sun);

    // Everything created here is tracked so it can be disposed on cleanup.
    const owned: Array<THREE.BufferGeometry | THREE.Material> = [];
    const add = (mesh: THREE.Mesh) => {
      owned.push(mesh.geometry, mesh.material as THREE.Material);
      scene.add(mesh);
    };
    const material = (color: string, opts: THREE.MeshStandardMaterialParameters = {}) =>
      new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.05, ...opts });

    // Arena coordinates are top-left origin; the scene is centred on (0,0).
    const toWorld = (p: Vec2) => new THREE.Vector3(p.x - ARENA_WIDTH / 2, 0, p.y - ARENA_HEIGHT / 2);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_WIDTH, ARENA_HEIGHT), material(map.theme.groundColor));
    ground.rotation.x = -Math.PI / 2;
    add(ground);

    // Lanes: a tube along each path, sitting just above the ground.
    const laneMat = material(map.theme.roadColor, { roughness: 0.95 });
    for (const path of map.paths) {
      if (path.length < 2) continue;
      const curve = new THREE.CatmullRomCurve3(path.map((p) => toWorld(p).setY(3)), false, 'catmullrom', 0.2);
      const mesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, Math.max(24, path.length * 16), map.trackWidth * 0.32, 8, false),
        laneMat
      );
      add(mesh);
    }

    // Railroad tracks (steel) for maps that have them.
    if (map.hasRailroad && map.railPaths) {
      const railMat = material('#94A3B8', { metalness: 0.6, roughness: 0.4 });
      for (const rail of map.railPaths) {
        if (rail.length < 2) continue;
        const curve = new THREE.CatmullRomCurve3(rail.map((p) => toWorld(p).setY(4)), false, 'catmullrom', 0.2);
        add(new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(24, rail.length * 16), 3, 6, false), railMat));
      }
    }

    // Zones: cliffs rise as blocks, naval basins sit as flat water.
    for (const z of map.zones) {
      if (z.shape !== 'rect' || z.x === undefined || z.y === undefined || z.w === undefined || z.h === undefined) continue;
      const cx = z.x + z.w / 2 - ARENA_WIDTH / 2;
      const cz = z.y + z.h / 2 - ARENA_HEIGHT / 2;
      if (z.type === 'Cliff') {
        const block = new THREE.Mesh(new THREE.BoxGeometry(z.w, 26, z.h), material(map.theme.cliffColor));
        block.position.set(cx, 13, cz);
        add(block);
      } else {
        const water = new THREE.Mesh(
          new THREE.PlaneGeometry(z.w, z.h),
          material(map.theme.waterColor, { transparent: true, opacity: 0.9 })
        );
        water.rotation.x = -Math.PI / 2;
        water.position.set(cx, 1.5, cz);
        add(water);
      }
    }

    const span = Math.max(ARENA_WIDTH, ARENA_HEIGHT);
    const camera = new THREE.PerspectiveCamera(40, width / height, 1, 6000);
    const radius = span * 0.95;
    const elevation = span * 0.85;

    let frameId = 0;
    let last = performance.now();
    let angle = 0;
    const animate = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      angle += dt * 0.12;
      camera.position.set(Math.cos(angle) * radius, elevation, Math.sin(angle) * radius);
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };
    frameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frameId);
      owned.forEach((resource) => resource.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [map, height]);

  return (
    <div
      ref={containerRef}
      className="w-full rounded border border-slate-700/60 overflow-hidden"
      style={{ height }}
      aria-label={`${map.name} 3D aerial preview`}
    />
  );
}
