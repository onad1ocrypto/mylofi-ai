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
  buildCleanCompanionClips,
  type ExpressiveBoneName,
  type ExpressiveBoneRig,
} from "@/lib/lofi-animations";
import { yetiVoice } from "@/lib/yeti-voice-audio";
import { DEFAULT_LANGUAGE, UI_STRINGS, type AppLanguage } from "@/lib/i18n";
import {
  Camera,
  Menu,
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
  isThinking?: boolean;
  walrusReady?: boolean;
  suiReady?: boolean;
  walletAddress?: string;
  language?: AppLanguage;
  starterMenuOpen?: boolean;
  onToggleStarterMenu?: () => void;
}

const CAMERA_PRESETS: Record<
  CameraAnglePreset,
  { pos: [number, number, number]; target: [number, number, number]; fov: number }
> = {
  "hero-front": { pos: [0, 1.24, 3.45], target: [0, 0.90, 0], fov: 35 },
  "closeup-face": { pos: [0.14, 1.48, 1.72], target: [0, 1.39, 0], fov: 30 },
  "low-hero": { pos: [-0.82, 0.74, 2.82], target: [0, 1.0, 0], fov: 36 },
  "three-quarter": { pos: [1.62, 1.28, 2.88], target: [0, 0.92, 0], fov: 34 },
};

const BACKDROP_THEMES: Record<
  StageBackdropTheme,
  {
    imageUrl: string;
    fallbackTop: string;
    fallbackBottom: string;
    fogColor: number;
    keyColor: number;
    keyIntensity: number;
    rimColor: number;
    rimIntensity: number;
    fillColor: number;
    fillIntensity: number;
    ledHex: number;
    underHex: number;
  }
> = {
  "glacier-night": {
    imageUrl: "/backdrops/glacier_night.jpg",
    fallbackTop: "#061024",
    fallbackBottom: "#17345e",
    fogColor: 0x0b1a34,
    keyColor: 0xfff5e8,
    keyIntensity: 2.25,
    rimColor: 0x67d4ff,
    rimIntensity: 2.35,
    fillColor: 0xfdba74,
    fillIntensity: 0.62,
    ledHex: 0x38bdf8,
    underHex: 0x7dd3fc,
  },
  "aurora-peak": {
    imageUrl: "/backdrops/aurora_peak.jpg",
    fallbackTop: "#041620",
    fallbackBottom: "#0f424f",
    fogColor: 0x08222d,
    keyColor: 0xf4fffc,
    keyIntensity: 2.15,
    rimColor: 0x34f5c5,
    rimIntensity: 2.55,
    fillColor: 0x38bdf8,
    fillIntensity: 0.72,
    ledHex: 0x2dd4bf,
    underHex: 0x5eead4,
  },
  "sui-vault": {
    imageUrl: "/backdrops/sui_vault.jpg",
    fallbackTop: "#050f28",
    fallbackBottom: "#123878",
    fogColor: 0x091b3d,
    keyColor: 0xf2f8ff,
    keyIntensity: 2.2,
    rimColor: 0x5aa9ff,
    rimIntensity: 2.6,
    fillColor: 0x93c5fd,
    fillIntensity: 0.68,
    ledHex: 0x4da2ff,
    underHex: 0x60a5fa,
  },
  "cryo-sunset": {
    imageUrl: "/backdrops/cryo_sunset.jpg",
    fallbackTop: "#1a0e29",
    fallbackBottom: "#5c2a40",
    fogColor: 0x26152f,
    keyColor: 0xffe0ba,
    keyIntensity: 2.4,
    rimColor: 0xfb923c,
    rimIntensity: 2.5,
    fillColor: 0x60a5fa,
    fillIntensity: 0.68,
    ledHex: 0xfb923c,
    underHex: 0xfdba74,
  },
};

