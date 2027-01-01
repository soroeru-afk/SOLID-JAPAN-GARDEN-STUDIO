import * as THREE from 'three';

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export interface PixelTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

type PatternKind =
  | 'bark'
  | 'plank'
  | 'lacquer'
  | 'brass'
  | 'leaf'
  | 'pine'
  | 'grass'
  | 'soil'
  | 'stone'
  | 'mossStone'
  | 'water'
  | 'lanternGlow'
  | 'sandRaked'
  | 'thatchRoof'
  | 'bambooGreen'
  | 'bambooAged'
  | 'bambooLeaf'
  | 'ropeBlack'
  | 'groundGrass'
  | 'groundMoss'
  | 'groundSoil'
  | 'groundGravel'
  | 'groundSand'
  | 'groundStone'
  | 'namako'
  | 'kawaraRoof'
  | 'shikkui'
  | 'shojiKoshi'
  | 'strawHat'
  | 'edoCloth'
  | 'goldBrocade'
  | 'skinTone'
  | 'hairBlack';

export type GroundTextureKind = 'grass' | 'moss' | 'soil' | 'gravel' | 'sand' | 'stone';

export const GROUND_TEXTURE_LABELS: Record<GroundTextureKind, string> = {
  grass: '芝生',
  moss: '深緑・苔',
  soil: '土',
  gravel: '砂利',
  sand: '白砂',
  stone: '石畳',
};

interface PatternOptions {
  seed: number;
  size?: number;
  baseHex: string;
  secondaryHex: string;
  accentHex: string;
  kind: PatternKind;
  repeat?: [number, number];
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  repeat: [number, number] = [1, 1]
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPixelTextureSet(opts: PatternOptions): PixelTextureSet {
  const size = opts.size ?? 32;
  const rng = mulberry32(opts.seed);

  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  const cImg = cCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const base = hexToRgb(opts.baseHex);
  const sec = hexToRgb(opts.secondaryHex);
  const acc = hexToRgb(opts.accentHex);

  const colStreaks: number[] = Array.from({ length: size }, () => rng());
  const rowStreaks: number[] = Array.from({ length: size }, () => rng());

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n = rng();
      let r = base[0];
      let g = base[1];
      let b = base[2];
      let height = 128;
      let rough = 210;

      switch (opts.kind) {
        case 'bark': {
          const streak = colStreaks[x];
          const verticalRidge = Math.sin((x / size) * Math.PI * 6 + colStreaks[(x + 1) % size] * 2);
          const knot = (x % 11 === 3 && y % 13 === 5) || (x % 15 === 9 && y % 17 === 2);
          if (knot || (streak > 0.72 && n > 0.35)) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 70 + n * 40;
            rough = 240;
          } else if (verticalRidge > 0.25 || streak < 0.3) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 175 + n * 45;
            rough = 215;
          } else {
            const jitter = (n - 0.5) * 18;
            r += jitter;
            g += jitter * 0.9;
            b += jitter * 0.8;
            height = 125 + n * 35;
            rough = 225;
          }
          break;
        }

