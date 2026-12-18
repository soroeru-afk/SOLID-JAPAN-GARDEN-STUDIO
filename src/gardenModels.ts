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

  cachedGeos = {
    tree: {
      trunk: buildMergedBlocks(treeTrunkBlocks, 0.9),
      canopyMain: buildMergedBlocks(treeCanopyMainBlocks, 0.85),
      canopyHighlight: buildMergedBlocks(treeCanopyHighlightBlocks, 0.85),
    },
    coneTree: {
      trunk: buildMergedBlocks(coneTrunkBlocks, 0.9),
      foliageMain: buildMergedBlocks(coneFoliageMainBlocks, 0.9),
      foliageTip: buildMergedBlocks(coneFoliageTipBlocks, 0.9),
    },
    hill: {
      soilBase: buildMergedBlocks(hillSoilBlocks, 0.8),
      grassTop: buildMergedBlocks(hillGrassBlocks, 0.85),
      rockOutcrops: buildMergedBlocks(hillRockBlocks, 0.9),
    },
    stone: {
      main: buildMergedBlocks(stoneMainBlocks, 1.0),
      moss: buildMergedBlocks(stoneMossBlocks, 1.0),
    },
    faceStone: {
      body: buildMergedBlocks(faceStoneBodyBlocks, 1.0),
      light: buildMergedBlocks(faceStoneLightBlocks, 1.0),
      moss: buildMergedBlocks(faceStoneMossBlocks, 1.0),
      dark: buildMergedBlocks(faceStoneDarkBlocks, 1.0),
    },
    pond: {
      soilBed: buildMergedBlocks(pondSoilBlocks, 0.85),
      stoneRim: buildMergedBlocks(pondStoneRimBlocks, 1.0),
      mossRim: buildMergedBlocks(pondMossRimBlocks, 1.0),
      water: buildMergedBlocks(pondWaterBlocks, 0.9),
    },
    river: {
      soilBed: buildMergedBlocks(riverSoilBlocks, 0.85),
      stoneBank: buildMergedBlocks(riverStoneBankBlocks, 1.0),
      mossBank: buildMergedBlocks(riverMossBankBlocks, 1.0),
      water: buildMergedBlocks(riverWaterBlocks, 0.9),
    },
    lantern: {
      stoneMain: buildMergedBlocks(lanternStoneMainBlocks, 1.0),
      stoneLight: buildMergedBlocks(lanternStoneLightBlocks, 1.0),
      stoneMoss: buildMergedBlocks(lanternStoneMossBlocks, 1.0),
      glowCore: buildMergedBlocks(lanternGlowCoreBlocks, 1.0),
    },
    bridge: {
      stoneAbutment: buildMergedBlocks(bridgeStoneAbutmentBlocks, 1.0),
      beams: buildMergedBlocks(bridgeBeamBlocks, 1.0),
      planks: buildMergedBlocks(bridgePlankBlocks, 1.1),
      rails: buildMergedBlocks(bridgeRailBlocks, 1.0),
      brassCaps: buildMergedBlocks(bridgeBrassCapBlocks, 1.2),
    },
    karesansui: {
      frame: buildMergedBlocks(kareFrameBlocks, 1.0),
      sand: buildMergedBlocks(kareSandBlocks, 0.95),
      rocks: buildMergedBlocks(kareRockBlocks, 1.0),
      moss: buildMergedBlocks(kareMossBlocks, 1.0),
    },
    azumaya: {
      stoneBase: buildMergedBlocks(azuStoneBaseBlocks, 1.0),
      woodDeck: buildMergedBlocks(azuWoodDeckBlocks, 1.0),
      pillars: buildMergedBlocks(azuPillarBlocks, 1.0),
      roof: buildMergedBlocks(azuRoofBlocks, 0.95),
      finial: buildMergedBlocks(azuFinialBlocks, 1.2),
    },
    shishiodoshi: {
      stoneBasin: buildMergedBlocks(shishiStoneBlocks, 1.0),
      moss: buildMergedBlocks(shishiMossBlocks, 1.0),
      water: buildMergedBlocks(shishiWaterBlocks, 1.1),
      bambooFrame: buildMergedBlocks(shishiBambooFrameBlocks, 1.2),
      rockerTube: buildMergedBlocks(shishiRockerTubeBlocks, 1.2),
    },
    bambooFence: {
      stoneBase: buildMergedBlocks(fenceStoneBlocks, 1.0),
      postsAndRails: buildMergedBlocks(fencePostsAndRailsBlocks, 1.1),
      slats: buildMergedBlocks(fenceSlatsBlocks, 1.2),
      ropes: buildMergedBlocks(fenceRopeBlocks, 1.4),
    },
    bambooGrove: {
      soilBase: buildMergedBlocks(groveSoilBlocks, 0.9),
      mossBase: buildMergedBlocks(groveMossBlocks, 1.0),
      stalks: buildMergedBlocks(groveStalksBlocks, 1.1),
      leaves: buildMergedBlocks(groveLeavesBlocks, 0.95),
    },
    ishidatami: {
      bed: buildMergedBlocks(ishiBedBlocks, 1.0),
      curb: buildMergedBlocks(ishiCurbBlocks, 1.0),
      slabsMain: buildMergedBlocks(ishiSlabsMainBlocks, 1.0),
      slabsLight: buildMergedBlocks(ishiSlabsLightBlocks, 1.0),
      moss: buildMergedBlocks(ishiMossBlocks, 1.1),
    },
    namakoWall: getNamakoWallGeometries(4.0, 'free', 'free', false, false),
    bukeYashiki: getBukeYashikiGeometries(5.6),

    samuraiHat: (() => {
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
    })(),

    samuraiChonmage: (() => {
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
    })(),

    daimyo: (() => {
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
    })(),

    princess: (() => {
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
    })(),

    horse: (() => {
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
    })(),

    ninja: (() => {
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
    })(),

    kago: (() => {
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
    })(),

    hinomiYagura: (() => {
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
    })(),

    hashigo: (() => {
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
    })(),
  };

  return cachedGeos;
}
