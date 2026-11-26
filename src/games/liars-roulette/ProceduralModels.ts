/**
 * ProceduralModels — Tüm 3D modeller prosedürel Three.js geometrileri + CanvasTexture ile üretilir.
 * Harici .glb / görsel dosyası KULLANILMAZ (404 riski yok).
 *
 * Koordinat sistemi: her koltuğun yerel çerçevesi (seat-local):
 *   +z = masa merkezinden oyuncuya doğru (dışa), -z = masanın merkezi, +x = oyuncunun sağı, +y = yukarı.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// ---------------------------------------------------------------- sabitler
export const TABLE_Y = 0.78;
export const TABLE_R = 2.3;
export const EYE_Z = 3.0;
export const EYE_Y = 1.35;
export const CUP_Z = 1.45;
export const CUP_R = 0.27;
export const CUP_H = 0.5;
export const DIE_SIZE = 0.09;
export const GUN_REST = new THREE.Vector3(0.55, TABLE_Y + 0.035, 1.9);

// ---------------------------------------------------------------- yardımcılar
function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function canvasTexture(
  c: HTMLCanvasElement,
  opts: { srgb?: boolean; repeat?: [number, number]; aniso?: number } = {}
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  t.anisotropy = opts.aniso ?? 8;
  t.needsUpdate = true;
  return t;
}

function speckle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  color: string,
  alpha: number,
  minS: number,
  maxS: number
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  for (let i = 0; i < count; i++) {
    const s = minS + Math.random() * (maxS - minS);
    ctx.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
  ctx.restore();
}

function std(
  color: number | string,
  rough = 0.7,
  metal = 0,
  extra: Partial<THREE.MeshStandardMaterialParameters> = {}
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: rough,
    metalness: metal,
    ...extra,
  });
}

// ---------------------------------------------------------------- dokular
const PIPS: Record<number, [number, number][]> = {
  2: [
    [0.28, 0.28],
    [0.72, 0.72],
  ],
  3: [
    [0.26, 0.26],
    [0.5, 0.5],
    [0.74, 0.74],
  ],
  4: [
    [0.28, 0.28],
    [0.72, 0.28],
    [0.28, 0.72],
    [0.72, 0.72],
  ],
  5: [
    [0.28, 0.28],
    [0.72, 0.28],
    [0.5, 0.5],
    [0.28, 0.72],
    [0.72, 0.72],
  ],
  6: [
    [0.3, 0.24],
    [0.3, 0.5],
    [0.3, 0.76],
    [0.7, 0.24],
    [0.7, 0.5],
    [0.7, 0.76],
  ],
};

function starPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outer: number,
  inner: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** Zar yüzü dokusu (512px). 1 → parlak altın JOKER yıldızı. */