function createSoftFallbackBackdrop(topHex: string, bottomHex: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, topHex);
  grad.addColorStop(1, bottomHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a subtle tactile micro-frost grain bump/roughness map for the collector snow deck
 * so studio rim lights shimmer cleanly across packed snow instead of looking like flat plastic.
 */
function createFrostMicroTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(S, S);
  const d = img.data;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < S * S; i++) {
    const v = 175 + Math.floor(rand() * 80);
    d[i * 4] = v;
    d[i * 4 + 1] = v;
    d[i * 4 + 2] = v;
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/**
 * Soft radial contact shadow decal right beneath both Yeti boots for museum-grade grounding.
 */
function createContactShadowTexture(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(S / 2, S / 2, 14, S / 2, S / 2, S * 0.48);
  grad.addColorStop(0, "rgba(8, 22, 46, 0.48)");
  grad.addColorStop(0.45, "rgba(10, 28, 56, 0.24)");
  grad.addColorStop(1, "rgba(10, 28, 56, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

function createSoftSnowParticleTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255, 255, 255, 0.96)");
  grad.addColorStop(0.35, "rgba(218, 242, 255, 0.62)");
  grad.addColorStop(1, "rgba(186, 230, 253, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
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

    // Full-width chunky Lofi Yeti clay jaw & wide blue lip hinge (stretches across full wide Yeti mouth!)
    if (
      x > cal.lipFrontStart &&
      y > cal.lipMinY &&
      y < cal.lipMaxY &&
      Math.abs(z) < 0.072
    ) {
      const frontMask = smoothstep(cal.lipFrontStart, cal.lipFrontFull, x);
      // Wide cartoon Yeti width mask matching Lofi's iconic wide lips (-0.062..+0.062)
      const widthMask = 1 - smoothstep(0.048, 0.069, Math.abs(z));

      if (y <= cal.lipSeamY) {
        // Chunky lower blue lip & soft clay chin drop together cleanly (no thin human lip pinch!)
        const lowerBell =
          smoothstep(cal.lipMinY, cal.lipSeamY - 0.015, y) *
          (1 - smoothstep(cal.lipSeamY - 0.002, cal.lipSeamY + 0.001, y));
        dyOpen = -lowerBell * 0.0135 * widthMask * frontMask;
        dxOpen = -lowerBell * 0.0014 * widthMask * frontMask;
      } else {
        // Subtle upper blue clay lip lift
        const upperBell =
          smoothstep(cal.lipSeamY, cal.lipSeamY + 0.005, y) *
          (1 - smoothstep(cal.lipMaxY - 0.009, cal.lipMaxY, y));
        dyOpen = upperBell * 0.0042 * widthMask * frontMask;
        dxOpen = upperBell * 0.0012 * widthMask * frontMask;
      }

      // Gentle wide cartoon smile/ooh stretch along corners
      const lipBand =
        smoothstep(cal.lipSeamY - 0.022, cal.lipSeamY - 0.008, y) *
        (1 - smoothstep(cal.lipSeamY + 0.008, cal.lipMaxY, y));
      const puckMask = lipBand * frontMask * widthMask;
      dxPuck = 0.0032 * puckMask;
      dzPuck = -z * 0.075 * puckMask;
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

            float isWhite = smoothstep(0.34, 0.50, lum) * (1.0 - smoothstep(0.10, 0.20, sat));
            float isDarkPupil = 1.0 - smoothstep(0.05, 0.15, lum);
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

          // === 2. WIDE CARTOON LOFI YETI CLAY MOUTH (MATCHES ICONIC WIDE BLUE LIPS!) ===
          if (uMouthOpen > 0.02 && vBindPos.x > ${lipMinX} && vBindPos.y > ${lipMinY} && vBindPos.y < ${lipMaxY} && abs(vBindPos.z) < 0.068) {
            // Follow Lofi's exact wide horizontal cartoon lip crease corner-to-corner
            float zNorm = vBindPos.z / 0.056;
            float seamY = ${lipSeamY} + 0.0024 * zNorm * zNorm;

            // Wide chunky cartoon Yeti mouth spanning almost the full sculpted blue lips (NOT a tiny human oval!)
            float halfW = mix(0.046, 0.056, uMouthWidth) * (0.82 + 0.18 * smoothstep(0.02, 0.45, uMouthOpen));
            float halfH = 0.0014 + uMouthOpen * 0.0098;

            // Centered tightly on Lofi's exact sculpted lip groove so both chunky blue clay lips stay fully intact
            float xNorm = abs(vBindPos.z) / max(0.008, halfW);
            float mouthCenterY = seamY - halfH * 0.10;
            float yNorm = (vBindPos.y - mouthCenterY) / max(0.0012, halfH);

            // Wide superellipse (x^3.4 + y^2.0) keeps full cartoon width across Lofi's big blue lips & rounds neatly at corners
            float seDist = pow(pow(xNorm, 3.4) + pow(abs(yNorm), 2.0), 0.45);

            float insideMouth = 1.0 - smoothstep(0.88, 1.0, seDist);
            float lipBevel = (1.0 - smoothstep(0.94, 1.16, seDist)) * (1.0 - insideMouth);

            // Deep linear-space navy-indigo cavity so bright 3-point studio lighting renders a true recessed cartoon interior
            vec3 deepCavity = vec3(0.006, 0.011, 0.032);
            vec3 midCavity = vec3(0.018, 0.032, 0.072);
            vec3 innerCol = mix(midCavity, deepCavity, smoothstep(-0.6, 0.85, yNorm));

            // Subtle rounded cartoon white Yeti upper tooth bar peeking only on wide open vowels
            float toothMask = smoothstep(0.42, 0.64, yNorm) * (1.0 - smoothstep(0.64, 0.82, xNorm)) * smoothstep(0.46, 0.72, uMouthOpen);
            vec3 cartoonTeeth = vec3(0.74, 0.80, 0.88);
            innerCol = mix(innerCol, cartoonTeeth, toothMask * 0.88);

            // Crisp sculpted blue-clay lip rim shadow framing the separated chunky Yeti lips
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.46, lipBevel * smoothstep(0.02, 0.22, uMouthOpen));
            diffuseColor.rgb = mix(diffuseColor.rgb, innerCol, insideMouth);
          }`
        );
    };
    m.customProgramCacheKey = () => `mylofi-facial-yeti-v3-${cacheKey}`;
    m.needsUpdate = true;
  });

  return true;
}

// Neural TTS enabled (Gemini Free Puck -> xAI Grok TTS failover + subtle clay lip-sync)
const VOICE_FEATURE_ENABLED = true;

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
      isThinking = false,
      walrusReady,
      suiReady,
      walletAddress,
      language = DEFAULT_LANGUAGE,
      starterMenuOpen = false,
      onToggleStarterMenu,
    },
    ref
  ) {
    const t = UI_STRINGS[language];
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [loadingProgress, setLoadingProgress] = useState(0);
    const [modelReady, setModelReady] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [cameraPreset, setCameraPresetState] =
      useState<CameraAnglePreset>("hero-front");
    const [backdropTheme, setBackdropThemeState] =
      useState<StageBackdropTheme>("glacier-night");
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [voiceEnabled, setVoiceEnabled] = useState(VOICE_FEATURE_ENABLED);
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
    const expressiveRigRef = useRef<ExpressiveBoneRig>({});
    const isThinkingRef = useRef(false);
    isThinkingRef.current = isThinking;
    const expressiveBlendRef = useRef({
      think: 0,
      talk: 0,
      talkEnergy: 0,
      phase: 0,
    });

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
    const underLightRef = useRef<THREE.PointLight | null>(null);
    const ledMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
    const bgTexCacheRef = useRef<Partial<Record<StageBackdropTheme, THREE.Texture>>>({});
    const activeThemeRef = useRef<StageBackdropTheme>("glacier-night");
    const archetypeRef = useRef<StarterArchetypeId>(archetype);
    archetypeRef.current = archetype;
    const walletAddressRef = useRef<string | undefined>(walletAddress);
    walletAddressRef.current = walletAddress;
    const languageRef = useRef<AppLanguage>(language);
    languageRef.current = language;
    const burstEnergyRef = useRef(0);
    const previewCosmeticRef = useRef<CosmeticId>(previewCosmetic);
    previewCosmeticRef.current = previewCosmetic;

    const speechStateRef = useRef<{
      active: boolean;
      audioDriven: boolean;
      elapsed: number;
      duration: number;
      syllables: Array<{ open: number; pucker: number }>;
    }>({
      active: false,
      audioDriven: false,
      elapsed: 0,
      duration: 0,
      syllables: [],
    });
    const voiceEnabledRef = useRef(VOICE_FEATURE_ENABLED);
    voiceEnabledRef.current = VOICE_FEATURE_ENABLED && voiceEnabled;

    useEffect(() => {
      if (!VOICE_FEATURE_ENABLED) {
        yetiVoice.setEnabled(false);
        return;
      }
      yetiVoice.bindGlobalUnlock();
      yetiVoice.setEnabled(voiceEnabled);
    }, [voiceEnabled]);

    const starter = getStarterById(archetype);
    const activeCosmeticDef = getCosmeticById(previewCosmetic);

    const startLipSyncSpeech = (line: string, forceAudio?: boolean) => {
      const clean = line.trim();
      if (!clean) return;
      const tokens = clean.match(/[aeiouy]+|[^aeiouy\s]+/gi) || ["a", "o", "a"];
      const syllables = tokens.slice(0, 48).map((tok) => {
        const lower = tok.toLowerCase();
        if (/[ou]/.test(lower)) return { open: 0.62, pucker: 0.85 };
        if (/[aei]/.test(lower)) return { open: 0.88, pucker: 0.16 };
        if (/[pbmfv]/.test(lower)) return { open: 0.08, pucker: 0.3 };
        return { open: 0.42, pucker: 0.25 };
      });
      const fallbackDuration = Math.max(1.8, Math.min(7.5, syllables.length * 0.145));
      const shouldAudio =
        VOICE_FEATURE_ENABLED &&
        (forceAudio !== undefined ? forceAudio : voiceEnabledRef.current);

      speechStateRef.current = {
        active: true,
        audioDriven: false,
        elapsed: 0,
        duration: fallbackDuration,
        syllables,
      };
      setSpokenLine(clean);
      setIsSpeaking(true);

      if (shouldAudio) {
        yetiVoice.speak({
          text: clean,
          archetype: archetypeRef.current,
          walletAddress: walletAddressRef.current,
          language: languageRef.current,
          forcePlay: forceAudio === true,
          onAudioStart: (audioDur) => {
            speechStateRef.current.active = true;
            speechStateRef.current.audioDriven = true;
            speechStateRef.current.elapsed = 0;
            speechStateRef.current.duration = Math.max(0.8, audioDur + 0.15);
            setIsSpeaking(true);
          },
          onAudioEnd: () => {
            speechStateRef.current.active = false;
            speechStateRef.current.audioDriven = false;
            setIsSpeaking(false);
          },
        });
      }
    };

    const applyBackdropTheme = (theme: StageBackdropTheme) => {
      setBackdropThemeState(theme);
      activeThemeRef.current = theme;
      const scene = sceneRef.current;
      if (!scene) return;
      const cfg = BACKDROP_THEMES[theme];
      scene.fog = new THREE.FogExp2(cfg.fogColor, 0.042);

      // Apply cached Pixar backdrop immediately or load cleanly from /backdrops/
      const cached = bgTexCacheRef.current[theme];
      if (cached) {
        scene.background = cached;
      } else {
        scene.background = createSoftFallbackBackdrop(
          cfg.fallbackTop,
          cfg.fallbackBottom
        );
        const texLoader = new THREE.TextureLoader();
        texLoader.load(cfg.imageUrl, (loadedTex) => {
          loadedTex.colorSpace = THREE.SRGBColorSpace;
          loadedTex.minFilter = THREE.LinearMipmapLinearFilter;
          loadedTex.magFilter = THREE.LinearFilter;
          loadedTex.generateMipmaps = true;
          bgTexCacheRef.current[theme] = loadedTex;
          if (sceneRef.current && activeThemeRef.current === theme) {
            sceneRef.current.background = loadedTex;
          }
        });
      }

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
      if (underLightRef.current) {
        underLightRef.current.color.setHex(cfg.underHex);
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

      // Jump is a clean one-shot joyful hop (returns gently to idle instead of looping wildly!)
      if (clip === "jump") {
        nextAction.setLoop(THREE.LoopOnce, 1);
        nextAction.clampWhenFinished = true;
      } else {
        nextAction.setLoop(THREE.LoopRepeat, Infinity);
        nextAction.clampWhenFinished = false;
      }

      if (currentActionRef.current && currentActionRef.current !== nextAction) {
        nextAction.reset();
        nextAction.enabled = true;
        nextAction.setEffectiveWeight(1);
        nextAction.setEffectiveTimeScale(1);
        nextAction.play();
        currentActionRef.current.crossFadeTo(nextAction, 0.32, false);
        currentActionRef.current = nextAction;
      } else if (!currentActionRef.current || clip === "jump") {
        nextAction.reset();
        nextAction.enabled = true;
        nextAction.setEffectiveWeight(1);
        nextAction.setEffectiveTimeScale(1);
        nextAction.play();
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

    // Sync animation changes (only if not already active to avoid double-triggering SFX/resets)
    useEffect(() => {
      if (
        modelReady &&
        currentActionRef.current !== actionsRef.current[activeAnimation]
      ) {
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

      const width = Math.max(260, container.clientWidth);
      const height = Math.max(160, container.clientHeight);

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

      const fillLight = new THREE.PointLight(0xfb923c, 0.68, 7.5);
      fillLight.position.set(1.6, 0.9, 2.0);
      scene.add(fillLight);
      fillLightRef.current = fillLight;

      // Soft icy under-bounce light reflecting up from the showcase deck
      const underLight = new THREE.PointLight(0x7dd3fc, 0.52, 4.2);
      underLight.position.set(0, 0.14, 0.95);
      scene.add(underLight);
      underLightRef.current = underLight;

      // === Museum-Grade High-Poly Collector Showcase Plinth (Zero Crude Primitives) ===
      const pedestalGroup = new THREE.Group();
      scene.add(pedestalGroup);

      // 1. Sleek Low-Profile Frosted Collector Turntable Plinth (96-segment machined Lathe)
      const baseProfile = [
        new THREE.Vector2(0.0, -0.145),
        new THREE.Vector2(0.96, -0.145),
        new THREE.Vector2(0.98, -0.125),
        new THREE.Vector2(0.95, -0.075),
        new THREE.Vector2(0.91, -0.062),
        new THREE.Vector2(0.93, -0.028),
        new THREE.Vector2(0.88, -0.018),
        new THREE.Vector2(0.0, -0.018),
      ];
      const baseLatheGeo = new THREE.LatheGeometry(baseProfile, 96);
      const baseObsidianMat = new THREE.MeshPhysicalMaterial({
        color: 0x16263f,
        metalness: 0.65,
        roughness: 0.22,
        clearcoat: 0.85,
        clearcoatRoughness: 0.16,
      });
      const plinthBase = new THREE.Mesh(baseLatheGeo, baseObsidianMat);
      plinthBase.receiveShadow = true;
      pedestalGroup.add(plinthBase);

      // 2. Precision Recessed Diffused Light Halo Ring
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.5,
        roughness: 0.18,
      });
      ledMatRef.current = ledMat;

      const diffuserRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.928, 0.0085, 20, 128),
        ledMat
      );
      diffuserRing.rotation.x = Math.PI / 2;
      diffuserRing.position.y = -0.068;
      pedestalGroup.add(diffuserRing);

      // Brushed champagne-silver bezel lip framing the snow deck
      const trimBezel = new THREE.Mesh(
        new THREE.TorusGeometry(0.905, 0.011, 20, 128),
        new THREE.MeshStandardMaterial({
          color: 0xdbeafe,
          metalness: 0.88,
          roughness: 0.16,
        })
      );
      trimBezel.rotation.x = Math.PI / 2;
      trimBezel.position.y = -0.022;
      pedestalGroup.add(trimBezel);

      // 3. Tactile Micro-Frost Packed Snow Showcase Deck (harmonizes cleanly with Pixar snow)
      const frostTex = createFrostMicroTexture();
      const snowDeckProfile = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.80, 0.0),
        new THREE.Vector2(0.86, -0.005),
        new THREE.Vector2(0.895, -0.016),
        new THREE.Vector2(0.90, -0.024),
        new THREE.Vector2(0.0, -0.024),
      ];
      const snowDeckGeo = new THREE.LatheGeometry(snowDeckProfile, 96);
      const snowDeckMat = new THREE.MeshPhysicalMaterial({
        color: 0xecf5fd,
        roughness: 0.58,
        metalness: 0.02,
        bumpMap: frostTex,
        bumpScale: 0.0035,
        roughnessMap: frostTex,
        clearcoat: 0.3,
        clearcoatRoughness: 0.42,
      });
      const snowDeck = new THREE.Mesh(snowDeckGeo, snowDeckMat);
      snowDeck.receiveShadow = true;
      pedestalGroup.add(snowDeck);

      // 4. Soft Grounded Ambient Occlusion Contact Shadow right beneath both sneakers
      const contactShadowTex = createContactShadowTexture();
      const contactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.96, 0.96),
        new THREE.MeshBasicMaterial({
          map: contactShadowTex,
          transparent: true,
          depthWrite: false,
        })
      );
      contactShadow.rotation.x = -Math.PI / 2;
      contactShadow.position.y = 0.0025;
      pedestalGroup.add(contactShadow);

      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(6, 64),
        new THREE.ShadowMaterial({ opacity: 0.28 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.148;
      floor.receiveShadow = true;
      scene.add(floor);

      // 5. Delicate Cinematic Bokeh Snowflakes (subtle & atmospheric, never noisy)
      const snowCount = 64;
      const snowPos = new Float32Array(snowCount * 3);
      const snowSpeed = new Float32Array(snowCount);
      for (let i = 0; i < snowCount; i++) {
        snowPos[i * 3] = (Math.random() - 0.5) * 4.8;
        snowPos[i * 3 + 1] = Math.random() * 3.4;
        snowPos[i * 3 + 2] = (Math.random() - 0.5) * 3.8;
        snowSpeed[i] = 0.11 + Math.random() * 0.17;
      }
      const snowGeo = new THREE.BufferGeometry();
      snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
      const snowTex = createSoftSnowParticleTexture();
      const snowMat = new THREE.PointsMaterial({
        color: 0xf0f9ff,
        map: snowTex,
        size: 0.056,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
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
          const h = Math.max(160, entry.contentRect.height);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      });
      ro.observe(container);

      const clock = new THREE.Clock();
      const exprEuler = new THREE.Euler();
      const exprDeltaQ = new THREE.Quaternion();
      const exprStepQ = new THREE.Quaternion();
      const applyExpressiveAdditive = (
        rig: ExpressiveBoneRig,
        name: ExpressiveBoneName,
        rx: number,
        ry: number,
        rz: number
      ) => {
        const entry = rig[name];
        if (!entry) return;
        if (Math.abs(rx) + Math.abs(ry) + Math.abs(rz) < 0.0001) return;
        if (!entry.hasApplied) {
          entry.preApplyQuat.copy(entry.bone.quaternion);
          entry.hasApplied = true;
        }
        exprEuler.set(rx, ry, rz, "YXZ");
        exprDeltaQ.setFromEuler(exprEuler);
        exprStepQ
          .copy(entry.parentWorldQuatInv)
          .multiply(exprDeltaQ)
          .multiply(entry.parentWorldQuat)
          .multiply(entry.bone.quaternion)
          .normalize();
        entry.bone.quaternion.copy(exprStepQ);
      };

      const restoreExpressiveBones = (rig: ExpressiveBoneRig) => {
        for (const entry of Object.values(rig)) {
          if (entry && entry.hasApplied) {
            entry.bone.quaternion.copy(entry.preApplyQuat);
            entry.hasApplied = false;
          }
        }
      };

      let rafId = 0;
      const animate = () => {
        rafId = requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        const tNow = clock.elapsedTime;

        // Always restore any post-mixer additive rotations BEFORE mixer.update(dt)
        // so un-keyed bones (e.g. hands) can NEVER accumulate rotation across frames!
        restoreExpressiveBones(expressiveRigRef.current);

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
        if (isThinkingRef.current && !gs.pointerActive) {
          // Curious gentle upward-left glance while Frosty thinks through an answer
          gs.targetX = -0.45 + Math.sin(tNow * 1.4) * 0.12;
          gs.targetY = 0.34;
        } else if (speechStateRef.current.active && !gs.pointerActive) {
          // Warm eye contact toward the user while answering
          gs.targetX = Math.sin(tNow * 0.9) * 0.14;
          gs.targetY = 0.04;
        } else if (!gs.pointerActive && tNow >= gs.nextShiftAt) {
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
            if (sp.audioDriven && yetiVoice.isPlayingAudio()) {
              // Option B: Subtle, clay-friendly waveform lip-sync matched to neural voice
              const amp = yetiVoice.getLiveMouthAmplitude();
              targetOpen = Math.min(0.42, amp * 0.52);
              targetPucker = Math.max(0, Math.sin(tNow * 6.0)) * amp * 0.1;
              targetWidth = 0.72 + 0.12 * amp;
            } else if (sp.elapsed >= sp.duration) {
              sp.active = false;
              sp.audioDriven = false;
              setIsSpeaking(false);
            } else {
              const progress = sp.elapsed / sp.duration;
              const idx = Math.min(
                sp.syllables.length - 1,
                Math.floor(progress * sp.syllables.length)
              );
              const syl = sp.syllables[idx] || { open: 0.45, pucker: 0.12 };
              const subPhase = (progress * sp.syllables.length) % 1;
              const pulse = Math.sin(subPhase * Math.PI);
              targetOpen = syl.open * pulse * 0.42;
              targetPucker = syl.pucker * pulse * 0.18;
              targetWidth = syl.pucker > 0.5 ? 0.66 : 0.8;
            }
          }

          const lerpK = Math.min(1, dt * 16);
          lofiMesh.morphTargetInfluences[0] +=
            (targetOpen - lofiMesh.morphTargetInfluences[0]) * lerpK;
          lofiMesh.morphTargetInfluences[1] +=
            (targetPucker - lofiMesh.morphTargetInfluences[1]) * lerpK;
          fu.uMouthOpen.value = lofiMesh.morphTargetInfluences[0];
          fu.uMouthWidth.value += (targetWidth - fu.uMouthWidth.value) * lerpK;
        }

        // === Subtle Pixar-Grade Conversational Body Language (Thinking + Answering) ===
        // Runs right after mixer.update(dt) with smooth easing so Frosty feels genuinely alive
        // when composing and speaking an answer — never stiff and never wild/erratic.
        const eb = expressiveBlendRef.current;
        const animNow = activeAnimNameRef.current;
        const allowFullGestures = animNow === "idle";
        const allowHeadOnly = animNow === "idle" || animNow === "wave_goodbye_01";

        const wantThink = isThinkingRef.current && allowFullGestures ? 1 : 0;
        const wantTalk = speechStateRef.current.active && allowHeadOnly ? 1 : 0;

        eb.think += (wantThink - eb.think) * Math.min(1, dt * 4.5);
        eb.talk += (wantTalk - eb.talk) * Math.min(1, dt * (wantTalk ? 5.5 : 4.0));
        const liveMouth = Math.max(0, Math.min(1, fu.uMouthOpen.value));
        const targetTalkEnergy = wantTalk ? Math.max(0.22, liveMouth) : 0;
        eb.talkEnergy += (targetTalkEnergy - eb.talkEnergy) * Math.min(1, dt * 6.0);
        eb.talkEnergy = Math.max(0, Math.min(1, eb.talkEnergy));

        // Constant calm conversational tempo (never accelerates with audio spikes!)
        if (eb.talk > 0.005 || eb.think > 0.005) {
          eb.phase = (eb.phase + dt * 1.55) % (Math.PI * 200);
        }

        const rig = expressiveRigRef.current;
        if (eb.think > 0.005 || eb.talk > 0.005) {
          const th = eb.think;
          const tk = eb.talk;
          const armMask = allowFullGestures ? tk : 0;
          const e = eb.talkEnergy;
          const ph = eb.phase;

          // 1. Subtle torso lean-in & calm breathing sway
          const torsoYaw =
            th * 0.032 * Math.sin(tNow * 1.2) +
            armMask * 0.038 * Math.sin(ph * 0.55);
          const torsoLean = -armMask * (0.028 + 0.018 * e) + th * 0.014;
          const torsoRoll = th * 0.028 + armMask * 0.022 * Math.sin(ph * 0.7);
          applyExpressiveAdditive(rig, "Spine01", torsoRoll * 0.45, torsoYaw * 0.45, torsoLean * 0.45);
          applyExpressiveAdditive(rig, "Spine02", torsoRoll * 0.55, torsoYaw * 0.55, torsoLean * 0.55);

          // 2. Calm Pixar Head Nods & Curious Thinking Tilt
          const thinkHeadRoll = th * (0.115 + 0.018 * Math.sin(tNow * 1.4));
          const thinkHeadYaw = th * -0.075;
          const thinkHeadPitch = th * 0.05;

          const talkHeadRoll = tk * 0.068 * Math.sin(ph * 0.78);
          const talkHeadYaw = tk * 0.062 * Math.sin(ph * 0.5 + 0.5);
          const talkHeadNod =
            -tk * (0.024 + 0.058 * e * (0.5 + 0.5 * Math.sin(ph * 1.45)));

          applyExpressiveAdditive(
            rig,
            "NeckTwist01",
            (thinkHeadRoll + talkHeadRoll) * 0.34,
            (thinkHeadYaw + talkHeadYaw) * 0.36,
            (thinkHeadPitch + talkHeadNod) * 0.36
          );
          applyExpressiveAdditive(
            rig,
            "Head",
            thinkHeadRoll + talkHeadRoll,
            thinkHeadYaw + talkHeadYaw,
            thinkHeadPitch + talkHeadNod
          );

          // 3. Relaxed, Unhurried Conversational Hand & Forearm Gestures (only during idle!)
          if (th > 0.005 || armMask > 0.005) {
            const gestureL = Math.max(0, Math.sin(ph * 0.95)) * (0.45 + 0.55 * e);
            const gestureR =
              Math.max(0, Math.sin(ph * 0.95 + Math.PI * 0.85)) *
              (0.45 + 0.55 * e);

            const lUpperRx = th * 0.09 + armMask * (0.12 + 0.07 * gestureL);
            const lUpperRz = th * 0.14 + armMask * (0.13 + 0.08 * gestureL);
            const lForeRx = th * 0.05 + armMask * (0.04 + 0.05 * gestureL);
            const lForeRz = th * 0.30 + armMask * (0.28 + 0.16 * gestureL);
            const lHandRx = armMask * 0.07 * Math.sin(ph * 1.3);

            const rUpperRx = -(th * 0.03 + armMask * (0.10 + 0.06 * gestureR));
            const rUpperRz = th * 0.05 + armMask * (0.10 + 0.07 * gestureR);
            const rForeRx = -(armMask * (0.03 + 0.04 * gestureR));
            const rForeRz = th * 0.08 + armMask * (0.24 + 0.13 * gestureR);

            applyExpressiveAdditive(rig, "L_Upperarm", lUpperRx, 0, lUpperRz);
            applyExpressiveAdditive(rig, "L_Forearm", lForeRx, 0, lForeRz);
            applyExpressiveAdditive(rig, "L_Hand", lHandRx, 0, armMask * 0.05 * gestureL);
            applyExpressiveAdditive(rig, "R_Upperarm", rUpperRx, 0, rUpperRz);
            applyExpressiveAdditive(rig, "R_Forearm", rForeRx, 0, rForeRz);
          }
        }

        // Gentle pedestal halo breathing when Frosty is thinking or answering
        if (ledMatRef.current) {
          const haloPulse =
            eb.think > 0.02
              ? 1.5 + 0.75 * (0.5 + 0.5 * Math.sin(tNow * 5.0)) * eb.think
              : eb.talk > 0.02
                ? 1.5 + 0.9 * eb.talkEnergy * eb.talk
                : 1.5;
          ledMatRef.current.emissiveIntensity = haloPulse;
        }

        const burst = burstEnergyRef.current;
        if (burst > 0.001) {
          burstEnergyRef.current = Math.max(0, burst - dt * 0.45);
        }
        const posAttr = snowGeo.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < snowCount; i++) {
          let y = posAttr.getY(i) - dt * (snowSpeed[i] + burst * 1.3);
          let x = posAttr.getX(i) + Math.sin(tNow * 0.85 + i) * dt * 0.05;
          if (y < -0.1) {
            y = 3.3;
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
        yetiVoice.stop();
        ro.disconnect();
        controls.dispose();
        Object.values(bgTexCacheRef.current).forEach((t) => t?.dispose());
        bgTexCacheRef.current = {};
        envRT.dispose();
        pmrem.dispose();
        baseLatheGeo.dispose();
        snowDeckGeo.dispose();
        frostTex.dispose();
        contactShadowTex.dispose();
        snowTex.dispose();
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
      expressiveRigRef.current = {};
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

          // Build clean, grounded Chill Lo-Fi Groove (`dance_01`) & Joyful Yeti Hop (`jump`)
          // in raw model space before orienting/scaling for the studio pedestal
          const cleanClips = buildCleanCompanionClips(model, gltf.animations);
          expressiveRigRef.current = cleanClips.expressiveRig;

          // Rotate -90 deg around Y so +X facing model looks directly toward camera (+Z)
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
          if (cleanClips.idleClip) map["idle"] = mixer.clipAction(cleanClips.idleClip);
          if (cleanClips.waveClip)
            map["wave_goodbye_01"] = mixer.clipAction(cleanClips.waveClip);
          if (cleanClips.danceClip)
            map["dance_01"] = mixer.clipAction(cleanClips.danceClip);
          if (cleanClips.jumpClip) {
            const jAct = mixer.clipAction(cleanClips.jumpClip);
            jAct.setLoop(THREE.LoopOnce, 1);
            jAct.clampWhenFinished = true;
            map["jump"] = jAct;
          }
          actionsRef.current = map;

          // Auto-return smoothly from one-shot Jump back into calm Idle
          mixer.addEventListener("finished", (evt) => {
            if (evt.action === map["jump"] && map["idle"]) {
              activeAnimNameRef.current = "idle";
              map["idle"].reset();
              map["idle"].enabled = true;
              map["idle"].setEffectiveWeight(1);
              map["idle"].setEffectiveTimeScale(1);
              map["idle"].play();
              evt.action.crossFadeTo(map["idle"], 0.28, false);
              currentActionRef.current = map["idle"];
              onSelectAnimation("idle");
            }
          });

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
      <div
        className={`console-module yeti-border-glint ${
          isSpeaking || isThinking ? "yeti-border-glint-active" : ""
        } rounded-xl p-2.5 flex flex-col gap-2 flex-1 min-h-0`}
      >
        {/* Top Bezel */}
        <div className="flex items-center justify-between gap-1.5 px-0.5 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
            <span className="font-display text-xs font-bold tracking-[0.1em] text-sky-200 uppercase truncate">
              {companionName.toUpperCase()}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="font-mono-tech text-[10px] whitespace-nowrap px-2 py-0.5 rounded bg-slate-950/80 border border-slate-700/80 text-orange-300">
              LV.{level} · {mood}
            </span>
            {VOICE_FEATURE_ENABLED && (
              <button
                type="button"
                onClick={() => {
                  const next = !voiceEnabled;
                  setVoiceEnabled(next);
                  yetiVoice.setEnabled(next);
                }}
                aria-label={voiceEnabled ? t.voiceOn : t.voiceOff}
                title={voiceEnabled ? t.voiceOn : t.voiceOff}
                className={`p-1 rounded border transition-colors ${
                  voiceEnabled
                    ? "bg-emerald-950/75 border-emerald-400/70 text-emerald-300 hover:border-emerald-300"
                    : "bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200"
                }`}
              >
                {voiceEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => applyCameraPreset("hero-front")}
              title="Reset 3D Camera"
              className="p-1 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-sky-300 hover:border-sky-500/60 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            {onToggleStarterMenu && (
              <button
                type="button"
                onClick={onToggleStarterMenu}
                aria-label="Toggle 3D Starter Menu"
                title={t.chooseStarterTitle}
                className={`flex items-center gap-1 px-2 py-1 rounded backdrop-blur-md border font-mono-tech text-[10px] font-bold transition-colors ${
                  starterMenuOpen
                    ? "bg-sky-500/25 border-sky-300/80 text-white shadow-[0_0_12px_rgba(56,189,248,0.28)]"
                    : "bg-slate-900/55 border-sky-300/35 text-sky-200 hover:bg-sky-500/15 hover:border-sky-300/70"
                }`}
              >
                <Menu className="w-3.5 h-3.5 text-sky-300" />
                <span>YETI</span>
              </button>
            )}
          </div>
        </div>

        {/* 3D WebGL Viewport Well — 100% unobstructed tall portrait showcase with gentle crystal glass sheen! */}
        <div className="console-well yeti-viewport-sheen relative rounded-lg overflow-hidden aspect-[4/4.4] lg:aspect-auto lg:flex-1 lg:min-h-[220px] w-full">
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

          {/* Top-left subtle gear telemetry overlay (only when wearing special gear) */}
          {previewCosmetic !== 0 && (
            <div className="pointer-events-none absolute top-3 left-3.5 flex flex-col gap-0.5 font-mono-tech text-[10px] text-sky-200/85">
              <span>
                GEAR: {activeCosmeticDef.name.toUpperCase()}
                {isPreviewingLocked ? " (TRY-ON)" : ""}
              </span>
            </div>
          )}

          {isPreviewingLocked && (
            <div className="pointer-events-none absolute top-3 right-3.5 font-mono-tech text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/70 text-amber-200">
              TRY-ON · LV.{activeCosmeticDef.requiredLevel}
            </div>
          )}

          {/* Loading / Error State */}
          {!modelReady && !loadError && (
            <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="w-10 h-10 rounded-full border-2 border-sky-400/30 border-t-sky-400 animate-spin" />
              <div className="font-mono-tech text-xs text-sky-200">
                LOADING {starter.name}... {loadingProgress}%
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

        {/* Clean Single-Line Stats / Live Comms Strip OUTSIDE the 3D Canvas (never covers Yeti!) */}
        <div
          className={`console-well shrink-0 rounded-md px-2.5 h-[24px] flex items-center justify-between gap-2 font-mono-tech text-[10px] ${
            isSpeaking && spokenLine ? "border-orange-400/60" : ""
          }`}
        >
          {isSpeaking && spokenLine ? (
            <div className="flex items-center gap-1.5 min-w-0 w-full">
              <span className="h-1.5 w-1.5 rounded-full bg-orange-400 animate-ping shrink-0" />
              <span className="text-orange-300 font-bold shrink-0">SPEAKING:</span>
              <span className="text-slate-100 truncate">&ldquo;{spokenLine}&rdquo;</span>
            </div>
          ) : (
            <>
              <span className="text-slate-300">
                STA <span className="text-orange-400 font-bold">{formatStatTenths(stamina)}</span>
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300">
                SPD <span className="text-sky-300 font-bold">{formatStatTenths(speed)}</span>
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300">
                IQ <span className="text-emerald-400 font-bold">{formatStatTenths(intelligence)}</span>
              </span>
            </>
          )}
        </div>

        {/* Compact Single-Row Animation + Say Hi Keycaps (reclaims +62px vertical height for 3D Yeti!) */}
        <div className="grid grid-cols-5 gap-1 shrink-0">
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
                className={`keycap-btn rounded-md py-1.5 px-1 text-center font-display text-[10px] font-bold tracking-wider ${
                  active
                    ? "keycap-orange"
                    : "bg-slate-800/90 text-slate-200 border border-slate-600/80 hover:border-sky-400/70"
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              applyCameraPreset("closeup-face");
              blinkStateRef.current.blinkProgress = 0;
              startLipSyncSpeech(t.starterGreetings[archetype]);
            }}
            title={t.sayHiBtn}
            className={`keycap-btn rounded-md py-1.5 px-1 font-display text-[10px] font-bold tracking-wider uppercase flex items-center justify-center gap-1 ${
              isSpeaking
                ? "keycap-cyan"
                : "bg-slate-800/95 border border-sky-500/50 text-sky-200 hover:border-sky-400"
            }`}
          >
            <MessageSquare className="w-3 h-3 shrink-0" />
            <span>HI</span>
          </button>
        </div>

        {/* Camera Angle & Lighting Controls */}
        <div className="console-well rounded-lg p-1.5 flex flex-col gap-1 shrink-0">
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-mono-tech text-[9px] uppercase tracking-wider text-slate-400 flex items-center gap-1 shrink-0">
              <Camera className="w-3 h-3 text-sky-400" /> CAMERA
            </span>
            <div className="flex gap-1">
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
                  className={`font-mono-tech text-[9px] px-1.5 py-0.5 rounded border transition-colors ${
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

          <div className="flex items-center justify-between gap-1.5">
            <span className="font-mono-tech text-[9px] uppercase tracking-wider text-slate-400 flex items-center gap-1 shrink-0">
              <Sparkles className="w-3 h-3 text-orange-400" /> HABITAT
            </span>
            <div className="flex gap-1">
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
                  className={`font-mono-tech text-[9px] px-1.5 py-0.5 rounded border transition-colors ${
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
      </div>
    );
  }
);
