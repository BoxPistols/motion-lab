import { keyframes } from '@emotion/react';
import { Box } from '@mui/material';
import { Art } from './illustrations';

/* 接続のしかたで使う図。コントローラーのボタンの位置と、OSの設定画面の略図 */

const C = {
  bg: 'var(--ml-well)',
  panel: 'var(--ml-surface)',
  line: 'var(--ml-line)',
  dim: 'var(--ml-grid)',
  text: 'var(--ml-muted)',
  ink: 'var(--ml-ink)',
  blue: 'var(--ml-blue)',
  green: 'var(--ml-green)',
  amber: 'var(--ml-amber)',
  body: 'var(--ml-device)',
  part: 'var(--ml-device-part)',
};

const blink = keyframes`0%,49%{opacity:1}50%,100%{opacity:.15}`;
const pulse = keyframes`0%{transform:scale(1);opacity:.9}100%{transform:scale(3.2);opacity:0}`;
const glow = keyframes`0%,100%{opacity:.35}50%{opacity:1}`;
const noMotion = { '@media (prefers-reduced-motion: reduce)': { animation: 'none' } };
const a = (k: ReturnType<typeof keyframes>, d: string) => ({ animation: `${k} ${d} ease-in-out infinite`, ...noMotion });

/** 長押しする場所を示す輪と吹き出し */
function Target({ x, y, label, lx, ly }: { x: number; y: number; label: string; lx: number; ly: number }) {
  return (
    <g>
      <Box component="circle" cx={x} cy={y} r={6} fill="none" stroke={C.amber} strokeWidth={1.5} sx={{ transformBox: 'fill-box', transformOrigin: 'center', ...a(pulse, '1.4s') }} />
      <circle cx={x} cy={y} r={5} fill={C.amber} />
      <line x1={x} y1={y} x2={lx} y2={ly + 4} stroke={C.amber} strokeWidth={1.2} />
      <text x={lx} y={ly} textAnchor="middle" fill={C.amber} fontSize={12} fontWeight={700}>
        {label}
      </text>
    </g>
  );
}

export type PadKind = 'joycon' | 'procon' | 'dualsense' | 'ds4' | 'xbox' | 'usb';

