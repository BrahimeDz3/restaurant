// Modèles 3D des plats, construits avec des formes simples de three.js.
// Utilisés par la scène animée de la page de connexion. Les images des plats
// (web/public/plats/*.webp) sont des rendus de ces mêmes modèles.
import * as THREE from 'three';

// Générateur pseudo-aléatoire déterministe : le même plat a toujours le même aspect.
function hasard(graine) {
  let s = graine;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const mat = (color, options = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...options });

function ombre(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Forme de révolution à partir d'un profil [rayon, hauteur].
function revolution(points, materiau, segments = 64) {
  const geo = new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    segments,
  );
  geo.computeVertexNormals();
  return ombre(new THREE.Mesh(geo, materiau));
}

// Petites irrégularités pour que les aliments n'aient pas l'air parfaits.
function bosseler(geo, force, graine) {
  const r = hasard(graine);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const cache = new Map();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const cle = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (!cache.has(cle)) cache.set(cle, (r() - 0.5) * force);
    const d = cache.get(cle);
    v.addScaledVector(v.clone().normalize(), d);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function assiette({ rayon = 1.75, couleur = '#f3f2ee', bord = '#0e6b57' } = {}) {
  const g = new THREE.Group();
  const porcelaine = mat(couleur, { roughness: 0.25 });
  g.add(
    revolution(
      [
        [0, 0.02],
        [rayon * 0.62, 0.02],
        [rayon * 0.66, 0.06],
        [rayon * 0.92, 0.16],
        [rayon, 0.2],
        [rayon, 0.17],
        [rayon * 0.9, 0.12],
        [rayon * 0.64, 0.0],
        [0, -0.0],
      ],
      porcelaine,
    ),
  );
  // Filet coloré sur l'aile de l'assiette
  const filet = new THREE.Mesh(
    new THREE.TorusGeometry(rayon * 0.95, 0.012, 8, 96),
    mat(bord, { roughness: 0.4 }),
  );
  filet.rotation.x = Math.PI / 2;
  filet.position.y = 0.185;
  g.add(filet);
  return g;
}

export function bol({
  rayon = 1.35,
  hauteur = 0.85,
  couleur = '#f3f2ee',
  interieur = '#0e6b57',
} = {}) {
  const g = new THREE.Group();
  const ext = mat(interieur, { roughness: 0.35 });
  const int = mat(couleur, { roughness: 0.3, side: THREE.DoubleSide });
  g.add(
    revolution(
      [
        [0, 0],
        [rayon * 0.45, 0],
        [rayon * 0.48, 0.06],
        [rayon * 0.8, hauteur * 0.45],
        [rayon, hauteur],
      ],
      ext,
    ),
  );
  g.add(
    revolution(
      [
        [rayon * 0.97, hauteur],
        [rayon * 0.77, hauteur * 0.47],
        [rayon * 0.44, 0.1],
        [0, 0.08],
      ],
      int,
    ),
  );
  const levre = new THREE.Mesh(new THREE.TorusGeometry(rayon * 0.985, 0.03, 10, 96), int);
  levre.rotation.x = Math.PI / 2;
  levre.position.y = hauteur;
  g.add(levre);
  return g;
}

export function burger() {
  const g = new THREE.Group();
  const r = hasard(7);
  const pain = mat('#c98234', { roughness: 0.55 });
  const painClair = mat('#e9c58a', { roughness: 0.8 });

  const bas = revolution(
    [
      [0, 0],
      [0.95, 0],
      [1.05, 0.08],
      [1.08, 0.2],
      [1.02, 0.3],
      [0, 0.3],
    ],
    pain,
  );
  g.add(bas);
  const mieBas = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.02, 64), painClair);
  mieBas.position.y = 0.3;
  g.add(mieBas);

  // Steak haché, légèrement irrégulier
  const steak = new THREE.Mesh(
    bosseler(new THREE.CylinderGeometry(1.12, 1.1, 0.32, 48, 3), 0.05, 3),
    mat('#5b3322', { roughness: 0.95 }),
  );
  steak.position.y = 0.48;
  g.add(ombre(steak));

  // Tranche de fromage dont les coins retombent
  const fromageGeo = new THREE.PlaneGeometry(2.05, 2.05, 24, 24);
  fromageGeo.rotateX(-Math.PI / 2);
  const p = fromageGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const d = Math.sqrt(x * x + z * z);
    p.setY(i, d > 0.95 ? -Math.pow(d - 0.95, 1.6) * 0.9 : 0);
  }
  fromageGeo.computeVertexNormals();
  const fromage = new THREE.Mesh(
    fromageGeo,
    mat('#f2b323', { roughness: 0.35, side: THREE.DoubleSide }),
  );
  fromage.rotation.y = Math.PI / 4;
  fromage.position.y = 0.66;
  g.add(ombre(fromage));

  // Tomates
  const tomate = mat('#d6402b', { roughness: 0.3 });
  [
    [-0.42, 0.1],
    [0.45, -0.15],
  ].forEach(([x, z], i) => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 40), tomate);
    t.position.set(x, 0.74 + i * 0.02, z);
    g.add(ombre(t));
  });

  // Salade : un anneau ondulé
  const salade = new THREE.Mesh(
    new THREE.TorusGeometry(0.98, 0.14, 12, 120),
    mat('#6aa83a', { roughness: 0.5 }),
  );
  const sp = salade.geometry.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i);
    const y = sp.getY(i);
    const a = Math.atan2(y, x);
    const k = 1 + Math.sin(a * 14) * 0.09;
    sp.setXY(i, x * k, y * k);
    sp.setZ(i, sp.getZ(i) + Math.sin(a * 9) * 0.05);
  }
  salade.geometry.computeVertexNormals();
  salade.rotation.x = Math.PI / 2;
  salade.position.y = 0.84;
  g.add(ombre(salade));

  // Pain du dessus, bombé
  const haut = revolution(
    [
      [0, 0.9],
      [1.05, 0.9],
      [1.1, 0.98],
      [1.02, 1.18],
      [0.8, 1.42],
      [0.45, 1.58],
      [0, 1.62],
    ],
    pain,
  );
  g.add(haut);

  // Graines de sésame sur le dôme
  const sesame = mat('#f6e7c1', { roughness: 0.6 });
  const graineGeo = new THREE.SphereGeometry(0.045, 8, 6);
  graineGeo.scale(1, 0.45, 1.9);
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2;
    const rr = Math.sqrt(r()) * 0.88;
    const y = 1.62 - Math.pow(rr / 1.1, 2) * 0.62;
    const s = new THREE.Mesh(graineGeo, sesame);
    s.position.set(Math.cos(a) * rr, y + 0.02, Math.sin(a) * rr);
    s.lookAt(
      s.position
        .clone()
        .multiplyScalar(2)
        .setY(y + 3),
    );
    s.rotateZ(r() * Math.PI);
    g.add(s);
  }
  return g;
}

