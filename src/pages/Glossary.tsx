import { useMemo, useState } from 'react';
import { Box, Button, Grid, InputAdornment, Stack, TextField, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { PageHeader, Section } from '../components/common';
import { GLOSSARY, GLOSSARY_CATEGORIES, matchesQuery, PIPELINE, type GlossaryTerm } from '../lib/glossary';

const TERM_BY_ID = new Map(GLOSSARY.map((t) => [t.id, t]));
const anchorId = (id: string) => `term-${id}`;

/** 用語の見出しへ移る。絞り込みで隠れていることがあるので、先に絞り込みを外してから移る */
function useJumpToTerm(setQuery: (q: string) => void) {
  return (id: string) => {
    setQuery('');
    requestAnimationFrame(() => {
      const el = document.getElementById(anchorId(id));
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el?.focus({ preventScroll: true });
    });
  };
}

// タッチで押しやすい高さにそろえる
const TOUCH = { minHeight: 44 } as const;

function TermLinks({ ids, onJump }: { ids: string[]; onJump: (id: string) => void }) {
  return (
    <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap' }}>
      {ids.map((id) => {
        const t = TERM_BY_ID.get(id);
        if (!t) return null;
        return (
          <Button key={id} size="small" variant="outlined" onClick={() => onJump(id)} sx={TOUCH}>
            {t.term}
          </Button>
        );
      })}
    </Stack>
  );
}

function TermEntry({ t, onJump }: { t: GlossaryTerm; onJump: (id: string) => void }) {
  return (
    <Box
      id={anchorId(t.id)}
      tabIndex={-1}
      sx={{ py: 2, borderTop: 1, borderColor: 'divider', scrollMarginTop: 80, '&:first-of-type': { borderTop: 0, pt: 0 }, '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: 4 } }}
    >
      <Typography variant="h6" component="h3" sx={{ fontSize: 17 }}>
        {t.term}
      </Typography>
      {t.aka && (
        <Typography variant="body2" color="text.secondary">
          {t.aka}
        </Typography>
      )}
      <Typography sx={{ mt: 1 }}>{t.summary}</Typography>
      {t.detail && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {t.detail}
        </Typography>
      )}
      {(t.see || t.related?.length) && (
        <Stack sx={{ mt: 1.5, gap: 1 }}>
          {t.see && (
            <Box>
              <Button size="small" href={`#${t.see.route}`} endIcon={<ArrowForwardIcon />} sx={TOUCH}>
                確かめる: {t.see.label}
              </Button>
            </Box>
          )}
          {t.related?.length ? (
            <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
              <Typography variant="body2" color="text.secondary">
                関係する用語
              </Typography>
              <TermLinks ids={t.related} onJump={onJump} />
            </Stack>
          ) : null}
        </Stack>
      )}
    </Box>
  );
}

export default function Glossary() {
  const [query, setQuery] = useState('');
  const jump = useJumpToTerm(setQuery);
  const filtered = useMemo(() => GLOSSARY.filter((t) => matchesQuery(t, query)), [query]);

  return (
    <>
      <PageHeader
        title="用語と基礎"
        goal="Motion Labで出てくる用語を、センサーのしくみから、Joy-Conの通信、姿勢の計算、ゲームでの使い方まで、分野ごとにまとめています。用語ごとに、確かめられる画面へ移れます。"
      />

      <Box sx={{ mb: 3 }}>
        <Section title="全体の流れ" subtitle="センサーの値がゲームの操作になるまでの順番です。Joy-Con Labの各画面は、この順に並んでいます。">
          <Grid container spacing={1.5}>
            {PIPELINE.map((step, i) => (
              <Grid key={step.title} size={{ xs: 12, sm: 6, lg: 3 }}>
                <Box sx={{ height: '100%', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Typography variant="body2" color="primary" sx={{ fontWeight: 700 }}>
                    {i + 1}. {step.title}
                  </Typography>
                  <Typography variant="body2">{step.body}</Typography>
                  <TermLinks ids={step.terms} onJump={jump} />
                  <Box sx={{ mt: 'auto' }}>
                    <Button size="small" href={`#${step.screen.route}`} endIcon={<ArrowForwardIcon />} sx={TOUCH}>
                      {step.screen.label}
                    </Button>
                  </Box>
                </Box>
              </Grid>
            ))}
          </Grid>
        </Section>
      </Box>

      <Stack sx={{ gap: 1.5, mb: 3 }}>
        <TextField
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          label="用語を探す"
          placeholder="例: ゼロ点、0x30、ヨー"
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }}
          sx={{ maxWidth: 480 }}
        />
        <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap' }} component="nav" aria-label="分野">
          {GLOSSARY_CATEGORIES.map((c) => (
            <Button
              key={c.id}
              size="small"
              variant="outlined"
              sx={TOUCH}
              onClick={() => {
                setQuery('');
                requestAnimationFrame(() => document.getElementById(`category-${c.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
              }}
            >
              {c.label}
            </Button>
          ))}
        </Stack>
        {query && (
          <Typography variant="body2" color="text.secondary" role="status">
            {filtered.length ? `${filtered.length}語が当てはまります。` : '当てはまる用語はありません。言い方を変えて探してください。'}
          </Typography>
        )}
      </Stack>

      <Stack sx={{ gap: 3 }}>
        {GLOSSARY_CATEGORIES.map((c) => {
          const terms = filtered.filter((t) => t.category === c.id);
          if (!terms.length) return null;
          return (
            <Box key={c.id} id={`category-${c.id}`} sx={{ scrollMarginTop: 80 }}>
              <Section title={c.label} subtitle={c.summary}>
                {terms.map((t) => (
                  <TermEntry key={t.id} t={t} onJump={jump} />
                ))}
              </Section>
            </Box>
          );
        })}
      </Stack>
    </>
  );
}
