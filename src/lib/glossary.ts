/**
 * 「用語と基礎」のページに載せる用語。
 * 値や仕組みは、このリポジトリのコード（packages/sensors）に合わせて書く。コードを変えたら、ここも見直す。
 */

export type GlossaryCategoryId = 'sensor' | 'value' | 'axis' | 'pose' | 'error' | 'joycon' | 'browser' | 'input';

export interface GlossaryCategory {
  id: GlossaryCategoryId;
  label: string;
  summary: string;
}

export interface GlossaryTerm {
  id: string;
  term: string;
  /** 英語の名前や別の呼び方 */
  aka?: string;
  category: GlossaryCategoryId;
  summary: string;
  /** Motion Labでの扱い。コードの値や、画面での見え方 */
  detail?: string;
  /** 確かめられる画面 */
  see?: { route: string; label: string };
  related?: string[];
}

/** 画面のルートと名前。App.tsxのメニューと合わせる */
export const SCREENS = {
  connect: { route: '/joycon/1', label: '1. 接続' },
  raw: { route: '/joycon/2', label: '2. 生レポート' },
  subcommand: { route: '/joycon/3', label: '3. サブコマンド' },
  decode: { route: '/joycon/4', label: '4. デコード' },
  imu: { route: '/joycon/5', label: '5. IMU・姿勢' },
  input: { route: '/input', label: '6. 統合入力' },
  maze: { route: '/maze', label: '7. Tilt Maze' },
  sensor: { route: '/sensor', label: 'Sensor Lab（この端末）' },
  remote: { route: '/remote', label: 'スマホリモコン' },
  camera: { route: '/camera', label: 'Camera Lab' },
  gamepad: { route: '/gamepad', label: 'Controller Lab（Gamepad）' },
  connectGuide: { route: '/connect', label: 'コントローラーのつなぎ方' },
} as const;

export const GLOSSARY_CATEGORIES: GlossaryCategory[] = [
  { id: 'sensor', label: 'センサーのしくみ', summary: '何を測っているのか。Joy-Conやスマホに入っている部品の種類です。' },
  { id: 'value', label: '値と単位', summary: 'センサーから届く数字が、何を表しているか。' },
  { id: 'axis', label: '座標と向き', summary: '「どちらが上か」「どれだけ回ったか」を、数字でどう書くか。' },
  { id: 'pose', label: '姿勢の計算', summary: '回転と傾きの値から、いまの向き（姿勢）を出す方法。' },
  { id: 'error', label: '誤差と補正', summary: '値がずれる理由と、それを抑える方法。' },
  { id: 'joycon', label: 'Joy-Conの通信', summary: 'Joy-Conとパソコンの間で、どんなデータをやりとりしているか。' },
  { id: 'browser', label: 'ブラウザの仕組み', summary: 'ブラウザからセンサーやコントローラーを使うための機能。' },
  { id: 'input', label: '入力をゲームに使う', summary: 'センサーの値を、ゲームの操作として扱いやすくする工夫。' },
];

