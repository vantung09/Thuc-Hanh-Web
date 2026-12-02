import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Interactive Three.js WebGL Baroque Pearl & 18K Brushed Gold Orbital Sculpture
 * floating softly in the Hero right stage with real iridescence and pointer parallax.
 */
export default function PearlSculpture3D() {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
      return undefined;
    }

    const getSize = () => ({
      w: Math.max(240, host.clientWidth || 440),
      h: Math.max(240, host.clientHeight || 440),
    });

    const { w: initW, h: initH } = getSize();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initW, initH);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.1, 50);
    camera.position.set(0, 0.1, 6.2);

    const root = new THREE.Group();
    scene.add(root);

    // Organic baroque pearl geometry via smooth multi-harmonic vertex sculpting
    const pearlGeo = new THREE.IcosahedronGeometry(1.06, 5);
    const pos = pearlGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(pos, i);
      const n = v.clone().normalize();
      // Gentle teardrop elongation + baroque organic ripples
      const teardrop = n.y > 0 ? 1 + n.y * 0.22 : 1 - Math.abs(n.y) * 0.06;
      const ripple =
        1 +
        0.065 * Math.sin(n.x * 4.2 + n.y * 3.1) +
        0.045 * Math.cos(n.z * 4.8 - n.y * 2.6) +
        0.03 * Math.sin((n.x + n.z) * 6.4);
      v.multiplyScalar(teardrop * ripple);
      v.x *= 0.9;
      v.z *= 0.9;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    pearlGeo.computeVertexNormals();

    const pearlMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#fbf2ec'),
      emissive: new THREE.Color('#2a121d'),
      emissiveIntensity: 0.14,
      roughness: 0.17,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      iridescence: 1.0,
      iridescenceIOR: 1.42,
      iridescenceThicknessRange: [180, 520],
      sheen: 0.85,
      sheenColor: new THREE.Color('#f7c8d8'),
    });
    const pearlMesh = new THREE.Mesh(pearlGeo, pearlMat);
    root.add(pearlMesh);

    // Sculpted 18K gold bail cap crowning the baroque pearl
    const goldMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e2b874'),
      roughness: 0.24,
      metalness: 0.88,
    });

    const bailRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 20, 48), goldMat);
    bailRing.position.set(0, 1.34, 0);
    root.add(bailRing);

    // Two slender orbital 18K gold atelier rings
    const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.018, 16, 120), goldMat);
    outerHalo.rotation.set(Math.PI * 0.34, Math.PI * 0.14, 0);
    root.add(outerHalo);

    const innerHalo = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.014, 16, 100), goldMat);
    innerHalo.rotation.set(-Math.PI * 0.28, -Math.PI * 0.2, Math.PI * 0.1);
    root.add(innerHalo);

    // Tiny satellite seed pearls & golden beads along the halo
    const satPearlGeo = new THREE.SphereGeometry(0.085, 24, 24);
    const satGoldGeo = new THREE.SphereGeometry(0.055, 20, 20);
    const satellites = [];
    for (let i = 0; i < 6; i += 1) {
      const isPearl = i % 2 === 0;
      const m = new THREE.Mesh(isPearl ? satPearlGeo : satGoldGeo, isPearl ? pearlMat : goldMat);
      root.add(m);
      satellites.push({ mesh: m, phase: (i / 6) * Math.PI * 2, radius: isPearl ? 1.88 : 1.52 });
    }

    // Warm studio chiaroscuro lighting
    const ambient = new THREE.AmbientLight('#f6e4dc', 0.85);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#fff2dc', 2.6);
    keyLight.position.set(3.5, 4.2, 4.8);
    scene.add(keyLight);

    const plumRim = new THREE.PointLight('#e38ca9', 1.8, 14);
    plumRim.position.set(-3.8, -1.6, 2.4);
    scene.add(plumRim);

    const goldRim = new THREE.PointLight('#f5cb86', 2.1, 14);
    goldRim.position.set(2.6, -2.8, 3.0);
    scene.add(goldRim);

    let targetRotX = 0;
    let targetRotY = 0;
    const onMove = (e) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      targetRotY = nx * 0.42;
      targetRotX = ny * 0.24;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const onResize = () => {
      const { w, h } = getSize();
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let visible = true;
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = Boolean(entry?.isIntersecting);
      },
      { threshold: 0.05 }
    );
    io.observe(host);

    let rafId = 0;
    const start = performance.now();
    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      if (!visible) return;

      const t = (now - start) * 0.001;
      pearlMesh.rotation.y = t * 0.35;
      pearlMesh.position.y = Math.sin(t * 1.3) * 0.08;
      bailRing.position.y = 1.34 + Math.sin(t * 1.3) * 0.08;
      bailRing.rotation.y = t * 0.35;

      outerHalo.rotation.z = t * 0.18;
      innerHalo.rotation.z = -t * 0.24;

      satellites.forEach((sat, idx) => {
        const a = sat.phase + t * (idx % 2 === 0 ? 0.38 : -0.46);
        sat.mesh.position.set(
          Math.cos(a) * sat.radius,
          Math.sin(a * 1.2) * 0.65,
          Math.sin(a) * (sat.radius * 0.55)
        );
      });

      root.rotation.y += (targetRotY - root.rotation.y) * 0.05;
      root.rotation.x += (targetRotX - root.rotation.x) * 0.05;

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', onResize);
      pearlGeo.dispose();
      satPearlGeo.dispose();
      satGoldGeo.dispose();
      pearlMat.dispose();
      goldMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div className="hero__pearl3d" ref={hostRef} aria-hidden="true" />;
}