export function makeDiceFaceTexture(value: number): THREE.CanvasTexture {
  const S = 512;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d")!;
  const bg = ctx.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S * 0.75);
  if (value === 1) {
    bg.addColorStop(0, "#efe2bd");
    bg.addColorStop(1, "#cdb98a");
  } else {
    bg.addColorStop(0, "#f4ecd6");
    bg.addColorStop(1, "#d6c8a2");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);
  speckle(ctx, S, S, 2600, "#8a7a55", 0.07, 1, 3);
  speckle(ctx, S, S, 1200, "#ffffff", 0.08, 1, 3);
  // yuvarlatılmış iç çerçeve
  ctx.strokeStyle = "rgba(90,70,40,0.25)";
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, S - 28, S - 28);

  if (value === 1) {
    // koyu bordo yuva + altın yıldız
    const ring = ctx.createRadialGradient(S / 2, S / 2, 60, S / 2, S / 2, 215);
    ring.addColorStop(0, "#3b0d14");
    ring.addColorStop(1, "#1b0508");
    ctx.fillStyle = ring;
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, 205, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e7b73b";
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.save();
    ctx.shadowColor = "rgba(255,200,60,0.9)";
    ctx.shadowBlur = 36;
    const g = ctx.createLinearGradient(100, 90, 410, 420);
    g.addColorStop(0, "#fff2a8");
    g.addColorStop(0.45, "#ffc926");
    g.addColorStop(1, "#b97800");
    ctx.fillStyle = g;
    starPath(ctx, S / 2, S / 2 + 8, 165, 70);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "#7a4d00";
    ctx.lineWidth = 5;
    starPath(ctx, S / 2, S / 2 + 8, 165, 70);
    ctx.stroke();
  } else {
    const pips = PIPS[value] ?? [];
    pips.forEach(([px, py]) => {
      const x = px * S;
      const y = py * S;
      const g = ctx.createRadialGradient(x - 10, y - 10, 4, x, y, 52);
      g.addColorStop(0, "#4a3d33");
      g.addColorStop(1, "#0d0a08");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 50, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  return canvasTexture(c);
}

export function makeFeltTexture(): THREE.CanvasTexture {
  const S = 1024;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S / 2);
  g.addColorStop(0, "#27402f"); // aşınmış, açık orta
  g.addColorStop(0.35, "#1b3626");
  g.addColorStop(1, "#0d2518");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  speckle(ctx, S, S, 26000, "#000000", 0.07, 1, 2);
  speckle(ctx, S, S, 16000, "#6e8a76", 0.06, 1, 2);
  // aşınma lekeleri
  for (let i = 0; i < 40; i++) {
    const x = S / 2 + (Math.random() - 0.5) * 380;
    const y = S / 2 + (Math.random() - 0.5) * 380;
    const r = 20 + Math.random() * 60;
    const gg = ctx.createRadialGradient(x, y, 0, x, y, r);
    gg.addColorStop(0, "rgba(120,140,120,0.10)");
    gg.addColorStop(1, "rgba(120,140,120,0)");
    ctx.fillStyle = gg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.strokeStyle = "rgba(214,170,70,0.35)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.43, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.1, 0, Math.PI * 2);
  ctx.stroke();
  return canvasTexture(c);
}

export function makeWoodTexture(
  base = "#2a170d",
  repeat: [number, number] = [2, 2]
): THREE.CanvasTexture {
  const S = 512;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 220; i++) {
    const y = Math.random() * S;
    ctx.strokeStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "120,70,30"},${
      0.05 + Math.random() * 0.1
    })`;
    ctx.lineWidth = 0.5 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(S * 0.3, y + (Math.random() - 0.5) * 14, S * 0.7, y + (Math.random() - 0.5) * 14, S, y);
    ctx.stroke();
  }
  speckle(ctx, S, S, 1500, "#000", 0.1, 1, 2);
  return canvasTexture(c, { repeat });
}

export function makeLeatherTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const c = makeCanvas(W, H);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#47281a";
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const r = 3 + Math.random() * 12;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = Math.random() < 0.5;
    g.addColorStop(0, dark ? "rgba(20,8,3,0.22)" : "rgba(150,90,50,0.16)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  speckle(ctx, W, H, 9000, "#000", 0.1, 1, 2);
  // dikiş sıraları (kupanın üst/alt bantları)
  ctx.fillStyle = "#d3ac70";
  ctx.shadowColor = "rgba(0,0,0,0.8)";
  ctx.shadowBlur = 3;
  const dashes = 64;
  [H * 0.1, H * 0.9, H * 0.52].forEach((y) => {
    for (let i = 0; i < dashes; i++) {
      const x = (i / dashes) * W + 4;
      ctx.fillRect(x, y - 2.5, (W / dashes) * 0.55, 5);
    }
  });
  return canvasTexture(c);
}

export function makeFeltInnerTexture(): THREE.CanvasTexture {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#5a0f1d";
  ctx.fillRect(0, 0, S, S);
  speckle(ctx, S, S, 5000, "#000", 0.14, 1, 2);
  speckle(ctx, S, S, 3000, "#b0334a", 0.12, 1, 2);
  return canvasTexture(c, { repeat: [3, 2] });
}

export function makeNeonTexture(
  text: string,
  color: string,
  w = 1024,
  h = 256
): THREE.CanvasTexture {
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);
  ctx.font = `900 ${h * 0.5}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = color;
  ctx.shadowBlur = 40;
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, h / 2);
  ctx.shadowBlur = 14;
  ctx.fillStyle = "#ffffff";
  ctx.globalAlpha = 0.85;
  ctx.fillText(text, w / 2, h / 2);
  return canvasTexture(c);
}

function makeBrickTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#120d0b";
  ctx.fillRect(0, 0, S, S);
  const bw = 64;
  const bh = 32;
  for (let row = 0; row < S / bh; row++) {
    for (let col = 0; col < S / bw + 1; col++) {
      const x = col * bw + (row % 2 ? bw / 2 : 0);
      const l = 10 + Math.random() * 10;
      ctx.fillStyle = `hsl(14, 28%, ${l}%)`;
      ctx.fillRect(x + 2, row * bh + 2, bw - 4, bh - 4);
    }
  }
  speckle(ctx, S, S, 4000, "#000", 0.2, 1, 3);
  return canvasTexture(c, { repeat: [10, 2.2] });
}

