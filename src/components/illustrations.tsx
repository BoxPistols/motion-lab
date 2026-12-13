import { keyframes } from '@emotion/react';
import { Box } from '@mui/material';
import type { ReactNode } from 'react';

/* ヘルプで使う図。SVGで描き、動きはCSSアニメーション（動きを減らす設定では止める） */

const C = {
  bg: 'var(--ml-well)',
  line: 'var(--ml-line)',
  dim: 'var(--ml-grid)',
  text: 'var(--ml-muted)',
  ink: 'var(--ml-ink)',
  blue: 'var(--ml-blue)',
  pink: 'var(--ml-pink)',
  green: 'var(--ml-green)',
  amber: 'var(--ml-amber)',
  red: 'var(--ml-red)',
  body: 'var(--ml-device)',
  part: 'var(--ml-device-part)',
};

const rock = keyframes`0%,100%{transform:rotate(-10deg)}50%{transform:rotate(10deg)}`;
const pulse = keyframes`0%{transform:scale(1);opacity:.9}100%{transform:scale(3.6);opacity:0}`;
const drag = keyframes`0%,100%{transform:translate(-26px,-16px)}50%{transform:translate(26px,18px)}`;
const led = keyframes`0%,20%{opacity:1}25%,100%{opacity:.15}`;
const roll = keyframes`0%,100%{transform:translateX(-46px)}50%{transform:translateX(46px)}`;
const swing = keyframes`0%,100%{transform:rotate(-35deg)}50%{transform:rotate(25deg)}`;
const raise = keyframes`0%,30%{transform:rotate(0deg)}55%,85%{transform:rotate(-150deg)}100%{transform:rotate(0deg)}`;
const raiseR = keyframes`0%,30%{transform:rotate(0deg)}55%,85%{transform:rotate(150deg)}100%{transform:rotate(0deg)}`;
const dash = keyframes`to{stroke-dashoffset:-24}`;
const ring = keyframes`from{stroke-dashoffset:126}to{stroke-dashoffset:0}`;
const wave = keyframes`0%{opacity:0;transform:scale(.6)}40%{opacity:1}100%{opacity:0;transform:scale(1.25)}`;
const pathMove = keyframes`
  0%{transform:translate(0px,0px)} 25%{transform:translate(88px,0px)} 45%{transform:translate(88px,44px)}
  70%{transform:translate(18px,44px)} 85%{transform:translate(18px,88px)} 100%{transform:translate(110px,88px)}`;

const anim = (k: ReturnType<typeof keyframes>, dur: string, extra = '') => ({
  animation: `${k} ${dur} ease-in-out infinite ${extra}`,
  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
});

export function Art({ children, label, h = 150 }: { children: ReactNode; label: string; h?: number }) {
  return (
    <Box
      role="img"
      aria-label={label}
      sx={{ width: '100%', height: h, bgcolor: C.bg, border: 1, borderColor: 'divider', borderRadius: 1.5, display: 'grid', placeItems: 'center', overflow: 'hidden', '& svg': { width: '100%', height: '100%' } }}
    >
      {children}
    </Box>
  );
}

