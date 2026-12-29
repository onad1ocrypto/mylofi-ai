"use client";

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type {
  CameraAnglePreset,
  CosmeticId,
  LofiAnimationClip,
  LofiMood,
  StageBackdropTheme,
  StarterArchetypeId,
} from "@/lib/types";
import {
  formatStatTenths,
  getCosmeticById,
  getStarterById,
} from "@/lib/lofi-catalog";
import {
  STARTER_EMBLEM_PLACEMENTS,
  STARTER_FACIAL_CALIBRATION,
  attachToBoneInBindPose,
  createCosmeticRig,
  createOfficialSuiEmblem3D,
  type FacialCalibration,
} from "@/lib/lofi-accessories-3d";
import {
  Camera,
  MessageSquare,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";

export interface LofiStageHandle {
  playAnimation: (clip: LofiAnimationClip, burst?: boolean) => void;
  setCameraPreset: (preset: CameraAnglePreset) => void;
  setBackdropTheme: (theme: StageBackdropTheme) => void;
  triggerCelebration: (line?: string) => void;
  speak: (line: string, withAudio?: boolean) => void;
  capturePortrait: () => string | null;
}

interface LofiStage3DProps {
  archetype: StarterArchetypeId;
  previewCosmetic: CosmeticId;
  isPreviewingLocked?: boolean;
  activeAnimation: LofiAnimationClip;
  onSelectAnimation: (clip: LofiAnimationClip) => void;
  companionName: string;
  level: number;
  stamina: number;
  speed: number;
  intelligence: number;
  mood: LofiMood;
  walrusReady?: boolean;
  suiReady?: boolean;
}

const CAMERA_PRESETS: Record<
  CameraAnglePreset,
  { pos: [number, number, number]; target: [number, number, number]; fov: number }
> = {
  "hero-front": { pos: [0, 1.3, 3.58], target: [0, 0.9, 0], fov: 35 },
  "closeup-face": { pos: [0.14, 1.48, 1.72], target: [0, 1.39, 0], fov: 30 },
  "low-hero": { pos: [-0.82, 0.74, 2.82], target: [0, 1.0, 0], fov: 36 },
  "three-quarter": { pos: [1.62, 1.28, 2.88], target: [0, 0.92, 0], fov: 34 },
};

const BACKDROP_THEMES: Record<
  StageBackdropTheme,
  {
    bgTop: string;
    bgBottom: string;
    fogColor: number;
    keyColor: number;
    keyIntensity: number;
    rimColor: number;
    rimIntensity: number;
    fillColor: number;
    fillIntensity: number;
    ledHex: number;
  }
> = {
  "glacier-night": {
    bgTop: "#091326",
    bgBottom: "#172d4d",
    fogColor: 0x0c182d,
    keyColor: 0xfff4e6,
    keyIntensity: 2.15,
    rimColor: 0x4cc9f0,
    rimIntensity: 2.25,
    fillColor: 0xfb923c,
    fillIntensity: 0.62,
    ledHex: 0x4cc9f0,
  },
  "aurora-peak": {
    bgTop: "#061b26",
    bgBottom: "#123b50",
    fogColor: 0x08212e,
    keyColor: 0xf4fffb,
    keyIntensity: 2.05,
    rimColor: 0x2dd4bf,
    rimIntensity: 2.35,
    fillColor: 0x38bdf8,
    fillIntensity: 0.72,
    ledHex: 0x2dd4bf,
  },
  "sui-vault": {
    bgTop: "#071328",
    bgBottom: "#0f2c59",
    fogColor: 0x091933,
    keyColor: 0xf2f8ff,
    keyIntensity: 2.1,
    rimColor: 0x60a5fa,
    rimIntensity: 2.5,
    fillColor: 0xf97316,
    fillIntensity: 0.65,
    ledHex: 0x60a5fa,
  },
  "cryo-sunset": {
    bgTop: "#1c1224",
    bgBottom: "#3a1e33",
    fogColor: 0x23152a,
    keyColor: 0xffdfba,
    keyIntensity: 2.3,
    rimColor: 0xfb923c,
    rimIntensity: 2.15,
    fillColor: 0x4cc9f0,
    fillIntensity: 0.7,
    ledHex: 0xfb923c,
  },
};

function createStudioBackdropTexture(
  topHex: string,
  bottomHex: string
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.65, bottomHex);
  grad.addColorStop(1, "#070c16");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const glow = ctx.createRadialGradient(256, 220, 15, 256, 220, 235);
  glow.addColorStop(0, "rgba(125, 211, 252, 0.22)");
  glow.addColorStop(0.55, "rgba(56, 189, 248, 0.06)");
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = "rgba(148, 197, 255, 0.045)";
  ctx.lineWidth = 1;
  for (let y = 32; y < 512; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface FacialUniforms {
  uMouthOpen: { value: number };
  uMouthWidth: { value: number };
  uBlink: { value: number };
  uEyeLook: { value: THREE.Vector2 };
}

/**
 * Attaches calibrated pixel-sharp Eye Blink, Pupil Gaze Tracking, and clean clay Lip-Sync
 * tailored to each starter GLB's exact verified bind-pose geometry.
 */
function attachCalibratedFacialRig(
  mesh: THREE.SkinnedMesh,
  uniforms: FacialUniforms,
  cal: FacialCalibration,
  cacheKey: string
): boolean {
  const geo = mesh.geometry;
  const posAttr = geo.getAttribute("position") as THREE.BufferAttribute | undefined;
  if (!posAttr) return false;

  const count = posAttr.count;
  const openArr = new Float32Array(count * 3);
  const puckerArr = new Float32Array(count * 3);
  const bindPosArr = new Float32Array(count * 3);

  const smoothstep = (edge0: number, edge1: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);

    bindPosArr[i * 3] = x;
    bindPosArr[i * 3 + 1] = y;
    bindPosArr[i * 3 + 2] = z;

    let dxOpen = 0;
    let dyOpen = 0;
    let dzOpen = 0;
    let dxPuck = 0;
    let dyPuck = 0;
    let dzPuck = 0;

    // Gentle sculpted clay lip bounce strictly around each model's verified lip seam (ZERO chin melt!)
    if (
      x > cal.lipFrontStart &&
      y > cal.lipMinY &&
      y < cal.lipMaxY &&
      Math.abs(z) < 0.064
    ) {
      const frontMask = smoothstep(cal.lipFrontStart, cal.lipFrontFull, x);
      const widthMask = 1 - smoothstep(0.032, 0.058, Math.abs(z));

      if (y <= cal.lipSeamY) {
        const lowerBell =
          smoothstep(cal.lipMinY + 0.002, cal.lipSeamY - 0.012, y) *
          (1 - smoothstep(cal.lipSeamY - 0.003, cal.lipSeamY + 0.001, y));
        dyOpen = -lowerBell * 0.0102 * widthMask * frontMask;
        dxOpen = -lowerBell * 0.0018 * widthMask * frontMask;
      } else {
        const upperBell =
          smoothstep(cal.lipSeamY, cal.lipSeamY + 0.005, y) *
          (1 - smoothstep(cal.lipMaxY - 0.008, cal.lipMaxY, y));
        dyOpen = upperBell * 0.004 * widthMask * frontMask;
        dxOpen = upperBell * 0.0016 * widthMask * frontMask;
      }

      const lipBand =
        smoothstep(cal.lipSeamY - 0.02, cal.lipSeamY - 0.008, y) *
        (1 - smoothstep(cal.lipSeamY + 0.008, cal.lipMaxY, y));
      const puckMask = lipBand * frontMask * widthMask;
      dxPuck = 0.0048 * puckMask;
      dzPuck = -z * 0.12 * puckMask;
    }

    openArr[i * 3] = x + dxOpen;
    openArr[i * 3 + 1] = y + dyOpen;
    openArr[i * 3 + 2] = z + dzOpen;

    puckerArr[i * 3] = x + dxPuck;
    puckerArr[i * 3 + 1] = y + dyPuck;
    puckerArr[i * 3 + 2] = z + dzPuck;
  }

  geo.setAttribute("aBindPos", new THREE.BufferAttribute(bindPosArr, 3));
  geo.morphAttributes.position = [
    new THREE.BufferAttribute(openArr, 3),
    new THREE.BufferAttribute(puckerArr, 3),
  ];
  geo.morphTargetsRelative = false;
  mesh.updateMorphTargets();
  mesh.morphTargetDictionary = { mouthOpen: 0, mouthPucker: 1 };
  if (mesh.morphTargetInfluences) {
    mesh.morphTargetInfluences[0] = 0;
    mesh.morphTargetInfluences[1] = 0;
  }

  const eyeMinX = cal.eyeMinX.toFixed(4);
  const eyeMinY = cal.eyeMinY.toFixed(4);
  const eyeMaxY = cal.eyeMaxY.toFixed(4);
  const eyeCenterY = cal.eyeCenterY.toFixed(4);
  const leftEyeZ = cal.leftEyeZ.toFixed(4);
  const rightEyeZ = cal.rightEyeZ.toFixed(4);
  const lidOpenY = cal.lidOpenY.toFixed(4);
  const lidClosedY = cal.lidClosedY.toFixed(4);
  const lipSeamY = cal.lipSeamY.toFixed(4);
  const lipMinY = (cal.lipSeamY - 0.022).toFixed(4);
  const lipMaxY = (cal.lipSeamY + 0.018).toFixed(4);
  const lipMinX = cal.lipMinX.toFixed(4);

  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  mats.forEach((m) => {
    if (!m) return;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uMouthOpen = uniforms.uMouthOpen;
      shader.uniforms.uMouthWidth = uniforms.uMouthWidth;
      shader.uniforms.uBlink = uniforms.uBlink;
      shader.uniforms.uEyeLook = uniforms.uEyeLook;

      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec3 aBindPos;\nvarying vec3 vBindPos;"
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvBindPos = aBindPos;"
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform float uMouthOpen;
          uniform float uMouthWidth;
          uniform float uBlink;
          uniform vec2 uEyeLook;
          varying vec3 vBindPos;`
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          // === 1. PIXEL-SHARP EYE GAZE & BLINKING ===
          if (vBindPos.x > ${eyeMinX} && vBindPos.y > ${eyeMinY} && vBindPos.y < ${eyeMaxY} && abs(vBindPos.z) > 0.008 && abs(vBindPos.z) < 0.070) {
            float maxC = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
            float minC = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
            float sat = maxC - minC;
            float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));

            float isWhite = smoothstep(0.30, 0.48, lum) * (1.0 - smoothstep(0.11, 0.23, sat));
            float isDarkPupil = 1.0 - smoothstep(0.06, 0.18, lum);
            float eyeMask = clamp(max(isWhite, isDarkPupil), 0.0, 1.0);

            if (eyeMask > 0.01) {
              float isLeft = step(0.0, vBindPos.z);
              float eyeCenterZ = mix(${rightEyeZ}, ${leftEyeZ}, isLeft);
              float eyeCenterY = ${eyeCenterY};

              vec3 scleraCol = vec3(0.83, 0.86, 0.90);
              float topShadow = smoothstep(${lidOpenY}, ${eyeCenterY} + 0.001, vBindPos.y);
              scleraCol *= mix(0.75, 1.0, topShadow);

              float pupilZ = eyeCenterZ + uEyeLook.x * 0.011;
              float pupilY = eyeCenterY + 0.002 + uEyeLook.y * 0.0038;
              vec2 pDelta = vec2((vBindPos.z - pupilZ) / 0.0142, (vBindPos.y - pupilY) / 0.0098);
              float pupilFill = 1.0 - smoothstep(0.86, 1.02, length(pDelta));

              vec2 gDelta = vec2((vBindPos.z - (pupilZ - 0.0040)) / 0.0028, (vBindPos.y - (pupilY + 0.0024)) / 0.0022);
              float glint = (1.0 - smoothstep(0.7, 1.05, length(gDelta))) * pupilFill;

              vec3 eyeCol = mix(scleraCol, vec3(0.010, 0.013, 0.022), pupilFill);
              eyeCol = mix(eyeCol, vec3(0.95, 0.98, 1.0), glint * 0.88);

              float lidY = mix(${lidOpenY}, ${lidClosedY}, uBlink);
              float curve = pow((vBindPos.z - eyeCenterZ) / 0.025, 2.0) * 0.0020;
              float lidEdge = lidY - curve;
              float lidCover = smoothstep(lidEdge - 0.0010, lidEdge + 0.0008, vBindPos.y);
              float lidCrease = (1.0 - smoothstep(0.0, 0.0018, abs(vBindPos.y - lidEdge))) * step(0.04, uBlink);

              vec3 eyelidCol = vec3(0.165, 0.298, 0.565) * mix(0.88, 1.05, smoothstep(${lidClosedY}, ${lidOpenY}, vBindPos.y));
              eyeCol = mix(eyeCol, eyelidCol, lidCover);
              eyeCol = mix(eyeCol, vec3(0.045, 0.095, 0.21), lidCrease * 0.82);

              diffuseColor.rgb = mix(diffuseColor.rgb, eyeCol, eyeMask);
            }
          }

          // === 2. PIXEL-SHARP SCULPTED CLAY MOUTH OPENING (ZERO MELT!) ===
          if (uMouthOpen > 0.02 && vBindPos.x > ${lipMinX} && vBindPos.y > ${lipMinY} && vBindPos.y < ${lipMaxY} && abs(vBindPos.z) < 0.058) {
            float zNorm = vBindPos.z / 0.046;
            float seamY = ${lipSeamY} + 0.0014 * zNorm * zNorm;

            float halfW = mix(0.022, 0.041, uMouthWidth) * (0.45 + 0.55 * smoothstep(0.02, 0.45, uMouthOpen));
            float halfH = 0.0012 + uMouthOpen * 0.0102;

            vec2 md = vec2(abs(vBindPos.z) / max(0.005, halfW), (vBindPos.y - seamY) / max(0.0015, halfH));
            float archOffset = (1.0 - clamp(md.x * md.x, 0.0, 1.0)) * 0.0012 * uMouthOpen;
            md.y = (vBindPos.y - (seamY - archOffset)) / max(0.0015, halfH);
            float mDist = length(md);

            float insideMouth = 1.0 - smoothstep(0.86, 1.0, mDist);
            float lipBevel = (1.0 - smoothstep(0.95, 1.18, mDist)) * (1.0 - insideMouth);

            vec3 cavityCol = vec3(0.032, 0.014, 0.026);
            float tongueMask = (1.0 - smoothstep(0.55, 0.85, length(vec2(md.x * 1.15, (md.y + 0.62) * 1.45)))) * smoothstep(0.35, 0.85, uMouthOpen);
            vec3 innerCol = mix(cavityCol, vec3(0.30, 0.075, 0.105), tongueMask * 0.85);
            innerCol *= mix(0.55, 1.0, smoothstep(0.85, 0.15, md.y));

            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.52, lipBevel * smoothstep(0.02, 0.25, uMouthOpen));
            diffuseColor.rgb = mix(diffuseColor.rgb, innerCol, insideMouth);
          }`
        );
    };
    m.customProgramCacheKey = () => `mylofi-facial-sdf-${cacheKey}`;
    m.needsUpdate = true;
  });

  return true;
}

