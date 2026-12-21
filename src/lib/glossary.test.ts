import { describe, expect, it } from 'vitest';
// メニューにあるルート。画面を消したり名前を変えたりしたら、用語のリンクが切れていないかをここで気づく
import appSource from '../App.tsx?raw';
import { GLOSSARY, GLOSSARY_CATEGORIES, matchesQuery, PIPELINE, SCREENS } from './glossary';

const ids = new Set(GLOSSARY.map((t) => t.id));

describe('用語と基礎', () => {
  it('用語のidが重ならない', () => {
    expect(ids.size).toBe(GLOSSARY.length);
  });

  it('関係する用語と、全体の流れの用語は、すべて載っている', () => {
    const refs = [...GLOSSARY.flatMap((t) => t.related ?? []), ...PIPELINE.flatMap((s) => s.terms)];
    expect(refs.filter((id) => !ids.has(id))).toEqual([]);
  });

  it('どの分野にも用語があり、どの用語も分野に入っている', () => {
    const cats = new Set(GLOSSARY_CATEGORIES.map((c) => c.id));
    expect(GLOSSARY.filter((t) => !cats.has(t.category))).toEqual([]);
    for (const c of GLOSSARY_CATEGORIES) expect(GLOSSARY.some((t) => t.category === c.id)).toBe(true);
  });

  it('確かめる画面は、メニューにあるルートと名前を指している', () => {
    for (const s of Object.values(SCREENS)) {
      expect(appSource).toContain(`route: '${s.route}', label: '${s.label}'`);
    }
  });

  it('検索は、用語名・別名・説明のどれでも当たる', () => {
    const t = GLOSSARY.find((x) => x.id === 'gyro-bias')!;
    expect(matchesQuery(t, 'ゼロ点')).toBe(true);
    expect(matchesQuery(t, 'BIAS')).toBe(true);
    expect(matchesQuery(t, '関係のない語')).toBe(false);
    expect(matchesQuery(t, '  ')).toBe(true);
  });
});