/** Joy-Con をレール側から見た図。シンクボタンの位置とランプの流れ */
export function JoyConPairingArt({ lit = false }: { lit?: boolean }) {
  return (
    <Art label={lit ? '初期化後、Joy-Conのランプが1つ点いている図' : 'Joy-Conのレール側にある小さなシンクボタンを長押しし、ランプが流れる図'}>
      <svg viewBox="0 0 320 150">
        <rect x="40" y="52" width="240" height="46" rx="23" fill={C.body} />
        <rect x="58" y="62" width="204" height="26" rx="6" fill={C.part} />
        <text x="160" y="118" textAnchor="middle" fill={C.text} fontSize="11">レール（本体に差し込む側）</text>
        {[0, 1, 2, 3].map((i) => (
          <Box
            key={i}
            component="rect"
            x={112 + i * 22}
            y={70}
            width={12}
            height={10}
            rx={2}
            fill={C.green}
            sx={lit ? { opacity: i === 0 ? 1 : 0.15 } : anim(led, '1.2s', `${-1.2 + i * 0.3}s`)}
          />
        ))}
        {!lit && (
          <>
            <Box component="circle" cx="86" cy="75" r="6" fill="none" stroke={C.amber} strokeWidth="1.5" sx={{ transformBox: 'fill-box', transformOrigin: 'center', ...anim(pulse, '1.4s') }} />
            <circle cx="86" cy="75" r="6" fill={C.amber} />
            <line x1="86" y1="68" x2="86" y2="30" stroke={C.amber} strokeWidth="1.5" />
            <text x="86" y="24" textAnchor="middle" fill={C.amber} fontSize="12" fontWeight="700">シンクボタンを長押し</text>
            <text x="200" y="40" textAnchor="middle" fill={C.green} fontSize="12">ランプが左右に流れたらOK</text>
          </>
        )}
        {lit && <text x="160" y="36" textAnchor="middle" fill={C.green} fontSize="12" fontWeight="700">ランプが1つ点けば初期化できている</text>}
      </svg>
    </Art>
  );
}

/** ボタン面を上にして平らに持ち、傾ける図 */
export function JoyConFlatArt() {
  return (
    <Art label="Joy-Conをボタン面を上にして平らに持ち、左右に傾ける図">
      <svg viewBox="0 0 320 150">
        <Box component="g" sx={{ transformOrigin: '160px 80px', ...anim(rock, '3s') }}>
          <rect x="70" y="66" width="180" height="28" rx="14" fill={C.body} />
          <circle cx="110" cy="80" r="9" fill={C.part} />
          {[0, 1, 2, 3].map((i) => (
            <circle key={i} cx={190 + (i % 2) * 16} cy={72 + Math.floor(i / 2) * 16} r="4" fill={C.part} />
          ))}
        </Box>
        <path d="M58 112 Q160 140 262 112" fill="none" stroke={C.pink} strokeWidth="2" markerEnd="url(#ah)" markerStart="url(#ah)" />
        <defs>
          <marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={C.pink} />
          </marker>
        </defs>
        <text x="160" y="30" textAnchor="middle" fill={C.text} fontSize="12">ボタン面を上に、トレーのように持って傾ける</text>
      </svg>
    </Art>
  );
}

/** 横から見た図。手前の端を机に付けたまま、画面に近い側の端を持ち上げる */
export function LiftFarEndArt() {
  return (
    <Art label="横から見たJoy-Con。手前の端を机に付けたまま、画面に近い側の端を持ち上げる図">
      <svg viewBox="0 0 320 150">
        <rect x="20" y="112" width="250" height="6" rx="3" fill={C.line} />
        <rect x="280" y="40" width="10" height="78" rx="3" fill={C.dim} />
        <text x="285" y="30" textAnchor="middle" fill={C.text} fontSize="12">画面</text>
        <g transform="rotate(-22 70 112)">
          <rect x="70" y="96" width="170" height="16" rx="8" fill={C.body} />
          <rect x="226" y="90" width="12" height="7" rx="3" fill={C.part} />
        </g>
        <path d="M232 104 A150 150 0 0 0 214 54" fill="none" stroke={C.pink} strokeWidth="2" markerEnd="url(#lift-ah)" />
        <defs>
          <marker id="lift-ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={C.pink} />
          </marker>
        </defs>
        <text x="70" y="138" textAnchor="middle" fill={C.text} fontSize="12">手前（机に付けたまま）</text>
        <text x="130" y="26" textAnchor="middle" fill={C.ink} fontSize="12">奥＝画面に近い側を上げる</text>
      </svg>
    </Art>
  );
}