export function frites() {
  const g = new THREE.Group();
  const r = hasard(11);
  const cornet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.6, 1.4, 4, 1, true),
    mat('#b8322a', { roughness: 0.55, side: THREE.DoubleSide }),
  );
  cornet.rotation.y = Math.PI / 4;
  cornet.position.y = 0.7;
  g.add(ombre(cornet));
  const fond = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.02, 4), mat('#8f2620'));
  fond.rotation.y = Math.PI / 4;
  fond.position.y = 0.01;
  g.add(fond);
  // Bande safran sur le cornet
  const bande = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.715, 0.24, 4, 1, true),
    mat('#e3a21a', { roughness: 0.5, side: THREE.DoubleSide }),
  );
  bande.rotation.y = Math.PI / 4;
  bande.position.y = 0.85;
  bande.scale.setScalar(1.005);
  g.add(bande);

  const frite = mat('#f2c14e', { roughness: 0.65 });
  for (let i = 0; i < 34; i++) {
    const h = 1.1 + r() * 0.8;
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.13, h, 0.13), frite);
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 0.36;
    f.position.set(Math.cos(a) * d, 0.75 + h / 2 - 0.25, Math.sin(a) * d);
    f.rotation.set((r() - 0.5) * 0.3, r() * Math.PI, (r() - 0.5) * 0.3);
    g.add(ombre(f));
  }
  return g;
}

