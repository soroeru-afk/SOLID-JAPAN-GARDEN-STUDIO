import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

interface BlockSpec {
  pos: [number, number, number];
  size: [number, number, number];
  rot?: [number, number, number];
  shade?: number;
  uvSeed?: number;
}

function hashSeed(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * ボックスの各面に実寸比例のUV（ドット密度均一）とブロックごとの微細な明暗頂点カラーを付与し、
 * 1つのBufferGeometryに統合する
 */
function buildMergedBlocks(blocks: BlockSpec[], texDensity = 0.85): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  for (let bIdx = 0; bIdx < blocks.length; bIdx++) {
    const b = blocks[bIdx];
    const [w, h, d] = b.size;
    const geo = new THREE.BoxGeometry(w, h, d);

    const uvAttr = geo.attributes.uv as THREE.BufferAttribute;
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const seed = b.uvSeed ?? bIdx + 1;
    const offU = hashSeed(seed * 1.37) * 0.75;
    const offV = hashSeed(seed * 2.91) * 0.75;

    // BoxGeometryの6面(各4頂点, 計24頂点)ごとに実寸に比例したUVを設定
    // 面順序: +X(d,h), -X(d,h), +Y(w,d), -Y(w,d), +Z(w,h), -Z(w,h)
    const faceSizes: [number, number][] = [
      [d, h],
      [d, h],
      [w, d],
      [w, d],
      [w, h],
      [w, h],
    ];

    for (let f = 0; f < 6; f++) {
      const [fw, fh] = faceSizes[f];
      for (let v = 0; v < 4; v++) {
        const vi = f * 4 + v;
        const u = uvAttr.getX(vi) * fw * texDensity + offU;
        const vv = uvAttr.getY(vi) * fh * texDensity + offV;
        uvAttr.setXY(vi, u, vv);
      }
    }
    uvAttr.needsUpdate = true;

    // ブロック内の高さに応じた自然な簡易AO + ブロックごとの明暗バリエーション
    const baseShade = b.shade ?? 0.94 + hashSeed(seed * 4.17) * 0.12;
    const colors = new Float32Array(posAttr.count * 3);
    const halfH = Math.max(h * 0.5, 0.0001);
    for (let i = 0; i < posAttr.count; i++) {
      const localY = posAttr.getY(i);
      const t = (localY + halfH) / (halfH * 2); // 0(bottom) .. 1(top)
      const ao = 0.87 + t * 0.16;
      const c = Math.min(1.12, baseShade * ao);
      colors[i * 3] = c;
      colors[i * 3 + 1] = c;
      colors[i * 3 + 2] = c;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    if (b.rot) {
      const euler = new THREE.Euler(b.rot[0], b.rot[1], b.rot[2]);
      geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(euler));
    }
    geo.translate(b.pos[0], b.pos[1], b.pos[2]);
    geos.push(geo);
  }

  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

export type WallEndStyle = 'free' | 'turnPosZ' | 'turnNegZ' | 'tee' | 'flush';

export interface NamakoWallGeoSet {
  stoneBase: THREE.BufferGeometry;
  namakoLower: THREE.BufferGeometry;
  shikkuiUpper: THREE.BufferGeometry;
  timberFrame: THREE.BufferGeometry;
  kawaraRoof: THREE.BufferGeometry;
}

interface MiterPrismSpec {
  // 4 corners in (y, z) ordered CCW looking from +X
  profile: [number, number][];
  xLeft: (z: number) => number;
  xRight: (z: number) => number;
  shade?: number;
  texDensity?: number;
}

function makeBlockGeometry(b: BlockSpec, texDensity = 0.85): THREE.BufferGeometry {
  const [w, h, d] = b.size;
  const geo = new THREE.BoxGeometry(w, h, d);
  const uvAttr = geo.attributes.uv as THREE.BufferAttribute;
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const seed = b.uvSeed ?? 1;
  const offU = hashSeed(seed * 1.37) * 0.75;
  const offV = hashSeed(seed * 2.91) * 0.75;

  const faceSizes: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];

  for (let f = 0; f < 6; f++) {
    const [fw, fh] = faceSizes[f];
    for (let v = 0; v < 4; v++) {
      const vi = f * 4 + v;
      uvAttr.setXY(vi, uvAttr.getX(vi) * fw * texDensity + offU, uvAttr.getY(vi) * fh * texDensity + offV);
    }
  }
  uvAttr.needsUpdate = true;

  const baseShade = b.shade ?? 0.94 + hashSeed(seed * 4.17) * 0.12;
  const colors = new Float32Array(posAttr.count * 3);
  const halfH = Math.max(h * 0.5, 0.0001);
  for (let i = 0; i < posAttr.count; i++) {
    const t = (posAttr.getY(i) + halfH) / (halfH * 2);
    const c = Math.min(1.12, baseShade * (0.87 + t * 0.16));
    colors[i * 3] = c;
    colors[i * 3 + 1] = c;
    colors[i * 3 + 2] = c;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  if (b.rot) {
    const euler = new THREE.Euler(b.rot[0], b.rot[1], b.rot[2]);
    geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(euler));
  }
  geo.translate(b.pos[0], b.pos[1], b.pos[2]);
  return geo;
}

function makeMiterPrismGeometry(spec: MiterPrismSpec): THREE.BufferGeometry {
  const texDensity = spec.texDensity ?? 0.85;
  const baseShade = spec.shade ?? 1.0;

  let minY = Infinity;
  let maxY = -Infinity;
  for (const [y] of spec.profile) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanY = Math.max(maxY - minY, 0.0001);

  const L: [number, number, number][] = [];
  const R: [number, number, number][] = [];
  for (const [y, z] of spec.profile) {
    let lx = spec.xLeft(z);
    let rx = spec.xRight(z);
    if (lx > rx) {
      const mid = (lx + rx) * 0.5;
      lx = mid;
      rx = mid;
    }
    L.push([lx, y, z]);
    R.push([rx, y, z]);
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const pushVertex = (p: [number, number, number], u: number, v: number) => {
    positions.push(p[0], p[1], p[2]);
    uvs.push(u, v);
    const t = (p[1] - minY) / spanY;
    const c = Math.min(1.12, baseShade * (0.87 + t * 0.16));
    colors.push(c, c, c);
  };

  const pushQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    uva: [number, number],
    uvb: [number, number],
    uvc: [number, number],
    uvd: [number, number]
  ) => {
    const baseIdx = positions.length / 3;
    pushVertex(a, uva[0], uva[1]);
    pushVertex(b, uvb[0], uvb[1]);
    pushVertex(c, uvc[0], uvc[1]);
    pushVertex(d, uvd[0], uvd[1]);
    indices.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
  };

  // Right cap (+X)
  pushQuad(
    R[0],
    R[1],
    R[2],
    R[3],
    [R[0][2] * texDensity, R[0][1] * texDensity],
    [R[1][2] * texDensity, R[1][1] * texDensity],
    [R[2][2] * texDensity, R[2][1] * texDensity],
    [R[3][2] * texDensity, R[3][1] * texDensity]
  );

  // Left cap (-X)
  pushQuad(
    L[0],
    L[3],
    L[2],
    L[1],
    [L[0][2] * texDensity, L[0][1] * texDensity],
    [L[3][2] * texDensity, L[3][1] * texDensity],
    [L[2][2] * texDensity, L[2][1] * texDensity],
    [L[1][2] * texDensity, L[1][1] * texDensity]
  );

  // 4 Side faces
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const edgeLen = Math.hypot(spec.profile[j][0] - spec.profile[i][0], spec.profile[j][1] - spec.profile[i][1]);
    const vLen = edgeLen * texDensity;
    pushQuad(
      L[i],
      L[j],
      R[j],
      R[i],
      [L[i][0] * texDensity, 0],
      [L[j][0] * texDensity, vLen],
      [R[j][0] * texDensity, vLen],
      [R[i][0] * texDensity, 0]
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildMixedPart(prisms: MiterPrismSpec[], blocks: BlockSpec[], texDensity = 0.85): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  for (const p of prisms) {
    geos.push(makeMiterPrismGeometry({ ...p, texDensity: p.texDensity ?? texDensity }));
  }
  for (const b of blocks) {
    geos.push(makeBlockGeometry(b, texDensity));
  }
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

const namakoCache = new Map<string, NamakoWallGeoSet>();

export function getNamakoWallGeometries(
  length = 4.0,
  leftEnd: WallEndStyle = 'free',
  rightEnd: WallEndStyle = 'free',
  drawLeftHip = false,
  drawRightHip = false
): NamakoWallGeoSet {
  const safeLen = Math.max(2.0, Math.min(24.0, Math.round(length * 20) / 20));
  const key = `${safeLen.toFixed(2)}_${leftEnd}_${rightEnd}_${drawLeftHip ? 1 : 0}_${drawRightHip ? 1 : 0}`;
  const hit = namakoCache.get(key);
  if (hit) return hit;

  const halfL = safeLen * 0.5;

  const makeXLeft = (style: WallEndStyle, freeExt: number, teeFlatInset: number, roofSide: 'both' | 'posZ' | 'negZ') => {
    return (z: number) => {
      switch (style) {
        case 'turnPosZ':
          return -halfL + z;
        case 'turnNegZ':
          return -halfL - z;
        case 'tee':
          if (roofSide === 'posZ') return -halfL + Math.max(0, z);
          if (roofSide === 'negZ') return -halfL + Math.max(0, -z);
          return -halfL + teeFlatInset;
        case 'flush':
          return -halfL;
        case 'free':
        default:
          return -halfL - freeExt;
      }
    };
  };

  const makeXRight = (style: WallEndStyle, freeExt: number, teeFlatInset: number, roofSide: 'both' | 'posZ' | 'negZ') => {
    return (z: number) => {
      switch (style) {
        case 'turnPosZ':
          return halfL - z;
        case 'turnNegZ':
          return halfL + z;
        case 'tee':
          if (roofSide === 'posZ') return halfL - Math.max(0, z);
          if (roofSide === 'negZ') return halfL - Math.max(0, -z);
          return halfL - teeFlatInset;
        case 'flush':
          return halfL;
        case 'free':
        default:
          return halfL + freeExt;
      }
    };
  };

  // 1. 基礎石垣 (stoneBase)
  const stonePrisms: MiterPrismSpec[] = [
    {
      profile: [
        [0, 0.27],
        [0, -0.27],
        [0.28, -0.27],
        [0.28, 0.27],
      ],
      xLeft: makeXLeft(leftEnd, 0.01, 0.02, 'both'),
      xRight: makeXRight(rightEnd, 0.01, 0.02, 'both'),
      shade: 0.94,
    },
    {
      profile: [
        [0.28, 0.24],
        [0.28, -0.24],
        [0.45, -0.24],
        [0.45, 0.24],
      ],
      xLeft: makeXLeft(leftEnd, 0.0, 0.02, 'both'),
      xRight: makeXRight(rightEnd, 0.0, 0.02, 'both'),
      shade: 0.99,
    },
  ];

  // 2. 下部：なまこ壁 (namakoLower)
  const namakoPrisms: MiterPrismSpec[] = [
    {
      profile: [
        [0.45, 0.18],
        [0.45, -0.18],
        [1.35, -0.18],
        [1.35, 0.18],
      ],
      xLeft: makeXLeft(leftEnd, 0.0, 0.02, 'both'),
      xRight: makeXRight(rightEnd, 0.0, 0.02, 'both'),
      shade: 1.0,
    },
  ];

  // 3. 上部：白漆喰塗籠壁 (shikkuiUpper)
  const shikkuiPrisms: MiterPrismSpec[] = [
    {
      profile: [
        [1.35, 0.16],
        [1.35, -0.16],
        [1.93, -0.16],
        [1.93, 0.16],
      ],
      xLeft: makeXLeft(leftEnd, 0.0, 0.02, 'both'),
      xRight: makeXRight(rightEnd, 0.0, 0.02, 'both'),
      shade: 1.0,
    },
  ];

  // 4. 木部構造 (timberFrame: 腰見切り・桁・隅柱・垂木)
  const timberPrisms: MiterPrismSpec[] = [
    // 腰見切り（胴縁）
    {
      profile: [
        [1.31, 0.205],
        [1.31, -0.205],
        [1.39, -0.205],
        [1.39, 0.205],
      ],
      xLeft: makeXLeft(leftEnd, 0.01, 0.02, 'both'),
      xRight: makeXRight(rightEnd, 0.01, 0.02, 'both'),
      shade: 0.94,
    },
    // 上部桁木
    {
      profile: [
        [1.89, 0.21],
        [1.89, -0.21],
        [1.99, -0.21],
        [1.99, 0.21],
      ],
      xLeft: makeXLeft(leftEnd, 0.02, 0.02, 'both'),
      xRight: makeXRight(rightEnd, 0.02, 0.02, 'both'),
      shade: 0.98,
    },
  ];

  const timberBlocks: BlockSpec[] = [];
  if (leftEnd === 'free') {
    timberBlocks.push({
      pos: [-halfL + 0.06, 1.18, 0],
      size: [0.14, 1.56, 0.4],
      shade: 0.96,
      uvSeed: 960,
    });
  }
  if (rightEnd === 'free') {
    timberBlocks.push({
      pos: [halfL - 0.06, 1.18, 0],
      size: [0.14, 1.56, 0.4],
      shade: 0.96,
      uvSeed: 961,
    });
  }

  // 軒下垂木（一定ピッチ約0.52mで延長）
  const rafterStartX = -halfL + (leftEnd === 'free' ? 0.24 : 0.65);
  const rafterEndX = halfL - (rightEnd === 'free' ? 0.24 : 0.65);
  if (rafterEndX > rafterStartX) {
    const rCount = Math.max(2, Math.round((rafterEndX - rafterStartX) / 0.52) + 1);
    for (let i = 0; i < rCount; i++) {
      const rx = rCount === 1 ? 0 : rafterStartX + (i / (rCount - 1)) * (rafterEndX - rafterStartX);
      timberBlocks.push(
        { pos: [rx, 1.98, 0.34], size: [0.065, 0.065, 0.42], rot: [0.34, 0, 0], shade: 0.92, uvSeed: 965 + i },
        { pos: [rx, 1.98, -0.34], size: [0.065, 0.065, 0.42], rot: [-0.34, 0, 0], shade: 0.92, uvSeed: 1200 + i }
      );
    }
  }

  // 5. 瓦屋根 (kawaraRoof)
  const roofPrisms: MiterPrismSpec[] = [
    // 前側（+Z）勾配屋根板
    {
      profile: [
        [1.94, 0.74],
        [2.22, 0.0],
        [2.3, 0.0],
        [2.02, 0.74],
      ],
      xLeft: makeXLeft(leftEnd, 0.08, 0, 'posZ'),
      xRight: makeXRight(rightEnd, 0.08, 0, 'posZ'),
      shade: 0.96,
    },
    // 後側（-Z）勾配屋根板
    {
      profile: [
        [2.22, 0.0],
        [1.94, -0.74],
        [2.02, -0.74],
        [2.3, 0.0],
      ],
      xLeft: makeXLeft(leftEnd, 0.08, 0, 'negZ'),
      xRight: makeXRight(rightEnd, 0.08, 0, 'negZ'),
      shade: 0.96,
    },
    // 前側軒瓦（軒先）
    {
      profile: [
        [1.95, 0.78],
        [1.95, 0.7],
        [2.04, 0.7],
        [2.04, 0.78],
      ],
      xLeft: makeXLeft(leftEnd, 0.08, 0, 'posZ'),
      xRight: makeXRight(rightEnd, 0.08, 0, 'posZ'),
      shade: 1.02,
    },
    // 後側軒瓦（軒先）
    {
      profile: [
        [1.95, -0.7],
        [1.95, -0.78],
        [2.04, -0.78],
        [2.04, -0.7],
      ],
      xLeft: makeXLeft(leftEnd, 0.08, 0, 'negZ'),
      xRight: makeXRight(rightEnd, 0.08, 0, 'negZ'),
      shade: 1.02,
    },
    // 棟瓦 3段重ね
    {
      profile: [
        [2.29, 0.12],
        [2.29, -0.12],
        [2.37, -0.12],
        [2.37, 0.12],
      ],
      xLeft: makeXLeft(leftEnd, 0.09, 0, 'both'),
      xRight: makeXRight(rightEnd, 0.09, 0, 'both'),
      shade: 0.98,
    },
    {
      profile: [
        [2.37, 0.09],
        [2.37, -0.09],
        [2.44, -0.09],
        [2.44, 0.09],
      ],
      xLeft: makeXLeft(leftEnd, 0.09, 0, 'both'),
      xRight: makeXRight(rightEnd, 0.09, 0, 'both'),
      shade: 1.02,
    },
    {
      profile: [
        [2.44, 0.065],
        [2.44, -0.065],
        [2.5, -0.065],
        [2.5, 0.065],
      ],
      xLeft: makeXLeft(leftEnd, 0.09, 0, 'both'),
      xRight: makeXRight(rightEnd, 0.09, 0, 'both'),
      shade: 1.05,
    },
  ];

  const roofBlocks: BlockSpec[] = [];

  // 自由端の鬼瓦
  if (leftEnd === 'free') {
    roofBlocks.push({
      pos: [-halfL - 0.05, 2.44, 0],
      size: [0.1, 0.24, 0.28],
      shade: 1.06,
      uvSeed: 987,
    });
  }
  if (rightEnd === 'free') {
    roofBlocks.push({
      pos: [halfL + 0.05, 2.44, 0],
      size: [0.1, 0.24, 0.28],
      shade: 1.06,
      uvSeed: 988,
    });
  }

  // 丸瓦筋（約0.26m間隔で延長、45度隅・谷に沿って自動トリム）
  const slopeAngle = Math.atan2(0.28, 0.74);
  const cosSlope = Math.cos(slopeAngle);
  const yRoofTop = (az: number) => 2.3 - (0.28 / 0.74) * az;

  const ribStep = 0.26;
  const maxRibIndex = Math.ceil((halfL + 0.68) / ribStep);
  for (let idx = -maxRibIndex; idx <= maxRibIndex; idx++) {
    const x = idx * ribStep;

    // +Z 勾配面 (z > 0)
    let posZMin = 0.1;
    let posZMax = 0.74;
    if (leftEnd === 'free' || leftEnd === 'flush') {
      if (x < -halfL + (leftEnd === 'free' ? -0.02 : 0.04)) posZMax = -1;
    } else if (leftEnd === 'turnPosZ' || leftEnd === 'tee') {
      posZMax = Math.min(posZMax, x + halfL - 0.04);
    } else if (leftEnd === 'turnNegZ') {
      posZMin = Math.max(posZMin, -halfL - x + 0.04);
    }

    if (rightEnd === 'free' || rightEnd === 'flush') {
      if (x > halfL + (rightEnd === 'free' ? 0.02 : -0.04)) posZMax = -1;
    } else if (rightEnd === 'turnPosZ' || rightEnd === 'tee') {
      posZMax = Math.min(posZMax, halfL - x - 0.04);
    } else if (rightEnd === 'turnNegZ') {
      posZMin = Math.max(posZMin, x - halfL + 0.04);
    }

    if (posZMax - posZMin >= 0.14) {
      const midZ = (posZMin + posZMax) * 0.5;
      const lenZ = (posZMax - posZMin) / cosSlope;
      roofBlocks.push({
        pos: [x, yRoofTop(midZ) + 0.02, midZ],
        size: [0.065, 0.065, lenZ],
        rot: [slopeAngle, 0, 0],
        shade: 1.04,
        uvSeed: 1400 + idx,
      });
    }

    // -Z 勾配面 (z < 0, az = -z > 0)
    let negAzMin = 0.1;
    let negAzMax = 0.74;
    if (leftEnd === 'free' || leftEnd === 'flush') {
      if (x < -halfL + (leftEnd === 'free' ? -0.02 : 0.04)) negAzMax = -1;
    } else if (leftEnd === 'turnNegZ' || leftEnd === 'tee') {
      negAzMax = Math.min(negAzMax, x + halfL - 0.04);
    } else if (leftEnd === 'turnPosZ') {
      negAzMin = Math.max(negAzMin, -halfL - x + 0.04);
    }

    if (rightEnd === 'free' || rightEnd === 'flush') {
      if (x > halfL + (rightEnd === 'free' ? 0.02 : -0.04)) negAzMax = -1;
    } else if (rightEnd === 'turnNegZ' || rightEnd === 'tee') {
      negAzMax = Math.min(negAzMax, halfL - x - 0.04);
    } else if (rightEnd === 'turnPosZ') {
      negAzMin = Math.max(negAzMin, x - halfL + 0.04);
    }

    if (negAzMax - negAzMin >= 0.14) {
      const midAz = (negAzMin + negAzMax) * 0.5;
      const lenZ = (negAzMax - negAzMin) / cosSlope;
      roofBlocks.push({
        pos: [x, yRoofTop(midAz) + 0.02, -midAz],
        size: [0.065, 0.065, lenZ],
        rot: [-slopeAngle, 0, 0],
        shade: 1.04,
        uvSeed: 1800 + idx,
      });
    }
  }

  // 90度入隅・出隅の45度隅棟（くだり棟瓦）と隅鬼瓦
  const addCornerHip = (cornerX: number, signX: number, signZ: number, seedBase: number) => {
    const start = new THREE.Vector3(cornerX, 2.34, 0);
    const end = new THREE.Vector3(cornerX + signX * 0.75, 2.04, signZ * 0.75);
    const dir = new THREE.Vector3().subVectors(end, start);
    const hipLen = dir.length();
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
    const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');

    roofBlocks.push(
      {
        pos: [mid.x, mid.y, mid.z],
        size: [0.14, 0.085, hipLen],
        rot: [e.x, e.y, e.z],
        shade: 1.02,
        uvSeed: seedBase,
      },
      {
        pos: [mid.x, mid.y + 0.055, mid.z],
        size: [0.09, 0.06, hipLen * 0.96],
        rot: [e.x, e.y, e.z],
        shade: 1.06,
        uvSeed: seedBase + 1,
      },
      // 外隅の隅鬼瓦
      {
        pos: [cornerX + signX * 0.7, 2.1, signZ * 0.7],
        size: [0.13, 0.17, 0.13],
        rot: [0, Math.atan2(signX, signZ), 0],
        shade: 1.08,
        uvSeed: seedBase + 2,
      },
      // 頂部の棟交点飾り瓦
      {
        pos: [cornerX, 2.47, 0],
        size: [0.22, 0.15, 0.22],
        shade: 1.07,
        uvSeed: seedBase + 3,
      }
    );
  };

  if (drawLeftHip && (leftEnd === 'turnPosZ' || leftEnd === 'turnNegZ')) {
    addCornerHip(-halfL, -1, leftEnd === 'turnPosZ' ? -1 : 1, 2100);
  }
  if (drawRightHip && (rightEnd === 'turnPosZ' || rightEnd === 'turnNegZ')) {
    addCornerHip(halfL, 1, rightEnd === 'turnPosZ' ? -1 : 1, 2120);
  }

  const built: NamakoWallGeoSet = {
    stoneBase: buildMixedPart(stonePrisms, [], 1.0),
    namakoLower: buildMixedPart(namakoPrisms, [], 0.85),
    shikkuiUpper: buildMixedPart(shikkuiPrisms, [], 1.0),
    timberFrame: buildMixedPart(timberPrisms, timberBlocks, 1.0),
    kawaraRoof: buildMixedPart(roofPrisms, roofBlocks, 0.95),
  };

  if (namakoCache.size > 64) {
    const firstKey = namakoCache.keys().next().value;
    if (firstKey) {
      const old = namakoCache.get(firstKey);
      if (old) {
        old.stoneBase.dispose();
        old.namakoLower.dispose();
        old.shikkuiUpper.dispose();
        old.timberFrame.dispose();
        old.kawaraRoof.dispose();
      }
      namakoCache.delete(firstKey);
    }
  }
  namakoCache.set(key, built);
  return built;
}

export interface BukeYashikiGeoSet {
  stoneBase: THREE.BufferGeometry;
  woodDeck: THREE.BufferGeometry;
  namakoBase: THREE.BufferGeometry;
  shikkuiWall: THREE.BufferGeometry;
  shojiLattice: THREE.BufferGeometry;
  timberFrame: THREE.BufferGeometry;
  kawaraRoof: THREE.BufferGeometry;
}

const bukeYashikiCache = new Map<string, BukeYashikiGeoSet>();

export function getBukeYashikiGeometries(
  rawWidth = 5.6,
  leftEnd: WallEndStyle = 'free',
  rightEnd: WallEndStyle = 'free',
  drawLeftHip = false,
  drawRightHip = false,
  leftJointOffset?: number,
  rightJointOffset?: number
): BukeYashikiGeoSet {
  const width = Math.max(5.6, Math.min(24.0, Math.round(rawWidth * 10) / 10));
  const extra = Math.max(0, width - 5.6);
  const halfExtra = extra * 0.5;
  const halfWidth = width * 0.5;
  const halfSideWall = 2.22 + halfExtra;
  const halfCornerPost = 2.28 + halfExtra;
  const halfRoof = 2.84 + halfExtra;
  const frontWingSpan = 1.4 + halfExtra;

  const defaultLeftJoint = -(0.75 + halfExtra);
  const defaultRightJoint = 0.75 + halfExtra;
  const clampJoint = (val: number, minV: number, maxV: number) => Math.max(minV, Math.min(maxV, val));
  let leftJoint =
    leftEnd === 'free' || leftEnd === 'flush' || leftJointOffset === undefined
      ? defaultLeftJoint
      : Math.round(clampJoint(leftJointOffset, -(halfWidth - 0.5), halfWidth - 1.2) * 20) / 20;
  let rightJoint =
    rightEnd === 'free' || rightEnd === 'flush' || rightJointOffset === undefined
      ? defaultRightJoint
      : Math.round(clampJoint(rightJointOffset, -(halfWidth - 1.2), halfWidth - 0.5) * 20) / 20;
  if (leftJoint > rightJoint - 0.4) {
    const mid = (leftJoint + rightJoint) * 0.5;
    leftJoint = Math.round((mid - 0.2) * 20) / 20;
    rightJoint = Math.round((mid + 0.2) * 20) / 20;
  }

  const key = `${width.toFixed(1)}_${leftEnd}_${rightEnd}_${drawLeftHip ? 1 : 0}_${drawRightHip ? 1 : 0}_${
    leftEnd === 'free' || leftEnd === 'flush' ? 'd' : leftJoint.toFixed(2)
  }_${rightEnd === 'free' || rightEnd === 'flush' ? 'd' : rightJoint.toFixed(2)}`;
  const cached = bukeYashikiCache.get(key);
  if (cached) return cached;

  type BukeRoofSide = 'both' | 'posZ' | 'negZ' | 'ridge';
  const makeXLeft = (
    style: WallEndStyle,
    freeX: number,
    flushX: number,
    teeInset: number,
    roofSide: BukeRoofSide
  ) => {
    return (z: number) => {
      const dz = z + 0.15;
      switch (style) {
        case 'turnPosZ':
          return leftJoint + dz;
        case 'turnNegZ':
          return leftJoint - dz;
        case 'tee':
          if (roofSide === 'ridge') return leftJoint;
          if (roofSide === 'posZ') return leftJoint + Math.max(0, dz);
          if (roofSide === 'negZ') return leftJoint + Math.max(0, -dz);
          return leftJoint + Math.max(teeInset, Math.abs(dz));
        case 'flush':
          return flushX;
        case 'free':
        default:
          return freeX;
      }
    };
  };

  const makeXRight = (
    style: WallEndStyle,
    freeX: number,
    flushX: number,
    teeInset: number,
    roofSide: BukeRoofSide
  ) => {
    return (z: number) => {
      const dz = z + 0.15;
      switch (style) {
        case 'turnPosZ':
          return rightJoint - dz;
        case 'turnNegZ':
          return rightJoint + dz;
        case 'tee':
          if (roofSide === 'ridge') return rightJoint;
          if (roofSide === 'posZ') return rightJoint - Math.max(0, dz);
          if (roofSide === 'negZ') return rightJoint - Math.max(0, -dz);
          return rightJoint - Math.max(teeInset, Math.abs(dz));
        case 'flush':
          return flushX;
        case 'free':
        default:
          return freeX;
      }
    };
  };

  const frontLeftEave = makeXLeft(leftEnd, -halfRoof, -halfWidth, 0, 'posZ')(1.94);
  const frontRightEave = makeXRight(rightEnd, halfRoof, halfWidth, 0, 'posZ')(1.94);
  const showFrontEntrance = frontLeftEave <= -1.12 && frontRightEave >= 1.12;

  const frontWallLeftAt = makeXLeft(leftEnd, -halfSideWall, -halfWidth, 1.35, 'both');
  const frontWallRightAt = makeXRight(rightEnd, halfSideWall, halfWidth, 1.35, 'both');
  const frontPostLeftX = makeXLeft(leftEnd, -halfCornerPost, -halfWidth, 1.38, 'both')(1.36);
  const frontPostRightX = makeXRight(rightEnd, halfCornerPost, halfWidth, 1.38, 'both')(1.36);
  const backPostLeftX = makeXLeft(leftEnd, -halfCornerPost, -halfWidth, 1.38, 'both')(-1.66);
  const backPostRightX = makeXRight(rightEnd, halfCornerPost, halfWidth, 1.38, 'both')(-1.66);

  // 1. 基礎石垣 (stoneBase)
  const stonePrisms: MiterPrismSpec[] = [
    {
      profile: [
        [0, 1.59],
        [0, -1.89],
        [0.42, -1.89],
        [0.42, 1.59],
      ],
      xLeft: makeXLeft(leftEnd, -(2.56 + halfExtra), -halfWidth, 1.45, 'both'),
      xRight: makeXRight(rightEnd, 2.56 + halfExtra, halfWidth, 1.45, 'both'),
      shade: 0.94,
    },
    {
      profile: [
        [0.36, 1.63],
        [0.36, 1.49],
        [0.44, 1.49],
        [0.44, 1.63],
      ],
      xLeft: makeXLeft(leftEnd, -(2.62 + halfExtra), -halfWidth, 1.45, 'both'),
      xRight: makeXRight(rightEnd, 2.62 + halfExtra, halfWidth, 1.45, 'both'),
      shade: 1.02,
    },
    {
      profile: [
        [0.36, -1.79],
        [0.36, -1.93],
        [0.44, -1.93],
        [0.44, -1.79],
      ],
      xLeft: makeXLeft(leftEnd, -(2.62 + halfExtra), -halfWidth, 1.45, 'both'),
      xRight: makeXRight(rightEnd, 2.62 + halfExtra, halfWidth, 1.45, 'both'),
      shade: 0.98,
    },
  ];

  const stoneBaseBlocks: BlockSpec[] = [];
  if (leftEnd === 'free') {
    stoneBaseBlocks.push(
      { pos: [-(2.56 + halfExtra), 0.4, -0.15], size: [0.14, 0.08, 3.56], shade: 1.0, uvSeed: 1004 },
      { pos: [-(2.42 + halfExtra), 0.12, 1.72], size: [0.24, 0.24, 0.24], shade: 0.92, uvSeed: 1006 }
    );
  }
  if (rightEnd === 'free') {
    stoneBaseBlocks.push(
      { pos: [2.56 + halfExtra, 0.4, -0.15], size: [0.14, 0.08, 3.56], shade: 1.0, uvSeed: 1005 },
      { pos: [2.42 + halfExtra, 0.12, 1.72], size: [0.24, 0.24, 0.24], shade: 0.92, uvSeed: 1009 }
    );
  }
  if (showFrontEntrance) {
    stoneBaseBlocks.push(
      { pos: [-1.15, 0.12, 1.72], size: [0.24, 0.24, 0.24], shade: 0.92, uvSeed: 1007 },
      { pos: [1.15, 0.12, 1.72], size: [0.24, 0.24, 0.24], shade: 0.92, uvSeed: 1008 },
      { pos: [0, 0.2, 1.88], size: [1.74, 0.4, 0.54], shade: 1.02, uvSeed: 1010 },
      { pos: [0, 0.07, 2.28], size: [1.42, 0.14, 0.42], shade: 0.98, uvSeed: 1011 }
    );
  }
  const footLeftLim = makeXLeft(leftEnd, -(2.55 + halfExtra), -halfWidth, 1.5, 'both')(1.98);
  const footRightLim = makeXRight(rightEnd, 2.55 + halfExtra, halfWidth, 1.5, 'both')(1.98);
  if (showFrontEntrance) {
    const lStart = Math.max(footLeftLim, -(2.55 + halfExtra));
    const lEnd = -1.15;
    if (lEnd - lStart > 0.25) {
      stoneBaseBlocks.push({
        pos: [(lStart + lEnd) * 0.5, 0.05, 1.98],
        size: [lEnd - lStart, 0.1, 0.22],
        shade: 0.95,
        uvSeed: 1012,
      });
    }
    const rStart = 1.15;
    const rEnd = Math.min(footRightLim, 2.55 + halfExtra);
    if (rEnd - rStart > 0.25) {
      stoneBaseBlocks.push({
        pos: [(rStart + rEnd) * 0.5, 0.05, 1.98],
        size: [rEnd - rStart, 0.1, 0.22],
        shade: 0.95,
        uvSeed: 1013,
      });
    }
  } else if (footRightLim - footLeftLim > 0.4) {
    stoneBaseBlocks.push({
      pos: [(footLeftLim + footRightLim) * 0.5, 0.05, 1.98],
      size: [footRightLim - footLeftLim, 0.1, 0.22],
      shade: 0.95,
      uvSeed: 1012,
    });
  }

  // 2. 木造縁側・式台 (woodDeck)
  const woodDeckPrisms: MiterPrismSpec[] = [
    {
      profile: [
        [0.43, 1.82],
        [0.43, 1.3],
        [0.53, 1.3],
        [0.53, 1.82],
      ],
      xLeft: makeXLeft(leftEnd, -(2.58 + halfExtra), -halfWidth, 1.45, 'both'),
      xRight: makeXRight(rightEnd, 2.58 + halfExtra, halfWidth, 1.45, 'both'),
      shade: 0.98,
    },
  ];
  const woodDeckBlocks: BlockSpec[] = [];
  if (leftEnd === 'free') {
    woodDeckBlocks.push({ pos: [-(2.44 + halfExtra), 0.48, -0.15], size: [0.36, 0.1, 3.48], shade: 0.95, uvSeed: 1021 });
  }
  if (rightEnd === 'free') {
    woodDeckBlocks.push({ pos: [2.44 + halfExtra, 0.48, -0.15], size: [0.36, 0.1, 3.48], shade: 0.95, uvSeed: 1022 });
  }
  if (showFrontEntrance) {
    woodDeckBlocks.push(
      { pos: [0, 0.5, 1.68], size: [1.76, 0.12, 0.62], shade: 1.03, uvSeed: 1023 },
      { pos: [0, 0.36, 1.96], size: [1.62, 0.08, 0.24], shade: 0.96, uvSeed: 1024 }
    );
  }

  // 3. 下部：なまこ壁腰壁 (namakoBase)
  const namakoPrisms: MiterPrismSpec[] = [
    {
      profile: [
        [0.52, -1.48],
        [0.52, -1.76],
        [1.28, -1.76],
        [1.28, -1.48],
      ],
      xLeft: makeXLeft(leftEnd, -(2.31 + halfExtra), -halfWidth, 1.35, 'both'),
      xRight: makeXRight(rightEnd, 2.31 + halfExtra, halfWidth, 1.35, 'both'),
      shade: 0.96,
    },
  ];
  if (showFrontEntrance) {
    namakoPrisms.push(
      {
        profile: [
          [0.52, 1.46],
          [0.52, 1.18],
          [1.28, 1.18],
          [1.28, 1.46],
        ],
        xLeft: makeXLeft(leftEnd, -(2.29 + halfExtra), -halfWidth, 1.35, 'both'),
        xRight: () => -0.87,
        shade: 1.0,
      },
      {
        profile: [
          [0.52, 1.46],
          [0.52, 1.18],
          [1.28, 1.18],
          [1.28, 1.46],
        ],
        xLeft: () => 0.87,
        xRight: makeXRight(rightEnd, 2.29 + halfExtra, halfWidth, 1.35, 'both'),
        shade: 1.0,
      }
    );
  } else {
    namakoPrisms.push({
      profile: [
        [0.52, 1.46],
        [0.52, 1.18],
        [1.28, 1.18],
        [1.28, 1.46],
      ],
      xLeft: makeXLeft(leftEnd, -(2.29 + halfExtra), -halfWidth, 1.35, 'both'),
      xRight: makeXRight(rightEnd, 2.29 + halfExtra, halfWidth, 1.35, 'both'),
      shade: 1.0,
    });
  }
  const namakoBaseBlocks: BlockSpec[] = [];
  if (leftEnd === 'free') {
    namakoBaseBlocks.push({ pos: [-halfSideWall, 0.9, -0.15], size: [0.28, 0.76, 3.12], shade: 0.98, uvSeed: 1031 });
  }
  if (rightEnd === 'free') {
    namakoBaseBlocks.push({ pos: [halfSideWall, 0.9, -0.15], size: [0.28, 0.76, 3.12], shade: 0.98, uvSeed: 1032 });
  }

  // 4. 上部：白漆喰壁・妻壁 (shikkuiWall)
  const shikkuiPrisms: MiterPrismSpec[] = [
    {
      profile: [
        [1.28, -1.49],
        [1.28, -1.75],
        [2.4, -1.75],
        [2.4, -1.49],
      ],
      xLeft: makeXLeft(leftEnd, -(2.3 + halfExtra), -halfWidth, 1.35, 'both'),
      xRight: makeXRight(rightEnd, 2.3 + halfExtra, halfWidth, 1.35, 'both'),
      shade: 0.97,
    },
  ];
  if (showFrontEntrance) {
    shikkuiPrisms.push(
      {
        profile: [
          [1.28, 1.45],
          [1.28, 1.19],
          [2.4, 1.19],
          [2.4, 1.45],
        ],
        xLeft: makeXLeft(leftEnd, -(2.29 + halfExtra), -halfWidth, 1.35, 'both'),
        xRight: () => -0.87,
        shade: 1.0,
      },
      {
        profile: [
          [1.28, 1.45],
          [1.28, 1.19],
          [2.4, 1.19],
          [2.4, 1.45],
        ],
        xLeft: () => 0.87,
        xRight: makeXRight(rightEnd, 2.29 + halfExtra, halfWidth, 1.35, 'both'),
        shade: 1.0,
      }
    );
  } else {
    shikkuiPrisms.push({
      profile: [
        [1.28, 1.45],
        [1.28, 1.19],
        [2.4, 1.19],
        [2.4, 1.45],
      ],
      xLeft: makeXLeft(leftEnd, -(2.29 + halfExtra), -halfWidth, 1.35, 'both'),
      xRight: makeXRight(rightEnd, 2.29 + halfExtra, halfWidth, 1.35, 'both'),
      shade: 1.0,
    });
  }

  const shikkuiWallBlocks: BlockSpec[] = [];
  if (showFrontEntrance) {
    shikkuiWallBlocks.push({ pos: [0, 2.22, 1.32], size: [1.86, 0.36, 0.26], shade: 1.0, uvSeed: 1045 });
  }
  if (leftEnd === 'free') {
    shikkuiWallBlocks.push(
      { pos: [-halfSideWall, 1.84, -0.15], size: [0.26, 1.12, 3.1], shade: 0.99, uvSeed: 1041 },
      { pos: [-halfSideWall, 2.52, -0.15], size: [0.24, 0.24, 2.66], shade: 1.0, uvSeed: 1046 },
      { pos: [-halfSideWall, 2.74, -0.15], size: [0.24, 0.22, 1.98], shade: 1.01, uvSeed: 1047 },
      { pos: [-halfSideWall, 2.94, -0.15], size: [0.24, 0.2, 1.28], shade: 1.02, uvSeed: 1048 },
      { pos: [-halfSideWall, 3.12, -0.15], size: [0.24, 0.18, 0.6], shade: 1.02, uvSeed: 1049 }
    );
  }
  if (rightEnd === 'free') {
    shikkuiWallBlocks.push(
      { pos: [halfSideWall, 1.84, -0.15], size: [0.26, 1.12, 3.1], shade: 0.99, uvSeed: 1042 },
      { pos: [halfSideWall, 2.52, -0.15], size: [0.24, 0.24, 2.66], shade: 1.0, uvSeed: 1050 },
      { pos: [halfSideWall, 2.74, -0.15], size: [0.24, 0.22, 1.98], shade: 1.01, uvSeed: 1051 },
      { pos: [halfSideWall, 2.94, -0.15], size: [0.24, 0.2, 1.28], shade: 1.02, uvSeed: 1052 },
      { pos: [halfSideWall, 3.12, -0.15], size: [0.24, 0.18, 0.6], shade: 1.02, uvSeed: 1053 }
    );
  }

  // 5. 障子・格子窓 (shojiLattice)
  const shojiLatticeBlocks: BlockSpec[] = [];
  if (showFrontEntrance) {
    shojiLatticeBlocks.push(
      { pos: [-0.42, 1.3, 1.34], size: [0.82, 1.48, 0.08], shade: 0.99, uvSeed: 1060 },
      { pos: [0.42, 1.3, 1.3], size: [0.82, 1.48, 0.08], shade: 0.97, uvSeed: 1061 }
    );
  }
  if (leftEnd === 'free') {
    shojiLatticeBlocks.push({
      pos: [-halfSideWall - 0.04, 1.66, -0.15],
      size: [0.08, 0.64, 1.28],
      shade: 0.98,
      uvSeed: 1064,
    });
  }
  if (rightEnd === 'free') {
    shojiLatticeBlocks.push({
      pos: [halfSideWall + 0.04, 1.66, -0.15],
      size: [0.08, 0.64, 1.28],
      shade: 0.98,
      uvSeed: 1065,
    });
  }

  // 6. 木部構造 (timberFrame)
  const timberPrisms: MiterPrismSpec[] = [
    // 正面・腰桁
    {
      profile: [
        [1.23, 1.53],
        [1.23, 1.19],
        [1.33, 1.19],
        [1.33, 1.53],
      ],
      xLeft: makeXLeft(leftEnd, -(2.37 + halfExtra), -halfWidth, 1.35, 'both'),
      xRight: makeXRight(rightEnd, 2.37 + halfExtra, halfWidth, 1.35, 'both'),
      shade: 0.98,
    },
    // 正面・上部軒桁
    {
      profile: [
        [2.31, 1.53],
        [2.31, 1.19],
        [2.45, 1.19],
        [2.45, 1.53],
      ],
      xLeft: makeXLeft(leftEnd, -(2.42 + halfExtra), -halfWidth, 1.35, 'both'),
      xRight: makeXRight(rightEnd, 2.42 + halfExtra, halfWidth, 1.35, 'both'),
      shade: 0.98,
    },
    // 背面・上部軒桁
    {
      profile: [
        [2.31, -1.49],
        [2.31, -1.83],
        [2.45, -1.83],
        [2.45, -1.49],
      ],
      xLeft: makeXLeft(leftEnd, -(2.42 + halfExtra), -halfWidth, 1.35, 'both'),
      xRight: makeXRight(rightEnd, 2.42 + halfExtra, halfWidth, 1.35, 'both'),
      shade: 0.96,
    },
  ];

  const timberFrameBlocks: BlockSpec[] = [];
  if (leftEnd === 'free') {
    timberFrameBlocks.push(
      { pos: [-halfCornerPost, 1.45, 1.36], size: [0.18, 1.96, 0.18], shade: 0.96, uvSeed: 1070 },
      { pos: [-halfCornerPost, 1.45, -1.66], size: [0.18, 1.96, 0.18], shade: 0.94, uvSeed: 1072 },
      { pos: [-(2.42 + halfExtra), 0.34, 1.72], size: [0.14, 0.24, 0.14], shade: 0.92, uvSeed: 1078 },
      { pos: [-halfCornerPost, 1.28, -0.15], size: [0.34, 0.1, 3.18], shade: 0.96, uvSeed: 1083 },
      { pos: [-halfCornerPost, 2.38, -0.15], size: [0.34, 0.14, 3.18], shade: 0.96, uvSeed: 1085 }
    );
  }
  if (rightEnd === 'free') {
    timberFrameBlocks.push(
      { pos: [halfCornerPost, 1.45, 1.36], size: [0.18, 1.96, 0.18], shade: 0.96, uvSeed: 1071 },
      { pos: [halfCornerPost, 1.45, -1.66], size: [0.18, 1.96, 0.18], shade: 0.94, uvSeed: 1073 },
      { pos: [2.42 + halfExtra, 0.34, 1.72], size: [0.14, 0.24, 0.14], shade: 0.92, uvSeed: 1079 },
      { pos: [halfCornerPost, 1.28, -0.15], size: [0.34, 0.1, 3.18], shade: 0.96, uvSeed: 1084 },
      { pos: [halfCornerPost, 2.38, -0.15], size: [0.34, 0.14, 3.18], shade: 0.96, uvSeed: 1086 }
    );
  }
  if (showFrontEntrance) {
    timberFrameBlocks.push(
      { pos: [-0.88, 1.45, 1.36], size: [0.16, 1.96, 0.16], shade: 0.98, uvSeed: 1074 },
      { pos: [0.88, 1.45, 1.36], size: [0.16, 1.96, 0.16], shade: 0.98, uvSeed: 1075 },
      { pos: [-0.88, 1.28, 1.92], size: [0.16, 1.58, 0.16], shade: 1.0, uvSeed: 1076 },
      { pos: [0.88, 1.28, 1.92], size: [0.16, 1.58, 0.16], shade: 1.0, uvSeed: 1077 },
      { pos: [0, 2.04, 1.66], size: [1.96, 0.12, 0.72], shade: 1.0, uvSeed: 1087 }
    );
  }

  // 左右翼の格子出窓＆中間柱（90度接続の入隅位置に干渉する場合は自動省略）
  const winMinX = frontWallLeftAt(1.37) + 0.16;
  const winMaxX = frontWallRightAt(1.37) - 0.16;
  const winCountPerWing = Math.max(1, Math.round(frontWingSpan / 1.55));
  const bayWidth = frontWingSpan / winCountPerWing;
  const winW = Math.min(1.05, bayWidth * 0.62);
  for (let i = 0; i < winCountPerWing; i++) {
    const offset = 0.88 + (i + 0.5) * bayWidth;
    for (const sign of [-1, 1] as const) {
      const wx = sign * offset;
      if (wx - winW * 0.5 >= winMinX && wx + winW * 0.5 <= winMaxX) {
        shojiLatticeBlocks.push({
          pos: [wx, 1.66, 1.37],
          size: [winW, 0.64, 0.08],
          shade: 1.0,
          uvSeed: 1130 + i * 2 + (sign > 0 ? 1 : 0),
        });
        timberFrameBlocks.push(
          { pos: [wx, 1.98, 1.4], size: [winW + 0.08, 0.06, 0.12], shade: 0.95, uvSeed: 1160 + i * 4 },
          { pos: [wx, 1.34, 1.4], size: [winW + 0.08, 0.06, 0.12], shade: 0.95, uvSeed: 1161 + i * 4 }
        );
      }
    }
    if (i > 0) {
      const px = 0.88 + i * bayWidth;
      for (const sign of [-1, 1] as const) {
        const postX = sign * px;
        if (postX >= frontPostLeftX + 0.25 && postX <= frontPostRightX - 0.25) {
          timberFrameBlocks.push(
            { pos: [postX, 1.45, 1.36], size: [0.15, 1.96, 0.16], shade: 0.96, uvSeed: 1180 + i + (sign > 0 ? 10 : 0) },
            { pos: [postX, 0.34, 1.72], size: [0.14, 0.24, 0.14], shade: 0.92, uvSeed: 1200 + i + (sign > 0 ? 5 : 0) }
          );
        }
      }
    }
  }

  // 背面の中間柱
  const backSegs = Math.max(2, Math.round((4.56 + extra) / 1.8));
  for (let i = 1; i < backSegs; i++) {
    const bx = -halfCornerPost + (i / backSegs) * (halfCornerPost * 2);
    if (bx >= backPostLeftX + 0.22 && bx <= backPostRightX - 0.22) {
      timberFrameBlocks.push({
        pos: [bx, 1.45, -1.66],
        size: [0.15, 1.96, 0.16],
        shade: 0.94,
        uvSeed: 1220 + i,
      });
    }
  }

  // 垂木（正面・背面軒裏、コーナー隅に干渉しない範囲で配置）
  const frontRafterMinX = makeXLeft(leftEnd, -(2.45 + halfExtra), -halfWidth, 0, 'posZ')(1.66) + 0.1;
  const frontRafterMaxX = makeXRight(rightEnd, 2.45 + halfExtra, halfWidth, 0, 'posZ')(1.66) - 0.1;
  const backRafterMinX = makeXLeft(leftEnd, -(2.45 + halfExtra), -halfWidth, 0, 'negZ')(-1.96) + 0.1;
  const backRafterMaxX = makeXRight(rightEnd, 2.45 + halfExtra, halfWidth, 0, 'negZ')(-1.96) - 0.1;
  const rafterSpan = 4.8 + extra;
  const rafterCount = Math.max(7, Math.round(rafterSpan / 0.8) + 1);
  for (let i = 0; i < rafterCount; i++) {
    const rx = -rafterSpan * 0.5 + (i / (rafterCount - 1)) * rafterSpan;
    if (rx >= frontRafterMinX && rx <= frontRafterMaxX) {
      timberFrameBlocks.push({
        pos: [rx, 2.34, 1.66],
        size: [0.09, 0.08, 0.72],
        rot: [0.46, 0, 0],
        shade: 0.92,
        uvSeed: 1250 + i,
      });
    }
    if (rx >= backRafterMinX && rx <= backRafterMaxX) {
      timberFrameBlocks.push({
        pos: [rx, 2.34, -1.96],
        size: [0.09, 0.08, 0.72],
        rot: [-0.46, 0, 0],
        shade: 0.9,
        uvSeed: 1300 + i,
      });
    }
  }

  // 7. 切妻本瓦葺屋根・棟瓦・隅棟 (kawaraRoof)
  const roofPrisms: MiterPrismSpec[] = [
    // 正面勾配 (+Z)
    {
      profile: [
        [3.26, -0.15],
        [2.24, 1.88],
        [2.38, 1.94],
        [3.42, -0.15],
      ],
      xLeft: makeXLeft(leftEnd, -halfRoof, -halfWidth, 0, 'posZ'),
      xRight: makeXRight(rightEnd, halfRoof, halfWidth, 0, 'posZ'),
      shade: 1.0,
    },
    // 背面勾配 (-Z)
    {
      profile: [
        [3.42, -0.15],
        [2.38, -2.24],
        [2.24, -2.18],
        [3.26, -0.15],
      ],
      xLeft: makeXLeft(leftEnd, -halfRoof, -halfWidth, 0, 'negZ'),
      xRight: makeXRight(rightEnd, halfRoof, halfWidth, 0, 'negZ'),
      shade: 0.95,
    },
    // 棟瓦・下段
    {
      profile: [
        [3.4, -0.01],
        [3.4, -0.29],
        [3.56, -0.29],
        [3.56, -0.01],
      ],
      xLeft: makeXLeft(leftEnd, -(2.88 + halfExtra), -halfWidth, 0, 'ridge'),
      xRight: makeXRight(rightEnd, 2.88 + halfExtra, halfWidth, 0, 'ridge'),
      shade: 0.94,
    },
    // 棟瓦・上段
    {
      profile: [
        [3.53, -0.06],
        [3.53, -0.24],
        [3.65, -0.24],
        [3.65, -0.06],
      ],
      xLeft: makeXLeft(leftEnd, -(2.92 + halfExtra), -halfWidth, 0, 'ridge'),
      xRight: makeXRight(rightEnd, 2.92 + halfExtra, halfWidth, 0, 'ridge'),
      shade: 1.05,
    },
  ];
  if (showFrontEntrance) {
    roofPrisms.push({
      profile: [
        [2.42, 1.34],
        [1.98, 2.26],
        [2.1, 2.32],
        [2.54, 1.34],
      ],
      xLeft: () => -1.16,
      xRight: () => 1.16,
      shade: 1.03,
    });
  }

  const roofBlocks: BlockSpec[] = [];
  if (leftEnd === 'free') {
    roofBlocks.push(
      { pos: [-(2.88 + halfExtra), 3.56, -0.15], size: [0.18, 0.34, 0.34], shade: 1.08, uvSeed: 1112 },
      { pos: [-(2.8 + halfExtra), 2.88, 0.88], size: [0.14, 0.12, 2.28], rot: [0.47, 0, 0], shade: 1.04, uvSeed: 1114 },
      { pos: [-(2.8 + halfExtra), 2.88, -1.18], size: [0.14, 0.12, 2.28], rot: [-0.47, 0, 0], shade: 1.02, uvSeed: 1116 }
    );
  }
  if (rightEnd === 'free') {
    roofBlocks.push(
      { pos: [2.88 + halfExtra, 3.56, -0.15], size: [0.18, 0.34, 0.34], shade: 1.08, uvSeed: 1113 },
      { pos: [2.8 + halfExtra, 2.88, 0.88], size: [0.14, 0.12, 2.28], rot: [0.47, 0, 0], shade: 1.04, uvSeed: 1115 },
      { pos: [2.8 + halfExtra, 2.88, -1.18], size: [0.14, 0.12, 2.28], rot: [-0.47, 0, 0], shade: 1.02, uvSeed: 1117 }
    );
  }
  if (showFrontEntrance) {
    roofBlocks.push(
      { pos: [0, 2.55, 1.38], size: [2.36, 0.1, 0.18], shade: 1.04, uvSeed: 1118 },
      { pos: [-1.14, 2.28, 1.82], size: [0.12, 0.1, 1.04], rot: [0.42, 0, 0], shade: 1.06, uvSeed: 1119 },
      { pos: [1.14, 2.28, 1.82], size: [0.12, 0.1, 1.04], rot: [0.42, 0, 0], shade: 1.06, uvSeed: 1120 }
    );
  }

  // 90度コーナー接続時の45度隅棟瓦・隅鬼瓦・谷樋瓦
  const addBukeCornerHip = (cornerX: number, signX: number, signZ: number, seedBase: number) => {
    const start = new THREE.Vector3(cornerX, 3.44, -0.15);
    const end = new THREE.Vector3(cornerX + signX * 2.09, 2.38, -0.15 + signZ * 2.09);
    const dir = new THREE.Vector3().subVectors(end, start);
    const hipLen = dir.length();
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
    const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');

    const vEnd = new THREE.Vector3(cornerX - signX * 2.04, 2.36, -0.15 - signZ * 2.04);
    const vDir = new THREE.Vector3().subVectors(vEnd, start);
    const vLen = vDir.length();
    const vMid = new THREE.Vector3().addVectors(start, vEnd).multiplyScalar(0.5);
    const vQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), vDir.clone().normalize());
    const vE = new THREE.Euler().setFromQuaternion(vQ, 'XYZ');

    roofBlocks.push(
      // 外隅・下り棟（下段・上段）
      {
        pos: [mid.x, mid.y, mid.z],
        size: [0.22, 0.12, hipLen],
        rot: [e.x, e.y, e.z],
        shade: 1.02,
        uvSeed: seedBase,
      },
      {
        pos: [mid.x, mid.y + 0.075, mid.z],
        size: [0.14, 0.08, hipLen * 0.96],
        rot: [e.x, e.y, e.z],
        shade: 1.06,
        uvSeed: seedBase + 1,
      },
      // 外隅の隅鬼瓦
      {
        pos: [cornerX + signX * 2.03, 2.46, -0.15 + signZ * 2.03],
        size: [0.18, 0.24, 0.18],
        rot: [0, Math.atan2(signX, signZ), 0],
        shade: 1.08,
        uvSeed: seedBase + 2,
      },
      // 頂部の棟交点飾り瓦
      {
        pos: [cornerX, 3.57, -0.15],
        size: [0.3, 0.22, 0.3],
        shade: 1.07,
        uvSeed: seedBase + 3,
      },
      // 入隅の谷瓦（45度谷線カバー）
      {
        pos: [vMid.x, vMid.y, vMid.z],
        size: [0.16, 0.08, vLen],
        rot: [vE.x, vE.y, vE.z],
        shade: 0.92,
        uvSeed: seedBase + 4,
      }
    );
  };

  if (drawLeftHip && (leftEnd === 'turnPosZ' || leftEnd === 'turnNegZ')) {
    addBukeCornerHip(leftJoint, -1, leftEnd === 'turnPosZ' ? -1 : 1, 2200);
  }
  if (drawRightHip && (rightEnd === 'turnPosZ' || rightEnd === 'turnNegZ')) {
    addBukeCornerHip(rightJoint, 1, rightEnd === 'turnPosZ' ? -1 : 1, 2220);
  }

  const built: BukeYashikiGeoSet = {
    stoneBase: buildMixedPart(stonePrisms, stoneBaseBlocks, 0.95),
    woodDeck: buildMixedPart(woodDeckPrisms, woodDeckBlocks, 1.05),
    namakoBase: buildMixedPart(namakoPrisms, namakoBaseBlocks, 0.92),
    shikkuiWall: buildMixedPart(shikkuiPrisms, shikkuiWallBlocks, 0.85),
    shojiLattice: buildMergedBlocks(shojiLatticeBlocks, 1.1),
    timberFrame: buildMixedPart(timberPrisms, timberFrameBlocks, 1.0),
    kawaraRoof: buildMixedPart(roofPrisms, roofBlocks, 0.95),
  };

  if (bukeYashikiCache.size > 64) {
    const firstKey = bukeYashikiCache.keys().next().value;
    if (firstKey) {
      const old = bukeYashikiCache.get(firstKey);
      if (old) {
        old.stoneBase.dispose();
        old.woodDeck.dispose();
        old.namakoBase.dispose();
        old.shikkuiWall.dispose();
        old.shojiLattice.dispose();
        old.timberFrame.dispose();
        old.kawaraRoof.dispose();
      }
      bukeYashikiCache.delete(firstKey);
    }
  }
  bukeYashikiCache.set(key, built);
  return built;
}

export interface SuiroWaterQuad {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

export interface SuiroJunctionInfo {
  leftSpanMin?: number;
  leftSpanMax?: number;
  rightSpanMin?: number;
  rightSpanMax?: number;
  leftBankGaps: [number, number][];
  rightBankGaps: [number, number][];
  waterSpanMin?: number;
  waterSpanMax?: number;
  waterSkipRanges: [number, number][];
  waterExtraQuads: SuiroWaterQuad[];
}

export interface SuiroGeoSet {
  soilBed: THREE.BufferGeometry;
  stoneBank: THREE.BufferGeometry;
  stoneCap: THREE.BufferGeometry;
  mossBank: THREE.BufferGeometry;
  timberPilings: THREE.BufferGeometry;
  water: THREE.BufferGeometry;
}

const suiroCache = new Map<string, SuiroGeoSet>();

function subtractSuiroIntervals(
  minVal: number,
  maxVal: number,
  gaps: [number, number][]
): [number, number][] {
  if (maxVal - minVal <= 0.04) return [];
  let segments: [number, number][] = [[minVal, maxVal]];
  for (const [gMinRaw, gMaxRaw] of gaps) {
    const gMin = Math.min(gMinRaw, gMaxRaw);
    const gMax = Math.max(gMinRaw, gMaxRaw);
    if (gMax - gMin <= 0.01) continue;
    const next: [number, number][] = [];
    for (const [sMin, sMax] of segments) {
      if (gMax <= sMin + 0.01 || gMin >= sMax - 0.01) {
        next.push([sMin, sMax]);
      } else {
        if (gMin > sMin + 0.04) next.push([sMin, gMin]);
        if (gMax < sMax - 0.04) next.push([gMax, sMax]);
      }
    }
    segments = next;
  }
  return segments;
}

export function getSuiroGeometries(
  rawLength = 4.0,
  junction?: SuiroJunctionInfo
): SuiroGeoSet {
  const length = Math.max(2.0, Math.min(24.0, Math.round(rawLength * 10) / 10));
  const halfL = length * 0.5;

  const leftMin = junction?.leftSpanMin ?? -halfL;
  const leftMax = junction?.leftSpanMax ?? halfL;
  const rightMin = junction?.rightSpanMin ?? -halfL;
  const rightMax = junction?.rightSpanMax ?? halfL;
  const waterMin = junction?.waterSpanMin ?? -halfL;
  const waterMax = junction?.waterSpanMax ?? halfL;
  const leftGaps = junction?.leftBankGaps ?? [];
  const rightGaps = junction?.rightBankGaps ?? [];
  const waterSkips = junction?.waterSkipRanges ?? [];
  const extraQuads = junction?.waterExtraQuads ?? [];

  const round2 = (n: number) => Math.round(n * 50) / 50;
  const fmtPairs = (arr: [number, number][]) =>
    arr.map(([a, b]) => `${round2(a).toFixed(2)}:${round2(b).toFixed(2)}`).join(',');
  const fmtQuads = (arr: SuiroWaterQuad[]) =>
    arr
      .map(
        (q) =>
          `${round2(q.xMin).toFixed(2)},${round2(q.xMax).toFixed(2)},${round2(q.zMin).toFixed(2)},${round2(q.zMax).toFixed(2)}`
      )
      .join(';');

  const key = `${length.toFixed(1)}|${round2(leftMin).toFixed(2)},${round2(leftMax).toFixed(2)}|${round2(
    rightMin
  ).toFixed(2)},${round2(rightMax).toFixed(2)}|${round2(waterMin).toFixed(2)},${round2(waterMax).toFixed(
    2
  )}|L:${fmtPairs(leftGaps)}|R:${fmtPairs(rightGaps)}|W:${fmtPairs(waterSkips)}|Q:${fmtQuads(extraQuads)}`;

  const cached = suiroCache.get(key);
  if (cached) return cached;

  const soilBedBlocks: BlockSpec[] = [];
  const stoneBankBlocks: BlockSpec[] = [];
  const stoneCapBlocks: BlockSpec[] = [];
  const mossBankBlocks: BlockSpec[] = [];
  const timberPilingsBlocks: BlockSpec[] = [];
  const waterBlocks: BlockSpec[] = [];

  // 1. 水路床＆流水面（交差点オーバーラップは waterSkipRanges で回避）
  const waterSegments = subtractSuiroIntervals(waterMin, waterMax, waterSkips);
  waterSegments.forEach(([z0, z1], idx) => {
    const segLen = z1 - z0;
    const zMid = (z0 + z1) * 0.5;
    soilBedBlocks.push({
      pos: [0, 0.025, zMid],
      size: [2.36, 0.05, segLen],
      shade: 0.92,
      uvSeed: 2601 + idx,
    });
    waterBlocks.push({
      pos: [0, 0.095, zMid],
      size: [2.16, 0.05, segLen],
      shade: 1.0,
      uvSeed: 2700 + idx,
    });
  });

  // L字コーナー補間やT字外壁接続用の追加水面・河床クワッド
  extraQuads.forEach((q, idx) => {
    const qw = q.xMax - q.xMin;
    const qd = q.zMax - q.zMin;
    if (qw <= 0.03 || qd <= 0.03) return;
    const cx = (q.xMin + q.xMax) * 0.5;
    const cz = (q.zMin + q.zMax) * 0.5;
    soilBedBlocks.push({
      pos: [cx, 0.025, cz],
      size: [qw + 0.16, 0.05, qd + 0.16],
      shade: 0.92,
      uvSeed: 2605 + idx,
    });
    waterBlocks.push({
      pos: [cx, 0.095, cz],
      size: [qw, 0.05, qd],
      shade: 1.0,
      uvSeed: 2705 + idx,
    });
  });

  // 2. 左右石垣護岸（各セグメント長に合わせて切石を均等割付）
  const buildBankSegments = (side: -1 | 1, minVal: number, maxVal: number, gaps: [number, number][]) => {
    const segments = subtractSuiroIntervals(minVal, maxVal, gaps);
    segments.forEach(([z0, z1], segIdx) => {
      const segLen = z1 - z0;
      const count = Math.max(1, Math.round(segLen / 0.5));
      const step = segLen / count;
      const stoneLen = Math.max(0.08, step - 0.01);
      const allowLandingSteps = side === 1 && segLen >= 2.35 && count >= 4;
      const stepA = Math.floor(count / 2) - 1;
      const stepB = Math.floor(count / 2);

      for (let i = 0; i < count; i++) {
        const z = z0 + (i + 0.5) * step;
        const seedBase = 2610 + (side > 0 ? 500 : 0) + segIdx * 40 + i;
        const jitter = (hashSeed(seedBase * 11.3) - 0.5) * 0.02;

        if (allowLandingSteps && (i === stepA || i === stepB)) {
          // 舟着き雁木階段
          stoneBankBlocks.push(
            { pos: [1.5, 0.14, z], size: [0.4, 0.28, stoneLen], shade: 0.96, uvSeed: seedBase },
            { pos: [1.22, 0.09, z], size: [0.24, 0.18, stoneLen], shade: 1.0, uvSeed: seedBase + 1000 }
          );
          stoneCapBlocks.push({
            pos: [1.52, 0.33, z],
            size: [0.38, 0.08, stoneLen],
            shade: 1.03,
            uvSeed: seedBase + 2000,
          });
        } else {
          stoneBankBlocks.push(
            {
              pos: [side * 1.38, 0.1, z],
              size: [0.64, 0.2, stoneLen],
              shade: 0.93 + (i % 2) * 0.04,
              uvSeed: seedBase,
            },
            {
              pos: [side * 1.42 + (side < 0 ? jitter : -jitter), 0.27, z],
              size: [0.56, 0.14, stoneLen],
              shade: 0.98 + (i % 3) * 0.02,
              uvSeed: seedBase + 1000,
            }
          );
          stoneCapBlocks.push({
            pos: [side * 1.42, 0.365, z],
            size: [0.6, 0.06, stoneLen],
            shade: 1.02 + (i % 2) * 0.03,
            uvSeed: seedBase + 2000,
          });
        }

        // 水際の苔石（角部と重ならない範囲）
        if ((side === -1 && i % 2 === 0) || (side === 1 && i % 2 === 1)) {
          if (stoneLen >= 0.24) {
            mossBankBlocks.push({
              pos: [side * 1.06, 0.12, z],
              size: [0.16, 0.14, Math.min(0.36, stoneLen * 0.72)],
              shade: 0.95,
              uvSeed: seedBase + 3000,
            });
          }
        }
      }

      // 係留杭・防舷横木（水路本線 [-halfL, halfL] 内の残存護岸区間にのみ配置し、出隅延長石垣内への貫通を防止）
      const railMin = Math.max(-halfL, z0);
      const railMax = Math.min(halfL, z1);
      const railLen = railMax - railMin;
      if (railLen >= 0.42) {
        const postCount = Math.max(2, Math.round(railLen / 1.15) + 1);
        const startZ = railMin + 0.14;
        const endZ = railMax - 0.14;
        const postSpan = Math.max(0.01, endZ - startZ);
        for (let p = 0; p < postCount; p++) {
          const pz = postCount === 1 ? (railMin + railMax) * 0.5 : startZ + (p / (postCount - 1)) * postSpan;
          if (side === 1 && allowLandingSteps) {
            const landingMin = z0 + stepA * step - 0.06;
            const landingMax = z0 + (stepB + 1) * step + 0.06;
            if (pz > landingMin && pz < landingMax) continue;
          }
          timberPilingsBlocks.push({
            pos: [side * 1.05, 0.28, pz],
            size: [0.11, 0.56, 0.11],
            shade: 0.96,
            uvSeed: 2690 + (side > 0 ? 150 : 0) + segIdx * 20 + p,
          });
        }
        if (side === -1 && railLen >= 0.5) {
          timberPilingsBlocks.push({
            pos: [-1.06, 0.24, (railMin + railMax) * 0.5],
            size: [0.06, 0.08, Math.max(0.1, railLen - 0.12)],
            shade: 0.98,
            uvSeed: 2698 + segIdx,
          });
        }
      }
    });
  };

  buildBankSegments(-1, leftMin, leftMax, leftGaps);
  buildBankSegments(1, rightMin, rightMax, rightGaps);

  const built: SuiroGeoSet = {
    soilBed: buildMergedBlocks(soilBedBlocks, 1.0),
    stoneBank: buildMergedBlocks(stoneBankBlocks, 1.0),
    stoneCap: buildMergedBlocks(stoneCapBlocks, 1.1),
    mossBank: buildMergedBlocks(mossBankBlocks, 1.0),
    timberPilings: buildMergedBlocks(timberPilingsBlocks, 1.15),
    water: buildMergedBlocks(waterBlocks, 0.95),
  };

  if (suiroCache.size > 64) {
    const firstKey = suiroCache.keys().next().value;
    if (firstKey) {
      const old = suiroCache.get(firstKey);
      if (old) {
        old.soilBed.dispose();
        old.stoneBank.dispose();
        old.stoneCap.dispose();
        old.mossBank.dispose();
        old.timberPilings.dispose();
        old.water.dispose();
      }
      suiroCache.delete(firstKey);
    }
  }
  suiroCache.set(key, built);
  return built;
}

export interface GardenGeometries {
  tree: {
    trunk: THREE.BufferGeometry;
    canopyMain: THREE.BufferGeometry;
    canopyHighlight: THREE.BufferGeometry;
  };
  coneTree: {
    trunk: THREE.BufferGeometry;
    foliageMain: THREE.BufferGeometry;
    foliageTip: THREE.BufferGeometry;
  };
  hill: {
    soilBase: THREE.BufferGeometry;
    grassTop: THREE.BufferGeometry;
    rockOutcrops: THREE.BufferGeometry;
  };
  stone: {
    main: THREE.BufferGeometry;
    moss: THREE.BufferGeometry;
  };
  faceStone: {
    body: THREE.BufferGeometry;
    light: THREE.BufferGeometry;
    moss: THREE.BufferGeometry;
    dark: THREE.BufferGeometry;
  };
  pond: {
    soilBed: THREE.BufferGeometry;
    stoneRim: THREE.BufferGeometry;
    mossRim: THREE.BufferGeometry;
    water: THREE.BufferGeometry;
  };
  river: {
    soilBed: THREE.BufferGeometry;
    stoneBank: THREE.BufferGeometry;
    mossBank: THREE.BufferGeometry;
    water: THREE.BufferGeometry;
  };
  lantern: {
    stoneMain: THREE.BufferGeometry;
    stoneLight: THREE.BufferGeometry;
    stoneMoss: THREE.BufferGeometry;
    glowCore: THREE.BufferGeometry;
  };
  bridge: {
    stoneAbutment: THREE.BufferGeometry;
    beams: THREE.BufferGeometry;
    planks: THREE.BufferGeometry;
    rails: THREE.BufferGeometry;
    brassCaps: THREE.BufferGeometry;
  };
  karesansui: {
    frame: THREE.BufferGeometry;
    sand: THREE.BufferGeometry;
    rocks: THREE.BufferGeometry;
    moss: THREE.BufferGeometry;
  };
  azumaya: {
    stoneBase: THREE.BufferGeometry;
    woodDeck: THREE.BufferGeometry;
    pillars: THREE.BufferGeometry;
    roof: THREE.BufferGeometry;
    finial: THREE.BufferGeometry;
  };
  shishiodoshi: {
    stoneBasin: THREE.BufferGeometry;
    moss: THREE.BufferGeometry;
    water: THREE.BufferGeometry;
    bambooFrame: THREE.BufferGeometry;
    rockerTube: THREE.BufferGeometry;
  };
  bambooFence: {
    stoneBase: THREE.BufferGeometry;
    postsAndRails: THREE.BufferGeometry;
    slats: THREE.BufferGeometry;
    ropes: THREE.BufferGeometry;
  };
  bambooGrove: {
    soilBase: THREE.BufferGeometry;
    mossBase: THREE.BufferGeometry;
    stalks: THREE.BufferGeometry;
    leaves: THREE.BufferGeometry;
  };
  ishidatami: {
    bed: THREE.BufferGeometry;
    curb: THREE.BufferGeometry;
    slabsMain: THREE.BufferGeometry;
    slabsLight: THREE.BufferGeometry;
    moss: THREE.BufferGeometry;
  };
  namakoWall: {
    stoneBase: THREE.BufferGeometry;
    namakoLower: THREE.BufferGeometry;
    shikkuiUpper: THREE.BufferGeometry;
    timberFrame: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
  };
  bukeYashiki: {
    stoneBase: THREE.BufferGeometry;
    woodDeck: THREE.BufferGeometry;
    namakoBase: THREE.BufferGeometry;
    shikkuiWall: THREE.BufferGeometry;
    shojiLattice: THREE.BufferGeometry;
    timberFrame: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
  };
  samuraiHat: {
    sandals: THREE.BufferGeometry;
    hakama: THREE.BufferGeometry;
    kimono: THREE.BufferGeometry;
    collar: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    katana: THREE.BufferGeometry;
    sugegasa: THREE.BufferGeometry;
  };
  samuraiChonmage: {
    sandals: THREE.BufferGeometry;
    hakama: THREE.BufferGeometry;
    haori: THREE.BufferGeometry;
    collar: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    katana: THREE.BufferGeometry;
  };
  daimyo: {
    sandals: THREE.BufferGeometry;
    hakama: THREE.BufferGeometry;
    kamishimo: THREE.BufferGeometry;
    collar: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    katana: THREE.BufferGeometry;
    fan: THREE.BufferGeometry;
  };
  princess: {
    shoes: THREE.BufferGeometry;
    kimonoMain: THREE.BufferGeometry;
    kimonoInner: THREE.BufferGeometry;
    obiGold: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
  };
  horse: {
    coat: THREE.BufferGeometry;
    maneTail: THREE.BufferGeometry;
    hooves: THREE.BufferGeometry;
    saddleCloth: THREE.BufferGeometry;
    saddleWood: THREE.BufferGeometry;
    tackGold: THREE.BufferGeometry;
  };
  ninja: {
    sandals: THREE.BufferGeometry;
    suit: THREE.BufferGeometry;
    hoodMask: THREE.BufferGeometry;
    armorBelt: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    ninjato: THREE.BufferGeometry;
  };
  kago: {
    skids: THREE.BufferGeometry;
    lacquerBody: THREE.BufferGeometry;
    bambooBlind: THREE.BufferGeometry;
    crimsonTrim: THREE.BufferGeometry;
    goldTrim: THREE.BufferGeometry;
  };
  hinomiYagura: {
    stoneBase: THREE.BufferGeometry;
    timberFrame: THREE.BufferGeometry;
    plankDeck: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
    bellBrass: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
  };
  hashigo: {
    rails: THREE.BufferGeometry;
    rungs: THREE.BufferGeometry;
    bindings: THREE.BufferGeometry;
  };
  hansho: {
    stoneBase: THREE.BufferGeometry;
    timberFrame: THREE.BufferGeometry;
    plankAccents: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
    bellBrass: THREE.BufferGeometry;
    ironTrim: THREE.BufferGeometry;
  };
  kidoGate: {
    stoneBase: THREE.BufferGeometry;
    timberFrame: THREE.BufferGeometry;
    gateDoors: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
    ironTrim: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
  };
  banya: {
    stoneBase: THREE.BufferGeometry;
    cedarWalls: THREE.BufferGeometry;
    shikkuiTrim: THREE.BufferGeometry;
    woodDeck: THREE.BufferGeometry;
    shojiLattice: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
    ironProps: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
  };
  nagaya: {
    stoneBase: THREE.BufferGeometry;
    cedarWalls: THREE.BufferGeometry;
    shikkuiUpper: THREE.BufferGeometry;
    plankDeck: THREE.BufferGeometry;
    shojiLattice: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
  };
  idobata: {
    stoneApron: THREE.BufferGeometry;
    mossApron: THREE.BufferGeometry;
    wellCrib: THREE.BufferGeometry;
    timberFrame: THREE.BufferGeometry;
    water: THREE.BufferGeometry;
    ironHardware: THREE.BufferGeometry;
    rope: THREE.BufferGeometry;
    bambooTrim: THREE.BufferGeometry;
  };
  suiro: {
    soilBed: THREE.BufferGeometry;
    stoneBank: THREE.BufferGeometry;
    stoneCap: THREE.BufferGeometry;
    mossBank: THREE.BufferGeometry;
    timberPilings: THREE.BufferGeometry;
    water: THREE.BufferGeometry;
  };
  yanagi: {
    trunk: THREE.BufferGeometry;
    branches: THREE.BufferGeometry;
    crown: THREE.BufferGeometry;
    frondsMain: THREE.BufferGeometry;
    frondsTip: THREE.BufferGeometry;
  };
  yakatabune: {
    hullWood: THREE.BufferGeometry;
    deckPlanks: THREE.BufferGeometry;
    lacquerTrim: THREE.BufferGeometry;
    brassTrim: THREE.BufferGeometry;
    shojiScreens: THREE.BufferGeometry;
    roof: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
  };
  watashibune: {
    hullWood: THREE.BufferGeometry;
    planks: THREE.BufferGeometry;
    strawMat: THREE.BufferGeometry;
    pole: THREE.BufferGeometry;
  };
  chokibune: {
    hullWood: THREE.BufferGeometry;
    planks: THREE.BufferGeometry;
    lacquerTrim: THREE.BufferGeometry;
    brassCap: THREE.BufferGeometry;
    awning: THREE.BufferGeometry;
    bambooHoops: THREE.BufferGeometry;
  };
  shoka: {
    stoneBase: THREE.BufferGeometry;
    cedarWalls: THREE.BufferGeometry;
    shikkuiTrim: THREE.BufferGeometry;
    woodDeck: THREE.BufferGeometry;
    shojiLattice: THREE.BufferGeometry;
    norenIndigo: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
  };
  daihachiguruma: {
    woodFrame: THREE.BufferGeometry;
    wheels: THREE.BufferGeometry;
    ironRim: THREE.BufferGeometry;
    cargoStraw: THREE.BufferGeometry;
    rope: THREE.BufferGeometry;
  };
  ojizo: {
    stoneBase: THREE.BufferGeometry;
    jizoStone: THREE.BufferGeometry;
    clothCrimson: THREE.BufferGeometry;
    shrineWood: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
    bambooVase: THREE.BufferGeometry;
  };
  goyoChochin: {
    stoneBase: THREE.BufferGeometry;
    woodStand: THREE.BufferGeometry;
    ironTrim: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
  };
  sobaYatai: {
    woodCart: THREE.BufferGeometry;
    roof: THREE.BufferGeometry;
    noren: THREE.BufferGeometry;
    ironKettle: THREE.BufferGeometry;
    bowlsProps: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
  };
  katsugiYatai: {
    poleBamboo: THREE.BufferGeometry;
    cabinetWood: THREE.BufferGeometry;
    rope: THREE.BufferGeometry;
    ironTrim: THREE.BufferGeometry;
    propsCloth: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
  };
  furin: {
    stoneBase: THREE.BufferGeometry;
    woodStand: THREE.BufferGeometry;
    glassBell: THREE.BufferGeometry;
    brassParts: THREE.BufferGeometry;
    tanzaku: THREE.BufferGeometry;
  };
  izakaya: {
    stoneBase: THREE.BufferGeometry;
    cedarWalls: THREE.BufferGeometry;
    shikkuiTrim: THREE.BufferGeometry;
    woodDeck: THREE.BufferGeometry;
    shojiLattice: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
    clothIndigo: THREE.BufferGeometry;
    clothCrimson: THREE.BufferGeometry;
    sakeBarrels: THREE.BufferGeometry;
    rope: THREE.BufferGeometry;
    dangoTray: THREE.BufferGeometry;
    lacquerTray: THREE.BufferGeometry;
    redLantern: THREE.BufferGeometry;
  };
  doshin: {
    sandals: THREE.BufferGeometry;
    hakama: THREE.BufferGeometry;
    haori: THREE.BufferGeometry;
    collar: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    katana: THREE.BufferGeometry;
    jutte: THREE.BufferGeometry;
    tassel: THREE.BufferGeometry;
  };
  okappiki: {
    sandals: THREE.BufferGeometry;
    momohiki: THREE.BufferGeometry;
    hanten: THREE.BufferGeometry;
    headband: THREE.BufferGeometry;
    sash: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    jutte: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
  };
  kidoban: {
    sandals: THREE.BufferGeometry;
    kimono: THREE.BufferGeometry;
    chanchanko: THREE.BufferGeometry;
    headscarf: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    staff: THREE.BufferGeometry;
    lanternFrame: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
  };
  yomawari: {
    sandals: THREE.BufferGeometry;
    coat: THREE.BufferGeometry;
    hood: THREE.BufferGeometry;
    trim: THREE.BufferGeometry;
    sash: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hyoshigi: THREE.BufferGeometry;
    lanternPole: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
  };
  ronin: {
    sandals: THREE.BufferGeometry;
    hakama: THREE.BufferGeometry;
    haori: THREE.BufferGeometry;
    collar: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    katana: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
  };
  machiisha: {
    sandals: THREE.BufferGeometry;
    kimono: THREE.BufferGeometry;
    jittoku: THREE.BufferGeometry;
    sash: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    medicineBox: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
  };
  gyoshonin: {
    sandals: THREE.BufferGeometry;
    momohiki: THREE.BufferGeometry;
    hanten: THREE.BufferGeometry;
    apron: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    pole: THREE.BufferGeometry;
    baskets: THREE.BufferGeometry;
    rope: THREE.BufferGeometry;
    goods: THREE.BufferGeometry;
  };
  hikyaku: {
    sandals: THREE.BufferGeometry;
    loincloth: THREE.BufferGeometry;
    coat: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    pole: THREE.BufferGeometry;
    dispatchBox: THREE.BufferGeometry;
    cord: THREE.BufferGeometry;
  };
  hayakago: {
    sandals: THREE.BufferGeometry;
    bearerWear: THREE.BufferGeometry;
    whiteCloth: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    poleWood: THREE.BufferGeometry;
    kagoFrame: THREE.BufferGeometry;
    kagoStraw: THREE.BufferGeometry;
    kagoCurtain: THREE.BufferGeometry;
    rope: THREE.BufferGeometry;
  };
  shokunin: {
    sandals: THREE.BufferGeometry;
    momohiki: THREE.BufferGeometry;
    shirt: THREE.BufferGeometry;
    haragake: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    toolsWood: THREE.BufferGeometry;
    toolsIron: THREE.BufferGeometry;
  };
  akutokuShonin: {
    sandals: THREE.BufferGeometry;
    kimono: THREE.BufferGeometry;
    haori: THREE.BufferGeometry;
    obi: THREE.BufferGeometry;
    collar: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    bribeBox: THREE.BufferGeometry;
    gold: THREE.BufferGeometry;
  };
  akudaikan: {
    sandals: THREE.BufferGeometry;
    hakama: THREE.BufferGeometry;
    coat: THREE.BufferGeometry;
    goldTrim: THREE.BufferGeometry;
    collar: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    katana: THREE.BufferGeometry;
    fan: THREE.BufferGeometry;
  };
  komedawara: {
    strawBales: THREE.BufferGeometry;
    endCaps: THREE.BufferGeometry;
    ropes: THREE.BufferGeometry;
  };
  sendo: {
    sandals: THREE.BufferGeometry;
    leggings: THREE.BufferGeometry;
    hanten: THREE.BufferGeometry;
    whiteCloth: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    oarWood: THREE.BufferGeometry;
    oarBlade: THREE.BufferGeometry;
  };
  rojinMale: {
    sandals: THREE.BufferGeometry;
    kimono: THREE.BufferGeometry;
    vest: THREE.BufferGeometry;
    whiteCloth: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hairWhite: THREE.BufferGeometry;
    cane: THREE.BufferGeometry;
  };
  rojinFemale: {
    sandals: THREE.BufferGeometry;
    kimono: THREE.BufferGeometry;
    apron: THREE.BufferGeometry;
    whiteCloth: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hairWhite: THREE.BufferGeometry;
    cane: THREE.BufferGeometry;
  };
  mizuchayaGirl: {
    sandals: THREE.BufferGeometry;
    kimono: THREE.BufferGeometry;
    apron: THREE.BufferGeometry;
    whiteCloth: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    tray: THREE.BufferGeometry;
    cups: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
  };
  geisha: {
    shoes: THREE.BufferGeometry;
    kimono: THREE.BufferGeometry;
    obiRed: THREE.BufferGeometry;
    obiGold: THREE.BufferGeometry;
    whiteCloth: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    shamisenWood: THREE.BufferGeometry;
    shamisenBody: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
  };
  oiran: {
    geta: THREE.BufferGeometry;
    uchikake: THREE.BufferGeometry;
    kosode: THREE.BufferGeometry;
    obiGold: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    kanzashi: THREE.BufferGeometry;
  };
  ojochu: {
    sandals: THREE.BufferGeometry;
    kimono: THREE.BufferGeometry;
    obi: THREE.BufferGeometry;
    whiteCloth: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    tray: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
  };
  onnakamiyui: {
    sandals: THREE.BufferGeometry;
    kimono: THREE.BufferGeometry;
    obi: THREE.BufferGeometry;
    whiteCloth: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    comb: THREE.BufferGeometry;
    kitBox: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
  };
  ojosama: {
    shoes: THREE.BufferGeometry;
    kimonoGold: THREE.BufferGeometry;
    kimonoIvory: THREE.BufferGeometry;
    sashIndigo: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    parasolCanopy: THREE.BufferGeometry;
    parasolFrame: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
  };
  tenshukaku: {
    ishigaki: THREE.BufferGeometry;
    shikkuiWalls: THREE.BufferGeometry;
    darkTimber: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
    goldShachihoko: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
  };
  tonosama: {
    sandals: THREE.BufferGeometry;
    hakamaGold: THREE.BufferGeometry;
    kimonoPurple: THREE.BufferGeometry;
    whiteCloth: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    lacquer: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
  };
  nagakamishimo: {
    whiteCloth: THREE.BufferGeometry;
    kamishimoAsagi: THREE.BufferGeometry;
    underKimono: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    lacquer: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
  };
  roju: {
    sandals: THREE.BufferGeometry;
    hakamaGold: THREE.BufferGeometry;
    coatPurple: THREE.BufferGeometry;
    underKimono: THREE.BufferGeometry;
    whiteCloth: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hairGrey: THREE.BufferGeometry;
    lacquer: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
  };
  bugyosho: {
    stoneBase: THREE.BufferGeometry;
    gravelCourtyard: THREE.BufferGeometry;
    strawMats: THREE.BufferGeometry;
    woodDeck: THREE.BufferGeometry;
    cedarWalls: THREE.BufferGeometry;
    shikkuiWalls: THREE.BufferGeometry;
    shojiLattice: THREE.BufferGeometry;
    purpleCurtain: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
  };
  obugyosama: {
    sandals: THREE.BufferGeometry;
    kamishimoAsagi: THREE.BufferGeometry;
    kimonoIndigo: THREE.BufferGeometry;
    whiteCloth: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    lacquer: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
  };
  kunoichi: {
    shoes: THREE.BufferGeometry;
    suit: THREE.BufferGeometry;
    crimsonTrim: THREE.BufferGeometry;
    armorGuards: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    hair: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
  };
  tera: {
    stoneBase: THREE.BufferGeometry;
    woodDeck: THREE.BufferGeometry;
    cedarWalls: THREE.BufferGeometry;
    shojiLattice: THREE.BufferGeometry;
    purpleCurtain: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
    rope: THREE.BufferGeometry;
  };
  boseki: {
    stoneMain: THREE.BufferGeometry;
    stoneDark: THREE.BufferGeometry;
    bambooVase: THREE.BufferGeometry;
    flowers: THREE.BufferGeometry;
  };
  haka: {
    stoneCurb: THREE.BufferGeometry;
    gravelBed: THREE.BufferGeometry;
    monument: THREE.BufferGeometry;
    stoneDark: THREE.BufferGeometry;
    sotoba: THREE.BufferGeometry;
    bambooVase: THREE.BufferGeometry;
    flowers: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
  };
  tanbo: {
    azeSoil: THREE.BufferGeometry;
    azeGrass: THREE.BufferGeometry;
    waterBasin: THREE.BufferGeometry;
    riceRows: THREE.BufferGeometry;
    sluiceWood: THREE.BufferGeometry;
  };
  hatago: {
    stoneBase: THREE.BufferGeometry;
    cedarWalls: THREE.BufferGeometry;
    shikkuiWalls: THREE.BufferGeometry;
    shojiLattice: THREE.BufferGeometry;
    norenIndigo: THREE.BufferGeometry;
    signPlank: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
  };
  mago: {
    strawGear: THREE.BufferGeometry;
    magoCloth: THREE.BufferGeometry;
    leggings: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    horseCoat: THREE.BufferGeometry;
    horseMane: THREE.BufferGeometry;
    saddleWood: THREE.BufferGeometry;
    rope: THREE.BufferGeometry;
    crimsonTrim: THREE.BufferGeometry;
  };
  komatsunagi: {
    stoneBase: THREE.BufferGeometry;
    woodFrame: THREE.BufferGeometry;
    ironRings: THREE.BufferGeometry;
    rope: THREE.BufferGeometry;
    water: THREE.BufferGeometry;
  };
  umatsunagiIshi: {
    stoneBase: THREE.BufferGeometry;
    stonePillar: THREE.BufferGeometry;
    ironRing: THREE.BufferGeometry;
    rope: THREE.BufferGeometry;
  };
  sanmon: {
    stoneBase: THREE.BufferGeometry;
    cedarWalls: THREE.BufferGeometry;
    shikkuiWalls: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
    rope: THREE.BufferGeometry;
  };
  shoro: {
    stoneBase: THREE.BufferGeometry;
    cedarWalls: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
    bellBronze: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
    shumoku: THREE.BufferGeometry;
    rope: THREE.BufferGeometry;
  };
  bousan: {
    sandals: THREE.BufferGeometry;
    whiteCloth: THREE.BufferGeometry;
    koromo: THREE.BufferGeometry;
    kesa: THREE.BufferGeometry;
    skin: THREE.BufferGeometry;
    staffWood: THREE.BufferGeometry;
    brass: THREE.BufferGeometry;
    beads: THREE.BufferGeometry;
  };
  kashi: {
    stoneBase: THREE.BufferGeometry;
    woodPilings: THREE.BufferGeometry;
    deckPlanks: THREE.BufferGeometry;
    strawBales: THREE.BufferGeometry;
    ironRings: THREE.BufferGeometry;
    rope: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
  };
  watashiba: {
    stoneBase: THREE.BufferGeometry;
    cedarFrame: THREE.BufferGeometry;
    deckPlanks: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
    shikkuiSign: THREE.BufferGeometry;
    clothCrimson: THREE.BufferGeometry;
    rope: THREE.BufferGeometry;
    lanternGlow: THREE.BufferGeometry;
  };
  funayado: {
    stoneBase: THREE.BufferGeometry;
    cedarWalls: THREE.BufferGeometry;
    shikkuiWalls: THREE.BufferGeometry;
    shojiLattice: THREE.BufferGeometry;
    deckPlanks: THREE.BufferGeometry;
    norenIndigo: THREE.BufferGeometry;
    clothCrimson: THREE.BufferGeometry;
    kawaraRoof: THREE.BufferGeometry;
    redLanternGlow: THREE.BufferGeometry;
  };
}

let cachedGeos: GardenGeometries | null = null;

export function getGardenGeometries(): GardenGeometries {
  if (cachedGeos) return cachedGeos;

  // === 1. 丸い木 (ブロック構成) ===
  const treeTrunkBlocks: BlockSpec[] = [
    // 根張りブロック
    { pos: [0, 0.1, 0], size: [0.68, 0.2, 0.44], shade: 0.9 },
    { pos: [0, 0.1, 0], size: [0.44, 0.2, 0.68], shade: 0.9 },
    { pos: [0.16, 0.24, 0.12], size: [0.24, 0.16, 0.24], shade: 0.95 },
    { pos: [-0.15, 0.22, -0.14], size: [0.22, 0.14, 0.22], shade: 0.92 },
    // 主幹
    { pos: [0, 0.68, 0], size: [0.4, 0.96, 0.4], shade: 0.98 },
    { pos: [0.04, 1.25, -0.02], size: [0.32, 0.46, 0.32], shade: 1.0 },
    // 枝ブロック
    { pos: [0.34, 1.38, 0.1], size: [0.42, 0.18, 0.18], rot: [0, 0, 0.25], shade: 0.95 },
    { pos: [-0.32, 1.44, -0.12], size: [0.38, 0.18, 0.18], rot: [0, 0, -0.22], shade: 0.95 },
  ];

  const treeCanopyMainBlocks: BlockSpec[] = [
    // 樹冠下段
    { pos: [0, 1.48, 0], size: [1.56, 0.36, 1.56], shade: 0.88, uvSeed: 1 },
    { pos: [0, 1.52, 0], size: [1.88, 0.3, 1.18], shade: 0.9, uvSeed: 2 },
    { pos: [0, 1.52, 0], size: [1.18, 0.3, 1.88], shade: 0.9, uvSeed: 3 },
    // 樹冠中段 (最もボリュームのある層)
    { pos: [0, 1.86, 0], size: [1.76, 0.48, 1.76], shade: 0.96, uvSeed: 4 },
    { pos: [0, 1.88, 0], size: [2.14, 0.4, 1.28], shade: 0.98, uvSeed: 5 },
    { pos: [0, 1.88, 0], size: [1.28, 0.4, 2.14], shade: 0.98, uvSeed: 6 },
    // 樹冠上段
    { pos: [0, 2.26, 0], size: [1.5, 0.42, 1.5], shade: 1.02, uvSeed: 7 },
    { pos: [0, 2.28, 0], size: [1.84, 0.32, 1.06], shade: 1.02, uvSeed: 8 },
    { pos: [0, 2.28, 0], size: [1.06, 0.32, 1.84], shade: 1.02, uvSeed: 9 },
    // 頂部ブロック
    { pos: [0, 2.58, 0], size: [1.08, 0.32, 1.08], shade: 1.04, uvSeed: 10 },
    // 立体的な飛び出し葉ブロック
    { pos: [0.76, 1.72, 0.62], size: [0.48, 0.42, 0.48], shade: 0.95, uvSeed: 11 },
    { pos: [-0.74, 1.78, 0.64], size: [0.46, 0.4, 0.46], shade: 0.94, uvSeed: 12 },
    { pos: [0.68, 1.76, -0.7], size: [0.48, 0.42, 0.48], shade: 0.94, uvSeed: 13 },
    { pos: [-0.7, 1.68, -0.68], size: [0.5, 0.4, 0.5], shade: 0.92, uvSeed: 14 },
  ];

  const treeCanopyHighlightBlocks: BlockSpec[] = [
    { pos: [0, 2.8, 0], size: [0.68, 0.24, 0.68], shade: 1.06, uvSeed: 20 },
    { pos: [0.48, 2.48, 0.44], size: [0.46, 0.28, 0.46], shade: 1.04, uvSeed: 21 },
    { pos: [-0.46, 2.5, -0.38], size: [0.44, 0.28, 0.44], shade: 1.04, uvSeed: 22 },
    { pos: [-0.52, 2.42, 0.42], size: [0.38, 0.26, 0.38], shade: 1.02, uvSeed: 23 },
    { pos: [0.56, 2.08, -0.68], size: [0.42, 0.3, 0.42], shade: 1.02, uvSeed: 24 },
    { pos: [-0.88, 2.04, 0.14], size: [0.38, 0.3, 0.44], shade: 1.01, uvSeed: 25 },
    { pos: [0.88, 2.02, -0.1], size: [0.38, 0.28, 0.42], shade: 1.02, uvSeed: 26 },
  ];

  // === 2. とんがり木 (段積み針葉樹ブロック) ===
  const coneTrunkBlocks: BlockSpec[] = [
    { pos: [0, 0.1, 0], size: [0.58, 0.2, 0.36], shade: 0.9 },
    { pos: [0, 0.1, 0], size: [0.36, 0.2, 0.58], shade: 0.9 },
    { pos: [0, 0.52, 0], size: [0.36, 0.85, 0.36], shade: 0.98 },
  ];

  const coneFoliageMainBlocks: BlockSpec[] = [
    // 6段の段積み針葉樹ブロック
    { pos: [0, 0.96, 0], size: [2.04, 0.34, 1.44], shade: 0.9, uvSeed: 31 },
    { pos: [0, 0.96, 0], size: [1.44, 0.34, 2.04], shade: 0.9, uvSeed: 32 },
    { pos: [0, 1.24, 0], size: [1.62, 0.28, 1.62], shade: 0.94, uvSeed: 33 },

    { pos: [0, 1.54, 0], size: [1.68, 0.32, 1.18], shade: 0.96, uvSeed: 34 },
    { pos: [0, 1.54, 0], size: [1.18, 0.32, 1.68], shade: 0.96, uvSeed: 35 },
    { pos: [0, 1.82, 0], size: [1.32, 0.28, 1.32], shade: 0.98, uvSeed: 36 },

    { pos: [0, 2.12, 0], size: [1.28, 0.32, 0.9], shade: 1.0, uvSeed: 37 },
    { pos: [0, 2.12, 0], size: [0.9, 0.32, 1.28], shade: 1.0, uvSeed: 38 },
    { pos: [0, 2.4, 0], size: [0.98, 0.28, 0.98], shade: 1.02, uvSeed: 39 },

    { pos: [0, 2.68, 0], size: [0.82, 0.3, 0.82], shade: 1.04, uvSeed: 40 },
    // 四隅の小さな段差葉ブロック
    { pos: [0.76, 1.12, 0.76], size: [0.34, 0.24, 0.34], shade: 0.93, uvSeed: 41 },
    { pos: [-0.76, 1.12, 0.76], size: [0.34, 0.24, 0.34], shade: 0.93, uvSeed: 42 },
    { pos: [0.76, 1.12, -0.76], size: [0.34, 0.24, 0.34], shade: 0.93, uvSeed: 43 },
    { pos: [-0.76, 1.12, -0.76], size: [0.34, 0.24, 0.34], shade: 0.93, uvSeed: 44 },
  ];

  const coneFoliageTipBlocks: BlockSpec[] = [
    { pos: [0, 2.96, 0], size: [0.62, 0.28, 0.62], shade: 1.04, uvSeed: 45 },
    { pos: [0, 3.24, 0], size: [0.42, 0.3, 0.42], shade: 1.06, uvSeed: 46 },
    { pos: [0, 3.52, 0], size: [0.24, 0.28, 0.24], shade: 1.08, uvSeed: 47 },
    { pos: [0.58, 1.72, 0.58], size: [0.28, 0.22, 0.28], shade: 1.0, uvSeed: 48 },
    { pos: [-0.58, 1.72, -0.58], size: [0.28, 0.22, 0.28], shade: 1.0, uvSeed: 49 },
  ];

  // === 3. 丘（山） (段丘ボクセル地形) ===
  const hillSoilBlocks: BlockSpec[] = [
    { pos: [0, 0.16, 0], size: [3.65, 0.32, 2.75], shade: 0.94, uvSeed: 51 },
    { pos: [0, 0.16, 0], size: [2.75, 0.32, 3.65], shade: 0.94, uvSeed: 52 },
    { pos: [0, 0.16, 0], size: [3.25, 0.32, 3.25], shade: 0.92, uvSeed: 53 },
    { pos: [0, 0.44, 0], size: [2.9, 0.26, 2.9], shade: 0.97, uvSeed: 54 },
  ];

  const hillGrassBlocks: BlockSpec[] = [
    // 下層芝テラス
    { pos: [0, 0.4, 0], size: [3.55, 0.16, 2.65], shade: 0.95, uvSeed: 61 },
    { pos: [0, 0.4, 0], size: [2.65, 0.16, 3.55], shade: 0.95, uvSeed: 62 },
    { pos: [0, 0.4, 0], size: [3.15, 0.16, 3.15], shade: 0.96, uvSeed: 63 },
    // 中層段丘
    { pos: [0, 0.7, 0], size: [2.85, 0.28, 2.25], shade: 0.98, uvSeed: 64 },
    { pos: [0, 0.7, 0], size: [2.25, 0.28, 2.85], shade: 0.98, uvSeed: 65 },
    { pos: [0, 0.7, 0], size: [2.56, 0.28, 2.56], shade: 0.99, uvSeed: 66 },
    // 上層段丘
    { pos: [0.06, 0.98, -0.04], size: [2.12, 0.3, 2.12], shade: 1.01, uvSeed: 67 },
    { pos: [-0.04, 1.26, 0.04], size: [1.62, 0.28, 1.62], shade: 1.03, uvSeed: 68 },
    { pos: [0.04, 1.52, -0.04], size: [1.14, 0.26, 1.14], shade: 1.05, uvSeed: 69 },
    // 山頂ブロック
    { pos: [0.06, 1.76, -0.02], size: [0.68, 0.24, 0.68], shade: 1.07, uvSeed: 70 },
    // 地形のアクセント段差
    { pos: [-0.95, 0.96, 0.85], size: [0.65, 0.26, 0.65], shade: 1.0, uvSeed: 71 },
    { pos: [0.98, 0.92, -0.78], size: [0.58, 0.24, 0.64], shade: 1.0, uvSeed: 72 },
  ];

  const hillRockBlocks: BlockSpec[] = [
    { pos: [1.38, 0.32, 0.88], size: [0.52, 0.42, 0.48], shade: 0.96, uvSeed: 75 },
    { pos: [1.22, 0.56, 0.76], size: [0.34, 0.28, 0.34], shade: 1.0, uvSeed: 76 },
    { pos: [-1.32, 0.36, -0.92], size: [0.56, 0.46, 0.44], shade: 0.95, uvSeed: 77 },
    { pos: [-0.32, 1.48, 0.62], size: [0.36, 0.26, 0.32], shade: 0.98, uvSeed: 78 },
  ];

  // === 4. 石 (組積ブロック庭石) ===
  const stoneMainBlocks: BlockSpec[] = [
    { pos: [0, 0.26, 0], size: [0.96, 0.52, 0.84], shade: 0.96, uvSeed: 81 },
    { pos: [-0.14, 0.58, 0.06], size: [0.64, 0.34, 0.58], shade: 1.01, uvSeed: 82 },
    { pos: [0.22, 0.42, -0.14], size: [0.46, 0.44, 0.44], shade: 0.98, uvSeed: 83 },
    { pos: [-0.08, 0.82, 0.02], size: [0.38, 0.22, 0.36], shade: 1.05, uvSeed: 84 },
    { pos: [0.38, 0.18, 0.22], size: [0.38, 0.36, 0.36], shade: 0.92, uvSeed: 85 },
  ];

  const stoneMossBlocks: BlockSpec[] = [
    { pos: [-0.42, 0.16, 0.24], size: [0.36, 0.32, 0.42], shade: 0.94, uvSeed: 86 },
    { pos: [0.16, 0.14, -0.44], size: [0.52, 0.28, 0.32], shade: 0.92, uvSeed: 87 },
    { pos: [-0.28, 0.42, -0.26], size: [0.34, 0.26, 0.3], shade: 0.98, uvSeed: 88 },
  ];

  // === 5. 石頭 (彫像ブロックモアイ) ===
  const faceStoneBodyBlocks: BlockSpec[] = [
    // 台座・顎
    { pos: [0, 0.16, 0.04], size: [1.14, 0.32, 1.04], shade: 0.92, uvSeed: 91 },
    { pos: [0, 0.44, 0.02], size: [1.02, 0.28, 0.94], shade: 0.96, uvSeed: 92 },
    // 頭部本体
    { pos: [0, 0.92, -0.04], size: [1.1, 0.72, 0.92], shade: 0.99, uvSeed: 93 },
    // 頬・顔面パーツ周りの石ブロック
    { pos: [-0.42, 0.82, 0.44], size: [0.28, 0.46, 0.16], shade: 1.02, uvSeed: 94 },
    { pos: [0.42, 0.82, 0.44], size: [0.28, 0.46, 0.16], shade: 1.02, uvSeed: 95 },
    // 張り出した眉庇ブロック
    { pos: [0, 1.18, 0.44], size: [1.14, 0.24, 0.32], shade: 1.04, uvSeed: 96 },
    // 彫り込まれた鼻筋ブロック
    { pos: [0, 0.86, 0.5], size: [0.26, 0.46, 0.24], shade: 1.05, uvSeed: 97 },
    // 耳フランジブロック
    { pos: [-0.62, 0.86, -0.02], size: [0.16, 0.56, 0.32], shade: 0.95, uvSeed: 98 },
    { pos: [0.62, 0.86, -0.02], size: [0.16, 0.56, 0.32], shade: 0.95, uvSeed: 99 },
  ];

  const faceStoneLightBlocks: BlockSpec[] = [
    // 額・頭頂石層
    { pos: [0, 1.38, -0.02], size: [1.04, 0.22, 0.9], shade: 1.03, uvSeed: 101 },
    // 顎先ハイライト
    { pos: [0, 0.34, 0.5], size: [0.68, 0.2, 0.16], shade: 1.02, uvSeed: 102 },
  ];

  const faceStoneMossBlocks: BlockSpec[] = [
    // 頭頂部の苔ブロック
    { pos: [-0.14, 1.54, -0.04], size: [0.74, 0.14, 0.72], shade: 0.98, uvSeed: 105 },
    { pos: [0.28, 1.52, 0.12], size: [0.36, 0.12, 0.42], shade: 0.96, uvSeed: 106 },
    // 足元の苔石
    { pos: [-0.52, 0.1, 0.36], size: [0.28, 0.2, 0.28], shade: 0.92, uvSeed: 107 },
    { pos: [0.52, 0.1, -0.34], size: [0.28, 0.2, 0.32], shade: 0.92, uvSeed: 108 },
  ];

  const faceStoneDarkBlocks: BlockSpec[] = [
    // 左目・右目（彫り込み）
    { pos: [-0.26, 0.96, 0.44], size: [0.22, 0.16, 0.14], shade: 0.85, uvSeed: 111 },
    { pos: [0.26, 0.96, 0.44], size: [0.22, 0.16, 0.14], shade: 0.85, uvSeed: 112 },
    // 口（彫り込みブロック）
    { pos: [0, 0.54, 0.46], size: [0.54, 0.12, 0.14], shade: 0.85, uvSeed: 113 },
  ];

  // === 6. 池 (護岸石ブロック + 水面ブロック) ===
  const pondSoilBlocks: BlockSpec[] = [
    { pos: [0, 0.03, 0], size: [3.5, 0.06, 2.7], shade: 0.9, uvSeed: 121 },
    { pos: [0, 0.03, 0], size: [2.7, 0.06, 3.5], shade: 0.9, uvSeed: 122 },
    { pos: [0, 0.03, 0], size: [3.1, 0.06, 3.1], shade: 0.9, uvSeed: 123 },
  ];

  const pondStoneRimBlocks: BlockSpec[] = [];
  const pondMossRimBlocks: BlockSpec[] = [];
  const rimCount = 16;
  for (let i = 0; i < rimCount; i++) {
    const a = (i / rimCount) * Math.PI * 2;
    const rx = 1.88 + (hashSeed(i * 3.1) - 0.5) * 0.18;
    const rz = 1.88 + (hashSeed(i * 5.7) - 0.5) * 0.18;
    const x = Math.cos(a) * rx;
    const z = Math.sin(a) * rz;
    const h = 0.18 + hashSeed(i * 7.3) * 0.16;
    const w = 0.48 + hashSeed(i * 2.3) * 0.24;
    const d = 0.44 + hashSeed(i * 4.1) * 0.22;
    const spec: BlockSpec = {
      pos: [x, h * 0.5, z],
      size: [w, h, d],
      rot: [0, -a + (hashSeed(i * 9.1) - 0.5) * 0.3, 0],
      uvSeed: 130 + i,
    };
    if (i % 3 === 0) pondMossRimBlocks.push(spec);
    else pondStoneRimBlocks.push(spec);
  }
  // 池の中島石ブロック
  pondStoneRimBlocks.push(
    { pos: [0.62, 0.15, 0.48], size: [0.56, 0.3, 0.48], shade: 0.98, uvSeed: 150 },
    { pos: [0.58, 0.34, 0.45], size: [0.34, 0.18, 0.32], shade: 1.04, uvSeed: 151 }
  );
  pondMossRimBlocks.push(
    { pos: [-0.74, 0.11, -0.52], size: [0.42, 0.22, 0.38], shade: 0.96, uvSeed: 152 }
  );

  const pondWaterBlocks: BlockSpec[] = [
    { pos: [0, 0.095, 0], size: [3.3, 0.05, 2.45], shade: 1.0, uvSeed: 160 },
    { pos: [0, 0.095, 0], size: [2.45, 0.05, 3.3], shade: 1.0, uvSeed: 161 },
    { pos: [0, 0.095, 0], size: [2.9, 0.05, 2.9], shade: 1.0, uvSeed: 162 },
  ];

  // === 7. 川 (S字セグメントブロック) ===
  const riverCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2, 0, -2),
    new THREE.Vector3(-1, 0, -0.5),
    new THREE.Vector3(0.5, 0, 0.5),
    new THREE.Vector3(1, 0, 2),
    new THREE.Vector3(2, 0, 3),
  ]);
  const riverSoilBlocks: BlockSpec[] = [];
  const riverStoneBankBlocks: BlockSpec[] = [];
  const riverMossBankBlocks: BlockSpec[] = [];
  const riverWaterBlocks: BlockSpec[] = [];

  const riverSteps = 14;
  for (let i = 0; i < riverSteps; i++) {
    const t = i / (riverSteps - 1);
    const pt = riverCurve.getPoint(t);
    const tan = riverCurve.getTangent(t);
    const angleY = Math.atan2(tan.x, tan.z);
    const perpX = tan.z;
    const perpZ = -tan.x;

    riverSoilBlocks.push({
      pos: [pt.x, 0.025, pt.z],
      size: [2.1, 0.05, 0.72],
      rot: [0, angleY, 0],
      uvSeed: 200 + i,
    });

    riverWaterBlocks.push({
      pos: [pt.x, 0.075, pt.z],
      size: [1.62, 0.05, 0.68],
      rot: [0, angleY, 0],
      shade: 0.98 + (i % 2) * 0.04,
      uvSeed: 220 + i,
    });

    // 左右岸の護岸石ブロック
    for (const side of [-1, 1]) {
      const dist = 0.96 + (hashSeed(i * 11 + side) - 0.5) * 0.14;
      const h = 0.14 + hashSeed(i * 7 + side * 3) * 0.12;
      const w = 0.36 + hashSeed(i * 5 + side * 2) * 0.18;
      const d = 0.52 + hashSeed(i * 3 + side * 5) * 0.18;
      const bankBlock: BlockSpec = {
        pos: [pt.x + perpX * dist * side, h * 0.5, pt.z + perpZ * dist * side],
        size: [w, h, d],
        rot: [0, angleY + (hashSeed(i + side) - 0.5) * 0.3, 0],
        uvSeed: 250 + i * 2 + (side > 0 ? 1 : 0),
      };
      if ((i + (side > 0 ? 1 : 0)) % 3 === 0) riverMossBankBlocks.push(bankBlock);
      else riverStoneBankBlocks.push(bankBlock);
    }
  }

  // === 8. 石灯籠 (段積み組石灯籠) ===
  const lanternStoneMainBlocks: BlockSpec[] = [
    // 基礎（地輪2段）
    { pos: [0, 0.08, 0], size: [0.92, 0.16, 0.92], shade: 0.92, uvSeed: 301 },
    { pos: [0, 0.24, 0], size: [0.68, 0.16, 0.68], shade: 0.96, uvSeed: 302 },
    // 竿（柱＋節）
    { pos: [0, 0.72, 0], size: [0.32, 0.8, 0.32], shade: 0.98, uvSeed: 303 },
    { pos: [0, 0.72, 0], size: [0.38, 0.12, 0.38], shade: 1.02, uvSeed: 304 },
    // 中台（2段）
    { pos: [0, 1.2, 0], size: [0.62, 0.16, 0.62], shade: 0.97, uvSeed: 305 },
    { pos: [0, 1.36, 0], size: [0.88, 0.16, 0.88], shade: 1.0, uvSeed: 306 },
    // 火袋の4隅石柱
    { pos: [-0.24, 1.68, -0.24], size: [0.12, 0.48, 0.12], shade: 0.98, uvSeed: 307 },
    { pos: [0.24, 1.68, -0.24], size: [0.12, 0.48, 0.12], shade: 0.98, uvSeed: 308 },
    { pos: [-0.24, 1.68, 0.24], size: [0.12, 0.48, 0.12], shade: 0.98, uvSeed: 309 },
    { pos: [0.24, 1.68, 0.24], size: [0.12, 0.48, 0.12], shade: 0.98, uvSeed: 310 },
    // 笠（3段の階段ピラミッド屋根）
    { pos: [0, 2.0, 0], size: [1.08, 0.16, 1.08], shade: 1.0, uvSeed: 311 },
    { pos: [0, 2.15, 0], size: [0.8, 0.14, 0.8], shade: 1.02, uvSeed: 312 },
    { pos: [0, 2.28, 0], size: [0.5, 0.12, 0.5], shade: 1.04, uvSeed: 313 },
  ];

  const lanternStoneLightBlocks: BlockSpec[] = [
    // 中台の上端縁飾り
    { pos: [0, 1.46, 0], size: [0.68, 0.06, 0.68], shade: 1.04, uvSeed: 315 },
    // 宝珠（露盤＋宝珠ブロック）
    { pos: [0, 2.38, 0], size: [0.28, 0.08, 0.28], shade: 1.05, uvSeed: 316 },
    { pos: [0, 2.5, 0], size: [0.2, 0.16, 0.2], shade: 1.08, uvSeed: 317 },
    { pos: [0, 2.62, 0], size: [0.1, 0.08, 0.1], shade: 1.1, uvSeed: 318 },
  ];

  const lanternStoneMossBlocks: BlockSpec[] = [
    { pos: [-0.36, 0.18, 0.36], size: [0.22, 0.08, 0.22], shade: 0.95, uvSeed: 320 },
    { pos: [0.42, 2.09, -0.42], size: [0.24, 0.06, 0.24], shade: 0.96, uvSeed: 321 },
  ];

  const lanternGlowCoreBlocks: BlockSpec[] = [
    { pos: [0, 1.68, 0], size: [0.42, 0.44, 0.42], shade: 1.0, uvSeed: 325 },
  ];

  // === 9. 太鼓橋 (アーチ木造ブロック橋) ===
  const bridgeStoneAbutmentBlocks: BlockSpec[] = [
    { pos: [-1.42, 0.12, 0], size: [0.42, 0.24, 1.38], shade: 0.94, uvSeed: 401 },
    { pos: [1.42, 0.12, 0], size: [0.42, 0.24, 1.38], shade: 0.94, uvSeed: 402 },
  ];

  const bridgeBeamBlocks: BlockSpec[] = [];
  const bridgePlankBlocks: BlockSpec[] = [];
  const bridgeRailBlocks: BlockSpec[] = [];
  const bridgeBrassCapBlocks: BlockSpec[] = [];

  const steps = 11;
  const radius = 2.05;
  const angleSpan = Math.PI / 2.4;

  const archPoint = (tNorm: number) => {
    const t = tNorm - 0.5;
    const angle = t * angleSpan;
    const x = Math.sin(angle) * radius;
    const y = Math.cos(angle) * radius - radius * Math.cos(angleSpan / 2) + 0.16;
    return { x, y, angle };
  };

  for (let i = 0; i < steps; i++) {
    const tNorm = i / (steps - 1);
    const { x, y, angle } = archPoint(tNorm);

    // 踏板ブロック
    bridgePlankBlocks.push({
      pos: [x, y + 0.05, 0],
      size: [0.24, 0.09, 1.24],
      rot: [0, 0, -angle],
      shade: 0.96 + (i % 2) * 0.06,
      uvSeed: 410 + i,
    });

    // 桁梁（左右の支持梁ブロック）
    for (const zSide of [-0.46, 0.46]) {
      bridgeBeamBlocks.push({
        pos: [x, y - 0.04, zSide],
        size: [0.28, 0.1, 0.14],
        rot: [0, 0, -angle],
        shade: 0.92,
        uvSeed: 430 + i,
      });
    }
  }

  // 欄干の柱（親柱・束柱）と擬宝珠キャップ
  const postIndices = [0, 3, 5, 7, 10];
  for (let p = 0; p < postIndices.length; p++) {
    const tNorm = postIndices[p] / (steps - 1);
    const { x, y } = archPoint(tNorm);
    const isEnd = p === 0 || p === postIndices.length - 1;
    const postH = isEnd ? 0.64 : 0.52;
    const postW = isEnd ? 0.13 : 0.095;

    for (const zSide of [-0.56, 0.56]) {
      bridgeRailBlocks.push({
        pos: [x, y + postH * 0.5 - 0.02, zSide],
        size: [postW, postH, postW],
        shade: isEnd ? 1.02 : 0.98,
        uvSeed: 450 + p * 2 + (zSide > 0 ? 1 : 0),
      });

      // 擬宝珠（真鍮キャップブロック）
      bridgeBrassCapBlocks.push({
        pos: [x, y + postH + 0.03, zSide],
        size: [postW * 1.12, 0.08, postW * 1.12],
        shade: 1.05,
        uvSeed: 470 + p,
      });
    }
  }

  // 欄干の横木（高欄2段）
  const railSegs = 10;
  for (let i = 0; i < railSegs; i++) {
    const p1 = archPoint(i / railSegs);
    const p2 = archPoint((i + 1) / railSegs);
    const mx = (p1.x + p2.x) * 0.5;
    const my = (p1.y + p2.y) * 0.5;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const segLen = Math.hypot(dx, dy) + 0.04;
    const segAng = Math.atan2(dy, dx);

    for (const zSide of [-0.56, 0.56]) {
      // 上段笠木
      bridgeRailBlocks.push({
        pos: [mx, my + 0.48, zSide],
        size: [segLen, 0.075, 0.095],
        rot: [0, 0, segAng],
        shade: 1.04,
        uvSeed: 490 + i,
      });
      // 中段平桁
      bridgeRailBlocks.push({
        pos: [mx, my + 0.25, zSide],
        size: [segLen, 0.055, 0.065],
        rot: [0, 0, segAng],
        shade: 0.96,
        uvSeed: 510 + i,
      });
    }
  }

  // === 10. 枯山水 (Karesansui Zen Garden) ===
  const kareFrameBlocks: BlockSpec[] = [
    // 四辺の框（縁取り）
    { pos: [0, 0.08, 1.38], size: [3.92, 0.16, 0.16], shade: 0.92, uvSeed: 601 },
    { pos: [0, 0.08, -1.38], size: [3.92, 0.16, 0.16], shade: 0.92, uvSeed: 602 },
    { pos: [-1.88, 0.08, 0], size: [0.16, 0.16, 2.6], shade: 0.94, uvSeed: 603 },
    { pos: [1.88, 0.08, 0], size: [0.16, 0.16, 2.6], shade: 0.94, uvSeed: 604 },
  ];

  const kareSandBlocks: BlockSpec[] = [
    // 白砂ベース
    { pos: [0, 0.055, 0], size: [3.64, 0.11, 2.62], shade: 1.0, uvSeed: 610 },
    // 岩組周囲の段差砂紋リング
    { pos: [-0.82, 0.125, -0.18], size: [1.18, 0.03, 1.04], shade: 1.03, uvSeed: 611 },
    { pos: [0.95, 0.125, 0.34], size: [0.96, 0.03, 0.88], shade: 1.02, uvSeed: 612 },
  ];

  const kareRockBlocks: BlockSpec[] = [
    // 主石（三尊石組の中央高石）
    { pos: [-0.84, 0.42, -0.2], size: [0.46, 0.62, 0.42], shade: 0.98, uvSeed: 620 },
    { pos: [-0.8, 0.8, -0.18], size: [0.28, 0.24, 0.28], shade: 1.04, uvSeed: 621 },
    // 添え石1
    { pos: [-0.46, 0.28, -0.06], size: [0.34, 0.36, 0.36], shade: 0.95, uvSeed: 622 },
    // 添え石2（低横石）
    { pos: [-1.14, 0.22, -0.26], size: [0.32, 0.24, 0.34], shade: 0.93, uvSeed: 623 },
    // 対岸の副岩組
    { pos: [0.96, 0.3, 0.34], size: [0.52, 0.38, 0.44], shade: 0.97, uvSeed: 624 },
    { pos: [0.74, 0.22, 0.46], size: [0.32, 0.24, 0.3], shade: 0.94, uvSeed: 625 },
  ];

  const kareMossBlocks: BlockSpec[] = [
    { pos: [-0.82, 0.16, -0.18], size: [0.92, 0.06, 0.78], shade: 0.96, uvSeed: 630 },
    { pos: [0.92, 0.16, 0.36], size: [0.74, 0.06, 0.66], shade: 0.96, uvSeed: 631 },
  ];

  // === 11. 東屋 (Azumaya Garden Pavilion) ===
  const azuStoneBaseBlocks: BlockSpec[] = [
    // 4隅の礎石
    { pos: [-1.02, 0.1, -1.02], size: [0.34, 0.2, 0.34], shade: 0.94, uvSeed: 650 },
    { pos: [1.02, 0.1, -1.02], size: [0.34, 0.2, 0.34], shade: 0.94, uvSeed: 651 },
    { pos: [-1.02, 0.1, 1.02], size: [0.34, 0.2, 0.34], shade: 0.94, uvSeed: 652 },
    { pos: [1.02, 0.1, 1.02], size: [0.34, 0.2, 0.34], shade: 0.94, uvSeed: 653 },
    // 踏み石（沓脱石）
    { pos: [0, 0.09, 1.48], size: [0.78, 0.18, 0.44], shade: 0.98, uvSeed: 654 },
  ];

  const azuWoodDeckBlocks: BlockSpec[] = [
    // 縁側・床板
    { pos: [0, 0.24, 0], size: [2.42, 0.14, 2.42], shade: 0.98, uvSeed: 660 },
    // 奥と左右の腰掛ベンチ
    { pos: [0, 0.44, -0.86], size: [1.84, 0.26, 0.42], shade: 1.01, uvSeed: 661 },
    { pos: [-0.86, 0.44, 0.08], size: [0.42, 0.26, 1.46], shade: 1.0, uvSeed: 662 },
  ];

  const azuPillarBlocks: BlockSpec[] = [
    // 4本柱
    { pos: [-1.02, 1.12, -1.02], size: [0.18, 1.84, 0.18], shade: 0.96, uvSeed: 670 },
    { pos: [1.02, 1.12, -1.02], size: [0.18, 1.84, 0.18], shade: 0.96, uvSeed: 671 },
    { pos: [-1.02, 1.12, 1.02], size: [0.18, 1.84, 0.18], shade: 0.96, uvSeed: 672 },
    { pos: [1.02, 1.12, 1.02], size: [0.18, 1.84, 0.18], shade: 0.96, uvSeed: 673 },
    // 桁・梁（上部枠）
    { pos: [0, 1.98, -1.02], size: [2.24, 0.14, 0.16], shade: 0.98, uvSeed: 674 },
    { pos: [0, 1.98, 1.02], size: [2.24, 0.14, 0.16], shade: 0.98, uvSeed: 675 },
    { pos: [-1.02, 1.98, 0], size: [0.16, 0.14, 1.92], shade: 0.98, uvSeed: 676 },
    { pos: [1.02, 1.98, 0], size: [0.16, 0.14, 1.92], shade: 0.98, uvSeed: 677 },
  ];

  const azuRoofBlocks: BlockSpec[] = [
    // 5段重ねの宝形屋根ブロック
    { pos: [0, 2.14, 0], size: [2.96, 0.18, 2.96], shade: 0.92, uvSeed: 680 },
    { pos: [0, 2.32, 0], size: [2.44, 0.18, 2.44], shade: 0.96, uvSeed: 681 },
    { pos: [0, 2.5, 0], size: [1.9, 0.18, 1.9], shade: 0.99, uvSeed: 682 },
    { pos: [0, 2.68, 0], size: [1.34, 0.18, 1.34], shade: 1.02, uvSeed: 683 },
    { pos: [0, 2.86, 0], size: [0.78, 0.18, 0.78], shade: 1.05, uvSeed: 684 },
    { pos: [0, 3.01, 0], size: [0.38, 0.12, 0.38], shade: 1.06, uvSeed: 685 },
  ];

  const azuFinialBlocks: BlockSpec[] = [
    { pos: [0, 3.13, 0], size: [0.22, 0.12, 0.22], shade: 1.04, uvSeed: 690 },
    { pos: [0, 3.24, 0], size: [0.12, 0.12, 0.12], shade: 1.08, uvSeed: 691 },
  ];

  // === 12. 鹿威し (Shishi-odoshi) ===
  const shishiStoneBlocks: BlockSpec[] = [
    // つくばい・水受け石組
    { pos: [0, 0.08, 0], size: [1.14, 0.16, 1.14], shade: 0.92, uvSeed: 700 },
    // 受け石（叩き石：先端が当たって鳴る石）
    { pos: [0, 0.22, 0.36], size: [0.34, 0.24, 0.32], shade: 1.0, uvSeed: 701 },
    // 後ろ側の給水立石
    { pos: [0, 0.42, -0.4], size: [0.38, 0.68, 0.32], shade: 0.96, uvSeed: 702 },
    // 左石縁
    { pos: [-0.36, 0.2, 0.04], size: [0.28, 0.22, 0.68], shade: 0.95, uvSeed: 703 },
    // 右石縁
    { pos: [0.36, 0.2, 0.04], size: [0.28, 0.22, 0.68], shade: 0.95, uvSeed: 704 },
  ];

  const shishiMossBlocks: BlockSpec[] = [
    { pos: [-0.42, 0.14, -0.36], size: [0.28, 0.18, 0.28], shade: 0.95, uvSeed: 708 },
    { pos: [0.4, 0.14, 0.38], size: [0.26, 0.16, 0.26], shade: 0.95, uvSeed: 709 },
  ];

  const shishiWaterBlocks: BlockSpec[] = [
    // 水受け内の水面
    { pos: [0, 0.17, 0.04], size: [0.56, 0.05, 0.52], shade: 1.0, uvSeed: 712 },
    // 懸樋から垂れる細い水流
    { pos: [0, 0.56, 0.28], size: [0.04, 0.5, 0.04], shade: 1.04, uvSeed: 713 },
  ];

  const shishiBambooFrameBlocks: BlockSpec[] = [
    // 左右の竹支柱
    { pos: [-0.18, 0.38, 0.06], size: [0.09, 0.56, 0.09], shade: 0.98, uvSeed: 720 },
    { pos: [0.18, 0.38, 0.06], size: [0.09, 0.56, 0.09], shade: 0.98, uvSeed: 721 },
    // 支点横棒
    { pos: [0, 0.56, 0.06], size: [0.46, 0.06, 0.06], shade: 1.02, uvSeed: 722 },
    // 給水懸樋（上側の注ぎ竹）
    { pos: [0, 0.84, -0.08], size: [0.1, 0.1, 0.78], rot: [0.12, 0, 0], shade: 1.0, uvSeed: 723 },
  ];

  // ピボット (0, 0, 0) 周りに回転する竹筒
  const shishiRockerTubeBlocks: BlockSpec[] = [
    { pos: [0, 0, 0.02], size: [0.11, 0.11, 0.72], shade: 1.02, uvSeed: 725 },
    // 節リング
    { pos: [0, 0, -0.14], size: [0.13, 0.13, 0.05], shade: 0.94, uvSeed: 726 },
    { pos: [0, 0, 0.16], size: [0.13, 0.13, 0.05], shade: 0.94, uvSeed: 727 },
  ];

  // === 13. 竹垣 (Bamboo Fence - 連結しやすい幅2.4m) ===
  const fenceStoneBlocks: BlockSpec[] = [
    { pos: [-1.1, 0.09, 0], size: [0.24, 0.18, 0.28], shade: 0.94, uvSeed: 740 },
    { pos: [0, 0.09, 0], size: [0.22, 0.18, 0.26], shade: 0.95, uvSeed: 741 },
    { pos: [1.1, 0.09, 0], size: [0.24, 0.18, 0.28], shade: 0.94, uvSeed: 742 },
  ];

  const fencePostsAndRailsBlocks: BlockSpec[] = [
    // 3本支柱
    { pos: [-1.1, 0.76, 0], size: [0.13, 1.32, 0.13], shade: 0.98, uvSeed: 750 },
    { pos: [0, 0.76, 0], size: [0.11, 1.32, 0.11], shade: 0.98, uvSeed: 751 },
    { pos: [1.1, 0.76, 0], size: [0.13, 1.32, 0.13], shade: 0.98, uvSeed: 752 },
    // 胴縁（横木3段）
    { pos: [0, 0.36, 0.06], size: [2.34, 0.08, 0.06], shade: 1.02, uvSeed: 753 },
    { pos: [0, 0.78, 0.06], size: [2.34, 0.08, 0.06], shade: 1.02, uvSeed: 754 },
    { pos: [0, 1.18, 0.06], size: [2.34, 0.08, 0.06], shade: 1.02, uvSeed: 755 },
    // 玉縁（上端の笠竹）
    { pos: [0, 1.4, 0], size: [2.42, 0.11, 0.15], shade: 1.05, uvSeed: 756 },
  ];

  const fenceSlatsBlocks: BlockSpec[] = [];
  const slatCount = 15;
  for (let i = 0; i < slatCount; i++) {
    const x = -1.05 + (i / (slatCount - 1)) * 2.1;
    fenceSlatsBlocks.push({
      pos: [x, 0.75, -0.01],
      size: [0.11, 1.2, 0.06],
      shade: 0.94 + (i % 3) * 0.05,
      uvSeed: 760 + i,
    });
  }

  const fenceRopeBlocks: BlockSpec[] = [];
  for (const px of [-1.1, 0, 1.1]) {
    for (const ry of [0.36, 0.78, 1.18]) {
      fenceRopeBlocks.push({
        pos: [px, ry, 0.065],
        size: [0.15, 0.11, 0.1],
        shade: 1.0,
        uvSeed: 780 + px * 10 + ry * 10,
      });
    }
  }

  // === 14. 竹藪 (Bamboo Grove) ===
  const groveSoilBlocks: BlockSpec[] = [
    { pos: [0, 0.07, 0], size: [2.28, 0.14, 1.88], shade: 0.93, uvSeed: 800 },
    { pos: [0, 0.07, 0], size: [1.88, 0.14, 2.28], shade: 0.93, uvSeed: 801 },
  ];

  const groveMossBlocks: BlockSpec[] = [
    { pos: [-0.62, 0.16, 0.44], size: [0.74, 0.1, 0.68], shade: 0.96, uvSeed: 805 },
    { pos: [0.58, 0.16, -0.52], size: [0.68, 0.1, 0.72], shade: 0.96, uvSeed: 806 },
  ];

  const groveStalksBlocks: BlockSpec[] = [];
  const groveLeavesBlocks: BlockSpec[] = [];

  const culmSpecs: { x: number; z: number; h: number; w: number; tiltX: number; tiltZ: number }[] = [
    { x: -0.68, z: -0.45, h: 3.3, w: 0.13, tiltX: 0.03, tiltZ: 0.02 },
    { x: -0.2, z: -0.72, h: 2.9, w: 0.11, tiltX: -0.02, tiltZ: 0.04 },
    { x: 0.42, z: -0.58, h: 3.55, w: 0.14, tiltX: 0.02, tiltZ: -0.03 },
    { x: 0.78, z: -0.08, h: 2.7, w: 0.11, tiltX: -0.04, tiltZ: -0.02 },
    { x: 0.52, z: 0.56, h: 3.15, w: 0.13, tiltX: -0.02, tiltZ: 0.03 },
    { x: -0.06, z: 0.18, h: 3.65, w: 0.14, tiltX: 0.01, tiltZ: -0.01 },
    { x: -0.48, z: 0.62, h: 2.55, w: 0.11, tiltX: 0.04, tiltZ: 0.03 },
    { x: -0.82, z: 0.16, h: 3.05, w: 0.12, tiltX: -0.03, tiltZ: 0.02 },
    { x: 0.12, z: 0.76, h: 2.35, w: 0.1, tiltX: 0.03, tiltZ: -0.03 },
  ];

  culmSpecs.forEach((c, idx) => {
    // 竹幹本体
    groveStalksBlocks.push({
      pos: [c.x, c.h * 0.5 + 0.08, c.z],
      size: [c.w, c.h, c.w],
      rot: [c.tiltX, 0, c.tiltZ],
      shade: 0.94 + (idx % 3) * 0.05,
      uvSeed: 820 + idx,
    });
    // 竹の節ブロック（3箇所）
    for (const frac of [0.28, 0.56, 0.82]) {
      groveStalksBlocks.push({
        pos: [c.x, c.h * frac + 0.08, c.z],
        size: [c.w * 1.24, 0.05, c.w * 1.24],
        rot: [c.tiltX, 0, c.tiltZ],
        shade: 0.86,
        uvSeed: 840 + idx * 3,
      });
    }
    // 上部の笹葉ブロッククラスター
    groveLeavesBlocks.push(
      {
        pos: [c.x + 0.18, c.h * 0.78 + 0.08, c.z + 0.1],
        size: [0.56, 0.22, 0.44],
        rot: [0.08, idx * 0.7, 0.1],
        shade: 0.96,
        uvSeed: 870 + idx * 2,
      },
      {
        pos: [c.x - 0.14, c.h * 0.93 + 0.08, c.z - 0.1],
        size: [0.52, 0.2, 0.48],
        rot: [-0.06, idx * 1.1, -0.08],
        shade: 1.04,
        uvSeed: 871 + idx * 2,
      }
    );
  });

  // === 15. 石畳 (延段・切石敷き通路 2.4m×1.36m) ===
  const ishiBedBlocks: BlockSpec[] = [
    { pos: [0, 0.02, 0], size: [2.4, 0.04, 1.36], shade: 0.9, uvSeed: 900 },
  ];

  const ishiCurbBlocks: BlockSpec[] = [
    // 奥側・手前側の葛石（縁石）
    { pos: [-0.9, 0.045, -0.58], size: [0.58, 0.09, 0.14], shade: 0.94, uvSeed: 901 },
    { pos: [-0.3, 0.045, -0.58], size: [0.58, 0.09, 0.14], shade: 0.98, uvSeed: 902 },
    { pos: [0.3, 0.045, -0.58], size: [0.58, 0.09, 0.14], shade: 0.95, uvSeed: 903 },
    { pos: [0.9, 0.045, -0.58], size: [0.58, 0.09, 0.14], shade: 0.97, uvSeed: 904 },
    { pos: [-0.9, 0.045, 0.58], size: [0.58, 0.09, 0.14], shade: 0.96, uvSeed: 905 },
    { pos: [-0.3, 0.045, 0.58], size: [0.58, 0.09, 0.14], shade: 0.94, uvSeed: 906 },
    { pos: [0.3, 0.045, 0.58], size: [0.58, 0.09, 0.14], shade: 0.98, uvSeed: 907 },
    { pos: [0.9, 0.045, 0.58], size: [0.58, 0.09, 0.14], shade: 0.95, uvSeed: 908 },
  ];

  const ishiSlabsMainBlocks: BlockSpec[] = [
    // 千鳥組みの切石敷き（主石）
    { pos: [-0.88, 0.055, -0.22], size: [0.56, 0.06, 0.44], shade: 0.97, uvSeed: 910 },
    { pos: [-0.2, 0.055, -0.24], size: [0.72, 0.06, 0.4], shade: 0.95, uvSeed: 911 },
    { pos: [0.54, 0.055, -0.22], size: [0.64, 0.06, 0.44], shade: 0.99, uvSeed: 912 },
    { pos: [-0.54, 0.055, 0.24], size: [0.64, 0.06, 0.4], shade: 0.96, uvSeed: 913 },
    { pos: [0.22, 0.055, 0.22], size: [0.76, 0.06, 0.44], shade: 0.98, uvSeed: 914 },
    { pos: [1.0, 0.055, 0.22], size: [0.34, 0.06, 0.44], shade: 0.94, uvSeed: 915 },
  ];

  const ishiSlabsLightBlocks: BlockSpec[] = [
    // 明るめのアクセント切石
    { pos: [1.02, 0.055, -0.22], size: [0.3, 0.06, 0.44], shade: 1.03, uvSeed: 920 },
    { pos: [-1.02, 0.055, 0.22], size: [0.3, 0.06, 0.44], shade: 1.02, uvSeed: 921 },
    { pos: [0.76, 0.055, 0.24], size: [0.18, 0.06, 0.38], shade: 1.04, uvSeed: 922 },
  ];

  const ishiMossBlocks: BlockSpec[] = [
    // 目地や縁石際の苔
    { pos: [-0.58, 0.05, -0.48], size: [0.18, 0.05, 0.08], shade: 0.96, uvSeed: 930 },
    { pos: [0.18, 0.05, 0.01], size: [0.24, 0.04, 0.07], shade: 0.95, uvSeed: 931 },
    { pos: [0.84, 0.05, 0.48], size: [0.22, 0.05, 0.08], shade: 0.98, uvSeed: 932 },
    { pos: [-0.94, 0.05, 0.02], size: [0.16, 0.04, 0.08], shade: 0.95, uvSeed: 933 },
  ];

  const builders: { [K in keyof GardenGeometries]: () => GardenGeometries[K] } = {
    tree: () => ({
      trunk: buildMergedBlocks(treeTrunkBlocks, 0.9),
      canopyMain: buildMergedBlocks(treeCanopyMainBlocks, 0.85),
      canopyHighlight: buildMergedBlocks(treeCanopyHighlightBlocks, 0.85),
    }),
    coneTree: () => ({
      trunk: buildMergedBlocks(coneTrunkBlocks, 0.9),
      foliageMain: buildMergedBlocks(coneFoliageMainBlocks, 0.9),
      foliageTip: buildMergedBlocks(coneFoliageTipBlocks, 0.9),
    }),
    hill: () => ({
      soilBase: buildMergedBlocks(hillSoilBlocks, 0.8),
      grassTop: buildMergedBlocks(hillGrassBlocks, 0.85),
      rockOutcrops: buildMergedBlocks(hillRockBlocks, 0.9),
    }),
    stone: () => ({
      main: buildMergedBlocks(stoneMainBlocks, 1.0),
      moss: buildMergedBlocks(stoneMossBlocks, 1.0),
    }),
    faceStone: () => ({
      body: buildMergedBlocks(faceStoneBodyBlocks, 1.0),
      light: buildMergedBlocks(faceStoneLightBlocks, 1.0),
      moss: buildMergedBlocks(faceStoneMossBlocks, 1.0),
      dark: buildMergedBlocks(faceStoneDarkBlocks, 1.0),
    }),
    pond: () => ({
      soilBed: buildMergedBlocks(pondSoilBlocks, 0.85),
      stoneRim: buildMergedBlocks(pondStoneRimBlocks, 1.0),
      mossRim: buildMergedBlocks(pondMossRimBlocks, 1.0),
      water: buildMergedBlocks(pondWaterBlocks, 0.9),
    }),
    river: () => ({
      soilBed: buildMergedBlocks(riverSoilBlocks, 0.85),
      stoneBank: buildMergedBlocks(riverStoneBankBlocks, 1.0),
      mossBank: buildMergedBlocks(riverMossBankBlocks, 1.0),
      water: buildMergedBlocks(riverWaterBlocks, 0.9),
    }),
    lantern: () => ({
      stoneMain: buildMergedBlocks(lanternStoneMainBlocks, 1.0),
      stoneLight: buildMergedBlocks(lanternStoneLightBlocks, 1.0),
      stoneMoss: buildMergedBlocks(lanternStoneMossBlocks, 1.0),
      glowCore: buildMergedBlocks(lanternGlowCoreBlocks, 1.0),
    }),
    bridge: () => ({
      stoneAbutment: buildMergedBlocks(bridgeStoneAbutmentBlocks, 1.0),
      beams: buildMergedBlocks(bridgeBeamBlocks, 1.0),
      planks: buildMergedBlocks(bridgePlankBlocks, 1.1),
      rails: buildMergedBlocks(bridgeRailBlocks, 1.0),
      brassCaps: buildMergedBlocks(bridgeBrassCapBlocks, 1.2),
    }),
    karesansui: () => ({
      frame: buildMergedBlocks(kareFrameBlocks, 1.0),
      sand: buildMergedBlocks(kareSandBlocks, 0.95),
      rocks: buildMergedBlocks(kareRockBlocks, 1.0),
      moss: buildMergedBlocks(kareMossBlocks, 1.0),
    }),
    azumaya: () => ({
      stoneBase: buildMergedBlocks(azuStoneBaseBlocks, 1.0),
      woodDeck: buildMergedBlocks(azuWoodDeckBlocks, 1.0),
      pillars: buildMergedBlocks(azuPillarBlocks, 1.0),
      roof: buildMergedBlocks(azuRoofBlocks, 0.95),
      finial: buildMergedBlocks(azuFinialBlocks, 1.2),
    }),
    shishiodoshi: () => ({
      stoneBasin: buildMergedBlocks(shishiStoneBlocks, 1.0),
      moss: buildMergedBlocks(shishiMossBlocks, 1.0),
      water: buildMergedBlocks(shishiWaterBlocks, 1.1),
      bambooFrame: buildMergedBlocks(shishiBambooFrameBlocks, 1.2),
      rockerTube: buildMergedBlocks(shishiRockerTubeBlocks, 1.2),
    }),
    bambooFence: () => ({
      stoneBase: buildMergedBlocks(fenceStoneBlocks, 1.0),
      postsAndRails: buildMergedBlocks(fencePostsAndRailsBlocks, 1.1),
      slats: buildMergedBlocks(fenceSlatsBlocks, 1.2),
      ropes: buildMergedBlocks(fenceRopeBlocks, 1.4),
    }),
    bambooGrove: () => ({
      soilBase: buildMergedBlocks(groveSoilBlocks, 0.9),
      mossBase: buildMergedBlocks(groveMossBlocks, 1.0),
      stalks: buildMergedBlocks(groveStalksBlocks, 1.1),
      leaves: buildMergedBlocks(groveLeavesBlocks, 0.95),
    }),
    ishidatami: () => ({
      bed: buildMergedBlocks(ishiBedBlocks, 1.0),
      curb: buildMergedBlocks(ishiCurbBlocks, 1.0),
      slabsMain: buildMergedBlocks(ishiSlabsMainBlocks, 1.0),
      slabsLight: buildMergedBlocks(ishiSlabsLightBlocks, 1.0),
      moss: buildMergedBlocks(ishiMossBlocks, 1.1),
    }),
    namakoWall: () => getNamakoWallGeometries(4.0, 'free', 'free', false, false),
    bukeYashiki: () => getBukeYashikiGeometries(5.6),

    samuraiHat: () => {
      // === 18. 菅笠を被った武士 (約1.74m・+Z向き) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.14, 0.03, 0.04], size: [0.14, 0.06, 0.26], shade: 0.95, uvSeed: 1201 },
        { pos: [0.14, 0.03, 0.04], size: [0.14, 0.06, 0.26], shade: 0.95, uvSeed: 1202 },
        // 脚絆（脛当て）
        { pos: [-0.14, 0.19, 0], size: [0.14, 0.26, 0.15], shade: 0.98, uvSeed: 1203 },
        { pos: [0.14, 0.19, 0], size: [0.14, 0.26, 0.15], shade: 0.98, uvSeed: 1204 },
      ];
      const hakamaBlocks: BlockSpec[] = [
        // 袴（左右袴脚＋中央袴襞）
        { pos: [-0.15, 0.62, 0], size: [0.24, 0.62, 0.26], shade: 0.96, uvSeed: 1210 },
        { pos: [0.15, 0.62, 0], size: [0.24, 0.62, 0.26], shade: 0.98, uvSeed: 1211 },
        { pos: [0, 0.78, 0.01], size: [0.48, 0.34, 0.26], shade: 1.0, uvSeed: 1212 },
      ];
      const kimonoBlocks: BlockSpec[] = [
        // 着物胴体
        { pos: [0, 1.16, 0], size: [0.46, 0.5, 0.26], shade: 0.98, uvSeed: 1220 },
        // 帯
        { pos: [0, 0.95, 0], size: [0.5, 0.12, 0.29], shade: 0.85, uvSeed: 1221 },
        // 袂袖（左右）
        { pos: [-0.31, 1.19, 0.02], size: [0.18, 0.42, 0.24], rot: [0, 0, -0.06], shade: 0.96, uvSeed: 1222 },
        { pos: [0.31, 1.19, 0.02], size: [0.18, 0.42, 0.24], rot: [0, 0, 0.06], shade: 0.96, uvSeed: 1223 },
      ];
      const collarBlocks: BlockSpec[] = [
        // 半衿・手甲アクセント
        { pos: [0, 1.37, 0.11], size: [0.18, 0.14, 0.07], shade: 1.02, uvSeed: 1226 },
        { pos: [-0.31, 0.99, 0.08], size: [0.14, 0.07, 0.16], shade: 0.98, uvSeed: 1227 },
        { pos: [0.31, 0.99, 0.08], size: [0.14, 0.07, 0.16], shade: 0.98, uvSeed: 1228 },
      ];
      const skinBlocks: BlockSpec[] = [
        // 首・顔・手
        { pos: [0, 1.44, 0.01], size: [0.15, 0.1, 0.15], shade: 0.96, uvSeed: 1230 },
        { pos: [0, 1.58, 0.02], size: [0.24, 0.24, 0.24], shade: 1.0, uvSeed: 1231 },
        { pos: [0, 1.56, 0.15], size: [0.05, 0.07, 0.04], shade: 1.02, uvSeed: 1232 },
        { pos: [-0.3, 0.91, 0.1], size: [0.1, 0.11, 0.11], shade: 0.98, uvSeed: 1233 },
        { pos: [0.3, 0.91, 0.1], size: [0.1, 0.11, 0.11], shade: 0.98, uvSeed: 1234 },
      ];
      const katanaBlocks: BlockSpec[] = [
        // 大小二本差し（左腰）
        { pos: [-0.26, 0.96, 0.02], size: [0.06, 0.06, 0.86], rot: [0.34, 0.12, 0], shade: 0.98, uvSeed: 1240 },
        { pos: [-0.24, 0.97, 0.06], size: [0.05, 0.05, 0.54], rot: [0.24, 0.16, 0], shade: 1.02, uvSeed: 1241 },
        // 鍔（つば）
        { pos: [-0.22, 1.08, 0.34], size: [0.09, 0.09, 0.03], rot: [0.34, 0.12, 0], shade: 1.08, uvSeed: 1242 },
      ];
      const sugegasaBlocks: BlockSpec[] = [
        // 菅笠（段積み円錐シルエット）
        { pos: [0, 1.67, 0.02], size: [0.84, 0.06, 0.84], shade: 0.96, uvSeed: 1250 },
        { pos: [0, 1.67, 0.02], size: [0.68, 0.06, 0.94], shade: 0.96, uvSeed: 1251 },
        { pos: [0, 1.67, 0.02], size: [0.94, 0.06, 0.68], shade: 0.96, uvSeed: 1252 },
        { pos: [0, 1.73, 0.02], size: [0.64, 0.07, 0.64], shade: 1.0, uvSeed: 1253 },
        { pos: [0, 1.79, 0.02], size: [0.42, 0.07, 0.42], shade: 1.03, uvSeed: 1254 },
        { pos: [0, 1.85, 0.02], size: [0.22, 0.06, 0.22], shade: 1.06, uvSeed: 1255 },
        // 笠紐（顎紐）
        { pos: [-0.13, 1.56, 0.05], size: [0.03, 0.22, 0.03], shade: 0.85, uvSeed: 1256 },
        { pos: [0.13, 1.56, 0.05], size: [0.03, 0.22, 0.03], shade: 0.85, uvSeed: 1257 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        hakama: buildMergedBlocks(hakamaBlocks, 1.3),
        kimono: buildMergedBlocks(kimonoBlocks, 1.3),
        collar: buildMergedBlocks(collarBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        katana: buildMergedBlocks(katanaBlocks, 1.6),
        sugegasa: buildMergedBlocks(sugegasaBlocks, 1.25),
      };
    },

    samuraiChonmage: () => {
      // === 19. 丁髷の武士 (約1.72m・+Z向き・紋付羽織袴) ===
      const sandalsBlocks: BlockSpec[] = [
        // 草履の鼻緒・台
        { pos: [-0.14, 0.02, 0.04], size: [0.14, 0.04, 0.25], shade: 0.94, uvSeed: 1301 },
        { pos: [0.14, 0.02, 0.04], size: [0.14, 0.04, 0.25], shade: 0.94, uvSeed: 1302 },
      ];
      const hakamaBlocks: BlockSpec[] = [
        // 白足袋を覆うゆったりした袴
        { pos: [-0.15, 0.48, 0], size: [0.26, 0.82, 0.28], shade: 0.97, uvSeed: 1310 },
        { pos: [0.15, 0.48, 0], size: [0.26, 0.82, 0.28], shade: 0.99, uvSeed: 1311 },
        { pos: [0, 0.8, 0], size: [0.5, 0.28, 0.28], shade: 1.0, uvSeed: 1312 },
      ];
      const haoriBlocks: BlockSpec[] = [
        // 紋付羽織（背中・左右前身頃・角袖）
        { pos: [0, 1.08, -0.06], size: [0.5, 0.66, 0.18], shade: 0.96, uvSeed: 1320 },
        { pos: [-0.16, 1.09, 0.08], size: [0.18, 0.64, 0.14], shade: 1.0, uvSeed: 1321 },
        { pos: [0.16, 1.09, 0.08], size: [0.18, 0.64, 0.14], shade: 1.0, uvSeed: 1322 },
        { pos: [-0.33, 1.17, 0.01], size: [0.19, 0.46, 0.26], shade: 0.97, uvSeed: 1323 },
        { pos: [0.33, 1.17, 0.01], size: [0.19, 0.46, 0.26], shade: 0.97, uvSeed: 1324 },
      ];
      const collarBlocks: BlockSpec[] = [
        // 白半衿・羽織紐・胸家紋・白足袋先
        { pos: [0, 1.24, 0.07], size: [0.18, 0.34, 0.13], shade: 1.0, uvSeed: 1330 },
        { pos: [0, 1.18, 0.16], size: [0.18, 0.04, 0.03], shade: 1.04, uvSeed: 1331 },
        { pos: [-0.16, 1.28, 0.16], size: [0.06, 0.06, 0.02], shade: 1.06, uvSeed: 1332 },
        { pos: [0.16, 1.28, 0.16], size: [0.06, 0.06, 0.02], shade: 1.06, uvSeed: 1333 },
        { pos: [-0.14, 0.06, 0.07], size: [0.12, 0.06, 0.18], shade: 1.02, uvSeed: 1334 },
        { pos: [0.14, 0.06, 0.07], size: [0.12, 0.06, 0.18], shade: 1.02, uvSeed: 1335 },
      ];
      const skinBlocks: BlockSpec[] = [
        // 首・顔・月代（さかやき）
        { pos: [0, 1.44, 0.01], size: [0.15, 0.1, 0.15], shade: 0.96, uvSeed: 1340 },
        { pos: [0, 1.58, 0.02], size: [0.24, 0.24, 0.24], shade: 1.0, uvSeed: 1341 },
        { pos: [0, 1.56, 0.15], size: [0.05, 0.07, 0.04], shade: 1.02, uvSeed: 1342 },
        // 月代（前頭部の剃り上げ表現）
        { pos: [0, 1.71, 0.05], size: [0.14, 0.04, 0.16], shade: 0.95, uvSeed: 1343 },
        // 手
        { pos: [-0.32, 0.9, 0.08], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 1344 },
        { pos: [0.32, 0.9, 0.08], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 1345 },
      ];
      const hairBlocks: BlockSpec[] = [
        // 側頭部・後頭部・髷の根元と前倒しの丁髷（ちょんまげ）
        { pos: [-0.12, 1.62, 0], size: [0.05, 0.18, 0.24], shade: 1.0, uvSeed: 1350 },
        { pos: [0.12, 1.62, 0], size: [0.05, 0.18, 0.24], shade: 1.0, uvSeed: 1351 },
        { pos: [0, 1.61, -0.1], size: [0.25, 0.22, 0.08], shade: 0.96, uvSeed: 1352 },
        { pos: [0, 1.71, -0.07], size: [0.11, 0.08, 0.08], shade: 0.98, uvSeed: 1353 },
        // 前向きに乗る丁髷の棒状髷
        { pos: [0, 1.75, 0.02], size: [0.08, 0.07, 0.2], shade: 1.04, uvSeed: 1354 },
      ];
      const katanaBlocks: BlockSpec[] = [
        { pos: [-0.27, 0.94, 0.02], size: [0.06, 0.06, 0.88], rot: [0.36, 0.12, 0], shade: 0.98, uvSeed: 1360 },
        { pos: [-0.25, 0.96, 0.06], size: [0.05, 0.05, 0.56], rot: [0.26, 0.16, 0], shade: 1.02, uvSeed: 1361 },
        { pos: [-0.23, 1.07, 0.35], size: [0.09, 0.09, 0.03], rot: [0.36, 0.12, 0], shade: 1.08, uvSeed: 1362 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        hakama: buildMergedBlocks(hakamaBlocks, 1.3),
        haori: buildMergedBlocks(haoriBlocks, 1.3),
        collar: buildMergedBlocks(collarBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        katana: buildMergedBlocks(katanaBlocks, 1.6),
      };
    },

    daimyo: () => {
      // === 20. 大名 (約1.78m・+Z向き・張りのある金襴裃＆長袴・扇子持ち) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.16, 0.025, 0.04], size: [0.16, 0.05, 0.28], shade: 0.95, uvSeed: 1401 },
        { pos: [0.16, 0.025, 0.04], size: [0.16, 0.05, 0.28], shade: 0.95, uvSeed: 1402 },
      ];
      const hakamaBlocks: BlockSpec[] = [
        // 威厳ある深藍の広幅袴（＋内側袖）
        { pos: [-0.17, 0.46, 0], size: [0.3, 0.86, 0.32], shade: 0.97, uvSeed: 1410 },
        { pos: [0.17, 0.46, 0], size: [0.3, 0.86, 0.32], shade: 0.99, uvSeed: 1411 },
        { pos: [0, 0.79, 0], size: [0.58, 0.3, 0.32], shade: 1.0, uvSeed: 1412 },
        // 内着の小袖と袖
        { pos: [-0.34, 1.15, 0], size: [0.18, 0.44, 0.25], shade: 0.95, uvSeed: 1413 },
        { pos: [0.34, 1.15, 0], size: [0.18, 0.44, 0.25], shade: 0.95, uvSeed: 1414 },
      ];
      const kamishimoBlocks: BlockSpec[] = [
        // 金襴・肩衣（広く張り出した裃の翼肩）
        { pos: [0, 1.38, 0], size: [0.84, 0.09, 0.28], shade: 1.04, uvSeed: 1420 },
        { pos: [-0.32, 1.36, 0], size: [0.24, 0.1, 0.32], rot: [0, 0, 0.14], shade: 1.06, uvSeed: 1421 },
        { pos: [0.32, 1.36, 0], size: [0.24, 0.1, 0.32], rot: [0, 0, -0.14], shade: 1.06, uvSeed: 1422 },
        // 肩衣の前垂れ＆後ろ腰板
        { pos: [-0.15, 1.14, 0.1], size: [0.2, 0.46, 0.14], shade: 1.0, uvSeed: 1423 },
        { pos: [0.15, 1.14, 0.1], size: [0.2, 0.46, 0.14], shade: 1.0, uvSeed: 1424 },
        { pos: [0, 1.14, -0.09], size: [0.52, 0.48, 0.14], shade: 0.96, uvSeed: 1425 },
        // 腰帯
        { pos: [0, 0.92, 0], size: [0.58, 0.12, 0.34], shade: 0.98, uvSeed: 1426 },
      ];
      const collarBlocks: BlockSpec[] = [
        // 白衿・胸家紋・白足袋先
        { pos: [0, 1.24, 0.09], size: [0.16, 0.34, 0.12], shade: 1.02, uvSeed: 1430 },
        { pos: [-0.15, 1.22, 0.18], size: [0.07, 0.07, 0.02], shade: 1.06, uvSeed: 1431 },
        { pos: [0.15, 1.22, 0.18], size: [0.07, 0.07, 0.02], shade: 1.06, uvSeed: 1432 },
        { pos: [-0.16, 0.06, 0.11], size: [0.13, 0.06, 0.16], shade: 1.02, uvSeed: 1433 },
        { pos: [0.16, 0.06, 0.11], size: [0.13, 0.06, 0.16], shade: 1.02, uvSeed: 1434 },
      ];
      const skinBlocks: BlockSpec[] = [
        // 首・貫禄ある顔・左右の手
        { pos: [0, 1.46, 0.01], size: [0.16, 0.1, 0.16], shade: 0.96, uvSeed: 1440 },
        { pos: [0, 1.6, 0.02], size: [0.25, 0.25, 0.25], shade: 1.0, uvSeed: 1441 },
        { pos: [0, 1.58, 0.15], size: [0.05, 0.08, 0.04], shade: 1.02, uvSeed: 1442 },
        { pos: [-0.33, 0.9, 0.1], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 1443 },
        // 右手は前に差し出して扇子を持つ
        { pos: [0.28, 1.06, 0.2], size: [0.1, 0.1, 0.1], shade: 1.0, uvSeed: 1444 },
      ];
      const hairBlocks: BlockSpec[] = [
        // 黒髪＋格式ある侍烏帽子（さむらいえぼし）
        { pos: [-0.13, 1.64, 0], size: [0.05, 0.18, 0.24], shade: 1.0, uvSeed: 1450 },
        { pos: [0.13, 1.64, 0], size: [0.05, 0.18, 0.24], shade: 1.0, uvSeed: 1451 },
        { pos: [0, 1.63, -0.1], size: [0.26, 0.22, 0.08], shade: 0.96, uvSeed: 1452 },
        { pos: [0, 1.74, 0.01], size: [0.23, 0.1, 0.25], shade: 0.98, uvSeed: 1453 },
        // 烏帽子の折れ立ち冠部
        { pos: [0, 1.84, -0.02], size: [0.16, 0.16, 0.18], rot: [-0.15, 0, 0], shade: 1.02, uvSeed: 1454 },
      ];
      const katanaBlocks: BlockSpec[] = [
        // 豪華拵えの大小
        { pos: [-0.28, 0.92, 0.02], size: [0.06, 0.06, 0.92], rot: [0.35, 0.12, 0], shade: 0.98, uvSeed: 1460 },
        { pos: [-0.26, 0.94, 0.06], size: [0.05, 0.05, 0.56], rot: [0.25, 0.16, 0], shade: 1.02, uvSeed: 1461 },
      ];
      const fanBlocks: BlockSpec[] = [
        // 金扇（閉〜半開扇子）＋金の鍔・烏帽子紐飾り
        { pos: [0.26, 1.16, 0.28], size: [0.18, 0.24, 0.03], rot: [0.25, -0.25, -0.25], shade: 1.06, uvSeed: 1470 },
        { pos: [-0.24, 1.06, 0.36], size: [0.1, 0.1, 0.03], rot: [0.35, 0.12, 0], shade: 1.08, uvSeed: 1471 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        hakama: buildMergedBlocks(hakamaBlocks, 1.3),
        kamishimo: buildMergedBlocks(kamishimoBlocks, 1.35),
        collar: buildMergedBlocks(collarBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.5),
        katana: buildMergedBlocks(katanaBlocks, 1.6),
        fan: buildMergedBlocks(fanBlocks, 1.6),
      };
    },

    princess: () => {
      // === 21. お姫様 (約1.62m・+Z向き・打掛振袖＆金襴帯＆島田髷) ===
      const shoesBlocks: BlockSpec[] = [
        // ぽっくり下駄（漆塗り高下駄）
        { pos: [-0.11, 0.05, 0.04], size: [0.13, 0.1, 0.22], shade: 0.98, uvSeed: 1501 },
        { pos: [0.11, 0.05, 0.04], size: [0.13, 0.1, 0.22], shade: 0.98, uvSeed: 1502 },
      ];
      const kimonoMainBlocks: BlockSpec[] = [
        // すらりとした裾広がりの打掛・振袖スカート
        { pos: [0, 0.34, -0.02], size: [0.56, 0.52, 0.4], shade: 0.94, uvSeed: 1510 },
        { pos: [0, 0.68, 0], size: [0.46, 0.42, 0.32], shade: 0.98, uvSeed: 1511 },
        // 上半身の小袖・打掛
        { pos: [0, 1.12, 0], size: [0.4, 0.46, 0.24], shade: 1.0, uvSeed: 1512 },
        // 長く垂れる振袖（左右）
        { pos: [-0.28, 0.94, 0.03], size: [0.16, 0.68, 0.24], rot: [0, 0, -0.08], shade: 0.97, uvSeed: 1513 },
        { pos: [0.28, 0.94, 0.03], size: [0.16, 0.68, 0.24], rot: [0, 0, 0.08], shade: 0.97, uvSeed: 1514 },
        // 髪飾りの赤花簪アクセント
        { pos: [-0.16, 1.56, 0.06], size: [0.06, 0.06, 0.06], shade: 1.06, uvSeed: 1515 },
      ];
      const kimonoInnerBlocks: BlockSpec[] = [
        // 白い重衿・前合わせの下着裾・白足袋
        { pos: [0, 1.28, 0.1], size: [0.14, 0.2, 0.08], shade: 1.02, uvSeed: 1520 },
        { pos: [0, 0.46, 0.15], size: [0.16, 0.68, 0.08], shade: 1.0, uvSeed: 1521 },
        { pos: [-0.11, 0.12, 0.06], size: [0.1, 0.07, 0.16], shade: 1.02, uvSeed: 1522 },
        { pos: [0.11, 0.12, 0.06], size: [0.1, 0.07, 0.16], shade: 1.02, uvSeed: 1523 },
      ];
      const obiGoldBlocks: BlockSpec[] = [
        // 金襴の丸帯＆背面の立て矢帯結び
        { pos: [0, 0.93, 0], size: [0.44, 0.2, 0.28], shade: 1.02, uvSeed: 1530 },
        { pos: [0, 0.95, -0.18], size: [0.34, 0.28, 0.14], shade: 1.04, uvSeed: 1531 },
        { pos: [-0.12, 0.88, -0.22], size: [0.14, 0.22, 0.08], rot: [0, 0, 0.22], shade: 1.0, uvSeed: 1532 },
        { pos: [0.12, 0.88, -0.22], size: [0.14, 0.22, 0.08], rot: [0, 0, -0.22], shade: 1.0, uvSeed: 1533 },
        // 金の笄（こうがい）・花簪棒＆前持ちの小扇
        { pos: [0, 1.56, -0.02], size: [0.36, 0.03, 0.03], shade: 1.08, uvSeed: 1534 },
        { pos: [0.15, 1.59, 0.07], size: [0.05, 0.05, 0.05], shade: 1.08, uvSeed: 1535 },
        { pos: [0.04, 1.03, 0.23], size: [0.16, 0.18, 0.03], rot: [0.3, 0.15, 0.2], shade: 1.05, uvSeed: 1536 },
      ];
      const skinBlocks: BlockSpec[] = [
        // 細めの首・上品な顔・胸前で合わせた両手
        { pos: [0, 1.37, 0.01], size: [0.12, 0.1, 0.12], shade: 0.98, uvSeed: 1540 },
        { pos: [0, 1.49, 0.02], size: [0.21, 0.22, 0.21], shade: 1.01, uvSeed: 1541 },
        { pos: [0, 1.48, 0.13], size: [0.04, 0.06, 0.03], shade: 1.02, uvSeed: 1542 },
        { pos: [-0.08, 0.96, 0.18], size: [0.09, 0.09, 0.09], shade: 1.0, uvSeed: 1543 },
        { pos: [0.08, 0.96, 0.18], size: [0.09, 0.09, 0.09], shade: 1.0, uvSeed: 1544 },
      ];
      const hairBlocks: BlockSpec[] = [
        // 高島田髷（鬘＋横鬢＋後ろ髱＋頭頂髷）
        { pos: [0, 1.52, -0.01], size: [0.24, 0.2, 0.23], shade: 0.98, uvSeed: 1550 },
        // 左右に張った鬢（びん）
        { pos: [-0.14, 1.5, 0.01], size: [0.09, 0.16, 0.18], shade: 1.0, uvSeed: 1551 },
        { pos: [0.14, 1.5, 0.01], size: [0.09, 0.16, 0.18], shade: 1.0, uvSeed: 1552 },
        // 後ろの髱（たぼ）
        { pos: [0, 1.44, -0.14], size: [0.18, 0.16, 0.12], shade: 0.96, uvSeed: 1553 },
        // 頭頂の高島田髷
        { pos: [0, 1.64, -0.03], size: [0.13, 0.11, 0.18], shade: 1.04, uvSeed: 1554 },
      ];
      return {
        shoes: buildMergedBlocks(shoesBlocks, 1.5),
        kimonoMain: buildMergedBlocks(kimonoMainBlocks, 1.3),
        kimonoInner: buildMergedBlocks(kimonoInnerBlocks, 1.4),
        obiGold: buildMergedBlocks(obiGoldBlocks, 1.4),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
      };
    },

    horse: () => {
      // === 22. 馬 (約1.68m高 × 2.1m前後長・+Z向き・江戸和鞍と障泥付き) ===
      const coatBlocks: BlockSpec[] = [
        // 胴体（胸〜腹〜臀部）
        { pos: [0, 1.04, 0], size: [0.54, 0.52, 1.34], shade: 0.98, uvSeed: 1601 },
        { pos: [0, 1.08, 0.56], size: [0.52, 0.54, 0.34], shade: 1.01, uvSeed: 1602 },
        { pos: [0, 1.06, -0.58], size: [0.52, 0.5, 0.34], shade: 0.96, uvSeed: 1603 },
        // 首（前傾立ち上がり）
        { pos: [0, 1.38, 0.66], size: [0.3, 0.52, 0.32], rot: [0.42, 0, 0], shade: 1.0, uvSeed: 1604 },
        { pos: [0, 1.56, 0.78], size: [0.26, 0.34, 0.28], rot: [0.32, 0, 0], shade: 1.02, uvSeed: 1605 },
        // 頭部・鼻筋・下顎・耳
        { pos: [0, 1.66, 0.96], size: [0.24, 0.26, 0.34], rot: [0.38, 0, 0], shade: 1.03, uvSeed: 1606 },
        { pos: [0, 1.56, 1.15], size: [0.18, 0.18, 0.28], rot: [0.52, 0, 0], shade: 0.98, uvSeed: 1607 },
        { pos: [-0.08, 1.84, 0.85], size: [0.06, 0.15, 0.08], rot: [0.1, 0, 0.08], shade: 1.02, uvSeed: 1608 },
        { pos: [0.08, 1.84, 0.85], size: [0.06, 0.15, 0.08], rot: [0.1, 0, -0.08], shade: 1.02, uvSeed: 1609 },
        // 四肢（前脚・後脚の上腕/大腿＋脛）
        { pos: [-0.18, 0.68, 0.48], size: [0.16, 0.36, 0.18], shade: 0.96, uvSeed: 1610 },
        { pos: [0.18, 0.68, 0.48], size: [0.16, 0.36, 0.18], shade: 0.96, uvSeed: 1611 },
        { pos: [-0.18, 0.32, 0.5], size: [0.12, 0.44, 0.13], shade: 0.92, uvSeed: 1612 },
        { pos: [0.18, 0.32, 0.5], size: [0.12, 0.44, 0.13], shade: 0.92, uvSeed: 1613 },
        { pos: [-0.19, 0.7, -0.48], size: [0.19, 0.4, 0.24], shade: 0.95, uvSeed: 1614 },
        { pos: [0.19, 0.7, -0.48], size: [0.19, 0.4, 0.24], shade: 0.95, uvSeed: 1615 },
        { pos: [-0.19, 0.32, -0.52], size: [0.12, 0.44, 0.14], shade: 0.9, uvSeed: 1616 },
        { pos: [0.19, 0.32, -0.52], size: [0.12, 0.44, 0.14], shade: 0.9, uvSeed: 1617 },
      ];
      const maneTailBlocks: BlockSpec[] = [
        // たてがみ（首筋〜前髪）
        { pos: [0, 1.48, 0.56], size: [0.1, 0.46, 0.14], rot: [0.42, 0, 0], shade: 1.0, uvSeed: 1620 },
        { pos: [0, 1.72, 0.74], size: [0.1, 0.22, 0.14], rot: [0.3, 0, 0], shade: 1.02, uvSeed: 1621 },
        { pos: [0, 1.78, 0.93], size: [0.12, 0.1, 0.14], rot: [0.4, 0, 0], shade: 1.02, uvSeed: 1622 },
        // 尻尾（尾根〜垂れ尾）
        { pos: [0, 1.18, -0.78], size: [0.12, 0.2, 0.18], rot: [0.55, 0, 0], shade: 0.98, uvSeed: 1623 },
        { pos: [0, 0.86, -0.92], size: [0.14, 0.54, 0.15], rot: [0.15, 0, 0], shade: 0.96, uvSeed: 1624 },
        { pos: [0, 0.48, -0.96], size: [0.12, 0.32, 0.14], rot: [0.06, 0, 0], shade: 0.94, uvSeed: 1625 },
      ];
      const hoovesBlocks: BlockSpec[] = [
        // 四蹄（ひづめ）＋目元
        { pos: [-0.18, 0.06, 0.51], size: [0.14, 0.12, 0.16], shade: 0.95, uvSeed: 1630 },
        { pos: [0.18, 0.06, 0.51], size: [0.14, 0.12, 0.16], shade: 0.95, uvSeed: 1631 },
        { pos: [-0.19, 0.06, -0.52], size: [0.14, 0.12, 0.16], shade: 0.95, uvSeed: 1632 },
        { pos: [0.19, 0.06, -0.52], size: [0.14, 0.12, 0.16], shade: 0.95, uvSeed: 1633 },
        { pos: [-0.12, 1.7, 0.98], size: [0.04, 0.05, 0.06], shade: 1.0, uvSeed: 1634 },
        { pos: [0.12, 1.7, 0.98], size: [0.04, 0.05, 0.06], shade: 1.0, uvSeed: 1635 },
      ];
      const saddleClothBlocks: BlockSpec[] = [
        // 障泥（あおり・鞍下の朱色の飾り敷布）
        { pos: [0, 1.24, 0.04], size: [0.6, 0.18, 0.68], shade: 1.02, uvSeed: 1640 },
        { pos: [-0.29, 0.98, 0.04], size: [0.06, 0.38, 0.64], shade: 0.98, uvSeed: 1641 },
        { pos: [0.29, 0.98, 0.04], size: [0.06, 0.38, 0.64], shade: 0.98, uvSeed: 1642 },
      ];
      const saddleWoodBlocks: BlockSpec[] = [
        // 和鞍（前輪・後輪・居木）＋頭絡（面繋）・手綱
        { pos: [0, 1.33, 0.04], size: [0.46, 0.08, 0.44], shade: 1.0, uvSeed: 1650 },
        { pos: [0, 1.41, 0.23], size: [0.48, 0.14, 0.08], rot: [-0.2, 0, 0], shade: 1.04, uvSeed: 1651 },
        { pos: [0, 1.42, -0.15], size: [0.48, 0.16, 0.08], rot: [0.22, 0, 0], shade: 1.04, uvSeed: 1652 },
        // 面繋（頭絡ベルト）
        { pos: [0, 1.56, 1.12], size: [0.22, 0.05, 0.08], rot: [0.52, 0, 0], shade: 0.96, uvSeed: 1653 },
        { pos: [0, 1.69, 0.9], size: [0.27, 0.05, 0.08], rot: [0.38, 0, 0], shade: 0.96, uvSeed: 1654 },
      ];
      const tackGoldBlocks: BlockSpec[] = [
        // 鐙（あぶみ）・腹帯金物・胸懸（むながい）装飾
        { pos: [-0.32, 0.84, 0.1], size: [0.05, 0.28, 0.06], shade: 1.04, uvSeed: 1660 },
        { pos: [0.32, 0.84, 0.1], size: [0.05, 0.28, 0.06], shade: 1.04, uvSeed: 1661 },
        { pos: [-0.32, 0.72, 0.12], size: [0.08, 0.08, 0.14], shade: 1.06, uvSeed: 1662 },
        { pos: [0.32, 0.72, 0.12], size: [0.08, 0.08, 0.14], shade: 1.06, uvSeed: 1663 },
        // 胸懸の金飾り帯
        { pos: [0, 1.18, 0.68], size: [0.46, 0.07, 0.14], rot: [0.25, 0, 0], shade: 1.05, uvSeed: 1664 },
        // 鼻先の轡（くつわ）環
        { pos: [-0.11, 1.51, 1.15], size: [0.05, 0.07, 0.07], shade: 1.08, uvSeed: 1665 },
        { pos: [0.11, 1.51, 1.15], size: [0.05, 0.07, 0.07], shade: 1.08, uvSeed: 1666 },
      ];

      return {
        coat: buildMergedBlocks(coatBlocks, 1.4),
        maneTail: buildMergedBlocks(maneTailBlocks, 1.5),
        hooves: buildMergedBlocks(hoovesBlocks, 1.6),
        saddleCloth: buildMergedBlocks(saddleClothBlocks, 1.4),
        saddleWood: buildMergedBlocks(saddleWoodBlocks, 1.5),
        tackGold: buildMergedBlocks(tackGoldBlocks, 1.6),
      };
    },

    ninja: () => {
      // === 23. 忍者 (約1.73m・+Z向き・忍び装束・頭巾覆面・背中忍者刀) ===
      const sandalsBlocks: BlockSpec[] = [
        // 足袋草鞋
        { pos: [-0.14, 0.025, 0.04], size: [0.13, 0.05, 0.24], shade: 0.95, uvSeed: 1701 },
        { pos: [0.14, 0.025, 0.04], size: [0.13, 0.05, 0.24], shade: 0.95, uvSeed: 1702 },
        // 脚絆（脛の巻き布）
        { pos: [-0.14, 0.21, 0], size: [0.14, 0.32, 0.15], shade: 0.97, uvSeed: 1703 },
        { pos: [0.14, 0.21, 0], size: [0.14, 0.32, 0.15], shade: 0.97, uvSeed: 1704 },
      ];
      const suitBlocks: BlockSpec[] = [
        // 細身の忍び袴・股引
        { pos: [-0.14, 0.62, 0], size: [0.22, 0.56, 0.24], shade: 0.96, uvSeed: 1710 },
        { pos: [0.14, 0.62, 0], size: [0.22, 0.56, 0.24], shade: 0.98, uvSeed: 1711 },
        { pos: [0, 0.82, 0], size: [0.46, 0.26, 0.25], shade: 1.0, uvSeed: 1712 },
        // 忍び装束（胴体）
        { pos: [0, 1.15, 0.01], size: [0.44, 0.48, 0.24], shade: 0.99, uvSeed: 1713 },
        // 袖・腕（構え気味）
        { pos: [-0.29, 1.15, 0.03], size: [0.14, 0.42, 0.16], rot: [0.08, 0, -0.06], shade: 0.97, uvSeed: 1714 },
        { pos: [0.29, 1.15, 0.03], size: [0.14, 0.42, 0.16], rot: [0.08, 0, 0.06], shade: 0.97, uvSeed: 1715 },
        // 首周りの頭巾垂れ
        { pos: [0, 1.43, 0], size: [0.24, 0.12, 0.22], shade: 0.95, uvSeed: 1716 },
      ];
      const hoodMaskBlocks: BlockSpec[] = [
        // 頭頂・後頭部・側面の忍者頭巾（目元スリットを残す）
        { pos: [0, 1.66, -0.01], size: [0.26, 0.14, 0.27], shade: 1.02, uvSeed: 1720 },
        { pos: [0, 1.56, -0.07], size: [0.26, 0.2, 0.14], shade: 0.97, uvSeed: 1721 },
        { pos: [-0.12, 1.57, 0.03], size: [0.05, 0.2, 0.2], shade: 0.99, uvSeed: 1722 },
        { pos: [0.12, 1.57, 0.03], size: [0.05, 0.2, 0.2], shade: 0.99, uvSeed: 1723 },
        // 鼻下〜顎を覆う覆面
        { pos: [0, 1.5, 0.08], size: [0.24, 0.14, 0.12], shade: 0.96, uvSeed: 1724 },
      ];
      const armorBeltBlocks: BlockSpec[] = [
        // 鎖帷子風の胸当て・腰帯
        { pos: [0, 1.16, 0.13], size: [0.28, 0.34, 0.04], shade: 1.0, uvSeed: 1730 },
        { pos: [0, 0.94, 0.01], size: [0.48, 0.1, 0.28], shade: 0.94, uvSeed: 1731 },
        // 籠手（前腕プロテクター）
        { pos: [-0.3, 0.99, 0.06], size: [0.15, 0.16, 0.17], shade: 1.02, uvSeed: 1732 },
        { pos: [0.3, 0.99, 0.06], size: [0.15, 0.16, 0.17], shade: 1.02, uvSeed: 1733 },
        // 額当て（鉢巻＋鉄板）
        { pos: [0, 1.64, 0.135], size: [0.2, 0.055, 0.03], shade: 1.08, uvSeed: 1734 },
        { pos: [0, 1.64, 0.01], size: [0.275, 0.045, 0.275], shade: 0.96, uvSeed: 1735 },
        // 腰の苦無・手裏剣ポーチ
        { pos: [0.24, 0.91, 0.08], size: [0.08, 0.14, 0.1], shade: 1.0, uvSeed: 1736 },
        { pos: [-0.23, 0.91, 0.08], size: [0.07, 0.12, 0.09], shade: 1.0, uvSeed: 1737 },
      ];
      const skinBlocks: BlockSpec[] = [
        // 目元スリットの顔・指先
        { pos: [0, 1.58, 0.02], size: [0.22, 0.22, 0.22], shade: 1.0, uvSeed: 1740 },
        { pos: [-0.3, 0.88, 0.07], size: [0.09, 0.1, 0.1], shade: 0.98, uvSeed: 1741 },
        { pos: [0.3, 0.88, 0.07], size: [0.09, 0.1, 0.1], shade: 0.98, uvSeed: 1742 },
      ];
      const ninjatoBlocks: BlockSpec[] = [
        // 背中の直刀（忍者刀鞘＋柄＋角鍔）
        { pos: [0.02, 1.18, -0.15], size: [0.055, 0.96, 0.055], rot: [0.08, 0, -0.58], shade: 0.96, uvSeed: 1750 },
        { pos: [0.28, 1.58, -0.18], size: [0.045, 0.26, 0.045], rot: [0.08, 0, -0.58], shade: 1.02, uvSeed: 1751 },
        { pos: [0.21, 1.46, -0.17], size: [0.11, 0.03, 0.11], rot: [0.08, 0, -0.58], shade: 1.08, uvSeed: 1752 },
      ];

      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        suit: buildMergedBlocks(suitBlocks, 1.35),
        hoodMask: buildMergedBlocks(hoodMaskBlocks, 1.4),
        armorBelt: buildMergedBlocks(armorBeltBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        ninjato: buildMergedBlocks(ninjatoBlocks, 1.6),
      };
    },

    kago: () => {
      // === 24. 駕籠 (殿様を乗せる大名駕籠・約1.58m高 × 幅1.08m × 担ぎ棒全長3.4m・+Z向き) ===
      const skidsBlocks: BlockSpec[] = [
        // 接地用の台座桟木（左右ソリ＋前後横桟）
        { pos: [-0.4, 0.04, 0], size: [0.1, 0.08, 1.16], shade: 0.95, uvSeed: 1801 },
        { pos: [0.4, 0.04, 0], size: [0.1, 0.08, 1.16], shade: 0.95, uvSeed: 1802 },
        { pos: [0, 0.06, 0.46], size: [0.92, 0.06, 0.08], shade: 0.98, uvSeed: 1803 },
        { pos: [0, 0.06, -0.46], size: [0.92, 0.06, 0.08], shade: 0.98, uvSeed: 1804 },
      ];
      const lacquerBodyBlocks: BlockSpec[] = [
        // 黒漆塗りの床盤
        { pos: [0, 0.12, 0], size: [0.96, 0.08, 1.14], shade: 0.98, uvSeed: 1810 },
        // 四隅の立柱
        { pos: [-0.43, 0.72, 0.51], size: [0.08, 1.16, 0.08], shade: 1.0, uvSeed: 1811 },
        { pos: [0.43, 0.72, 0.51], size: [0.08, 1.16, 0.08], shade: 1.0, uvSeed: 1812 },
        { pos: [-0.43, 0.72, -0.51], size: [0.08, 1.16, 0.08], shade: 0.98, uvSeed: 1813 },
        { pos: [0.43, 0.72, -0.51], size: [0.08, 1.16, 0.08], shade: 0.98, uvSeed: 1814 },
        // 背面壁（-Z）
        { pos: [0, 0.72, -0.51], size: [0.82, 1.12, 0.06], shade: 0.96, uvSeed: 1815 },
        // 前面下部腰板＆上部幕板（+Z）
        { pos: [0, 0.41, 0.51], size: [0.82, 0.52, 0.06], shade: 0.98, uvSeed: 1816 },
        { pos: [0, 1.19, 0.51], size: [0.82, 0.16, 0.06], shade: 1.0, uvSeed: 1817 },
        // 左右側面の腰板＆上部軒桁
        { pos: [-0.43, 0.41, 0], size: [0.06, 0.52, 0.96], shade: 0.98, uvSeed: 1818 },
        { pos: [0.43, 0.41, 0], size: [0.06, 0.52, 0.96], shade: 0.98, uvSeed: 1819 },
        { pos: [-0.43, 1.21, 0], size: [0.08, 0.12, 1.04], shade: 1.0, uvSeed: 1820 },
        { pos: [0.43, 1.21, 0], size: [0.08, 0.12, 1.04], shade: 1.0, uvSeed: 1821 },
        // 左右引き戸・後方側板
        { pos: [-0.43, 0.92, -0.22], size: [0.05, 0.52, 0.44], shade: 0.95, uvSeed: 1822 },
        { pos: [0.43, 0.92, -0.22], size: [0.05, 0.52, 0.44], shade: 0.95, uvSeed: 1823 },
        // 反り屋根（3段の蒲鉾・切妻風黒漆屋根）
        { pos: [0, 1.32, 0], size: [1.08, 0.07, 1.24], shade: 1.02, uvSeed: 1824 },
        { pos: [0, 1.39, 0], size: [0.86, 0.08, 1.2], shade: 1.04, uvSeed: 1825 },
        { pos: [0, 1.45, 0], size: [0.52, 0.07, 1.16], shade: 1.06, uvSeed: 1826 },
        // 上部貫通の長い担ぎ棒（轅 ながえ：全長3.40m）
        { pos: [0, 1.51, 0], size: [0.11, 0.11, 3.4], shade: 1.02, uvSeed: 1827 },
        // 前後の肩当てストッパー
        { pos: [0, 1.5, 1.54], size: [0.16, 0.06, 0.06], shade: 1.0, uvSeed: 1828 },
        { pos: [0, 1.5, -1.54], size: [0.16, 0.06, 0.06], shade: 1.0, uvSeed: 1829 },
      ];
      const bambooBlindBlocks: BlockSpec[] = [
        // 左右窓の竹御簾（すだれ・半開き）
        { pos: [-0.425, 1.01, 0.22], size: [0.04, 0.28, 0.46], shade: 1.0, uvSeed: 1830 },
        { pos: [0.425, 1.01, 0.22], size: [0.04, 0.28, 0.46], shade: 1.0, uvSeed: 1831 },
        // 正面小窓の竹御簾
        { pos: [0, 0.92, 0.505], size: [0.76, 0.42, 0.04], shade: 0.98, uvSeed: 1832 },
        // 巻き上げた御簾ロール
        { pos: [-0.44, 1.13, 0.22], size: [0.07, 0.07, 0.48], shade: 1.04, uvSeed: 1833 },
        { pos: [0.44, 1.13, 0.22], size: [0.07, 0.07, 0.48], shade: 1.04, uvSeed: 1834 },
      ];
      const crimsonTrimBlocks: BlockSpec[] = [
        // 駕籠内部の朱色錦座布団＆背当て
        { pos: [0, 0.21, -0.06], size: [0.74, 0.1, 0.82], shade: 1.02, uvSeed: 1840 },
        { pos: [0, 0.44, -0.42], size: [0.66, 0.38, 0.1], shade: 0.98, uvSeed: 1841 },
        // 御簾の飾り房・朱紐（左右）
        { pos: [-0.46, 1.13, 0.06], size: [0.03, 0.09, 0.04], shade: 1.05, uvSeed: 1842 },
        { pos: [-0.46, 1.13, 0.38], size: [0.03, 0.09, 0.04], shade: 1.05, uvSeed: 1843 },
        { pos: [0.46, 1.13, 0.06], size: [0.03, 0.09, 0.04], shade: 1.05, uvSeed: 1844 },
        { pos: [0.46, 1.13, 0.38], size: [0.03, 0.09, 0.04], shade: 1.05, uvSeed: 1845 },
      ];
      const goldTrimBlocks: BlockSpec[] = [
        // 担ぎ棒先端の金金具
        { pos: [0, 1.51, 1.71], size: [0.13, 0.13, 0.1], shade: 1.08, uvSeed: 1850 },
        { pos: [0, 1.51, -1.71], size: [0.13, 0.13, 0.1], shade: 1.08, uvSeed: 1851 },
        // 屋根棟の担ぎ棒留め金金具
        { pos: [0, 1.49, 0.42], size: [0.22, 0.15, 0.08], shade: 1.06, uvSeed: 1852 },
        { pos: [0, 1.49, 0], size: [0.22, 0.15, 0.08], shade: 1.06, uvSeed: 1853 },
        { pos: [0, 1.49, -0.42], size: [0.22, 0.15, 0.08], shade: 1.06, uvSeed: 1854 },
        // 四隅の軒隅金具
        { pos: [-0.51, 1.33, 0.59], size: [0.09, 0.09, 0.09], shade: 1.05, uvSeed: 1855 },
        { pos: [0.51, 1.33, 0.59], size: [0.09, 0.09, 0.09], shade: 1.05, uvSeed: 1856 },
        { pos: [-0.51, 1.33, -0.59], size: [0.09, 0.09, 0.09], shade: 1.05, uvSeed: 1857 },
        { pos: [0.51, 1.33, -0.59], size: [0.09, 0.09, 0.09], shade: 1.05, uvSeed: 1858 },
        // 側面・正面・背面の金家紋飾り
        { pos: [-0.465, 0.43, 0], size: [0.02, 0.18, 0.18], shade: 1.08, uvSeed: 1859 },
        { pos: [0.465, 0.43, 0], size: [0.02, 0.18, 0.18], shade: 1.08, uvSeed: 1860 },
        { pos: [0, 0.43, 0.545], size: [0.18, 0.18, 0.02], shade: 1.08, uvSeed: 1861 },
        { pos: [0, 0.72, -0.545], size: [0.22, 0.22, 0.02], shade: 1.08, uvSeed: 1862 },
      ];

      return {
        skids: buildMergedBlocks(skidsBlocks, 1.25),
        lacquerBody: buildMergedBlocks(lacquerBodyBlocks, 1.15),
        bambooBlind: buildMergedBlocks(bambooBlindBlocks, 1.4),
        crimsonTrim: buildMergedBlocks(crimsonTrimBlocks, 1.35),
        goldTrim: buildMergedBlocks(goldTrimBlocks, 1.5),
      };
    },

    hinomiYagura: () => {
      // === 25. 火の見櫓 (約6.46m高・幅1.84m基壇・見張り台4.66m・半鐘・本瓦屋根) ===
      const stoneBaseBlocks: BlockSpec[] = [
        // 切石基壇＋四隅礎石
        { pos: [0, 0.16, 0], size: [1.84, 0.32, 1.84], shade: 0.94, uvSeed: 1901 },
        { pos: [-0.7, 0.37, 0.7], size: [0.32, 0.14, 0.32], shade: 1.0, uvSeed: 1902 },
        { pos: [0.7, 0.37, 0.7], size: [0.32, 0.14, 0.32], shade: 1.0, uvSeed: 1903 },
        { pos: [-0.7, 0.37, -0.7], size: [0.32, 0.14, 0.32], shade: 0.98, uvSeed: 1904 },
        { pos: [0.7, 0.37, -0.7], size: [0.32, 0.14, 0.32], shade: 0.98, uvSeed: 1905 },
      ];

      const timberFrameBlocks: BlockSpec[] = [
        // 四隅の傾き主柱（親柱）
        { pos: [-0.59, 3.06, 0.59], size: [0.14, 5.36, 0.14], rot: [-0.033, 0, -0.033], shade: 0.96, uvSeed: 1910 },
        { pos: [0.59, 3.06, 0.59], size: [0.14, 5.36, 0.14], rot: [-0.033, 0, 0.033], shade: 0.96, uvSeed: 1911 },
        { pos: [-0.59, 3.06, -0.59], size: [0.14, 5.36, 0.14], rot: [0.033, 0, -0.033], shade: 0.94, uvSeed: 1912 },
        { pos: [0.59, 3.06, -0.59], size: [0.14, 5.36, 0.14], rot: [0.033, 0, 0.033], shade: 0.94, uvSeed: 1913 },
        // 各段の水平貫（1.45m, 2.55m, 3.65m）
        { pos: [0, 1.45, 0.64], size: [1.34, 0.09, 0.09], shade: 0.98, uvSeed: 1914 },
        { pos: [0, 1.45, -0.64], size: [1.34, 0.09, 0.09], shade: 0.98, uvSeed: 1915 },
        { pos: [-0.64, 1.45, 0], size: [0.09, 0.09, 1.34], shade: 0.96, uvSeed: 1916 },
        { pos: [0.64, 1.45, 0], size: [0.09, 0.09, 1.34], shade: 0.96, uvSeed: 1917 },
        { pos: [0, 2.55, 0.6], size: [1.26, 0.09, 0.09], shade: 0.98, uvSeed: 1918 },
        { pos: [0, 2.55, -0.6], size: [1.26, 0.09, 0.09], shade: 0.98, uvSeed: 1919 },
        { pos: [-0.6, 2.55, 0], size: [0.09, 0.09, 1.26], shade: 0.96, uvSeed: 1920 },
        { pos: [0.6, 2.55, 0], size: [0.09, 0.09, 1.26], shade: 0.96, uvSeed: 1921 },
        { pos: [0, 3.65, 0.56], size: [1.18, 0.09, 0.09], shade: 0.98, uvSeed: 1922 },
        { pos: [0, 3.65, -0.56], size: [1.18, 0.09, 0.09], shade: 0.98, uvSeed: 1923 },
        { pos: [-0.56, 3.65, 0], size: [0.09, 0.09, 1.18], shade: 0.96, uvSeed: 1924 },
        { pos: [0.56, 3.65, 0], size: [0.09, 0.09, 1.18], shade: 0.96, uvSeed: 1925 },
        // 筋交い（背面・左右面）
        ...[
          { y: 0.92, z: 0.65, w: 1.48 },
          { y: 2.0, z: 0.62, w: 1.4 },
          { y: 3.1, z: 0.58, w: 1.32 },
        ].flatMap((t, idx) => [
          { pos: [0, t.y, -t.z] as [number, number, number], size: [t.w, 0.06, 0.06] as [number, number, number], rot: [0, 0, 0.68] as [number, number, number], shade: 0.93, uvSeed: 1930 + idx * 6 },
          { pos: [0, t.y, -t.z] as [number, number, number], size: [t.w, 0.06, 0.06] as [number, number, number], rot: [0, 0, -0.68] as [number, number, number], shade: 0.93, uvSeed: 1931 + idx * 6 },
          { pos: [-t.z, t.y, 0] as [number, number, number], size: [0.06, 0.06, t.w] as [number, number, number], rot: [0.68, 0, 0] as [number, number, number], shade: 0.93, uvSeed: 1932 + idx * 6 },
          { pos: [-t.z, t.y, 0] as [number, number, number], size: [0.06, 0.06, t.w] as [number, number, number], rot: [-0.68, 0, 0] as [number, number, number], shade: 0.93, uvSeed: 1933 + idx * 6 },
          { pos: [t.z, t.y, 0] as [number, number, number], size: [0.06, 0.06, t.w] as [number, number, number], rot: [0.68, 0, 0] as [number, number, number], shade: 0.93, uvSeed: 1934 + idx * 6 },
          { pos: [t.z, t.y, 0] as [number, number, number], size: [0.06, 0.06, t.w] as [number, number, number], rot: [-0.68, 0, 0] as [number, number, number], shade: 0.93, uvSeed: 1935 + idx * 6 },
        ]),
        // 見張り台床桁・軒桁・半鐘吊り梁
        { pos: [0, 4.55, 0.54], size: [1.48, 0.12, 0.12], shade: 1.0, uvSeed: 1950 },
        { pos: [0, 4.55, -0.54], size: [1.48, 0.12, 0.12], shade: 1.0, uvSeed: 1951 },
        { pos: [-0.54, 4.55, 0], size: [0.12, 0.12, 1.48], shade: 1.0, uvSeed: 1952 },
        { pos: [0.54, 4.55, 0], size: [0.12, 0.12, 1.48], shade: 1.0, uvSeed: 1953 },
        { pos: [0, 5.72, 0.5], size: [1.18, 0.12, 0.12], shade: 1.0, uvSeed: 1954 },
        { pos: [0, 5.72, -0.5], size: [1.18, 0.12, 0.12], shade: 1.0, uvSeed: 1955 },
        { pos: [-0.5, 5.72, 0], size: [0.12, 0.12, 1.18], shade: 1.0, uvSeed: 1956 },
        { pos: [0.5, 5.72, 0], size: [0.12, 0.12, 1.18], shade: 1.0, uvSeed: 1957 },
        { pos: [0, 5.68, 0], size: [1.06, 0.12, 0.12], shade: 1.0, uvSeed: 1958 },
        // 見張り台の手摺（高欄・正面梯子口のみ開放）
        { pos: [-0.68, 4.92, 0.68], size: [0.09, 0.56, 0.09], shade: 1.0, uvSeed: 1960 },
        { pos: [0.68, 4.92, 0.68], size: [0.09, 0.56, 0.09], shade: 1.0, uvSeed: 1961 },
        { pos: [-0.68, 4.92, -0.68], size: [0.09, 0.56, 0.09], shade: 1.0, uvSeed: 1962 },
        { pos: [0.68, 4.92, -0.68], size: [0.09, 0.56, 0.09], shade: 1.0, uvSeed: 1963 },
        { pos: [-0.28, 4.92, 0.68], size: [0.07, 0.54, 0.07], shade: 0.98, uvSeed: 1964 },
        { pos: [0.28, 4.92, 0.68], size: [0.07, 0.54, 0.07], shade: 0.98, uvSeed: 1965 },
        // 手摺横木（上・中）
        { pos: [0, 5.16, -0.68], size: [1.44, 0.07, 0.07], shade: 1.02, uvSeed: 1966 },
        { pos: [0, 4.9, -0.68], size: [1.4, 0.05, 0.05], shade: 0.98, uvSeed: 1967 },
        { pos: [-0.68, 5.16, 0], size: [0.07, 0.07, 1.44], shade: 1.02, uvSeed: 1968 },
        { pos: [-0.68, 4.9, 0], size: [0.05, 0.05, 1.4], shade: 0.98, uvSeed: 1969 },
        { pos: [0.68, 5.16, 0], size: [0.07, 0.07, 1.44], shade: 1.02, uvSeed: 1970 },
        { pos: [0.68, 4.9, 0], size: [0.05, 0.05, 1.4], shade: 0.98, uvSeed: 1971 },
        { pos: [-0.48, 5.16, 0.68], size: [0.48, 0.07, 0.07], shade: 1.02, uvSeed: 1972 },
        { pos: [0.48, 5.16, 0.68], size: [0.48, 0.07, 0.07], shade: 1.02, uvSeed: 1973 },
      ];

      const plankDeckBlocks: BlockSpec[] = [
        // 見張り台床板（上面 y=4.66m）
        { pos: [0, 4.62, 0], size: [1.48, 0.08, 1.48], shade: 1.0, uvSeed: 1980 },
        // 正面登り梯子（支柱＋踏桟15段）
        { pos: [-0.2, 2.48, 0.71], size: [0.06, 4.44, 0.07], rot: [-0.032, 0, 0], shade: 0.96, uvSeed: 1981 },
        { pos: [0.2, 2.48, 0.71], size: [0.06, 4.44, 0.07], rot: [-0.032, 0, 0], shade: 0.96, uvSeed: 1982 },
        ...Array.from({ length: 15 }, (_, idx) => {
          const y = 0.52 + idx * 0.28;
          const z = 0.78 - (idx / 14) * 0.14;
          return {
            pos: [0, y, z] as [number, number, number],
            size: [0.42, 0.045, 0.055] as [number, number, number],
            shade: 1.02,
            uvSeed: 1985 + idx,
          };
        }),
      ];

      const kawaraRoofBlocks: BlockSpec[] = [
        // 宝形造り本瓦葺屋根（4段）
        { pos: [0, 5.82, 0], size: [1.76, 0.12, 1.76], shade: 0.96, uvSeed: 2010 },
        { pos: [0, 5.95, 0], size: [1.36, 0.14, 1.36], shade: 1.0, uvSeed: 2011 },
        { pos: [0, 6.08, 0], size: [0.92, 0.14, 0.92], shade: 1.04, uvSeed: 2012 },
        { pos: [0, 6.2, 0], size: [0.48, 0.12, 0.48], shade: 1.06, uvSeed: 2013 },
      ];

      const bellBrassBlocks: BlockSpec[] = [
        // 半鐘（吊り金具＋鐘胴＋縁＋撞木）＆屋根上宝珠
        { pos: [0, 5.56, 0], size: [0.05, 0.22, 0.05], shade: 1.0, uvSeed: 2020 },
        { pos: [0, 5.38, 0], size: [0.24, 0.22, 0.24], shade: 1.04, uvSeed: 2021 },
        { pos: [0, 5.25, 0], size: [0.3, 0.1, 0.3], shade: 1.08, uvSeed: 2022 },
        { pos: [0.22, 5.34, 0], size: [0.06, 0.06, 0.28], shade: 1.02, uvSeed: 2023 },
        { pos: [0, 6.32, 0], size: [0.16, 0.16, 0.16], shade: 1.06, uvSeed: 2024 },
        { pos: [0, 6.42, 0], size: [0.08, 0.1, 0.08], shade: 1.08, uvSeed: 2025 },
      ];

      const lanternGlowBlocks: BlockSpec[] = [
        // 見張り台の吊り提灯
        { pos: [0.56, 5.34, 0.56], size: [0.16, 0.22, 0.16], shade: 1.0, uvSeed: 2030 },
      ];

      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 1.0),
        timberFrame: buildMergedBlocks(timberFrameBlocks, 1.0),
        plankDeck: buildMergedBlocks(plankDeckBlocks, 1.15),
        kawaraRoof: buildMergedBlocks(kawaraRoofBlocks, 1.05),
        bellBrass: buildMergedBlocks(bellBrassBlocks, 1.5),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.3),
      };
    },

    hashigo: () => {
      // === 26. 梯子 (木竹製立て掛け梯子・約2.67m高 × 幅0.56m) ===
      const tilt = 0.24;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);

      const railsBlocks: BlockSpec[] = [
        // 左右の側木（立て掛け傾斜）
        { pos: [-0.24, 1.34, 0], size: [0.07, 2.74, 0.09], rot: [-tilt, 0, 0], shade: 0.98, uvSeed: 2050 },
        { pos: [0.24, 1.34, 0], size: [0.07, 2.74, 0.09], rot: [-tilt, 0, 0], shade: 0.98, uvSeed: 2051 },
      ];

      const rungsBlocks: BlockSpec[] = [];
      const bindingsBlocks: BlockSpec[] = [
        // 下端の接地当て木
        { pos: [-0.24, 0.03, 1.34 * sinT], size: [0.09, 0.06, 0.12], shade: 0.95, uvSeed: 2060 },
        { pos: [0.24, 0.03, 1.34 * sinT], size: [0.09, 0.06, 0.12], shade: 0.95, uvSeed: 2061 },
      ];

      for (let i = 0; i < 9; i++) {
        const t = -1.08 + i * 0.27;
        const y = 1.34 + t * cosT;
        const z = -t * sinT;
        rungsBlocks.push({
          pos: [0, y, z],
          size: [0.54, 0.055, 0.055],
          shade: 1.01,
          uvSeed: 2070 + i,
        });
        bindingsBlocks.push(
          { pos: [-0.24, y, z], size: [0.09, 0.08, 0.11], shade: 0.96, uvSeed: 2090 + i * 2 },
          { pos: [0.24, y, z], size: [0.09, 0.08, 0.11], shade: 0.96, uvSeed: 2091 + i * 2 }
        );
      }

      return {
        rails: buildMergedBlocks(railsBlocks, 1.25),
        rungs: buildMergedBlocks(rungsBlocks, 1.3),
        bindings: buildMergedBlocks(bindingsBlocks, 1.5),
      };
    },

    hansho: () => {
      // === 27. 半鐘 (町内独立型の半鐘柱・約3.45m高 × 幅1.04m × 奥行1.04m) ===
      const stoneBaseBlocks: BlockSpec[] = [
        { pos: [0, 0.1, 0], size: [1.04, 0.2, 1.04], shade: 0.94, uvSeed: 2101 },
        { pos: [-0.32, 0.24, 0.32], size: [0.24, 0.1, 0.24], shade: 1.0, uvSeed: 2102 },
        { pos: [0.32, 0.24, 0.32], size: [0.24, 0.1, 0.24], shade: 1.0, uvSeed: 2103 },
        { pos: [-0.32, 0.24, -0.32], size: [0.24, 0.1, 0.24], shade: 0.98, uvSeed: 2104 },
        { pos: [0.32, 0.24, -0.32], size: [0.24, 0.1, 0.24], shade: 0.98, uvSeed: 2105 },
      ];

      const timberFrameBlocks: BlockSpec[] = [
        // 4本柱（わずかに内傾）
        { pos: [-0.28, 1.52, 0.28], size: [0.11, 2.52, 0.11], rot: [-0.025, 0, -0.025], shade: 0.96, uvSeed: 2110 },
        { pos: [0.28, 1.52, 0.28], size: [0.11, 2.52, 0.11], rot: [-0.025, 0, 0.025], shade: 0.96, uvSeed: 2111 },
        { pos: [-0.28, 1.52, -0.28], size: [0.11, 2.52, 0.11], rot: [0.025, 0, -0.025], shade: 0.94, uvSeed: 2112 },
        { pos: [0.28, 1.52, -0.28], size: [0.11, 2.52, 0.11], rot: [0.025, 0, 0.025], shade: 0.94, uvSeed: 2113 },
        // 中貫・上桁・鐘吊り梁
        { pos: [0, 1.05, 0.29], size: [0.68, 0.07, 0.07], shade: 0.98, uvSeed: 2114 },
        { pos: [0, 1.05, -0.29], size: [0.68, 0.07, 0.07], shade: 0.98, uvSeed: 2115 },
        { pos: [-0.29, 1.05, 0], size: [0.07, 0.07, 0.68], shade: 0.96, uvSeed: 2116 },
        { pos: [0.29, 1.05, 0], size: [0.07, 0.07, 0.68], shade: 0.96, uvSeed: 2117 },
        { pos: [0, 2.02, 0.26], size: [0.62, 0.07, 0.07], shade: 0.98, uvSeed: 2118 },
        { pos: [0, 2.02, -0.26], size: [0.62, 0.07, 0.07], shade: 0.98, uvSeed: 2119 },
        { pos: [0, 2.76, 0.25], size: [0.66, 0.1, 0.1], shade: 1.0, uvSeed: 2120 },
        { pos: [0, 2.76, -0.25], size: [0.66, 0.1, 0.1], shade: 1.0, uvSeed: 2121 },
        { pos: [-0.25, 2.76, 0], size: [0.1, 0.1, 0.66], shade: 1.0, uvSeed: 2122 },
        { pos: [0.25, 2.76, 0], size: [0.1, 0.1, 0.66], shade: 1.0, uvSeed: 2123 },
        { pos: [0, 2.73, 0], size: [0.58, 0.1, 0.1], shade: 1.0, uvSeed: 2124 },
        // 筋交い
        { pos: [0, 0.64, -0.3], size: [0.78, 0.05, 0.05], rot: [0, 0, 0.72], shade: 0.93, uvSeed: 2125 },
        { pos: [0, 0.64, -0.3], size: [0.78, 0.05, 0.05], rot: [0, 0, -0.72], shade: 0.93, uvSeed: 2126 },
        { pos: [-0.3, 1.54, 0], size: [0.05, 0.05, 0.74], rot: [0.72, 0, 0], shade: 0.93, uvSeed: 2127 },
        { pos: [0.3, 1.54, 0], size: [0.05, 0.05, 0.74], rot: [-0.72, 0, 0], shade: 0.93, uvSeed: 2128 },
      ];

      const plankAccentsBlocks: BlockSpec[] = [
        // 登り桟・半鐘撞き足場板＆木槌・町内札
        ...Array.from({ length: 7 }, (_, i) => ({
          pos: [0, 0.48 + i * 0.3, 0.33] as [number, number, number],
          size: [0.48, 0.04, 0.06] as [number, number, number],
          shade: 1.0,
          uvSeed: 2135 + i,
        })),
        // 撞木（吊り木槌）
        { pos: [0.22, 2.38, 0], size: [0.055, 0.055, 0.34], shade: 1.02, uvSeed: 2145 },
        // 正面注意板（木札）
        { pos: [0, 1.38, 0.31], size: [0.34, 0.44, 0.04], shade: 1.04, uvSeed: 2146 },
      ];

      const kawaraRoofBlocks: BlockSpec[] = [
        { pos: [0, 2.86, 0], size: [1.14, 0.1, 1.14], shade: 0.96, uvSeed: 2150 },
        { pos: [0, 2.97, 0], size: [0.88, 0.11, 0.88], shade: 1.0, uvSeed: 2151 },
        { pos: [0, 3.08, 0], size: [0.58, 0.1, 0.58], shade: 1.04, uvSeed: 2152 },
        { pos: [0, 3.18, 0], size: [0.3, 0.09, 0.3], shade: 1.06, uvSeed: 2153 },
      ];

      const bellBrassBlocks: BlockSpec[] = [
        // 鐘本体（龍頭＋鐘胴＋駒爪）＆屋根宝珠
        { pos: [0, 2.6, 0], size: [0.06, 0.16, 0.06], shade: 1.0, uvSeed: 2160 },
        { pos: [0, 2.44, 0], size: [0.24, 0.2, 0.24], shade: 1.05, uvSeed: 2161 },
        { pos: [0, 2.31, 0], size: [0.3, 0.09, 0.3], shade: 1.08, uvSeed: 2162 },
        { pos: [0, 3.28, 0], size: [0.13, 0.12, 0.13], shade: 1.06, uvSeed: 2163 },
        { pos: [0, 3.38, 0], size: [0.07, 0.09, 0.07], shade: 1.08, uvSeed: 2164 },
      ];

      const ironTrimBlocks: BlockSpec[] = [
        // 柱根元の鉄帯補強金具＆鐘吊り輪
        { pos: [-0.31, 0.36, 0.31], size: [0.14, 0.16, 0.14], shade: 0.96, uvSeed: 2170 },
        { pos: [0.31, 0.36, 0.31], size: [0.14, 0.16, 0.14], shade: 0.96, uvSeed: 2171 },
        { pos: [-0.31, 0.36, -0.31], size: [0.14, 0.16, 0.14], shade: 0.96, uvSeed: 2172 },
        { pos: [0.31, 0.36, -0.31], size: [0.14, 0.16, 0.14], shade: 0.96, uvSeed: 2173 },
        { pos: [0, 2.68, 0], size: [0.12, 0.06, 0.12], shade: 1.02, uvSeed: 2174 },
      ];

      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 1.0),
        timberFrame: buildMergedBlocks(timberFrameBlocks, 1.05),
        plankAccents: buildMergedBlocks(plankAccentsBlocks, 1.2),
        kawaraRoof: buildMergedBlocks(kawaraRoofBlocks, 1.05),
        bellBrass: buildMergedBlocks(bellBrassBlocks, 1.5),
        ironTrim: buildMergedBlocks(ironTrimBlocks, 1.4),
      };
    },

    kidoGate: () => {
      // === 28. 木戸 (江戸町木戸・潜り戸付き冠木門・幅3.2m × 高2.82m × 奥行1.16m) ===
      const stoneBaseBlocks: BlockSpec[] = [
        // 親柱・控え柱・袖垣の基礎石
        { pos: [-0.95, 0.12, 0], size: [0.36, 0.24, 0.42], shade: 0.95, uvSeed: 2201 },
        { pos: [0.95, 0.12, 0], size: [0.36, 0.24, 0.42], shade: 0.95, uvSeed: 2202 },
        { pos: [-1.45, 0.1, 0], size: [0.46, 0.2, 0.34], shade: 0.93, uvSeed: 2203 },
        { pos: [1.45, 0.1, 0], size: [0.46, 0.2, 0.34], shade: 0.93, uvSeed: 2204 },
        // 通路敷石
        { pos: [0, 0.025, 0], size: [1.56, 0.05, 0.92], shade: 0.98, uvSeed: 2205 },
      ];

      const timberFrameBlocks: BlockSpec[] = [
        // 主親柱（左右）
        { pos: [-0.95, 1.28, 0], size: [0.22, 2.24, 0.22], shade: 0.98, uvSeed: 2210 },
        { pos: [0.95, 1.28, 0], size: [0.22, 2.24, 0.22], shade: 0.98, uvSeed: 2211 },
        // 控え柱（前後方杖）
        { pos: [-0.95, 0.96, -0.36], size: [0.13, 1.72, 0.13], shade: 0.94, uvSeed: 2212 },
        { pos: [0.95, 0.96, -0.36], size: [0.13, 1.72, 0.13], shade: 0.94, uvSeed: 2213 },
        { pos: [-0.95, 1.56, -0.18], size: [0.12, 0.12, 0.44], shade: 0.96, uvSeed: 2214 },
        { pos: [0.95, 1.56, -0.18], size: [0.12, 0.12, 0.44], shade: 0.96, uvSeed: 2215 },
        // 冠木（上部太梁）＆欄間貫
        { pos: [0, 2.22, 0], size: [2.86, 0.22, 0.24], shade: 1.0, uvSeed: 2216 },
        { pos: [0, 1.98, 0], size: [1.96, 0.12, 0.16], shade: 0.98, uvSeed: 2217 },
        // 袖柱（両外端）＆袖板枠
        { pos: [-1.52, 1.04, 0], size: [0.14, 1.88, 0.14], shade: 0.96, uvSeed: 2218 },
        { pos: [1.52, 1.04, 0], size: [0.14, 1.88, 0.14], shade: 0.96, uvSeed: 2219 },
        { pos: [-1.24, 1.02, 0], size: [0.54, 1.72, 0.08], shade: 0.92, uvSeed: 2220 },
        { pos: [1.24, 1.02, 0], size: [0.54, 1.72, 0.08], shade: 0.92, uvSeed: 2221 },
        // 提灯掛け腕木
        { pos: [0.95, 1.92, 0.24], size: [0.08, 0.08, 0.34], shade: 1.0, uvSeed: 2222 },
      ];

      const gateDoorsBlocks: BlockSpec[] = [
        // 開かれた木戸扉（左扉：奥へ大きく開き / 右扉：潜り戸付きで半開き）
        // 左扉（-0.84, z=0を軸に約-68度開き）
        { pos: [-0.71, 0.96, -0.36], size: [0.08, 1.78, 0.72], rot: [0, 0.36, 0], shade: 1.0, uvSeed: 2230 },
        { pos: [-0.71, 1.44, -0.36], size: [0.1, 0.1, 0.74], rot: [0, 0.36, 0], shade: 1.04, uvSeed: 2231 },
        { pos: [-0.71, 0.44, -0.36], size: [0.1, 0.1, 0.74], rot: [0, 0.36, 0], shade: 1.04, uvSeed: 2232 },
        // 右扉（+0.84, z=0を軸に約58度開き・潜り戸枠付き）
        { pos: [0.68, 0.96, -0.34], size: [0.08, 1.78, 0.72], rot: [0, -0.45, 0], shade: 0.98, uvSeed: 2233 },
        { pos: [0.68, 1.44, -0.34], size: [0.1, 0.1, 0.74], rot: [0, -0.45, 0], shade: 1.02, uvSeed: 2234 },
        { pos: [0.68, 0.44, -0.34], size: [0.1, 0.1, 0.74], rot: [0, -0.45, 0], shade: 1.02, uvSeed: 2235 },
        // 冠木上の格子（矢来格子飾り）
        ...[-0.55, -0.28, 0, 0.28, 0.55].map((x, idx) => ({
          pos: [x, 2.09, 0] as [number, number, number],
          size: [0.06, 0.2, 0.08] as [number, number, number],
          shade: 1.02,
          uvSeed: 2240 + idx,
        })),
      ];

      const kawaraRoofBlocks: BlockSpec[] = [
        // 切妻本瓦門屋根（3段勾配＋大棟＋鬼瓦）
        { pos: [0, 2.4, 0], size: [3.16, 0.1, 1.06], shade: 0.96, uvSeed: 2250 },
        { pos: [0, 2.52, 0], size: [3.08, 0.11, 0.74], shade: 1.0, uvSeed: 2251 },
        { pos: [0, 2.64, 0], size: [3.0, 0.1, 0.4], shade: 1.04, uvSeed: 2252 },
        { pos: [0, 2.74, 0], size: [3.06, 0.11, 0.18], shade: 1.06, uvSeed: 2253 },
        { pos: [-1.52, 2.78, 0], size: [0.1, 0.16, 0.22], shade: 1.08, uvSeed: 2254 },
        { pos: [1.52, 2.78, 0], size: [0.1, 0.16, 0.22], shade: 1.08, uvSeed: 2255 },
      ];

      const ironTrimBlocks: BlockSpec[] = [
        // 鋲打ち鉄帯・蝶番・袖木戸金具
        { pos: [-0.95, 2.22, 0], size: [0.26, 0.25, 0.27], shade: 0.98, uvSeed: 2260 },
        { pos: [0.95, 2.22, 0], size: [0.26, 0.25, 0.27], shade: 0.98, uvSeed: 2261 },
        { pos: [-0.84, 1.44, -0.05], size: [0.14, 0.08, 0.14], shade: 1.0, uvSeed: 2262 },
        { pos: [-0.84, 0.44, -0.05], size: [0.14, 0.08, 0.14], shade: 1.0, uvSeed: 2263 },
        { pos: [0.84, 1.44, -0.05], size: [0.14, 0.08, 0.14], shade: 1.0, uvSeed: 2264 },
        { pos: [0.84, 0.44, -0.05], size: [0.14, 0.08, 0.14], shade: 1.0, uvSeed: 2265 },
      ];

      const lanternGlowBlocks: BlockSpec[] = [
        // 木戸掛提灯
        { pos: [0.95, 1.66, 0.34], size: [0.2, 0.32, 0.2], shade: 1.0, uvSeed: 2270 },
      ];

      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 1.0),
        timberFrame: buildMergedBlocks(timberFrameBlocks, 1.05),
        gateDoors: buildMergedBlocks(gateDoorsBlocks, 1.2),
        kawaraRoof: buildMergedBlocks(kawaraRoofBlocks, 1.05),
        ironTrim: buildMergedBlocks(ironTrimBlocks, 1.4),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.3),
      };
    },

    banya: () => {
      // === 29. 番屋 (自身番屋・幅3.2m × 奥行2.65m × 高2.82m・+Z正面) ===
      const stoneBaseBlocks: BlockSpec[] = [
        // 切石土台＋正面踏み石
        { pos: [0, 0.1, -0.08], size: [2.92, 0.2, 2.28], shade: 0.94, uvSeed: 2301 },
        { pos: [0.65, 0.06, 1.24], size: [0.98, 0.12, 0.42], shade: 0.98, uvSeed: 2302 },
      ];

      const cedarWallsBlocks: BlockSpec[] = [
        // 四隅柱・梁・桁
        { pos: [-1.34, 1.04, 0.94], size: [0.14, 1.72, 0.14], shade: 0.98, uvSeed: 2310 },
        { pos: [1.34, 1.04, 0.94], size: [0.14, 1.72, 0.14], shade: 0.98, uvSeed: 2311 },
        { pos: [-1.34, 1.04, -1.06], size: [0.14, 1.72, 0.14], shade: 0.95, uvSeed: 2312 },
        { pos: [1.34, 1.04, -1.06], size: [0.14, 1.72, 0.14], shade: 0.95, uvSeed: 2313 },
        { pos: [0.02, 1.04, 0.94], size: [0.12, 1.72, 0.12], shade: 0.98, uvSeed: 2314 },
        // 下見板（腰壁・背面・左右壁）
        { pos: [0, 0.88, -1.06], size: [2.6, 1.38, 0.12], shade: 0.94, uvSeed: 2315 },
        { pos: [-1.34, 0.88, -0.06], size: [0.12, 1.38, 1.92], shade: 0.95, uvSeed: 2316 },
        { pos: [1.34, 0.88, -0.06], size: [0.12, 1.38, 1.92], shade: 0.95, uvSeed: 2317 },
        // 正面左腰板（見張り窓下）
        { pos: [-0.66, 0.56, 0.94], size: [1.28, 0.72, 0.12], shade: 0.97, uvSeed: 2318 },
        // 軒桁・垂木受け
        { pos: [0, 1.92, 0.94], size: [2.88, 0.14, 0.16], shade: 1.0, uvSeed: 2319 },
        { pos: [0, 1.92, -1.06], size: [2.88, 0.14, 0.16], shade: 0.98, uvSeed: 2320 },
        // 高張提灯の支柱
        { pos: [-1.42, 1.18, 1.12], size: [0.09, 2.26, 0.09], shade: 0.98, uvSeed: 2321 },
        { pos: [-1.42, 2.26, 1.24], size: [0.08, 0.08, 0.3], shade: 1.0, uvSeed: 2322 },
      ];

      const shikkuiTrimBlocks: BlockSpec[] = [
        // 上部白漆喰帯＆妻壁（切妻三角部）
        { pos: [0, 1.72, -1.05], size: [2.62, 0.3, 0.13], shade: 1.0, uvSeed: 2330 },
        { pos: [-1.33, 1.72, -0.06], size: [0.13, 0.3, 1.94], shade: 1.0, uvSeed: 2331 },
        { pos: [1.33, 1.72, -0.06], size: [0.13, 0.3, 1.94], shade: 1.0, uvSeed: 2332 },
        { pos: [0, 1.74, 0.93], size: [2.62, 0.26, 0.13], shade: 1.02, uvSeed: 2333 },
        // 左右の切妻妻壁
        { pos: [-1.33, 2.08, -0.06], size: [0.12, 0.26, 1.42], shade: 1.01, uvSeed: 2334 },
        { pos: [1.33, 2.08, -0.06], size: [0.12, 0.26, 1.42], shade: 1.01, uvSeed: 2335 },
        { pos: [-1.33, 2.28, -0.06], size: [0.12, 0.18, 0.78], shade: 1.03, uvSeed: 2336 },
        { pos: [1.33, 2.28, -0.06], size: [0.12, 0.18, 0.78], shade: 1.03, uvSeed: 2337 },
      ];

      const woodDeckBlocks: BlockSpec[] = [
        // 正面カウンター・縁台＆入口引き戸木枠
        { pos: [-0.66, 0.92, 1.04], size: [1.26, 0.08, 0.24], shade: 1.02, uvSeed: 2340 },
        { pos: [-0.66, 0.34, 1.18], size: [1.2, 0.08, 0.34], shade: 1.0, uvSeed: 2341 },
        { pos: [-1.14, 0.18, 1.18], size: [0.1, 0.26, 0.28], shade: 0.96, uvSeed: 2342 },
        { pos: [-0.18, 0.18, 1.18], size: [0.1, 0.26, 0.28], shade: 0.96, uvSeed: 2343 },
        // 天水桶（防火用水桶・右側玄関横）
        { pos: [1.46, 0.38, 1.06], size: [0.46, 0.56, 0.46], shade: 0.98, uvSeed: 2344 },
        // 自身番屋の看板木札
        { pos: [0.02, 1.42, 1.03], size: [0.22, 0.58, 0.04], shade: 1.04, uvSeed: 2345 },
        // 刺股（さすまた）の柄
        { pos: [1.24, 1.02, 1.06], size: [0.05, 1.72, 0.05], rot: [-0.08, 0, 0], shade: 1.0, uvSeed: 2346 },
      ];

      const shojiLatticeBlocks: BlockSpec[] = [
        // 見張り連子窓（左側）＆玄関格子引き戸（右側）
        { pos: [-0.66, 1.28, 0.94], size: [1.2, 0.66, 0.08], shade: 1.0, uvSeed: 2350 },
        { pos: [0.68, 0.96, 0.94], size: [1.14, 1.42, 0.08], shade: 0.98, uvSeed: 2351 },
      ];

      const kawaraRoofBlocks: BlockSpec[] = [
        // 本瓦切妻大屋根＋正面小庇（ひさし）
        { pos: [0, 2.04, -0.06], size: [3.26, 0.11, 2.52], shade: 0.96, uvSeed: 2360 },
        { pos: [0, 2.18, -0.06], size: [3.22, 0.13, 1.98], shade: 0.99, uvSeed: 2361 },
        { pos: [0, 2.34, -0.06], size: [3.18, 0.13, 1.38], shade: 1.02, uvSeed: 2362 },
        { pos: [0, 2.49, -0.06], size: [3.14, 0.12, 0.78], shade: 1.05, uvSeed: 2363 },
        { pos: [0, 2.63, -0.06], size: [3.18, 0.14, 0.24], shade: 1.07, uvSeed: 2364 },
        // 正面軒庇
        { pos: [0, 1.72, 1.18], size: [2.88, 0.09, 0.44], rot: [0.18, 0, 0], shade: 0.98, uvSeed: 2365 },
      ];

      const ironPropsBlocks: BlockSpec[] = [
        // 刺股先端のY字鉄具＆天水桶の鉄箍（たが）
        { pos: [1.24, 1.94, 0.98], size: [0.24, 0.18, 0.05], shade: 1.02, uvSeed: 2370 },
        { pos: [1.46, 0.24, 1.06], size: [0.49, 0.05, 0.49], shade: 0.96, uvSeed: 2371 },
        { pos: [1.46, 0.52, 1.06], size: [0.49, 0.05, 0.49], shade: 0.96, uvSeed: 2372 },
      ];

      const lanternGlowBlocks: BlockSpec[] = [
        // 番屋の高張提灯
        { pos: [-1.42, 2.02, 1.34], size: [0.22, 0.38, 0.22], shade: 1.0, uvSeed: 2380 },
      ];

      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 1.0),
        cedarWalls: buildMergedBlocks(cedarWallsBlocks, 1.05),
        shikkuiTrim: buildMergedBlocks(shikkuiTrimBlocks, 1.0),
        woodDeck: buildMergedBlocks(woodDeckBlocks, 1.2),
        shojiLattice: buildMergedBlocks(shojiLatticeBlocks, 1.25),
        kawaraRoof: buildMergedBlocks(kawaraRoofBlocks, 1.05),
        ironProps: buildMergedBlocks(ironPropsBlocks, 1.4),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.3),
      };
    },

    nagaya: () => {
      // === 30. 長屋 (三軒棟割長屋・幅5.8m × 奥行2.95m × 高3.05m・+Z路地面) ===
      const stoneBaseBlocks: BlockSpec[] = [
        // 布基礎石＋3軒分の玄関踏み石
        { pos: [0, 0.1, -0.08], size: [5.52, 0.2, 2.38], shade: 0.94, uvSeed: 2401 },
        { pos: [-1.8, 0.05, 1.32], size: [1.1, 0.1, 0.44], shade: 0.99, uvSeed: 2402 },
        { pos: [0, 0.05, 1.32], size: [1.1, 0.1, 0.44], shade: 0.99, uvSeed: 2403 },
        { pos: [1.8, 0.05, 1.32], size: [1.1, 0.1, 0.44], shade: 0.99, uvSeed: 2404 },
      ];

      const cedarWallsBlocks: BlockSpec[] = [
        // 柱（3スパン・前後4列）
        ...[-2.68, -0.9, 0.9, 2.68].flatMap((x, xi) => [
          { pos: [x, 1.06, 1.04] as [number, number, number], size: [0.13, 1.76, 0.13] as [number, number, number], shade: 0.98, uvSeed: 2410 + xi * 2 },
          { pos: [x, 1.06, -1.18] as [number, number, number], size: [0.13, 1.76, 0.13] as [number, number, number], shade: 0.95, uvSeed: 2411 + xi * 2 },
        ]),
        // 背面・左右面の下見板壁
        { pos: [0, 0.92, -1.18], size: [5.28, 1.44, 0.12], shade: 0.94, uvSeed: 2420 },
        { pos: [-2.68, 0.92, -0.07], size: [0.12, 1.44, 2.12], shade: 0.95, uvSeed: 2421 },
        { pos: [2.68, 0.92, -0.07], size: [0.12, 1.44, 2.12], shade: 0.95, uvSeed: 2422 },
        // 正面3軒の腰板＆仕切り壁柱
        ...[-1.8, 0, 1.8].flatMap((cx, idx) => [
          { pos: [cx + 0.42, 0.56, 1.04] as [number, number, number], size: [0.76, 0.72, 0.11] as [number, number, number], shade: 0.97, uvSeed: 2425 + idx * 2 },
          { pos: [cx - 0.02, 1.06, 1.04] as [number, number, number], size: [0.09, 1.72, 0.1] as [number, number, number], shade: 0.98, uvSeed: 2426 + idx * 2 },
        ]),
        // 軒桁
        { pos: [0, 1.98, 1.04], size: [5.52, 0.14, 0.15], shade: 1.0, uvSeed: 2435 },
        { pos: [0, 1.98, -1.18], size: [5.52, 0.14, 0.15], shade: 0.98, uvSeed: 2436 },
      ];

      const shikkuiUpperBlocks: BlockSpec[] = [
        // 上部漆喰帯＋左右妻壁三角
        { pos: [0, 1.78, -1.17], size: [5.32, 0.28, 0.13], shade: 1.0, uvSeed: 2440 },
        { pos: [0, 1.78, 1.03], size: [5.32, 0.28, 0.13], shade: 1.02, uvSeed: 2441 },
        { pos: [-2.67, 1.78, -0.07], size: [0.13, 0.28, 2.14], shade: 1.0, uvSeed: 2442 },
        { pos: [2.67, 1.78, -0.07], size: [0.13, 0.28, 2.14], shade: 1.0, uvSeed: 2443 },
        // 左右切妻妻壁
        { pos: [-2.67, 2.18, -0.07], size: [0.12, 0.28, 1.56], shade: 1.02, uvSeed: 2444 },
        { pos: [2.67, 2.18, -0.07], size: [0.12, 0.28, 1.56], shade: 1.02, uvSeed: 2445 },
        { pos: [-2.67, 2.42, -0.07], size: [0.12, 0.22, 0.86], shade: 1.04, uvSeed: 2446 },
        { pos: [2.67, 2.42, -0.07], size: [0.12, 0.22, 0.86], shade: 1.04, uvSeed: 2447 },
      ];

      const plankDeckBlocks: BlockSpec[] = [
        // 路地前のどぶ板＆縁台・軒樋受木
        { pos: [0, 0.04, 1.32], size: [5.32, 0.05, 0.34], shade: 0.96, uvSeed: 2450 },
        ...[-1.8, 0, 1.8].map((cx, idx) => ({
          pos: [cx + 0.42, 0.34, 1.24] as [number, number, number],
          size: [0.74, 0.08, 0.28] as [number, number, number],
          shade: 1.02,
          uvSeed: 2452 + idx,
        })),
      ];

      const shojiLatticeBlocks: BlockSpec[] = [
        // 3軒それぞれの格子引戸と障子腰高窓（夜間点灯対象）
        ...[-1.8, 0, 1.8].flatMap((cx, idx) => [
          { pos: [cx - 0.44, 0.96, 1.04] as [number, number, number], size: [0.76, 1.44, 0.08] as [number, number, number], shade: 1.0, uvSeed: 2460 + idx * 2 },
          { pos: [cx + 0.42, 1.28, 1.04] as [number, number, number], size: [0.74, 0.66, 0.08] as [number, number, number], shade: 1.02, uvSeed: 2461 + idx * 2 },
        ]),
      ];

      const kawaraRoofBlocks: BlockSpec[] = [
        // 連続切妻本瓦大屋根（4段勾配＋大棟＋正面雨庇）
        { pos: [0, 2.1, -0.07], size: [5.86, 0.12, 2.68], shade: 0.96, uvSeed: 2470 },
        { pos: [0, 2.26, -0.07], size: [5.82, 0.14, 2.14], shade: 0.99, uvSeed: 2471 },
        { pos: [0, 2.42, -0.07], size: [5.78, 0.14, 1.54], shade: 1.02, uvSeed: 2472 },
        { pos: [0, 2.58, -0.07], size: [5.74, 0.14, 0.92], shade: 1.04, uvSeed: 2473 },
        { pos: [0, 2.74, -0.07], size: [5.76, 0.14, 0.34], shade: 1.06, uvSeed: 2474 },
        { pos: [0, 2.86, -0.07], size: [5.82, 0.14, 0.22], shade: 1.08, uvSeed: 2475 },
        // 正面の小庇（ひさし）
        { pos: [0, 1.76, 1.28], size: [5.52, 0.09, 0.44], rot: [0.16, 0, 0], shade: 0.98, uvSeed: 2476 },
      ];

      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 1.0),
        cedarWalls: buildMergedBlocks(cedarWallsBlocks, 1.05),
        shikkuiUpper: buildMergedBlocks(shikkuiUpperBlocks, 1.0),
        plankDeck: buildMergedBlocks(plankDeckBlocks, 1.2),
        shojiLattice: buildMergedBlocks(shojiLatticeBlocks, 1.25),
        kawaraRoof: buildMergedBlocks(kawaraRoofBlocks, 1.05),
      };
    },

    idobata: () => {
      // === 31. 井戸端 (江戸長屋の共同井戸端・約2.05m × 2.05m × 高2.28m) ===
      const stoneApronBlocks: BlockSpec[] = [
        // 洗い場石畳（中央ややくぼみ＋排水溝縁石）
        { pos: [0, 0.045, 0], size: [1.96, 0.09, 1.96], shade: 0.95, uvSeed: 2501 },
        { pos: [-0.88, 0.09, 0], size: [0.22, 0.08, 1.98], shade: 0.99, uvSeed: 2502 },
        { pos: [0.88, 0.09, 0], size: [0.22, 0.08, 1.98], shade: 0.99, uvSeed: 2503 },
        { pos: [0, 0.09, -0.88], size: [1.68, 0.08, 0.22], shade: 0.99, uvSeed: 2504 },
        // 井戸台座石
        { pos: [0, 0.14, -0.14], size: [1.14, 0.1, 1.14], shade: 1.0, uvSeed: 2505 },
      ];

      const mossApronBlocks: BlockSpec[] = [
        { pos: [-0.66, 0.11, -0.66], size: [0.36, 0.05, 0.34], shade: 0.95, uvSeed: 2510 },
        { pos: [0.68, 0.11, -0.64], size: [0.32, 0.05, 0.36], shade: 0.95, uvSeed: 2511 },
        { pos: [-0.72, 0.1, 0.72], size: [0.32, 0.04, 0.28], shade: 0.94, uvSeed: 2512 },
      ];

      const wellCribBlocks: BlockSpec[] = [
        // 木組み井桁（井戸枠 4辺組木2段）
        { pos: [0, 0.34, 0.31], size: [0.98, 0.32, 0.12], shade: 1.0, uvSeed: 2520 },
        { pos: [0, 0.34, -0.59], size: [0.98, 0.32, 0.12], shade: 1.0, uvSeed: 2521 },
        { pos: [-0.45, 0.34, -0.14], size: [0.12, 0.32, 0.98], shade: 0.98, uvSeed: 2522 },
        { pos: [0.45, 0.34, -0.14], size: [0.12, 0.32, 0.98], shade: 0.98, uvSeed: 2523 },
        // 上段組木（井桁の組み出し）
        { pos: [0, 0.54, 0.31], size: [1.08, 0.12, 0.13], shade: 1.03, uvSeed: 2524 },
        { pos: [0, 0.54, -0.59], size: [1.08, 0.12, 0.13], shade: 1.03, uvSeed: 2525 },
        { pos: [-0.45, 0.56, -0.14], size: [0.13, 0.12, 1.08], shade: 1.01, uvSeed: 2526 },
        { pos: [0.45, 0.56, -0.14], size: [0.13, 0.12, 1.08], shade: 1.01, uvSeed: 2527 },
        // 釣瓶桶（つるべ・吊り桶）
        { pos: [0, 0.88, -0.14], size: [0.24, 0.24, 0.24], shade: 1.04, uvSeed: 2528 },
        // 洗い場の木製たらい・手桶・柄杓
        { pos: [-0.46, 0.18, 0.6], size: [0.48, 0.18, 0.48], shade: 1.0, uvSeed: 2529 },
        { pos: [0.56, 0.23, 0.58], size: [0.26, 0.28, 0.26], shade: 1.02, uvSeed: 2530 },
        { pos: [0.44, 0.65, 0.26], size: [0.06, 0.06, 0.42], rot: [0, 0.28, 0], shade: 1.04, uvSeed: 2531 },
      ];

      const timberFrameBlocks: BlockSpec[] = [
        // 滑車やぐらの左右支柱＋上横木＋小屋根庇
        { pos: [-0.45, 1.28, -0.14], size: [0.11, 1.66, 0.11], shade: 0.98, uvSeed: 2540 },
        { pos: [0.45, 1.28, -0.14], size: [0.11, 1.66, 0.11], shade: 0.98, uvSeed: 2541 },
        { pos: [0, 2.02, -0.14], size: [1.14, 0.12, 0.12], shade: 1.0, uvSeed: 2542 },
        // 小屋根庇（滑車雨除け）
        { pos: [0, 2.18, -0.14], size: [1.24, 0.08, 0.62], shade: 0.96, uvSeed: 2543 },
        { pos: [0, 2.25, -0.14], size: [1.22, 0.06, 0.26], shade: 1.0, uvSeed: 2544 },
      ];

      const waterBlocks: BlockSpec[] = [
        // 井戸水面＆たらい内の水
        { pos: [0, 0.3, -0.14], size: [0.76, 0.05, 0.76], shade: 0.95, uvSeed: 2550 },
        { pos: [-0.46, 0.24, 0.6], size: [0.4, 0.03, 0.4], shade: 1.0, uvSeed: 2551 },
      ];

      const ironHardwareBlocks: BlockSpec[] = [
        // 滑車輪＆手桶の吊り手金具
        { pos: [0, 1.84, -0.14], size: [0.12, 0.24, 0.24], shade: 1.0, uvSeed: 2560 },
        { pos: [0, 1.94, -0.14], size: [0.06, 0.14, 0.06], shade: 1.02, uvSeed: 2561 },
      ];

      const ropeBlocks: BlockSpec[] = [
        // 釣瓶綱
        { pos: [0, 1.42, -0.14], size: [0.035, 0.84, 0.035], shade: 0.98, uvSeed: 2570 },
        { pos: [0.11, 1.38, -0.14], size: [0.03, 0.88, 0.03], shade: 0.96, uvSeed: 2571 },
      ];

      const bambooTrimBlocks: BlockSpec[] = [
        // たらい・手桶の竹タガ
        { pos: [-0.46, 0.19, 0.6], size: [0.5, 0.04, 0.5], shade: 1.02, uvSeed: 2580 },
        { pos: [0.56, 0.2, 0.58], size: [0.28, 0.04, 0.28], shade: 1.02, uvSeed: 2581 },
        { pos: [0.56, 0.32, 0.58], size: [0.28, 0.04, 0.28], shade: 1.02, uvSeed: 2582 },
      ];

      return {
        stoneApron: buildMergedBlocks(stoneApronBlocks, 1.05),
        mossApron: buildMergedBlocks(mossApronBlocks, 1.0),
        wellCrib: buildMergedBlocks(wellCribBlocks, 1.2),
        timberFrame: buildMergedBlocks(timberFrameBlocks, 1.05),
        water: buildMergedBlocks(waterBlocks, 1.0),
        ironHardware: buildMergedBlocks(ironHardwareBlocks, 1.4),
        rope: buildMergedBlocks(ropeBlocks, 1.5),
        bambooTrim: buildMergedBlocks(bambooTrimBlocks, 1.3),
      };
    },

    suiro: () => getSuiroGeometries(4.0),

    yanagi: () => {
      // === 33. 柳の木 (水辺の枝垂れ柳・高約3.55m × 枝張り約2.7m) ===
      const trunkBlocks: BlockSpec[] = [
        // 根張り・川面へわずかに傾いた幹
        { pos: [0, 0.11, 0], size: [0.64, 0.22, 0.48], shade: 0.9, uvSeed: 2710 },
        { pos: [0, 0.11, 0], size: [0.48, 0.22, 0.64], shade: 0.9, uvSeed: 2711 },
        { pos: [0.06, 0.72, 0.02], size: [0.38, 1.12, 0.36], rot: [0, 0, -0.09], shade: 0.96, uvSeed: 2712 },
        { pos: [0.16, 1.56, 0.04], size: [0.3, 0.78, 0.28], rot: [0, 0, -0.12], shade: 1.0, uvSeed: 2713 },
      ];

      const branchesBlocks: BlockSpec[] = [
        // 大きく湾曲して四方へ広がる主枝
        { pos: [0.56, 2.08, 0.14], size: [0.84, 0.14, 0.14], rot: [0, -0.2, 0.34], shade: 0.98, uvSeed: 2720 },
        { pos: [-0.36, 2.12, -0.12], size: [0.76, 0.14, 0.14], rot: [0, 0.18, -0.36], shade: 0.98, uvSeed: 2721 },
        { pos: [0.14, 2.16, 0.48], size: [0.14, 0.14, 0.78], rot: [0.32, 0, 0], shade: 0.96, uvSeed: 2722 },
        { pos: [0.08, 2.14, -0.44], size: [0.14, 0.14, 0.74], rot: [-0.3, 0, 0], shade: 0.96, uvSeed: 2723 },
      ];

      const crownBlocks: BlockSpec[] = [
        // 樹冠上部のふわっとした緑葉
        { pos: [0.14, 2.68, 0], size: [1.56, 0.42, 1.46], shade: 0.98, uvSeed: 2730 },
        { pos: [0.16, 3.06, 0], size: [1.14, 0.38, 1.08], shade: 1.03, uvSeed: 2731 },
        { pos: [0.16, 3.36, 0], size: [0.68, 0.28, 0.68], shade: 1.06, uvSeed: 2732 },
        { pos: [0.76, 2.46, 0.22], size: [0.76, 0.34, 0.76], shade: 1.0, uvSeed: 2733 },
        { pos: [-0.46, 2.48, -0.16], size: [0.72, 0.34, 0.72], shade: 0.98, uvSeed: 2734 },
      ];

      const frondsMainBlocks: BlockSpec[] = [];
      const frondsTipBlocks: BlockSpec[] = [];

      // 四方へ垂れ下がる枝垂れ柳のカーテン房（18本）
      const frondCount = 18;
      for (let i = 0; i < frondCount; i++) {
        const angle = (i / frondCount) * Math.PI * 2;
        const ringR = i % 2 === 0 ? 0.96 : 0.74;
        const cx = 0.12 + Math.cos(angle) * ringR;
        const cz = Math.sin(angle) * ringR;
        const dropLen = 1.42 + hashSeed(i * 7.1) * 0.68;
        const topY = 2.62 - (i % 3) * 0.12;
        const midY = topY - dropLen * 0.5;
        const tilt = 0.06;

        frondsMainBlocks.push({
          pos: [cx, midY + 0.18, cz],
          size: [0.16, dropLen * 0.72, 0.16],
          rot: [Math.sin(angle) * tilt, 0, -Math.cos(angle) * tilt],
          shade: 0.96 + (i % 2) * 0.05,
          uvSeed: 2740 + i,
        });
        frondsTipBlocks.push({
          pos: [cx * 1.04, topY - dropLen + 0.24, cz * 1.04],
          size: [0.12, 0.52, 0.12],
          rot: [Math.sin(angle) * (tilt * 1.3), 0, -Math.cos(angle) * (tilt * 1.3)],
          shade: 1.04,
          uvSeed: 2770 + i,
        });
      }

      return {
        trunk: buildMergedBlocks(trunkBlocks, 1.0),
        branches: buildMergedBlocks(branchesBlocks, 1.05),
        crown: buildMergedBlocks(crownBlocks, 1.1),
        frondsMain: buildMergedBlocks(frondsMainBlocks, 1.2),
        frondsTip: buildMergedBlocks(frondsTipBlocks, 1.25),
      };
    },

    yakatabune: () => {
      // === 34. 屋形船 (吃水線カット平底構造 y>=0・全長4.4m(Z) × 幅1.56m(X) × 高1.72m) ===
      const hullWoodBlocks: BlockSpec[] = [
        // 平底船底（底面y=0.00m・川や水路に沈み込まず綺麗に浮かぶ）
        { pos: [0, 0.09, 0], size: [1.34, 0.18, 3.24], shade: 0.94, uvSeed: 2801 },
        // 反り上がった舳先（+Z）・艫（-Z）
        { pos: [0, 0.16, 1.72], size: [1.02, 0.22, 0.52], rot: [-0.22, 0, 0], shade: 0.98, uvSeed: 2802 },
        { pos: [0, 0.28, 2.04], size: [0.56, 0.22, 0.34], rot: [-0.42, 0, 0], shade: 1.0, uvSeed: 2803 },
        { pos: [0, 0.15, -1.68], size: [1.1, 0.2, 0.46], rot: [0.18, 0, 0], shade: 0.96, uvSeed: 2804 },
        // 左右舷側板（ブルワーク）
        { pos: [-0.71, 0.25, 0], size: [0.1, 0.32, 3.32], shade: 0.96, uvSeed: 2805 },
        { pos: [0.71, 0.25, 0], size: [0.1, 0.32, 3.32], shade: 0.96, uvSeed: 2806 },
        // 屋形の柱・桁枠
        { pos: [-0.64, 0.86, 0.98], size: [0.09, 0.98, 0.09], shade: 0.98, uvSeed: 2807 },
        { pos: [0.64, 0.86, 0.98], size: [0.09, 0.98, 0.09], shade: 0.98, uvSeed: 2808 },
        { pos: [-0.64, 0.86, -0.98], size: [0.09, 0.98, 0.09], shade: 0.98, uvSeed: 2809 },
        { pos: [0.64, 0.86, -0.98], size: [0.09, 0.98, 0.09], shade: 0.98, uvSeed: 2810 },
        { pos: [-0.64, 0.86, 0], size: [0.08, 0.98, 0.08], shade: 0.98, uvSeed: 2811 },
        { pos: [0.64, 0.86, 0], size: [0.08, 0.98, 0.08], shade: 0.98, uvSeed: 2812 },
        // 屋形腰板（左右・前後）
        { pos: [-0.64, 0.5, 0], size: [0.07, 0.3, 1.92], shade: 0.97, uvSeed: 2813 },
        { pos: [0.64, 0.5, 0], size: [0.07, 0.3, 1.92], shade: 0.97, uvSeed: 2814 },
        { pos: [0, 0.5, 0.98], size: [1.22, 0.3, 0.07], shade: 0.97, uvSeed: 2815 },
        { pos: [0, 0.5, -0.98], size: [1.22, 0.3, 0.07], shade: 0.97, uvSeed: 2816 },
      ];

      const deckPlanksBlocks: BlockSpec[] = [
        // 船内座敷板・前部見晴らし甲板・後部艪漕ぎ甲板
        { pos: [0, 0.21, 0], size: [1.26, 0.06, 3.16], shade: 1.0, uvSeed: 2820 },
        { pos: [0, 0.24, 1.38], size: [1.08, 0.06, 0.68], shade: 1.02, uvSeed: 2821 },
        // 艪（船尾の長い櫓）
        { pos: [0.22, 0.42, -1.84], size: [0.08, 0.06, 1.24], rot: [-0.26, 0.14, 0], shade: 1.03, uvSeed: 2822 },
      ];

      const lacquerTrimBlocks: BlockSpec[] = [
        // 朱塗りの縁取り・欄干・舳先飾り
        { pos: [-0.72, 0.43, 0], size: [0.12, 0.07, 3.36], shade: 1.02, uvSeed: 2830 },
        { pos: [0.72, 0.43, 0], size: [0.12, 0.07, 3.36], shade: 1.02, uvSeed: 2831 },
        { pos: [0, 0.36, 2.04], size: [0.6, 0.07, 0.36], rot: [-0.42, 0, 0], shade: 1.04, uvSeed: 2832 },
        // 前甲板の朱塗り手摺
        { pos: [-0.52, 0.48, 1.38], size: [0.07, 0.26, 0.64], shade: 1.0, uvSeed: 2833 },
        { pos: [0.52, 0.48, 1.38], size: [0.07, 0.26, 0.64], shade: 1.0, uvSeed: 2834 },
      ];

      const brassTrimBlocks: BlockSpec[] = [
        // 舳先金物・屋根棟飾り金具
        { pos: [0, 0.42, 2.18], size: [0.2, 0.14, 0.12], shade: 1.08, uvSeed: 2840 },
        { pos: [0, 1.66, 1.1], size: [0.14, 0.12, 0.08], shade: 1.06, uvSeed: 2841 },
        { pos: [0, 1.66, -1.1], size: [0.14, 0.12, 0.08], shade: 1.06, uvSeed: 2842 },
      ];

      const shojiScreensBlocks: BlockSpec[] = [
        // 座敷の明り障子（夜間あたたかく点灯）
        { pos: [-0.64, 0.96, 0.48], size: [0.05, 0.6, 0.88], shade: 1.0, uvSeed: 2850 },
        { pos: [-0.64, 0.96, -0.48], size: [0.05, 0.6, 0.88], shade: 1.0, uvSeed: 2851 },
        { pos: [0.64, 0.96, 0.48], size: [0.05, 0.6, 0.88], shade: 1.0, uvSeed: 2852 },
        { pos: [0.64, 0.96, -0.48], size: [0.05, 0.6, 0.88], shade: 1.0, uvSeed: 2853 },
        { pos: [0, 0.96, 0.98], size: [1.14, 0.6, 0.05], shade: 1.02, uvSeed: 2854 },
        { pos: [0, 0.96, -0.98], size: [1.14, 0.6, 0.05], shade: 1.02, uvSeed: 2855 },
      ];

      const roofBlocks: BlockSpec[] = [
        // 屋形切妻屋根（3段勾配＋大棟）
        { pos: [0, 1.38, 0], size: [1.62, 0.1, 2.38], shade: 0.96, uvSeed: 2860 },
        { pos: [0, 1.49, 0], size: [1.18, 0.11, 2.32], shade: 1.0, uvSeed: 2861 },
        { pos: [0, 1.59, 0], size: [0.64, 0.1, 2.26], shade: 1.04, uvSeed: 2862 },
        { pos: [0, 1.67, 0], size: [0.22, 0.09, 2.28], shade: 1.07, uvSeed: 2863 },
      ];

      const lanternGlowBlocks: BlockSpec[] = [
        // 軒下の吊り提灯 4灯
        { pos: [-0.74, 1.18, 0.96], size: [0.14, 0.22, 0.14], shade: 1.0, uvSeed: 2870 },
        { pos: [0.74, 1.18, 0.96], size: [0.14, 0.22, 0.14], shade: 1.0, uvSeed: 2871 },
        { pos: [-0.74, 1.18, -0.96], size: [0.14, 0.22, 0.14], shade: 1.0, uvSeed: 2872 },
        { pos: [0.74, 1.18, -0.96], size: [0.14, 0.22, 0.14], shade: 1.0, uvSeed: 2873 },
      ];

      return {
        hullWood: buildMergedBlocks(hullWoodBlocks, 1.1),
        deckPlanks: buildMergedBlocks(deckPlanksBlocks, 1.2),
        lacquerTrim: buildMergedBlocks(lacquerTrimBlocks, 1.25),
        brassTrim: buildMergedBlocks(brassTrimBlocks, 1.5),
        shojiScreens: buildMergedBlocks(shojiScreensBlocks, 1.25),
        roof: buildMergedBlocks(roofBlocks, 1.05),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.3),
      };
    },

    watashibune: () => {
      // === 35. 渡し船 (吃水線カット平底構造 y>=0・全長3.35m(Z) × 幅1.18m(X) × 高0.88m) ===
      const hullWoodBlocks: BlockSpec[] = [
        // 平底船体
        { pos: [0, 0.08, 0], size: [1.04, 0.16, 2.38], shade: 0.95, uvSeed: 2901 },
        // 舳先・艫の反り板
        { pos: [0, 0.16, 1.36], size: [0.86, 0.16, 0.56], rot: [-0.26, 0, 0], shade: 0.99, uvSeed: 2902 },
        { pos: [0, 0.16, -1.36], size: [0.86, 0.16, 0.56], rot: [0.26, 0, 0], shade: 0.98, uvSeed: 2903 },
        // 左右舷側板
        { pos: [-0.54, 0.24, 0], size: [0.09, 0.3, 2.52], shade: 0.97, uvSeed: 2904 },
        { pos: [0.54, 0.24, 0], size: [0.09, 0.3, 2.52], shade: 0.97, uvSeed: 2905 },
        // 舷縁木（上端縁）
        { pos: [-0.55, 0.39, 0], size: [0.11, 0.06, 2.58], shade: 1.02, uvSeed: 2906 },
        { pos: [0.55, 0.39, 0], size: [0.11, 0.06, 2.58], shade: 1.02, uvSeed: 2907 },
      ];

      const planksBlocks: BlockSpec[] = [
        // 船底敷板・乗客用横腰掛け板3本・船頭台
        { pos: [0, 0.18, 0], size: [0.96, 0.05, 2.3], shade: 1.0, uvSeed: 2910 },
        { pos: [0, 0.33, 0.64], size: [1.0, 0.06, 0.26], shade: 1.03, uvSeed: 2911 },
        { pos: [0, 0.33, 0], size: [1.0, 0.06, 0.26], shade: 1.03, uvSeed: 2912 },
        { pos: [0, 0.33, -0.64], size: [1.0, 0.06, 0.26], shade: 1.03, uvSeed: 2913 },
      ];

      const strawMatBlocks: BlockSpec[] = [
        // 中央敷き茣蓙（ござ）
        { pos: [0, 0.215, 0], size: [0.84, 0.025, 1.48], shade: 1.02, uvSeed: 2920 },
      ];

      const poleBlocks: BlockSpec[] = [
        // 渡し舟の長い竹竿（斜め掛け）
        { pos: [0.36, 0.56, -0.42], size: [0.055, 0.055, 2.65], rot: [-0.28, 0.08, 0], shade: 1.02, uvSeed: 2930 },
      ];

      return {
        hullWood: buildMergedBlocks(hullWoodBlocks, 1.15),
        planks: buildMergedBlocks(planksBlocks, 1.25),
        strawMat: buildMergedBlocks(strawMatBlocks, 1.35),
        pole: buildMergedBlocks(poleBlocks, 1.3),
      };
    },

    chokibune: () => {
      // === 36. 猪牙舟 (吃水線カット平底構造 y>=0・全長3.65m(Z) × 幅0.86m(X) × 高1.08m) ===
      const hullWoodBlocks: BlockSpec[] = [
        // 細身の快速船体（平底カット）
        { pos: [0, 0.07, 0], size: [0.74, 0.14, 2.42], shade: 0.94, uvSeed: 3001 },
        // 鋭く尖って反り上がる猪牙（ちょき）の舳先（+Z）
        { pos: [0, 0.14, 1.34], size: [0.52, 0.16, 0.54], rot: [-0.24, 0, 0], shade: 0.98, uvSeed: 3002 },
        { pos: [0, 0.3, 1.66], size: [0.24, 0.14, 0.44], rot: [-0.52, 0, 0], shade: 1.02, uvSeed: 3003 },
        // 後部艫（-Z）
        { pos: [0, 0.14, -1.36], size: [0.58, 0.16, 0.5], rot: [0.22, 0, 0], shade: 0.96, uvSeed: 3004 },
        // 左右舷側板
        { pos: [-0.39, 0.21, 0], size: [0.08, 0.26, 2.52], shade: 0.96, uvSeed: 3005 },
        { pos: [0.39, 0.21, 0], size: [0.08, 0.26, 2.52], shade: 0.96, uvSeed: 3006 },
      ];

      const planksBlocks: BlockSpec[] = [
        // 敷き板＆腰掛け・艪（ろ）
        { pos: [0, 0.16, 0], size: [0.68, 0.05, 2.34], shade: 1.0, uvSeed: 3010 },
        { pos: [0, 0.29, 0.42], size: [0.72, 0.05, 0.22], shade: 1.02, uvSeed: 3011 },
        { pos: [0, 0.29, -0.52], size: [0.72, 0.05, 0.22], shade: 1.02, uvSeed: 3012 },
        { pos: [0.16, 0.36, -1.48], size: [0.06, 0.05, 1.08], rot: [-0.24, 0.16, 0], shade: 1.03, uvSeed: 3013 },
      ];

      const lacquerTrimBlocks: BlockSpec[] = [
        // 猪牙舟の朱塗り船縁アクセント
        { pos: [-0.4, 0.35, 0], size: [0.09, 0.05, 2.54], shade: 1.02, uvSeed: 3020 },
        { pos: [0.4, 0.35, 0], size: [0.09, 0.05, 2.54], shade: 1.02, uvSeed: 3021 },
      ];

      const brassCapBlocks: BlockSpec[] = [
        // 尖った舳先の真鍮先端金具
        { pos: [0, 0.44, 1.82], size: [0.14, 0.12, 0.14], rot: [-0.52, 0, 0], shade: 1.08, uvSeed: 3030 },
      ];

      const awningBlocks: BlockSpec[] = [
        // 客席を覆う低い苫（とま・日除け蒲鉾屋根）
        { pos: [-0.3, 0.62, -0.04], size: [0.06, 0.44, 1.18], rot: [0, 0, -0.22], shade: 0.98, uvSeed: 3040 },
        { pos: [0.3, 0.62, -0.04], size: [0.06, 0.44, 1.18], rot: [0, 0, 0.22], shade: 0.98, uvSeed: 3041 },
        { pos: [0, 0.86, -0.04], size: [0.58, 0.07, 1.22], shade: 1.02, uvSeed: 3042 },
      ];

      const bambooHoopsBlocks: BlockSpec[] = [
        // 苫を支える竹枠骨組み（前・中・後）
        { pos: [-0.34, 0.54, 0.52], size: [0.05, 0.46, 0.05], shade: 1.0, uvSeed: 3050 },
        { pos: [0.34, 0.54, 0.52], size: [0.05, 0.46, 0.05], shade: 1.0, uvSeed: 3051 },
        { pos: [0, 0.81, 0.52], size: [0.68, 0.05, 0.05], shade: 1.02, uvSeed: 3052 },
        { pos: [-0.34, 0.54, -0.6], size: [0.05, 0.46, 0.05], shade: 1.0, uvSeed: 3053 },
        { pos: [0.34, 0.54, -0.6], size: [0.05, 0.46, 0.05], shade: 1.0, uvSeed: 3054 },
        { pos: [0, 0.81, -0.6], size: [0.68, 0.05, 0.05], shade: 1.02, uvSeed: 3055 },
      ];

      return {
        hullWood: buildMergedBlocks(hullWoodBlocks, 1.15),
        planks: buildMergedBlocks(planksBlocks, 1.25),
        lacquerTrim: buildMergedBlocks(lacquerTrimBlocks, 1.3),
        brassCap: buildMergedBlocks(brassCapBlocks, 1.5),
        awning: buildMergedBlocks(awningBlocks, 1.35),
        bambooHoops: buildMergedBlocks(bambooHoopsBlocks, 1.3),
      };
    },

    shoka: () => {
      // === 37. 商家（暖簾付き江戸町家・幅3.8m × 奥行2.95m × 高3.05m・+Z正面） ===
      const stoneBaseBlocks: BlockSpec[] = [
        { pos: [0, 0.1, -0.06], size: [3.56, 0.2, 2.42], shade: 0.94, uvSeed: 3101 },
        { pos: [0, 0.04, 1.32], size: [2.9, 0.08, 0.44], shade: 0.99, uvSeed: 3102 },
      ];

      const cedarWallsBlocks: BlockSpec[] = [
        // 四隅柱・正面柱・梁
        ...[-1.66, -0.62, 0.62, 1.66].map((x, idx) => ({
          pos: [x, 1.12, 1.02] as [number, number, number],
          size: [0.13, 1.88, 0.13] as [number, number, number],
          shade: 0.98,
          uvSeed: 3110 + idx,
        })),
        { pos: [-1.66, 1.12, -1.16], size: [0.13, 1.88, 0.13], shade: 0.95, uvSeed: 3114 },
        { pos: [1.66, 1.12, -1.16], size: [0.13, 1.88, 0.13], shade: 0.95, uvSeed: 3115 },
        // 背面・左右下見板壁
        { pos: [0, 0.96, -1.16], size: [3.24, 1.54, 0.12], shade: 0.94, uvSeed: 3116 },
        { pos: [-1.66, 0.96, -0.07], size: [0.12, 1.54, 2.1], shade: 0.95, uvSeed: 3117 },
        { pos: [1.66, 0.96, -0.07], size: [0.12, 1.54, 2.1], shade: 0.95, uvSeed: 3118 },
        // 正面腰板（左右）
        { pos: [-1.14, 0.56, 1.02], size: [0.96, 0.72, 0.11], shade: 0.97, uvSeed: 3119 },
        { pos: [1.14, 0.56, 1.02], size: [0.96, 0.72, 0.11], shade: 0.97, uvSeed: 3120 },
        // 軒桁・暖簾掛け棒
        { pos: [0, 2.02, 1.02], size: [3.48, 0.14, 0.15], shade: 1.0, uvSeed: 3121 },
        { pos: [0, 2.02, -1.16], size: [3.48, 0.14, 0.15], shade: 0.98, uvSeed: 3122 },
        { pos: [0, 1.72, 1.18], size: [1.32, 0.045, 0.045], shade: 1.02, uvSeed: 3123 },
      ];

      const shikkuiTrimBlocks: BlockSpec[] = [
        // 上部漆喰壁・切妻妻壁・左右の卯建（うだつ）袖壁
        { pos: [0, 1.84, -1.15], size: [3.26, 0.34, 0.13], shade: 1.0, uvSeed: 3130 },
        { pos: [0, 1.84, 1.01], size: [3.26, 0.28, 0.13], shade: 1.01, uvSeed: 3131 },
        { pos: [-1.65, 1.84, -0.07], size: [0.13, 0.34, 2.12], shade: 1.0, uvSeed: 3132 },
        { pos: [1.65, 1.84, -0.07], size: [0.13, 0.34, 2.12], shade: 1.0, uvSeed: 3133 },
        // 卯建（防火袖壁）
        { pos: [-1.74, 1.62, 1.04], size: [0.18, 1.12, 0.44], shade: 1.02, uvSeed: 3134 },
        { pos: [1.74, 1.62, 1.04], size: [0.18, 1.12, 0.44], shade: 1.02, uvSeed: 3135 },
        // 切妻三角部
        { pos: [-1.65, 2.24, -0.07], size: [0.12, 0.28, 1.54], shade: 1.01, uvSeed: 3136 },
        { pos: [1.65, 2.24, -0.07], size: [0.12, 0.28, 1.54], shade: 1.01, uvSeed: 3137 },
        { pos: [-1.65, 2.48, -0.07], size: [0.12, 0.2, 0.84], shade: 1.03, uvSeed: 3138 },
        { pos: [1.65, 2.48, -0.07], size: [0.12, 0.2, 0.84], shade: 1.03, uvSeed: 3139 },
      ];

      const woodDeckBlocks: BlockSpec[] = [
        // 揚げ見世（正面商品陳列台）＆看板板
        { pos: [-1.14, 0.72, 1.18], size: [0.98, 0.08, 0.36], shade: 1.03, uvSeed: 3140 },
        { pos: [1.14, 0.72, 1.18], size: [0.98, 0.08, 0.36], shade: 1.03, uvSeed: 3141 },
        { pos: [-1.14, 0.42, 1.24], size: [0.12, 0.56, 0.14], shade: 0.96, uvSeed: 3142 },
        { pos: [1.14, 0.42, 1.24], size: [0.12, 0.56, 0.14], shade: 0.96, uvSeed: 3143 },
        // 商家の縦看板＆横軒看板
        { pos: [-0.68, 1.28, 1.12], size: [0.22, 0.72, 0.05], shade: 1.04, uvSeed: 3144 },
        { pos: [0, 1.92, 1.12], size: [0.88, 0.24, 0.05], shade: 1.05, uvSeed: 3145 },
      ];

      const shojiLatticeBlocks: BlockSpec[] = [
        // 左右格子窓＆中央入口障子戸
        { pos: [-1.14, 1.32, 1.02], size: [0.92, 0.78, 0.08], shade: 1.0, uvSeed: 3150 },
        { pos: [1.14, 1.32, 1.02], size: [0.92, 0.78, 0.08], shade: 1.0, uvSeed: 3151 },
        { pos: [0, 0.98, 0.94], size: [1.12, 1.54, 0.08], shade: 0.98, uvSeed: 3152 },
      ];

      const norenIndigoBlocks: BlockSpec[] = [
        // 4連の紺暖簾（のれん）
        ...[-0.44, -0.15, 0.15, 0.44].map((x, idx) => ({
          pos: [x, 1.4, 1.18] as [number, number, number],
          size: [0.25, 0.62, 0.035] as [number, number, number],
          rot: [-0.04, 0, 0] as [number, number, number],
          shade: idx % 2 === 0 ? 1.0 : 0.96,
          uvSeed: 3160 + idx,
        })),
      ];

      const kawaraRoofBlocks: BlockSpec[] = [
        // 本瓦切妻大屋根＋卯建小屋根＋正面下屋庇
        { pos: [0, 2.16, -0.07], size: [3.82, 0.11, 2.66], shade: 0.96, uvSeed: 3170 },
        { pos: [0, 2.31, -0.07], size: [3.78, 0.13, 2.08], shade: 0.99, uvSeed: 3171 },
        { pos: [0, 2.47, -0.07], size: [3.74, 0.13, 1.46], shade: 1.02, uvSeed: 3172 },
        { pos: [0, 2.63, -0.07], size: [3.7, 0.12, 0.84], shade: 1.05, uvSeed: 3173 },
        { pos: [0, 2.78, -0.07], size: [3.74, 0.14, 0.24], shade: 1.07, uvSeed: 3174 },
        // 正面下屋庇
        { pos: [0, 1.78, 1.28], size: [3.44, 0.09, 0.56], rot: [0.18, 0, 0], shade: 0.98, uvSeed: 3175 },
        // 卯建屋根
        { pos: [-1.74, 2.18, 1.04], size: [0.22, 0.09, 0.5], rot: [0.16, 0, 0], shade: 1.02, uvSeed: 3176 },
        { pos: [1.74, 2.18, 1.04], size: [0.22, 0.09, 0.5], rot: [0.16, 0, 0], shade: 1.02, uvSeed: 3177 },
      ];

      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 1.0),
        cedarWalls: buildMergedBlocks(cedarWallsBlocks, 1.05),
        shikkuiTrim: buildMergedBlocks(shikkuiTrimBlocks, 1.0),
        woodDeck: buildMergedBlocks(woodDeckBlocks, 1.2),
        shojiLattice: buildMergedBlocks(shojiLatticeBlocks, 1.25),
        norenIndigo: buildMergedBlocks(norenIndigoBlocks, 1.3),
        kawaraRoof: buildMergedBlocks(kawaraRoofBlocks, 1.05),
      };
    },

    daihachiguruma: () => {
      // === 38. 大八車 (江戸荷車・全長2.45m(Z) × 幅1.28m(X) × 高1.02m・+Z前) ===
      const woodFrameBlocks: BlockSpec[] = [
        // 荷台縦框（長柄〜後方）＋前支え脚（傾き姿勢で接地）
        { pos: [-0.38, 0.42, 0.08], size: [0.09, 0.09, 2.28], rot: [0.14, 0, 0], shade: 0.98, uvSeed: 3201 },
        { pos: [0.38, 0.42, 0.08], size: [0.09, 0.09, 2.28], rot: [0.14, 0, 0], shade: 0.98, uvSeed: 3202 },
        // 横桟・荷台床板
        ...[-0.82, -0.44, -0.06, 0.32].map((z, idx) => ({
          pos: [0, 0.46 - z * 0.14, z] as [number, number, number],
          size: [0.84, 0.06, 0.28] as [number, number, number],
          rot: [0.14, 0, 0] as [number, number, number],
          shade: 1.02,
          uvSeed: 3205 + idx,
        })),
        // 前握り横棒＆接地脚
        { pos: [0, 0.27, 1.18], size: [0.84, 0.06, 0.07], shade: 1.0, uvSeed: 3210 },
        { pos: [-0.38, 0.14, 0.88], size: [0.07, 0.28, 0.07], shade: 0.94, uvSeed: 3211 },
        { pos: [0.38, 0.14, 0.88], size: [0.07, 0.28, 0.07], shade: 0.94, uvSeed: 3212 },
        // 車軸
        { pos: [0, 0.44, -0.22], size: [1.24, 0.09, 0.09], shade: 0.95, uvSeed: 3213 },
      ];

      const wheelSegCount = 12;
      const wheelRadius = 0.41;
      const wheelsBlocks: BlockSpec[] = [];
      const ironRimBlocks: BlockSpec[] = [];
      for (const sideX of [-0.56, 0.56]) {
        // ハブ（轂）
        wheelsBlocks.push({ pos: [sideX, 0.44, -0.22], size: [0.14, 0.18, 0.18], shade: 0.94, uvSeed: 3220 });
        ironRimBlocks.push({ pos: [sideX * 1.12, 0.44, -0.22], size: [0.04, 0.12, 0.12], shade: 1.0, uvSeed: 3221 });
        for (let i = 0; i < wheelSegCount; i++) {
          const a = (i / wheelSegCount) * Math.PI * 2;
          const wy = 0.44 + Math.cos(a) * wheelRadius;
          const wz = -0.22 + Math.sin(a) * wheelRadius;
          wheelsBlocks.push({
            pos: [sideX, wy, wz],
            size: [0.075, 0.07, 0.24],
            rot: [-a, 0, 0],
            shade: 0.98,
            uvSeed: 3225 + i,
          });
          ironRimBlocks.push({
            pos: [sideX, 0.44 + Math.cos(a) * (wheelRadius + 0.03), -0.22 + Math.sin(a) * (wheelRadius + 0.03)],
            size: [0.08, 0.025, 0.25],
            rot: [-a, 0, 0],
            shade: 1.02,
            uvSeed: 3240 + i,
          });
        }
        // スポーク（8本）
        for (let s = 0; s < 4; s++) {
          const sa = (s / 4) * Math.PI;
          wheelsBlocks.push({
            pos: [sideX, 0.44, -0.22],
            size: [0.05, 0.78, 0.055],
            rot: [sa, 0, 0],
            shade: 1.0,
            uvSeed: 3260 + s,
          });
        }
      }

      const cargoStrawBlocks: BlockSpec[] = [
        // 積荷の米俵（2段）＋木箱
        { pos: [-0.16, 0.67, -0.28], size: [0.34, 0.3, 0.68], rot: [0.14, 0, 0], shade: 1.0, uvSeed: 3270 },
        { pos: [0.2, 0.67, -0.28], size: [0.34, 0.3, 0.68], rot: [0.14, 0, 0], shade: 0.97, uvSeed: 3271 },
        { pos: [0.02, 0.93, -0.26], size: [0.34, 0.28, 0.66], rot: [0.14, 0, 0], shade: 1.03, uvSeed: 3272 },
        { pos: [0, 0.56, 0.24], size: [0.56, 0.24, 0.34], rot: [0.14, 0, 0], shade: 0.92, uvSeed: 3273 },
      ];

      const ropeBlocks: BlockSpec[] = [
        // 米俵の縄箍
        { pos: [-0.16, 0.67, -0.44], size: [0.36, 0.32, 0.05], rot: [0.14, 0, 0], shade: 1.0, uvSeed: 3280 },
        { pos: [-0.16, 0.67, -0.12], size: [0.36, 0.32, 0.05], rot: [0.14, 0, 0], shade: 1.0, uvSeed: 3281 },
        { pos: [0.2, 0.67, -0.44], size: [0.36, 0.32, 0.05], rot: [0.14, 0, 0], shade: 1.0, uvSeed: 3282 },
        { pos: [0.2, 0.67, -0.12], size: [0.36, 0.32, 0.05], rot: [0.14, 0, 0], shade: 1.0, uvSeed: 3283 },
        { pos: [0.02, 0.93, -0.42], size: [0.36, 0.3, 0.05], rot: [0.14, 0, 0], shade: 1.0, uvSeed: 3284 },
        { pos: [0.02, 0.93, -0.1], size: [0.36, 0.3, 0.05], rot: [0.14, 0, 0], shade: 1.0, uvSeed: 3285 },
      ];

      return {
        woodFrame: buildMergedBlocks(woodFrameBlocks, 1.2),
        wheels: buildMergedBlocks(wheelsBlocks, 1.1),
        ironRim: buildMergedBlocks(ironRimBlocks, 1.4),
        cargoStraw: buildMergedBlocks(cargoStrawBlocks, 1.35),
        rope: buildMergedBlocks(ropeBlocks, 1.5),
      };
    },

    ojizo: () => {
      // === 39. お地蔵様・小祠 (路傍の石造地蔵と木製祠・幅1.26m × 奥行1.16m × 高1.72m・+Z正面) ===
      const stoneBaseBlocks: BlockSpec[] = [
        // 基礎敷石・二段蓮華台座・賽銭鉢・拝石
        { pos: [0, 0.07, -0.02], size: [1.14, 0.14, 1.02], shade: 0.94, uvSeed: 3301 },
        { pos: [0, 0.21, -0.04], size: [0.78, 0.16, 0.7], shade: 0.98, uvSeed: 3302 },
        { pos: [0, 0.35, -0.04], size: [0.54, 0.12, 0.48], shade: 1.02, uvSeed: 3303 },
        { pos: [0, 0.12, 0.56], size: [0.64, 0.1, 0.26], shade: 0.99, uvSeed: 3304 },
        { pos: [0, 0.24, 0.36], size: [0.24, 0.14, 0.22], shade: 0.96, uvSeed: 3305 },
      ];

      const jizoStoneBlocks: BlockSpec[] = [
        // お地蔵様本体（法衣・合掌手・丸頭・光背）
        { pos: [0, 0.62, -0.04], size: [0.34, 0.42, 0.28], shade: 0.98, uvSeed: 3310 },
        { pos: [0, 0.66, 0.09], size: [0.18, 0.2, 0.12], shade: 1.02, uvSeed: 3311 },
        { pos: [0, 0.94, -0.03], size: [0.24, 0.24, 0.24], shade: 1.04, uvSeed: 3312 },
        { pos: [0, 1.05, -0.03], size: [0.18, 0.07, 0.18], shade: 1.04, uvSeed: 3313 },
        // 光背（背後の石彫後光）
        { pos: [0, 0.84, -0.2], size: [0.46, 0.72, 0.08], shade: 0.95, uvSeed: 3314 },
      ];

      const clothCrimsonBlocks: BlockSpec[] = [
        // 赤い前垂れ（よだれかけ）＆赤い頭巾
        { pos: [0, 0.76, 0.115], size: [0.28, 0.22, 0.04], shade: 1.02, uvSeed: 3320 },
        { pos: [0, 0.62, 0.115], size: [0.22, 0.12, 0.04], shade: 1.0, uvSeed: 3321 },
        { pos: [0, 1.06, -0.03], size: [0.25, 0.08, 0.25], shade: 1.03, uvSeed: 3322 },
      ];

      const shrineWoodBlocks: BlockSpec[] = [
        // 小祠の木組（4本柱＋腰格子＋桁）
        { pos: [-0.46, 0.74, 0.32], size: [0.09, 1.2, 0.09], shade: 0.98, uvSeed: 3330 },
        { pos: [0.46, 0.74, 0.32], size: [0.09, 1.2, 0.09], shade: 0.98, uvSeed: 3331 },
        { pos: [-0.46, 0.74, -0.4], size: [0.09, 1.2, 0.09], shade: 0.95, uvSeed: 3332 },
        { pos: [0.46, 0.74, -0.4], size: [0.09, 1.2, 0.09], shade: 0.95, uvSeed: 3333 },
        { pos: [0, 0.72, -0.4], size: [0.86, 1.08, 0.07], shade: 0.94, uvSeed: 3334 },
        { pos: [-0.46, 0.42, -0.04], size: [0.07, 0.56, 0.66], shade: 0.96, uvSeed: 3335 },
        { pos: [0.46, 0.42, -0.04], size: [0.07, 0.56, 0.66], shade: 0.96, uvSeed: 3336 },
        { pos: [0, 1.32, 0.32], size: [1.02, 0.09, 0.1], shade: 1.0, uvSeed: 3337 },
        { pos: [0, 1.32, -0.4], size: [1.02, 0.09, 0.1], shade: 1.0, uvSeed: 3338 },
      ];

      const kawaraRoofBlocks: BlockSpec[] = [
        // 祠の本瓦切妻小屋根
        { pos: [0, 1.4, -0.04], size: [1.26, 0.08, 1.06], shade: 0.97, uvSeed: 3340 },
        { pos: [0, 1.49, -0.04], size: [1.22, 0.09, 0.74], shade: 1.01, uvSeed: 3341 },
        { pos: [0, 1.58, -0.04], size: [1.18, 0.08, 0.42], shade: 1.04, uvSeed: 3342 },
        { pos: [0, 1.66, -0.04], size: [1.24, 0.09, 0.14], shade: 1.07, uvSeed: 3343 },
      ];

      const bambooVaseBlocks: BlockSpec[] = [
        // 花立て竹筒（左右）
        { pos: [-0.3, 0.24, 0.36], size: [0.09, 0.24, 0.09], shade: 1.0, uvSeed: 3350 },
        { pos: [0.3, 0.24, 0.36], size: [0.09, 0.24, 0.09], shade: 1.0, uvSeed: 3351 },
      ];

      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 1.05),
        jizoStone: buildMergedBlocks(jizoStoneBlocks, 1.25),
        clothCrimson: buildMergedBlocks(clothCrimsonBlocks, 1.35),
        shrineWood: buildMergedBlocks(shrineWoodBlocks, 1.15),
        kawaraRoof: buildMergedBlocks(kawaraRoofBlocks, 1.1),
        bambooVase: buildMergedBlocks(bambooVaseBlocks, 1.3),
      };
    },

    goyoChochin: () => {
      // === 40. 御用・高張提灯 (木戸・番屋脇向け自立型高張提灯・幅0.68m × 奥行0.78m × 高2.48m・+Z前) ===
      const stoneBaseBlocks: BlockSpec[] = [
        // 礎石（沓石）
        { pos: [0, 0.09, 0], size: [0.44, 0.18, 0.44], shade: 0.96, uvSeed: 3401 },
        { pos: [0, 0.21, 0], size: [0.3, 0.1, 0.3], shade: 1.0, uvSeed: 3402 },
      ];

      const woodStandBlocks: BlockSpec[] = [
        // 主柱・方杖・横腕木・笠木
        { pos: [0, 1.32, 0], size: [0.1, 2.26, 0.1], shade: 0.98, uvSeed: 3410 },
        { pos: [0, 2.41, 0.18], size: [0.09, 0.09, 0.54], shade: 1.0, uvSeed: 3411 },
        { pos: [0, 2.18, 0.14], size: [0.07, 0.07, 0.38], rot: [-0.68, 0, 0], shade: 0.96, uvSeed: 3412 },
        { pos: [0, 2.48, 0.02], size: [0.18, 0.06, 0.22], shade: 1.03, uvSeed: 3413 },
      ];

      const ironTrimBlocks: BlockSpec[] = [
        // 竿の鉄箍・吊り鉤・提灯上下の黒漆口輪
        { pos: [0, 0.42, 0], size: [0.125, 0.06, 0.125], shade: 1.0, uvSeed: 3420 },
        { pos: [0, 2.34, 0], size: [0.125, 0.06, 0.125], shade: 1.0, uvSeed: 3421 },
        { pos: [0, 2.31, 0.34], size: [0.04, 0.12, 0.04], shade: 1.02, uvSeed: 3422 },
        // 高張提灯の上下黒口輪
        { pos: [0, 2.22, 0.34], size: [0.22, 0.055, 0.22], shade: 1.0, uvSeed: 3423 },
        { pos: [0, 1.72, 0.34], size: [0.22, 0.055, 0.22], shade: 1.0, uvSeed: 3424 },
      ];

      const lanternGlowBlocks: BlockSpec[] = [
        // 縦長円筒形の高張提灯火袋
        { pos: [0, 1.97, 0.34], size: [0.26, 0.44, 0.26], shade: 1.0, uvSeed: 3430 },
      ];

      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 1.05),
        woodStand: buildMergedBlocks(woodStandBlocks, 1.15),
        ironTrim: buildMergedBlocks(ironTrimBlocks, 1.4),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.3),
      };
    },

    sobaYatai: () => {
      // === 41. 蕎麦屋台 (夜鷹そば・二八そば荷車屋台＋客床几・幅2.0m × 奥行1.48m × 高2.26m・+Z客席側) ===
      const woodCartBlocks: BlockSpec[] = [
        // 屋台本体台車・腰板・カウンター・4隅柱・引き手棒・車輪
        { pos: [0, 0.34, -0.08], size: [1.52, 0.12, 0.78], shade: 0.96, uvSeed: 3501 },
        { pos: [0, 0.64, -0.08], size: [1.44, 0.54, 0.72], shade: 0.94, uvSeed: 3502 },
        { pos: [0, 0.93, -0.04], size: [1.62, 0.07, 0.88], shade: 1.03, uvSeed: 3503 },
        // 4隅屋根支柱
        { pos: [-0.72, 1.44, 0.28], size: [0.08, 1.04, 0.08], shade: 0.98, uvSeed: 3504 },
        { pos: [0.72, 1.44, 0.28], size: [0.08, 1.04, 0.08], shade: 0.98, uvSeed: 3505 },
        { pos: [-0.72, 1.44, -0.42], size: [0.08, 1.04, 0.08], shade: 0.96, uvSeed: 3506 },
        { pos: [0.72, 1.44, -0.42], size: [0.08, 1.04, 0.08], shade: 0.96, uvSeed: 3507 },
        // 屋台車輪（左右2輪・接地）
        { pos: [-0.84, 0.24, -0.08], size: [0.07, 0.48, 0.48], shade: 0.95, uvSeed: 3508 },
        { pos: [0.84, 0.24, -0.08], size: [0.07, 0.48, 0.48], shade: 0.95, uvSeed: 3509 },
        // 引き手棒（左方向）
        { pos: [-0.94, 0.46, 0.14], size: [0.46, 0.06, 0.06], rot: [0, 0, -0.25], shade: 1.0, uvSeed: 3510 },
        { pos: [-0.94, 0.46, -0.3], size: [0.46, 0.06, 0.06], rot: [0, 0, -0.25], shade: 1.0, uvSeed: 3511 },
        // 正面客用床几（長椅子）
        { pos: [0, 0.36, 0.66], size: [1.46, 0.07, 0.32], shade: 1.04, uvSeed: 3512 },
        { pos: [-0.54, 0.18, 0.66], size: [0.08, 0.34, 0.26], shade: 0.96, uvSeed: 3513 },
        { pos: [0.54, 0.18, 0.66], size: [0.08, 0.34, 0.26], shade: 0.96, uvSeed: 3514 },
        // 提灯掛け腕木
        { pos: [0.76, 1.88, 0.38], size: [0.06, 0.06, 0.26], shade: 1.0, uvSeed: 3515 },
      ];

      const roofBlocks: BlockSpec[] = [
        // 板葺き切妻屋台屋根
        { pos: [0, 1.98, -0.06], size: [1.86, 0.08, 1.08], shade: 0.96, uvSeed: 3520 },
        { pos: [0, 2.07, -0.06], size: [1.82, 0.09, 0.72], shade: 1.0, uvSeed: 3521 },
        { pos: [0, 2.16, -0.06], size: [1.84, 0.09, 0.32], shade: 1.04, uvSeed: 3522 },
      ];

      const norenBlocks: BlockSpec[] = [
        // 屋台正面の短い紺暖簾（3連）
        ...[-0.44, 0, 0.44].map((x, idx) => ({
          pos: [x, 1.78, 0.34] as [number, number, number],
          size: [0.4, 0.32, 0.03] as [number, number, number],
          shade: idx % 2 === 0 ? 1.0 : 0.96,
          uvSeed: 3530 + idx,
        })),
      ];

      const ironKettleBlocks: BlockSpec[] = [
        // 羽釜（湯煎釜）＋竈縁＋車輪鉄輪
        { pos: [-0.42, 1.04, -0.06], size: [0.44, 0.18, 0.44], shade: 0.98, uvSeed: 3540 },
        { pos: [-0.42, 1.15, -0.06], size: [0.34, 0.06, 0.34], shade: 1.04, uvSeed: 3541 },
        { pos: [-0.84, 0.24, -0.08], size: [0.08, 0.51, 0.51], shade: 0.95, uvSeed: 3542 },
        { pos: [0.84, 0.24, -0.08], size: [0.08, 0.51, 0.51], shade: 0.95, uvSeed: 3543 },
      ];

      const bowlsPropsBlocks: BlockSpec[] = [
        // 蕎麦どんぶり（積み重ね＆提供用）＋薬味小箱
        { pos: [0.22, 1.03, 0.08], size: [0.18, 0.12, 0.18], shade: 1.02, uvSeed: 3550 },
        { pos: [0.46, 1.03, 0.08], size: [0.18, 0.12, 0.18], shade: 1.0, uvSeed: 3551 },
        { pos: [0.46, 1.15, 0.08], size: [0.16, 0.1, 0.16], shade: 1.03, uvSeed: 3552 },
        { pos: [0.18, 1.02, -0.22], size: [0.32, 0.12, 0.2], shade: 0.98, uvSeed: 3553 },
      ];

      const lanternGlowBlocks: BlockSpec[] = [
        // 屋台軒先の夜鷹そば提灯
        { pos: [0.78, 1.64, 0.44], size: [0.2, 0.34, 0.2], shade: 1.0, uvSeed: 3560 },
      ];

      return {
        woodCart: buildMergedBlocks(woodCartBlocks, 1.15),
        roof: buildMergedBlocks(roofBlocks, 1.1),
        noren: buildMergedBlocks(norenBlocks, 1.3),
        ironKettle: buildMergedBlocks(ironKettleBlocks, 1.4),
        bowlsProps: buildMergedBlocks(bowlsPropsBlocks, 1.35),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.3),
      };
    },

    katsugiYatai: () => {
      // === 42. 担ぎ屋台 (天秤棒担ぎ商い屋台・幅2.05m × 奥行0.82m × 高1.42m・+Z前) ===
      const poleBambooBlocks: BlockSpec[] = [
        // しなり竹天秤棒＋肩当て当て布巻
        { pos: [0, 1.24, 0], size: [2.02, 0.075, 0.075], shade: 1.0, uvSeed: 3601 },
        { pos: [-0.62, 1.23, 0], size: [0.5, 0.085, 0.085], shade: 0.96, uvSeed: 3602 },
        { pos: [0.62, 1.23, 0], size: [0.5, 0.085, 0.085], shade: 0.96, uvSeed: 3603 },
      ];

      const cabinetWoodBlocks: BlockSpec[] = [
        // 左荷箱（引き出し段付き戸棚＋接地脚）
        { pos: [-0.62, 0.42, 0], size: [0.56, 0.64, 0.52], shade: 0.98, uvSeed: 3610 },
        { pos: [-0.62, 0.06, 0.2], size: [0.48, 0.12, 0.08], shade: 0.93, uvSeed: 3611 },
        { pos: [-0.62, 0.06, -0.2], size: [0.48, 0.12, 0.08], shade: 0.93, uvSeed: 3612 },
        // 右荷箱（湯沸かし・調理台枠＋接地脚）
        { pos: [0.62, 0.42, 0], size: [0.56, 0.64, 0.52], shade: 0.97, uvSeed: 3613 },
        { pos: [0.62, 0.06, 0.2], size: [0.48, 0.12, 0.08], shade: 0.93, uvSeed: 3614 },
        { pos: [0.62, 0.06, -0.2], size: [0.48, 0.12, 0.08], shade: 0.93, uvSeed: 3615 },
      ];

      const ropeBlocks: BlockSpec[] = [
        // 左右荷箱を天秤棒へ吊るす麻縄4組
        ...[-0.82, -0.42, 0.42, 0.82].flatMap((x, idx) => [
          { pos: [x, 0.96, 0.14] as [number, number, number], size: [0.04, 0.58, 0.04] as [number, number, number], rot: [0.22, 0, 0] as [number, number, number], shade: 1.0, uvSeed: 3620 + idx * 2 },
          { pos: [x, 0.96, -0.14] as [number, number, number], size: [0.04, 0.58, 0.04] as [number, number, number], rot: [-0.22, 0, 0] as [number, number, number], shade: 1.0, uvSeed: 3621 + idx * 2 },
        ]),
      ];

      const ironTrimBlocks: BlockSpec[] = [
        // 引き出し取っ手金具・小鍋・七輪口
        { pos: [-0.62, 0.56, 0.27], size: [0.36, 0.05, 0.03], shade: 1.0, uvSeed: 3630 },
        { pos: [-0.62, 0.36, 0.27], size: [0.36, 0.05, 0.03], shade: 1.0, uvSeed: 3631 },
        { pos: [0.62, 0.8, 0], size: [0.34, 0.14, 0.34], shade: 0.98, uvSeed: 3632 },
      ];

      const propsClothBlocks: BlockSpec[] = [
        // 商い用小皿・木蓋・布巾包み
        { pos: [-0.62, 0.78, 0.04], size: [0.42, 0.08, 0.36], shade: 1.02, uvSeed: 3640 },
        { pos: [-0.7, 0.85, 0.04], size: [0.16, 0.08, 0.16], shade: 1.05, uvSeed: 3641 },
      ];

      const lanternGlowBlocks: BlockSpec[] = [
        // 天秤棒端の小提灯
        { pos: [0.94, 1.04, 0.12], size: [0.16, 0.26, 0.16], shade: 1.0, uvSeed: 3650 },
      ];

      return {
        poleBamboo: buildMergedBlocks(poleBambooBlocks, 1.25),
        cabinetWood: buildMergedBlocks(cabinetWoodBlocks, 1.2),
        rope: buildMergedBlocks(ropeBlocks, 1.5),
        ironTrim: buildMergedBlocks(ironTrimBlocks, 1.4),
        propsCloth: buildMergedBlocks(propsClothBlocks, 1.3),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.3),
      };
    },

    furin: () => {
      // === 43. 風鈴 (軒先・庭置き木製吊り台＋揺れる江戸硝子風鈴・短冊・幅0.58m × 奥行0.64m × 高1.88m) ===
      const stoneBaseBlocks: BlockSpec[] = [
        { pos: [0, 0.07, 0], size: [0.4, 0.14, 0.4], shade: 0.96, uvSeed: 3701 },
      ];

      const woodStandBlocks: BlockSpec[] = [
        // 支柱・腕木・控え頬杖
        { pos: [0, 0.98, -0.06], size: [0.08, 1.72, 0.08], shade: 0.98, uvSeed: 3710 },
        { pos: [0, 1.82, 0.08], size: [0.07, 0.07, 0.42], shade: 1.0, uvSeed: 3711 },
        { pos: [0, 1.62, 0.05], size: [0.055, 0.055, 0.3], rot: [-0.72, 0, 0], shade: 0.95, uvSeed: 3712 },
        { pos: [0, 0.22, -0.06], size: [0.16, 0.16, 0.16], shade: 0.96, uvSeed: 3713 },
      ];

      // 以下3パートは吊り点 [0, 1.78, 0.22] を原点(0,0,0)としたローカル座標で構築し、useFrameで揺動
      const glassBellBlocks: BlockSpec[] = [
        { pos: [0, -0.1, 0], size: [0.12, 0.06, 0.12], shade: 1.04, uvSeed: 3720 },
        { pos: [0, -0.16, 0], size: [0.18, 0.1, 0.18], shade: 1.0, uvSeed: 3721 },
        { pos: [0, -0.22, 0], size: [0.2, 0.04, 0.2], shade: 0.97, uvSeed: 3722 },
      ];

      const brassPartsBlocks: BlockSpec[] = [
        // 吊り紐・舌（ぜつ：内側の鳴り玉）
        { pos: [0, -0.04, 0], size: [0.025, 0.08, 0.025], shade: 1.0, uvSeed: 3730 },
        { pos: [0, -0.22, 0], size: [0.05, 0.06, 0.05], shade: 1.06, uvSeed: 3731 },
        { pos: [0, -0.29, 0], size: [0.018, 0.1, 0.018], shade: 1.0, uvSeed: 3732 },
      ];

      const tanzakuBlocks: BlockSpec[] = [
        // 短冊（風を受けて揺れる朱短冊）
        { pos: [0, -0.45, 0], size: [0.07, 0.26, 0.015], shade: 1.02, uvSeed: 3740 },
      ];

      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 1.05),
        woodStand: buildMergedBlocks(woodStandBlocks, 1.15),
        glassBell: buildMergedBlocks(glassBellBlocks, 1.2),
        brassParts: buildMergedBlocks(brassPartsBlocks, 1.5),
        tanzaku: buildMergedBlocks(tanzakuBlocks, 1.35),
      };
    },

    izakaya: () => {
      // === 44. 居酒屋・茶屋 (赤提灯・暖簾・菰樽・縁台毛氈＆団子・幅4.2m × 奥行3.15m × 高3.05m・+Z正面) ===
      const stoneBaseBlocks: BlockSpec[] = [
        { pos: [0, 0.1, -0.14], size: [3.82, 0.2, 2.38], shade: 0.94, uvSeed: 3801 },
        { pos: [0, 0.04, 1.34], size: [3.6, 0.08, 0.72], shade: 0.98, uvSeed: 3802 },
      ];

      const cedarWallsBlocks: BlockSpec[] = [
        // 柱（正面3スパン＋背面）
        ...[-1.78, -0.58, 0.62, 1.78].map((x, idx) => ({
          pos: [x, 1.12, 0.96] as [number, number, number],
          size: [0.13, 1.88, 0.13] as [number, number, number],
          shade: 0.98,
          uvSeed: 3810 + idx,
        })),
        { pos: [-1.78, 1.12, -1.24], size: [0.13, 1.88, 0.13], shade: 0.95, uvSeed: 3814 },
        { pos: [1.78, 1.12, -1.24], size: [0.13, 1.88, 0.13], shade: 0.95, uvSeed: 3815 },
        // 背面・左右下見板壁
        { pos: [0, 0.96, -1.24], size: [3.48, 1.54, 0.12], shade: 0.94, uvSeed: 3816 },
        { pos: [-1.78, 0.96, -0.14], size: [0.12, 1.54, 2.1], shade: 0.95, uvSeed: 3817 },
        { pos: [1.78, 0.96, -0.14], size: [0.12, 1.54, 2.1], shade: 0.95, uvSeed: 3818 },
        // 軒桁・赤提灯吊り腕木
        { pos: [0, 2.02, 0.96], size: [3.74, 0.14, 0.15], shade: 1.0, uvSeed: 3819 },
        { pos: [0, 2.02, -1.24], size: [3.74, 0.14, 0.15], shade: 0.98, uvSeed: 3820 },
        { pos: [1.46, 1.88, 1.14], size: [0.07, 0.07, 0.34], shade: 1.0, uvSeed: 3821 },
        // 正面カウンター腰板（左側）
        { pos: [-1.18, 0.56, 0.96], size: [1.08, 0.72, 0.11], shade: 0.97, uvSeed: 3822 },
      ];

      const shikkuiTrimBlocks: BlockSpec[] = [
        // 上部漆喰帯＆切妻妻壁
        { pos: [0, 1.84, -1.23], size: [3.5, 0.34, 0.13], shade: 1.0, uvSeed: 3830 },
        { pos: [0, 1.84, 0.95], size: [3.5, 0.28, 0.13], shade: 1.01, uvSeed: 3831 },
        { pos: [-1.77, 1.84, -0.14], size: [0.13, 0.34, 2.12], shade: 1.0, uvSeed: 3832 },
        { pos: [1.77, 1.84, -0.14], size: [0.13, 0.34, 2.12], shade: 1.0, uvSeed: 3833 },
        { pos: [-1.77, 2.24, -0.14], size: [0.12, 0.28, 1.56], shade: 1.01, uvSeed: 3834 },
        { pos: [1.77, 2.24, -0.14], size: [0.12, 0.28, 1.56], shade: 1.01, uvSeed: 3835 },
        { pos: [-1.77, 2.48, -0.14], size: [0.12, 0.2, 0.86], shade: 1.03, uvSeed: 3836 },
        { pos: [1.77, 2.48, -0.14], size: [0.12, 0.2, 0.86], shade: 1.03, uvSeed: 3837 },
      ];

      const woodDeckBlocks: BlockSpec[] = [
        // 店頭渡しカウンター＆屋外縁台（腰掛け）＆お品書き木札
        { pos: [-1.18, 0.9, 1.04], size: [1.14, 0.08, 0.28], shade: 1.02, uvSeed: 3840 },
        // 屋外縁台（右側・+Z）
        { pos: [0.84, 0.38, 1.38], size: [1.62, 0.08, 0.56], shade: 1.03, uvSeed: 3841 },
        { pos: [0.22, 0.2, 1.38], size: [0.1, 0.34, 0.44], shade: 0.96, uvSeed: 3842 },
        { pos: [1.46, 0.2, 1.38], size: [0.1, 0.34, 0.44], shade: 0.96, uvSeed: 3843 },
        // 酒樽置き台＆お品書き木札
        { pos: [-1.36, 0.24, 1.34], size: [0.88, 0.1, 0.52], shade: 0.95, uvSeed: 3844 },
        { pos: [1.18, 1.38, 1.04], size: [0.36, 0.56, 0.05], shade: 1.05, uvSeed: 3845 },
      ];

      const shojiLatticeBlocks: BlockSpec[] = [
        // 店内格子引き戸・窓障子
        { pos: [-1.18, 1.34, 0.96], size: [1.04, 0.74, 0.08], shade: 1.0, uvSeed: 3850 },
        { pos: [0.02, 0.98, 0.88], size: [1.1, 1.54, 0.08], shade: 0.98, uvSeed: 3851 },
        { pos: [1.2, 1.24, 0.96], size: [1.0, 0.94, 0.08], shade: 1.0, uvSeed: 3852 },
      ];

      const kawaraRoofBlocks: BlockSpec[] = [
        // 本瓦切妻屋根＋深めの正面街道庇
        { pos: [0, 2.16, -0.14], size: [4.1, 0.11, 2.68], shade: 0.96, uvSeed: 3860 },
        { pos: [0, 2.31, -0.14], size: [4.06, 0.13, 2.1], shade: 0.99, uvSeed: 3861 },
        { pos: [0, 2.47, -0.14], size: [4.02, 0.13, 1.48], shade: 1.02, uvSeed: 3862 },
        { pos: [0, 2.63, -0.14], size: [3.98, 0.12, 0.86], shade: 1.05, uvSeed: 3863 },
        { pos: [0, 2.78, -0.14], size: [4.02, 0.14, 0.24], shade: 1.07, uvSeed: 3864 },
        { pos: [0, 1.78, 1.22], size: [3.74, 0.09, 0.62], rot: [0.18, 0, 0], shade: 0.98, uvSeed: 3865 },
      ];

      const clothIndigoBlocks: BlockSpec[] = [
        // 入口紺暖簾（3連）
        ...[-0.32, 0.02, 0.36].map((x, idx) => ({
          pos: [x, 1.42, 1.12] as [number, number, number],
          size: [0.3, 0.58, 0.035] as [number, number, number],
          rot: [-0.04, 0, 0] as [number, number, number],
          shade: idx % 2 === 0 ? 1.0 : 0.96,
          uvSeed: 3870 + idx,
        })),
      ];

      const clothCrimsonBlocks: BlockSpec[] = [
        // 茶屋・居酒屋定番の赤い縁台毛氈（もうせん）
        { pos: [0.84, 0.435, 1.38], size: [1.56, 0.04, 0.54], shade: 1.02, uvSeed: 3880 },
        { pos: [0.84, 0.36, 1.66], size: [1.56, 0.16, 0.03], shade: 0.97, uvSeed: 3881 },
      ];

      const sakeBarrelsBlocks: BlockSpec[] = [
        // 店頭の菰樽（こもだる・酒樽2段）
        { pos: [-1.54, 0.46, 1.34], size: [0.36, 0.36, 0.36], shade: 1.0, uvSeed: 3890 },
        { pos: [-1.14, 0.46, 1.34], size: [0.36, 0.36, 0.36], shade: 0.97, uvSeed: 3891 },
        { pos: [-1.34, 0.82, 1.34], size: [0.35, 0.35, 0.35], shade: 1.03, uvSeed: 3892 },
      ];

      const ropeBlocks: BlockSpec[] = [
        // 菰樽の縄締め帯
        { pos: [-1.54, 0.36, 1.34], size: [0.38, 0.045, 0.38], shade: 1.0, uvSeed: 3900 },
        { pos: [-1.54, 0.56, 1.34], size: [0.38, 0.045, 0.38], shade: 1.0, uvSeed: 3901 },
        { pos: [-1.14, 0.36, 1.34], size: [0.38, 0.045, 0.38], shade: 1.0, uvSeed: 3902 },
        { pos: [-1.14, 0.56, 1.34], size: [0.38, 0.045, 0.38], shade: 1.0, uvSeed: 3903 },
        { pos: [-1.34, 0.72, 1.34], size: [0.37, 0.045, 0.37], shade: 1.0, uvSeed: 3904 },
        { pos: [-1.34, 0.92, 1.34], size: [0.37, 0.045, 0.37], shade: 1.0, uvSeed: 3905 },
      ];

      const dangoTrayBlocks: BlockSpec[] = [
        // 縁台の上の団子＆湯呑み
        { pos: [0.66, 0.51, 1.38], size: [0.06, 0.05, 0.06], shade: 1.04, uvSeed: 3910 },
        { pos: [0.74, 0.51, 1.38], size: [0.06, 0.05, 0.06], shade: 1.0, uvSeed: 3911 },
        { pos: [0.82, 0.51, 1.38], size: [0.06, 0.05, 0.06], shade: 1.02, uvSeed: 3912 },
        { pos: [1.14, 0.52, 1.34], size: [0.08, 0.08, 0.08], shade: 1.0, uvSeed: 3913 },
      ];

      const lacquerTrayBlocks: BlockSpec[] = [
        // お盆＆徳利（とっくり）
        { pos: [0.74, 0.47, 1.38], size: [0.3, 0.03, 0.22], shade: 1.0, uvSeed: 3920 },
        { pos: [1.06, 0.54, 1.42], size: [0.09, 0.16, 0.09], shade: 1.02, uvSeed: 3921 },
      ];

      const redLanternBlocks: BlockSpec[] = [
        // 居酒屋軒先の赤提灯
        { pos: [1.46, 1.58, 1.24], size: [0.24, 0.42, 0.24], shade: 1.0, uvSeed: 3930 },
      ];

      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 1.0),
        cedarWalls: buildMergedBlocks(cedarWallsBlocks, 1.05),
        shikkuiTrim: buildMergedBlocks(shikkuiTrimBlocks, 1.0),
        woodDeck: buildMergedBlocks(woodDeckBlocks, 1.2),
        shojiLattice: buildMergedBlocks(shojiLatticeBlocks, 1.25),
        kawaraRoof: buildMergedBlocks(kawaraRoofBlocks, 1.05),
        clothIndigo: buildMergedBlocks(clothIndigoBlocks, 1.3),
        clothCrimson: buildMergedBlocks(clothCrimsonBlocks, 1.3),
        sakeBarrels: buildMergedBlocks(sakeBarrelsBlocks, 1.35),
        rope: buildMergedBlocks(ropeBlocks, 1.5),
        dangoTray: buildMergedBlocks(dangoTrayBlocks, 1.4),
        lacquerTray: buildMergedBlocks(lacquerTrayBlocks, 1.4),
        redLantern: buildMergedBlocks(redLanternBlocks, 1.3),
      };
    },

    doshin: () => {
      // === 45. 同心 (八丁堀の町方同心・藍紋付羽織＋墨袴＋十手＋大小二本差し・+Z向き) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.14, 0.02, 0.04], size: [0.14, 0.04, 0.25], shade: 0.94, uvSeed: 4001 },
        { pos: [0.14, 0.02, 0.04], size: [0.14, 0.04, 0.25], shade: 0.94, uvSeed: 4002 },
      ];
      const hakamaBlocks: BlockSpec[] = [
        { pos: [-0.15, 0.48, 0], size: [0.25, 0.82, 0.27], shade: 0.97, uvSeed: 4010 },
        { pos: [0.15, 0.48, 0], size: [0.25, 0.82, 0.27], shade: 0.99, uvSeed: 4011 },
        { pos: [0, 0.8, 0], size: [0.49, 0.28, 0.27], shade: 1.0, uvSeed: 4012 },
      ];
      const haoriBlocks: BlockSpec[] = [
        // 藍の羽織（背中・前身頃・袖・右腕構え）
        { pos: [0, 1.08, -0.06], size: [0.49, 0.66, 0.18], shade: 0.96, uvSeed: 4020 },
        { pos: [-0.16, 1.09, 0.08], size: [0.18, 0.64, 0.14], shade: 1.0, uvSeed: 4021 },
        { pos: [0.16, 1.09, 0.08], size: [0.18, 0.64, 0.14], shade: 1.0, uvSeed: 4022 },
        { pos: [-0.32, 1.17, 0.01], size: [0.18, 0.45, 0.25], shade: 0.97, uvSeed: 4023 },
        { pos: [0.32, 1.18, 0.08], size: [0.18, 0.36, 0.28], rot: [-0.32, 0, 0], shade: 0.98, uvSeed: 4024 },
      ];
      const collarBlocks: BlockSpec[] = [
        // 白半衿・羽織紐・胸家紋・白足袋先
        { pos: [0, 1.24, 0.07], size: [0.18, 0.34, 0.13], shade: 1.0, uvSeed: 4030 },
        { pos: [0, 1.18, 0.16], size: [0.18, 0.04, 0.03], shade: 1.04, uvSeed: 4031 },
        { pos: [-0.16, 1.28, 0.16], size: [0.055, 0.055, 0.02], shade: 1.06, uvSeed: 4032 },
        { pos: [0.16, 1.28, 0.16], size: [0.055, 0.055, 0.02], shade: 1.06, uvSeed: 4033 },
        { pos: [-0.14, 0.06, 0.07], size: [0.12, 0.06, 0.18], shade: 1.02, uvSeed: 4034 },
        { pos: [0.14, 0.06, 0.07], size: [0.12, 0.06, 0.18], shade: 1.02, uvSeed: 4035 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.44, 0.01], size: [0.15, 0.1, 0.15], shade: 0.96, uvSeed: 4040 },
        { pos: [0, 1.58, 0.02], size: [0.24, 0.24, 0.24], shade: 1.0, uvSeed: 4041 },
        { pos: [0, 1.56, 0.15], size: [0.05, 0.07, 0.04], shade: 1.02, uvSeed: 4042 },
        { pos: [0, 1.71, 0.05], size: [0.14, 0.04, 0.16], shade: 0.95, uvSeed: 4043 },
        { pos: [-0.31, 0.92, 0.08], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 4044 },
        { pos: [0.31, 1.02, 0.2], size: [0.1, 0.1, 0.1], shade: 0.99, uvSeed: 4045 },
      ];
      const hairBlocks: BlockSpec[] = [
        { pos: [-0.12, 1.62, 0], size: [0.05, 0.18, 0.24], shade: 1.0, uvSeed: 4050 },
        { pos: [0.12, 1.62, 0], size: [0.05, 0.18, 0.24], shade: 1.0, uvSeed: 4051 },
        { pos: [0, 1.61, -0.1], size: [0.25, 0.22, 0.08], shade: 0.96, uvSeed: 4052 },
        { pos: [0, 1.71, -0.07], size: [0.11, 0.08, 0.08], shade: 0.98, uvSeed: 4053 },
        { pos: [0, 1.75, 0.02], size: [0.08, 0.07, 0.2], shade: 1.04, uvSeed: 4054 },
      ];
      const katanaBlocks: BlockSpec[] = [
        { pos: [-0.27, 0.94, 0.02], size: [0.06, 0.06, 0.86], rot: [0.36, 0.12, 0], shade: 0.98, uvSeed: 4060 },
        { pos: [-0.25, 0.96, 0.06], size: [0.05, 0.05, 0.54], rot: [0.26, 0.16, 0], shade: 1.02, uvSeed: 4061 },
        { pos: [-0.23, 1.07, 0.34], size: [0.09, 0.09, 0.03], rot: [0.36, 0.12, 0], shade: 1.08, uvSeed: 4062 },
      ];
      const jutteBlocks: BlockSpec[] = [
        // 右手に構えた鉄十手（棒身＋逆鉤）
        { pos: [0.32, 1.09, 0.4], size: [0.04, 0.04, 0.44], rot: [-0.42, 0, 0], shade: 1.05, uvSeed: 4070 },
        { pos: [0.32, 1.08, 0.32], size: [0.03, 0.08, 0.04], rot: [-0.42, 0, 0], shade: 1.08, uvSeed: 4071 },
      ];
      const tasselBlocks: BlockSpec[] = [
        // 十手握り尻の朱房
        { pos: [0.32, 0.93, 0.18], size: [0.05, 0.12, 0.05], shade: 1.0, uvSeed: 4075 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        hakama: buildMergedBlocks(hakamaBlocks, 1.3),
        haori: buildMergedBlocks(haoriBlocks, 1.3),
        collar: buildMergedBlocks(collarBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        katana: buildMergedBlocks(katanaBlocks, 1.6),
        jutte: buildMergedBlocks(jutteBlocks, 1.6),
        tassel: buildMergedBlocks(tasselBlocks, 1.5),
      };
    },

    okappiki: () => {
      // === 46. 岡っ引き (御用聞き・藍半纏＋白鉢巻＋朱房十手＋手提げ御用提灯・+Z向き) ===
      const sandalsBlocks: BlockSpec[] = [
        // 草鞋＆脚絆
        { pos: [-0.14, 0.025, 0.04], size: [0.13, 0.05, 0.25], shade: 0.94, uvSeed: 4101 },
        { pos: [0.14, 0.025, 0.04], size: [0.13, 0.05, 0.25], shade: 0.94, uvSeed: 4102 },
        { pos: [-0.14, 0.19, 0], size: [0.14, 0.26, 0.15], shade: 0.98, uvSeed: 4103 },
        { pos: [0.14, 0.19, 0], size: [0.14, 0.26, 0.15], shade: 0.98, uvSeed: 4104 },
      ];
      const momohikiBlocks: BlockSpec[] = [
        // 細身の股引（ももひき）
        { pos: [-0.14, 0.56, 0], size: [0.17, 0.52, 0.18], shade: 0.97, uvSeed: 4110 },
        { pos: [0.14, 0.56, 0], size: [0.17, 0.52, 0.18], shade: 0.99, uvSeed: 4111 },
        { pos: [0, 0.82, 0], size: [0.42, 0.2, 0.24], shade: 1.0, uvSeed: 4112 },
      ];
      const hantenBlocks: BlockSpec[] = [
        // 藍の半纏＋前垂れ＋左右腕
        { pos: [0, 1.13, 0], size: [0.46, 0.52, 0.26], shade: 0.98, uvSeed: 4120 },
        { pos: [0, 0.72, 0.12], size: [0.34, 0.34, 0.04], shade: 0.95, uvSeed: 4121 },
        { pos: [-0.3, 1.17, 0.06], size: [0.15, 0.38, 0.18], rot: [-0.26, 0, -0.06], shade: 0.96, uvSeed: 4122 },
        { pos: [0.3, 1.18, 0.08], size: [0.15, 0.36, 0.18], rot: [-0.36, 0, 0.06], shade: 0.96, uvSeed: 4123 },
      ];
      const headbandBlocks: BlockSpec[] = [
        // 粋な白手拭い鉢巻＋白半衿
        { pos: [0, 1.63, 0.02], size: [0.26, 0.06, 0.26], shade: 1.02, uvSeed: 4130 },
        { pos: [0, 1.62, -0.14], size: [0.1, 0.08, 0.06], shade: 0.98, uvSeed: 4131 },
        { pos: [0, 1.35, 0.11], size: [0.18, 0.16, 0.07], shade: 1.0, uvSeed: 4132 },
      ];
      const sashBlocks: BlockSpec[] = [
        // 朱色の細帯＋十手の朱房
        { pos: [0, 0.92, 0], size: [0.48, 0.09, 0.28], shade: 0.98, uvSeed: 4140 },
        { pos: [0.31, 0.95, 0.18], size: [0.05, 0.12, 0.05], shade: 1.02, uvSeed: 4141 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.43, 0.01], size: [0.15, 0.1, 0.15], shade: 0.96, uvSeed: 4150 },
        { pos: [0, 1.56, 0.02], size: [0.23, 0.23, 0.23], shade: 1.0, uvSeed: 4151 },
        { pos: [0, 1.54, 0.14], size: [0.05, 0.07, 0.04], shade: 1.02, uvSeed: 4152 },
        { pos: [0, 1.69, 0.05], size: [0.13, 0.035, 0.14], shade: 0.95, uvSeed: 4153 },
        { pos: [-0.31, 0.98, 0.17], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 4154 },
        { pos: [0.31, 1.02, 0.2], size: [0.1, 0.1, 0.1], shade: 0.99, uvSeed: 4155 },
      ];
      const hairBlocks: BlockSpec[] = [
        { pos: [-0.115, 1.58, 0], size: [0.045, 0.14, 0.22], shade: 1.0, uvSeed: 4160 },
        { pos: [0.115, 1.58, 0], size: [0.045, 0.14, 0.22], shade: 1.0, uvSeed: 4161 },
        { pos: [0, 1.58, -0.09], size: [0.24, 0.18, 0.08], shade: 0.96, uvSeed: 4162 },
        { pos: [0, 1.69, -0.06], size: [0.1, 0.07, 0.07], shade: 0.98, uvSeed: 4163 },
        { pos: [0, 1.72, 0.02], size: [0.075, 0.06, 0.18], shade: 1.04, uvSeed: 4164 },
      ];
      const jutteBlocks: BlockSpec[] = [
        // 右手の鉄十手＋左手に持つ手提げ御用提灯の柄と口輪
        { pos: [0.31, 1.1, 0.41], size: [0.04, 0.04, 0.44], rot: [-0.42, 0, 0], shade: 1.04, uvSeed: 4170 },
        { pos: [0.31, 1.09, 0.33], size: [0.03, 0.08, 0.04], rot: [-0.42, 0, 0], shade: 1.08, uvSeed: 4171 },
        // 左手の御用提灯持ち手棒＋上下口輪
        { pos: [-0.31, 0.99, 0.28], size: [0.035, 0.035, 0.32], shade: 0.98, uvSeed: 4172 },
        { pos: [-0.31, 0.9, 0.42], size: [0.14, 0.035, 0.14], shade: 1.0, uvSeed: 4173 },
        { pos: [-0.31, 0.6, 0.42], size: [0.14, 0.035, 0.14], shade: 1.0, uvSeed: 4174 },
      ];
      const lanternGlowBlocks: BlockSpec[] = [
        // 小型の御用手提げ提灯火袋
        { pos: [-0.31, 0.75, 0.42], size: [0.17, 0.26, 0.17], shade: 1.0, uvSeed: 4180 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        momohiki: buildMergedBlocks(momohikiBlocks, 1.3),
        hanten: buildMergedBlocks(hantenBlocks, 1.3),
        headband: buildMergedBlocks(headbandBlocks, 1.5),
        sash: buildMergedBlocks(sashBlocks, 1.4),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        jutte: buildMergedBlocks(jutteBlocks, 1.6),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.3),
      };
    },

    kidoban: () => {
      // === 47. 木戸番 (町木戸の番太郎・茶綿入れちゃんちゃんこ＋手拭い頬被り＋六尺棒＋提灯・+Z向き) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.14, 0.025, 0.04], size: [0.14, 0.05, 0.25], shade: 0.94, uvSeed: 4201 },
        { pos: [0.14, 0.025, 0.04], size: [0.14, 0.05, 0.25], shade: 0.94, uvSeed: 4202 },
        { pos: [-0.14, 0.18, 0], size: [0.14, 0.24, 0.15], shade: 0.98, uvSeed: 4203 },
        { pos: [0.14, 0.18, 0], size: [0.14, 0.24, 0.15], shade: 0.98, uvSeed: 4204 },
      ];
      const kimonoBlocks: BlockSpec[] = [
        // 藍の着物下衣・股引・着物袖
        { pos: [-0.14, 0.56, 0], size: [0.19, 0.52, 0.2], shade: 0.97, uvSeed: 4210 },
        { pos: [0.14, 0.56, 0], size: [0.19, 0.52, 0.2], shade: 0.99, uvSeed: 4211 },
        { pos: [0, 0.82, 0], size: [0.44, 0.24, 0.25], shade: 1.0, uvSeed: 4212 },
        { pos: [-0.31, 1.15, 0.05], size: [0.15, 0.36, 0.19], rot: [-0.22, 0, -0.06], shade: 0.96, uvSeed: 4213 },
        { pos: [0.31, 1.15, 0.06], size: [0.15, 0.36, 0.19], rot: [-0.28, 0, 0.06], shade: 0.96, uvSeed: 4214 },
      ];
      const chanchankoBlocks: BlockSpec[] = [
        // 木戸番らしい茶系の綿入れ袖無し半纏（ちゃんちゃんこ）＋腰帯
        { pos: [0, 1.12, 0], size: [0.48, 0.54, 0.29], shade: 0.98, uvSeed: 4220 },
        { pos: [0, 0.91, 0], size: [0.5, 0.1, 0.31], shade: 0.88, uvSeed: 4221 },
      ];
      const headscarfBlocks: BlockSpec[] = [
        // 頬被り手拭い（頭頂〜両頬）＋首元の白い防寒襟巻
        { pos: [0, 1.67, 0.01], size: [0.27, 0.08, 0.27], shade: 1.02, uvSeed: 4230 },
        { pos: [-0.125, 1.54, 0.02], size: [0.045, 0.22, 0.2], shade: 0.98, uvSeed: 4231 },
        { pos: [0.125, 1.54, 0.02], size: [0.045, 0.22, 0.2], shade: 0.98, uvSeed: 4232 },
        { pos: [0, 1.55, -0.11], size: [0.25, 0.24, 0.06], shade: 0.95, uvSeed: 4233 },
        // 首巻き手拭い
        { pos: [0, 1.38, 0.03], size: [0.24, 0.1, 0.22], shade: 1.0, uvSeed: 4234 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.54, 0.03], size: [0.22, 0.21, 0.22], shade: 1.0, uvSeed: 4240 },
        { pos: [0, 1.53, 0.15], size: [0.05, 0.07, 0.04], shade: 1.02, uvSeed: 4241 },
        { pos: [-0.31, 0.96, 0.13], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 4242 },
        { pos: [0.31, 0.97, 0.16], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 4243 },
      ];
      const hairBlocks: BlockSpec[] = [
        { pos: [0, 1.59, 0.08], size: [0.16, 0.06, 0.06], shade: 0.96, uvSeed: 4250 },
      ];
      const staffBlocks: BlockSpec[] = [
        // 右手に立てて持つ六尺番棒（地面〜1.76m）
        { pos: [0.33, 0.88, 0.19], size: [0.055, 1.76, 0.055], shade: 1.0, uvSeed: 4260 },
      ];
      const lanternFrameBlocks: BlockSpec[] = [
        // 左手の番所提灯の柄と上下口輪
        { pos: [-0.31, 0.97, 0.24], size: [0.035, 0.035, 0.28], shade: 0.98, uvSeed: 4270 },
        { pos: [-0.31, 0.88, 0.36], size: [0.14, 0.035, 0.14], shade: 1.0, uvSeed: 4271 },
        { pos: [-0.31, 0.58, 0.36], size: [0.14, 0.035, 0.14], shade: 1.0, uvSeed: 4272 },
      ];
      const lanternGlowBlocks: BlockSpec[] = [
        { pos: [-0.31, 0.73, 0.36], size: [0.165, 0.26, 0.165], shade: 1.0, uvSeed: 4280 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        kimono: buildMergedBlocks(kimonoBlocks, 1.3),
        chanchanko: buildMergedBlocks(chanchankoBlocks, 1.3),
        headscarf: buildMergedBlocks(headscarfBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        staff: buildMergedBlocks(staffBlocks, 1.35),
        lanternFrame: buildMergedBlocks(lanternFrameBlocks, 1.6),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.3),
      };
    },

    yomawari: () => {
      // === 48. 夜回り (火の用心・墨刺子半纏＋紺夜番頭巾＋朱帯＋拍子木＋前掲げ夜回り提灯・+Z向き) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.14, 0.025, 0.04], size: [0.13, 0.05, 0.25], shade: 0.94, uvSeed: 4301 },
        { pos: [0.14, 0.025, 0.04], size: [0.13, 0.05, 0.25], shade: 0.94, uvSeed: 4302 },
        { pos: [-0.14, 0.19, 0], size: [0.14, 0.26, 0.15], shade: 0.98, uvSeed: 4303 },
        { pos: [0.14, 0.19, 0], size: [0.14, 0.26, 0.15], shade: 0.98, uvSeed: 4304 },
      ];
      const coatBlocks: BlockSpec[] = [
        // 墨黒の股引＋長め刺子半纏＋腕
        { pos: [-0.14, 0.56, 0], size: [0.18, 0.52, 0.19], shade: 0.97, uvSeed: 4310 },
        { pos: [0.14, 0.56, 0], size: [0.18, 0.52, 0.19], shade: 0.99, uvSeed: 4311 },
        { pos: [0, 1.06, 0], size: [0.47, 0.64, 0.27], shade: 0.98, uvSeed: 4312 },
        { pos: [-0.3, 1.18, 0.1], size: [0.15, 0.36, 0.18], rot: [-0.52, 0, -0.05], shade: 0.96, uvSeed: 4313 },
        { pos: [0.28, 1.18, 0.1], size: [0.15, 0.36, 0.18], rot: [-0.46, 0, 0.05], shade: 0.96, uvSeed: 4314 },
      ];
      const hoodBlocks: BlockSpec[] = [
        // 紺の夜番頭巾（肩垂れ付き）
        { pos: [0, 1.69, 0.01], size: [0.28, 0.09, 0.29], shade: 1.02, uvSeed: 4320 },
        { pos: [-0.13, 1.54, 0], size: [0.05, 0.26, 0.24], shade: 0.98, uvSeed: 4321 },
        { pos: [0.13, 1.54, 0], size: [0.05, 0.26, 0.24], shade: 0.98, uvSeed: 4322 },
        { pos: [0, 1.5, -0.12], size: [0.28, 0.32, 0.07], shade: 0.95, uvSeed: 4323 },
      ];
      const trimBlocks: BlockSpec[] = [
        // 白半衿＋額の白手拭いアクセント
        { pos: [0, 1.64, 0.14], size: [0.22, 0.05, 0.03], shade: 1.03, uvSeed: 4330 },
        { pos: [0, 1.35, 0.11], size: [0.18, 0.16, 0.07], shade: 1.0, uvSeed: 4331 },
      ];
      const sashBlocks: BlockSpec[] = [
        // 朱色の腰帯（火の用心アクセント）
        { pos: [0, 0.92, 0], size: [0.49, 0.09, 0.29], shade: 1.0, uvSeed: 4340 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.54, 0.03], size: [0.22, 0.22, 0.22], shade: 1.0, uvSeed: 4350 },
        { pos: [0, 1.53, 0.15], size: [0.05, 0.07, 0.04], shade: 1.02, uvSeed: 4351 },
        { pos: [-0.29, 1.04, 0.22], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 4352 },
        { pos: [0.26, 1.05, 0.22], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 4353 },
      ];
      const hyoshigiBlocks: BlockSpec[] = [
        // 右手付近で構える拍子木（木製2本一組）
        { pos: [0.22, 1.07, 0.3], size: [0.045, 0.045, 0.24], rot: [0.25, 0.22, 0], shade: 1.02, uvSeed: 4360 },
        { pos: [0.3, 1.09, 0.31], size: [0.045, 0.045, 0.24], rot: [0.22, -0.18, 0], shade: 0.96, uvSeed: 4361 },
      ];
      const lanternPoleBlocks: BlockSpec[] = [
        // 左手で前方へ掲げる夜回り提灯の竿・鉤・上下口輪
        { pos: [-0.29, 1.08, 0.34], size: [0.04, 0.04, 0.42], rot: [-0.22, 0, 0], shade: 1.0, uvSeed: 4370 },
        { pos: [-0.29, 1.09, 0.52], size: [0.16, 0.04, 0.16], shade: 1.02, uvSeed: 4371 },
        { pos: [-0.29, 0.71, 0.52], size: [0.16, 0.04, 0.16], shade: 1.02, uvSeed: 4372 },
      ];
      const lanternGlowBlocks: BlockSpec[] = [
        // 縦長の火の用心提灯火袋
        { pos: [-0.29, 0.9, 0.52], size: [0.19, 0.34, 0.19], shade: 1.0, uvSeed: 4380 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        coat: buildMergedBlocks(coatBlocks, 1.3),
        hood: buildMergedBlocks(hoodBlocks, 1.3),
        trim: buildMergedBlocks(trimBlocks, 1.5),
        sash: buildMergedBlocks(sashBlocks, 1.4),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hyoshigi: buildMergedBlocks(hyoshigiBlocks, 1.4),
        lanternPole: buildMergedBlocks(lanternPoleBlocks, 1.5),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.3),
      };
    },

    ronin: () => {
      // === 49. 浪人 (無宿の浪士・総髪後ろ結び＋くたびれた茶羽織＋墨袴＋大小二本差し・+Z向き) ===
      const sandalsBlocks: BlockSpec[] = [
        // 草鞋＆脛巻き脚絆
        { pos: [-0.15, 0.025, 0.06], size: [0.14, 0.05, 0.25], shade: 0.94, uvSeed: 4401 },
        { pos: [0.15, 0.025, -0.02], size: [0.14, 0.05, 0.25], shade: 0.94, uvSeed: 4402 },
        { pos: [-0.15, 0.14, 0.04], size: [0.14, 0.18, 0.15], shade: 0.98, uvSeed: 4403 },
        { pos: [0.15, 0.14, -0.04], size: [0.14, 0.18, 0.15], shade: 0.98, uvSeed: 4404 },
      ];
      const hakamaBlocks: BlockSpec[] = [
        // 少し踏み込んだ構えの墨色着流し・袴
        { pos: [-0.15, 0.5, 0.03], size: [0.24, 0.68, 0.27], rot: [-0.05, 0, 0], shade: 0.96, uvSeed: 4410 },
        { pos: [0.15, 0.5, -0.03], size: [0.24, 0.68, 0.27], rot: [0.05, 0, 0], shade: 0.99, uvSeed: 4411 },
        { pos: [0, 0.82, 0], size: [0.48, 0.28, 0.28], shade: 1.0, uvSeed: 4412 },
      ];
      const haoriBlocks: BlockSpec[] = [
        // 色褪せた茶の木綿羽織（裾長め・左肩少し着崩し＋袖）
        { pos: [0, 1.06, -0.05], size: [0.49, 0.72, 0.18], shade: 0.95, uvSeed: 4420 },
        { pos: [-0.16, 1.08, 0.08], size: [0.18, 0.68, 0.14], shade: 0.98, uvSeed: 4421 },
        { pos: [0.16, 1.08, 0.08], size: [0.18, 0.68, 0.14], shade: 1.0, uvSeed: 4422 },
        { pos: [-0.32, 1.16, 0.04], size: [0.18, 0.44, 0.25], rot: [-0.18, 0, 0.04], shade: 0.96, uvSeed: 4423 },
        { pos: [0.32, 1.17, 0.02], size: [0.18, 0.44, 0.25], rot: [0.1, 0, -0.04], shade: 0.96, uvSeed: 4424 },
      ];
      const collarBlocks: BlockSpec[] = [
        // 白半衿・腰巻き手拭い風帯端
        { pos: [0, 1.26, 0.07], size: [0.18, 0.3, 0.12], shade: 0.96, uvSeed: 4430 },
        { pos: [0, 0.9, 0.14], size: [0.46, 0.08, 0.05], shade: 0.94, uvSeed: 4431 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.44, 0.01], size: [0.15, 0.1, 0.15], shade: 0.96, uvSeed: 4440 },
        { pos: [0, 1.58, 0.02], size: [0.24, 0.24, 0.24], shade: 1.0, uvSeed: 4441 },
        { pos: [0, 1.56, 0.15], size: [0.05, 0.07, 0.04], shade: 1.02, uvSeed: 4442 },
        // 左手は刀の柄元近く、右手は下ろし構え
        { pos: [-0.31, 0.96, 0.15], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 4443 },
        { pos: [0.32, 0.9, 0.02], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 4444 },
      ];
      const hairBlocks: BlockSpec[] = [
        // 浪人らしい月代無しの総髪＋乱れ気味な後ろ結び垂れ髪
        { pos: [0, 1.66, 0.01], size: [0.26, 0.13, 0.26], shade: 1.0, uvSeed: 4450 },
        { pos: [-0.125, 1.59, 0], size: [0.05, 0.2, 0.24], shade: 0.98, uvSeed: 4451 },
        { pos: [0.125, 1.59, 0], size: [0.05, 0.2, 0.24], shade: 0.98, uvSeed: 4452 },
        { pos: [0, 1.58, -0.11], size: [0.26, 0.24, 0.08], shade: 0.95, uvSeed: 4453 },
        // 後ろの無造作な束ね尾（茶筅・総髪結び）
        { pos: [0, 1.56, -0.18], size: [0.1, 0.22, 0.1], rot: [0.28, 0, 0], shade: 1.02, uvSeed: 4454 },
        { pos: [0, 1.72, -0.08], size: [0.12, 0.07, 0.12], shade: 1.04, uvSeed: 4455 },
      ];
      const katanaBlocks: BlockSpec[] = [
        // 少し長めの野太刀風大刀＋脇差
        { pos: [-0.27, 0.93, -0.01], size: [0.06, 0.06, 1.02], rot: [0.34, 0.14, 0], shade: 0.98, uvSeed: 4460 },
        { pos: [-0.25, 0.95, 0.05], size: [0.05, 0.05, 0.58], rot: [0.24, 0.18, 0], shade: 1.02, uvSeed: 4461 },
      ];
      const brassBlocks: BlockSpec[] = [
        // 鍔（つば）と柄頭
        { pos: [-0.22, 1.08, 0.37], size: [0.1, 0.1, 0.03], rot: [0.34, 0.14, 0], shade: 1.05, uvSeed: 4470 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        hakama: buildMergedBlocks(hakamaBlocks, 1.3),
        haori: buildMergedBlocks(haoriBlocks, 1.3),
        collar: buildMergedBlocks(collarBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        katana: buildMergedBlocks(katanaBlocks, 1.6),
        brass: buildMergedBlocks(brassBlocks, 1.6),
      };
    },

    machiisha: () => {
      // === 50. 町医者 (十徳羽織＋白小袖＋朱漆薬箱＋総髪・+Z向き) ===
      const sandalsBlocks: BlockSpec[] = [
        // 二枚歯の木履下駄
        { pos: [-0.14, 0.03, 0.04], size: [0.14, 0.06, 0.25], shade: 0.95, uvSeed: 4501 },
        { pos: [0.14, 0.03, 0.04], size: [0.14, 0.06, 0.25], shade: 0.95, uvSeed: 4502 },
      ];
      const kimonoBlocks: BlockSpec[] = [
        // 生成り・白系の小袖＆白半衿＆白足袋
        { pos: [0, 0.49, 0], size: [0.46, 0.78, 0.27], shade: 0.97, uvSeed: 4510 },
        { pos: [0, 1.24, 0.07], size: [0.18, 0.34, 0.13], shade: 1.02, uvSeed: 4511 },
        { pos: [-0.14, 0.08, 0.07], size: [0.12, 0.06, 0.18], shade: 1.02, uvSeed: 4512 },
        { pos: [0.14, 0.08, 0.07], size: [0.12, 0.06, 0.18], shade: 1.02, uvSeed: 4513 },
      ];
      const jittokuBlocks: BlockSpec[] = [
        // 町医者の黒漆風・十徳（じっとく）羽織（背中・前立て・広い袖）
        { pos: [0, 0.92, -0.06], size: [0.51, 0.96, 0.18], shade: 0.96, uvSeed: 4520 },
        { pos: [-0.17, 0.94, 0.08], size: [0.17, 0.92, 0.14], shade: 1.0, uvSeed: 4521 },
        { pos: [0.17, 0.94, 0.08], size: [0.17, 0.92, 0.14], shade: 1.0, uvSeed: 4522 },
        { pos: [-0.33, 1.15, 0.06], size: [0.18, 0.44, 0.26], rot: [-0.24, 0, 0], shade: 0.98, uvSeed: 4523 },
        { pos: [0.33, 1.16, 0.04], size: [0.18, 0.44, 0.26], rot: [-0.16, 0, 0], shade: 0.98, uvSeed: 4524 },
      ];
      const sashBlocks: BlockSpec[] = [
        // 茶の角帯＋薬箱の肩掛け紐
        { pos: [0, 0.93, 0], size: [0.49, 0.1, 0.29], shade: 0.98, uvSeed: 4530 },
        { pos: [-0.12, 1.24, 0.14], size: [0.05, 0.42, 0.04], rot: [0, 0, 0.45], shade: 0.95, uvSeed: 4531 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.44, 0.01], size: [0.15, 0.1, 0.15], shade: 0.96, uvSeed: 4540 },
        { pos: [0, 1.58, 0.02], size: [0.24, 0.24, 0.24], shade: 1.0, uvSeed: 4541 },
        { pos: [0, 1.56, 0.15], size: [0.05, 0.07, 0.04], shade: 1.02, uvSeed: 4542 },
        { pos: [-0.32, 0.93, 0.17], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 4543 },
        { pos: [0.32, 0.94, 0.14], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 4544 },
      ];
      const hairBlocks: BlockSpec[] = [
        // 医者らしい後ろ撫で付け総髪（丸みを帯びた学者風束ね髪）
        { pos: [0, 1.66, 0.01], size: [0.26, 0.11, 0.26], shade: 1.0, uvSeed: 4550 },
        { pos: [-0.125, 1.6, 0], size: [0.05, 0.18, 0.23], shade: 0.98, uvSeed: 4551 },
        { pos: [0.125, 1.6, 0], size: [0.05, 0.18, 0.23], shade: 0.98, uvSeed: 4552 },
        { pos: [0, 1.6, -0.11], size: [0.25, 0.22, 0.08], shade: 0.96, uvSeed: 4553 },
        { pos: [0, 1.58, -0.17], size: [0.12, 0.12, 0.09], shade: 1.03, uvSeed: 4554 },
      ];
      const medicineBoxBlocks: BlockSpec[] = [
        // 左手に携える往診用・朱漆薬箱（くすりばこ・多段引き出し箱）
        { pos: [-0.35, 0.72, 0.21], size: [0.22, 0.3, 0.32], shade: 1.0, uvSeed: 4560 },
        { pos: [-0.35, 0.89, 0.21], size: [0.18, 0.05, 0.26], shade: 1.04, uvSeed: 4561 },
      ];
      const brassBlocks: BlockSpec[] = [
        // 薬箱の真鍮取手・留め金具＋右手の扇/薬入れ
        { pos: [-0.35, 0.92, 0.21], size: [0.05, 0.05, 0.14], shade: 1.08, uvSeed: 4570 },
        { pos: [-0.46, 0.78, 0.21], size: [0.02, 0.04, 0.24], shade: 1.06, uvSeed: 4571 },
        { pos: [-0.46, 0.68, 0.21], size: [0.02, 0.04, 0.24], shade: 1.06, uvSeed: 4572 },
        { pos: [0.32, 0.96, 0.24], size: [0.06, 0.06, 0.24], rot: [0.45, 0, 0], shade: 1.04, uvSeed: 4573 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        kimono: buildMergedBlocks(kimonoBlocks, 1.4),
        jittoku: buildMergedBlocks(jittokuBlocks, 1.3),
        sash: buildMergedBlocks(sashBlocks, 1.4),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        medicineBox: buildMergedBlocks(medicineBoxBlocks, 1.4),
        brass: buildMergedBlocks(brassBlocks, 1.6),
      };
    },

    gyoshonin: () => {
      // === 51. 行商人・物売り (藍半纏＋白前掛け＋竹笠＋前後天秤棒の荷籠・+Z向き) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.14, 0.025, 0.04], size: [0.13, 0.05, 0.25], shade: 0.94, uvSeed: 4601 },
        { pos: [0.14, 0.025, 0.04], size: [0.13, 0.05, 0.25], shade: 0.94, uvSeed: 4602 },
        { pos: [-0.14, 0.19, 0], size: [0.14, 0.26, 0.15], shade: 0.98, uvSeed: 4603 },
        { pos: [0.14, 0.19, 0], size: [0.14, 0.26, 0.15], shade: 0.98, uvSeed: 4604 },
      ];
      const momohikiBlocks: BlockSpec[] = [
        { pos: [-0.14, 0.56, 0], size: [0.17, 0.52, 0.18], shade: 0.97, uvSeed: 4610 },
        { pos: [0.14, 0.56, 0], size: [0.17, 0.52, 0.18], shade: 0.99, uvSeed: 4611 },
        { pos: [0, 0.82, 0], size: [0.43, 0.2, 0.24], shade: 1.0, uvSeed: 4612 },
      ];
      const hantenBlocks: BlockSpec[] = [
        // 藍の商い半纏＋右肩で天秤棒を支える腕
        { pos: [0, 1.13, 0], size: [0.46, 0.52, 0.26], shade: 0.98, uvSeed: 4620 },
        { pos: [-0.29, 1.16, 0.05], size: [0.15, 0.36, 0.18], rot: [-0.2, 0, -0.05], shade: 0.96, uvSeed: 4621 },
        { pos: [0.29, 1.24, 0.1], size: [0.15, 0.34, 0.18], rot: [-0.95, 0, 0.06], shade: 0.97, uvSeed: 4622 },
      ];
      const apronBlocks: BlockSpec[] = [
        // 生成りの商い前掛け＋白鉢巻＋白半衿
        { pos: [0, 0.72, 0.13], size: [0.38, 0.42, 0.04], shade: 1.0, uvSeed: 4630 },
        { pos: [0, 0.92, 0], size: [0.48, 0.08, 0.28], shade: 0.98, uvSeed: 4631 },
        { pos: [0, 1.35, 0.11], size: [0.18, 0.16, 0.07], shade: 1.02, uvSeed: 4632 },
        { pos: [0, 1.62, 0.02], size: [0.25, 0.05, 0.25], shade: 1.02, uvSeed: 4633 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.43, 0.01], size: [0.15, 0.1, 0.15], shade: 0.96, uvSeed: 4640 },
        { pos: [0, 1.56, 0.02], size: [0.23, 0.23, 0.23], shade: 1.0, uvSeed: 4641 },
        { pos: [0, 1.54, 0.14], size: [0.05, 0.07, 0.04], shade: 1.02, uvSeed: 4642 },
        { pos: [-0.29, 0.97, 0.14], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 4643 },
        { pos: [0.26, 1.36, 0.22], size: [0.1, 0.1, 0.1], shade: 1.0, uvSeed: 4644 },
      ];
      const hairBlocks: BlockSpec[] = [
        { pos: [-0.115, 1.58, 0], size: [0.045, 0.14, 0.22], shade: 1.0, uvSeed: 4650 },
        { pos: [0.115, 1.58, 0], size: [0.045, 0.14, 0.22], shade: 1.0, uvSeed: 4651 },
        { pos: [0, 1.58, -0.09], size: [0.24, 0.18, 0.08], shade: 0.96, uvSeed: 4652 },
        { pos: [0, 1.71, 0.01], size: [0.08, 0.06, 0.18], shade: 1.04, uvSeed: 4653 },
      ];
      const poleBlocks: BlockSpec[] = [
        // 右肩に前後(+Z/-Z)方向に担ぐ天秤棒（全長1.82m・狭い路地も通れる縦担ぎ）
        { pos: [0.26, 1.42, 0], size: [0.065, 0.065, 1.82], shade: 1.02, uvSeed: 4660 },
      ];
      const basketsBlocks: BlockSpec[] = [
        // 竹編みの丸笠（背負い/かぶりでは邪魔になるので平たい旅笠を頭に）＋前後の竹籠2基
        { pos: [0, 1.75, 0.01], size: [0.56, 0.06, 0.56], shade: 1.02, uvSeed: 4670 },
        { pos: [0, 1.8, 0.01], size: [0.3, 0.06, 0.3], shade: 1.05, uvSeed: 4671 },
        // 前籠（z=+0.72）
        { pos: [0.26, 0.78, 0.72], size: [0.38, 0.28, 0.38], shade: 0.98, uvSeed: 4672 },
        // 後籠（z=-0.72）
        { pos: [0.26, 0.78, -0.72], size: [0.38, 0.28, 0.38], shade: 0.96, uvSeed: 4673 },
      ];
      const ropeBlocks: BlockSpec[] = [
        // 前後籠を吊るす4本縄
        { pos: [0.16, 1.14, 0.72], size: [0.03, 0.56, 0.03], rot: [0, 0, -0.18], shade: 1.0, uvSeed: 4680 },
        { pos: [0.36, 1.14, 0.72], size: [0.03, 0.56, 0.03], rot: [0, 0, 0.18], shade: 1.0, uvSeed: 4681 },
        { pos: [0.16, 1.14, -0.72], size: [0.03, 0.56, 0.03], rot: [0, 0, -0.18], shade: 1.0, uvSeed: 4682 },
        { pos: [0.36, 1.14, -0.72], size: [0.03, 0.56, 0.03], rot: [0, 0, 0.18], shade: 1.0, uvSeed: 4683 },
      ];
      const goodsBlocks: BlockSpec[] = [
        // 籠に盛られた反物・野菜・売り物包
        { pos: [0.26, 0.95, 0.72], size: [0.28, 0.12, 0.28], shade: 1.02, uvSeed: 4690 },
        { pos: [0.26, 0.95, -0.72], size: [0.28, 0.12, 0.28], shade: 0.98, uvSeed: 4691 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        momohiki: buildMergedBlocks(momohikiBlocks, 1.3),
        hanten: buildMergedBlocks(hantenBlocks, 1.3),
        apron: buildMergedBlocks(apronBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        pole: buildMergedBlocks(poleBlocks, 1.35),
        baskets: buildMergedBlocks(basketsBlocks, 1.35),
        rope: buildMergedBlocks(ropeBlocks, 1.5),
        goods: buildMergedBlocks(goodsBlocks, 1.4),
      };
    },

    hikyaku: () => {
      // === 52. 飛脚（早飛脚）(尻端折り短半纏＋白鉢巻＋褌＋肩担ぎ御用状箱・疾走姿勢・+Z向き) ===
      const sandalsBlocks: BlockSpec[] = [
        // 大きく前後に出した疾走足の草鞋
        { pos: [-0.14, 0.025, 0.18], size: [0.13, 0.05, 0.24], shade: 0.94, uvSeed: 4701 },
        { pos: [0.14, 0.08, -0.22], size: [0.13, 0.05, 0.24], rot: [0.45, 0, 0], shade: 0.94, uvSeed: 4702 },
      ];
      const loinclothBlocks: BlockSpec[] = [
        // 粋な白鉢巻＋白晒し褌・腰帯
        { pos: [0, 1.61, 0.08], size: [0.25, 0.055, 0.25], shade: 1.02, uvSeed: 4710 },
        { pos: [0, 1.6, -0.08], size: [0.1, 0.07, 0.07], shade: 0.98, uvSeed: 4711 },
        { pos: [0, 0.84, 0.02], size: [0.42, 0.22, 0.25], shade: 1.0, uvSeed: 4712 },
        { pos: [0, 0.68, 0.14], size: [0.16, 0.22, 0.04], shade: 0.98, uvSeed: 4713 },
      ];
      const coatBlocks: BlockSpec[] = [
        // 尻端折りした短丈の紺半纏（前傾姿勢）＋袖
        { pos: [0, 1.13, 0.04], size: [0.45, 0.48, 0.25], rot: [0.14, 0, 0], shade: 0.98, uvSeed: 4720 },
        { pos: [-0.29, 1.14, 0.12], size: [0.14, 0.34, 0.17], rot: [-0.55, 0, -0.06], shade: 0.96, uvSeed: 4721 },
        { pos: [0.29, 1.24, 0.1], size: [0.14, 0.32, 0.17], rot: [-1.0, 0, 0.06], shade: 0.96, uvSeed: 4722 },
      ];
      const skinBlocks: BlockSpec[] = [
        // 露出した健脚の太もも・ふくらはぎ＋顔・腕
        { pos: [-0.14, 0.42, 0.1], size: [0.15, 0.72, 0.16], rot: [-0.22, 0, 0], shade: 0.98, uvSeed: 4730 },
        { pos: [0.14, 0.45, -0.1], size: [0.15, 0.72, 0.16], rot: [0.28, 0, 0], shade: 0.97, uvSeed: 4731 },
        { pos: [0, 1.42, 0.07], size: [0.15, 0.1, 0.15], shade: 0.96, uvSeed: 4732 },
        { pos: [0, 1.55, 0.08], size: [0.23, 0.23, 0.23], shade: 1.0, uvSeed: 4733 },
        { pos: [0, 1.53, 0.2], size: [0.05, 0.07, 0.04], shade: 1.02, uvSeed: 4734 },
        { pos: [-0.29, 1.03, 0.26], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 4735 },
        { pos: [0.27, 1.36, 0.22], size: [0.1, 0.1, 0.1], shade: 0.99, uvSeed: 4736 },
      ];
      const hairBlocks: BlockSpec[] = [
        { pos: [-0.11, 1.57, 0.06], size: [0.045, 0.14, 0.21], shade: 1.0, uvSeed: 4740 },
        { pos: [0.11, 1.57, 0.06], size: [0.045, 0.14, 0.21], shade: 1.0, uvSeed: 4741 },
        { pos: [0, 1.57, -0.03], size: [0.23, 0.18, 0.08], shade: 0.96, uvSeed: 4742 },
        { pos: [0, 1.69, 0.06], size: [0.075, 0.06, 0.18], shade: 1.04, uvSeed: 4743 },
      ];
      const poleBlocks: BlockSpec[] = [
        // 右肩に斜め後ろへ突き出した竹担ぎ棒
        { pos: [0.26, 1.44, -0.06], size: [0.05, 0.05, 1.34], rot: [-0.16, 0, 0], shade: 1.02, uvSeed: 4750 },
      ];
      const dispatchBoxBlocks: BlockSpec[] = [
        // 棒の後端に括り付けた黒漆「御用」書状箱＋金鈴
        { pos: [0.26, 1.52, -0.58], size: [0.22, 0.16, 0.34], rot: [-0.16, 0, 0], shade: 1.0, uvSeed: 4760 },
      ];
      const cordBlocks: BlockSpec[] = [
        // 御用状箱の朱紐・腰の朱鈴紐
        { pos: [0.26, 1.52, -0.58], size: [0.24, 0.18, 0.04], rot: [-0.16, 0, 0], shade: 1.02, uvSeed: 4770 },
        { pos: [0.26, 1.41, -0.68], size: [0.07, 0.07, 0.07], shade: 1.05, uvSeed: 4771 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        loincloth: buildMergedBlocks(loinclothBlocks, 1.5),
        coat: buildMergedBlocks(coatBlocks, 1.3),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        pole: buildMergedBlocks(poleBlocks, 1.4),
        dispatchBox: buildMergedBlocks(dispatchBoxBlocks, 1.5),
        cord: buildMergedBlocks(cordBlocks, 1.4),
      };
    },

    hayakago: () => {
      // === 53. 早駕籠と駕籠かき (前後2名の駕籠かき＋竹編み町早駕籠・全長約3.4m・+Z向き) ===
      const sandalsBlocks: BlockSpec[] = [];
      const bearerWearBlocks: BlockSpec[] = [];
      const whiteClothBlocks: BlockSpec[] = [];
      const skinBlocks: BlockSpec[] = [];
      const hairBlocks: BlockSpec[] = [];

      // 前後の駕籠かき（z = +1.36 と z = -1.36）
      const bearers = [
        { zOff: 1.36, xOff: -0.14, stride: 1, seedBase: 4800 },
        { zOff: -1.36, xOff: 0.14, stride: -1, seedBase: 4840 },
      ];
      for (const b of bearers) {
        const sb = b.seedBase;
        const armSign = b.xOff < 0 ? 1 : -1; // 肩の中央x=0側へ腕を伸ばして棒を支える
        // 草鞋
        sandalsBlocks.push(
          { pos: [b.xOff - 0.13, 0.025, b.zOff + 0.14 * b.stride], size: [0.13, 0.05, 0.24], shade: 0.94, uvSeed: sb + 1 },
          { pos: [b.xOff + 0.13, 0.025, b.zOff - 0.14 * b.stride], size: [0.13, 0.05, 0.24], shade: 0.94, uvSeed: sb + 2 }
        );
        // 藍の短い半纏
        bearerWearBlocks.push(
          { pos: [b.xOff, 1.06, b.zOff + 0.02], size: [0.43, 0.44, 0.24], rot: [0.1, 0, 0], shade: 0.98, uvSeed: sb + 10 },
          { pos: [b.xOff + armSign * 0.24, 1.24, b.zOff + 0.04], size: [0.13, 0.3, 0.16], rot: [0, 0, armSign * 0.52], shade: 0.96, uvSeed: sb + 11 },
          { pos: [b.xOff - armSign * 0.26, 1.04, b.zOff + 0.04], size: [0.13, 0.32, 0.16], rot: [-0.25, 0, 0], shade: 0.95, uvSeed: sb + 12 }
        );
        // 白鉢巻＋白褌・帯
        whiteClothBlocks.push(
          { pos: [b.xOff, 1.53, b.zOff + 0.06], size: [0.24, 0.05, 0.24], shade: 1.02, uvSeed: sb + 20 },
          { pos: [b.xOff, 0.8, b.zOff], size: [0.4, 0.2, 0.24], shade: 1.0, uvSeed: sb + 21 }
        );
        // 素足・顔・首・手
        skinBlocks.push(
          { pos: [b.xOff - 0.13, 0.42, b.zOff + 0.08 * b.stride], size: [0.14, 0.68, 0.15], rot: [-0.15 * b.stride, 0, 0], shade: 0.98, uvSeed: sb + 30 },
          { pos: [b.xOff + 0.13, 0.42, b.zOff - 0.08 * b.stride], size: [0.14, 0.68, 0.15], rot: [0.15 * b.stride, 0, 0], shade: 0.97, uvSeed: sb + 31 },
          { pos: [b.xOff, 1.34, b.zOff + 0.05], size: [0.14, 0.1, 0.14], shade: 0.96, uvSeed: sb + 32 },
          { pos: [b.xOff, 1.47, b.zOff + 0.06], size: [0.22, 0.22, 0.22], shade: 1.0, uvSeed: sb + 33 },
          { pos: [b.xOff, 1.45, b.zOff + 0.18], size: [0.05, 0.07, 0.04], shade: 1.02, uvSeed: sb + 34 },
          // 担ぎ棒を握る手（x=0付近 y=1.39）
          { pos: [0, 1.39, b.zOff + 0.08], size: [0.1, 0.1, 0.1], shade: 0.99, uvSeed: sb + 35 }
        );
        // 髪
        hairBlocks.push(
          { pos: [b.xOff, 1.49, b.zOff - 0.04], size: [0.23, 0.18, 0.08], shade: 0.96, uvSeed: sb + 36 },
          { pos: [b.xOff, 1.6, b.zOff + 0.04], size: [0.07, 0.06, 0.16], shade: 1.04, uvSeed: sb + 37 }
        );
      }

      // 中央の乗客シルエット（駕籠内部に着座）
      bearerWearBlocks.push(
        { pos: [0, 0.68, -0.06], size: [0.42, 0.42, 0.32], shade: 0.92, uvSeed: 4880 }
      );
      skinBlocks.push(
        { pos: [0, 0.98, -0.04], size: [0.2, 0.2, 0.2], shade: 0.96, uvSeed: 4881 }
      );
      hairBlocks.push(
        { pos: [0, 1.08, -0.05], size: [0.21, 0.08, 0.2], shade: 0.98, uvSeed: 4882 }
      );

      // 中央を通る長い担ぎ棒（全長3.5m）＋駕籠の吊り横木
      const poleWoodBlocks: BlockSpec[] = [
        { pos: [0, 1.39, 0], size: [0.1, 0.1, 3.5], shade: 1.02, uvSeed: 4885 },
        { pos: [0, 1.31, 0.56], size: [0.84, 0.06, 0.07], shade: 0.98, uvSeed: 4886 },
        { pos: [0, 1.31, -0.56], size: [0.84, 0.06, 0.07], shade: 0.98, uvSeed: 4887 },
      ];

      // 町早駕籠の木枠（四隅の竹・杉柱＋床枠）
      const kagoFrameBlocks: BlockSpec[] = [
        { pos: [-0.41, 0.84, 0.56], size: [0.06, 0.92, 0.06], shade: 0.98, uvSeed: 4890 },
        { pos: [0.41, 0.84, 0.56], size: [0.06, 0.92, 0.06], shade: 0.98, uvSeed: 4891 },
        { pos: [-0.41, 0.84, -0.56], size: [0.06, 0.92, 0.06], shade: 0.96, uvSeed: 4892 },
        { pos: [0.41, 0.84, -0.56], size: [0.06, 0.92, 0.06], shade: 0.96, uvSeed: 4893 },
        // 四方手すり・腰枠
        { pos: [0, 0.41, 0.56], size: [0.86, 0.07, 0.07], shade: 0.98, uvSeed: 4894 },
        { pos: [0, 0.41, -0.56], size: [0.86, 0.07, 0.07], shade: 0.98, uvSeed: 4895 },
        { pos: [-0.41, 0.41, 0], size: [0.07, 0.07, 1.14], shade: 0.98, uvSeed: 4896 },
        { pos: [0.41, 0.41, 0], size: [0.07, 0.07, 1.14], shade: 0.98, uvSeed: 4897 },
      ];

      // 竹編み座面・網代屋根・背面網代
      const kagoStrawBlocks: BlockSpec[] = [
        { pos: [0, 0.44, 0], size: [0.8, 0.08, 1.1], shade: 1.0, uvSeed: 4900 },
        { pos: [0, 0.78, -0.55], size: [0.78, 0.68, 0.05], shade: 0.96, uvSeed: 4901 },
        { pos: [0, 1.28, 0], size: [0.96, 0.06, 1.28], shade: 1.02, uvSeed: 4902 },
        { pos: [0, 1.33, 0], size: [0.68, 0.05, 1.24], shade: 1.04, uvSeed: 4903 },
      ];

      // 駕籠側面の垂れ簾/日除け幕
      const kagoCurtainBlocks: BlockSpec[] = [
        { pos: [-0.41, 1.08, 0], size: [0.04, 0.36, 1.08], shade: 0.98, uvSeed: 4910 },
        { pos: [0.41, 1.08, 0], size: [0.04, 0.36, 1.08], shade: 0.98, uvSeed: 4911 },
        { pos: [0, 1.14, 0.55], size: [0.76, 0.24, 0.04], shade: 1.0, uvSeed: 4912 },
      ];

      // 吊り下げ縄
      const ropeBlocks: BlockSpec[] = [
        { pos: [0, 1.35, 0.56], size: [0.16, 0.14, 0.09], shade: 1.0, uvSeed: 4915 },
        { pos: [0, 1.35, -0.56], size: [0.16, 0.14, 0.09], shade: 1.0, uvSeed: 4916 },
      ];

      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        bearerWear: buildMergedBlocks(bearerWearBlocks, 1.3),
        whiteCloth: buildMergedBlocks(whiteClothBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        poleWood: buildMergedBlocks(poleWoodBlocks, 1.3),
        kagoFrame: buildMergedBlocks(kagoFrameBlocks, 1.3),
        kagoStraw: buildMergedBlocks(kagoStrawBlocks, 1.35),
        kagoCurtain: buildMergedBlocks(kagoCurtainBlocks, 1.4),
        rope: buildMergedBlocks(ropeBlocks, 1.5),
      };
    },

    shokunin: () => {
      // === 54. 職人 (江戸の大工・左官・ねじり鉢巻＋藍腹掛け＋鋸/道具箱・+Z向き) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.14, 0.025, 0.04], size: [0.13, 0.05, 0.25], shade: 0.94, uvSeed: 4921 },
        { pos: [0.14, 0.025, 0.04], size: [0.13, 0.05, 0.25], shade: 0.94, uvSeed: 4922 },
        { pos: [-0.14, 0.19, 0], size: [0.14, 0.26, 0.15], shade: 0.98, uvSeed: 4923 },
        { pos: [0.14, 0.19, 0], size: [0.14, 0.26, 0.15], shade: 0.98, uvSeed: 4924 },
      ];
      const momohikiBlocks: BlockSpec[] = [
        { pos: [-0.14, 0.56, 0], size: [0.17, 0.52, 0.18], shade: 0.97, uvSeed: 4930 },
        { pos: [0.14, 0.56, 0], size: [0.17, 0.52, 0.18], shade: 0.99, uvSeed: 4931 },
        { pos: [0, 0.82, 0], size: [0.43, 0.2, 0.24], shade: 1.0, uvSeed: 4932 },
      ];
      const shirtBlocks: BlockSpec[] = [
        // 粋な白鯉口シャツ＋ねじり鉢巻（側頭結び目）＋腰手拭い
        { pos: [0, 1.13, 0], size: [0.44, 0.48, 0.24], shade: 0.98, uvSeed: 4940 },
        { pos: [-0.29, 1.16, 0.05], size: [0.14, 0.34, 0.17], rot: [-0.22, 0, -0.05], shade: 0.98, uvSeed: 4941 },
        { pos: [0.29, 1.22, 0.06], size: [0.14, 0.32, 0.17], rot: [-0.85, 0, 0.08], shade: 0.98, uvSeed: 4942 },
        // ねじり鉢巻
        { pos: [0, 1.63, 0.02], size: [0.26, 0.06, 0.26], shade: 1.02, uvSeed: 4943 },
        { pos: [0.14, 1.65, 0.08], size: [0.06, 0.08, 0.06], shade: 1.04, uvSeed: 4944 },
        // 腰下げ手拭い
        { pos: [0.22, 0.78, 0.06], size: [0.07, 0.26, 0.05], shade: 0.97, uvSeed: 4945 },
      ];
      const haragakeBlocks: BlockSpec[] = [
        // 藍の腹掛け（胸当てエプロン＋丼ポケット＋背面交差紐）
        { pos: [0, 1.08, 0.135], size: [0.36, 0.5, 0.04], shade: 1.0, uvSeed: 4950 },
        { pos: [0, 0.96, 0.155], size: [0.28, 0.18, 0.03], shade: 0.94, uvSeed: 4951 },
        { pos: [0, 0.9, 0], size: [0.46, 0.09, 0.27], shade: 0.96, uvSeed: 4952 },
        { pos: [-0.1, 1.16, -0.125], size: [0.05, 0.42, 0.03], rot: [0, 0, 0.32], shade: 0.96, uvSeed: 4953 },
        { pos: [0.1, 1.16, -0.125], size: [0.05, 0.42, 0.03], rot: [0, 0, -0.32], shade: 0.96, uvSeed: 4954 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.43, 0.01], size: [0.15, 0.1, 0.15], shade: 0.96, uvSeed: 4960 },
        { pos: [0, 1.56, 0.02], size: [0.23, 0.23, 0.23], shade: 1.0, uvSeed: 4961 },
        { pos: [0, 1.54, 0.14], size: [0.05, 0.07, 0.04], shade: 1.02, uvSeed: 4962 },
        { pos: [-0.29, 0.97, 0.15], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 4963 },
        { pos: [0.27, 1.34, 0.19], size: [0.1, 0.1, 0.1], shade: 0.99, uvSeed: 4964 },
      ];
      const hairBlocks: BlockSpec[] = [
        { pos: [-0.115, 1.58, 0], size: [0.045, 0.14, 0.22], shade: 1.0, uvSeed: 4970 },
        { pos: [0.115, 1.58, 0], size: [0.045, 0.14, 0.22], shade: 1.0, uvSeed: 4971 },
        { pos: [0, 1.58, -0.09], size: [0.24, 0.18, 0.08], shade: 0.96, uvSeed: 4972 },
        { pos: [0, 1.71, 0.01], size: [0.075, 0.06, 0.18], shade: 1.04, uvSeed: 4973 },
      ];
      const toolsWoodBlocks: BlockSpec[] = [
        // 左手に提げる木製大工道具箱＋肩担ぎ鋸の柄
        { pos: [-0.33, 0.72, 0.18], size: [0.22, 0.22, 0.42], shade: 1.0, uvSeed: 4980 },
        { pos: [-0.33, 0.89, 0.18], size: [0.05, 0.12, 0.32], shade: 0.95, uvSeed: 4981 },
        { pos: [0.26, 1.4, 0.18], size: [0.05, 0.05, 0.32], rot: [-0.18, 0, 0], shade: 1.02, uvSeed: 4982 },
      ];
      const toolsIronBlocks: BlockSpec[] = [
        // 右肩に担いだ大鋸（のこぎり）の刃＋差し金
        { pos: [0.26, 1.49, -0.18], size: [0.02, 0.18, 0.56], rot: [-0.18, 0, 0], shade: 1.05, uvSeed: 4990 },
        { pos: [-0.33, 0.84, 0.32], size: [0.03, 0.24, 0.04], shade: 1.02, uvSeed: 4991 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        momohiki: buildMergedBlocks(momohikiBlocks, 1.3),
        shirt: buildMergedBlocks(shirtBlocks, 1.5),
        haragake: buildMergedBlocks(haragakeBlocks, 1.3),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        toolsWood: buildMergedBlocks(toolsWoodBlocks, 1.3),
        toolsIron: buildMergedBlocks(toolsIronBlocks, 1.6),
      };
    },

    akutokuShonin: () => {
      // === 55. 悪徳商人（越後屋など）(黒羽織＋茶着物＋金帯＋捧げ持つ山吹色の菓子折/千両箱・+Z向き) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.15, 0.025, 0.04], size: [0.15, 0.05, 0.26], shade: 0.94, uvSeed: 5001 },
        { pos: [0.15, 0.025, 0.04], size: [0.15, 0.05, 0.26], shade: 0.94, uvSeed: 5002 },
      ];
      const kimonoBlocks: BlockSpec[] = [
        // 貫禄のある少しふくよかな商人着物
        { pos: [0, 0.48, 0], size: [0.54, 0.78, 0.34], shade: 0.97, uvSeed: 5010 },
        { pos: [0, 0.98, 0.03], size: [0.56, 0.38, 0.35], shade: 1.0, uvSeed: 5011 },
      ];
      const haoriBlocks: BlockSpec[] = [
        // 黒光りする豪商の黒羽織＋前に差し出す両袖
        { pos: [0, 1.05, -0.06], size: [0.57, 0.72, 0.2], shade: 0.96, uvSeed: 5020 },
        { pos: [-0.18, 1.06, 0.1], size: [0.2, 0.68, 0.16], shade: 1.0, uvSeed: 5021 },
        { pos: [0.18, 1.06, 0.1], size: [0.2, 0.68, 0.16], shade: 1.0, uvSeed: 5022 },
        { pos: [-0.33, 1.15, 0.14], size: [0.18, 0.36, 0.28], rot: [-0.68, -0.25, 0], shade: 0.98, uvSeed: 5023 },
        { pos: [0.33, 1.15, 0.14], size: [0.18, 0.36, 0.28], rot: [-0.68, 0.25, 0], shade: 0.98, uvSeed: 5024 },
      ];
      const obiBlocks: BlockSpec[] = [
        // 派手な金襴の腹帯
        { pos: [0, 0.92, 0.02], size: [0.58, 0.14, 0.37], shade: 1.02, uvSeed: 5030 },
      ];
      const collarBlocks: BlockSpec[] = [
        { pos: [0, 1.24, 0.1], size: [0.18, 0.32, 0.14], shade: 1.02, uvSeed: 5040 },
        { pos: [-0.15, 0.07, 0.08], size: [0.12, 0.06, 0.17], shade: 1.02, uvSeed: 5041 },
        { pos: [0.15, 0.07, 0.08], size: [0.12, 0.06, 0.17], shade: 1.02, uvSeed: 5042 },
      ];
      const skinBlocks: BlockSpec[] = [
        // 少し前傾してもみ手・菓子折を差し出すポーズ
        { pos: [0, 1.43, 0.04], size: [0.16, 0.1, 0.16], shade: 0.96, uvSeed: 5050 },
        { pos: [0, 1.56, 0.06], size: [0.26, 0.24, 0.25], shade: 1.0, uvSeed: 5051 },
        { pos: [0, 1.54, 0.19], size: [0.055, 0.07, 0.04], shade: 1.02, uvSeed: 5052 },
        { pos: [0, 1.69, 0.09], size: [0.14, 0.04, 0.15], shade: 0.95, uvSeed: 5053 },
        // 菓子折の左右を恭しく支える両手
        { pos: [-0.21, 1.02, 0.33], size: [0.1, 0.1, 0.1], shade: 0.99, uvSeed: 5054 },
        { pos: [0.21, 1.02, 0.33], size: [0.1, 0.1, 0.1], shade: 0.99, uvSeed: 5055 },
      ];
      const hairBlocks: BlockSpec[] = [
        { pos: [-0.13, 1.59, 0.04], size: [0.05, 0.16, 0.24], shade: 1.0, uvSeed: 5060 },
        { pos: [0.13, 1.59, 0.04], size: [0.05, 0.16, 0.24], shade: 1.0, uvSeed: 5061 },
        { pos: [0, 1.59, -0.06], size: [0.27, 0.2, 0.08], shade: 0.96, uvSeed: 5062 },
        { pos: [0, 1.72, 0.05], size: [0.08, 0.06, 0.18], shade: 1.04, uvSeed: 5063 },
      ];
      const bribeBoxBlocks: BlockSpec[] = [
        // 両手で差し出す「山吹色の菓子折（小判入りの木箱・蓋ずらし）」
        { pos: [0, 1.03, 0.38], size: [0.34, 0.11, 0.24], shade: 1.0, uvSeed: 5070 },
        { pos: [0, 1.09, 0.31], size: [0.35, 0.03, 0.12], rot: [-0.35, 0, 0], shade: 1.04, uvSeed: 5071 },
      ];
      const goldBlocks: BlockSpec[] = [
        // 菓子折の中から輝く山吹色の小判（ぎっしり！）
        { pos: [-0.07, 1.09, 0.4], size: [0.12, 0.04, 0.15], shade: 1.08, uvSeed: 5080 },
        { pos: [0.07, 1.09, 0.4], size: [0.12, 0.04, 0.15], shade: 1.1, uvSeed: 5081 },
        { pos: [0, 1.11, 0.4], size: [0.14, 0.03, 0.14], shade: 1.12, uvSeed: 5082 },
        // 帯の金鎖・根付
        { pos: [0.18, 0.9, 0.21], size: [0.06, 0.1, 0.03], shade: 1.06, uvSeed: 5083 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        kimono: buildMergedBlocks(kimonoBlocks, 1.3),
        haori: buildMergedBlocks(haoriBlocks, 1.3),
        obi: buildMergedBlocks(obiBlocks, 1.4),
        collar: buildMergedBlocks(collarBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        bribeBox: buildMergedBlocks(bribeBoxBlocks, 1.4),
        gold: buildMergedBlocks(goldBlocks, 1.6),
      };
    },

    akudaikan: () => {
      // === 56. 悪代官 (深紅袴＋黒漆羽織・金襴裃＋大髷＋大小＋開いた金扇・+Z向き) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.16, 0.025, 0.04], size: [0.15, 0.05, 0.27], shade: 0.95, uvSeed: 5101 },
        { pos: [0.16, 0.025, 0.04], size: [0.15, 0.05, 0.27], shade: 0.95, uvSeed: 5102 },
      ];
      const hakamaBlocks: BlockSpec[] = [
        // 派手で威圧的な深紅の広幅袴
        { pos: [-0.17, 0.46, 0], size: [0.29, 0.85, 0.31], shade: 0.97, uvSeed: 5110 },
        { pos: [0.17, 0.46, 0], size: [0.29, 0.85, 0.31], shade: 0.99, uvSeed: 5111 },
        { pos: [0, 0.79, 0], size: [0.56, 0.29, 0.31], shade: 1.0, uvSeed: 5112 },
      ];
      const coatBlocks: BlockSpec[] = [
        // 黒漆色の威圧的な裃＆袖（反り返り姿勢）
        { pos: [0, 1.38, 0], size: [0.82, 0.09, 0.27], shade: 1.02, uvSeed: 5120 },
        { pos: [-0.31, 1.36, 0], size: [0.23, 0.1, 0.31], rot: [0, 0, 0.14], shade: 1.04, uvSeed: 5121 },
        { pos: [0.31, 1.36, 0], size: [0.23, 0.1, 0.31], rot: [0, 0, -0.14], shade: 1.04, uvSeed: 5122 },
        { pos: [0, 1.14, -0.08], size: [0.52, 0.5, 0.16], shade: 0.96, uvSeed: 5123 },
        { pos: [-0.34, 1.15, 0.01], size: [0.18, 0.44, 0.25], shade: 0.97, uvSeed: 5124 },
        { pos: [0.34, 1.16, 0.06], size: [0.18, 0.42, 0.25], rot: [-0.34, 0, 0], shade: 0.97, uvSeed: 5125 },
      ];
      const goldTrimBlocks: BlockSpec[] = [
        // 金襴の前垂れ＆腰帯
        { pos: [-0.15, 1.14, 0.095], size: [0.19, 0.46, 0.14], shade: 1.02, uvSeed: 5130 },
        { pos: [0.15, 1.14, 0.095], size: [0.19, 0.46, 0.14], shade: 1.02, uvSeed: 5131 },
        { pos: [0, 0.92, 0], size: [0.57, 0.12, 0.33], shade: 1.0, uvSeed: 5132 },
      ];
      const collarBlocks: BlockSpec[] = [
        { pos: [0, 1.24, 0.09], size: [0.16, 0.34, 0.12], shade: 1.02, uvSeed: 5140 },
        { pos: [-0.15, 1.22, 0.18], size: [0.065, 0.065, 0.02], shade: 1.06, uvSeed: 5141 },
        { pos: [0.15, 1.22, 0.18], size: [0.065, 0.065, 0.02], shade: 1.06, uvSeed: 5142 },
        { pos: [-0.16, 0.06, 0.1], size: [0.13, 0.06, 0.16], shade: 1.02, uvSeed: 5143 },
        { pos: [0.16, 0.06, 0.1], size: [0.13, 0.06, 0.16], shade: 1.02, uvSeed: 5144 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.46, 0.01], size: [0.16, 0.1, 0.16], shade: 0.96, uvSeed: 5150 },
        { pos: [0, 1.6, 0.02], size: [0.25, 0.25, 0.25], shade: 1.0, uvSeed: 5151 },
        { pos: [0, 1.58, 0.15], size: [0.05, 0.08, 0.04], shade: 1.02, uvSeed: 5152 },
        // 代官らしい広い月代
        { pos: [0, 1.73, 0.05], size: [0.16, 0.04, 0.17], shade: 0.95, uvSeed: 5153 },
        { pos: [-0.33, 0.9, 0.08], size: [0.1, 0.1, 0.1], shade: 0.98, uvSeed: 5154 },
        { pos: [0.31, 1.08, 0.21], size: [0.1, 0.1, 0.1], shade: 1.0, uvSeed: 5155 },
      ];
      const hairBlocks: BlockSpec[] = [
        // 威張った大髷（太めの丁髷）
        { pos: [-0.125, 1.64, 0], size: [0.05, 0.18, 0.24], shade: 1.0, uvSeed: 5160 },
        { pos: [0.125, 1.64, 0], size: [0.05, 0.18, 0.24], shade: 1.0, uvSeed: 5161 },
        { pos: [0, 1.63, -0.1], size: [0.26, 0.22, 0.08], shade: 0.96, uvSeed: 5162 },
        { pos: [0, 1.73, -0.07], size: [0.13, 0.09, 0.1], shade: 0.98, uvSeed: 5163 },
        { pos: [0, 1.78, 0.02], size: [0.1, 0.08, 0.22], shade: 1.05, uvSeed: 5164 },
      ];
      const katanaBlocks: BlockSpec[] = [
        { pos: [-0.28, 0.92, 0.02], size: [0.06, 0.06, 0.92], rot: [0.35, 0.12, 0], shade: 0.98, uvSeed: 5170 },
        { pos: [-0.26, 0.94, 0.06], size: [0.05, 0.05, 0.56], rot: [0.25, 0.16, 0], shade: 1.02, uvSeed: 5171 },
      ];
      const fanBlocks: BlockSpec[] = [
        // 大きく開いた金扇（扇形に3枚重ねて開いた状態を表現）
        { pos: [0.28, 1.24, 0.3], size: [0.26, 0.22, 0.025], rot: [0.2, -0.2, 0], shade: 1.08, uvSeed: 5180 },
        { pos: [0.21, 1.22, 0.29], size: [0.16, 0.2, 0.025], rot: [0.2, -0.2, 0.42], shade: 1.04, uvSeed: 5181 },
        { pos: [0.35, 1.22, 0.29], size: [0.16, 0.2, 0.025], rot: [0.2, -0.2, -0.42], shade: 1.04, uvSeed: 5182 },
        { pos: [-0.24, 1.06, 0.36], size: [0.1, 0.1, 0.03], rot: [0.35, 0.12, 0], shade: 1.08, uvSeed: 5183 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        hakama: buildMergedBlocks(hakamaBlocks, 1.3),
        coat: buildMergedBlocks(coatBlocks, 1.3),
        goldTrim: buildMergedBlocks(goldTrimBlocks, 1.35),
        collar: buildMergedBlocks(collarBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        katana: buildMergedBlocks(katanaBlocks, 1.6),
        fan: buildMergedBlocks(fanBlocks, 1.6),
      };
    },

    komedawara: () => {
      // === 57. 米俵（こめだわら）(三俵ピラミッド積み・俵縄5本締め＋前後桟俵・幅約0.98m × 奥行0.86m × 高0.84m) ===
      const strawBalesBlocks: BlockSpec[] = [];
      const endCapsBlocks: BlockSpec[] = [];
      const ropesBlocks: BlockSpec[] = [];

      const baleCenters: [number, number, number][] = [
        [-0.24, 0.22, 0],
        [0.24, 0.22, 0],
        [0, 0.61, 0],
      ];

      baleCenters.forEach(([bx, by, bz], idx) => {
        const sb = 5200 + idx * 30;
        // 俵本体（2軸重ねでふっくら円筒形）
        strawBalesBlocks.push(
          { pos: [bx, by, bz], size: [0.44, 0.36, 0.82], shade: 1.0, uvSeed: sb + 1 },
          { pos: [bx, by, bz], size: [0.36, 0.44, 0.82], shade: 0.96, uvSeed: sb + 2 }
        );
        // 前後の桟俵（さんだわら・丸い藁蓋）
        endCapsBlocks.push(
          { pos: [bx, by, bz + 0.415], size: [0.32, 0.32, 0.03], shade: 1.02, uvSeed: sb + 5 },
          { pos: [bx, by, bz - 0.415], size: [0.32, 0.32, 0.03], shade: 1.0, uvSeed: sb + 6 }
        );
        // 俵縄（3箇所の締め縄リング）
        for (const rz of [-0.26, 0, 0.26]) {
          ropesBlocks.push(
            { pos: [bx, by, bz + rz], size: [0.46, 0.38, 0.045], shade: 1.0, uvSeed: sb + 10 + Math.round((rz + 0.3) * 10) },
            { pos: [bx, by, bz + rz], size: [0.38, 0.46, 0.045], shade: 0.98, uvSeed: sb + 20 + Math.round((rz + 0.3) * 10) }
          );
        }
      });

      return {
        strawBales: buildMergedBlocks(strawBalesBlocks, 1.35),
        endCaps: buildMergedBlocks(endCapsBlocks, 1.4),
        ropes: buildMergedBlocks(ropesBlocks, 1.5),
      };
    },

    sendo: () => {
      // === 58. 船頭（船漕ぎ）(約1.72m・+Z向き・藍半纏＋股引＋ねじり鉢巻＋長い櫓・棹) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.15, 0.025, 0.05], size: [0.13, 0.05, 0.25], shade: 0.95, uvSeed: 5301 },
        { pos: [0.15, 0.025, 0.02], size: [0.13, 0.05, 0.25], shade: 0.95, uvSeed: 5302 },
      ];
      const leggingsBlocks: BlockSpec[] = [
        // 裾をまくった股引（太腿〜膝下）
        { pos: [-0.14, 0.58, 0.02], size: [0.18, 0.52, 0.2], shade: 0.96, uvSeed: 5310 },
        { pos: [0.14, 0.58, -0.02], size: [0.18, 0.52, 0.2], shade: 0.98, uvSeed: 5311 },
        { pos: [0, 0.84, 0], size: [0.44, 0.2, 0.26], shade: 1.0, uvSeed: 5312 },
      ];
      const hantenBlocks: BlockSpec[] = [
        // 肩肌脱ぎ気味の藍半纏
        { pos: [0, 1.15, -0.02], size: [0.46, 0.52, 0.24], shade: 0.98, uvSeed: 5320 },
        { pos: [-0.16, 1.14, 0.09], size: [0.15, 0.48, 0.09], shade: 0.95, uvSeed: 5321 },
        { pos: [0.16, 1.14, 0.09], size: [0.15, 0.48, 0.09], shade: 0.95, uvSeed: 5322 },
        { pos: [-0.3, 1.24, 0], size: [0.14, 0.28, 0.2], rot: [0, 0, 0.08], shade: 0.96, uvSeed: 5323 },
        { pos: [0.3, 1.26, 0.04], size: [0.14, 0.26, 0.2], rot: [-0.28, 0, -0.1], shade: 0.96, uvSeed: 5324 },
      ];
      const whiteClothBlocks: BlockSpec[] = [
        // ねじり鉢巻＋腰帯（三尺帯）
        { pos: [0, 1.66, 0.01], size: [0.25, 0.06, 0.25], shade: 1.04, uvSeed: 5330 },
        { pos: [0.13, 1.68, -0.06], size: [0.05, 0.08, 0.08], rot: [0.2, 0.2, 0.3], shade: 1.02, uvSeed: 5331 },
        { pos: [0, 0.91, 0], size: [0.47, 0.1, 0.28], shade: 1.0, uvSeed: 5332 },
        { pos: [0.14, 0.82, 0.14], size: [0.07, 0.18, 0.04], shade: 0.98, uvSeed: 5333 },
      ];
      const skinBlocks: BlockSpec[] = [
        // 日焼けした胸・露出した腕と脛・顔
        { pos: [-0.14, 0.2, 0.03], size: [0.12, 0.32, 0.13], shade: 0.95, uvSeed: 5340 },
        { pos: [0.14, 0.2, -0.01], size: [0.12, 0.32, 0.13], shade: 0.95, uvSeed: 5341 },
        { pos: [0, 1.22, 0.08], size: [0.15, 0.28, 0.1], shade: 0.98, uvSeed: 5342 },
        { pos: [0, 1.44, 0.01], size: [0.14, 0.1, 0.14], shade: 0.97, uvSeed: 5343 },
        { pos: [0, 1.57, 0.02], size: [0.23, 0.23, 0.23], shade: 1.0, uvSeed: 5344 },
        { pos: [0, 1.56, 0.14], size: [0.04, 0.07, 0.03], shade: 1.02, uvSeed: 5345 },
        // 両腕（右手で上、左手で下を支える構え）
        { pos: [-0.31, 1.02, 0.06], size: [0.1, 0.24, 0.1], rot: [-0.32, 0, 0.12], shade: 0.98, uvSeed: 5346 },
        { pos: [-0.27, 0.91, 0.16], size: [0.1, 0.1, 0.1], shade: 1.0, uvSeed: 5347 },
        { pos: [0.3, 1.12, 0.14], size: [0.1, 0.22, 0.1], rot: [-0.6, 0, -0.15], shade: 0.98, uvSeed: 5348 },
        { pos: [0.26, 1.12, 0.24], size: [0.1, 0.1, 0.1], shade: 1.0, uvSeed: 5349 },
      ];
      const hairBlocks: BlockSpec[] = [
        { pos: [0, 1.63, -0.02], size: [0.24, 0.16, 0.23], shade: 0.98, uvSeed: 5350 },
        { pos: [0, 1.72, -0.03], size: [0.08, 0.09, 0.16], shade: 1.03, uvSeed: 5351 },
      ];
      const oarWoodBlocks: BlockSpec[] = [
        // 長い船竿・櫓の柄（右手〜左下前方へ斜め構え、y >= 0.04）
        { pos: [0.28, 0.98, 0.1], size: [0.055, 1.9, 0.055], rot: [0.42, 0, 0.18], shade: 1.0, uvSeed: 5360 },
      ];
      const oarBladeBlocks: BlockSpec[] = [
        // 櫓・櫂の木製水かき部
        { pos: [0.14, 0.22, -0.24], size: [0.14, 0.44, 0.035], rot: [0.42, 0, 0.18], shade: 0.98, uvSeed: 5370 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        leggings: buildMergedBlocks(leggingsBlocks, 1.35),
        hanten: buildMergedBlocks(hantenBlocks, 1.3),
        whiteCloth: buildMergedBlocks(whiteClothBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        oarWood: buildMergedBlocks(oarWoodBlocks, 1.4),
        oarBlade: buildMergedBlocks(oarBladeBlocks, 1.35),
      };
    },

    rojinMale: () => {
      // === 59. 老人（男・ご隠居）(約1.58m・+Z向き・茶ちゃんちゃんこ＋白髪＋髭＋杖) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.12, 0.03, 0.04], size: [0.13, 0.06, 0.24], shade: 0.95, uvSeed: 5401 },
        { pos: [0.12, 0.03, 0.04], size: [0.13, 0.06, 0.24], shade: 0.95, uvSeed: 5402 },
      ];
      const kimonoBlocks: BlockSpec[] = [
        // 渋い墨鼠色の着物（やや前傾・腰曲がり風）
        { pos: [0, 0.44, -0.02], size: [0.48, 0.76, 0.3], shade: 0.96, uvSeed: 5410 },
        { pos: [0, 1.0, 0.01], size: [0.43, 0.44, 0.25], rot: [0.12, 0, 0], shade: 0.98, uvSeed: 5411 },
        { pos: [-0.27, 1.02, 0.03], size: [0.14, 0.38, 0.22], rot: [0.12, 0, 0], shade: 0.97, uvSeed: 5412 },
        { pos: [0.27, 1.0, 0.08], size: [0.14, 0.36, 0.22], rot: [-0.2, 0, 0], shade: 0.97, uvSeed: 5413 },
      ];
      const vestBlocks: BlockSpec[] = [
        // 暖かい茶杉色のちゃんちゃんこ（袖なし羽織）
        { pos: [0, 1.04, 0.01], size: [0.46, 0.42, 0.27], rot: [0.12, 0, 0], shade: 1.0, uvSeed: 5420 },
        { pos: [0, 0.8, 0.02], size: [0.45, 0.11, 0.27], shade: 0.94, uvSeed: 5421 },
      ];
      const whiteClothBlocks: BlockSpec[] = [
        { pos: [0, 1.15, 0.11], size: [0.14, 0.2, 0.09], rot: [0.12, 0, 0], shade: 1.02, uvSeed: 5430 },
        { pos: [-0.12, 0.08, 0.07], size: [0.1, 0.06, 0.15], shade: 1.02, uvSeed: 5431 },
        { pos: [0.12, 0.08, 0.07], size: [0.1, 0.06, 0.15], shade: 1.02, uvSeed: 5432 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.29, 0.05], size: [0.13, 0.09, 0.13], shade: 0.96, uvSeed: 5440 },
        { pos: [0, 1.41, 0.08], size: [0.22, 0.22, 0.22], shade: 1.0, uvSeed: 5441 },
        { pos: [0, 1.39, 0.19], size: [0.04, 0.06, 0.03], shade: 1.02, uvSeed: 5442 },
        { pos: [-0.26, 0.78, 0.06], size: [0.09, 0.09, 0.09], shade: 0.98, uvSeed: 5443 },
        { pos: [0.27, 0.88, 0.18], size: [0.09, 0.09, 0.09], shade: 1.0, uvSeed: 5444 },
      ];
      const hairWhiteBlocks: BlockSpec[] = [
        // 白髪頭＋ちょんまげ＋白い口髭・顎髭
        { pos: [0, 1.46, 0.06], size: [0.23, 0.14, 0.22], shade: 1.02, uvSeed: 5450 },
        { pos: [0, 1.54, 0.05], size: [0.07, 0.06, 0.15], shade: 1.05, uvSeed: 5451 },
        { pos: [0, 1.31, 0.19], size: [0.09, 0.1, 0.04], shade: 1.02, uvSeed: 5452 },
      ];
      const caneBlocks: BlockSpec[] = [
        // 右手持ちの木の杖
        { pos: [0.28, 0.48, 0.22], size: [0.045, 0.96, 0.045], rot: [0.04, 0, 0], shade: 1.0, uvSeed: 5460 },
        { pos: [0.28, 0.95, 0.18], size: [0.05, 0.05, 0.12], shade: 1.04, uvSeed: 5461 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        kimono: buildMergedBlocks(kimonoBlocks, 1.35),
        vest: buildMergedBlocks(vestBlocks, 1.35),
        whiteCloth: buildMergedBlocks(whiteClothBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hairWhite: buildMergedBlocks(hairWhiteBlocks, 1.5),
        cane: buildMergedBlocks(caneBlocks, 1.4),
      };
    },

    rojinFemale: () => {
      // === 60. 老人（女・おばあさん）(約1.50m・+Z向き・藍着物＋茶前掛け＋白髪丸髷＋杖) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.11, 0.025, 0.04], size: [0.12, 0.05, 0.22], shade: 0.96, uvSeed: 5501 },
        { pos: [0.11, 0.025, 0.04], size: [0.12, 0.05, 0.22], shade: 0.96, uvSeed: 5502 },
      ];
      const kimonoBlocks: BlockSpec[] = [
        { pos: [0, 0.42, -0.02], size: [0.46, 0.72, 0.3], shade: 0.96, uvSeed: 5510 },
        { pos: [0, 0.95, 0.02], size: [0.4, 0.42, 0.24], rot: [0.15, 0, 0], shade: 0.98, uvSeed: 5511 },
        { pos: [-0.25, 0.95, 0.08], size: [0.13, 0.36, 0.2], rot: [-0.22, 0, 0], shade: 0.97, uvSeed: 5512 },
        { pos: [0.25, 0.96, 0.03], size: [0.13, 0.36, 0.2], rot: [0.15, 0, 0], shade: 0.97, uvSeed: 5513 },
      ];
      const apronBlocks: BlockSpec[] = [
        // 温かい茶色の前掛け＆太帯
        { pos: [0, 0.56, 0.14], size: [0.34, 0.46, 0.05], shade: 1.0, uvSeed: 5520 },
        { pos: [0, 0.79, 0.01], size: [0.43, 0.15, 0.27], shade: 0.98, uvSeed: 5521 },
        { pos: [0, 0.8, -0.15], size: [0.24, 0.18, 0.09], shade: 0.96, uvSeed: 5522 },
      ];
      const whiteClothBlocks: BlockSpec[] = [
        { pos: [0, 1.1, 0.12], size: [0.13, 0.18, 0.08], rot: [0.15, 0, 0], shade: 1.02, uvSeed: 5530 },
        { pos: [-0.11, 0.07, 0.06], size: [0.09, 0.05, 0.14], shade: 1.02, uvSeed: 5531 },
        { pos: [0.11, 0.07, 0.06], size: [0.09, 0.05, 0.14], shade: 1.02, uvSeed: 5532 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.23, 0.06], size: [0.12, 0.09, 0.12], shade: 0.98, uvSeed: 5540 },
        { pos: [0, 1.35, 0.09], size: [0.2, 0.2, 0.2], shade: 1.0, uvSeed: 5541 },
        { pos: [0, 1.34, 0.19], size: [0.035, 0.055, 0.03], shade: 1.02, uvSeed: 5542 },
        { pos: [-0.25, 0.82, 0.18], size: [0.085, 0.085, 0.085], shade: 1.0, uvSeed: 5543 },
        { pos: [0.24, 0.75, 0.07], size: [0.085, 0.085, 0.085], shade: 0.98, uvSeed: 5544 },
      ];
      const hairWhiteBlocks: BlockSpec[] = [
        // 銀白髪の丸髷（お団子）
        { pos: [0, 1.4, 0.07], size: [0.22, 0.16, 0.21], shade: 1.02, uvSeed: 5550 },
        { pos: [0, 1.39, -0.05], size: [0.14, 0.13, 0.11], shade: 1.05, uvSeed: 5551 },
      ];
      const caneBlocks: BlockSpec[] = [
        { pos: [-0.26, 0.45, 0.21], size: [0.042, 0.9, 0.042], rot: [0.04, 0, 0], shade: 1.0, uvSeed: 5560 },
        { pos: [-0.26, 0.89, 0.17], size: [0.048, 0.048, 0.11], shade: 1.04, uvSeed: 5561 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        kimono: buildMergedBlocks(kimonoBlocks, 1.35),
        apron: buildMergedBlocks(apronBlocks, 1.35),
        whiteCloth: buildMergedBlocks(whiteClothBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hairWhite: buildMergedBlocks(hairWhiteBlocks, 1.5),
        cane: buildMergedBlocks(caneBlocks, 1.4),
      };
    },

    mizuchayaGirl: () => {
      // === 61. 水茶屋の看板娘 (約1.58m・+Z向き・藍着物＋茜前掛け＋白襷＋漆お盆・湯呑み2客) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.11, 0.03, 0.04], size: [0.12, 0.06, 0.22], shade: 0.96, uvSeed: 5601 },
        { pos: [0.11, 0.03, 0.04], size: [0.12, 0.06, 0.22], shade: 0.96, uvSeed: 5602 },
      ];
      const kimonoBlocks: BlockSpec[] = [
        { pos: [0, 0.44, 0], size: [0.44, 0.74, 0.28], shade: 0.97, uvSeed: 5610 },
        { pos: [0, 1.02, 0], size: [0.38, 0.44, 0.22], shade: 1.0, uvSeed: 5611 },
        { pos: [-0.25, 1.03, 0.05], size: [0.13, 0.36, 0.2], rot: [-0.36, 0, 0], shade: 0.98, uvSeed: 5612 },
        { pos: [0.25, 1.03, 0.05], size: [0.13, 0.36, 0.2], rot: [-0.36, 0, 0], shade: 0.98, uvSeed: 5613 },
      ];
      const apronBlocks: BlockSpec[] = [
        // 華やかな赤前掛け・赤帯・髪の赤リボン飾り
        { pos: [0, 0.54, 0.145], size: [0.33, 0.48, 0.04], shade: 1.0, uvSeed: 5620 },
        { pos: [0, 0.84, 0], size: [0.41, 0.15, 0.25], shade: 1.02, uvSeed: 5621 },
        { pos: [0, 0.86, -0.15], size: [0.26, 0.2, 0.09], shade: 0.98, uvSeed: 5622 },
        { pos: [-0.11, 1.54, 0.02], size: [0.06, 0.07, 0.06], shade: 1.05, uvSeed: 5623 },
      ];
      const whiteClothBlocks: BlockSpec[] = [
        // 白襷（たすき）＋白半襟＋白足袋
        { pos: [0, 1.2, 0.095], size: [0.13, 0.18, 0.08], shade: 1.02, uvSeed: 5630 },
        { pos: [0, 1.04, 0.115], size: [0.05, 0.38, 0.03], rot: [0, 0, 0.55], shade: 1.0, uvSeed: 5631 },
        { pos: [0, 1.04, 0.115], size: [0.05, 0.38, 0.03], rot: [0, 0, -0.55], shade: 1.0, uvSeed: 5632 },
        { pos: [0, 1.04, -0.115], size: [0.05, 0.38, 0.03], rot: [0, 0, 0.55], shade: 1.0, uvSeed: 5633 },
        { pos: [0, 1.04, -0.115], size: [0.05, 0.38, 0.03], rot: [0, 0, -0.55], shade: 1.0, uvSeed: 5634 },
        { pos: [-0.11, 0.08, 0.06], size: [0.09, 0.05, 0.14], shade: 1.02, uvSeed: 5635 },
        { pos: [0.11, 0.08, 0.06], size: [0.09, 0.05, 0.14], shade: 1.02, uvSeed: 5636 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.29, 0.01], size: [0.11, 0.1, 0.11], shade: 0.98, uvSeed: 5640 },
        { pos: [0, 1.42, 0.02], size: [0.2, 0.21, 0.2], shade: 1.01, uvSeed: 5641 },
        { pos: [0, 1.41, 0.125], size: [0.035, 0.055, 0.03], shade: 1.02, uvSeed: 5642 },
        { pos: [-0.18, 0.96, 0.23], size: [0.085, 0.085, 0.085], shade: 1.0, uvSeed: 5643 },
        { pos: [0.18, 0.96, 0.23], size: [0.085, 0.085, 0.085], shade: 1.0, uvSeed: 5644 },
      ];
      const hairBlocks: BlockSpec[] = [
        { pos: [0, 1.46, -0.01], size: [0.22, 0.19, 0.21], shade: 0.98, uvSeed: 5650 },
        { pos: [-0.12, 1.45, 0], size: [0.07, 0.14, 0.16], shade: 1.0, uvSeed: 5651 },
        { pos: [0.12, 1.45, 0], size: [0.07, 0.14, 0.16], shade: 1.0, uvSeed: 5652 },
        { pos: [0, 1.57, -0.03], size: [0.11, 0.09, 0.15], shade: 1.04, uvSeed: 5653 },
      ];
      const trayBlocks: BlockSpec[] = [
        // 両手で差し出す黒漆の丸盆
        { pos: [0, 0.98, 0.31], size: [0.36, 0.035, 0.26], shade: 1.0, uvSeed: 5660 },
      ];
      const cupsBlocks: BlockSpec[] = [
        // お盆の上の湯呑み茶碗2客
        { pos: [-0.08, 1.035, 0.31], size: [0.07, 0.075, 0.07], shade: 1.03, uvSeed: 5670 },
        { pos: [0.08, 1.035, 0.31], size: [0.07, 0.075, 0.07], shade: 1.03, uvSeed: 5671 },
      ];
      const brassBlocks: BlockSpec[] = [
        { pos: [0.11, 1.54, 0.04], size: [0.03, 0.14, 0.03], rot: [0, 0, -0.4], shade: 1.06, uvSeed: 5680 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        kimono: buildMergedBlocks(kimonoBlocks, 1.35),
        apron: buildMergedBlocks(apronBlocks, 1.35),
        whiteCloth: buildMergedBlocks(whiteClothBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        tray: buildMergedBlocks(trayBlocks, 1.4),
        cups: buildMergedBlocks(cupsBlocks, 1.5),
        brass: buildMergedBlocks(brassBlocks, 1.6),
      };
    },

    geisha: () => {
      // === 62. 芸者（げいしゃ）(約1.64m・+Z向き・粋な藍着物＋朱金お太鼓帯＋島田髷＋三味線) ===
      const shoesBlocks: BlockSpec[] = [
        { pos: [-0.1, 0.045, 0.04], size: [0.12, 0.09, 0.21], shade: 0.98, uvSeed: 5701 },
        { pos: [0.1, 0.045, 0.04], size: [0.12, 0.09, 0.21], shade: 0.98, uvSeed: 5702 },
      ];
      const kimonoBlocks: BlockSpec[] = [
        // すらりとした裾引き風の紺着物
        { pos: [0, 0.43, -0.02], size: [0.43, 0.72, 0.3], shade: 0.95, uvSeed: 5710 },
        { pos: [0, 0.96, 0], size: [0.37, 0.38, 0.22], shade: 0.99, uvSeed: 5711 },
        { pos: [0, 1.18, 0], size: [0.36, 0.26, 0.21], shade: 1.0, uvSeed: 5712 },
        { pos: [-0.24, 1.04, 0.04], size: [0.13, 0.46, 0.22], rot: [-0.24, 0, 0], shade: 0.97, uvSeed: 5713 },
        { pos: [0.24, 1.04, 0.05], size: [0.13, 0.46, 0.22], rot: [-0.34, 0, 0], shade: 0.97, uvSeed: 5714 },
      ];
      const obiRedBlocks: BlockSpec[] = [
        // 朱色の帯揚げ＆お太鼓下層
        { pos: [0, 0.91, 0], size: [0.4, 0.19, 0.24], shade: 1.02, uvSeed: 5720 },
        { pos: [0, 0.92, -0.17], size: [0.28, 0.26, 0.12], shade: 1.0, uvSeed: 5721 },
      ];
      const obiGoldBlocks: BlockSpec[] = [
        // 金襴のお太鼓帯表面＆帯締め
        { pos: [0, 0.92, -0.21], size: [0.24, 0.22, 0.06], shade: 1.04, uvSeed: 5730 },
        { pos: [0, 0.91, 0.125], size: [0.39, 0.04, 0.03], shade: 1.06, uvSeed: 5731 },
      ];
      const whiteClothBlocks: BlockSpec[] = [
        // 粋な抜き衣紋の白襟＋白足袋＋三味線の皮胴
        { pos: [0, 1.24, 0.09], size: [0.14, 0.18, 0.09], shade: 1.02, uvSeed: 5740 },
        { pos: [0, 1.29, -0.09], size: [0.14, 0.1, 0.05], shade: 1.0, uvSeed: 5741 },
        { pos: [-0.1, 0.11, 0.06], size: [0.09, 0.06, 0.15], shade: 1.02, uvSeed: 5742 },
        { pos: [0.1, 0.11, 0.06], size: [0.09, 0.06, 0.15], shade: 1.02, uvSeed: 5743 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.35, 0], size: [0.11, 0.11, 0.11], shade: 0.98, uvSeed: 5750 },
        { pos: [0, 1.48, 0.02], size: [0.19, 0.21, 0.2], shade: 1.02, uvSeed: 5751 },
        { pos: [0, 1.47, 0.125], size: [0.035, 0.055, 0.03], shade: 1.03, uvSeed: 5752 },
        { pos: [-0.2, 1.12, 0.16], size: [0.08, 0.08, 0.08], shade: 1.0, uvSeed: 5753 },
        { pos: [0.14, 0.98, 0.18], size: [0.08, 0.08, 0.08], shade: 1.0, uvSeed: 5754 },
      ];
      const hairBlocks: BlockSpec[] = [
        { pos: [0, 1.52, -0.01], size: [0.22, 0.19, 0.21], shade: 0.98, uvSeed: 5760 },
        { pos: [-0.12, 1.51, 0], size: [0.07, 0.14, 0.16], shade: 1.0, uvSeed: 5761 },
        { pos: [0.12, 1.51, 0], size: [0.07, 0.14, 0.16], shade: 1.0, uvSeed: 5762 },
        { pos: [0, 1.45, -0.13], size: [0.16, 0.14, 0.1], shade: 0.96, uvSeed: 5763 },
        { pos: [0, 1.63, -0.03], size: [0.11, 0.1, 0.17], shade: 1.04, uvSeed: 5764 },
      ];
      const shamisenWoodBlocks: BlockSpec[] = [
        // 三味線の長い棹（左斜め上へ）＋天神＋撥
        { pos: [-0.08, 1.12, 0.18], size: [0.045, 0.88, 0.045], rot: [0.12, 0, 0.72], shade: 1.0, uvSeed: 5770 },
        { pos: [0.16, 0.93, 0.22], size: [0.08, 0.09, 0.025], rot: [0.1, 0, -0.4], shade: 1.04, uvSeed: 5771 },
      ];
      const shamisenBodyBlocks: BlockSpec[] = [
        // 三味線の白い皮張り四角胴
        { pos: [0.13, 0.95, 0.17], size: [0.22, 0.22, 0.09], rot: [0.08, 0, 0.72], shade: 1.02, uvSeed: 5780 },
      ];
      const brassBlocks: BlockSpec[] = [
        { pos: [0, 1.58, -0.02], size: [0.3, 0.025, 0.025], shade: 1.08, uvSeed: 5790 },
        { pos: [0.12, 1.59, 0.05], size: [0.04, 0.06, 0.04], shade: 1.06, uvSeed: 5791 },
      ];
      return {
        shoes: buildMergedBlocks(shoesBlocks, 1.4),
        kimono: buildMergedBlocks(kimonoBlocks, 1.35),
        obiRed: buildMergedBlocks(obiRedBlocks, 1.4),
        obiGold: buildMergedBlocks(obiGoldBlocks, 1.45),
        whiteCloth: buildMergedBlocks(whiteClothBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        shamisenWood: buildMergedBlocks(shamisenWoodBlocks, 1.4),
        shamisenBody: buildMergedBlocks(shamisenBodyBlocks, 1.5),
        brass: buildMergedBlocks(brassBlocks, 1.6),
      };
    },

    oiran: () => {
      // === 63. 花魁・遊女（おいらん）(約1.86m・+Z向き・三枚歯高下駄＋豪華打掛＋前結び俎板帯＋放射状金簪) ===
      const getaBlocks: BlockSpec[] = [
        // 高い黒漆の三枚歯高下駄（左右各台＋3本歯）
        { pos: [-0.13, 0.18, 0.04], size: [0.15, 0.05, 0.28], shade: 1.0, uvSeed: 5801 },
        { pos: [0.13, 0.18, 0.04], size: [0.15, 0.05, 0.28], shade: 1.0, uvSeed: 5802 },
        forTooth(-0.13, -0.05),
        forTooth(-0.13, 0.04),
        forTooth(-0.13, 0.13),
        forTooth(0.13, -0.05),
        forTooth(0.13, 0.04),
        forTooth(0.13, 0.13),
      ];
      function forTooth(x: number, z: number): BlockSpec {
        return { pos: [x, 0.08, z], size: [0.14, 0.16, 0.035], shade: 0.94, uvSeed: 5805 };
      }
      const uchikakeBlocks: BlockSpec[] = [
        // ボリューム豊かな深紅の打掛（裾引き＋肩掛け袖）
        { pos: [0, 0.45, -0.05], size: [0.64, 0.6, 0.46], shade: 0.96, uvSeed: 5810 },
        { pos: [0, 0.86, -0.02], size: [0.54, 0.46, 0.36], shade: 0.99, uvSeed: 5811 },
        { pos: [0, 1.24, -0.01], size: [0.46, 0.44, 0.26], shade: 1.02, uvSeed: 5812 },
        // 豪華な大振袖
        { pos: [-0.32, 1.04, 0.04], size: [0.18, 0.66, 0.26], rot: [0, 0, -0.08], shade: 0.98, uvSeed: 5813 },
        { pos: [0.32, 1.04, 0.04], size: [0.18, 0.66, 0.26], rot: [0, 0, 0.08], shade: 0.98, uvSeed: 5814 },
      ];
      const kosodeBlocks: BlockSpec[] = [
        // 内側の白い小袖・襟・素足風白足袋
        { pos: [0, 0.56, 0.16], size: [0.22, 0.72, 0.09], shade: 1.0, uvSeed: 5820 },
        { pos: [0, 1.38, 0.1], size: [0.16, 0.22, 0.09], shade: 1.02, uvSeed: 5821 },
        { pos: [-0.13, 0.23, 0.06], size: [0.11, 0.06, 0.17], shade: 1.02, uvSeed: 5822 },
        { pos: [0.13, 0.23, 0.06], size: [0.11, 0.06, 0.17], shade: 1.02, uvSeed: 5823 },
      ];
      const obiGoldBlocks: BlockSpec[] = [
        // 花魁特有の大きな「前結び・俎板（まないた）帯」
        { pos: [0, 1.02, 0.04], size: [0.48, 0.24, 0.29], shade: 1.02, uvSeed: 5830 },
        { pos: [0, 1.02, 0.22], size: [0.38, 0.34, 0.14], shade: 1.06, uvSeed: 5831 },
        { pos: [0, 0.74, 0.23], size: [0.26, 0.28, 0.07], shade: 1.0, uvSeed: 5832 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.48, 0.01], size: [0.12, 0.11, 0.12], shade: 1.0, uvSeed: 5840 },
        { pos: [0, 1.61, 0.02], size: [0.21, 0.22, 0.21], shade: 1.03, uvSeed: 5841 },
        { pos: [0, 1.6, 0.13], size: [0.035, 0.055, 0.03], shade: 1.04, uvSeed: 5842 },
        { pos: [-0.19, 1.02, 0.18], size: [0.085, 0.085, 0.085], shade: 1.01, uvSeed: 5843 },
        { pos: [0.19, 1.02, 0.18], size: [0.085, 0.085, 0.085], shade: 1.01, uvSeed: 5844 },
      ];
      const hairBlocks: BlockSpec[] = [
        // 大きく張り出した伊達兵庫髷
        { pos: [0, 1.65, -0.01], size: [0.26, 0.21, 0.24], shade: 0.98, uvSeed: 5850 },
        { pos: [-0.18, 1.64, 0], size: [0.12, 0.17, 0.2], shade: 1.0, uvSeed: 5851 },
        { pos: [0.18, 1.64, 0], size: [0.12, 0.17, 0.2], shade: 1.0, uvSeed: 5852 },
        { pos: [0, 1.56, -0.15], size: [0.22, 0.17, 0.14], shade: 0.96, uvSeed: 5853 },
        { pos: [-0.09, 1.77, -0.03], size: [0.12, 0.14, 0.19], rot: [0, 0, 0.18], shade: 1.04, uvSeed: 5854 },
        { pos: [0.09, 1.77, -0.03], size: [0.12, 0.14, 0.19], rot: [0, 0, -0.18], shade: 1.04, uvSeed: 5855 },
      ];
      const kanzashiBlocks: BlockSpec[] = [
        // 花魁の象徴：扇状に並ぶ多数の金色簪（かんざし）＆笄
        { pos: [0, 1.71, 0.06], size: [0.56, 0.035, 0.035], shade: 1.08, uvSeed: 5860 },
        { pos: [-0.22, 1.75, 0.07], size: [0.025, 0.24, 0.025], rot: [0, 0, 0.65], shade: 1.08, uvSeed: 5861 },
        { pos: [-0.13, 1.79, 0.08], size: [0.025, 0.22, 0.025], rot: [0, 0, 0.35], shade: 1.08, uvSeed: 5862 },
        { pos: [0, 1.81, 0.09], size: [0.04, 0.2, 0.03], shade: 1.1, uvSeed: 5863 },
        { pos: [0.13, 1.79, 0.08], size: [0.025, 0.22, 0.025], rot: [0, 0, -0.35], shade: 1.08, uvSeed: 5864 },
        { pos: [0.22, 1.75, 0.07], size: [0.025, 0.24, 0.025], rot: [0, 0, -0.65], shade: 1.08, uvSeed: 5865 },
        { pos: [-0.18, 1.62, 0.11], size: [0.03, 0.18, 0.03], rot: [0.15, 0, 0.2], shade: 1.06, uvSeed: 5866 },
        { pos: [0.18, 1.62, 0.11], size: [0.03, 0.18, 0.03], rot: [0.15, 0, -0.2], shade: 1.06, uvSeed: 5867 },
      ];
      return {
        geta: buildMergedBlocks(getaBlocks, 1.45),
        uchikake: buildMergedBlocks(uchikakeBlocks, 1.3),
        kosode: buildMergedBlocks(kosodeBlocks, 1.45),
        obiGold: buildMergedBlocks(obiGoldBlocks, 1.4),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        kanzashi: buildMergedBlocks(kanzashiBlocks, 1.6),
      };
    },

    ojochu: () => {
      // === 64. お女中・腰元（おじょちゅう）(約1.56m・+Z向き・落ち着いた藍着物＋朱帯＋白足袋＋文箱お盆) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.1, 0.025, 0.04], size: [0.11, 0.05, 0.21], shade: 0.96, uvSeed: 5901 },
        { pos: [0.1, 0.025, 0.04], size: [0.11, 0.05, 0.21], shade: 0.96, uvSeed: 5902 },
      ];
      const kimonoBlocks: BlockSpec[] = [
        { pos: [0, 0.43, 0], size: [0.42, 0.72, 0.27], shade: 0.96, uvSeed: 5910 },
        { pos: [0, 1.0, 0], size: [0.36, 0.43, 0.21], shade: 0.99, uvSeed: 5911 },
        { pos: [-0.23, 0.99, 0.04], size: [0.12, 0.38, 0.19], rot: [-0.25, 0, 0], shade: 0.97, uvSeed: 5912 },
        { pos: [0.23, 0.99, 0.04], size: [0.12, 0.38, 0.19], rot: [-0.25, 0, 0], shade: 0.97, uvSeed: 5913 },
      ];
      const obiBlocks: BlockSpec[] = [
        // 控えめな朱色の帯とお文庫結び
        { pos: [0, 0.84, 0], size: [0.39, 0.17, 0.24], shade: 1.0, uvSeed: 5920 },
        { pos: [0, 0.86, -0.15], size: [0.25, 0.2, 0.09], shade: 0.98, uvSeed: 5921 },
      ];
      const whiteClothBlocks: BlockSpec[] = [
        { pos: [0, 1.17, 0.09], size: [0.12, 0.17, 0.075], shade: 1.02, uvSeed: 5930 },
        { pos: [-0.1, 0.07, 0.06], size: [0.09, 0.05, 0.14], shade: 1.02, uvSeed: 5931 },
        { pos: [0.1, 0.07, 0.06], size: [0.09, 0.05, 0.14], shade: 1.02, uvSeed: 5932 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.26, 0.01], size: [0.11, 0.09, 0.11], shade: 0.98, uvSeed: 5940 },
        { pos: [0, 1.38, 0.02], size: [0.19, 0.2, 0.19], shade: 1.01, uvSeed: 5941 },
        { pos: [0, 1.37, 0.12], size: [0.035, 0.05, 0.03], shade: 1.02, uvSeed: 5942 },
        { pos: [-0.15, 0.89, 0.18], size: [0.08, 0.08, 0.08], shade: 1.0, uvSeed: 5943 },
        { pos: [0.15, 0.89, 0.18], size: [0.08, 0.08, 0.08], shade: 1.0, uvSeed: 5944 },
      ];
      const hairBlocks: BlockSpec[] = [
        // 落ち着いた片外し・吹輪髷
        { pos: [0, 1.42, -0.01], size: [0.21, 0.18, 0.2], shade: 0.98, uvSeed: 5950 },
        { pos: [-0.11, 1.41, 0], size: [0.065, 0.13, 0.15], shade: 1.0, uvSeed: 5951 },
        { pos: [0.11, 1.41, 0], size: [0.065, 0.13, 0.15], shade: 1.0, uvSeed: 5952 },
        { pos: [0, 1.52, -0.04], size: [0.11, 0.08, 0.15], shade: 1.03, uvSeed: 5953 },
      ];
      const trayBlocks: BlockSpec[] = [
        // お屋敷用の朱漆お盆＋文箱
        { pos: [0, 0.91, 0.24], size: [0.28, 0.03, 0.2], shade: 1.0, uvSeed: 5960 },
        { pos: [0, 0.95, 0.24], size: [0.18, 0.05, 0.13], shade: 1.04, uvSeed: 5961 },
      ];
      const brassBlocks: BlockSpec[] = [
        { pos: [0.09, 1.5, -0.03], size: [0.14, 0.025, 0.025], shade: 1.06, uvSeed: 5970 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        kimono: buildMergedBlocks(kimonoBlocks, 1.35),
        obi: buildMergedBlocks(obiBlocks, 1.4),
        whiteCloth: buildMergedBlocks(whiteClothBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        tray: buildMergedBlocks(trayBlocks, 1.4),
        brass: buildMergedBlocks(brassBlocks, 1.6),
      };
    },

    onnakamiyui: () => {
      // === 65. 女髪結い（おんなかみゆい）(約1.58m・+Z向き・藍着物＋白襷＋丸髷・櫛＋黒漆梳道具箱) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.11, 0.03, 0.04], size: [0.12, 0.06, 0.23], shade: 0.95, uvSeed: 6001 },
        { pos: [0.11, 0.03, 0.04], size: [0.12, 0.06, 0.23], shade: 0.95, uvSeed: 6002 },
      ];
      const kimonoBlocks: BlockSpec[] = [
        { pos: [0, 0.44, 0], size: [0.43, 0.74, 0.27], shade: 0.96, uvSeed: 6010 },
        { pos: [0, 1.02, 0], size: [0.38, 0.44, 0.22], shade: 0.99, uvSeed: 6011 },
        { pos: [-0.25, 1.04, 0], size: [0.13, 0.34, 0.19], rot: [0, 0, 0.08], shade: 0.97, uvSeed: 6012 },
        { pos: [0.25, 1.05, 0.05], size: [0.13, 0.32, 0.19], rot: [-0.32, 0, -0.06], shade: 0.97, uvSeed: 6013 },
      ];
      const obiBlocks: BlockSpec[] = [
        // 仕事向きの渋い墨鼠色帯
        { pos: [0, 0.84, 0], size: [0.41, 0.16, 0.25], shade: 0.98, uvSeed: 6020 },
        { pos: [0, 0.85, -0.14], size: [0.24, 0.18, 0.08], shade: 0.96, uvSeed: 6021 },
      ];
      const whiteClothBlocks: BlockSpec[] = [
        // テキパキ働く白襷（たすき）＋半襟＋足袋＋腰手拭い
        { pos: [0, 1.2, 0.095], size: [0.13, 0.18, 0.08], shade: 1.02, uvSeed: 6030 },
        { pos: [0, 1.04, 0.115], size: [0.05, 0.38, 0.03], rot: [0, 0, 0.55], shade: 1.0, uvSeed: 6031 },
        { pos: [0, 1.04, 0.115], size: [0.05, 0.38, 0.03], rot: [0, 0, -0.55], shade: 1.0, uvSeed: 6032 },
        { pos: [0, 1.04, -0.115], size: [0.05, 0.38, 0.03], rot: [0, 0, 0.55], shade: 1.0, uvSeed: 6033 },
        { pos: [0, 1.04, -0.115], size: [0.05, 0.38, 0.03], rot: [0, 0, -0.55], shade: 1.0, uvSeed: 6034 },
        { pos: [0.18, 0.72, 0.12], size: [0.07, 0.22, 0.04], shade: 0.98, uvSeed: 6035 },
        { pos: [-0.11, 0.08, 0.06], size: [0.09, 0.05, 0.14], shade: 1.02, uvSeed: 6036 },
        { pos: [0.11, 0.08, 0.06], size: [0.09, 0.05, 0.14], shade: 1.02, uvSeed: 6037 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.29, 0.01], size: [0.11, 0.1, 0.11], shade: 0.98, uvSeed: 6040 },
        { pos: [0, 1.42, 0.02], size: [0.2, 0.21, 0.2], shade: 1.01, uvSeed: 6041 },
        { pos: [0, 1.41, 0.125], size: [0.035, 0.055, 0.03], shade: 1.02, uvSeed: 6042 },
        { pos: [-0.28, 0.85, 0.04], size: [0.085, 0.085, 0.085], shade: 1.0, uvSeed: 6043 },
        { pos: [0.26, 0.95, 0.16], size: [0.085, 0.085, 0.085], shade: 1.0, uvSeed: 6044 },
      ];
      const hairBlocks: BlockSpec[] = [
        { pos: [0, 1.46, -0.01], size: [0.22, 0.18, 0.21], shade: 0.98, uvSeed: 6050 },
        { pos: [-0.11, 1.45, 0], size: [0.065, 0.13, 0.15], shade: 1.0, uvSeed: 6051 },
        { pos: [0.11, 1.45, 0], size: [0.065, 0.13, 0.15], shade: 1.0, uvSeed: 6052 },
        { pos: [0, 1.56, -0.03], size: [0.12, 0.09, 0.14], shade: 1.04, uvSeed: 6053 },
      ];
      const combBlocks: BlockSpec[] = [
        // 頭上の大きな木櫛＋右手持ちの解き櫛
        { pos: [0, 1.55, 0.06], size: [0.11, 0.06, 0.025], shade: 1.04, uvSeed: 6060 },
        { pos: [0.26, 0.99, 0.22], size: [0.09, 0.045, 0.02], rot: [0.2, 0.4, 0], shade: 1.02, uvSeed: 6061 },
      ];
      const kitBoxBlocks: BlockSpec[] = [
        // 左手に提げた黒漆の髪結い道具箱（梳道具箱）
        { pos: [-0.32, 0.58, 0.04], size: [0.18, 0.24, 0.28], shade: 1.0, uvSeed: 6070 },
        { pos: [-0.32, 0.72, 0.04], size: [0.19, 0.04, 0.29], shade: 1.04, uvSeed: 6071 },
      ];
      const brassBlocks: BlockSpec[] = [
        // 道具箱の真鍮取手・留め金
        { pos: [-0.32, 0.79, 0.04], size: [0.03, 0.1, 0.12], shade: 1.06, uvSeed: 6080 },
        { pos: [-0.415, 0.62, 0.04], size: [0.02, 0.05, 0.06], shade: 1.06, uvSeed: 6081 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        kimono: buildMergedBlocks(kimonoBlocks, 1.35),
        obi: buildMergedBlocks(obiBlocks, 1.35),
        whiteCloth: buildMergedBlocks(whiteClothBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        comb: buildMergedBlocks(combBlocks, 1.4),
        kitBox: buildMergedBlocks(kitBoxBlocks, 1.45),
        brass: buildMergedBlocks(brassBlocks, 1.6),
      };
    },

    ojosama: () => {
      // === 66. お姫様Ⅱ・お嬢様（おじょうさま）(約1.82m(和傘含む)・+Z向き・金襴＆白振袖＋紅白和傘) ===
      const shoesBlocks: BlockSpec[] = [
        { pos: [-0.1, 0.045, 0.04], size: [0.12, 0.09, 0.21], shade: 0.98, uvSeed: 6101 },
        { pos: [0.1, 0.045, 0.04], size: [0.12, 0.09, 0.21], shade: 0.98, uvSeed: 6102 },
      ];
      const kimonoGoldBlocks: BlockSpec[] = [
        // 金襴の華やかな振袖・裾＆振袖の袖部分
        { pos: [0, 0.42, -0.02], size: [0.5, 0.66, 0.36], shade: 0.98, uvSeed: 6110 },
        { pos: [0, 1.08, 0], size: [0.38, 0.4, 0.22], shade: 1.02, uvSeed: 6111 },
        { pos: [-0.26, 0.92, 0.02], size: [0.15, 0.62, 0.22], rot: [0, 0, -0.06], shade: 1.0, uvSeed: 6112 },
        { pos: [0.26, 0.98, 0.05], size: [0.15, 0.56, 0.22], rot: [-0.28, 0, 0.08], shade: 1.0, uvSeed: 6113 },
      ];
      const kimonoIvoryBlocks: BlockSpec[] = [
        // 上品な生成り白の重ね裾・前合わせ・半襟・白足袋
        { pos: [0, 0.5, 0.14], size: [0.2, 0.64, 0.08], shade: 1.01, uvSeed: 6120 },
        { pos: [0, 1.24, 0.09], size: [0.13, 0.18, 0.08], shade: 1.02, uvSeed: 6121 },
        { pos: [-0.1, 0.11, 0.06], size: [0.09, 0.06, 0.15], shade: 1.02, uvSeed: 6122 },
        { pos: [0.1, 0.11, 0.06], size: [0.09, 0.06, 0.15], shade: 1.02, uvSeed: 6123 },
      ];
      const sashIndigoBlocks: BlockSpec[] = [
        // 気品ある深い藍色の帯と文庫結び
        { pos: [0, 0.89, 0], size: [0.42, 0.19, 0.26], shade: 1.0, uvSeed: 6130 },
        { pos: [0, 0.92, -0.17], size: [0.3, 0.24, 0.11], shade: 1.02, uvSeed: 6131 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.33, 0.01], size: [0.11, 0.1, 0.11], shade: 0.98, uvSeed: 6140 },
        { pos: [0, 1.45, 0.02], size: [0.2, 0.21, 0.2], shade: 1.01, uvSeed: 6141 },
        { pos: [0, 1.44, 0.125], size: [0.035, 0.055, 0.03], shade: 1.02, uvSeed: 6142 },
        { pos: [-0.22, 0.9, 0.08], size: [0.08, 0.08, 0.08], shade: 1.0, uvSeed: 6143 },
        { pos: [0.23, 1.12, 0.14], size: [0.08, 0.08, 0.08], shade: 1.0, uvSeed: 6144 },
      ];
      const hairBlocks: BlockSpec[] = [
        { pos: [0, 1.49, -0.01], size: [0.22, 0.19, 0.21], shade: 0.98, uvSeed: 6150 },
        { pos: [-0.12, 1.48, 0], size: [0.07, 0.14, 0.16], shade: 1.0, uvSeed: 6151 },
        { pos: [0.12, 1.48, 0], size: [0.07, 0.14, 0.16], shade: 1.0, uvSeed: 6152 },
        { pos: [0, 1.6, -0.03], size: [0.11, 0.09, 0.16], shade: 1.04, uvSeed: 6153 },
      ];
      const parasolCanopyBlocks: BlockSpec[] = [
        // お嬢様らしい開いた紅色の和傘（右肩上へ掲げる）
        { pos: [0.16, 1.84, -0.02], size: [0.88, 0.045, 0.88], rot: [-0.14, 0, -0.18], shade: 1.0, uvSeed: 6160 },
        { pos: [0.16, 1.88, -0.02], size: [0.64, 0.05, 0.64], rot: [-0.14, 0, -0.18], shade: 1.04, uvSeed: 6161 },
        { pos: [0.17, 1.92, -0.03], size: [0.34, 0.05, 0.34], rot: [-0.14, 0, -0.18], shade: 1.06, uvSeed: 6162 },
        { pos: [0.17, 1.96, -0.03], size: [0.1, 0.05, 0.1], rot: [-0.14, 0, -0.18], shade: 0.96, uvSeed: 6163 },
      ];
      const parasolFrameBlocks: BlockSpec[] = [
        // 和傘の竹柄（右手位置から傘頂まで）
        { pos: [0.22, 1.48, 0.06], size: [0.035, 0.94, 0.035], rot: [-0.14, 0, -0.18], shade: 1.0, uvSeed: 6170 },
      ];
      const brassBlocks: BlockSpec[] = [
        { pos: [-0.12, 1.54, 0.05], size: [0.05, 0.05, 0.05], shade: 1.08, uvSeed: 6180 },
        { pos: [0, 1.54, -0.02], size: [0.28, 0.025, 0.025], shade: 1.06, uvSeed: 6181 },
      ];
      return {
        shoes: buildMergedBlocks(shoesBlocks, 1.4),
        kimonoGold: buildMergedBlocks(kimonoGoldBlocks, 1.35),
        kimonoIvory: buildMergedBlocks(kimonoIvoryBlocks, 1.45),
        sashIndigo: buildMergedBlocks(sashIndigoBlocks, 1.35),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        parasolCanopy: buildMergedBlocks(parasolCanopyBlocks, 1.35),
        parasolFrame: buildMergedBlocks(parasolFrameBlocks, 1.45),
        brass: buildMergedBlocks(brassBlocks, 1.6),
      };
    },

    tenshukaku: () => {
      // === 67. 城・天守閣（石垣天守台付き三層小天守・全高約8.2m・幅約6.2m×奥行約5.8m・+Z向き） ===
      const ishigakiBlocks: BlockSpec[] = [
        // 傾斜石垣の天守台（3段で上方に向けて絞る）
        { pos: [0, 0.32, 0], size: [5.8, 0.64, 5.4], shade: 0.9, uvSeed: 6201 },
        { pos: [0, 0.92, 0], size: [5.3, 0.58, 4.9], shade: 0.95, uvSeed: 6202 },
        { pos: [0, 1.48, 0], size: [4.8, 0.54, 4.4], shade: 1.0, uvSeed: 6203 },
        // 四隅の算木積み角石ブロック
        { pos: [-2.68, 0.92, 2.48], size: [0.58, 1.72, 0.58], shade: 0.96, uvSeed: 6204 },
        { pos: [2.68, 0.92, 2.48], size: [0.58, 1.72, 0.58], shade: 0.96, uvSeed: 6205 },
        { pos: [-2.68, 0.92, -2.48], size: [0.58, 1.72, 0.58], shade: 0.92, uvSeed: 6206 },
        { pos: [2.68, 0.92, -2.48], size: [0.58, 1.72, 0.58], shade: 0.92, uvSeed: 6207 },
        // 天守台天端の石敷・石階段（+Z正面）
        { pos: [0, 1.8, 0], size: [4.6, 0.1, 4.2], shade: 1.02, uvSeed: 6208 },
        { pos: [0, 0.22, 2.86], size: [1.55, 0.44, 0.56], shade: 0.94, uvSeed: 6209 },
        { pos: [0, 0.66, 2.66], size: [1.5, 0.44, 0.5], shade: 0.97, uvSeed: 6210 },
        { pos: [0, 1.1, 2.46], size: [1.45, 0.44, 0.46], shade: 1.0, uvSeed: 6211 },
        { pos: [0, 1.54, 2.26], size: [1.4, 0.44, 0.44], shade: 1.02, uvSeed: 6212 },
      ];
      const shikkuiWallsBlocks: BlockSpec[] = [
        // 一重目白漆喰壁
        { pos: [0, 2.6, 0], size: [4.1, 1.5, 3.7], shade: 1.0, uvSeed: 6220 },
        // 二重目白漆喰壁
        { pos: [0, 4.46, 0], size: [3.15, 1.32, 2.85], shade: 1.02, uvSeed: 6221 },
        // 三重目望楼白漆喰壁
        { pos: [0, 6.08, 0], size: [2.15, 1.12, 1.95], shade: 1.04, uvSeed: 6222 },
        // 千鳥破風・入母屋妻壁の白漆喰三角意匠（正面・背面）
        { pos: [0, 3.72, 1.88], size: [1.2, 0.44, 0.28], shade: 1.03, uvSeed: 6223 },
        { pos: [0, 3.96, 1.86], size: [0.68, 0.24, 0.26], shade: 1.04, uvSeed: 6224 },
        { pos: [0, 5.44, 1.44], size: [0.95, 0.36, 0.24], shade: 1.03, uvSeed: 6225 },
        // 白漆喰の狭間・腰板アクセント
        { pos: [0, 7.05, 0], size: [0.85, 0.3, 1.25], shade: 1.02, uvSeed: 6226 },
      ];
      const darkTimberBlocks: BlockSpec[] = [
        // 一重目格子窓・入口大戸・柱
        { pos: [0, 2.48, 1.88], size: [1.05, 1.25, 0.1], shade: 0.96, uvSeed: 6230 },
        { pos: [-1.22, 2.75, 1.88], size: [0.68, 0.54, 0.1], shade: 0.98, uvSeed: 6231 },
        { pos: [1.22, 2.75, 1.88], size: [0.68, 0.54, 0.1], shade: 0.98, uvSeed: 6232 },
        { pos: [-2.08, 2.75, 0], size: [0.1, 0.54, 1.6], shade: 0.96, uvSeed: 6233 },
        { pos: [2.08, 2.75, 0], size: [0.1, 0.54, 1.6], shade: 0.96, uvSeed: 6234 },
        // 二重目格子窓
        { pos: [-0.88, 4.55, 1.45], size: [0.62, 0.48, 0.1], shade: 0.98, uvSeed: 6235 },
        { pos: [0.88, 4.55, 1.45], size: [0.62, 0.48, 0.1], shade: 0.98, uvSeed: 6236 },
        { pos: [0, 4.55, -1.45], size: [1.3, 0.48, 0.1], shade: 0.95, uvSeed: 6237 },
        // 最上階望楼の廻縁（まわりえん）と高欄手すり
        { pos: [0, 5.48, 0], size: [2.75, 0.12, 2.55], shade: 0.95, uvSeed: 6238 },
        { pos: [0, 5.76, 1.24], size: [2.72, 0.38, 0.08], shade: 1.0, uvSeed: 6239 },
        { pos: [0, 5.76, -1.24], size: [2.72, 0.38, 0.08], shade: 0.96, uvSeed: 6240 },
        { pos: [-1.34, 5.76, 0], size: [0.08, 0.38, 2.48], shade: 0.98, uvSeed: 6241 },
        { pos: [1.34, 5.76, 0], size: [0.08, 0.38, 2.48], shade: 0.98, uvSeed: 6242 },
        // 天守入り口の石垣木戸柱
        { pos: [-0.68, 1.98, 2.24], size: [0.18, 0.9, 0.18], shade: 0.95, uvSeed: 6243 },
        { pos: [0.68, 1.98, 2.24], size: [0.18, 0.9, 0.18], shade: 0.95, uvSeed: 6244 },
      ];
      const kawaraRoofBlocks: BlockSpec[] = [
        // 一重目大屋根（軒反り段積み）
        { pos: [0, 3.42, 0], size: [5.05, 0.22, 4.65], shade: 0.95, uvSeed: 6250 },
        { pos: [0, 3.66, 0], size: [4.25, 0.22, 3.85], shade: 0.99, uvSeed: 6251 },
        // 千鳥破風屋根（正面・背面）
        { pos: [0, 3.74, 1.96], size: [1.46, 0.16, 0.56], rot: [0.35, 0, 0], shade: 1.02, uvSeed: 6252 },
        { pos: [0, 3.74, -1.96], size: [1.46, 0.16, 0.56], rot: [-0.35, 0, 0], shade: 0.98, uvSeed: 6253 },
        // 二重目屋根
        { pos: [0, 5.18, 0], size: [4.05, 0.2, 3.72], shade: 0.96, uvSeed: 6254 },
        { pos: [0, 5.38, 0], size: [3.25, 0.18, 2.95], shade: 1.0, uvSeed: 6255 },
        { pos: [0, 5.5, 1.5], size: [1.14, 0.14, 0.42], rot: [0.35, 0, 0], shade: 1.02, uvSeed: 6256 },
        // 最上階天守大棟屋根
        { pos: [0, 6.72, 0], size: [3.15, 0.2, 2.92], shade: 0.96, uvSeed: 6257 },
        { pos: [0, 6.94, 0], size: [2.42, 0.22, 2.15], shade: 1.0, uvSeed: 6258 },
        { pos: [0, 7.18, 0], size: [1.76, 0.22, 1.45], shade: 1.02, uvSeed: 6259 },
        { pos: [0, 7.42, 0], size: [1.56, 0.18, 0.36], shade: 1.05, uvSeed: 6260 },
      ];
      const goldShachihokoBlocks: BlockSpec[] = [
        // 黄金の鯱（しゃちほこ）一対（最上階大棟の左右）
        { pos: [-0.66, 7.66, 0], size: [0.18, 0.32, 0.2], shade: 1.04, uvSeed: 6270 },
        { pos: [-0.7, 7.88, 0], size: [0.13, 0.22, 0.14], rot: [0, 0, 0.28], shade: 1.08, uvSeed: 6271 },
        { pos: [0.66, 7.66, 0], size: [0.18, 0.32, 0.2], shade: 1.04, uvSeed: 6272 },
        { pos: [0.7, 7.88, 0], size: [0.13, 0.22, 0.14], rot: [0, 0, -0.28], shade: 1.08, uvSeed: 6273 },
        // 正面破風の金箔家紋飾り
        { pos: [0, 3.86, 2.02], size: [0.28, 0.28, 0.08], shade: 1.08, uvSeed: 6274 },
      ];
      const lanternGlowBlocks: BlockSpec[] = [
        // 望楼・二階格子内と石垣入口の明かり（夕・夜点灯）
        { pos: [0, 6.1, 1.0], size: [1.45, 0.5, 0.06], shade: 1.0, uvSeed: 6280 },
        { pos: [0, 6.1, -1.0], size: [1.45, 0.5, 0.06], shade: 1.0, uvSeed: 6281 },
        { pos: [1.09, 6.1, 0], size: [0.06, 0.5, 1.25], shade: 1.0, uvSeed: 6282 },
        { pos: [-1.09, 6.1, 0], size: [0.06, 0.5, 1.25], shade: 1.0, uvSeed: 6283 },
        { pos: [-0.82, 2.28, 2.26], size: [0.16, 0.24, 0.16], shade: 1.04, uvSeed: 6284 },
        { pos: [0.82, 2.28, 2.26], size: [0.16, 0.24, 0.16], shade: 1.04, uvSeed: 6285 },
      ];
      return {
        ishigaki: buildMergedBlocks(ishigakiBlocks, 0.85),
        shikkuiWalls: buildMergedBlocks(shikkuiWallsBlocks, 0.8),
        darkTimber: buildMergedBlocks(darkTimberBlocks, 1.0),
        kawaraRoof: buildMergedBlocks(kawaraRoofBlocks, 0.85),
        goldShachihoko: buildMergedBlocks(goldShachihokoBlocks, 1.5),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.4),
      };
    },

    tonosama: () => {
      // === 68. 殿様（とのさま）(約1.90m・+Z向き・紫直垂着物＋金襴袴＋冠烏帽子＋中啓扇) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.12, 0.04, 0.04], size: [0.14, 0.08, 0.24], shade: 0.96, uvSeed: 6301 },
        { pos: [0.12, 0.04, 0.04], size: [0.14, 0.08, 0.24], shade: 0.96, uvSeed: 6302 },
      ];
      const hakamaGoldBlocks: BlockSpec[] = [
        // 威厳ある金襴の袴（左右に分かれた幅広の裾）
        { pos: [-0.15, 0.44, 0], size: [0.24, 0.72, 0.3], shade: 0.96, uvSeed: 6310 },
        { pos: [0.15, 0.44, 0], size: [0.24, 0.72, 0.3], shade: 0.96, uvSeed: 6311 },
        { pos: [0, 0.83, 0], size: [0.5, 0.16, 0.29], shade: 1.02, uvSeed: 6312 },
        { pos: [0, 0.88, -0.15], size: [0.28, 0.2, 0.08], shade: 1.0, uvSeed: 6313 },
      ];
      const kimonoPurpleBlocks: BlockSpec[] = [
        // 江戸城正装の濃い高貴な紫の直垂上衣＋幅広の袖
        { pos: [0, 1.08, 0], size: [0.46, 0.48, 0.26], shade: 0.98, uvSeed: 6320 },
        { pos: [-0.31, 1.04, 0.02], size: [0.18, 0.44, 0.26], rot: [0, 0, 0.08], shade: 1.0, uvSeed: 6321 },
        { pos: [0.31, 1.06, 0.07], size: [0.18, 0.42, 0.26], rot: [-0.34, 0, -0.06], shade: 1.0, uvSeed: 6322 },
      ];
      const whiteClothBlocks: BlockSpec[] = [
        // 白い半襟・胸紐飾り・白足袋・中啓（閉じた儀式用白扇）
        { pos: [0, 1.24, 0.11], size: [0.14, 0.18, 0.08], shade: 1.02, uvSeed: 6330 },
        { pos: [0, 1.1, 0.14], size: [0.1, 0.14, 0.04], shade: 1.0, uvSeed: 6331 },
        { pos: [-0.12, 0.09, 0.06], size: [0.1, 0.05, 0.16], shade: 1.02, uvSeed: 6332 },
        { pos: [0.12, 0.09, 0.06], size: [0.1, 0.05, 0.16], shade: 1.02, uvSeed: 6333 },
        // 右手持ちの儀式扇（中啓）
        { pos: [0.24, 1.06, 0.27], size: [0.05, 0.26, 0.08], rot: [0.55, 0, -0.15], shade: 1.04, uvSeed: 6334 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.34, 0.01], size: [0.13, 0.1, 0.12], shade: 0.98, uvSeed: 6340 },
        { pos: [0, 1.47, 0.02], size: [0.22, 0.22, 0.21], shade: 1.01, uvSeed: 6341 },
        { pos: [0, 1.46, 0.13], size: [0.04, 0.06, 0.03], shade: 1.02, uvSeed: 6342 },
        { pos: [-0.31, 0.85, 0.06], size: [0.09, 0.09, 0.09], shade: 1.0, uvSeed: 6343 },
        { pos: [0.26, 0.96, 0.2], size: [0.09, 0.09, 0.09], shade: 1.0, uvSeed: 6344 },
      ];
      const hairBlocks: BlockSpec[] = [
        { pos: [0, 1.5, -0.02], size: [0.23, 0.16, 0.21], shade: 0.98, uvSeed: 6350 },
        { pos: [-0.11, 1.48, 0], size: [0.05, 0.12, 0.14], shade: 1.0, uvSeed: 6351 },
        { pos: [0.11, 1.48, 0], size: [0.05, 0.12, 0.14], shade: 1.0, uvSeed: 6352 },
      ];
      const lacquerBlocks: BlockSpec[] = [
        // 威儀を正す黒漆の立烏帽子（冠）＋腰の太刀鞘
        { pos: [0, 1.66, 0.0], size: [0.17, 0.18, 0.2], shade: 1.0, uvSeed: 6360 },
        { pos: [0, 1.82, -0.03], size: [0.11, 0.22, 0.14], shade: 1.04, uvSeed: 6361 },
        { pos: [-0.26, 0.72, -0.05], size: [0.055, 0.055, 0.78], rot: [0.35, 0.12, 0], shade: 1.0, uvSeed: 6362 },
      ];
      const brassBlocks: BlockSpec[] = [
        // 太刀の黄金金具・柄・扇の金箔要
        { pos: [-0.24, 0.88, 0.22], size: [0.06, 0.06, 0.2], rot: [0.35, 0.12, 0], shade: 1.06, uvSeed: 6370 },
        { pos: [-0.25, 0.82, 0.12], size: [0.1, 0.1, 0.03], rot: [0.35, 0.12, 0], shade: 1.08, uvSeed: 6371 },
        { pos: [0, 1.15, 0.14], size: [0.06, 0.06, 0.03], shade: 1.08, uvSeed: 6372 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        hakamaGold: buildMergedBlocks(hakamaGoldBlocks, 1.35),
        kimonoPurple: buildMergedBlocks(kimonoPurpleBlocks, 1.35),
        whiteCloth: buildMergedBlocks(whiteClothBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        lacquer: buildMergedBlocks(lacquerBlocks, 1.45),
        brass: buildMergedBlocks(brassBlocks, 1.6),
      };
    },

    nagakamishimo: () => {
      // === 69. 裃・長裃姿の大名（ながかみしも・浅葱色の張った肩衣＋後方0.8mへ引きずる長袴・+Z向き） ===
      const whiteClothBlocks: BlockSpec[] = [
        // 前で折り返す白足袋のつま先＋白半襟＋胸の家紋パッチ
        { pos: [-0.11, 0.04, 0.15], size: [0.1, 0.06, 0.16], shade: 1.02, uvSeed: 6401 },
        { pos: [0.11, 0.04, 0.15], size: [0.1, 0.06, 0.16], shade: 1.02, uvSeed: 6402 },
        { pos: [0, 1.24, 0.1], size: [0.14, 0.18, 0.08], shade: 1.02, uvSeed: 6403 },
        { pos: [-0.14, 1.16, 0.135], size: [0.07, 0.07, 0.02], shade: 1.04, uvSeed: 6404 },
        { pos: [0.14, 1.16, 0.135], size: [0.07, 0.07, 0.02], shade: 1.04, uvSeed: 6405 },
        // 白扇（殿中礼装用）
        { pos: [0.22, 1.04, 0.24], size: [0.04, 0.24, 0.06], rot: [0.55, -0.15, -0.2], shade: 1.04, uvSeed: 6406 },
      ];
      const kamishimoAsagiBlocks: BlockSpec[] = [
        // 張り出した四角い裃肩衣（かたぎぬ）左右の翼状張り出し
        { pos: [0, 1.08, 0], size: [0.46, 0.44, 0.26], shade: 1.0, uvSeed: 6410 },
        { pos: [-0.31, 1.27, 0.01], size: [0.26, 0.11, 0.28], rot: [0, 0, -0.08], shade: 1.04, uvSeed: 6411 },
        { pos: [0.31, 1.27, 0.01], size: [0.26, 0.11, 0.28], rot: [0, 0, 0.08], shade: 1.04, uvSeed: 6412 },
        // 袴の前立て＋左右の筒
        { pos: [-0.14, 0.48, 0.02], size: [0.23, 0.72, 0.3], shade: 0.96, uvSeed: 6413 },
        { pos: [0.14, 0.48, 0.02], size: [0.23, 0.72, 0.3], shade: 0.96, uvSeed: 6414 },
        { pos: [0, 0.84, 0], size: [0.48, 0.15, 0.28], shade: 1.0, uvSeed: 6415 },
        // 特徴的な床を這う長袴（ながばかま）の後方引きずり裾（z = -0.16..-0.92）
        { pos: [-0.14, 0.14, -0.32], size: [0.22, 0.26, 0.42], shade: 0.94, uvSeed: 6416 },
        { pos: [0.14, 0.14, -0.32], size: [0.22, 0.26, 0.42], shade: 0.94, uvSeed: 6417 },
        { pos: [-0.15, 0.055, -0.68], size: [0.21, 0.11, 0.46], shade: 0.91, uvSeed: 6418 },
        { pos: [0.15, 0.055, -0.68], size: [0.21, 0.11, 0.46], shade: 0.91, uvSeed: 6419 },
        { pos: [0, 0.04, -0.84], size: [0.32, 0.08, 0.22], shade: 0.9, uvSeed: 6420 },
      ];
      const underKimonoBlocks: BlockSpec[] = [
        // 藍小袖の下着・袖部分
        { pos: [-0.26, 1.02, 0.02], size: [0.14, 0.36, 0.21], shade: 0.96, uvSeed: 6430 },
        { pos: [0.26, 1.02, 0.06], size: [0.14, 0.34, 0.21], rot: [-0.3, 0, 0], shade: 0.96, uvSeed: 6431 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.34, 0.01], size: [0.12, 0.1, 0.11], shade: 0.98, uvSeed: 6440 },
        { pos: [0, 1.47, 0.02], size: [0.21, 0.21, 0.2], shade: 1.01, uvSeed: 6441 },
        { pos: [0, 1.46, 0.125], size: [0.038, 0.055, 0.03], shade: 1.02, uvSeed: 6442 },
        // 剃り上げた月代（さかやき）
        { pos: [0, 1.59, 0.04], size: [0.11, 0.04, 0.14], shade: 1.02, uvSeed: 6443 },
        { pos: [-0.27, 0.85, 0.05], size: [0.085, 0.085, 0.085], shade: 1.0, uvSeed: 6444 },
        { pos: [0.24, 0.95, 0.18], size: [0.085, 0.085, 0.085], shade: 1.0, uvSeed: 6445 },
      ];
      const hairBlocks: BlockSpec[] = [
        { pos: [0, 1.49, -0.02], size: [0.22, 0.15, 0.19], shade: 0.98, uvSeed: 6450 },
        { pos: [-0.11, 1.47, 0], size: [0.05, 0.12, 0.14], shade: 1.0, uvSeed: 6451 },
        { pos: [0.11, 1.47, 0], size: [0.05, 0.12, 0.14], shade: 1.0, uvSeed: 6452 },
        // 大銀杏・殿中髷
        { pos: [0, 1.62, -0.05], size: [0.08, 0.08, 0.14], shade: 1.04, uvSeed: 6453 },
        { pos: [0, 1.64, 0.03], size: [0.075, 0.05, 0.08], shade: 1.04, uvSeed: 6454 },
      ];
      const lacquerBlocks: BlockSpec[] = [
        // 殿中用小さ刀（脇差）
        { pos: [-0.23, 0.79, 0.02], size: [0.045, 0.045, 0.56], rot: [0.3, 0.1, 0], shade: 1.0, uvSeed: 6460 },
      ];
      const brassBlocks: BlockSpec[] = [
        { pos: [-0.22, 0.87, 0.24], size: [0.05, 0.05, 0.16], rot: [0.3, 0.1, 0], shade: 1.06, uvSeed: 6470 },
        { pos: [-0.225, 0.84, 0.16], size: [0.085, 0.085, 0.025], rot: [0.3, 0.1, 0], shade: 1.08, uvSeed: 6471 },
      ];
      return {
        whiteCloth: buildMergedBlocks(whiteClothBlocks, 1.5),
        kamishimoAsagi: buildMergedBlocks(kamishimoAsagiBlocks, 1.35),
        underKimono: buildMergedBlocks(underKimonoBlocks, 1.4),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        lacquer: buildMergedBlocks(lacquerBlocks, 1.45),
        brass: buildMergedBlocks(brassBlocks, 1.6),
      };
    },

    roju: () => {
      // === 70. 老中・若年寄（ろうじゅう・わかどしより）(約1.86m・+Z向き・紫黒礼装＋金襴袴＋銀髪＆白髭) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.12, 0.04, 0.04], size: [0.13, 0.08, 0.24], shade: 0.96, uvSeed: 6501 },
        { pos: [0.12, 0.04, 0.04], size: [0.13, 0.08, 0.24], shade: 0.96, uvSeed: 6502 },
      ];
      const hakamaGoldBlocks: BlockSpec[] = [
        { pos: [-0.14, 0.44, 0], size: [0.23, 0.7, 0.28], shade: 0.94, uvSeed: 6510 },
        { pos: [0.14, 0.44, 0], size: [0.23, 0.7, 0.28], shade: 0.94, uvSeed: 6511 },
        { pos: [0, 0.82, 0], size: [0.48, 0.15, 0.28], shade: 1.0, uvSeed: 6512 },
      ];
      const coatPurpleBlocks: BlockSpec[] = [
        // 威厳ある深紫の長羽織・礼服
        { pos: [0, 0.94, -0.02], size: [0.49, 0.74, 0.28], shade: 0.96, uvSeed: 6520 },
        { pos: [-0.3, 1.04, 0.02], size: [0.17, 0.42, 0.24], rot: [0, 0, 0.07], shade: 0.98, uvSeed: 6521 },
        { pos: [0.3, 1.05, 0.06], size: [0.17, 0.4, 0.24], rot: [-0.32, 0, -0.06], shade: 0.98, uvSeed: 6522 },
      ];
      const underKimonoBlocks: BlockSpec[] = [
        { pos: [0, 1.12, 0.11], size: [0.18, 0.34, 0.06], shade: 0.96, uvSeed: 6530 },
      ];
      const whiteClothBlocks: BlockSpec[] = [
        { pos: [0, 1.24, 0.12], size: [0.13, 0.16, 0.06], shade: 1.02, uvSeed: 6540 },
        { pos: [0, 1.08, 0.15], size: [0.14, 0.045, 0.03], shade: 1.02, uvSeed: 6541 },
        { pos: [-0.12, 0.09, 0.06], size: [0.1, 0.05, 0.15], shade: 1.02, uvSeed: 6542 },
        { pos: [0.12, 0.09, 0.06], size: [0.1, 0.05, 0.15], shade: 1.02, uvSeed: 6543 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.34, 0.01], size: [0.12, 0.1, 0.11], shade: 0.98, uvSeed: 6550 },
        { pos: [0, 1.47, 0.02], size: [0.21, 0.21, 0.2], shade: 1.01, uvSeed: 6551 },
        { pos: [0, 1.46, 0.125], size: [0.038, 0.055, 0.03], shade: 1.02, uvSeed: 6552 },
        { pos: [0, 1.58, 0.04], size: [0.1, 0.04, 0.13], shade: 1.01, uvSeed: 6553 },
        { pos: [-0.29, 0.85, 0.05], size: [0.085, 0.085, 0.085], shade: 1.0, uvSeed: 6554 },
        { pos: [0.25, 0.96, 0.19], size: [0.085, 0.085, 0.085], shade: 1.0, uvSeed: 6555 },
      ];
      const hairGreyBlocks: BlockSpec[] = [
        // 銀白髪の髷＋威厳ある長髭
        { pos: [0, 1.49, -0.02], size: [0.22, 0.15, 0.19], shade: 0.98, uvSeed: 6560 },
        { pos: [-0.11, 1.47, 0], size: [0.05, 0.12, 0.14], shade: 1.0, uvSeed: 6561 },
        { pos: [0.11, 1.47, 0], size: [0.05, 0.12, 0.14], shade: 1.0, uvSeed: 6562 },
        { pos: [0, 1.62, -0.05], size: [0.075, 0.075, 0.13], shade: 1.04, uvSeed: 6563 },
        { pos: [0, 1.64, 0.03], size: [0.07, 0.05, 0.075], shade: 1.04, uvSeed: 6564 },
        // 白い顎髭
        { pos: [0, 1.36, 0.125], size: [0.11, 0.11, 0.04], shade: 1.05, uvSeed: 6565 },
      ];
      const lacquerBlocks: BlockSpec[] = [
        // 大小差し＋右手の黒漆柄の笏/扇
        { pos: [-0.25, 0.74, -0.04], size: [0.05, 0.05, 0.72], rot: [0.35, 0.1, 0], shade: 1.0, uvSeed: 6570 },
        { pos: [-0.23, 0.82, 0.04], size: [0.04, 0.04, 0.48], rot: [0.24, 0.14, 0], shade: 1.02, uvSeed: 6571 },
        { pos: [0.24, 1.08, 0.23], size: [0.05, 0.34, 0.06], rot: [0.22, 0, -0.08], shade: 1.04, uvSeed: 6572 },
      ];
      const brassBlocks: BlockSpec[] = [
        { pos: [-0.24, 0.89, 0.21], size: [0.055, 0.055, 0.18], rot: [0.35, 0.1, 0], shade: 1.06, uvSeed: 6580 },
        { pos: [-0.245, 0.84, 0.12], size: [0.095, 0.095, 0.03], rot: [0.35, 0.1, 0], shade: 1.08, uvSeed: 6581 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        hakamaGold: buildMergedBlocks(hakamaGoldBlocks, 1.35),
        coatPurple: buildMergedBlocks(coatPurpleBlocks, 1.35),
        underKimono: buildMergedBlocks(underKimonoBlocks, 1.4),
        whiteCloth: buildMergedBlocks(whiteClothBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hairGrey: buildMergedBlocks(hairGreyBlocks, 1.6),
        lacquer: buildMergedBlocks(lacquerBlocks, 1.45),
        brass: buildMergedBlocks(brassBlocks, 1.6),
      };
    },

    bugyosho: () => {
      // === 71. 奉行所（町奉行所＋お白洲法廷・幅約6.4m×奥行約5.6m×全高約3.6m・+Z向き） ===
      const stoneBaseBlocks: BlockSpec[] = [
        // 建物基礎石積（奥側 z = -2.55..+0.45）
        { pos: [0, 0.22, -1.05], size: [6.0, 0.44, 2.9], shade: 0.94, uvSeed: 6601 },
        // お白洲を囲む切石縁石（手前側 z = +0.4..+2.65）
        { pos: [-2.85, 0.14, 1.5], size: [0.3, 0.28, 2.3], shade: 0.96, uvSeed: 6602 },
        { pos: [2.85, 0.14, 1.5], size: [0.3, 0.28, 2.3], shade: 0.96, uvSeed: 6603 },
        { pos: [-1.9, 0.14, 2.55], size: [2.2, 0.28, 0.3], shade: 0.95, uvSeed: 6604 },
        { pos: [1.9, 0.14, 2.55], size: [2.2, 0.28, 0.3], shade: 0.95, uvSeed: 6605 },
        // 玄関門柱台石・踏石
        { pos: [-0.85, 0.16, 2.55], size: [0.42, 0.32, 0.42], shade: 1.0, uvSeed: 6606 },
        { pos: [0.85, 0.16, 2.55], size: [0.42, 0.32, 0.42], shade: 1.0, uvSeed: 6607 },
        { pos: [0, 0.18, 0.56], size: [1.4, 0.26, 0.42], shade: 0.98, uvSeed: 6608 },
      ];
      const gravelCourtyardBlocks: BlockSpec[] = [
        // 象徴的な白い玉砂利のお白洲（おしらす）
        { pos: [0, 0.05, 1.48], size: [5.4, 0.1, 2.1], shade: 1.02, uvSeed: 6610 },
      ];
      const strawMatsBlocks: BlockSpec[] = [
        // お白洲上の罪人・証人用莚席（むしろ）2枚
        { pos: [-0.68, 0.115, 1.38], size: [0.78, 0.04, 0.62], shade: 0.96, uvSeed: 6620 },
        { pos: [0.68, 0.115, 1.38], size: [0.78, 0.04, 0.62], shade: 0.98, uvSeed: 6621 },
      ];
      const woodDeckBlocks: BlockSpec[] = [
        // 町奉行・与力同心が着座する一段高い裁き板の間・縁側
        { pos: [0, 0.52, -0.95], size: [5.75, 0.16, 2.7], shade: 0.98, uvSeed: 6630 },
        // お奉行様着座の上段の間（だん）＆文机（ふづくえ）
        { pos: [0, 0.69, -1.35], size: [2.3, 0.18, 1.25], shade: 1.02, uvSeed: 6631 },
        { pos: [0, 0.92, -0.94], size: [0.95, 0.08, 0.42], shade: 1.04, uvSeed: 6632 },
        { pos: [-0.4, 0.82, -0.94], size: [0.08, 0.16, 0.36], shade: 0.96, uvSeed: 6633 },
        { pos: [0.4, 0.82, -0.94], size: [0.08, 0.16, 0.36], shade: 0.96, uvSeed: 6634 },
      ];
      const cedarWallsBlocks: BlockSpec[] = [
        // 正面柱・縁側柱・奉行所入口門柱
        { pos: [-2.78, 1.48, 0.25], size: [0.18, 1.9, 0.18], shade: 0.96, uvSeed: 6640 },
        { pos: [-1.15, 1.48, 0.25], size: [0.18, 1.9, 0.18], shade: 0.98, uvSeed: 6641 },
        { pos: [1.15, 1.48, 0.25], size: [0.18, 1.9, 0.18], shade: 0.98, uvSeed: 6642 },
        { pos: [2.78, 1.48, 0.25], size: [0.18, 1.9, 0.18], shade: 0.96, uvSeed: 6643 },
        { pos: [-2.78, 1.48, -2.25], size: [0.18, 1.9, 0.18], shade: 0.94, uvSeed: 6644 },
        { pos: [2.78, 1.48, -2.25], size: [0.18, 1.9, 0.18], shade: 0.94, uvSeed: 6645 },
        // 上部鴨居・梁
        { pos: [0, 2.34, 0.25], size: [5.75, 0.2, 0.2], shade: 0.98, uvSeed: 6646 },
        // 左右袖格子・手すり柵
        { pos: [-1.96, 1.15, 0.22], size: [1.45, 0.95, 0.1], shade: 0.97, uvSeed: 6647 },
        { pos: [1.96, 1.15, 0.22], size: [1.45, 0.95, 0.1], shade: 0.97, uvSeed: 6648 },
        // お白洲入口の木戸柱＆奉行所看板板
        { pos: [-0.85, 1.25, 2.55], size: [0.18, 1.85, 0.18], shade: 0.96, uvSeed: 6649 },
        { pos: [0.85, 1.25, 2.55], size: [0.18, 1.85, 0.18], shade: 0.96, uvSeed: 6650 },
        { pos: [-1.02, 1.48, 2.55], size: [0.18, 0.65, 0.08], shade: 1.0, uvSeed: 6651 },
        // 入口小冠木
        { pos: [0, 2.08, 2.55], size: [2.15, 0.16, 0.22], shade: 0.98, uvSeed: 6652 },
      ];
      const shikkuiWallsBlocks: BlockSpec[] = [
        // 左右外壁・背面壁（威厳ある白漆喰壁）
        { pos: [-2.78, 1.48, -1.0], size: [0.14, 1.85, 2.42], shade: 0.98, uvSeed: 6660 },
        { pos: [2.78, 1.48, -1.0], size: [0.14, 1.85, 2.42], shade: 0.98, uvSeed: 6661 },
        { pos: [0, 1.48, -2.26], size: [5.5, 1.85, 0.16], shade: 0.96, uvSeed: 6662 },
        // 上部白漆喰小壁
        { pos: [0, 2.24, 0.22], size: [2.2, 0.32, 0.12], shade: 1.02, uvSeed: 6663 },
      ];
      const shojiLatticeBlocks: BlockSpec[] = [
        // 上段の間背後の格調高い明かり障子襖
        { pos: [0, 1.48, -2.06], size: [3.2, 1.68, 0.08], shade: 1.02, uvSeed: 6670 },
        { pos: [-2.15, 1.48, -1.65], size: [0.95, 1.68, 0.08], rot: [0, 0.4, 0], shade: 0.98, uvSeed: 6671 },
        { pos: [2.15, 1.48, -1.65], size: [0.95, 1.68, 0.08], rot: [0, -0.4, 0], shade: 0.98, uvSeed: 6672 },
      ];
      const purpleCurtainBlocks: BlockSpec[] = [
        // 正面庇下に張られた奉行所紫幕（じんまく）
        { pos: [-1.85, 2.08, 0.36], size: [1.75, 0.34, 0.06], shade: 1.0, uvSeed: 6680 },
        { pos: [1.85, 2.08, 0.36], size: [1.75, 0.34, 0.06], shade: 1.0, uvSeed: 6681 },
        { pos: [0, 2.15, 0.36], size: [2.15, 0.2, 0.06], shade: 1.02, uvSeed: 6682 },
      ];
      const kawaraRoofBlocks: BlockSpec[] = [
        // 格調高い本瓦葺き入母屋大屋根
        { pos: [0, 2.52, -0.95], size: [6.55, 0.24, 3.65], shade: 0.96, uvSeed: 6690 },
        { pos: [0, 2.82, -0.98], size: [5.65, 0.24, 2.85], shade: 1.0, uvSeed: 6691 },
        { pos: [0, 3.12, -1.0], size: [4.65, 0.24, 1.95], shade: 1.02, uvSeed: 6692 },
        { pos: [0, 3.4, -1.02], size: [3.95, 0.2, 0.42], shade: 1.04, uvSeed: 6693 },
        // 手前玄関庇＆門屋根
        { pos: [0, 2.38, 0.62], size: [2.85, 0.14, 0.88], rot: [0.22, 0, 0], shade: 0.98, uvSeed: 6694 },
        { pos: [0, 2.3, 2.55], size: [2.45, 0.16, 0.72], shade: 1.0, uvSeed: 6695 },
      ];
      const lanternGlowBlocks: BlockSpec[] = [
        // お白洲門左右の御用高張提灯＆玄関軒提灯
        { pos: [-1.18, 1.82, 2.56], size: [0.24, 0.42, 0.24], shade: 1.04, uvSeed: 6700 },
        { pos: [1.18, 1.82, 2.56], size: [0.24, 0.42, 0.24], shade: 1.04, uvSeed: 6701 },
        { pos: [-0.95, 1.95, 0.75], size: [0.22, 0.34, 0.22], shade: 1.02, uvSeed: 6702 },
        { pos: [0.95, 1.95, 0.75], size: [0.22, 0.34, 0.22], shade: 1.02, uvSeed: 6703 },
      ];
      const brassBlocks: BlockSpec[] = [
        // 奉行所の金紋幕留め金具＆屋根鬼板飾り
        { pos: [-1.95, 3.44, -1.02], size: [0.18, 0.22, 0.24], shade: 1.06, uvSeed: 6710 },
        { pos: [1.95, 3.44, -1.02], size: [0.18, 0.22, 0.24], shade: 1.06, uvSeed: 6711 },
        { pos: [0, 0.99, -0.94], size: [0.26, 0.04, 0.14], shade: 1.05, uvSeed: 6712 },
      ];
      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 0.9),
        gravelCourtyard: buildMergedBlocks(gravelCourtyardBlocks, 0.75),
        strawMats: buildMergedBlocks(strawMatsBlocks, 1.25),
        woodDeck: buildMergedBlocks(woodDeckBlocks, 1.0),
        cedarWalls: buildMergedBlocks(cedarWallsBlocks, 1.0),
        shikkuiWalls: buildMergedBlocks(shikkuiWallsBlocks, 0.9),
        shojiLattice: buildMergedBlocks(shojiLatticeBlocks, 0.95),
        purpleCurtain: buildMergedBlocks(purpleCurtainBlocks, 1.15),
        kawaraRoof: buildMergedBlocks(kawaraRoofBlocks, 0.85),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.4),
        brass: buildMergedBlocks(brassBlocks, 1.5),
      };
    },

    obugyosama: () => {
      // === 72. 旗本（お奉行様）(約1.86m・+Z向き・浅葱色裃＋紺小袖＋大小二本差し＋軍配/白扇) ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.11, 0.035, 0.04], size: [0.13, 0.07, 0.24], shade: 0.96, uvSeed: 6721 },
        { pos: [0.11, 0.035, 0.04], size: [0.13, 0.07, 0.24], shade: 0.96, uvSeed: 6722 },
      ];
      const kamishimoAsagiBlocks: BlockSpec[] = [
        // 張り出した名奉行の裃（肩衣＋凛々しい袴）
        { pos: [-0.14, 0.45, 0], size: [0.22, 0.72, 0.28], shade: 0.96, uvSeed: 6730 },
        { pos: [0.14, 0.45, 0], size: [0.22, 0.72, 0.28], shade: 0.96, uvSeed: 6731 },
        { pos: [0, 0.83, 0], size: [0.46, 0.15, 0.27], shade: 1.0, uvSeed: 6732 },
        { pos: [0, 1.09, 0], size: [0.44, 0.42, 0.25], shade: 1.02, uvSeed: 6733 },
        { pos: [-0.29, 1.26, 0.01], size: [0.22, 0.1, 0.26], rot: [0, 0, -0.07], shade: 1.04, uvSeed: 6734 },
        { pos: [0.29, 1.26, 0.01], size: [0.22, 0.1, 0.26], rot: [0, 0, 0.07], shade: 1.04, uvSeed: 6735 },
      ];
      const kimonoIndigoBlocks: BlockSpec[] = [
        // 下着・小袖の袖
        { pos: [-0.25, 1.01, 0.02], size: [0.14, 0.34, 0.2], shade: 0.96, uvSeed: 6740 },
        { pos: [0.25, 1.03, 0.07], size: [0.14, 0.32, 0.2], rot: [-0.36, 0, 0], shade: 0.96, uvSeed: 6741 },
      ];
      const whiteClothBlocks: BlockSpec[] = [
        // 白半襟・白紋章・白足袋・判決用の白扇
        { pos: [0, 1.24, 0.1], size: [0.13, 0.17, 0.07], shade: 1.02, uvSeed: 6750 },
        { pos: [-0.14, 1.15, 0.13], size: [0.065, 0.065, 0.02], shade: 1.04, uvSeed: 6751 },
        { pos: [0.14, 1.15, 0.13], size: [0.065, 0.065, 0.02], shade: 1.04, uvSeed: 6752 },
        { pos: [-0.11, 0.085, 0.06], size: [0.095, 0.05, 0.15], shade: 1.02, uvSeed: 6753 },
        { pos: [0.11, 0.085, 0.06], size: [0.095, 0.05, 0.15], shade: 1.02, uvSeed: 6754 },
        // 右手持ちの白い鉄扇/奉行扇
        { pos: [0.25, 1.06, 0.25], size: [0.045, 0.26, 0.06], rot: [0.3, 0, -0.15], shade: 1.05, uvSeed: 6755 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.34, 0.01], size: [0.12, 0.1, 0.11], shade: 0.98, uvSeed: 6760 },
        { pos: [0, 1.47, 0.02], size: [0.21, 0.21, 0.2], shade: 1.01, uvSeed: 6761 },
        { pos: [0, 1.46, 0.125], size: [0.038, 0.055, 0.03], shade: 1.02, uvSeed: 6762 },
        { pos: [0, 1.59, 0.04], size: [0.1, 0.04, 0.13], shade: 1.01, uvSeed: 6763 },
        { pos: [-0.26, 0.84, 0.05], size: [0.085, 0.085, 0.085], shade: 1.0, uvSeed: 6764 },
        { pos: [0.24, 0.96, 0.2], size: [0.085, 0.085, 0.085], shade: 1.0, uvSeed: 6765 },
      ];
      const hairBlocks: BlockSpec[] = [
        { pos: [0, 1.49, -0.02], size: [0.22, 0.15, 0.19], shade: 0.98, uvSeed: 6770 },
        { pos: [-0.11, 1.47, 0], size: [0.05, 0.12, 0.14], shade: 1.0, uvSeed: 6771 },
        { pos: [0.11, 1.47, 0], size: [0.05, 0.12, 0.14], shade: 1.0, uvSeed: 6772 },
        { pos: [0, 1.62, -0.05], size: [0.075, 0.075, 0.13], shade: 1.04, uvSeed: 6773 },
        { pos: [0, 1.64, 0.03], size: [0.07, 0.05, 0.075], shade: 1.04, uvSeed: 6774 },
      ];
      const lacquerBlocks: BlockSpec[] = [
        // 旗本直参の大小二本差し
        { pos: [-0.24, 0.75, -0.04], size: [0.05, 0.05, 0.74], rot: [0.35, 0.1, 0], shade: 1.0, uvSeed: 6780 },
        { pos: [-0.22, 0.83, 0.05], size: [0.04, 0.04, 0.48], rot: [0.24, 0.14, 0], shade: 1.02, uvSeed: 6781 },
      ];
      const brassBlocks: BlockSpec[] = [
        { pos: [-0.23, 0.9, 0.22], size: [0.055, 0.055, 0.18], rot: [0.35, 0.1, 0], shade: 1.06, uvSeed: 6790 },
        { pos: [-0.235, 0.85, 0.13], size: [0.095, 0.095, 0.03], rot: [0.35, 0.1, 0], shade: 1.08, uvSeed: 6791 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.4),
        kamishimoAsagi: buildMergedBlocks(kamishimoAsagiBlocks, 1.35),
        kimonoIndigo: buildMergedBlocks(kimonoIndigoBlocks, 1.4),
        whiteCloth: buildMergedBlocks(whiteClothBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        lacquer: buildMergedBlocks(lacquerBlocks, 1.45),
        brass: buildMergedBlocks(brassBlocks, 1.6),
      };
    },

    kunoichi: () => {
      // === 73. くノ一（女忍者）(約1.64m・+Z向き・漆黒忍び装束＋紅帯紐＋高ポニーテール＋背負い小太刀＆苦無) ===
      const shoesBlocks: BlockSpec[] = [
        { pos: [-0.1, 0.045, 0.03], size: [0.1, 0.09, 0.22], shade: 0.94, uvSeed: 6801 },
        { pos: [0.1, 0.045, 0.03], size: [0.1, 0.09, 0.22], shade: 0.94, uvSeed: 6802 },
      ];
      const suitBlocks: BlockSpec[] = [
        // 機敏な忍び脚絆・短い忍び上衣（前後にスリット風シルエット）
        { pos: [-0.1, 0.38, 0], size: [0.12, 0.58, 0.14], shade: 0.96, uvSeed: 6810 },
        { pos: [0.1, 0.38, 0], size: [0.12, 0.58, 0.14], shade: 0.96, uvSeed: 6811 },
        { pos: [0, 0.66, 0], size: [0.36, 0.24, 0.22], shade: 0.98, uvSeed: 6812 },
        { pos: [0, 1.0, 0], size: [0.34, 0.44, 0.21], shade: 1.0, uvSeed: 6813 },
        // 左右の腕（細身の忍び袖）
        { pos: [-0.23, 1.02, -0.02], size: [0.11, 0.34, 0.12], rot: [0.18, 0, 0.14], shade: 0.96, uvSeed: 6814 },
        { pos: [0.23, 1.03, 0.05], size: [0.11, 0.34, 0.12], rot: [-0.38, 0, -0.14], shade: 0.96, uvSeed: 6815 },
      ];
      const crimsonTrimBlocks: BlockSpec[] = [
        // くノ一らしい紅色の首巻・腰帯・ポニーテール紐
        { pos: [0, 1.24, 0.02], size: [0.22, 0.09, 0.22], shade: 1.02, uvSeed: 6820 },
        { pos: [0.06, 1.12, -0.12], size: [0.08, 0.22, 0.05], rot: [0.22, 0, -0.22], shade: 1.0, uvSeed: 6821 },
        { pos: [0, 0.82, 0], size: [0.37, 0.1, 0.23], shade: 1.0, uvSeed: 6822 },
        { pos: [0, 1.54, -0.14], size: [0.07, 0.07, 0.05], shade: 1.04, uvSeed: 6823 },
      ];
      const armorGuardsBlocks: BlockSpec[] = [
        // 籠手・額当て・脛当て・背負い忍者刀鞘＆手持ち苦無
        { pos: [-0.25, 0.9, -0.04], size: [0.11, 0.16, 0.11], rot: [0.18, 0, 0.14], shade: 1.0, uvSeed: 6830 },
        { pos: [0.25, 0.94, 0.1], size: [0.11, 0.16, 0.11], rot: [-0.38, 0, -0.14], shade: 1.0, uvSeed: 6831 },
        { pos: [-0.1, 0.26, 0.03], size: [0.125, 0.22, 0.145], shade: 0.98, uvSeed: 6832 },
        { pos: [0.1, 0.26, 0.03], size: [0.125, 0.22, 0.145], shade: 0.98, uvSeed: 6833 },
        { pos: [0, 1.49, 0.08], size: [0.21, 0.06, 0.09], shade: 1.04, uvSeed: 6834 },
        // 背中の小太刀鞘＋右手持ちの苦無
        { pos: [0.02, 1.06, -0.14], size: [0.05, 0.62, 0.04], rot: [0, 0, -0.52], shade: 1.0, uvSeed: 6835 },
        { pos: [0.27, 0.88, 0.22], size: [0.035, 0.035, 0.2], rot: [0.2, 0, 0], shade: 1.08, uvSeed: 6836 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.29, 0.01], size: [0.1, 0.08, 0.1], shade: 0.98, uvSeed: 6840 },
        { pos: [0, 1.41, 0.02], size: [0.19, 0.19, 0.19], shade: 1.02, uvSeed: 6841 },
        { pos: [0, 1.4, 0.12], size: [0.032, 0.05, 0.028], shade: 1.03, uvSeed: 6842 },
        { pos: [-0.26, 0.8, -0.06], size: [0.08, 0.08, 0.08], shade: 1.0, uvSeed: 6843 },
        { pos: [0.26, 0.88, 0.14], size: [0.08, 0.08, 0.08], shade: 1.0, uvSeed: 6844 },
      ];
      const hairBlocks: BlockSpec[] = [
        { pos: [0, 1.46, -0.01], size: [0.21, 0.17, 0.2], shade: 0.98, uvSeed: 6850 },
        { pos: [-0.1, 1.42, 0.03], size: [0.05, 0.14, 0.09], shade: 1.0, uvSeed: 6851 },
        { pos: [0.1, 1.42, 0.03], size: [0.05, 0.14, 0.09], shade: 1.0, uvSeed: 6852 },
        // 後ろへなびく高ポニーテール
        { pos: [0, 1.5, -0.17], size: [0.11, 0.16, 0.09], rot: [0.42, 0, 0], shade: 1.02, uvSeed: 6853 },
        { pos: [0, 1.32, -0.24], size: [0.09, 0.24, 0.07], rot: [0.24, 0, 0], shade: 0.98, uvSeed: 6854 },
      ];
      const brassBlocks: BlockSpec[] = [
        { pos: [-0.17, 1.28, -0.14], size: [0.06, 0.06, 0.04], shade: 1.06, uvSeed: 6860 },
        { pos: [0.27, 0.88, 0.13], size: [0.05, 0.05, 0.03], shade: 1.06, uvSeed: 6861 },
      ];
      return {
        shoes: buildMergedBlocks(shoesBlocks, 1.45),
        suit: buildMergedBlocks(suitBlocks, 1.4),
        crimsonTrim: buildMergedBlocks(crimsonTrimBlocks, 1.45),
        armorGuards: buildMergedBlocks(armorGuardsBlocks, 1.5),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        hair: buildMergedBlocks(hairBlocks, 1.6),
        brass: buildMergedBlocks(brassBlocks, 1.6),
      };
    },

    tera: () => {
      // === 74. 寺（高台石垣テラス＋正面大石階段＋本堂＋常香炉・幅約6.7m×奥行約8.0m×全高約5.4m・+Z向き） ===
      const yLift = 1.2;
      const zShift = -0.75;
      const stoneBaseBlocks: BlockSpec[] = [
        // 高台石垣・下段（幅6.7m×奥行5.85m×高さ0.68m）
        { pos: [0, 0.34, -0.42], size: [6.7, 0.68, 5.85], shade: 0.9, uvSeed: 6891 },
        // 高台石垣・上段テラス基盤（幅6.18m×奥行5.45m×高さ0.52m・天端y=1.20m）
        { pos: [0, 0.94, -0.35], size: [6.18, 0.52, 5.45], shade: 0.95, uvSeed: 6892 },
        // 高台正面の玉垣・縁石（中央階段口左右）
        { pos: [-2.12, 1.24, 2.28], size: [1.94, 0.14, 0.24], shade: 1.0, uvSeed: 6893 },
        { pos: [2.12, 1.24, 2.28], size: [1.94, 0.14, 0.24], shade: 1.0, uvSeed: 6894 },
        { pos: [-2.98, 1.24, -0.35], size: [0.22, 0.14, 5.2], shade: 0.96, uvSeed: 6895 },
        { pos: [2.98, 1.24, -0.35], size: [0.22, 0.14, 5.2], shade: 0.96, uvSeed: 6896 },
        // 高台へ上がる正面大石階段（7段・幅2.06m・z=2.36〜4.24）
        { pos: [0, 0.09, 4.1], size: [2.1, 0.18, 0.36], shade: 0.94, uvSeed: 6880 },
        { pos: [0, 0.18, 3.82], size: [2.08, 0.36, 0.34], shade: 0.96, uvSeed: 6881 },
        { pos: [0, 0.27, 3.54], size: [2.06, 0.54, 0.34], shade: 0.98, uvSeed: 6882 },
        { pos: [0, 0.36, 3.26], size: [2.04, 0.72, 0.34], shade: 0.99, uvSeed: 6883 },
        { pos: [0, 0.45, 2.98], size: [2.02, 0.9, 0.34], shade: 1.0, uvSeed: 6884 },
        { pos: [0, 0.54, 2.7], size: [2.0, 1.08, 0.34], shade: 1.02, uvSeed: 6885 },
        { pos: [0, 0.6, 2.42], size: [2.0, 1.2, 0.36], shade: 1.04, uvSeed: 6886 },
        // 階段左右の段型石袖壁（耳石）と頂部親柱
        { pos: [-1.17, 0.22, 3.9], size: [0.24, 0.44, 0.76], shade: 0.94, uvSeed: 6887 },
        { pos: [1.17, 0.22, 3.9], size: [0.24, 0.44, 0.76], shade: 0.94, uvSeed: 6888 },
        { pos: [-1.17, 0.44, 3.3], size: [0.24, 0.88, 0.7], shade: 0.98, uvSeed: 6889 },
        { pos: [1.17, 0.44, 3.3], size: [0.24, 0.88, 0.7], shade: 0.98, uvSeed: 6890 },
        { pos: [-1.17, 0.64, 2.66], size: [0.26, 1.28, 0.68], shade: 1.01, uvSeed: 6897 },
        { pos: [1.17, 0.64, 2.66], size: [0.26, 1.28, 0.68], shade: 1.01, uvSeed: 6898 },
        { pos: [-1.17, 1.34, 2.34], size: [0.3, 0.3, 0.3], shade: 1.05, uvSeed: 6899 },
        { pos: [1.17, 1.34, 2.34], size: [0.3, 0.3, 0.3], shade: 1.05, uvSeed: 6900 },
        // 高台上・本堂直下の切石基壇（きだん）
        { pos: [0, 0.24 + yLift, -0.2 + zShift], size: [5.4, 0.48, 4.1], shade: 0.97, uvSeed: 6901 },
        // 高台上・本堂縁側へ上がる石階段（3段）
        { pos: [0, 0.1 + yLift, 2.25 + zShift], size: [1.9, 0.2, 0.48], shade: 0.96, uvSeed: 6902 },
        { pos: [0, 0.24 + yLift, 2.02 + zShift], size: [1.84, 0.28, 0.44], shade: 1.0, uvSeed: 6903 },
        { pos: [0, 0.38 + yLift, 1.82 + zShift], size: [1.78, 0.28, 0.4], shade: 1.03, uvSeed: 6904 },
        // 高台テラス前庭上の石製常香炉台座
        { pos: [0, 0.2 + yLift, 1.94], size: [0.66, 0.4, 0.66], shade: 1.0, uvSeed: 6905 },
      ];
      const woodDeckBlocks: BlockSpec[] = [
        // 本堂縁側板の間
        { pos: [0, 0.56 + yLift, -0.2 + zShift], size: [5.2, 0.16, 3.85], shade: 0.98, uvSeed: 6910 },
      ];
      const cedarWallsBlocks: BlockSpec[] = [
        // 太い丸柱風角柱・高欄（こうらん）・向拝柱
        { pos: [-2.25, 1.5 + yLift, 1.25 + zShift], size: [0.22, 1.85, 0.22], shade: 0.96, uvSeed: 6920 },
        { pos: [-0.85, 1.5 + yLift, 1.25 + zShift], size: [0.22, 1.85, 0.22], shade: 0.98, uvSeed: 6921 },
        { pos: [0.85, 1.5 + yLift, 1.25 + zShift], size: [0.22, 1.85, 0.22], shade: 0.98, uvSeed: 6922 },
        { pos: [2.25, 1.5 + yLift, 1.25 + zShift], size: [0.22, 1.85, 0.22], shade: 0.96, uvSeed: 6923 },
        { pos: [-2.25, 1.5 + yLift, -1.75 + zShift], size: [0.22, 1.85, 0.22], shade: 0.94, uvSeed: 6924 },
        { pos: [2.25, 1.5 + yLift, -1.75 + zShift], size: [0.22, 1.85, 0.22], shade: 0.94, uvSeed: 6925 },
        // 向拝（ごはい）前柱と虹梁（こうりょう）
        { pos: [-0.85, 1.38 + yLift, 1.98 + zShift], size: [0.2, 1.9, 0.2], shade: 1.0, uvSeed: 6926 },
        { pos: [0.85, 1.38 + yLift, 1.98 + zShift], size: [0.2, 1.9, 0.2], shade: 1.0, uvSeed: 6927 },
        { pos: [0, 2.26 + yLift, 1.98 + zShift], size: [2.05, 0.2, 0.22], shade: 1.02, uvSeed: 6928 },
        // 外壁・背面壁板・大扉
        { pos: [-2.05, 1.5 + yLift, -0.25 + zShift], size: [0.16, 1.82, 2.9], shade: 0.95, uvSeed: 6929 },
        { pos: [2.05, 1.5 + yLift, -0.25 + zShift], size: [0.16, 1.82, 2.9], shade: 0.95, uvSeed: 6930 },
        { pos: [0, 1.5 + yLift, -1.68 + zShift], size: [4.1, 1.82, 0.16], shade: 0.94, uvSeed: 6931 },
        // 高欄手すり（正面左右・両側面）
        { pos: [-1.7, 0.96 + yLift, 1.62 + zShift], size: [1.7, 0.1, 0.1], shade: 1.0, uvSeed: 6932 },
        { pos: [1.7, 0.96 + yLift, 1.62 + zShift], size: [1.7, 0.1, 0.1], shade: 1.0, uvSeed: 6933 },
        { pos: [-2.52, 0.96 + yLift, -0.15 + zShift], size: [0.1, 0.1, 3.6], shade: 0.98, uvSeed: 6934 },
        { pos: [2.52, 0.96 + yLift, -0.15 + zShift], size: [0.1, 0.1, 3.6], shade: 0.98, uvSeed: 6935 },
        // 軒下木組・頭貫
        { pos: [0, 2.38 + yLift, -0.2 + zShift], size: [4.65, 0.22, 3.1], shade: 0.96, uvSeed: 6936 },
      ];
      const shojiLatticeBlocks: BlockSpec[] = [
        // 本堂正面の格子障子戸（中央開放＆左右格子）
        { pos: [-1.52, 1.48 + yLift, 1.24 + zShift], size: [1.05, 1.55, 0.1], shade: 0.98, uvSeed: 6940 },
        { pos: [1.52, 1.48 + yLift, 1.24 + zShift], size: [1.05, 1.55, 0.1], shade: 0.98, uvSeed: 6941 },
        { pos: [0, 1.56 + yLift, 1.24 + zShift], size: [1.35, 1.45, 0.1], shade: 1.02, uvSeed: 6942 },
      ];
      const purpleCurtainBlocks: BlockSpec[] = [
        // 寺本堂向拝下の紫色垂れ幕
        { pos: [0, 2.08 + yLift, 2.04 + zShift], size: [1.62, 0.3, 0.06], shade: 1.0, uvSeed: 6950 },
      ];
      const kawaraRoofBlocks: BlockSpec[] = [
        // 重厚な寺院大屋根（本瓦入母屋）
        { pos: [0, 2.66 + yLift, -0.2 + zShift], size: [6.05, 0.26, 4.75], shade: 0.96, uvSeed: 6960 },
        { pos: [0, 3.0 + yLift, -0.2 + zShift], size: [5.15, 0.28, 3.75], shade: 1.0, uvSeed: 6961 },
        { pos: [0, 3.34 + yLift, -0.2 + zShift], size: [4.15, 0.28, 2.65], shade: 1.02, uvSeed: 6962 },
        { pos: [0, 3.66 + yLift, -0.2 + zShift], size: [3.2, 0.26, 1.55], shade: 1.03, uvSeed: 6963 },
        { pos: [0, 3.92 + yLift, -0.2 + zShift], size: [2.75, 0.24, 0.44], shade: 1.05, uvSeed: 6964 },
        // 正面向拝の唐破風風小屋根
        { pos: [0, 2.48 + yLift, 1.98 + zShift], size: [2.25, 0.16, 1.15], rot: [0.24, 0, 0], shade: 1.02, uvSeed: 6965 },
      ];
      const brassBlocks: BlockSpec[] = [
        // 擬宝珠（ぎぼし）・鰐口（わにぐち）・常香炉本体・屋根飾り金具
        { pos: [0, 2.02 + yLift, 1.94 + zShift], size: [0.26, 0.26, 0.12], shade: 1.05, uvSeed: 6970 },
        { pos: [0, 0.62 + yLift, 1.94], size: [0.46, 0.44, 0.46], shade: 1.02, uvSeed: 6971 },
        { pos: [-1.42, 4.02 + yLift, -0.2 + zShift], size: [0.22, 0.28, 0.28], shade: 1.08, uvSeed: 6972 },
        { pos: [1.42, 4.02 + yLift, -0.2 + zShift], size: [0.22, 0.28, 0.28], shade: 1.08, uvSeed: 6973 },
        { pos: [-0.85, 1.08 + yLift, 1.62 + zShift], size: [0.14, 0.16, 0.14], shade: 1.06, uvSeed: 6974 },
        { pos: [0.85, 1.08 + yLift, 1.62 + zShift], size: [0.14, 0.16, 0.14], shade: 1.06, uvSeed: 6975 },
      ];
      const ropeBlocks: BlockSpec[] = [
        // 鰐口から垂れる太い鈴緒縄
        { pos: [0, 1.54 + yLift, 1.94 + zShift], size: [0.09, 0.88, 0.09], shade: 0.98, uvSeed: 6980 },
      ];
      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 0.85),
        woodDeck: buildMergedBlocks(woodDeckBlocks, 1.0),
        cedarWalls: buildMergedBlocks(cedarWallsBlocks, 1.0),
        shojiLattice: buildMergedBlocks(shojiLatticeBlocks, 0.95),
        purpleCurtain: buildMergedBlocks(purpleCurtainBlocks, 1.15),
        kawaraRoof: buildMergedBlocks(kawaraRoofBlocks, 0.85),
        brass: buildMergedBlocks(brassBlocks, 1.45),
        rope: buildMergedBlocks(ropeBlocks, 1.4),
      };
    },

    boseki: () => {
      // === 75. 墓石（ぼせき・江戸和型三段石台＋竿石＋水鉢香炉＋竹花立・幅約0.95m×全高約1.55m・+Z向き） ===
      const stoneMainBlocks: BlockSpec[] = [
        // 下台（芝台）
        { pos: [0, 0.12, 0], size: [0.88, 0.24, 0.88], shade: 0.94, uvSeed: 7001 },
        // 中台
        { pos: [0, 0.36, 0], size: [0.68, 0.24, 0.68], shade: 0.98, uvSeed: 7002 },
        // 上台（蓮華台風段差）
        { pos: [0, 0.58, 0], size: [0.52, 0.2, 0.52], shade: 1.01, uvSeed: 7003 },
        // 竿石（さおいし・縦長石碑）
        { pos: [0, 1.06, -0.02], size: [0.34, 0.78, 0.3], shade: 1.04, uvSeed: 7004 },
        { pos: [0, 1.48, -0.02], size: [0.28, 0.08, 0.24], shade: 1.06, uvSeed: 7005 },
      ];
      const stoneDarkBlocks: BlockSpec[] = [
        // 戒名刻面・水鉢＆線香立てブロック
        { pos: [0, 1.08, 0.14], size: [0.22, 0.58, 0.03], shade: 0.96, uvSeed: 7010 },
        { pos: [0, 0.42, 0.44], size: [0.34, 0.16, 0.22], shade: 0.98, uvSeed: 7011 },
        { pos: [0, 0.28, 0.52], size: [0.24, 0.12, 0.18], shade: 0.94, uvSeed: 7012 },
      ];
      const bambooVaseBlocks: BlockSpec[] = [
        // 左右の青竹花立
        { pos: [-0.26, 0.34, 0.38], size: [0.075, 0.26, 0.075], shade: 1.0, uvSeed: 7020 },
        { pos: [0.26, 0.34, 0.38], size: [0.075, 0.26, 0.075], shade: 1.0, uvSeed: 7021 },
      ];
      const flowersBlocks: BlockSpec[] = [
        // 供えられた樒（しきみ）・供花
        { pos: [-0.26, 0.52, 0.38], size: [0.11, 0.14, 0.11], shade: 1.04, uvSeed: 7030 },
        { pos: [0.26, 0.52, 0.38], size: [0.11, 0.14, 0.11], shade: 1.04, uvSeed: 7031 },
      ];
      return {
        stoneMain: buildMergedBlocks(stoneMainBlocks, 1.25),
        stoneDark: buildMergedBlocks(stoneDarkBlocks, 1.3),
        bambooVase: buildMergedBlocks(bambooVaseBlocks, 1.5),
        flowers: buildMergedBlocks(flowersBlocks, 1.5),
      };
    },

    haka: () => {
      // === 76. 墓（はか・石囲い墓所区画＋玉砂利＋墓石＋卒塔婆＋石小灯籠・幅約2.1m×奥行約2.2m×全高約2.05m・+Z向き） ===
      const stoneCurbBlocks: BlockSpec[] = [
        // 外柵石（左右・奥・正面両脇＆踏石）
        { pos: [-0.95, 0.14, 0], size: [0.18, 0.28, 2.1], shade: 0.94, uvSeed: 7101 },
        { pos: [0.95, 0.14, 0], size: [0.18, 0.28, 2.1], shade: 0.94, uvSeed: 7102 },
        { pos: [0, 0.14, -0.96], size: [2.08, 0.28, 0.18], shade: 0.92, uvSeed: 7103 },
        { pos: [-0.68, 0.14, 0.96], size: [0.72, 0.28, 0.18], shade: 0.96, uvSeed: 7104 },
        { pos: [0.68, 0.14, 0.96], size: [0.72, 0.28, 0.18], shade: 0.96, uvSeed: 7105 },
        { pos: [0, 0.08, 0.96], size: [0.64, 0.16, 0.3], shade: 1.0, uvSeed: 7106 },
        // 墓所内の拝石（はいせき）
        { pos: [0, 0.09, 0.44], size: [0.76, 0.1, 0.56], shade: 0.99, uvSeed: 7107 },
      ];
      const gravelBedBlocks: BlockSpec[] = [
        // 墓所内の敷き玉砂利
        { pos: [0, 0.05, 0], size: [1.74, 0.1, 1.76], shade: 1.0, uvSeed: 7110 },
      ];
      const monumentBlocks: BlockSpec[] = [
        // 中央の和型石碑（三段台＋竿石）＆脇の小さな墓前石灯籠
        { pos: [0, 0.2, -0.28], size: [0.9, 0.24, 0.84], shade: 0.95, uvSeed: 7120 },
        { pos: [0, 0.44, -0.28], size: [0.7, 0.24, 0.64], shade: 0.99, uvSeed: 7121 },
        { pos: [0, 0.64, -0.28], size: [0.52, 0.18, 0.48], shade: 1.02, uvSeed: 7122 },
        { pos: [0, 1.12, -0.3], size: [0.35, 0.78, 0.3], shade: 1.04, uvSeed: 7123 },
        { pos: [0, 1.54, -0.3], size: [0.28, 0.08, 0.24], shade: 1.06, uvSeed: 7124 },
        // 墓前小灯籠（石部分）
        { pos: [-0.64, 0.34, 0.24], size: [0.2, 0.52, 0.2], shade: 0.96, uvSeed: 7125 },
        { pos: [-0.64, 0.78, 0.24], size: [0.34, 0.12, 0.34], shade: 1.02, uvSeed: 7126 },
      ];
      const stoneDarkBlocks: BlockSpec[] = [
        { pos: [0, 1.14, -0.14], size: [0.22, 0.56, 0.03], shade: 0.96, uvSeed: 7130 },
        { pos: [0, 0.48, 0.14], size: [0.38, 0.18, 0.22], shade: 0.98, uvSeed: 7131 },
      ];
      const sotobaBlocks: BlockSpec[] = [
        // 墓碑背後の木製卒塔婆（そとうば）4枚
        { pos: [-0.28, 1.08, -0.68], size: [0.11, 1.76, 0.035], shade: 0.98, uvSeed: 7140 },
        { pos: [-0.09, 1.18, -0.7], size: [0.11, 1.96, 0.035], shade: 1.02, uvSeed: 7141 },
        { pos: [0.1, 1.12, -0.68], size: [0.11, 1.84, 0.035], shade: 1.0, uvSeed: 7142 },
        { pos: [0.29, 1.02, -0.7], size: [0.11, 1.64, 0.035], shade: 0.96, uvSeed: 7143 },
      ];
      const bambooVaseBlocks: BlockSpec[] = [
        { pos: [-0.27, 0.42, 0.12], size: [0.075, 0.28, 0.075], shade: 1.0, uvSeed: 7150 },
        { pos: [0.27, 0.42, 0.12], size: [0.075, 0.28, 0.075], shade: 1.0, uvSeed: 7151 },
      ];
      const flowersBlocks: BlockSpec[] = [
        { pos: [-0.27, 0.62, 0.12], size: [0.12, 0.16, 0.12], shade: 1.04, uvSeed: 7160 },
        { pos: [0.27, 0.62, 0.12], size: [0.12, 0.16, 0.12], shade: 1.04, uvSeed: 7161 },
      ];
      const lanternGlowBlocks: BlockSpec[] = [
        // 墓前小灯籠の火袋
        { pos: [-0.64, 0.66, 0.24], size: [0.16, 0.16, 0.16], shade: 1.04, uvSeed: 7170 },
      ];
      return {
        stoneCurb: buildMergedBlocks(stoneCurbBlocks, 1.0),
        gravelBed: buildMergedBlocks(gravelBedBlocks, 1.0),
        monument: buildMergedBlocks(monumentBlocks, 1.15),
        stoneDark: buildMergedBlocks(stoneDarkBlocks, 1.3),
        sotoba: buildMergedBlocks(sotobaBlocks, 1.4),
        bambooVase: buildMergedBlocks(bambooVaseBlocks, 1.5),
        flowers: buildMergedBlocks(flowersBlocks, 1.5),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.4),
      };
    },

    tanbo: () => {
      // === 77. 田んぼ（畔道付き水田・幅約4.6m×奥行約4.6m×高さ約0.48m） ===
      const azeSoilBlocks: BlockSpec[] = [
        // 四方の畔（あぜ）土堤
        { pos: [0, 0.12, 2.1], size: [4.6, 0.24, 0.4], shade: 0.94, uvSeed: 7201 },
        { pos: [0, 0.12, -2.1], size: [4.6, 0.24, 0.4], shade: 0.94, uvSeed: 7202 },
        { pos: [-2.1, 0.12, 0], size: [0.4, 0.24, 3.8], shade: 0.95, uvSeed: 7203 },
        { pos: [2.1, 0.12, 0], size: [0.4, 0.24, 3.8], shade: 0.95, uvSeed: 7204 },
        // 田面下の泥土床
        { pos: [0, 0.04, 0], size: [3.84, 0.08, 3.84], shade: 0.88, uvSeed: 7205 },
      ];
      const azeGrassBlocks: BlockSpec[] = [
        // 畔天端の青草（ところどころ少し段差を付けて自然に）
        { pos: [0, 0.26, 2.1], size: [4.56, 0.06, 0.36], shade: 1.0, uvSeed: 7210 },
        { pos: [0, 0.26, -2.1], size: [4.56, 0.06, 0.36], shade: 0.98, uvSeed: 7211 },
        { pos: [-2.1, 0.26, 0], size: [0.36, 0.06, 3.82], shade: 1.01, uvSeed: 7212 },
        { pos: [2.1, 0.26, 0], size: [0.36, 0.06, 3.82], shade: 0.99, uvSeed: 7213 },
        { pos: [-1.4, 0.3, 2.12], size: [0.68, 0.05, 0.24], shade: 1.04, uvSeed: 7214 },
        { pos: [1.3, 0.3, -2.12], size: [0.76, 0.05, 0.24], shade: 1.03, uvSeed: 7215 },
      ];
      const waterBasinBlocks: BlockSpec[] = [
        // 田んぼの浅く張った水鏡
        { pos: [0, 0.12, 0], size: [3.8, 0.06, 3.8], shade: 1.02, uvSeed: 7220 },
      ];
      const riceRowsBlocks: BlockSpec[] = [];
      // 6列×6行の整然とした稲株ブロック群
      let riceSeed = 7230;
      for (let rx = -2.5; rx <= 2.5; rx += 1) {
        for (let rz = -2.5; rz <= 2.5; rz += 1) {
          const cx = rx * 0.62;
          const cz = rz * 0.62;
          const hJitter = ((riceSeed % 7) - 3) * 0.025;
          riceRowsBlocks.push(
            { pos: [cx, 0.28 + hJitter * 0.5, cz], size: [0.16, 0.28 + hJitter, 0.16], shade: 0.95, uvSeed: riceSeed++ },
            {
              pos: [cx + 0.05, 0.38 + hJitter, cz - 0.04],
              size: [0.12, 0.18, 0.12],
              rot: [0.15, 0, -0.14],
              shade: 1.04,
              uvSeed: riceSeed++,
            },
            {
              pos: [cx - 0.05, 0.36 + hJitter, cz + 0.04],
              size: [0.12, 0.18, 0.12],
              rot: [-0.15, 0, 0.14],
              shade: 1.02,
              uvSeed: riceSeed++,
            }
          );
        }
      }
      const sluiceWoodBlocks: BlockSpec[] = [
        // 畔の角に設けた木製取水口（水口・みなくち）板枠
        { pos: [-1.45, 0.22, 2.08], size: [0.06, 0.36, 0.52], shade: 0.96, uvSeed: 7280 },
        { pos: [-1.05, 0.22, 2.08], size: [0.06, 0.36, 0.52], shade: 0.96, uvSeed: 7281 },
        { pos: [-1.25, 0.2, 2.1], size: [0.38, 0.24, 0.06], shade: 1.02, uvSeed: 7282 },
      ];
      return {
        azeSoil: buildMergedBlocks(azeSoilBlocks, 0.9),
        azeGrass: buildMergedBlocks(azeGrassBlocks, 1.0),
        waterBasin: buildMergedBlocks(waterBasinBlocks, 0.8),
        riceRows: buildMergedBlocks(riceRowsBlocks, 1.35),
        sluiceWood: buildMergedBlocks(sluiceWoodBlocks, 1.3),
      };
    },

    hatago: () => {
      // === 78. 旅籠（はたご・街道沿い二階建て木造宿屋・幅約4.8m×奥行約3.8m×全高約4.1m・+Z向き） ===
      const stoneBaseBlocks: BlockSpec[] = [
        { pos: [0, 0.14, -0.15], size: [4.7, 0.28, 3.25], shade: 0.94, uvSeed: 7301 },
        { pos: [0, 0.08, 1.62], size: [1.5, 0.16, 0.44], shade: 1.0, uvSeed: 7302 },
      ];
      const cedarWallsBlocks: BlockSpec[] = [
        // 1F 木造柱・千本格子窓・縁台腰掛け
        { pos: [-2.22, 1.12, 1.38], size: [0.16, 1.72, 0.16], shade: 0.96, uvSeed: 7310 },
        { pos: [-0.85, 1.12, 1.38], size: [0.16, 1.72, 0.16], shade: 0.98, uvSeed: 7311 },
        { pos: [0.85, 1.12, 1.38], size: [0.16, 1.72, 0.16], shade: 0.98, uvSeed: 7312 },
        { pos: [2.22, 1.12, 1.38], size: [0.16, 1.72, 0.16], shade: 0.96, uvSeed: 7313 },
        { pos: [-2.22, 1.12, -1.68], size: [0.16, 1.72, 0.16], shade: 0.94, uvSeed: 7314 },
        { pos: [2.22, 1.12, -1.68], size: [0.16, 1.72, 0.16], shade: 0.94, uvSeed: 7315 },
        // 1F 格子窓と軒先縁台（宿泊客の休み台）
        { pos: [-1.54, 1.02, 1.36], size: [1.22, 1.12, 0.1], shade: 0.97, uvSeed: 7316 },
        { pos: [1.54, 1.02, 1.36], size: [1.22, 1.12, 0.1], shade: 0.97, uvSeed: 7317 },
        { pos: [1.54, 0.36, 1.7], size: [1.18, 0.08, 0.44], shade: 1.0, uvSeed: 7318 },
        { pos: [1.08, 0.18, 1.7], size: [0.1, 0.34, 0.36], shade: 0.94, uvSeed: 7319 },
        { pos: [2.0, 0.18, 1.7], size: [0.1, 0.34, 0.36], shade: 0.94, uvSeed: 7320 },
        // 2F 手すり高欄（てすり）＆柱
        { pos: [-2.22, 2.7, 1.38], size: [0.15, 1.28, 0.15], shade: 0.98, uvSeed: 7321 },
        { pos: [0, 2.7, 1.38], size: [0.15, 1.28, 0.15], shade: 0.98, uvSeed: 7322 },
        { pos: [2.22, 2.7, 1.38], size: [0.15, 1.28, 0.15], shade: 0.98, uvSeed: 7323 },
        { pos: [0, 2.08, 1.5], size: [4.56, 0.1, 0.3], shade: 0.98, uvSeed: 7324 },
        { pos: [0, 2.42, 1.58], size: [4.56, 0.09, 0.09], shade: 1.02, uvSeed: 7325 },
        { pos: [-1.5, 2.26, 1.58], size: [0.08, 0.28, 0.08], shade: 0.98, uvSeed: 7326 },
        { pos: [-0.5, 2.26, 1.58], size: [0.08, 0.28, 0.08], shade: 0.98, uvSeed: 7327 },
        { pos: [0.5, 2.26, 1.58], size: [0.08, 0.28, 0.08], shade: 0.98, uvSeed: 7328 },
        { pos: [1.5, 2.26, 1.58], size: [0.08, 0.28, 0.08], shade: 0.98, uvSeed: 7329 },
        // 1F2F背面木壁
        { pos: [0, 1.78, -1.68], size: [4.5, 3.05, 0.14], shade: 0.94, uvSeed: 7330 },
      ];
      const shikkuiWallsBlocks: BlockSpec[] = [
        // 1F・2F 左右白漆喰壁
        { pos: [-2.22, 1.78, -0.15], size: [0.14, 3.02, 2.95], shade: 0.98, uvSeed: 7340 },
        { pos: [2.22, 1.78, -0.15], size: [0.14, 3.02, 2.95], shade: 0.98, uvSeed: 7341 },
      ];
      const shojiLatticeBlocks: BlockSpec[] = [
        // 1F 玄関奥＆2F 客室の明かり障子（夜間あたたかく点灯）
        { pos: [0, 1.12, 1.18], size: [1.52, 1.56, 0.08], shade: 1.0, uvSeed: 7350 },
        { pos: [-1.1, 2.74, 1.32], size: [1.85, 1.16, 0.08], shade: 1.02, uvSeed: 7351 },
        { pos: [1.1, 2.74, 1.32], size: [1.85, 1.16, 0.08], shade: 1.02, uvSeed: 7352 },
      ];
      const norenIndigoBlocks: BlockSpec[] = [
        // 旅籠入口の藍暖簾（3分割）
        { pos: [-0.48, 1.52, 1.46], size: [0.46, 0.62, 0.05], shade: 1.0, uvSeed: 7360 },
        { pos: [0, 1.52, 1.46], size: [0.44, 0.62, 0.05], shade: 1.02, uvSeed: 7361 },
        { pos: [0.48, 1.52, 1.46], size: [0.46, 0.62, 0.05], shade: 1.0, uvSeed: 7362 },
      ];
      const signPlankBlocks: BlockSpec[] = [
        // 軒下の木製旅籠看板（講中札風）
        { pos: [-1.05, 1.54, 1.5], size: [0.24, 0.64, 0.06], shade: 1.04, uvSeed: 7370 },
        { pos: [1.05, 1.54, 1.5], size: [0.24, 0.64, 0.06], shade: 1.04, uvSeed: 7371 },
      ];
      const kawaraRoofBlocks: BlockSpec[] = [
        // 1F正面小庇
        { pos: [0, 1.98, 1.66], size: [4.88, 0.14, 0.72], rot: [0.22, 0, 0], shade: 0.98, uvSeed: 7380 },
        // 2F本瓦切妻大屋根
        { pos: [0, 3.42, -0.15], size: [5.12, 0.2, 3.85], shade: 0.96, uvSeed: 7381 },
        { pos: [0, 3.66, -0.15], size: [4.95, 0.2, 2.75], shade: 1.0, uvSeed: 7382 },
        { pos: [0, 3.88, -0.15], size: [4.85, 0.18, 1.55], shade: 1.02, uvSeed: 7383 },
        { pos: [0, 4.04, -0.15], size: [4.75, 0.14, 0.38], shade: 1.04, uvSeed: 7384 },
      ];
      const lanternGlowBlocks: BlockSpec[] = [
        // 玄関脇の行灯提灯（夜間点灯）
        { pos: [0.74, 1.6, 1.58], size: [0.22, 0.34, 0.22], shade: 1.04, uvSeed: 7390 },
      ];
      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 0.95),
        cedarWalls: buildMergedBlocks(cedarWallsBlocks, 1.0),
        shikkuiWalls: buildMergedBlocks(shikkuiWallsBlocks, 0.95),
        shojiLattice: buildMergedBlocks(shojiLatticeBlocks, 1.0),
        norenIndigo: buildMergedBlocks(norenIndigoBlocks, 1.35),
        signPlank: buildMergedBlocks(signPlankBlocks, 1.4),
        kawaraRoof: buildMergedBlocks(kawaraRoofBlocks, 0.9),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.4),
      };
    },

    mago: () => {
      // === 79. 馬子（まご・菅笠の馬子が手綱で荷を積んだ駄馬を牽く一体型ユニット・全長約3.5m・+Z向き） ===
      const strawGearBlocks: BlockSpec[] = [
        // 馬子の菅笠（すげがさ）・草鞋＋駄馬に振り分けた荷俵（こめだわら風荷）2つ
        { pos: [0, 1.72, 1.14], size: [0.58, 0.08, 0.58], shade: 1.0, uvSeed: 7401 },
        { pos: [0, 1.81, 1.14], size: [0.32, 0.09, 0.32], shade: 1.04, uvSeed: 7402 },
        { pos: [-0.1, 0.03, 1.17], size: [0.11, 0.06, 0.23], shade: 0.96, uvSeed: 7403 },
        { pos: [0.1, 0.03, 1.17], size: [0.11, 0.06, 0.23], shade: 0.96, uvSeed: 7404 },
        // 馬の両脇の荷俵
        { pos: [-0.42, 1.18, -0.68], size: [0.28, 0.36, 0.62], shade: 0.98, uvSeed: 7405 },
        { pos: [0.42, 1.18, -0.68], size: [0.28, 0.36, 0.62], shade: 0.98, uvSeed: 7406 },
        { pos: [0, 1.38, -0.68], size: [0.44, 0.26, 0.52], shade: 1.02, uvSeed: 7407 },
      ];
      const magoClothBlocks: BlockSpec[] = [
        // 馬子の紺半纏（はんてん）
        { pos: [0, 0.96, 1.14], size: [0.4, 0.62, 0.24], shade: 0.98, uvSeed: 7410 },
        { pos: [-0.24, 1.04, 1.12], size: [0.12, 0.34, 0.14], rot: [0.22, 0, 0.12], shade: 0.96, uvSeed: 7411 },
        { pos: [0.24, 1.02, 1.06], size: [0.12, 0.36, 0.14], rot: [0.45, 0, -0.1], shade: 0.96, uvSeed: 7412 },
      ];
      const leggingsBlocks: BlockSpec[] = [
        // 股引（ももひき）・脚絆
        { pos: [-0.1, 0.36, 1.14], size: [0.13, 0.58, 0.15], shade: 0.96, uvSeed: 7420 },
        { pos: [0.1, 0.36, 1.14], size: [0.13, 0.58, 0.15], shade: 0.96, uvSeed: 7421 },
      ];
      const skinBlocks: BlockSpec[] = [
        { pos: [0, 1.44, 1.14], size: [0.19, 0.2, 0.19], shade: 1.0, uvSeed: 7430 },
        { pos: [-0.25, 0.84, 1.15], size: [0.085, 0.085, 0.085], shade: 1.0, uvSeed: 7431 },
        { pos: [0.24, 0.86, 0.92], size: [0.085, 0.085, 0.085], shade: 1.0, uvSeed: 7432 },
      ];
      const horseCoatBlocks: BlockSpec[] = [
        // 後ろの駄馬の胴・首・頭・四肢（z = -1.25..-0.05）
        { pos: [0, 1.04, -0.68], size: [0.54, 0.52, 1.14], shade: 0.98, uvSeed: 7440 },
        { pos: [0, 1.38, -0.12], size: [0.26, 0.46, 0.32], rot: [0.36, 0, 0], shade: 1.01, uvSeed: 7441 },
        { pos: [0, 1.62, 0.08], size: [0.24, 0.24, 0.4], rot: [0.38, 0, 0], shade: 1.02, uvSeed: 7442 },
        // 四肢（歩行風）
        { pos: [-0.18, 0.42, -0.24], size: [0.14, 0.78, 0.14], rot: [-0.12, 0, 0], shade: 0.96, uvSeed: 7443 },
        { pos: [0.18, 0.42, -0.28], size: [0.14, 0.78, 0.14], rot: [0.12, 0, 0], shade: 0.96, uvSeed: 7444 },
        { pos: [-0.18, 0.42, -1.08], size: [0.14, 0.78, 0.14], rot: [0.12, 0, 0], shade: 0.94, uvSeed: 7445 },
        { pos: [0.18, 0.42, -1.04], size: [0.14, 0.78, 0.14], rot: [-0.12, 0, 0], shade: 0.94, uvSeed: 7446 },
      ];
      const horseManeBlocks: BlockSpec[] = [
        // たてがみ・尻尾・蹄
        { pos: [0, 1.48, -0.24], size: [0.1, 0.42, 0.14], rot: [0.36, 0, 0], shade: 0.98, uvSeed: 7450 },
        { pos: [0, 0.94, -1.32], size: [0.12, 0.54, 0.12], rot: [0.2, 0, 0], shade: 0.96, uvSeed: 7451 },
        { pos: [-0.18, 0.04, -0.2], size: [0.15, 0.08, 0.16], shade: 0.92, uvSeed: 7452 },
        { pos: [0.18, 0.04, -0.32], size: [0.15, 0.08, 0.16], shade: 0.92, uvSeed: 7453 },
        { pos: [-0.18, 0.04, -1.12], size: [0.15, 0.08, 0.16], shade: 0.92, uvSeed: 7454 },
        { pos: [0.18, 0.04, -1.0], size: [0.15, 0.08, 0.16], shade: 0.92, uvSeed: 7455 },
      ];
      const saddleWoodBlocks: BlockSpec[] = [
        // 木製荷鞍枠
        { pos: [0, 1.32, -0.68], size: [0.62, 0.1, 0.58], shade: 0.98, uvSeed: 7460 },
      ];
      const ropeBlocks: BlockSpec[] = [
        // 馬子の右手から駄馬の口元へ繋がる引き綱（手綱）＋荷締め縄
        { pos: [0.12, 1.2, 0.52], size: [0.035, 0.035, 0.98], rot: [-0.68, 0.24, 0], shade: 1.0, uvSeed: 7470 },
        { pos: [-0.42, 1.18, -0.56], size: [0.3, 0.38, 0.04], shade: 0.96, uvSeed: 7471 },
        { pos: [0.42, 1.18, -0.56], size: [0.3, 0.38, 0.04], shade: 0.96, uvSeed: 7472 },
      ];
      const crimsonTrimBlocks: BlockSpec[] = [
        // 頭絡・赤い荷鞍布飾り
        { pos: [0, 1.56, 0.18], size: [0.26, 0.08, 0.08], shade: 1.02, uvSeed: 7480 },
        { pos: [0, 1.3, -0.68], size: [0.6, 0.06, 0.68], shade: 1.0, uvSeed: 7481 },
      ];
      return {
        strawGear: buildMergedBlocks(strawGearBlocks, 1.35),
        magoCloth: buildMergedBlocks(magoClothBlocks, 1.4),
        leggings: buildMergedBlocks(leggingsBlocks, 1.4),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        horseCoat: buildMergedBlocks(horseCoatBlocks, 1.25),
        horseMane: buildMergedBlocks(horseManeBlocks, 1.4),
        saddleWood: buildMergedBlocks(saddleWoodBlocks, 1.35),
        rope: buildMergedBlocks(ropeBlocks, 1.5),
        crimsonTrim: buildMergedBlocks(crimsonTrimBlocks, 1.45),
      };
    },

    komatsunagi: () => {
      // === 80. 駒つなぎ（こまつなぎ）馬つなぎ柵・宿場町や茶屋・商家軒先用（幅約2.4m×奥行約0.9m×全高約1.18m・+Z向き） ===
      const stoneBaseBlocks: BlockSpec[] = [
        // 柱根元石・水桶台石
        { pos: [-0.94, 0.07, 0], size: [0.32, 0.14, 0.32], shade: 0.96, uvSeed: 7501 },
        { pos: [0.94, 0.07, 0], size: [0.32, 0.14, 0.32], shade: 0.96, uvSeed: 7502 },
      ];
      const woodFrameBlocks: BlockSpec[] = [
        // 左右の太い木柱＆笠木小屋根風頂部
        { pos: [-0.94, 0.6, 0], size: [0.18, 1.04, 0.18], shade: 0.98, uvSeed: 7510 },
        { pos: [0.94, 0.6, 0], size: [0.18, 1.04, 0.18], shade: 0.98, uvSeed: 7511 },
        { pos: [-0.94, 1.14, 0], size: [0.24, 0.08, 0.24], shade: 1.04, uvSeed: 7512 },
        { pos: [0.94, 1.14, 0], size: [0.24, 0.08, 0.24], shade: 1.04, uvSeed: 7513 },
        // 手綱を結びつける上部横木（貫）＆下部横木
        { pos: [0, 0.88, 0], size: [2.24, 0.13, 0.13], shade: 1.02, uvSeed: 7514 },
        { pos: [0, 0.34, 0], size: [1.88, 0.1, 0.1], shade: 0.96, uvSeed: 7515 },
        // 方杖筋交い
        { pos: [-0.72, 0.72, 0], size: [0.32, 0.09, 0.09], rot: [0, 0, 0.75], shade: 0.96, uvSeed: 7516 },
        { pos: [0.72, 0.72, 0], size: [0.32, 0.09, 0.09], rot: [0, 0, -0.75], shade: 0.96, uvSeed: 7517 },
        // 馬用の木製水桶（みずおけ）
        { pos: [0.38, 0.16, 0.28], size: [0.72, 0.24, 0.06], shade: 1.0, uvSeed: 7518 },
        { pos: [0.38, 0.16, -0.02], size: [0.72, 0.24, 0.06], shade: 1.0, uvSeed: 7519 },
        { pos: [0.05, 0.16, 0.13], size: [0.06, 0.24, 0.36], shade: 0.98, uvSeed: 7520 },
        { pos: [0.71, 0.16, 0.13], size: [0.06, 0.24, 0.36], shade: 0.98, uvSeed: 7521 },
        { pos: [0.38, 0.05, 0.13], size: [0.68, 0.06, 0.32], shade: 0.92, uvSeed: 7522 },
      ];
      const ironRingsBlocks: BlockSpec[] = [
        // 繋ぎ鉄輪・金物
        { pos: [-0.46, 0.86, 0.09], size: [0.09, 0.12, 0.04], shade: 1.06, uvSeed: 7530 },
        { pos: [0.46, 0.86, 0.09], size: [0.09, 0.12, 0.04], shade: 1.06, uvSeed: 7531 },
      ];
      const ropeBlocks: BlockSpec[] = [
        // 横木に巻かれた待機用の手綱ロープ
        { pos: [-0.46, 0.72, 0.1], size: [0.06, 0.26, 0.06], shade: 1.0, uvSeed: 7540 },
        { pos: [-0.46, 0.9, 0], size: [0.16, 0.16, 0.16], shade: 0.98, uvSeed: 7541 },
      ];
      const waterBlocks: BlockSpec[] = [
        // 水桶の中の飲料水
        { pos: [0.38, 0.22, 0.13], size: [0.6, 0.05, 0.26], shade: 1.02, uvSeed: 7550 },
      ];
      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 1.2),
        woodFrame: buildMergedBlocks(woodFrameBlocks, 1.15),
        ironRings: buildMergedBlocks(ironRingsBlocks, 1.6),
        rope: buildMergedBlocks(ropeBlocks, 1.5),
        water: buildMergedBlocks(waterBlocks, 1.2),
      };
    },

    umatsunagiIshi: () => {
      // === 81. 馬つなぎ石（繋ぎ石・道端や神社入口用・幅約0.75m×奥行約0.75m×全高約1.05m・+Z向き） ===
      const stoneBaseBlocks: BlockSpec[] = [
        // 地面に据えられた苔むした据え石（根石）
        { pos: [0, 0.08, 0], size: [0.72, 0.16, 0.72], shade: 0.94, uvSeed: 7601 },
        { pos: [0.16, 0.14, 0.12], size: [0.3, 0.12, 0.3], shade: 0.98, uvSeed: 7602 },
      ];
      const stonePillarBlocks: BlockSpec[] = [
        // 角を落とした味わい深い御影石の馬繋ぎ石柱
        { pos: [0, 0.52, 0], size: [0.34, 0.78, 0.34], shade: 1.0, uvSeed: 7610 },
        { pos: [0, 0.94, 0], size: [0.28, 0.1, 0.28], shade: 1.04, uvSeed: 7611 },
        { pos: [0, 1.0, 0], size: [0.2, 0.05, 0.2], shade: 1.06, uvSeed: 7612 },
      ];
      const ironRingBlocks: BlockSpec[] = [
        // 石柱の穴に嵌め込まれた鍛鉄製の丸鐶（つなぎ輪）
        { pos: [0, 0.68, 0.19], size: [0.11, 0.14, 0.05], shade: 1.06, uvSeed: 7620 },
        { pos: [0, 0.72, 0.17], size: [0.05, 0.05, 0.06], shade: 1.02, uvSeed: 7621 },
      ];
      const ropeBlocks: BlockSpec[] = [
        // 鉄輪に結び付けられて垂れた麻綱
        { pos: [0.03, 0.52, 0.22], size: [0.045, 0.32, 0.045], rot: [0.16, 0, -0.08], shade: 1.0, uvSeed: 7630 },
        { pos: [0.05, 0.22, 0.26], size: [0.12, 0.06, 0.12], shade: 0.96, uvSeed: 7631 },
      ];
      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 1.2),
        stonePillar: buildMergedBlocks(stonePillarBlocks, 1.25),
        ironRing: buildMergedBlocks(ironRingBlocks, 1.6),
        rope: buildMergedBlocks(ropeBlocks, 1.5),
      };
    },

    sanmon: () => {
      // === 82. 寺の山門（二重屋根楼門風山門・中央通り抜け可能・大提灯・扁額・幅約5.6m×奥行約3.4m×全高約4.9m・+Z向き） ===
      const stoneBaseBlocks: BlockSpec[] = [
        // 左右脇間の切石基壇（中央x=-0.75〜+0.75は通行用石敷通路として開放）
        { pos: [-1.72, 0.17, 0], size: [1.94, 0.34, 2.38], shade: 0.95, uvSeed: 7701 },
        { pos: [1.72, 0.17, 0], size: [1.94, 0.34, 2.38], shade: 0.95, uvSeed: 7702 },
        // 中央参道の平石敷き
        { pos: [0, 0.03, 0], size: [1.52, 0.06, 2.86], shade: 1.0, uvSeed: 7703 },
        // 柱下の礎石
        { pos: [-0.94, 0.36, 0.68], size: [0.34, 0.12, 0.34], shade: 1.04, uvSeed: 7704 },
        { pos: [0.94, 0.36, 0.68], size: [0.34, 0.12, 0.34], shade: 1.04, uvSeed: 7705 },
        { pos: [-0.94, 0.36, -0.68], size: [0.34, 0.12, 0.34], shade: 1.02, uvSeed: 7706 },
        { pos: [0.94, 0.36, -0.68], size: [0.34, 0.12, 0.34], shade: 1.02, uvSeed: 7707 },
      ];
      const cedarWallsBlocks: BlockSpec[] = [
        // 主門柱（中央左右前後4本＋外側4本）
        { pos: [-0.94, 1.46, 0.68], size: [0.24, 2.18, 0.24], shade: 0.98, uvSeed: 7710 },
        { pos: [0.94, 1.46, 0.68], size: [0.24, 2.18, 0.24], shade: 0.98, uvSeed: 7711 },
        { pos: [-0.94, 1.46, -0.68], size: [0.24, 2.18, 0.24], shade: 0.96, uvSeed: 7712 },
        { pos: [0.94, 1.46, -0.68], size: [0.24, 2.18, 0.24], shade: 0.96, uvSeed: 7713 },
        { pos: [-2.26, 1.44, 0.68], size: [0.22, 2.16, 0.22], shade: 0.95, uvSeed: 7714 },
        { pos: [2.26, 1.44, 0.68], size: [0.22, 2.16, 0.22], shade: 0.95, uvSeed: 7715 },
        { pos: [-2.26, 1.44, -0.68], size: [0.22, 2.16, 0.22], shade: 0.93, uvSeed: 7716 },
        { pos: [2.26, 1.44, -0.68], size: [0.22, 2.16, 0.22], shade: 0.93, uvSeed: 7717 },
        // 左右脇間の格子の木柵・板壁（仁王間風）
        { pos: [-1.6, 1.38, 0], size: [1.12, 1.98, 1.18], shade: 0.92, uvSeed: 7718 },
        { pos: [1.6, 1.38, 0], size: [1.12, 1.98, 1.18], shade: 0.92, uvSeed: 7719 },
        // 開放された山門大扉（内側左右へ開いた板扉）
        { pos: [-0.84, 1.24, -0.26], size: [0.09, 1.76, 0.68], rot: [0, 0.14, 0], shade: 1.0, uvSeed: 7720 },
        { pos: [0.84, 1.24, -0.26], size: [0.09, 1.76, 0.68], rot: [0, -0.14, 0], shade: 1.0, uvSeed: 7721 },
        // 冠木・頭貫（正面・背面横架梁）
        { pos: [0, 2.42, 0.68], size: [4.86, 0.24, 0.26], shade: 1.02, uvSeed: 7722 },
        { pos: [0, 2.42, -0.68], size: [4.86, 0.24, 0.26], shade: 1.0, uvSeed: 7723 },
        // 上層楼閣の回廊床・高欄（こうらん）手すり
        { pos: [0, 2.94, 0], size: [4.74, 0.16, 2.04], shade: 0.98, uvSeed: 7724 },
        { pos: [0, 3.22, 0.98], size: [4.7, 0.1, 0.1], shade: 1.03, uvSeed: 7725 },
        { pos: [0, 3.22, -0.98], size: [4.7, 0.1, 0.1], shade: 1.03, uvSeed: 7726 },
        { pos: [-2.32, 3.22, 0], size: [0.1, 0.1, 2.0], shade: 1.01, uvSeed: 7727 },
        { pos: [2.32, 3.22, 0], size: [0.1, 0.1, 2.0], shade: 1.01, uvSeed: 7728 },
        // 上層柱（4隅＋正面柱）
        { pos: [-1.85, 3.48, 0.66], size: [0.18, 0.92, 0.18], shade: 0.98, uvSeed: 7729 },
        { pos: [1.85, 3.48, 0.66], size: [0.18, 0.92, 0.18], shade: 0.98, uvSeed: 7730 },
        { pos: [-1.85, 3.48, -0.66], size: [0.18, 0.92, 0.18], shade: 0.96, uvSeed: 7731 },
        { pos: [1.85, 3.48, -0.66], size: [0.18, 0.92, 0.18], shade: 0.96, uvSeed: 7732 },
        { pos: [-0.65, 3.48, 0.66], size: [0.16, 0.92, 0.16], shade: 1.0, uvSeed: 7733 },
        { pos: [0.65, 3.48, 0.66], size: [0.16, 0.92, 0.16], shade: 1.0, uvSeed: 7734 },
      ];
      const shikkuiWallsBlocks: BlockSpec[] = [
        // 上層楼閣の白漆喰壁・中央花頭窓風白壁パネル
        { pos: [0, 3.46, 0], size: [3.62, 0.82, 1.24], shade: 0.98, uvSeed: 7740 },
      ];
      const kawaraRoofBlocks: BlockSpec[] = [
        // 下層腰屋根（裳階庇・中央通行高さ2.55m確保）
        { pos: [0, 2.74, 0], size: [5.42, 0.22, 2.68], shade: 0.95, uvSeed: 7750 },
        // 上層大屋根（本瓦入母屋四段重ね）
        { pos: [0, 3.98, 0], size: [5.68, 0.24, 3.38], shade: 0.97, uvSeed: 7751 },
        { pos: [0, 4.26, 0], size: [4.72, 0.24, 2.48], shade: 1.0, uvSeed: 7752 },
        { pos: [0, 4.52, 0], size: [3.74, 0.22, 1.58], shade: 1.02, uvSeed: 7753 },
        { pos: [0, 4.74, 0], size: [3.02, 0.2, 0.4], shade: 1.05, uvSeed: 7754 },
      ];
      const brassBlocks: BlockSpec[] = [
        // 正面扁額（山号額）金縁＆大屋根鬼瓦飾り・高欄擬宝珠
        { pos: [0, 2.44, 0.86], size: [0.72, 0.42, 0.08], shade: 1.06, uvSeed: 7760 },
        { pos: [-1.52, 4.84, 0], size: [0.22, 0.26, 0.26], shade: 1.08, uvSeed: 7761 },
        { pos: [1.52, 4.84, 0], size: [0.22, 0.26, 0.26], shade: 1.08, uvSeed: 7762 },
        { pos: [-2.32, 3.32, 0.98], size: [0.12, 0.14, 0.12], shade: 1.04, uvSeed: 7763 },
        { pos: [2.32, 3.32, 0.98], size: [0.12, 0.14, 0.12], shade: 1.04, uvSeed: 7764 },
      ];
      const lanternGlowBlocks: BlockSpec[] = [
        // 山門正面左右の吊り大提灯
        { pos: [-0.94, 1.98, 0.92], size: [0.26, 0.38, 0.26], shade: 1.04, uvSeed: 7770 },
        { pos: [0.94, 1.98, 0.92], size: [0.26, 0.38, 0.26], shade: 1.04, uvSeed: 7771 },
      ];
      const ropeBlocks: BlockSpec[] = [
        // 提灯の吊り金具・上下枠輪
        { pos: [-0.94, 2.24, 0.92], size: [0.06, 0.18, 0.06], shade: 1.0, uvSeed: 7780 },
        { pos: [0.94, 2.24, 0.92], size: [0.06, 0.18, 0.06], shade: 1.0, uvSeed: 7781 },
        { pos: [-0.94, 2.18, 0.92], size: [0.24, 0.05, 0.24], shade: 0.96, uvSeed: 7782 },
        { pos: [0.94, 2.18, 0.92], size: [0.24, 0.05, 0.24], shade: 0.96, uvSeed: 7783 },
        { pos: [-0.94, 1.78, 0.92], size: [0.22, 0.05, 0.22], shade: 0.96, uvSeed: 7784 },
        { pos: [0.94, 1.78, 0.92], size: [0.22, 0.05, 0.22], shade: 0.96, uvSeed: 7785 },
      ];
      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 0.9),
        cedarWalls: buildMergedBlocks(cedarWallsBlocks, 1.0),
        shikkuiWalls: buildMergedBlocks(shikkuiWallsBlocks, 1.0),
        kawaraRoof: buildMergedBlocks(kawaraRoofBlocks, 0.88),
        brass: buildMergedBlocks(brassBlocks, 1.45),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.5),
        rope: buildMergedBlocks(ropeBlocks, 1.45),
      };
    },

    shoro: () => {
      // === 83. 寺の鐘・鐘楼（石基壇＋四本転び柱＋青銅梵鐘＋撞木・幅約3.1m×奥行約3.1m×全高約3.9m・+Z向き） ===
      const stoneBaseBlocks: BlockSpec[] = [
        // 切石基壇（きだん）
        { pos: [0, 0.26, 0], size: [2.46, 0.52, 2.46], shade: 0.95, uvSeed: 7801 },
        // 正面小石段（2段）
        { pos: [0, 0.12, 1.52], size: [1.15, 0.24, 0.34], shade: 0.98, uvSeed: 7802 },
        { pos: [0, 0.22, 1.32], size: [1.12, 0.44, 0.3], shade: 1.02, uvSeed: 7803 },
        // 四隅の礎石
        { pos: [-0.88, 0.56, 0.88], size: [0.34, 0.12, 0.34], shade: 1.03, uvSeed: 7804 },
        { pos: [0.88, 0.56, 0.88], size: [0.34, 0.12, 0.34], shade: 1.03, uvSeed: 7805 },
        { pos: [-0.88, 0.56, -0.88], size: [0.34, 0.12, 0.34], shade: 1.01, uvSeed: 7806 },
        { pos: [0.88, 0.56, -0.88], size: [0.34, 0.12, 0.34], shade: 1.01, uvSeed: 7807 },
      ];
      const cedarWallsBlocks: BlockSpec[] = [
        // 四隅の重厚な転び柱（わずかに内側へ傾斜）
        { pos: [-0.84, 1.56, 0.84], size: [0.22, 1.98, 0.22], rot: [-0.06, 0, -0.06], shade: 0.98, uvSeed: 7810 },
        { pos: [0.84, 1.56, 0.84], size: [0.22, 1.98, 0.22], rot: [-0.06, 0, 0.06], shade: 0.98, uvSeed: 7811 },
        { pos: [-0.84, 1.56, -0.84], size: [0.22, 1.98, 0.22], rot: [0.06, 0, -0.06], shade: 0.96, uvSeed: 7812 },
        { pos: [0.84, 1.56, -0.84], size: [0.22, 1.98, 0.22], rot: [0.06, 0, 0.06], shade: 0.96, uvSeed: 7813 },
        // 足固め貫木（低めの腰貫）
        { pos: [0, 0.9, 0.84], size: [1.72, 0.12, 0.12], shade: 0.96, uvSeed: 7814 },
        { pos: [0, 0.9, -0.84], size: [1.72, 0.12, 0.12], shade: 0.96, uvSeed: 7815 },
        { pos: [-0.84, 0.9, 0], size: [0.12, 0.12, 1.72], shade: 0.95, uvSeed: 7816 },
        { pos: [0.84, 0.9, 0], size: [0.12, 0.12, 1.72], shade: 0.95, uvSeed: 7817 },
        // 上部頭貫・軒桁・中央鐘吊り梁
        { pos: [0, 2.52, 0.78], size: [1.96, 0.2, 0.22], shade: 1.0, uvSeed: 7818 },
        { pos: [0, 2.52, -0.78], size: [1.96, 0.2, 0.22], shade: 1.0, uvSeed: 7819 },
        { pos: [-0.78, 2.52, 0], size: [0.22, 0.2, 1.96], shade: 0.99, uvSeed: 7820 },
        { pos: [0.78, 2.52, 0], size: [0.22, 0.2, 1.96], shade: 0.99, uvSeed: 7821 },
        { pos: [0, 2.48, 0], size: [1.66, 0.24, 0.28], shade: 1.02, uvSeed: 7822 },
      ];
      const kawaraRoofBlocks: BlockSpec[] = [
        // 宝形造の本瓦屋根（五段ピラミッド型）
        { pos: [0, 2.74, 0], size: [3.16, 0.22, 3.16], shade: 0.95, uvSeed: 7830 },
        { pos: [0, 2.98, 0], size: [2.46, 0.22, 2.46], shade: 0.99, uvSeed: 7831 },
        { pos: [0, 3.22, 0], size: [1.76, 0.22, 1.76], shade: 1.02, uvSeed: 7832 },
        { pos: [0, 3.44, 0], size: [1.08, 0.2, 1.08], shade: 1.04, uvSeed: 7833 },
        { pos: [0, 3.62, 0], size: [0.52, 0.16, 0.52], shade: 1.06, uvSeed: 7834 },
      ];
      const bellBronzeBlocks: BlockSpec[] = [
        // 吊り下げられた青銅・黒鉄の梵鐘（ぼんしょう）
        { pos: [0, 1.4, 0], size: [0.74, 0.18, 0.74], shade: 0.94, uvSeed: 7840 },
        { pos: [0, 1.74, 0], size: [0.64, 0.54, 0.64], shade: 1.0, uvSeed: 7841 },
        { pos: [0, 2.06, 0], size: [0.54, 0.16, 0.54], shade: 1.04, uvSeed: 7842 },
        { pos: [0, 2.18, 0], size: [0.36, 0.1, 0.36], shade: 1.06, uvSeed: 7843 },
        // 鐘頂部の龍頭（吊り環）
        { pos: [0, 2.32, 0], size: [0.16, 0.2, 0.12], shade: 1.08, uvSeed: 7844 },
      ];
      const brassBlocks: BlockSpec[] = [
        // 屋根頂上の露盤・宝珠飾り
        { pos: [0, 3.78, 0], size: [0.24, 0.2, 0.24], shade: 1.06, uvSeed: 7850 },
        { pos: [0, 3.94, 0], size: [0.12, 0.16, 0.12], shade: 1.08, uvSeed: 7851 },
        // 梵鐘の撞座（つきざ・撞木が当たる蓮華座）と金色帯金具
        { pos: [0, 1.54, 0.34], size: [0.16, 0.16, 0.04], shade: 1.06, uvSeed: 7852 },
        { pos: [0, 1.54, -0.34], size: [0.16, 0.16, 0.04], shade: 1.06, uvSeed: 7853 },
        { pos: [0, 1.88, 0], size: [0.66, 0.05, 0.66], shade: 1.04, uvSeed: 7854 },
      ];
      const shumokuBlocks: BlockSpec[] = [
        // 鐘を撞く丸太状の木製撞木（しゅもく）
        { pos: [0, 1.54, 0.84], size: [0.18, 0.18, 0.88], rot: [0.03, 0, 0], shade: 1.0, uvSeed: 7860 },
      ];
      const ropeBlocks: BlockSpec[] = [
        // 撞木を梁から吊る二本の太縄＋引き綱
        { pos: [0, 2.04, 0.56], size: [0.045, 0.96, 0.045], shade: 0.98, uvSeed: 7870 },
        { pos: [0, 2.04, 1.06], size: [0.045, 0.96, 0.045], shade: 0.98, uvSeed: 7871 },
        { pos: [0, 1.14, 1.24], size: [0.045, 0.72, 0.045], shade: 1.0, uvSeed: 7872 },
      ];
      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 1.0),
        cedarWalls: buildMergedBlocks(cedarWallsBlocks, 1.05),
        kawaraRoof: buildMergedBlocks(kawaraRoofBlocks, 0.95),
        bellBronze: buildMergedBlocks(bellBronzeBlocks, 1.35),
        brass: buildMergedBlocks(brassBlocks, 1.5),
        shumoku: buildMergedBlocks(shumokuBlocks, 1.25),
        rope: buildMergedBlocks(ropeBlocks, 1.45),
      };
    },

    bousan: () => {
      // === 84. 坊さん（墨染めの法衣＋金襴袈裟＋剃髪＋錫杖＋数珠・全高約1.72m・+Z向き） ===
      const sandalsBlocks: BlockSpec[] = [
        { pos: [-0.1, 0.025, 0.03], size: [0.11, 0.05, 0.23], shade: 0.96, uvSeed: 7901 },
        { pos: [0.1, 0.025, 0.03], size: [0.11, 0.05, 0.23], shade: 0.96, uvSeed: 7902 },
      ];
      const whiteClothBlocks: BlockSpec[] = [
        // 白足袋
        { pos: [-0.1, 0.09, 0.02], size: [0.09, 0.09, 0.19], shade: 1.0, uvSeed: 7910 },
        { pos: [0.1, 0.09, 0.02], size: [0.09, 0.09, 0.19], shade: 1.0, uvSeed: 7911 },
        // 白半衿（清潔な白襦袢の襟元）
        { pos: [0, 1.33, 0.05], size: [0.18, 0.08, 0.14], shade: 1.02, uvSeed: 7912 },
      ];
      const koromoBlocks: BlockSpec[] = [
        // 墨染めの法衣（裾・胴・広袖）
        { pos: [0, 0.44, 0], size: [0.4, 0.66, 0.28], shade: 0.96, uvSeed: 7920 },
        { pos: [0, 1.02, 0], size: [0.36, 0.56, 0.25], shade: 1.0, uvSeed: 7921 },
        // 僧衣の広袖（左右）
        { pos: [-0.25, 1.02, 0.02], size: [0.13, 0.46, 0.24], rot: [0.08, 0, 0.06], shade: 0.98, uvSeed: 7922 },
        { pos: [0.25, 1.02, 0.05], size: [0.13, 0.46, 0.24], rot: [-0.2, 0, -0.06], shade: 0.98, uvSeed: 7923 },
      ];
      const kesaBlocks: BlockSpec[] = [
        // 左肩から斜めに掛ける金襴の袈裟（けさ）＋腰帯
        { pos: [-0.08, 1.24, 0.01], size: [0.2, 0.18, 0.28], shade: 1.05, uvSeed: 7930 },
        { pos: [-0.02, 1.11, 0.01], size: [0.32, 0.22, 0.27], rot: [0, 0, -0.45], shade: 1.02, uvSeed: 7931 },
        { pos: [0, 0.86, 0.01], size: [0.39, 0.09, 0.27], shade: 1.0, uvSeed: 7932 },
        { pos: [-0.14, 0.72, 0.03], size: [0.11, 0.24, 0.24], shade: 0.98, uvSeed: 7933 },
      ];
      const skinBlocks: BlockSpec[] = [
        // 首・剃り上げた坊主頭（丸みのある段付き頭頂部）・鼻・両手
        { pos: [0, 1.37, 0.01], size: [0.11, 0.08, 0.11], shade: 0.97, uvSeed: 7940 },
        { pos: [0, 1.51, 0.01], size: [0.22, 0.23, 0.22], shade: 1.02, uvSeed: 7941 },
        { pos: [0, 1.64, 0.01], size: [0.17, 0.055, 0.17], shade: 1.04, uvSeed: 7942 },
        { pos: [0, 1.49, 0.125], size: [0.035, 0.05, 0.03], shade: 1.03, uvSeed: 7943 },
        { pos: [-0.26, 0.8, 0.12], size: [0.08, 0.08, 0.08], shade: 1.0, uvSeed: 7944 },
        { pos: [0.29, 0.9, 0.14], size: [0.08, 0.08, 0.08], shade: 1.0, uvSeed: 7945 },
      ];
      const staffWoodBlocks: BlockSpec[] = [
        // 右手に携える錫杖（しゃくじょう）の木柄
        { pos: [0.31, 0.78, 0.16], size: [0.045, 1.52, 0.045], shade: 1.0, uvSeed: 7950 },
      ];
      const brassBlocks: BlockSpec[] = [
        // 錫杖頂部の金輪飾り（遊環付き輪頭）
        { pos: [0.31, 1.58, 0.16], size: [0.11, 0.15, 0.045], shade: 1.08, uvSeed: 7960 },
        { pos: [0.31, 1.68, 0.16], size: [0.05, 0.07, 0.045], shade: 1.06, uvSeed: 7961 },
      ];
      const beadsBlocks: BlockSpec[] = [
        // 左手に持つ数珠（じゅず）
        { pos: [-0.26, 0.74, 0.15], size: [0.06, 0.13, 0.07], shade: 1.0, uvSeed: 7970 },
      ];
      return {
        sandals: buildMergedBlocks(sandalsBlocks, 1.5),
        whiteCloth: buildMergedBlocks(whiteClothBlocks, 1.5),
        koromo: buildMergedBlocks(koromoBlocks, 1.4),
        kesa: buildMergedBlocks(kesaBlocks, 1.45),
        skin: buildMergedBlocks(skinBlocks, 1.6),
        staffWood: buildMergedBlocks(staffWoodBlocks, 1.5),
        brass: buildMergedBlocks(brassBlocks, 1.6),
        beads: buildMergedBlocks(beadsBlocks, 1.5),
      };
    },

    kashi: () => {
      // === 85. 河岸（かし・石垣護岸＋木製荷揚げ桟橋＋舫い杭＋米俵荷積み＋常夜灯・幅4.4m×奥行3.2m・+Z水面側） ===
      const stoneBaseBlocks: BlockSpec[] = [
        // 河岸石垣護岸（-Z側が通り・+Z側が水辺）
        { pos: [0, 0.28, -0.82], size: [4.36, 0.56, 1.38], shade: 0.94, uvSeed: 8001 },
        { pos: [0, 0.58, -0.82], size: [4.28, 0.08, 1.32], shade: 1.0, uvSeed: 8002 },
        // 水辺へ降りる右側の荷揚げ石段（3段）
        { pos: [1.46, 0.22, -0.02], size: [1.18, 0.44, 0.34], shade: 0.97, uvSeed: 8003 },
        { pos: [1.46, 0.14, 0.3], size: [1.18, 0.28, 0.32], shade: 0.95, uvSeed: 8004 },
        { pos: [1.46, 0.07, 0.6], size: [1.18, 0.14, 0.3], shade: 0.93, uvSeed: 8005 },
        // 右端・河岸の常夜灯石台座
        { pos: [1.74, 0.72, -1.04], size: [0.54, 0.2, 0.54], shade: 0.98, uvSeed: 8006 },
        { pos: [1.74, 1.06, -1.04], size: [0.24, 0.5, 0.24], shade: 1.02, uvSeed: 8007 },
        { pos: [1.74, 1.34, -1.04], size: [0.36, 0.08, 0.36], shade: 1.04, uvSeed: 8008 },
      ];

      const woodPilingsBlocks: BlockSpec[] = [
        // 桟橋の水中杭・丸太橋脚（左右＋中央）
        { pos: [-1.86, 0.24, 0.25], size: [0.2, 0.48, 0.2], shade: 0.94, uvSeed: 8010 },
        { pos: [-0.62, 0.24, 0.25], size: [0.2, 0.48, 0.2], shade: 0.94, uvSeed: 8011 },
        { pos: [0.62, 0.24, 0.25], size: [0.2, 0.48, 0.2], shade: 0.94, uvSeed: 8012 },
        { pos: [-1.86, 0.48, 1.34], size: [0.22, 0.96, 0.22], shade: 0.98, uvSeed: 8013 },
        { pos: [-0.62, 0.34, 1.34], size: [0.2, 0.68, 0.2], shade: 0.96, uvSeed: 8014 },
        { pos: [0.62, 0.48, 1.34], size: [0.22, 0.96, 0.22], shade: 0.98, uvSeed: 8015 },
        // 舫い杭（もやいぐい）頭頂笠木
        { pos: [-1.86, 0.98, 1.34], size: [0.26, 0.06, 0.26], shade: 1.03, uvSeed: 8016 },
        { pos: [0.62, 0.98, 1.34], size: [0.26, 0.06, 0.26], shade: 1.03, uvSeed: 8017 },
        // 桟橋桁ビーム
        { pos: [-0.62, 0.32, 0.68], size: [2.76, 0.12, 0.14], shade: 0.96, uvSeed: 8018 },
        { pos: [-0.62, 0.32, 1.34], size: [2.76, 0.12, 0.14], shade: 0.96, uvSeed: 8019 },
        // 河岸の荷捌き下屋柱（左側）
        { pos: [-1.92, 1.24, -1.32], size: [0.14, 1.26, 0.14], shade: 0.97, uvSeed: 8020 },
        { pos: [-0.68, 1.24, -1.32], size: [0.14, 1.26, 0.14], shade: 0.97, uvSeed: 8021 },
        { pos: [-1.92, 1.18, -0.34], size: [0.14, 1.14, 0.14], shade: 0.97, uvSeed: 8022 },
        { pos: [-0.68, 1.18, -0.34], size: [0.14, 1.14, 0.14], shade: 0.97, uvSeed: 8023 },
        // 常夜灯の木枠・屋根
        { pos: [1.74, 1.72, -1.04], size: [0.46, 0.08, 0.46], shade: 1.0, uvSeed: 8024 },
        { pos: [1.74, 1.8, -1.04], size: [0.3, 0.08, 0.3], shade: 1.04, uvSeed: 8025 },
        { pos: [1.74, 1.88, -1.04], size: [0.12, 0.09, 0.12], shade: 1.06, uvSeed: 8026 },
      ];

      const deckPlanksBlocks: BlockSpec[] = [
        // 木製荷揚げ桟橋デッキ（左〜中央・+Z側へ張り出し）
        ...[-1.72, -1.28, -0.84, -0.4, 0.04, 0.48].map((x, idx) => ({
          pos: [x, 0.41, 0.68] as [number, number, number],
          size: [0.41, 0.07, 1.56] as [number, number, number],
          shade: idx % 2 === 0 ? 1.0 : 0.96,
          uvSeed: 8030 + idx,
        })),
        // 桟橋から護岸上への木製渡し歩み板
        { pos: [0.32, 0.51, -0.08], size: [0.84, 0.06, 0.66], rot: [0.3, 0, 0], shade: 1.02, uvSeed: 8038 },
        // 荷捌き庇の木板屋根
        { pos: [-1.3, 1.82, -0.83], size: [1.62, 0.09, 1.32], rot: [0.12, 0, 0], shade: 0.98, uvSeed: 8039 },
        // 荷箱（木製荷役木箱 3つ）
        { pos: [0.22, 0.78, -0.88], size: [0.54, 0.34, 0.46], shade: 1.0, uvSeed: 8040 },
        { pos: [0.76, 0.76, -0.92], size: [0.44, 0.3, 0.42], shade: 0.97, uvSeed: 8041 },
        { pos: [0.44, 1.09, -0.9], size: [0.42, 0.28, 0.38], rot: [0, 0.22, 0], shade: 1.03, uvSeed: 8042 },
        // 桟橋縁の車止め・積荷木箱
        { pos: [-1.52, 0.59, 0.94], size: [0.46, 0.28, 0.38], shade: 0.99, uvSeed: 8043 },
      ];

      const strawBalesBlocks: BlockSpec[] = [
        // 荷捌き庇下の積まれた米俵（3-2-1積み）
        { pos: [-1.62, 0.76, -0.84], size: [0.36, 0.28, 0.58], shade: 1.0, uvSeed: 8050 },
        { pos: [-1.22, 0.76, -0.84], size: [0.36, 0.28, 0.58], shade: 0.98, uvSeed: 8051 },
        { pos: [-0.82, 0.76, -0.84], size: [0.36, 0.28, 0.58], shade: 1.0, uvSeed: 8052 },
        { pos: [-1.42, 1.03, -0.84], size: [0.36, 0.28, 0.58], shade: 1.02, uvSeed: 8053 },
        { pos: [-1.02, 1.03, -0.84], size: [0.36, 0.28, 0.58], shade: 1.01, uvSeed: 8054 },
        { pos: [-1.22, 1.3, -0.84], size: [0.36, 0.28, 0.58], shade: 1.05, uvSeed: 8055 },
        // 桟橋上の出荷待ち米俵
        { pos: [-0.94, 0.58, 0.88], size: [0.34, 0.26, 0.54], rot: [0, 0.14, 0], shade: 1.01, uvSeed: 8056 },
      ];

      const ironRingsBlocks: BlockSpec[] = [
        // 舫い杭の鍛鉄係留輪
        { pos: [-1.86, 0.78, 1.46], size: [0.1, 0.12, 0.05], shade: 1.05, uvSeed: 8060 },
        { pos: [0.62, 0.78, 1.46], size: [0.1, 0.12, 0.05], shade: 1.05, uvSeed: 8061 },
      ];

      const ropeBlocks: BlockSpec[] = [
        // 舫い杭に巻かれた太綱・桟橋上の渦巻きロープ
        { pos: [-1.86, 0.74, 1.34], size: [0.28, 0.14, 0.28], shade: 1.0, uvSeed: 8070 },
        { pos: [0.62, 0.74, 1.34], size: [0.28, 0.14, 0.28], shade: 1.0, uvSeed: 8071 },
        { pos: [0.34, 0.48, 1.18], size: [0.36, 0.07, 0.36], shade: 0.96, uvSeed: 8072 },
      ];

      const lanternGlowBlocks: BlockSpec[] = [
        // 河岸常夜灯の火袋（夜間点灯）
        { pos: [1.74, 1.53, -1.04], size: [0.26, 0.3, 0.26], shade: 1.04, uvSeed: 8080 },
      ];

      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 0.95),
        woodPilings: buildMergedBlocks(woodPilingsBlocks, 1.05),
        deckPlanks: buildMergedBlocks(deckPlanksBlocks, 1.2),
        strawBales: buildMergedBlocks(strawBalesBlocks, 1.35),
        ironRings: buildMergedBlocks(ironRingsBlocks, 1.55),
        rope: buildMergedBlocks(ropeBlocks, 1.45),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.35),
      };
    },

    watashiba: () => {
      // === 86. 渡し場（わたしば・渡し舟発着木桟橋＋待合庇・腰掛けベンチ＋渡し賃立札＋常夜灯・幅3.5m×奥行3.8m・+Z水面側） ===
      const stoneBaseBlocks: BlockSpec[] = [
        // 川岸の石垣敷き土台（-Z側）と水辺石段
        { pos: [0, 0.19, -0.98], size: [3.42, 0.38, 1.58], shade: 0.94, uvSeed: 8101 },
        { pos: [0, 0.11, -0.02], size: [2.2, 0.22, 0.42], shade: 0.97, uvSeed: 8102 },
        // 渡し賃高札立札の根石
        { pos: [-1.26, 0.42, -0.46], size: [0.42, 0.12, 0.34], shade: 1.0, uvSeed: 8103 },
      ];

      const cedarFrameBlocks: BlockSpec[] = [
        // 待合茶屋庇の4本木柱
        { pos: [-0.95, 1.18, -1.56], size: [0.14, 1.62, 0.14], shade: 0.96, uvSeed: 8110 },
        { pos: [1.05, 1.18, -1.56], size: [0.14, 1.62, 0.14], shade: 0.96, uvSeed: 8111 },
        { pos: [-0.95, 1.12, -0.46], size: [0.14, 1.5, 0.14], shade: 0.98, uvSeed: 8112 },
        { pos: [1.05, 1.12, -0.46], size: [0.14, 1.5, 0.14], shade: 0.98, uvSeed: 8113 },
        // 軒桁・背面腰板
        { pos: [0.05, 1.92, -1.56], size: [2.22, 0.12, 0.14], shade: 0.98, uvSeed: 8114 },
        { pos: [0.05, 1.82, -0.46], size: [2.22, 0.12, 0.14], shade: 0.98, uvSeed: 8115 },
        { pos: [0.05, 0.86, -1.56], size: [1.9, 0.94, 0.1], shade: 0.95, uvSeed: 8116 },
        // 桟橋支持杭＆係留杭（+Z水面側へ伸びる木桟橋）
        { pos: [-0.72, 0.22, 0.42], size: [0.16, 0.44, 0.16], shade: 0.95, uvSeed: 8117 },
        { pos: [0.72, 0.22, 0.42], size: [0.16, 0.44, 0.16], shade: 0.95, uvSeed: 8118 },
        { pos: [-0.72, 0.42, 1.14], size: [0.16, 0.84, 0.16], shade: 0.97, uvSeed: 8119 },
        { pos: [0.72, 0.22, 1.14], size: [0.16, 0.44, 0.16], shade: 0.95, uvSeed: 8120 },
        { pos: [-0.72, 0.46, 1.78], size: [0.18, 0.92, 0.18], shade: 0.99, uvSeed: 8121 },
        { pos: [0.72, 0.44, 1.78], size: [0.18, 0.88, 0.18], shade: 0.99, uvSeed: 8122 },
        // 左側安全手すり横木
        { pos: [-0.72, 0.72, 1.06], size: [0.08, 0.08, 1.44], shade: 1.01, uvSeed: 8123 },
        // 渡し賃看板（高札風立札の枠柱）
        { pos: [-1.26, 0.96, -0.46], size: [0.1, 1.12, 0.1], shade: 0.98, uvSeed: 8124 },
        // 常夜灯吊り腕木（右側軒先）
        { pos: [1.18, 1.74, -0.34], size: [0.07, 0.07, 0.34], shade: 1.0, uvSeed: 8125 },
      ];

      const deckPlanksBlocks: BlockSpec[] = [
        // 渡し舟着き木桟橋の踏み板（+Zへ張り出し）
        ...[0.3, 0.64, 0.98, 1.32, 1.66].map((z, idx) => ({
          pos: [0, 0.31, z] as [number, number, number],
          size: [1.62, 0.06, 0.31] as [number, number, number],
          shade: idx % 2 === 0 ? 1.01 : 0.97,
          uvSeed: 8130 + idx,
        })),
        // 待合ベンチ（腰掛け縁台）
        { pos: [0.05, 0.68, -1.12], size: [1.64, 0.07, 0.48], shade: 1.02, uvSeed: 8136 },
        { pos: [-0.55, 0.51, -1.12], size: [0.1, 0.28, 0.38], shade: 0.96, uvSeed: 8137 },
        { pos: [0.65, 0.51, -1.12], size: [0.1, 0.28, 0.38], shade: 0.96, uvSeed: 8138 },
      ];

      const kawaraRoofBlocks: BlockSpec[] = [
        // 待合庇の本瓦屋根（手前水辺へ向かって傾斜）
        { pos: [0.05, 2.02, -1.01], size: [2.56, 0.14, 1.56], rot: [0.16, 0, 0], shade: 0.96, uvSeed: 8140 },
        { pos: [0.05, 2.18, -1.12], size: [2.44, 0.14, 1.02], rot: [0.16, 0, 0], shade: 1.0, uvSeed: 8141 },
        { pos: [0.05, 2.34, -1.36], size: [2.42, 0.13, 0.42], shade: 1.04, uvSeed: 8142 },
        // 高札風渡し賃立札の屋根
        { pos: [-1.26, 1.54, -0.46], size: [0.66, 0.1, 0.26], shade: 1.0, uvSeed: 8143 },
      ];

      const shikkuiSignBlocks: BlockSpec[] = [
        // 渡し賃案内板面＆待合上部の漆喰帯
        { pos: [-1.26, 1.24, -0.42], size: [0.54, 0.46, 0.06], shade: 1.02, uvSeed: 8150 },
        { pos: [0.05, 1.66, -1.55], size: [1.92, 0.34, 0.11], shade: 1.0, uvSeed: 8151 },
      ];

      const clothCrimsonBlocks: BlockSpec[] = [
        // 待合腰掛けの赤毛氈
        { pos: [0.05, 0.725, -1.12], size: [1.56, 0.035, 0.45], shade: 1.02, uvSeed: 8160 },
      ];

      const ropeBlocks: BlockSpec[] = [
        // 先端係留杭のもやい綱
        { pos: [0.72, 0.72, 1.78], size: [0.24, 0.12, 0.24], shade: 1.0, uvSeed: 8170 },
        { pos: [-0.72, 0.72, 1.78], size: [0.24, 0.12, 0.24], shade: 0.98, uvSeed: 8171 },
      ];

      const lanternGlowBlocks: BlockSpec[] = [
        // 渡し場軒下の常夜灯（夜間点灯）
        { pos: [1.18, 1.5, -0.22], size: [0.22, 0.32, 0.22], shade: 1.04, uvSeed: 8180 },
      ];

      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 0.95),
        cedarFrame: buildMergedBlocks(cedarFrameBlocks, 1.05),
        deckPlanks: buildMergedBlocks(deckPlanksBlocks, 1.2),
        kawaraRoof: buildMergedBlocks(kawaraRoofBlocks, 0.95),
        shikkuiSign: buildMergedBlocks(shikkuiSignBlocks, 1.05),
        clothCrimson: buildMergedBlocks(clothCrimsonBlocks, 1.35),
        rope: buildMergedBlocks(ropeBlocks, 1.45),
        lanternGlow: buildMergedBlocks(lanternGlowBlocks, 1.35),
      };
    },

    funayado: () => {
      // === 87. 船宿（ふなやど・川端二階建て木造船宿＋藍暖簾＋二階座敷障子＆高欄＋赤提灯＋艪・竿掛け・幅4.5m×奥行3.8m×全高4.0m・+Z正面） ===
      const stoneBaseBlocks: BlockSpec[] = [
        // 護岸石積み基壇と正面玄関踏み石
        { pos: [0, 0.14, -0.22], size: [4.42, 0.28, 2.95], shade: 0.94, uvSeed: 8201 },
        { pos: [0, 0.08, 1.48], size: [1.65, 0.16, 0.56], shade: 1.0, uvSeed: 8202 },
      ];

      const cedarWallsBlocks: BlockSpec[] = [
        // 1F柱・2F柱（正面4スパン＋背面）
        ...[-2.06, -0.78, 0.78, 2.06].map((x, idx) => ({
          pos: [x, 1.12, 1.16] as [number, number, number],
          size: [0.15, 1.72, 0.15] as [number, number, number],
          shade: 0.98,
          uvSeed: 8210 + idx,
        })),
        { pos: [-2.06, 1.12, -1.58], size: [0.15, 1.72, 0.15], shade: 0.94, uvSeed: 8214 },
        { pos: [2.06, 1.12, -1.58], size: [0.15, 1.72, 0.15], shade: 0.94, uvSeed: 8215 },
        // 1F 千本格子窓（左右）
        { pos: [-1.42, 1.0, 1.14], size: [1.12, 1.16, 0.1], shade: 0.97, uvSeed: 8216 },
        { pos: [1.42, 1.0, 1.14], size: [1.12, 1.16, 0.1], shade: 0.97, uvSeed: 8217 },
        // 2F 川見物用高欄（手すり）＆柱
        { pos: [-2.06, 2.66, 1.16], size: [0.14, 1.24, 0.14], shade: 0.98, uvSeed: 8218 },
        { pos: [0, 2.66, 1.16], size: [0.14, 1.24, 0.14], shade: 0.98, uvSeed: 8219 },
        { pos: [2.06, 2.66, 1.16], size: [0.14, 1.24, 0.14], shade: 0.98, uvSeed: 8220 },
        { pos: [0, 2.06, 1.3], size: [4.28, 0.1, 0.34], shade: 0.99, uvSeed: 8221 },
        { pos: [0, 2.4, 1.4], size: [4.28, 0.09, 0.09], shade: 1.02, uvSeed: 8222 },
        ...[-1.4, -0.45, 0.45, 1.4].map((x, idx) => ({
          pos: [x, 2.24, 1.4] as [number, number, number],
          size: [0.08, 0.28, 0.08] as [number, number, number],
          shade: 0.98,
          uvSeed: 8223 + idx,
        })),
        // 1F2F 背面下見板壁
        { pos: [0, 1.76, -1.58], size: [4.22, 2.98, 0.14], shade: 0.94, uvSeed: 8227 },
        // 赤提灯吊り腕木（正面左右）
        { pos: [-0.9, 1.76, 1.34], size: [0.07, 0.07, 0.32], shade: 1.0, uvSeed: 8228 },
        { pos: [0.9, 1.76, 1.34], size: [0.07, 0.07, 0.32], shade: 1.0, uvSeed: 8229 },
        // 右外壁の艪・竹竿掛け木枠
        { pos: [2.18, 1.18, 0.35], size: [0.12, 0.1, 0.18], shade: 1.0, uvSeed: 8230 },
        { pos: [2.18, 1.18, -0.65], size: [0.12, 0.1, 0.18], shade: 1.0, uvSeed: 8231 },
      ];

      const shikkuiWallsBlocks: BlockSpec[] = [
        // 1F・2F 左右白漆喰壁
        { pos: [-2.06, 1.76, -0.22], size: [0.14, 2.96, 2.68], shade: 0.98, uvSeed: 8240 },
        { pos: [2.06, 1.76, -0.22], size: [0.14, 2.96, 2.68], shade: 0.98, uvSeed: 8241 },
      ];

      const shojiLatticeBlocks: BlockSpec[] = [
        // 1F玄関奥＆2F川端座敷の大明り障子（夜間あたたかく点灯）
        { pos: [0, 1.1, 0.98], size: [1.4, 1.52, 0.08], shade: 1.0, uvSeed: 8250 },
        { pos: [-1.02, 2.7, 1.1], size: [1.74, 1.14, 0.08], shade: 1.02, uvSeed: 8251 },
        { pos: [1.02, 2.7, 1.1], size: [1.74, 1.14, 0.08], shade: 1.02, uvSeed: 8252 },
      ];

      const deckPlanksBlocks: BlockSpec[] = [
        // 軒先縁台（船待ち客の腰掛け）
        { pos: [1.44, 0.38, 1.48], size: [1.14, 0.08, 0.44], shade: 1.02, uvSeed: 8260 },
        { pos: [1.0, 0.2, 1.48], size: [0.1, 0.32, 0.36], shade: 0.96, uvSeed: 8261 },
        { pos: [1.88, 0.2, 1.48], size: [0.1, 0.32, 0.36], shade: 0.96, uvSeed: 8262 },
        // 船宿看板板（左柱脇）
        { pos: [-1.0, 1.48, 1.24], size: [0.26, 0.68, 0.06], shade: 1.04, uvSeed: 8263 },
        // 右側外壁に立て掛け・架けられた予備の艪（ろ）と竹竿
        { pos: [2.22, 1.26, -0.15], size: [0.06, 0.09, 2.35], shade: 1.01, uvSeed: 8264 },
        { pos: [2.22, 1.08, -0.15], size: [0.055, 0.07, 2.55], shade: 0.98, uvSeed: 8265 },
      ];

      const norenIndigoBlocks: BlockSpec[] = [
        // 船宿玄関の藍暖簾（3連）
        { pos: [-0.46, 1.5, 1.24], size: [0.44, 0.62, 0.045], shade: 1.0, uvSeed: 8270 },
        { pos: [0, 1.5, 1.24], size: [0.42, 0.62, 0.045], shade: 1.03, uvSeed: 8271 },
        { pos: [0.46, 1.5, 1.24], size: [0.44, 0.62, 0.045], shade: 1.0, uvSeed: 8272 },
      ];

      const clothCrimsonBlocks: BlockSpec[] = [
        // 縁台の上の赤毛氈（もうせん）
        { pos: [1.44, 0.43, 1.48], size: [1.08, 0.035, 0.42], shade: 1.02, uvSeed: 8280 },
      ];

      const kawaraRoofBlocks: BlockSpec[] = [
        // 1F 正面庇
        { pos: [0, 1.94, 1.46], size: [4.56, 0.14, 0.72], rot: [0.22, 0, 0], shade: 0.98, uvSeed: 8290 },
        // 2F 本瓦切妻大屋根
        { pos: [0, 3.36, -0.22], size: [4.78, 0.19, 3.55], shade: 0.96, uvSeed: 8291 },
        { pos: [0, 3.59, -0.22], size: [4.64, 0.19, 2.52], shade: 1.0, uvSeed: 8292 },
        { pos: [0, 3.8, -0.22], size: [4.54, 0.17, 1.42], shade: 1.02, uvSeed: 8293 },
        { pos: [0, 3.95, -0.22], size: [4.46, 0.14, 0.36], shade: 1.04, uvSeed: 8294 },
      ];

      const redLanternGlowBlocks: BlockSpec[] = [
        // 船宿軒先の赤提灯（左右2灯・夕方/夜間点灯）
        { pos: [-0.9, 1.54, 1.44], size: [0.22, 0.34, 0.22], shade: 1.02, uvSeed: 8300 },
        { pos: [0.9, 1.54, 1.44], size: [0.22, 0.34, 0.22], shade: 1.02, uvSeed: 8301 },
      ];

      return {
        stoneBase: buildMergedBlocks(stoneBaseBlocks, 0.95),
        cedarWalls: buildMergedBlocks(cedarWallsBlocks, 1.0),
        shikkuiWalls: buildMergedBlocks(shikkuiWallsBlocks, 0.95),
        shojiLattice: buildMergedBlocks(shojiLatticeBlocks, 1.0),
        deckPlanks: buildMergedBlocks(deckPlanksBlocks, 1.2),
        norenIndigo: buildMergedBlocks(norenIndigoBlocks, 1.35),
        clothCrimson: buildMergedBlocks(clothCrimsonBlocks, 1.35),
        kawaraRoof: buildMergedBlocks(kawaraRoofBlocks, 0.9),
        redLanternGlow: buildMergedBlocks(redLanternGlowBlocks, 1.4),
      };
    },
  };

  const cache = {} as GardenGeometries;
  cachedGeos = new Proxy(cache, {
    get(target, prop) {
      if (typeof prop === "string" && prop in builders) {
        const key = prop as keyof GardenGeometries;
        if (!target[key]) {
          (target as unknown as Record<string, unknown>)[key] = builders[key]();
        }
        return target[key];
      }
      return Reflect.get(target, prop);
    },
  });

  return cachedGeos;
}
