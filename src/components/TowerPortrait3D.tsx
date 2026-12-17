import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { TowerDefinition } from '../data/towerSchema';
import { buildTowerMesh3D } from '../engine3d/models3d';

export type PortraitPreview = 'base' | 'top' | 'bottom';

// Upgrade levels shown for each preview mode: base (0-0), Top Path (5-0), Bottom Path (0-5).
const PREVIEW_LEVELS: Record<PortraitPreview, [number, number]> = {
  base: [0, 0],
  top: [5, 0],
  bottom: [0, 5],
};

interface TowerPortrait3DProps {
  tower: TowerDefinition;
  preview: PortraitPreview;
  height?: number;
  researchPhase?: 0 | 1 | 2 | 3;
}

/**
 * Slowly rotating 3D portrait of a tower for the Armory inspector and Magnum Opus Research Lab.
 * Reuses the in-game tower builder so the portrait matches the battlefield model.
 * Rebuilds when the tower, preview, or research phase changes and tears down its WebGL context on unmount.
 */
export function TowerPortrait3D({ tower, preview, height = 260, researchPhase }: TowerPortrait3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 320;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xcbd5e1, 0x1e293b, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(6, 10, 8);
    scene.add(key);

    const [topLevel, bottomLevel] = PREVIEW_LEVELS[preview];
    const model = buildTowerMesh3D(tower, topLevel, bottomLevel);

    const ownedOverride: Array<THREE.BufferGeometry | THREE.Material> = [];
    if (researchPhase !== undefined && researchPhase < 3) {
      const overrideMat =
        researchPhase <= 1
          ? new THREE.MeshStandardMaterial({
              color: researchPhase === 0 ? '#06B6D4' : '#F59E0B',
              emissive: researchPhase === 0 ? '#0891B2' : '#D97706',
              emissiveIntensity: 1.4,
              wireframe: true,
              transparent: true,
              opacity: 0.72,
            })
          : new THREE.MeshStandardMaterial({
              color: '#94A3B8',
              emissive: '#0EA5E9',
              emissiveIntensity: 0.2,
              metalness: 0.85,
              roughness: 0.35,
            });
      ownedOverride.push(overrideMat);
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.material = overrideMat;
        }
      });

      // Holographic rotating scan ring around blueprint
      const holoGeo = new THREE.TorusGeometry(2.6, 0.05, 6, 36);
      const holoMat = new THREE.MeshBasicMaterial({
        color: researchPhase === 0 ? '#22D3EE' : '#FACC15',
        transparent: true,
        opacity: 0.65,
      });
      ownedOverride.push(holoGeo, holoMat);
      const holoRing = new THREE.Mesh(holoGeo, holoMat);
      holoRing.rotation.x = Math.PI / 2;
      holoRing.position.y = 0.25;
      model.add(holoRing);
    }

    scene.add(model);

    // Frame the model: centre it on its footprint and pull the camera back by its size.
    const box = new THREE.Box3().setFromObject(model);
    const centre = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    model.position.set(-centre.x, -box.min.y, -centre.z);
    const span = Math.max(size.x, size.y, size.z, 1);

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 500);
    camera.position.set(0, span * 0.55 + size.y * 0.35, span * 2.1);
    camera.lookAt(0, size.y * 0.45, 0);

    let frameId = 0;
    let last = performance.now();
    const animate = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      model.rotation.y += dt * 0.5;
      const spinPivot = model.userData.spinPivot as THREE.Object3D | undefined;
      if (spinPivot) spinPivot.rotation.y += dt * 1.4;
      const rotorPivot = model.userData.rotorPivot as THREE.Object3D | undefined;
      if (rotorPivot) rotorPivot.rotation.y += dt * 10;
      const wingRotors = model.userData.wingRotors as THREE.Object3D[] | undefined;
      if (wingRotors) {
        for (const wr of wingRotors) wr.rotation.x += dt * 12;
      }
      const shieldDome = model.userData.shieldDome as THREE.Object3D | undefined;
      if (shieldDome) shieldDome.rotation.y += dt * 0.5;
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };
    frameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frameId);
      scene.remove(model);
      ownedOverride.forEach((r) => r.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [tower, preview, height, researchPhase]);

  return <div ref={containerRef} className="w-full" style={{ height }} aria-label={`${tower.name} 3D portrait`} />;
}
