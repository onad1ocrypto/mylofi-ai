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
    lipSeamY: 0.6645,
    lipMinY: 0.634,
    lipMaxY: 0.684,
    lipMinX: 0.128,
    lipFrontStart: 0.128,
    lipFrontFull: 0.148,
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
    lipSeamY: 0.6705,
    lipMinY: 0.640,
    lipMaxY: 0.689,
    lipMinX: 0.130,
    lipFrontStart: 0.130,
    lipFrontFull: 0.150,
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
    lipSeamY: 0.694,
    lipMinY: 0.664,
    lipMaxY: 0.713,
    lipMinX: 0.114,
    lipFrontStart: 0.115,
    lipFrontFull: 0.135,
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
 * Builds the 4 unlockable physical 3D Wardrobe Cosmetics (zero credits, crisp PBR materials).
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

  // === 1. CYBER ICE VISOR (Head bone, wraps sleekly across Lofi's eyes) ===
  const visorGroup = new THREE.Group();
  visorGroup.name = "CosmeticCyberVisor";
  {
    const lensGeo = new THREE.CylinderGeometry(
      0.088,
      0.088,
      0.036,
      36,
      1,
      true,
      -Math.PI * 0.34,
      Math.PI * 0.68
    );
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.32,
      roughness: 0.08,
      metalness: 0.15,
      transparent: true,
      opacity: 0.52,
      clearcoat: 1.0,
      side: THREE.DoubleSide,
    });
    const lens = new THREE.Mesh(lensGeo, lensMat);
    visorGroup.add(lens);

    // Top & bottom brushed titanium trim rims
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.85,
      roughness: 0.22,
    });
    const topRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.089, 0.0038, 10, 32, Math.PI * 0.68),
      rimMat
    );
    topRim.rotation.x = Math.PI / 2;
    topRim.rotation.z = -Math.PI * 0.34 + Math.PI / 2;
    topRim.position.y = 0.018;
    visorGroup.add(topRim);

    const botRim = topRim.clone();
    botRim.position.y = -0.018;
    visorGroup.add(botRim);

    // Glowing orange-cyan side telemetry pods
    const podMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.75,
      roughness: 0.28,
    });
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x4cc9f0,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.0,
    });
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.045), podMat);
      pod.position.set(side * 0.082, 0, 0.02);
      visorGroup.add(pod);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.012, 0.03), ledMat);
      strip.position.set(side * 0.094, 0, 0.02);
      visorGroup.add(strip);
    }

    // Rotate so cylinder front faces +X (bind pose front) -> wait: Cylinder arc 0 is +Z, so rotate Y +PI/2!
    if (headBone) {
      const visorX = archetype === 2 ? 0.030 : 0.045;
      attachToBoneInBindPose(
        headBone,
        visorGroup,
        [visorX, cal.eyeCenterY + 0.001, 0],
        new THREE.Euler(0, Math.PI / 2, 0, "YXZ")
      );
    }
  }
  groups[1] = visorGroup;

  // === 2. GLACIER WATER FLASK (Right Hand bone — Lofi Clean Water mission!) ===
  const flaskGroup = new THREE.Group();
  flaskGroup.name = "CosmeticGlacierFlask";
  {
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      metalness: 0.65,
      roughness: 0.22,
      clearcoat: 0.9,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.031, 0.115, 24), bodyMat);
    body.castShadow = true;
    flaskGroup.add(body);

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.88,
      roughness: 0.18,
    });
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.018, 24), steelMat);
    collar.position.y = 0.064;
    flaskGroup.add(collar);

    const capMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.35,
      metalness: 0.2,
    });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 20), capMat);
    cap.position.y = 0.082;
    flaskGroup.add(cap);

    // Mini glowing Sui frost band around canteen waist
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0315, 0.0315, 0.022, 24),
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.8,
        roughness: 0.2,
      })
    );
    flaskGroup.add(band);

    if (rightHandBone) {
      // Attach directly in R_Hand local space so it rides hand motion cleanly
      flaskGroup.position.set(0.02, -0.02, 0.03);
      flaskGroup.rotation.set(0.3, 0.1, Math.PI / 2);
      rightHandBone.add(flaskGroup);
    }
  }
  groups[2] = flaskGroup;

  // === 3. CHAMPAGNE GOLD MYSTIC HALO (Head bone, floating cleanly above horns) ===
  const haloGroup = new THREE.Group();
  haloGroup.name = "CosmeticMysticHalo";
  const haloSpinner = new THREE.Group();
  haloGroup.add(haloSpinner);
  {
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xe5c07b,
      emissive: 0xb45309,
      emissiveIntensity: 0.18,
      metalness: 0.88,
      roughness: 0.18,
      clearcoat: 0.8,
    });
    const mainRing = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.0085, 16, 48), goldMat);
    mainRing.rotation.x = Math.PI / 2;
    mainRing.castShadow = true;
    haloSpinner.add(mainRing);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.098, 0.0032, 10, 48),
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.35,
      })
    );
    innerRing.rotation.x = Math.PI / 2;
    haloSpinner.add(innerRing);

    // 4 faceted ice-cyan diamond nodes around the halo
    const nodeMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.9,
      roughness: 0.1,
      metalness: 0.2,
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.015, 0), nodeMat);
      gem.position.set(Math.cos(a) * 0.118, 0, Math.sin(a) * 0.118);
      haloSpinner.add(gem);
    }

    if (headBone) {
      attachToBoneInBindPose(
        headBone,
        haloGroup,
        [-0.01, 0.915 + cal.headYOffset, 0],
        new THREE.Euler(0.08, 0, 0, "YXZ")
      );
    }
  }
  groups[3] = haloGroup;

  // === 4. ORBITING SUI GLACIER PRISM (Habitat world space, levitating beside Lofi's shoulder) ===
  const orbitRoot = new THREE.Group();
  orbitRoot.name = "CosmeticSuiCrystal";
  const crystalCore = new THREE.Group();
  orbitRoot.add(crystalCore);
  {
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.92,
    });
    const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.145, 0), crystalMat);
    prism.scale.set(0.75, 1.35, 0.75);
    prism.castShadow = true;
    crystalCore.add(prism);

    const gimbalMat = new THREE.MeshStandardMaterial({
      color: 0xe5c07b,
      metalness: 0.88,
      roughness: 0.2,
    });
    const g1 = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.012, 12, 48), gimbalMat);
    const g2 = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.008, 10, 48), gimbalMat);
    g2.rotation.x = Math.PI / 2;
    g2.rotation.y = Math.PI / 4;
    crystalCore.add(g1, g2);

    // Mini official Sui emblem floating inside/on front of gimbal
    const miniSui = createOfficialSuiEmblem3D(0.13);
    miniSui.position.z = 0.14;
    crystalCore.add(miniSui);

    orbitRoot.position.set(0.78, 1.48, 0.22);
  }
  groups[4] = orbitRoot;

  const setVisibleCosmetic = (id: CosmeticId) => {
    ([1, 2, 3, 4] as CosmeticId[]).forEach((cid) => {
      const g = groups[cid];
      if (g) g.visible = cid === id;
    });
  };
  setVisibleCosmetic(0);

  const update = (elapsed: number) => {
    if (haloGroup.visible) {
      haloSpinner.rotation.y = elapsed * 0.9;
      haloSpinner.position.y = Math.sin(elapsed * 2.2) * 0.008;
    }
    if (orbitRoot.visible) {
      orbitRoot.position.y = 1.46 + Math.sin(elapsed * 2.1) * 0.09;
      orbitRoot.position.x = 0.76 + Math.cos(elapsed * 0.9) * 0.06;
      crystalCore.rotation.y = elapsed * 1.15;
    }
  };

  return { setVisibleCosmetic, update, orbitRoot };
}