/** コントローラーをペアリング待ちにする操作の図 */
export function PairingButtonArt({ kind }: { kind: PadKind }) {
  switch (kind) {
    case 'joycon':
      return (
        <Art label="Joy-Conのレール側の小さなシンクボタンを、ランプが左右に流れるまで長押しする図" h={170}>
          <svg viewBox="0 0 320 170">
            <rect x="40" y="62" width="240" height="46" rx="23" fill={C.body} />
            <rect x="58" y="72" width="204" height="26" rx="6" fill={C.part} />
            <text x="160" y="130" textAnchor="middle" fill={C.text} fontSize={11}>レール（本体に差し込む側）</text>
            {[0, 1, 2, 3].map((i) => (
              <Box key={i} component="rect" x={112 + i * 22} y={80} width={12} height={10} rx={2} fill={C.green} sx={{ animation: `${blink} 1.2s steps(1) infinite`, animationDelay: `${i * 0.3 - 1.2}s`, ...noMotion }} />
            ))}
            <Target x={86} y={85} label="シンクボタンを長押し（2〜3秒）" lx={130} ly={36} />
            <text x="160" y="152" textAnchor="middle" fill={C.green} fontSize={11}>緑のランプが左右に流れたら、ペアリング待ち</text>
          </svg>
        </Art>
      );
    case 'procon':
      return (
        <Art label="Proコントローラーの上の面、USB端子の横にあるシンクボタンを長押しする図" h={170}>
          <svg viewBox="0 0 320 170">
            <path d="M70 70 Q80 40 160 40 Q240 40 250 70 L262 130 Q240 150 210 120 L110 120 Q80 150 58 130 Z" fill={C.part} stroke={C.line} />
            <rect x="148" y="40" width="24" height="7" rx="2" fill={C.line} />
            <text x="160" y="160" textAnchor="middle" fill={C.text} fontSize={11}>上の面（L・Rボタンの側）を見たところ</text>
            {[0, 1, 2, 3].map((i) => (
              <Box key={i} component="rect" x={128 + i * 18} y={104} width={10} height={6} rx={2} fill={C.green} sx={{ animation: `${blink} 1.2s steps(1) infinite`, animationDelay: `${i * 0.3 - 1.2}s`, ...noMotion }} />
            ))}
            <Target x={190} y={44} label="シンクボタンを長押し" lx={236} ly={22} />
          </svg>
        </Art>
      );
    case 'dualsense':
    case 'ds4': {
      const create = kind === 'dualsense' ? 'クリエイト' : 'SHARE';
      return (
        <Art label={`${create}ボタンとPSボタンを同時に、ライトが点滅するまで長押しする図`} h={170}>
          <svg viewBox="0 0 320 170">
            <path d="M60 70 Q70 36 160 36 Q250 36 260 70 L276 132 Q254 158 222 120 L98 120 Q66 158 44 132 Z" fill={kind === 'dualsense' ? '#E2E8F0' : C.part} stroke={C.line} />
            <rect x="120" y="44" width="80" height="36" rx="6" fill={kind === 'dualsense' ? '#CBD5E1' : '#1E293B'} />
            <Box component="rect" x="124" y="40" width="72" height="4" rx="2" fill={C.blue} sx={a(glow, '0.8s')} />
            <Target x={110} y={54} label={`${create}ボタン`} lx={70} ly={26} />
            <Target x={160} y={100} label="PSボタン" lx={160} ly={152} />
            <text x="270" y="28" textAnchor="end" fill={C.blue} fontSize={11}>ライトが速く点滅したらOK</text>
          </svg>
        </Art>
      );
    }
    case 'xbox':
      return (
        <Art label="Xboxボタンで電源を入れ、上の面のペアリングボタンをXboxボタンが速く点滅するまで長押しする図" h={170}>
          <svg viewBox="0 0 320 170">
            <path d="M64 72 Q74 42 160 42 Q246 42 256 72 L270 130 Q248 156 216 122 L104 122 Q72 156 50 130 Z" fill={C.part} stroke={C.line} />
            <Box component="circle" cx="160" cy="70" r="10" fill={C.green} sx={a(glow, '0.5s')} />
            <text x="160" y="74" textAnchor="middle" fill="#fff" fontSize={10} fontWeight={800}>X</text>
            <rect x="148" y="42" width="24" height="6" rx="2" fill={C.line} />
            <Target x={180} y={44} label="ペアリングボタンを長押し（3秒）" lx={210} ly={22} />
            <text x="160" y="152" textAnchor="middle" fill={C.text} fontSize={11}>先にXboxボタンで電源を入れる。ロゴが速く点滅したらOK</text>
          </svg>
        </Art>
      );
    case 'usb':
      return (
        <Art label="USBケーブルでPCとコントローラーをつなぐ図" h={170}>
          <svg viewBox="0 0 320 170">
            <rect x="24" y="50" width="96" height="66" rx="6" fill={C.panel} stroke={C.line} strokeWidth={2} />
            <rect x="56" y="116" width="32" height="10" fill={C.line} />
            <path d="M120 96 C 170 96, 160 70, 206 70" fill="none" stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
            <path d="M206 58 Q214 38 250 38 Q286 38 294 58 L300 96 Q290 110 276 96 L224 96 Q210 110 200 96 Z" fill={C.part} stroke={C.line} />
            <text x="160" y="150" textAnchor="middle" fill={C.text} fontSize={11}>挿すだけ。Bluetoothの設定はいらない</text>
          </svg>
        </Art>
      );
  }
}