// ---------------------------------------------------------------- ModelKit
export interface ModelKit {
  diceGeo: THREE.BufferGeometry;
  diceTextures: THREE.CanvasTexture[]; // index 1..6
  leather: THREE.CanvasTexture;
  feltInner: THREE.CanvasTexture;
}

export function createModelKit(): ModelKit {
  const diceTextures: THREE.CanvasTexture[] = [];
  for (let v = 1; v <= 6; v++) diceTextures[v] = makeDiceFaceTexture(v);
  return {
    diceGeo: new RoundedBoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE, 4, 0.014),
    diceTextures,
    leather: makeLeatherTexture(),
    feltInner: makeFeltInnerTexture(),
  };
}

// ---------------------------------------------------------------- ZAR
/** BoxGeometry yüz sırası: +x, -x, +y, -y, +z, -z  → bu yüzlerdeki sayılar (karşılıklı toplam 7) */
const FACE_VALUES = [2, 5, 1, 6, 3, 4];
const FACE_NORMALS = [
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, -1, 0),
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(0, 0, -1),
];
const UP = new THREE.Vector3(0, 1, 0);

/** Üst yüzü `value` olan ve Y ekseninde `yaw` kadar döndürülmüş quaternion. */
export function dieQuaternion(value: number, yaw: number): THREE.Quaternion {
  const idx = FACE_VALUES.indexOf(value);
  const n = FACE_NORMALS[Math.max(0, idx)];
  const q = new THREE.Quaternion().setFromUnitVectors(n, UP);
  const yawQ = new THREE.Quaternion().setFromAxisAngle(UP, yaw);
  return yawQ.multiply(q);
}

export interface DieMesh extends THREE.Mesh {
  userData: { mats: THREE.MeshStandardMaterial[]; value: number };
}

export function createDie(kit: ModelKit): DieMesh {
  const mats = FACE_VALUES.map(
    (v) =>
      new THREE.MeshStandardMaterial({
        map: kit.diceTextures[v],
        roughness: 0.38,
        metalness: 0.04,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 1,
      })
  );
  const mesh = new THREE.Mesh(kit.diceGeo, mats) as unknown as DieMesh;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { mats, value: 1 };
  return mesh;
}

export function setDieGlow(
  die: DieMesh,
  color: number | null,
  intensity = 0.9
): void {
  die.userData.mats.forEach((m) => {
    if (color === null) {
      m.emissive.setHex(0x000000);
    } else {
      m.emissive.setHex(color);
      m.emissiveIntensity = intensity;
    }
  });
}

// ---------------------------------------------------------------- KUPA
export interface CupRig {
  /** Uzak kenar (masaya değen halka merkezi) pivotu — eğilme buradan olur */
  pivot: THREE.Group;
  body: THREE.Group;
}

export function createCup(kit: ModelKit): CupRig {
  // Ters çevrilmiş (ağzı aşağı) konik deri kupa
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, CUP_H),
    new THREE.Vector2(0.15, CUP_H),
    new THREE.Vector2(0.205, CUP_H - 0.02),
    new THREE.Vector2(0.222, CUP_H - 0.08),
    new THREE.Vector2(0.236, CUP_H * 0.5),
    new THREE.Vector2(0.255, 0.1),
    new THREE.Vector2(CUP_R, 0.0),
  ];
  const outerGeo = new THREE.LatheGeometry(pts, 48);
  const leatherMat = new THREE.MeshStandardMaterial({
    map: kit.leather,
    bumpMap: kit.leather,
    bumpScale: 2,
    roughness: 0.62,
    metalness: 0.05,
    color: 0xffffff,
  });
  const outer = new THREE.Mesh(outerGeo, leatherMat);
  outer.castShadow = true;
  outer.receiveShadow = true;

  const innerPts = pts.map((p) => new THREE.Vector2(p.x * 0.93, p.y * 0.985));
  const inner = new THREE.Mesh(
    new THREE.LatheGeometry(innerPts, 40),
    new THREE.MeshStandardMaterial({
      map: kit.feltInner,
      roughness: 1,
      side: THREE.BackSide,
    })
  );
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(CUP_R - 0.002, 0.012, 10, 48),
    std(0x2a160c, 0.5, 0.1)
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.006;
  // üst altın perçin halkası
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.237, 0.007, 8, 40),
    std(0xb8892f, 0.35, 0.85)
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = CUP_H * 0.5;

  const body = new THREE.Group();
  body.add(outer, inner, rim, band);
  // pivot: kupanın ARKA (uzak = -z yönü, masa merkezine bakan) kenarı değil; oyuncudan uzak kenar
  body.position.z = CUP_R;
  const pivot = new THREE.Group();
  pivot.add(body);
  return { pivot, body };
}

