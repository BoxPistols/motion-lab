import { joyConHub as hub } from '@motion-lab/sensors';
import type { JoyConDevice } from '@motion-lab/sensors/joycon';

/** Joy-Con Labの各画面で共通に使う「選択中のデバイス」 */
class Selection {
  id: string | null = null;
  version = 0;
  private listeners = new Set<() => void>();
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  getVersion = () => this.version;

  select(id: string | null) {
    this.id = id;
    this.version++;
    for (const fn of this.listeners) fn();
  }

  /** 選択中のデバイス。無ければ最初のデバイス */
  current(): JoyConDevice | null {
    const live = hub.devices.filter((d) => !d.closed);
    return live.find((d) => d.id === this.id) ?? live[0] ?? null;
  }
}

export const selection = new Selection();
