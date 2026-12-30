import * as THREE from "three";

export interface ExpressiveBoneRef {
  bone: THREE.Object3D;
  parentWorldQuat: THREE.Quaternion;
  parentWorldQuatInv: THREE.Quaternion;
  preApplyQuat: THREE.Quaternion;
  hasApplied: boolean;
}

export type ExpressiveBoneName =
  | "Spine01"
  | "Spine02"
  | "NeckTwist01"
  | "Head"
  | "L_Upperarm"
  | "R_Upperarm"
  | "L_Forearm"
  | "R_Forearm"
  | "L_Hand"
  | "R_Hand";

export type ExpressiveBoneRig = Partial<
  Record<ExpressiveBoneName, ExpressiveBoneRef>
>;

interface BoneSnapshot {
  bone: THREE.Object3D;
  basePos: THREE.Vector3;
  baseQuat: THREE.Quaternion;
  parentWorldQuat: THREE.Quaternion;
  parentWorldQuatInv: THREE.Quaternion;
}

const ANIMATED_BONES = [
  "Hip",
  "Waist",
  "Spine01",
  "Spine02",
  "NeckTwist01",
  "Head",
  "L_Clavicle",
  "L_Upperarm",
  "R_Upperarm",
  "L_Forearm",
  "R_Forearm",
  "L_Hand",
  "L_Thigh",
  "R_Thigh",
  "L_Calf",
  "R_Calf",
  "L_Foot",
  "R_Foot",
] as const;

type AnimatedBoneName = (typeof ANIMATED_BONES)[number];

interface PoseOffsets {
  hipModelOffset?: [number, number, number]; // [dx front, dy up, dz right] in model space
  rotations?: Partial<Record<AnimatedBoneName, [number, number, number]>>; // Euler [rx, ry, rz] in model space
}

/**
 * Evaluates frame 0 of the model's grounded `idle` clip so we can build
 * clean, grounded, Pixar-grade `wave_goodbye_01` (Standing Friendly Wave),
 * `dance_01` (Chill Lo-Fi Groove), and `jump` (Joyful Yeti Hop) clips
 * that stay upright on the ice pedestal, never sit in mid-air, and never flail wildly.
 */