// ---------------------------------------------------------------- ALTIPATLAR
export interface RevolverRig {
  group: THREE.Group;
  cylinderPivot: THREE.Group;
  hammerPivot: THREE.Group;
  muzzle: THREE.Object3D;
  grip: THREE.Object3D;
}

export function createRevolver(): RevolverRig {
  const metal = std(0x9a9ca3, 0.3, 0.95);
  const darkMetal = std(0x3a3c42, 0.4, 0.9);
  const wood = std(0x4a2a16, 0.55, 0.05);
  const group = new THREE.Group();

  const add = (m: THREE.Mesh, cast = true) => {
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // gövde (frame)
  add(new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.05, 0.1), metal)).position.set(0, 0.0, 0.03);
  // namlu (-z'ye uzanır)
  const barrel = add(
    new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.17, 16), metal)
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.012, -0.115);
  // üst nişan şeridi
  add(new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.17), darkMetal)).position.set(0, 0.03, -0.1);
  // arpacık
  add(new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.012, 0.008), darkMetal)).position.set(0, 0.04, -0.195);
  // tutamak
  const grip = add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.045), wood));
  grip.position.set(0, -0.07, 0.085);
  grip.rotation.x = -0.35;
  // tetik muhafazası
  const guard = add(new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0035, 8, 20, Math.PI), metal));
  guard.rotation.set(0, Math.PI / 2, Math.PI);
  guard.position.set(0, -0.027, 0.045);
  // tetik
  add(new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.02, 0.006), darkMetal)).position.set(0, -0.02, 0.045);

  // 6 yuvalı silindir (z ekseni etrafında döner)
  const cylinderPivot = new THREE.Group();
  cylinderPivot.position.set(0, 0.012, -0.02);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 24), metal);
  drum.rotation.x = Math.PI / 2;
  drum.castShadow = true;
  cylinderPivot.add(drum);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const hole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0072, 0.0072, 0.062, 10),
      std(0x050505, 0.9, 0)
    );
    hole.rotation.x = Math.PI / 2;
    hole.position.set(Math.cos(a) * 0.019, Math.sin(a) * 0.019, 0);
    cylinderPivot.add(hole);
  }
  group.add(cylinderPivot);

  // horoz
  const hammerPivot = new THREE.Group();
  hammerPivot.position.set(0, 0.026, 0.078);
  const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.03, 0.012), darkMetal);
  hammer.position.set(0, 0.012, 0.004);
  hammer.castShadow = true;
  hammerPivot.add(hammer);
  group.add(hammerPivot);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.012, -0.205);
  group.add(muzzle);
  const gripPt = new THREE.Object3D();
  gripPt.position.set(0, -0.09, 0.09);
  group.add(gripPt);
  return { group, cylinderPivot, hammerPivot, muzzle, grip: gripPt };
}

// ---------------------------------------------------------------- AVATAR
export const CHARACTER_NAMES = [
  "Alien",
  "Kurt",
  "İskelet",
  "Tilki",
  "Kuzgun",
  "Robot",
];
const SKIN = [0x6fbf73, 0x7b8089, 0xe8e4d4, 0xe07a2b, 0x15171c, 0x8a99a8];

export interface ArmRig {
  upper: THREE.Mesh;
  fore: THREE.Mesh;
  elbow: THREE.Mesh;
}

export interface AvatarRig {
  /** Gövde + kafa — sahibinin kamerasında gizlenir (Layers) */
  bodyGroup: THREE.Group;
  head: THREE.Group;
  torso: THREE.Mesh;
  /** Eller ve kollar — ortak katmanda (sahibi dahil herkes görür) */
  handsGroup: THREE.Group;
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  leftArm: ArmRig;
  rightArm: ArmRig;
  shoulderL: THREE.Vector3;
  shoulderR: THREE.Vector3;
  headBase: THREE.Vector3;
}

