import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Box } from '@mui/material';
import type { Quat } from '@motion-lab/sensors';
import { useSceneColors } from '../lib/store/sceneColors';

type Shape = 'joycon' | 'phone' | 'cube';

function Model({ getQuat, shape, color }: { getQuat: () => Quat | null; shape: Shape; color: string }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const q = getQuat();
    if (q && ref.current) ref.current.quaternion.set(q[1], q[2], q[3], q[0]);
  });
  // センサー座標: x右 / y前（上端） / z上（ボタン面）
  const dims: [number, number, number] =
    shape === 'joycon' ? [0.75, 2.2, 0.55] : shape === 'phone' ? [1.2, 2.4, 0.16] : [1.4, 1.4, 1.4];
  return (
    <group ref={ref}>
      <mesh>
        <boxGeometry args={dims} />
        <meshStandardMaterial color={color} roughness={0.45} metalness={0.05} />
      </mesh>
      {shape === 'joycon' && (
        <>
          {/* スティック（上側） */}
          <mesh position={[0, 0.55, dims[2] / 2 + 0.08]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.2, 0.22, 0.16, 24]} />
            <meshStandardMaterial color="#1F2937" />
          </mesh>
          {/* ボタン4つ（下側） */}
          {[
            [0, -0.25],
            [0, -0.65],
            [-0.2, -0.45],
            [0.2, -0.45],
          ].map(([x, y], i) => (
            <mesh key={i} position={[x, y, dims[2] / 2 + 0.03]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.08, 0.08, 0.06, 16]} />
              <meshStandardMaterial color="#111827" />
            </mesh>
          ))}
          {/* 上端の印（前方向） */}
          <mesh position={[0, dims[1] / 2 - 0.05, dims[2] / 2 + 0.01]}>
            <boxGeometry args={[0.5, 0.08, 0.02]} />
            <meshStandardMaterial color="#FDE68A" emissive="#FDE68A" emissiveIntensity={0.5} />
          </mesh>
        </>
      )}
      {shape === 'phone' && (
        <mesh position={[0, 0, dims[2] / 2 + 0.001]}>
          <planeGeometry args={[dims[0] - 0.12, dims[1] - 0.2]} />
          <meshStandardMaterial color="#0EA5E9" emissive="#0369A1" emissiveIntensity={0.6} />
        </mesh>
      )}
      <axesHelper args={[1.6]} />
    </group>
  );
}

/**
 * 姿勢（センサー座標→地球座標、z上）を3Dで表示する。
 * three.jsはy上なので、親で x軸まわりに -90° 回して合わせる。
 */
export default function Orientation3D({ getQuat, shape = 'joycon', color = 'var(--ml-blue)', height = 300 }: { getQuat: () => Quat | null; shape?: Shape; color?: string; height?: number }) {
  const sc = useSceneColors();
  return (
    <Box sx={{ height, borderRadius: 1, overflow: 'hidden', bgcolor: 'var(--ml-inset)', border: 1, borderColor: 'divider' }}>
      <Canvas camera={{ position: [0, 3.2, 4.2], fov: 45 }} dpr={[1, 2]}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 5, 4]} intensity={1.4} />
        <group rotation={[-Math.PI / 2, 0, 0]}>
          <Model getQuat={getQuat} shape={shape} color={sc.resolve(color)} />
        </group>
        <gridHelper key={sc.mode} args={[8, 16, sc.gridMain, sc.gridSub]} position={[0, -1.3, 0]} />
      </Canvas>
    </Box>
  );
}
