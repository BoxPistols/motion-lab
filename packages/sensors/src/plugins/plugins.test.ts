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
  it('メッセージで、傾き・ボタン・スティックが届き、反応を返せる', async () => {
    const [hostT, phoneT] = pairTransport();
    const plugin = remotePhonePlugin({ code: 'abcd12', transport: () => hostT });
    const hub = createMotionHub({ settings: { smoothing: 1, deadzone: 0, maxTiltDeg: 30 } });
    hub.use(plugin);
    await plugin.connect!();
    expect(plugin.channelId).toBe('motion-sensors-abcd12');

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

  it('古い形の smash / spin も受け取り、知らないボタン名は無視する', async () => {
    const [hostT, phoneT] = pairTransport();
    const plugin = remotePhonePlugin({ code: 'abcd12', idPrefix: 'ttr-', transport: () => hostT });
    const hub = createMotionHub({ settings: { smoothing: 1, deadzone: 0 } });
    hub.use(plugin);
    await plugin.connect!();
    expect(plugin.channelId).toBe('ttr-abcd12');

    phoneT.send({ t: 'hello' });
    phoneT.send({ t: 'spin' });
    let f = hub.poll();
    expect(f.buttons.secondary).toBe(true);
    expect(f.buttons.primary).toBe(false);

    phoneT.send({ t: 'smash' });
    phoneT.send({ t: 'tap', id: 'nope' } as unknown as RemoteMessage);
    f = hub.poll();
    expect(f.buttons.primary).toBe(true);
    expect(f.buttons.tertiary).toBe(false);
  });

  it('送り手の tap は新しい形で送る', () => {
    const [, phoneT] = pairTransport();
    const sent: RemoteMessage[] = [];
    const ctl = createRemoteController({ transport: { ...phoneT, send: (m) => sent.push(m) } });
    ctl.tap('tertiary');
    expect(sent).toEqual([{ t: 'tap', id: 'tertiary' }]);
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
