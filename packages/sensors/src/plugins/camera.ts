import { clamp, type Vec2 } from '../core/math';
import type { SensorPlugin, SensorReading } from '../core/types';

/**
 * ウェブカメラ + MediaPipe Pose Landmarker。
 * 肩・手首の位置から、手の位置（pointer）・傾き（tilt）・振り（swing）を出す。
 * 映像は端末の中だけで処理し、外へ送らない。
 */

export interface PoseLandmark {
  x: number; // 0..1（画像の左→右）
  y: number; // 0..1（画像の上→下）
  z?: number;
  visibility?: number;
}

export const POSE = { NOSE: 0, L_SHOULDER: 11, R_SHOULDER: 12, L_ELBOW: 13, R_ELBOW: 14, L_WRIST: 15, R_WRIST: 16 } as const;

export interface PoseMapOptions {
  /** どちらの手で操作するか（本人から見て） */
  hand: 'right' | 'left';
  /** 基準から何肩幅動かすと 1 になるか */
  reach: number;
  /** 映像の 横/縦（正規化座標の縦横の尺度をそろえる） */
  aspect: number;
}

export const DEFAULT_POSE_MAP: PoseMapOptions = { hand: 'right', reach: 1.1, aspect: 16 / 9 };

/** 手を胸の前に構えたときの位置（肩の中点から、肩幅単位） */
export const DEFAULT_NEUTRAL = (hand: 'right' | 'left'): Vec2 => ({ x: hand === 'right' ? 0.45 : -0.45, y: 0.9 });

/**
 * 骨格から、肩の中点を原点・肩幅を1とした手首の位置を出す。鏡写し（本人が右へ動かすと +x）。
 * 見えていなければ null。
 */
export function wristRelative(lms: PoseLandmark[], opts: PoseMapOptions = DEFAULT_POSE_MAP): { rel: Vec2; confidence: number } | null {
  const ls = lms[POSE.L_SHOULDER];
  const rs = lms[POSE.R_SHOULDER];
  const wr = lms[opts.hand === 'right' ? POSE.R_WRIST : POSE.L_WRIST];
  if (!ls || !rs || !wr) return null;
  const a = opts.aspect;
  const sw = Math.hypot((ls.x - rs.x) * a, ls.y - rs.y);
  if (sw < 1e-3) return null;
  const mx = (ls.x + rs.x) / 2;
  const my = (ls.y + rs.y) / 2;
  const confidence = Math.min(ls.visibility ?? 1, rs.visibility ?? 1, wr.visibility ?? 1);
  // 映像は鏡写しになっていないので、x を反転して「本人の右 = 画面の右」にする
  return { rel: { x: (-(wr.x - mx) * a) / sw, y: (wr.y - my) / sw }, confidence };
}

/** 骨格 → SensorReading（純粋な関数。テストと仮想カメラで使う） */
export function poseToReading(lms: PoseLandmark[], neutral: Vec2 | null, opts: PoseMapOptions = DEFAULT_POSE_MAP): SensorReading | null {
  const w = wristRelative(lms, opts);
  if (!w) return null;
  const n = neutral ?? DEFAULT_NEUTRAL(opts.hand);
  const pointer = { x: clamp((w.rel.x - n.x) / opts.reach, -1, 1), y: clamp((w.rel.y - n.y) / opts.reach, -1, 1) };
  const nose = lms[POSE.NOSE];
  const lw = lms[POSE.L_WRIST];
  const rw = lms[POSE.R_WRIST];
  // 両手を頭より上に上げる → 決定
  const bothUp = !!(nose && lw && rw && lw.y < nose.y && rw.y < nose.y && (lw.visibility ?? 1) > 0.5 && (rw.visibility ?? 1) > 0.5);
  return { pointer, tilt: pointer, buttons: { primary: bothUp }, confidence: w.confidence };
}

