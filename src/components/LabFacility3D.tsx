import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buildLabFacilityMesh3D } from '../engine3d/models3d';

interface LabFacility3DProps {
  labLevel: number;
  moonBaseLevel?: number;
  dataCoreLevel?: number;
  passiveUpgradeLevel?: number;
  height?: number;
}

/**
 * Interactive slowly rotating 3D preview of the Evolved Research Facility
 * plus Data-Core Reactors, Passive Defense Array, and Lunar Outpost / Magnum Opus Bay.
 */
export function LabFacility3D({
  labLevel,
  moonBaseLevel = 0,
  dataCoreLevel = 0,
  passiveUpgradeLevel = 1,
  height = 220,
}: LabFacility3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 340;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xcbd5e1, 0x1e293b, 1.15));
    const key = new THREE.DirectionalLight(0xffffff, 1.65);
    key.position.set(6, 10, 8);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rim.position.set(-7, 5, -6);
    scene.add(rim);

    const model = buildLabFacilityMesh3D(labLevel, {
      moonBaseLevel,
      dataCoreLevel,
      passiveUpgradeLevel,
    });
    scene.add(model);

    const box = new THREE.Box3().setFromObject(model);
    const centre = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    model.position.set(-centre.x, -box.min.y, -centre.z);
    const span = Math.max(size.x, size.y, size.z, 1);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 500);
    camera.position.set(0, span * 0.55 + size.y * 0.3, span * 2.05);
    camera.lookAt(0, size.y * 0.45, 0);

    let frameId = 0;
    let last = performance.now();
    const animate = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      model.rotation.y += dt * 0.42;
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };
    frameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frameId);
      scene.remove(model);
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [labLevel, moonBaseLevel, dataCoreLevel, passiveUpgradeLevel, height]);

  return (
    <div
      ref={containerRef}
      className="w-full"
      style={{ height }}
      aria-label={`Research Facility Tier ${labLevel} 3D model`}
    />
  );
}

