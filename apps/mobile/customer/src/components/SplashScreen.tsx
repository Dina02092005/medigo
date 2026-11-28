import React, { useEffect } from 'react';
import {
  Dimensions,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
} from 'react-native-svg';

const scooterBodyImg = require('../../assets/splash/scooter-body.png');
const mascotTorsoImg = require('../../assets/splash/mascot-torso.png');
const mascotLeftEyeImg = require('../../assets/splash/mascot-left-eye.png');
const mascotRightEyeImg = require('../../assets/splash/mascot-right-eye.png');
const mascotMouthImg = require('../../assets/splash/mascot-mouth.png');

export interface SplashScreenProps {
  onFinish: () => void;
}

// Coordinate space derived from Customer Web's viewBox="95 205 875 705" over 1021x1024 layered assets
const VB_X = 95;
const VB_Y = 205;
const VB_W = 875;
const VB_H = 705;
const CHASSIS_W = 1021;
const CHASSIS_H = 1024;
const BRAND_DARK_GREEN = '#1A5D3A';

// Exact sliced face component bounding boxes inside the 1021x1024 layer space
const LEFT_EYE_BOX = { x: 616, y: 328, w: 39, h: 31 };
const RIGHT_EYE_BOX = { x: 678, y: 348, w: 39, h: 33 };
const MOUTH_BOX = { x: 618, y: 376, w: 71, h: 47 };
// Rider hip pivot inside 1021x1024 space for independent forward lean
const HIP_PIVOT = { x: 572, y: 608 };
// Scooter frame pivot for braking nose-dive and suspension settle
const FRAME_PIVOT = { x: 635, y: 805 };

const BRAND_LETTERS = ['M', 'E', 'D', 'I', 'G', 'O'] as const;
const TAGLINE_TEXT = 'Your Health, Delivered with Care.';
const TAGLINE_CLIP_WIDTH = 280;
const TOTAL_SPLASH_DURATION_MS = 10000;

interface SpeedLineSpec {
  id: string;
  x1: number;
  w: number;
  y: number;
  h: number;
  travel: number;
  phaseOffset: number;
}

const SPEED_LINES: SpeedLineSpec[] = [
  { id: 'sp-1', x1: 315, w: 185, y: 322, h: 7, travel: 54, phaseOffset: 0.0 },
  { id: 'sp-2', x1: 245, w: 225, y: 382, h: 7, travel: 68, phaseOffset: 0.28 },
  { id: 'sp-3', x1: 310, w: 138, y: 448, h: 6, travel: 48, phaseOffset: 0.56 },
  { id: 'sp-4', x1: 122, w: 138, y: 690, h: 6, travel: 44, phaseOffset: 0.14 },
  { id: 'sp-5', x1: 162, w: 98, y: 745, h: 6, travel: 40, phaseOffset: 0.72 },
];

interface SmokePuffSpec {
  id: string;
  size: number;
  dx: number;
  dy: number;
  phaseOffset: number;
  tint: string;
}

const SMOKE_PUFFS: SmokePuffSpec[] = [
  { id: 'sm-1', size: 22, dx: -38, dy: -8, phaseOffset: 0.0, tint: '#B3BAC3' },
  { id: 'sm-2', size: 17, dx: -52, dy: -18, phaseOffset: 0.32, tint: '#C2C8D0' },
  { id: 'sm-3', size: 25, dx: -64, dy: -5, phaseOffset: 0.64, tint: '#A6AEB8' },
  { id: 'sm-4', size: 14, dx: -28, dy: -22, phaseOffset: 0.84, tint: '#CDD3DA' },
];

interface SparkleSpec {
  id: string;
  xRatio: number; // relative to mascotW (0 = mascot left, 1 = mascot right)
  yRatio: number; // relative to mascotH
  size: number;
  phaseOffset: number;
  color: string;
}