        case 'plank': {
          const plankH = 8;
          const localY = y % plankH;
          const plankRow = Math.floor(y / plankH);
          const seam = localY === 0 || (x === ((plankRow * 13) % size) && localY < plankH);
          const nail = (localY === 2 || localY === plankH - 2) && (x === ((plankRow * 13 + 2) % size));
          const grain = rowStreaks[y] * 0.6 + n * 0.4;
          if (seam) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 45;
            rough = 245;
          } else if (nail) {
            r = 65;
            g = 62;
            b = 60;
            height = 205;
            rough = 130;
          } else if (grain > 0.65) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 155 + n * 30;
            rough = 185;
          } else {
            const jitter = (n - 0.5) * 14;
            r += jitter;
            g += jitter;
            b += jitter;
            height = 130 + n * 25;
            rough = 195;
          }
          break;
        }

        case 'lacquer': {
          const fineGrain = (rowStreaks[y] - 0.5) * 10 + (n - 0.5) * 8;
          const edgeHighlight = y === 0 || y === size - 1;
          if (edgeHighlight) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 165;
            rough = 85;
          } else {
            r = base[0] + fineGrain;
            g = base[1] + fineGrain * 0.5;
            b = base[2] + fineGrain * 0.5;
            height = 132 + fineGrain;
            rough = 95 + n * 25;
          }
          break;
        }

        case 'brass': {
          const brush = (rowStreaks[y] - 0.5) * 26 + (n - 0.5) * 16;
          r = base[0] + brush;
          g = base[1] + brush * 0.9;
          b = base[2] + brush * 0.6;
          height = 128 + brush * 1.1;
          rough = 60 + n * 35;
          break;
        }

        case 'leaf': {
          const cluster = ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 0);
          if (n > 0.78 || (cluster && n > 0.55)) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 200 + n * 45;
            rough = 185;
          } else if (n < 0.24) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 65 + n * 35;
            rough = 240;
          } else {
            const jitter = (n - 0.5) * 22;
            r += jitter * 0.7;
            g += jitter;
            b += jitter * 0.7;
            height = 135 + n * 45;
            rough = 215;
          }
          break;
        }

        case 'pine': {
          const diag = (x + y * 2) % 4 === 0;
          if (diag && n > 0.4) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 195 + n * 45;
            rough = 195;
          } else if (n < 0.28) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 70 + n * 35;
            rough = 242;
          } else {
            const jitter = (n - 0.5) * 18;
            r += jitter * 0.6;
            g += jitter;
            b += jitter * 0.7;
            height = 135 + n * 40;
            rough = 220;
          }
          break;
        }

        case 'grass': {
          const tuft = (x % 4 === 1 && y % 4 === 2) || (x % 6 === 4 && y % 5 === 1);
          if (tuft || n > 0.76) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 190 + n * 50;
            rough = 200;
          } else if (n < 0.18) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 80 + n * 30;
            rough = 238;
          } else {
            const jitter = (n - 0.5) * 18;
            r += jitter * 0.8;
            g += jitter;
            b += jitter * 0.6;
            height = 130 + n * 35;
            rough = 220;
          }
          break;
        }

        case 'soil': {
          const pebble = n > 0.86;
          if (pebble) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 205;
            rough = 190;
          } else if (n < 0.22) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 75;
            rough = 248;
          } else {
            const jitter = (n - 0.5) * 20;
            r += jitter;
            g += jitter * 0.85;
            b += jitter * 0.7;
            height = 120 + n * 35;
            rough = 235;
          }
          break;
        }

        case 'stone':
        case 'mossStone': {
          const isMoss = opts.kind === 'mossStone' && (y > size * 0.6 || (n > 0.82 && x % 3 !== 0));
          const blockSeam = x === 0 || y === 0 || (y === Math.floor(size / 2) && x % 2 === 0);
          if (blockSeam) {
            r = acc[0] * 0.82;
            g = acc[1] * 0.82;
            b = acc[2] * 0.82;
            height = 60;
            rough = 245;
          } else if (isMoss) {
            r = 82 + (n - 0.5) * 22;
            g = 114 + (n - 0.5) * 26;
            b = 54 + (n - 0.5) * 18;
            height = 175 + n * 40;
            rough = 232;
          } else if (n > 0.84) {
            // 鉱物の結晶粒 (やや光沢あり)
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 178;
            rough = 135;
          } else if (n < 0.16) {
            // 微細な石の凹み
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 78;
            rough = 242;
          } else {
            const jitter = (n - 0.5) * 24;
            r += jitter;
            g += jitter;
            b += jitter;
            height = 128 + n * 36;
            rough = 212;
          }
          break;
        }

        case 'water': {
          const wave = Math.sin((x / size) * Math.PI * 4 + Math.cos((y / size) * Math.PI * 4));
          const sparkle = (x % 8 === 2 && y % 8 === 3) || (x % 11 === 7 && y % 9 === 5);
          if (sparkle || wave > 0.72) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 205;
            rough = 18;
          } else if (wave < -0.45) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 70;
            rough = 48;
          } else {
            const jitter = (n - 0.5) * 12;
            r += jitter * 0.6;
            g += jitter * 0.8;
            b += jitter;
            height = 130 + wave * 35;
            rough = 28;
          }
          break;
        }

        case 'lanternGlow': {
          const lattice = x === 0 || x === size - 1 || y === 0 || y === size - 1 || x === Math.floor(size / 2) || y === Math.floor(size / 2);
          if (lattice) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 215;
            rough = 210;
          } else {
            const glow = 1 - (Math.abs(x - size / 2) + Math.abs(y - size / 2)) / size;
            r = base[0] * (0.85 + glow * 0.2);
            g = base[1] * (0.78 + glow * 0.25);
            b = base[2] * (0.65 + glow * 0.35);
            height = 110 + n * 20;
            rough = 175;
          }
          break;
        }

        case 'sandRaked': {
          // 枯山水の砂紋（波・平行畝のドット凹凸）
          const waveOffset = Math.sin((x / size) * Math.PI * 2) * 1.6;
          const groove = Math.sin(((y + waveOffset) / size) * Math.PI * 8);
          const grain = (n - 0.5) * 18;
          if (groove > 0.35) {
            r = sec[0] + grain;
            g = sec[1] + grain;
            b = sec[2] + grain;
            height = 205 + n * 30;
            rough = 215;
          } else if (groove < -0.35) {
            r = acc[0] + grain;
            g = acc[1] + grain;
            b = acc[2] + grain;
            height = 68 + n * 25;
            rough = 245;
          } else {
            r = base[0] + grain;
            g = base[1] + grain;
            b = base[2] + grain;
            height = 135 + groove * 45 + n * 20;
            rough = 230;
          }
          break;
        }

        case 'thatchRoof': {
          // 東屋の檜皮葺・茅葺き屋根ドット
          const course = y % 6;
          const edgeShadow = course === 0;
          const bundle = colStreaks[x] * 0.6 + n * 0.4;
          if (edgeShadow) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 55;
            rough = 246;
          } else if (bundle > 0.62) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 175 + n * 35;
            rough = 220;
          } else {
            const jitter = (n - 0.5) * 16;
            r += jitter;
            g += jitter * 0.9;
            b += jitter * 0.8;
            height = 125 + n * 35;
            rough = 234;
          }
          break;
        }

        case 'bambooGreen':
        case 'bambooAged': {
          // 竹の縦繊維と節（横帯）
          const nodeBand = y === 7 || y === 23;
          const nodeHighlight = y === 6 || y === 22;
          const fiber = colStreaks[x];
          if (nodeBand) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 195;
            rough = 195;
          } else if (nodeHighlight) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 175;
            rough = 150;
          } else if (fiber > 0.68) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 142 + n * 20;
            rough = opts.kind === 'bambooGreen' ? 120 : 168;
          } else if (fiber < 0.22) {
            r = acc[0] * 0.9 + base[0] * 0.1;
            g = acc[1] * 0.9 + base[1] * 0.1;
            b = acc[2] * 0.9 + base[2] * 0.1;
            height = 105 + n * 20;
            rough = opts.kind === 'bambooGreen' ? 140 : 185;
          } else {
            const jitter = (n - 0.5) * 12;
            r += jitter;
            g += jitter;
            b += jitter;
            height = 128 + n * 18;
            rough = opts.kind === 'bambooGreen' ? 128 : 175;
          }
          break;
        }

        case 'bambooLeaf': {
          const diagBlade = (x + y) % 3 === 0 || (x - y + size) % 5 === 0;
          if (diagBlade && n > 0.32) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 198 + n * 42;
            rough = 188;
          } else if (n < 0.25) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 68 + n * 30;
            rough = 240;
          } else {
            const jitter = (n - 0.5) * 18;
            r += jitter * 0.7;
            g += jitter;
            b += jitter * 0.6;
            height = 132 + n * 35;
            rough = 212;
          }
          break;
        }

        case 'ropeBlack': {
          const twist = (x + y) % 4 === 0;
          if (twist) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 195;
            rough = 220;
          } else {
            const jitter = (n - 0.5) * 12;
            r = (n < 0.3 ? acc[0] : base[0]) + jitter;
            g = (n < 0.3 ? acc[1] : base[1]) + jitter;
            b = (n < 0.3 ? acc[2] : base[2]) + jitter;
            height = 110 + n * 35;
            rough = 242;
          }
          break;
        }

        case 'groundGrass': {
          // ニュートラル明度キャリブレーション済みの芝生ドット（色乗算で自在に発色）
          const tuft = (x % 4 === 1 && y % 4 === 2) || (x % 6 === 4 && y % 5 === 1) || (x % 7 === 2 && y % 3 === 0);
          if (tuft && n > 0.35) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 195 + n * 45;
            rough = 208;
          } else if (n < 0.2) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 75 + n * 30;
            rough = 242;
          } else {
            const jitter = (n - 0.5) * 18;
            r += jitter;
            g += jitter;
            b += jitter;
            height = 132 + n * 35;
            rough = 228;
          }
          break;
        }

        case 'groundMoss': {
          // 細かな塊状パッチを持つビロード状の苔パターン
          const patch = Math.sin((x / size) * Math.PI * 4) * Math.cos((y / size) * Math.PI * 4);
          if (patch > 0.25 && n > 0.3) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 205 + n * 40;
            rough = 235;
          } else if (patch < -0.3 || n < 0.18) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 65 + n * 30;
            rough = 250;
          } else {
            const jitter = (n - 0.5) * 16;
            r += jitter;
            g += jitter;
            b += jitter;
            height = 138 + n * 36;
            rough = 244;
          }
          break;
        }

        case 'groundSoil': {
          // 踏み固めた土と微細な小石粒
          const clod = ((Math.floor(x / 3) + Math.floor(y / 2)) % 3 === 0) && n > 0.55;
          const grit = n > 0.88;
          if (grit) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 215;
            rough = 205;
          } else if (clod || n < 0.2) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 72 + n * 28;
            rough = 248;
          } else {
            const jitter = (n - 0.5) * 20;
            r += jitter;
            g += jitter;
            b += jitter;
            height = 126 + n * 38;
            rough = 238;
          }
          break;
        }

        case 'groundGravel': {
          // 砕石・砂利（角ばった2〜3px単位の粒と隙間）
          const cellX = Math.floor(x / 3);
          const cellY = Math.floor(y / 3);
          const cellHash = ((cellX * 73 + cellY * 137) % 19) / 19;
          const border = x % 3 === 0 || y % 3 === 0;
          if (border && n < 0.65) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 55;
            rough = 246;
          } else if (cellHash > 0.55) {
            r = sec[0] - n * 10;
            g = sec[1] - n * 10;
            b = sec[2] - n * 10;
            height = 195 + cellHash * 45;
            rough = 175 + n * 35;
          } else {
            const jitter = (cellHash - 0.3) * 24 + (n - 0.5) * 12;
            r += jitter;
            g += jitter;
            b += jitter;
            height = 140 + cellHash * 45;
            rough = 200 + n * 30;
          }
          break;
        }

        case 'groundSand': {
          // 細かい砂粒と緩やかな掃き目
          const ripple = Math.sin(((y + Math.sin((x / size) * Math.PI * 2) * 1.2) / size) * Math.PI * 6);
          const grain = (n - 0.5) * 14;
          if (ripple > 0.32) {
            r = sec[0] + grain;
            g = sec[1] + grain;
            b = sec[2] + grain;
            height = 190 + n * 30;
            rough = 218;
          } else if (ripple < -0.35) {
            r = acc[0] + grain;
            g = acc[1] + grain;
            b = acc[2] + grain;
            height = 78 + n * 25;
            rough = 242;
          } else {
            r = base[0] + grain;
            g = base[1] + grain;
            b = base[2] + grain;
            height = 134 + ripple * 36 + n * 18;
            rough = 230;
          }
          break;
        }

        case 'groundStone': {
          // 目地付きのブロック石畳
          const rowH = 16;
          const row = Math.floor(y / rowH);
          const localY = y % rowH;
          const shiftedX = (x + (row % 2 === 1 ? 8 : 0)) % 16;
          const seam = localY === 0 || shiftedX === 0;
          if (seam) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 48;
            rough = 248;
          } else if (n > 0.85) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 185;
            rough = 155;
          } else {
            const tileShade = (((row * 17 + Math.floor((x + (row % 2 === 1 ? 8 : 0)) / 16) * 31) % 7) - 3) * 4;
            const jitter = tileShade + (n - 0.5) * 14;
            r += jitter;
            g += jitter;
            b += jitter;
            height = 148 + n * 26;
            rough = 192;
          }
          break;
        }

        case 'namako': {
          // 海鼠壁：45度斜め格子の黒瓦タイルと盛り上がった白漆喰のなまこ目地
          const period = 16;
          const u = ((x + y) % period + period) % period;
          const v = ((x - y) % period + period) % period;
          const distRidge = Math.min(
            Math.min(u, period - u),
            Math.min(v, period - v)
          );
          if (distRidge <= 1) {
            // 白漆喰の盛り上がり中心
            const jitter = (n - 0.5) * 8;
            r = sec[0] + jitter;
            g = sec[1] + jitter;
            b = sec[2] + jitter;
            height = 235 + n * 18;
            rough = 228;
          } else if (distRidge === 2) {
            // なまこ目地の縁影
            r = sec[0] * 0.84;
            g = sec[1] * 0.84;
            b = sec[2] * 0.84;
            height = 175;
            rough = 236;
          } else {
            // 平板のいぶし黒瓦タイル
            const tileJitter = (n - 0.5) * 14;
            r = (n > 0.84 ? acc[0] : base[0]) + tileJitter;
            g = (n > 0.84 ? acc[1] : base[1]) + tileJitter;
            b = (n > 0.84 ? acc[2] : base[2]) + tileJitter;
            height = 75 + n * 16;
            rough = 135 + n * 25;
          }
          break;
        }

        case 'kawaraRoof': {
          // いぶし瓦屋根（縦の丸瓦筋と横の重ね段）
          const rib = x % 8;
          const course = y % 8;
          if (rib === 0 || rib === 1) {
            // 丸瓦のハイライト筋
            const j = (n - 0.5) * 12;
            r = sec[0] + j;
            g = sec[1] + j;
            b = sec[2] + j;
            height = 212 + n * 24;
            rough = 128;
          } else if (course === 0 || rib === 7) {
            // 瓦の重なり影
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 68;
            rough = 195;
          } else {
            const j = (n - 0.5) * 14;
            r = base[0] + j;
            g = base[1] + j;
            b = base[2] + j;
            height = 132 + n * 22;
            rough = 152 + n * 20;
          }
          break;
        }

        case 'shikkui': {
          // 白漆喰の左官壁
          const trowel = (rowStreaks[y] - 0.5) * 8 + (n - 0.5) * 10;
          if (n < 0.14) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 110;
            rough = 242;
          } else {
            r = base[0] + trowel;
            g = base[1] + trowel;
            b = base[2] + trowel;
            height = 140 + trowel * 1.5;
            rough = 232;
          }
          break;
        }

        case 'shojiKoshi': {
          // 格子戸と和紙障子（木製格子枠＋明かり和紙）
          const frameEdge = x === 0 || x === size - 1 || y === 0 || y === size - 1;
          const mullion = x % 8 === 0 || y % 8 === 0;
          if (frameEdge || mullion) {
            const j = (n - 0.5) * 10;
            r = acc[0] + j;
            g = acc[1] + j;
            b = acc[2] + j;
            height = 215;
            rough = 215;
          } else {
            const paperJitter = (n - 0.5) * 10;
            r = (n > 0.7 ? sec[0] : base[0]) + paperJitter;
            g = (n > 0.7 ? sec[1] : base[1]) + paperJitter;
            b = (n > 0.7 ? sec[2] : base[2]) + paperJitter;
            height = 105 + n * 15;
            rough = 228;
          }
          break;
        }

        case 'strawHat': {
          // 菅笠の編み目（同心円・放射状編み込み）
          const weave = (x + (y % 2) * 2) % 4 === 0;
          const ring = y % 6 === 0;
          if (ring) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 75;
            rough = 244;
          } else if (weave) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 185 + n * 25;
            rough = 215;
          } else {
            const j = (n - 0.5) * 14;
            r = base[0] + j;
            g = base[1] + j;
            b = base[2] + j;
            height = 135 + n * 25;
            rough = 232;
          }
          break;
        }

        case 'edoCloth': {
          // 江戸着物・袴の織り目（縦横の細かな紬織り）
          const warp = x % 2 === 0;
          const weft = y % 2 === 0;
          if (warp && weft && n > 0.45) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 152;
            rough = 218;
          } else if (!warp && !weft && n < 0.35) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 102;
            rough = 236;
          } else {
            const j = (n - 0.5) * 10;
            r = base[0] + j;
            g = base[1] + j;
            b = base[2] + j;
            height = 128 + n * 18;
            rough = 228;
          }
          break;
        }

        case 'goldBrocade': {
          // 大名裃・お姫様帯用の金襴織物（控えめな江戸金文様）
          const motif = ((x + y) % 8 === 0) || ((x - y + size) % 8 === 0);
          if (motif) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 182;
            rough = 130;
          } else if (n < 0.22) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 105;
            rough = 210;
          } else {
            const j = (n - 0.5) * 12;
            r = base[0] + j;
            g = base[1] + j;
            b = base[2] + j;
            height = 138 + n * 20;
            rough = 175;
          }
          break;
        }

        case 'skinTone': {
          const j = (n - 0.5) * 8;
          r = base[0] + j;
          g = base[1] + j;
          b = base[2] + j;
          height = 130 + n * 10;
          rough = 210;
          break;
        }

        case 'hairBlack': {
          const strand = colStreaks[x];
          if (strand > 0.72) {
            r = sec[0];
            g = sec[1];
            b = sec[2];
            height = 155;
            rough = 148;
          } else if (strand < 0.25) {
            r = acc[0];
            g = acc[1];
            b = acc[2];
            height = 95;
            rough = 190;
          } else {
            const j = (n - 0.5) * 8;
            r = base[0] + j;
            g = base[1] + j;
            b = base[2] + j;
            height = 126;
            rough = 172;
          }
          break;
        }
      }

      cImg.data[idx] = clampByte(r);
      cImg.data[idx + 1] = clampByte(g);
      cImg.data[idx + 2] = clampByte(b);
      cImg.data[idx + 3] = 255;

      const hByte = clampByte(height);
      bImg.data[idx] = hByte;
      bImg.data[idx + 1] = hByte;
      bImg.data[idx + 2] = hByte;
      bImg.data[idx + 3] = 255;

      const rByte = clampByte(rough);
      rImg.data[idx] = rByte;
      rImg.data[idx + 1] = rByte;
      rImg.data[idx + 2] = rByte;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const repeat = opts.repeat ?? [1, 1];
  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), true, repeat),
    bumpMap: configureTexture(new THREE.CanvasTexture(bumpCanvas), false, repeat),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), false, repeat),
  };
}

