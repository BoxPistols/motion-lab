import { describe, expect, it } from 'vitest';
import { DEG, qFromEuler } from '../core/math';
import type { JoyConDevice, JoyConHub } from '../joycon';
import { joyconProvider } from './joycon';

/** 水平の登録に使うところだけを持つ、Joy-Conの代わり */
function fakeDevice() {
  return {
    id: 'jc-1',
    closed: false,
    virtual: false,
    label: 'Joy-Con (R)',
    hasLeftStick: false,
    axisMap: { order: [0, 1, 2], sign: [1, 1, 1] },
    imuCorrected: { accel: [0, 0, 1], gyro: [0, 0, 0] },
    filter: { q: qFromEuler(0, 0, 0) },
    latestStandard: { buttons: {} },
    sticks: () => ({ left: { x: 0, y: 0 }, right: { x: 0, y: 0 } }),
    subscribe: () => () => undefined,
  };
}

describe('Joy-Conの水平の登録', () => {
  it('軸の並べ替えを変えたら、前に登録した水平は使わない', () => {
    const d = fakeDevice();
    const hub = { devices: [d], subscribe: () => () => undefined } as unknown as JoyConHub;
    const src = joyconProvider({ hub }).sources()[0];
    const settings = { maxTiltDeg: 30 } as never;

    // 20°傾けた姿勢で水平を登録すると、その姿勢が傾き0になる
    d.filter.q = qFromEuler(20 * DEG, 0, 0);
    src.setNeutral!();
    expect(src.hasNeutral!()).toBe(true);
    expect(Math.abs(src.read({ settings } as never)!.tilt!.y)).toBeLessThan(0.01);

    // 向きを合わせ直したら、登録は捨てて、登録し直しを促す
    (d as unknown as JoyConDevice).axisMap = { order: [0, 1, 2], sign: [-1, 1, -1] };
    expect(src.hasNeutral!()).toBe(false);
    d.filter.q = qFromEuler(0, 0, 0);
    expect(Math.abs(src.read({ settings } as never)!.tilt!.y)).toBeLessThan(0.01);
  });
});
