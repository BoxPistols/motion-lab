import { lazy, type ComponentType } from 'react';

const KEY = 'motion-lab.reloadedForUpdate';

/**
 * 画面を開いたまま新しい版が公開されると、古い版の部品のファイルが消えて読み込めなくなる。
 * そのときは1回だけページを読み込み直して、新しい版を取りにいく（何度も繰り返さない）。
 */
export function reloadOnceForUpdate(): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < 10_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // 保存できない環境でも、1回は読み込み直す
  }
  window.location.reload();
  return true;
}

/** 読み込みに失敗したら、新しい版を取りにいく React.lazy */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyPage<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      return await load();
    } catch (e) {
      if (reloadOnceForUpdate()) {
        // 読み込み直すまでの間は何も描かない
        return { default: (() => null) as unknown as T };
      }
      throw e;
    }
  });
}
