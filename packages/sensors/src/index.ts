/**
 * @motion-lab/sensors
 * 外部入力（Joy-Con・スマホ・カメラ・Gamepad・キーボード）を、同じ MotionFrame にそろえるモジュール。
 */
export { VERSION } from './version';
export * from './core/types';
export { MotionHub, createMotionHub, type MotionHubOptions } from './core/hub';
export { SwingDetector, SWING_FULL_RAD_S, SWING_FULL_POINTER } from './core/swing';
export { LateralAim, DEFAULT_LATERAL_AIM_OPTIONS, trackLateralAim, TILT_RADIUS_CM, YAW_RADIUS_CM, type LateralAimOptions, type LateralAimFrame } from './core/lateralAim';
export { ReportClock, PositionSmoother, DEFAULT_POSITION_SMOOTHER_OPTIONS, type PositionSmootherOptions } from './core/smoothing';
export { parseImuRecording, type ImuRecording, type ImuSampleRow } from './core/imuRecording';
export { tiltFromOrientation, quatFromDeviceOrientation, quatFromXYZW } from './core/orientation';
export * from './core/math';
export {
  MadgwickFilter,
  GyroBiasEstimator,
  LowPass,
  LowPass2,
  radialDeadzone,
  responseCurve,
  tiltFromGravity,
  type GyroBiasResult,
  type GyroBiasAutoOptions,
  type GyroBiasAutoResult,
} from './core/filters';
export { ReportRateMeter, StillAccelMeter, type ReportRateWindow, type StillAccelStats } from './core/diagnostics';
export { RingBuffer } from './core/RingBuffer';

export { keyboardPlugin, type KeyboardOptions } from './plugins/keyboard';
export { gamepadProvider } from './plugins/gamepad';
export { deviceMotionPlugin } from './plugins/deviceMotion';
export { phoneSensors, phoneTiltScreen, screenAngle, type PermissionState } from './plugins/deviceMotionStore';
export { joyconProvider, type JoyConProviderOptions } from './plugins/joycon';
export {
  remotePhonePlugin,
  createRemoteController,
  broadcastChannelTransport,
  peerJsHostTransport,
  peerJsClientTransport,
  newPairCode,
  DEFAULT_REMOTE_ID_PREFIX,
  type RemotePhonePlugin,
  type RemotePhoneOptions,
  type RemoteTransport,
  type RemoteMessage,
  type RemoteController,
  type PeerCtor,
} from './plugins/remotePhone';
export {
  cameraPlugin,
  poseToReading,
  wristRelative,
  syntheticPose,
  POSE,
  DEFAULT_POSE_MAP,
  type CameraPlugin,
  type CameraPluginOptions,
  type PoseLandmark,
  type PoseMapOptions,
} from './plugins/camera';

// Joy-Con の低レベル部品（プロトコル・デバイス・仮想デバイス）
export * as joycon from './joycon/index';
export { joyConHub, JoyConHub, detectHidSupport } from './joycon/hub';
export { fitAxisMap, saveAxisMap, loadAxisMap, type AxisFitResult } from './joycon/axisStore';

import { createMotionHub, type MotionHubOptions } from './core/hub';
import { keyboardPlugin } from './plugins/keyboard';
import { gamepadProvider } from './plugins/gamepad';
import { deviceMotionPlugin } from './plugins/deviceMotion';
import { joyconProvider } from './plugins/joycon';

/**
 * よく使う組み合わせを登録済みのハブを作る（Joy-Con / Gamepad / この端末のセンサー / キーボード）。
 * カメラとスマホリモコンは、使うときに hub.use(cameraPlugin()) などで足す。
 */
export function createDefaultHub(opts?: MotionHubOptions) {
  const hub = createMotionHub(opts);
  const joy = joyconProvider();
  hub.use(joy);
  hub.use(gamepadProvider());
  hub.use(deviceMotionPlugin());
  hub.use(keyboardPlugin());
  return { hub, joycon: joy };
}