export interface GardenMaterialLibrary {
  bark: THREE.MeshStandardMaterial;
  barkDark: THREE.MeshStandardMaterial;
  plank: THREE.MeshStandardMaterial;
  lacquer: THREE.MeshPhysicalMaterial;
  brass: THREE.MeshStandardMaterial;
  leafRound: THREE.MeshStandardMaterial;
  leafHighlight: THREE.MeshStandardMaterial;
  leafPine: THREE.MeshStandardMaterial;
  leafPineTip: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  grassGround: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  stoneLight: THREE.MeshStandardMaterial;
  stoneDark: THREE.MeshStandardMaterial;
  stoneMossy: THREE.MeshStandardMaterial;
  waterPond: THREE.MeshStandardMaterial;
  waterRiver: THREE.MeshStandardMaterial;
  waterPondTex: PixelTextureSet;
  waterRiverTex: PixelTextureSet;
  lanternGlowDay: THREE.MeshStandardMaterial;
  lanternGlowNight: THREE.MeshStandardMaterial;
  sandRaked: THREE.MeshStandardMaterial;
  thatchRoof: THREE.MeshStandardMaterial;
  bambooGreen: THREE.MeshStandardMaterial;
  bambooAged: THREE.MeshStandardMaterial;
  bambooLeaf: THREE.MeshStandardMaterial;
  ropeBlack: THREE.MeshStandardMaterial;
  namako: THREE.MeshStandardMaterial;
  kawaraRoof: THREE.MeshStandardMaterial;
  shikkui: THREE.MeshStandardMaterial;
  shojiDay: THREE.MeshStandardMaterial;
  shojiNight: THREE.MeshStandardMaterial;
  strawHat: THREE.MeshStandardMaterial;
  clothIndigo: THREE.MeshStandardMaterial;
  clothCrimson: THREE.MeshStandardMaterial;
  clothIvory: THREE.MeshStandardMaterial;
  clothGoldBrocade: THREE.MeshStandardMaterial;
  clothShinobi: THREE.MeshStandardMaterial;
  lacquerBlack: THREE.MeshPhysicalMaterial;
  ironDark: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  hairBlack: THREE.MeshStandardMaterial;
  horseCoat: THREE.MeshStandardMaterial;
  agedCedar: THREE.MeshStandardMaterial;
  willowLeaf: THREE.MeshStandardMaterial;
  redLanternDay: THREE.MeshStandardMaterial;
  redLanternNight: THREE.MeshStandardMaterial;
  glassFurin: THREE.MeshPhysicalMaterial;
  clothPurple: THREE.MeshStandardMaterial;
  clothAsagi: THREE.MeshStandardMaterial;
  hairGrey: THREE.MeshStandardMaterial;
  ricePlant: THREE.MeshStandardMaterial;
}