function buildHead(kind: number): THREE.Group {
  const g = new THREE.Group();
  const skin = SKIN[kind];
  const sh = (m: THREE.Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const sphere = (r: number, mat: THREE.Material, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), mat);
    m.scale.set(sx, sy, sz);
    return m;
  };
  const black = std(0x050505, 0.3, 0.2);
  switch (kind) {
    case 0: {
      // ALIEN
      sh(sphere(0.15, std(skin, 0.45, 0.1), 1, 1.28, 1));
      [-1, 1].forEach((s) => {
        const eye = sh(sphere(0.06, std(0x020202, 0.08, 0.6), 0.75, 1.5, 0.35));
        eye.position.set(s * 0.075, 0.025, -0.125);
        eye.rotation.z = s * 0.45;
      });
      const mouth = sh(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.006, 0.01), black));
      mouth.position.set(0, -0.1, -0.135);
      break;
    }
    case 1: {
      // KURT
      sh(sphere(0.165, std(skin, 0.85), 1, 0.95, 1.05));
      const snout = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.07, 0.17, 14), std(0x9a9ea6, 0.85)));
      snout.rotation.x = -Math.PI / 2;
      snout.position.set(0, -0.04, -0.2);
      const nose = sh(sphere(0.022, black));
      nose.position.set(0, -0.025, -0.29);
      [-1, 1].forEach((s) => {
        const ear = sh(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 4), std(0x5e626a, 0.9)));
        ear.position.set(s * 0.1, 0.17, 0.0);
        ear.rotation.z = -s * 0.25;
        const eye = sh(sphere(0.02, std(0xffcc33, 0.2, 0, { emissive: 0x553300 })));
        eye.position.set(s * 0.07, 0.04, -0.15);
      });
      break;
    }
    case 2: {
      // İSKELET
      sh(sphere(0.155, std(skin, 0.7), 1, 1.05, 1.02));
      [-1, 1].forEach((s) => {
        const eye = sh(sphere(0.04, black, 1, 1.15, 0.5));
        eye.position.set(s * 0.065, 0.02, -0.14);
      });
      const nose = sh(new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.04, 3), black));
      nose.position.set(0, -0.04, -0.15);
      nose.rotation.x = Math.PI;
      const jaw = sh(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.12), std(skin, 0.7)));
      jaw.position.set(0, -0.145, -0.06);
      for (let i = -3; i <= 3; i++) {
        const t = sh(new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.05, 0.004), black));
        t.position.set(i * 0.02, -0.12, -0.125);
      }
      break;
    }
    case 3: {
      // TİLKİ
      sh(sphere(0.155, std(skin, 0.8), 1.05, 0.95, 1));
      const snout = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.075, 0.17, 14), std(0xf4eadb, 0.8)));
      snout.rotation.x = -Math.PI / 2;
      snout.position.set(0, -0.045, -0.19);
      const nose = sh(sphere(0.018, black));
      nose.position.set(0, -0.03, -0.28);
      [-1, 1].forEach((s) => {
        const ear = sh(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.17, 4), std(skin, 0.8)));
        ear.position.set(s * 0.095, 0.18, 0.0);
        ear.rotation.z = -s * 0.2;
        const tip = sh(new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 4), black));
        tip.position.set(s * 0.108, 0.235, 0.0);
        tip.rotation.z = -s * 0.2;
        const cheek = sh(sphere(0.06, std(0xf4eadb, 0.8), 1, 0.7, 0.8));
        cheek.position.set(s * 0.1, -0.06, -0.09);
        const eye = sh(sphere(0.016, black));
        eye.position.set(s * 0.065, 0.035, -0.145);
      });
      break;
    }
    case 4: {
      // KUZGUN
      sh(sphere(0.15, std(skin, 0.35, 0.3), 1, 1, 1.05));
      const beak = sh(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 14), std(0x2d2d34, 0.35, 0.3)));
      beak.rotation.x = -Math.PI / 2;
      beak.position.set(0, -0.015, -0.24);
      const tuft = sh(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 6), std(skin, 0.4, 0.3)));
      tuft.position.set(0, 0.17, 0.05);
      tuft.rotation.x = 0.5;
      [-1, 1].forEach((s) => {
        const eye = sh(sphere(0.022, std(0xffc400, 0.2, 0, { emissive: 0x664400 })));
        eye.position.set(s * 0.085, 0.045, -0.12);
      });
      break;
    }
    default: {
      // ROBOT
      sh(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.27), std(skin, 0.35, 0.85)));
      const visor = sh(new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.07, 0.02), std(0x00e5ff, 0.2, 0, { emissive: 0x00e5ff, emissiveIntensity: 1.4 })));
      visor.position.set(0, 0.03, -0.138);
      const grill = sh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.01), black));
      grill.position.set(0, -0.08, -0.138);
      const ant = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8), std(0x555a60, 0.4, 0.9)));
      ant.position.set(0, 0.2, 0);
      const tip = sh(sphere(0.02, std(0xff2222, 0.3, 0, { emissive: 0xff0000, emissiveIntensity: 1.2 })));
      tip.position.set(0, 0.27, 0);
      [-1, 1].forEach((s) => {
        const bolt = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 12), std(0x555a60, 0.4, 0.9)));
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(s * 0.17, 0, 0);
      });
      break;
    }
  }
  return g;
}