/** 机に置いて3秒待つ図 */
export function StillArt() {
  return (
    <Art label="Joy-Conを机に置き、3秒動かさずに待つ図">
      <svg viewBox="0 0 320 150">
        <rect x="30" y="104" width="260" height="8" rx="4" fill={C.line} />
        <rect x="70" y="80" width="150" height="24" rx="12" fill={C.body} />
        <circle cx="258" cy="66" r="20" fill="none" stroke={C.dim} strokeWidth="5" />
        <Box
          component="circle"
          cx="258"
          cy="66"
          r="20"
          fill="none"
          stroke={C.green}
          strokeWidth="5"
          strokeDasharray="126"
          transform="rotate(-90 258 66)"
          sx={{ animation: `${ring} 3s linear infinite`, '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }}
        />
        <text x="258" y="71" textAnchor="middle" fill={C.green} fontSize="13" fontWeight="700">3秒</text>
        <text x="145" y="40" textAnchor="middle" fill={C.text} fontSize="12">机に置いて、触らずに待つ</text>
      </svg>
    </Art>
  );
}

/** 盤面を傾けるとボールが転がる図 */
export function TiltBallArt({ device = 'joycon' }: { device?: 'joycon' | 'phone' | 'hand' }) {
  const label = device === 'phone' ? 'スマホ' : device === 'hand' ? '手' : 'Joy-Con';
  return (
    <Art label={`${label}を傾けるとボールが下がった側へ転がる図`}>
      <svg viewBox="0 0 320 150">
        <Box component="g" sx={{ transformOrigin: '160px 92px', ...anim(rock, '3s') }}>
          <rect x="70" y="92" width="180" height="10" rx="3" fill={device === 'phone' ? C.dim : C.body} stroke={C.line} />
          <Box component="circle" cx="160" cy="82" r="10" fill={C.pink} sx={{ ...anim(roll, '3s'), animationDelay: '-.75s' }} />
        </Box>
        <text x="160" y="32" textAnchor="middle" fill={C.text} fontSize="12">{label}を傾けると、下がった側へボールが転がる</text>
      </svg>
    </Art>
  );
}

/** PCとスマホがつながる図 */
export function PhoneConnectArt({ code }: { code?: string }) {
  return (
    <Art label="PCの画面に出た接続コードをスマホで開いてつなぐ図">
      <svg viewBox="0 0 320 150">
        <rect x="30" y="34" width="130" height="80" rx="6" fill={C.part} stroke={C.line} strokeWidth="2" />
        <rect x="80" y="114" width="30" height="12" fill={C.line} />
        <text x="95" y="66" textAnchor="middle" fill={C.text} fontSize="10">接続コード</text>
        <text x="95" y="90" textAnchor="middle" fill={C.amber} fontSize="18" fontWeight="700" letterSpacing="2">{code ?? 'ab3k9x'}</text>
        <rect x="236" y="38" width="48" height="84" rx="8" fill={C.part} stroke={C.line} strokeWidth="2" />
        <rect x="244" y="50" width="32" height="40" rx="2" fill={C.dim} />
        <rect x="244" y="96" width="32" height="12" rx="3" fill={C.pink} />
        {[0, 1, 2].map((i) => (
          <Box
            key={i}
            component="path"
            d={`M${190 + i * 0} ${80 - 14 - i * 8} q ${10 + i * 6} ${14 + i * 8} 0 ${28 + i * 16}`}
            fill="none"
            stroke={C.blue}
            strokeWidth="2.5"
            sx={{ transformOrigin: '190px 80px', ...anim(wave, '1.6s', `${i * 0.25}s`) }}
          />
        ))}
        <text x="200" y="140" textAnchor="middle" fill={C.text} fontSize="11">スマホでURLを開いて「つなぐ」</text>
      </svg>
    </Art>
  );
}

/** カメラの前で手を動かす図。raise: 両手を頭の上に上げる */
export function CameraPoseArt({ mode = 'move' }: { mode?: 'move' | 'raise' | 'frame' }) {
  const label =
    mode === 'raise' ? '両手を頭の上に上げると決定になる図' : mode === 'frame' ? '上半身がカメラに映る位置に立つ図' : '右手を左右に動かすと手首を追う図';
  return (
    <Art label={label}>
      <svg viewBox="0 0 320 150">
        {mode === 'frame' && <rect x="96" y="12" width="128" height="126" rx="6" fill="none" stroke={C.green} strokeWidth="2" strokeDasharray="6 5" />}
        <circle cx="160" cy="40" r="14" fill="none" stroke={C.ink} strokeWidth="3" />
        <line x1="130" y1="66" x2="190" y2="66" stroke={C.blue} strokeWidth="4" strokeLinecap="round" />
        <line x1="160" y1="54" x2="160" y2="66" stroke={C.blue} strokeWidth="4" />
        <line x1="160" y1="66" x2="160" y2="126" stroke={C.blue} strokeWidth="4" strokeLinecap="round" />
        {/* 本人の右腕（画面の右側。鏡写し） */}
        <Box component="g" sx={{ transformOrigin: '190px 66px', ...(mode === 'move' ? anim(swing, '2.4s') : mode === 'raise' ? anim(raiseR, '3s') : {}) }}>
          <line x1="190" y1="66" x2="200" y2="100" stroke={C.blue} strokeWidth="4" strokeLinecap="round" />
          <line x1="200" y1="100" x2="196" y2="128" stroke={C.blue} strokeWidth="4" strokeLinecap="round" />
          <circle cx="196" cy="128" r="7" fill={C.pink} />
        </Box>
        <Box component="g" sx={{ transformOrigin: '130px 66px', ...(mode === 'raise' ? anim(raise, '3s') : {}) }}>
          <line x1="130" y1="66" x2="120" y2="100" stroke={C.blue} strokeWidth="4" strokeLinecap="round" />
          <line x1="120" y1="100" x2="124" y2="128" stroke={C.blue} strokeWidth="4" strokeLinecap="round" />
          <circle cx="124" cy="128" r="5" fill={C.ink} />
        </Box>
        <text x="20" y="22" fill={C.text} fontSize="11">
          {mode === 'raise' ? '両手を頭の上へ → 決定' : mode === 'frame' ? '肩から腰まで映す' : '右手（ピンク）を動かす'}
        </text>
      </svg>
    </Art>
  );
}

/** 迷路をボールが進む図 */
export function MazeArt() {
  return (
    <Art label="ボールを黒い穴に落とさず緑のゴールまで運ぶ迷路の図">
      <svg viewBox="0 0 320 150">
        <g transform="translate(88 10)">
          <rect x="0" y="0" width="144" height="130" rx="6" fill={C.dim} stroke={C.line} strokeWidth="6" />
          <rect x="0" y="34" width="110" height="8" fill={C.line} />
          <rect x="34" y="78" width="110" height="8" fill={C.line} />
          <circle cx="70" cy="60" r="8" fill={C.part} />
          <circle cx="124" cy="110" r="10" fill={C.green} />
          <Box component="g" sx={{ animation: `${pathMove} 5s ease-in-out infinite`, '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }}>
            <circle cx="14" cy="18" r="7" fill={C.pink} />
          </Box>
        </g>
        <text x="16" y="74" fill={C.text} fontSize="11">黒い穴</text>
        <text x="16" y="90" fill={C.text} fontSize="11">に注意</text>
        <text x="246" y="124" fill={C.green} fontSize="11">ゴール</text>
      </svg>
    </Art>
  );
}

/** 仮想デバイスの操作パネルをドラッグする図 */
export function VirtualDragArt() {
  return (
    <Art label="画面の「傾き（ドラッグ）」の枠をドラッグすると仮想Joy-Conが傾く図">
      <svg viewBox="0 0 320 150">
        <rect x="40" y="24" width="100" height="100" rx="10" fill={C.bg} stroke={C.line} strokeWidth="2" />
        <line x1="90" y1="30" x2="90" y2="118" stroke={C.dim} />
        <line x1="46" y1="74" x2="134" y2="74" stroke={C.dim} />
        <Box component="circle" cx="90" cy="74" r="9" fill={C.pink} sx={anim(drag, '3s')} />
        <Box component="g" sx={{ transformOrigin: '236px 74px', ...anim(rock, '3s') }}>
          <rect x="176" y="62" width="120" height="24" rx="12" fill={C.body} />
        </Box>
        <text x="90" y="142" textAnchor="middle" fill={C.text} fontSize="11">傾き（ドラッグ）</text>
        <text x="236" y="120" textAnchor="middle" fill={C.text} fontSize="11">仮想Joy-Conが傾く</text>
      </svg>
    </Art>
  );
}

const DEVICES: Array<{ key: string; label: string }> = [
  { key: 'joycon', label: 'Joy-Con' },
  { key: 'remote-phone', label: 'スマホリモコン' },
  { key: 'camera', label: 'カメラ' },
  { key: 'phone', label: 'この端末' },
  { key: 'gamepad', label: 'Gamepad' },
  { key: 'keyboard', label: 'キーボード' },
];

/** 仕組みの全体図。active の機器からの線が流れる */
export function ArchitectureArt({ active }: { active: string | null }) {
  const act = active === 'virtual' ? 'joycon' : active;
  return (
    <Box role="img" aria-label="入力機器がMotionHubに集まり、同じ形のMotionFrameとしてゲームに渡る仕組みの図" sx={{ width: '100%', overflowX: 'auto' }}>
      <svg viewBox="0 0 720 250" style={{ width: '100%', minWidth: 520, height: 'auto', display: 'block' }}>
        {DEVICES.map((d, i) => {
          const y = 22 + i * 38;
          const on = act === d.key;
          return (
            <g key={d.key}>
              <rect x="8" y={y} width="150" height="28" rx="14" fill={on ? 'var(--ml-tint-blue)' : C.bg} stroke={on ? C.blue : C.line} strokeWidth={on ? 2 : 1} />
              <text x="83" y={y + 19} textAnchor="middle" fill={on ? C.ink : C.text} fontSize="13" fontWeight={on ? 700 : 400}>
                {d.label}
              </text>
              <Box
                component="path"
                d={`M158 ${y + 14} C 230 ${y + 14}, 230 125, 290 125`}
                fill="none"
                stroke={on ? C.blue : C.dim}
                strokeWidth={on ? 3 : 1.5}
                strokeDasharray={on ? '8 4' : undefined}
                sx={on ? { animation: `${dash} .6s linear infinite`, '@media (prefers-reduced-motion: reduce)': { animation: 'none' } } : undefined}
              />
            </g>
          );
        })}
        <rect x="290" y="80" width="150" height="90" rx="12" fill="var(--ml-tint-pink)" stroke={C.pink} strokeWidth="2" />
        <text x="365" y="116" textAnchor="middle" fill={C.ink} fontSize="15" fontWeight="800">MotionHub</text>
        <text x="365" y="136" textAnchor="middle" fill={C.text} fontSize="11">デッドゾーン・感度</text>
        <text x="365" y="152" textAnchor="middle" fill={C.text} fontSize="11">平滑化・振りの検出</text>
        <Box
          component="path"
          d="M440 125 L 520 125"
          fill="none"
          stroke={C.pink}
          strokeWidth="3"
          strokeDasharray="8 4"
          sx={{ animation: `${dash} .6s linear infinite`, '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }}
        />
        <rect x="520" y="60" width="190" height="130" rx="12" fill={C.bg} stroke={C.green} strokeWidth="2" />
        <text x="615" y="86" textAnchor="middle" fill={C.ink} fontSize="14" fontWeight="800">ゲーム</text>
        <text x="615" y="106" textAnchor="middle" fill={C.text} fontSize="11">どの機器でも同じ形で受け取る</text>
        {['傾き tilt', 'ボタン buttons', '振り swing', '位置 pointer'].map((t, i) => (
          <text key={t} x="546" y={130 + i * 15} fill={C.green} fontSize="11" fontFamily="monospace">
            ・{t}
          </text>
        ))}
      </svg>
    </Box>
  );
}
