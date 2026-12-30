import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import type { CosmeticId, StarterArchetypeId } from "./types";

// Official Sui Foundation brand mark SVG (24x24 viewBox)
const OFFICIAL_SUI_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <path fill="#4DA2FF" d="M17.636 10.009a7.16 7.16 0 0 1 1.565 4.474 7.2 7.2 0 0 1-1.608 4.53l-.087.106-.023-.135a7 7 0 0 0-.07-.349c-.502-2.21-2.142-4.106-4.84-5.642-1.823-1.034-2.866-2.278-3.14-3.693-.177-.915-.046-1.834.209-2.62.254-.787.631-1.446.953-1.843l1.05-1.284a.46.46 0 0 1 .713 0l5.28 6.456zm1.66-1.283L12.26.123a.336.336 0 0 0-.52 0L4.704 8.726l-.023.029a9.33 9.33 0 0 0-2.07 5.872C2.612 19.803 6.816 24 12 24s9.388-4.197 9.388-9.373a9.32 9.32 0 0 0-2.07-5.871zM6.389 9.981l.63-.77.018.142q.023.17.055.34c.408 2.136 1.862 3.917 4.294 5.297 2.114 1.203 3.345 2.586 3.7 4.103a5.3 5.3 0 0 1 .109 1.801l-.004.034-.03.014A7.2 7.2 0 0 1 12 21.67c-3.976 0-7.2-3.218-7.2-7.188 0-1.705.594-3.27 1.587-4.503z"/>
</svg>`;

export interface EmblemPlacement {
  pos: [number, number, number];
  rotY: number;
  rotX: number;
  size: number;
}

// Verified bind-pose coordinates (+X = front, -Z = character left chest) for Spine02 mounting
export const STARTER_EMBLEM_PLACEMENTS: Record<StarterArchetypeId, EmblemPlacement> = {
  0: { pos: [0.111, 0.520, -0.077], rotY: Math.PI / 2 - 0.18, rotX: -0.08, size: 0.062 }, // Streetwear
  1: { pos: [0.132, 0.498, -0.068], rotY: Math.PI / 2 - 0.22, rotX: -0.06, size: 0.064 }, // Explorer
  2: { pos: [0.109, 0.514, -0.076], rotY: Math.PI / 2 - 0.20, rotX: -0.06, size: 0.066 }, // Mystic
};

// Verified per-starter facial calibration (exact bind-pose GLB coordinates)
export interface FacialCalibration {
  eyeMinY: number;
  eyeMaxY: number;
  eyeCenterY: number;
  leftEyeZ: number;
  rightEyeZ: number;
  eyeMinX: number;
  lidOpenY: number;
  lidClosedY: number;
  lipSeamY: number;
  lipMinY: number;
  lipMaxY: number;
  lipMinX: number;
  lipFrontStart: number;
  lipFrontFull: number;
  headYOffset: number; // relative to Streetwear baseline
}

export const STARTER_FACIAL_CALIBRATION: Record<StarterArchetypeId, FacialCalibration> = {
  // Streetwear Chill (height ~0.870)
  0: {
    eyeMinY: 0.724,
    eyeMaxY: 0.750,
    eyeCenterY: 0.7375,
    leftEyeZ: 0.039,
    rightEyeZ: -0.036,
    eyeMinX: 0.084,
    lidOpenY: 0.7475,
    lidClosedY: 0.7255,
    lipSeamY: 0.6628,
    lipMinY: 0.630,
    lipMaxY: 0.684,
    lipMinX: 0.122,
    lipFrontStart: 0.120,
    lipFrontFull: 0.144,
    headYOffset: 0.0,
  },
  // Arctic Explorer (height ~0.874)
  1: {
    eyeMinY: 0.726,
    eyeMaxY: 0.752,
    eyeCenterY: 0.740,
    leftEyeZ: 0.039,
    rightEyeZ: -0.041,
    eyeMinX: 0.084,
    lidOpenY: 0.7495,
    lidClosedY: 0.7275,
    lipSeamY: 0.6700,
    lipMinY: 0.636,
    lipMaxY: 0.690,
    lipMinX: 0.124,
    lipFrontStart: 0.122,
    lipFrontFull: 0.146,
    headYOffset: 0.004,
  },
  // Mystic Sage (height ~0.882, eyes & lips sit +0.018 higher)
  2: {
    eyeMinY: 0.744,
    eyeMaxY: 0.772,
    eyeCenterY: 0.7575,
    leftEyeZ: 0.041,
    rightEyeZ: -0.041,
    eyeMinX: 0.072,
    lidOpenY: 0.7685,
    lidClosedY: 0.7455,
    lipSeamY: 0.6915,
    lipMinY: 0.658,
    lipMaxY: 0.712,
    lipMinX: 0.108,
    lipFrontStart: 0.106,
    lipFrontFull: 0.130,
    headYOffset: 0.018,
  },
};

/**
 * Builds a razor-sharp sculpted 3D Official Sui Enamel Chest Pin directly from the official Sui SVG path.
 */
export function createOfficialSuiEmblem3D(targetHeight = 0.064): THREE.Group {
  const group = new THREE.Group();
  group.name = "OfficialSuiEmblem3D";

  const svgLoader = new SVGLoader();
  const parsed = svgLoader.parse(OFFICIAL_SUI_SVG);

  const markGroup = new THREE.Group();
  const markMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef9ff,
    emissive: 0x4da2ff,
    emissiveIntensity: 0.28,
    roughness: 0.14,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });

  for (const p of parsed.paths) {
    const shapes = SVGLoader.createShapes(p);
    for (const shape of shapes) {
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 1.25,
        bevelEnabled: true,
        bevelThickness: 0.32,
        bevelSize: 0.22,
        bevelSegments: 3,
        curveSegments: 36,
      });
      geo.translate(-12, -12, 0);
      geo.scale(1, -1, 1);

      // Flip triangle winding after negative Y scale so outward normals stay crisp
      const posAttr = geo.getAttribute("position");
      const idx = geo.getIndex();
      if (idx) {
        for (let i = 0; i < idx.count; i += 3) {
          const b = idx.getX(i + 1);
          const c = idx.getX(i + 2);
          idx.setX(i + 1, c);
          idx.setX(i + 2, b);
        }
      } else {
        for (let i = 0; i < posAttr.count; i += 3) {
          const bx = posAttr.getX(i + 1),
            by = posAttr.getY(i + 1),
            bz = posAttr.getZ(i + 1);
          const cx = posAttr.getX(i + 2),
            cy = posAttr.getY(i + 2),
            cz = posAttr.getZ(i + 2);
          posAttr.setXYZ(i + 1, cx, cy, cz);
          posAttr.setXYZ(i + 2, bx, by, bz);
        }
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, markMat);
      mesh.castShadow = true;
      markGroup.add(mesh);
    }
  }

  // Deep glossy Sui-blue droplet shield backing for crisp contrast on every outfit
  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(0, 12.6);
  shieldShape.bezierCurveTo(3.4, 8.2, 10.2, 0.8, 10.2, -2.8);
  shieldShape.bezierCurveTo(10.2, -8.5, 5.6, -12.8, 0, -12.8);
  shieldShape.bezierCurveTo(-5.6, -12.8, -10.2, -8.5, -10.2, -2.8);
  shieldShape.bezierCurveTo(-10.2, 0.8, -3.4, 8.2, 0, 12.6);

  const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, {
    depth: 1.5,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 0.45,
    bevelSegments: 3,
    curveSegments: 32,
  });
  const shieldMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b3a75,
    emissive: 0x0284c7,
    emissiveIntensity: 0.24,
    roughness: 0.22,
    metalness: 0.48,
    clearcoat: 0.9,
  });
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.position.z = -1.45;
  shieldMesh.castShadow = true;
  group.add(shieldMesh);

  markGroup.position.z = 0.08;
  group.add(markGroup);

  group.scale.setScalar(targetHeight / 25.4);
  return group;
}

/**
 * Helper to mount any accessory onto a bone using exact bind-pose (T-pose) coordinates & orientation.
 */
export function attachToBoneInBindPose(
  bone: THREE.Bone,
  child: THREE.Object3D,
  bindPos: [number, number, number],
  bindEuler: THREE.Euler
) {
  const localPos = new THREE.Vector3(...bindPos);
  bone.worldToLocal(localPos);
  child.position.copy(localPos);

  const qWorld = new THREE.Quaternion().setFromEuler(bindEuler);
  const boneWorldQ = new THREE.Quaternion();
  bone.getWorldQuaternion(boneWorldQ);
  child.quaternion.copy(boneWorldQ.invert().multiply(qWorld));

  const boneWorldS = new THREE.Vector3();
  bone.getWorldScale(boneWorldS);
  child.scale.divide(boneWorldS);

  bone.add(child);
}

/**
 * Helper to create an extruded rounded-rectangle frame (for Wayfarer / Aviator rims) with real 3D thickness.
 */
function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.9, hh * 0.9);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

/**
 * Helper to create an extruded aviator teardrop-navigator lens shape.
 */
function createAviatorShape(w: number, h: number, side: 1 | -1): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  // Slightly wider at outer top, gently tapered toward lower nose side
  s.moveTo(-hw * 0.85, hh);
  s.lineTo(hw * 0.85, hh);
  s.quadraticCurveTo(hw * 1.04, hh, hw * 1.02, hh * 0.3);
  s.bezierCurveTo(
    hw * 0.98,
    -hh * 0.55,
    hw * (side > 0 ? 0.62 : 0.42),
    -hh * 1.04,
    0,
    -hh
  );
  s.bezierCurveTo(
    -hw * (side > 0 ? 0.42 : 0.62),
    -hh * 1.04,
    -hw * 0.98,
    -hh * 0.55,
    -hw * 1.02,
    hh * 0.3
  );
  s.quadraticCurveTo(-hw * 1.04, hh, -hw * 0.85, hh);
  return s;
}

/**
 * Builds signature sculpted 3D Clear-Lens Glasses uniquely styled for each Starter Archetype:
 * - 0 (Streetwear Chill): Modern Squared Wayfarer (matte graphite + copper-orange hinge accents)
 * - 1 (Arctic Explorer): Double-Bridge Aviator / Expedition Frame (brushed titanium + cool ice-tint clear glass)
 * - 2 (Mystic Sage): Classic Round Scholar Frame (champagne gold wire-rim + pure crystal clear lenses)
 */
export function createSignatureClearGlasses3D(
  archetype: StarterArchetypeId
): THREE.Group {
  const root = new THREE.Group();
  root.name = `SignatureClearGlasses_${archetype}`;

  const eyeHalfSep = 0.0415; // aligns cleanly with bind-pose left/right eyes (±0.039..0.041)

  if (archetype === 0) {
    // === 0. STREETWEAR CHILL: MODERN WAYFARER (MATTE GRAPHITE + ORANGE-COPPER HINGES) ===
    const frameMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.32,
      metalness: 0.28,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      metalness: 0.82,
      roughness: 0.24,
    });
    const clearLensMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6f4ff,
      roughness: 0.04,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const outerW = 0.068;
    const outerH = 0.047;
    const rimT = 0.0054;
    const frameDepth = 0.0058;

    const rimShape = createRoundedRectShape(outerW, outerH, 0.011);
    const holePath = createRoundedRectShape(
      outerW - rimT * 2,
      outerH - rimT * 2,
      0.0075
    );
    rimShape.holes.push(holePath);

    const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
      depth: frameDepth,
      bevelEnabled: true,
      bevelThickness: 0.0014,
      bevelSize: 0.0012,
      bevelSegments: 3,
      curveSegments: 24,
    });
    rimGeo.translate(0, 0, -frameDepth / 2);

    const lensGeo = new THREE.ShapeGeometry(
      createRoundedRectShape(outerW - rimT * 1.8, outerH - rimT * 1.8, 0.0075),
      20
    );

    for (const side of [-1, 1] as const) {
      const xOff = side * eyeHalfSep;
      const rim = new THREE.Mesh(rimGeo, frameMat);
      rim.position.set(xOff, 0, 0);
      rim.castShadow = true;
      root.add(rim);

      const lens = new THREE.Mesh(lensGeo, clearLensMat);
      lens.position.set(xOff, 0, 0.0005);
      root.add(lens);

      // Sleek orange-copper corner hinge rivet
      const hinge = new THREE.Mesh(
        new THREE.BoxGeometry(0.008, 0.0045, 0.0068),
        accentMat
      );
      hinge.position.set(side * (eyeHalfSep + outerW / 2 + 0.001), 0.012, 0);
      root.add(hinge);

      // Temple arm wrapping smoothly back over fur/headphones
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.0042, 0.0068, 0.088),
        frameMat
      );
      arm.position.set(side * (eyeHalfSep + outerW / 2 + 0.004), 0.011, -0.044);
      arm.rotation.y = side * -0.05;
      root.add(arm);
    }

    // Sculpted keyhole nose bridge
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.0062, 0.006),
      frameMat
    );
    bridge.position.set(0, 0.0075, 0.0005);
    root.add(bridge);
  } else if (archetype === 1) {
    // === 1. ARCTIC EXPLORER: DOUBLE-BRIDGE AVIATOR (BRUSHED TITANIUM + ICE CLEAR LENS) ===
    const metalMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      metalness: 0.9,
      roughness: 0.16,
      clearcoat: 0.75,
    });
    const tipMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      roughness: 0.42,
      metalness: 0.2,
    });
    const iceLensMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      roughness: 0.04,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const outerW = 0.070;
    const outerH = 0.050;
    const rimT = 0.0038;
    const frameDepth = 0.0046;

    for (const side of [-1, 1] as const) {
      const xOff = side * eyeHalfSep;
      const rimShape = createAviatorShape(outerW, outerH, side);
      const holeShape = createAviatorShape(
        outerW - rimT * 2,
        outerH - rimT * 2,
        side
      );
      rimShape.holes.push(holeShape);

      const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
        depth: frameDepth,
        bevelEnabled: true,
        bevelThickness: 0.001,
        bevelSize: 0.0009,
        bevelSegments: 2,
        curveSegments: 24,
      });
      rimGeo.translate(0, 0, -frameDepth / 2);

      const rim = new THREE.Mesh(rimGeo, metalMat);
      rim.position.set(xOff, -0.002, 0);
      rim.castShadow = true;
      root.add(rim);

      const lensGeo = new THREE.ShapeGeometry(
        createAviatorShape(outerW - rimT * 1.7, outerH - rimT * 1.7, side),
        20
      );
      const lens = new THREE.Mesh(lensGeo, iceLensMat);
      lens.position.set(xOff, -0.002, 0.0004);
      root.add(lens);

      // Sleek titanium temple rod + navy ear tip
      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.002, 0.002, 0.088, 12),
        metalMat
      );
      arm.rotation.x = Math.PI / 2;
      arm.rotation.z = side * 0.05;
      arm.position.set(side * (eyeHalfSep + outerW / 2 + 0.002), 0.012, -0.044);
      root.add(arm);

      const tip = new THREE.Mesh(
        new THREE.BoxGeometry(0.0042, 0.0052, 0.024),
        tipMat
      );
      tip.position.set(side * (eyeHalfSep + outerW / 2 + 0.004), 0.011, -0.084);
      root.add(tip);
    }

    // Iconic Aviator Double Brow-Bar + Lower Bridge
    const topBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0022, 0.0022, 0.046, 12),
      metalMat
    );
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(0, 0.0225, 0.001);
    root.add(topBar);

    const midBridge = new THREE.Mesh(
      new THREE.TorusGeometry(0.011, 0.002, 10, 20, Math.PI),
      metalMat
    );
    midBridge.position.set(0, 0.004, 0.001);
    root.add(midBridge);
  } else {
    // === 2. MYSTIC SAGE: CLASSIC ROUND SCHOLAR GLASSES (CHAMPAGNE GOLD + CRYSTAL LENS) ===
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xe5c07b,
      emissive: 0x92400e,
      emissiveIntensity: 0.08,
      metalness: 0.92,
      roughness: 0.16,
      clearcoat: 0.85,
    });
    const crystalLensMat = new THREE.MeshPhysicalMaterial({
      color: 0xf0f9ff,
      roughness: 0.03,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 1.0,
      transparent: true,
      opacity: 0.21,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const radius = 0.0295;
    const tubeR = 0.0024;
    const rimGeo = new THREE.TorusGeometry(radius, tubeR, 14, 42);
    const lensGeo = new THREE.CircleGeometry(radius - 0.001, 36);

    for (const side of [-1, 1] as const) {
      const xOff = side * eyeHalfSep;
      const rim = new THREE.Mesh(rimGeo, goldMat);
      rim.position.set(xOff, 0, 0);
      rim.castShadow = true;
      root.add(rim);

      const lens = new THREE.Mesh(lensGeo, crystalLensMat);
      lens.position.set(xOff, 0, 0.0004);
      root.add(lens);

      // Gold hinge bead + slender temple rod
      const hinge = new THREE.Mesh(
        new THREE.SphereGeometry(0.0032, 12, 12),
        goldMat
      );
      hinge.position.set(side * (eyeHalfSep + radius + 0.001), 0.003, 0);
      root.add(hinge);

      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0018, 0.0018, 0.088, 12),
        goldMat
      );
      arm.rotation.x = Math.PI / 2;
      arm.rotation.z = side * 0.05;
      arm.position.set(side * (eyeHalfSep + radius + 0.0025), 0.003, -0.044);
      root.add(arm);
    }

    // High-arched scholar gold nose bridge
    const bridge = new THREE.Mesh(
      new THREE.TorusGeometry(0.0125, 0.0021, 10, 24, Math.PI),
      goldMat
    );
    bridge.position.set(0, 0.002, 0.0008);
    root.add(bridge);
  }

  return root;
}

/**
 * Builds the 4 unlockable physical 3D Wardrobe Cosmetics (zero credits, crisp PBR materials)
 * plus each starter's signature Clear-Lens 3D Glasses (auto-hidden when Cyber Ice Visor is equipped).
 */
export function createCosmeticRig(
  model: THREE.Object3D,
  archetype: StarterArchetypeId
): {
  setVisibleCosmetic: (id: CosmeticId) => void;
  update: (elapsed: number) => void;
  orbitRoot: THREE.Group;
} {
  const bones: { head: THREE.Bone | null; rightHand: THREE.Bone | null } = {
    head: null,
    rightHand: null,
  };
  model.traverse((o) => {
    if ((o as THREE.Bone).isBone) {
      if (o.name === "Head") bones.head = o as THREE.Bone;
      if (o.name === "R_Hand") bones.rightHand = o as THREE.Bone;
    }
  });
  const headBone = bones.head;
  const rightHandBone = bones.rightHand;

  const cal = STARTER_FACIAL_CALIBRATION[archetype];
  const groups: Partial<Record<CosmeticId, THREE.Group>> = {};

  // === 0. SIGNATURE CLEAR-LENS 3D GLASSES (Always worn unless replaced by Cyber Ice Visor!) ===
  const signatureGlasses = createSignatureClearGlasses3D(archetype);
  if (headBone) {
    const glassesX = archetype === 2 ? 0.123 : archetype === 1 ? 0.138 : 0.136;
    attachToBoneInBindPose(
      headBone,
      signatureGlasses,
      [glassesX, cal.eyeCenterY + 0.001, 0],
      new THREE.Euler(0, Math.PI / 2, 0, "YXZ")
    );
  }

  // === 1. CYBER ICE VISOR (Head bone — sculpted wrap-around alpine cyber shield with nose arch) ===
  const visorGroup = new THREE.Group();
  visorGroup.name = "CosmeticCyberVisor";
  {
    const visorRadius = 0.089;
    const arcHalf = Math.PI * 0.34;
    const arcSpan = arcHalf * 2;
    const baseHeight = 0.040;

    // Build custom sculpted curved lens mesh with contoured brow arch & ergonomic nose-bridge cutout
    const lensGeo = new THREE.CylinderGeometry(
      visorRadius,
      visorRadius,
      baseHeight,
      44,
      8,
      true,
      -arcHalf,
      arcSpan
    );
    const lPos = lensGeo.getAttribute("position");
    for (let i = 0; i < lPos.count; i++) {
      const vx = lPos.getX(i);
      const vy = lPos.getY(i);
      const vz = lPos.getZ(i);
      const theta = Math.atan2(vx, vz); // 0 at center front, ±arcHalf at temples
      const tNorm = Math.min(1, Math.abs(theta) / arcHalf);
      const vNorm = vy / (baseHeight / 2); // -1 bottom .. +1 top

      // Sleek taper toward temples + sculpted nose-bridge arch at bottom center
      const noseCut = Math.exp(-Math.pow(theta / 0.22, 2)) * 0.0085;
      const browCurve = (1 - tNorm * tNorm) * 0.0032;
      const templeTaper = 1 - tNorm * tNorm * 0.24;

      let nextY = vy * templeTaper;
      if (vNorm < 0) {
        nextY += noseCut * Math.abs(vNorm);
      } else {
        nextY += browCurve * vNorm;
      }
      // Subtle aerodynamic forward rake at top brow
      const rScale = 1 + vNorm * 0.018;
      lPos.setXYZ(i, vx * rScale, nextY, vz * rScale);
    }
    lensGeo.computeVertexNormals();

    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0x22d3ee,
      emissive: 0x0369a1,
      emissiveIntensity: 0.42,
      roughness: 0.05,
      metalness: 0.22,
      transparent: true,
      opacity: 0.62,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      reflectivity: 1.0,
      side: THREE.DoubleSide,
    });
    const lens = new THREE.Mesh(lensGeo, lensMat);
    visorGroup.add(lens);

    // Sculpted brushed titanium upper & lower contoured rims following the exact nose/brow profile
    const frameMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      metalness: 0.88,
      roughness: 0.20,
      clearcoat: 0.75,
    });
    const gunmetalMat = new THREE.MeshPhysicalMaterial({
      color: 0x27364b,
      metalness: 0.78,
      roughness: 0.26,
      clearcoat: 0.55,
    });
    const hudGlowMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.9,
      roughness: 0.15,
    });
    const copperAccentMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      metalness: 0.82,
      roughness: 0.22,
    });

    const topPts: THREE.Vector3[] = [];
    const botPts: THREE.Vector3[] = [];
    const hudPts: THREE.Vector3[] = [];
    const segs = 32;
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const theta = -arcHalf + u * arcSpan;
      const tNorm = Math.min(1, Math.abs(theta) / arcHalf);
      const noseCut = Math.exp(-Math.pow(theta / 0.22, 2)) * 0.0085;
      const browCurve = (1 - tNorm * tNorm) * 0.0032;
      const templeTaper = 1 - tNorm * tNorm * 0.24;

      const rTop = visorRadius * 1.022;
      const rBot = visorRadius * 0.992;
      const topY = (baseHeight / 2) * templeTaper + browCurve;
      const botY = -(baseHeight / 2) * templeTaper + noseCut;

      topPts.push(new THREE.Vector3(Math.sin(theta) * rTop, topY, Math.cos(theta) * rTop));
      botPts.push(new THREE.Vector3(Math.sin(theta) * rBot, botY, Math.cos(theta) * rBot));
      if (s >= 4 && s <= segs - 4) {
        hudPts.push(
          new THREE.Vector3(
            Math.sin(theta) * (visorRadius * 1.008),
            topY - 0.0042,
            Math.cos(theta) * (visorRadius * 1.008)
          )
        );
      }
    }

    const topCurve = new THREE.CatmullRomCurve3(topPts);
    const botCurve = new THREE.CatmullRomCurve3(botPts);
    const hudCurve = new THREE.CatmullRomCurve3(hudPts);

    visorGroup.add(new THREE.Mesh(new THREE.TubeGeometry(topCurve, 40, 0.0034, 10, false), frameMat));
    visorGroup.add(new THREE.Mesh(new THREE.TubeGeometry(botCurve, 40, 0.0022, 8, false), gunmetalMat));
    visorGroup.add(new THREE.Mesh(new THREE.TubeGeometry(hudCurve, 32, 0.0011, 6, false), hudGlowMat));

    // Aerodynamic beveled temple housings (replaces chunky black boxes!)
    const podShape = new THREE.Shape();
    podShape.moveTo(-0.014, -0.0085);
    podShape.lineTo(0.014, -0.0065);
    podShape.lineTo(0.019, 0.0);
    podShape.lineTo(0.014, 0.0075);
    podShape.lineTo(-0.014, 0.0095);
    podShape.lineTo(-0.018, 0.0);
    podShape.closePath();

    const podGeo = new THREE.ExtrudeGeometry(podShape, {
      depth: 0.0075,
      bevelEnabled: true,
      bevelThickness: 0.0022,
      bevelSize: 0.0018,
      bevelSegments: 3,
    });
    podGeo.translate(0, 0, -0.00375);

    for (const side of [-1, 1] as const) {
      const endTheta = side * arcHalf;
      const podAnchor = new THREE.Group();
      podAnchor.position.set(
        Math.sin(endTheta) * (visorRadius * 1.005),
        0.001,
        Math.cos(endTheta) * (visorRadius * 1.005)
      );
      podAnchor.rotation.y = side * (Math.PI / 2 - 0.14);

      const pod = new THREE.Mesh(podGeo, gunmetalMat);
      pod.castShadow = true;
      podAnchor.add(pod);

      // Glowing cyan telemetry LED bar flush on outer temple pod
      const led = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.0019, 0.014, 4, 8),
        hudGlowMat
      );
      led.rotation.z = Math.PI / 2;
      led.position.set(0.001, 0.001, side * 0.0062);
      podAnchor.add(led);

      // Copper-orange precision titanium pivot bolt
      const rivet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0032, 0.0032, 0.0035, 16),
        copperAccentMat
      );
      rivet.rotation.x = Math.PI / 2;
      rivet.position.set(-0.010, 0.001, side * 0.0058);
      podAnchor.add(rivet);

      // Sleek curved titanium temple arm wrapping gently behind fur
      const strap = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.0026, 0.045, 4, 8),
        frameMat
      );
      strap.rotation.z = Math.PI / 2;
      strap.position.set(0.032, 0.001, -side * 0.004);
      strap.rotation.y = side * 0.18;
      podAnchor.add(strap);

      visorGroup.add(podAnchor);
    }

    if (headBone) {
      const visorX = archetype === 2 ? 0.045 : 0.056;
      attachToBoneInBindPose(
        headBone,
        visorGroup,
        [visorX, cal.eyeCenterY + 0.001, 0],
        new THREE.Euler(0, Math.PI / 2, 0, "YXZ")
      );
    }
  }
  groups[1] = visorGroup;

  // === 2. GLACIER WATER FLASK (Right Hand bone — sleek Yeti Rambler / Hydro Flask insulated bottle!) ===
  const flaskGroup = new THREE.Group();
  flaskGroup.name = "CosmeticGlacierFlask";
  {
    // Sleek 2.7:1 insulated canteen profile with ZERO overlapping cylinder seams:
    // 1) Matte navy silicone bumper boot at base (y = -0.106 .. -0.084)
    const bootProfile = [
      new THREE.Vector2(0.0, -0.106),
      new THREE.Vector2(0.0195, -0.106),
      new THREE.Vector2(0.0242, -0.1025),
      new THREE.Vector2(0.0254, -0.097),
      new THREE.Vector2(0.0254, -0.0845),
      new THREE.Vector2(0.0242, -0.0835),
    ];
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x111f36,
      roughness: 0.78,
      metalness: 0.10,
    });
    const bootMesh = new THREE.Mesh(new THREE.LatheGeometry(bootProfile, 56), bootMat);
    bootMesh.castShadow = true;
    flaskGroup.add(bootMesh);

    // 2) Main powder-coated glacier-blue insulated stainless body + smooth domed shoulder (y = -0.084 .. -0.005)
    const bodyProfile = [
      new THREE.Vector2(0.0242, -0.084),
      new THREE.Vector2(0.0248, -0.082),
      new THREE.Vector2(0.0248, -0.026),
      new THREE.Vector2(0.0242, -0.019),
      new THREE.Vector2(0.0222, -0.013),
      new THREE.Vector2(0.0188, -0.0085),
      new THREE.Vector2(0.0160, -0.0055),
    ];
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.12,
      metalness: 0.36,
      roughness: 0.24,
      clearcoat: 0.88,
      clearcoatRoughness: 0.14,
    });
    const bodyMesh = new THREE.Mesh(new THREE.LatheGeometry(bodyProfile, 56), bodyMat);
    bodyMesh.castShadow = true;
    flaskGroup.add(bodyMesh);

    // 3) Brushed stainless-steel neck collar + fine trim pinstripe right above the rubber boot
    const steelMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6edf6,
      metalness: 0.92,
      roughness: 0.14,
      clearcoat: 0.75,
    });
    const neckProfile = [
      new THREE.Vector2(0.0160, -0.0055),
      new THREE.Vector2(0.0166, -0.0035),
      new THREE.Vector2(0.0166, 0.0055),
      new THREE.Vector2(0.0156, 0.0075),
      new THREE.Vector2(0.0, 0.0075),
    ];
    flaskGroup.add(new THREE.Mesh(new THREE.LatheGeometry(neckProfile, 48), steelMat));

    const bootTrimRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.0251, 0.0011, 10, 48),
      steelMat
    );
    bootTrimRing.rotation.x = Math.PI / 2;
    bootTrimRing.position.y = -0.0835;
    flaskGroup.add(bootTrimRing);

    // 4) Sculpted cryo-orange wide-mouth chug cap with 12 knurled vertical grip ribs
    const capProfile = [
      new THREE.Vector2(0.0160, 0.0065),
      new THREE.Vector2(0.0184, 0.0085),
      new THREE.Vector2(0.0188, 0.0115),
      new THREE.Vector2(0.0188, 0.0235),
      new THREE.Vector2(0.0172, 0.0268),
      new THREE.Vector2(0.0145, 0.0278),
      new THREE.Vector2(0.0, 0.0278),
    ];
    const capMat = new THREE.MeshPhysicalMaterial({
      color: 0xf97316,
      roughness: 0.28,
      metalness: 0.14,
      clearcoat: 0.65,
    });
    const capMesh = new THREE.Mesh(new THREE.LatheGeometry(capProfile, 44), capMat);
    capMesh.castShadow = true;
    flaskGroup.add(capMesh);

    const ribMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.42,
      metalness: 0.1,
    });
    const ribGeo = new THREE.CapsuleGeometry(0.0011, 0.010, 3, 6);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const rib = new THREE.Mesh(ribGeo, ribMat);
      rib.position.set(Math.cos(a) * 0.0189, 0.0175, Math.sin(a) * 0.0189);
      flaskGroup.add(rib);
    }

    // 5) Thick molded TripleHaul-style carry arch handle + dark polymer side lugs
    const handleMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.36,
      metalness: 0.22,
      clearcoat: 0.45,
    });
    for (const side of [-1, 1]) {
      const lug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0042, 0.0046, 0.0085, 16),
        handleMat
      );
      lug.position.set(side * 0.0135, 0.027, 0);
      flaskGroup.add(lug);
    }
    const carryArch = new THREE.Mesh(
      new THREE.TorusGeometry(0.0135, 0.0034, 12, 32, Math.PI),
      handleMat
    );
    carryArch.position.y = 0.0285;
    carryArch.castShadow = true;
    flaskGroup.add(carryArch);

    // 6) Crisp mini official 3D Sui droplet emblem mounted cleanly on the upper front body
    const miniFlaskSui = createOfficialSuiEmblem3D(0.023);
    miniFlaskSui.position.set(0, -0.048, 0.0252);
    flaskGroup.add(miniFlaskSui);

    if (rightHandBone) {
      // Natural upright hand carry: fingers wrap cleanly around the bottle collar/handle outside the jacket!
      flaskGroup.position.set(0.020, 0.046, 0.030);
      flaskGroup.rotation.set(0.14, 0.18, Math.PI + 0.10);
      rightHandBone.add(flaskGroup);
    }
  }
  groups[2] = flaskGroup;

  // === 3. CHAMPAGNE GOLD MYSTIC HALO (Head bone — sculpted beveled celestial crown ring + prong-set sapphires) ===
  const haloGroup = new THREE.Group();
  haloGroup.name = "CosmeticMysticHalo";
  const haloSpinner = new THREE.Group();
  haloGroup.add(haloSpinner);
  {
    const haloRadius = 0.094;

    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xead08c,
      emissive: 0xa16207,
      emissiveIntensity: 0.18,
      metalness: 0.92,
      roughness: 0.15,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });
    const innerGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xfde68a,
      emissive: 0xb45309,
      emissiveIntensity: 0.22,
      metalness: 0.9,
      roughness: 0.18,
    });

    // Sculpted beveled flat-crown outer band (replaces chunky plain donut!)
    const crownBandProfile = [
      new THREE.Vector2(haloRadius - 0.0045, -0.0045),
      new THREE.Vector2(haloRadius + 0.0035, -0.0045),
      new THREE.Vector2(haloRadius + 0.0055, -0.0020),
      new THREE.Vector2(haloRadius + 0.0055, 0.0025),
      new THREE.Vector2(haloRadius + 0.0035, 0.0052),
      new THREE.Vector2(haloRadius - 0.0045, 0.0052),
      new THREE.Vector2(haloRadius - 0.0060, 0.0022),
      new THREE.Vector2(haloRadius - 0.0060, -0.0020),
      new THREE.Vector2(haloRadius - 0.0045, -0.0045),
    ];
    const mainBand = new THREE.Mesh(
      new THREE.LatheGeometry(crownBandProfile, 64),
      goldMat
    );
    mainBand.castShadow = true;
    haloSpinner.add(mainBand);

    // Delicate milled upper gold filigree rim + floating inner ice-cyan aura ring
    const filigreeRim = new THREE.Mesh(
      new THREE.TorusGeometry(haloRadius + 0.001, 0.0016, 10, 64),
      innerGoldMat
    );
    filigreeRim.rotation.x = Math.PI / 2;
    filigreeRim.position.y = 0.0062;
    haloSpinner.add(filigreeRim);

    const auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(haloRadius - 0.016, 0.0021, 10, 56),
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.5,
        roughness: 0.12,
      })
    );
    auraRing.rotation.x = Math.PI / 2;
    auraRing.position.y = -0.001;
    haloSpinner.add(auraRing);

    // 4 Prong-Set Faceted Sui Sapphires perched cleanly ABOVE the gold bezel (zero torus clipping!)
    const gemProfile = [
      new THREE.Vector2(0.0, -0.006),
      new THREE.Vector2(0.0075, 0.0),
      new THREE.Vector2(0.0058, 0.007),
      new THREE.Vector2(0.0, 0.0135),
    ];
    const gemGeo = new THREE.LatheGeometry(gemProfile, 6);
    gemGeo.computeVertexNormals();
    const gemMat = new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.85,
      roughness: 0.06,
      metalness: 0.18,
      clearcoat: 1.0,
      flatShading: true,
    });
    const cupGeo = new THREE.CylinderGeometry(0.0085, 0.0058, 0.0055, 6);
    const pearlGeo = new THREE.SphereGeometry(0.0036, 12, 12);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const mount = new THREE.Group();
      mount.position.set(Math.cos(a) * haloRadius, 0.0065, Math.sin(a) * haloRadius);
      mount.rotation.y = -a;

      const cup = new THREE.Mesh(cupGeo, goldMat);
      cup.position.y = 0.0015;
      mount.add(cup);

      const gem = new THREE.Mesh(gemGeo, gemMat);
      gem.position.y = 0.0075;
      mount.add(gem);

      haloSpinner.add(mount);

      // Alternating micro Champagne Gold pearl studs between sapphires
      const midA = a + Math.PI / 4;
      const pearl = new THREE.Mesh(pearlGeo, innerGoldMat);
      pearl.position.set(
        Math.cos(midA) * (haloRadius + 0.002),
        0.0068,
        Math.sin(midA) * (haloRadius + 0.002)
      );
      haloSpinner.add(pearl);
    }

    if (headBone) {
      attachToBoneInBindPose(
        headBone,
        haloGroup,
        [-0.006, 0.905 + cal.headYOffset, 0],
        new THREE.Euler(0.11, 0, 0, "YXZ")
      );
    }
  }
  groups[3] = haloGroup;

  // === 4. ORBITING SUI GLACIER PRISM (Habitat world space — sculpted astrolabe cleanly inside portrait frame!) ===
  const orbitRoot = new THREE.Group();
  orbitRoot.name = "CosmeticSuiCrystal";
  const crystalCore = new THREE.Group();
  const outerGimbalGroup = new THREE.Group();
  const innerGimbalGroup = new THREE.Group();
  orbitRoot.add(crystalCore, outerGimbalGroup, innerGimbalGroup);
  {
    // Sculpted 6-faceted glacier spire crystal + luminous inner core
    const spireProfile = [
      new THREE.Vector2(0.0, -0.095),
      new THREE.Vector2(0.044, -0.025),
      new THREE.Vector2(0.052, 0.0),
      new THREE.Vector2(0.042, 0.032),
      new THREE.Vector2(0.0, 0.105),
    ];
    const prismGeo = new THREE.LatheGeometry(spireProfile, 6);
    prismGeo.computeVertexNormals();
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.58,
      roughness: 0.06,
      metalness: 0.18,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
      flatShading: true,
    });
    const prism = new THREE.Mesh(prismGeo, crystalMat);
    prism.castShadow = true;
    crystalCore.add(prism);

    const innerSpark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.026, 0),
      new THREE.MeshStandardMaterial({
        color: 0xf0f9ff,
        emissive: 0x38bdf8,
        emissiveIntensity: 2.2,
        roughness: 0.08,
      })
    );
    innerSpark.scale.set(0.8, 1.5, 0.8);
    crystalCore.add(innerSpark);

    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xead08c,
      emissive: 0x92400e,
      emissiveIntensity: 0.14,
      metalness: 0.92,
      roughness: 0.16,
      clearcoat: 0.85,
    });
    const titaniumMat = new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      metalness: 0.9,
      roughness: 0.18,
      clearcoat: 0.75,
    });

    // Precision Champagne Gold collar band wrapping the crystal equator
    const waistBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.053, 0.0042, 10, 6),
      goldMat
    );
    waistBand.rotation.x = Math.PI / 2;
    crystalCore.add(waistBand);

    // Outer calibrated Champagne Gold astrolabe ring + 4 compass studs
    const gOuter = new THREE.Mesh(
      new THREE.TorusGeometry(0.132, 0.0052, 14, 56),
      goldMat
    );
    outerGimbalGroup.add(gOuter);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.0082, 12, 12), goldMat);
      stud.position.set(Math.cos(a) * 0.132, Math.sin(a) * 0.132, 0);
      outerGimbalGroup.add(stud);
    }

    // Inner counter-tilted Brushed Titanium gimbal + icy cyan energy ring
    const gInner = new THREE.Mesh(
      new THREE.TorusGeometry(0.104, 0.0038, 12, 48),
      titaniumMat
    );
    gInner.rotation.x = Math.PI / 2;
    innerGimbalGroup.add(gInner);

    const energyRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.150, 0.0018, 8, 56),
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.7,
      })
    );
    energyRing.rotation.x = Math.PI / 2.3;
    innerGimbalGroup.add(energyRing);

    // Crisp mini official Sui emblem floating cleanly on the astrolabe's front axis
    const miniSui = createOfficialSuiEmblem3D(0.078);
    miniSui.position.set(0, 0, 0.068);
    crystalCore.add(miniSui);

    // Positioned cleanly in open space beside Frosty's upper-left headphone (0 earcup overlap, 100% inside portrait frame!)
    orbitRoot.scale.setScalar(0.88);
    orbitRoot.position.set(0.48, 1.49, 0.16);
  }
  groups[4] = orbitRoot;

  const setVisibleCosmetic = (id: CosmeticId) => {
    // Keep signature clear-lens 3D glasses visible on all outfits except when Cyber Ice Visor (1) covers the eyes
    signatureGlasses.visible = id !== 1;
    ([1, 2, 3, 4] as CosmeticId[]).forEach((cid) => {
      const g = groups[cid];
      if (g) g.visible = cid === id;
    });
  };
  setVisibleCosmetic(0);

  const update = (elapsed: number) => {
    if (haloGroup.visible) {
      haloSpinner.rotation.y = elapsed * 0.75;
      haloSpinner.position.y = Math.sin(elapsed * 2.1) * 0.006;
    }
    if (orbitRoot.visible) {
      orbitRoot.position.y = 1.49 + Math.sin(elapsed * 2.0) * 0.048;
      orbitRoot.position.x = 0.48 + Math.cos(elapsed * 0.85) * 0.02;
      crystalCore.rotation.y = elapsed * 0.95;
      outerGimbalGroup.rotation.y = elapsed * 0.65;
      outerGimbalGroup.rotation.z = Math.sin(elapsed * 0.7) * 0.22;
      innerGimbalGroup.rotation.y = -elapsed * 1.1;
      innerGimbalGroup.rotation.x = Math.cos(elapsed * 0.8) * 0.3;
    }
  };

  return { setVisibleCosmetic, update, orbitRoot };
}