function createHand(kind: number): THREE.Group {
  const g = new THREE.Group();
  const mat = std(SKIN[kind] === 0x15171c ? 0x2a2c33 : SKIN[kind], 0.7, kind === 5 ? 0.8 : 0);
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.03, 0.09), mat);
  palm.castShadow = true;
  g.add(palm);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.05, 4, 8), mat);
    f.rotation.x = Math.PI / 2;
    f.position.set(-0.027 + i * 0.018, 0, -0.075);
    f.castShadow = true;
    g.add(f);
  }
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.04, 4, 8), mat);
  thumb.rotation.set(Math.PI / 2, 0, -0.7);
  thumb.position.set(0.045, 0, -0.03);
  g.add(thumb);
  return g;
}

function createArm(color: number): ArmRig {
  const mat = std(color, 0.85);
  const mk = (r: number) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.88, 1, 12), mat);
    m.castShadow = true;
    return m;
  };
  const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), mat);
  elbow.castShadow = true;
  return { upper: mk(0.058), fore: mk(0.048), elbow };
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _m = new THREE.Vector3();

function placeSegment(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void {
  _m.copy(a).add(b).multiplyScalar(0.5);
  mesh.position.copy(_m);
  _a.copy(b).sub(a);
  const len = Math.max(0.001, _a.length());
  mesh.quaternion.setFromUnitVectors(UP, _a.multiplyScalar(1 / len));
  mesh.scale.set(1, len, 1);
}

/** Omuz → el arası iki parçalı (dirsekli) kolu yerleştirir. */
export function poseArm(
  arm: ArmRig,
  shoulder: THREE.Vector3,
  hand: THREE.Vector3,
  side: number
): void {
  _b.copy(shoulder).add(hand).multiplyScalar(0.5);
  _b.x += side * 0.13;
  _b.y -= 0.17;
  _b.z += 0.1;
  const elbowPos = _b.clone();
  placeSegment(arm.upper, shoulder, elbowPos);
  placeSegment(arm.fore, elbowPos, hand);
  arm.elbow.position.copy(elbowPos);
}

export function createAvatar(kind: number, shirtHex: string): AvatarRig {
  const k = ((kind % 6) + 6) % 6;
  const shirt = new THREE.Color(shirtHex).multiplyScalar(0.55).getHex();
  const bodyGroup = new THREE.Group();
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.21, 0.36, 8, 16),
    std(shirt, 0.85)
  );
  torso.scale.set(1.25, 1, 0.78);
  torso.position.set(0, 0.98, 3.4);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.1, 0.03, 8, 20),
    std(new THREE.Color(shirtHex).multiplyScalar(0.8).getHex(), 0.8)
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.27, 3.38);
  bodyGroup.add(collar);
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.06, 0.12, 10),
    std(SKIN[k], 0.7)
  );
  neck.position.set(0, 1.3, 3.32);
  bodyGroup.add(neck);
  const headBase = new THREE.Vector3(0, 1.44, 3.22);
  const head = buildHead(k);
  head.position.copy(headBase);
  bodyGroup.add(head);

  const handsGroup = new THREE.Group();
  const leftHand = createHand(k);
  const rightHand = createHand(k);
  leftHand.scale.x = -1;
  const armColor = shirt;
  const leftArm = createArm(armColor);
  const rightArm = createArm(armColor);
  handsGroup.add(
    leftArm.upper,
    leftArm.fore,
    leftArm.elbow,
    rightArm.upper,
    rightArm.fore,
    rightArm.elbow,
    leftHand,
    rightHand
  );
  return {
    bodyGroup,
    head,
    torso,
    handsGroup,
    leftHand,
    rightHand,
    leftArm,
    rightArm,
    shoulderL: new THREE.Vector3(-0.3, 1.12, 3.38),
    shoulderR: new THREE.Vector3(0.3, 1.12, 3.38),
    headBase,
  };
}