export function buildCleanCompanionClips(
  model: THREE.Object3D,
  clips: THREE.AnimationClip[]
): {
  idleClip: THREE.AnimationClip | null;
  waveClip: THREE.AnimationClip | null;
  danceClip: THREE.AnimationClip | null;
  jumpClip: THREE.AnimationClip | null;
  expressiveRig: ExpressiveBoneRig;
} {
  const idleClip = clips.find((c) => c.name === "idle") || clips[0] || null;

  if (!idleClip) {
    return {
      idleClip: null,
      waveClip: clips.find((c) => c.name === "wave_goodbye_01") || null,
      danceClip: clips.find((c) => c.name === "dance_01") || null,
      jumpClip: clips.find((c) => c.name === "jump") || null,
      expressiveRig: {},
    };
  }

  // Temporarily evaluate idle at t = 0 with identity root transform
  const prevPos = model.position.clone();
  const prevQuat = model.quaternion.clone();
  const prevScale = model.scale.clone();

  model.position.set(0, 0, 0);
  model.quaternion.identity();
  model.scale.set(1, 1, 1);

  const tempMixer = new THREE.AnimationMixer(model);
  const idleAction = tempMixer.clipAction(idleClip);
  idleAction.play();
  tempMixer.setTime(0);
  model.updateMatrixWorld(true);

  // Snapshot every named bone in the skeleton
  const boneMap = new Map<string, BoneSnapshot>();
  model.traverse((obj) => {
    if (!obj.name) return;
    if ((obj as THREE.Bone).isBone || obj.name === "Root" || obj.name === "Hip") {
      const pQuat = new THREE.Quaternion();
      if (obj.parent) {
        obj.parent.getWorldQuaternion(pQuat);
      }
      boneMap.set(obj.name, {
        bone: obj,
        basePos: obj.position.clone(),
        baseQuat: obj.quaternion.clone(),
        parentWorldQuat: pQuat,
        parentWorldQuatInv: pQuat.clone().invert(),
      });
    }
  });

  // Collect all bones referenced in idleClip so every joint has a clean track
  const idleBoneNames = new Set<string>();
  for (const track of idleClip.tracks) {
    const dot = track.name.lastIndexOf(".");
    if (dot > 0) {
      idleBoneNames.add(track.name.slice(0, dot));
    }
  }

  const tmpEuler = new THREE.Euler();
  const tmpDeltaQ = new THREE.Quaternion();
  const tmpOutQ = new THREE.Quaternion();
  const tmpVec = new THREE.Vector3();

  const applyModelSpaceRotation = (
    snap: BoneSnapshot,
    rx: number,
    ry: number,
    rz: number
  ): THREE.Quaternion => {
    // Raw GLB model space: +X = front, +Y = up, +Z = character right (-Z = character left)
    tmpEuler.set(rx, ry, rz, "YXZ");
    tmpDeltaQ.setFromEuler(tmpEuler);
    return tmpOutQ
      .copy(snap.parentWorldQuatInv)
      .multiply(tmpDeltaQ)
      .multiply(snap.parentWorldQuat)
      .multiply(snap.baseQuat)
      .normalize()
      .clone();
  };

  const bakeClip = (
    name: string,
    duration: number,
    fps: number,
    sampleFn: (progress: number) => PoseOffsets
  ): THREE.AnimationClip => {
    const frameCount = Math.max(2, Math.round(duration * fps));
    const times: number[] = [];
    for (let i = 0; i <= frameCount; i++) {
      times.push((i / frameCount) * duration);
    }

    const animatedSet = new Set<string>(ANIMATED_BONES);
    const tracks: THREE.KeyframeTrack[] = [];

    // 1. Hip translation track (keeps Yeti centered & standing grounded on pedestal)
    const hipSnap = boneMap.get("Hip");
    if (hipSnap) {
      const hipPosVals: number[] = [];
      for (let i = 0; i <= frameCount; i++) {
        const p = i / frameCount;
        const offsets = sampleFn(p);
        const [dx, dy, dz] = offsets.hipModelOffset || [0, 0, 0];
        tmpVec
          .set(dx, dy, dz)
          .applyQuaternion(hipSnap.parentWorldQuatInv)
          .add(hipSnap.basePos);
        hipPosVals.push(tmpVec.x, tmpVec.y, tmpVec.z);
      }
      tracks.push(new THREE.VectorKeyframeTrack("Hip.position", times, hipPosVals));
    }

    // 2. Animated bone quaternion tracks
    for (const boneName of ANIMATED_BONES) {
      const snap = boneMap.get(boneName);
      if (!snap) continue;
      const quatVals: number[] = [];
      for (let i = 0; i <= frameCount; i++) {
        const p = i / frameCount;
        const offsets = sampleFn(p);
        const rot = offsets.rotations?.[boneName];
        if (rot) {
          const q = applyModelSpaceRotation(snap, rot[0], rot[1], rot[2]);
          quatVals.push(q.x, q.y, q.z, q.w);
        } else {
          quatVals.push(
            snap.baseQuat.x,
            snap.baseQuat.y,
            snap.baseQuat.z,
            snap.baseQuat.w
          );
        }
      }
      tracks.push(
        new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, quatVals)
      );
    }

    // 3. Preserve calm standing idle baseline on all remaining skeleton bones
    for (const boneName of idleBoneNames) {
      if (animatedSet.has(boneName)) continue;
      const snap = boneMap.get(boneName);
      if (!snap) continue;
      tracks.push(
        new THREE.QuaternionKeyframeTrack(
          `${boneName}.quaternion`,
          [0, duration],
          [
            snap.baseQuat.x,
            snap.baseQuat.y,
            snap.baseQuat.z,
            snap.baseQuat.w,
            snap.baseQuat.x,
            snap.baseQuat.y,
            snap.baseQuat.z,
            snap.baseQuat.w,
          ]
        )
      );
    }

    return new THREE.AnimationClip(name, duration, tracks);
  };

  const smoothstep = (x: number) => {
    const t = Math.max(0, Math.min(1, x));
    return t * t * (3 - 2 * t);
  };

  // === 1. STANDING FRIENDLY YETI WAVE (`wave_goodbye_01`) ===
  // 100% standing upright on the pedestal (zero crouching/sitting in mid-air!)
  // Left arm lifts smoothly, waves cheerfully 3 times, while Right hand stays free for Flask!
  const waveClip = bakeClip("wave_goodbye_01", 2.8, 30, (p) => {
    // Smooth raise (0..0.22), hold & wave (0.22..0.80), smooth lower (0.80..1.0)
    const raise =
      p < 0.22
        ? smoothstep(p / 0.22)
        : p < 0.8
          ? 1
          : 1 - smoothstep((p - 0.8) / 0.2);

    // 3 smooth friendly waves during the hold phase
    const wavePhase = Math.max(0, Math.min(1, (p - 0.2) / 0.62));
    const waveEnv = Math.sin(wavePhase * Math.PI);
    const wag = Math.sin(wavePhase * Math.PI * 6) * waveEnv;

    const breathe = Math.sin(p * Math.PI * 2) * 0.004;

    return {
      hipModelOffset: [0, breathe, 0.006 * raise],
      rotations: {
        // Gentle friendly lean to the right (+X) and warm head tilt
        Waist: [0.03 * raise, 0.04 * raise, 0],
        Spine01: [0.035 * raise, 0.04 * raise, 0.02 * raise],
        Spine02: [0.04 * raise, 0.03 * raise, 0.02 * raise],
        NeckTwist01: [0.025 * raise, 0.03 * raise, 0],
        Head: [0.08 * raise + 0.035 * wag, 0.06 * raise, 0.03 * raise],
        // Left arm lifts smoothly outward (+X) & slightly forward (+Z), forearm points up & waves!
        L_Clavicle: [0.16 * raise, 0, 0.06 * raise],
        L_Upperarm: [1.18 * raise + 0.07 * wag, -0.08 * raise, 0.28 * raise],
        L_Forearm: [0.95 * raise + 0.34 * wag, 0.1 * raise, 0.18 * raise],
        L_Hand: [0.22 * wag, 0, 0.08 * raise],
        // Right arm stays naturally relaxed at side (cleanly holds Glacier Flask if equipped)
        R_Upperarm: [-0.05 * raise, 0, 0.04 * raise],
        R_Forearm: [0, 0, 0.08 * raise],
        // Legs stay 100% standing upright (inherited from grounded idle pose!)
      },
    };
  });

  // === 2. CHILL LO-FI GROOVE (`dance_01`) ===
  // Smooth, unhurried, grounded 4-beat head-nod & shoulder groove (zero wild spinning/flailing!)
  const danceClip = bakeClip("dance_01", 3.6, 30, (p) => {
    const w = p * Math.PI * 2;
    const sway = Math.sin(w);
    const swayLag = Math.sin(w - 0.35);
    const beat = (1 - Math.cos(4 * w)) * 0.5;
    const beatLag = (1 - Math.cos(4 * w - 0.45)) * 0.5;

    return {
      hipModelOffset: [0, -0.015 * beat, sway * 0.016],
      rotations: {
        Hip: [sway * 0.035, sway * 0.055, 0],
        Waist: [sway * 0.045, sway * 0.055, -0.025 * beat],
        Spine01: [sway * 0.04, sway * 0.045, -0.025 * beat],
        Spine02: [sway * 0.035, sway * 0.04, -0.02 * beat],
        NeckTwist01: [-swayLag * 0.03, -swayLag * 0.035, -0.045 * beatLag],
        Head: [-swayLag * 0.075, -swayLag * 0.055, -0.095 * beatLag],
        L_Upperarm: [0.09 + 0.045 * beat, 0.04 * sway, 0.14 + 0.09 * sway],
        R_Upperarm: [-(0.09 + 0.045 * beat), 0.04 * sway, 0.14 - 0.09 * sway],
        L_Forearm: [0.03, 0, 0.24 + 0.11 * Math.sin(w - 0.35)],
        R_Forearm: [-0.03, 0, 0.24 - 0.11 * Math.sin(w - 0.35)],
        L_Thigh: [-sway * 0.03, 0, 0.13 * beat],
        R_Thigh: [-sway * 0.03, 0, 0.13 * beat],
        L_Calf: [0, 0, -0.23 * beat],
        R_Calf: [0, 0, -0.23 * beat],
        L_Foot: [0, 0, 0.1 * beat],
        R_Foot: [0, 0, 0.1 * beat],
      },
    };
  });

  // === 3. WEIGHTY JOYFUL YETI HOP (`jump`) ===
  // Single clean anticipation -> parabolic hop -> cushioned landing -> settle!
  const jumpClip = bakeClip("jump", 1.28, 30, (p) => {
    let dy = 0;
    let crouch = 0;
    let air = 0;

    if (p < 0.24) {
      const u = p / 0.24;
      crouch = Math.sin(u * Math.PI * 0.5);
      dy = -0.034 * crouch;
    } else if (p < 0.74) {
      const u = (p - 0.24) / 0.5;
      air = 4 * u * (1 - u);
      const crouchFade = 1 - smoothstep(u / 0.16);
      crouch = crouchFade;
      dy = 0.132 * air - 0.034 * crouchFade;
    } else if (p < 0.92) {
      const u = (p - 0.74) / 0.18;
      crouch = Math.sin(u * Math.PI) * 0.82;
      dy = -0.026 * crouch;
    }

    const kneeBend = crouch * 0.95 + air * 0.55;

    return {
      hipModelOffset: [0, dy, 0],
      rotations: {
        Waist: [0, 0, -0.055 * crouch + 0.03 * air],
        Spine01: [0, 0, -0.045 * crouch + 0.035 * air],
        Spine02: [0, 0, -0.035 * crouch + 0.03 * air],
        Head: [0, 0, -0.04 * crouch + 0.085 * air],
        L_Upperarm: [0.36 * air + 0.04 * crouch, 0, -0.14 * crouch + 0.22 * air],
        R_Upperarm: [-(0.36 * air + 0.04 * crouch), 0, -0.14 * crouch + 0.22 * air],
        L_Forearm: [0.08 * air, 0, 0.12 * crouch + 0.26 * air],
        R_Forearm: [-0.08 * air, 0, 0.12 * crouch + 0.26 * air],
        L_Thigh: [0, 0, 0.22 * kneeBend],
        R_Thigh: [0, 0, 0.22 * kneeBend],
        L_Calf: [0, 0, -0.38 * kneeBend],
        R_Calf: [0, 0, -0.38 * kneeBend],
        L_Foot: [0, 0, 0.16 * crouch - 0.14 * air],
        R_Foot: [0, 0, 0.16 * crouch - 0.14 * air],
      },
    };
  });

  const expressiveRig: ExpressiveBoneRig = {};
  const expressiveNames: ExpressiveBoneName[] = [
    "Spine01",
    "Spine02",
    "NeckTwist01",
    "Head",
    "L_Upperarm",
    "R_Upperarm",
    "L_Forearm",
    "R_Forearm",
    "L_Hand",
    "R_Hand",
  ];
  for (const bName of expressiveNames) {
    const snap = boneMap.get(bName);
    if (snap) {
      expressiveRig[bName] = {
        bone: snap.bone,
        parentWorldQuat: snap.parentWorldQuat.clone(),
        parentWorldQuatInv: snap.parentWorldQuatInv.clone(),
        preApplyQuat: snap.baseQuat.clone(),
        hasApplied: false,
      };
    }
  }

  tempMixer.stopAllAction();
  model.position.copy(prevPos);
  model.quaternion.copy(prevQuat);
  model.scale.copy(prevScale);
  model.updateMatrixWorld(true);

  return {
    idleClip,
    waveClip,
    danceClip,
    jumpClip,
    expressiveRig,
  };
}