const SPARKLES: SparkleSpec[] = [
  { id: 'sk-1', xRatio: 0.50, yRatio: -0.02, size: 14, phaseOffset: 0.0, color: '#F59E0B' },
  { id: 'sk-2', xRatio: 0.81, yRatio: 0.05, size: 18, phaseOffset: 0.22, color: '#FBBF24' },
  { id: 'sk-3', xRatio: 0.15, yRatio: 0.18, size: 16, phaseOffset: 0.48, color: '#F59E0B' },
  { id: 'sk-4', xRatio: 0.94, yRatio: 0.34, size: 17, phaseOffset: 0.65, color: '#FBBF24' },
  { id: 'sk-5', xRatio: 1.07, yRatio: 0.48, size: 12, phaseOffset: 0.12, color: '#F59E0B' },
  { id: 'sk-6', xRatio: 0.01, yRatio: 0.88, size: 13, phaseOffset: 0.38, color: '#FBBF24' },
  { id: 'sk-7', xRatio: 0.84, yRatio: 1.15, size: 15, phaseOffset: 0.78, color: '#F59E0B' },
  { id: 'sk-8', xRatio: 0.16, yRatio: 1.24, size: 12, phaseOffset: 0.54, color: '#FBBF24' },
];

const SKYLINE_BUILDINGS: ReadonlyArray<{ x: number; w: number; h: number; spire?: boolean }> = [
  { x: 0.0, w: 0.055, h: 48 },
  { x: 0.055, w: 0.06, h: 72 },
  { x: 0.115, w: 0.045, h: 52 },
  { x: 0.16, w: 0.075, h: 92, spire: true },
  { x: 0.235, w: 0.05, h: 64 },
  { x: 0.285, w: 0.065, h: 78 },
  { x: 0.35, w: 0.045, h: 56 },
  { x: 0.395, w: 0.055, h: 46 },
  { x: 0.45, w: 0.06, h: 62 },
  { x: 0.51, w: 0.05, h: 48 },
  { x: 0.56, w: 0.07, h: 86 },
  { x: 0.63, w: 0.045, h: 58 },
  { x: 0.675, w: 0.06, h: 102, spire: true },
  { x: 0.735, w: 0.055, h: 70 },
  { x: 0.79, w: 0.05, h: 54 },
  { x: 0.84, w: 0.065, h: 80 },
  { x: 0.905, w: 0.05, h: 60 },
  { x: 0.955, w: 0.045, h: 48 },
];

function cubicOut(u: number): number {
  'worklet';
  const clamped = Math.max(0, Math.min(1, u));
  const inv = 1 - clamped;
  return 1 - inv * inv * inv;
}

function easeInOutQuad(u: number): number {
  'worklet';
  const c = Math.max(0, Math.min(1, u));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function WheelLayer({
  cx,
  cy,
  rOuter,
  rInner,
  rHub,
  spokeLen,
  spokeThick,
  boltOffset,
  boltRadius,
  scale,
  timelineMs,
}: {
  cx: number;
  cy: number;
  rOuter: number;
  rInner: number;
  rHub: number;
  spokeLen: number;
  spokeThick: number;
  boltOffset: number;
  boltRadius: number;
  scale: number;
  timelineMs: SharedValue<number>;
}) {
  const outerD = rOuter * 2 * scale;
  const rOut = rOuter * scale;
  const rIn = rInner * scale;
  const rHb = rHub * scale;
  const sLen = spokeLen * scale;
  const sThk = spokeThick * scale;
  const bOff = boltOffset * scale;
  const bRad = boltRadius * scale;

  const spinStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    // Rotate continuously during 1000..2950ms decelerating cleanly to complete stop at 3000ms
    const u = Math.max(0, Math.min(1, (t - 1000) / 1950));
    const eased = cubicOut(u);
    const deg = eased * 1440;
    return {
      transform: [{ rotate: `${deg}deg` }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: (cx - rOuter - VB_X) * scale,
          top: (cy - rOuter - VB_Y) * scale,
          width: outerD,
          height: outerD,
        },
        spinStyle,
      ]}
    >
      <Svg width={outerD} height={outerD} viewBox={`0 0 ${outerD} ${outerD}`}>
        <Circle cx={rOut} cy={rOut} r={rOut} fill={BRAND_DARK_GREEN} />
        <Circle cx={rOut} cy={rOut} r={rIn} fill="#FFFFFF" />
        <Rect
          x={rOut - sThk / 2}
          y={rOut - sLen / 2}
          width={sThk}
          height={sLen}
          rx={sThk / 3}
          fill={BRAND_DARK_GREEN}
        />
        <Rect
          x={rOut - sLen / 2}
          y={rOut - sThk / 2}
          width={sLen}
          height={sThk}
          rx={sThk / 3}
          fill={BRAND_DARK_GREEN}
        />
        <Circle cx={rOut} cy={rOut - bOff} r={bRad} fill="#FFFFFF" />
        <Circle cx={rOut} cy={rOut + bOff} r={bRad} fill="#FFFFFF" />
        <Circle cx={rOut - bOff} cy={rOut} r={bRad} fill="#FFFFFF" />
        <Circle cx={rOut + bOff} cy={rOut} r={bRad} fill="#FFFFFF" />
        <Circle cx={rOut} cy={rOut} r={rHb} fill={BRAND_DARK_GREEN} />
      </Svg>
    </Animated.View>
  );
}