export function createChair(): THREE.Group {
  const g = new THREE.Group();
  const leather = std(0x1c1210, 0.6, 0.1);
  const iron = std(0x1a1a1c, 0.5, 0.8);
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 24), leather);
  seat.position.set(0, 0.5, 3.35);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.7, 0.07), leather);
  back.position.set(0, 0.95, 3.68);
  back.rotation.x = -0.08;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.46, 8), iron);
  post.position.set(0, 0.25, 3.35);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.03, 20), iron);
  foot.position.set(0, 0.015, 3.35);
  [seat, back, post, foot].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  });
  return g;
}

// ---------------------------------------------------------------- MASA
export function createTable(): THREE.Group {
  const g = new THREE.Group();
  const felt = new THREE.Mesh(
    new THREE.CylinderGeometry(TABLE_R, TABLE_R, 0.06, 8, 1),
    [
      std(0x20120a, 0.7),
      new THREE.MeshStandardMaterial({ map: makeFeltTexture(), roughness: 1, metalness: 0 }),
      std(0x120a05, 0.8),
    ]
  );
  felt.position.y = TABLE_Y - 0.03;
  felt.receiveShadow = true;
  felt.castShadow = true;
  g.add(felt);

  // koyu ahşap kenar (sekizgen halka)
  const oct = (r: number) => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pts.push(new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r));
    }
    return pts;
  };
  const shape = new THREE.Shape(oct(TABLE_R + 0.22));
  shape.holes.push(new THREE.Path(oct(TABLE_R - 0.02).reverse()));
  const rim = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelSize: 0.03,
      bevelThickness: 0.03,
      bevelSegments: 3,
    }),
    new THREE.MeshStandardMaterial({
      map: makeWoodTexture("#2b170b", [3, 1]),
      roughness: 0.45,
      metalness: 0.05,
    })
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = TABLE_Y - 0.075;
  rim.castShadow = true;
  rim.receiveShadow = true;
  g.add(rim);

  // gövde / ayak
  const woodMat = new THREE.MeshStandardMaterial({
    map: makeWoodTexture("#241208", [1, 2]),
    roughness: 0.55,
  });
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, TABLE_Y - 0.06, 8), woodMat);
  ped.position.y = (TABLE_Y - 0.06) / 2;
  ped.castShadow = true;
  g.add(ped);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 0.08, 8), woodMat);
  base.position.y = 0.04;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);
  g.rotation.y = Math.PI / 8;
  return g;
}

// ---------------------------------------------------------------- LAMBA
export interface LampRig {
  /** Tavandaki sabit noktada sallanan grup */
  pivot: THREE.Group;
  spot: THREE.SpotLight;
  bulb: THREE.Mesh;
  bulbMat: THREE.MeshStandardMaterial;
}

export function createLamp(): LampRig {
  const pivot = new THREE.Group();
  pivot.position.set(0, 5.6, 0);
  const len = 5.6 - 3.3;
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, len, 6),
    std(0x050505, 0.8)
  );
  cord.position.y = -len / 2;
  pivot.add(cord);
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.62, 0.38, 28, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x1d2a24,
      roughness: 0.4,
      metalness: 0.7,
      side: THREE.DoubleSide,
    })
  );
  shade.position.y = -len - 0.05;
  shade.castShadow = false;
  pivot.add(shade);
  const rimM = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.015, 8, 36),
    std(0x8a6a2a, 0.3, 0.9)
  );
  rimM.rotation.x = Math.PI / 2;
  rimM.position.y = -len - 0.24;
  pivot.add(rimM);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffd9a0,
    emissive: 0xffa43a,
    emissiveIntensity: 3,
    roughness: 0.3,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), bulbMat);
  bulb.position.y = -len - 0.18;
  pivot.add(bulb);

  const spot = new THREE.SpotLight(0xffb454, 95, 14, 0.78, 0.55, 1.6);
  spot.position.set(0, -len - 0.2, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.bias = -0.0004;
  spot.shadow.normalBias = 0.02;
  spot.shadow.camera.near = 0.5;
  spot.shadow.camera.far = 9;
  spot.target.position.set(0, -len - 0.2 - 4, 0);
  pivot.add(spot, spot.target);
  return { pivot, spot, bulb, bulbMat };
}

