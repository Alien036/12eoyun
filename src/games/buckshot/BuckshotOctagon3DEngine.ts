import * as THREE from "three";
import type { BuckshotItemKey, ShellType } from "./BuckshotView";
import {
  ITEM_3D_LABELS,
  buildDetailedHand,
  buildIndustrialRespiratorHead,
  buildPorcelainNightmareHead,
  buildRivetedWelderBallisticHead,
  buildSovietGasMaskHead,
  configureSharpTexture,
  create3DItemModel,
  createBrushedSteelTexture,
  createChalkLabelTexture,
  createGrungeBrickTextures,
  createRustyMetalTextures,
  createTargetBadgeTexture,
  createWalnutWoodTextures,
} from "./Buckshot3DEngine";
import { sound } from "@/lib/sound";

export type OctagonSeat = 1 | 2 | 3 | 4;

export interface OctagonPlayerSnapshot {
  seat: OctagonSeat;
  name: string;
  hp: number;
  maxHp: number;
  alive: boolean;
  jammed: boolean;
  items: (BuckshotItemKey | null)[];
}

export interface BuckshotOctagon3DStateSnapshot {
  playerCount: 3 | 4;
  viewMode: "quad" | "active_fullscreen";
  turnSeat: OctagonSeat;
  turnDirection: 1 | -1; // 1 = Saat Yönü (1->2->3->4), -1 = Ters Yön (1->4->3->2)
  isSawedOff: boolean;
  players: OctagonPlayerSnapshot[];
  revealShells: ShellType[] | null;
  gunPickedUpBy: OctagonSeat | null;
  gunAimSeat: OctagonSeat | null;
  jammerPendingBy: OctagonSeat | null;
  adrenalineStealBy: OctagonSeat | null;
  currentChamberShell?: ShellType | null;
}

export interface OctagonRaycastHitResult {
  viewportSeat: OctagonSeat;
  hitType:
    | "shotgun"
    | "item"
    | "target_opponent"
    | "target_self"
    | "table_cancel"
    | "none";
  targetSeat?: OctagonSeat;
  trayOwner?: OctagonSeat;
  slotIndex?: number;
  itemKey?: BuckshotItemKey;
}

export interface OctagonCrateDealEntry {
  ownerSeat: OctagonSeat;
  slotIndex: number;
  itemKey: BuckshotItemKey;
}

interface OctagonCrateDealFlight {
  ownerSeat: OctagonSeat;
  slotIndex: number;
  itemKey: BuckshotItemKey;
  mesh: THREE.Group;
  curve: THREE.QuadraticBezierCurve3;
  targetPos: THREE.Vector3;
  targetRotY: number;
  startTime: number;
  duration: number;
  landed: boolean;
}

interface OctagonCrateRig {
  root: THREE.Group;
  lidPivot: THREE.Group;
  frontLatch: THREE.Mesh;
}

interface OctagonAvatarRig {
  seat: OctagonSeat;
  root: THREE.Group;
  torsoGroup: THREE.Group;
  maskGroup: THREE.Group;
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  jammedSparkMesh: THREE.Mesh;
  targetReticleGroup: THREE.Group;
  targetBadgeMat: THREE.MeshBasicMaterial;
  baseLeftHandPos: THREE.Vector3;
  baseRightHandPos: THREE.Vector3;
  stationSpotlight: THREE.SpotLight;
  monitorLeds: THREE.Mesh[];
  monitorJammedLight: THREE.Mesh;
}

interface EjectedOctagonShell {
  mesh: THREE.Group;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  settled: boolean;
  bounces: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

// İstasyon Açıları (Saat Yönü: 1=Güney +Z, 2=Batı -X, 3=Kuzey -Z, 4=Doğu +X)
// Birinci şahıs kamerasından bakıldığında:
// Solunda bir sonraki saat yönü koltuk, Karşısında +2 koltuk, Sağında bir önceki koltuk oturur!
const SEAT_ANGLES: Record<OctagonSeat, number> = {
  1: 0, // Güney (+Z, merkeze -Z yönünde bakar)
  2: -Math.PI / 2, // Batı (-X, merkeze +X yönünde bakar)
  3: Math.PI, // Kuzey (-Z, merkeze +Z yönünde bakar)
  4: Math.PI / 2, // Doğu (+X, merkeze -X yönünde bakar)
};

const OCT_TABLE_RADIUS = 1.38;
const OCT_SLOT_ROWS = [0.78, 1.04];
const OCT_SLOT_COLS = [-0.45, -0.25, 0.25, 0.45];

function createOctagonFeltTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = 1024;
  bumpCanvas.height = 1024;
  const bCtx = bumpCanvas.getContext("2d")!;

  // %100 yıpranmış koyu zeytin yeşili çuha (#385035)
  ctx.fillStyle = "#385035";
  ctx.fillRect(0, 0, 1024, 1024);

  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, 1024, 1024);

  // Hafif doğal çuha gölge geçişi (kenarları karartmadan yeşil çuhayı korur)
  const grad = ctx.createRadialGradient(512, 512, 60, 512, 512, 512);
  grad.addColorStop(0, "rgba(74, 106, 70, 0.35)");
  grad.addColorStop(0.75, "rgba(56, 80, 53, 0.25)");
  grad.addColorStop(1, "rgba(36, 54, 34, 0.48)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  for (let i = 0; i < 22000; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    ctx.fillStyle =
      Math.random() < 0.55
        ? `rgba(20, 32, 18, ${Math.random() * 0.22})`
        : `rgba(88, 124, 82, ${Math.random() * 0.16})`;
    ctx.fillRect(x, y, 2, 2);

    if (i < 10000) {
      const bVal = 105 + Math.floor(Math.random() * 50);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x, y, 2, 2);
    }
  }

  // Ölçek: [-1.38m, +1.38m] -> [0..1024px], 1m = 512 / 1.38 = 371.014px
  const scale = 512 / OCT_TABLE_RADIUS;

  ctx.save();
  ctx.translate(512, 512);

  // Sekizgen dış beyaz tebeşir çerçevesi
  ctx.strokeStyle = "rgba(248, 250, 252, 0.9)";
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4 + Math.PI / 8;
    const r = 1.24 * scale;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Merkez beyaz tebeşir çember ve taret halkası şablon çizgileri (r = 0.45m)
  ctx.strokeStyle = "rgba(248, 250, 252, 0.95)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 0.45 * scale, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(251, 191, 36, 0.85)";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 0.41 * scale, 0, Math.PI * 2);
  ctx.stroke();

  // 4 İstasyon için Beyaz Eşya Izgaraları, Gömülü Siyah Sandık Kapağı (u * 1.02) ve "DO NOT CROSS" şablon baskıları
  const boxPx = 0.165 * scale;
  const crateW = 0.26 * scale;
  const crateD = 0.18 * scale;
  const crateY = 1.02 * scale;

  for (let s = 0; s < 4; s++) {
    ctx.save();
    ctx.rotate((s * Math.PI) / 2);

    // "DO NOT CROSS" sarı-beyaz endüstriyel uyarı şeridi (radial = 0.56m)
    const warnY = 0.56 * scale;
    ctx.fillStyle = "rgba(245, 158, 11, 0.22)";
    ctx.fillRect(-130, warnY - 14, 260, 28);
    ctx.strokeStyle = "rgba(251, 191, 36, 0.85)";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(-130, warnY - 14, 260, 28);

    ctx.font = "900 16px monospace";
    ctx.fillStyle = "rgba(254, 243, 199, 0.95)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("⚠ DO NOT CROSS ⚠", 0, warnY);

    // Her oyuncunun tam ön ortasında gömülü siyah dikdörtgen sandık kapağı (u * 1.02, 0.26m x 0.18m)
    ctx.fillStyle = "#060809";
    ctx.fillRect(-crateW / 2, crateY - crateD / 2, crateW, crateD);
    ctx.strokeStyle = "rgba(248, 250, 252, 0.92)";
    ctx.lineWidth = 3.5;
    ctx.strokeRect(-crateW / 2, crateY - crateD / 2, crateW, crateD);

    // Sol 4 ve Sağ 4 beyaz eşya yuvası (cols = [-0.45, -0.25, 0.25, 0.45], rows = [0.78, 1.04])
    ctx.strokeStyle = "rgba(248, 250, 252, 0.95)";
    ctx.lineWidth = 4;
    OCT_SLOT_COLS.forEach((cx) => {
      OCT_SLOT_ROWS.forEach((ry) => {
        const px = cx * scale - boxPx / 2;
        const py = ry * scale - boxPx / 2;
        ctx.strokeRect(px, py, boxPx, boxPx);
      });
    });

    ctx.restore();
  }
  ctx.restore();

  const map = new THREE.CanvasTexture(canvas);
  configureSharpTexture(map, 16);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  configureSharpTexture(bumpMap, 16);

  return { map, bumpMap };
}

export class BuckshotOctagon3DEngine {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer | null = null;
  public initError: string | null = null;
  private scene: THREE.Scene;

  // 4 Oyuncu Kamerası + 1 CCTV Tepe Kamerası + 1 Tam Ekran Yumuşak Geçiş Kamerası
  private playerCams: Record<OctagonSeat, THREE.PerspectiveCamera>;
  private cctvCam: THREE.PerspectiveCamera;
  private activeFullCam: THREE.PerspectiveCamera;
  private fullCamCurrentPos = new THREE.Vector3(0, 1.68, 1.66);
  private fullCamCurrentLook = new THREE.Vector3(0, 0.95, -0.1);

  private raycaster: THREE.Raycaster;
  private clock: THREE.Clock;
  private animFrameId: number | null = null;
  private disposed = false;

  // Merkezi Döner Taret Halkası & Pompalı Tüfek
  private turretRingGroup!: THREE.Group;
  private turretDirectionChevrons: THREE.Mesh[] = [];
  private turretTargetAngle = 0;
  private turretCurrentAngle = 0;

