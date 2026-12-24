import { useEffect, useRef, useState } from 'react';
import { DEFAULT_LATERAL_AIM_OPTIONS, LateralAim, PositionSmoother, type ImuRecording, type ImuSampleRow, type LateralAimFrame, type LateralAimOptions } from '@motion-lab/sensors';
import { useSelectedDevice } from '../components/DeviceBar';

const WIDTH_KEY = 'motion-lab.lateral.widthCm';
/** 記録の上限。5分ほどで、これを超えた分は残さない */
const MAX_ROWS = 60_000;
/** つないでからこの時間センサーの値が届かなければ、初期化する [ミリ秒] */
const SENSOR_WAIT_MS = 700;

function loadOptions(): LateralAimOptions {
  try {
    const w = Number(localStorage.getItem(WIDTH_KEY));
    if (w >= 20 && w <= 80) return { ...DEFAULT_LATERAL_AIM_OPTIONS, widthCm: w };
  } catch {
    // 読めないときは初期値で続ける
  }
  return DEFAULT_LATERAL_AIM_OPTIONS;
}

/** 左右の判定の設定。腕を振る幅は人によって違うので、画面をまたいで覚えておく */
export function useLateralOptions() {
  const [options, setOptions] = useState(loadOptions);
  useEffect(() => {
    try {
      localStorage.setItem(WIDTH_KEY, String(options.widthCm));
    } catch {
      // 保存できなくても続ける
    }
  }, [options.widthCm]);
  return [options, setOptions] as const;
}

/** waiting: 値を待っている（初期化の最中も含む） / ok: 届いた / failed: 初期化しても届かない */
export type SensorState = 'waiting' | 'ok' | 'failed';

const IDLE: LateralAimFrame = { t: 0, position: 0, tiltDeg: 0, yawDeg: 0, forwardDeg: 0, heightCm: 0, rate: 0, frozen: false };

/** いまの機器から、腕の動きで左右の位置を出す。記録中なら、サンプルを記録にためる */
export function useLiveAim(options: LateralAimOptions) {
  const device = useSelectedDevice();
  const [recording, setRecording] = useState(false);
  const [sensor, setSensor] = useState<SensorState>('waiting');
  const live = useRef<LateralAimFrame>(IDLE);
  const rows = useRef<ImuSampleRow[]>([]);
  const aim = useRef(new LateralAim(options));
  aim.current.options = options;
  const smoother = useRef(new PositionSmoother());
  const recordingRef = useRef(false);

  useEffect(() => {
    aim.current.reset();
    smoother.current.reset();
    live.current = IDLE;
    setSensor('waiting');
    if (!device) return;
    let arrived = false;
    let left = false;
    // Joy-Conは、つないだだけではセンサーの値を送らない。ほかの画面で初期化済みなら、待つ間に届くので何もしない
    const timer = setTimeout(async () => {
      if (arrived) return;
      await device.initialize(1).catch(() => {});
      await new Promise((done) => setTimeout(done, SENSOR_WAIT_MS));
      if (!arrived && !left) setSensor('failed');
    }, SENSOR_WAIT_MS);
    const off = device.onImuSample((t, a, g) => {
      if (!arrived) {
        arrived = true;
        setSensor('ok');
      }
      if (recordingRef.current && rows.current.length < MAX_ROWS) rows.current.push([t, a[0], a[1], a[2], g[0], g[1], g[2]]);
      live.current = aim.current.push(t, a, g);
      smoother.current.push(t, live.current.position);
    });
    return () => {
      left = true;
      clearTimeout(timer);
      off();
    };
  }, [device]);

  const start = () => {
    rows.current = [];
    recordingRef.current = true;
    setRecording(true);
  };
  const stop = (): ImuRecording | null => {
    recordingRef.current = false;
    setRecording(false);
    if (!device || rows.current.length === 0) return null;
    return { v: 1, kind: device.kind, note: `Motion Labで記録（${new Date().toLocaleString('ja-JP')}）`, sampleDt: 0.005, samples: rows.current };
  };
  const recenter = () => {
    aim.current.recenter();
    // 合わせ直しで位置が跳ぶのを、速い動きとして先読みさせない
    smoother.current.reset();
  };
  /** 時刻now（performance.now()と同じ時計）に描く、なめらかな位置 */
  const positionAt = (now: number) => smoother.current.at(now);
  return { device, sensor, live, positionAt, recenter, recording, recordedCount: () => rows.current.length, start, stop };
}

export function downloadRecording(rec: ImuRecording) {
  const blob = new Blob([JSON.stringify(rec)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `imu-${rec.kind}-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}