const ANIM_LABELS: Array<{ id: LofiAnimationClip; label: string; keyHint: string }> = [
  { id: "idle", label: "IDLE", keyHint: "01" },
  { id: "wave_goodbye_01", label: "WAVE", keyHint: "02" },
  { id: "dance_01", label: "DANCE", keyHint: "03" },
  { id: "jump", label: "JUMP", keyHint: "04" },
];

export const LofiStage3D = forwardRef<LofiStageHandle, LofiStage3DProps>(
  function LofiStage3D(
    {
      archetype,
      previewCosmetic,
      isPreviewingLocked = false,
      activeAnimation,
      onSelectAnimation,
      companionName,
      level,
      stamina,
      speed,
      intelligence,
      mood,
      walrusReady,
      suiReady,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [loadingProgress, setLoadingProgress] = useState(0);
    const [modelReady, setModelReady] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [cameraPreset, setCameraPresetState] =
      useState<CameraAnglePreset>("hero-front");
    const [backdropTheme, setBackdropThemeState] =
      useState<StageBackdropTheme>("glacier-night");
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [voiceEnabled, setVoiceEnabled] = useState(false);
    const [spokenLine, setSpokenLine] = useState<string>("");

    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const mixerRef = useRef<THREE.AnimationMixer | null>(null);
    const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
    const currentActionRef = useRef<THREE.AnimationAction | null>(null);
    const activeAnimNameRef = useRef<LofiAnimationClip>(activeAnimation);
    const activeModelGroupRef = useRef<THREE.Group | null>(null);
    const cosmeticRigRef = useRef<{
      setVisibleCosmetic: (id: CosmeticId) => void;
      update: (elapsed: number) => void;
      orbitRoot: THREE.Group;
    } | null>(null);
    const lofiMeshRef = useRef<THREE.SkinnedMesh | null>(null);

    const facialUniformsRef = useRef<FacialUniforms>({
      uMouthOpen: { value: 0 },
      uMouthWidth: { value: 0.72 },
      uBlink: { value: 0 },
      uEyeLook: { value: new THREE.Vector2(0, 0) },
    });
    const blinkStateRef = useRef({ nextBlinkAt: 2.1, blinkProgress: -1 });
    const gazeStateRef = useRef({
      nextShiftAt: 1.5,
      targetX: 0,
      targetY: 0,
      pointerActive: false,
    });
    const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
    const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
    const fillLightRef = useRef<THREE.PointLight | null>(null);
    const ledMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
    const bgTexRef = useRef<THREE.CanvasTexture | null>(null);
    const burstEnergyRef = useRef(0);
    const previewCosmeticRef = useRef<CosmeticId>(previewCosmetic);
    previewCosmeticRef.current = previewCosmetic;

    const speechStateRef = useRef<{
      active: boolean;
      elapsed: number;
      duration: number;
      syllables: Array<{ open: number; pucker: number }>;
    }>({
      active: false,
      elapsed: 0,
      duration: 0,
      syllables: [],
    });
    const voiceEnabledRef = useRef(false);
    voiceEnabledRef.current = voiceEnabled;

    const starter = getStarterById(archetype);
    const activeCosmeticDef = getCosmeticById(previewCosmetic);

    const startLipSyncSpeech = (line: string, forceAudio?: boolean) => {
      const clean = line.trim();
      if (!clean) return;
      const tokens = clean.match(/[aeiouy]+|[^aeiouy\s]+/gi) || ["a", "o", "a"];
      const syllables = tokens.slice(0, 48).map((tok) => {
        const lower = tok.toLowerCase();
        if (/[ou]/.test(lower)) return { open: 0.62, pucker: 0.85 };
        if (/[aei]/.test(lower)) return { open: 0.92, pucker: 0.15 };
        if (/[pbmfv]/.test(lower)) return { open: 0.08, pucker: 0.3 };
        return { open: 0.42, pucker: 0.25 };
      });
      const duration = Math.max(2.0, Math.min(8.5, syllables.length * 0.145));
      speechStateRef.current = {
        active: true,
        elapsed: 0,
        duration,
        syllables,
      };
      setSpokenLine(clean);
      setIsSpeaking(true);

      const shouldAudio =
        forceAudio !== undefined ? forceAudio : voiceEnabledRef.current;
      if (
        shouldAudio &&
        typeof window !== "undefined" &&
        "speechSynthesis" in window
      ) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(clean);
          utter.rate = 0.97;
          utter.pitch = 0.84;
          utter.onend = () => {
            speechStateRef.current.active = false;
            setIsSpeaking(false);
          };
          window.speechSynthesis.speak(utter);
        } catch {
          // keep visual lip-sync running
        }
      }
    };

    const applyBackdropTheme = (theme: StageBackdropTheme) => {
      setBackdropThemeState(theme);
      const scene = sceneRef.current;
      if (!scene) return;
      const cfg = BACKDROP_THEMES[theme];
      const nextTex = createStudioBackdropTexture(cfg.bgTop, cfg.bgBottom);
      if (bgTexRef.current) bgTexRef.current.dispose();
      bgTexRef.current = nextTex;
      scene.background = nextTex;
      scene.fog = new THREE.FogExp2(cfg.fogColor, 0.064);

      if (keyLightRef.current) {
        keyLightRef.current.color.setHex(cfg.keyColor);
        keyLightRef.current.intensity = cfg.keyIntensity;
      }
      if (rimLightRef.current) {
        rimLightRef.current.color.setHex(cfg.rimColor);
        rimLightRef.current.intensity = cfg.rimIntensity;
      }
      if (fillLightRef.current) {
        fillLightRef.current.color.setHex(cfg.fillColor);
        fillLightRef.current.intensity = cfg.fillIntensity;
      }
      if (ledMatRef.current) {
        ledMatRef.current.emissive.setHex(cfg.ledHex);
        ledMatRef.current.color.setHex(cfg.ledHex);
      }
    };

    const applyCameraPreset = (preset: CameraAnglePreset) => {
      setCameraPresetState(preset);
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!cam || !ctrl) return;
      const cfg = CAMERA_PRESETS[preset];
      cam.fov = cfg.fov;
      cam.position.set(...cfg.pos);
      cam.updateProjectionMatrix();
      ctrl.target.set(...cfg.target);
      ctrl.update();
    };

    const switchAnimation = (clip: LofiAnimationClip, burst = false) => {
      activeAnimNameRef.current = clip;
      const nextAction = actionsRef.current[clip];
      if (!nextAction) return;
      if (currentActionRef.current && currentActionRef.current !== nextAction) {
        nextAction.reset();
        nextAction.enabled = true;
        nextAction.setEffectiveWeight(1);
        nextAction.setEffectiveTimeScale(1);
        nextAction.play();
        currentActionRef.current.crossFadeTo(nextAction, 0.3, false);
        currentActionRef.current = nextAction;
      } else if (!currentActionRef.current) {
        nextAction.reset().play();
        currentActionRef.current = nextAction;
      }
      if (burst) {
        burstEnergyRef.current = 1.0;
      }
    };

    useImperativeHandle(ref, () => ({
      playAnimation: (clip, burst = false) => {
        onSelectAnimation(clip);
        switchAnimation(clip, burst);
      },
      setCameraPreset: (preset) => applyCameraPreset(preset),
      setBackdropTheme: (theme) => applyBackdropTheme(theme),
      triggerCelebration: (line?: string) => {
        burstEnergyRef.current = 1.0;
        onSelectAnimation("dance_01");
        switchAnimation("dance_01", true);
        startLipSyncSpeech(
          line || "Level up vibes! Verified on Sui and Walrus. Stay frosty!"
        );
      },
      speak: (line: string, withAudio?: boolean) => {
        startLipSyncSpeech(line, withAudio);
      },
      capturePortrait: () => {
        const renderer = rendererRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        if (!renderer || !scene || !camera) return null;
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL("image/png");
      },
    }));

    // Sync animation changes
    useEffect(() => {
      if (modelReady) {
        switchAnimation(activeAnimation);
      }
    }, [activeAnimation, modelReady]);

    // Sync 3D Wardrobe cosmetic changes instantaneously!
    useEffect(() => {
      if (cosmeticRigRef.current) {
        cosmeticRigRef.current.setVisibleCosmetic(previewCosmetic);
      }
    }, [previewCosmetic, modelReady]);

    // 1. Initialize Three.js Studio Stage once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const width = Math.max(300, container.clientWidth);
      const height = Math.max(340, container.clientHeight);

      const scene = new THREE.Scene();
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 45);
      camera.position.set(...CAMERA_PRESETS["hero-front"].pos);
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.innerHTML = "";
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.76;

      // 3-Point Tabletop Toy Photography Lighting
      scene.add(new THREE.HemisphereLight(0xd2eeff, 0x1a1426, 0.54));

      const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.15);
      keyLight.position.set(2.8, 4.6, 3.4);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 14;
      const d = 2.4;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);
      keyLightRef.current = keyLight;

      const rimLight = new THREE.DirectionalLight(0x4cc9f0, 2.25);
      rimLight.position.set(-3.1, 2.6, -2.5);
      scene.add(rimLight);
      rimLightRef.current = rimLight;

      const fillLight = new THREE.PointLight(0xfb923c, 0.62, 7.5);
      fillLight.position.set(1.6, 0.9, 2.0);
      scene.add(fillLight);
      fillLightRef.current = fillLight;

      // === Physical Arctic Diorama Pedestal ===
      const pedestalGroup = new THREE.Group();
      scene.add(pedestalGroup);

      const steelMat = new THREE.MeshStandardMaterial({
        color: 0x192538,
        metalness: 0.76,
        roughness: 0.34,
      });
      const outerRing = new THREE.Mesh(
        new THREE.CylinderGeometry(1.18, 1.32, 0.22, 48),
        steelMat
      );
      outerRing.position.y = -0.13;
      outerRing.receiveShadow = true;
      pedestalGroup.add(outerRing);

      const lipRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.16, 0.028, 12, 64),
        new THREE.MeshStandardMaterial({
          color: 0x3b5375,
          metalness: 0.85,
          roughness: 0.25,
        })
      );
      lipRing.rotation.x = Math.PI / 2;
      lipRing.position.y = -0.02;
      pedestalGroup.add(lipRing);

      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x4cc9f0,
        emissive: 0x4cc9f0,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      });
      ledMatRef.current = ledMat;
      const orangeLedMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xf97316,
        emissiveIntensity: 1.35,
        roughness: 0.2,
      });
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const stud = new THREE.Mesh(
          new THREE.BoxGeometry(0.085, 0.032, 0.045),
          i % 4 === 0 ? orangeLedMat : ledMat
        );
        stud.position.set(
          Math.cos(angle) * 1.21,
          -0.09,
          Math.sin(angle) * 1.21
        );
        stud.lookAt(0, -0.09, 0);
        pedestalGroup.add(stud);
      }

      const iceSlab = new THREE.Mesh(
        new THREE.CylinderGeometry(1.06, 1.12, 0.06, 36),
        new THREE.MeshPhysicalMaterial({
          color: 0xd9efff,
          roughness: 0.26,
          metalness: 0.04,
          clearcoat: 0.65,
          clearcoatRoughness: 0.22,
        })
      );
      iceSlab.position.y = -0.03;
      iceSlab.receiveShadow = true;
      pedestalGroup.add(iceSlab);

      const crystalMat = new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        roughness: 0.14,
        metalness: 0.05,
        transmission: 0.42,
        thickness: 0.6,
        clearcoat: 0.9,
      });
      const shardDefs = [
        { x: -0.92, z: -0.35, h: 0.34, r: 0.1, tilt: 0.22 },
        { x: -0.8, z: -0.58, h: 0.22, r: 0.075, tilt: -0.18 },
        { x: 0.9, z: -0.38, h: 0.38, r: 0.11, tilt: -0.25 },
        { x: 0.78, z: 0.56, h: 0.2, r: 0.07, tilt: 0.2 },
        { x: -0.85, z: 0.48, h: 0.24, r: 0.08, tilt: -0.15 },
      ];
      shardDefs.forEach((s, idx) => {
        const shard = new THREE.Mesh(
          new THREE.ConeGeometry(s.r, s.h, 5),
          crystalMat
        );
        shard.position.set(s.x, s.h * 0.42 - 0.04, s.z);
        shard.rotation.set(s.tilt, idx * 1.1, s.tilt * 0.8);
        shard.castShadow = true;
        shard.receiveShadow = true;
        pedestalGroup.add(shard);
      });

      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(6, 48),
        new THREE.ShadowMaterial({ opacity: 0.38 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.24;
      floor.receiveShadow = true;
      scene.add(floor);

      // Drifting Frost Motes
      const snowCount = 90;
      const snowPos = new Float32Array(snowCount * 3);
      const snowSpeed = new Float32Array(snowCount);
      for (let i = 0; i < snowCount; i++) {
        snowPos[i * 3] = (Math.random() - 0.5) * 4.8;
        snowPos[i * 3 + 1] = Math.random() * 3.4;
        snowPos[i * 3 + 2] = (Math.random() - 0.5) * 4.2;
        snowSpeed[i] = 0.16 + Math.random() * 0.24;
      }
      const snowGeo = new THREE.BufferGeometry();
      snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
      const snowMat = new THREE.PointsMaterial({
        color: 0xe0f2fe,
        size: 0.032,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      });
      const snowPoints = new THREE.Points(snowGeo, snowMat);
      scene.add(snowPoints);

      applyBackdropTheme("glacier-night");

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.enablePan = false;
      controls.minDistance = 1.45;
      controls.maxDistance = 5.4;
      controls.minPolarAngle = Math.PI * 0.18;
      controls.maxPolarAngle = Math.PI * 0.52;
      controls.target.set(...CAMERA_PRESETS["hero-front"].target);
      controls.update();
      controlsRef.current = controls;

      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = Math.max(260, entry.contentRect.width);
          const h = Math.max(300, entry.contentRect.height);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      });
      ro.observe(container);

      const clock = new THREE.Clock();
      let rafId = 0;
      const animate = () => {
        rafId = requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        const tNow = clock.elapsedTime;

        if (mixerRef.current) {
          mixerRef.current.update(dt);
        }
        if (cosmeticRigRef.current) {
          cosmeticRigRef.current.update(tNow);
        }

        // Real-time pixel-sharp Eye Blink + Pupil Gaze + Clay Lip-Sync
        const lofiMesh = lofiMeshRef.current;
        const fu = facialUniformsRef.current;

        const bs = blinkStateRef.current;
        if (bs.blinkProgress < 0 && tNow >= bs.nextBlinkAt) {
          bs.blinkProgress = 0;
        }
        if (bs.blinkProgress >= 0) {
          bs.blinkProgress += dt / 0.19;
          if (bs.blinkProgress >= 1) {
            bs.blinkProgress = -1;
            fu.uBlink.value = 0;
            bs.nextBlinkAt = tNow + 2.6 + Math.random() * 2.4;
          } else {
            fu.uBlink.value = Math.sin(bs.blinkProgress * Math.PI);
          }
        }

        const gs = gazeStateRef.current;
        if (!gs.pointerActive && tNow >= gs.nextShiftAt) {
          const patterns: Array<[number, number]> = [
            [0.0, 0.0],
            [-0.72, 0.05],
            [0.72, 0.08],
            [0.0, 0.35],
            [-0.45, -0.15],
            [0.45, 0.12],
          ];
          const pick = patterns[Math.floor(Math.random() * patterns.length)];
          gs.targetX = pick[0];
          gs.targetY = pick[1];
          gs.nextShiftAt = tNow + 1.5 + Math.random() * 2.0;
        }
        const eyeLerp = Math.min(1, dt * 8.5);
        fu.uEyeLook.value.x += (gs.targetX - fu.uEyeLook.value.x) * eyeLerp;
        fu.uEyeLook.value.y += (gs.targetY - fu.uEyeLook.value.y) * eyeLerp;

        if (lofiMesh?.morphTargetInfluences) {
          const sp = speechStateRef.current;
          let targetOpen = 0;
          let targetPucker = 0;
          let targetWidth = 0.72;

          if (sp.active) {
            sp.elapsed += dt;
            if (sp.elapsed >= sp.duration) {
              sp.active = false;
              setIsSpeaking(false);
            } else {
              const progress = sp.elapsed / sp.duration;
              const idx = Math.min(
                sp.syllables.length - 1,
                Math.floor(progress * sp.syllables.length)
              );
              const syl = sp.syllables[idx] || { open: 0.7, pucker: 0.2 };
              const subPhase = (progress * sp.syllables.length) % 1;
              const pulse = Math.sin(subPhase * Math.PI);
              targetOpen = syl.open * pulse;
              targetPucker = syl.pucker * pulse;
              targetWidth = syl.pucker > 0.5 ? 0.32 : 0.86;
            }
          } else if (activeAnimNameRef.current === "dance_01") {
            targetOpen = Math.max(0, Math.sin(tNow * 6.0)) * 0.52;
            targetWidth = 0.85;
          }

          const lerpK = Math.min(1, dt * 20);
          lofiMesh.morphTargetInfluences[0] +=
            (targetOpen - lofiMesh.morphTargetInfluences[0]) * lerpK;
          lofiMesh.morphTargetInfluences[1] +=
            (targetPucker - lofiMesh.morphTargetInfluences[1]) * lerpK;
          fu.uMouthOpen.value = lofiMesh.morphTargetInfluences[0];
          fu.uMouthWidth.value += (targetWidth - fu.uMouthWidth.value) * lerpK;
        }

        const burst = burstEnergyRef.current;
        if (burst > 0.001) {
          burstEnergyRef.current = Math.max(0, burst - dt * 0.45);
        }
        const posAttr = snowGeo.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < snowCount; i++) {
          let y = posAttr.getY(i) - dt * (snowSpeed[i] + burst * 1.4);
          let x = posAttr.getX(i) + Math.sin(tNow + i) * dt * 0.06;
          if (y < -0.1) {
            y = 3.2;
            x = (Math.random() - 0.5) * 4.6;
          }
          posAttr.setXYZ(i, x, y, posAttr.getZ(i));
        }
        posAttr.needsUpdate = true;

        controls.update();
        renderer.render(scene, camera);
      };
      animate();

      return () => {
        cancelAnimationFrame(rafId);
        ro.disconnect();
        controls.dispose();
        if (bgTexRef.current) bgTexRef.current.dispose();
        envRT.dispose();
        pmrem.dispose();
        snowGeo.dispose();
        snowMat.dispose();
        renderer.dispose();
      };
    }, []);

    // 2. Load / Swap the active Starter 3D PBR GLB whenever archetype changes!
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;
      let cancelled = false;

      // Remove previous model cleanly
      if (activeModelGroupRef.current) {
        scene.remove(activeModelGroupRef.current);
        activeModelGroupRef.current = null;
      }
      if (cosmeticRigRef.current?.orbitRoot) {
        scene.remove(cosmeticRigRef.current.orbitRoot);
        cosmeticRigRef.current = null;
      }
      if (mixerRef.current) {
        mixerRef.current.stopAllAction();
        mixerRef.current = null;
      }
      actionsRef.current = {};
      currentActionRef.current = null;
      lofiMeshRef.current = null;
      setModelReady(false);
      setLoadError(null);
      setLoadingProgress(8);

      const starterDef = getStarterById(archetype);
      const loader = new GLTFLoader();

      loader.load(
        starterDef.glbPath,
        (gltf) => {
          if (cancelled || !sceneRef.current) return;
          const model = gltf.scene;
          model.updateMatrixWorld(true);

          // Mount razor-sharp Official 3D Sui Emblem onto Spine02 while still in bind T-pose!
          let spine02: THREE.Bone | null = null;
          model.traverse((obj) => {
            if ((obj as THREE.Bone).isBone && obj.name === "Spine02") {
              spine02 = obj as THREE.Bone;
            }
            if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
              const sk = obj as THREE.SkinnedMesh;
              attachCalibratedFacialRig(
                sk,
                facialUniformsRef.current,
                STARTER_FACIAL_CALIBRATION[archetype],
                starterDef.slug
              );
              lofiMeshRef.current = sk;
            }
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              mesh.castShadow = true;
              mesh.receiveShadow = true;
              // Preserve genuine Tripo PBR maps (normal + ORM) with subtle studio env lift
              const mats = Array.isArray(mesh.material)
                ? mesh.material
                : [mesh.material];
              mats.forEach((m) => {
                if (m && "envMapIntensity" in m) {
                  const std = m as THREE.MeshStandardMaterial;
                  std.envMapIntensity = 0.9;
                  std.needsUpdate = true;
                }
              });
            }
          });

          const emblemCfg = STARTER_EMBLEM_PLACEMENTS[archetype];
          const suiPin = createOfficialSuiEmblem3D(emblemCfg.size);
          if (spine02) {
            attachToBoneInBindPose(
              spine02,
              suiPin,
              emblemCfg.pos,
              new THREE.Euler(emblemCfg.rotX, emblemCfg.rotY, 0, "YXZ")
            );
          }

          // Attach all 4 physical 3D Wardrobe Cosmetics (zero credits, instant switching!)
          const cRig = createCosmeticRig(model, archetype);
          cRig.setVisibleCosmetic(previewCosmeticRef.current);
          cosmeticRigRef.current = cRig;
          sceneRef.current.add(cRig.orbitRoot);

          // Rotate -90 deg around Y so +X facing Tripo GLB looks directly toward camera (+Z)
          model.rotation.y = -Math.PI / 2;

          const rawBox = new THREE.Box3().setFromObject(model);
          const rawSize = rawBox.getSize(new THREE.Vector3());
          const scale = rawSize.y > 0.001 ? 1.76 / rawSize.y : 1;
          model.scale.setScalar(scale);

          model.updateMatrixWorld(true);
          const scaledBox = new THREE.Box3().setFromObject(model);
          const center = scaledBox.getCenter(new THREE.Vector3());
          model.position.x -= center.x;
          model.position.z -= center.z;
          model.position.y -= scaledBox.min.y;

          const wrapper = new THREE.Group();
          wrapper.add(model);
          sceneRef.current.add(wrapper);
          activeModelGroupRef.current = wrapper;

          const mixer = new THREE.AnimationMixer(model);
          mixerRef.current = mixer;
          const map: Record<string, THREE.AnimationAction> = {};
          gltf.animations.forEach((clip) => {
            map[clip.name] = mixer.clipAction(clip);
          });
          actionsRef.current = map;

          const startAction =
            map[activeAnimNameRef.current] ||
            map["idle"] ||
            Object.values(map)[0];
          if (startAction) {
            startAction.reset().play();
            currentActionRef.current = startAction;
          }

          setLoadingProgress(100);
          setModelReady(true);
        },
        (evt) => {
          if (evt.total > 0 && !cancelled) {
            setLoadingProgress(
              Math.min(99, Math.round((evt.loaded / evt.total) * 100))
            );
          }
        },
        (err) => {
          if (!cancelled) {
            setLoadError(
              err instanceof Error
                ? err.message
                : `Failed to load ${starterDef.glbPath}`
            );
          }
        }
      );

      return () => {
        cancelled = true;
      };
    }, [archetype]);

    return (
      <div className="console-module rounded-xl p-3 flex flex-col gap-3">
        {/* Top Bezel */}
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
            <span className="font-display text-xs font-bold tracking-[0.14em] text-sky-200 uppercase truncate">
              [{companionName.toUpperCase()}] // {starter.name}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="font-mono-tech text-[10px] whitespace-nowrap px-2 py-0.5 rounded bg-slate-950/80 border border-slate-700/80 text-orange-300">
              LV.{level} · {mood}
            </span>
            <button
              type="button"
              onClick={() => applyCameraPreset("hero-front")}
              title="Reset 3D Camera"
              className="p-1.5 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-sky-300 hover:border-sky-500/60 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 3D WebGL Viewport Well */}
        <div className="console-well relative rounded-lg overflow-hidden aspect-[4/4.3] w-full">
          <div
            ref={mountRef}
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
              const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
              gazeStateRef.current.pointerActive = true;
              gazeStateRef.current.targetX = Math.max(
                -0.9,
                Math.min(0.9, -nx * 0.9)
              );
              gazeStateRef.current.targetY = Math.max(
                -0.6,
                Math.min(0.6, ny * 0.6)
              );
            }}
            onPointerLeave={() => {
              gazeStateRef.current.pointerActive = false;
            }}
            className="w-full h-full cursor-grab active:cursor-grabbing"
          />

          {/* Corner Framing Brackets */}
          <div className="pointer-events-none absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 border-sky-400/50" />
          <div className="pointer-events-none absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 border-sky-400/50" />
          <div className="pointer-events-none absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 border-orange-400/50" />
          <div className="pointer-events-none absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 border-orange-400/50" />

          {/* Top-left subtle telemetry overlay */}
          <div className="pointer-events-none absolute top-3 left-3.5 flex flex-col gap-0.5 font-mono-tech text-[10px] text-sky-200/85">
            <span>H3.5 PBR · RIG V1.0 · OFFICIAL 3D SUI PIN</span>
            <span>
              GEAR: {activeCosmeticDef.name.toUpperCase()}
              {isPreviewingLocked ? " (TRY-ON PREVIEW)" : ""}
            </span>
          </div>

          {isPreviewingLocked && (
            <div className="pointer-events-none absolute top-3 right-3.5 font-mono-tech text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/70 text-amber-200">
              TRY-ON · UNLOCKS LV.{activeCosmeticDef.requiredLevel}
            </div>
          )}

          {/* Bottom-left CLAY III Arcade Live Stats Plate */}
          <div className="pointer-events-none absolute bottom-3 left-3.5 bg-slate-950/80 border border-slate-700/75 rounded px-2.5 py-1.5 font-mono-tech text-[10px] leading-tight">
            <div className="text-sky-300 font-bold tracking-wider mb-0.5">
              [{companionName.toUpperCase()}]
            </div>
            <div className="text-slate-200">
              STAMINA:{" "}
              <span className="text-orange-400">
                {formatStatTenths(stamina)}
              </span>{" "}
              · SPEED:{" "}
              <span className="text-sky-300">{formatStatTenths(speed)}</span> ·
              IQ:{" "}
              <span className="text-emerald-400">
                {formatStatTenths(intelligence)}
              </span>
            </div>
          </div>

          {/* Loading / Error State */}
          {!modelReady && !loadError && (
            <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="w-10 h-10 rounded-full border-2 border-sky-400/30 border-t-sky-400 animate-spin" />
              <div className="font-mono-tech text-xs text-sky-200">
                LOADING {starter.name} PBR 3D... {loadingProgress}%
              </div>
              <div className="w-44 h-1.5 bg-slate-800 rounded overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-orange-400 transition-all"
                  style={{ width: `${Math.max(10, loadingProgress)}%` }}
                />
              </div>
            </div>
          )}

          {loadError && (
            <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center p-4 text-center">
              <p className="font-mono-tech text-xs text-rose-400">
                {loadError}
              </p>
            </div>
          )}
        </div>

        {/* Arcade Animation Keycaps */}
        <div className="grid grid-cols-4 gap-2">
          {ANIM_LABELS.map((item) => {
            const active = activeAnimation === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectAnimation(item.id);
                  switchAnimation(item.id, item.id === "dance_01");
                }}
                className={`keycap-btn rounded-md py-2 px-2 text-center font-display text-xs font-bold tracking-wider ${
                  active
                    ? "keycap-orange"
                    : "bg-slate-800/90 text-slate-200 border border-slate-600/80 hover:border-sky-400/70"
                }`}
              >
                <div className="font-mono-tech text-[9px] opacity-70">
                  {item.keyHint}
                </div>
                <div>{item.label}</div>
              </button>
            );
          })}
        </div>

        {/* Live Lofi Speech Comms Subtitles */}
        {isSpeaking && spokenLine && (
          <div className="console-well rounded-lg px-3 py-2 border-orange-400/60">
            <div className="flex items-center gap-1.5 font-mono-tech text-[9px] text-orange-300 uppercase tracking-wider">
              <span className="h-1.5 w-1.5 rounded-full bg-orange-400 animate-ping" />
              MYLOFI COMMS · LIP-SYNC ACTIVE
            </div>
            <div className="text-xs font-medium text-slate-100 mt-0.5 line-clamp-2">
              &ldquo;{spokenLine}&rdquo;
            </div>
          </div>
        )}

        {/* Lip-Sync Speech & Voice Bar */}
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <button
            type="button"
            onClick={() => {
              applyCameraPreset("closeup-face");
              blinkStateRef.current.blinkProgress = 0;
              startLipSyncSpeech(starter.greeting);
            }}
            className={`keycap-btn rounded-md py-2 px-3 font-display text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-2 ${
              isSpeaking
                ? "keycap-cyan"
                : "bg-slate-800/95 border border-sky-500/50 text-sky-200 hover:border-sky-400"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            {isSpeaking ? "SPEAKING + BLINKING..." : "05 // SAY HI + BLINK"}
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !voiceEnabled;
              setVoiceEnabled(next);
              if (
                !next &&
                typeof window !== "undefined" &&
                "speechSynthesis" in window
              ) {
                window.speechSynthesis.cancel();
              }
            }}
            title={
              voiceEnabled
                ? "Mute Browser TTS Voice"
                : "Enable Browser TTS Voice"
            }
            className={`keycap-btn rounded-md px-3 py-2 font-mono-tech text-[10px] font-bold flex items-center gap-1.5 border ${
              voiceEnabled
                ? "bg-emerald-950/70 border-emerald-400/70 text-emerald-300"
                : "bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200"
            }`}
          >
            {voiceEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            {voiceEnabled ? "TTS ON" : "TTS OFF"}
          </button>
        </div>

        {/* Camera Angle & Lighting Controls */}
        <div className="console-well rounded-lg p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tech text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <Camera className="w-3 h-3 text-sky-400" /> CAMERA
            </span>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ["hero-front", "FRONT"],
                  ["closeup-face", "FACE"],
                  ["low-hero", "HERO"],
                  ["three-quarter", "3/4"],
                ] as Array<[CameraAnglePreset, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => applyCameraPreset(id)}
                  className={`font-mono-tech text-[10px] px-2 py-0.5 rounded border transition-colors ${
                    cameraPreset === id
                      ? "bg-sky-500/20 border-sky-400 text-sky-200"
                      : "bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tech text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-orange-400" /> HABITAT
            </span>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ["glacier-night", "GLACIER"],
                  ["aurora-peak", "AURORA"],
                  ["sui-vault", "VAULT"],
                  ["cryo-sunset", "SUNSET"],
                ] as Array<[StageBackdropTheme, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => applyBackdropTheme(id)}
                  className={`font-mono-tech text-[10px] px-2 py-0.5 rounded border transition-colors ${
                    backdropTheme === id
                      ? "bg-orange-500/20 border-orange-400 text-orange-200"
                      : "bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Hardware Meter Strip */}
        <div className="flex items-center justify-between px-1 pt-0.5">
          <div className="flex items-center gap-1">
            {[
              { color: "bg-rose-500", on: true },
              { color: "bg-orange-500", on: true },
              { color: "bg-amber-400", on: modelReady },
              { color: "bg-sky-400", on: Boolean(walrusReady) },
              { color: "bg-emerald-400", on: Boolean(suiReady) },
            ].map((seg, i) => (
              <span
                key={i}
                className={`h-2.5 w-3.5 rounded-[2px] border border-slate-950 transition-opacity ${
                  seg.color
                } ${
                  seg.on
                    ? "opacity-100 shadow-[0_0_6px_rgba(56,189,248,0.45)]"
                    : "opacity-25"
                }`}
              />
            ))}
          </div>
          <span className="font-mono-tech text-[10px] text-slate-400">
            DRAG 360° · MOVE CURSOR FOR EYE TRACKING
          </span>
        </div>
      </div>
    );
  }
);