// Texture de grillade : rayures sombres sur une peau dorée
function textureGrill() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const grad = x.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#c97a32');
  grad.addColorStop(1, '#9c5422');
  x.fillStyle = grad;
  x.fillRect(0, 0, 256, 256);
  x.strokeStyle = 'rgba(45,20,8,0.85)';
  x.lineWidth = 9;
  for (let i = -256; i < 512; i += 44) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i + 140, 256);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function poulet() {
  const g = new THREE.Group();
  g.add(assiette());
  const r = hasard(5);
  const peau = mat('#ffffff', { map: textureGrill(), roughness: 0.45 });

  // Deux cuisses : une partie charnue et un os
  [
    [-0.3, 0.15, 0.4],
    [0.35, -0.25, -0.5],
  ].forEach(([x, z, rot]) => {
    const cuisse = new THREE.Group();
    const chair = new THREE.Mesh(bosseler(new THREE.SphereGeometry(0.5, 32, 24), 0.04, 9), peau);
    chair.scale.set(1.55, 0.62, 0.78);
    cuisse.add(ombre(chair));
    const os = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 0.7, 16),
      mat('#f1e4cc', { roughness: 0.5 }),
    );
    os.rotation.z = Math.PI / 2;
    os.position.x = 0.98;
    cuisse.add(ombre(os));
    const bout = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 16, 12),
      mat('#f1e4cc', { roughness: 0.5 }),
    );
    bout.position.x = 1.33;
    cuisse.add(ombre(bout));
    cuisse.position.set(x, 0.42, z);
    cuisse.rotation.y = rot;
    cuisse.rotation.z = 0.08;
    g.add(cuisse);
  });

  // Quartier de citron et persil
  const citron = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 24, 16, 0, Math.PI),
    mat('#f4d03f', { roughness: 0.4, side: THREE.DoubleSide }),
  );
  citron.rotation.set(-Math.PI / 2, 0, 0.6);
  citron.position.set(-1.0, 0.2, -0.65);
  g.add(ombre(citron));
  const persil = mat('#3f8f3a', { roughness: 0.5 });
  for (let i = 0; i < 14; i++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), persil);
    f.scale.set(1, 0.4, 1);
    f.position.set(0.9 + (r() - 0.5) * 0.5, 0.17, 0.75 + (r() - 0.5) * 0.4);
    g.add(ombre(f));
  }
  // Tomates cerises
  const tomate = mat('#d6402b', { roughness: 0.25 });
  [
    [1.05, 0.25],
    [0.8, 0.5],
  ].forEach(([x, z]) => {
    const t = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), tomate);
    t.position.set(x, 0.3, z);
    g.add(ombre(t));
  });
  return g;
}

export function pates() {
  const g = new THREE.Group();
  g.add(bol());
  const r = hasard(13);
  const sauce = new THREE.Mesh(
    new THREE.CylinderGeometry(1.08, 1.0, 0.06, 48),
    mat('#efe0b8', { roughness: 0.3 }),
  );
  sauce.position.y = 0.62;
  g.add(sauce);
  const pate = mat('#f0cf7c', { roughness: 0.45 });
  // Nid de tagliatelles : anneaux inclinés empilés en dôme
  for (let i = 0; i < 26; i++) {
    const rayon = 0.25 + r() * 0.55;
    const t = new THREE.Mesh(new THREE.TorusGeometry(rayon, 0.045, 8, 48), pate);
    t.scale.set(1, 1, 0.45);
    const a = r() * Math.PI * 2;
    const d = r() * 0.35;
    t.position.set(Math.cos(a) * d, 0.72 + r() * 0.35, Math.sin(a) * d);
    t.rotation.set(Math.PI / 2 + (r() - 0.5) * 0.9, r() * Math.PI, (r() - 0.5) * 0.9);
    g.add(ombre(t));
  }
  // Champignons et persil
  const champi = mat('#c9b18c', { roughness: 0.7 });
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      champi,
    );
    const a = (i / 6) * Math.PI * 2 + r();
    c.position.set(Math.cos(a) * 0.55, 1.02 + r() * 0.1, Math.sin(a) * 0.55);
    g.add(ombre(c));
  }
  const persil = mat('#3f8f3a', { roughness: 0.5 });
  for (let i = 0; i < 30; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.05), persil);
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 0.75;
    f.position.set(Math.cos(a) * d, 1.15 - d * 0.35, Math.sin(a) * d);
    g.add(f);
  }
  return g;
}

export function salade() {
  const g = new THREE.Group();
  g.add(bol({ interieur: '#e3a21a' }));
  const r = hasard(17);
  const verts = ['#5f9e35', '#79b843', '#4c8a2c', '#8cc755'].map((c) =>
    mat(c, { roughness: 0.5, side: THREE.DoubleSide }),
  );
  for (let i = 0; i < 40; i++) {
    const geo = new THREE.SphereGeometry(0.32, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3);
    bosseler(geo, 0.08, 100 + i);
    const f = new THREE.Mesh(geo, verts[i % verts.length]);
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 0.85;
    f.position.set(Math.cos(a) * d, 0.75 + (1 - d) * 0.35 + r() * 0.1, Math.sin(a) * d);
    f.rotation.set((r() - 0.5) * 1.6, r() * Math.PI, (r() - 0.5) * 1.6);
    g.add(ombre(f));
  }
  const tomate = mat('#d6402b', { roughness: 0.2 });
  for (let i = 0; i < 7; i++) {
    const t = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), tomate);
    const a = (i / 7) * Math.PI * 2;
    t.position.set(Math.cos(a) * 0.55, 1.08, Math.sin(a) * 0.55);
    g.add(ombre(t));
  }
  const olive = mat('#2b2622', { roughness: 0.25 });
  for (let i = 0; i < 6; i++) {
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), olive);
    o.scale.set(1, 0.8, 1.35);
    const a = r() * Math.PI * 2;
    o.position.set(Math.cos(a) * 0.3, 1.18, Math.sin(a) * 0.3);
    o.rotation.y = r() * Math.PI;
    g.add(ombre(o));
  }
  const concombre = mat('#d7e9b5', { roughness: 0.4 });
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 24), concombre);
    const a = r() * Math.PI * 2;
    c.position.set(Math.cos(a) * 0.7, 1.0, Math.sin(a) * 0.7);
    c.rotation.set((r() - 0.5) * 0.8, 0, (r() - 0.5) * 0.8);
    g.add(ombre(c));
  }
  return g;
}