// ---------------------------------------------------------------- ODA
export function createRoom(): THREE.Group {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(16, 48),
    new THREE.MeshStandardMaterial({
      map: makeWoodTexture("#150c07", [8, 8]),
      roughness: 0.6,
      metalness: 0.1,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);

  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(11, 11, 7, 48, 1, true),
    new THREE.MeshStandardMaterial({
      map: makeBrickTexture(),
      roughness: 0.95,
      side: THREE.BackSide,
    })
  );
  wall.position.y = 3.5;
  g.add(wall);
  const ceil = new THREE.Mesh(
    new THREE.CircleGeometry(11, 32),
    std(0x070504, 1)
  );
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = 7;
  g.add(ceil);

  // duvar rafı + şişeler
  const shelfMat = std(0x2a1709, 0.6);
  const bottleColors = [0x1f5a2d, 0x6b3a14, 0x2a3a66, 0x5a1620, 0x7a6a22];
  for (let s = 0; s < 3; s++) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(5, 0.05, 0.4), shelfMat);
    const a = 0; // referans, aşağıda döndürülecek
    void a;
    shelf.position.set(0, 1.5 + s * 0.9, 10.45);
    shelf.userData.shelf = true;
    // dört duvar bölgesi için kopyalar
    for (let w = 0; w < 4; w++) {
      const ang = (w / 4) * Math.PI * 2 + Math.PI / 4;
      const grp = new THREE.Group();
      grp.rotation.y = ang;
      const sh = shelf.clone();
      grp.add(sh);
      for (let i = 0; i < 16; i++) {
        const h = 0.28 + Math.random() * 0.12;
        const b = new THREE.Mesh(
          new THREE.CylinderGeometry(0.045, 0.055, h, 10),
          new THREE.MeshStandardMaterial({
            color: bottleColors[(i + s + w) % bottleColors.length],
            roughness: 0.15,
            metalness: 0.2,
            emissive: bottleColors[(i + s + w) % bottleColors.length],
            emissiveIntensity: 0.18,
          })
        );
        b.position.set(-2.2 + i * 0.29, 1.5 + s * 0.9 + 0.025 + h / 2, 10.4);
        grp.add(b);
      }
      g.add(grp);
    }
  }

  // neon tabelalar
  const signs: [string, string, number][] = [
    ["LIAR'S BAR", "#00e5ff", 0],
    ["BLÖF", "#f59e0b", Math.PI / 2],
    ["ALL IN", "#ff3b6b", Math.PI],
    ["12-E", "#a78bfa", -Math.PI / 2],
  ];
  signs.forEach(([txt, col, ang]) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.8),
      new THREE.MeshBasicMaterial({
        map: makeNeonTexture(txt, col),
        transparent: true,
        depthWrite: false,
        fog: false,
      })
    );
    const grp = new THREE.Group();
    grp.rotation.y = ang + Math.PI;
    m.position.set(0, 4.7, -10.8);
    m.rotation.y = 0;
    grp.add(m);
    g.add(grp);
  });
  return g;
}

/** Süzülen toz/duman parçacıkları */
export function createDust(count = 260): THREE.Points {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = Math.random() * 3.2;
    const a = Math.random() * Math.PI * 2;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = 0.6 + Math.random() * 3.2;
    pos[i * 3 + 2] = Math.sin(a) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color: 0xffcf8a,
      size: 0.018,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  return pts;
}

/** Orta panoyu çizen sprite için canvas yardımcı. */
export function drawSign(
  canvas: HTMLCanvasElement,
  lines: { text: string; size: number; color: string }[],
  accent: string
): void {
  const ctx = canvas.getContext("2d")!;
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  const r = 40;
  ctx.fillStyle = "rgba(6,10,16,0.82)";
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.arcTo(w, 0, w, h, r);
  ctx.arcTo(w, h, 0, h, r);
  ctx.arcTo(0, h, 0, 0, r);
  ctx.arcTo(0, 0, w, 0, r);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 26;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.restore();
  const total = lines.reduce((s, l) => s + l.size * 1.2, 0);
  let y = (h - total) / 2;
  lines.forEach((l) => {
    y += l.size * 0.6;
    ctx.font = `900 ${l.size}px "Segoe UI", Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = l.color;
    ctx.shadowBlur = 18;
    ctx.fillStyle = l.color;
    ctx.fillText(l.text, w / 2, y);
    y += l.size * 0.6;
  });
}
