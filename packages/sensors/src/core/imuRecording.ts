/** 1サンプル: [時刻ms, ax, ay, az (G), gx, gy, gz (deg/s)]。共通座標（x右・y前・z上） */
export type ImuSampleRow = [number, number, number, number, number, number, number];

/**
 * IMUの動きを記録したもの。Motion Labとゲームの間で、同じ動きを再生して判定を比べるために使う。
 * samples は共通座標（x右・y前・z上）で、加速度はG、角速度はdeg/s（ゼロ点を引いたあと）。
 */
export interface ImuRecording {
  v: 1;
  /** 機器の種類（joycon-left / joycon-right / phone など） */
  kind: string;
  /** 記録した場所や状況のメモ */
  note?: string;
  /** 1サンプルの時間幅 [秒]。Joy-Conは0.005 */
  sampleDt: number;
  samples: ImuSampleRow[];
}

/** 読み込んだJSONを確かめて、ImuRecordingとして返す。形が合わなければ、理由を書いたErrorを投げる */
export function parseImuRecording(data: unknown): ImuRecording {
  const o = data as Partial<ImuRecording> | null;
  if (!o || typeof o !== 'object') throw new Error('記録の形式ではありません（オブジェクトではありません）');
  if (o.v !== 1) throw new Error(`記録の形式のバージョンが違います（v: ${String(o.v)}）`);
  if (!Array.isArray(o.samples) || o.samples.length === 0) throw new Error('サンプルが入っていません');
  const bad = o.samples.findIndex((r) => !Array.isArray(r) || r.length !== 7 || r.some((x) => typeof x !== 'number' || !Number.isFinite(x)));
  if (bad >= 0) throw new Error(`${bad + 1}件目のサンプルが、7つの数の並びになっていません`);
  return { v: 1, kind: String(o.kind ?? 'unknown'), note: o.note, sampleDt: typeof o.sampleDt === 'number' ? o.sampleDt : 0.005, samples: o.samples as ImuSampleRow[] };
}
