import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function CenterScene() {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = ref.current!;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.z = 6;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio || 1);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // Globe
    const globeRadius = 1.6;
    const globeGeo = new THREE.SphereGeometry(globeRadius, 64, 64);
    const globeMat = new THREE.MeshStandardMaterial({ color: 0x88aaff, roughness: 0.8, metalness: 0.0 });
    const globe = new THREE.Mesh(globeGeo, globeMat);
    scene.add(globe);

    // Atmosphere glow
    const atmGeo = new THREE.SphereGeometry(globeRadius * 1.02, 64, 64);
    const atmMat = new THREE.MeshBasicMaterial({ color: 0x99cfff, transparent: true, opacity: 0.06, side: THREE.DoubleSide });
    const atmosphere = new THREE.Mesh(atmGeo, atmMat);
    scene.add(atmosphere);

    // Rim wireframe subtle
    const wireMat = new THREE.MeshBasicMaterial({ color: 0xffa94a, wireframe: true, opacity: 0.08, transparent: true });
    const wire = new THREE.Mesh(globeGeo.clone(), wireMat);
    scene.add(wire);

    // Lights: orange lower 'sun' and cool fill
    const sun = new THREE.PointLight(0xffa94a, 1.2, 30);
    sun.position.set(3, -2, 6);
    scene.add(sun);

    const fill = new THREE.PointLight(0x6be7ff, 0.35, 30);
    fill.position.set(-5, 3, -3);
    scene.add(fill);

    scene.add(new THREE.AmbientLight(0xffffff, 0.2));

    const loader = new THREE.TextureLoader();
    let earthTex: THREE.Texture | null = null;
    const texUrl = 'https://threejs.org/examples/textures/land_ocean_ice_cloud_2048.jpg';
    loader.load(
      texUrl,
      (tex) => {
        earthTex = tex;
        globeMat.map = earthTex;
        globeMat.needsUpdate = true;
      },
      undefined,
      (err) => {
        console.warn('Failed to load earth texture', err);
      }
    );

    let targetX = 0;
    let targetY = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      targetY = x * Math.PI * 0.6;
      targetX = -y * Math.PI * 0.4;
    };
    container.addEventListener('pointermove', onPointerMove);

    let frameId: number;
    const animate = () => {
      // slow auto-rotation
      globe.rotation.y += 0.0014;
      // responsive tilt
      globe.rotation.x += (targetX - globe.rotation.x) * 0.06;
      globe.rotation.y += (targetY - globe.rotation.y) * 0.06;
      wire.rotation.x = globe.rotation.x;
      wire.rotation.y = globe.rotation.y;
      atmosphere.rotation.y = globe.rotation.y * 1.02;
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };
    animate();

    const handleResize = () => {
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(frameId);
      container.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', handleResize);
      container.removeChild(renderer.domElement);
      globeGeo.dispose();
      globeMat.dispose();
      wireMat.dispose();
      atmGeo.dispose();
      atmMat.dispose();
      if (earthTex) earthTex.dispose();
      renderer.dispose();
    };
  }, []);

  return <div ref={ref} className="center-scene" />;
}