function AnimatedSpeedStreak({
  spec,
  scale,
  timelineMs,
  loopPhase,
}: {
  spec: SpeedLineSpec;
  scale: number;
  timelineMs: SharedValue<number>;
  loopPhase: SharedValue<number>;
}) {
  const lineW = spec.w * scale;
  const lineH = Math.max(2, spec.h * scale);

  const lineStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    // Fade in 1050..1280, sustain 1280..2350, gradually dissolve 2350..2980
    const fadeEnv = interpolate(
      t,
      [1000, 1280, 2350, 2980],
      [0, 1, 1, 0],
      Extrapolation.CLAMP,
    );
    const phase = (loopPhase.value + spec.phaseOffset) % 1;
    const localOp = interpolate(phase, [0, 0.35, 1], [0.85, 0.55, 0]);
    return {
      opacity: fadeEnv * localOp,
      transform: [{ translateX: -phase * spec.travel * scale }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: (spec.x1 - VB_X) * scale,
          top: (spec.y - VB_Y) * scale,
          width: lineW,
          height: lineH,
        },
        lineStyle,
      ]}
    >
      <Svg width={lineW} height={lineH} viewBox={`0 0 ${lineW} ${lineH}`}>
        <Rect x={0} y={0} width={lineW} height={lineH} rx={lineH / 2} fill="#3E915F" />
      </Svg>
    </Animated.View>
  );
}

function AnimatedSmokeParticle({
  spec,
  scale,
  timelineMs,
  loopPhase,
}: {
  spec: SmokePuffSpec;
  scale: number;
  timelineMs: SharedValue<number>;
  loopPhase: SharedValue<number>;
}) {
  const puffSize = spec.size;

  const puffStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    const envelope = interpolate(
      t,
      [1020, 1250, 2350, 2980],
      [0, 1, 1, 0],
      Extrapolation.CLAMP,
    );
    const p = (loopPhase.value + spec.phaseOffset) % 1;
    const tx = p * spec.dx;
    const ty = p * spec.dy;
    const puffScale = 0.45 + p * 0.85;
    const localOp = interpolate(p, [0, 0.25, 1], [0, 0.78, 0]);
    return {
      opacity: envelope * localOp,
      transform: [{ translateX: tx }, { translateY: ty }, { scale: puffScale }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: (335 - VB_X) * scale - puffSize / 2,
          top: (838 - VB_Y) * scale - puffSize / 2,
          width: puffSize,
          height: puffSize,
        },
        puffStyle,
      ]}
    >
      <Svg width={puffSize} height={puffSize} viewBox="0 0 24 24">
        <Circle cx="10" cy="14" r="7" fill={spec.tint} />
        <Circle cx="15" cy="11" r="6" fill={spec.tint} />
        <Circle cx="12" cy="9" r="5" fill="#D5DBE1" />
      </Svg>
    </Animated.View>
  );
}