  private shotgunGroup!: THREE.Group;
  private shotgunPumpGroup!: THREE.Group;
  private frontBarrelGroup!: THREE.Group;
  private cutBarrelRingMesh!: THREE.Mesh;
  private boltCarrierMesh!: THREE.Mesh;
  private chamberShellMesh!: THREE.Mesh;
  private chamberShellMat!: THREE.MeshStandardMaterial;
  private pumpOffsetZ = 0;
  private muzzleLight!: THREE.PointLight;
  private muzzleFlashTimer = 0;
  private flashFramesRemaining = 0;

  // 4 İstasyon Avatarları, Demir Eşya Sandıkları, Eşya Yuvaları ve Göğüs Hedef Halkaları
  private avatars: Record<OctagonSeat, OctagonAvatarRig> = {} as Record<
    OctagonSeat,
    OctagonAvatarRig
  >;
  private crates: Record<OctagonSeat, OctagonCrateRig> = {} as Record<
    OctagonSeat,
    OctagonCrateRig
  >;
  private selfTargets: Record<OctagonSeat, THREE.Group> = {} as Record<
    OctagonSeat,
    THREE.Group
  >;
  private slotPositions: Record<OctagonSeat, THREE.Vector3[]> = {
    1: [],
    2: [],
    3: [],
    4: [],
  };
  private itemMeshes: Record<OctagonSeat, (THREE.Group | null)[]> = {
    1: Array(8).fill(null),
    2: Array(8).fill(null),
    3: Array(8).fill(null),
    4: Array(8).fill(null),
  };
  private glowPads: Record<OctagonSeat, THREE.Mesh[]> = {
    1: [],
    2: [],
    3: [],
    4: [],
  };

  private interactiveTargets: THREE.Object3D[] = [];
  private tableCancelHitBox!: THREE.Mesh;
  private warningLedMeshes: THREE.Mesh[] = [];

  // 3D Mermi Gösterim Kutusu
  private shellTrayGroup!: THREE.Group;
  private shellTrayBoxGroup!: THREE.Group;

  // Sandık Eşya Dağıtım Sekansı
  private crateSequenceActive = false;
  private crateSequenceElapsed = 0;
  private crateRiseDur = 0.4;
  private crateLidOpenDur = 0.28;
  private crateRetractDur = 0.4;
  private crateTotalItemsDur = 0;
  private crateLidSoundPlayed = false;
  private crateSlamSoundPlayed = false;
  private crateFlights: OctagonCrateDealFlight[] = [];
  private onCrateItemLandedCb:
    | ((
        ownerSeat: OctagonSeat,
        slotIndex: number,
        itemKey: BuckshotItemKey
      ) => void)
    | null = null;
  private onCrateAllDoneCb: (() => void) | null = null;