export type OsKind = 'mac' | 'win11' | 'win10';

/** OSの設定画面の略図。押す場所を光らせる */
export function OsSettingsArt({ os, device }: { os: OsKind; device: string }) {
  if (os === 'mac') {
    return (
      <Art label={`macOSのシステム設定のBluetoothで、近くのデバイスにある「${device}」の「接続」を押す図`} h={200}>
        <svg viewBox="0 0 340 200">
          <rect x="10" y="10" width="320" height="180" rx="10" fill={C.panel} stroke={C.line} />
          {['#F87171', '#FBBF24', '#4ADE80'].map((c, i) => (
            <circle key={c} cx={26 + i * 14} cy={24} r={4.5} fill={c} />
          ))}
          <rect x="10" y="36" width="90" height="154" fill={C.dim} />
          <text x="20" y="58" fill={C.text} fontSize={10}>Wi-Fi</text>
          <rect x="14" y="66" width="82" height="18" rx="4" fill={C.blue} />
          <text x="20" y="79" fill="var(--ml-on-accent)" fontSize={10} fontWeight={700}>Bluetooth</text>
          <text x="20" y="102" fill={C.text} fontSize={10}>ネットワーク</text>
          <text x="114" y="58" fill={C.ink} fontSize={13} fontWeight={800}>Bluetooth</text>
          <rect x="290" y="46" width="28" height="16" rx="8" fill={C.green} />
          <circle cx="310" cy="54" r="6" fill="#fff" />
          <text x="114" y="84" fill={C.text} fontSize={10}>自分のデバイス</text>
          <text x="114" y="122" fill={C.text} fontSize={10}>近くのデバイス</text>
          <rect x="110" y="130" width="210" height="28" rx="6" fill={C.bg} stroke={C.line} />
          <text x="120" y="148" fill={C.ink} fontSize={11}>{device}</text>
          <Box component="rect" x="268" y="135" width="46" height="18" rx="9" fill={C.blue} sx={a(glow, '1.2s')} />
          <text x="291" y="148" textAnchor="middle" fill="var(--ml-on-accent)" fontSize={10} fontWeight={700}>接続</text>
          <text x="114" y="180" fill={C.amber} fontSize={10}>出てきたら「接続」を押す</text>
        </svg>
      </Art>
    );
  }
  const w11 = os === 'win11';
  return (
    <Art label={`Windowsの設定で、${w11 ? 'Bluetooth とデバイス → デバイスの追加' : 'デバイス → Bluetooth とその他のデバイス → Bluetooth またはその他のデバイスを追加する'} → Bluetooth を選び、「${device}」を押す図`} h={200}>
      <svg viewBox="0 0 340 200">
        <rect x="10" y="10" width="200" height="180" rx="8" fill={C.panel} stroke={C.line} />
        <text x="22" y="32" fill={C.text} fontSize={10}>設定</text>
        <text x="22" y="56" fill={C.ink} fontSize={12} fontWeight={800}>{w11 ? 'Bluetooth とデバイス' : 'Bluetooth とその他のデバイス'}</text>
        <rect x="22" y="66" width="176" height="24" rx="4" fill={C.bg} stroke={C.line} />
        <text x="30" y="82" fill={C.ink} fontSize={10}>Bluetooth</text>
        <rect x="166" y="72" width="24" height="12" rx="6" fill={C.blue} />
        <circle cx="184" cy="78" r="4" fill="#fff" />
        <Box component="rect" x="22" y="98" width="176" height="24" rx="4" fill={C.blue} sx={a(glow, '1.2s')} />
        <text x="110" y="114" textAnchor="middle" fill="var(--ml-on-accent)" fontSize={w11 ? 11 : 9} fontWeight={700}>
          {w11 ? '＋ デバイスの追加' : '＋ Bluetooth またはその他のデバイスを追加する'}
        </text>
        <text x="22" y="146" fill={C.amber} fontSize={10}>① ここを押す</text>
        <path d="M206 104 L222 104" stroke={C.amber} strokeWidth={2} markerEnd="url(#arr)" />
        <defs>
          <marker id="arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" fill={C.amber} />
          </marker>
        </defs>
        <rect x="226" y="24" width="104" height="166" rx="8" fill={C.panel} stroke={C.line} />
        <text x="234" y="44" fill={C.ink} fontSize={10} fontWeight={800}>デバイスを追加する</text>
        <Box component="rect" x="232" y="54" width="92" height="22" rx="4" fill={C.blue} sx={a(glow, '1.2s')} />
        <text x="240" y="69" fill="var(--ml-on-accent)" fontSize={10} fontWeight={700}>Bluetooth</text>
        <rect x="232" y="80" width="92" height="18" rx="4" fill={C.bg} stroke={C.line} />
        <text x="240" y="93" fill={C.text} fontSize={9}>ワイヤレス ディスプレイ</text>
        <text x="234" y="118" fill={C.amber} fontSize={10}>② Bluetooth</text>
        <rect x="232" y="126" width="92" height="22" rx="4" fill={C.bg} stroke={C.amber} strokeWidth={1.5} />
        <text x="238" y="141" fill={C.ink} fontSize={9}>{device.length > 16 ? device.slice(0, 15) + '…' : device}</text>
        <text x="234" y="168" fill={C.amber} fontSize={10}>③ 出てきたら押す</text>
      </svg>
    </Art>
  );
}