function AnimatedSparkle({
  spec,
  mascotW,
  mascotH,
  timelineMs,
  twinklePhase,
}: {
  spec: SparkleSpec;
  mascotW: number;
  mascotH: number;
  timelineMs: SharedValue<number>;
  twinklePhase: SharedValue<number>;
}) {
  const s = spec.size;

  const sparkleStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    const env = interpolate(t, [5480, 5880, 9350, 9850], [0, 1, 1, 0], Extrapolation.CLAMP);
    const p = (twinklePhase.value + spec.phaseOffset) % 1;
    const wave = 0.5 + 0.5 * Math.sin(p * Math.PI * 2);
    const sc = 0.45 + wave * 0.72;
    const op = env * (0.22 + wave * 0.78);
    const rot = (wave - 0.5) * 14;
    return {
      opacity: op,
      transform: [{ scale: sc }, { rotate: `${rot}deg` }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: spec.xRatio * mascotW - s / 2,
          top: spec.yRatio * mascotH - s / 2,
          width: s,
          height: s,
        },
        sparkleStyle,
      ]}
    >
      <Svg width={s} height={s} viewBox="0 0 24 24">
        <Path
          d="M12 1 L14.4 9.6 L23 12 L14.4 14.4 L12 23 L9.6 14.4 L1 12 L9.6 9.6 Z"
          fill={spec.color}
        />
        <Circle cx="12" cy="12" r="2.2" fill="#FEF9C3" />
      </Svg>
    </Animated.View>
  );
}

function AnimatedBrandLetter({
  char,
  index,
  timelineMs,
}: {
  char: string;
  index: number;
  timelineMs: SharedValue<number>;
}) {
  const letterStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    // Stagger across 3000..4450ms smoothly
    const start = 3000 + index * 155;
    const end = start + 560;
    const u = cubicOut(Math.max(0, Math.min(1, (t - start) / (end - start))));
    return {
      opacity: u,
      transform: [
        { translateY: (1 - u) * 16 },
        { scale: 0.92 + u * 0.08 },
      ],
    };
  });

  return (
    <Animated.Text style={[styles.brandLetter, letterStyle]}>
      {char}
    </Animated.Text>
  );
}

