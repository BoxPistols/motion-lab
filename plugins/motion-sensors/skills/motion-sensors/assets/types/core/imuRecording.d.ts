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
export declare function parseImuRecording(data: unknown): ImuRecording;