export const GLOSSARY: GlossaryTerm[] = [
  // センサーのしくみ
  {
    id: 'imu',
    term: 'IMU',
    aka: 'Inertial Measurement Unit、慣性計測装置',
    category: 'sensor',
    summary: '加速度センサーとジャイロ（回転のセンサー）を1つにまとめた部品です。物の動きと傾きを、外の目印を使わずに測ります。',
    detail:
      'Joy-Conには、3方向の加速度と3方向の回転の速さを測る「6軸」のIMUが入っています。地磁気センサーは入っていません。画面に出る「IMU付き」は、このIMUの値が報告に入っているという意味です。',
    see: SCREENS.imu,
    related: ['accelerometer', 'gyroscope', 'magnetometer', 'six-axis'],
  },
  {
    id: 'six-axis',
    term: '6軸・9軸',
    aka: '6-axis / 9-axis',
    category: 'sensor',
    summary: 'センサーが測る値の数です。加速度の3方向と回転の3方向で6軸、そこに地磁気の3方向を足すと9軸になります。',
    detail: '6軸では、水平方向の向き（ヨー）を正しく保てません。北の向きを知る手がかりが無いためです。Joy-Conは6軸です。',
    related: ['imu', 'magnetometer', 'yaw-drift'],
  },
  {
    id: 'accelerometer',
    term: '加速度センサー',
    aka: 'accelerometer',
    category: 'sensor',
    summary: '3方向それぞれに掛かる加速度を測ります。止まっているときは重力だけを測るので、どちらが下かが分かります。',
    detail:
      '止まっているときは、上向きに1Gの値が出ます（下に引かれる重力に、机や手が押し返している分を測るため）。振っている間は、動きによる加速度が混ざるので、下の向きは正確には分かりません。',
    see: SCREENS.decode,
    related: ['g-unit', 'gravity-vector', 'linear-accel', 'tilt-from-gravity'],
  },
  {
    id: 'gyroscope',
    term: 'ジャイロ',
    aka: 'gyroscope、角速度センサー',
    category: 'sensor',
    summary: '3つの軸それぞれのまわりを、どれだけの速さで回っているか（角速度）を測ります。向きそのものは測りません。',
    detail:
      '向きを知るには、回転の速さを時間で足し合わせ（積分し）ます。そのため、小さな誤差も時間とともに積み重なります。Joy-Conでは、強く振ると1秒に1,000度を超える値が出ます。',
    see: SCREENS.imu,
    related: ['deg-per-sec', 'integration', 'gyro-bias', 'drift'],
  },
  {
    id: 'magnetometer',
    term: '地磁気センサー',
    aka: 'magnetometer、電子コンパス',
    category: 'sensor',
    summary: '地球の磁場の向きを測ります。北がどちらかが分かるので、水平方向の向き（ヨー）のずれを直せます。',
    detail:
      'Joy-Conには入っていません。そのため、Motion LabのJoy-Conの姿勢では、ヨーが少しずつずれます。スマホには入っていることが多く、ブラウザのDeviceOrientationは、これを使って向きを出していることがあります。',
    related: ['yaw-drift', 'six-axis', 'device-motion'],
  },
  {
    id: 'sensor-fusion',
    term: 'センサーフュージョン',
    aka: 'sensor fusion',
    category: 'sensor',
    summary: '性質の違う複数のセンサーの値を組み合わせて、1つでは得られない確かな値を出すことです。',
    detail:
      'ジャイロは短い時間の動きに強く、長い時間ではずれていきます。加速度センサーは長い時間で見れば下の向きが分かりますが、振っている間は乱れます。この2つを組み合わせて姿勢を出すのが、Madgwickフィルターです。',
    related: ['madgwick', 'gyroscope', 'accelerometer'],
  },

  // 値と単位
  {
    id: 'g-unit',
    term: 'G（重力加速度）',
    aka: 'g、9.8 m/s²',
    category: 'value',
    summary: '加速度の単位です。1Gは、地球の重力による加速度（約9.8 m/s²）です。',
    detail:
      'Motion Labは、加速度をGで扱います。止まっているときの加速度の大きさ（|a|）が1.0前後なら、換算は合っています。「4. デコード」のページに|a|の測定値が出るので、Joy-Conを机に置いて、1.0に近いかを見てください。',
    see: SCREENS.decode,
    related: ['accelerometer', 'raw-value', 'calibration'],
  },
  {
    id: 'deg-per-sec',
    term: '度/秒・rad/s',
    aka: 'deg/s、dps、ラジアン毎秒',
    category: 'value',
    summary: '回転の速さ（角速度）の単位です。1秒間に何度回るかを表します。1 rad/sは約57.3度/秒です。',
    detail: '画面には度/秒で表示し、姿勢の計算（Madgwickフィルター）にはrad/sに直して渡しています。',
    see: SCREENS.imu,
    related: ['gyroscope', 'madgwick'],
  },
  {
    id: 'sample',
    term: 'サンプル',
    aka: 'sample',
    category: 'value',
    summary: 'センサーが1回測った値の組です。Joy-Conでは、加速度3つと回転3つの、6つの値で1サンプルです。',
    detail: 'Joy-Conは、1回の報告（0x30）に、5ミリ秒おきに測った3サンプルを載せて送ってきます。',
    related: ['sample-rate', 'report-0x30', 'dt'],
  },
  {
    id: 'sample-rate',
    term: 'サンプリング周波数',
    aka: 'sample rate、Hz',
    category: 'value',
    summary: '1秒間に何回測るか（または送るか）です。単位はHz（ヘルツ）です。',
    detail:
      'Joy-Conの報告（0x30）は約15ミリ秒おき、つまり約66 Hzで届きます。1回に3サンプル載っているので、センサーとしては約200サンプル/秒です。画面上部の「65 Hz」は、報告が届いている回数です。',
    see: SCREENS.raw,
    related: ['sample', 'report-0x30', 'report-jitter'],
  },
  {
    id: 'raw-value',
    term: '生値',
    aka: 'raw value',
    category: 'value',
    summary: 'センサーから届いたままの整数の値です。単位に直す前の値で、そのままでは何Gか、何度/秒かは分かりません。',
    detail:
      'Joy-Conの生値は、-32768〜32767の整数（16ビット）です。キャリブレーション値を使って、Gや度/秒に換算します。「4. デコード」のページで、生値と換算後の値を並べて見られます。',
    see: SCREENS.decode,
    related: ['calibration', 'g-unit', 'deg-per-sec'],
  },
  {
    id: 'calibration',
    term: 'キャリブレーション値',
    aka: 'calibration、較正値',
    category: 'value',
    summary: 'センサー1つ1つの個体差を打ち消すための値です。生値を単位に直すときに使います。',
    detail:
      'Joy-Conは、工場で測った値を本体のメモリー（SPIフラッシュ）に持っています。利用者がSwitch本体で測り直した値があれば、そちらを優先します。画面の「IMU補正: …」は、どちらの値を使っているかを示します。',
    see: SCREENS.decode,
    related: ['spi-flash', 'raw-value', 'gyro-bias'],
  },

  // 座標と向き
  {
    id: 'coordinate-axes',
    term: '座標軸（x・y・z）',
    aka: 'axes',
    category: 'axis',
    summary: '向きや動きを数字で書くための、3本の基準の方向です。',
    detail:
      'Motion Labの共通座標は、xが右、yが前（Joy-Conの上端の方向）、zが上（ボタンの面の方向）です。3D表示の赤・緑・青の線が、それぞれx・y・zです。',
    see: SCREENS.imu,
    related: ['right-handed', 'axis-map', 'common-frame'],
  },
  {
    id: 'right-handed',
    term: '右手系',
    aka: 'right-handed coordinate system',
    category: 'axis',
    summary: '右手の親指・人さし指・中指を直角に開いたとき、それぞれがx・y・zになる座標の決め方です。',
    detail:
      '回転の向きも右手で決めます。軸の向きに右手の親指を向けて握ったとき、ほかの指が曲がる向きがプラスの回転です。センサーの軸の向きや回転の向きが逆になっていると、姿勢の計算が合わなくなります。',
    related: ['coordinate-axes', 'axis-map'],
  },
  {
    id: 'common-frame',
    term: '共通座標',
    aka: 'common frame',
    category: 'axis',
    summary: 'Joy-Con(L)・Joy-Con(R)・スマホなど、センサーの付き方が違う機器を、同じ向きの決まりで扱うための座標です。',
    detail: 'センサーの軸は、機器ごとに付いている向きが違います。そこで、どの機器の値も「x右・y前・z上」に並べ替えてから使います。',
    related: ['axis-map', 'coordinate-axes'],
  },
  {
    id: 'axis-map',
    term: '向き合わせ',
    aka: 'axis mapping',
    category: 'axis',
    summary: 'センサーの軸を、共通座標の「右・前・上」に並べ替える設定です。',
    detail:
      'Joy-ConのセンサーはLとRで付いている向きが違い、個体によっても確かめが要ります。「自動で合わせる」では、平らに置いたときと奥を持ち上げたときの2つの姿勢を記録し、どのセンサーの軸がどちらを向いているかを決めます。加速度と回転の両方に、同じ並べ替えを当てます。',
    see: SCREENS.imu,
    related: ['common-frame', 'coordinate-axes', 'gravity-vector'],
  },
  {
    id: 'euler',
    term: 'ロール・ピッチ・ヨー',
    aka: 'Euler angles、オイラー角',
    category: 'axis',
    summary: '姿勢を、3つの軸まわりの回転の角度で表す書き方です。人が読みやすい代わりに、計算には向きません。',
    detail:
      'Motion Labでは、rollがx軸（右）まわり、pitchがy軸（前）まわり、yawがz軸（上）まわりの角度です。上端を持ち上げるとrollが、右側を持ち上げるとpitchが変わります。飛行機の用語とは軸の割り当てが違うので、ほかの資料と見比べるときは注意してください。',
    see: SCREENS.imu,
    related: ['gimbal-lock', 'quaternion', 'yaw-drift'],
  },
  {
    id: 'gimbal-lock',
    term: 'ジンバルロック',
    aka: 'gimbal lock',
    category: 'axis',
    summary: 'ロール・ピッチ・ヨーで表したとき、ある姿勢の近くで2つの角度が区別できなくなり、値が大きく跳ぶ現象です。',
    detail: '真上や真下を向いた姿勢の近くで起きます。角度の数字が急に180度変わっても、姿勢そのものが跳んだとは限りません。Motion Labの計算はクォータニオンで行っているので、計算の中では起きません。',
    related: ['euler', 'quaternion'],
  },
  {
    id: 'quaternion',
    term: 'クォータニオン',
    aka: 'quaternion、四元数',
    category: 'axis',
    summary: '姿勢を4つの数（w・x・y・z）で表す方法です。どの姿勢でも値が跳ばず、回転を重ねる計算が簡単です。',
    detail:
      'Madgwickフィルターの結果（filter.q）は、[w, x, y, z]の順のクォータニオンです。3D表示に使っているthree.jsは[x, y, z, w]の順で受け取るので、並べ替えて渡しています。',
    see: SCREENS.imu,
    related: ['euler', 'gimbal-lock', 'madgwick'],
  },
  {
    id: 'gravity-vector',
    term: '重力の向き',
    aka: 'gravity vector',
    category: 'axis',
    summary: '止まっているときの加速度の向きです。センサーから見て、どちらが上かを表します。',
    detail:
      '平らに置いたJoy-Conでは、共通座標で(0, 0, 1)に近い値になります。向き合わせの確認や、姿勢のリセットは、この向きを使っています。',
    see: SCREENS.decode,
    related: ['accelerometer', 'tilt-from-gravity', 'axis-map'],
  },

  // 姿勢の計算
  {
    id: 'attitude',
    term: '姿勢',
    aka: 'attitude、orientation',
    category: 'pose',
    summary: '物がどちらを向いているかです。位置（どこにあるか）とは別のものです。',
    detail: 'IMUだけでは、位置は正確には分かりません。加速度を2回積分すると位置になりますが、誤差がすぐに大きくなるためです。Motion Labが出しているのは姿勢です。',
    see: SCREENS.imu,
    related: ['quaternion', 'madgwick', 'integration'],
  },
  {
    id: 'integration',
    term: '積分',
    aka: 'integration',
    category: 'pose',
    summary: '速さを時間で足し合わせて、進んだ量を出すことです。回転の速さに時間幅を掛けて足していくと、回った角度になります。',
    detail:
      'ジャイロの値に、1サンプルの時間幅（5ミリ秒）を掛けて足していきます。時間幅を間違えると、回った角度も間違えます。issue #1のずれは、ここが原因でした。',
    related: ['gyroscope', 'dt', 'drift'],
  },
  {
    id: 'madgwick',
    term: 'Madgwickフィルター',
    aka: 'Madgwick filter',
    category: 'pose',
    summary: 'ジャイロで回転を足し合わせながら、加速度で分かる下の向きへ少しずつ引き戻して、姿勢を出す計算の方法です。',
    detail:
      'Motion Labでは、引き戻す強さ（beta）を0.08にしています。加速度の大きさが1Gから0.6以上外れているサンプル（振っている最中）では、引き戻しません。地磁気を使わない形なので、ヨーは引き戻されません。',
    see: SCREENS.imu,
    related: ['beta', 'sensor-fusion', 'yaw-drift', 'linear-accel'],
  },
  {
    id: 'beta',
    term: '補正の強さ（beta）',
    aka: 'filter gain',
    category: 'pose',
    summary: 'Madgwickフィルターで、加速度の示す下の向きへ、どれだけの速さで引き戻すかです。',
    detail:
      '大きくすると、ずれから早く戻りますが、振ったときに姿勢が揺れます。Motion Labの0.08では、1秒に約5度ずつ戻ります。大きくずれたあとは、戻るまでに時間がかかります。',
    related: ['madgwick', 'pose-reset'],
  },
  {
    id: 'tilt-from-gravity',
    term: '重力から傾きを出す',
    aka: 'tilt from gravity',
    category: 'pose',
    summary: '止まっているときの加速度だけから、前後と左右の傾きを出す方法です。ヨーは出せません。',
    detail: 'ジャイロを使わないのでずれが積み重なりませんが、振っている間は使えません。「姿勢をリセット」は、この方法でいまの傾きを決め、ヨーを0にします。',
    related: ['gravity-vector', 'pose-reset', 'neutral'],
  },
  {
    id: 'yaw-drift',
    term: 'ヨーのずれ',
    aka: 'yaw drift',
    category: 'pose',
    summary: '水平方向の向き（ヨー）が、時間とともに少しずつずれていくことです。',
    detail:
      '傾き（ロールとピッチ）は重力で引き戻せますが、ヨーは重力では分かりません。地磁気センサーの無いJoy-Conでは、ヨーのずれは避けられません。ずれたら「姿勢をリセット」を押します。',
    see: SCREENS.imu,
    related: ['magnetometer', 'drift', 'pose-reset'],
  },
  {
    id: 'pose-reset',
    term: '姿勢のリセット',
    aka: 'reset orientation',
    category: 'pose',
    summary: 'いまの加速度から姿勢を決め直すことです。積み重なったずれを、いったん0にします。',
    detail: '止まっているときに押してください。振っている最中に押すと、動きによる加速度が混ざるので、正しい傾きになりません。',
    see: SCREENS.imu,
    related: ['tilt-from-gravity', 'yaw-drift'],
  },

  // 誤差と補正
  {
    id: 'gyro-bias',
    term: 'ゼロ点',
    aka: 'gyro bias、オフセット',
    category: 'error',
    summary: '止まっているのに、ジャイロが出してしまう小さな値です。これを引いておかないと、止まっていても回っていると計算されます。',
    detail:
      'Motion Labは、止まっている間の値を平均して、ゼロ点にしています（最初は約600サンプル、約3秒）。測っている間に動くと値がばらつくので、そのときは採りません。そのあとも、止まっている間に約200サンプルずつ測り直します。',
    see: SCREENS.imu,
    related: ['drift', 'noise', 'calibration'],
  },
  {
    id: 'drift',
    term: 'ドリフト',
    aka: 'drift',
    category: 'error',
    summary: '小さな誤差が積み重なって、計算した値が実際から少しずつ離れていくことです。',
    detail: 'ジャイロのゼロ点が少しでも残っていると、積分するたびに同じ向きの誤差が足されます。1度/秒のずれが残ると、1分で60度ずれます。',
    related: ['gyro-bias', 'integration', 'yaw-drift'],
  },
  {
    id: 'noise',
    term: 'ノイズ',
    aka: 'noise',
    category: 'error',
    summary: '止まっていても、値が細かく上下にばらつくことです。',
    detail:
      'ばらつきがプラスとマイナスに同じくらい出るなら、積分しても大きなずれにはなりにくいです。ただし、1つの軸だけ極端にばらつく場合は、その軸の向きの計算が乱れます。止まっているときの値の揺れは、「5. IMU・姿勢」のグラフで見られます。',
    see: SCREENS.imu,
    related: ['low-pass', 'gyro-bias'],
  },
  {
    id: 'low-pass',
    term: 'ローパスフィルター',
    aka: 'low-pass filter、平滑化',
    category: 'error',
    summary: '細かく速い揺れを抑え、ゆっくりした変化だけを通す処理です。',
    detail: '揺れは減りますが、そのぶん反応が遅れます。Motion Labでは、統合入力の傾きに、指数移動平均という簡単な形を使っています（「平滑化」の設定）。',
    see: SCREENS.input,
    related: ['noise', 'deadzone'],
  },
  {
    id: 'dt',
    term: '時間幅（dt）',
    aka: 'delta time',
    category: 'error',
    summary: '1つのサンプルから次のサンプルまでの時間です。回転の速さに掛けて、回った角度を出すのに使います。',
    detail:
      'Joy-Conでは5ミリ秒です。以前は、報告が届いた間隔から求めていましたが、報告はまとまって届くことがあるため、間違った時間幅になっていました（issue #1）。今は5ミリ秒に固定しています。',
    related: ['integration', 'report-jitter', 'timer-byte'],
  },
  {
    id: 'report-jitter',
    term: '報告の遅れとまとまり',
    aka: 'jitter、burst',
    category: 'error',
    summary: '報告が一定の間隔で届かず、遅れたり、何回分かがまとめて届いたりすることです。',
    detail:
      'Bluetoothやブラウザの処理の都合で起きます。画面の処理が重いと起きやすくなります。届いた時刻から時間幅を求めると、ここで誤差が出ます。',
    see: SCREENS.raw,
    related: ['dt', 'dropped-report', 'sample-rate'],
  },
  {
    id: 'dropped-report',
    term: '報告の抜け',
    aka: 'dropped report',
    category: 'error',
    summary: '送られたはずの報告が、届かずに失われることです。',
    detail:
      '時間幅を固定していると、抜けた間に回った分を数えられません。報告に入っているタイマーの値を使えば、抜けた時間も分かります。この直しはissue #5で扱います。',
    related: ['timer-byte', 'dt', 'report-jitter'],
  },
  {
    id: 'linear-accel',
    term: '動きによる加速度',
    aka: 'linear acceleration',
    category: 'error',
    summary: '振ったり、急に止めたりしたときに、重力とは別に掛かる加速度です。',
    detail: '加速度センサーは、重力とこの加速度を区別できません。そのため、振っている間は下の向きが分かりません。Madgwickフィルターは、加速度の大きさが1Gから大きく外れているときは、補正に使いません。',
    related: ['accelerometer', 'madgwick', 'swing'],
  },

  // Joy-Conの通信
  {
    id: 'hid',
    term: 'HID',
    aka: 'Human Interface Device',
    category: 'joycon',
    summary: 'キーボードやマウス、ゲームのコントローラーなどが、パソコンとやりとりするための決まりです。',
    detail: 'Joy-Conは、BluetoothのHIDとしてパソコンにつながります。データは「レポート」という決まった形のかたまりでやりとりします。',
    see: SCREENS.connect,
    related: ['input-report', 'webhid'],
  },
  {
    id: 'input-report',
    term: '入力レポート',
    aka: 'input report',
    category: 'joycon',
    summary: 'コントローラーからパソコンへ送られてくるデータのかたまりです。先頭の1バイト（レポートID）で、種類が分かります。',
    detail: 'Joy-Conが送ってくるのは、主に0x3F（簡易）、0x21（サブコマンドへの返事）、0x30（標準フル）の3種類です。届いたままの形を「2. 生レポート」で見られます。',
    see: SCREENS.raw,
    related: ['report-0x3f', 'report-0x21', 'report-0x30', 'output-report'],
  },
  {
    id: 'output-report',
    term: '出力レポート',
    aka: 'output report',
    category: 'joycon',
    summary: 'パソコンからコントローラーへ送るデータのかたまりです。',
    detail: 'Motion Labは、0x01（振動のデータとサブコマンド）を送って、Joy-Conの設定を変えます。',
    see: SCREENS.subcommand,
    related: ['subcommand', 'rumble'],
  },
  {
    id: 'report-0x3f',
    term: '0x3F（簡易HID）',
    aka: 'simple HID report',
    category: 'joycon',
    summary: 'つないだ直後にJoy-Conが送ってくる、簡単な形の報告です。ボタンとスティックの向きだけで、IMUの値は入っていません。',
    detail: 'ボタンを押したときなど、変化があったときにだけ届きます。IMUを使うには、フルモードに切り替える必要があります。',
    see: SCREENS.raw,
    related: ['input-report', 'input-mode'],
  },
  {
    id: 'report-0x21',
    term: '0x21（サブコマンドの返事）',
    aka: 'subcommand reply',
    category: 'joycon',
    summary: 'サブコマンドを送ったときに、Joy-Conが返してくる報告です。成功したか、読み出した値などが入っています。',
    see: SCREENS.subcommand,
    related: ['subcommand', 'input-report'],
  },
  {
    id: 'report-0x30',
    term: '0x30（標準フル）',
    aka: 'standard full report',
    category: 'joycon',
    summary: 'ボタン・スティック・電池に加えて、IMUの3サンプルが入った報告です。約15ミリ秒おきに届き続けます。',
    detail: '先頭にはタイマーの値も入っています。画面上部の「0x30 標準フル（IMU付き）」は、この報告が届いていることを表します。',
    see: SCREENS.decode,
    related: ['input-mode', 'sample', 'timer-byte', 'sample-rate'],
  },
  {
    id: 'subcommand',
    term: 'サブコマンド',
    aka: 'subcommand',
    category: 'joycon',
    summary: 'Joy-Conに設定の変更や情報の読み出しを頼む命令です。',
    detail:
      'Motion Labが使う主なものは、0x03（報告の形式を切り替える）、0x40（IMUを有効にする）、0x10（メモリーを読む）、0x30（ランプを点ける）、0x48（振動を有効にする）です。どれを送って何が返ってきたかを、「3. サブコマンド」で見られます。',
    see: SCREENS.subcommand,
    related: ['report-0x21', 'output-report', 'input-mode', 'enable-imu'],
  },
  {
    id: 'input-mode',
    term: 'フルモード',
    aka: 'input report mode 0x30',
    category: 'joycon',
    summary: 'Joy-Conが0x30の報告を送り続けるように切り替えた状態です。サブコマンド0x03で切り替えます。',
    detail: 'Joy-Conは、つないだ直後は0x3Fを送ります。IMUの値を受け取るには、まずフルモードにしてから、IMUを有効にします。この順でないと、IMUの値が0のまま届くことがあります。',
    see: SCREENS.subcommand,
    related: ['report-0x30', 'report-0x3f', 'enable-imu'],
  },
  {
    id: 'enable-imu',
    term: 'IMUの有効化',
    aka: 'enable IMU',
    category: 'joycon',
    summary: 'サブコマンド0x40で、Joy-ConのIMUを動かし始めることです。',
    detail:
      '有効になっていないと、0x30の報告は届いても、IMUの値はすべて0になります。Motion Labは、値が0のまま続いたら、自動で有効にし直します。「4. デコード」に「傾きのセンサーの値が0のままです」と出るのは、この状態です。',
    see: SCREENS.decode,
    related: ['input-mode', 'subcommand'],
  },
  {
    id: 'spi-flash',
    term: 'SPIフラッシュ',
    aka: 'SPI flash',
    category: 'joycon',
    summary: 'Joy-Conの中にある、電源を切っても消えないメモリーです。シリアル番号、本体の色、キャリブレーション値などが入っています。',
    detail: '工場で測ったIMUのキャリブレーション値は0x6020から、利用者が測り直した値は0x8026から読みます。サブコマンド0x10で読み出します。',
    see: SCREENS.subcommand,
    related: ['calibration', 'subcommand'],
  },
  {
    id: 'timer-byte',
    term: 'タイマーの値',
    aka: 'timer byte',
    category: 'joycon',
    summary: '報告の先頭にある、報告ごとに増えていく1バイトの値です。255の次は0に戻ります。',
    detail: '前の報告との差から、本当に経った時間や、抜けた報告があったかが分かります。この値を時間幅の計算に使う直しを、issue #5で扱います。',
    see: SCREENS.raw,
    related: ['dt', 'dropped-report', 'report-0x30'],
  },
  {
    id: 'rumble',
    term: '振動データ',
    aka: 'HD rumble',
    category: 'joycon',
    summary: 'Joy-Conを震わせるためのデータです。周波数と強さを指定します。',
    detail: 'サブコマンドを送るときにも、振動の欄を埋める必要があります。Motion Labは、震えない値を入れて送っています。',
    related: ['output-report', 'subcommand'],
  },
  {
    id: 'pairing',
    term: 'ペアリング',
    aka: 'Bluetooth pairing',
    category: 'joycon',
    summary: 'Bluetoothの機器同士を、初めてつなぐときの登録です。',
    detail: 'Joy-Conは、レールの側にある小さなシンクボタンを長押しすると、ペアリングを待つ状態になります（緑のランプが左右に流れます）。',
    see: SCREENS.connectGuide,
    related: ['hid', 'webhid'],
  },

  // ブラウザの仕組み
  {
    id: 'webhid',
    term: 'WebHID',
    aka: 'WebHID API',
    category: 'browser',
    summary: 'ブラウザから、HIDの機器と直接レポートをやりとりするための機能です。ChromeやEdgeなどで使えます。',
    detail:
      '初めてつなぐときは、ボタンを押してから、ブラウザが出す一覧で機器を選ぶ必要があります。一度許可した機器は、次からはページを開くだけでつながります。Motion LabがJoy-ConのIMUを読めるのは、この機能のおかげです。',
    see: SCREENS.connect,
    related: ['hid', 'gamepad-api', 'secure-context'],
  },
  {
    id: 'gamepad-api',
    term: 'Gamepad API',
    aka: 'Gamepad API',
    category: 'browser',
    summary: 'ブラウザから、ゲームのコントローラーのボタンとスティックを読むための機能です。',
    detail: 'たいていのコントローラーで、設定なしに使えます。ただし、IMU（傾きや回転）の値は読めません。Joy-ConのIMUを使うには、WebHIDが必要です。',
    see: SCREENS.gamepad,
    related: ['webhid'],
  },
  {
    id: 'device-motion',
    term: 'DeviceMotion・DeviceOrientation',
    aka: 'DeviceMotionEvent / DeviceOrientationEvent',
    category: 'browser',
    summary: 'ブラウザから、スマホやタブレットに入っているセンサーの値を読むための機能です。',
    detail:
      'DeviceMotionは加速度と回転の速さを、DeviceOrientationは端末が計算した向き（alpha・beta・gamma）を返します。iPhoneでは、ボタンを押したときに許可を求める必要があります。HTTPSのページでしか使えません。',
    see: SCREENS.sensor,
    related: ['secure-context', 'magnetometer', 'remote-phone'],
  },
  {
    id: 'secure-context',
    term: 'HTTPSが必要な機能',
    aka: 'secure context',
    category: 'browser',
    summary: 'センサーやカメラなど、利用者の情報に関わる機能は、HTTPSのページ（またはlocalhost）でしか使えません。',
    detail: 'スマホで手元のMotion Labを開くときは、httpではなくhttpsで開く必要があります。`pnpm dev:https`で、HTTPSの開発サーバーを立てられます。',
    related: ['device-motion', 'webhid', 'camera-pose'],
  },
  {
    id: 'camera-pose',
    term: 'MediaPipe Pose Landmarker',
    aka: '骨格の推定',
    category: 'browser',
    summary: 'カメラの映像から、肩・ひじ・手首などの位置を推定する部品です。',
    detail: 'Motion Labは、肩と手首の位置から、手の位置・傾き・振りを出しています。映像は端末の中だけで処理し、外へ送りません。',
    see: SCREENS.camera,
    related: ['swing', 'neutral'],
  },
  {
    id: 'remote-phone',
    term: 'スマホリモコン',
    aka: 'WebRTC、PeerJS',
    category: 'browser',
    summary: 'スマホのセンサーの値を、ネットワーク越しにパソコンのゲームへ送る仕組みです。',
    detail: 'WebRTCを使う部品（PeerJS）でつなぎます。パソコンの画面に出る接続コード（またはそのコードの入ったURL）をスマホで開いて、相手を決めます。',
    see: SCREENS.remote,
    related: ['device-motion', 'sensor-plugin'],
  },

  // 入力をゲームに使う
  {
    id: 'sensor-plugin',
    term: '統合入力',
    aka: 'sensor plugin、入力の差し込み口',
    category: 'input',
    summary: 'Joy-Con・スマホ・カメラ・キーボードなど、種類の違う入力を、同じ形（傾き・振り・ボタンなど）にそろえて渡す仕組みです。',
    detail: 'ゲームの側は、どの機器から来た入力かを気にせずに使えます。どの機器を使うかは、優先順位とつながっているかで決まります。',
    see: SCREENS.input,
    related: ['neutral', 'deadzone', 'swing'],
  },
  {
    id: 'neutral',
    term: '構え（基準の姿勢）',
    aka: 'neutral',
    category: 'input',
    summary: '「傾いていない」とみなす姿勢です。人によって持ち方が違うので、構えた姿勢を基準として記録します。',
    detail: '傾きは、この基準の姿勢からどれだけ傾いたかで出します。Tilt Mazeの「水平にし直す」は、この基準を記録し直す操作です。',
    see: SCREENS.maze,
    related: ['tilt-from-gravity', 'deadzone'],
  },
  {
    id: 'deadzone',
    term: 'デッドゾーン',
    aka: 'deadzone',
    category: 'input',
    summary: '中心付近の小さな傾きを、0として扱う範囲です。手の小さな震えで、ゲームの中の物が動かないようにします。',
    see: SCREENS.input,
    related: ['response-curve', 'noise', 'neutral'],
  },
  {
    id: 'response-curve',
    term: '感度カーブ',
    aka: 'response curve',
    category: 'input',
    summary: '傾きの大きさと、ゲームの中での動きの大きさの関係を変える設定です。',
    detail: '中心付近を鈍く、端を鋭くすると、細かい操作と大きな操作を両立しやすくなります。',
    see: SCREENS.input,
    related: ['deadzone'],
  },
  {
    id: 'swing',
    term: '振りの検出',
    aka: 'swing detection',
    category: 'input',
    summary: '回転の速さが一定を超えたときに、「振った」と判断することです。',
    detail: '手首を強く振ると、1秒に15〜25ラジアン（約900〜1,400度）ほどになります。続けて何度も当たりにしないよう、一度当たったら、少し休んでから次を探します。',
    see: SCREENS.input,
    related: ['gyroscope', 'linear-accel'],
  },
];