/** Gamepad API と WebHID の違い */
export function ApiRouteArt() {
  return (
    <Box role="img" aria-label="ゲームパッドとしての入力（Gamepad API）は多くのブラウザで使え、Joy-Conの傾きのセンサー（WebHID）はPCのChromeとEdgeだけで使える、という図" sx={{ width: '100%', overflowX: 'auto' }}>
      <svg viewBox="0 0 640 170" style={{ width: '100%', minWidth: 480, height: 'auto', display: 'block' }}>
        <rect x="8" y="60" width="130" height="50" rx="10" fill={C.bg} stroke={C.line} />
        <text x="73" y="82" textAnchor="middle" fill={C.ink} fontSize={13} fontWeight={700}>コントローラー</text>
        <text x="73" y="99" textAnchor="middle" fill={C.text} fontSize={10}>Bluetooth / USB</text>
        <rect x="170" y="60" width="90" height="50" rx="10" fill={C.bg} stroke={C.line} />
        <text x="215" y="90" textAnchor="middle" fill={C.ink} fontSize={13} fontWeight={700}>OS</text>
        <path d="M138 85 L170 85" stroke={C.line} strokeWidth={2} />
        <path d="M260 85 C 300 85, 300 40, 340 40" fill="none" stroke={C.blue} strokeWidth={2.5} />
        <path d="M260 85 C 300 85, 300 130, 340 130" fill="none" stroke={C.amber} strokeWidth={2.5} />
        <rect x="340" y="16" width="290" height="50" rx="10" fill="var(--ml-tint-blue)" stroke={C.blue} />
        <text x="354" y="37" fill={C.ink} fontSize={12} fontWeight={800}>Gamepad API（ボタン・スティック）</text>
        <text x="354" y="55" fill={C.text} fontSize={10}>Chrome / Edge / Safari / Firefox。Controller Lab で見る</text>
        <rect x="340" y="104" width="290" height="50" rx="10" fill="color-mix(in srgb, var(--ml-amber) 10%, transparent)" stroke={C.amber} />
        <text x="354" y="125" fill={C.ink} fontSize={12} fontWeight={800}>WebHID（Joy-Conの傾き・振動も）</text>
        <text x="354" y="143" fill={C.text} fontSize={10}>PCの Chrome / Edge のみ。Joy-Con Lab で使う</text>
      </svg>
    </Box>
  );
}
