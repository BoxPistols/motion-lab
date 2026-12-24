import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Box, Button, Stack, Typography } from '@mui/material';
import { armPose, type ArmAngles, type ArmPose, type Point, type Side } from '../lib/armPose';
import { useSceneColors } from '../lib/store/sceneColors';

type View = keyof typeof VIEWS;

const SHOULDER_Y = 0.42;
const SHOULDER_X = 0.2;
const TARGET: Point = [0, 0.48, -0.2];
/** 後ろから見ると、画面の左右と本人の左右がそろう。正面からは逆になる */
const VIEWS = {
  back: { label: '後ろ', at: [0.45, 1.3, 1.75] },
  front: { label: '正面', at: [0, 0.6, -2.4] },
  top: { label: '上', at: [0, 2.6, -0.19] },
  side: { label: '横', at: [2.2, 0.55, -0.2] },
} satisfies Record<string, { label: string; at: Point }>;

const FOV = 40;
/** これより縦長の枠では、横に伸ばした手が切れるので、縦の視野を広げて横の範囲を保つ */
const MIN_ASPECT = 1.4;

/** 暗い地では、枠線と同じ色の半透明だと体が見えない */
const bodyColor = (mode: 'light' | 'dark') => (mode === 'dark' ? 'var(--ml-muted)' : 'var(--ml-line-strong)');

const UP = new THREE.Vector3(0, 1, 0);
const tmp = { a: new THREE.Vector3(), b: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), m: new THREE.Matrix4() };

/** 長さ1の円柱を、aとbをつなぐ位置と向きにする行列 */
function between(a: Point, b: Point): THREE.Matrix4 {
  tmp.a.set(...a);
  tmp.b.set(...b).sub(tmp.a);
  const len = tmp.b.length();
  tmp.a.addScaledVector(tmp.b, 0.5);
  if (len > 1e-6) tmp.q.setFromUnitVectors(UP, tmp.b.divideScalar(len));
  // 長さ0の区間は見えなくする
  tmp.s.set(len > 1e-6 ? 1 : 0, len, len > 1e-6 ? 1 : 0);
  return tmp.m.compose(tmp.a, tmp.q, tmp.s);
}

type PoseRef = { readonly current: ArmPose };

/** WebGLの線は太さを変えられないので、細い円柱をつないで描く */
function Path({ pose, pick, color, radius, dashed = false }: { pose: PoseRef; pick: (p: ArmPose) => Point[]; color: string; radius: number; dashed?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = pick(pose.current).length - 1;
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const pts = pick(pose.current);
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, between(pts[i], dashed && i % 2 ? pts[i] : pts[i + 1]));
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <cylinderGeometry args={[radius, radius, 1, 10]} />
      <meshBasicMaterial color={color} />
    </instancedMesh>
  );
}

function Limb({ pose, ends, color, radius }: { pose: PoseRef; ends: (p: ArmPose) => [Point, Point]; color: string; radius: number }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (!ref.current) return;
    ref.current.matrix.copy(between(...ends(pose.current)));
    ref.current.matrixWorldNeedsUpdate = true;
  });
  return (
    <mesh ref={ref} matrixAutoUpdate={false} frustumCulled={false}>
      <cylinderGeometry args={[radius, radius, 1, 20]} />
      <Ghost color={color} opacity={0.45} />
    </mesh>
  );
}

const Ghost = ({ color, opacity }: { color: string; opacity: number }) => <meshStandardMaterial color={color} transparent opacity={opacity} depthWrite={false} roughness={0.9} />;

const ORIGIN: Point = [0, 0, 0];
const upperArm = (p: ArmPose): [Point, Point] => [ORIGIN, p.elbow];
const foreArm = (p: ArmPose): [Point, Point] => [p.elbow, p.hand];

/** 高さと傾きのどちらで上下を決めるかが切り替わったときに、腕が跳ばないようにならす [秒] */
const SMOOTH_TAU = 0.06;
const wrap180 = (deg: number) => deg - 360 * Math.round(deg / 360);

function Arm({ getAngles, side }: { getAngles: () => ArmAngles; side: Side }) {
  const { resolve, mode } = useSceneColors();
  const pose = useRef(armPose(getAngles(), side));
  const shown = useRef<ArmAngles>({ ...getAngles() });
  const elbow = useRef<THREE.Mesh>(null);
  const joycon = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const a = getAngles();
    const k = 1 - Math.exp(-dt / SMOOTH_TAU);
    const s = shown.current;
    for (const key of ['tiltDeg', 'yawDeg', 'forwardDeg'] as const) {
      // 180度をまたいでも、近いほうへ回す
      s[key] = wrap180(s[key] + k * wrap180(a[key] - s[key]));
    }
    s.heightCm += k * (a.heightCm - s.heightCm);
    pose.current = armPose(s, side);
    elbow.current?.position.set(...pose.current.elbow);
    joycon.current?.position.set(...pose.current.hand);
    // 倒した角度は本体の横の軸の傾きなので、この順に掛けると、測った3つの角度がそのまま再現される
    joycon.current?.rotation.set((-a.forwardDeg * Math.PI) / 180, (a.yawDeg * Math.PI) / 180, (-a.tiltDeg * Math.PI) / 180, 'YZX');
  });
  const body = resolve(bodyColor(mode));
  const used = resolve('var(--ml-blue)');
  return (
    <>
      <mesh>
        <sphereGeometry args={[0.055, 20, 16]} />
        <Ghost color={body} opacity={0.6} />
      </mesh>
      <mesh ref={elbow}>
        <sphereGeometry args={[0.045, 20, 16]} />
        <Ghost color={body} opacity={0.6} />
      </mesh>
      <Limb pose={pose} ends={upperArm} color={body} radius={0.04} />
      <Limb pose={pose} ends={foreArm} color={body} radius={0.032} />
      <Path pose={pose} pick={(p) => p.yawArc} color={used} radius={0.009} />
      <Path pose={pose} pick={(p) => p.tiltArc} color={used} radius={0.009} />
      <Path pose={pose} pick={(p) => p.liftArc} color={resolve('var(--ml-muted)')} radius={0.005} dashed />
      <group ref={joycon}>
        <mesh>
          <boxGeometry args={[0.036, 0.102, 0.024]} />
          <meshStandardMaterial color={resolve('var(--ml-device)')} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.025, 0.016]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.01, 0.011, 0.01, 20]} />
          <meshStandardMaterial color={resolve('var(--ml-device-part)')} />
        </mesh>
      </group>
    </>
  );
}