let cachedLibrary: GardenMaterialLibrary | null = null;

export function getGardenMaterials(): GardenMaterialLibrary {
  if (cachedLibrary) return cachedLibrary;

  const barkTex = createPixelTextureSet({
    seed: 101,
    kind: 'bark',
    baseHex: '#5c4033',
    secondaryHex: '#6e4e3d',
    accentHex: '#3d281e',
  });

  const barkDarkTex = createPixelTextureSet({
    seed: 102,
    kind: 'bark',
    baseHex: '#4a3025',
    secondaryHex: '#5b3c2e',
    accentHex: '#2f1d16',
  });

  const plankTex = createPixelTextureSet({
    seed: 103,
    kind: 'plank',
    baseHex: '#926239',
    secondaryHex: '#a87447',
    accentHex: '#4f321b',
  });

  const lacquerTex = createPixelTextureSet({
    seed: 104,
    kind: 'lacquer',
    baseHex: '#9e2a2b',
    secondaryHex: '#ba3b3c',
    accentHex: '#6b191a',
  });

  const brassTex = createPixelTextureSet({
    seed: 105,
    kind: 'brass',
    baseHex: '#d4af37',
    secondaryHex: '#edd277',
    accentHex: '#8d7019',
  });

  const leafRoundTex = createPixelTextureSet({
    seed: 201,
    kind: 'leaf',
    baseHex: '#2d7a4f',
    secondaryHex: '#3f9b65',
    accentHex: '#1c5234',
  });

  const leafHighlightTex = createPixelTextureSet({
    seed: 202,
    kind: 'leaf',
    baseHex: '#3c965f',
    secondaryHex: '#57b579',
    accentHex: '#286b42',
  });

  const leafPineTex = createPixelTextureSet({
    seed: 203,
    kind: 'pine',
    baseHex: '#1e5939',
    secondaryHex: '#2c754d',
    accentHex: '#123823',
  });

  const leafPineTipTex = createPixelTextureSet({
    seed: 204,
    kind: 'pine',
    baseHex: '#2a6f49',
    secondaryHex: '#3c8c5f',
    accentHex: '#1a4a30',
  });

  const grassTex = createPixelTextureSet({
    seed: 301,
    kind: 'grass',
    baseHex: '#56822f',
    secondaryHex: '#6e9e3e',
    accentHex: '#3d5e20',
  });

  const grassGroundTex = createPixelTextureSet({
    seed: 302,
    size: 32,
    kind: 'grass',
    baseHex: '#648524',
    secondaryHex: '#73982c',
    accentHex: '#4e6b1a',
    repeat: [21, 21],
  });

  const soilTex = createPixelTextureSet({
    seed: 303,
    kind: 'soil',
    baseHex: '#5e4b36',
    secondaryHex: '#756047',
    accentHex: '#3f3122',
  });

  const stoneTex = createPixelTextureSet({
    seed: 401,
    kind: 'stone',
    baseHex: '#787d82',
    secondaryHex: '#949aa0',
    accentHex: '#54585c',
  });

  const stoneLightTex = createPixelTextureSet({
    seed: 402,
    kind: 'stone',
    baseHex: '#92979c',
    secondaryHex: '#b0b5ba',
    accentHex: '#686d73',
  });

  const stoneDarkTex = createPixelTextureSet({
    seed: 403,
    kind: 'stone',
    baseHex: '#484c50',
    secondaryHex: '#5c6166',
    accentHex: '#2d3033',
  });

  const stoneMossyTex = createPixelTextureSet({
    seed: 404,
    kind: 'mossStone',
    baseHex: '#707579',
    secondaryHex: '#8b9196',
    accentHex: '#4c5154',
  });

  const waterPondTex = createPixelTextureSet({
    seed: 501,
    kind: 'water',
    baseHex: '#3675a6',
    secondaryHex: '#6cb3df',
    accentHex: '#204f75',
  });

  const waterRiverTex = createPixelTextureSet({
    seed: 502,
    kind: 'water',
    baseHex: '#2f72a3',
    secondaryHex: '#6ec0ed',
    accentHex: '#1b4a6e',
  });

  const lanternGlowTex = createPixelTextureSet({
    seed: 601,
    size: 16,
    kind: 'lanternGlow',
    baseHex: '#ffd97d',
    secondaryHex: '#fff3c4',
    accentHex: '#3a342a',
  });

  const redLanternTex = createPixelTextureSet({
    seed: 602,
    size: 16,
    kind: 'lanternGlow',
    baseHex: '#c9382a',
    secondaryHex: '#eb634c',
    accentHex: '#2e1613',
  });

  const sandRakedTex = createPixelTextureSet({
    seed: 701,
    kind: 'sandRaked',
    baseHex: '#d9d7ce',
    secondaryHex: '#ebe9e1',
    accentHex: '#aba89e',
  });

  const thatchRoofTex = createPixelTextureSet({
    seed: 702,
    kind: 'thatchRoof',
    baseHex: '#4f4035',
    secondaryHex: '#635143',
    accentHex: '#322720',
  });

  const bambooGreenTex = createPixelTextureSet({
    seed: 703,
    kind: 'bambooGreen',
    baseHex: '#5c8c3c',
    secondaryHex: '#77ab52',
    accentHex: '#375722',
  });

  const bambooAgedTex = createPixelTextureSet({
    seed: 704,
    kind: 'bambooAged',
    baseHex: '#9e8656',
    secondaryHex: '#baa16c',
    accentHex: '#665432',
  });

  const bambooLeafTex = createPixelTextureSet({
    seed: 705,
    kind: 'bambooLeaf',
    baseHex: '#477e38',
    secondaryHex: '#63a64e',
    accentHex: '#2b5221',
  });

  const ropeBlackTex = createPixelTextureSet({
    seed: 706,
    size: 16,
    kind: 'ropeBlack',
    baseHex: '#272523',
    secondaryHex: '#3b3835',
    accentHex: '#171514',
  });

  const namakoTex = createPixelTextureSet({
    seed: 707,
    size: 32,
    kind: 'namako',
    baseHex: '#26292f',
    secondaryHex: '#ece9e1',
    accentHex: '#383d46',
  });

  const kawaraRoofTex = createPixelTextureSet({
    seed: 708,
    size: 32,
    kind: 'kawaraRoof',
    baseHex: '#2f343c',
    secondaryHex: '#464d59',
    accentHex: '#1b1e23',
  });

  const shikkuiTex = createPixelTextureSet({
    seed: 709,
    size: 32,
    kind: 'shikkui',
    baseHex: '#e8e5dd',
    secondaryHex: '#f5f3ed',
    accentHex: '#d2cec4',
  });

  const shojiKoshiTex = createPixelTextureSet({
    seed: 710,
    size: 32,
    kind: 'shojiKoshi',
    baseHex: '#efe6cf',
    secondaryHex: '#faf4e4',
    accentHex: '#3f2b1e',
  });

  const strawHatTex = createPixelTextureSet({
    seed: 711,
    size: 32,
    kind: 'strawHat',
    baseHex: '#c6aa6b',
    secondaryHex: '#dcc386',
    accentHex: '#8d723c',
  });

  const clothIndigoTex = createPixelTextureSet({
    seed: 712,
    size: 16,
    kind: 'edoCloth',
    baseHex: '#283244',
    secondaryHex: '#37445b',
    accentHex: '#1a212e',
  });

  const clothCrimsonTex = createPixelTextureSet({
    seed: 713,
    size: 16,
    kind: 'edoCloth',
    baseHex: '#963131',
    secondaryHex: '#b24343',
    accentHex: '#661d1d',
  });

  const clothIvoryTex = createPixelTextureSet({
    seed: 714,
    size: 16,
    kind: 'edoCloth',
    baseHex: '#e5e0d4',
    secondaryHex: '#f2eee4',
    accentHex: '#c5bfb2',
  });

  const clothGoldTex = createPixelTextureSet({
    seed: 715,
    size: 16,
    kind: 'goldBrocade',
    baseHex: '#8c7238',
    secondaryHex: '#bfa158',
    accentHex: '#59461e',
  });

  const skinTex = createPixelTextureSet({
    seed: 716,
    size: 16,
    kind: 'skinTone',
    baseHex: '#dfbc9c',
    secondaryHex: '#eccab0',
    accentHex: '#c49d7d',
  });

  const hairBlackTex = createPixelTextureSet({
    seed: 717,
    size: 16,
    kind: 'hairBlack',
    baseHex: '#1b1c20',
    secondaryHex: '#2c2e35',
    accentHex: '#0e0f12',
  });

  const horseCoatTex = createPixelTextureSet({
    seed: 718,
    size: 16,
    kind: 'hairBlack',
    baseHex: '#6c3b23',
    secondaryHex: '#844b2f',
    accentHex: '#4b2715',
  });

  const clothShinobiTex = createPixelTextureSet({
    seed: 719,
    size: 16,
    kind: 'edoCloth',
    baseHex: '#1f2430',
    secondaryHex: '#2c3344',
    accentHex: '#12151d',
  });

  const lacquerBlackTex = createPixelTextureSet({
    seed: 720,
    size: 32,
    kind: 'lacquer',
    baseHex: '#1a1c21',
    secondaryHex: '#2d313a',
    accentHex: '#0d0e12',
  });

  const ironDarkTex = createPixelTextureSet({
    seed: 721,
    size: 16,
    kind: 'brass',
    baseHex: '#484f5c',
    secondaryHex: '#6a7486',
    accentHex: '#262a33',
  });

  const agedCedarTex = createPixelTextureSet({
    seed: 722,
    size: 32,
    kind: 'plank',
    baseHex: '#4e3c30',
    secondaryHex: '#614c3d',
    accentHex: '#2d211a',
  });

  const willowLeafTex = createPixelTextureSet({
    seed: 723,
    size: 32,
    kind: 'bambooLeaf',
    baseHex: '#599446',
    secondaryHex: '#7bb960',
    accentHex: '#38642b',
  });

  const clothPurpleTex = createPixelTextureSet({
    seed: 724,
    size: 16,
    kind: 'edoCloth',
    baseHex: '#4a3166',
    secondaryHex: '#634385',
    accentHex: '#2f1d42',
  });

  const clothAsagiTex = createPixelTextureSet({
    seed: 725,
    size: 16,
    kind: 'edoCloth',
    baseHex: '#4b7388',
    secondaryHex: '#6492aa',
    accentHex: '#314e5e',
  });

  const hairGreyTex = createPixelTextureSet({
    seed: 726,
    size: 16,
    kind: 'hairBlack',
    baseHex: '#969aa1',
    secondaryHex: '#b8bcc4',
    accentHex: '#666a70',
  });

  const ricePlantTex = createPixelTextureSet({
    seed: 727,
    size: 32,
    kind: 'bambooLeaf',
    baseHex: '#639434',
    secondaryHex: '#8ab84b',
    accentHex: '#3f6320',
  });

  cachedLibrary = {
    bark: new THREE.MeshStandardMaterial({
      map: barkTex.map,
      bumpMap: barkTex.bumpMap,
      bumpScale: 0.035,
      roughnessMap: barkTex.roughnessMap,
      roughness: 1.0,
      metalness: 0.02,
      vertexColors: true,
    }),
    barkDark: new THREE.MeshStandardMaterial({
      map: barkDarkTex.map,
      bumpMap: barkDarkTex.bumpMap,
      bumpScale: 0.035,
      roughnessMap: barkDarkTex.roughnessMap,
      roughness: 1.0,
      metalness: 0.02,
      vertexColors: true,
    }),
    plank: new THREE.MeshStandardMaterial({
      map: plankTex.map,
      bumpMap: plankTex.bumpMap,
      bumpScale: 0.025,
      roughnessMap: plankTex.roughnessMap,
      roughness: 0.9,
      metalness: 0.02,
      vertexColors: true,
    }),
    lacquer: new THREE.MeshPhysicalMaterial({
      map: lacquerTex.map,
      bumpMap: lacquerTex.bumpMap,
      bumpScale: 0.012,
      roughnessMap: lacquerTex.roughnessMap,
      roughness: 0.45,
      metalness: 0.05,
      clearcoat: 0.65,
      clearcoatRoughness: 0.25,
      vertexColors: true,
    }),
    brass: new THREE.MeshStandardMaterial({
      map: brassTex.map,
      bumpMap: brassTex.bumpMap,
      bumpScale: 0.015,
      roughnessMap: brassTex.roughnessMap,
      roughness: 0.35,
      metalness: 0.88,
      vertexColors: true,
    }),
    leafRound: new THREE.MeshStandardMaterial({
      map: leafRoundTex.map,
      bumpMap: leafRoundTex.bumpMap,
      bumpScale: 0.04,
      roughnessMap: leafRoundTex.roughnessMap,
      roughness: 0.95,
      metalness: 0.0,
      vertexColors: true,
    }),
    leafHighlight: new THREE.MeshStandardMaterial({
      map: leafHighlightTex.map,
      bumpMap: leafHighlightTex.bumpMap,
      bumpScale: 0.04,
      roughnessMap: leafHighlightTex.roughnessMap,
      roughness: 0.9,
      metalness: 0.0,
      vertexColors: true,
    }),
    leafPine: new THREE.MeshStandardMaterial({
      map: leafPineTex.map,
      bumpMap: leafPineTex.bumpMap,
      bumpScale: 0.04,
      roughnessMap: leafPineTex.roughnessMap,
      roughness: 0.95,
      metalness: 0.0,
      vertexColors: true,
    }),
    leafPineTip: new THREE.MeshStandardMaterial({
      map: leafPineTipTex.map,
      bumpMap: leafPineTipTex.bumpMap,
      bumpScale: 0.04,
      roughnessMap: leafPineTipTex.roughnessMap,
      roughness: 0.9,
      metalness: 0.0,
      vertexColors: true,
    }),
    grass: new THREE.MeshStandardMaterial({
      map: grassTex.map,
      bumpMap: grassTex.bumpMap,
      bumpScale: 0.035,
      roughnessMap: grassTex.roughnessMap,
      roughness: 0.95,
      metalness: 0.0,
      vertexColors: true,
    }),
    grassGround: new THREE.MeshStandardMaterial({
      map: grassGroundTex.map,
      bumpMap: grassGroundTex.bumpMap,
      bumpScale: 0.03,
      roughnessMap: grassGroundTex.roughnessMap,
      roughness: 0.95,
      metalness: 0.0,
    }),
    soil: new THREE.MeshStandardMaterial({
      map: soilTex.map,
      bumpMap: soilTex.bumpMap,
      bumpScale: 0.04,
      roughnessMap: soilTex.roughnessMap,
      roughness: 1.0,
      metalness: 0.0,
      vertexColors: true,
    }),
    stone: new THREE.MeshStandardMaterial({
      map: stoneTex.map,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.03,
      roughnessMap: stoneTex.roughnessMap,
      roughness: 0.92,
      metalness: 0.05,
      vertexColors: true,
    }),
    stoneLight: new THREE.MeshStandardMaterial({
      map: stoneLightTex.map,
      bumpMap: stoneLightTex.bumpMap,
      bumpScale: 0.03,
      roughnessMap: stoneLightTex.roughnessMap,
      roughness: 0.88,
      metalness: 0.06,
      vertexColors: true,
    }),
    stoneDark: new THREE.MeshStandardMaterial({
      map: stoneDarkTex.map,
      bumpMap: stoneDarkTex.bumpMap,
      bumpScale: 0.03,
      roughnessMap: stoneDarkTex.roughnessMap,
      roughness: 0.94,
      metalness: 0.05,
      vertexColors: true,
    }),
    stoneMossy: new THREE.MeshStandardMaterial({
      map: stoneMossyTex.map,
      bumpMap: stoneMossyTex.bumpMap,
      bumpScale: 0.035,
      roughnessMap: stoneMossyTex.roughnessMap,
      roughness: 0.95,
      metalness: 0.03,
      vertexColors: true,
    }),
    waterPond: new THREE.MeshStandardMaterial({
      map: waterPondTex.map,
      bumpMap: waterPondTex.bumpMap,
      bumpScale: 0.02,
      roughnessMap: waterPondTex.roughnessMap,
      roughness: 0.14,
      metalness: 0.45,
      envMapIntensity: 1.35,
      vertexColors: true,
    }),
    waterRiver: new THREE.MeshStandardMaterial({
      map: waterRiverTex.map,
      bumpMap: waterRiverTex.bumpMap,
      bumpScale: 0.022,
      roughnessMap: waterRiverTex.roughnessMap,
      roughness: 0.12,
      metalness: 0.48,
      envMapIntensity: 1.4,
      vertexColors: true,
    }),
    waterPondTex,
    waterRiverTex,
    lanternGlowDay: new THREE.MeshStandardMaterial({
      map: lanternGlowTex.map,
      bumpMap: lanternGlowTex.bumpMap,
      bumpScale: 0.015,
      emissiveMap: lanternGlowTex.map,
      emissive: new THREE.Color('#ffbe4d'),
      emissiveIntensity: 0.6,
      roughness: 0.7,
    }),
    lanternGlowNight: new THREE.MeshStandardMaterial({
      map: lanternGlowTex.map,
      bumpMap: lanternGlowTex.bumpMap,
      bumpScale: 0.015,
      emissiveMap: lanternGlowTex.map,
      emissive: new THREE.Color('#ffaa2b'),
      emissiveIntensity: 2.1,
      roughness: 0.6,
    }),
    sandRaked: new THREE.MeshStandardMaterial({
      map: sandRakedTex.map,
      bumpMap: sandRakedTex.bumpMap,
      bumpScale: 0.045,
      roughnessMap: sandRakedTex.roughnessMap,
      roughness: 0.96,
      metalness: 0.0,
      vertexColors: true,
    }),
    thatchRoof: new THREE.MeshStandardMaterial({
      map: thatchRoofTex.map,
      bumpMap: thatchRoofTex.bumpMap,
      bumpScale: 0.038,
      roughnessMap: thatchRoofTex.roughnessMap,
      roughness: 0.96,
      metalness: 0.02,
      vertexColors: true,
    }),
    bambooGreen: new THREE.MeshStandardMaterial({
      map: bambooGreenTex.map,
      bumpMap: bambooGreenTex.bumpMap,
      bumpScale: 0.022,
      roughnessMap: bambooGreenTex.roughnessMap,
      roughness: 0.62,
      metalness: 0.04,
      vertexColors: true,
    }),
    bambooAged: new THREE.MeshStandardMaterial({
      map: bambooAgedTex.map,
      bumpMap: bambooAgedTex.bumpMap,
      bumpScale: 0.026,
      roughnessMap: bambooAgedTex.roughnessMap,
      roughness: 0.82,
      metalness: 0.02,
      vertexColors: true,
    }),
    bambooLeaf: new THREE.MeshStandardMaterial({
      map: bambooLeafTex.map,
      bumpMap: bambooLeafTex.bumpMap,
      bumpScale: 0.038,
      roughnessMap: bambooLeafTex.roughnessMap,
      roughness: 0.92,
      metalness: 0.0,
      vertexColors: true,
    }),
    ropeBlack: new THREE.MeshStandardMaterial({
      map: ropeBlackTex.map,
      bumpMap: ropeBlackTex.bumpMap,
      bumpScale: 0.03,
      roughnessMap: ropeBlackTex.roughnessMap,
      roughness: 0.98,
      metalness: 0.0,
      vertexColors: true,
    }),
    namako: new THREE.MeshStandardMaterial({
      map: namakoTex.map,
      bumpMap: namakoTex.bumpMap,
      bumpScale: 0.048,
      roughnessMap: namakoTex.roughnessMap,
      roughness: 0.82,
      metalness: 0.06,
      vertexColors: true,
    }),
    kawaraRoof: new THREE.MeshStandardMaterial({
      map: kawaraRoofTex.map,
      bumpMap: kawaraRoofTex.bumpMap,
      bumpScale: 0.042,
      roughnessMap: kawaraRoofTex.roughnessMap,
      roughness: 0.68,
      metalness: 0.14,
      vertexColors: true,
    }),
    shikkui: new THREE.MeshStandardMaterial({
      map: shikkuiTex.map,
      bumpMap: shikkuiTex.bumpMap,
      bumpScale: 0.02,
      roughnessMap: shikkuiTex.roughnessMap,
      roughness: 0.94,
      metalness: 0.0,
      vertexColors: true,
    }),
    shojiDay: new THREE.MeshStandardMaterial({
      map: shojiKoshiTex.map,
      bumpMap: shojiKoshiTex.bumpMap,
      bumpScale: 0.028,
      roughnessMap: shojiKoshiTex.roughnessMap,
      roughness: 0.88,
      metalness: 0.0,
      vertexColors: true,
    }),
    shojiNight: new THREE.MeshStandardMaterial({
      map: shojiKoshiTex.map,
      bumpMap: shojiKoshiTex.bumpMap,
      bumpScale: 0.028,
      roughnessMap: shojiKoshiTex.roughnessMap,
      emissiveMap: shojiKoshiTex.map,
      emissive: new THREE.Color('#ffbe66'),
      emissiveIntensity: 0.72,
      roughness: 0.82,
      vertexColors: true,
    }),
    strawHat: new THREE.MeshStandardMaterial({
      map: strawHatTex.map,
      bumpMap: strawHatTex.bumpMap,
      bumpScale: 0.032,
      roughnessMap: strawHatTex.roughnessMap,
      roughness: 0.92,
      metalness: 0.0,
      vertexColors: true,
    }),
    clothIndigo: new THREE.MeshStandardMaterial({
      map: clothIndigoTex.map,
      bumpMap: clothIndigoTex.bumpMap,
      bumpScale: 0.018,
      roughnessMap: clothIndigoTex.roughnessMap,
      roughness: 0.9,
      metalness: 0.02,
      vertexColors: true,
    }),
    clothCrimson: new THREE.MeshStandardMaterial({
      map: clothCrimsonTex.map,
      bumpMap: clothCrimsonTex.bumpMap,
      bumpScale: 0.018,
      roughnessMap: clothCrimsonTex.roughnessMap,
      roughness: 0.86,
      metalness: 0.03,
      vertexColors: true,
    }),
    clothIvory: new THREE.MeshStandardMaterial({
      map: clothIvoryTex.map,
      bumpMap: clothIvoryTex.bumpMap,
      bumpScale: 0.015,
      roughnessMap: clothIvoryTex.roughnessMap,
      roughness: 0.9,
      metalness: 0.0,
      vertexColors: true,
    }),
    clothGoldBrocade: new THREE.MeshStandardMaterial({
      map: clothGoldTex.map,
      bumpMap: clothGoldTex.bumpMap,
      bumpScale: 0.022,
      roughnessMap: clothGoldTex.roughnessMap,
      roughness: 0.68,
      metalness: 0.25,
      vertexColors: true,
    }),
    clothShinobi: new THREE.MeshStandardMaterial({
      map: clothShinobiTex.map,
      bumpMap: clothShinobiTex.bumpMap,
      bumpScale: 0.02,
      roughnessMap: clothShinobiTex.roughnessMap,
      roughness: 0.88,
      metalness: 0.03,
      vertexColors: true,
    }),
    lacquerBlack: new THREE.MeshPhysicalMaterial({
      map: lacquerBlackTex.map,
      bumpMap: lacquerBlackTex.bumpMap,
      bumpScale: 0.012,
      roughnessMap: lacquerBlackTex.roughnessMap,
      roughness: 0.36,
      metalness: 0.06,
      clearcoat: 0.72,
      clearcoatRoughness: 0.2,
      vertexColors: true,
    }),
    ironDark: new THREE.MeshStandardMaterial({
      map: ironDarkTex.map,
      bumpMap: ironDarkTex.bumpMap,
      bumpScale: 0.018,
      roughnessMap: ironDarkTex.roughnessMap,
      roughness: 0.42,
      metalness: 0.78,
      vertexColors: true,
    }),
    skin: new THREE.MeshStandardMaterial({
      map: skinTex.map,
      bumpMap: skinTex.bumpMap,
      bumpScale: 0.01,
      roughnessMap: skinTex.roughnessMap,
      roughness: 0.84,
      metalness: 0.0,
      vertexColors: true,
    }),
    hairBlack: new THREE.MeshStandardMaterial({
      map: hairBlackTex.map,
      bumpMap: hairBlackTex.bumpMap,
      bumpScale: 0.02,
      roughnessMap: hairBlackTex.roughnessMap,
      roughness: 0.65,
      metalness: 0.05,
      vertexColors: true,
    }),
    horseCoat: new THREE.MeshStandardMaterial({
      map: horseCoatTex.map,
      bumpMap: horseCoatTex.bumpMap,
      bumpScale: 0.018,
      roughnessMap: horseCoatTex.roughnessMap,
      roughness: 0.72,
      metalness: 0.04,
      vertexColors: true,
    }),
    agedCedar: new THREE.MeshStandardMaterial({
      map: agedCedarTex.map,
      bumpMap: agedCedarTex.bumpMap,
      bumpScale: 0.028,
      roughnessMap: agedCedarTex.roughnessMap,
      roughness: 0.92,
      metalness: 0.02,
      vertexColors: true,
    }),
    willowLeaf: new THREE.MeshStandardMaterial({
      map: willowLeafTex.map,
      bumpMap: willowLeafTex.bumpMap,
      bumpScale: 0.036,
      roughnessMap: willowLeafTex.roughnessMap,
      roughness: 0.9,
      metalness: 0.0,
      vertexColors: true,
    }),
    redLanternDay: new THREE.MeshStandardMaterial({
      map: redLanternTex.map,
      bumpMap: redLanternTex.bumpMap,
      bumpScale: 0.015,
      roughnessMap: redLanternTex.roughnessMap,
      roughness: 0.72,
    }),
    redLanternNight: new THREE.MeshStandardMaterial({
      map: redLanternTex.map,
      bumpMap: redLanternTex.bumpMap,
      bumpScale: 0.015,
      emissiveMap: redLanternTex.map,
      emissive: new THREE.Color('#ff5a36'),
      emissiveIntensity: 1.9,
      roughness: 0.58,
    }),
    glassFurin: new THREE.MeshPhysicalMaterial({
      color: '#9ad8e6',
      roughness: 0.12,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.84,
      vertexColors: true,
    }),
    clothPurple: new THREE.MeshStandardMaterial({
      map: clothPurpleTex.map,
      bumpMap: clothPurpleTex.bumpMap,
      bumpScale: 0.018,
      roughnessMap: clothPurpleTex.roughnessMap,
      roughness: 0.86,
      metalness: 0.04,
      vertexColors: true,
    }),
    clothAsagi: new THREE.MeshStandardMaterial({
      map: clothAsagiTex.map,
      bumpMap: clothAsagiTex.bumpMap,
      bumpScale: 0.018,
      roughnessMap: clothAsagiTex.roughnessMap,
      roughness: 0.88,
      metalness: 0.02,
      vertexColors: true,
    }),
    hairGrey: new THREE.MeshStandardMaterial({
      map: hairGreyTex.map,
      bumpMap: hairGreyTex.bumpMap,
      bumpScale: 0.02,
      roughnessMap: hairGreyTex.roughnessMap,
      roughness: 0.7,
      metalness: 0.04,
      vertexColors: true,
    }),
    ricePlant: new THREE.MeshStandardMaterial({
      map: ricePlantTex.map,
      bumpMap: ricePlantTex.bumpMap,
      bumpScale: 0.036,
      roughnessMap: ricePlantTex.roughnessMap,
      roughness: 0.9,
      metalness: 0.0,
      vertexColors: true,
    }),
  };

  return cachedLibrary;
}