export function SplashScreen({ onFinish }: SplashScreenProps) {
  const { width: windowWidth, height: windowHeight } = Dimensions.get('window');
  const mascotW = Math.min(198, Math.max(168, Math.round(windowWidth * 0.47)));
  const mascotH = Math.round((mascotW * VB_H) / VB_W);
  const scale = mascotW / VB_W;

  const offscreenStartX = -(windowWidth * 0.56 + mascotW * 0.62);
  const frameOx = (FRAME_PIVOT.x - VB_X) * scale - mascotW / 2;
  const frameOy = (FRAME_PIVOT.y - VB_Y) * scale - mascotH / 2;
  const hipOx = (HIP_PIVOT.x - VB_X) * scale - mascotW / 2;
  const hipOy = (HIP_PIVOT.y - VB_Y) * scale - mascotH / 2;

  // Primary synchronized 10-second timeline shared value + lightweight UI loops
  const timelineMs = useSharedValue(0);
  const motionLoop = useSharedValue(0);
  const twinkleLoop = useSharedValue(0);

  useEffect(() => {
    StatusBar.setBarStyle('dark-content');

    let done = false;
    const triggerDone = () => {
      if (done) return;
      done = true;
      onFinish();
    };

    const safetyTimer = setTimeout(triggerDone, TOTAL_SPLASH_DURATION_MS + 400);

    motionLoop.value = withDelay(
      950,
      withRepeat(withTiming(1, { duration: 480, easing: Easing.linear }), 5, false),
    );
    twinkleLoop.value = withDelay(
      5450,
      withRepeat(withTiming(1, { duration: 1850, easing: Easing.linear }), -1, false),
    );

    timelineMs.value = withTiming(
      TOTAL_SPLASH_DURATION_MS,
      { duration: TOTAL_SPLASH_DURATION_MS, easing: Easing.linear },
      (finished) => {
        if (finished) {
          runOnJS(triggerDone)();
        }
      },
    );

    return () => {
      clearTimeout(safetyTimer);
      cancelAnimation(timelineMs);
      cancelAnimation(motionLoop);
      cancelAnimation(twinkleLoop);
    };
  }, [motionLoop, onFinish, timelineMs, twinkleLoop]);

  // 10s smooth root fade out at 9450..10000ms
  const rootFadeStyle = useAnimatedStyle(() => {
    const op = interpolate(timelineMs.value, [9450, 10000], [1, 0], Extrapolation.CLAMP);
    return { opacity: op };
  });

  // Gentle ambient cloud drift across sky (0..10s)
  const cloudDriftStyle = useAnimatedStyle(() => {
    const x = interpolate(timelineMs.value, [0, 10000], [-10, 14], Extrapolation.CLAMP);
    return { transform: [{ translateX: x }] };
  });

  // Subtle decorative leaves breeze sway in bottom-right corner
  const leafSwayStyle = useAnimatedStyle(() => {
    const angle = Math.sin((timelineMs.value / 10000) * Math.PI * 5) * 2.2;
    return {
      transform: [{ translateY: 20 }, { rotate: `${angle}deg` }, { translateY: -20 }],
    };
  });

  // Horizontal entry 1000..2950ms (decelerating smoothly to dead center)
  const scooterDriveStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    const u = Math.max(0, Math.min(1, (t - 1000) / 1950));
    const decel = cubicOut(u);
    return {
      transform: [{ translateX: offscreenStartX * (1 - decel) }],
    };
  });

  // Independent scooter chassis brake nose-dive & suspension settle (2550..3350ms -> stationary after)
  const chassisPitchStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    const dropY = interpolate(
      t,
      [1000, 2550, 2880, 3140, 3350],
      [0, 0, 2.8 * scale * 4.5, -1.0 * scale * 4.5, 0],
      Extrapolation.CLAMP,
    );
    const pitchDeg = interpolate(
      t,
      [1000, 2550, 2880, 3140, 3350],
      [0, 0, 2.4, -0.7, 0],
      Extrapolation.CLAMP,
    );
    return {
      transform: [
        { translateY: dropY },
        { translateX: frameOx },
        { translateY: frameOy },
        { rotate: `${pitchDeg}deg` },
        { translateX: -frameOx },
        { translateY: -frameOy },
      ],
    };
  });

  // Independent mascot lean forward while driving & inertia settle on braking
  const mascotLeanStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    const leanDeg = interpolate(
      t,
      [1000, 1450, 2520, 2880, 3150, 3380],
      [0, 4.2, 4.2, 6.2, -1.2, 0],
      Extrapolation.CLAMP,
    );
    return {
      transform: [
        { translateX: hipOx },
        { translateY: hipOy },
        { rotate: `${leanDeg}deg` },
        { translateX: -hipOx },
        { translateY: -hipOy },
      ],
    };
  });

  // Eyes natural double blink at ~6.15s and ~7.95s (in 5.5..10s final animation)
  const eyesBlinkStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    const b1 = interpolate(t, [6050, 6140, 6240, 6340], [1, 0.14, 0.14, 1], Extrapolation.CLAMP);
    const b2 = interpolate(t, [7880, 7970, 8070, 8170], [1, 0.14, 0.14, 1], Extrapolation.CLAMP);
    const scaleY = Math.min(b1, b2);
    return {
      transform: [{ scaleY }],
    };
  });

  // Subtle cheerful smiling swell during 5.5..10s
  const mouthSmileStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    const pulse = interpolate(
      t,
      [5600, 6300, 6900, 7700, 8300, 9100],
      [1, 1.09, 1.02, 1.08, 1.02, 1],
      Extrapolation.CLAMP,
    );
    return {
      transform: [
        { scaleX: pulse },
        { scaleY: 1 + (pulse - 1) * 0.85 },
        { translateY: -(pulse - 1) * 4 },
      ],
    };
  });

  // Left-to-right tagline wipe reveal across 4500..5500ms
  const taglineWipeStyle = useAnimatedStyle(() => {
    const u = easeInOutQuad((timelineMs.value - 4500) / 1000);
    return {
      width: u * TAGLINE_CLIP_WIDTH,
      opacity: u > 0.01 ? 1 : 0,
    };
  });

  // Headlight conical golden beam turning on across 4550..5450ms and glowing softly through 10s
  const beamW = Math.round(windowWidth * 0.38);
  const beamH = Math.round(mascotH * 0.42);
  const beamLeft = (824 - VB_X) * scale - 4;
  const beamTop = (540 - VB_Y) * scale - beamH / 2;

  const headlightBeamStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    const extend = easeInOutQuad((t - 4550) / 880);
    const steadyPulse =
      t >= 5500 ? 0.92 + 0.08 * Math.sin(((t - 5500) / 1400) * Math.PI * 2) : 1;
    const op = extend * steadyPulse;
    const sx = 0.15 + 0.85 * extend;
    return {
      opacity: op,
      transform: [
        { translateX: -beamW / 2 },
        { scaleX: sx },
        { translateX: beamW / 2 },
      ],
    };
  });

  // Vertical horizon anchors
  const landscapeTop = Math.round(windowHeight * 0.34);
  const skylineHeight = Math.round(windowHeight * 0.19);
  const valleyHeight = Math.round(windowHeight * 0.34);

  return (
    <Animated.View style={[styles.container, rootFadeStyle]}>
      <StatusBar barStyle="dark-content" />

      {/* Full-screen pale mint-white vertical wash backdrop */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width={windowWidth} height={windowHeight}>
          <Defs>
            <LinearGradient id="skyWash" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#F4FBF6" stopOpacity="1" />
              <Stop offset="0.52" stopColor="#ECF7EE" stopOpacity="1" />
              <Stop offset="1" stopColor="#F5FBF6" stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={windowWidth} height={windowHeight} fill="url(#skyWash)" />
        </Svg>
      </View>

      {/* Light-green upper sky clouds drifting gently */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            top: Math.round(windowHeight * 0.14),
            left: -20,
            right: -20,
            height: 110,
          },
          cloudDriftStyle,
        ]}
      >
        <Svg width={windowWidth + 40} height={110}>
          {/* Left wispy puffy cloud */}
          <G transform={`translate(${Math.round(windowWidth * 0.08)}, 26)`}>
            <Path
              d="M12 30 H88 C95 30 98 20 89 17 C87 7 75 2 65 8 C58 -3 40 -2 34 10 C22 8 11 16 14 25 C8 26 8 30 12 30 Z"
              fill="#DFEFE4"
              opacity={0.92}
            />
          </G>
          {/* Right wispy puffy cloud */}
          <G transform={`translate(${Math.round(windowWidth * 0.68)}, 6)`}>
            <Path
              d="M10 26 H82 C88 26 91 18 83 15 C81 6 69 2 60 8 C53 -1 38 0 33 10 C23 9 14 16 16 22 C10 23 7 26 10 26 Z"
              fill="#E2F1E6"
              opacity={0.85}
            />
          </G>
        </Svg>
      </Animated.View>

      {/* Faded full-width city skyline & curved green landscape */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: landscapeTop,
          height: skylineHeight + valleyHeight,
        }}
      >
        {/* City skyline silhouettes */}
        <Svg width={windowWidth} height={skylineHeight}>
          {SKYLINE_BUILDINGS.map((b, idx) => {
            const bx = b.x * windowWidth;
            const bw = b.w * windowWidth + 1;
            const by = skylineHeight - b.h;
            return (
              <G key={`bld-${idx}`}>
                <Rect x={bx} y={by} width={bw} height={b.h} fill="#DCEEE1" opacity={0.78} />
                {b.spire ? (
                  <Rect
                    x={bx + bw * 0.47}
                    y={Math.max(4, by - 18)}
                    width={2}
                    height={18}
                    fill="#DCEEE1"
                    opacity={0.78}
                  />
                ) : null}
              </G>
            );
          })}
        </Svg>

        {/* Curved flowing green hill landscape beneath skyline */}
        <View style={{ marginTop: -24 }}>
          <Svg width={windowWidth} height={valleyHeight}>
            <Defs>
              <LinearGradient id="curvedHill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#CCE6D4" stopOpacity="0.9" />
                <Stop offset="0.52" stopColor="#E1F2E6" stopOpacity="0.65" />
                <Stop offset="1" stopColor="#F5FBF6" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Path
              d={`M0 16 Q${windowWidth * 0.34} 58 ${windowWidth * 0.72} 22 Q${windowWidth * 0.88} 8 ${windowWidth} 24 L${windowWidth} ${valleyHeight} L0 ${valleyHeight} Z`}
              fill="url(#curvedHill)"
            />
          </Svg>
        </View>
      </View>

      {/* Bottom-right small decorative hillock & botanical leaf sprig */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            right: -6,
            bottom: -6,
            width: 140,
            height: 150,
          },
          leafSwayStyle,
        ]}
      >
        <Svg width={140} height={150} viewBox="0 0 140 150">
          {/* Soft curved corner hillocks */}
          <Path d="M18 150 Q55 96 140 112 L140 150 Z" fill="#A9D6B6" opacity={0.75} />
          <Path d="M64 150 Q98 112 140 124 L140 150 Z" fill="#68B07B" opacity={0.85} />
          {/* Curved botanical stem + dark-green leaves */}
          <Path
            d="M124 148 Q112 102 96 58"
            stroke="#1A5D3A"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          <Path d="M100 66 Q88 46 95 36 Q107 47 100 66 Z" fill="#1F6D45" />
          <Path d="M105 84 Q80 76 74 62 Q94 60 105 84 Z" fill="#2A7C52" />
          <Path d="M108 82 Q126 68 134 55 Q116 58 108 82 Z" fill="#1A5D3A" />
          <Path d="M113 105 Q84 102 74 88 Q96 84 113 105 Z" fill="#1A5D3A" />
          <Path d="M116 104 Q134 90 138 78 Q122 82 116 104 Z" fill="#2E8558" />
          <Path d="M119 125 Q92 126 84 114 Q104 108 119 125 Z" fill="#2A7C52" />
        </Svg>
      </Animated.View>

      {/* Center composition: Layered Scooter + Mascot + Brand Wordmark + Tagline */}
      <View style={styles.centerStage}>
        <Animated.View
          style={[
            {
              width: mascotW,
              height: mascotH,
              position: 'relative',
            },
            scooterDriveStyle,
          ]}
        >
          {/* Independent Layer: Animated Grey Smoke Particles behind rear wheel */}
          {SMOKE_PUFFS.map((puff) => (
            <AnimatedSmokeParticle
              key={puff.id}
              spec={puff}
              scale={scale}
              timelineMs={timelineMs}
              loopPhase={motionLoop}
            />
          ))}

          {/* Independent Layer: Thin Green Speed Lines behind scooter */}
          {SPEED_LINES.map((line) => (
            <AnimatedSpeedStreak
              key={line.id}
              spec={line}
              scale={scale}
              timelineMs={timelineMs}
              loopPhase={motionLoop}
            />
          ))}

          {/* Independent Layer: Soft Golden Headlight Cone extending right */}
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                left: beamLeft,
                top: beamTop,
                width: beamW,
                height: beamH,
              },
              headlightBeamStyle,
            ]}
          >
            <Svg width={beamW} height={beamH} viewBox={`0 0 ${beamW} ${beamH}`}>
              <Defs>
                <LinearGradient id="headlightCone" x1="0" y1="0.5" x2="1" y2="0.5">
                  <Stop offset="0" stopColor="#FFE169" stopOpacity="0.65" />
                  <Stop offset="0.45" stopColor="#FDE68A" stopOpacity="0.34" />
                  <Stop offset="1" stopColor="#FEF3C7" stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Polygon
                points={`4,${beamH * 0.42} ${beamW},0 ${beamW},${beamH} 4,${beamH * 0.58}`}
                fill="url(#headlightCone)"
              />
              <Circle cx={8} cy={beamH * 0.5} r={8} fill="#FEF08A" opacity={0.85} />
            </Svg>
          </Animated.View>

          {/* Independent Layer Group: Scooter Body & Wheels pitching slightly on brake settle */}
          <Animated.View style={[{ width: mascotW, height: mascotH }, chassisPitchStyle]}>
            {/* Independent Layer: Rear Wheel */}
            <WheelLayer
              cx={464}
              cy={818}
              rOuter={82}
              rInner={54}
              rHub={28}
              spokeLen={152}
              spokeThick={12}
              boltOffset={38}
              boltRadius={7}
              scale={scale}
              timelineMs={timelineMs}
            />

            {/* Independent Layer: Front Wheel */}
            <WheelLayer
              cx={839}
              cy={808}
              rOuter={86}
              rInner={56}
              rHub={30}
              spokeLen={160}
              spokeThick={12}
              boltOffset={40}
              boltRadius={7.5}
              scale={scale}
              timelineMs={timelineMs}
            />

            {/* Independent Layer: Scooter Chassis, Seated Leg & Medical Box */}
            <Image
              source={scooterBodyImg}
              style={{
                position: 'absolute',
                left: -VB_X * scale,
                top: -VB_Y * scale,
                width: CHASSIS_W * scale,
                height: CHASSIS_H * scale,
              }}
              resizeMode="contain"
            />

            {/* Independent Layer: Leaning Mascot Rider & Animated Facial Expression */}
            <Animated.View style={[{ width: mascotW, height: mascotH }, mascotLeanStyle]}>
              <Image
                source={mascotTorsoImg}
                style={{
                  position: 'absolute',
                  left: -VB_X * scale,
                  top: -VB_Y * scale,
                  width: CHASSIS_W * scale,
                  height: CHASSIS_H * scale,
                }}
                resizeMode="contain"
              />

              {/* Independent Layer: Left Eye (blinks during final phase) */}
              <Animated.View
                style={[
                  {
                    position: 'absolute',
                    left: (LEFT_EYE_BOX.x - VB_X) * scale,
                    top: (LEFT_EYE_BOX.y - VB_Y) * scale,
                    width: LEFT_EYE_BOX.w * scale,
                    height: LEFT_EYE_BOX.h * scale,
                  },
                  eyesBlinkStyle,
                ]}
              >
                <Image
                  source={mascotLeftEyeImg}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="contain"
                />
              </Animated.View>

              {/* Independent Layer: Right Eye (blinks during final phase) */}
              <Animated.View
                style={[
                  {
                    position: 'absolute',
                    left: (RIGHT_EYE_BOX.x - VB_X) * scale,
                    top: (RIGHT_EYE_BOX.y - VB_Y) * scale,
                    width: RIGHT_EYE_BOX.w * scale,
                    height: RIGHT_EYE_BOX.h * scale,
                  },
                  eyesBlinkStyle,
                ]}
              >
                <Image
                  source={mascotRightEyeImg}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="contain"
                />
              </Animated.View>

              {/* Independent Layer: Mouth (subtle smile pulse during final phase) */}
              <Animated.View
                style={[
                  {
                    position: 'absolute',
                    left: (MOUTH_BOX.x - VB_X) * scale,
                    top: (MOUTH_BOX.y - VB_Y) * scale,
                    width: MOUTH_BOX.w * scale,
                    height: MOUTH_BOX.h * scale,
                  },
                  mouthSmileStyle,
                ]}
              >
                <Image
                  source={mascotMouthImg}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="contain"
                />
              </Animated.View>
            </Animated.View>
          </Animated.View>

          {/* Independent Layer: 8 Golden 4-Pointed Twinkling Sparkles */}
          {SPARKLES.map((sp) => (
            <AnimatedSparkle
              key={sp.id}
              spec={sp}
              mascotW={mascotW}
              mascotH={mascotH}
              timelineMs={timelineMs}
              twinklePhase={twinkleLoop}
            />
          ))}
        </Animated.View>

        {/* Independent Layer: Progressive upward reveal of bold black MEDIGO title */}
        <View style={styles.brandRow}>
          {BRAND_LETTERS.map((ch, idx) => (
            <AnimatedBrandLetter
              key={`letter-${ch}-${idx}`}
              char={ch}
              index={idx}
              timelineMs={timelineMs}
            />
          ))}
        </View>

        {/* Independent Layer: Left-to-right wipe reveal of tagline */}
        <View style={styles.taglineTrack}>
          <Animated.View style={[styles.taglineClip, taglineWipeStyle]}>
            <Text numberOfLines={1} style={styles.splashTagline}>
              {TAGLINE_TEXT}
            </Text>
          </Animated.View>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 99999,
    elevation: 999,
    backgroundColor: '#F4FBF6',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  centerStage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 24,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    minHeight: 38,
  },
  brandLetter: {
    fontSize: 31,
    fontWeight: '900',
    color: '#0D1B12',
    letterSpacing: 2.2,
  },
  taglineTrack: {
    width: TAGLINE_CLIP_WIDTH,
    alignItems: 'center',
    marginTop: 4,
    minHeight: 20,
  },
  taglineClip: {
    alignSelf: 'flex-start',
    overflow: 'hidden',
  },
  splashTagline: {
    width: TAGLINE_CLIP_WIDTH,
    textAlign: 'center',
    fontSize: 13.5,
    fontWeight: '500',
    color: '#4B5E53',
    letterSpacing: 0.15,
  },
});