/** 肩幅単位の位置から、仮想カメラ用の骨格を作る */
export function syntheticPose(wrist: Vec2, opts: { hand?: 'right' | 'left'; aspect?: number; raiseBoth?: boolean } = {}): PoseLandmark[] {
  const hand = opts.hand ?? 'right';
  const a = opts.aspect ?? 16 / 9;
  const sw = 0.18; // 画像の幅に対する肩幅
  const mx = 0.5;
  const my = 0.45;
  const lms: PoseLandmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.2 }));
  // 本人の左肩は画像の右側
  lms[POSE.L_SHOULDER] = { x: mx + sw / 2 / a, y: my, visibility: 1 };
  lms[POSE.R_SHOULDER] = { x: mx - sw / 2 / a, y: my, visibility: 1 };
  lms[POSE.NOSE] = { x: mx, y: my - sw * 0.9, visibility: 1 };
  const toImg = (p: Vec2): PoseLandmark => ({ x: mx - (p.x * sw) / a, y: my + p.y * sw, visibility: 1 });
  const other: Vec2 = opts.raiseBoth ? { x: hand === 'right' ? -0.6 : 0.6, y: -1.4 } : { x: hand === 'right' ? -0.5 : 0.5, y: 1.6 };
  const main: Vec2 = opts.raiseBoth ? { x: wrist.x, y: -1.4 } : wrist;
  lms[hand === 'right' ? POSE.R_WRIST : POSE.L_WRIST] = toImg(main);
  lms[hand === 'right' ? POSE.L_WRIST : POSE.R_WRIST] = toImg(other);
  lms[POSE.R_ELBOW] = toImg({ x: (hand === 'right' ? main.x : other.x) * 0.6 - 0.2, y: ((hand === 'right' ? main.y : other.y) + 0.2) / 2 });
  lms[POSE.L_ELBOW] = toImg({ x: (hand === 'left' ? main.x : other.x) * 0.6 + 0.2, y: ((hand === 'left' ? main.y : other.y) + 0.2) / 2 });
  return lms;
}

/* ------------------------------------------------------------------ */
/* 実行時                                                               */
/* ------------------------------------------------------------------ */

const TASKS_VISION = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODELS = {
  lite: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  full: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
};

interface VisionModule {
  FilesetResolver: { forVisionTasks(base: string): Promise<unknown> };
  PoseLandmarker: {
    createFromOptions(files: unknown, opts: object): Promise<{ detectForVideo(v: HTMLVideoElement, t: number): { landmarks: PoseLandmark[][] }; close(): void }>;
  };
}

export interface CameraPluginOptions extends Partial<PoseMapOptions> {
  model?: 'lite' | 'full';
  /** MediaPipe の読み込みを差し替える（npm の @mediapipe/tasks-vision を使うときなど） */
  loadVision?: () => Promise<VisionModule>;
  wasmBase?: string;
  modelUrl?: string;
  /** 自分で用意した video 要素を使う（映像を画面に出したいとき） */
  video?: HTMLVideoElement;
}

export type CameraPlugin = SensorPlugin & {
  readonly video: HTMLVideoElement | null;
  readonly landmarks: PoseLandmark[] | null;
  readonly fps: number;
  readonly simulated: boolean;
  options: PoseMapOptions;
  /** カメラ無しで動かす（骨格を pushLandmarks で入れる） */
  simulate(): void;
  pushLandmarks(lms: PoseLandmark[] | null): void;
};