export interface GroundMaterialPair {
  baseMaterial: THREE.MeshStandardMaterial;
  tileMaterial: THREE.MeshStandardMaterial;
}

let cachedGroundMaterials: Record<GroundTextureKind, GroundMaterialPair> | null = null;

function createPairedGroundTextures(opts: Omit<PatternOptions, 'repeat'>): {
  baseTex: PixelTextureSet;
  tileTex: PixelTextureSet;
} {
  const tileTex = createPixelTextureSet({ ...opts, repeat: [1, 1] });
  // 70m×70mの地面で1m=1タイル(32px)となるよう70×70リピートを設定（キャンバス要素を共有）
  const baseMap = configureTexture(
    new THREE.CanvasTexture(tileTex.map.image as HTMLCanvasElement),
    true,
    [70, 70]
  );
  const baseBump = configureTexture(
    new THREE.CanvasTexture(tileTex.bumpMap.image as HTMLCanvasElement),
    false,
    [70, 70]
  );
  const baseRough = configureTexture(
    new THREE.CanvasTexture(tileTex.roughnessMap.image as HTMLCanvasElement),
    false,
    [70, 70]
  );

  return {
    tileTex,
    baseTex: {
      map: baseMap,
      bumpMap: baseBump,
      roughnessMap: baseRough,
    },
  };
}

