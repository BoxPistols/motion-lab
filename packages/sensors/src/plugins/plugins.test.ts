import { describe, expect, it } from 'vitest';
import { createMotionHub } from '../core/hub';
import { DEG, qFromEuler } from '../core/math';
import { poseToReading, syntheticPose, wristRelative } from './camera';
import { createRemoteController, remotePhonePlugin, type RemoteMessage, type RemoteTransport } from './remotePhone';

/** メモリ上でつながる送受信の組 */
function pairTransport(): [RemoteTransport, RemoteTransport] {
  const handlers: Array<((m: RemoteMessage) => void) | null> = [null, null];
  const make = (me: number): RemoteTransport => ({
    send: (m) => handlers[1 - me]?.(JSON.parse(JSON.stringify(m))),
    onMessage: (fn) => (handlers[me] = fn),
    close: () => (handlers[me] = null),
  });
  return [make(0), make(1)];
}

describe('スマホリモコン', () => {
  it('controller.html と同じ形のメッセージで、傾き・ボタン・スティックが届き、反応を返せる', async () => {
    const [hostT, phoneT] = pairTransport();
    const plugin = remotePhonePlugin({ code: 'abcd12', transport: () => hostT });
    const hub = createMotionHub({ settings: { smoothing: 1, deadzone: 0, maxTiltDeg: 30 } });
    hub.use(plugin);
    await plugin.connect!();
    expect(plugin.channelId).toBe('ttr-abcd12');

    const fb: number[] = [];
    const ctl = createRemoteController({ transport: phoneT, onFeedback: (p) => fb.push(p) });
    phoneT.send({ t: 'hello', face: 'out' });
    ctl.sendPose(qFromEuler(0, 0, 0));
    ctl.calibrate();
    ctl.sendPose(qFromEuler(0, 15 * DEG, 0)); // 右側が下がる
    ctl.tap('primary');
    ctl.move(0.5, -0.25);

    expect(plugin.isAvailable()).toBe(true);
    const f = hub.poll();
    expect(f.sourceId).toBe(plugin.id);
    expect(f.tilt.x).toBeCloseTo(0.5, 1);
    expect(f.buttons.primary).toBe(true);
    expect(f.stick).toEqual({ x: 0.5, y: -0.25 });

    hub.feedback(0.9, 50);
    expect(fb).toEqual([0.9]);
  });
});

describe('カメラ（骨格）', () => {
  it('手首の位置を肩幅単位・鏡写しで出す', () => {
    const lms = syntheticPose({ x: 1, y: 0.5 });
    const w = wristRelative(lms)!;
    expect(w.rel.x).toBeCloseTo(1, 5);
    expect(w.rel.y).toBeCloseTo(0.5, 5);
  });

  it('基準からの移動を pointer / tilt にし、両手を上げると決定', () => {
    const neutral = { x: 0.45, y: 0.9 };
    const r = poseToReading(syntheticPose({ x: 0.45 + 1.1, y: 0.9 }), neutral)!;
    expect(r.pointer!.x).toBeCloseTo(1, 3);
    expect(r.tilt!.y).toBeCloseTo(0, 3);
    expect(r.buttons!.primary).toBe(false);
    const up = poseToReading(syntheticPose({ x: 0, y: 0 }, { raiseBoth: true }), neutral)!;
    expect(up.buttons!.primary).toBe(true);
  });

  it('肩が見えなければ null', () => {
    expect(poseToReading([], null)).toBeNull();
  });
});
