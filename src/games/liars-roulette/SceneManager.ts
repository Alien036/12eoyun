/**
 * SceneManager — TEK WebGLRenderer ile çoklu (split-screen) birinci şahıs kamera sistemi.
 *
 * - Her karede renderer.setScissorTest(true) + setViewport/setScissor ile her oyuncunun
 *   kendi PerspectiveCamera'sından aynı sahne çizilir.
 * - THREE.Layers:
 *     Layer 0       : ortak dünya (masa, ışıklar, kupalar, tabancalar, eller, iddia panosu)
 *     Layer (i+1)   : i. oyuncunun zarları (yalnızca o oyuncunun kamerasında görünür)
 *     Layer (8+i)   : i. oyuncunun kafa/gövdesi (kendi kamerası HARİÇ herkes görür)
 */
import * as THREE from "three";
import gsap from "gsap";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { computeLayout, type CellRect } from "./splitLayout";
import type { SoundFX } from "./SoundFX";
import {
  CUP_R,
  CUP_Z,
  DIE_SIZE,
  EYE_Y,
  EYE_Z,
  GUN_REST,
  TABLE_Y,
  createAvatar,
  createChair,
  createCup,
  createDie,
  createDust,
  createLamp,
  createModelKit,
  createRevolver,
  createRoom,
  createTable,
  dieQuaternion,
  drawSign,
  poseArm,
  setDieGlow,
  type AvatarRig,
  type CupRig,
  type DieMesh,
  type LampRig,
  type ModelKit,
  type RevolverRig,
} from "./ProceduralModels";

export const DICE_LAYER = (i: number) => i + 1;
export const HEAD_LAYER = (i: number) => 8 + i;

const YAW_MAX = THREE.MathUtils.degToRad(35);
const PITCH_MAX = THREE.MathUtils.degToRad(20);
const BASE_PITCH = -0.19;
const PEEK_TILT = THREE.MathUtils.degToRad(25);
const UP = new THREE.Vector3(0, 1, 0);

export interface SeatInit {
  name: string;
  avatar: string;
  isBot: boolean;
  colorHex: string;
  character: number;
}

interface SeatState {
  peek: number;
  cupLift: number;
  cupAir: number;
  cupShake: number;
  cupAside: number;
  diceSpread: number;
  slump: number;
  handsUp: number;
  gunHold: number;
  alive: boolean;
}

interface SeatRig {
  idx: number;
  phi: number; // seat group rotation.y
  group: THREE.Group;
  camera: THREE.PerspectiveCamera;
  avatar: AvatarRig;
  cup: CupRig;
  diceGroup: THREE.Group;
  dice: DieMesh[];
  homes: THREE.Vector3[];
  rows: THREE.Vector3[];
  yaws: number[];
  gunHolder: THREE.Group;
  gun: RevolverRig;
  turnRing: THREE.Mesh;
  st: SeatState;
  look: { tx: number; ty: number; cx: number; cy: number; stamp: number };
  fovBase: number;
  phase: number;
  leftTarget: THREE.Vector3;
  rightTarget: THREE.Vector3;
  headYaw: number;
}

const TEMPLE_POS = new THREE.Vector3(0.375, 1.44, 3.22);
const LEFT_REST = new THREE.Vector3(-0.5, TABLE_Y + 0.04, 2.15);
const RIGHT_REST = new THREE.Vector3(0.62, TABLE_Y + 0.04, 2.3);
const LEFT_SHIELD = new THREE.Vector3(-0.31, TABLE_Y + 0.17, CUP_Z + 0.1);
const PEEK_CAM = new THREE.Vector3(0, 1.22, 2.5);
const PEEK_LOOK = new THREE.Vector3(0, TABLE_Y + 0.06, CUP_Z + 0.5);

export class SceneManager {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly n: number;
  private seats: SeatRig[] = [];
  private cells: CellRect[];
  private px: { x: number; y: number; w: number; h: number }[] = [];
  private w = 1;
  private h = 1;
  private raf = 0;
  private last = performance.now();
  private disposed = false;
  private kit: ModelKit;
  private lamp: LampRig;
  private fillSpot: THREE.SpotLight;
  private dust: THREE.Points;
  private sign: THREE.Sprite;
  private signCanvas: HTMLCanvasElement;
  private signTex: THREE.CanvasTexture;
  private muzzleLight: THREE.PointLight;
  private muzzleFlash: THREE.Sprite;
  private muzzleT = 0;
  private muzzleObj: THREE.Object3D | null = null;
  private confetti: THREE.Points | null = null;
  private confettiVel: Float32Array | null = null;
  private tweens: gsap.core.Tween[] = [];
  private timelines: gsap.core.Timeline[] = [];
  private shake = 0;
  private focusSeat = -1;
  private focusW = { v: 0 };
  private turnIdx = -1;
  private time = 0;
  private lampBase = { intensity: 95 };