function Torso() {
  const { resolve, mode } = useSceneColors();
  const color = resolve(bodyColor(mode));
  return (
    <>
      <mesh position={[0, 0.7, 0]}>
        <sphereGeometry args={[0.1, 28, 20]} />
        <Ghost color={color} opacity={0.35} />
      </mesh>
      <mesh position={[0, 0.53, 0]}>
        <cylinderGeometry args={[0.045, 0.055, 0.16, 20]} />
        <Ghost color={color} opacity={0.3} />
      </mesh>
      <mesh position={[0, 0.17, 0]} scale={[1, 1, 0.6]}>
        <cylinderGeometry args={[0.19, 0.14, 0.56, 32]} />
        <Ghost color={color} opacity={0.3} />
      </mesh>
      {[-SHOULDER_X, SHOULDER_X].map((x) => (
        <mesh key={x} position={[x, SHOULDER_Y, 0]}>
          <sphereGeometry args={[0.05, 20, 16]} />
          <Ghost color={color} opacity={0.3} />
        </mesh>
      ))}
    </>
  );
}

function Controls({ moveTo }: { moveTo: { current: (v: View) => void } }) {
  const { camera, gl, size } = useThree();
  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const widen = Math.max(1, (MIN_ASPECT * size.height) / size.width);
    camera.fov = (Math.atan(Math.tan((FOV * Math.PI) / 360) * widen) * 360) / Math.PI;
    camera.updateProjectionMatrix();
  }, [camera, size]);
  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.target.set(...TARGET);
    // ホイールと縦のスワイプは、ページのスクロールに残す
    c.enableZoom = false;
    c.enablePan = false;
    gl.domElement.style.touchAction = 'pan-y';
    moveTo.current = (v) => {
      camera.position.set(...(VIEWS[v].at as Point));
      c.update();
    };
    moveTo.current('back');
    return () => c.dispose();
  }, [camera, gl, moveTo]);
  return null;
}

function Legend({ body }: { body: string }) {
  const item = (mark: ReactNode, text: string) => (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
      {mark}
      <Typography variant="body2">{text}</Typography>
    </Stack>
  );
  const line = (color: string, style: string) => <Box aria-hidden sx={{ width: 28, borderTop: `3px ${style} ${color}` }} />;
  const box = (color: string, opacity: number) => <Box aria-hidden sx={{ width: 14, height: 14, borderRadius: 0.5, bgcolor: color, opacity }} />;
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', columnGap: 3, rowGap: 1 }}>
      {item(line('var(--ml-blue)', 'solid'), '横の動き（左右の位置に使う）')}
      {item(line('var(--ml-muted)', 'dashed'), '上下と前後の動き（左右の位置には使わない）')}
      {item(box('var(--ml-device)', 1), 'Joy-Conの向き（測った値）')}
      {item(box(body, 0.6), '体と腕、手の位置（計算した値）')}
    </Stack>
  );
}

/** 腕の動きを、肩とひじを支点にした弧で見せる */
export default function ArmView3D({ getAngles, side }: { getAngles: () => ArmAngles; side: Side }) {
  const sc = useSceneColors();
  const moveTo = useRef<(v: View) => void>(() => {});
  const shoulder = useMemo<Point>(() => [side === 'left' ? -SHOULDER_X : SHOULDER_X, SHOULDER_Y, 0], [side]);
  return (
    <Stack sx={{ gap: 1.5 }}>
      <Stack direction="row" role="group" aria-label="見る向き" sx={{ gap: 1, flexWrap: 'wrap' }}>
        {(Object.keys(VIEWS) as View[]).map((v) => (
          <Button key={v} variant="outlined" size="small" sx={{ minHeight: 44 }} onClick={() => moveTo.current(v)}>
            {VIEWS[v].label}
          </Button>
        ))}
      </Stack>
      <Box
        role="img"
        aria-label="上半身と腕の模型。手が動いた弧を、横の動きと上下・前後の動きに分けて描いています"
        sx={{ height: 420, borderRadius: 1, overflow: 'hidden', bgcolor: 'var(--ml-inset)', border: 1, borderColor: 'divider', cursor: 'grab' }}
      >
        <Canvas camera={{ position: VIEWS.back.at as Point, fov: FOV }} dpr={[1, 2]}>
          <ambientLight intensity={1} />
          <directionalLight position={[2, 4, 3]} intensity={1.4} />
          <Torso />
          <group position={shoulder}>
            <Arm key={side} getAngles={getAngles} side={side} />
          </group>
          <gridHelper key={sc.mode} args={[2.4, 12, sc.gridMain, sc.gridSub]} position={[0, -0.12, 0]} />
          <Controls moveTo={moveTo} />
        </Canvas>
      </Box>
      <Legend body={bodyColor(sc.mode)} />
    </Stack>
  );
}
