import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { assiette, boisson, burger, eclairer, frites } from './plats3d.js';

// Scène 3D de la page de connexion : un burger sur son assiette, des frites et une boisson,
// qui tournent lentement. Elle suit légèrement la souris et reste immobile si l'utilisateur
// a demandé de réduire les animations.
export default function Scene3D() {
  const ref = useRef(null);

  useEffect(() => {
    const conteneur = ref.current;
    const immobile = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return undefined; // Pas de WebGL : la page reste utilisable sans la scène
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    conteneur.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    eclairer(scene);
    const sol = new THREE.Mesh(
      new THREE.CircleGeometry(6, 64),
      new THREE.ShadowMaterial({ opacity: 0.35 }),
    );
    sol.rotation.x = -Math.PI / 2;
    sol.receiveShadow = true;
    scene.add(sol);

    const plateau = new THREE.Group();
    const principal = new THREE.Group();
    principal.add(assiette({ rayon: 1.9 }));
    const b = burger();
    b.position.y = 0.2;
    principal.add(b);
    plateau.add(principal);

    const f = frites();
    f.scale.setScalar(0.85);
    f.position.set(-2.3, 0, -1.3);
    plateau.add(f);
    const d = boisson();
    d.scale.setScalar(0.85);
    d.position.set(2.2, 0, -1.5);
    d.rotation.y = -0.6;
    plateau.add(d);
    scene.add(plateau);

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    const cible = new THREE.Vector3(0, 0.9, -0.3);
    const souris = { x: 0, y: 0 };

    function taille() {
      const { clientWidth: w, clientHeight: h } = conteneur;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Recule la caméra sur les écrans étroits pour que tout reste visible
      camera.position.set(0, 4.4, w / h < 1.1 ? 14 : 11.5);
      camera.updateProjectionMatrix();
    }
    taille();
    const observateur = new ResizeObserver(taille);
    observateur.observe(conteneur);

    const bouger = (e) => {
      souris.x = (e.clientX / window.innerWidth - 0.5) * 2;
      souris.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', bouger);

    let image;
    const horloge = new THREE.Clock();
    function dessiner() {
      const t = horloge.getElapsedTime();
      plateau.rotation.y = immobile ? -0.35 : t * 0.25;
      principal.position.y = immobile ? 0 : Math.sin(t * 1.4) * 0.06;
      f.rotation.y = -plateau.rotation.y * 0.5;
      camera.position.x += (souris.x * 1.2 - camera.position.x) * 0.04;
      camera.lookAt(cible.x, cible.y - souris.y * 0.2, cible.z);
      renderer.render(scene, camera);
      if (!immobile) image = requestAnimationFrame(dessiner);
    }
    dessiner();

    return () => {
      cancelAnimationFrame(image);
      observateur.disconnect();
      window.removeEventListener('pointermove', bouger);
      scene.traverse((o) => {
        o.geometry?.dispose();
        [].concat(o.material || []).forEach((m) => {
          m.map?.dispose();
          m.dispose();
        });
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div className="scene-3d" ref={ref} aria-hidden="true" />;
}