  constructor(
    canvas: HTMLCanvasElement,
    seatInits: SeatInit[],
    private sfx: SoundFX
  ) {
    this.n = seatInits.length;
    this.cells = computeLayout(this.n);
    this.kit = createModelKit();

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Gölge haritası kare başına yalnızca 1 kez güncellenir (her viewport için tekrar çizilmez)
    renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer = renderer;

    const scene = this.scene;
    scene.background = new THREE.Color(0x07060a);
    scene.fog = new THREE.FogExp2(0x07060a, 0.055);

    // Ortam yansıması (prosedürel — dosya yok)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.28;
    pmrem.dispose();

    // ---- ışıklar
    this.lamp = createLamp();
    scene.add(this.lamp.pivot);
    this.fillSpot = new THREE.SpotLight(0xffc98a, 38, 16, 1.25, 1, 1.4);
    this.fillSpot.position.set(0, 3.35, 0);
    this.fillSpot.target.position.set(0, 0, 0);
    scene.add(this.fillSpot, this.fillSpot.target);
    scene.add(new THREE.HemisphereLight(0x8a7560, 0x120c08, 0.45));
    const accent1 = new THREE.PointLight(0x00b8d4, 9, 10, 1.6);
    accent1.position.set(-6.5, 2.4, -5);
    const accent2 = new THREE.PointLight(0xff3b6b, 8, 10, 1.6);
    accent2.position.set(6.5, 2.4, 5);
    scene.add(accent1, accent2);

    // ---- dünya
    scene.add(createRoom());
    scene.add(createTable());
    this.dust = createDust();
    scene.add(this.dust);

    // ---- merkez iddia panosu (Sprite → tüm kameralara bakar)
    this.signCanvas = document.createElement("canvas");
    this.signCanvas.width = 1024;
    this.signCanvas.height = 384;
    this.signTex = new THREE.CanvasTexture(this.signCanvas);
    this.signTex.colorSpace = THREE.SRGBColorSpace;
    this.sign = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.signTex,
        transparent: true,
        depthWrite: false,
        fog: false,
      })
    );
    this.sign.scale.set(1.5, 0.5625, 1);
    this.sign.position.set(0, TABLE_Y + 0.5, 0);
    this.sign.visible = false;
    scene.add(this.sign);

    // ---- namlu flaşı
    this.muzzleLight = new THREE.PointLight(0xffa24a, 0, 7, 1.5);
    scene.add(this.muzzleLight);
    this.muzzleFlash = new THREE.Sprite(
      new THREE.SpriteMaterial({
        color: 0xffd08a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    this.muzzleFlash.scale.set(0.01, 0.01, 1);
    scene.add(this.muzzleFlash);

    // ---- koltuklar
    seatInits.forEach((init, i) => this.buildSeat(init, i));

    this.resize(canvas.clientWidth || 800, canvas.clientHeight || 600);
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  // ===================================================================== kurulum
  private buildSeat(init: SeatInit, i: number): void {
    const theta = (i / this.n) * Math.PI * 2;
    const phi = -theta; // saat yönünde artan indeks
    const group = new THREE.Group();
    group.rotation.y = phi;
    this.scene.add(group);

    const avatar = createAvatar(init.character, init.colorHex);
    group.add(avatar.bodyGroup, avatar.handsGroup, createChair());
    // gövde+kafa → özel kafa katmanı (kendi kamerasında gizli)
    avatar.bodyGroup.traverse((o) => o.layers.set(HEAD_LAYER(i)));

    // kupa (ortak katman)
    const cup = createCup(this.kit);
    cup.pivot.position.set(0, TABLE_Y, CUP_Z - CUP_R);
    group.add(cup.pivot);

    // zarlar (özel katman)
    const diceGroup = new THREE.Group();
    diceGroup.position.set(0, TABLE_Y, CUP_Z);
    group.add(diceGroup);
    const dice: DieMesh[] = [];
    const homes: THREE.Vector3[] = [];
    const rows: THREE.Vector3[] = [];
    const homeXZ: [number, number][] = [
      [-0.1, -0.09],
      [0.1, -0.09],
      [-0.1, 0.1],
      [0.1, 0.1],
      [0.0, 0.0],
    ];
    for (let d = 0; d < 5; d++) {
      const die = createDie(this.kit);
      die.layers.set(DICE_LAYER(i));
      homes.push(new THREE.Vector3(homeXZ[d][0], DIE_SIZE / 2, homeXZ[d][1]));
      rows.push(new THREE.Vector3((d - 2) * 0.135, DIE_SIZE / 2, 0.02));
      die.position.copy(homes[d]);
      diceGroup.add(die);
      dice.push(die);
    }

    // altıpatlar
    const gun = createRevolver();
    const gunHolder = new THREE.Group();
    gunHolder.position.copy(GUN_REST);
    gunHolder.rotation.y = 0.12;
    gunHolder.add(gun.group);
    group.add(gunHolder);

    // sırası gelen oyuncu halkası
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.34, 0.4, 48),
      new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, TABLE_Y + 0.006, CUP_Z);
    group.add(ring);

    // kamera (koltuğun göz hizasında, masa merkezine hafif eğimli)
    const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 60);
    camera.rotation.order = "YXZ";
    camera.position.set(0, EYE_Y, EYE_Z);
    camera.rotation.x = BASE_PITCH;
    camera.layers.set(0);
    camera.layers.enable(DICE_LAYER(i));
    for (let j = 0; j < this.n; j++) {
      if (j !== i) camera.layers.enable(HEAD_LAYER(j));
    }
    group.add(camera);

    // gölge/ışık için tüm mesh'ler (katman 0 olanlar zaten); kafa katmanı gölge vermez → kabul
    group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        (o as THREE.Mesh).receiveShadow = true;
      }
    });

    this.seats.push({
      idx: i,
      phi,
      group,
      camera,
      avatar,
      cup,
      diceGroup,
      dice,
      homes,
      rows,
      yaws: dice.map(() => Math.random() * Math.PI * 2),
      gunHolder,
      gun,
      turnRing: ring,
      st: {
        peek: 0,
        cupLift: 0,
        cupAir: 0,
        cupShake: 0,
        cupAside: 0,
        diceSpread: 0,
        slump: 0,
        handsUp: 0,
        gunHold: 0,
        alive: true,
      },
      look: { tx: 0, ty: 0, cx: 0, cy: 0, stamp: 0 },
      fovBase: 58,
      phase: Math.random() * 10,
      leftTarget: LEFT_REST.clone(),
      rightTarget: RIGHT_REST.clone(),
      headYaw: 0,
    });
  }

  // ===================================================================== dış API
  getCells(): CellRect[] {
    return this.cells;
  }

  resize(w: number, h: number): void {
    if (w < 2 || h < 2) return;
    this.w = w;
    this.h = h;
    this.renderer.setSize(w, h, false);
    const inset = this.n > 1 ? 2 : 0;
    this.px = this.cells.map((c) => ({
      x: Math.round(c.x * w) + inset,
      y: Math.round(c.y * h) + inset,
      w: Math.max(2, Math.round(c.w * w) - inset * 2),
      h: Math.max(2, Math.round(c.h * h) - inset * 2),
    }));
    this.seats.forEach((s, i) => {
      const r = this.px[i];
      const aspect = r.w / r.h;
      s.camera.aspect = aspect;
      // Dar (dikey) hücrelerde dikey FOV'u artırarak yatay görüşü koru
      const baseV = THREE.MathUtils.degToRad(56);
      const minAspect = 1.45;
      const v =
        aspect < minAspect
          ? 2 * Math.atan((Math.tan(baseV / 2) * minAspect) / aspect)
          : baseV;
      s.fovBase = Math.min(88, THREE.MathUtils.radToDeg(v));
      s.camera.fov = s.fovBase;
      s.camera.updateProjectionMatrix();
    });
  }

  /** Fare/dokunma konumu (hücre içinde -1..1) → kafa çevirme hedefi */
  setLook(idx: number, nx: number, ny: number): void {
    const s = this.seats[idx];
    if (!s) return;
    s.look.tx = THREE.MathUtils.clamp(nx, -1, 1);
    s.look.ty = THREE.MathUtils.clamp(ny, -1, 1);
    s.look.stamp = this.time;
  }

  setTurn(idx: number): void {
    this.turnIdx = idx;
  }

  setPeek(idx: number, on: boolean): void {
    const s = this.seats[idx];
    if (!s || !s.st.alive) return;
    this.track(
      gsap.to(s.st, {
        peek: on ? 1 : 0,
        duration: on ? 0.38 : 0.3,
        ease: "power2.out",
      })
    );
  }

  setAllPeekOff(): void {
    this.seats.forEach((s) => {
      gsap.killTweensOf(s.st, "peek");
      this.track(gsap.to(s.st, { peek: 0, duration: 0.2 }));
    });
  }

  /** Orta iddia panosu */
  setSign(
    lines: { text: string; size: number; color: string }[] | null,
    accent = "#00e5ff"
  ): void {
    if (!lines) {
      this.sign.visible = false;
      return;
    }
    drawSign(this.signCanvas, lines, accent);
    this.signTex.needsUpdate = true;
    this.sign.visible = true;
  }

  /** Raunt başı: kupalar havada sallanıp masaya sertçe kapatılır, zarlar gizlenir. */
  dealAndShake(values: (number[] | null)[]): Promise<void> {
    return new Promise((resolve) => {
      const tl = this.newTimeline();
      this.sfx.whoosh();
      // 1) kupalar zarları toplayıp havaya kalkar
      this.seats.forEach((s) => {
        if (!s.st.alive) return;
        s.cup.pivot.visible = true;
        tl.to(
          s.st,
          {
            cupAside: 0,
            cupLift: 0,
            cupAir: 0.5,
            diceSpread: 0,
            peek: 0,
            duration: 0.5,
            ease: "power2.inOut",
          },
          0
        );
      });
      tl.call(() => {
        // zarları kupa içinde özel katmana al ve yeni değerleri yerleştir
        this.seats.forEach((s) => {
          if (!s.st.alive) return;
          const vals = values[s.idx];
          s.dice.forEach((die, d) => {
            setDieGlow(die, null);
            die.layers.set(DICE_LAYER(s.idx));
            if (vals) {
              s.yaws[d] = Math.random() * Math.PI * 2;
              die.userData.value = vals[d];
              // Üst yüz = gelen sayı, rastgele Y açısı
              die.quaternion.copy(dieQuaternion(vals[d], s.yaws[d]));
            }
          });
        });
        this.sfx.diceRattle(1.1);
      }, [], 0.5);
      // 2) şiddetli sallama
      this.seats.forEach((s) => {
        if (!s.st.alive) return;
        tl.to(s.st, { cupShake: 1, duration: 0.15 }, 0.5);
      });
      // 3) sertçe masaya kapat
      this.seats.forEach((s) => {
        if (!s.st.alive) return;
        tl.to(s.st, { cupShake: 0, cupAir: 0, duration: 0.16, ease: "power4.in" }, 1.75);
      });
      tl.call(
        () => {
          this.sfx.cupSlam();
          this.addShake(0.035);
          resolve();
        },
        [],
        1.91
      );
    });
  }

  /** YALANCI! → kupalar dramatik şekilde havaya kalkar, zarlar Layer 0'a alınır. */
  revealCups(): Promise<void> {
    return new Promise((resolve) => {
      const tl = this.newTimeline();
      this.sfx.whoosh();
      this.setAllPeekOff();
      this.seats.forEach((s) => {
        if (!s.st.alive) return;
        tl.to(s.st, { cupLift: 0.8, duration: 0.55, ease: "power3.out" }, 0);
      });
      tl.call(
        () => {
          // tüm zarlar ortak katmana (Layer 0) → tüm kameralarda görünür
          this.seats.forEach((s) => {
            if (!s.st.alive) return;
            s.dice.forEach((die) => die.layers.set(0));
          });
        },
        [],
        0.3
      );
      this.seats.forEach((s) => {
        if (!s.st.alive) return;
        tl.to(
          s.st,
          { cupAside: 1, cupLift: 0, duration: 0.6, ease: "power2.inOut" },
          0.55
        );
        tl.to(s.st, { diceSpread: 1, duration: 0.7, ease: "power2.out" }, 0.45);
      });
      tl.call(() => resolve(), [], 1.3);
    });
  }

  highlightDie(playerIdx: number, dieIdx: number, joker: boolean): void {
    const die = this.seats[playerIdx]?.dice[dieIdx];
    if (!die) return;
    setDieGlow(die, joker ? 0xffc21a : 0x00e5ff, 1.1);
  }

  clearHighlights(): void {
    this.seats.forEach((s) => s.dice.forEach((d) => setDieGlow(d, null)));
  }

  /** Rus Ruleti: kaybeden tabancayı alır, kameralar ona döner, tetik çekilir. */
  gunSequence(victim: number, fatal: boolean): Promise<void> {
    return new Promise((resolve) => {
      const s = this.seats[victim];
      if (!s) return resolve();
      const tl = this.newTimeline();
      this.focusSeat = victim;
      tl.to(this.focusW, { v: 1, duration: 0.9, ease: "power2.inOut" }, 0);
      tl.call(() => this.sfx.startHeartbeat(72), [], 0);
      // tabancayı eline al ve şakağa getir
      tl.to(s.st, { gunHold: 1, duration: 0.5, ease: "power2.out" }, 0.1);
      tl.to(
        s.gunHolder.position,
        { x: TEMPLE_POS.x, y: TEMPLE_POS.y, z: TEMPLE_POS.z, duration: 1.0, ease: "power2.inOut" },
        0.2
      );
      tl.to(
        s.gunHolder.rotation,
        { y: Math.PI / 2, x: 0, z: 0, duration: 1.0, ease: "power2.inOut" },
        0.2
      );
      // silindiri çevir
      const spin = Math.PI * 2 * 2 + Math.random() * Math.PI;
      tl.call(() => {
        this.sfx.cylinderSpin(1.0);
        this.sfx.setHeartbeatBpm(96);
      }, [], 1.25);
      tl.to(
        s.gun.cylinderPivot.rotation,
        { z: `+=${spin}`, duration: 1.1, ease: "power3.out" },
        1.25
      );
      // horoz kurulur, gerilim
      tl.call(() => {
        this.sfx.hammerCock();
        this.sfx.setHeartbeatBpm(132);
      }, [], 2.45);
      tl.to(s.gun.hammerPivot.rotation, { x: 0.8, duration: 0.18 }, 2.45);
      // tetik!
      tl.to(s.gun.hammerPivot.rotation, { x: 0, duration: 0.05 }, 3.5);
      tl.call(
        () => {
          this.sfx.stopHeartbeat();
          if (fatal) {
            this.sfx.gunshot();
            this.fireFlash(s.gun.muzzle);
            this.addShake(0.3);
          } else {
            this.sfx.dryClick();
            this.addShake(0.012);
          }
        },
        [],
        3.55
      );
      tl.to(
        s.gun.cylinderPivot.rotation,
        { z: `+=${Math.PI / 3}`, duration: 0.15 },
        3.6
      );
      // geri bırak
      tl.to(
        s.gunHolder.position,
        { x: GUN_REST.x, y: GUN_REST.y, z: GUN_REST.z, duration: 0.9, ease: "power2.inOut" },
        4.6
      );
      tl.to(s.gunHolder.rotation, { y: 0.12, duration: 0.9, ease: "power2.inOut" }, 4.6);
      tl.to(s.st, { gunHold: 0, duration: 0.5 }, 5.2);
      tl.to(this.focusW, { v: 0, duration: 0.9, ease: "power2.inOut" }, 4.6);
      tl.call(
        () => {
          this.focusSeat = -1;
          resolve();
        },
        [],
        5.55
      );
    });
  }

  eliminate(idx: number): void {
    const s = this.seats[idx];
    if (!s) return;
    s.st.alive = false;
    s.cup.pivot.visible = false;
    s.dice.forEach((d) => (d.visible = false));
    s.turnRing.visible = false;
    s.avatar.bodyGroup.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && "emissive" in m && !Array.isArray(m)) {
        m.emissive = new THREE.Color(0x4a0000);
        m.emissiveIntensity = 0.7;
      }
    });
    this.track(gsap.to(s.st, { slump: 1, duration: 0.9, ease: "bounce.out" }));
  }

  celebrate(winnerIdx: number): void {
    const s = this.seats[winnerIdx];
    if (!s) return;
    this.focusSeat = winnerIdx;
    this.track(gsap.to(this.focusW, { v: 1, duration: 1.2, ease: "power2.inOut" }));
    this.track(gsap.to(s.st, { handsUp: 1, duration: 0.8, ease: "back.out(2)" }));
    this.lamp.spot.color.set(0xffd34d);
    this.lamp.bulbMat.emissive.set(0xffc21a);
    // altın konfeti
    const count = 220;
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 3;
      pos[i * 3 + 1] = 3 + Math.random() * 2;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 3;
      vel[i * 3] = (Math.random() - 0.5) * 0.4;
      vel[i * 3 + 1] = -0.6 - Math.random() * 0.8;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.confetti = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xffd34d,
        size: 0.05,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.confettiVel = vel;
    this.scene.add(this.confetti);
  }

  addShake(amount: number): void {
    this.shake = Math.max(this.shake, amount);
  }

  // ===================================================================== iç mekanizma
  private track(t: gsap.core.Tween): gsap.core.Tween {
    this.tweens.push(t);
    return t;
  }

  private newTimeline(): gsap.core.Timeline {
    const tl = gsap.timeline();
    this.timelines.push(tl);
    return tl;
  }

  private fireFlash(muzzle: THREE.Object3D): void {
    this.muzzleObj = muzzle;
    this.muzzleT = 1;
  }

  private loop(): void {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    this.update(dt, this.time);
    this.render();
  }

  private update(dt: number, t: number): void {
    // lamba sallanması + titreme
    this.lamp.pivot.rotation.z = Math.sin(t * 0.7) * 0.025;
    this.lamp.pivot.rotation.x = Math.cos(t * 0.53) * 0.02;
    this.lamp.spot.intensity =
      this.lampBase.intensity * (1 + Math.sin(t * 23) * 0.012 + Math.sin(t * 7.3) * 0.015);
    this.lamp.bulbMat.emissiveIntensity = 3 + Math.sin(t * 17) * 0.15;

    // toz
    const dp = this.dust.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < dp.count; i++) {
      dp.setY(i, dp.getY(i) + Math.sin(t * 0.3 + i) * 0.0008);
      dp.setX(i, dp.getX(i) + Math.cos(t * 0.2 + i * 1.3) * 0.0006);
    }
    dp.needsUpdate = true;

    // konfeti
    if (this.confetti && this.confettiVel) {
      const p = this.confetti.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        let y = p.getY(i) + this.confettiVel[i * 3 + 1] * dt;
        if (y < 0.8) y = 4.5;
        p.setXYZ(
          i,
          p.getX(i) + this.confettiVel[i * 3] * dt,
          y,
          p.getZ(i) + this.confettiVel[i * 3 + 2] * dt
        );
      }
      p.needsUpdate = true;
    }

    // namlu flaşı
    if (this.muzzleT > 0 && this.muzzleObj) {
      const wp = new THREE.Vector3();
      this.muzzleObj.getWorldPosition(wp);
      this.muzzleLight.position.copy(wp);
      this.muzzleFlash.position.copy(wp);
      this.muzzleLight.intensity = 60 * this.muzzleT * this.muzzleT;
      const sc = 0.55 * this.muzzleT + 0.05;
      this.muzzleFlash.scale.set(sc, sc, 1);
      (this.muzzleFlash.material as THREE.SpriteMaterial).opacity = this.muzzleT;
      this.muzzleT = Math.max(0, this.muzzleT - dt * 5);
      if (this.muzzleT === 0) {
        this.muzzleLight.intensity = 0;
        (this.muzzleFlash.material as THREE.SpriteMaterial).opacity = 0;
      }
    }

    this.shake *= Math.exp(-dt * 5);
    if (this.shake < 0.0005) this.shake = 0;

    const focusPos = new THREE.Vector3();
    this.seats.forEach((s) => this.updateSeat(s, dt, t, focusPos));
  }

  private updateSeat(s: SeatRig, dt: number, t: number, tmp: THREE.Vector3): void {
    const st = s.st;
    const i = s.idx;

    // ---- kupa
    const sh = st.cupShake;
    const jx = Math.sin(t * 41 + i) * 0.035 * sh;
    const jz = Math.cos(t * 37 + i) * 0.03 * sh;
    const jy = Math.abs(Math.sin(t * 29 + i)) * 0.06 * sh;
    s.cup.pivot.position.set(
      jx - st.cupAside * 0.62,
      TABLE_Y + st.cupLift + st.cupAir + jy + st.cupAside * (CUP_R - 0.01),
      CUP_Z - CUP_R + jz
    );
    s.cup.pivot.rotation.set(
      -st.peek * PEEK_TILT + Math.sin(t * 33 + i) * 0.14 * sh,
      0,
      st.cupAside * Math.PI * 0.5 + Math.cos(t * 27 + i) * 0.14 * sh
    );

    // ---- zarlar (kupanın altında / sahibine doğru kayar / açılışta sıralanır)
    const spread = st.diceSpread;
    s.diceGroup.position.set(
      jx,
      TABLE_Y + st.cupAir + jy,
      CUP_Z + st.peek * 0.5 * (1 - spread) + jz
    );
    s.dice.forEach((die, d) => {
      die.position.lerpVectors(s.homes[d], s.rows[d], spread);
      die.position.y += Math.sin(spread * Math.PI) * 0.05;
    });

    // ---- sıra halkası
    const isTurn = this.turnIdx === i && st.alive;
    const ringMat = s.turnRing.material as THREE.MeshBasicMaterial;
    const targetOp = isTurn ? 0.55 + Math.sin(t * 4) * 0.2 : 0;
    ringMat.opacity += (targetOp - ringMat.opacity) * Math.min(1, dt * 8);

    // ---- avatar animasyonu
    const av = s.avatar;
    const breath = Math.sin(t * 1.5 + s.phase);
    av.torso.scale.y = 1 + breath * 0.012;
    // slump (elenme)
    av.bodyGroup.rotation.x = st.slump * 0.35;
    av.bodyGroup.position.y = -st.slump * 0.12;
    av.bodyGroup.position.z = -st.slump * 0.0;

    // kafa dikkati: odak varsa o kişiye, yoksa sırası gelene bak
    const targetSeat = this.focusW.v > 0.4 && this.focusSeat >= 0 ? this.focusSeat : this.turnIdx;
    let headYawT = 0;
    if (targetSeat >= 0 && targetSeat !== i) {
      this.localDir(s, this.seats[targetSeat], av.headBase, tmp);
      headYawT = THREE.MathUtils.clamp(Math.atan2(-tmp.x, -tmp.z), -1.1, 1.1);
    }
    s.headYaw += (headYawT - s.headYaw) * Math.min(1, dt * 3);
    av.head.rotation.y = s.headYaw;
    av.head.rotation.x = st.slump * 0.7 + Math.sin(t * 0.9 + s.phase) * 0.02;
    av.head.position.set(
      av.headBase.x,
      av.headBase.y + breath * 0.006 - st.slump * 0.06,
      av.headBase.z
    );

    // eller
    let lt = LEFT_REST.clone();
    let rt = RIGHT_REST.clone();
    if (isTurn) {
      // parmak tıklatma (sıra sende)
      lt.y += 0.025 + Math.abs(Math.sin(t * 6)) * 0.035;
    }
    lt = lt.lerp(LEFT_SHIELD, st.peek);
    // sağ el: tabancayı tutuyorsa kavrama noktasına
    if (st.gunHold > 0.001) {
      const holder = s.gunHolder;
      const grip = new THREE.Vector3(0, -0.09, 0.09).applyEuler(holder.rotation).add(holder.position);
      rt = rt.lerp(grip, st.gunHold);
      av.rightHand.rotation.y += (holder.rotation.y - av.rightHand.rotation.y) * 0.3;
    } else {
      av.rightHand.rotation.y *= 0.9;
    }
    if (st.handsUp > 0.001) {
      lt.lerp(new THREE.Vector3(-0.42, 1.55, 2.95), st.handsUp);
      rt.lerp(new THREE.Vector3(0.42, 1.55, 2.95), st.handsUp);
    }
    s.leftTarget.lerp(lt, Math.min(1, dt * 9));
    s.rightTarget.lerp(rt, Math.min(1, dt * 9));
    av.leftHand.position.copy(s.leftTarget);
    av.rightHand.position.copy(s.rightTarget);
    av.leftHand.rotation.z = 0;
    av.leftHand.rotation.x = -st.peek * 0.5 - st.handsUp * 0.9;
    av.rightHand.rotation.x = -st.handsUp * 0.9;
    poseArm(av.leftArm, av.shoulderL, s.leftTarget, -1);
    poseArm(av.rightArm, av.shoulderR, s.rightTarget, 1);

    // ---- kamera
    // fare yoksa kafayı yavaşça ortaya getir
    if (t - s.look.stamp > 2.2) {
      s.look.tx *= 1 - Math.min(1, dt * 0.8);
      s.look.ty *= 1 - Math.min(1, dt * 0.8);
    }
    const k = Math.min(1, dt * 7);
    s.look.cx += (s.look.tx - s.look.cx) * k;
    s.look.cy += (s.look.ty - s.look.cy) * k;

    const peek = st.peek;
    let yaw = -s.look.cx * YAW_MAX;
    let pitch = BASE_PITCH - s.look.cy * PITCH_MAX;
    // hafif nefes/idle sway
    yaw += Math.sin(t * 0.42 + s.phase) * 0.012;
    pitch += Math.sin(t * 0.57 + s.phase * 1.3) * 0.008;

    // gizli bakış: kupanın içine doğru yaklaş
    const camPos = new THREE.Vector3(0, EYE_Y + breath * 0.004, EYE_Z).lerp(PEEK_CAM, peek);
    if (peek > 0.001) {
      const dx = PEEK_LOOK.x - camPos.x;
      const dy = PEEK_LOOK.y - camPos.y;
      const dz = PEEK_LOOK.z - camPos.z;
      const peekPitch = Math.atan2(dy, Math.hypot(dx, dz));
      pitch = THREE.MathUtils.lerp(pitch, peekPitch + -s.look.cy * 0.08, peek);
      yaw *= 1 - 0.75 * peek;
    }

    // tüm kameralar tetik çeken kişiye hafifçe döner
    if (this.focusSeat >= 0 && this.focusW.v > 0.001 && this.focusSeat !== i) {
      this.localDir(s, this.seats[this.focusSeat], new THREE.Vector3(0, 1.4, 3.22), tmp, camPos);
      const fy = THREE.MathUtils.clamp(Math.atan2(-tmp.x, -tmp.z), -0.85, 0.85);
      const fp = Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z));
      const w = this.focusW.v * 0.7;
      yaw += (fy - yaw) * w;
      pitch += (fp - pitch) * w;
    }

    // ekran sarsıntısı
    if (this.shake > 0) {
      const a = this.shake;
      camPos.x += (Math.random() - 0.5) * a * 0.5;
      camPos.y += (Math.random() - 0.5) * a * 0.5;
      yaw += (Math.random() - 0.5) * a * 0.5;
      pitch += (Math.random() - 0.5) * a * 0.5;
    }
    s.camera.position.copy(camPos);
    s.camera.rotation.set(pitch, yaw, 0);
    const fov = s.fovBase * (1 - 0.3 * peek);
    if (Math.abs(fov - s.camera.fov) > 0.01) {
      s.camera.fov = fov;
      s.camera.updateProjectionMatrix();
    }
  }

  /** `from` koltuğunun yerel çerçevesinde, `to` koltuğundaki `localPoint`'e olan yön vektörü. */
  private localDir(
    from: SeatRig,
    to: SeatRig,
    localPoint: THREE.Vector3,
    out: THREE.Vector3,
    origin?: THREE.Vector3
  ): void {
    out.copy(localPoint).applyAxisAngle(UP, to.phi - from.phi);
    const o = origin ?? new THREE.Vector3(0, EYE_Y, EYE_Z);
    out.sub(o);
  }

  private render(): void {
    const r = this.renderer;
    r.setScissorTest(true);
    r.setViewport(0, 0, this.w, this.h);
    r.setScissor(0, 0, this.w, this.h);
    r.setClearColor(0x000000, 1);
    r.clear();
    for (let i = 0; i < this.seats.length; i++) {
      const p = this.px[i];
      if (!p) continue;
      const y = this.h - (p.y + p.h);
      r.setViewport(p.x, y, p.w, p.h);
      r.setScissor(p.x, y, p.w, p.h);
      // gölge haritası yalnızca ilk görünümde yenilenir
      r.shadowMap.needsUpdate = i === 0;
      r.render(this.scene, this.seats[i].camera);
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.timelines.forEach((tl) => tl.kill());
    this.tweens.forEach((tw) => tw.kill());
    this.seats.forEach((s) => gsap.killTweensOf([s.st, s.gunHolder.position, s.gunHolder.rotation]));
    gsap.killTweensOf(this.focusW);
    this.sfx.stopHeartbeat();
    const mats = new Set<THREE.Material>();
    const geos = new Set<THREE.BufferGeometry>();
    const texs = new Set<THREE.Texture>();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) geos.add(m.geometry);
      const mt = m.material as THREE.Material | THREE.Material[] | undefined;
      if (mt) (Array.isArray(mt) ? mt : [mt]).forEach((x) => mats.add(x));
    });
    mats.forEach((m) => {
      Object.values(m).forEach((v) => {
        if (v && (v as THREE.Texture).isTexture) texs.add(v as THREE.Texture);
      });
      m.dispose();
    });
    geos.forEach((g) => g.dispose());
    texs.forEach((t) => t.dispose());
    this.kit.diceTextures.forEach((t) => t?.dispose());
    this.signTex.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
