import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function ThreeBackground() {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = ref.current!;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 1000);
    camera.position.z = 8;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio || 1);
    renderer.setClearColor(0x000011, 1);
    renderer.domElement.style.position = 'fixed';
    renderer.domElement.style.top = '0';
    renderer.domElement.style.left = '0';
    renderer.domElement.style.zIndex = '-2';
    container.appendChild(renderer.domElement);

    function createCircleTexture(color = '#ffffff') {
      const size = 64;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.2, color);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      const texture = new THREE.CanvasTexture(canvas);
      texture.needsUpdate = true;
      return texture;
    }

    const dustTexture = createCircleTexture('rgba(180,200,255,0.9)');

    // Dust layer (soft circular particles)
    const dustCount = 700;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount * 3; i += 3) {
      const r = Math.random() * 40;
      const theta = Math.random() * Math.PI * 2;
      const z = (Math.random() - 0.5) * 8;
      dustPositions[i] = Math.cos(theta) * r;
      dustPositions[i + 1] = (Math.random() - 0.6) * 20;
      dustPositions[i + 2] = Math.sin(theta) * r + z;
    }
    const dustGeom = new THREE.BufferGeometry();
    dustGeom.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({
      size: 0.08,
      map: dustTexture,
      transparent: true,
      alphaTest: 0.01,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xdadff8,
    });
    const dustPoints = new THREE.Points(dustGeom, dustMat);
    scene.add(dustPoints);

    // Stars layer (tiny bright points)
    const starCount = 220;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount * 3; i += 3) {
      starPositions[i] = (Math.random() - 0.5) * 80;
      starPositions[i + 1] = (Math.random() - 0.5) * 40;
      starPositions[i + 2] = (Math.random() - 0.5) * 80;
      const c = Math.random() * 0.6 + 0.4;
      starColors[i] = c;
      starColors[i + 1] = c;
      starColors[i + 2] = c;
    }
    const starGeom = new THREE.BufferGeometry();
    starGeom.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeom.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({ size: 0.02, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    const starPoints = new THREE.Points(starGeom, starMat);
    scene.add(starPoints);

    const amb = new THREE.AmbientLight(0xffffff, 0.15);
    scene.add(amb);

    let frameId: number;
    const animate = () => {
      const t = Date.now() * 0.00005;
      dustPoints.rotation.y += 0.0006;
      dustPoints.position.y = Math.sin(t) * 0.2;
      starPoints.rotation.y += 0.0002;
      // twinkle effect
      (starMat as any).size = 0.015 + Math.abs(Math.sin(t * 10)) * 0.01;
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
      window.removeEventListener('resize', handleResize);
      container.removeChild(renderer.domElement);
      dustGeom.dispose();
      dustMat.dispose();
      dustTexture.dispose();
      starGeom.dispose();
      starMat.dispose();
      renderer.dispose();
    };
  }, []);

  return <div ref={ref} className="three-bg" />;
}