  private ejectedShells: EjectedOctagonShell[] = [];
  private sparks: SparkParticle[] = [];
  private smokeClouds: {
    mesh: THREE.Mesh;
    vel: THREE.Vector3;
    life: number;
    maxLife: number;
    baseScale: number;
  }[] = [];
  private camShake: Record<OctagonSeat, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  private avatarHitRecoil: Record<OctagonSeat, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
  };

  private currentState: BuckshotOctagon3DStateSnapshot = {
    playerCount: 4,
    viewMode: "quad",
    turnSeat: 1,
    turnDirection: 1,
    isSawedOff: false,
    players: [
      {
        seat: 1,
        name: "OYUNCU 1",
        hp: 4,
        maxHp: 4,
        alive: true,
        jammed: false,
        items: Array(8).fill(null),
      },
      {
        seat: 2,
        name: "OYUNCU 2",
        hp: 4,
        maxHp: 4,
        alive: true,
        jammed: false,
        items: Array(8).fill(null),
      },
      {
        seat: 3,
        name: "OYUNCU 3",
        hp: 4,
        maxHp: 4,
        alive: true,
        jammed: false,
        items: Array(8).fill(null),
      },
      {
        seat: 4,
        name: "OYUNCU 4",
        hp: 4,
        maxHp: 4,
        alive: true,
        jammed: false,
        items: Array(8).fill(null),
      },
    ],
    revealShells: null,
    gunPickedUpBy: null,
    gunAimSeat: null,
    jammerPendingBy: null,
    adrenalineStealBy: null,
    currentChamberShell: null,
  };

  private lastItemsHash = "";
  private lastRevealHash = "";

  constructor(container: HTMLElement) {
    this.container = container;
    this.canvas = document.createElement("canvas");
    this.canvas.className = "w-full h-full block";
    container.appendChild(this.canvas);

    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();

    this.scene = new THREE.Scene();
    // Sis kaldırıldı — arka plandaki 6.0m x 3.5m x 6.0m tuğla oda ve endüstriyel dekorlar net görünsün
    this.scene.fog = null;

    // 4 Oyuncu Kamerası: fov = 58, near = 0.08, far = 25
    // THREE.Layers ile kendi karakter parçalarının tamamını (maske, omuz, el, gövde) gizler!
    this.playerCams = {
      1: new THREE.PerspectiveCamera(58, 1, 0.08, 25),
      2: new THREE.PerspectiveCamera(58, 1, 0.08, 25),
      3: new THREE.PerspectiveCamera(58, 1, 0.08, 25),
      4: new THREE.PerspectiveCamera(58, 1, 0.08, 25),
    };

    ([1, 2, 3, 4] as OctagonSeat[]).forEach((seat) => {
      const cam = this.playerCams[seat];
      cam.layers.enable(0);
      cam.layers.disable(seat); // Kendi karakter katmanını kesin olarak kapat
      cam.layers.enable(10 + seat); // Kendi "KENDİNE SIK" hedef halkası
      ([1, 2, 3, 4] as OctagonSeat[]).forEach((otherSeat) => {
        if (otherSeat !== seat) {
          cam.layers.enable(otherSeat); // Rakiplerin karakter ve maske katmanları
        }
      });
    });

    // 3 Kişilik modun 4. karesindeki Canlı CCTV Tepe Kamerası
    this.cctvCam = new THREE.PerspectiveCamera(58, 1, 0.08, 25);
    this.cctvCam.position.set(0, 3.15, 0.01);
    this.cctvCam.lookAt(0, 0.9, 0);
    this.cctvCam.layers.enable(0);
    this.cctvCam.layers.enable(1);
    this.cctvCam.layers.enable(2);
    this.cctvCam.layers.enable(3);
    this.cctvCam.layers.enable(4);

    // Tam Ekran Aktif Sıra Kamerası
    this.activeFullCam = new THREE.PerspectiveCamera(58, 1, 0.08, 25);

    this.initStationSlotCoordinates();
    this.setupLightingAndRoom();
    this.buildOctagonalTableAndTurret();
    this.shotgunGroup = this.build3DShotgun();
    this.scene.add(this.shotgunGroup);

    this.shellTrayGroup = this.build3DShellTrayBox();
    this.shellTrayGroup.position.set(0, 0.94, 0);
    this.scene.add(this.shellTrayGroup);

    ([1, 2, 3, 4] as OctagonSeat[]).forEach((seat) => {
      this.crates[seat] = this.buildStationItemCrate(seat);
      this.scene.add(this.crates[seat].root);

      this.avatars[seat] = this.buildStationAvatarAndMonitor(seat);
      this.scene.add(this.avatars[seat].root);

      this.selfTargets[seat] = this.buildSelfTargetReticle(seat);
      this.scene.add(this.selfTargets[seat]);
    });

    try {
      const gl = (this.canvas.getContext("webgl2", { antialias: true }) ||
        this.canvas.getContext("webgl", { antialias: true })) as
        | WebGLRenderingContext
        | WebGL2RenderingContext
        | null;

      if (!gl || gl.isContextLost()) {
        throw new Error("WebGL grafik bağlamı oluşturulamadı.");
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        context: gl as WebGLRenderingContext,
        antialias: true,
        powerPreference: "default",
      });
      this.renderer.setPixelRatio(dpr);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.05;
      this.renderer.setClearColor(0x050304, 1);

      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      this.scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.material) return;
        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        mats.forEach((m) => {
          const std = m as THREE.MeshStandardMaterial;
          if (std.map) {
            std.map.anisotropy = maxAniso;
            std.map.needsUpdate = true;
          }
          if (std.bumpMap) {
            std.bumpMap.anisotropy = maxAniso;
            std.bumpMap.needsUpdate = true;
          }
        });
      });
    } catch (err) {
      this.initError =
        err instanceof Error
          ? err.message
          : "WebGL 3D motoru başlatılırken hata oluştu.";
      this.disposed = true;
      return;
    }

    this.resize();
    this.animate();
  }

  private getSeatTransform(
    seat: OctagonSeat,
    localX: number,
    localY: number,
    localZ: number
  ): THREE.Vector3 {
    const angle = SEAT_ANGLES[seat];
    const v = new THREE.Vector3(localX, localY, localZ);
    v.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
    return v;
  }

  private initStationSlotCoordinates(): void {
    // Her istasyonun önünde Sol 4 ve Sağ 4 olmak üzere 8 eşya yuvası
    // radial: [0.78m, 1.04m], lateral: [-0.45m, -0.25m, 0.25m, 0.45m], y = 0.92m
    const rows = OCT_SLOT_ROWS;
    const cols = OCT_SLOT_COLS;

    ([1, 2, 3, 4] as OctagonSeat[]).forEach((seat) => {
      const coords: THREE.Vector3[] = [
        this.getSeatTransform(seat, cols[0], 0.92, rows[0]),
        this.getSeatTransform(seat, cols[1], 0.92, rows[0]),
        this.getSeatTransform(seat, cols[0], 0.92, rows[1]),
        this.getSeatTransform(seat, cols[1], 0.92, rows[1]),
        this.getSeatTransform(seat, cols[2], 0.92, rows[0]),
        this.getSeatTransform(seat, cols[3], 0.92, rows[0]),
        this.getSeatTransform(seat, cols[2], 0.92, rows[1]),
        this.getSeatTransform(seat, cols[3], 0.92, rows[1]),
      ];
      this.slotPositions[seat] = coords;
    });
  }

  private setupLightingAndRoom(): void {
    const ambient = new THREE.AmbientLight(0x241612, 0.55);
    this.scene.add(ambient);

    // Masanın tam tepesinden inen ana tungsten SpotLight (Kahverengi sahte koni YOK!)
    const centerSpot = new THREE.SpotLight(
      0xffc482,
      36,
      10,
      Math.PI / 2.2,
      0.65,
      1.4
    );
    centerSpot.position.set(0, 3.25, 0);
    centerSpot.target.position.set(0, 0.9, 0);
    centerSpot.castShadow = true;
    centerSpot.shadow.mapSize.set(1024, 1024);
    centerSpot.shadow.camera.near = 0.5;
    centerSpot.shadow.camera.far = 6;
    centerSpot.shadow.bias = -0.0005;
    this.scene.add(centerSpot);
    this.scene.add(centerSpot.target);

    // 4 Duvarın Önüne Sıcak Kehribar/Kızıl Duvar Işıkları (intensity: 25, distance: 8, decay: 1.2)
    // Duvarlar ±3.0m'de, ışıklar ±2.4m ve y = 2.2m'de
    const wallLightPositions = [
      new THREE.Vector3(0, 2.2, -2.4),
      new THREE.Vector3(0, 2.2, 2.4),
      new THREE.Vector3(-2.4, 2.2, 0),
      new THREE.Vector3(2.4, 2.2, 0),
    ];
    wallLightPositions.forEach((pos, idx) => {
      const wl = new THREE.PointLight(
        idx % 2 === 0 ? 0xff7a36 : 0xff622e,
        25,
        8,
        1.2
      );
      wl.position.copy(pos);
      this.scene.add(wl);
    });

    this.muzzleLight = new THREE.PointLight(0xff7700, 0, 8);
    this.muzzleLight.position.set(0, 1.15, 0);
    this.scene.add(this.muzzleLight);

    const brickTex = createGrungeBrickTextures();
    const rustTex = createRustyMetalTextures();

    // Kompakt 6.0m x 3.5m x 6.0m Kirli Kızıl-Kahve Tuğla Oda (duvarlar ±3.0m)
    const roomGeo = new THREE.BoxGeometry(6.0, 3.5, 6.0);
    const roomMat = new THREE.MeshStandardMaterial({
      map: brickTex.map,
      bumpMap: brickTex.bumpMap,
      bumpScale: 0.05,
      roughnessMap: brickTex.roughnessMap,
      roughness: 0.88,
      side: THREE.BackSide,
    });
    const roomMesh = new THREE.Mesh(roomGeo, roomMat);
    roomMesh.position.set(0, 1.75, 0);
    roomMesh.receiveShadow = true;
    this.scene.add(roomMesh);

    const darkIronMat = new THREE.MeshStandardMaterial({
      color: 0x1c1e22,
      bumpMap: rustTex.bumpMap,
      bumpScale: 0.025,
      metalness: 0.82,
      roughness: 0.45,
    });
    const rustMetalMat = new THREE.MeshStandardMaterial({
      map: rustTex.map,
      bumpMap: rustTex.bumpMap,
      bumpScale: 0.03,
      metalness: 0.75,
      roughness: 0.5,
    });
    const speakerCabMat = new THREE.MeshStandardMaterial({
      color: 0x181412,
      roughness: 0.82,
    });
    const speakerConeMat = new THREE.MeshStandardMaterial({
      color: 0x2c2623,
      roughness: 0.52,
    });
    const cartonMat = new THREE.MeshStandardMaterial({
      color: 0x6b4c30,
      roughness: 0.85,
    });
    const cableMat = new THREE.MeshStandardMaterial({
      color: 0x0a0a0c,
      roughness: 0.72,
    });

    // Tavan çelik I-kirişler (y = 3.38m)
    for (let z = -2.2; z <= 2.2; z += 1.45) {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(5.9, 0.14, 0.1),
        darkIronMat
      );
      beam.position.set(0, 3.38, z);
      this.scene.add(beam);
    }

    // Merkez tavan lambası şapkası (y = 3.3m)
    const centerHood = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.22, 14, 1, true),
      darkIronMat
    );
    centerHood.position.set(0, 3.32, 0);
    const centerBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe4b5 })
    );
    centerBulb.position.set(0, 3.24, 0);
    this.scene.add(centerHood, centerBulb);

    // 4 Köşede Çift Woofer'lı Hoparlör Kuleleri, Ekipman Rafları, Jeneratör Panoları ve 4 Kapaklı Sahne Spotları
    for (let s = 0; s < 4; s++) {
      const wallDecor = new THREE.Group();
      wallDecor.rotation.y = (s * Math.PI) / 2;

      // Sol köşede çift woofer'lı hoparlör kulesi + amfi
      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 1.35, 0.52),
        speakerCabMat
      );
      cab.position.set(-2.15, 0.68, -2.62);
      cab.rotation.y = 0.32;
      wallDecor.add(cab);

      [0.42, 0.96].forEach((wy) => {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.18, 0.022, 8, 16),
          darkIronMat
        );
        ring.position.set(-2.06, wy, -2.35);
        ring.rotation.y = 0.32;
        const cone = new THREE.Mesh(
          new THREE.CylinderGeometry(0.17, 0.06, 0.08, 14),
          speakerConeMat
        );
        cone.rotation.x = Math.PI / 2;
        cone.rotation.z = -0.32;
        cone.position.set(-2.07, wy, -2.37);
        wallDecor.add(ring, cone);
      });

      const amp = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.32, 0.44),
        darkIronMat
      );
      amp.position.set(-2.15, 1.52, -2.62);
      amp.rotation.y = 0.32;
      wallDecor.add(amp);

      // Metal ekipman rafı + karton kutu + bant makarası
      [0.65, 1.35, 2.05].forEach((sy) => {
        const shelf = new THREE.Mesh(
          new THREE.BoxGeometry(0.82, 0.035, 0.38),
          rustMetalMat
        );
        shelf.position.set(-1.18, sy, -2.76);
        wallDecor.add(shelf);
      });
      [-1.56, -0.8].forEach((px) => {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 2.25, 0.04),
          darkIronMat
        );
        post.position.set(px, 1.12, -2.58);
        wallDecor.add(post);
      });

      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.26, 0.28),
        cartonMat
      );
      box.position.set(-1.3, 1.5, -2.74);
      box.rotation.y = 0.2;
      const reel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.13, 0.035, 12),
        rustMetalMat
      );
      reel.rotation.x = Math.PI / 2;
      reel.position.set(-0.98, 1.5, -2.7);
      wallDecor.add(box, reel);

      // Sağ köşede endüstriyel elektrik panosu + ibreli kadranlar + kırmızı uyarı LED'i + gaz tüpü
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.98, 0.2),
        rustMetalMat
      );
      panel.position.set(1.28, 1.55, -2.85);
      wallDecor.add(panel);

      [-0.16, 0.16].forEach((dx) => {
        const dial = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.09, 0.03, 12),
          new THREE.MeshBasicMaterial({ color: 0xe7e5e4 })
        );
        dial.rotation.x = Math.PI / 2;
        dial.position.set(1.28 + dx, 1.72, -2.74);
        wallDecor.add(dial);
      });

      const warnLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      warnLed.position.set(1.28, 1.94, -2.73);
      wallDecor.add(warnLed);
      this.warningLedMeshes.push(warnLed);

      const gasTank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 1.15, 12),
        new THREE.MeshStandardMaterial({
          color: 0x991b1b,
          metalness: 0.55,
          roughness: 0.4,
        })
      );
      gasTank.position.set(2.15, 0.58, -2.65);
      wallDecor.add(gasTank);

      // Duvar boyunca yatay paslı buhar boruları
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 5.8, 10),
        rustMetalMat
      );
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, 2.68, -2.88);
      wallDecor.add(pipe);

      // Barn-door sahne spotu
      const spotFixture = new THREE.Group();
      spotFixture.position.set(1.45, 3.05, -2.15);
      spotFixture.lookAt(0, 1.25, 0);
      const housing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.13, 0.32, 12),
        darkIronMat
      );
      housing.rotation.x = Math.PI / 2;
      const lens = new THREE.Mesh(
        new THREE.CircleGeometry(0.1, 12),
        new THREE.MeshBasicMaterial({ color: 0xffcc88 })
      );
      lens.position.z = 0.165;
      spotFixture.add(housing, lens);
      wallDecor.add(spotFixture);

      // Tavandan sarkan kalın siyah elektrik kabloları
      const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.45, 3.4, -1.8),
        new THREE.Vector3(-1.85, 2.75, -2.35),
        new THREE.Vector3(-2.15, 1.65, -2.62),
      ]);
      const cableMesh = new THREE.Mesh(
        new THREE.TubeGeometry(cableCurve, 12, 0.022, 6, false),
        cableMat
      );
      wallDecor.add(cableMesh);

      this.scene.add(wallDecor);
    }
  }

  private buildOctagonalTableAndTurret(): void {
    const feltTex = createOctagonFeltTextures();
    const rustTex = createRustyMetalTextures();

    const rustMetalMat = new THREE.MeshStandardMaterial({
      map: rustTex.map,
      bumpMap: rustTex.bumpMap,
      bumpScale: 0.03,
      metalness: 0.78,
      roughness: 0.46,
    });
    const darkIronMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      bumpMap: rustTex.bumpMap,
      bumpScale: 0.02,
      metalness: 0.86,
      roughness: 0.4,
    });
    const feltMat = new THREE.MeshStandardMaterial({
      map: feltTex.map,
      bumpMap: feltTex.bumpMap,
      bumpScale: 0.018,
      roughness: 0.84,
      metalness: 0.04,
    });

    // Sekizgen Masa Üstü: dış yarıçap TAM 1.38m, kalınlık 0.08m, üst yüzey y = 0.90m
    const octRadius = OCT_TABLE_RADIUS;
    const tableGeo = new THREE.CylinderGeometry(octRadius, octRadius, 0.08, 8);
    tableGeo.rotateY(Math.PI / 8);

    // rotateY(Math.PI / 8) sonrası üst yüzeyin UV koordinatlarını düzlemsel [-1.38, +1.38] -> [0, 1] olarak hizala
    const posAttr = tableGeo.attributes.position;
    const normAttr = tableGeo.attributes.normal;
    const uvAttr = tableGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      if (normAttr.getY(i) > 0.5) {
        const vx = posAttr.getX(i);
        const vz = posAttr.getZ(i);
        uvAttr.setXY(
          i,
          0.5 + vx / (2 * octRadius),
          0.5 - vz / (2 * octRadius)
        );
      }
    }
    uvAttr.needsUpdate = true;

    const tableMesh = new THREE.Mesh(tableGeo, [
      rustMetalMat,
      feltMat,
      rustMetalMat,
    ]);
    tableMesh.position.set(0, 0.86, 0); // Üst yüzey tam y = 0.90m
    tableMesh.receiveShadow = true;
    tableMesh.userData = { hitType: "table_cancel" };
    this.tableCancelHitBox = tableMesh;
    this.scene.add(tableMesh);

    // Ağır demir merkez masa ayağı
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.58, 0.82, 16),
      darkIronMat
    );
    pedestal.position.set(0, 0.41, 0);
    this.scene.add(pedestal);

    // 8 Kenar Demir Çerçeve (y <= 0.905 — masa yüzeyinden ASLA yukarı taşmaz!)
    const edgeDist = octRadius * Math.cos(Math.PI / 8); // 1.275m
    const sideLen = 2 * octRadius * Math.sin(Math.PI / 8) + 0.04; // ~1.09m
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const edgeGroup = new THREE.Group();
      edgeGroup.rotation.y = ang;

      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(sideLen, 0.085, 0.055),
        rustMetalMat
      );
      // Üst kenarı 0.86 + 0.0425 = 0.9025m (<= 0.905m)
      rim.position.set(0, 0.86, edgeDist + 0.02);
      edgeGroup.add(rim);

      // Köşe kenarlarında (i % 2 === 1: 45°, 135°, 225°, 315°) alçak oluklu demir radyatör bariyeri
      if (i % 2 === 1) {
        const radBarrier = new THREE.Group();
        radBarrier.position.set(0, 0.925, edgeDist - 0.06);

        const baseBar = new THREE.Mesh(
          new THREE.BoxGeometry(0.66, 0.05, 0.08),
          darkIronMat
        );
        radBarrier.add(baseBar);

        for (let r = -0.27; r <= 0.27; r += 0.09) {
          const rib = new THREE.Mesh(
            new THREE.BoxGeometry(0.028, 0.075, 0.1),
            rustMetalMat
          );
          rib.position.set(r, 0.01, 0);
          radBarrier.add(rib);
        }
        edgeGroup.add(radBarrier);
      }

      this.scene.add(edgeGroup);
    }

    // MERKEZİ DÖNER TÜFEK HALKASI (Rotating Turret Ring): (0, 0.92, 0), yarıçap 0.44m
    this.turretRingGroup = new THREE.Group();
    this.turretRingGroup.position.set(0, 0.92, 0);

    const basePedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.41, 0.44, 0.03, 28),
      darkIronMat
    );
    basePedestal.receiveShadow = true;
    this.turretRingGroup.add(basePedestal);

    const outerGearRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.43, 0.02, 10, 32),
      rustMetalMat
    );
    outerGearRing.rotation.x = Math.PI / 2;
    outerGearRing.position.y = 0.008;
    this.turretRingGroup.add(outerGearRing);

    // Dairesel platformun çevresinde 8 adet parlayan LED yön oku
    const chevronGeo = new THREE.ConeGeometry(0.026, 0.07, 4);
    for (let c = 0; c < 8; c++) {
      const cAng = (c * Math.PI) / 4;
      const chevMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 1.2,
      });
      const chev = new THREE.Mesh(chevronGeo, chevMat);
      const r = 0.36;
      chev.position.set(Math.sin(cAng) * r, 0.022, Math.cos(cAng) * r);
      chev.rotation.x = Math.PI / 2;
      chev.rotation.z = -cAng - Math.PI / 2;
      this.turretRingGroup.add(chev);
      this.turretDirectionChevrons.push(chev);
    }

    this.scene.add(this.turretRingGroup);

    // Her oyuncunun 8 eşya yuvasına parlak altlık plakaları ekle
    ([1, 2, 3, 4] as OctagonSeat[]).forEach((seat) => {
      const pads: THREE.Mesh[] = [];
      this.slotPositions[seat].forEach((pos) => {
        const padMat = new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.14,
        });
        const pad = new THREE.Mesh(
          new THREE.PlaneGeometry(0.155, 0.155),
          padMat
        );
        pad.rotation.x = -Math.PI / 2;
        pad.rotation.z = SEAT_ANGLES[seat];
        pad.position.set(pos.x, 0.903, pos.z);
        this.scene.add(pad);
        pads.push(pad);
      });
      this.glowPads[seat] = pads;
    });
  }

  private build3DShotgun(): THREE.Group {
    // (0, 0.96, 0) noktasında 0.82m uzunluğunda, parlak çelik namlulu (#9aa5b1) ve ceviz dipçikli (#854d27) 3D Pompalı Tüfek
    const gun = new THREE.Group();
    gun.position.set(0, 0.96, 0);

    const modelRoot = new THREE.Group();
    // Orijinal detaylı model ~2.45m -> 0.335 ölçekle tam 0.82m uzunluk!
    modelRoot.scale.setScalar(0.335);
    gun.add(modelRoot);

    const walnutTex = createWalnutWoodTextures();
    const steelTex = createBrushedSteelTexture();

    const woodMat = new THREE.MeshStandardMaterial({
      map: walnutTex.map,
      bumpMap: walnutTex.bumpMap,
      bumpScale: 0.02,
      color: 0x854d27,
      roughness: 0.42,
      metalness: 0.08,
    });
    const brushedSteelMat = new THREE.MeshStandardMaterial({
      map: steelTex,
      bumpMap: steelTex,
      bumpScale: 0.012,
      color: 0x9aa5b1,
      metalness: 0.88,
      roughness: 0.22,
    });
    const barrelSteelMat = new THREE.MeshStandardMaterial({
      map: steelTex,
      bumpMap: steelTex,
      bumpScale: 0.012,
      color: 0x9aa5b1,
      metalness: 0.92,
      roughness: 0.2,
    });
    const chromeBoltMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.95,
      roughness: 0.14,
    });

    const stockMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.23, 0.72),
      woodMat
    );
    stockMesh.position.set(0, -0.06, -0.72);
    stockMesh.rotation.x = 0.12;
    stockMesh.castShadow = true;
    modelRoot.add(stockMesh);

    const recBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.21, 0.62),
      brushedSteelMat
    );
    recBase.position.set(0, 0.02, -0.16);
    recBase.castShadow = true;
    modelRoot.add(recBase);

    this.chamberShellMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.4,
      metalness: 0.5,
    });
    this.chamberShellMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.18, 10),
      this.chamberShellMat
    );
    this.chamberShellMesh.rotation.x = Math.PI / 2;
    this.chamberShellMesh.position.set(0.035, 0.06, -0.11);
    this.chamberShellMesh.visible = false;
    modelRoot.add(this.chamberShellMesh);

    this.boltCarrierMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.086, 0.235),
      chromeBoltMat
    );
    this.boltCarrierMesh.position.set(0.078, 0.06, -0.11);
    modelRoot.add(this.boltCarrierMesh);

    const rearBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.058, 0.72, 16),
      barrelSteelMat
    );
    rearBarrel.rotation.x = Math.PI / 2;
    rearBarrel.position.set(0, 0.09, 0.49);
    rearBarrel.castShadow = true;
    modelRoot.add(rearBarrel);

    this.cutBarrelRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.032, 0.054, 16),
      new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        side: THREE.DoubleSide,
      })
    );
    this.cutBarrelRingMesh.position.set(0, 0.09, 0.852);
    this.cutBarrelRingMesh.visible = false;
    modelRoot.add(this.cutBarrelRingMesh);

    const magTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.044, 0.86, 14),
      brushedSteelMat
    );
    magTube.rotation.x = Math.PI / 2;
    magTube.position.set(0, 0.0, 0.56);
    modelRoot.add(magTube);

    this.frontBarrelGroup = new THREE.Group();
    const frontBarrelCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.052, 0.68, 16),
      barrelSteelMat
    );
    frontBarrelCyl.rotation.x = Math.PI / 2;
    frontBarrelCyl.position.set(0, 0.09, 1.19);
    this.frontBarrelGroup.add(frontBarrelCyl);
    modelRoot.add(this.frontBarrelGroup);

    this.shotgunPumpGroup = new THREE.Group();
    this.shotgunPumpGroup.position.set(0, -0.005, 0.54);
    const forendCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.068, 0.44, 14),
      woodMat
    );
    forendCore.rotation.x = Math.PI / 2;
    this.shotgunPumpGroup.add(forendCore);
    modelRoot.add(this.shotgunPumpGroup);

    // Geniş dokunma kutusu
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.28, 0.92),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0, 0.03, 0.04);
    hitBox.userData = { hitType: "shotgun" };
    gun.add(hitBox);

    gun.traverse((child) => {
      if (!child.userData?.hitType) {
        child.userData = { hitType: "shotgun" };
      }
    });

    return gun;
  }

  private build3DShellTrayBox(): THREE.Group {
    const root = new THREE.Group();
    const frameGroup = new THREE.Group();
    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      metalness: 0.85,
      roughness: 0.42,
    });
    const baseBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.03, 0.68),
      darkMetal
    );
    baseBox.position.set(-0.34, 0.01, 0);
    frameGroup.add(baseBox);
    this.shellTrayBoxGroup = frameGroup;
    root.add(frameGroup);
    root.visible = false;
    return root;
  }

  private buildStationItemCrate(seat: OctagonSeat): OctagonCrateRig {
    // Gömülü Demir Sandık (Crate): u * 1.02 konumunda (y = 0.91, boyut 0.26m x 0.18m)
    const root = new THREE.Group();
    const pos = this.getSeatTransform(seat, 0, 0.86, 1.02);
    root.position.copy(pos);
    root.rotation.y = SEAT_ANGLES[seat];
    root.visible = true;

    const rustTex = createRustyMetalTextures();
    const outerSteelMat = new THREE.MeshStandardMaterial({
      map: rustTex.map,
      bumpMap: rustTex.bumpMap,
      bumpScale: 0.02,
      color: 0x292524,
      metalness: 0.82,
      roughness: 0.46,
    });
    const brassLatchMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.88,
      roughness: 0.26,
    });

    const crateW = 0.26;
    const crateH = 0.1;
    const crateD = 0.18;
    const wallT = 0.016;

    const bottomPlate = new THREE.Mesh(
      new THREE.BoxGeometry(crateW, wallT, crateD),
      outerSteelMat
    );
    bottomPlate.position.y = -crateH / 2;
    root.add(bottomPlate);

    const frontWall = new THREE.Mesh(
      new THREE.BoxGeometry(crateW, crateH, wallT),
      outerSteelMat
    );
    frontWall.position.set(0, 0, crateD / 2 - wallT / 2);
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(crateW, crateH, wallT),
      outerSteelMat
    );
    backWall.position.set(0, 0, -crateD / 2 + wallT / 2);
    const leftWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallT, crateH, crateD - wallT * 2),
      outerSteelMat
    );
    leftWall.position.set(-crateW / 2 + wallT / 2, 0, 0);
    const rightWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallT, crateH, crateD - wallT * 2),
      outerSteelMat
    );
    rightWall.position.set(crateW / 2 - wallT / 2, 0, 0);
    root.add(frontWall, backWall, leftWall, rightWall);

    const frontLatch = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.035, 0.015),
      brassLatchMat
    );
    frontLatch.position.set(0, crateH / 2 - 0.01, crateD / 2 + 0.008);
    root.add(frontLatch);

    const lidPivot = new THREE.Group();
    // Menteşe ön/iç kenarda (-crateD / 2) böylece açıldığında 90° dikilip max y = 0.99m olur, görüşü kapatmaz
    lidPivot.position.set(0, crateH / 2, -crateD / 2 + 0.01);
    const lidTop = new THREE.Mesh(
      new THREE.BoxGeometry(crateW + 0.008, 0.016, crateD + 0.008),
      outerSteelMat
    );
    lidTop.position.set(0, 0.008, crateD / 2 - 0.01);
    lidPivot.add(lidTop);
    root.add(lidPivot);

    return { root, lidPivot, frontLatch };
  }

  private buildStationAvatarAndMonitor(seat: OctagonSeat): OctagonAvatarRig {
    const root = new THREE.Group();
    // İstasyon merkez referansı (0, 0, 0) ve koltuk açısı SEAT_ANGLES[seat]
    root.rotation.y = SEAT_ANGLES[seat];

    const coatColors: Record<OctagonSeat, number> = {
      1: 0x171311, // Porselen Kabus Maskeli
      2: 0x151b14, // Sovyet Gaz Maskeli
      3: 0x1e2022, // Beyaz Endüstriyel Solunum Maskeli
      4: 0x171c26, // Perçinli Demir Kaynakçı / Balistik Maskeli
    };
    const handStyles: Record<
      OctagonSeat,
      | "bandaged_dealer"
      | "tactical_leather"
      | "industrial_work"
      | "armored_welder"
    > = {
      1: "bandaged_dealer",
      2: "tactical_leather",
      3: "industrial_work",
      4: "armored_welder",
    };

    // Karakter Grubu: TÜM parçaları (maske, kafa, boyun, omuz/palto silüeti, eller) layer = seat katmanına atanır!
    // Böylece camP[seat] kendi gövdesini/yakasını/ellerini ASLA önünde görmez!
    const characterGroup = new THREE.Group();

    // Siyah dev kutu/silindir YASAK: Sadece koyu, dar ve alçak bir omuz/yaka silüeti (y = 1.05m, radial = 1.54m)
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 1.05, 1.54);

    const coatMat = new THREE.MeshStandardMaterial({
      color: coatColors[seat],
      roughness: 0.85,
      metalness: 0.1,
    });
    const shoulders = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.17, 0.22, 14),
      coatMat
    );
    shoulders.scale.set(1.25, 1, 0.65);
    torsoGroup.add(shoulders);
    characterGroup.add(torsoGroup);

    // Rakip Maskesi: (u.x * 1.52, 1.30, u.z * 1.52) — masadan 40cm yukarıda, gerçek insan kafası ölçeğinde (0.23m x 0.28m x 0.24m)
    const maskGroup = new THREE.Group();
    maskGroup.position.set(0, 1.3, 1.52);
    // Masanın merkezine (0, 1.05, 0) doğru hafif eğimli baksın (-Z yönü merkeze bakar)
    maskGroup.rotation.y = Math.PI;

    let headModel: THREE.Group;
    if (seat === 1) headModel = buildPorcelainNightmareHead();
    else if (seat === 2) headModel = buildSovietGasMaskHead();
    else if (seat === 3) headModel = buildIndustrialRespiratorHead();
    else headModel = buildRivetedWelderBallisticHead();

    headModel.rotation.x = 0.15; // Merkeze (0, 1.05, 0) hafif eğim
    maskGroup.add(headModel);
    characterGroup.add(maskGroup);

    // Eller: masa kenarındaki radyatör bariyerinin hemen üstünde (radial = 1.28m, y = 1.00m)
    const leftHand = buildDetailedHand(-1, handStyles[seat]);
    const rightHand = buildDetailedHand(1, handStyles[seat]);
    leftHand.rotation.y = Math.PI;
    rightHand.rotation.y = Math.PI;
    const baseLeftHandPos = new THREE.Vector3(0.22, 1.0, 1.28);
    const baseRightHandPos = new THREE.Vector3(-0.22, 1.0, 1.28);
    leftHand.position.copy(baseLeftHandPos);
    rightHand.position.copy(baseRightHandPos);
    characterGroup.add(leftHand, rightHand);

    // Rakip Seçim Hedef Halkası ve Rozeti (Maskenin önünde, sadece diğer oyuncuların kamerasında görünür)
    const targetReticleGroup = new THREE.Group();
    targetReticleGroup.position.set(0, 1.3, 1.34);
    targetReticleGroup.rotation.y = Math.PI;

    const redRing = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.195, 24),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      })
    );
    targetReticleGroup.add(redRing);

    const badgeTex = createTargetBadgeTexture(
      `🎯 ${seat}. OYUNCUYU SEÇ`,
      "DOKUN VE ATEŞLE",
      true
    );
    const targetBadgeMat = new THREE.MeshBasicMaterial({
      map: badgeTex,
      transparent: true,
      depthTest: false,
      side: THREE.DoubleSide,
    });
    const badgePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.18),
      targetBadgeMat
    );
    badgePlane.position.set(0, 0.26, 0);
    badgePlane.renderOrder = 15;
    targetReticleGroup.add(badgePlane);

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.62, 0.45),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.userData = { hitType: "target_opponent", targetSeat: seat };
    targetReticleGroup.add(hitBox);

    targetReticleGroup.traverse((obj) => {
      obj.userData = { hitType: "target_opponent", targetSeat: seat };
    });
    targetReticleGroup.visible = false;
    characterGroup.add(targetReticleGroup);

    // Karakterin maskesine/omzuna doğrudan dokunulabilmesi için görünmez hitBox
    const bodyHitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.58, 0.45),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    bodyHitBox.position.set(0, 1.24, 1.46);
    bodyHitBox.userData = { hitType: "target_opponent", targetSeat: seat };
    characterGroup.add(bodyHitBox);

    // TÜM karakter parçalarını (maske, omuz, el, rakip seçim halkası) `seat` katmanına ata!
    characterGroup.traverse((obj) => {
      obj.layers.set(seat);
    });
    root.add(characterGroup);

    // Yeşil ⚡ Şarj Monitörü: Her oyuncunun sol-ön köşesinde (radial: 1.18m, lateral: -0.56m, y = 0.98m) kendi kamerasına dönük!
    // (Layer 0'da kalır ki oyuncu kendi şarj monitörünü sol-ön köşesinde net görsün)
    const rustTex = createRustyMetalTextures();
    const monGroup = new THREE.Group();
    monGroup.position.set(-0.56, 0.98, 1.18);
    monGroup.rotation.y = 0.38; // Oyuncunun kamerasına (+Z yönüne) dönük

    const monCase = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.18, 0.11),
      new THREE.MeshStandardMaterial({
        map: rustTex.map,
        bumpMap: rustTex.bumpMap,
        bumpScale: 0.02,
        color: 0x27272a,
        metalness: 0.78,
        roughness: 0.44,
      })
    );
    monGroup.add(monCase);

    const screenMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.125, 0.145, 0.116),
      new THREE.MeshBasicMaterial({ color: 0x040906 })
    );
    monGroup.add(screenMesh);

    const monitorLeds: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x22c55e,
        emissiveIntensity: 1.35,
      });
      const ledBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.095, 0.016, 0.122),
        ledMat
      );
      ledBar.position.set(0, -0.05 + i * 0.02, 0);
      monGroup.add(ledBar);
      monitorLeds.push(ledBar);
    }

    const monitorJammedLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    monitorJammedLight.position.set(0, 0.11, 0);
    monitorJammedLight.visible = false;
    monGroup.add(monitorJammedLight);

    root.add(monGroup);

    // Sinyal Kesici (Jammer) kıvılcım küresi
    const jammedSparkMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 8, 8),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        wireframe: true,
      })
    );
    jammedSparkMesh.position.set(-0.56, 1.09, 1.18);
    jammedSparkMesh.visible = false;
    root.add(jammedSparkMesh);

    // İstasyon Tepe Gerçek SpotLight (Kahverengi sahte ConeGeometry KESİNLİKLE YOK!)
    const stationSpotlight = new THREE.SpotLight(
      0xffbe76,
      20,
      5.5,
      Math.PI / 3.2,
      0.65,
      1.5
    );
    const spotWorldPos = this.getSeatTransform(seat, 0, 2.75, 1.42);
    const spotTargetPos = this.getSeatTransform(seat, 0, 1.15, 1.48);
    stationSpotlight.position.copy(spotWorldPos);
    stationSpotlight.target.position.copy(spotTargetPos);
    this.scene.add(stationSpotlight);
    this.scene.add(stationSpotlight.target);

    return {
      seat,
      root,
      torsoGroup,
      maskGroup,
      leftHand,
      rightHand,
      jammedSparkMesh,
      targetReticleGroup,
      targetBadgeMat,
      baseLeftHandPos,
      baseRightHandPos,
      stationSpotlight,
      monitorLeds,
      monitorJammedLight,
    };
  }

  private buildSelfTargetReticle(seat: OctagonSeat): THREE.Group {
    const group = new THREE.Group();
    const pos = this.getSeatTransform(seat, 0, 1.02, 1.12);
    group.position.copy(pos);
    group.rotation.y = SEAT_ANGLES[seat];

    const cyanMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.09, 0.12, 24),
      cyanMat
    );
    ring.rotation.x = -Math.PI / 3;
    group.add(ring);

    const badgeTex = createTargetBadgeTexture(
      "🛡️ KENDİNE DOĞRULT & SIK",
      "BOŞSA SIRA SENDE KALIR",
      false
    );
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.58, 0.15),
      new THREE.MeshBasicMaterial({
        map: badgeTex,
        transparent: true,
        depthTest: false,
      })
    );
    badge.position.set(0, 0.09, 0);
    badge.rotation.x = -0.35;
    badge.renderOrder = 14;
    group.add(badge);

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.32, 0.36),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0, 0.05, 0);
    hitBox.userData = { hitType: "target_self", targetSeat: seat };
    group.add(hitBox);

    const layerIdx = 10 + seat;
    group.traverse((obj) => {
      obj.layers.set(layerIdx);
      obj.userData = { hitType: "target_self", targetSeat: seat };
    });

    group.visible = false;
    return group;
  }

  public syncState(state: BuckshotOctagon3DStateSnapshot): void {
    if (this.disposed) return;
    this.currentState = state;

    this.frontBarrelGroup.visible = !state.isSawedOff;
    this.cutBarrelRingMesh.visible = state.isSawedOff;

    // Taret Yön Oklarını Güncelle (Saat Yönü ↻ = Kehribar, Ters Yön ↺ = Mavi/Yeşil)
    this.turretDirectionChevrons.forEach((chev, idx) => {
      const cAng = (idx * Math.PI) / 4;
      chev.rotation.z =
        state.turnDirection === 1
          ? -cAng - Math.PI / 2
          : -cAng + Math.PI / 2;
      const mat = chev.material as THREE.MeshStandardMaterial;
      if (state.turnDirection === 1) {
        mat.color.setHex(0xf59e0b);
        mat.emissive.setHex(0xd97706);
      } else {
        mat.color.setHex(0x38bdf8);
        mat.emissive.setHex(0x0284c7);
      }
    });

    // Taret hedef açısı: Nişan alınan koltuk varsa ona, yoksa sırası gelen oyuncuya döner
    const focusSeat = state.gunAimSeat ?? state.turnSeat;
    this.turretTargetAngle = SEAT_ANGLES[focusSeat];

    const aimingActive = state.gunPickedUpBy !== null;
    const jammerActive = state.jammerPendingBy !== null;
    const actionOwner = state.gunPickedUpBy ?? state.jammerPendingBy;

    ([1, 2, 3, 4] as OctagonSeat[]).forEach((seat) => {
      const pSnap = state.players.find((p) => p.seat === seat);
      const rig = this.avatars[seat];
      const selfRet = this.selfTargets[seat];

      const isParticipating = seat <= state.playerCount;
      rig.root.visible = isParticipating;
      this.crates[seat].root.visible = isParticipating;
      if (!isParticipating) {
        rig.stationSpotlight.intensity = 0;
        selfRet.visible = false;
        return;
      }

      const alive = pSnap ? pSnap.alive && pSnap.hp > 0 : false;
      const hp = pSnap ? pSnap.hp : 0;
      const maxHp = pSnap ? pSnap.maxHp : 4;

      rig.stationSpotlight.intensity = alive ? 20 : 0;
      rig.jammedSparkMesh.visible = Boolean(alive && pSnap?.jammed);
      rig.monitorJammedLight.visible = Boolean(alive && pSnap?.jammed);

      rig.monitorLeds.forEach((led, idx) => {
        led.visible = idx < maxHp;
        const mat = led.material as THREE.MeshStandardMaterial;
        if (alive && idx < hp) {
          mat.color.setHex(hp === 1 ? 0xef4444 : 0x22c55e);
          mat.emissive.setHex(hp === 1 ? 0xdc2626 : 0x16a34a);
          mat.emissiveIntensity = 1.3;
        } else {
          mat.color.setHex(0x18181b);
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      });

      const canTargetThisOpponent =
        alive &&
        actionOwner !== null &&
        seat !== actionOwner &&
        (aimingActive || (jammerActive && !pSnap?.jammed));

      rig.targetReticleGroup.visible = canTargetThisOpponent;

      selfRet.visible = Boolean(
        alive && aimingActive && state.gunPickedUpBy === seat
      );
    });

    // Mermi Tepsisi (Reveal Shells)
    const revHash = state.revealShells ? state.revealShells.join(",") : "";
    if (revHash !== this.lastRevealHash) {
      this.lastRevealHash = revHash;
      this.rebuildRevealShells(state.revealShells);
    }

    // Eşya Tepsileri
    const itemsHash = state.players
      .map(
        (p) =>
          `${p.seat}:${p.items.map((i) => i ?? "_").join(",")}:${state.turnSeat}:${state.adrenalineStealBy ?? 0}`
      )
      .join("|");
    if (itemsHash !== this.lastItemsHash) {
      this.lastItemsHash = itemsHash;
      this.rebuildAllTrays();
    }

    this.refreshInteractiveTargets();
  }

  private rebuildRevealShells(shells: ShellType[] | null): void {
    while (this.shellTrayGroup.children.length > 1) {
      const ch = this.shellTrayGroup.children[1];
      this.shellTrayGroup.remove(ch);
    }
    if (!shells || shells.length === 0) {
      this.shellTrayGroup.visible = false;
      return;
    }
    this.ejectedShells.forEach((es) => this.scene.remove(es.mesh));
    this.ejectedShells = [];

    this.shellTrayGroup.visible = true;
    const count = shells.length;
    shells.forEach((sh, idx) => {
      const sMesh = this.create3DShellMesh(sh);
      const offsetZ = (idx - (count - 1) / 2) * 0.075;
      sMesh.position.set(-0.34, 0.03, offsetZ);
      this.shellTrayGroup.add(sMesh);
    });
  }

  private create3DShellMesh(type: ShellType): THREE.Group {
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({
      color: type === "live" ? 0xdc2626 : 0x2563eb,
      roughness: 0.3,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.88,
      roughness: 0.2,
    });
    const hull = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.065, 12),
      hullMat
    );
    hull.position.y = 0.035;
    const brass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.019, 0.019, 0.022, 12),
      brassMat
    );
    brass.position.y = 0.011;
    g.add(hull, brass);
    return g;
  }

  private rebuildAllTrays(): void {
    ([1, 2, 3, 4] as OctagonSeat[]).forEach((seat) => {
      const pSnap = this.currentState.players.find((p) => p.seat === seat);
      const items = pSnap ? pSnap.items : [];
      const isTurnOwner =
        this.currentState.turnSeat === seat &&
        this.currentState.adrenalineStealBy === null;
      const isStealTarget =
        this.currentState.adrenalineStealBy !== null &&
        this.currentState.adrenalineStealBy !== seat &&
        Boolean(pSnap?.alive);

      for (let i = 0; i < 8; i++) {
        const old = this.itemMeshes[seat][i];
        if (old) {
          this.scene.remove(old);
          this.itemMeshes[seat][i] = null;
        }
        const key = items[i] ?? null;
        const pad = this.glowPads[seat][i];
        if (pad) {
          const padMat = pad.material as THREE.MeshBasicMaterial;
          if (key && isStealTarget && key !== "adrenaline") {
            padMat.color.setHex(0xf43f5e);
            padMat.opacity = 0.45;
          } else if (key && isTurnOwner) {
            padMat.color.setHex(0xf59e0b);
            padMat.opacity = 0.32;
          } else {
            padMat.color.setHex(0x94a3b8);
            padMat.opacity = key ? 0.14 : 0.06;
          }
        }

        if (!key) continue;

        const wrapper = new THREE.Group();
        const pos = this.slotPositions[seat][i];
        wrapper.position.copy(pos);
        wrapper.rotation.y = SEAT_ANGLES[seat];

        const model = create3DItemModel(key);
        // 0.17m x 0.17m beyaz eşya karelerinin tam üstünde parlak ve net ölçek
        model.scale.setScalar(0.45);
        wrapper.add(model);

        const labelTex = createChalkLabelTexture(
          ITEM_3D_LABELS[key],
          isTurnOwner,
          isStealTarget && key !== "adrenaline"
        );
        const labelPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(0.19, 0.05),
          new THREE.MeshBasicMaterial({
            map: labelTex,
            transparent: true,
            depthWrite: false,
          })
        );
        labelPlane.rotation.x = -Math.PI / 2;
        labelPlane.position.set(0, 0.005, 0.085);
        wrapper.add(labelPlane);

        const hitBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.19, 0.22, 0.19),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitBox.position.y = 0.09;
        hitBox.userData = {
          hitType: "item",
          trayOwner: seat,
          slotIndex: i,
          itemKey: key,
        };
        wrapper.add(hitBox);

        wrapper.traverse((child) => {
          child.userData = {
            hitType: "item",
            trayOwner: seat,
            slotIndex: i,
            itemKey: key,
          };
        });

        this.scene.add(wrapper);
        this.itemMeshes[seat][i] = wrapper;
      }
    });
  }

  private refreshInteractiveTargets(): void {
    this.interactiveTargets = [this.shotgunGroup, this.tableCancelHitBox];
    ([1, 2, 3, 4] as OctagonSeat[]).forEach((seat) => {
      if (seat <= this.currentState.playerCount) {
        this.interactiveTargets.push(this.avatars[seat].root);
        this.interactiveTargets.push(this.selfTargets[seat]);
        this.itemMeshes[seat].forEach((m) => {
          if (m) this.interactiveTargets.push(m);
        });
      }
    });
  }

  public triggerCrateItemDealSequence(
    deals: OctagonCrateDealEntry[],
    onItemLanded?: (
      ownerSeat: OctagonSeat,
      slotIndex: number,
      itemKey: BuckshotItemKey
    ) => void,
    onAllDone?: () => void
  ): void {
    if (this.disposed) return;
    if (deals.length === 0) {
      onAllDone?.();
      return;
    }

    this.crateFlights.forEach((f) => this.scene.remove(f.mesh));
    this.crateFlights = [];

    this.crateSequenceActive = true;
    this.crateSequenceElapsed = 0;
    this.crateLidSoundPlayed = false;
    this.crateSlamSoundPlayed = false;
    this.onCrateItemLandedCb = onItemLanded ?? null;
    this.onCrateAllDoneCb = onAllDone ?? null;

    ([1, 2, 3, 4] as OctagonSeat[]).forEach((seat) => {
      const crate = this.crates[seat];
      crate.root.visible = seat <= this.currentState.playerCount;
      const startPos = this.getSeatTransform(seat, 0, 0.85, 1.02);
      crate.root.position.copy(startPos);
      crate.lidPivot.rotation.x = 0;
    });

    sound.playCrateHydraulic();

    const firstLaunchDelay = this.crateRiseDur + this.crateLidOpenDur + 0.04;
    const launchInterval = 0.2;
    const flightDuration = 0.34;

    deals.forEach((entry, idx) => {
      const startPos = this.getSeatTransform(entry.ownerSeat, 0, 0.92, 1.02);
      const targetPos =
        this.slotPositions[entry.ownerSeat][entry.slotIndex]?.clone() ??
        new THREE.Vector3();
      const midPoint = startPos.clone().lerp(targetPos, 0.5);
      midPoint.y += 0.18;

      const curve = new THREE.QuadraticBezierCurve3(
        startPos,
        midPoint,
        targetPos
      );
      const mesh = create3DItemModel(entry.itemKey);
      mesh.scale.setScalar(0.45);
      mesh.visible = false;
      this.scene.add(mesh);

      this.crateFlights.push({
        ownerSeat: entry.ownerSeat,
        slotIndex: entry.slotIndex,
        itemKey: entry.itemKey,
        mesh,
        curve,
        targetPos,
        targetRotY: SEAT_ANGLES[entry.ownerSeat],
        startTime: firstLaunchDelay + idx * launchInterval,
        duration: flightDuration,
        landed: false,
      });
    });

    this.crateTotalItemsDur =
      firstLaunchDelay + (deals.length - 1) * launchInterval + flightDuration;
  }

  public triggerPumpAndEject(shellType: ShellType): void {
    if (this.disposed) return;
    this.pumpOffsetZ = -0.22;
    const sMesh = this.create3DShellMesh(shellType);
    sMesh.position.set(0, 0.99, 0);
    this.scene.add(sMesh);
    this.ejectedShells.push({
      mesh: sMesh,
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 0.9,
        1.1,
        (Math.random() - 0.5) * 0.9
      ),
      rotVel: new THREE.Vector3(9, 6, 11),
      settled: false,
      bounces: 0,
    });
  }

  public triggerMuzzleBlast(targetSeat: OctagonSeat, isLive: boolean): void {
    if (this.disposed) return;
    this.pumpOffsetZ = -0.26;
    if (isLive) {
      this.muzzleFlashTimer = 0.16;
      this.flashFramesRemaining = 2;
      this.muzzleLight.intensity = 28;
      this.camShake[targetSeat] = 0.16;
      this.avatarHitRecoil[targetSeat] = 0.65;

      const smokeGeo = new THREE.DodecahedronGeometry(0.06, 0);
      for (let i = 0; i < 12; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? 0x78716c : 0x57534e,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        });
        const m = new THREE.Mesh(smokeGeo, mat);
        m.position.set(
          (Math.random() - 0.5) * 0.12,
          1.05 + (Math.random() - 0.5) * 0.08,
          (Math.random() - 0.5) * 0.12
        );
        const baseScale = 0.55 + Math.random() * 0.55;
        m.scale.setScalar(baseScale);
        this.scene.add(m);
        this.smokeClouds.push({
          mesh: m,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 0.35,
            0.35 + Math.random() * 0.4,
            (Math.random() - 0.5) * 0.35
          ),
          life: 0,
          maxLife: 0.85 + Math.random() * 0.35,
          baseScale,
        });
      }

      const hitPos = this.getSeatTransform(targetSeat, 0, 1.28, 1.45);
      for (let i = 0; i < 16; i++) {
        const sp = new THREE.Mesh(
          new THREE.BoxGeometry(0.02, 0.02, 0.02),
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? 0xfbbf24 : 0xef4444,
          })
        );
        sp.position.copy(hitPos);
        this.scene.add(sp);
        this.sparks.push({
          mesh: sp,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 2.2,
            0.6 + Math.random() * 1.8,
            (Math.random() - 0.5) * 2.2
          ),
          life: 0,
          maxLife: 0.32 + Math.random() * 0.2,
        });
      }
    } else {
      this.camShake[targetSeat] = 0.03;
    }
  }

  public getInteractiveHitAtPointer(
    clientX: number,
    clientY: number
  ): OctagonRaycastHitResult {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { viewportSeat: 1, hitType: "none" };
    }

    const relX = clientX - rect.left;
    const relY = clientY - rect.top;

    let viewportSeat: OctagonSeat = this.currentState.turnSeat;
    let ndcX = 0;
    let ndcY = 0;
    let activeCam: THREE.PerspectiveCamera =
      this.playerCams[this.currentState.turnSeat];

    if (this.currentState.viewMode === "active_fullscreen") {
      viewportSeat = this.currentState.turnSeat;
      ndcX = (relX / rect.width) * 2 - 1;
      ndcY = -(relY / rect.height) * 2 + 1;
      activeCam = this.activeFullCam;
    } else {
      const halfW = rect.width / 2;
      const halfH = rect.height / 2;
      const isRight = relX >= halfW;
      const isBottom = relY >= halfH;

      if (!isRight && !isBottom) viewportSeat = 1;
      else if (isRight && !isBottom) viewportSeat = 2;
      else if (!isRight && isBottom) viewportSeat = 3;
      else viewportSeat = 4;

      if (this.currentState.playerCount === 3 && viewportSeat === 4) {
        return { viewportSeat: this.currentState.turnSeat, hitType: "none" };
      }

      const localX = isRight ? relX - halfW : relX;
      const localY = isBottom ? relY - halfH : relY;
      ndcX = (localX / halfW) * 2 - 1;
      ndcY = -(localY / halfH) * 2 + 1;
      activeCam = this.playerCams[viewportSeat];
    }

    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), activeCam);
    this.raycaster.layers.mask = activeCam.layers.mask;

    const hits = this.raycaster.intersectObjects(this.interactiveTargets, true);
    for (const hit of hits) {
      let obj: THREE.Object3D | null = hit.object;
      while (obj) {
        if (obj.visible === false) break;
        const ud = obj.userData;
        if (ud?.hitType) {
          return {
            viewportSeat,
            hitType: ud.hitType,
            targetSeat: ud.targetSeat,
            trayOwner: ud.trayOwner,
            slotIndex: ud.slotIndex,
            itemKey: ud.itemKey,
          };
        }
        obj = obj.parent;
      }
    }

    return { viewportSeat, hitType: "none" };
  }

  public resize(): void {
    if (this.disposed || !this.renderer) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.animFrameId = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    this.updatePhysicsAndTurret(dt, elapsed);
    this.renderViewports();
  };

  private updatePhysicsAndTurret(dt: number, elapsed: number): void {
    // Uyarı LED'i yanıp sönmesi
    const ledOn = Math.sin(elapsed * 5.5) > 0;
    this.warningLedMeshes.forEach((led) => {
      (led.material as THREE.MeshBasicMaterial).color.setHex(
        ledOn ? 0xef4444 : 0x3b0a0a
      );
    });

    // 1. Merkezi Döner Taret Halkası & Pompalı Tüfek Animasyonu
    let angleDiff = this.turretTargetAngle - this.turretCurrentAngle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    this.turretCurrentAngle += angleDiff * Math.min(1, dt * 8.5);
    this.turretRingGroup.rotation.y = this.turretCurrentAngle;

    const pickedBy = this.currentState.gunPickedUpBy;
    const aimSeat = this.currentState.gunAimSeat;

    if (pickedBy !== null) {
      // Tüfek aktif oyuncunun elinde yükselir ve hedef koltuğa döner
      const holderPos = this.getSeatTransform(pickedBy, 0, 1.12, 0.48);
      this.shotgunGroup.position.lerp(holderPos, Math.min(1, dt * 9));
      const targetYaw =
        aimSeat !== null
          ? SEAT_ANGLES[aimSeat]
          : SEAT_ANGLES[pickedBy] + Math.PI;
      this.shotgunGroup.rotation.y = targetYaw;
    } else {
      this.shotgunGroup.position.lerp(
        new THREE.Vector3(0, 0.96, 0),
        Math.min(1, dt * 8)
      );
      this.shotgunGroup.rotation.y = this.turretCurrentAngle + Math.PI;
    }

    this.pumpOffsetZ = THREE.MathUtils.lerp(this.pumpOffsetZ, 0, dt * 10);
    this.shotgunPumpGroup.position.z = 0.54 + this.pumpOffsetZ;

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleLight.intensity = 0;
      }
    }

    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      const sc = this.smokeClouds[i];
      sc.life += dt;
      const p = sc.life / sc.maxLife;
      sc.mesh.position.addScaledVector(sc.vel, dt);
      sc.mesh.scale.setScalar(sc.baseScale * (1 + p * 2.2));
      (sc.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0,
        0.72 * (1 - p)
      );
      if (sc.life >= sc.maxLife) {
        this.scene.remove(sc.mesh);
        sc.mesh.geometry.dispose();
        (sc.mesh.material as THREE.Material).dispose();
        this.smokeClouds.splice(i, 1);
      }
    }

    // 2. Gömülü Demir Sandık (Crate at u * 1.02, y = 0.91, kapak max y = 0.99)
    if (this.crateSequenceActive) {
      this.crateSequenceElapsed += dt;
      const t = this.crateSequenceElapsed;

      if (t <= this.crateRiseDur) {
        const p = Math.min(1, t / this.crateRiseDur);
        const ease = 1 - Math.pow(1 - p, 3);
        ([1, 2, 3, 4] as OctagonSeat[]).forEach((seat) => {
          const pos = this.getSeatTransform(
            seat,
            0,
            0.85 + ease * 0.06,
            1.02
          );
          this.crates[seat].root.position.copy(pos);
        });
      } else if (t <= this.crateRiseDur + this.crateLidOpenDur) {
        if (!this.crateLidSoundPlayed) {
          this.crateLidSoundPlayed = true;
          sound.playCrateLidOpen();
        }
        const p = Math.min(
          1,
          (t - this.crateRiseDur) / this.crateLidOpenDur
        );
        ([1, 2, 3, 4] as OctagonSeat[]).forEach((seat) => {
          // Kapak 75° açılır (max y = 0.99m, görüşü kapatmaz!)
          this.crates[seat].lidPivot.rotation.x = -p * 1.3;
        });
      }

      this.crateFlights.forEach((fl) => {
        if (fl.landed || t < fl.startTime) return;
        const fp = Math.min(1, (t - fl.startTime) / fl.duration);
        fl.mesh.visible = true;
        fl.curve.getPoint(fp, fl.mesh.position);
        fl.mesh.rotation.y = fl.targetRotY + (1 - fp) * Math.PI;
        if (fp >= 1) {
          fl.landed = true;
          this.scene.remove(fl.mesh);
          sound.playItemPlaceThud();
          this.onCrateItemLandedCb?.(fl.ownerSeat, fl.slotIndex, fl.itemKey);
        }
      });

      if (t >= this.crateTotalItemsDur) {
        if (!this.crateSlamSoundPlayed) {
          this.crateSlamSoundPlayed = true;
          sound.playCrateLidSlam();
        }
        const rp = Math.min(
          1,
          (t - this.crateTotalItemsDur) / this.crateRetractDur
        );
        ([1, 2, 3, 4] as OctagonSeat[]).forEach((seat) => {
          this.crates[seat].lidPivot.rotation.x = -1.3 * (1 - rp);
          const pos = this.getSeatTransform(
            seat,
            0,
            0.91 - rp * 0.05,
            1.02
          );
          this.crates[seat].root.position.copy(pos);
        });
        if (rp >= 1) {
          this.crateSequenceActive = false;
          ([1, 2, 3, 4] as OctagonSeat[]).forEach((seat) => {
            // Kapak kapalıyken gömülü sandık y = 0.86m'de (üst kapak y = 0.91m) sabit kalır
            this.crates[seat].lidPivot.rotation.x = 0;
            this.crates[seat].root.position.copy(
              this.getSeatTransform(seat, 0, 0.86, 1.02)
            );
          });
          this.onCrateAllDoneCb?.();
        }
      }
    }

    // 3. 4 İstasyon Kesin Kamera ve Karakter Animasyonları
    ([1, 2, 3, 4] as OctagonSeat[]).forEach((seat) => {
      const rig = this.avatars[seat];
      const pSnap = this.currentState.players.find((p) => p.seat === seat);
      const alive = pSnap ? pSnap.alive && pSnap.hp > 0 : false;

      this.camShake[seat] = Math.max(0, this.camShake[seat] - dt * 1.4);
      this.avatarHitRecoil[seat] = Math.max(
        0,
        this.avatarHitRecoil[seat] - dt * 1.8
      );

      // Karakter maskesi: (u.x * 1.52, 1.30, u.z * 1.52)
      if (alive) {
        rig.maskGroup.position.y =
          1.3 + Math.sin(elapsed * 2.1 + seat) * 0.012;
        rig.maskGroup.rotation.x = -this.avatarHitRecoil[seat] * 0.45;
      } else {
        // Elenen oyuncunun başı karanlıkta öne düşer
        rig.maskGroup.position.y = 1.18;
        rig.maskGroup.rotation.x = 0.48;
      }

      if (rig.jammedSparkMesh.visible) {
        rig.jammedSparkMesh.rotation.y += dt * 8;
        rig.jammedSparkMesh.rotation.x += dt * 6;
      }

      // Kesin Kamera Koordinatları:
      // Konum: (u.x * 1.66, 1.68, u.z * 1.66)
      // Bakış Noktası (lookAt): (-u.x * 0.10, 0.95, -u.z * 0.10)
      const cam = this.playerCams[seat];
      const camBase = this.getSeatTransform(seat, 0, 1.68, 1.66);
      const shakeVec = new THREE.Vector3(
        (Math.random() - 0.5) * this.camShake[seat],
        (Math.random() - 0.5) * this.camShake[seat],
        0
      );
      cam.position.copy(camBase).add(shakeVec);
      const lookTarget = this.getSeatTransform(seat, 0, 0.95, -0.1);
      cam.lookAt(lookTarget);
    });

    // Tam Ekran Aktif Sıra Kamerası
    const activeSeat = this.currentState.turnSeat;
    const desiredPos = this.playerCams[activeSeat].position;
    const desiredLook = this.getSeatTransform(activeSeat, 0, 0.95, -0.1);
    this.fullCamCurrentPos.lerp(desiredPos, Math.min(1, dt * 6.5));
    this.fullCamCurrentLook.lerp(desiredLook, Math.min(1, dt * 6.5));
    this.activeFullCam.position.copy(this.fullCamCurrentPos);
    this.activeFullCam.lookAt(this.fullCamCurrentLook);
    this.activeFullCam.layers.mask = this.playerCams[activeSeat].layers.mask;

    // 4. Fırlayan Boş Kovanlar & Kıvılcımlar
    this.ejectedShells.forEach((sh) => {
      if (sh.settled) return;
      sh.vel.y -= 9.8 * dt;
      sh.mesh.position.addScaledVector(sh.vel, dt);
      sh.mesh.rotation.x += sh.rotVel.x * dt;
      sh.mesh.rotation.z += sh.rotVel.z * dt;
      if (sh.mesh.position.y <= 0.91) {
        sh.mesh.position.y = 0.91;
        sh.vel.y = Math.abs(sh.vel.y) * 0.35;
        sh.bounces++;
        if (sh.bounces >= 3) sh.settled = true;
      }
    });

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life += dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      if (sp.life >= sp.maxLife) {
        this.scene.remove(sp.mesh);
        this.sparks.splice(i, 1);
      }
    }
  }

  private renderViewports(): void {
    if (!this.renderer) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return;

    if (this.flashFramesRemaining > 0) {
      this.renderer.toneMappingExposure = 2.85;
      this.flashFramesRemaining -= 1;
    } else {
      this.renderer.toneMappingExposure = 1.05;
    }

    if (this.currentState.viewMode === "active_fullscreen") {
      this.renderer.setScissorTest(false);
      this.renderer.autoClear = false;
      this.renderer.clear();
      this.renderer.setViewport(0, 0, w, h);
      this.activeFullCam.aspect = w / h;
      this.activeFullCam.updateProjectionMatrix();
      this.renderer.render(this.scene, this.activeFullCam);
    } else {
      // 2x2 Dörtlü Bölünmüş Ekran (Quad Split-Screen)
      this.renderer.setScissorTest(true);
      this.renderer.autoClear = false;
      this.renderer.clear();
      const halfW = Math.floor(w / 2);
      const halfH = Math.floor(h / 2);
      const aspect = halfW / Math.max(1, halfH);

      const quadrants: {
        seat: OctagonSeat;
        x: number;
        y: number;
        w: number;
        h: number;
      }[] = [
        { seat: 1, x: 0, y: halfH, w: halfW, h: h - halfH },
        { seat: 2, x: halfW, y: halfH, w: w - halfW, h: h - halfH },
        { seat: 3, x: 0, y: 0, w: halfW, h: halfH },
        { seat: 4, x: halfW, y: 0, w: w - halfW, h: halfH },
      ];

      quadrants.forEach((q) => {
        this.renderer!.setViewport(q.x, q.y, q.w, q.h);
        this.renderer!.setScissor(q.x, q.y, q.w, q.h);

        if (this.currentState.playerCount === 3 && q.seat === 4) {
          this.cctvCam.aspect = aspect;
          this.cctvCam.updateProjectionMatrix();
          this.renderer!.render(this.scene, this.cctvCam);
        } else {
          const cam = this.playerCams[q.seat];
          cam.aspect = aspect;
          cam.updateProjectionMatrix();
          this.renderer!.render(this.scene, cam);
        }
      });
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        mats.forEach((m) => {
          const std = m as THREE.MeshStandardMaterial;
          if (std.map) std.map.dispose();
          if (std.bumpMap) std.bumpMap.dispose();
          if (std.roughnessMap) std.roughnessMap.dispose();
          m.dispose();
        });
      }
    });

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
    if (this.canvas.parentElement) {
      this.canvas.parentElement.removeChild(this.canvas);
    }
  }
}