export function cameraPlugin(opts: CameraPluginOptions = {}): CameraPlugin {
  const options: PoseMapOptions = { ...DEFAULT_POSE_MAP, ...opts };
  let st: 'idle' | 'connecting' | 'connected' | 'error' = 'idle';
  let message = '';
  let video: HTMLVideoElement | null = opts.video ?? null;
  let stream: MediaStream | null = null;
  let landmarker: Awaited<ReturnType<VisionModule['PoseLandmarker']['createFromOptions']>> | null = null;
  let landmarks: PoseLandmark[] | null = null;
  let lastAt = 0;
  let neutral: Vec2 | null = null;
  let simulated = false;
  let running = false;
  let fps = 0;
  const frameTimes: number[] = [];
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((fn) => fn());

  const setLandmarks = (lms: PoseLandmark[] | null) => {
    landmarks = lms;
    const t = performance.now();
    lastAt = t;
    frameTimes.push(t);
    while (frameTimes.length && frameTimes[0] < t - 1000) frameTimes.shift();
    fps = frameTimes.length;
  };

  const loop = () => {
    if (!running || !video || !landmarker) return;
    try {
      if (video.readyState >= 2) {
        const r = landmarker.detectForVideo(video, performance.now());
        setLandmarks(r.landmarks?.[0] ?? null);
      }
    } catch {
      // 1フレームの失敗は無視する
    }
    const v = video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(loop);
    else requestAnimationFrame(loop);
  };

  return {
    id: 'camera',
    kind: 'camera',
    label: 'カメラ（骨格）',
    capabilities: ['tilt', 'pointer', 'buttons', 'swing'],
    priority: 35,
    options,
    get video() {
      return video;
    },
    get landmarks() {
      return landmarks;
    },
    get fps() {
      return fps;
    },
    get simulated() {
      return simulated;
    },
    isSupported: () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return { ok: false, reason: 'カメラのAPIがありません（HTTPSで開いてください）' };
      return { ok: true };
    },
    isAvailable: () => st === 'connected' && (simulated || performance.now() - lastAt < 1000),
    status: () => ({ status: st, message }),
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    describe: () => `${options.hand === 'right' ? '右' : '左'}手を動かすと傾き・位置になる。両手を頭の上に上げると決定。速く振ると swing`,
    simulate() {
      simulated = true;
      st = 'connected';
      message = '仮想カメラ（骨格を画面で動かす）';
      notify();
    },
    pushLandmarks(lms) {
      setLandmarks(lms);
    },
    async connect() {
      if (st === 'connecting' || (st === 'connected' && !simulated)) return;
      simulated = false;
      st = 'connecting';
      message = 'カメラと骨格の認識モデルを読み込み中…';
      notify();
      try {
        const vision = opts.loadVision ? await opts.loadVision() : ((await import(/* @vite-ignore */ `${TASKS_VISION}/vision_bundle.mjs`)) as VisionModule);
        const files = await vision.FilesetResolver.forVisionTasks(opts.wasmBase ?? `${TASKS_VISION}/wasm`);
        const create = (delegate: 'GPU' | 'CPU') =>
          vision.PoseLandmarker.createFromOptions(files, {
            baseOptions: { modelAssetPath: opts.modelUrl ?? MODELS[opts.model ?? 'lite'], delegate },
            runningMode: 'VIDEO',
            numPoses: 1,
          });
        try {
          landmarker = await create('GPU');
        } catch {
          landmarker = await create('CPU');
        }
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 960 }, height: { ideal: 540 }, facingMode: 'user' }, audio: false });
        if (!video) {
          video = document.createElement('video');
          video.muted = true;
          video.playsInline = true;
        }
        video.srcObject = stream;
        await video.play();
        if (video.videoWidth && video.videoHeight) options.aspect = video.videoWidth / video.videoHeight;
        running = true;
        st = 'connected';
        message = '';
        loop();
      } catch (e) {
        st = 'error';
        const name = (e as { name?: string })?.name;
        message = name === 'NotAllowedError' ? 'カメラが許可されていません' : `カメラを使えませんでした（${(e as Error)?.message ?? name}）`;
      }
      notify();
    },
    async disconnect() {
      running = false;
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
      landmarker?.close();
      landmarker = null;
      simulated = false;
      landmarks = null;
      st = 'idle';
      notify();
    },
    read() {
      if (!landmarks) return null;
      return poseToReading(landmarks, neutral, options);
    },
    setNeutral() {
      const w = landmarks ? wristRelative(landmarks, options) : null;
      if (w) neutral = w.rel;
    },
    hasNeutral: () => neutral !== null,
  };
}