/** 全体の流れ。センサーから画面までを、Joy-Con Labの画面に対応させる */
export const PIPELINE: Array<{ title: string; body: string; screen: { route: string; label: string }; terms: string[] }> = [
  { title: 'つなぐ', body: 'Bluetoothでペアリングし、WebHIDでブラウザから開きます。', screen: SCREENS.connect, terms: ['pairing', 'webhid', 'hid'] },
  { title: '報告を受け取る', body: 'Joy-Conが送ってくるデータのかたまりを、届いたまま見ます。', screen: SCREENS.raw, terms: ['input-report', 'report-0x3f', 'sample-rate'] },
  { title: '設定を送る', body: 'フルモードに切り替え、IMUを有効にし、キャリブレーション値を読みます。', screen: SCREENS.subcommand, terms: ['subcommand', 'input-mode', 'enable-imu'] },
  { title: '単位に直す', body: '生値をGと度/秒に換算し、共通座標の向きに並べ替えます。', screen: SCREENS.decode, terms: ['raw-value', 'calibration', 'axis-map'] },
  { title: '姿勢を出す', body: 'ゼロ点を引き、回転と傾きを組み合わせて姿勢を計算します。', screen: SCREENS.imu, terms: ['gyro-bias', 'madgwick', 'quaternion'] },
  { title: '入力にそろえる', body: '構えからの傾きや振りを、どの機器でも同じ形にします。', screen: SCREENS.input, terms: ['sensor-plugin', 'neutral', 'deadzone'] },
  { title: 'ゲームで使う', body: '傾きでボールを転がし、実際の操作感を確かめます。', screen: SCREENS.maze, terms: ['neutral', 'response-curve'] },
];

/** 検索欄の文字列に当てはまるか。用語名・別名・説明のどれかに含まれれば当てはまる */
export function matchesQuery(t: GlossaryTerm, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [t.term, t.aka ?? '', t.summary, t.detail ?? ''].some((s) => s.toLowerCase().includes(q));
}