function makeGroundPair(
  texOpts: Omit<PatternOptions, 'repeat'>,
  matOpts: { bumpScale: number; roughness: number; metalness?: number }
): GroundMaterialPair {
  const { baseTex, tileTex } = createPairedGroundTextures(texOpts);

  const baseMaterial = new THREE.MeshStandardMaterial({
    map: baseTex.map,
    bumpMap: baseTex.bumpMap,
    bumpScale: matOpts.bumpScale,
    roughnessMap: baseTex.roughnessMap,
    roughness: matOpts.roughness,
    metalness: matOpts.metalness ?? 0.0,
    color: '#ffffff',
  });

  const tileMaterial = new THREE.MeshStandardMaterial({
    map: tileTex.map,
    bumpMap: tileTex.bumpMap,
    bumpScale: matOpts.bumpScale,
    roughnessMap: tileTex.roughnessMap,
    roughness: matOpts.roughness,
    metalness: matOpts.metalness ?? 0.0,
    color: '#ffffff',
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  return { baseMaterial, tileMaterial };
}

export function getGroundMaterials(): Record<GroundTextureKind, GroundMaterialPair> {
  if (cachedGroundMaterials) return cachedGroundMaterials;

  cachedGroundMaterials = {
    grass: makeGroundPair(
      {
        seed: 901,
        size: 32,
        kind: 'groundGrass',
        baseHex: '#e3e3e3',
        secondaryHex: '#f8f8f8',
        accentHex: '#b2b2b2',
      },
      { bumpScale: 0.032, roughness: 0.94 }
    ),
    moss: makeGroundPair(
      {
        seed: 902,
        size: 32,
        kind: 'groundMoss',
        baseHex: '#dedede',
        secondaryHex: '#f5f5f5',
        accentHex: '#a4a4a4',
      },
      { bumpScale: 0.04, roughness: 0.97 }
    ),
    soil: makeGroundPair(
      {
        seed: 903,
        size: 32,
        kind: 'groundSoil',
        baseHex: '#e0e0e0',
        secondaryHex: '#f6f6f6',
        accentHex: '#a8a8a8',
      },
      { bumpScale: 0.044, roughness: 0.98 }
    ),
    gravel: makeGroundPair(
      {
        seed: 904,
        size: 32,
        kind: 'groundGravel',
        baseHex: '#e2e2e2',
        secondaryHex: '#fafafa',
        accentHex: '#9c9c9c',
      },
      { bumpScale: 0.052, roughness: 0.9, metalness: 0.04 }
    ),
    sand: makeGroundPair(
      {
        seed: 905,
        size: 32,
        kind: 'groundSand',
        baseHex: '#eaeaea',
        secondaryHex: '#fcfcfc',
        accentHex: '#bcbcbc',
      },
      { bumpScale: 0.036, roughness: 0.95 }
    ),
    stone: makeGroundPair(
      {
        seed: 906,
        size: 32,
        kind: 'groundStone',
        baseHex: '#e4e4e4',
        secondaryHex: '#f7f7f7',
        accentHex: '#969696',
      },
      { bumpScale: 0.048, roughness: 0.85, metalness: 0.05 }
    ),
  };

  return cachedGroundMaterials;
}