// Texture de canette : bandes aux couleurs de l'application et la contenance (aucune marque)
function textureCanette() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#0e6b57';
  x.fillRect(0, 0, 512, 256);
  x.fillStyle = '#e3a21a';
  x.fillRect(0, 150, 512, 34);
  x.fillStyle = '#f6efe0';
  x.font = 'bold 70px sans-serif';
  x.textAlign = 'center';
  x.fillText('33 cl', 256, 120);
  x.fillText('33 cl', 0, 120);
  x.fillText('33 cl', 512, 120);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function boisson() {
  const g = new THREE.Group();
  const corps = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 1.8, 64, 1, true),
    mat('#ffffff', { map: textureCanette(), metalness: 0.35, roughness: 0.3 }),
  );
  corps.position.y = 1.05;
  corps.rotation.y = 0.5;
  g.add(ombre(corps));
  const metal = mat('#c9ced1', { metalness: 0.9, roughness: 0.25 });
  g.add(
    revolution(
      [
        [0, 0],
        [0.42, 0],
        [0.55, 0.15],
        [0.55, 0.15],
      ],
      metal,
    ),
  );
  g.add(
    revolution(
      [
        [0.55, 1.95],
        [0.46, 2.12],
        [0.47, 2.16],
        [0.4, 2.15],
        [0, 2.13],
      ],
      metal,
    ),
  );
  const languette = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.015, 0.12), metal);
  languette.position.set(0.08, 2.17, 0);
  g.add(languette);
  // Verre avec glaçons à côté
  const verre = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.36, 1.1, 48, 1, true),
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.05,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  verre.position.set(1.1, 0.55, 0.35);
  g.add(verre);
  const liquide = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.35, 0.75, 48),
    mat('#e9a33a', { roughness: 0.15 }),
  );
  liquide.position.set(1.1, 0.4, 0.35);
  g.add(liquide);
  const glace = new THREE.MeshPhysicalMaterial({
    color: '#eaf6f9',
    roughness: 0.1,
    transparent: true,
    opacity: 0.7,
  });
  [
    [1.0, 0.82, 0.3],
    [1.2, 0.85, 0.42],
  ].forEach(([x, y, z], i) => {
    const q = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), glace);
    q.position.set(x, y, z);
    q.rotation.set(i, i * 0.7, 0.3);
    g.add(q);
  });
  return g;
}

// Image par défaut pour un nouveau plat : une assiette sous cloche
export function cloche() {
  const g = new THREE.Group();
  g.add(assiette());
  const inox = mat('#dfe4e5', { metalness: 0.35, roughness: 0.22 });
  g.add(
    revolution(
      [
        [1.4, 0.2],
        [1.38, 0.45],
        [1.22, 0.95],
        [0.92, 1.32],
        [0.5, 1.55],
        [0, 1.62],
      ],
      inox,
    ),
  );
  const poignee = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 24, 16),
    mat('#e3a21a', { metalness: 0.6, roughness: 0.3 }),
  );
  poignee.position.y = 1.74;
  g.add(ombre(poignee));
  return g;
}

export const PLATS_3D = { burger, frites, poulet, pates, salade, boisson, cloche };

// Lumière douce d'un studio photo, commune aux images et à la scène animée.
export function eclairer(scene) {
  scene.add(new THREE.HemisphereLight('#ffffff', '#d8e5df', 1.1));
  const cle = new THREE.DirectionalLight('#fff4e0', 2.6);
  cle.position.set(4, 8, 5);
  cle.castShadow = true;
  cle.shadow.mapSize.set(2048, 2048);
  cle.shadow.camera.left = cle.shadow.camera.bottom = -4;
  cle.shadow.camera.right = cle.shadow.camera.top = 4;
  cle.shadow.radius = 6;
  cle.shadow.bias = -0.0004;
  scene.add(cle);
  const contre = new THREE.DirectionalLight('#cfe8ff', 1.2);
  contre.position.set(-5, 4, -4);
  scene.add(contre);
}
