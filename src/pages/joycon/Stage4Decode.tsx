import { Alert, Box, Button, Grid, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import DeviceBar, { useSelectedDevice } from '../../components/DeviceBar';
import DualImuCheck from '../../components/DualImuCheck';
import { Bar, KV, PageHeader, Section, StageNav } from '../../components/common';
import { ButtonGrid, StickView } from '../../components/viz';
import { DEFAULT_IMU_CAL, DEFAULT_STICK_CAL, type StickCalibration } from '@motion-lab/sensors/joycon';
import { useTicker } from '../../lib/store/hooks';
import { AXIS_COLORS, mono } from '../../theme';

function CalRow({ name, c }: { name: string; c: StickCalibration | null }) {
  const v = c ?? DEFAULT_STICK_CAL;
  return (
    <TableRow>
      <TableCell>
        {name}
        {!c && (
          <Typography component="span" variant="caption" color="warning.main" sx={{ ml: 0.5 }}>
            既定値
          </Typography>
        )}
      </TableCell>
      <TableCell align="right" sx={{ fontFamily: mono }}>
        {v.xCenter} / {v.yCenter}
      </TableCell>
      <TableCell align="right" sx={{ fontFamily: mono }}>
        +{v.xMax} −{v.xMin}
      </TableCell>
      <TableCell align="right" sx={{ fontFamily: mono }}>
        +{v.yMax} −{v.yMin}
      </TableCell>
    </TableRow>
  );
}

export default function Stage4Decode() {
  const device = useSelectedDevice();
  useTicker(30);
  const st = device?.latestStandard;
  const sticks = device?.sticks();
  const mode = device?.latest?.reportId;
  const imuRaw = device?.latest?.type === 'full' ? device.latest.imu : null;
  const conv = device?.imuLatest;
  const still = device?.stillAccel.stats ?? { samples: 0, magnitude: 0, gravityRejectedRatio: 0 };
  const rate = device?.reportRate.latest ?? null;
  const imuCal = device?.imuCal ?? DEFAULT_IMU_CAL;
  const only = device?.kind === 'joycon-left' ? (['L', 'shared'] as const) : device?.kind === 'joycon-right' ? (['R', 'shared'] as const) : undefined;

  return (
    <>
      <PageHeader
        stage="Stage 4 / Joy-Con Lab"
        title="ボタン・スティック・IMUのデコード"
        goal="標準レポートのバイト列を意味のある値に直します。スティックはSPIから読んだ補正値で -1..1 に、IMUは G と deg/s に変換します。表示と実物の動きが一致するかを確かめます。"
      />
      <DeviceBar device={device} />
      {device && <DualImuCheck />}
      {device && mode !== 0x30 && (
        <Alert severity="warning" sx={{ mb: 3 }} action={<Button href="#/joycon/3" color="inherit" size="small">Stage 3へ</Button>}>
          今のレポートは {mode === undefined ? '（未受信）' : `0x${mode.toString(16)}`} です。IMUと連続した値を見るには、Stage 3 の初期化を実行して 0x30 に切り替えてください。
        </Alert>
      )}
      {device && device.stickCal.source === 'none' && (
        <Alert severity="info" sx={{ mb: 3 }}>
          補正値をまだ読んでいません。スティックは既定値（中心2048 / 幅1400）で計算しています。Stage 3 の初期化で読み出せます。
        </Alert>
      )}
      {device && (
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Section title="ボタン" subtitle={device.kind.startsWith('joycon') ? 'この機種にあるボタンのみ表示しています。' : undefined}>
              <ButtonGrid pressed={st?.buttons ?? {}} only={only ? [...only] : undefined} />
              {st && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5, fontFamily: mono }}>
                  byte[2..4] = {st.buttonBytes.map((b) => b.toString(2).padStart(8, '0')).join(' ')}
                </Typography>
              )}
              {device.lastSimple && mode === 0x3f && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1, fontFamily: mono }}>
                  0x3F 簡易: {device.lastSimple.buttonBytes.map((b) => b.toString(2).padStart(8, '0')).join(' ')} / hat {device.lastSimple.hat}
                </Typography>
              )}
            </Section>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Section title="状態">
              <KV
                rows={[
                  ['タイマー', st ? `${st.timer}` : '—'],
                  ['電池', st ? `${st.batteryLevel}/8${st.charging ? '（充電中）' : ''}` : '—'],
                  ['接続情報', st ? `0x${st.connectionInfo.toString(16)}（${((st.connectionInfo >> 1) & 3) === 3 ? 'Joy-Con' : 'Pro/グリップ'}）` : '—'],
                  ['スティック補正', device.stickCal.source],
                  ['IMU補正', device.imuCalSource],
                ]}
              />
            </Section>
          </Grid>

          <Grid size={{ xs: 12, md: 7 }}>
            <Section title="スティック" subtitle="生値は12bit（0〜4095）。補正後は中心0・端±1になるはずです。">
              <Stack direction="row" sx={{ gap: 4, justifyContent: 'center', flexWrap: 'wrap' }}>
                {device.hasLeftStick && (
                  <StickView label="左スティック" value={sticks?.left ?? { x: 0, y: 0 }} raw={st ? `raw ${st.leftStick.x}, ${st.leftStick.y}` : undefined} />
                )}
                {device.hasRightStick && (
                  <StickView label="右スティック" value={sticks?.right ?? { x: 0, y: 0 }} raw={st ? `raw ${st.rightStick.x}, ${st.rightStick.y}` : undefined} />
                )}
              </Stack>
            </Section>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Section title="スティックの補正値">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell />
                    <TableCell align="right">中心 x/y</TableCell>
                    <TableCell align="right">x幅</TableCell>
                    <TableCell align="right">y幅</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  <CalRow name="L" c={device.stickCal.L} />
                  <CalRow name="R" c={device.stickCal.R} />
                </TableBody>
              </Table>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                9バイトに12bit値が6つ詰まっています。左右で並び順（中心と幅の順番）が違う点に注意。
              </Typography>
            </Section>
          </Grid>

          <Grid size={12}>
            <Section title="IMU（1レポートに3サンプル）" subtitle={`変換: 加速度 = (生値 − 原点) × 4 / (感度 − 原点) [G]、角速度 = (生値 − 原点) × 936 / (感度 − 原点) [deg/s]`}>
              {!imuRaw ? (
                <Typography variant="body2" color="text.secondary">
                  0x30 のレポートが届くと表示されます。
                </Typography>
              ) : (
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>サンプル</TableCell>
                          <TableCell align="right">加速度 x y z（生）</TableCell>
                          <TableCell align="right">ジャイロ x y z（生）</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {imuRaw.map((s, i) => (
                          <TableRow key={i}>
                            <TableCell>#{i + 1}</TableCell>
                            <TableCell align="right" sx={{ fontFamily: mono }}>
                              {s.accel.join(' ')}
                            </TableCell>
                            <TableCell align="right" sx={{ fontFamily: mono }}>
                              {s.gyro.join(' ')}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1, fontFamily: mono }}>
                      補正: 加速度 原点 {imuCal.accelOrigin.join(',')} 感度 {imuCal.accelSensitivity.join(',')}
                      <br />
                      ジャイロ 原点 {imuCal.gyroOrigin.join(',')} 感度 {imuCal.gyroSensitivity.join(',')}
                    </Typography>
                    <Box sx={{ mt: 2 }}>
                      <KV
                        rows={[
                          [
                            '止めたときの |a| の平均',
                            still.samples
                              ? `${still.magnitude.toFixed(3)} G（${still.samples} サンプル、1G からの外れ ${((still.magnitude - 1) * 100).toFixed(1)}%）`
                              : 'ゼロ点が入ってから、止めている間に測ります',
                          ],
                          ['重力で補正できなかった割合', still.samples ? `${(still.gravityRejectedRatio * 100).toFixed(0)}%` : '—'],
                          [
                            '報告の届き方（2秒）',
                            rate ? `毎秒 ${rate.perSec.toFixed(0)} 回・間隔の最大 ${rate.maxGapMs.toFixed(0)}ms・まとめて届いた割合 ${(rate.burstRatio * 100).toFixed(0)}%` : '数えています',
                          ],
                        ]}
                      />
                    </Box>
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    {conv && (
                      <Stack sx={{ gap: 1 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          加速度 [G]（|a| = {Math.hypot(...conv.accel).toFixed(3)}）
                        </Typography>
                        {conv.accel.map((v, i) => (
                          <Bar key={i} label={'xyz'[i]} value={v} color={AXIS_COLORS[i]} />
                        ))}
                        <Typography variant="body2" sx={{ fontWeight: 700, mt: 1 }}>
                          角速度 [deg/s ÷ 360]
                        </Typography>
                        {conv.gyro.map((v, i) => (
                          <Bar key={i} label={'xyz'[i]} value={v / 360} color={AXIS_COLORS[i]} />
                        ))}
                        <Typography variant="caption" color="text.secondary">
                          静止時は |a| ≈ 1.0 になるはずです。大きくずれる場合は補正値の読み違いを疑います。
                        </Typography>
                      </Stack>
                    )}
                  </Grid>
                </Grid>
              )}
            </Section>
          </Grid>
        </Grid>
      )}
      <Box sx={{ height: 8 }} />
      <StageNav prev={{ href: '#/joycon/3', label: 'Stage 3: サブコマンド' }} next={{ href: '#/joycon/5', label: 'Stage 5: IMU・姿勢' }} />
    </>
  );
}
