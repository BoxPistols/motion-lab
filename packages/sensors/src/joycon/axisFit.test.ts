import { describe, expect, it } from 'vitest';
import { fitAxisMap } from './axisStore';
import { applyAxisMap } from './JoyConDevice';
import type { Vec3 } from '../core/math';

const DEG = Math.PI / 180;
/** 共通座標での重力（上向き）を、センサーの軸の付き方 s2c の逆で、センサーの読みに直す */
function sensorReading(canonical: Vec3, toSensor: (v: Vec3) => Vec3) {
  return toSensor(canonical);
}

describe('軸の向きを2つの静止姿勢から決める', () => {
  const flat: Vec3 = [0, 0, 1];
  const lifted: Vec3 = [0, Math.sin(30 * DEG), Math.cos(30 * DEG)]; // 前（奥）を30°持ち上げた

  const cases: Array<[string, (v: Vec3) => Vec3]> = [
    ['そのまま（Joy-Con L 想定）', (v) => v],
    ['長い軸まわりに裏返し（x と z が逆）', (v) => [-v[0], v[1], -v[2]]],
    ['横向きに付いている（x と y が入れ替わり）', (v) => [v[1], -v[0], v[2]]],
    ['軸の順番ごと違う', (v) => [v[2], -v[0], -v[1]]],
  ];

  it.each(cases)('%s', (_, toSensor) => {
    const r = fitAxisMap(sensorReading(flat, toSensor), sensorReading(lifted, toSensor));
    expect(r.ok).toBe(true);
    // 決めた並べ替えで、センサーの読みが共通座標に戻る（右も含めて）
    const right: Vec3 = [1, 0, 0];
    for (const v of [flat, lifted, right]) {
      const back = applyAxisMap(toSensor(v), r.map!);
      back.forEach((x, i) => expect(x).toBeCloseTo(v[i], 6));
    }
  });

  it('平らでない・傾きが小さい・動いている は理由を返す', () => {
    expect(fitAxisMap([0.6, 0, 0.8], lifted).reason).toMatch(/平ら/);
    expect(fitAxisMap(flat, [0, 0.05, 1]).reason).toMatch(/傾き/);
    expect(fitAxisMap([0, 0, 1.6], lifted).reason).toMatch(/1Gになっていません/);
  });
});
