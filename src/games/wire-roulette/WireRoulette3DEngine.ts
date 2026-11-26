import * as THREE from "three";

/**
 * Yüksek Gerilim: Kablo Ruleti — Tek WebGLRenderer ile 3D Split-Screen motoru.
 * Oyun mantığı React tarafında kalır; bu motor yalnızca görselleştirir.
 *
 * Katmanlar (layers):
 *  0 → ortak sahne
 *  1 → yalnızca cameraP1 görür (P2 modeli, P1 koruyucu bariyeri)
 *  2 → yalnızca cameraP2 görür (P1 modeli, P2 koruyucu bariyeri)
 */

export type WireVizType = "explosive" | "safe" | "overload";

export interface WireVizState {
  id: number;
  colorHex: string;
  type: WireVizType;
  cut: boolean;
}

export interface WireEngineCallbacks {
  /** Bir yarı ekrana dokunuldu / tıklandı. wireId: isabet alan kablo (yoksa null). */
  onTap: (seat: 1 | 2, wireId: number | null) => void;
}

type Seat = 1 | 2;

const WIRE_COUNT = 8;
const SPACING = 0.64;
const wireX = (i: number) => (i - 3.5) * SPACING;
const PLAYER_COLOR: Record<Seat, number> = { 1: 0x22d3ee, 2: 0xf43f5e };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) =>
  t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    const anyO = o as THREE.Mesh;
    if (anyO.geometry) anyO.geometry.dispose();
    const m = anyO.material as THREE.Material | THREE.Material[] | undefined;
    if (!m) return;
    const list = Array.isArray(m) ? m : [m];
    for (const mat of list) {
      for (const key of Object.keys(mat)) {
        const v = (mat as unknown as Record<string, unknown>)[key];
        if (v instanceof THREE.Texture) v.dispose();
      }
      mat.dispose();
    }
  });
}

function canvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) draw(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function hazardTexture(repeatX: number, repeatY: number) {
  const tex = canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#facc15";
    for (let i = -2; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 32, 128);
      ctx.lineTo(i * 32 + 16, 128);
      ctx.lineTo(i * 32 + 16 + 128, 0);
      ctx.lineTo(i * 32 + 128, 0);
      ctx.closePath();
      ctx.fill();
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/* ------------------------------------------------------------------ */
/* Parçacık sistemi                                                    */
/* ------------------------------------------------------------------ */
class ParticleSystem {
  points: THREE.Points;
  private cap: number;
  private pos: Float32Array;
  private col: Float32Array;
  private vel: Float32Array;
  private life: Float32Array;
  private max: Float32Array;
  private grav: Float32Array;
  private base: Float32Array;
  private cursor = 0;
  private dirty = false;

  constructor(
    cap: number,
    size: number,
    additive: boolean,
    map: THREE.Texture
  ) {
    this.cap = cap;
    this.pos = new Float32Array(cap * 3);
    this.col = new Float32Array(cap * 4);
    this.vel = new Float32Array(cap * 3);
    this.life = new Float32Array(cap);
    this.max = new Float32Array(cap);
    this.grav = new Float32Array(cap);
    this.base = new Float32Array(cap * 3);
    for (let i = 0; i < cap; i++) this.pos[i * 3 + 1] = -999;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(this.col, 4));
    const m = new THREE.PointsMaterial({
      size,
      map,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      sizeAttenuation: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
  }

  spawn(
    p: THREE.Vector3,
    v: THREE.Vector3,
    color: THREE.Color,
    life: number,
    gravity: number
  ) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.cap;
    this.pos[i * 3] = p.x;
    this.pos[i * 3 + 1] = p.y;
    this.pos[i * 3 + 2] = p.z;
    this.vel[i * 3] = v.x;
    this.vel[i * 3 + 1] = v.y;
    this.vel[i * 3 + 2] = v.z;
    this.life[i] = life;
    this.max[i] = life;
    this.grav[i] = gravity;
    this.base[i * 3] = color.r;
    this.base[i * 3 + 1] = color.g;
    this.base[i * 3 + 2] = color.b;
    this.col[i * 4] = color.r;
    this.col[i * 4 + 1] = color.g;
    this.col[i * 4 + 2] = color.b;
    this.col[i * 4 + 3] = 1;
    this.dirty = true;
  }

  update(dt: number) {
    if (!this.dirty) return;
    let any = false;
    for (let i = 0; i < this.cap; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.pos[i * 3 + 1] = -999;
        this.col[i * 4 + 3] = 0;
        continue;
      }
      any = true;
      this.vel[i * 3 + 1] += this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.col[i * 4 + 3] = clamp01(this.life[i] / this.max[i]);
    }
    const g = this.points.geometry;
    (g.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (g.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
    this.dirty = any;
  }
}

/* ------------------------------------------------------------------ */
/* Tipler                                                              */
/* ------------------------------------------------------------------ */
interface WireObj {
  id: number;
  group: THREE.Group;
  mesh: THREE.Mesh;
  hitbox: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  curve: THREE.CatmullRomCurve3;
  halfA: THREE.Group;
  halfB: THREE.Group;
  baseColor: THREE.Color;
  cut: boolean;
  requested: boolean;
  hover: number;
  wobble: number;
  ledMat: THREE.MeshStandardMaterial;
  ledState: "ready" | WireVizType;
  decal: THREE.Mesh | null;
}

interface Task {
  t0: number;
  dur: number;
  fn: (p: number) => void;
  done?: () => void;
}

interface ArcObj {
  group: THREE.Group;
  lines: THREE.Line[];
  a: THREE.Vector3;
  b: THREE.Vector3;
  jit: number;
  segs: number;
  life: number;
  age: number;
  next: number;
}

interface ShieldObj {
  group: THREE.Group;
  mats: THREE.MeshBasicMaterial[];
  state: "off" | "on" | "breaking";
  level: number;
  breakT: number;
}

export class WireRoulette3DEngine {
  private host: HTMLElement;
  private cb: WireEngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private canvas: HTMLCanvasElement;
  private scene = new THREE.Scene();
  private cam1: THREE.PerspectiveCamera;
  private cam2: THREE.PerspectiveCamera;
  private camBase1 = new THREE.Vector3(0, 3.2, 4.2);
  private camBase2 = new THREE.Vector3(0, 3.2, -4.2);
  private lookTarget = new THREE.Vector3(0, 0.1, 0);
  private raycaster = new THREE.Raycaster();
  private raf = 0;
  private ro: ResizeObserver | null = null;
  private disposed = false;
  private w = 1;
  private h = 1;
  private now = 0;
  private lastTs = 0;

  private wires: WireObj[] = [];
  private tasks: Task[] = [];
  private arcs: ArcObj[] = [];
  private transient: THREE.Object3D[] = [];
  private transientExpire: number[] = [];

  private lid!: THREE.Group;
  private lidMat!: THREE.MeshStandardMaterial[];
  private lidTexture!: THREE.CanvasTexture;
  private models: Record<Seat, THREE.Group>;
  private modelBaseZ: Record<Seat, number> = { 1: 5, 2: -5 };
  private recoil: Record<Seat, number> = { 1: 0, 2: 0 };
  private shake: Record<Seat, number> = { 1: 0, 2: 0 };
  private shields: Record<Seat, ShieldObj>;
  private accent: Record<Seat, THREE.PointLight>;
  private accentLevel: Record<Seat, number> = { 1: 0, 2: 0 };
  private flashLight: THREE.PointLight;
  private flashPeak = 0;
  private flashDur = 0.01;
  private flashT = 0;
  private sparks: ParticleSystem;
  private smoke: ParticleSystem;
  private ledFlashUntil = 0;
  private ledFlashColor = new THREE.Color(0xffffff);

  private turn: Seat = 1;
  private hover: Record<Seat, number | null> = { 1: null, 2: null };
  private voltPicked: number[] = [];
  private round = -1;
  private burnTexture: THREE.CanvasTexture;
  private pointerHandlers: Array<[string, (e: PointerEvent) => void]> = [];
  private onWinResize = () => this.resize();

  constructor(host: HTMLElement, cb: WireEngineCallbacks) {
    this.host = host;
    this.cb = cb;

    this.canvas = document.createElement("canvas");
    this.canvas.style.display = "block";
    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";
    this.canvas.style.touchAction = "none";
    this.canvas.style.outline = "none";
    host.appendChild(this.canvas);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x05070b, 1);

    this.scene.background = new THREE.Color(0x05070b);
    this.scene.fog = new THREE.Fog(0x05070b, 12, 30);

    this.cam1 = new THREE.PerspectiveCamera(62, 1, 0.1, 80);
    this.cam2 = new THREE.PerspectiveCamera(62, 1, 0.1, 80);
    this.cam1.position.copy(this.camBase1);
    this.cam2.position.copy(this.camBase2);
    this.cam1.lookAt(this.lookTarget);
    this.cam2.lookAt(this.lookTarget);
    this.cam1.layers.enable(1);
    this.cam2.layers.enable(2);
    this.scene.add(this.cam1, this.cam2);

    const dotTex = canvasTexture(64, 64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.4, "rgba(255,255,255,0.6)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    });
    this.sparks = new ParticleSystem(700, 0.16, true, dotTex);
    this.smoke = new ParticleSystem(160, 0.7, false, dotTex);
    this.scene.add(this.sparks.points, this.smoke.points);

    this.burnTexture = canvasTexture(128, 128, (ctx) => {
      const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
      g.addColorStop(0, "rgba(0,0,0,0.95)");
      g.addColorStop(0.6, "rgba(10,6,4,0.7)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    });

    // Işıklar
    this.scene.add(new THREE.AmbientLight(0x8ea0b8, 1.1));
    const spot = new THREE.SpotLight(0xfff2d0, 9, 0, 0.75, 0.55, 0);
    spot.position.set(0, 9, 0);
    spot.target.position.set(0, 0, 0);
    this.scene.add(spot, spot.target);
    const rim = new THREE.DirectionalLight(0x4466aa, 0.6);
    rim.position.set(3, 6, 2);
    this.scene.add(rim);

    const mkAccent = (seat: Seat) => {
      const l = new THREE.PointLight(PLAYER_COLOR[seat], 0, 14, 1.6);
      l.position.set(0, 2.6, seat === 1 ? 2.8 : -2.8);
      this.scene.add(l);
      return l;
    };
    this.accent = { 1: mkAccent(1), 2: mkAccent(2) };
    this.flashLight = new THREE.PointLight(0x88ccff, 0, 12, 2);
    this.scene.add(this.flashLight);

    this.buildTable();
    this.buildBox();
    this.models = { 1: this.buildModel(1), 2: this.buildModel(2) };
    this.shields = { 1: this.buildShield(1), 2: this.buildShield(2) };

    this.resize();
    if (typeof ResizeObserver !== "undefined") {
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(host);
    }
    window.addEventListener("resize", this.onWinResize);

    const down = (e: PointerEvent) => this.handlePointer(e, true);
    const move = (e: PointerEvent) => this.handlePointer(e, false);
    const leave = () => {
      this.hover = { 1: null, 2: null };
      this.canvas.style.cursor = "default";
    };
    this.canvas.addEventListener("pointerdown", down);
    this.canvas.addEventListener("pointermove", move);
    this.canvas.addEventListener("pointerleave", leave as never);
    this.pointerHandlers = [
      ["pointerdown", down],
      ["pointermove", move],
      ["pointerleave", leave as never],
    ];

    this.lastTs = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  /* ---------------------------- Sahne kurulumu ---------------------------- */

  private buildTable() {
    const g = new THREE.Group();
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(17, 0.3, 14),
      new THREE.MeshStandardMaterial({
        color: 0x161b24,
        roughness: 0.55,
        metalness: 0.85,
      })
    );
    top.position.y = -0.7;
    g.add(top);
    const grid = new THREE.GridHelper(17, 34, 0x1f3a52, 0x121c28);
    grid.position.y = -0.54;
    g.add(grid);
    for (const s of [-1, 1]) {
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(17, 0.05, 0.08),
        new THREE.MeshBasicMaterial({ color: s === 1 ? 0x22d3ee : 0xf43f5e })
      );
      trim.position.set(0, -0.53, s * 6.9);
      g.add(trim);
    }
    this.scene.add(g);
  }

  private buildBox() {
    const metal = new THREE.MeshStandardMaterial({
      color: 0x242a34,
      roughness: 0.4,
      metalness: 0.85,
    });
    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x10141a,
      roughness: 0.6,
      metalness: 0.6,
    });
    const box = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.5, 5.0), darkMetal);
    base.position.y = -0.3;
    box.add(base);
    for (const s of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 5.0), metal);
      wall.position.set(s * 3.2, 0.0, 0);
      box.add(wall);
      const end = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.7, 0.2), metal);
      end.position.set(0, 0.0, s * 2.4);
      box.add(end);
      const hz1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.03, 5.0),
        new THREE.MeshStandardMaterial({
          map: hazardTexture(1, 8),
          roughness: 0.6,
        })
      );
      hz1.position.set(s * 3.2, 0.365, 0);
      box.add(hz1);
      const hz2 = new THREE.Mesh(
        new THREE.BoxGeometry(6.6, 0.03, 0.2),
        new THREE.MeshStandardMaterial({
          map: hazardTexture(10, 1),
          roughness: 0.6,
        })
      );
      hz2.position.set(0, 0.365, s * 2.4);
      box.add(hz2);

      // Klemens bloğu
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(5.7, 0.5, 0.55),
        new THREE.MeshStandardMaterial({
          color: 0x2b3340,
          roughness: 0.5,
          metalness: 0.5,
        })
      );
      block.position.set(0, 0.2, s * 1.85);
      box.add(block);
    }
    const screwGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.06, 14);
    const screwMat = new THREE.MeshStandardMaterial({
      color: 0xb8c0cc,
      roughness: 0.3,
      metalness: 0.95,
    });
    for (let i = 0; i < WIRE_COUNT; i++) {
      for (const s of [-1, 1]) {
        const sc = new THREE.Mesh(screwGeo, screwMat);
        sc.position.set(wireX(i), 0.47, s * 1.78);
        box.add(sc);
      }
    }
    // Kutu zemini
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(6.0, 4.4),
      new THREE.MeshStandardMaterial({ color: 0x07090d, roughness: 0.9 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.045;
    box.add(floor);

    // Kapak
    this.lidTexture = canvasTexture(512, 384, (ctx) => {
      ctx.fillStyle = "#1a1f28";
      ctx.fillRect(0, 0, 512, 384);
    });
    const lidSide = new THREE.MeshStandardMaterial({
      color: 0x1d222b,
      roughness: 0.4,
      metalness: 0.85,
    });
    const lidTop = new THREE.MeshStandardMaterial({
      map: this.lidTexture,
      roughness: 0.45,
      metalness: 0.6,
    });
    this.lidMat = [lidSide, lidSide, lidTop, lidSide, lidSide, lidSide];
    this.lid = new THREE.Group();
    const lidMesh = new THREE.Mesh(
      new THREE.BoxGeometry(6.6, 0.14, 5.0),
      this.lidMat
    );
    this.lid.add(lidMesh);
    this.lid.position.y = 0.58;
    box.add(this.lid);

    // Kablolar
    for (let i = 0; i < WIRE_COUNT; i++) {
      this.wires.push(this.buildWire(i, box));
    }
    this.scene.add(box);
  }

  private plateTexture(n: number, color: string) {
    return canvasTexture(128, 64, (ctx) => {
      ctx.fillStyle = "rgba(8,10,14,0.92)";
      ctx.fillRect(2, 2, 124, 60);
      ctx.strokeStyle = color;
      ctx.lineWidth = 5;
      ctx.strokeRect(4, 4, 120, 56);
      ctx.fillStyle = color;
      ctx.font = "bold 40px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`#${n}`, 64, 34);
    });
  }

  private buildWire(i: number, parent: THREE.Group): WireObj {
    const colors = [
      "#ef4444",
      "#38bdf8",
      "#facc15",
      "#22c55e",
      "#c084fc",
      "#fb923c",
      "#f1f5f9",
      "#2dd4bf",
    ];
    const hex = colors[i];
    const color = new THREE.Color(hex);
    const x = wireX(i);
    const s = Math.sin(i * 2.1);
    const c = Math.cos(i * 1.7);
    const pts = [
      new THREE.Vector3(x, 0.4, -1.65),
      new THREE.Vector3(x + 0.07 * s, 0.5 + 0.04 * c, -0.6),
      new THREE.Vector3(x - 0.07 * c, 0.47 + 0.05 * s, 0.6),
      new THREE.Vector3(x, 0.4, 1.65),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.3,
      metalness: 0.1,
      emissive: color.clone(),
      emissiveIntensity: 0.18,
    });
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 56, 0.075, 12, false),
      mat
    );
    group.add(mesh);
    const hitbox = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 20, 0.27, 6, false),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.userData.wireId = i;
    group.add(hitbox);

    // Yarım kablolar (kesilince)
    const copper = new THREE.MeshStandardMaterial({
      color: 0xd9822b,
      roughness: 0.3,
      metalness: 0.9,
      emissive: 0x331500,
    });
    const side = i % 2 === 0 ? 1 : -1;
    const makeHalf = (fromEnd: number, dir: 1 | -1) => {
      const g = new THREE.Group();
      const ts = [fromEnd, fromEnd + dir * 0.13, fromEnd + dir * 0.25, fromEnd + dir * 0.34];
      const p = ts.map((t) => curve.getPoint(t));
      const end = p[3].clone();
      const curl = end
        .clone()
        .add(new THREE.Vector3(side * dir * 0.24, 0.2, dir * -0.08));
      const mid = end
        .clone()
        .add(new THREE.Vector3(side * dir * 0.1, 0.08, dir * -0.01));
      const hc = new THREE.CatmullRomCurve3([p[0], p[1], p[2], p[3], mid, curl]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(hc, 28, 0.075, 10, false), mat));
      const tan = hc.getTangent(1).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        tan
      );
      const tip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.12, 10),
        copper
      );
      tip.position.copy(curl).addScaledVector(tan, 0.06);
      tip.quaternion.copy(q);
      g.add(tip);
      for (let k = 0; k < 5; k++) {
        const strand = new THREE.Mesh(
          new THREE.CylinderGeometry(0.008, 0.008, 0.2, 5),
          copper
        );
        const dirV = tan
          .clone()
          .add(new THREE.Vector3(rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(-0.5, 0.5)))
          .normalize();
        strand.position.copy(curl).addScaledVector(dirV, 0.15);
        strand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirV);
        g.add(strand);
      }
      g.visible = false;
      return g;
    };
    const halfA = makeHalf(1, -1); // yakın ucu (z>0) → ortaya
    const halfB = makeHalf(0, 1);
    group.add(halfA, halfB);

    // Numara plakaları (her iki uçta, her iki kameradan okunur)
    const plateMat = new THREE.SpriteMaterial({
      map: this.plateTexture(i + 1, hex),
      transparent: true,
      depthWrite: false,
    });
    for (const z of [-1.9, 1.9]) {
      const sp = new THREE.Sprite(plateMat);
      sp.position.set(x, 0.95, z);
      sp.scale.set(0.52, 0.26, 1);
      group.add(sp);
    }

    // LED
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x0a1418,
      emissive: 0x0e3a44,
      emissiveIntensity: 0.8,
      roughness: 0.3,
    });
    const ledGeo = new THREE.SphereGeometry(0.055, 10, 10);
    for (const z of [-2.05, 2.05]) {
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(x, 0.5, z);
      group.add(led);
    }

    parent.add(group);
    return {
      id: i,
      group,
      mesh,
      hitbox,
      mat,
      curve,
      halfA,
      halfB,
      baseColor: color,
      cut: false,
      requested: false,
      hover: 0,
      wobble: 0,
      ledMat,
      ledState: "ready",
      decal: null,
    };
  }

  private buildModel(seat: Seat): THREE.Group {
    const g = new THREE.Group();
    const col = PLAYER_COLOR[seat];
    const armor = new THREE.MeshStandardMaterial({
      color: 0x1b212b,
      roughness: 0.4,
      metalness: 0.85,
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const shoulders = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.34, 2.3, 6, 14),
      armor
    );
    shoulders.rotation.z = Math.PI / 2;
    shoulders.position.y = 0.5;
    g.add(shoulders);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.2, 0.8), armor);
    torso.position.y = -0.2;
    g.add(torso);
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.25, 0.4, 12),
      armor
    );
    neck.position.y = 1.0;
    g.add(neck);
    const head = new THREE.Group();
    head.name = "head";
    head.position.y = 1.5;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 16), armor);
    head.add(skull);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.2, 0.2), visorMat);
    visor.position.set(0, 0.04, 0.38);
    head.add(visor);
    const mask = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.26, 0.2),
      new THREE.MeshStandardMaterial({
        color: 0x0c0f14,
        roughness: 0.5,
        metalness: 0.7,
      })
    );
    mask.position.set(0, -0.22, 0.36);
    head.add(mask);
    for (const sx of [-0.18, 0, 0.18]) {
      const vent = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.16, 0.04),
        visorMat
      );
      vent.position.set(sx, -0.22, 0.47);
      head.add(vent);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.03, 8, 28), visorMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    head.add(ring);
    g.add(head);
    const light = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.08, 0.05),
      visorMat
    );
    light.position.set(0, 0.2, 0.42);
    g.add(light);

    g.position.set(0, -0.1, this.modelBaseZ[seat]);
    // Model masaya (merkeze) baksın
    g.rotation.y = seat === 2 ? 0 : Math.PI;
    const layer = seat === 1 ? 2 : 1; // yalnızca rakip kamera görsün
    g.traverse((o) => o.layers.set(layer));
    this.scene.add(g);
    return g;
  }

  private buildShield(seat: Seat): ShieldObj {
    const layer = seat === 1 ? 1 : 2;
    const cam = seat === 1 ? this.cam1 : this.cam2;
    const group = new THREE.Group();
    const hexTex = canvasTexture(256, 256, (ctx) => {
      ctx.strokeStyle = "rgba(45,212,191,0.9)";
      ctx.lineWidth = 2;
      const r = 22;
      for (let row = -1; row < 12; row++) {
        for (let col = -1; col < 10; col++) {
          const cx = col * r * 1.75 + (row % 2) * r * 0.875;
          const cy = row * r * 1.52;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (Math.PI / 3) * k + Math.PI / 6;
            const px = cx + r * Math.cos(a);
            const py = cy + r * Math.sin(a);
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
    });
    const planeMat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      map: hexTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), planeMat);
    plane.position.set(0, 0, -1.5);
    plane.layers.set(layer);
    cam.add(plane);

    // Karakter etrafındaki küre (rakip kamera görür)
    const sphereMat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.9, 24, 16), sphereMat);
    sphere.position.set(0, 0.6, this.modelBaseZ[seat]);
    sphere.layers.set(seat === 1 ? 2 : 1);
    group.add(sphere);
    this.scene.add(group);
    group.userData.plane = plane;
    return {
      group,
      mats: [planeMat, sphereMat],
      state: "off",
      level: 0,
      breakT: 0,
    };
  }

  /* ----------------------------- Genel API ----------------------------- */

  /** Kablo durumlarını senkronize eder; raund değişince kutu kapağı animasyonu oynar. */
  syncWires(states: WireVizState[], round: number) {
    if (this.disposed) return;
    if (round !== this.round) {
      this.round = round;
      this.resetBox(round);
    }
    for (const st of states) {
      const w = this.wires[st.id];
      if (!w) continue;
      if (st.cut && !w.requested) {
        w.requested = true;
        this.applyCutVisual(w, st.type, false);
      }
    }
  }

  setTurn(turn: Seat) {
    this.turn = turn;
  }

  setVoltPicked(ids: number[]) {
    this.voltPicked = ids;
  }

  /** İzolatör bariyerini seat için aç; null ise kapat. */
  setShield(seat: Seat | null) {
    for (const s of [1, 2] as Seat[]) {
      const sh = this.shields[s];
      if (seat === s) {
        if (sh.state === "off") sh.state = "on";
      } else if (sh.state === "on") {
        sh.state = "off";
      }
    }
  }

  shakeCamera(seat: Seat, amount: number) {
    this.shake[seat] = Math.max(this.shake[seat], amount);
  }

  popLabel(text: string, color: string) {
    const tex = canvasTexture(512, 96, (ctx) => {
      ctx.font = "bold 44px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = color;
      ctx.shadowBlur = 18;
      ctx.fillStyle = color;
      ctx.fillText(text, 256, 50);
    });
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(3.6, 0.68, 1);
    sp.position.set(0, 1.6, 0);
    this.scene.add(sp);
    this.anim(1.7, (p) => {
      sp.position.y = 1.6 + p * 0.9;
      mat.opacity = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
    }, () => {
      this.scene.remove(sp);
      disposeObject(sp);
    });
  }

  statusFlash(colorHex: number, dur = 0.8) {
    this.ledFlashColor.setHex(colorHex);
    this.ledFlashUntil = this.now + dur;
  }

  playShuffle() {
    this.popLabel("🔀 HAT DEĞİŞTİRİCİ", "#fbbf24");
    this.statusFlash(0xffb020, 1.2);
    for (const w of this.wires) w.wobble = 1;
    for (let i = 0; i < 70; i++) {
      const w = this.wires[i % WIRE_COUNT];
      this.sparks.spawn(
        new THREE.Vector3(wireX(w.id), 0.5, rnd(-1.5, 1.5)),
        new THREE.Vector3(rnd(-0.6, 0.6), rnd(1, 2.6), rnd(-0.6, 0.6)),
        new THREE.Color(0xffb020),
        rnd(0.4, 0.9),
        -3
      );
    }
  }

  playToolLabel(text: string, color: string, ledHex: number) {
    this.popLabel(text, color);
    this.statusFlash(ledHex, 1.0);
  }

  /** Voltmetre test probu kabloya değer. */
  playProbe(seat: Seat, wireId: number) {
    const w = this.wires[wireId];
    if (!w || w.cut) return;
    const sgn = seat === 1 ? 1 : -1;
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.12, 1.1, 12),
      new THREE.MeshStandardMaterial({ color: 0x1d2530, roughness: 0.5, metalness: 0.4 })
    );
    body.position.y = 0.65;
    g.add(body);
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.125, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x06b6d4, emissiveIntensity: 1.2 })
    );
    band.position.y = 0.9;
    g.add(band);
    const tipMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      emissive: 0x22d3ee,
      emissiveIntensity: 1,
      metalness: 0.9,
      roughness: 0.2,
    });
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.4, 10), tipMat);
    tip.rotation.x = Math.PI;
    tip.position.y = 0.0;
    g.add(tip);
    const tilt = sgn * 0.5;
    g.rotation.x = tilt;
    const target = w.curve.getPoint(0.5).clone();
    const tipLocal = new THREE.Vector3(0, -0.2, 0).applyEuler(new THREE.Euler(tilt, 0, 0));
    const touch = target.clone().sub(tipLocal);
    touch.y += 0.1;
    const start = touch.clone().add(new THREE.Vector3(0, 2.2, sgn * 2.4));
    g.position.copy(start);
    this.scene.add(g);
    let touched = false;
    this.anim(1.15, (p) => {
      let k: number;
      if (p < 0.38) k = easeInOut(p / 0.38);
      else if (p < 0.78) k = 1;
      else k = 1 - easeInOut((p - 0.78) / 0.22);
      g.position.lerpVectors(start, touch, k);
      if (p > 0.38 && p < 0.78) {
        tipMat.emissiveIntensity = 1.5 + Math.sin(this.now * 40) * 1;
        w.mat.emissiveIntensity = Math.max(w.mat.emissiveIntensity, 0.9);
        if (!touched) {
          touched = true;
          this.burstSparks(target, 14, [0x22d3ee, 0xffffff], 1.4, 0.4);
        }
      }
    }, () => {
      this.scene.remove(g);
      disposeObject(g);
    });
  }

  /** Yan keski animasyonu + sonuç efektleri. */
  playCut(
    wireId: number,
    seat: Seat,
    type: WireVizType,
    gloveActive: boolean,
    onCutMoment?: () => void
  ) {
    const w = this.wires[wireId];
    if (!w || w.requested) return;
    w.requested = true;
    const sgn = seat === 1 ? 1 : -1;
    const shears = this.makeShears(seat);
    const tilt = sgn * 0.6;
    shears.group.rotation.x = tilt;
    const target = w.curve.getPoint(0.5).clone();
    const tipLocal = new THREE.Vector3(0, -0.8, 0).applyEuler(new THREE.Euler(tilt, 0, 0));
    const cutPos = target.clone().sub(tipLocal);
    const startPos = cutPos.clone().add(new THREE.Vector3(0, 2.2, sgn * 2.8));
    shears.group.position.copy(startPos);
    this.scene.add(shears.group);

    let cutDone = false;
    this.anim(0.85, (p) => {
      let k: number;
      let jaw: number;
      if (p < 0.4) {
        k = easeOutCubic(p / 0.4);
        jaw = 0.42;
      } else if (p < 0.5) {
        k = 1;
        jaw = 0.42 - ((p - 0.4) / 0.1) * 0.4;
      } else {
        k = 1 - easeInOut((p - 0.5) / 0.5);
        jaw = 0.02 + ((p - 0.5) / 0.5) * 0.4;
      }
      shears.group.position.lerpVectors(startPos, cutPos, k);
      shears.jawA.rotation.z = jaw;
      shears.jawB.rotation.z = -jaw;
      if (p >= 0.5 && !cutDone) {
        cutDone = true;
        this.applyCutVisual(w, type, true);
        this.cutEffects(w, seat, type, gloveActive);
        onCutMoment?.();
      }
    }, () => {
      this.scene.remove(shears.group);
      disposeObject(shears.group);
      if (!cutDone) {
        cutDone = true;
        this.applyCutVisual(w, type, true);
      }
    });
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    window.removeEventListener("resize", this.onWinResize);
    for (const [name, fn] of this.pointerHandlers) {
      this.canvas.removeEventListener(name, fn as EventListener);
    }
    this.pointerHandlers = [];
    for (const s of [1, 2] as Seat[]) {
      const plane = this.shields[s].group.userData.plane as THREE.Object3D;
      plane.removeFromParent();
      disposeObject(plane);
    }
    this.tasks = [];
    this.arcs = [];
    disposeObject(this.scene);
    this.burnTexture.dispose();
    this.scene.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
    void this.host;
  }

  /* --------------------------- İç mekanizmalar --------------------------- */

  private makeShears(seat: Seat) {
    const group = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({
      color: 0xcfd6df,
      roughness: 0.25,
      metalness: 0.95,
    });
    const gripA = new THREE.MeshStandardMaterial({ color: seat === 1 ? 0x0e7490 : 0xbe123c, roughness: 0.6 });
    const gripB = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.6 });
    const mk = (grip: THREE.Material) => {
      const j = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 0.14), steel);
      blade.position.y = -0.4;
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.1, 0.17), grip);
      handle.position.y = 0.65;
      j.add(blade, handle);
      return j;
    };
    const jawA = mk(gripA);
    const jawB = mk(gripB);
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 10), steel);
    pivot.rotation.x = Math.PI / 2;
    group.add(jawA, jawB, pivot);
    jawA.rotation.z = 0.42;
    jawB.rotation.z = -0.42;
    return { group, jawA, jawB };
  }

  private applyCutVisual(w: WireObj, type: WireVizType, animate: boolean) {
    w.cut = true;
    w.requested = true;
    w.mesh.visible = false;
    w.halfA.visible = true;
    w.halfB.visible = true;
    w.ledState = type;
    if (type === "explosive") {
      w.mat.color.copy(w.baseColor).multiplyScalar(0.3);
      w.mat.emissive.setHex(0x110500);
    }
    if (animate) {
      this.anim(0.35, (p) => {
        const b = (1 - p) * Math.sin(p * 18) * 0.06;
        w.halfA.position.y = b;
        w.halfB.position.y = -b;
      });
    }
    if (type === "explosive" && !w.decal) {
      const d = new THREE.Mesh(
        new THREE.PlaneGeometry(1.1, 1.1),
        new THREE.MeshBasicMaterial({
          map: this.burnTexture,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        })
      );
      d.rotation.x = -Math.PI / 2;
      d.position.set(wireX(w.id), -0.035, 0);
      w.decal = d;
      this.scene.add(d);
    }
  }

  private cutEffects(w: WireObj, seat: Seat, type: WireVizType, glove: boolean) {
    const p = w.curve.getPoint(0.5).clone();
    if (type === "safe") {
      this.statusFlash(0x22ff66, 0.7);
      this.burstSparks(p, 16, [0xe5e7eb, 0xffffff], 1.8, 0.35);
      for (let i = 0; i < 14; i++) {
        this.smoke.spawn(
          p.clone().add(new THREE.Vector3(rnd(-0.1, 0.1), 0, rnd(-0.1, 0.1))),
          new THREE.Vector3(rnd(-0.25, 0.25), rnd(0.5, 1.1), rnd(-0.25, 0.25)),
          new THREE.Color(0x9ca3af),
          rnd(0.8, 1.5),
          0.1
        );
      }
      return;
    }
    const over = type === "overload";
    const colA = over ? 0xb36bff : 0x66bbff;
    const colB = over ? 0xffe14d : 0xff9a2e;
    const arcCount = over ? 16 : 8;
    const reach = over ? 3.0 : 1.8;
    for (let i = 0; i < arcCount; i++) {
      const end = p
        .clone()
        .add(
          new THREE.Vector3(
            rnd(-reach, reach),
            rnd(0.2, reach * 0.9),
            rnd(-reach, reach)
          )
        );
      this.makeArc(p, end, i % 2 === 0 ? colA : colB, over ? 0.55 : 0.4);
    }
    this.burstSparks(p, over ? 240 : 110, [colA, colB, 0xffffff], over ? 5.5 : 3.8, over ? 1.0 : 0.7);
    this.flash(p.clone().add(new THREE.Vector3(0, 0.9, 0)), colA, over ? 260 : 150, over ? 0.7 : 0.5);
    this.statusFlash(over ? 0xc050ff : 0xff3322, 1.0);
    this.shockRing(p, over ? 0xb36bff : 0xffa040, over ? 3.4 : 2.0);

    // Hasar & model tepkisi (sadece kesen oyuncu zarar görür)
    const dmg = type === "explosive" ? (glove ? 1 : 2) : glove ? 0 : 1;
    if (glove) this.breakShield(seat);
    if (dmg > 0) {
      this.shakeCamera(seat, over ? 0.7 : dmg === 2 ? 0.45 : 0.25);
      this.recoil[seat] = over ? 1.1 : 0.7;
      const mp = this.models[seat].position.clone();
      mp.y += 1.5;
      this.burstSparks(mp, 40, [colA, colB], 2.4, 0.8);
    } else {
      this.shakeCamera(seat, 0.12);
    }
  }

  private burstSparks(
    p: THREE.Vector3,
    count: number,
    colors: number[],
    speed: number,
    life: number
  ) {
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3(rnd(-1, 1), rnd(-0.2, 1), rnd(-1, 1))
        .normalize()
        .multiplyScalar(rnd(0.3, 1) * speed);
      this.sparks.spawn(
        p,
        v,
        new THREE.Color(colors[i % colors.length]),
        rnd(0.4, 1) * life,
        -4.5
      );
    }
  }

  private flash(p: THREE.Vector3, color: number, peak: number, dur: number) {
    this.flashLight.position.copy(p);
    this.flashLight.color.setHex(color);
    this.flashPeak = peak;
    this.flashDur = dur;
    this.flashT = dur;
  }

  private shockRing(p: THREE.Vector3, color: number, maxR: number) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.x, 0.1, p.z);
    this.scene.add(ring);
    this.anim(0.5, (t) => {
      const s = 0.2 + easeOutCubic(t) * maxR;
      ring.scale.set(s, s, s);
      mat.opacity = 1 - t;
    }, () => {
      this.scene.remove(ring);
      disposeObject(ring);
    });
  }

  private makeArc(a: THREE.Vector3, b: THREE.Vector3, color: number, life: number) {
    const segs = 12;
    const group = new THREE.Group();
    const lines: THREE.Line[] = [];
    for (let k = 0; k < 3; k++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute(
        "position",
        new THREE.BufferAttribute(new Float32Array((segs + 1) * 3), 3)
      );
      const mat = new THREE.LineBasicMaterial({
        color: k === 0 ? 0xffffff : color,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      group.add(line);
      lines.push(line);
    }
    this.scene.add(group);
    const arc: ArcObj = {
      group,
      lines,
      a: a.clone(),
      b: b.clone(),
      jit: 0.2 + a.distanceTo(b) * 0.08,
      segs,
      life,
      age: 0,
      next: 0,
    };
    this.regenArc(arc);
    this.arcs.push(arc);
  }

  private regenArc(arc: ArcObj) {
    const dir = arc.b.clone().sub(arc.a);
    for (const line of arc.lines) {
      const attr = line.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let s = 0; s <= arc.segs; s++) {
        const t = s / arc.segs;
        const amp = Math.sin(Math.PI * t) * arc.jit;
        attr.setXYZ(
          s,
          arc.a.x + dir.x * t + rnd(-amp, amp),
          arc.a.y + dir.y * t + rnd(-amp, amp),
          arc.a.z + dir.z * t + rnd(-amp, amp)
        );
      }
      attr.needsUpdate = true;
    }
  }

  private breakShield(seat: Seat) {
    const sh = this.shields[seat];
    if (sh.state === "off") return;
    sh.state = "breaking";
    sh.breakT = 0;
    const cam = seat === 1 ? this.cam1 : this.cam2;
    // Kırılma parçacıkları kameranın önünde
    const forward = new THREE.Vector3();
    cam.getWorldDirection(forward);
    const right = new THREE.Vector3().crossVectors(forward, cam.up).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();
    const center = cam.position.clone().addScaledVector(forward, 1.5);
    for (let i = 0; i < 70; i++) {
      const pos = center
        .clone()
        .addScaledVector(right, rnd(-1.1, 1.1))
        .addScaledVector(up, rnd(-1.3, 1.3));
      const vel = forward
        .clone()
        .multiplyScalar(rnd(0.3, 1.2))
        .addScaledVector(right, rnd(-1, 1))
        .addScaledVector(up, rnd(-1.2, 0.4));
      this.sparks.spawn(pos, vel, new THREE.Color(0x5eead4), rnd(0.5, 1.1), -2.5);
    }
    const mp = this.models[seat].position.clone();
    mp.y += 0.8;
    this.burstSparks(mp, 40, [0x5eead4, 0xffffff], 3, 0.8);
  }

  private anim(dur: number, fn: (p: number) => void, done?: () => void) {
    this.tasks.push({ t0: this.now, dur, fn, done });
  }

  private resetBox(round: number) {
    // Eski izleri temizle
    for (const w of this.wires) {
      w.cut = false;
      w.requested = false;
      w.mesh.visible = true;
      w.halfA.visible = false;
      w.halfB.visible = false;
      w.mat.color.copy(w.baseColor);
      w.mat.emissive.copy(w.baseColor);
      w.mat.emissiveIntensity = 0.18;
      w.ledState = "ready";
      w.group.visible = false;
      w.group.position.y = 1.2;
      if (w.decal) {
        this.scene.remove(w.decal);
        disposeObject(w.decal);
        w.decal = null;
      }
    }
    // Kapak yüzeyi
    const tex = this.lidTexture;
    const ctx = (tex.image as HTMLCanvasElement).getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#1a1f28";
      ctx.fillRect(0, 0, 512, 384);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(0, 0, 512, 18);
      ctx.fillRect(0, 366, 512, 18);
      ctx.fillStyle = "#facc15";
      ctx.font = "bold 120px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("⚡", 256, 130);
      ctx.font = "bold 40px sans-serif";
      ctx.fillText("YÜKSEK GERİLİM", 256, 235);
      ctx.fillStyle = "#e5e7eb";
      ctx.font = "bold 34px sans-serif";
      ctx.fillText(`KUTU #${round}`, 256, 295);
      tex.needsUpdate = true;
    }
    this.statusFlash(0x22d3ee, 1.2);
    this.anim(1.9, (p) => {
      const t = p * 1.9;
      const lp = clamp01((t - 0.35) / 0.9);
      this.lid.position.y = 0.58 + easeInOut(lp) * 9;
      this.lid.rotation.x = easeInOut(lp) * 0.5;
      for (const w of this.wires) {
        if (w.cut) {
          w.group.visible = true;
          w.group.position.y = 0;
          continue;
        }
        const lt = clamp01((t - 0.55 - w.id * 0.07) / 0.5);
        w.group.visible = lt > 0;
        w.group.position.y = (1 - easeOutBack(lt)) * 1.2;
      }
    }, () => {
      for (const w of this.wires) {
        w.group.visible = true;
        w.group.position.y = 0;
      }
    });
  }

  private resize() {
    if (this.disposed) return;
    const rect = this.host.getBoundingClientRect();
    const w = Math.max(2, Math.floor(rect.width));
    const h = Math.max(2, Math.floor(rect.height));
    this.w = w;
    this.h = h;
    this.renderer.setSize(w, h, false);
    const aspect = w / 2 / h;
    const fov = Math.min(
      80,
      Math.max(50, (2 * Math.atan(0.6 / aspect) * 180) / Math.PI)
    );
    for (const cam of [this.cam1, this.cam2]) {
      cam.aspect = aspect;
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
  }

  private handlePointer(e: PointerEvent, isDown: boolean) {
    if (this.disposed) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const half = rect.width / 2;
    const seat: Seat = x < half ? 1 : 2;
    const localX = seat === 1 ? x : x - half;
    const ndc = new THREE.Vector2(
      (localX / half) * 2 - 1,
      -((y / rect.height) * 2 - 1)
    );
    const cam = seat === 1 ? this.cam1 : this.cam2;
    cam.updateMatrixWorld();
    this.raycaster.setFromCamera(ndc, cam);
    const pickables = this.wires.filter((w) => !w.cut).map((w) => w.hitbox);
    const hits = this.raycaster.intersectObjects(pickables, false);
    const id = hits.length > 0 ? (hits[0].object.userData.wireId as number) : null;

    if (isDown) {
      this.hover[seat] = id;
      this.cb.onTap(seat, id);
    } else if (e.pointerType === "mouse") {
      this.hover = { 1: null, 2: null };
      this.hover[seat] = id;
      this.canvas.style.cursor = id !== null && seat === this.turn ? "pointer" : "default";
    }
  }

  /* ------------------------------ Döngü ------------------------------ */

  private loop = (ts: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    this.now += dt;
    this.update(dt);
    this.render();
  };

  private update(dt: number) {
    // Görevler
    const finished: Task[] = [];
    for (const t of this.tasks.slice()) {
      const p = clamp01((this.now - t.t0) / t.dur);
      t.fn(p);
      if (p >= 1) finished.push(t);
    }
    if (finished.length) {
      this.tasks = this.tasks.filter((t) => !finished.includes(t));
      for (const t of finished) t.done?.();
    }

    // Kablolar: hover / seçim / wobble / LED
    const pulse = 0.5 + 0.5 * Math.sin(this.now * 8);
    for (const w of this.wires) {
      if (w.cut) {
        w.mat.emissiveIntensity += (0.05 - w.mat.emissiveIntensity) * 0.1;
      } else {
        const hovered = this.hover[this.turn] === w.id;
        const picked = this.voltPicked.includes(w.id);
        let target = 0.18;
        if (hovered) target = 0.95;
        if (picked) target = 0.6 + pulse * 0.6;
        w.mat.emissiveIntensity += (target - w.mat.emissiveIntensity) * 0.2;
        if (w.wobble > 0.01) {
          w.wobble *= 0.94;
          w.group.position.y = Math.sin(this.now * 22 + w.id) * 0.1 * w.wobble;
          w.group.rotation.z = Math.sin(this.now * 17 + w.id * 1.3) * 0.04 * w.wobble;
        } else if (w.wobble !== 0) {
          w.wobble = 0;
          w.group.position.y = 0;
          w.group.rotation.z = 0;
        }
      }
      // LED
      const flashing = this.now < this.ledFlashUntil;
      if (flashing) {
        w.ledMat.emissive.copy(this.ledFlashColor);
        w.ledMat.emissiveIntensity = 1.2 + pulse * 2;
      } else if (w.ledState === "ready") {
        w.ledMat.emissive.setHex(0x0e5566);
        w.ledMat.emissiveIntensity = 0.8;
      } else {
        w.ledMat.emissive.setHex(
          w.ledState === "safe" ? 0x22ff66 : w.ledState === "explosive" ? 0xff3322 : 0xc050ff
        );
        w.ledMat.emissiveIntensity = 2.2;
      }
    }

    // Vurgu ışıkları (aktif oyuncu)
    for (const s of [1, 2] as Seat[]) {
      const target = this.turn === s ? 22 : 2;
      this.accentLevel[s] += (target - this.accentLevel[s]) * 0.08;
      this.accent[s].intensity = this.accentLevel[s];
    }

    // Flaş ışığı
    if (this.flashT > 0) {
      this.flashT -= dt;
      const k = clamp01(this.flashT / this.flashDur);
      this.flashLight.intensity = this.flashPeak * k * k;
    } else {
      this.flashLight.intensity = 0;
    }

    // Arklar
    const aliveArcs: ArcObj[] = [];
    for (const arc of this.arcs) {
      arc.age += dt;
      arc.next -= dt;
      if (arc.age >= arc.life) {
        this.scene.remove(arc.group);
        disposeObject(arc.group);
        continue;
      }
      if (arc.next <= 0) {
        arc.next = 0.045;
        this.regenArc(arc);
      }
      const o = 1 - arc.age / arc.life;
      for (const l of arc.lines) (l.material as THREE.LineBasicMaterial).opacity = o;
      aliveArcs.push(arc);
    }
    this.arcs = aliveArcs;

    this.sparks.update(dt);
    this.smoke.update(dt);

    // Modeller: nefes + geri sarsılma
    for (const s of [1, 2] as Seat[]) {
      const m = this.models[s];
      const breathe = Math.sin(this.now * 1.6 + s);
      m.scale.y = 1 + breathe * 0.015;
      const head = m.getObjectByName("head");
      if (head) head.position.y = 1.5 + breathe * 0.02;
      this.recoil[s] *= 0.92;
      const away = s === 2 ? -1 : 1;
      m.position.z = this.modelBaseZ[s] + away * this.recoil[s];
      m.rotation.x = -away * this.recoil[s] * 0.15 * (s === 2 ? -1 : 1) * -1;
      m.position.x = this.recoil[s] > 0.05 ? Math.sin(this.now * 60) * this.recoil[s] * 0.08 : 0;
    }

    // Kalkanlar
    for (const s of [1, 2] as Seat[]) {
      const sh = this.shields[s];
      if (sh.state === "on") {
        sh.level += (1 - sh.level) * 0.15;
      } else if (sh.state === "off") {
        sh.level += (0 - sh.level) * 0.15;
      } else {
        sh.breakT += dt;
        const k = clamp01(sh.breakT / 0.5);
        sh.level = (1 - k) * (0.6 + 0.4 * Math.sin(this.now * 60));
        if (k >= 1) {
          sh.state = "off";
          sh.level = 0;
        }
      }
      sh.mats[0].opacity = Math.max(0, sh.level) * 0.3;
      sh.mats[1].opacity = Math.max(0, sh.level) * 0.1;
    }

    // Kamera sarsıntısı
    this.applyCamera(this.cam1, this.camBase1, 1);
    this.applyCamera(this.cam2, this.camBase2, 2);
  }

  private applyCamera(cam: THREE.PerspectiveCamera, base: THREE.Vector3, s: Seat) {
    const a = this.shake[s];
    cam.position.copy(base);
    if (a > 0.003) {
      cam.position.x += rnd(-a, a) * 0.35;
      cam.position.y += rnd(-a, a) * 0.35;
      cam.position.z += rnd(-a, a) * 0.2;
      cam.lookAt(this.lookTarget);
      cam.rotation.z += rnd(-a, a) * 0.08;
      this.shake[s] *= 0.9;
    } else {
      this.shake[s] = 0;
      cam.lookAt(this.lookTarget);
    }
  }

  private render() {
    const w = this.w;
    const h = this.h;
    const r = this.renderer;
    r.setScissorTest(true);
    r.setViewport(0, 0, w / 2, h);
    r.setScissor(0, 0, w / 2, h);
    r.render(this.scene, this.cam1);
    r.setViewport(w / 2, 0, w / 2, h);
    r.setScissor(w / 2, 0, w / 2, h);
    r.render(this.scene, this.cam2);
  }
}
