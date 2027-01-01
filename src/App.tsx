import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useReducer, useCallback } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Sky, ContactShadows, Clouds, Cloud, Stars } from '@react-three/drei';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  TreePine, TreeDeciduous, Hexagon, Circle, Smile, Waves, Mountain,
  Trash2, Layers, Lamp, Copy, Camera, PanelLeft, PanelRight, Box,
  Sun, Sunset, Moon, Download, Upload, Undo2, Redo2, MousePointer2,
  Map as MapIcon, Eye, Magnet, Grid3x3, Home, Droplets, Columns3,
  Sprout, ChevronDown, ChevronLeft, ChevronRight, Paintbrush, Eraser, RotateCcw,
  LayoutGrid, Landmark, Repeat, Building2, User, Swords, Crown, Flower2,
  AppWindow, X, Minus, Plus, GripHorizontal, Shield,
  Lock, Unlock, Scan, ArrowUpDown,
  Play, Pause, Rewind, FastForward, RotateCw, Video, Route, Compass, Maximize2, Minimize2, Navigation, Crosshair, Square,
  Music, Volume2, VolumeX, FileAudio, FilePlus2, Save, AlertTriangle, EyeOff, Archive, Flame, AlignJustify,
  History, Pin, LocateFixed, BookmarkCheck, BookmarkPlus, Pencil, Check, ArrowUp, ArrowDown, CopyPlus,
  Folder, FolderCheck, ExternalLink,
  Bell, DoorOpen, ShieldAlert, Warehouse, Ship, Sailboat, Anchor, Trees, Columns2, Disc,
  Store, Utensils, Tent, LampCeiling, Soup, Package, ShoppingCart, Wind,
  Stethoscope, ShoppingBag, Footprints, Users, Hammer, Coins, Gavel, Wheat,
  StretchHorizontal, StretchVertical,
  Coffee, Sparkles, Scissors, Umbrella, Flower, HeartHandshake
} from 'lucide-react';
import {
  loadPatternsFromIndexedDb,
  savePatternsToIndexedDb,
  loadDefaultPresetFromIndexedDb,
  saveDefaultPresetToIndexedDb,
  getShowSaveFilePicker,
  getShowDirectoryPicker,
  ensureDirReadWritePermission,
  loadExportFileHandleFromIndexedDb,
  saveExportFileHandleToIndexedDb,
  loadExportDirHandleFromIndexedDb,
  saveExportDirHandleToIndexedDb,
  clearExportDirHandleFromIndexedDb,
  safeLocalStorageGet,
  safeLocalStorageSet,
  safeLocalStorageRemove,
} from './patternStorage';
import {
  getGardenMaterials,
  getGroundMaterials,
  GROUND_TEXTURE_LABELS,
  GroundTextureKind,
} from './gardenTextures';
import {
  getGardenGeometries,
  getNamakoWallGeometries,
  getBukeYashikiGeometries,
  getSuiroGeometries,
  WallEndStyle,
  SuiroJunctionInfo,
  SuiroWaterQuad,
} from './gardenModels';
import { JapaneseGardenBgmEngine, playTempleBellChime } from './japaneseBgm';
import { BUILTIN_DEFAULT_GARDEN_DATA } from './defaultGarden';
import {
  usePwaStatus,
  PwaInstallButton,
  PwaOfflineBadge,
  PwaIosInstallModal,
} from './pwaSupport';
import {
  AppLang,
  loadInitialLang,
  LANG_STORAGE_KEY,
  UI_TEXT,
  ITEM_NAMES_I18N,
  VIEW_LABELS_I18N,
  SHOWCASE_CAMERA_LABELS_I18N,
  FOLLOW_ANGLE_LABELS_I18N,
  GROUND_TEXTURE_LABELS_I18N,
  GROUND_COLOR_SWATCHES_I18N,
  BACKDROP_PRESETS_I18N,
  BuiltinBgmTrack,
} from './i18n';

// === 型定義 ===
type ObjType =
  | 'tree'
  | 'coneTree'
  | 'hill'
  | 'stone'
  | 'faceStone'
  | 'pond'
  | 'river'
  | 'lantern'
  | 'bridge'
  | 'karesansui'
  | 'azumaya'
  | 'shishiodoshi'
  | 'bambooFence'
  | 'bambooGrove'
  | 'ishidatami'
  | 'namakoWall'
  | 'bukeYashiki'
  | 'hinomiYagura'
  | 'samuraiHat'
  | 'samuraiChonmage'
  | 'daimyo'
  | 'princess'
  | 'ninja'
  | 'horse'
  | 'kago'
  | 'hashigo'
  | 'hansho'
  | 'kidoGate'
  | 'banya'
  | 'nagaya'
  | 'idobata'
  | 'suiro'
  | 'yanagi'
  | 'yakatabune'
  | 'watashibune'
  | 'chokibune'
  | 'shoka'
  | 'daihachiguruma'
  | 'ojizo'
  | 'goyoChochin'
  | 'sobaYatai'
  | 'katsugiYatai'
  | 'furin'
  | 'izakaya'
  | 'doshin'
  | 'okappiki'
  | 'kidoban'
  | 'yomawari'
  | 'ronin'
  | 'machiisha'
  | 'gyoshonin'
  | 'hikyaku'
  | 'hayakago'
  | 'shokunin'
  | 'akutokuShonin'
  | 'akudaikan'
  | 'komedawara'
  | 'sendo'
  | 'rojinMale'
  | 'rojinFemale'
  | 'mizuchayaGirl'
  | 'geisha'
  | 'oiran'
  | 'ojochu'
  | 'onnakamiyui'
  | 'ojosama'
  | 'tenshukaku'
  | 'tonosama'
  | 'nagakamishimo'
  | 'roju'
  | 'bugyosho'
  | 'obugyosama'
  | 'kunoichi'
  | 'tera'
  | 'boseki'
  | 'haka'
  | 'tanbo'
  | 'hatago'
  | 'mago'
  | 'komatsunagi'
  | 'umatsunagiIshi'
  | 'sanmon'
  | 'shoro'
  | 'bousan'
  | 'kashi'
  | 'watashiba'
  | 'funayado';

const SITE_TILE_MIN = -34;
const SITE_TILE_MAX = 33;
const SITE_GRID_SIZE = 68;
const SITE_PLANE_SIZE = 70;
const SITE_HALF_BOUND = 33.5;
const SITE_OBSTACLE_BOUND = 33.0;

type ViewMode = 'top' | '3d' | 'street';
type StudioMode = 'edit' | 'showcase';
type ShowcaseCameraMode = 'fixed' | 'orbitDrone' | 'lowDrone' | 'lowDroneWide' | 'followActor';
type FollowAngle = 'back' | 'sideLeft' | 'sideRight' | 'front';
type BgmSource = 'builtin' | 'custom';
const RAW_BASE_URL = import.meta.env.BASE_URL || '/';
const ASSET_BASE_URL = RAW_BASE_URL.endsWith('/') ? RAW_BASE_URL : `${RAW_BASE_URL}/`;
const BUILTIN_BGM_TRACKS: { id: BuiltinBgmTrack; url: string | null }[] = [
  { id: 'koto', url: null },
  { id: 'springTide', url: `${ASSET_BASE_URL}assets/aistudio/BREATH_OF_THE_SPRING_TIDE_21126e06.mp3` },
  { id: 'rainEdo', url: `${ASSET_BASE_URL}assets/aistudio/RAIN_ON_THE_EDO_STREET_0ec9fdfa.mp3` },
  { id: 'eveningRests', url: `${ASSET_BASE_URL}assets/aistudio/WHERE_THE_EVENING_RESTS_718abf0e.mp3` },
  { id: 'cherryWood', url: `${ASSET_BASE_URL}assets/aistudio/BENEATH_THE_CHERRY_WOOD_33b6285f.mp3` },
];
const formatAudioTime = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};
type MotionKind = 'none' | 'patrol' | 'route';
type RouteLoopMode = 'pingpong' | 'loop';

interface ObjectMotionConfig {
  kind: MotionKind;
  speed: number;
  zoneHalfW: number;
  zoneHalfD: number;
  waypoints: [number, number][];
  routeMode: RouteLoopMode;
}

interface DroneConfig {
  orbitHeight: number;
  orbitRadius: number;
  orbitSpeed: number;
  lowHeight: number;
  lowSpeed: number;
  lowRangeX: number;
  lowRangeZ: number;
  lowWideHeight: number;
  lowWideSpeed: number;
  lowWideRangeX: number;
  lowWideRangeZ: number;
  followActorId: string | null;
  followDistance: number;
  followHeight: number;
  followAngle: FollowAngle;
}

const DEFAULT_DRONE_CONFIG: DroneConfig = {
  orbitHeight: 5.8,
  orbitRadius: 14.5,
  orbitSpeed: 0.65,
  lowHeight: 2.1,
  lowSpeed: 0.6,
  lowRangeX: 11.2,
  lowRangeZ: 10.6,
  lowWideHeight: 2.8,
  lowWideSpeed: 0.7,
  lowWideRangeX: 27.5,
  lowWideRangeZ: 27.5,
  followActorId: null,
  followDistance: 4.8,
  followHeight: 2.2,
  followAngle: 'back',
};

const FOLLOW_ANGLE_LABELS: Record<FollowAngle, string> = {
  back: '後ろ',
  sideLeft: '左横',
  sideRight: '右横',
  front: '正面',
};

const SHOWCASE_CAMERA_LABELS: Record<ShowcaseCameraMode, string> = {
  fixed: '固定・自由操作',
  orbitDrone: '中心周回ドローン',
  lowDrone: '地上目線ツアー',
  lowDroneWide: '広域地上ツアー',
  followActor: 'キャラ追従カメラ',
};

const ITEM_NAMES: Record<ObjType, string> = {
  tree: '丸い木',
  coneTree: 'とんがり木',
  hill: '丘（山）',
  stone: '石',
  faceStone: '石頭',
  pond: '池',
  river: '川',
  lantern: '石灯籠',
  bridge: '太鼓橋',
  karesansui: '枯山水',
  azumaya: '東屋',
  shishiodoshi: '鹿威し',
  bambooFence: '竹垣',
  bambooGrove: '竹藪',
  ishidatami: '石畳',
  namakoWall: '海鼠壁',
  bukeYashiki: '武家屋敷',
  hinomiYagura: '火の見櫓',
  samuraiHat: '菅笠武士',
  samuraiChonmage: '丁髷武士',
  daimyo: '大名',
  princess: 'お姫様',
  ninja: '忍者',
  horse: '馬',
  kago: '駕籠',
  hashigo: '梯子',
  hansho: '半鐘',
  kidoGate: '木戸',
  banya: '番屋',
  nagaya: '長屋',
  idobata: '井戸端',
  suiro: '水路',
  yanagi: '柳の木',
  yakatabune: '屋形船',
  watashibune: '渡し船',
  chokibune: '猪牙舟',
  shoka: '商家（暖簾）',
  daihachiguruma: '大八車',
  ojizo: 'お地蔵様・小祠',
  goyoChochin: '御用・高張提灯',
  sobaYatai: '蕎麦屋台',
  katsugiYatai: '担ぎ屋台',
  furin: '風鈴',
  izakaya: '居酒屋・茶屋',
  doshin: '同心',
  okappiki: '岡っ引き',
  kidoban: '木戸番',
  yomawari: '夜回り',
  ronin: '浪人',
  machiisha: '町医者',
  gyoshonin: '行商人・物売り',
  hikyaku: '飛脚（早飛脚）',
  hayakago: '早駕籠と駕籠かき',
  shokunin: '職人',
  akutokuShonin: '悪徳商人',
  akudaikan: '悪代官',
  komedawara: '米俵',
  sendo: '船頭（船漕ぎ）',
  rojinMale: '老人（男）',
  rojinFemale: '老人（女）',
  mizuchayaGirl: '水茶屋の看板娘',
  geisha: '芸者',
  oiran: '花魁・遊女',
  ojochu: 'お女中・腰元',
  onnakamiyui: '女髪結い',
  ojosama: 'お姫様Ⅱ・お嬢様',
  tenshukaku: '城・天守閣',
  tonosama: '殿様',
  nagakamishimo: '長裃の大名',
  roju: '老中・若年寄',
  bugyosho: '奉行所',
  obugyosama: '旗本（お奉行様）',
  kunoichi: 'くノ一（女忍者）',
  tera: '寺（本堂）',
  boseki: '墓石',
  haka: '墓（墓所）',
  tanbo: '田んぼ',
  hatago: '旅籠（はたご）',
  mago: '馬子（駄馬引き）',
  komatsunagi: '駒つなぎ柵',
  umatsunagiIshi: '馬つなぎ石',
  sanmon: '寺の山門',
  shoro: '寺の鐘（鐘楼）',
  bousan: '坊さん（僧侶）',
  kashi: '河岸（かし）',
  watashiba: '渡し場（わたしば）',
  funayado: '船宿（ふなやど）',
};

const VIEW_LABELS: Record<ViewMode, string> = {
  top: '真上マップ',
  '3d': '3D立体',
  street: '地上目線',
};

interface GardenObject {
  id: string;
  type: ObjType;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  heightScale?: number;
  length?: number;
  locked?: boolean;
  motion?: ObjectMotionConfig;
}

const ACTOR_TYPES = new Set<ObjType>([
  'samuraiHat',
  'samuraiChonmage',
  'daimyo',
  'princess',
  'ninja',
  'horse',
  'doshin',
  'okappiki',
  'kidoban',
  'yomawari',
  'ronin',
  'machiisha',
  'gyoshonin',
  'hikyaku',
  'hayakago',
  'shokunin',
  'akutokuShonin',
  'akudaikan',
  'sendo',
  'rojinMale',
  'rojinFemale',
  'mizuchayaGirl',
  'geisha',
  'oiran',
  'ojochu',
  'onnakamiyui',
  'ojosama',
  'tonosama',
  'nagakamishimo',
  'roju',
  'obugyosama',
  'kunoichi',
  'mago',
  'bousan',
]);

const SUPPORT_SURFACE_TYPES = new Set<ObjType>([
  'hill',
  'stone',
  'faceStone',
  'pond',
  'river',
  'suiro',
  'bridge',
  'karesansui',
  'azumaya',
  'ishidatami',
  'namakoWall',
  'bukeYashiki',
  'hinomiYagura',
  'kidoGate',
  'banya',
  'nagaya',
  'idobata',
  'yakatabune',
  'watashibune',
  'chokibune',
  'shoka',
  'izakaya',
  'tenshukaku',
  'bugyosho',
  'tera',
  'tanbo',
  'hatago',
  'sanmon',
  'shoro',
  'kashi',
  'watashiba',
  'funayado',
]);

const AUTO_CLIMB_TYPES = new Set<ObjType>([
  'samuraiHat',
  'samuraiChonmage',
  'daimyo',
  'princess',
  'ninja',
  'horse',
  'kago',
  'hashigo',
  'hansho',
  'idobata',
  'lantern',
  'stone',
  'faceStone',
  'shishiodoshi',
  'tree',
  'coneTree',
  'yanagi',
  'bambooGrove',
  'yakatabune',
  'watashibune',
  'chokibune',
  'ojizo',
  'goyoChochin',
  'furin',
  'katsugiYatai',
  'doshin',
  'okappiki',
  'kidoban',
  'yomawari',
  'ronin',
  'machiisha',
  'gyoshonin',
  'hikyaku',
  'hayakago',
  'shokunin',
  'akutokuShonin',
  'akudaikan',
  'komedawara',
  'sendo',
  'rojinMale',
  'rojinFemale',
  'mizuchayaGirl',
  'geisha',
  'oiran',
  'ojochu',
  'onnakamiyui',
  'ojosama',
  'tonosama',
  'nagakamishimo',
  'roju',
  'obugyosama',
  'kunoichi',
  'mago',
  'boseki',
  'haka',
  'komatsunagi',
  'umatsunagiIshi',
  'shoro',
  'bousan',
]);

const ROOF_CLIMB_TYPES = new Set<ObjType>(['ninja', 'kunoichi']);

const EMPTY_ID_SET = new Set<string>();
const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();

function getDefaultMotionForType(type: ObjType, kind: MotionKind = 'none'): ObjectMotionConfig {
  const isHorse = type === 'horse';
  const defaultSpeed = isHorse
    ? 2.4
    : type === 'hikyaku'
      ? 1.85
      : type === 'hayakago'
        ? 1.6
        : type === 'kunoichi'
          ? 1.5
          : type === 'mago'
            ? 1.25
            : type === 'rojinMale' ||
                type === 'rojinFemale' ||
                type === 'oiran' ||
                type === 'tonosama' ||
                type === 'nagakamishimo' ||
                type === 'roju' ||
                type === 'bousan'
              ? 0.85
              : 1.15;
  return {
    kind,
    speed: defaultSpeed,
    zoneHalfW: isHorse ? 5.5 : type === 'mago' ? 4.5 : 3.5,
    zoneHalfD: isHorse ? 5.5 : type === 'mago' ? 4.5 : 3.5,
    waypoints: [],
    routeMode: 'pingpong',
  };
}

function sanitizeObjectMotion(raw: unknown, type: ObjType): ObjectMotionConfig | undefined {
  if (!ACTOR_TYPES.has(type) || !raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const kind: MotionKind =
    obj.kind === 'patrol' || obj.kind === 'route' || obj.kind === 'none' ? obj.kind : 'none';
  const fallbackSpeed =
    type === 'horse'
      ? 2.4
      : type === 'hikyaku'
        ? 1.85
        : type === 'hayakago'
          ? 1.6
          : type === 'kunoichi'
            ? 1.5
            : type === 'mago'
              ? 1.25
              : type === 'rojinMale' ||
                  type === 'rojinFemale' ||
                  type === 'oiran' ||
                  type === 'tonosama' ||
                  type === 'nagakamishimo' ||
                  type === 'roju' ||
                  type === 'bousan'
                ? 0.85
                : 1.15;
  const speed =
    typeof obj.speed === 'number' && Number.isFinite(obj.speed)
      ? Math.max(0.3, Math.min(4.5, obj.speed))
      : fallbackSpeed;
  const zoneHalfW =
    typeof obj.zoneHalfW === 'number' && Number.isFinite(obj.zoneHalfW)
      ? Math.max(1.0, Math.min(30.0, obj.zoneHalfW))
      : type === 'horse'
        ? 5.5
        : type === 'mago'
          ? 4.5
          : 3.5;
  const zoneHalfD =
    typeof obj.zoneHalfD === 'number' && Number.isFinite(obj.zoneHalfD)
      ? Math.max(1.0, Math.min(30.0, obj.zoneHalfD))
      : type === 'horse'
        ? 5.5
        : type === 'mago'
          ? 4.5
          : 3.5;
  const routeMode: RouteLoopMode = obj.routeMode === 'loop' ? 'loop' : 'pingpong';
  const waypoints: [number, number][] = Array.isArray(obj.waypoints)
    ? obj.waypoints
        .filter(
          (wp): wp is [number, number] =>
            Array.isArray(wp) &&
            wp.length === 2 &&
            typeof wp[0] === 'number' &&
            Number.isFinite(wp[0]) &&
            typeof wp[1] === 'number' &&
            Number.isFinite(wp[1])
        )
        .slice(0, 24)
        .map(([wx, wz]) => [
          Math.max(-SITE_OBSTACLE_BOUND, Math.min(SITE_OBSTACLE_BOUND, wx)),
          Math.max(-SITE_OBSTACLE_BOUND, Math.min(SITE_OBSTACLE_BOUND, wz)),
        ])
    : [];

  return { kind, speed, zoneHalfW, zoneHalfD, waypoints, routeMode };
}

function getObstacleRadius(type: ObjType, scale: number): number {
  switch (type) {
    case 'bukeYashiki':
      return 3.1 * scale;
    case 'hinomiYagura':
      return 1.15 * scale;
    case 'azumaya':
      return 2.0 * scale;
    case 'karesansui':
      return 2.3 * scale;
    case 'pond':
      return 1.9 * scale;
    case 'stone':
    case 'faceStone':
      return 0.9 * scale;
    case 'lantern':
    case 'shishiodoshi':
      return 0.7 * scale;
    case 'tree':
    case 'coneTree':
    case 'yanagi':
    case 'bambooGrove':
      return 0.85 * scale;
    case 'bambooFence':
      return 1.3 * scale;
    case 'kago':
      return 0.95 * scale;
    case 'hashigo':
      return 0.45 * scale;
    case 'hansho':
      return 0.62 * scale;
    case 'idobata':
      return 1.08 * scale;
    case 'yakatabune':
      return 1.8 * scale;
    case 'watashibune':
    case 'chokibune':
      return 1.35 * scale;
    case 'daihachiguruma':
      return 1.15 * scale;
    case 'ojizo':
      return 0.72 * scale;
    case 'goyoChochin':
      return 0.42 * scale;
    case 'sobaYatai':
      return 1.05 * scale;
    case 'katsugiYatai':
      return 0.95 * scale;
    case 'furin':
      return 0.36 * scale;
    case 'komedawara':
      return 0.72 * scale;
    case 'boseki':
      return 0.62 * scale;
    case 'umatsunagiIshi':
      return 0.52 * scale;
    default:
      return 0;
  }
}

function isPointClearOfObstacles(x: number, z: number, objects: GardenObject[], selfId: string): boolean {
  if (Math.abs(x) > SITE_OBSTACLE_BOUND || Math.abs(z) > SITE_OBSTACLE_BOUND) return false;
  for (const o of objects) {
    if (o.id === selfId) continue;
    const s = o.scale || 1.0;
    if (o.type === 'namakoWall') {
      const len = Math.max(2.0, Math.min(24.0, o.length ?? 2.4)) * s;
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const along = Math.abs(dx * ux + dz * uz);
      const perp = Math.abs(dx * vx + dz * vz);
      if (along < len * 0.5 + 0.55 && perp < 0.85 * s + 0.5) {
        return false;
      }
      continue;
    }
    if (o.type === 'bukeYashiki') {
      const len = Math.max(5.6, Math.min(24.0, o.length ?? 5.6)) * s;
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const along = Math.abs(dx * ux + dz * uz);
      const perp = Math.abs(dx * vx + dz * vz);
      if (along < len * 0.5 + 0.55 && perp < 2.35 * s + 0.5) {
        return false;
      }
      continue;
    }
    if (o.type === 'nagaya') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const along = Math.abs(dx * ux + dz * uz);
      const perp = Math.abs(dx * vx + dz * vz);
      if (along < 2.85 * s + 0.45 && perp < 1.35 * s + 0.45) {
        return false;
      }
      continue;
    }
    if (o.type === 'banya') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const along = Math.abs(dx * ux + dz * uz);
      const perp = Math.abs(dx * vx + dz * vz);
      if (along < 1.55 * s + 0.45 && perp < 1.25 * s + 0.45) {
        return false;
      }
      continue;
    }
    if (o.type === 'shoka') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const along = Math.abs(dx * ux + dz * uz);
      const perp = Math.abs(dx * vx + dz * vz);
      if (along < 1.85 * s + 0.45 && perp < 1.4 * s + 0.45) {
        return false;
      }
      continue;
    }
    if (o.type === 'izakaya') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const along = Math.abs(dx * ux + dz * uz);
      const perp = Math.abs(dx * vx + dz * vz);
      if (along < 2.05 * s + 0.45 && perp < 1.5 * s + 0.45) {
        return false;
      }
      continue;
    }
    if (o.type === 'tenshukaku') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const along = Math.abs(dx * ux + dz * uz);
      const perp = Math.abs(dx * vx + dz * vz);
      if (along < 2.95 * s + 0.5 && perp < 2.75 * s + 0.5) {
        return false;
      }
      continue;
    }
    if (o.type === 'bugyosho') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const localX = dx * ux + dz * uz;
      const localZ = dx * vx + dz * vz;
      if (Math.abs(localX) < 3.05 * s + 0.45 && localZ > -2.55 * s - 0.45 && localZ < 0.45 * s + 0.45) {
        return false;
      }
      if (Math.abs(localX) >= 0.65 * s && Math.abs(localX) < 3.0 * s + 0.35 && localZ >= 0.45 * s && localZ < 2.68 * s + 0.35) {
        return false;
      }
      continue;
    }
    if (o.type === 'tera') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const localX = dx * ux + dz * uz;
      const localZ = dx * vx + dz * vz;
      // 高台石垣本体（正面石段口を除く）
      if (Math.abs(localX) < 3.4 * s + 0.45 && localZ > -3.45 * s - 0.45 && localZ < 2.45 * s + 0.45) {
        return false;
      }
      // 階段左右の石袖壁（中央階段は登攀可能として開放）
      if (Math.abs(localX) >= 0.96 * s && Math.abs(localX) < 1.38 * s + 0.35 && localZ >= 2.45 * s && localZ < 4.35 * s + 0.35) {
        return false;
      }
      continue;
    }
    if (o.type === 'sanmon') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const localX = dx * ux + dz * uz;
      const localZ = dx * vx + dz * vz;
      // 中央参道（Math.abs(localX) < 0.72*s）は通り抜け可能とし、左右の門柱・仁王間基壇のみ障害物とする
      if (Math.abs(localX) >= 0.72 * s && Math.abs(localX) < 2.75 * s + 0.4 && Math.abs(localZ) < 1.25 * s + 0.4) {
        return false;
      }
      continue;
    }
    if (o.type === 'shoro') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const along = Math.abs(dx * ux + dz * uz);
      const perp = Math.abs(dx * vx + dz * vz);
      if (along < 1.3 * s + 0.4 && perp < 1.3 * s + 0.4) {
        return false;
      }
      continue;
    }
    if (o.type === 'hatago') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const along = Math.abs(dx * ux + dz * uz);
      const perp = Math.abs(dx * vx + dz * vz);
      if (along < 2.4 * s + 0.45 && perp < 1.8 * s + 0.45) {
        return false;
      }
      continue;
    }
    if (o.type === 'funayado') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const along = Math.abs(dx * ux + dz * uz);
      const perp = Math.abs(dx * vx + dz * vz);
      if (along < 2.25 * s + 0.45 && perp < 1.8 * s + 0.45) {
        return false;
      }
      continue;
    }
    if (o.type === 'kashi') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const localX = dx * ux + dz * uz;
      const localZ = dx * vx + dz * vz;
      // 左側の荷捌き庇・積荷米俵・右側の常夜灯周りを障害物とし、桟橋通路・石段は移動可能にする
      if (localX > -2.15 * s - 0.35 && localX < 1.15 * s + 0.35 && localZ > -1.55 * s - 0.35 && localZ < -0.25 * s + 0.3) {
        return false;
      }
      continue;
    }
    if (o.type === 'watashiba') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const localX = dx * ux + dz * uz;
      const localZ = dx * vx + dz * vz;
      // 待合ベンチ＆立札の裏側部分を障害物とし、桟橋と前面通路は開放
      if (Math.abs(localX) < 1.3 * s + 0.35 && localZ > -1.75 * s - 0.35 && localZ < -0.85 * s + 0.3) {
        return false;
      }
      continue;
    }
    if (o.type === 'tanbo') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const along = Math.abs(dx * ux + dz * uz);
      const perp = Math.abs(dx * vx + dz * vz);
      if (along < 2.3 * s + 0.35 && perp < 2.3 * s + 0.35) {
        return false;
      }
      continue;
    }
    if (o.type === 'haka') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const along = Math.abs(dx * ux + dz * uz);
      const perp = Math.abs(dx * vx + dz * vz);
      if (along < 1.05 * s + 0.35 && perp < 1.1 * s + 0.35) {
        return false;
      }
      continue;
    }
    if (o.type === 'komatsunagi') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const along = Math.abs(dx * ux + dz * uz);
      const perp = Math.abs(dx * vx + dz * vz);
      if (along < 1.18 * s + 0.35 && perp < 0.45 * s + 0.35) {
        return false;
      }
      continue;
    }
    if (o.type === 'kidoGate') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const along = Math.abs(dx * ux + dz * uz);
      const perp = Math.abs(dx * vx + dz * vz);
      // 中央通路（along < 0.72*s）は通過可能とし、左右門柱・袖壁のみ障害物とする
      if (along >= 0.72 * s && along < 1.62 * s + 0.35 && perp < 0.38 * s + 0.38) {
        return false;
      }
      continue;
    }
    if (o.type === 'suiro') {
      const rotY = o.rotation[1];
      const ux = Math.cos(rotY);
      const uz = -Math.sin(rotY);
      const vx = Math.sin(rotY);
      const vz = Math.cos(rotY);
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      const perp = Math.abs(dx * ux + dz * uz);
      const along = Math.abs(dx * vx + dz * vz);
      const halfL = getSuiroLength(o) * 0.5;
      if (along < halfL * s + 0.35 && perp < 1.65 * s + 0.35) {
        return false;
      }
      continue;
    }
    const r = getObstacleRadius(o.type, s);
    if (r <= 0) continue;
    const dx = x - o.position[0];
    const dz = z - o.position[2];
    if (dx * dx + dz * dz < (r + 0.42) * (r + 0.42)) {
      return false;
    }
  }
  return true;
}

function wrapAngleRad(a: number): number {
  let res = a % (Math.PI * 2);
  if (res > Math.PI) res -= Math.PI * 2;
  if (res < -Math.PI) res += Math.PI * 2;
  return res;
}

interface GroundConfig {
  texture: GroundTextureKind;
  color: string;
  brightness: number;
  elevation?: number;
}

type GroundTile = GroundConfig;
type BrushSize = 1 | 3 | 5;
type BrushTool = 'paint' | 'select' | 'enclosure' | 'erase';
type SidebarTab = 'objects' | 'ground';

const GROUND_KINDS: GroundTextureKind[] = ['grass', 'moss', 'soil', 'gravel', 'sand', 'stone'];

const DEFAULT_GROUND_CONFIG: GroundConfig = {
  texture: 'grass',
  color: '#648524',
  brightness: 1.0,
  elevation: 0,
};

const DEFAULT_BRUSH_CONFIG: GroundConfig = {
  texture: 'soil',
  color: '#6e5038',
  brightness: 0.95,
  elevation: 0,
};

function getGroundSurfaceY(
  x: number,
  z: number,
  groundConfig: GroundConfig,
  groundTiles: Record<string, GroundTile>
): number {
  const gx = Math.floor(x);
  const gz = Math.floor(z);
  const baseH = groundConfig.elevation ?? 0;
  if (gx < SITE_TILE_MIN || gx > SITE_TILE_MAX || gz < SITE_TILE_MIN || gz > SITE_TILE_MAX) {
    return baseH;
  }
  const tile = groundTiles[`${gx},${gz}`];
  if (!tile) return baseH;
  return Math.max(baseH, tile.elevation ?? 0);
}

const GROUND_COLOR_SWATCHES: { label: string; color: string }[] = [
  { label: '標準芝', color: '#648524' },
  { label: '濃い緑', color: '#3b5922' },
  { label: '深緑苔', color: '#27401a' },
  { label: '枯れ草', color: '#7e7139' },
  { label: '赤土', color: '#785538' },
  { label: '黒土', color: '#453629' },
  { label: '砂利灰', color: '#848886' },
  { label: '白砂', color: '#d8d4c8' },
];

const DEFAULT_BACKDROP_TONE = 92;

const BACKDROP_PRESETS: { label: string; tone: number }[] = [
  { label: '黒', tone: 0 },
  { label: '濃灰', tone: 25 },
  { label: '灰', tone: 50 },
  { label: '明灰', tone: 75 },
  { label: '白', tone: 100 },
];

function monotoneToneToHex(tone: number): string {
  const clamped = Math.max(0, Math.min(100, tone));
  const v = Math.round(10 + (clamped / 100) * 238);
  const hex = v.toString(16).padStart(2, '0');
  return `#${hex}${hex}${hex}`;
}

interface SceneSnapshot {
  objects: GardenObject[];
  groundConfig: GroundConfig;
  groundTiles: Record<string, GroundTile>;
}

// === Undo / Redo 履歴管理 ===
interface HistoryState {
  past: SceneSnapshot[];
  present: SceneSnapshot;
  future: SceneSnapshot[];
}

type HistoryAction =
  | { type: 'COMMIT'; next: SceneSnapshot }
  | { type: 'TRANSIENT'; next: SceneSnapshot }
  | { type: 'COMMIT_SNAPSHOT'; snapshot: SceneSnapshot }
  | { type: 'REPLACE_HISTORY'; history: HistoryState }
  | { type: 'UNDO' }
  | { type: 'REDO' };

const MAX_HISTORY = 80;

function historyReducer(state: HistoryState, action: HistoryAction): HistoryState {
  switch (action.type) {
    case 'COMMIT': {
      if (action.next === state.present) return state;
      const nextPast = [...state.past, state.present].slice(-MAX_HISTORY);
      return {
        past: nextPast,
        present: action.next,
        future: [],
      };
    }
    case 'TRANSIENT': {
      return {
        ...state,
        present: action.next,
      };
    }
    case 'COMMIT_SNAPSHOT': {
      if (JSON.stringify(action.snapshot) === JSON.stringify(state.present)) {
        return state;
      }
      const nextPast = [...state.past, action.snapshot].slice(-MAX_HISTORY);
      return {
        past: nextPast,
        present: state.present,
        future: [],
      };
    }
    case 'REPLACE_HISTORY': {
      return action.history;
    }
    case 'UNDO': {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      const newPast = state.past.slice(0, -1);
      return {
        past: newPast,
        present: previous,
        future: [state.present, ...state.future].slice(0, MAX_HISTORY),
      };
    }
    case 'REDO': {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      const newFuture = state.future.slice(1);
      return {
        past: [...state.past, state.present].slice(-MAX_HISTORY),
        present: next,
        future: newFuture,
      };
    }
    default:
      return state;
  }
}

// === カメラコントローラ（Google Earth / Maps 風プリセット遷移） ===
const CAMERA_PRESETS: Record<ViewMode, { pos: [number, number, number]; target: [number, number, number] }> = {
  top: { pos: [0, 82, 0.01], target: [0, 0, 0] },
  '3d': { pos: [0, 14, 19], target: [0, 0, 0] },
  street: { pos: [0, 2.3, 12.5], target: [0, 1.3, 0] },
};

type CameraStartupMode = 'last' | 'custom';

interface CameraPose {
  pos: [number, number, number];
  target: [number, number, number];
  viewMode?: ViewMode;
}

const roundCamCoord = (n: number) => Math.round(n * 1000) / 1000;

function CameraController({
  viewMode,
  presetTrigger,
  snapTrigger,
  initialCameraPose,
  pendingCameraGoalRef,
  snapCameraGoalRef,
  getCurrentCameraPoseRef,
  canAutoSaveCamera,
  onScheduleAutoSave,
  onCommitAutoSave,
  draggingId,
  holdingObject,
  groundPaintActive,
  boxSelectMode,
  studioMode,
  showcaseCameraMode,
  droneConfig,
  actorGroupRefs,
  followTargetId,
}: {
  viewMode: ViewMode;
  presetTrigger: number;
  snapTrigger: number;
  initialCameraPose: CameraPose | null;
  pendingCameraGoalRef: React.MutableRefObject<{ pos: [number, number, number]; target: [number, number, number] } | null>;
  snapCameraGoalRef: React.MutableRefObject<{ pos: [number, number, number]; target: [number, number, number] } | null>;
  getCurrentCameraPoseRef: React.MutableRefObject<(() => CameraPose | null) | null>;
  canAutoSaveCamera: boolean;
  onScheduleAutoSave: () => void;
  onCommitAutoSave: () => void;
  draggingId: string | null;
  holdingObject: boolean;
  groundPaintActive: boolean;
  boxSelectMode: boolean;
  studioMode: StudioMode;
  showcaseCameraMode: ShowcaseCameraMode;
  droneConfig: DroneConfig;
  actorGroupRefs: React.MutableRefObject<Map<string, THREE.Group>>;
  followTargetId: string | null;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<any>(null);
  const droneTimeRef = useRef<number>(0);
  const lastHandledPresetTriggerRef = useRef<number>(presetTrigger);
  const lastHandledSnapTriggerRef = useRef<number>(snapTrigger);
  const suppressChangeSaveRef = useRef<boolean>(false);
  const initialAppliedRef = useRef<boolean>(false);
  const viewModeRef = useRef<ViewMode>(viewMode);
  viewModeRef.current = viewMode;

  const transitionRef = useRef<{
    active: boolean;
    targetPos: THREE.Vector3;
    targetLookAt: THREE.Vector3;
  }>({
    active: false,
    targetPos: new THREE.Vector3(...(initialCameraPose?.pos ?? CAMERA_PRESETS['3d'].pos)),
    targetLookAt: new THREE.Vector3(...(initialCameraPose?.target ?? CAMERA_PRESETS['3d'].target)),
  });

  useLayoutEffect(() => {
    if (initialAppliedRef.current) return;
    initialAppliedRef.current = true;
    const ctrl = controlsRef.current;
    if (initialCameraPose) {
      suppressChangeSaveRef.current = true;
      camera.position.set(...initialCameraPose.pos);
      if (ctrl) {
        ctrl.target.set(...initialCameraPose.target);
        ctrl.update();
      }
      suppressChangeSaveRef.current = false;
    } else if (ctrl) {
      suppressChangeSaveRef.current = true;
      ctrl.target.set(...CAMERA_PRESETS[viewModeRef.current].target);
      ctrl.update();
      suppressChangeSaveRef.current = false;
    }
  }, [camera, initialCameraPose]);

  useLayoutEffect(() => {
    if (snapTrigger === lastHandledSnapTriggerRef.current) return;
    lastHandledSnapTriggerRef.current = snapTrigger;
    const goal = snapCameraGoalRef.current;
    snapCameraGoalRef.current = null;
    if (!goal) return;
    transitionRef.current.active = false;
    pendingCameraGoalRef.current = null;
    const ctrl = controlsRef.current;
    suppressChangeSaveRef.current = true;
    camera.position.set(...goal.pos);
    if (ctrl) {
      const prevDamp = ctrl.enableDamping;
      ctrl.enableDamping = false;
      ctrl.target.set(...goal.target);
      ctrl.update();
      ctrl.enableDamping = prevDamp;
    }
    suppressChangeSaveRef.current = false;
  }, [snapTrigger, camera, snapCameraGoalRef, pendingCameraGoalRef]);

  useEffect(() => {
    getCurrentCameraPoseRef.current = () => {
      const ctrl = controlsRef.current;
      if (!ctrl) return null;
      const px = camera.position.x;
      const py = camera.position.y;
      const pz = camera.position.z;
      const tx = ctrl.target.x;
      const ty = ctrl.target.y;
      const tz = ctrl.target.z;
      if (
        !Number.isFinite(px) ||
        !Number.isFinite(py) ||
        !Number.isFinite(pz) ||
        !Number.isFinite(tx) ||
        !Number.isFinite(ty) ||
        !Number.isFinite(tz)
      ) {
        return null;
      }
      let effectiveViewMode: ViewMode = viewModeRef.current;
      if (effectiveViewMode === 'top') {
        const horiz = Math.hypot(px - tx, pz - tz);
        const dy = Math.max(0.01, py - ty);
        if (Math.atan2(horiz, dy) > Math.PI / 5 - 0.02) {
          effectiveViewMode = '3d';
        }
      }
      return {
        pos: [roundCamCoord(px), roundCamCoord(py), roundCamCoord(pz)],
        target: [roundCamCoord(tx), roundCamCoord(ty), roundCamCoord(tz)],
        viewMode: effectiveViewMode,
      };
    };
    return () => {
      getCurrentCameraPoseRef.current = null;
    };
  }, [camera, getCurrentCameraPoseRef]);

  useEffect(() => {
    if (presetTrigger === lastHandledPresetTriggerRef.current) return;
    lastHandledPresetTriggerRef.current = presetTrigger;
    const goal = pendingCameraGoalRef.current ?? CAMERA_PRESETS[viewMode];
    pendingCameraGoalRef.current = null;
    transitionRef.current.targetPos.set(...goal.pos);
    transitionRef.current.targetLookAt.set(...goal.target);
    transitionRef.current.active = true;
  }, [viewMode, presetTrigger, pendingCameraGoalRef]);

  useFrame((_, delta) => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const dt = Math.min(delta, 0.05);

    if (studioMode === 'showcase' && showcaseCameraMode !== 'fixed') {
      transitionRef.current.active = false;
      let lambda = 3.2;

      if (showcaseCameraMode === 'orbitDrone') {
        droneTimeRef.current += dt * 0.24 * droneConfig.orbitSpeed;
        const a = droneTimeRef.current;
        _camGoalPos.set(
          Math.cos(a) * droneConfig.orbitRadius,
          droneConfig.orbitHeight + Math.sin(a * 1.5) * 0.35,
          Math.sin(a) * droneConfig.orbitRadius
        );
        _camGoalLook.set(0, 1.15, 0);
      } else if (showcaseCameraMode === 'lowDrone') {
        droneTimeRef.current += dt * 0.22 * droneConfig.lowSpeed;
        const t = droneTimeRef.current;
        const rx = droneConfig.lowRangeX;
        const rz = droneConfig.lowRangeZ;
        _camGoalPos.set(
          Math.sin(t) * rx,
          droneConfig.lowHeight + Math.sin(t * 1.6) * 0.38,
          Math.cos(t * 0.72) * rz
        );
        _camGoalLook.set(
          Math.sin(t + 0.55) * (rx * 0.38),
          1.2,
          Math.cos((t + 0.55) * 0.72) * (rz * 0.36)
        );
      } else if (showcaseCameraMode === 'lowDroneWide') {
        droneTimeRef.current += dt * 0.14 * droneConfig.lowWideSpeed;
        const t = droneTimeRef.current;
        const rx = droneConfig.lowWideRangeX;
        const rz = droneConfig.lowWideRangeZ;
        _camGoalPos.set(
          Math.sin(t) * rx,
          droneConfig.lowWideHeight + Math.sin(t * 1.4) * 0.48,
          Math.cos(t * 0.72) * rz
        );
        _camGoalLook.set(
          Math.sin(t + 0.62) * (rx * 0.48),
          1.45,
          Math.cos((t + 0.62) * 0.72) * (rz * 0.48)
        );
      } else if (showcaseCameraMode === 'followActor') {
        const targetGroup = followTargetId ? actorGroupRefs.current.get(followTargetId) : undefined;
        if (targetGroup) {
          const ax = targetGroup.position.x;
          const ay = targetGroup.position.y;
          const az = targetGroup.position.z;
          const yaw = targetGroup.rotation.y;
          const dist = droneConfig.followDistance;
          const sinY = Math.sin(yaw);
          const cosY = Math.cos(yaw);
          let offX = -sinY * dist;
          let offZ = -cosY * dist;
          if (droneConfig.followAngle === 'front') {
            offX = sinY * dist;
            offZ = cosY * dist;
          } else if (droneConfig.followAngle === 'sideLeft') {
            offX = cosY * dist;
            offZ = -sinY * dist;
          } else if (droneConfig.followAngle === 'sideRight') {
            offX = -cosY * dist;
            offZ = sinY * dist;
          }
          const bx = ax + offX;
          const bz = az + offZ;
          _camGoalPos.set(
            Math.max(-38, Math.min(38, bx)),
            Math.max(1.0, ay + droneConfig.followHeight),
            Math.max(-38, Math.min(38, bz))
          );
          _camGoalLook.set(ax, ay + 1.05, az);
          lambda = 4.2;
        } else {
          droneTimeRef.current += dt * 0.2;
          const a = droneTimeRef.current;
          _camGoalPos.set(Math.cos(a) * 12, 3.8, Math.sin(a) * 12);
          _camGoalLook.set(0, 1.0, 0);
        }
      }

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, lambda, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, lambda, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, lambda, dt);

      ctrl.target.x = THREE.MathUtils.damp(ctrl.target.x, _camGoalLook.x, lambda + 0.8, dt);
      ctrl.target.y = THREE.MathUtils.damp(ctrl.target.y, _camGoalLook.y, lambda + 0.8, dt);
      ctrl.target.z = THREE.MathUtils.damp(ctrl.target.z, _camGoalLook.z, lambda + 0.8, dt);

      ctrl.update();
      return;
    }

    const tr = transitionRef.current;
    if (!tr.active) return;

    const lambda = 7.5;

    camera.position.x = THREE.MathUtils.damp(camera.position.x, tr.targetPos.x, lambda, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, tr.targetPos.y, lambda, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, tr.targetPos.z, lambda, dt);

    ctrl.target.x = THREE.MathUtils.damp(ctrl.target.x, tr.targetLookAt.x, lambda, dt);
    ctrl.target.y = THREE.MathUtils.damp(ctrl.target.y, tr.targetLookAt.y, lambda, dt);
    ctrl.target.z = THREE.MathUtils.damp(ctrl.target.z, tr.targetLookAt.z, lambda, dt);

    ctrl.update();

    if (
      camera.position.distanceTo(tr.targetPos) < 0.06 &&
      ctrl.target.distanceTo(tr.targetLookAt) < 0.06
    ) {
      camera.position.copy(tr.targetPos);
      ctrl.target.copy(tr.targetLookAt);
      ctrl.update();
      tr.active = false;
      if (canAutoSaveCamera) {
        onCommitAutoSave();
      }
    }
  });

  const mouseButtons = useMemo(() => {
    if (studioMode === 'edit' && (groundPaintActive || boxSelectMode)) {
      return {
        LEFT: undefined,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: viewMode === 'top' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
      };
    }
    return viewMode === 'top' && studioMode === 'edit'
      ? { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }
      : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  }, [viewMode, groundPaintActive, boxSelectMode, studioMode]);

  const controlsEnabled =
    studioMode === 'edit' ? !draggingId && !holdingObject : showcaseCameraMode === 'fixed';

  return (
    <OrbitControls
      ref={controlsRef}
      enabled={controlsEnabled}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      screenSpacePanning={viewMode === 'top' && studioMode === 'edit'}
      mouseButtons={mouseButtons}
      minPolarAngle={0.005}
      maxPolarAngle={viewMode === 'top' && studioMode === 'edit' ? Math.PI / 5 : Math.PI / 2 - 0.04}
      maxDistance={120}
      minDistance={2}
      onStart={() => {
        transitionRef.current.active = false;
      }}
      onChange={() => {
        if (suppressChangeSaveRef.current || transitionRef.current.active) return;
        if (canAutoSaveCamera) {
          onScheduleAutoSave();
        }
      }}
      onEnd={() => {
        if (canAutoSaveCamera) {
          onCommitAutoSave();
        }
      }}
    />
  );
}

// === レイキャスト段差高さ検出＆カメラ参照ブリッジ ===
function SceneBridge({
  sceneObjectsGroupRef,
  detectHeightRef,
  cameraRef,
  groundConfig,
  groundTiles,
}: {
  sceneObjectsGroupRef: React.RefObject<THREE.Group | null>;
  detectHeightRef: React.MutableRefObject<(x: number, z: number, excludeIds: Set<string>, preferRoof?: boolean) => number>;
  cameraRef: React.MutableRefObject<THREE.Camera | null>;
  groundConfig: GroundConfig;
  groundTiles: Record<string, GroundTile>;
}) {
  const { camera } = useThree();
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const originVec = useMemo(() => new THREE.Vector3(), []);
  const downVec = useMemo(() => new THREE.Vector3(0, -1, 0), []);
  const groundConfigRef = useRef(groundConfig);
  const groundTilesRef = useRef(groundTiles);
  groundConfigRef.current = groundConfig;
  groundTilesRef.current = groundTiles;

  useEffect(() => {
    cameraRef.current = camera;
  }, [camera, cameraRef]);

  useEffect(() => {
    detectHeightRef.current = (x: number, z: number, excludeIds: Set<string>, preferRoof = false) => {
      const groundFloorY = getGroundSurfaceY(x, z, groundConfigRef.current, groundTilesRef.current);
      const clampGround = (h: number) => Math.round(Math.max(groundFloorY, Math.min(12.0, h)) * 100) / 100;

      const root = sceneObjectsGroupRef.current;
      if (!root) return clampGround(0);

      root.updateMatrixWorld(true);
      originVec.set(x, 30, z);
      raycaster.set(originVec, downVec);

      const rawHits = raycaster.intersectObjects(root.children, true);
      const validHits: { y: number; type: ObjType }[] = [];

      for (const hit of rawHits) {
        const mesh = hit.object as THREE.Mesh;
        const mat = mesh.material;
        if (mat && !Array.isArray(mat) && 'wireframe' in mat && (mat as THREE.MeshBasicMaterial).wireframe) {
          continue;
        }
        if (hit.point.y < 0.01 || hit.point.y > 12.0) continue;

        let cur: THREE.Object3D | null = hit.object;
        let gardenId: string | undefined;
        let gardenType: ObjType | undefined;
        while (cur && cur !== root) {
          if (cur.userData && typeof cur.userData.gardenId === 'string') {
            gardenId = cur.userData.gardenId;
            gardenType = cur.userData.gardenType as ObjType | undefined;
            break;
          }
          cur = cur.parent;
        }
        if (!gardenId || !gardenType) continue;
        if (excludeIds.has(gardenId)) continue;
        if (!SUPPORT_SURFACE_TYPES.has(gardenType)) continue;

        validHits.push({ y: hit.point.y, type: gardenType });
      }

      if (validHits.length === 0) return clampGround(0);

      const topHit = validHits[0];

      // 東屋・武家屋敷の屋根が上にある場合、通常は下の縁側・床板(0.02〜1.75m)を優先して乗せる
      // 忍者など屋根上登攀が可能な種別(preferRoof=true)は最上部の屋根を優先する
      if (!preferRoof && (topHit.type === 'azumaya' || topHit.type === 'bukeYashiki') && topHit.y > groundFloorY + 1.75) {
        const deckHit = validHits.find((h) => h.y >= groundFloorY + 0.02 && h.y <= groundFloorY + 1.75);
        if (deckHit) {
          return clampGround(deckHit.y);
        }
      }

      // 火の見櫓は通常キャラは見張り台床面(4.2〜5.2m)に乗り、忍者(preferRoof=true)は屋根上へ登る
      if (!preferRoof && topHit.type === 'hinomiYagura' && topHit.y > groundFloorY + 5.3) {
        const deckHit = validHits.find((h) => h.type === 'hinomiYagura' && h.y >= groundFloorY + 4.2 && h.y <= groundFloorY + 5.2);
        if (deckHit) {
          return clampGround(deckHit.y);
        }
      }

      // 天守閣は通常キャラは石垣天守台・石階段(0.02〜2.05m)に乗り、忍者・くノ一(preferRoof=true)は屋根・望楼へ登る
      if (!preferRoof && topHit.type === 'tenshukaku' && topHit.y > groundFloorY + 2.05) {
        const deckHit = validHits.find((h) => h.type === 'tenshukaku' && h.y >= groundFloorY + 0.02 && h.y <= groundFloorY + 2.05);
        if (deckHit) {
          return clampGround(deckHit.y);
        }
      }

      // 奉行所・旅籠・船宿は通常キャラは縁側・お白洲・上段の間(0.02〜1.25m)に乗せ、忍者・くノ一は屋根上可
      if (!preferRoof && (topHit.type === 'bugyosho' || topHit.type === 'hatago' || topHit.type === 'funayado') && topHit.y > groundFloorY + 1.25) {
        const deckHit = validHits.find((h) => h.type === topHit.type && h.y >= groundFloorY + 0.02 && h.y <= groundFloorY + 1.25);
        if (deckHit) {
          return clampGround(deckHit.y);
        }
      }

      // 河岸・渡し場は通常キャラは護岸・木製桟橋・石段(0.02〜1.15m)に乗せ、忍者・くノ一は庇屋根上可
      if (!preferRoof && (topHit.type === 'kashi' || topHit.type === 'watashiba') && topHit.y > groundFloorY + 1.15) {
        const deckHit = validHits.find((h) => h.type === topHit.type && h.y >= groundFloorY + 0.02 && h.y <= groundFloorY + 1.15);
        if (deckHit) {
          return clampGround(deckHit.y);
        }
      }

      // 寺（高台仕様）は通常キャラは石段・高台テラス・縁側(0.02〜2.2m)に乗せ、忍者・くノ一は屋根上可
      if (!preferRoof && topHit.type === 'tera' && topHit.y > groundFloorY + 2.2) {
        const deckHit = validHits.find((h) => h.type === 'tera' && h.y >= groundFloorY + 0.02 && h.y <= groundFloorY + 2.2);
        if (deckHit) {
          return clampGround(deckHit.y);
        }
      }

      // 寺の山門・鐘楼は通常キャラは石敷通路・基壇(0.02〜0.75m)に乗せ、忍者・くノ一は屋根上可
      if (!preferRoof && (topHit.type === 'sanmon' || topHit.type === 'shoro') && topHit.y > groundFloorY + 0.75) {
        const baseHit = validHits.find((h) => h.type === topHit.type && h.y >= groundFloorY + 0.02 && h.y <= groundFloorY + 0.75);
        if (baseHit) {
          return clampGround(baseHit.y);
        }
      }

      // 太鼓橋の高欄(手すり)の上より木製踏板(0.15〜0.78m)を優先して乗せる
      if (topHit.type === 'bridge' && topHit.y > groundFloorY + 0.78) {
        const plankHit = validHits.find((h) => h.type === 'bridge' && h.y >= groundFloorY + 0.15 && h.y <= groundFloorY + 0.78);
        if (plankHit) {
          return clampGround(plankHit.y);
        }
      }

      // 屋形船の屋根が上にある場合、通常は船内甲板・座敷面(0.15〜0.65m)を優先して乗せる（忍者は屋根上可）
      if (!preferRoof && topHit.type === 'yakatabune' && topHit.y > groundFloorY + 0.65) {
        const deckHit = validHits.find((h) => h.type === 'yakatabune' && h.y >= groundFloorY + 0.15 && h.y <= groundFloorY + 0.65);
        if (deckHit) {
          return clampGround(deckHit.y);
        }
      }

      return clampGround(topHit.y);
    };
  }, [sceneObjectsGroupRef, detectHeightRef, raycaster, originVec, downVec]);

  return null;
}

// === 環境リフレクション＆水面アニメーション ===
function SceneEnvironment({ timeOfDay }: { timeOfDay: 'day' | 'evening' | 'night' }) {
  const { gl, scene } = useThree();
  const mats = useMemo(() => getGardenMaterials(), []);

  useEffect(() => {
    const pmremGenerator = new THREE.PMREMGenerator(gl);
    pmremGenerator.compileEquirectangularShader();
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    return () => {
      if (scene.environment === envRT.texture) {
        scene.environment = null;
      }
      envRT.dispose();
    };
  }, [gl, scene]);

  useEffect(() => {
    scene.environmentIntensity = timeOfDay === 'day' ? 0.55 : timeOfDay === 'evening' ? 0.38 : 0.18;
  }, [scene, timeOfDay]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const shiftPond = dt * 0.035;
    const shiftRiver = dt * 0.11;

    mats.waterPondTex.map.offset.x += shiftPond;
    mats.waterPondTex.map.offset.y += shiftPond * 0.6;
    mats.waterPondTex.bumpMap.offset.copy(mats.waterPondTex.map.offset);
    mats.waterPondTex.roughnessMap.offset.copy(mats.waterPondTex.map.offset);

    mats.waterRiverTex.map.offset.y -= shiftRiver;
    mats.waterRiverTex.bumpMap.offset.copy(mats.waterRiverTex.map.offset);
    mats.waterRiverTex.roughnessMap.offset.copy(mats.waterRiverTex.map.offset);
  });

  return null;
}

// === 部分地面タイルレンダラ（InstancedMesh・質感ごとに1ドローコール） ===
const MAX_GROUND_TILES = 4800;
const _tileDummy = new THREE.Object3D();
const _tileColor = new THREE.Color();
const _tilePlaneGeo = (() => {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  return geo;
})();
const _tileBoxGeo = new THREE.BoxGeometry(1, 1, 1);

interface PlacedGroundTile {
  gx: number;
  gz: number;
  tile: GroundTile;
}

function GroundKindInstances({
  kind,
  tiles,
  baseElevation,
  onElevatedTilePointerDown,
  onElevatedTilePointerMove,
  onElevatedTilePointerUp,
}: {
  kind: GroundTextureKind;
  tiles: PlacedGroundTile[];
  baseElevation: number;
  onElevatedTilePointerDown?: (gx: number, gz: number, e: any) => void;
  onElevatedTilePointerMove?: (gx: number, gz: number, e: any) => void;
  onElevatedTilePointerUp?: (gx: number, gz: number, e: any) => void;
}) {
  const flatMeshRef = useRef<THREE.InstancedMesh>(null);
  const elevMeshRef = useRef<THREE.InstancedMesh>(null);
  const material = useMemo(() => getGroundMaterials()[kind].tileMaterial, [kind]);

  const { flatTiles, elevatedTiles } = useMemo(() => {
    const flat: PlacedGroundTile[] = [];
    const elevated: PlacedGroundTile[] = [];
    for (const item of tiles) {
      const topY = Math.max(baseElevation, item.tile.elevation ?? 0);
      if (topY - baseElevation > 0.005 || (baseElevation > 0.005 && topY > 0.005)) {
        elevated.push(item);
      } else {
        flat.push(item);
      }
    }
    return { flatTiles: flat, elevatedTiles: elevated };
  }, [tiles, baseElevation]);

  useLayoutEffect(() => {
    const mesh = flatMeshRef.current;
    if (!mesh) return;

    const count = Math.min(flatTiles.length, MAX_GROUND_TILES);
    for (let i = 0; i < count; i++) {
      const { gx, gz, tile } = flatTiles[i];
      _tileDummy.position.set(gx + 0.5, baseElevation - 0.002, gz + 0.5);
      _tileDummy.rotation.set(0, 0, 0);
      _tileDummy.scale.set(1, 1, 1);
      _tileDummy.updateMatrix();
      mesh.setMatrixAt(i, _tileDummy.matrix);

      _tileColor.set(tile.color).multiplyScalar(tile.brightness);
      mesh.setColorAt(i, _tileColor);
    }

    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [flatTiles, baseElevation]);

  useLayoutEffect(() => {
    const mesh = elevMeshRef.current;
    if (!mesh) return;

    const count = Math.min(elevatedTiles.length, MAX_GROUND_TILES);
    for (let i = 0; i < count; i++) {
      const { gx, gz, tile } = elevatedTiles[i];
      const topY = Math.max(baseElevation, tile.elevation ?? 0);
      _tileDummy.position.set(gx + 0.5, topY * 0.5, gz + 0.5);
      _tileDummy.rotation.set(0, 0, 0);
      _tileDummy.scale.set(1, topY, 1);
      _tileDummy.updateMatrix();
      mesh.setMatrixAt(i, _tileDummy.matrix);

      _tileColor.set(tile.color).multiplyScalar(tile.brightness);
      mesh.setColorAt(i, _tileColor);
    }

    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [elevatedTiles, baseElevation]);

  return (
    <>
      {flatTiles.length > 0 && (
        <instancedMesh
          ref={flatMeshRef}
          args={[_tilePlaneGeo, material, MAX_GROUND_TILES]}
          receiveShadow
          frustumCulled={false}
        />
      )}
      {elevatedTiles.length > 0 && (
        <instancedMesh
          ref={elevMeshRef}
          args={[_tileBoxGeo, material, MAX_GROUND_TILES]}
          castShadow
          receiveShadow
          frustumCulled={false}
          onPointerDown={(e) => {
            if (e.instanceId === undefined) return;
            const item = elevatedTiles[e.instanceId];
            if (item && onElevatedTilePointerDown) onElevatedTilePointerDown(item.gx, item.gz, e);
          }}
          onPointerMove={(e) => {
            if (e.instanceId === undefined) return;
            const item = elevatedTiles[e.instanceId];
            if (item && onElevatedTilePointerMove) onElevatedTilePointerMove(item.gx, item.gz, e);
          }}
          onPointerUp={(e) => {
            if (e.instanceId === undefined) return;
            const item = elevatedTiles[e.instanceId];
            if (item && onElevatedTilePointerUp) onElevatedTilePointerUp(item.gx, item.gz, e);
          }}
        />
      )}
    </>
  );
}

function PartialGroundTiles({
  groundTiles,
  baseElevation,
  onElevatedTilePointerDown,
  onElevatedTilePointerMove,
  onElevatedTilePointerUp,
}: {
  groundTiles: Record<string, GroundTile>;
  baseElevation: number;
  onElevatedTilePointerDown?: (gx: number, gz: number, e: any) => void;
  onElevatedTilePointerMove?: (gx: number, gz: number, e: any) => void;
  onElevatedTilePointerUp?: (gx: number, gz: number, e: any) => void;
}) {
  const grouped = useMemo(() => {
    const buckets: Record<GroundTextureKind, PlacedGroundTile[]> = {
      grass: [],
      moss: [],
      soil: [],
      gravel: [],
      sand: [],
      stone: [],
    };
    for (const [key, tile] of Object.entries(groundTiles)) {
      const sep = key.indexOf(',');
      if (sep === -1) continue;
      const gx = Number(key.slice(0, sep));
      const gz = Number(key.slice(sep + 1));
      if (!Number.isInteger(gx) || !Number.isInteger(gz)) continue;
      if (gx < SITE_TILE_MIN || gx > SITE_TILE_MAX || gz < SITE_TILE_MIN || gz > SITE_TILE_MAX) continue;
      if (!buckets[tile.texture]) continue;
      buckets[tile.texture].push({ gx, gz, tile });
    }
    return buckets;
  }, [groundTiles]);

  return (
    <>
      {GROUND_KINDS.map((kind) =>
        grouped[kind].length > 0 ? (
          <GroundKindInstances
            key={kind}
            kind={kind}
            tiles={grouped[kind]}
            baseElevation={baseElevation}
            onElevatedTilePointerDown={onElevatedTilePointerDown}
            onElevatedTilePointerMove={onElevatedTilePointerMove}
            onElevatedTilePointerUp={onElevatedTilePointerUp}
          />
        ) : null
      )}
    </>
  );
}

// === 選択中の地面タイル・盛土ハイライト（InstancedMesh） ===
function SelectedGroundTilesOverlay({
  selectedTileKeys,
  groundTiles,
  baseElevation,
}: {
  selectedTileKeys: string[];
  groundTiles: Record<string, GroundTile>;
  baseElevation: number;
}) {
  const wireMeshRef = useRef<THREE.InstancedMesh>(null);
  const fillMeshRef = useRef<THREE.InstancedMesh>(null);
  const wireMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#fbbf24',
        wireframe: true,
        transparent: true,
        opacity: 0.92,
      }),
    []
  );
  const fillMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),
    []
  );

  const selectedItems = useMemo(() => {
    const out: { gx: number; gz: number; topY: number }[] = [];
    for (const key of selectedTileKeys) {
      const tile = groundTiles[key];
      const sep = key.indexOf(',');
      if (sep === -1) continue;
      const gx = Number(key.slice(0, sep));
      const gz = Number(key.slice(sep + 1));
      if (!Number.isInteger(gx) || !Number.isInteger(gz)) continue;
      if (gx < SITE_TILE_MIN || gx > SITE_TILE_MAX || gz < SITE_TILE_MIN || gz > SITE_TILE_MAX) continue;
      const topY = tile ? Math.max(baseElevation, tile.elevation ?? 0) : baseElevation;
      out.push({ gx, gz, topY });
    }
    return out;
  }, [selectedTileKeys, groundTiles, baseElevation]);

  useLayoutEffect(() => {
    const wireMesh = wireMeshRef.current;
    const fillMesh = fillMeshRef.current;
    if (!wireMesh || !fillMesh) return;

    const count = Math.min(selectedItems.length, MAX_GROUND_TILES);
    for (let i = 0; i < count; i++) {
      const { gx, gz, topY } = selectedItems[i];
      const boxH = Math.max(0.05, topY + 0.02);
      const centerY = topY > 0.005 ? topY * 0.5 + 0.005 : baseElevation + 0.025;
      _tileDummy.position.set(gx + 0.5, centerY, gz + 0.5);
      _tileDummy.rotation.set(0, 0, 0);
      _tileDummy.scale.set(1.015, boxH, 1.015);
      _tileDummy.updateMatrix();
      wireMesh.setMatrixAt(i, _tileDummy.matrix);

      _tileDummy.position.set(gx + 0.5, topY + 0.022, gz + 0.5);
      _tileDummy.scale.set(0.98, 1, 0.98);
      _tileDummy.updateMatrix();
      fillMesh.setMatrixAt(i, _tileDummy.matrix);
    }

    wireMesh.count = count;
    wireMesh.instanceMatrix.needsUpdate = true;
    wireMesh.computeBoundingSphere();

    fillMesh.count = count;
    fillMesh.instanceMatrix.needsUpdate = true;
    fillMesh.computeBoundingSphere();
  }, [selectedItems, baseElevation]);

  if (selectedItems.length === 0) return null;

  return (
    <>
      <instancedMesh
        ref={wireMeshRef}
        args={[_tileBoxGeo, wireMat, MAX_GROUND_TILES]}
        frustumCulled={false}
        raycast={() => null}
      />
      <instancedMesh
        ref={fillMeshRef}
        args={[_tilePlaneGeo, fillMat, MAX_GROUND_TILES]}
        frustumCulled={false}
        raycast={() => null}
      />
    </>
  );
}

// === 地面範囲選択中の矩形プレビュー（対角ドラッグ） ===
function GroundRectSelectOverlay({
  rect,
  baseElevation,
}: {
  rect: { minGx: number; maxGx: number; minGz: number; maxGz: number; y: number; mode: 'select' | 'erase' };
  baseElevation: number;
}) {
  const w = rect.maxGx - rect.minGx + 1;
  const d = rect.maxGz - rect.minGz + 1;
  const cx = (rect.minGx + rect.maxGx + 1) * 0.5;
  const cz = (rect.minGz + rect.maxGz + 1) * 0.5;
  const topY = Math.max(baseElevation, rect.y);
  const isErase = rect.mode === 'erase';

  return (
    <group position={[cx, 0, cz]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, topY + 0.032, 0]} raycast={() => null}>
        <planeGeometry args={[w, d]} />
        <meshBasicMaterial
          color={isErase ? '#ef4444' : '#f59e0b'}
          transparent
          opacity={isErase ? 0.3 : 0.26}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, topY + 0.04, 0]} raycast={() => null}>
        <boxGeometry args={[w, 0.08, d]} />
        <meshBasicMaterial color={isErase ? '#f87171' : '#fbbf24'} wireframe transparent opacity={0.95} />
      </mesh>
    </group>
  );
}

// === 部分地面ペイント用ブラシプレビュー ===
function GroundBrushGhost({
  cell,
  brushSize,
  brushTool,
  brushConfig,
  surfaceY,
}: {
  cell: [number, number];
  brushSize: BrushSize;
  brushTool: BrushTool;
  brushConfig: GroundConfig;
  surfaceY: number;
}) {
  const fillColor = useMemo(() => {
    if (brushTool === 'erase') return '#dc2626';
    if (brushTool === 'select') return '#94a3b8';
    if (brushTool === 'enclosure') return '#f59e0b';
    return new THREE.Color(brushConfig.color).multiplyScalar(brushConfig.brightness).getStyle();
  }, [brushTool, brushConfig]);

  const effectiveSize = brushTool === 'enclosure' || brushTool === 'select' || brushTool === 'erase' ? 1 : brushSize;
  const borderColor =
    brushTool === 'erase'
      ? '#f87171'
      : brushTool === 'select'
        ? '#e5e7eb'
        : '#fbbf24';
  const moundH = brushTool === 'paint' ? brushConfig.elevation ?? 0 : 0;
  const previewTopY = Math.max(surfaceY, moundH);

  return (
    <group position={[cell[0] + 0.5, 0.024, cell[1] + 0.5]}>
      {moundH > 0.02 && (
        <mesh position={[0, moundH * 0.5, 0]}>
          <boxGeometry args={[effectiveSize, moundH, effectiveSize]} />
          <meshBasicMaterial color={borderColor} wireframe transparent opacity={0.45} />
        </mesh>
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, previewTopY, 0]}>
        <planeGeometry args={[effectiveSize, effectiveSize]} />
        <meshBasicMaterial
          color={fillColor}
          transparent
          opacity={brushTool === 'erase' ? 0.28 : brushTool === 'select' ? 0.2 : brushTool === 'enclosure' ? 0.3 : 0.42}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, previewTopY + 0.015, 0]}>
        <boxGeometry args={[effectiveSize, 0.03, effectiveSize]} />
        <meshBasicMaterial color={borderColor} wireframe transparent opacity={0.92} />
      </mesh>
    </group>
  );
}

// === 配置ブラシ用ゴーストプレビュー ===
function PlacementGhost({
  type,
  position,
  rotationY = 0,
}: {
  type: ObjType;
  position: [number, number, number];
  rotationY?: number;
}) {
  const geos = useMemo(() => getGardenGeometries(), []);
  const ghostMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.42,
        wireframe: false,
        depthWrite: false,
      }),
    []
  );
  const wireMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#fbbf24',
        wireframe: true,
        transparent: true,
        opacity: 0.65,
      }),
    []
  );

  useEffect(() => {
    return () => {
      ghostMat.dispose();
      wireMat.dispose();
    };
  }, [ghostMat, wireMat]);

  const previewScale = type === 'hill' ? 1.5 : type === 'river' ? 1.2 : 1.0;

  const renderMeshes = () => {
    switch (type) {
      case 'tree':
        return (
          <>
            <mesh geometry={geos.tree.trunk} material={ghostMat} />
            <mesh geometry={geos.tree.canopyMain} material={ghostMat} />
            <mesh geometry={geos.tree.canopyHighlight} material={wireMat} />
          </>
        );
      case 'coneTree':
        return (
          <>
            <mesh geometry={geos.coneTree.trunk} material={ghostMat} />
            <mesh geometry={geos.coneTree.foliageMain} material={ghostMat} />
            <mesh geometry={geos.coneTree.foliageTip} material={wireMat} />
          </>
        );
      case 'hill':
        return (
          <>
            <mesh geometry={geos.hill.soilBase} material={ghostMat} />
            <mesh geometry={geos.hill.grassTop} material={ghostMat} />
            <mesh geometry={geos.hill.rockOutcrops} material={wireMat} />
          </>
        );
      case 'stone':
        return (
          <>
            <mesh geometry={geos.stone.main} material={ghostMat} />
            <mesh geometry={geos.stone.moss} material={wireMat} />
          </>
        );
      case 'faceStone':
        return (
          <>
            <mesh geometry={geos.faceStone.body} material={ghostMat} />
            <mesh geometry={geos.faceStone.light} material={wireMat} />
          </>
        );
      case 'pond':
        return (
          <>
            <mesh geometry={geos.pond.stoneRim} material={ghostMat} />
            <mesh geometry={geos.pond.water} material={wireMat} />
          </>
        );
      case 'river':
        return (
          <>
            <mesh geometry={geos.river.stoneBank} material={ghostMat} />
            <mesh geometry={geos.river.water} material={wireMat} />
          </>
        );
      case 'lantern':
        return (
          <>
            <mesh geometry={geos.lantern.stoneMain} material={ghostMat} />
            <mesh geometry={geos.lantern.glowCore} material={wireMat} />
          </>
        );
      case 'bridge':
        return (
          <>
            <mesh geometry={geos.bridge.planks} material={ghostMat} />
            <mesh geometry={geos.bridge.rails} material={wireMat} />
          </>
        );
      case 'karesansui':
        return (
          <>
            <mesh geometry={geos.karesansui.frame} material={ghostMat} />
            <mesh geometry={geos.karesansui.sand} material={ghostMat} />
            <mesh geometry={geos.karesansui.rocks} material={wireMat} />
          </>
        );
      case 'azumaya':
        return (
          <>
            <mesh geometry={geos.azumaya.woodDeck} material={ghostMat} />
            <mesh geometry={geos.azumaya.pillars} material={ghostMat} />
            <mesh geometry={geos.azumaya.roof} material={wireMat} />
          </>
        );
      case 'shishiodoshi':
        return (
          <>
            <mesh geometry={geos.shishiodoshi.stoneBasin} material={ghostMat} />
            <mesh geometry={geos.shishiodoshi.bambooFrame} material={wireMat} />
          </>
        );
      case 'bambooFence':
        return (
          <>
            <mesh geometry={geos.bambooFence.slats} material={ghostMat} />
            <mesh geometry={geos.bambooFence.postsAndRails} material={wireMat} />
          </>
        );
      case 'bambooGrove':
        return (
          <>
            <mesh geometry={geos.bambooGrove.stalks} material={ghostMat} />
            <mesh geometry={geos.bambooGrove.leaves} material={wireMat} />
          </>
        );
      case 'ishidatami':
        return (
          <>
            <mesh geometry={geos.ishidatami.curb} material={ghostMat} />
            <mesh geometry={geos.ishidatami.slabsMain} material={wireMat} />
          </>
        );
      case 'namakoWall':
        return (
          <>
            <mesh geometry={geos.namakoWall.namakoLower} material={ghostMat} />
            <mesh geometry={geos.namakoWall.shikkuiUpper} material={ghostMat} />
            <mesh geometry={geos.namakoWall.kawaraRoof} material={wireMat} />
          </>
        );
      case 'bukeYashiki':
        return (
          <>
            <mesh geometry={geos.bukeYashiki.namakoBase} material={ghostMat} />
            <mesh geometry={geos.bukeYashiki.shikkuiWall} material={ghostMat} />
            <mesh geometry={geos.bukeYashiki.kawaraRoof} material={wireMat} />
          </>
        );
      case 'samuraiHat':
        return (
          <>
            <mesh geometry={geos.samuraiHat.hakama} material={ghostMat} />
            <mesh geometry={geos.samuraiHat.kimono} material={ghostMat} />
            <mesh geometry={geos.samuraiHat.sugegasa} material={wireMat} />
          </>
        );
      case 'samuraiChonmage':
        return (
          <>
            <mesh geometry={geos.samuraiChonmage.hakama} material={ghostMat} />
            <mesh geometry={geos.samuraiChonmage.haori} material={ghostMat} />
            <mesh geometry={geos.samuraiChonmage.hair} material={wireMat} />
          </>
        );
      case 'daimyo':
        return (
          <>
            <mesh geometry={geos.daimyo.hakama} material={ghostMat} />
            <mesh geometry={geos.daimyo.kamishimo} material={wireMat} />
            <mesh geometry={geos.daimyo.hair} material={ghostMat} />
          </>
        );
      case 'princess':
        return (
          <>
            <mesh geometry={geos.princess.kimonoMain} material={ghostMat} />
            <mesh geometry={geos.princess.obiGold} material={wireMat} />
            <mesh geometry={geos.princess.hair} material={ghostMat} />
          </>
        );
      case 'horse':
        return (
          <>
            <mesh geometry={geos.horse.coat} material={ghostMat} />
            <mesh geometry={geos.horse.maneTail} material={wireMat} />
            <mesh geometry={geos.horse.saddleCloth} material={wireMat} />
          </>
        );
      case 'ninja':
        return (
          <>
            <mesh geometry={geos.ninja.suit} material={ghostMat} />
            <mesh geometry={geos.ninja.hoodMask} material={ghostMat} />
            <mesh geometry={geos.ninja.ninjato} material={wireMat} />
          </>
        );
      case 'doshin':
        return (
          <>
            <mesh geometry={geos.doshin.hakama} material={ghostMat} />
            <mesh geometry={geos.doshin.haori} material={ghostMat} />
            <mesh geometry={geos.doshin.jutte} material={wireMat} />
          </>
        );
      case 'okappiki':
        return (
          <>
            <mesh geometry={geos.okappiki.momohiki} material={ghostMat} />
            <mesh geometry={geos.okappiki.hanten} material={ghostMat} />
            <mesh geometry={geos.okappiki.lanternGlow} material={wireMat} />
          </>
        );
      case 'kidoban':
        return (
          <>
            <mesh geometry={geos.kidoban.kimono} material={ghostMat} />
            <mesh geometry={geos.kidoban.chanchanko} material={ghostMat} />
            <mesh geometry={geos.kidoban.staff} material={wireMat} />
          </>
        );
      case 'yomawari':
        return (
          <>
            <mesh geometry={geos.yomawari.coat} material={ghostMat} />
            <mesh geometry={geos.yomawari.hood} material={ghostMat} />
            <mesh geometry={geos.yomawari.lanternGlow} material={wireMat} />
          </>
        );
      case 'kago':
        return (
          <>
            <mesh geometry={geos.kago.lacquerBody} material={ghostMat} />
            <mesh geometry={geos.kago.bambooBlind} material={wireMat} />
            <mesh geometry={geos.kago.goldTrim} material={wireMat} />
          </>
        );
      case 'hinomiYagura':
        return (
          <>
            <mesh geometry={geos.hinomiYagura.stoneBase} material={ghostMat} />
            <mesh geometry={geos.hinomiYagura.timberFrame} material={ghostMat} />
            <mesh geometry={geos.hinomiYagura.kawaraRoof} material={wireMat} />
          </>
        );
      case 'hashigo':
        return (
          <>
            <mesh geometry={geos.hashigo.rails} material={ghostMat} />
            <mesh geometry={geos.hashigo.rungs} material={wireMat} />
          </>
        );
      case 'hansho':
        return (
          <>
            <mesh geometry={geos.hansho.stoneBase} material={ghostMat} />
            <mesh geometry={geos.hansho.timberFrame} material={ghostMat} />
            <mesh geometry={geos.hansho.kawaraRoof} material={wireMat} />
            <mesh geometry={geos.hansho.bellBrass} material={wireMat} />
          </>
        );
      case 'kidoGate':
        return (
          <>
            <mesh geometry={geos.kidoGate.stoneBase} material={ghostMat} />
            <mesh geometry={geos.kidoGate.timberFrame} material={ghostMat} />
            <mesh geometry={geos.kidoGate.gateDoors} material={ghostMat} />
            <mesh geometry={geos.kidoGate.kawaraRoof} material={wireMat} />
          </>
        );
      case 'banya':
        return (
          <>
            <mesh geometry={geos.banya.stoneBase} material={ghostMat} />
            <mesh geometry={geos.banya.cedarWalls} material={ghostMat} />
            <mesh geometry={geos.banya.kawaraRoof} material={wireMat} />
          </>
        );
      case 'nagaya':
        return (
          <>
            <mesh geometry={geos.nagaya.stoneBase} material={ghostMat} />
            <mesh geometry={geos.nagaya.cedarWalls} material={ghostMat} />
            <mesh geometry={geos.nagaya.kawaraRoof} material={wireMat} />
          </>
        );
      case 'idobata':
        return (
          <>
            <mesh geometry={geos.idobata.stoneApron} material={ghostMat} />
            <mesh geometry={geos.idobata.wellCrib} material={ghostMat} />
            <mesh geometry={geos.idobata.timberFrame} material={wireMat} />
          </>
        );
      case 'suiro':
        return (
          <>
            <mesh geometry={geos.suiro.stoneBank} material={ghostMat} />
            <mesh geometry={geos.suiro.stoneCap} material={ghostMat} />
            <mesh geometry={geos.suiro.water} material={wireMat} />
          </>
        );
      case 'yanagi':
        return (
          <>
            <mesh geometry={geos.yanagi.trunk} material={ghostMat} />
            <mesh geometry={geos.yanagi.crown} material={ghostMat} />
            <mesh geometry={geos.yanagi.frondsMain} material={wireMat} />
          </>
        );
      case 'yakatabune':
        return (
          <>
            <mesh geometry={geos.yakatabune.hullWood} material={ghostMat} />
            <mesh geometry={geos.yakatabune.shojiScreens} material={ghostMat} />
            <mesh geometry={geos.yakatabune.roof} material={wireMat} />
          </>
        );
      case 'watashibune':
        return (
          <>
            <mesh geometry={geos.watashibune.hullWood} material={ghostMat} />
            <mesh geometry={geos.watashibune.planks} material={wireMat} />
            <mesh geometry={geos.watashibune.pole} material={wireMat} />
          </>
        );
      case 'chokibune':
        return (
          <>
            <mesh geometry={geos.chokibune.hullWood} material={ghostMat} />
            <mesh geometry={geos.chokibune.awning} material={wireMat} />
          </>
        );
      case 'shoka':
        return (
          <>
            <mesh geometry={geos.shoka.stoneBase} material={ghostMat} />
            <mesh geometry={geos.shoka.cedarWalls} material={ghostMat} />
            <mesh geometry={geos.shoka.norenIndigo} material={wireMat} />
            <mesh geometry={geos.shoka.kawaraRoof} material={wireMat} />
          </>
        );
      case 'daihachiguruma':
        return (
          <>
            <mesh geometry={geos.daihachiguruma.woodFrame} material={ghostMat} />
            <mesh geometry={geos.daihachiguruma.wheels} material={wireMat} />
            <mesh geometry={geos.daihachiguruma.cargoStraw} material={ghostMat} />
          </>
        );
      case 'ojizo':
        return (
          <>
            <mesh geometry={geos.ojizo.stoneBase} material={ghostMat} />
            <mesh geometry={geos.ojizo.jizoStone} material={ghostMat} />
            <mesh geometry={geos.ojizo.kawaraRoof} material={wireMat} />
          </>
        );
      case 'goyoChochin':
        return (
          <>
            <mesh geometry={geos.goyoChochin.stoneBase} material={ghostMat} />
            <mesh geometry={geos.goyoChochin.woodStand} material={ghostMat} />
            <mesh geometry={geos.goyoChochin.lanternGlow} material={wireMat} />
          </>
        );
      case 'sobaYatai':
        return (
          <>
            <mesh geometry={geos.sobaYatai.woodCart} material={ghostMat} />
            <mesh geometry={geos.sobaYatai.roof} material={wireMat} />
            <mesh geometry={geos.sobaYatai.lanternGlow} material={wireMat} />
          </>
        );
      case 'katsugiYatai':
        return (
          <>
            <mesh geometry={geos.katsugiYatai.cabinetWood} material={ghostMat} />
            <mesh geometry={geos.katsugiYatai.poleBamboo} material={wireMat} />
          </>
        );
      case 'furin':
        return (
          <>
            <mesh geometry={geos.furin.stoneBase} material={ghostMat} />
            <mesh geometry={geos.furin.woodStand} material={wireMat} />
          </>
        );
      case 'izakaya':
        return (
          <>
            <mesh geometry={geos.izakaya.stoneBase} material={ghostMat} />
            <mesh geometry={geos.izakaya.cedarWalls} material={ghostMat} />
            <mesh geometry={geos.izakaya.kawaraRoof} material={wireMat} />
            <mesh geometry={geos.izakaya.redLantern} material={wireMat} />
          </>
        );
      case 'ronin':
        return (
          <>
            <mesh geometry={geos.ronin.hakama} material={ghostMat} />
            <mesh geometry={geos.ronin.haori} material={ghostMat} />
            <mesh geometry={geos.ronin.katana} material={wireMat} />
          </>
        );
      case 'machiisha':
        return (
          <>
            <mesh geometry={geos.machiisha.kimono} material={ghostMat} />
            <mesh geometry={geos.machiisha.jittoku} material={ghostMat} />
            <mesh geometry={geos.machiisha.medicineBox} material={wireMat} />
          </>
        );
      case 'gyoshonin':
        return (
          <>
            <mesh geometry={geos.gyoshonin.hanten} material={ghostMat} />
            <mesh geometry={geos.gyoshonin.pole} material={wireMat} />
            <mesh geometry={geos.gyoshonin.baskets} material={wireMat} />
          </>
        );
      case 'hikyaku':
        return (
          <>
            <mesh geometry={geos.hikyaku.coat} material={ghostMat} />
            <mesh geometry={geos.hikyaku.pole} material={wireMat} />
            <mesh geometry={geos.hikyaku.dispatchBox} material={wireMat} />
          </>
        );
      case 'hayakago':
        return (
          <>
            <mesh geometry={geos.hayakago.bearerWear} material={ghostMat} />
            <mesh geometry={geos.hayakago.kagoFrame} material={ghostMat} />
            <mesh geometry={geos.hayakago.kagoStraw} material={wireMat} />
            <mesh geometry={geos.hayakago.poleWood} material={wireMat} />
          </>
        );
      case 'shokunin':
        return (
          <>
            <mesh geometry={geos.shokunin.shirt} material={ghostMat} />
            <mesh geometry={geos.shokunin.haragake} material={ghostMat} />
            <mesh geometry={geos.shokunin.toolsWood} material={wireMat} />
          </>
        );
      case 'akutokuShonin':
        return (
          <>
            <mesh geometry={geos.akutokuShonin.kimono} material={ghostMat} />
            <mesh geometry={geos.akutokuShonin.haori} material={ghostMat} />
            <mesh geometry={geos.akutokuShonin.bribeBox} material={wireMat} />
          </>
        );
      case 'akudaikan':
        return (
          <>
            <mesh geometry={geos.akudaikan.hakama} material={ghostMat} />
            <mesh geometry={geos.akudaikan.coat} material={ghostMat} />
            <mesh geometry={geos.akudaikan.fan} material={wireMat} />
          </>
        );
      case 'komedawara':
        return (
          <>
            <mesh geometry={geos.komedawara.strawBales} material={ghostMat} />
            <mesh geometry={geos.komedawara.ropes} material={wireMat} />
          </>
        );
      case 'sendo':
        return (
          <>
            <mesh geometry={geos.sendo.hanten} material={ghostMat} />
            <mesh geometry={geos.sendo.leggings} material={ghostMat} />
            <mesh geometry={geos.sendo.oarWood} material={wireMat} />
          </>
        );
      case 'rojinMale':
        return (
          <>
            <mesh geometry={geos.rojinMale.kimono} material={ghostMat} />
            <mesh geometry={geos.rojinMale.vest} material={ghostMat} />
            <mesh geometry={geos.rojinMale.cane} material={wireMat} />
          </>
        );
      case 'rojinFemale':
        return (
          <>
            <mesh geometry={geos.rojinFemale.kimono} material={ghostMat} />
            <mesh geometry={geos.rojinFemale.apron} material={ghostMat} />
            <mesh geometry={geos.rojinFemale.cane} material={wireMat} />
          </>
        );
      case 'mizuchayaGirl':
        return (
          <>
            <mesh geometry={geos.mizuchayaGirl.kimono} material={ghostMat} />
            <mesh geometry={geos.mizuchayaGirl.apron} material={ghostMat} />
            <mesh geometry={geos.mizuchayaGirl.tray} material={wireMat} />
          </>
        );
      case 'geisha':
        return (
          <>
            <mesh geometry={geos.geisha.kimono} material={ghostMat} />
            <mesh geometry={geos.geisha.obiGold} material={wireMat} />
            <mesh geometry={geos.geisha.shamisenWood} material={wireMat} />
          </>
        );
      case 'oiran':
        return (
          <>
            <mesh geometry={geos.oiran.uchikake} material={ghostMat} />
            <mesh geometry={geos.oiran.obiGold} material={wireMat} />
            <mesh geometry={geos.oiran.kanzashi} material={wireMat} />
          </>
        );
      case 'ojochu':
        return (
          <>
            <mesh geometry={geos.ojochu.kimono} material={ghostMat} />
            <mesh geometry={geos.ojochu.obi} material={ghostMat} />
            <mesh geometry={geos.ojochu.tray} material={wireMat} />
          </>
        );
      case 'onnakamiyui':
        return (
          <>
            <mesh geometry={geos.onnakamiyui.kimono} material={ghostMat} />
            <mesh geometry={geos.onnakamiyui.kitBox} material={wireMat} />
            <mesh geometry={geos.onnakamiyui.comb} material={wireMat} />
          </>
        );
      case 'ojosama':
        return (
          <>
            <mesh geometry={geos.ojosama.kimonoGold} material={ghostMat} />
            <mesh geometry={geos.ojosama.parasolCanopy} material={wireMat} />
            <mesh geometry={geos.ojosama.parasolFrame} material={wireMat} />
          </>
        );
      case 'tenshukaku':
        return (
          <>
            <mesh geometry={geos.tenshukaku.ishigaki} material={ghostMat} />
            <mesh geometry={geos.tenshukaku.shikkuiWalls} material={ghostMat} />
            <mesh geometry={geos.tenshukaku.kawaraRoof} material={wireMat} />
            <mesh geometry={geos.tenshukaku.goldShachihoko} material={wireMat} />
          </>
        );
      case 'tonosama':
        return (
          <>
            <mesh geometry={geos.tonosama.hakamaGold} material={ghostMat} />
            <mesh geometry={geos.tonosama.kimonoPurple} material={ghostMat} />
            <mesh geometry={geos.tonosama.lacquer} material={wireMat} />
          </>
        );
      case 'nagakamishimo':
        return (
          <>
            <mesh geometry={geos.nagakamishimo.kamishimoAsagi} material={ghostMat} />
            <mesh geometry={geos.nagakamishimo.hair} material={wireMat} />
          </>
        );
      case 'roju':
        return (
          <>
            <mesh geometry={geos.roju.hakamaGold} material={ghostMat} />
            <mesh geometry={geos.roju.coatPurple} material={ghostMat} />
            <mesh geometry={geos.roju.hairGrey} material={wireMat} />
          </>
        );
      case 'bugyosho':
        return (
          <>
            <mesh geometry={geos.bugyosho.stoneBase} material={ghostMat} />
            <mesh geometry={geos.bugyosho.gravelCourtyard} material={ghostMat} />
            <mesh geometry={geos.bugyosho.cedarWalls} material={ghostMat} />
            <mesh geometry={geos.bugyosho.kawaraRoof} material={wireMat} />
          </>
        );
      case 'obugyosama':
        return (
          <>
            <mesh geometry={geos.obugyosama.kamishimoAsagi} material={ghostMat} />
            <mesh geometry={geos.obugyosama.whiteCloth} material={wireMat} />
          </>
        );
      case 'kunoichi':
        return (
          <>
            <mesh geometry={geos.kunoichi.suit} material={ghostMat} />
            <mesh geometry={geos.kunoichi.crimsonTrim} material={wireMat} />
            <mesh geometry={geos.kunoichi.hair} material={wireMat} />
          </>
        );
      case 'tera':
        return (
          <>
            <mesh geometry={geos.tera.stoneBase} material={ghostMat} />
            <mesh geometry={geos.tera.cedarWalls} material={ghostMat} />
            <mesh geometry={geos.tera.kawaraRoof} material={wireMat} />
          </>
        );
      case 'boseki':
        return (
          <>
            <mesh geometry={geos.boseki.stoneMain} material={ghostMat} />
            <mesh geometry={geos.boseki.bambooVase} material={wireMat} />
          </>
        );
      case 'haka':
        return (
          <>
            <mesh geometry={geos.haka.stoneCurb} material={ghostMat} />
            <mesh geometry={geos.haka.monument} material={ghostMat} />
            <mesh geometry={geos.haka.sotoba} material={wireMat} />
          </>
        );
      case 'tanbo':
        return (
          <>
            <mesh geometry={geos.tanbo.azeSoil} material={ghostMat} />
            <mesh geometry={geos.tanbo.waterBasin} material={ghostMat} />
            <mesh geometry={geos.tanbo.riceRows} material={wireMat} />
          </>
        );
      case 'hatago':
        return (
          <>
            <mesh geometry={geos.hatago.stoneBase} material={ghostMat} />
            <mesh geometry={geos.hatago.cedarWalls} material={ghostMat} />
            <mesh geometry={geos.hatago.kawaraRoof} material={wireMat} />
          </>
        );
      case 'mago':
        return (
          <>
            <mesh geometry={geos.mago.magoCloth} material={ghostMat} />
            <mesh geometry={geos.mago.strawGear} material={wireMat} />
            <mesh geometry={geos.mago.horseCoat} material={ghostMat} />
          </>
        );
      case 'komatsunagi':
        return (
          <>
            <mesh geometry={geos.komatsunagi.stoneBase} material={ghostMat} />
            <mesh geometry={geos.komatsunagi.woodFrame} material={wireMat} />
          </>
        );
      case 'umatsunagiIshi':
        return (
          <>
            <mesh geometry={geos.umatsunagiIshi.stoneBase} material={ghostMat} />
            <mesh geometry={geos.umatsunagiIshi.stonePillar} material={wireMat} />
          </>
        );
      case 'sanmon':
        return (
          <>
            <mesh geometry={geos.sanmon.stoneBase} material={ghostMat} />
            <mesh geometry={geos.sanmon.cedarWalls} material={ghostMat} />
            <mesh geometry={geos.sanmon.kawaraRoof} material={wireMat} />
          </>
        );
      case 'shoro':
        return (
          <>
            <mesh geometry={geos.shoro.stoneBase} material={ghostMat} />
            <mesh geometry={geos.shoro.cedarWalls} material={ghostMat} />
            <mesh geometry={geos.shoro.bellBronze} material={ghostMat} />
            <mesh geometry={geos.shoro.kawaraRoof} material={wireMat} />
          </>
        );
      case 'bousan':
        return (
          <>
            <mesh geometry={geos.bousan.koromo} material={ghostMat} />
            <mesh geometry={geos.bousan.kesa} material={wireMat} />
            <mesh geometry={geos.bousan.staffWood} material={wireMat} />
          </>
        );
      case 'kashi':
        return (
          <>
            <mesh geometry={geos.kashi.stoneBase} material={ghostMat} />
            <mesh geometry={geos.kashi.woodPilings} material={wireMat} />
            <mesh geometry={geos.kashi.deckPlanks} material={ghostMat} />
            <mesh geometry={geos.kashi.strawBales} material={wireMat} />
          </>
        );
      case 'watashiba':
        return (
          <>
            <mesh geometry={geos.watashiba.stoneBase} material={ghostMat} />
            <mesh geometry={geos.watashiba.cedarFrame} material={ghostMat} />
            <mesh geometry={geos.watashiba.deckPlanks} material={ghostMat} />
            <mesh geometry={geos.watashiba.kawaraRoof} material={wireMat} />
          </>
        );
      case 'funayado':
        return (
          <>
            <mesh geometry={geos.funayado.stoneBase} material={ghostMat} />
            <mesh geometry={geos.funayado.cedarWalls} material={ghostMat} />
            <mesh geometry={geos.funayado.kawaraRoof} material={wireMat} />
          </>
        );
    }
  };

  return (
    <group position={position}>
      <group rotation={[0, rotationY, 0]} scale={previewScale}>{renderMeshes()}</group>
      {/* 地面ターゲット枠 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <ringGeometry args={[0.55, 0.7, 4]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

// === 各種3Dオブジェクトのコンポーネント ===

function Tree({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().tree, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.trunk} material={mats.bark} castShadow receiveShadow />
      <mesh geometry={geos.canopyMain} material={mats.leafRound} castShadow receiveShadow />
      <mesh geometry={geos.canopyHighlight} material={mats.leafHighlight} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.5, 0]}>
          <boxGeometry args={[2.22, 3.05, 2.22]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

function ConeTree({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().coneTree, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.trunk} material={mats.barkDark} castShadow receiveShadow />
      <mesh geometry={geos.foliageMain} material={mats.leafPine} castShadow receiveShadow />
      <mesh geometry={geos.foliageTip} material={mats.leafPineTip} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.85, 0]}>
          <boxGeometry args={[2.16, 3.75, 2.16]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

function Stone({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().stone, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.main} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.moss} material={mats.stoneMossy} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[1.3, 1.05, 1.3]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

function FaceStone({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().faceStone, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.body} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.light} material={mats.stoneLight} castShadow receiveShadow />
      <mesh geometry={geos.moss} material={mats.stoneMossy} castShadow receiveShadow />
      <mesh geometry={geos.dark} material={mats.stoneDark} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.85, 0]}>
          <boxGeometry args={[1.48, 1.72, 1.32]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

function Pond({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().pond, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.soilBed} material={mats.soil} receiveShadow />
      <mesh geometry={geos.stoneRim} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.mossRim} material={mats.stoneMossy} castShadow receiveShadow />
      <mesh geometry={geos.water} material={mats.waterPond} receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.2, 0]}>
          <boxGeometry args={[4.3, 0.42, 4.3]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

function River({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().river, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.soilBed} material={mats.soil} receiveShadow />
      <mesh geometry={geos.stoneBank} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.mossBank} material={mats.stoneMossy} castShadow receiveShadow />
      <mesh geometry={geos.water} material={mats.waterRiver} receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.16, 0.5]}>
          <boxGeometry args={[5.4, 0.34, 6.2]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

function Lantern({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().lantern, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneMain} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.stoneLight} material={mats.stoneLight} castShadow receiveShadow />
      <mesh geometry={geos.stoneMoss} material={mats.stoneMossy} castShadow receiveShadow />
      <mesh geometry={geos.glowCore} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <pointLight
          position={[0, 1.68, 0]}
          color="#ffb84d"
          intensity={timeOfDay === 'night' ? 3.0 : 1.3}
          distance={7}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.35, 0]}>
          <boxGeometry args={[1.22, 2.75, 1.22]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

function Bridge({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().bridge, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneAbutment} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.beams} material={mats.barkDark} castShadow receiveShadow />
      <mesh geometry={geos.planks} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.rails} material={mats.lacquer} castShadow receiveShadow />
      <mesh geometry={geos.brassCaps} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.65, 0]}>
          <boxGeometry args={[3.35, 1.35, 1.48]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

function Hill({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().hill, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.soilBase} material={mats.soil} castShadow receiveShadow />
      <mesh geometry={geos.grassTop} material={mats.grass} castShadow receiveShadow />
      <mesh geometry={geos.rockOutcrops} material={mats.stoneMossy} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.96, 0]}>
          <boxGeometry args={[3.76, 1.96, 3.76]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 10. 枯山水 (Karesansui)
function Karesansui({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().karesansui, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.frame} material={mats.barkDark} castShadow receiveShadow />
      <mesh geometry={geos.sand} material={mats.sandRaked} receiveShadow />
      <mesh geometry={geos.rocks} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.moss} material={mats.stoneMossy} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.48, 0]}>
          <boxGeometry args={[4.02, 0.98, 2.98]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 11. 東屋 (Azumaya)
function Azumaya({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().azumaya, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.woodDeck} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.pillars} material={mats.barkDark} castShadow receiveShadow />
      <mesh geometry={geos.roof} material={mats.thatchRoof} castShadow receiveShadow />
      <mesh geometry={geos.finial} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.66, 0]}>
          <boxGeometry args={[3.04, 3.36, 3.04]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 12. 鹿威し (Shishi-odoshi - 竹筒の周期動作アニメーション付き)
function Shishiodoshi({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().shishiodoshi, []);
  const rockerRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!rockerRef.current) return;
    const cycle = clock.getElapsedTime() % 4.5;
    let angle = -0.34; // 待機時は後ろ傾き
    if (cycle < 2.8) {
      // 水が溜まるにつれ少しずつ前へ傾く
      const fill = cycle / 2.8;
      angle = -0.34 + fill * 0.22;
    } else if (cycle < 3.15) {
      // 前方へ勢いよく倒れ込む
      const p = (cycle - 2.8) / 0.35;
      angle = -0.12 + p * 0.62;
    } else if (cycle < 3.55) {
      // 受け石に当たって反動で戻る
      const p = (cycle - 3.15) / 0.4;
      angle = 0.5 - p * 0.88;
    } else {
      // 微振動で落ち着く
      const p = (cycle - 3.55) / 0.95;
      angle = -0.34 + Math.sin(p * Math.PI * 3) * 0.05 * (1 - p);
    }
    rockerRef.current.rotation.x = angle;
  });

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBasin} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.moss} material={mats.stoneMossy} castShadow receiveShadow />
      <mesh geometry={geos.water} material={mats.waterPond} receiveShadow />
      <mesh geometry={geos.bambooFrame} material={mats.bambooAged} castShadow receiveShadow />
      <mesh
        ref={rockerRef}
        position={[0, 0.56, 0.06]}
        geometry={geos.rockerTube}
        material={mats.bambooGreen}
        castShadow
        receiveShadow
      />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.52, 0]}>
          <boxGeometry args={[1.22, 1.06, 1.22]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 13. 竹垣 (Bamboo Fence)
function BambooFence({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().bambooFence, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.postsAndRails} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.slats} material={mats.bambooGreen} castShadow receiveShadow />
      <mesh geometry={geos.ropes} material={mats.ropeBlack} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.74, 0]}>
          <boxGeometry args={[2.5, 1.5, 0.36]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 14. 竹藪 (Bamboo Grove)
function BambooGrove({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().bambooGrove, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.soilBase} material={mats.soil} castShadow receiveShadow />
      <mesh geometry={geos.mossBase} material={mats.stoneMossy} castShadow receiveShadow />
      <mesh geometry={geos.stalks} material={mats.bambooGreen} castShadow receiveShadow />
      <mesh geometry={geos.leaves} material={mats.bambooLeaf} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.88, 0]}>
          <boxGeometry args={[2.36, 3.82, 2.36]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 15. 石畳 (延段・切石敷き通路)
function Ishidatami({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().ishidatami, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.bed} material={mats.soil} receiveShadow />
      <mesh geometry={geos.curb} material={mats.stoneDark} castShadow receiveShadow />
      <mesh geometry={geos.slabsMain} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.slabsLight} material={mats.stoneLight} castShadow receiveShadow />
      <mesh geometry={geos.moss} material={mats.stoneMossy} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.08, 0]}>
          <boxGeometry args={[2.48, 0.18, 1.44]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 16. 海鼠壁（瓦屋根付き・武家屋敷塀・可変幅＆90度入隅出隅対応）
interface NamakoCornerInfo {
  leftEnd: WallEndStyle;
  rightEnd: WallEndStyle;
  drawLeftHip: boolean;
  drawRightHip: boolean;
}

function NamakoWall({
  position,
  rotation,
  scale,
  wallLength = 4.0,
  cornerInfo,
  isDragging,
  isSelected,
  onPointerDown,
  interactive,
}: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const leftEnd: WallEndStyle = cornerInfo?.leftEnd ?? 'free';
  const rightEnd: WallEndStyle = cornerInfo?.rightEnd ?? 'free';
  const drawLeftHip = Boolean(cornerInfo?.drawLeftHip);
  const drawRightHip = Boolean(cornerInfo?.drawRightHip);

  const geos = useMemo(
    () => getNamakoWallGeometries(wallLength, leftEnd, rightEnd, drawLeftHip, drawRightHip),
    [wallLength, leftEnd, rightEnd, drawLeftHip, drawRightHip]
  );

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.namakoLower} material={mats.namako} castShadow receiveShadow />
      <mesh geometry={geos.shikkuiUpper} material={mats.shikkui} castShadow receiveShadow />
      <mesh geometry={geos.timberFrame} material={mats.barkDark} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.3, 0]}>
          <boxGeometry args={[wallLength + 0.28, 2.64, 1.62]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 17. 武家屋敷（海鼠壁腰壁・式台玄関・切妻本瓦葺・夜間障子点灯・横幅延長＆90度入隅出隅対応）
interface BukeYashikiCornerInfo {
  leftEnd: WallEndStyle;
  rightEnd: WallEndStyle;
  drawLeftHip: boolean;
  drawRightHip: boolean;
  leftJointOffset?: number;
  rightJointOffset?: number;
}

function BukeYashiki({
  position,
  rotation,
  scale,
  yashikiLength = 5.6,
  cornerInfo,
  isDragging,
  isSelected,
  onPointerDown,
  timeOfDay,
  interactive,
}: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const leftEnd: WallEndStyle = cornerInfo?.leftEnd ?? 'free';
  const rightEnd: WallEndStyle = cornerInfo?.rightEnd ?? 'free';
  const drawLeftHip = Boolean(cornerInfo?.drawLeftHip);
  const drawRightHip = Boolean(cornerInfo?.drawRightHip);
  const leftJointOffset: number | undefined = cornerInfo?.leftJointOffset;
  const rightJointOffset: number | undefined = cornerInfo?.rightJointOffset;

  const geos = useMemo(
    () =>
      getBukeYashikiGeometries(
        yashikiLength,
        leftEnd,
        rightEnd,
        drawLeftHip,
        drawRightHip,
        leftJointOffset,
        rightJointOffset
      ),
    [yashikiLength, leftEnd, rightEnd, drawLeftHip, drawRightHip, leftJointOffset, rightJointOffset]
  );
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.woodDeck} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.namakoBase} material={mats.namako} castShadow receiveShadow />
      <mesh geometry={geos.shikkuiWall} material={mats.shikkui} castShadow receiveShadow />
      <mesh geometry={geos.shojiLattice} material={isLit ? mats.shojiNight : mats.shojiDay} castShadow receiveShadow />
      <mesh geometry={geos.timberFrame} material={mats.barkDark} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      {isLit && (
        <pointLight
          position={[0, 1.55, 1.85]}
          color="#ffbe66"
          intensity={timeOfDay === 'night' ? 3.2 : 1.4}
          distance={8}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.85, 0.08]}>
          <boxGeometry args={[yashikiLength + 0.3, 3.74, 4.78]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 18. 菅笠を被った武士
function SamuraiHat({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().samuraiHat, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.hakama} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.kimono} material={mats.stoneDark} castShadow receiveShadow />
      <mesh geometry={geos.collar} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.katana} material={mats.lacquer} castShadow receiveShadow />
      <mesh geometry={geos.sugegasa} material={mats.strawHat} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.96, 0.04]}>
          <boxGeometry args={[0.98, 1.94, 0.98]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 19. 丁髷の武士
function SamuraiChonmage({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().samuraiChonmage, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.hakama} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.haori} material={mats.stoneDark} castShadow receiveShadow />
      <mesh geometry={geos.collar} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.katana} material={mats.lacquer} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.92, 0.04]}>
          <boxGeometry args={[0.88, 1.86, 0.88]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 20. 大名
function Daimyo({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().daimyo, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.hakama} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.kamishimo} material={mats.clothGoldBrocade} castShadow receiveShadow />
      <mesh geometry={geos.collar} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.katana} material={mats.lacquer} castShadow receiveShadow />
      <mesh geometry={geos.fan} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.98, 0.04]}>
          <boxGeometry args={[1.02, 1.98, 0.92]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 21. お姫様
function Princess({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().princess, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.shoes} material={mats.lacquer} castShadow receiveShadow />
      <mesh geometry={geos.kimonoMain} material={mats.clothCrimson} castShadow receiveShadow />
      <mesh geometry={geos.kimonoInner} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.obiGold} material={mats.clothGoldBrocade} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.88, 0.02]}>
          <boxGeometry args={[0.84, 1.78, 0.72]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 22. 馬
function Horse({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().horse, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.coat} material={mats.horseCoat} castShadow receiveShadow />
      <mesh geometry={geos.maneTail} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.hooves} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.saddleCloth} material={mats.clothCrimson} castShadow receiveShadow />
      <mesh geometry={geos.saddleWood} material={mats.lacquer} castShadow receiveShadow />
      <mesh geometry={geos.tackGold} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.98, 0.1]}>
          <boxGeometry args={[0.78, 1.98, 2.38]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 23. 忍者
function Ninja({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().ninja, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.suit} material={mats.clothShinobi} castShadow receiveShadow />
      <mesh geometry={geos.hoodMask} material={mats.clothShinobi} castShadow receiveShadow />
      <mesh geometry={geos.armorBelt} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.ninjato} material={mats.lacquerBlack} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.92, 0.02]}>
          <boxGeometry args={[0.88, 1.86, 0.88]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 45. 同心（八丁堀の町方同心・藍紋付羽織＋朱房十手＋大小二本差し）
function Doshin({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().doshin, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.hakama} material={mats.stoneDark} castShadow receiveShadow />
      <mesh geometry={geos.haori} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.collar} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.katana} material={mats.lacquer} castShadow receiveShadow />
      <mesh geometry={geos.jutte} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.tassel} material={mats.clothCrimson} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.93, 0.08]}>
          <boxGeometry args={[0.9, 1.86, 0.96]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 46. 岡っ引き（御用聞き・藍半纏＋白鉢巻＋十手＋手提げ御用提灯）
function Okappiki({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().okappiki, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.momohiki} material={mats.stoneDark} castShadow receiveShadow />
      <mesh geometry={geos.hanten} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.headband} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.sash} material={mats.clothCrimson} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.jutte} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <pointLight
          position={[-0.31, 0.78, 0.46]}
          color="#ffbe66"
          intensity={timeOfDay === 'night' ? 1.4 : 0.6}
          distance={4.5}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.9, 0.14]}>
          <boxGeometry args={[0.9, 1.82, 0.96]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 47. 木戸番（町木戸の番太郎・茶綿入れ半纏＋頬被り＋六尺番棒＋番所提灯）
function Kidoban({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().kidoban, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.kimono} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.chanchanko} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.headscarf} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.staff} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.lanternFrame} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <pointLight
          position={[-0.31, 0.76, 0.4]}
          color="#ffbe66"
          intensity={timeOfDay === 'night' ? 1.4 : 0.6}
          distance={4.5}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.9, 0.08]}>
          <boxGeometry args={[0.92, 1.82, 0.88]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 48. 夜回り（火の用心・夜番頭巾＋墨刺子半纏＋拍子木＋夜間点灯夜回り提灯）
function Yomawari({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().yomawari, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.coat} material={mats.stoneDark} castShadow receiveShadow />
      <mesh geometry={geos.hood} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.trim} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.sash} material={mats.clothCrimson} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hyoshigi} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.lanternPole} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <pointLight
          position={[-0.29, 0.92, 0.56]}
          color="#ffbe66"
          intensity={timeOfDay === 'night' ? 1.8 : 0.8}
          distance={5.5}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.91, 0.16]}>
          <boxGeometry args={[0.9, 1.84, 1.02]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 49. 浪人（総髪＋茶羽織＋墨袴＋大小二本差し）
function Ronin({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().ronin, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.hakama} material={mats.stoneDark} castShadow receiveShadow />
      <mesh geometry={geos.haori} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.collar} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.katana} material={mats.lacquerBlack} castShadow receiveShadow />
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.92, 0.02]}>
          <boxGeometry args={[0.9, 1.86, 1.06]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 50. 町医者（十徳羽織＋白小袖＋朱漆薬箱＋総髪）
function Machiisha({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().machiisha, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.kimono} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.jittoku} material={mats.lacquerBlack} castShadow receiveShadow />
      <mesh geometry={geos.sash} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.medicineBox} material={mats.lacquer} castShadow receiveShadow />
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.91, 0.05]}>
          <boxGeometry args={[0.98, 1.84, 0.88]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 51. 行商人・物売り（藍半纏＋白前掛け＋竹笠＋前後天秤棒の荷籠）
function Gyoshonin({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().gyoshonin, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.momohiki} material={mats.stoneDark} castShadow receiveShadow />
      <mesh geometry={geos.hanten} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.apron} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.pole} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.baskets} material={mats.strawHat} castShadow receiveShadow />
      <mesh geometry={geos.rope} material={mats.ropeBlack} castShadow receiveShadow />
      <mesh geometry={geos.goods} material={mats.clothCrimson} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0.04, 0.94, 0]}>
          <boxGeometry args={[0.98, 1.9, 1.92]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 52. 飛脚（早飛脚）（尻端折り短半纏＋白鉢巻＋褌＋肩担ぎ御用状箱）
function Hikyaku({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().hikyaku, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.loincloth} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.coat} material={mats.clothShinobi} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.pole} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.dispatchBox} material={mats.lacquerBlack} castShadow receiveShadow />
      <mesh geometry={geos.cord} material={mats.clothCrimson} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0.04, 0.91, -0.14]}>
          <boxGeometry args={[0.92, 1.84, 1.54]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 53. 早駕籠と駕籠かき（前後2名の駕籠かき＋竹編み町早駕籠）
function Hayakago({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().hayakago, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.bearerWear} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.whiteCloth} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.poleWood} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.kagoFrame} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.kagoStraw} material={mats.strawHat} castShadow receiveShadow />
      <mesh geometry={geos.kagoCurtain} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.rope} material={mats.ropeBlack} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.86, 0]}>
          <boxGeometry args={[1.12, 1.74, 3.64]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 54. 職人（大工・左官・ねじり鉢巻＋藍腹掛け＋鋸/道具箱）
function Shokunin({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().shokunin, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.momohiki} material={mats.stoneDark} castShadow receiveShadow />
      <mesh geometry={geos.shirt} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.haragake} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.toolsWood} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.toolsIron} material={mats.ironDark} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.91, 0.02]}>
          <boxGeometry args={[0.98, 1.84, 1.06]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 55. 悪徳商人（越後屋など）（黒羽織＋茶着物＋金帯＋山吹色の菓子折）
function AkutokuShonin({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().akutokuShonin, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.kimono} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.haori} material={mats.lacquerBlack} castShadow receiveShadow />
      <mesh geometry={geos.obi} material={mats.clothGoldBrocade} castShadow receiveShadow />
      <mesh geometry={geos.collar} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.bribeBox} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.gold} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.91, 0.14]}>
          <boxGeometry args={[0.96, 1.84, 0.94]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 56. 悪代官（深紅袴＋黒漆羽織・金襴裃＋大髷＋開いた金扇）
function Akudaikan({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().akudaikan, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.hakama} material={mats.clothCrimson} castShadow receiveShadow />
      <mesh geometry={geos.coat} material={mats.lacquerBlack} castShadow receiveShadow />
      <mesh geometry={geos.goldTrim} material={mats.clothGoldBrocade} castShadow receiveShadow />
      <mesh geometry={geos.collar} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.katana} material={mats.lacquer} castShadow receiveShadow />
      <mesh geometry={geos.fan} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.95, 0.04]}>
          <boxGeometry args={[1.02, 1.92, 0.92]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 57. 米俵（三俵ピラミッド積み・俵縄・桟俵）
function Komedawara({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().komedawara, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.strawBales} material={mats.strawHat} castShadow receiveShadow />
      <mesh geometry={geos.endCaps} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.ropes} material={mats.ropeBlack} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.43, 0]}>
          <boxGeometry args={[1.0, 0.88, 0.9]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 58. 船頭（船漕ぎ）（藍半纏＋股引＋ねじり鉢巻＋長い櫓・棹）
function Sendo({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().sendo, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.leggings} material={mats.stoneDark} castShadow receiveShadow />
      <mesh geometry={geos.hanten} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.whiteCloth} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.oarWood} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.oarBlade} material={mats.agedCedar} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0.04, 0.94, 0.04]}>
          <boxGeometry args={[0.98, 1.9, 1.15]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 59. 老人（男・ご隠居）（渋着物＋茶ちゃんちゃんこ＋白髪＋髭＋杖）
function RojinMale({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().rojinMale, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.kimono} material={mats.stoneDark} castShadow receiveShadow />
      <mesh geometry={geos.vest} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.whiteCloth} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hairWhite} material={mats.stoneLight} castShadow receiveShadow />
      <mesh geometry={geos.cane} material={mats.bark} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0.02, 0.8, 0.06]}>
          <boxGeometry args={[0.84, 1.62, 0.72]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 60. 老人（女・おばあさん）（藍着物＋茶前掛け＋白髪丸髷＋杖）
function RojinFemale({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().rojinFemale, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.kimono} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.apron} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.whiteCloth} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hairWhite} material={mats.stoneLight} castShadow receiveShadow />
      <mesh geometry={geos.cane} material={mats.plank} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[-0.02, 0.76, 0.06]}>
          <boxGeometry args={[0.8, 1.54, 0.68]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 61. 水茶屋の看板娘（藍着物＋赤前掛け＋白襷＋黒漆お盆・湯呑み2客）
function MizuchayaGirl({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().mizuchayaGirl, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.kimono} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.apron} material={mats.clothCrimson} castShadow receiveShadow />
      <mesh geometry={geos.whiteCloth} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.tray} material={mats.lacquerBlack} castShadow receiveShadow />
      <mesh geometry={geos.cups} material={mats.stoneLight} castShadow receiveShadow />
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.82, 0.1]}>
          <boxGeometry args={[0.8, 1.66, 0.78]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 62. 芸者（紺着物＋朱金お太鼓帯＋抜き衣紋＋島田髷＋三味線）
function Geisha({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().geisha, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.shoes} material={mats.lacquerBlack} castShadow receiveShadow />
      <mesh geometry={geos.kimono} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.obiRed} material={mats.clothCrimson} castShadow receiveShadow />
      <mesh geometry={geos.obiGold} material={mats.clothGoldBrocade} castShadow receiveShadow />
      <mesh geometry={geos.whiteCloth} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.shamisenWood} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.shamisenBody} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.85, 0.02]}>
          <boxGeometry args={[0.84, 1.72, 0.68]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 63. 花魁・遊女（三枚歯黒漆高下駄＋豪華深紅打掛＋前結び俎板帯＋放射状金簪）
function Oiran({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().oiran, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.geta} material={mats.lacquerBlack} castShadow receiveShadow />
      <mesh geometry={geos.uchikake} material={mats.clothCrimson} castShadow receiveShadow />
      <mesh geometry={geos.kosode} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.obiGold} material={mats.clothGoldBrocade} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.kanzashi} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.97, 0.02]}>
          <boxGeometry args={[0.98, 1.96, 0.82]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 64. お女中・腰元（藍着物＋朱帯＋白足袋＋朱漆文箱お盆）
function Ojochu({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().ojochu, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.kimono} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.obi} material={mats.clothCrimson} castShadow receiveShadow />
      <mesh geometry={geos.whiteCloth} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.tray} material={mats.lacquer} castShadow receiveShadow />
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.8, 0.06]}>
          <boxGeometry args={[0.74, 1.62, 0.68]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 65. 女髪結い（藍着物＋白襷＋丸髷・木櫛＋黒漆梳道具箱）
function Onnakamiyui({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().onnakamiyui, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.kimono} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.obi} material={mats.stoneDark} castShadow receiveShadow />
      <mesh geometry={geos.whiteCloth} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.comb} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.kitBox} material={mats.lacquerBlack} castShadow receiveShadow />
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[-0.04, 0.82, 0.04]}>
          <boxGeometry args={[0.92, 1.66, 0.66]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 66. お姫様Ⅱ・お嬢様（金襴＆生成り白振袖＋藍帯＋紅白和傘）
function Ojosama({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().ojosama, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.shoes} material={mats.lacquer} castShadow receiveShadow />
      <mesh geometry={geos.kimonoGold} material={mats.clothGoldBrocade} castShadow receiveShadow />
      <mesh geometry={geos.kimonoIvory} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.sashIndigo} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.parasolCanopy} material={mats.clothCrimson} castShadow receiveShadow />
      <mesh geometry={geos.parasolFrame} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0.08, 1.01, 0]}>
          <boxGeometry args={[1.14, 2.04, 1.06]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 24. 駕籠（殿様用大名駕籠）
function Kago({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().kago, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.skids} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.lacquerBody} material={mats.lacquerBlack} castShadow receiveShadow />
      <mesh geometry={geos.bambooBlind} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.crimsonTrim} material={mats.clothCrimson} castShadow receiveShadow />
      <mesh geometry={geos.goldTrim} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.83, 0]}>
          <boxGeometry args={[1.14, 1.68, 3.5]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 25. 火の見櫓（江戸火消し見張り櫓・半鐘・提灯点灯）
function HinomiYagura({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().hinomiYagura, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.timberFrame} material={mats.barkDark} castShadow receiveShadow />
      <mesh geometry={geos.plankDeck} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      <mesh geometry={geos.bellBrass} material={mats.brass} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <pointLight
          position={[0.56, 5.25, 0.56]}
          color="#ffb84d"
          intensity={timeOfDay === 'night' ? 3.0 : 1.3}
          distance={7}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 3.24, 0]}>
          <boxGeometry args={[1.96, 6.52, 1.96]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 26. 梯子（木竹製立て掛け梯子）
function Hashigo({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().hashigo, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.rails} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.rungs} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.bindings} material={mats.ropeBlack} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.35, 0]}>
          <boxGeometry args={[0.68, 2.74, 0.86]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 27. 半鐘（町内独立型の火の見半鐘柱）
function Hansho({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().hansho, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.timberFrame} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.plankAccents} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      <mesh geometry={geos.bellBrass} material={mats.brass} castShadow receiveShadow />
      <mesh geometry={geos.ironTrim} material={mats.ironDark} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.74, 0]}>
          <boxGeometry args={[1.2, 3.5, 1.2]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 28. 木戸（江戸町木戸・潜り戸付き冠木門・夜間提灯点灯）
function KidoGate({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().kidoGate, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.timberFrame} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.gateDoors} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      <mesh geometry={geos.ironTrim} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <pointLight
          position={[0.95, 1.66, 0.45]}
          color="#ffb84d"
          intensity={timeOfDay === 'night' ? 2.4 : 1.0}
          distance={6}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.44, -0.1]}>
          <boxGeometry args={[3.26, 2.9, 1.24]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 29. 番屋（自身番屋・天水桶・刺股・夜間障子と高張提灯点灯）
function Banya({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().banya, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.cedarWalls} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.shikkuiTrim} material={mats.shikkui} castShadow receiveShadow />
      <mesh geometry={geos.woodDeck} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.shojiLattice} material={isLit ? mats.shojiNight : mats.shojiDay} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      <mesh geometry={geos.ironProps} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <pointLight
          position={[-0.6, 1.65, 1.45]}
          color="#ffbe66"
          intensity={timeOfDay === 'night' ? 2.8 : 1.2}
          distance={7}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0.04, 1.4, 0.14]}>
          <boxGeometry args={[3.42, 2.82, 2.74]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 30. 長屋（三軒棟割長屋・下見板壁・夜間格子障子点灯）
function Nagaya({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().nagaya, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.cedarWalls} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.shikkuiUpper} material={mats.shikkui} castShadow receiveShadow />
      <mesh geometry={geos.plankDeck} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.shojiLattice} material={isLit ? mats.shojiNight : mats.shojiDay} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      {isLit && (
        <pointLight
          position={[0, 1.38, 1.55]}
          color="#ffbe66"
          intensity={timeOfDay === 'night' ? 3.0 : 1.3}
          distance={8}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.5, 0.08]}>
          <boxGeometry args={[5.96, 3.04, 3.06]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 31. 井戸端（木組井桁・滑車釣瓶・たらい＆手桶）
function Idobata({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().idobata, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneApron} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.mossApron} material={mats.stoneMossy} castShadow receiveShadow />
      <mesh geometry={geos.wellCrib} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.timberFrame} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.water} material={mats.waterPond} receiveShadow />
      <mesh geometry={geos.ironHardware} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.rope} material={mats.ropeBlack} castShadow receiveShadow />
      <mesh geometry={geos.bambooTrim} material={mats.bambooAged} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.15, 0]}>
          <boxGeometry args={[2.08, 2.34, 2.08]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 32. 水路（江戸の石垣堀割水路・可変長・十字／T字／L字自動結合・係留杭・雁木対応）
function Suiro({
  position,
  rotation,
  scale,
  suiroLength = 4.0,
  junctionInfo,
  isDragging,
  isSelected,
  onPointerDown,
  interactive,
}: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(
    () => getSuiroGeometries(suiroLength, junctionInfo),
    [suiroLength, junctionInfo]
  );

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.soilBed} material={mats.soil} receiveShadow />
      <mesh geometry={geos.stoneBank} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.stoneCap} material={mats.stoneLight} castShadow receiveShadow />
      <mesh geometry={geos.mossBank} material={mats.stoneMossy} castShadow receiveShadow />
      <mesh geometry={geos.timberPilings} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.water} material={mats.waterRiver} receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.28, 0]}>
          <boxGeometry args={[3.52, 0.58, suiroLength + 0.08]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 33. 柳の木（水辺の枝垂れ柳）
function Yanagi({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().yanagi, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.trunk} material={mats.bark} castShadow receiveShadow />
      <mesh geometry={geos.branches} material={mats.barkDark} castShadow receiveShadow />
      <mesh geometry={geos.crown} material={mats.willowLeaf} castShadow receiveShadow />
      <mesh geometry={geos.frondsMain} material={mats.willowLeaf} castShadow receiveShadow />
      <mesh geometry={geos.frondsTip} material={mats.leafHighlight} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0.12, 1.78, 0]}>
          <boxGeometry args={[2.56, 3.6, 2.48]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 34. 屋形船（平底吃水線カット構造・夜間障子＆提灯点灯）
function Yakatabune({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().yakatabune, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.hullWood} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.deckPlanks} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.lacquerTrim} material={mats.lacquer} castShadow receiveShadow />
      <mesh geometry={geos.brassTrim} material={mats.brass} castShadow receiveShadow />
      <mesh geometry={geos.shojiScreens} material={isLit ? mats.shojiNight : mats.shojiDay} castShadow receiveShadow />
      <mesh geometry={geos.roof} material={mats.kawaraRoof} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <pointLight
          position={[0, 1.15, 0]}
          color="#ffbe66"
          intensity={timeOfDay === 'night' ? 2.6 : 1.1}
          distance={6.5}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.88, -0.05]}>
          <boxGeometry args={[1.68, 1.78, 4.65]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 35. 渡し船（平底吃水線カット構造・腰掛け板・竹竿）
function Watashibune({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().watashibune, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.hullWood} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.planks} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.strawMat} material={mats.strawHat} castShadow receiveShadow />
      <mesh geometry={geos.pole} material={mats.bambooAged} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.46, -0.05]}>
          <boxGeometry args={[1.28, 0.94, 3.45]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 36. 猪牙舟（細身快速艇・平底吃水線カット構造・日除け苫付き）
function Chokibune({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().chokibune, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.hullWood} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.planks} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.lacquerTrim} material={mats.lacquer} castShadow receiveShadow />
      <mesh geometry={geos.brassCap} material={mats.brass} castShadow receiveShadow />
      <mesh geometry={geos.awning} material={mats.strawHat} castShadow receiveShadow />
      <mesh geometry={geos.bambooHoops} material={mats.bambooAged} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.54, 0]}>
          <boxGeometry args={[0.98, 1.1, 3.85]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 37. 商家（暖簾付き・卯建・夜間格子障子点灯）
function Shoka({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().shoka, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.cedarWalls} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.shikkuiTrim} material={mats.shikkui} castShadow receiveShadow />
      <mesh geometry={geos.woodDeck} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.shojiLattice} material={isLit ? mats.shojiNight : mats.shojiDay} castShadow receiveShadow />
      <mesh geometry={geos.norenIndigo} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      {isLit && (
        <pointLight
          position={[0, 1.48, 1.45]}
          color="#ffbe66"
          intensity={timeOfDay === 'night' ? 3.1 : 1.3}
          distance={8}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.5, 0.08]}>
          <boxGeometry args={[3.94, 3.06, 3.04]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 38. 大八車（木製車輪・鉄輪・米俵積載）
function Daihachiguruma({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().daihachiguruma, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.woodFrame} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.wheels} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.ironRim} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.cargoStraw} material={mats.strawHat} castShadow receiveShadow />
      <mesh geometry={geos.rope} material={mats.ropeBlack} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.56, 0.1]}>
          <boxGeometry args={[1.38, 1.15, 2.52]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 39. お地蔵様・小祠（石造地蔵・赤前垂れ・木製祠）
function Ojizo({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().ojizo, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stoneMossy} castShadow receiveShadow />
      <mesh geometry={geos.jizoStone} material={mats.stoneLight} castShadow receiveShadow />
      <mesh geometry={geos.clothCrimson} material={mats.clothCrimson} castShadow receiveShadow />
      <mesh geometry={geos.shrineWood} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      <mesh geometry={geos.bambooVase} material={mats.bambooGreen} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.88, 0.04]}>
          <boxGeometry args={[1.34, 1.78, 1.28]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 40. 御用・高張提灯（自立型竿提灯・夜間点灯）
function GoyoChochin({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().goyoChochin, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.woodStand} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.ironTrim} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <pointLight
          position={[0, 1.98, 0.42]}
          color="#ffbe66"
          intensity={timeOfDay === 'night' ? 2.6 : 1.1}
          distance={7}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.28, 0.14]}>
          <boxGeometry args={[0.72, 2.58, 0.84]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 41. 蕎麦屋台（夜鷹そば・二八そば・提灯夜間点灯）
function SobaYatai({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().sobaYatai, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.woodCart} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.roof} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.noren} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.ironKettle} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.bowlsProps} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <pointLight
          position={[0.78, 1.66, 0.56]}
          color="#ffbe66"
          intensity={timeOfDay === 'night' ? 2.8 : 1.2}
          distance={7}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[-0.08, 1.15, 0.14]}>
          <boxGeometry args={[2.22, 2.34, 1.62]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 42. 担ぎ屋台（天秤棒・荷箱・小提灯夜間点灯）
function KatsugiYatai({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().katsugiYatai, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.poleBamboo} material={mats.bambooAged} castShadow receiveShadow />
      <mesh geometry={geos.cabinetWood} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.rope} material={mats.ropeBlack} castShadow receiveShadow />
      <mesh geometry={geos.ironTrim} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.propsCloth} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <pointLight
          position={[0.94, 1.06, 0.28]}
          color="#ffbe66"
          intensity={timeOfDay === 'night' ? 1.8 : 0.8}
          distance={5}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.72, 0.02]}>
          <boxGeometry args={[2.14, 1.48, 0.86]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 43. 風鈴（木製吊り台＋揺れる硝子風鈴・朱短冊）
function Furin({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().furin, []);
  const bellGroupRef = useRef<THREE.Group>(null);
  const phase = useMemo(() => (position[0] * 0.7 + position[2] * 1.1), [position[0], position[2]]);

  useFrame(({ clock }) => {
    const g = bellGroupRef.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    g.rotation.z = Math.sin(t * 2.1 + phase) * 0.08 + Math.sin(t * 4.5 + phase) * 0.03;
    g.rotation.x = Math.cos(t * 1.7 + phase) * 0.05;
  });

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.woodStand} material={mats.agedCedar} castShadow receiveShadow />
      <group ref={bellGroupRef} position={[0, 1.78, 0.22]}>
        <mesh geometry={geos.glassBell} material={mats.glassFurin} castShadow />
        <mesh geometry={geos.brassParts} material={mats.brass} castShadow />
        <mesh geometry={geos.tanzaku} material={mats.clothCrimson} castShadow />
      </group>
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.96, 0.08]}>
          <boxGeometry args={[0.62, 1.94, 0.68]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 44. 居酒屋・茶屋（赤提灯・紺暖簾・菰樽・縁台赤毛氈＆団子・徳利）
function Izakaya({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().izakaya, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.cedarWalls} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.shikkuiTrim} material={mats.shikkui} castShadow receiveShadow />
      <mesh geometry={geos.woodDeck} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.shojiLattice} material={isLit ? mats.shojiNight : mats.shojiDay} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      <mesh geometry={geos.clothIndigo} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.clothCrimson} material={mats.clothCrimson} castShadow receiveShadow />
      <mesh geometry={geos.sakeBarrels} material={mats.strawHat} castShadow receiveShadow />
      <mesh geometry={geos.rope} material={mats.ropeBlack} castShadow receiveShadow />
      <mesh geometry={geos.dangoTray} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.lacquerTray} material={mats.lacquerBlack} castShadow receiveShadow />
      <mesh geometry={geos.redLantern} material={isLit ? mats.redLanternNight : mats.redLanternDay} />
      {isLit && (
        <>
          <pointLight
            position={[0, 1.48, 1.38]}
            color="#ffbe66"
            intensity={timeOfDay === 'night' ? 2.6 : 1.1}
            distance={8}
            decay={2}
          />
          <pointLight
            position={[1.46, 1.62, 1.42]}
            color="#ff6a45"
            intensity={timeOfDay === 'night' ? 2.2 : 1.0}
            distance={6}
            decay={2}
          />
        </>
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.5, 0.14]}>
          <boxGeometry args={[4.28, 3.06, 3.24]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 67. 城・天守閣（石垣天守台・三層天守・金の鯱・夜間点灯）
function Tenshukaku({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().tenshukaku, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.ishigaki} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.shikkuiWalls} material={mats.shikkui} castShadow receiveShadow />
      <mesh geometry={geos.darkTimber} material={mats.barkDark} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      <mesh geometry={geos.goldShachihoko} material={mats.brass} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <>
          <pointLight
            position={[0, 6.1, 1.35]}
            color="#ffbe66"
            intensity={timeOfDay === 'night' ? 2.6 : 1.1}
            distance={10}
            decay={2}
          />
          <pointLight
            position={[0, 2.35, 2.65]}
            color="#ffbe66"
            intensity={timeOfDay === 'night' ? 2.2 : 1.0}
            distance={7}
            decay={2}
          />
        </>
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 4.05, 0.15]}>
          <boxGeometry args={[6.1, 8.2, 6.0]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 68. 殿様（江戸城正装・紫直垂＋金襴袴＋冠烏帽子＋中啓扇）
function Tonosama({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().tonosama, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.strawHat} castShadow receiveShadow />
      <mesh geometry={geos.hakamaGold} material={mats.clothGoldBrocade} castShadow receiveShadow />
      <mesh geometry={geos.kimonoPurple} material={mats.clothPurple} castShadow receiveShadow />
      <mesh geometry={geos.whiteCloth} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.lacquer} material={mats.lacquerBlack} castShadow receiveShadow />
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.98, 0.04]}>
          <boxGeometry args={[0.84, 1.98, 0.78]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 69. 裃・長裃姿の大名（浅葱色肩衣＋後方引きずり長袴）
function Nagakamishimo({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().nagakamishimo, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.whiteCloth} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.kamishimoAsagi} material={mats.clothAsagi} castShadow receiveShadow />
      <mesh geometry={geos.underKimono} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.lacquer} material={mats.lacquerBlack} castShadow receiveShadow />
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.88, -0.32]}>
          <boxGeometry args={[0.92, 1.78, 1.32]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 70. 老中・若年寄（紫長羽織＋金襴袴＋銀髪・白髭）
function Roju({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().roju, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.strawHat} castShadow receiveShadow />
      <mesh geometry={geos.hakamaGold} material={mats.clothGoldBrocade} castShadow receiveShadow />
      <mesh geometry={geos.coatPurple} material={mats.clothPurple} castShadow receiveShadow />
      <mesh geometry={geos.underKimono} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.whiteCloth} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hairGrey} material={mats.hairGrey} castShadow receiveShadow />
      <mesh geometry={geos.lacquer} material={mats.lacquerBlack} castShadow receiveShadow />
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.88, 0.02]}>
          <boxGeometry args={[0.84, 1.78, 0.78]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 71. 奉行所（お白洲・裁きの上段の間・紫幕・御用高張提灯）
function Bugyosho({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().bugyosho, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.gravelCourtyard} material={mats.sandRaked} receiveShadow />
      <mesh geometry={geos.strawMats} material={mats.strawHat} castShadow receiveShadow />
      <mesh geometry={geos.woodDeck} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.cedarWalls} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.shikkuiWalls} material={mats.shikkui} castShadow receiveShadow />
      <mesh geometry={geos.shojiLattice} material={isLit ? mats.shojiNight : mats.shojiDay} castShadow receiveShadow />
      <mesh geometry={geos.purpleCurtain} material={mats.clothPurple} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <>
          <pointLight
            position={[0, 1.85, -0.65]}
            color="#ffbe66"
            intensity={timeOfDay === 'night' ? 2.8 : 1.2}
            distance={9}
            decay={2}
          />
          <pointLight
            position={[0, 1.95, 2.55]}
            color="#ffbe66"
            intensity={timeOfDay === 'night' ? 2.4 : 1.0}
            distance={8}
            decay={2}
          />
        </>
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.8, 0.05]}>
          <boxGeometry args={[6.65, 3.65, 5.7]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 72. 旗本（お奉行様・浅葱色裃＋大小二本差し＋白扇）
function Obugyosama({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().obugyosama, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.strawHat} castShadow receiveShadow />
      <mesh geometry={geos.kamishimoAsagi} material={mats.clothAsagi} castShadow receiveShadow />
      <mesh geometry={geos.kimonoIndigo} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.whiteCloth} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.lacquer} material={mats.lacquerBlack} castShadow receiveShadow />
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.88, 0.02]}>
          <boxGeometry args={[0.84, 1.78, 0.78]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 73. くノ一（女忍者・漆黒忍び装束＋紅帯紐＋ポニーテール＋苦無）
function Kunoichi({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().kunoichi, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.shoes} material={mats.clothShinobi} castShadow receiveShadow />
      <mesh geometry={geos.suit} material={mats.clothShinobi} castShadow receiveShadow />
      <mesh geometry={geos.crimsonTrim} material={mats.clothCrimson} castShadow receiveShadow />
      <mesh geometry={geos.armorGuards} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.hair} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.84, -0.02]}>
          <boxGeometry args={[0.68, 1.7, 0.64]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 74. 寺（木造寺院本堂・石基壇・向拝・紫垂れ幕・常香炉）
function Tera({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().tera, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.woodDeck} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.cedarWalls} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.shojiLattice} material={isLit ? mats.shojiNight : mats.shojiDay} castShadow receiveShadow />
      <mesh geometry={geos.purpleCurtain} material={mats.clothPurple} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      <mesh geometry={geos.rope} material={mats.ropeBlack} castShadow receiveShadow />
      {isLit && (
        <pointLight
          position={[0, 3.15, 1.0]}
          color="#ffbe66"
          intensity={timeOfDay === 'night' ? 2.4 : 1.0}
          distance={9}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 2.75, 0.45]}>
          <boxGeometry args={[6.85, 5.55, 8.1]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 75. 墓石（三段石台・竿石・竹花立・供花）
function Boseki({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().boseki, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneMain} material={mats.stoneLight} castShadow receiveShadow />
      <mesh geometry={geos.stoneDark} material={mats.stoneDark} castShadow receiveShadow />
      <mesh geometry={geos.bambooVase} material={mats.bambooGreen} castShadow receiveShadow />
      <mesh geometry={geos.flowers} material={mats.leafHighlight} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.78, 0.08]}>
          <boxGeometry args={[1.0, 1.6, 1.15]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 76. 墓（石囲い墓所・玉砂利・墓碑・卒塔婆・墓前小灯籠）
function Haka({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().haka, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneCurb} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.gravelBed} material={mats.sandRaked} receiveShadow />
      <mesh geometry={geos.monument} material={mats.stoneLight} castShadow receiveShadow />
      <mesh geometry={geos.stoneDark} material={mats.stoneDark} castShadow receiveShadow />
      <mesh geometry={geos.sotoba} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.bambooVase} material={mats.bambooGreen} castShadow receiveShadow />
      <mesh geometry={geos.flowers} material={mats.leafHighlight} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <pointLight
          position={[-0.64, 0.74, 0.24]}
          color="#ffbe66"
          intensity={timeOfDay === 'night' ? 1.5 : 0.7}
          distance={4}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.05, 0]}>
          <boxGeometry args={[2.18, 2.15, 2.25]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 77. 田んぼ（畔道・水鏡・稲株・木製取水口）
function Tanbo({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().tanbo, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.azeSoil} material={mats.soil} castShadow receiveShadow />
      <mesh geometry={geos.azeGrass} material={mats.grass} castShadow receiveShadow />
      <mesh geometry={geos.waterBasin} material={mats.waterPond} receiveShadow />
      <mesh geometry={geos.riceRows} material={mats.ricePlant} castShadow receiveShadow />
      <mesh geometry={geos.sluiceWood} material={mats.plank} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.3, 0]}>
          <boxGeometry args={[4.7, 0.65, 4.7]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 78. 旅籠（街道沿いの二階建て木造宿屋・藍暖簾・高欄・夜間点灯）
function Hatago({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().hatago, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.cedarWalls} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.shikkuiWalls} material={mats.shikkui} castShadow receiveShadow />
      <mesh geometry={geos.shojiLattice} material={isLit ? mats.shojiNight : mats.shojiDay} castShadow receiveShadow />
      <mesh geometry={geos.norenIndigo} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.signPlank} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <pointLight
          position={[0.74, 1.65, 1.85]}
          color="#ffbe66"
          intensity={timeOfDay === 'night' ? 2.6 : 1.1}
          distance={8}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 2.08, -0.05]}>
          <boxGeometry args={[5.2, 4.2, 4.0]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 79. 馬子（菅笠の馬子が荷を積んだ駄馬を手綱で牽く一体型ユニット）
function Mago({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().mago, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.strawGear} material={mats.strawHat} castShadow receiveShadow />
      <mesh geometry={geos.magoCloth} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.leggings} material={mats.clothShinobi} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.horseCoat} material={mats.horseCoat} castShadow receiveShadow />
      <mesh geometry={geos.horseMane} material={mats.hairBlack} castShadow receiveShadow />
      <mesh geometry={geos.saddleWood} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.rope} material={mats.ropeBlack} castShadow receiveShadow />
      <mesh geometry={geos.crimsonTrim} material={mats.clothCrimson} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.96, 0]}>
          <boxGeometry args={[1.18, 1.96, 3.05]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 80. 駒つなぎ柵（宿場町・茶屋・商家軒先用の木製馬つなぎ柵＆水桶）
function Komatsunagi({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().komatsunagi, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.woodFrame} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.ironRings} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.rope} material={mats.ropeBlack} castShadow receiveShadow />
      <mesh geometry={geos.water} material={mats.waterPond} receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.6, 0.08]}>
          <boxGeometry args={[2.35, 1.24, 0.85]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 81. 馬つなぎ石（道端・神社入口の苔むした切石繋ぎ柱＋鍛鉄輪＋麻綱）
function UmatsunagiIshi({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().umatsunagiIshi, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stoneMossy} castShadow receiveShadow />
      <mesh geometry={geos.stonePillar} material={mats.stoneLight} castShadow receiveShadow />
      <mesh geometry={geos.ironRing} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.rope} material={mats.ropeBlack} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.54, 0.04]}>
          <boxGeometry args={[0.82, 1.12, 0.86]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 82. 寺の山門（二重屋根楼門・中央通り抜け可能・大提灯夜間点灯）
function Sanmon({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().sanmon, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.cedarWalls} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.shikkuiWalls} material={mats.shikkui} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      <mesh geometry={geos.rope} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <pointLight
          position={[0, 2.0, 1.05]}
          color="#ffbe66"
          intensity={timeOfDay === 'night' ? 2.4 : 1.0}
          distance={8}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 2.48, 0]}>
          <boxGeometry args={[5.8, 5.05, 3.55]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 83. 寺の鐘・鐘楼（石基壇＋四本転び柱＋梵鐘＋撞木・僧侶接近時に鐘撞き動作）
function Shoro({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive, animRefCallback }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().shoro, []);
  const shumokuGroupRef = useRef<THREE.Group | null>(null);
  const bellGroupRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    if (!animRefCallback) return;
    animRefCallback({ shumoku: shumokuGroupRef.current, bell: bellGroupRef.current });
    return () => animRefCallback(null);
  }, [animRefCallback]);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.cedarWalls} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      <group position={[0, 2.32, 0]} ref={bellGroupRef}>
        <mesh position={[0, -2.32, 0]} geometry={geos.bellBronze} material={mats.ironDark} castShadow receiveShadow />
      </group>
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      <group position={[0, 2.5, 0.82]} ref={shumokuGroupRef}>
        <mesh position={[0, -2.5, -0.82]} geometry={geos.shumoku} material={mats.plank} castShadow receiveShadow />
        <mesh position={[0, -2.5, -0.82]} geometry={geos.rope} material={mats.ropeBlack} castShadow receiveShadow />
      </group>
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 2.02, 0.1]}>
          <boxGeometry args={[3.3, 4.1, 3.45]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 84. 坊さん（墨染めの法衣・金襴袈裟・剃髪・錫杖・数珠）
function Bousan({ position, rotation, scale, isDragging, isSelected, onPointerDown, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().bousan, []);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.sandals} material={mats.strawHat} castShadow receiveShadow />
      <mesh geometry={geos.whiteCloth} material={mats.clothIvory} castShadow receiveShadow />
      <mesh geometry={geos.koromo} material={mats.clothShinobi} castShadow receiveShadow />
      <mesh geometry={geos.kesa} material={mats.clothGoldBrocade} castShadow receiveShadow />
      <mesh geometry={geos.skin} material={mats.skin} castShadow receiveShadow />
      <mesh geometry={geos.staffWood} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.brass} material={mats.brass} castShadow receiveShadow />
      <mesh geometry={geos.beads} material={mats.lacquerBlack} castShadow receiveShadow />
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.9, 0.04]}>
          <boxGeometry args={[0.8, 1.82, 0.65]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 85. 河岸（石垣護岸＋木製荷揚げ桟橋＋舫い杭＋米俵荷積み＋常夜灯）
function Kashi({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().kashi, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.woodPilings} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.deckPlanks} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.strawBales} material={mats.strawHat} castShadow receiveShadow />
      <mesh geometry={geos.ironRings} material={mats.ironDark} castShadow receiveShadow />
      <mesh geometry={geos.rope} material={mats.ropeBlack} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <pointLight
          position={[1.74, 1.56, -1.04]}
          color="#ffba5a"
          intensity={timeOfDay === 'night' ? 2.4 : 1.0}
          distance={7.5}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 0.96, 0]}>
          <boxGeometry args={[4.5, 2.02, 3.3]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 86. 渡し場（渡し舟発着木桟橋＋待合庇・腰掛けベンチ＋渡し賃立札＋常夜灯）
function Watashiba({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().watashiba, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.cedarFrame} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.deckPlanks} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      <mesh geometry={geos.shikkuiSign} material={mats.shikkui} castShadow receiveShadow />
      <mesh geometry={geos.clothCrimson} material={mats.clothCrimson} castShadow receiveShadow />
      <mesh geometry={geos.rope} material={mats.ropeBlack} castShadow receiveShadow />
      <mesh geometry={geos.lanternGlow} material={isLit ? mats.lanternGlowNight : mats.lanternGlowDay} />
      {isLit && (
        <pointLight
          position={[1.18, 1.5, -0.05]}
          color="#ffba5a"
          intensity={timeOfDay === 'night' ? 2.2 : 0.95}
          distance={7}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 1.24, 0.04]}>
          <boxGeometry args={[3.55, 2.52, 3.85]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

// 87. 船宿（川端二階建て木造船宿＋藍暖簾＋二階座敷障子＆高欄＋赤提灯＋艪・竿掛け）
function Funayado({ position, rotation, scale, isDragging, isSelected, onPointerDown, timeOfDay, interactive }: any) {
  const [hovered, setHovered] = useState(false);
  const mats = useMemo(() => getGardenMaterials(), []);
  const geos = useMemo(() => getGardenGeometries().funayado, []);
  const isLit = timeOfDay === 'evening' || timeOfDay === 'night';

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerOver={interactive ? () => setHovered(true) : undefined}
      onPointerOut={interactive ? () => setHovered(false) : undefined}
    >
      <mesh geometry={geos.stoneBase} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={geos.cedarWalls} material={mats.agedCedar} castShadow receiveShadow />
      <mesh geometry={geos.shikkuiWalls} material={mats.shikkui} castShadow receiveShadow />
      <mesh geometry={geos.shojiLattice} material={isLit ? mats.shojiNight : mats.shojiDay} castShadow receiveShadow />
      <mesh geometry={geos.deckPlanks} material={mats.plank} castShadow receiveShadow />
      <mesh geometry={geos.norenIndigo} material={mats.clothIndigo} castShadow receiveShadow />
      <mesh geometry={geos.clothCrimson} material={mats.clothCrimson} castShadow receiveShadow />
      <mesh geometry={geos.kawaraRoof} material={mats.kawaraRoof} castShadow receiveShadow />
      <mesh geometry={geos.redLanternGlow} material={isLit ? mats.redLanternNight : mats.redLanternDay} />
      {isLit && (
        <pointLight
          position={[0, 1.62, 1.65]}
          color="#ff8a4c"
          intensity={timeOfDay === 'night' ? 2.6 : 1.1}
          distance={8}
          decay={2}
        />
      )}
      {(isDragging || (interactive && hovered) || isSelected) && (
        <mesh position={[0, 2.04, -0.05]}>
          <boxGeometry args={[4.9, 4.12, 3.85]} />
          <meshBasicMaterial color={isSelected ? '#f59e0b' : '#ffffff'} wireframe transparent opacity={isSelected ? 0.9 : 0.45} />
        </mesh>
      )}
    </group>
  );
}

const ACTOR_HEAD_TOP_Y: Record<string, number> = {
  samuraiHat: 1.93,
  samuraiChonmage: 1.85,
  daimyo: 1.97,
  princess: 1.77,
  ninja: 1.82,
  horse: 1.97,
  doshin: 1.85,
  okappiki: 1.8,
  kidoban: 1.78,
  yomawari: 1.84,
  ronin: 1.85,
  machiisha: 1.84,
  gyoshonin: 1.92,
  hikyaku: 1.84,
  hayakago: 1.92,
  shokunin: 1.84,
  akutokuShonin: 1.85,
  akudaikan: 1.92,
  sendo: 1.8,
  rojinMale: 1.62,
  rojinFemale: 1.54,
  mizuchayaGirl: 1.64,
  geisha: 1.72,
  oiran: 1.94,
  ojochu: 1.62,
  onnakamiyui: 1.64,
  ojosama: 2.02,
  tonosama: 1.96,
  nagakamishimo: 1.76,
  roju: 1.76,
  obugyosama: 1.76,
  kunoichi: 1.68,
  mago: 1.9,
  bousan: 1.74,
};

function ActorHeadMarker({ headTopY }: { headTopY: number }) {
  const markerRef = useRef<THREE.Group>(null);
  const coneGeo = useMemo(() => new THREE.ConeGeometry(0.1, 0.2, 3), []);
  const wireGeo = useMemo(() => new THREE.EdgesGeometry(coneGeo), [coneGeo]);

  useEffect(() => {
    return () => {
      coneGeo.dispose();
      wireGeo.dispose();
    };
  }, [coneGeo, wireGeo]);

  useFrame(({ clock }) => {
    const g = markerRef.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    g.position.y = headTopY + Math.sin(t * 3.0) * 0.035;
    g.rotation.y = t * 1.4;
  });

  return (
    <group ref={markerRef} position={[0, headTopY, 0]}>
      <mesh geometry={coneGeo} rotation={[Math.PI, 0, 0]}>
        <meshStandardMaterial
          color="#f59e0b"
          emissive="#d97706"
          emissiveIntensity={0.45}
          roughness={0.3}
          metalness={0.2}
          flatShading
        />
      </mesh>
      <lineSegments geometry={wireGeo} rotation={[Math.PI, 0, 0]}>
        <lineBasicMaterial color="#fef3c7" transparent opacity={0.75} />
      </lineSegments>
    </group>
  );
}

// === 海鼠壁 90度接続・磁気スナップ計算ヘルパー ===
function getNamakoAxes(rotY: number) {
  return {
    ux: Math.cos(rotY),
    uz: -Math.sin(rotY),
    vx: Math.sin(rotY),
    vz: Math.cos(rotY),
  };
}

function getNamakoLength(obj: GardenObject, legacyDefault = 2.4): number {
  return clampNum(obj.length, 2.0, 24.0, legacyDefault);
}

function getBukeYashikiLength(obj: GardenObject, defaultWidth = 5.6): number {
  return clampNum(obj.length, 5.6, 24.0, defaultWidth);
}

function getSuiroLength(obj: GardenObject, defaultLength = 4.0): number {
  return clampNum(obj.length, 2.0, 24.0, defaultLength);
}

function computeNamakoCornerMap(objects: GardenObject[]): Record<string, NamakoCornerInfo> {
  const walls = objects.filter((o) => o.type === 'namakoWall');
  const result: Record<string, NamakoCornerInfo> = {};
  if (walls.length < 2) return result;

  const meta = walls.map((w) => {
    const scale = w.scale || 1.0;
    const len = getNamakoLength(w);
    const halfWorld = len * scale * 0.5;
    const axes = getNamakoAxes(w.rotation[1]);
    const lx = w.position[0] - axes.ux * halfWorld;
    const lz = w.position[2] - axes.uz * halfWorld;
    const rx = w.position[0] + axes.ux * halfWorld;
    const rz = w.position[2] + axes.uz * halfWorld;
    return { w, scale, len, halfWorld, ...axes, lx, lz, rx, rz };
  });

  for (const m of meta) {
    let leftEnd: WallEndStyle = 'free';
    let rightEnd: WallEndStyle = 'free';
    let drawLeftHip = false;
    let drawRightHip = false;

    const resolveEndpoint = (
      endX: number,
      endZ: number,
      outX: number,
      outZ: number,
      isLeft: boolean
    ) => {
      let bestStyle: WallEndStyle = 'free';
      let bestHip = false;
      let bestDist = Infinity;

      for (const other of meta) {
        if (other.w.id === m.w.id) continue;
        const tol = 0.58 * Math.min(m.scale, other.scale);

        // 1. 端点同士の90度入隅/出隅・180度直結チェック
        const candidates: { px: number; pz: number; intoX: number; intoZ: number }[] = [
          { px: other.lx, pz: other.lz, intoX: other.ux, intoZ: other.uz },
          { px: other.rx, pz: other.rz, intoX: -other.ux, intoZ: -other.uz },
        ];

        for (const c of candidates) {
          const dist = Math.hypot(endX - c.px, endZ - c.pz);
          if (dist < tol && dist < bestDist) {
            const dotOut = outX * c.intoX + outZ * c.intoZ;
            if (Math.abs(dotOut) < 0.18) {
              // 約90度のコーナー接続
              const projZ = m.vx * c.intoX + m.vz * c.intoZ;
              bestStyle = projZ > 0 ? 'turnPosZ' : 'turnNegZ';
              bestHip = m.w.id < other.w.id;
              bestDist = dist;
            } else if (dotOut > 0.92) {
              // 180度直結
              bestStyle = 'flush';
              bestHip = false;
              bestDist = dist;
            }
          }
        }

        // 2. T字接続（端点が他方の壁の側面へ90度に突き当たる場合）
        if (bestStyle === 'free') {
          const dx = endX - other.w.position[0];
          const dz = endZ - other.w.position[2];
          const t = dx * other.ux + dz * other.uz;
          const d = Math.abs(dx * other.vx + dz * other.vz);
          const dotAxis = Math.abs(m.ux * other.ux + m.uz * other.uz);
          if (
            Math.abs(t) < other.halfWorld - 0.32 * other.scale &&
            d < 0.48 * m.scale &&
            dotAxis < 0.18 &&
            d < bestDist
          ) {
            bestStyle = 'tee';
            bestHip = false;
            bestDist = d;
          }
        }
      }

      if (isLeft) {
        leftEnd = bestStyle;
        drawLeftHip = bestHip;
      } else {
        rightEnd = bestStyle;
        drawRightHip = bestHip;
      }
    };

    resolveEndpoint(m.lx, m.lz, -m.ux, -m.uz, true);
    resolveEndpoint(m.rx, m.rz, m.ux, m.uz, false);

    result[m.w.id] = { leftEnd, rightEnd, drawLeftHip, drawRightHip };
  }

  return result;
}

function snapNamakoWallDrag(
  dragged: GardenObject,
  rawX: number,
  rawZ: number,
  allObjects: GardenObject[]
): { x: number; z: number; rotY: number; snapPoint: [number, number] | null } {
  const others = allObjects.filter((o) => o.type === 'namakoWall' && o.id !== dragged.id);
  const baseRotY = dragged.rotation[1];
  if (others.length === 0) {
    return { x: rawX, z: rawZ, rotY: baseRotY, snapPoint: null };
  }

  const dScale = dragged.scale || 1.0;
  const dHalf = getNamakoLength(dragged) * dScale * 0.5;
  const dAxes = getNamakoAxes(baseRotY);

  let bestDist = 0.85;
  let bestResult: { x: number; z: number; rotY: number; snapPoint: [number, number] } | null = null;

  const snapAngleToTarget = (curRotY: number, targetRotY: number): number => {
    const candidates = [
      targetRotY,
      targetRotY + Math.PI * 0.5,
      targetRotY + Math.PI,
      targetRotY - Math.PI * 0.5,
    ];
    let bestA = curRotY;
    let bestDiff = 0.25; // 約14度以内なら正確な直角・平行へ吸着
    for (const c of candidates) {
      const diff = Math.atan2(Math.sin(curRotY - c), Math.cos(curRotY - c));
      if (Math.abs(diff) < bestDiff) {
        bestDiff = Math.abs(diff);
        bestA = c;
      }
    }
    return bestA;
  };

  for (const other of others) {
    const oScale = other.scale || 1.0;
    const oHalf = getNamakoLength(other) * oScale * 0.5;
    const oAxes = getNamakoAxes(other.rotation[1]);

    const otherEnds: [number, number][] = [
      [other.position[0] - oAxes.ux * oHalf, other.position[2] - oAxes.uz * oHalf],
      [other.position[0] + oAxes.ux * oHalf, other.position[2] + oAxes.uz * oHalf],
    ];

    for (const endSign of [-1, 1] as const) {
      const myEndX = rawX + dAxes.ux * dHalf * endSign;
      const myEndZ = rawZ + dAxes.uz * dHalf * endSign;

      // 1. 端点同士のスナップ
      for (const [ox, oz] of otherEnds) {
        const dist = Math.hypot(myEndX - ox, myEndZ - oz);
        if (dist < bestDist) {
          const snappedRotY = snapAngleToTarget(baseRotY, other.rotation[1]);
          const sAxes = getNamakoAxes(snappedRotY);
          const centerX = ox - sAxes.ux * dHalf * endSign;
          const centerZ = oz - sAxes.uz * dHalf * endSign;
          bestDist = dist;
          bestResult = { x: centerX, z: centerZ, rotY: snappedRotY, snapPoint: [ox, oz] };
        }
      }

      // 2. T字突き当てスナップ
      const dx = myEndX - other.position[0];
      const dz = myEndZ - other.position[2];
      const t = dx * oAxes.ux + dz * oAxes.uz;
      const perpDist = Math.abs(dx * oAxes.vx + dz * oAxes.vz);
      const dotAxis = Math.abs(dAxes.ux * oAxes.ux + dAxes.uz * oAxes.uz);
      if (Math.abs(t) < oHalf - 0.35 * oScale && perpDist < 0.62 && perpDist < bestDist && dotAxis < 0.24) {
        const snappedRotY = snapAngleToTarget(baseRotY, other.rotation[1]);
        const sAxes = getNamakoAxes(snappedRotY);
        const targetPtX = other.position[0] + oAxes.ux * t;
        const targetPtZ = other.position[2] + oAxes.uz * t;
        const centerX = targetPtX - sAxes.ux * dHalf * endSign;
        const centerZ = targetPtZ - sAxes.uz * dHalf * endSign;
        bestDist = perpDist;
        bestResult = { x: centerX, z: centerZ, rotY: snappedRotY, snapPoint: [targetPtX, targetPtZ] };
      }
    }
  }

  return bestResult ?? { x: rawX, z: rawZ, rotY: baseRotY, snapPoint: null };
}

// === 武家屋敷 90度接続・T字接続・直結・磁気スナップ計算ヘルパー ===
function computeBukeYashikiCornerMap(objects: GardenObject[]): Record<string, BukeYashikiCornerInfo> {
  const yashikis = objects.filter((o) => o.type === 'bukeYashiki');
  const result: Record<string, BukeYashikiCornerInfo> = {};
  if (yashikis.length < 2) return result;

  const meta = yashikis.map((w) => {
    const scale = w.scale || 1.0;
    const heightScale = w.heightScale ?? 1.0;
    const len = getBukeYashikiLength(w);
    const halfLocal = len * 0.5;
    const jointLocal = halfLocal - 2.05;
    const halfWorld = halfLocal * scale;
    const jointWorld = jointLocal * scale;
    const axes = getNamakoAxes(w.rotation[1]);
    const ridgeCX = w.position[0] + axes.vx * (-0.15 * scale);
    const ridgeCZ = w.position[2] + axes.vz * (-0.15 * scale);
    return {
      w,
      scale,
      heightScale,
      len,
      halfWorld,
      jointLocal,
      jointWorld,
      ...axes,
      ridgeCX,
      ridgeCZ,
      lx: ridgeCX - axes.ux * jointWorld,
      lz: ridgeCZ - axes.uz * jointWorld,
      rx: ridgeCX + axes.ux * jointWorld,
      rz: ridgeCZ + axes.uz * jointWorld,
      flx: ridgeCX - axes.ux * halfWorld,
      flz: ridgeCZ - axes.uz * halfWorld,
      frx: ridgeCX + axes.ux * halfWorld,
      frz: ridgeCZ + axes.uz * halfWorld,
    };
  });

  for (const m of meta) {
    let leftEnd: WallEndStyle = 'free';
    let rightEnd: WallEndStyle = 'free';
    let drawLeftHip = false;
    let drawRightHip = false;
    let leftJointOffset: number | undefined = undefined;
    let rightJointOffset: number | undefined = undefined;

    const resolveEndpoint = (isLeft: boolean) => {
      const endX = isLeft ? m.lx : m.rx;
      const endZ = isLeft ? m.lz : m.rz;
      const flushX = isLeft ? m.flx : m.frx;
      const flushZ = isLeft ? m.flz : m.frz;
      const outX = isLeft ? -m.ux : m.ux;
      const outZ = isLeft ? -m.uz : m.uz;

      let bestStyle: WallEndStyle = 'free';
      let bestHip = false;
      let bestJointOffset: number | undefined = undefined;
      let bestDist = Infinity;

      for (const other of meta) {
        if (other.w.id === m.w.id) continue;
        if (
          Math.abs(m.w.position[1] - other.w.position[1]) > 0.35 ||
          Math.abs(m.scale - other.scale) > 0.25 ||
          Math.abs(m.heightScale - other.heightScale) > 0.25
        ) {
          continue;
        }
        const minScale = Math.min(m.scale, other.scale);
        const tol = 1.25 * minScale;
        const dotAxis = m.ux * other.ux + m.uz * other.uz;

        // 1. 90度コーナー接続（入隅・出隅）
        if (Math.abs(dotAxis) < 0.18) {
          const det = m.uz * other.ux - m.ux * other.uz;
          let tm = (endX - m.ridgeCX) * m.ux + (endZ - m.ridgeCZ) * m.uz;
          let to = 0;
          if (Math.abs(det) > 0.05) {
            const dx = other.ridgeCX - m.ridgeCX;
            const dz = other.ridgeCZ - m.ridgeCZ;
            tm = (dz * other.ux - dx * other.uz) / det;
            to = (m.ux * dz - m.uz * dx) / det;
          }

          const candidates: { px: number; pz: number; intoX: number; intoZ: number }[] = [
            { px: other.lx, pz: other.lz, intoX: other.ux, intoZ: other.uz },
            { px: other.rx, pz: other.rz, intoX: -other.ux, intoZ: -other.uz },
          ];
          for (const c of candidates) {
            const dist = Math.hypot(endX - c.px, endZ - c.pz);
            const dotOut = outX * c.intoX + outZ * c.intoZ;
            if (dist < tol && dist < bestDist && Math.abs(dotOut) < 0.18) {
              const projZ = m.vx * c.intoX + m.vz * c.intoZ;
              bestStyle = projZ > 0 ? 'turnPosZ' : 'turnNegZ';
              bestHip = m.w.id < other.w.id;
              bestJointOffset = dist < 0.16 * minScale ? undefined : tm / m.scale;
              bestDist = dist;
            }
          }

          // 2. T字接続（一方の端が他方の長い屋敷の側面へ90度に突き当たる場合）
          if (bestStyle === 'free') {
            const endAtExpected = isLeft ? tm < 0 && Math.abs(tm + m.jointWorld) < tol : tm > 0 && Math.abs(tm - m.jointWorld) < tol;
            if (endAtExpected && Math.abs(to) < other.halfWorld - 1.35 * other.scale) {
              const ix = m.ridgeCX + m.ux * tm;
              const iz = m.ridgeCZ + m.uz * tm;
              const d = Math.hypot(endX - ix, endZ - iz);
              if (d < tol && d < bestDist) {
                bestStyle = 'tee';
                bestHip = false;
                bestJointOffset = d < 0.16 * minScale ? undefined : tm / m.scale;
                bestDist = d;
              }
            }
          }
        }

        // 3. 180度直結（軒先・棟ラインを揃えて横に延長連結）
        if (Math.abs(dotAxis) > 0.92) {
          const flushCandidates: { px: number; pz: number; intoX: number; intoZ: number }[] = [
            { px: other.flx, pz: other.flz, intoX: other.ux, intoZ: other.uz },
            { px: other.frx, pz: other.frz, intoX: -other.ux, intoZ: -other.uz },
          ];
          for (const c of flushCandidates) {
            const dist = Math.hypot(flushX - c.px, flushZ - c.pz);
            const dotOut = outX * c.intoX + outZ * c.intoZ;
            if (dist < 0.65 * minScale && dotOut > 0.92 && dist < bestDist) {
              bestStyle = 'flush';
              bestHip = false;
              bestJointOffset = undefined;
              bestDist = dist;
            }
          }
        }
      }

      if (isLeft) {
        leftEnd = bestStyle;
        drawLeftHip = bestHip;
        leftJointOffset = bestJointOffset;
      } else {
        rightEnd = bestStyle;
        drawRightHip = bestHip;
        rightJointOffset = bestJointOffset;
      }
    };

    resolveEndpoint(true);
    resolveEndpoint(false);

    result[m.w.id] = { leftEnd, rightEnd, drawLeftHip, drawRightHip, leftJointOffset, rightJointOffset };
  }

  return result;
}

function snapBukeYashikiDrag(
  dragged: GardenObject,
  rawX: number,
  rawZ: number,
  allObjects: GardenObject[]
): { x: number; z: number; rotY: number; snapPoint: [number, number] | null } {
  const others = allObjects.filter((o) => o.type === 'bukeYashiki' && o.id !== dragged.id);
  const baseRotY = dragged.rotation[1];
  if (others.length === 0) {
    return { x: rawX, z: rawZ, rotY: baseRotY, snapPoint: null };
  }

  const dScale = dragged.scale || 1.0;
  const dHalfLocal = getBukeYashikiLength(dragged) * 0.5;
  const dJointWorld = (dHalfLocal - 2.05) * dScale;
  const dHalfWorld = dHalfLocal * dScale;
  const dAxes = getNamakoAxes(baseRotY);
  const dRidgeX = rawX + dAxes.vx * (-0.15 * dScale);
  const dRidgeZ = rawZ + dAxes.vz * (-0.15 * dScale);

  let bestDist = 1.35 * dScale;
  let bestResult: { x: number; z: number; rotY: number; snapPoint: [number, number] } | null = null;

  const snapAngleToTarget = (curRotY: number, targetRotY: number): number => {
    const candidates = [
      targetRotY,
      targetRotY + Math.PI * 0.5,
      targetRotY + Math.PI,
      targetRotY - Math.PI * 0.5,
    ];
    let bestA = curRotY;
    let bestDiff = 0.28; // 約16度以内なら正確な直角・平行へ吸着
    for (const c of candidates) {
      const diff = Math.atan2(Math.sin(curRotY - c), Math.cos(curRotY - c));
      if (Math.abs(diff) < bestDiff) {
        bestDiff = Math.abs(diff);
        bestA = c;
      }
    }
    return bestA;
  };

  for (const other of others) {
    if (Math.abs(dragged.position[1] - other.position[1]) > 0.35) continue;
    const oScale = other.scale || 1.0;
    const oHalfLocal = getBukeYashikiLength(other) * 0.5;
    const oJointWorld = (oHalfLocal - 2.05) * oScale;
    const oHalfWorld = oHalfLocal * oScale;
    const oAxes = getNamakoAxes(other.rotation[1]);
    const oRidgeX = other.position[0] + oAxes.vx * (-0.15 * oScale);
    const oRidgeZ = other.position[2] + oAxes.vz * (-0.15 * oScale);

    const snappedRotY = snapAngleToTarget(baseRotY, other.rotation[1]);
    const sAxes = getNamakoAxes(snappedRotY);
    const dotAxis = Math.abs(sAxes.ux * oAxes.ux + sAxes.uz * oAxes.uz);

    if (dotAxis < 0.18) {
      // 直交角度：90度L字コーナー＆T字突き当てスナップ
      const otherCorners: [number, number][] = [
        [oRidgeX - oAxes.ux * oJointWorld, oRidgeZ - oAxes.uz * oJointWorld],
        [oRidgeX + oAxes.ux * oJointWorld, oRidgeZ + oAxes.uz * oJointWorld],
      ];

      for (const endSign of [-1, 1] as const) {
        const myJointX = dRidgeX + dAxes.ux * dJointWorld * endSign;
        const myJointZ = dRidgeZ + dAxes.uz * dJointWorld * endSign;

        // 1. コーナー基準点同士のスナップ（L字型接続）
        for (const [ox, oz] of otherCorners) {
          const dist = Math.hypot(myJointX - ox, myJointZ - oz);
          if (dist < bestDist) {
            const centerX = ox - sAxes.vx * (-0.15 * dScale) - sAxes.ux * dJointWorld * endSign;
            const centerZ = oz - sAxes.vz * (-0.15 * dScale) - sAxes.uz * dJointWorld * endSign;
            bestDist = dist;
            bestResult = { x: centerX, z: centerZ, rotY: snappedRotY, snapPoint: [ox, oz] };
          }
        }

        // 2. T字接続スナップ（相手の棟ラインへ垂直に吸着）
        const dx = myJointX - oRidgeX;
        const dz = myJointZ - oRidgeZ;
        const t = dx * oAxes.ux + dz * oAxes.uz;
        const perpDist = Math.abs(dx * oAxes.vx + dz * oAxes.vz);
        if (Math.abs(t) < oHalfWorld - 1.35 * oScale && perpDist < 1.05 * dScale && perpDist < bestDist) {
          const targetPtX = oRidgeX + oAxes.ux * t;
          const targetPtZ = oRidgeZ + oAxes.uz * t;
          const centerX = targetPtX - sAxes.vx * (-0.15 * dScale) - sAxes.ux * dJointWorld * endSign;
          const centerZ = targetPtZ - sAxes.vz * (-0.15 * dScale) - sAxes.uz * dJointWorld * endSign;
          bestDist = perpDist;
          bestResult = { x: centerX, z: centerZ, rotY: snappedRotY, snapPoint: [targetPtX, targetPtZ] };
        }
      }
    } else if (dotAxis > 0.92) {
      // 平行角度：180度端面直結スナップ
      const otherFlushEnds: [number, number][] = [
        [oRidgeX - oAxes.ux * oHalfWorld, oRidgeZ - oAxes.uz * oHalfWorld],
        [oRidgeX + oAxes.ux * oHalfWorld, oRidgeZ + oAxes.uz * oHalfWorld],
      ];
      for (const endSign of [-1, 1] as const) {
        const myFlushX = dRidgeX + dAxes.ux * dHalfWorld * endSign;
        const myFlushZ = dRidgeZ + dAxes.uz * dHalfWorld * endSign;
        for (const [ox, oz] of otherFlushEnds) {
          const dist = Math.hypot(myFlushX - ox, myFlushZ - oz);
          if (dist < 0.95 * dScale && dist < bestDist) {
            const centerX = ox - sAxes.vx * (-0.15 * dScale) - sAxes.ux * dHalfWorld * endSign;
            const centerZ = oz - sAxes.vz * (-0.15 * dScale) - sAxes.uz * dHalfWorld * endSign;
            bestDist = dist;
            bestResult = { x: centerX, z: centerZ, rotY: snappedRotY, snapPoint: [ox, oz] };
          }
        }
      }
    }
  }

  return bestResult ?? { x: rawX, z: rawZ, rotY: baseRotY, snapPoint: null };
}

// === 水路 十字交差・T字接続・L字接続・直結・磁気スナップ計算ヘルパー ===
function computeSuiroNetworkMap(objects: GardenObject[]): Record<string, SuiroJunctionInfo> {
  const canals = objects.filter((o) => o.type === 'suiro');
  const result: Record<string, SuiroJunctionInfo> = {};
  if (canals.length < 2) return result;

  const meta = canals.map((c) => {
    const scale = c.scale || 1.0;
    const heightScale = c.heightScale ?? 1.0;
    const len = getSuiroLength(c);
    const halfLocal = len * 0.5;
    const axes = getNamakoAxes(c.rotation[1]);
    return { c, scale, heightScale, len, halfLocal, ...axes };
  });

  for (const m of meta) {
    const halfM = m.halfLocal;
    let leftSpanMin = -halfM;
    let leftSpanMax = halfM;
    let rightSpanMin = -halfM;
    let rightSpanMax = halfM;
    let waterSpanMin = -halfM;
    let waterSpanMax = halfM;
    const leftBankGaps: [number, number][] = [];
    const rightBankGaps: [number, number][] = [];
    const waterSkipRanges: [number, number][] = [];
    const waterExtraQuads: SuiroWaterQuad[] = [];

    const matchedEndpointIds = new Set<string>();

    // 1. 端点同士のL字コーナー／直結・多方向合流ハブ判定
    type EndPerpHit = { otherId: string; turnDir: -1 | 1; chanHalf: number; bankHalf: number };
    const endHits: Record<'neg' | 'pos', { perps: EndPerpHit[]; hasCollinear: boolean }> = {
      neg: { perps: [], hasCollinear: false },
      pos: { perps: [], hasCollinear: false },
    };

    for (const other of meta) {
      if (other.c.id === m.c.id) continue;
      if (
        Math.abs(m.c.position[1] - other.c.position[1]) > 0.35 ||
        Math.abs(m.scale - other.scale) > 0.25 ||
        Math.abs(m.heightScale - other.heightScale) > 0.25
      ) {
        continue;
      }

      const ratio = other.scale / m.scale;
      const dx = other.c.position[0] - m.c.position[0];
      const dz = other.c.position[2] - m.c.position[2];
      const ox = (dx * m.ux + dz * m.uz) / m.scale;
      const oz = (dx * m.vx + dz * m.vz) / m.scale;
      const ovx = other.vx * m.ux + other.vz * m.uz;
      const ovz = other.vx * m.vx + other.vz * m.vz;
      const halfO = other.halfLocal * ratio;
      const chanHalf = 1.08 * ratio;
      const bankHalf = 1.70 * ratio;
      const tol = (0.65 * Math.min(m.scale, other.scale)) / m.scale;

      const oEnds = [
        { x: ox - ovx * halfO, z: oz - ovz * halfO, intoX: ovx, intoZ: ovz },
        { x: ox + ovx * halfO, z: oz + ovz * halfO, intoX: -ovx, intoZ: -ovz },
      ];

      for (const endKey of ['neg', 'pos'] as const) {
        const targetZ = endKey === 'pos' ? halfM : -halfM;
        for (const oe of oEnds) {
          const dist = Math.hypot(oe.x, oe.z - targetZ);
          if (dist < tol) {
            if (Math.abs(ovz) < 0.22) {
              const turnDir: -1 | 1 = oe.intoX >= 0 ? 1 : -1;
              endHits[endKey].perps.push({ otherId: other.c.id, turnDir, chanHalf, bankHalf });
              matchedEndpointIds.add(other.c.id);
            } else if (Math.abs(ovz) > 0.92) {
              const outZ = endKey === 'pos' ? 1 : -1;
              if (outZ * oe.intoZ > 0.9) {
                endHits[endKey].hasCollinear = true;
              }
            }
          }
        }
      }
    }

    for (const endKey of ['neg', 'pos'] as const) {
      const { perps, hasCollinear } = endHits[endKey];
      if (perps.length === 0) continue;
      const hasLeft = perps.some((p) => p.turnDir === -1);
      const hasRight = perps.some((p) => p.turnDir === 1);

      if (!hasCollinear && perps.length === 1 && hasLeft !== hasRight) {
        // 標準L字90度コーナー
        const p = perps[0];
        const isOwner = m.c.id < p.otherId;
        const outerExt = isOwner ? p.bankHalf : p.chanHalf;
        const innerTrim = isOwner ? p.chanHalf : p.bankHalf;
        if (endKey === 'pos') {
          if (p.turnDir === 1) {
            leftSpanMax = Math.max(leftSpanMax, halfM + outerExt);
            rightSpanMax = Math.min(rightSpanMax, halfM - innerTrim);
          } else {
            rightSpanMax = Math.max(rightSpanMax, halfM + outerExt);
            leftSpanMax = Math.min(leftSpanMax, halfM - innerTrim);
          }
          waterSpanMax = isOwner
            ? Math.max(waterSpanMax, halfM + p.chanHalf)
            : Math.min(waterSpanMax, halfM - p.chanHalf);
        } else {
          if (p.turnDir === 1) {
            leftSpanMin = Math.min(leftSpanMin, -halfM - outerExt);
            rightSpanMin = Math.max(rightSpanMin, -halfM + innerTrim);
          } else {
            rightSpanMin = Math.min(rightSpanMin, -halfM - outerExt);
            leftSpanMin = Math.max(leftSpanMin, -halfM + innerTrim);
          }
          waterSpanMin = isOwner
            ? Math.min(waterSpanMin, -halfM - p.chanHalf)
            : Math.max(waterSpanMin, -halfM + p.chanHalf);
        }
      } else {
        // 3方向T字合流ハブまたは4方向十字端点ハブ
        let maxChan = 1.08;
        let minId = m.c.id;
        for (const p of perps) {
          if (p.chanHalf > maxChan) maxChan = p.chanHalf;
          if (p.otherId < minId) minId = p.otherId;
        }
        if (endKey === 'pos') {
          if (hasLeft) leftSpanMax = Math.min(leftSpanMax, halfM - maxChan);
          if (hasRight) rightSpanMax = Math.min(rightSpanMax, halfM - maxChan);
          if (!hasCollinear) {
            if (m.c.id === minId) {
              waterSpanMax = Math.max(waterSpanMax, halfM + maxChan);
            } else {
              waterSpanMax = Math.min(waterSpanMax, halfM - maxChan);
            }
          }
        } else {
          if (hasLeft) leftSpanMin = Math.max(leftSpanMin, -halfM + maxChan);
          if (hasRight) rightSpanMin = Math.max(rightSpanMin, -halfM + maxChan);
          if (!hasCollinear) {
            if (m.c.id === minId) {
              waterSpanMin = Math.min(waterSpanMin, -halfM - maxChan);
            } else {
              waterSpanMin = Math.max(waterSpanMin, -halfM + maxChan);
            }
          }
        }
      }
    }

    // 2. 十字交差・T字突き当て・同一直線重複の解決
    for (const other of meta) {
      if (other.c.id === m.c.id) continue;
      if (matchedEndpointIds.has(other.c.id)) continue;
      if (
        Math.abs(m.c.position[1] - other.c.position[1]) > 0.35 ||
        Math.abs(m.scale - other.scale) > 0.25 ||
        Math.abs(m.heightScale - other.heightScale) > 0.25
      ) {
        continue;
      }

      const ratio = other.scale / m.scale;
      const dx = other.c.position[0] - m.c.position[0];
      const dz = other.c.position[2] - m.c.position[2];
      const ox = (dx * m.ux + dz * m.uz) / m.scale;
      const oz = (dx * m.vx + dz * m.vz) / m.scale;
      const ovz = other.vx * m.vx + other.vz * m.vz;
      const halfO = other.halfLocal * ratio;
      const chanHalf = 1.08 * ratio;
      const bankHalf = 1.70 * ratio;

      if (Math.abs(ovz) < 0.22) {
        const oMinX = ox - halfO;
        const oMaxX = ox + halfO;

        // 2A. 十字交差（双方が交点を跨いで貫通している）
        if (oMinX < -1.25 && oMaxX > 1.25 && oz > -halfM + 1.25 && oz < halfM - 1.25) {
          if (m.c.id < other.c.id) {
            leftBankGaps.push([oz - chanHalf, oz + chanHalf]);
            rightBankGaps.push([oz - chanHalf, oz + chanHalf]);
          } else {
            leftBankGaps.push([oz - bankHalf, oz + bankHalf]);
            rightBankGaps.push([oz - bankHalf, oz + bankHalf]);
            waterSkipRanges.push([oz - chanHalf, oz + chanHalf]);
          }
          continue;
        }

        // 2B. 自身がT字の幹側として相手の側面・水路へ進入している場合は手前水際でトリム
        if (oMinX < -1.25 && oMaxX > 1.25) {
          if (oz >= halfM - 1.25 && oz <= halfM + 1.85) {
            if (oz - chanHalf < halfM) {
              const trimZ = oz - chanHalf;
              leftSpanMax = Math.min(leftSpanMax, trimZ);
              rightSpanMax = Math.min(rightSpanMax, trimZ);
              waterSpanMax = Math.min(waterSpanMax, trimZ);
            }
            continue;
          }
          if (oz <= -halfM + 1.25 && oz >= -halfM - 1.85) {
            if (oz + chanHalf > -halfM) {
              const trimZ = oz + chanHalf;
              leftSpanMin = Math.max(leftSpanMin, trimZ);
              rightSpanMin = Math.max(rightSpanMin, trimZ);
              waterSpanMin = Math.max(waterSpanMin, trimZ);
            }
            continue;
          }
        }

        // 2C. 自身がT字の通し側で、左岸（-X）または右岸（+X）から相手が接続
        if (oz + chanHalf > -halfM + 0.15 && oz - chanHalf < halfM - 0.15) {
          if (oMinX < -1.85 && oMaxX >= -1.85 && oMaxX <= 1.25) {
            if (oMaxX < -1.64) {
              leftBankGaps.push([oz - chanHalf, oz + chanHalf]);
              waterExtraQuads.push({
                xMin: Math.min(-1.10, oMaxX) - 0.02,
                xMax: -1.06,
                zMin: oz - chanHalf,
                zMax: oz + chanHalf,
              });
            } else {
              leftBankGaps.push([oz - bankHalf, oz + bankHalf]);
              if (oMaxX < -1.09) {
                waterExtraQuads.push({
                  xMin: oMaxX - 0.02,
                  xMax: -1.06,
                  zMin: oz - chanHalf,
                  zMax: oz + chanHalf,
                });
              }
            }
            continue;
          }
          if (oMaxX > 1.85 && oMinX >= -1.25 && oMinX <= 1.85) {
            if (oMinX > 1.64) {
              rightBankGaps.push([oz - chanHalf, oz + chanHalf]);
              waterExtraQuads.push({
                xMin: 1.06,
                xMax: Math.max(1.10, oMinX) + 0.02,
                zMin: oz - chanHalf,
                zMax: oz + chanHalf,
              });
            } else {
              rightBankGaps.push([oz - bankHalf, oz + bankHalf]);
              if (oMinX > 1.09) {
                waterExtraQuads.push({
                  xMin: 1.06,
                  xMax: oMinX + 0.02,
                  zMin: oz - chanHalf,
                  zMax: oz + chanHalf,
                });
              }
            }
            continue;
          }
        }
      } else if (Math.abs(ovz) > 0.92 && Math.abs(ox) < 0.65) {
        // 同一直線上で一部重複した場合のZファイティング回避
        const ovA = Math.max(-halfM, oz - halfO);
        const ovB = Math.min(halfM, oz + halfO);
        if (ovB - ovA > 0.04 && m.c.id > other.c.id) {
          leftBankGaps.push([ovA, ovB]);
          rightBankGaps.push([ovA, ovB]);
          waterSkipRanges.push([ovA, ovB]);
        }
      }
    }

    const hasChange =
      Math.abs(leftSpanMin + halfM) > 0.01 ||
      Math.abs(leftSpanMax - halfM) > 0.01 ||
      Math.abs(rightSpanMin + halfM) > 0.01 ||
      Math.abs(rightSpanMax - halfM) > 0.01 ||
      Math.abs(waterSpanMin + halfM) > 0.01 ||
      Math.abs(waterSpanMax - halfM) > 0.01 ||
      leftBankGaps.length > 0 ||
      rightBankGaps.length > 0 ||
      waterSkipRanges.length > 0 ||
      waterExtraQuads.length > 0;

    if (hasChange) {
      result[m.c.id] = {
        leftSpanMin,
        leftSpanMax,
        rightSpanMin,
        rightSpanMax,
        leftBankGaps,
        rightBankGaps,
        waterSpanMin,
        waterSpanMax,
        waterSkipRanges,
        waterExtraQuads,
      };
    }
  }

  return result;
}

function snapSuiroDrag(
  dragged: GardenObject,
  rawX: number,
  rawZ: number,
  allObjects: GardenObject[]
): { x: number; z: number; rotY: number; snapPoint: [number, number] | null } {
  const others = allObjects.filter((o) => o.type === 'suiro' && o.id !== dragged.id);
  const baseRotY = dragged.rotation[1];
  if (others.length === 0) {
    return { x: rawX, z: rawZ, rotY: baseRotY, snapPoint: null };
  }

  const dScale = dragged.scale || 1.0;
  const dHalf = getSuiroLength(dragged) * dScale * 0.5;
  const dAxes = getNamakoAxes(baseRotY);

  let bestDist = 0.85;
  let bestResult: { x: number; z: number; rotY: number; snapPoint: [number, number] | null } | null = null;

  const snapAngleToTarget = (curRotY: number, targetRotY: number): number => {
    const candidates = [
      targetRotY,
      targetRotY + Math.PI * 0.5,
      targetRotY + Math.PI,
      targetRotY - Math.PI * 0.5,
    ];
    let bestA = curRotY;
    let bestDiff = 0.25;
    for (const c of candidates) {
      const diff = Math.atan2(Math.sin(curRotY - c), Math.cos(curRotY - c));
      if (Math.abs(diff) < bestDiff) {
        bestDiff = Math.abs(diff);
        bestA = c;
      }
    }
    return bestA;
  };

  for (const other of others) {
    const oScale = other.scale || 1.0;
    const oHalf = getSuiroLength(other) * oScale * 0.5;
    const oAxes = getNamakoAxes(other.rotation[1]);

    const otherEnds: [number, number][] = [
      [other.position[0] - oAxes.vx * oHalf, other.position[2] - oAxes.vz * oHalf],
      [other.position[0] + oAxes.vx * oHalf, other.position[2] + oAxes.vz * oHalf],
    ];

    for (const endSign of [-1, 1] as const) {
      const myEndX = rawX + dAxes.vx * dHalf * endSign;
      const myEndZ = rawZ + dAxes.vz * dHalf * endSign;

      // 1. 端点同士のスナップ（180度直結・90度L字コーナー）
      for (const [ox, oz] of otherEnds) {
        const dist = Math.hypot(myEndX - ox, myEndZ - oz);
        if (dist < bestDist) {
          const snappedRotY = snapAngleToTarget(baseRotY, other.rotation[1]);
          const sAxes = getNamakoAxes(snappedRotY);
          const centerX = ox - sAxes.vx * dHalf * endSign;
          const centerZ = oz - sAxes.vz * dHalf * endSign;
          bestDist = dist;
          bestResult = { x: centerX, z: centerZ, rotY: snappedRotY, snapPoint: [ox, oz] };
        }
      }

      // 2. T字護岸外縁スナップ（端点が他の水路の石垣外縁±1.70へ90度突き当たる）
      const dxEnd = myEndX - other.position[0];
      const dzEnd = myEndZ - other.position[2];
      const t = dxEnd * oAxes.vx + dzEnd * oAxes.vz;
      const signedPerp = dxEnd * oAxes.ux + dzEnd * oAxes.uz;
      const bankOffset = 1.70 * oScale;
      const bankDist = Math.abs(Math.abs(signedPerp) - bankOffset);
      const dotAxis = Math.abs(dAxes.vx * oAxes.vx + dAxes.vz * oAxes.vz);
      if (Math.abs(t) < oHalf - 1.35 * oScale && bankDist < 0.62 && bankDist < bestDist && dotAxis < 0.24) {
        const snappedRotY = snapAngleToTarget(baseRotY, other.rotation[1]);
        const sAxes = getNamakoAxes(snappedRotY);
        const sideSign = signedPerp >= 0 ? 1 : -1;
        const targetPtX = other.position[0] + oAxes.vx * t + oAxes.ux * (bankOffset * sideSign);
        const targetPtZ = other.position[2] + oAxes.vz * t + oAxes.uz * (bankOffset * sideSign);
        const centerX = targetPtX - sAxes.vx * dHalf * endSign;
        const centerZ = targetPtZ - sAxes.vz * dHalf * endSign;
        bestDist = bankDist;
        bestResult = { x: centerX, z: centerZ, rotY: snappedRotY, snapPoint: [targetPtX, targetPtZ] };
      }
    }

    // 3. 十字交差スナップ（中心軸が約90度で交差する場合：直角固定＋中心近接時は中心合わせ）
    const cdx = rawX - other.position[0];
    const cdz = rawZ - other.position[2];
    const dotCross = Math.abs(dAxes.vx * oAxes.vx + dAxes.vz * oAxes.vz);
    if (dotCross < 0.24) {
      const alongO = cdx * oAxes.vx + cdz * oAxes.vz;
      const alongD = -(cdx * dAxes.vx + cdz * dAxes.vz);
      if (Math.abs(alongO) < oHalf - 1.15 * oScale && Math.abs(alongD) < dHalf - 1.15 * dScale) {
        const snappedRotY = snapAngleToTarget(baseRotY, other.rotation[1]);
        const centerDist = Math.hypot(cdx, cdz);
        if (centerDist < 0.65 && centerDist < bestDist) {
          bestDist = centerDist;
          bestResult = {
            x: other.position[0],
            z: other.position[2],
            rotY: snappedRotY,
            snapPoint: [other.position[0], other.position[2]],
          };
        } else if (!bestResult && Math.abs(snappedRotY - baseRotY) > 1e-4) {
          const ix = other.position[0] + oAxes.vx * alongO;
          const iz = other.position[2] + oAxes.vz * alongO;
          bestResult = { x: rawX, z: rawZ, rotY: snappedRotY, snapPoint: [ix, iz] };
        }
      }
    }
  }

  return bestResult ?? { x: rawX, z: rawZ, rotY: baseRotY, snapPoint: null };
}

// === キャラクター・馬の自律移動シミュレーション＆3D経路可視化 ===
interface ActorRuntimeState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  waitTimer: number;
  targetX: number;
  targetZ: number;
  wpIndex: number;
  wpDir: 1 | -1;
  heightTimer: number;
  moving: boolean;
}

function pickPatrolTarget(
  obj: GardenObject,
  motion: ObjectMotionConfig,
  objects: GardenObject[],
  fallbackX: number,
  fallbackZ: number,
  detectHeight?: (x: number, z: number, excludeIds: Set<string>, preferRoof?: boolean) => number,
  actorIdSet?: Set<string>
): [number, number] {
  const minX = Math.max(-32.8, obj.position[0] - motion.zoneHalfW);
  const maxX = Math.min(32.8, obj.position[0] + motion.zoneHalfW);
  const minZ = Math.max(-32.8, obj.position[2] - motion.zoneHalfD);
  const maxZ = Math.min(32.8, obj.position[2] + motion.zoneHalfD);
  const onHighRoof = ROOF_CLIMB_TYPES.has(obj.type) && obj.position[1] >= 1.5;

  for (let i = 0; i < (onHighRoof ? 24 : 14); i++) {
    const cx = minX + Math.random() * Math.max(0.4, maxX - minX);
    const cz = minZ + Math.random() * Math.max(0.4, maxZ - minZ);
    const dist = Math.hypot(cx - fallbackX, cz - fallbackZ);
    if (onHighRoof && detectHeight && actorIdSet) {
      if (dist > 0.5 && detectHeight(cx, cz, actorIdSet, true) >= 1.5) {
        return [cx, cz];
      }
      continue;
    }
    if (dist > 0.8 && isPointClearOfObstacles(cx, cz, objects, obj.id)) {
      return [cx, cz];
    }
  }
  return [obj.position[0], obj.position[2]];
}

function ShowcaseSimulationController({
  studioMode,
  motionPlaying,
  resetTick,
  objects,
  actorGroupRefs,
  actorBodyRefs,
  shoroAnimRefs,
  bgmEnabled,
  bgmVolume,
  detectHeightRef,
  actorIdSet,
}: {
  studioMode: StudioMode;
  motionPlaying: boolean;
  resetTick: number;
  objects: GardenObject[];
  actorGroupRefs: React.MutableRefObject<Map<string, THREE.Group>>;
  actorBodyRefs: React.MutableRefObject<Map<string, THREE.Group>>;
  shoroAnimRefs: React.MutableRefObject<Map<string, { shumoku: THREE.Group | null; bell: THREE.Group | null }>>;
  bgmEnabled: boolean;
  bgmVolume: number;
  detectHeightRef: React.MutableRefObject<(x: number, z: number, excludeIds: Set<string>, preferRoof?: boolean) => number>;
  actorIdSet: Set<string>;
}) {
  const runtimeRef = useRef<Map<string, ActorRuntimeState>>(new Map());
  const shoroBellStateRef = useRef<Map<string, { timer: number; struck: boolean }>>(new Map());
  const prevResetRef = useRef<number>(resetTick);
  const prevModeRef = useRef<StudioMode>(studioMode);

  // 定位置初期化・編集モード復帰・リセット時にランタイム座標とThree.Groupを同期復元
  useEffect(() => {
    const resetRequested =
      prevResetRef.current !== resetTick ||
      studioMode === 'edit' ||
      (prevModeRef.current === 'edit' && studioMode === 'showcase');

    prevResetRef.current = resetTick;
    prevModeRef.current = studioMode;

    const rtMap = runtimeRef.current;
    const validIds = new Set<string>();

    for (const obj of objects) {
      if (!ACTOR_TYPES.has(obj.type)) continue;
      validIds.add(obj.id);
      const existing = rtMap.get(obj.id);
      if (!existing || resetRequested) {
        const motion = obj.motion;
        const initTarget: [number, number] =
          motion && motion.kind === 'route' && motion.waypoints.length >= 2
            ? motion.waypoints[1]
            : motion && motion.kind === 'patrol'
              ? pickPatrolTarget(
                  obj,
                  motion,
                  objects,
                  obj.position[0],
                  obj.position[2],
                  detectHeightRef.current,
                  actorIdSet
                )
              : [obj.position[0], obj.position[2]];

        rtMap.set(obj.id, {
          x: obj.position[0],
          y: obj.position[1],
          z: obj.position[2],
          yaw: obj.rotation[1],
          phase: 0,
          waitTimer: 0.2,
          targetX: initTarget[0],
          targetZ: initTarget[1],
          wpIndex: motion && motion.kind === 'route' && motion.waypoints.length >= 2 ? 1 : 0,
          wpDir: 1,
          heightTimer: 0,
          moving: false,
        });

        const grp = actorGroupRefs.current.get(obj.id);
        if (grp) {
          grp.position.set(obj.position[0], obj.position[1], obj.position[2]);
          grp.rotation.set(obj.rotation[0], obj.rotation[1], obj.rotation[2]);
        }
        const body = actorBodyRefs.current.get(obj.id);
        if (body) {
          body.position.set(0, 0, 0);
          body.rotation.set(0, 0, 0);
        }
      }
    }

    for (const id of rtMap.keys()) {
      if (!validIds.has(id)) rtMap.delete(id);
    }
  }, [objects, studioMode, resetTick, actorGroupRefs, actorBodyRefs]);

  useFrame((_, delta) => {
    if (studioMode !== 'showcase') return;
    const dt = Math.min(delta, 0.05);
    const rtMap = runtimeRef.current;

    for (const obj of objects) {
      if (!ACTOR_TYPES.has(obj.type)) continue;
      const grp = actorGroupRefs.current.get(obj.id);
      const body = actorBodyRefs.current.get(obj.id);
      const rt = rtMap.get(obj.id);
      if (!grp || !rt) continue;

      const motion = obj.motion;
      if (!motionPlaying || !motion || motion.kind === 'none') {
        rt.moving = false;
        if (body) {
          body.position.y = THREE.MathUtils.damp(body.position.y, 0, 12, dt);
          body.rotation.z = THREE.MathUtils.damp(body.rotation.z, 0, 12, dt);
          body.rotation.x = THREE.MathUtils.damp(body.rotation.x, 0, 12, dt);
        }
        continue;
      }

      let isMovingNow = false;
      if (motion.kind === 'route') {
        const wps = motion.waypoints;
        if (wps.length >= 2) {
          const idx = Math.max(0, Math.min(wps.length - 1, rt.wpIndex));
          const [tx, tz] = wps[idx];
          if (rt.waitTimer > 0) {
            rt.waitTimer = Math.max(0, rt.waitTimer - dt);
          } else {
            const dx = tx - rt.x;
            const dz = tz - rt.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.16) {
              rt.x = tx;
              rt.z = tz;
              if (motion.routeMode === 'loop') {
                rt.wpIndex = (idx + 1) % wps.length;
                if (rt.wpIndex === 0) rt.waitTimer = 0.35;
              } else {
                if (idx >= wps.length - 1) {
                  rt.wpDir = -1;
                  rt.wpIndex = Math.max(0, idx - 1);
                  rt.waitTimer = 0.65;
                } else if (idx <= 0) {
                  rt.wpDir = 1;
                  rt.wpIndex = Math.min(wps.length - 1, idx + 1);
                  rt.waitTimer = 0.65;
                } else {
                  rt.wpIndex = idx + rt.wpDir;
                }
              }
            } else {
              const step = Math.min(dist, motion.speed * dt);
              rt.x += (dx / dist) * step;
              rt.z += (dz / dist) * step;
              const desiredYaw = Math.atan2(dx, dz);
              const diff = wrapAngleRad(desiredYaw - rt.yaw);
              rt.yaw = wrapAngleRad(rt.yaw + diff * (1 - Math.exp(-8.5 * dt)));
              isMovingNow = true;
            }
          }
        }
      } else if (motion.kind === 'patrol') {
        if (rt.waitTimer > 0) {
          rt.waitTimer = Math.max(0, rt.waitTimer - dt);
        } else {
          const dx = rt.targetX - rt.x;
          const dz = rt.targetZ - rt.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.18) {
            const [nx, nz] = pickPatrolTarget(
              obj,
              motion,
              objects,
              rt.x,
              rt.z,
              detectHeightRef.current,
              actorIdSet
            );
            rt.targetX = nx;
            rt.targetZ = nz;
            rt.waitTimer = 0.55 + Math.random() * 1.35;
          } else {
            const step = Math.min(dist, motion.speed * dt);
            rt.x += (dx / dist) * step;
            rt.z += (dz / dist) * step;
            const desiredYaw = Math.atan2(dx, dz);
            const diff = wrapAngleRad(desiredYaw - rt.yaw);
            rt.yaw = wrapAngleRad(rt.yaw + diff * (1 - Math.exp(-7.5 * dt)));
            isMovingNow = true;
          }
        }
      }

      rt.moving = isMovingNow;

      // 歩行中の段差・太鼓橋・石畳・屋根への自動高さ追従
      const preferRoof = ROOF_CLIMB_TYPES.has(obj.type);
      rt.heightTimer -= dt;
      if (rt.heightTimer <= 0) {
        rt.heightTimer = 0.055;
        const groundY = detectHeightRef.current(rt.x, rt.z, actorIdSet, preferRoof);
        rt.y = THREE.MathUtils.damp(rt.y, groundY, 18, 0.055);
      } else {
        const groundY = detectHeightRef.current(rt.x, rt.z, actorIdSet, preferRoof);
        rt.y = THREE.MathUtils.damp(rt.y, groundY, 12, dt);
      }

      grp.position.set(rt.x, rt.y, rt.z);
      grp.rotation.set(0, rt.yaw, 0);

      if (body) {
        if (isMovingNow) {
          const isHorse = obj.type === 'horse';
          rt.phase += dt * motion.speed * (isHorse ? 6.5 : 8.2);
          const hop = Math.abs(Math.sin(rt.phase)) * (isHorse ? 0.055 : 0.036);
          const sway = Math.sin(rt.phase) * (isHorse ? 0.018 : 0.028);
          const lean = isHorse ? Math.sin(rt.phase * 2) * 0.022 : 0.028;
          body.position.y = hop;
          body.rotation.z = sway;
          body.rotation.x = lean;
        } else {
          body.position.y = THREE.MathUtils.damp(body.position.y, 0, 12, dt);
          body.rotation.z = THREE.MathUtils.damp(body.rotation.z, 0, 12, dt);
          body.rotation.x = THREE.MathUtils.damp(body.rotation.x, 0, 12, dt);
        }
      }
    }

    // 僧侶（bousan）が寺の鐘（shoro）付近にいる場合、撞木を引いて鐘を撞く連動演出
    const shoroStateMap = shoroBellStateRef.current;
    const activeShoroIds = new Set<string>();
    for (const obj of objects) {
      if (obj.type !== 'shoro') continue;
      activeShoroIds.add(obj.id);
      const anim = shoroAnimRefs.current.get(obj.id);
      if (!anim) continue;

      if (!motionPlaying) {
        if (anim.shumoku) anim.shumoku.rotation.x = THREE.MathUtils.damp(anim.shumoku.rotation.x, 0, 10, dt);
        if (anim.bell) {
          anim.bell.rotation.z = THREE.MathUtils.damp(anim.bell.rotation.z, 0, 10, dt);
          anim.bell.rotation.x = THREE.MathUtils.damp(anim.bell.rotation.x, 0, 10, dt);
        }
        continue;
      }

      const s = obj.scale || 1;
      const sx = obj.position[0];
      const sy = obj.position[1];
      const sz = obj.position[2];
      let nearestBousan: { id: string; rt: ActorRuntimeState; obj: GardenObject } | null = null;
      let bestDist = 3.2 * s;
      for (const candidate of objects) {
        if (candidate.type !== 'bousan') continue;
        const crt = rtMap.get(candidate.id);
        if (!crt) continue;
        if (Math.abs(crt.y - sy) > 1.45 * s) continue;
        const d = Math.hypot(crt.x - sx, crt.z - sz);
        if (d <= bestDist) {
          bestDist = d;
          nearestBousan = { id: candidate.id, rt: crt, obj: candidate };
        }
      }

      let state = shoroStateMap.get(obj.id);
      if (!state) {
        state = { timer: 0, struck: false };
        shoroStateMap.set(obj.id, state);
      }

      if (!nearestBousan) {
        state.timer = 0;
        state.struck = false;
        if (anim.shumoku) anim.shumoku.rotation.x = THREE.MathUtils.damp(anim.shumoku.rotation.x, 0, 8, dt);
        if (anim.bell) {
          anim.bell.rotation.z = THREE.MathUtils.damp(anim.bell.rotation.z, 0, 8, dt);
          anim.bell.rotation.x = THREE.MathUtils.damp(anim.bell.rotation.x, 0, 8, dt);
        }
        continue;
      }

      // 静止配置中の僧侶は鐘の方を向いて鐘撞きの姿勢をとる
      if (!nearestBousan.rt.moving && (!nearestBousan.obj.motion || nearestBousan.obj.motion.kind === 'none')) {
        const grp = actorGroupRefs.current.get(nearestBousan.id);
        const targetYaw = Math.atan2(sx - nearestBousan.rt.x, sz - nearestBousan.rt.z);
        const yawDiff = wrapAngleRad(targetYaw - nearestBousan.rt.yaw);
        nearestBousan.rt.yaw = wrapAngleRad(nearestBousan.rt.yaw + yawDiff * (1 - Math.exp(-6.0 * dt)));
        if (grp) grp.rotation.y = nearestBousan.rt.yaw;
      }

      state.timer += dt;
      if (state.timer >= 6.8) {
        state.timer %= 6.8;
        state.struck = false;
      }

      const t = state.timer;
      let shumokuAngle = 0;
      let bellVib = 0;
      let monkLean = 0;

      if (t < 0.65) {
        const p = t / 0.65;
        const ease = p * p * (3 - 2 * p);
        shumokuAngle = 0.16 * ease;
        monkLean = -0.06 * ease;
      } else if (t < 0.9) {
        const p = (t - 0.65) / 0.25;
        shumokuAngle = 0.16 - 0.26 * (p * p);
        monkLean = -0.06 + 0.14 * p;
      } else {
        if (!state.struck) {
          state.struck = true;
          playTempleBellChime(bgmEnabled ? Math.max(0.28, bgmVolume * 0.8) : 0.35);
        }
        const elapsed = t - 0.9;
        if (elapsed < 2.2) {
          shumokuAngle = -0.1 * Math.exp(-3.6 * elapsed) * Math.cos(5.8 * elapsed);
          bellVib = Math.sin(18 * elapsed) * Math.exp(-2.1 * elapsed) * 0.014;
          monkLean = 0.08 * Math.exp(-3.2 * elapsed);
        }
      }

      if (anim.shumoku) anim.shumoku.rotation.x = shumokuAngle;
      if (anim.bell) {
        anim.bell.rotation.x = bellVib;
        anim.bell.rotation.z = bellVib * 0.55;
      }
      if (!nearestBousan.rt.moving && Math.abs(monkLean) > 0.001) {
        const monkBody = actorBodyRefs.current.get(nearestBousan.id);
        if (monkBody) monkBody.rotation.x = monkLean;
      }
    }

    for (const key of shoroStateMap.keys()) {
      if (!activeShoroIds.has(key)) shoroStateMap.delete(key);
    }
  });

  return null;
}

function MotionOverlay3D({
  actor,
  detectHeightRef,
  actorIdSet,
}: {
  actor: GardenObject | null;
  detectHeightRef: React.MutableRefObject<(x: number, z: number, excludeIds: Set<string>, preferRoof?: boolean) => number>;
  actorIdSet: Set<string>;
}) {
  const motion = actor?.motion;
  const preferRoof = Boolean(actor && ROOF_CLIMB_TYPES.has(actor.type));

  const routeBeams = useMemo(() => {
    if (!actor || !motion || motion.kind !== 'route' || motion.waypoints.length < 2) return [];
    const wps = motion.waypoints;
    const segments: {
      cx: number;
      cy: number;
      cz: number;
      len: number;
      yaw: number;
      pitch: number;
    }[] = [];
    const pairs: [[number, number], [number, number]][] = [];
    for (let i = 0; i < wps.length - 1; i++) {
      pairs.push([wps[i], wps[i + 1]]);
    }
    if (motion.routeMode === 'loop' && wps.length >= 3) {
      pairs.push([wps[wps.length - 1], wps[0]]);
    }
    for (const [p1, p2] of pairs) {
      const y1 = detectHeightRef.current(p1[0], p1[1], actorIdSet, preferRoof) + 0.14;
      const y2 = detectHeightRef.current(p2[0], p2[1], actorIdSet, preferRoof) + 0.14;
      const dx = p2[0] - p1[0];
      const dy = y2 - y1;
      const dz = p2[1] - p1[1];
      const horiz = Math.hypot(dx, dz);
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.05) continue;
      segments.push({
        cx: (p1[0] + p2[0]) * 0.5,
        cy: (y1 + y2) * 0.5,
        cz: (p1[1] + p2[1]) * 0.5,
        len,
        yaw: Math.atan2(dx, dz),
        pitch: -Math.atan2(dy, horiz),
      });
    }
    return segments;
  }, [actor, motion, detectHeightRef, actorIdSet]);

  if (!actor || !motion || motion.kind === 'none') return null;

  if (motion.kind === 'patrol') {
    const cx = actor.position[0];
    const cz = actor.position[2];
    const minX = Math.max(-33.2, cx - motion.zoneHalfW);
    const maxX = Math.min(33.2, cx + motion.zoneHalfW);
    const minZ = Math.max(-33.2, cz - motion.zoneHalfD);
    const maxZ = Math.min(33.2, cz + motion.zoneHalfD);
    const midX = (minX + maxX) * 0.5;
    const midZ = (minZ + maxZ) * 0.5;
    const w = Math.max(0.5, maxX - minX);
    const d = Math.max(0.5, maxZ - minZ);
    const y = 0.05;
    return (
      <group>
        <mesh position={[midX, y - 0.015, midZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[w, d]} />
          <meshBasicMaterial color="#d97706" transparent opacity={0.1} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[midX, y, minZ]}>
          <boxGeometry args={[w + 0.06, 0.04, 0.06]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.85} />
        </mesh>
        <mesh position={[midX, y, maxZ]}>
          <boxGeometry args={[w + 0.06, 0.04, 0.06]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.85} />
        </mesh>
        <mesh position={[minX, y, midZ]}>
          <boxGeometry args={[0.06, 0.04, d + 0.06]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.85} />
        </mesh>
        <mesh position={[maxX, y, midZ]}>
          <boxGeometry args={[0.06, 0.04, d + 0.06]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.85} />
        </mesh>
      </group>
    );
  }

  return (
    <group>
      {routeBeams.map((seg, i) => (
        <group key={`seg-${i}`} position={[seg.cx, seg.cy, seg.cz]} rotation={[0, seg.yaw, 0]}>
          <mesh rotation={[seg.pitch, 0, 0]}>
            <boxGeometry args={[0.055, 0.035, seg.len]} />
            <meshBasicMaterial color="#f59e0b" transparent opacity={0.88} />
          </mesh>
        </group>
      ))}
      {motion.waypoints.map(([wx, wz], idx) => {
        const wy = detectHeightRef.current(wx, wz, actorIdSet, preferRoof);
        const isFirst = idx === 0;
        const isLast = idx === motion.waypoints.length - 1;
        const markerColor = isFirst ? '#22c55e' : isLast ? '#ef4444' : '#f59e0b';
        return (
          <group key={`${idx}-${wx.toFixed(2)}-${wz.toFixed(2)}`} position={[wx, wy + 0.04, wz]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.24, 0.36, 8]} />
              <meshBasicMaterial color={markerColor} transparent opacity={0.9} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 0.55, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 1.1, 8]} />
              <meshBasicMaterial color={markerColor} transparent opacity={0.8} />
            </mesh>
            <mesh position={[0, 1.15, 0]}>
              <boxGeometry args={[0.18, 0.18, 0.18]} />
              <meshBasicMaterial color={markerColor} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

// === 配置サポート用 ガイドライン（縦線・横線・井桁「井」） ===
type GuideLineKind = 'vLine' | 'hLine' | 'igeta';

interface GuideLineItem {
  id: string;
  kind: GuideLineKind;
  x: number;
  z: number;
  width: number;     // 横線の長さ、または井桁の内枠X幅
  depth: number;     // 縦線の長さ、または井桁の内枠Z奥行
  armExtend: number; // 井桁の交差点から外側への延び長さ
  rotationY: number;
  color: string;
  visible: boolean;
  locked?: boolean;
}

const GUIDE_STORAGE_KEY = 'solid_garden_guides';
const SHOW_GUIDES_STORAGE_KEY = 'solid_garden_show_guides';
const SHOW_GRID_STORAGE_KEY = 'solid_garden_show_grid';
const PALETTE_LAYOUT_STORAGE_KEY = 'solid_garden_palette_layout';
type PaletteLayout = 'vertical' | 'horizontal';
function loadInitialPaletteLayout(): PaletteLayout {
  try {
    return localStorage.getItem(PALETTE_LAYOUT_STORAGE_KEY) === 'horizontal' ? 'horizontal' : 'vertical';
  } catch {
    return 'vertical';
  }
}
const DEFAULT_GUIDE_COLOR = '#22c55e';
const GUIDE_COLOR_SWATCHES = ['#22c55e', '#ffffff', '#111827', '#f59e0b'] as const;
const NOOP_RAYCAST = () => {};

function GuideVLineIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <line x1="6" y1="1.2" x2="6" y2="10.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

function GuideHLineIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <line x1="1.2" y1="6" x2="10.8" y2="6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

function GuideIgetaIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <line x1="4" y1="1.2" x2="4" y2="10.8" stroke="currentColor" strokeWidth="1.35" />
      <line x1="8" y1="1.2" x2="8" y2="10.8" stroke="currentColor" strokeWidth="1.35" />
      <line x1="1.2" y1="4" x2="10.8" y2="4" stroke="currentColor" strokeWidth="1.35" />
      <line x1="1.2" y1="8" x2="10.8" y2="8" stroke="currentColor" strokeWidth="1.35" />
    </svg>
  );
}

function buildGuideBars(guide: GuideLineItem): { cx: number; cz: number; sx: number; sz: number }[] {
  if (guide.kind === 'vLine') {
    return [{ cx: 0, cz: 0, sx: 0.068, sz: Math.max(2, guide.depth) }];
  }
  if (guide.kind === 'hLine') {
    return [{ cx: 0, cz: 0, sx: Math.max(2, guide.width), sz: 0.068 }];
  }
  const halfW = Math.max(2, guide.width) * 0.5;
  const halfD = Math.max(2, guide.depth) * 0.5;
  const arm = Math.max(0, guide.armExtend);
  const fullX = halfW * 2 + arm * 2;
  const fullZ = halfD * 2 + arm * 2;
  return [
    { cx: -halfW, cz: 0, sx: 0.068, sz: fullZ },
    { cx: halfW, cz: 0, sx: 0.068, sz: fullZ },
    { cx: 0, cz: -halfD, sx: fullX, sz: 0.068 },
    { cx: 0, cz: halfD, sx: fullX, sz: 0.068 },
  ];
}

function GuideLinesOverlay3D({
  guideLines,
  showGuides,
  selectedGuideId,
  draggingGuideId,
  interactive,
  onPointerDownGuide,
}: {
  guideLines: GuideLineItem[];
  showGuides: boolean;
  selectedGuideId: string | null;
  draggingGuideId: string | null;
  interactive: boolean;
  onPointerDownGuide: (e: any, guide: GuideLineItem) => void;
}) {
  if (!showGuides || guideLines.length === 0) return null;

  return (
    <group>
      {guideLines.map((guide) => {
        if (!guide.visible) return null;
        const isLocked = Boolean(guide.locked);
        const canInteract = interactive && !isLocked;
        const isSelected = interactive && selectedGuideId === guide.id;
        const isDragging = canInteract && draggingGuideId === guide.id;
        const bars = buildGuideBars(guide);
        const thicknessMul = isSelected ? 1.55 : 1.0;
        const heightY = isSelected ? 0.022 : 0.014;
        const yPos = isSelected ? 0.032 : 0.026;
        const hitPad = 0.52;

        return (
          <group
            key={guide.id}
            position={[guide.x, yPos, guide.z]}
            rotation={[0, guide.rotationY, 0]}
          >
            {bars.map((bar, idx) => (
              <group key={idx} position={[bar.cx, 0, bar.cz]}>
                <mesh raycast={NOOP_RAYCAST} renderOrder={2}>
                  <boxGeometry args={[bar.sx * thicknessMul, heightY, bar.sz * thicknessMul]} />
                  <meshBasicMaterial
                    color={guide.color}
                    transparent
                    opacity={isDragging ? 0.98 : isSelected ? 0.95 : 0.85}
                    depthWrite={false}
                  />
                </mesh>
                {isSelected && (
                  <mesh position={[0, -0.004, 0]} raycast={NOOP_RAYCAST} renderOrder={1}>
                    <boxGeometry args={[bar.sx * thicknessMul + 0.09, 0.008, bar.sz * thicknessMul + 0.09]} />
                    <meshBasicMaterial color="#d97706" transparent opacity={0.45} depthWrite={false} />
                  </mesh>
                )}
                {canInteract && (
                  <mesh
                    position={[0, 0.01, 0]}
                    onPointerDown={(e) => onPointerDownGuide(e, guide)}
                  >
                    <boxGeometry args={[Math.max(bar.sx, hitPad), 0.14, Math.max(bar.sz, hitPad)]} />
                    <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                  </mesh>
                )}
              </group>
            ))}

            {canInteract && (
              <group position={[0, 0.015, 0]}>
                <mesh
                  rotation={[-Math.PI / 2, 0, Math.PI / 4]}
                  onPointerDown={(e) => onPointerDownGuide(e, guide)}
                  renderOrder={3}
                >
                  <ringGeometry args={[isSelected ? 0.22 : 0.16, isSelected ? 0.38 : 0.28, 4]} />
                  <meshBasicMaterial
                    color={isSelected ? '#f59e0b' : guide.color}
                    transparent
                    opacity={isSelected ? 0.95 : 0.72}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                  />
                </mesh>
                <mesh
                  rotation={[-Math.PI / 2, 0, 0]}
                  onPointerDown={(e) => onPointerDownGuide(e, guide)}
                >
                  <circleGeometry args={[0.55, 8]} />
                  <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                </mesh>
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}

function GuidePlacementGhost3D({
  kind,
  point,
  color,
}: {
  kind: GuideLineKind;
  point: [number, number];
  color: string;
}) {
  const preview: GuideLineItem = {
    id: 'ghost',
    kind,
    x: point[0],
    z: point[1],
    width: kind === 'igeta' ? 40 : 68,
    depth: kind === 'igeta' ? 40 : 68,
    armExtend: kind === 'igeta' ? 14 : 0,
    rotationY: 0,
    color,
    visible: true,
  };
  const bars = buildGuideBars(preview);

  return (
    <group position={[point[0], 0.035, point[1]]}>
      {bars.map((bar, idx) => (
        <mesh key={idx} position={[bar.cx, 0, bar.cz]} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[bar.sx * 1.4, 0.02, bar.sz * 1.4]} />
          <meshBasicMaterial color={color} transparent opacity={0.58} depthWrite={false} />
        </mesh>
      ))}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]} raycast={NOOP_RAYCAST}>
        <ringGeometry args={[0.2, 0.36, 4]} />
        <meshBasicMaterial color="#f59e0b" transparent opacity={0.85} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  );
}

// === メインアプリケーション ===
const STORAGE_KEY = 'solid_garden_objects';
const GROUND_STORAGE_KEY = 'solid_garden_ground';
const DEFAULT_PRESET_STORAGE_KEY = 'solid_garden_default_preset';
const LAST_CAMERA_STORAGE_KEY = 'solid_garden_last_camera';
const START_CAMERA_STORAGE_KEY = 'solid_garden_start_camera';
const START_CAMERA_BOOKMARKS_STORAGE_KEY = 'solid_garden_camera_bookmarks';
const ACTIVE_CAMERA_BOOKMARK_STORAGE_KEY = 'solid_garden_active_camera_bookmark';
const CAMERA_STARTUP_MODE_STORAGE_KEY = 'solid_garden_camera_startup_mode';
const MAX_CAMERA_BOOKMARKS = 15;
const MAX_PATTERNS = 5;

interface CameraBookmark {
  id: string;
  name: string;
  pose: CameraPose;
}

interface GardenPattern {
  id: string;
  name: string;
  objects: GardenObject[];
  groundConfig: GroundConfig;
  groundTiles: Record<string, GroundTile>;
  guideLines?: GuideLineItem[];
  backdropTone: number;
  timeOfDay: 'day' | 'evening' | 'night';
  wallColor: string;
  showWall: boolean;
  cameraBookmarks: CameraBookmark[];
  activeBookmarkId: string | null;
  cameraStartupMode: CameraStartupMode;
  lastCamera?: CameraPose | null;
}

interface GardenPresetPayload {
  version?: number;
  exportedAt?: string;
  objects: GardenObject[];
  groundConfig: GroundConfig;
  groundTiles: Record<string, GroundTile>;
  guideLines?: GuideLineItem[];
  backdropTone?: number;
  timeOfDay?: 'day' | 'evening' | 'night';
  wallColor?: string;
  showWall?: boolean;
  camera?: CameraPose;
  cameraBookmarks?: CameraBookmark[];
  activeBookmarkId?: string | null;
  cameraStartupMode?: CameraStartupMode;
  patterns?: GardenPattern[];
  activePatternId?: string;
}

// 組み込み済みの既定庭園データ（リミックス先・新規アカウントでも自動適用）
function getBuiltinDefaultGarden(): GardenPresetPayload | null {
  return parsePresetPayload(BUILTIN_DEFAULT_GARDEN_DATA);
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
}

function sanitizeCameraPose(raw: unknown): CameraPose | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const isTuple3 = (val: unknown): val is [number, number, number] =>
    Array.isArray(val) && val.length === 3 && val.every((n) => typeof n === 'number' && Number.isFinite(n));
  if (!isTuple3(obj.pos) || !isTuple3(obj.target)) return null;
  const pos: [number, number, number] = [
    clampNum(obj.pos[0], -120, 120, 0),
    clampNum(obj.pos[1], 0.3, 120, 14),
    clampNum(obj.pos[2], -120, 120, 19),
  ];
  const target: [number, number, number] = [
    clampNum(obj.target[0], -50, 50, 0),
    clampNum(obj.target[1], -5, 25, 0),
    clampNum(obj.target[2], -50, 50, 0),
  ];
  const dx = pos[0] - target[0];
  const dy = pos[1] - target[1];
  const dz = pos[2] - target[2];
  if (dx * dx + dy * dy + dz * dz < 0.25) return null;
  const viewMode: ViewMode | undefined =
    obj.viewMode === 'top' || obj.viewMode === '3d' || obj.viewMode === 'street' ? obj.viewMode : undefined;
  return { pos, target, ...(viewMode ? { viewMode } : {}) };
}

function loadCameraPoseFromStorage(key: string): CameraPose | null {
  try {
    const raw = safeLocalStorageGet(key);
    if (!raw) return null;
    return sanitizeCameraPose(JSON.parse(raw));
  } catch {
    return null;
  }
}

function sanitizeCameraBookmarkArray(raw: unknown): CameraBookmark[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const result: CameraBookmark[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const pose = sanitizeCameraPose(rec.pose);
    if (!pose) continue;
    let id = typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : `cam-${result.length + 1}`;
    while (seenIds.has(id)) {
      id = `cam-${Math.random().toString(36).slice(2, 8)}`;
    }
    seenIds.add(id);
    const name =
      typeof rec.name === 'string' && rec.name.trim()
        ? rec.name.trim().slice(0, 24)
        : `視点 ${result.length + 1}`;
    result.push({ id, name, pose });
    if (result.length >= MAX_CAMERA_BOOKMARKS) break;
  }
  return result;
}

function cloneGardenObjects(list: GardenObject[]): GardenObject[] {
  return list.map((o) => ({
    ...o,
    position: [o.position[0], o.position[1], o.position[2]],
    rotation: [o.rotation[0], o.rotation[1], o.rotation[2]],
    ...(o.motion
      ? {
          motion: {
            ...o.motion,
            waypoints: o.motion.waypoints.map(([x, z]) => [x, z] as [number, number]),
          },
        }
      : {}),
  }));
}

function cloneGroundTilesMap(tiles: Record<string, GroundTile>): Record<string, GroundTile> {
  const out: Record<string, GroundTile> = {};
  for (const [k, v] of Object.entries(tiles)) {
    out[k] = { ...v };
  }
  return out;
}

function cloneCameraBookmarksList(list: CameraBookmark[]): CameraBookmark[] {
  return list.map((bm) => ({
    id: bm.id,
    name: bm.name,
    pose: {
      pos: [bm.pose.pos[0], bm.pose.pos[1], bm.pose.pos[2]],
      target: [bm.pose.target[0], bm.pose.target[1], bm.pose.target[2]],
      ...(bm.pose.viewMode ? { viewMode: bm.pose.viewMode } : {}),
    },
  }));
}

function loadCameraBookmarksFromStorage(lang: AppLang): {
  bookmarks: CameraBookmark[];
  activeId: string | null;
} {
  try {
    const rawList = safeLocalStorageGet(START_CAMERA_BOOKMARKS_STORAGE_KEY);
    if (rawList !== null) {
      const bookmarks = sanitizeCameraBookmarkArray(JSON.parse(rawList));
      const storedActive = safeLocalStorageGet(ACTIVE_CAMERA_BOOKMARK_STORAGE_KEY);
      const activeId =
        storedActive && bookmarks.some((b) => b.id === storedActive)
          ? storedActive
          : bookmarks[0]?.id ?? null;
      return { bookmarks, activeId };
    }
    // 旧バージョンの単一保存視点からの自動引き継ぎ
    const legacyPose = loadCameraPoseFromStorage(START_CAMERA_STORAGE_KEY);
    if (legacyPose) {
      const migrated: CameraBookmark = {
        id: 'cam-1',
        name: UI_TEXT[lang].hud.defaultViewName(1),
        pose: legacyPose,
      };
      safeLocalStorageSet(START_CAMERA_BOOKMARKS_STORAGE_KEY, JSON.stringify([migrated]));
      safeLocalStorageSet(ACTIVE_CAMERA_BOOKMARK_STORAGE_KEY, migrated.id);
      safeLocalStorageRemove(START_CAMERA_STORAGE_KEY);
      return { bookmarks: [migrated], activeId: migrated.id };
    }
  } catch {
    // ignore storage access issues
  }
  return { bookmarks: [], activeId: null };
}

function resolveInitialCameraState(): {
  startupMode: CameraStartupMode;
  bookmarks: CameraBookmark[];
  activeBookmarkId: string | null;
  initialPose: CameraPose | null;
} {
  const initialLang = loadInitialLang();
  const { bookmarks, activeId } = loadCameraBookmarksFromStorage(initialLang);
  const activeBookmark = bookmarks.find((b) => b.id === activeId) ?? bookmarks[0] ?? null;
  const lastCamera = loadCameraPoseFromStorage(LAST_CAMERA_STORAGE_KEY);
  let startupMode: CameraStartupMode = 'last';
  const savedMode = safeLocalStorageGet(CAMERA_STARTUP_MODE_STORAGE_KEY);
  if (savedMode === 'custom' && activeBookmark) {
    startupMode = 'custom';
  }
  const initialPose =
    startupMode === 'custom' && activeBookmark
      ? activeBookmark.pose
      : lastCamera ?? activeBookmark?.pose ?? null;
  return { startupMode, bookmarks, activeBookmarkId: activeBookmark?.id ?? null, initialPose };
}

function sanitizeGroundConfig(raw: unknown, fallback: GroundConfig = DEFAULT_GROUND_CONFIG): GroundConfig {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const obj = raw as Record<string, unknown>;
  const texture =
    typeof obj.texture === 'string' && GROUND_KINDS.includes(obj.texture as GroundTextureKind)
      ? (obj.texture as GroundTextureKind)
      : fallback.texture;
  const color =
    typeof obj.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(obj.color)
      ? obj.color.toLowerCase()
      : fallback.color;
  const brightness = clampNum(obj.brightness, 0.3, 1.6, fallback.brightness);
  const elevation = clampNum(obj.elevation, 0, 4.0, fallback.elevation ?? 0);
  return { texture, color, brightness, elevation };
}

function sanitizeGroundTiles(raw: unknown): Record<string, GroundTile> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, GroundTile> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const parts = key.split(',');
    if (parts.length !== 2) continue;
    const gx = Number(parts[0]);
    const gz = Number(parts[1]);
    if (!Number.isInteger(gx) || !Number.isInteger(gz)) continue;
    if (gx < SITE_TILE_MIN || gx > SITE_TILE_MAX || gz < SITE_TILE_MIN || gz > SITE_TILE_MAX) continue;
    result[`${gx},${gz}`] = sanitizeGroundConfig(val, DEFAULT_BRUSH_CONFIG);
  }
  return result;
}

function cloneGuideLines(list: GuideLineItem[]): GuideLineItem[] {
  return list.map((g) => ({ ...g }));
}

function sanitizeGuideLines(raw: unknown): GuideLineItem[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const out: GuideLineItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const kind: GuideLineKind =
      rec.kind === 'vLine' || rec.kind === 'hLine' || rec.kind === 'igeta' ? rec.kind : 'vLine';
    let id =
      typeof rec.id === 'string' && rec.id.trim()
        ? rec.id.trim()
        : `guide-${Math.random().toString(36).slice(2, 8)}`;
    while (seenIds.has(id)) {
      id = `guide-${Math.random().toString(36).slice(2, 8)}`;
    }
    seenIds.add(id);
    const defaultDim = kind === 'igeta' ? 40 : 68;
    const width = clampNum(rec.width, 2, 68, defaultDim);
    const depth = clampNum(rec.depth, 2, 68, defaultDim);
    const armExtend = clampNum(rec.armExtend, 0, 30, kind === 'igeta' ? 14 : 0);
    const x = clampNum(rec.x, -34, 34, 0);
    const z = clampNum(rec.z, -34, 34, 0);
    const rotationY =
      typeof rec.rotationY === 'number' && Number.isFinite(rec.rotationY) ? rec.rotationY : 0;
    const color =
      typeof rec.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(rec.color)
        ? rec.color.toLowerCase()
        : DEFAULT_GUIDE_COLOR;
    const visible = typeof rec.visible === 'boolean' ? rec.visible : true;
    const locked = typeof rec.locked === 'boolean' ? rec.locked : false;
    out.push({
      id,
      kind,
      x,
      z,
      width,
      depth,
      armExtend,
      rotationY,
      color,
      visible,
      ...(locked ? { locked: true } : {}),
    });
  }
  return out;
}

function loadInitialGuideLines(): GuideLineItem[] {
  try {
    const raw = safeLocalStorageGet(GUIDE_STORAGE_KEY);
    if (raw) {
      return sanitizeGuideLines(JSON.parse(raw));
    }
  } catch {
    // ignore invalid localStorage
  }
  return [];
}

function loadInitialBoolStorage(key: string, fallback: boolean): boolean {
  try {
    const raw = safeLocalStorageGet(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // ignore storage access issues
  }
  return fallback;
}

function sanitizeGardenObjectArray(rawObjects: unknown[]): GardenObject[] {
  const validTypes = Object.keys(ITEM_NAMES) as ObjType[];
  const isNumTuple3 = (val: unknown): val is [number, number, number] =>
    Array.isArray(val) && val.length === 3 && val.every((n) => typeof n === 'number' && Number.isFinite(n));
  const seenIds = new Set<string>();

  return rawObjects
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter((item) => typeof item.type === 'string' && validTypes.includes(item.type as ObjType))
    .map((item) => {
      const scaleVal = typeof item.scale === 'number' && Number.isFinite(item.scale) && item.scale > 0 ? item.scale : 1.0;
      const heightScaleVal =
        typeof item.heightScale === 'number' && Number.isFinite(item.heightScale) && item.heightScale > 0
          ? item.heightScale
          : 1.0;
      let objId =
        typeof item.id === 'string' && item.id.trim() ? item.id : Math.random().toString(36).substring(2, 9);
      while (seenIds.has(objId)) {
        objId = Math.random().toString(36).substring(2, 9);
      }
      seenIds.add(objId);
      const lengthVal =
        item.type === 'namakoWall'
          ? typeof item.length === 'number' && Number.isFinite(item.length)
            ? Math.max(2.0, Math.min(24.0, item.length))
            : 2.4
          : item.type === 'bukeYashiki'
            ? typeof item.length === 'number' && Number.isFinite(item.length)
              ? Math.max(5.6, Math.min(24.0, item.length))
              : 5.6
            : item.type === 'suiro'
              ? typeof item.length === 'number' && Number.isFinite(item.length)
                ? Math.max(2.0, Math.min(24.0, item.length))
                : 4.0
              : undefined;
      const rawPos = isNumTuple3(item.position) ? item.position : [0, 0, 0];
      const cleanMotion = sanitizeObjectMotion(item.motion, item.type as ObjType);
      return {
        id: objId,
        type: item.type as ObjType,
        position: [
          clampNum(rawPos[0], -38, 38, 0),
          clampNum(rawPos[1], -2.0, 12.0, 0),
          clampNum(rawPos[2], -38, 38, 0),
        ] as [number, number, number],
        rotation: isNumTuple3(item.rotation) ? item.rotation : [0, 0, 0],
        scale: scaleVal,
        heightScale: heightScaleVal,
        ...(lengthVal !== undefined ? { length: lengthVal } : {}),
        ...(item.locked === true ? { locked: true } : {}),
        ...(cleanMotion ? { motion: cleanMotion } : {}),
      };
    });
}

function parsePresetPayload(raw: unknown): GardenPresetPayload | null {
  if (!raw || (typeof raw !== 'object' && !Array.isArray(raw))) return null;
  const rawObjects = Array.isArray(raw) ? raw : (raw as Record<string, unknown>).objects;
  if (!Array.isArray(rawObjects)) return null;

  const objects = sanitizeGardenObjectArray(rawObjects);
  const objRec = !Array.isArray(raw) && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  const groundConfig =
    objRec && 'groundConfig' in objRec
      ? sanitizeGroundConfig(objRec.groundConfig, DEFAULT_GROUND_CONFIG)
      : { ...DEFAULT_GROUND_CONFIG };
  const groundTiles =
    objRec && 'groundTiles' in objRec ? sanitizeGroundTiles(objRec.groundTiles) : {};
  const backdropTone =
    objRec && typeof objRec.backdropTone === 'number' && Number.isFinite(objRec.backdropTone)
      ? Math.round(clampNum(objRec.backdropTone, 0, 100, DEFAULT_BACKDROP_TONE))
      : DEFAULT_BACKDROP_TONE;
  const timeOfDay =
    objRec && (objRec.timeOfDay === 'day' || objRec.timeOfDay === 'evening' || objRec.timeOfDay === 'night')
      ? objRec.timeOfDay
      : undefined;
  const wallColor =
    objRec && typeof objRec.wallColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(objRec.wallColor)
      ? objRec.wallColor
      : undefined;
  const showWall = objRec && typeof objRec.showWall === 'boolean' ? objRec.showWall : undefined;
  const camera = objRec && 'camera' in objRec ? sanitizeCameraPose(objRec.camera) ?? undefined : undefined;
  const cameraBookmarks =
    objRec && Array.isArray(objRec.cameraBookmarks)
      ? sanitizeCameraBookmarkArray(objRec.cameraBookmarks)
      : undefined;
  const activeBookmarkId =
    cameraBookmarks && cameraBookmarks.length > 0 && objRec && typeof objRec.activeBookmarkId === 'string'
      ? cameraBookmarks.some((b) => b.id === objRec.activeBookmarkId)
        ? objRec.activeBookmarkId
        : cameraBookmarks[0].id
      : cameraBookmarks && cameraBookmarks.length > 0
        ? cameraBookmarks[0].id
        : undefined;
  const cameraStartupMode: CameraStartupMode | undefined =
    objRec && (objRec.cameraStartupMode === 'last' || objRec.cameraStartupMode === 'custom')
      ? objRec.cameraStartupMode
      : undefined;

  const guideLines =
    objRec && Array.isArray(objRec.guideLines) ? sanitizeGuideLines(objRec.guideLines) : undefined;

  return {
    objects,
    groundConfig,
    groundTiles,
    ...(guideLines && guideLines.length > 0 ? { guideLines } : {}),
    backdropTone,
    timeOfDay,
    wallColor,
    showWall,
    ...(camera ? { camera } : {}),
    ...(cameraBookmarks && cameraBookmarks.length > 0 ? { cameraBookmarks } : {}),
    ...(activeBookmarkId ? { activeBookmarkId } : {}),
    ...(cameraStartupMode ? { cameraStartupMode } : {}),
  };
}

function sanitizePatternArray(raw: unknown, fallbackLang: AppLang): GardenPattern[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const result: GardenPattern[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (!Array.isArray(rec.objects)) continue;
    const objects = sanitizeGardenObjectArray(rec.objects);
    const groundConfig =
      'groundConfig' in rec
        ? sanitizeGroundConfig(rec.groundConfig, DEFAULT_GROUND_CONFIG)
        : { ...DEFAULT_GROUND_CONFIG };
    const groundTiles = 'groundTiles' in rec ? sanitizeGroundTiles(rec.groundTiles) : {};
    const guideLines = Array.isArray(rec.guideLines) ? sanitizeGuideLines(rec.guideLines) : [];
    const backdropTone =
      typeof rec.backdropTone === 'number' && Number.isFinite(rec.backdropTone)
        ? Math.round(clampNum(rec.backdropTone, 0, 100, DEFAULT_BACKDROP_TONE))
        : DEFAULT_BACKDROP_TONE;
    const timeOfDay: 'day' | 'evening' | 'night' =
      rec.timeOfDay === 'evening' || rec.timeOfDay === 'night' ? rec.timeOfDay : 'day';
    const wallColor =
      typeof rec.wallColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(rec.wallColor)
        ? rec.wallColor
        : '#87cefa';
    const showWall = typeof rec.showWall === 'boolean' ? rec.showWall : true;
    const cameraBookmarks = Array.isArray(rec.cameraBookmarks)
      ? sanitizeCameraBookmarkArray(rec.cameraBookmarks)
      : [];
    const activeBookmarkId =
      cameraBookmarks.length > 0 && typeof rec.activeBookmarkId === 'string'
        ? cameraBookmarks.some((b) => b.id === rec.activeBookmarkId)
          ? rec.activeBookmarkId
          : cameraBookmarks[0].id
        : cameraBookmarks[0]?.id ?? null;
    const cameraStartupMode: CameraStartupMode =
      rec.cameraStartupMode === 'custom' && activeBookmarkId ? 'custom' : 'last';
    const lastCamera = 'lastCamera' in rec ? sanitizeCameraPose(rec.lastCamera) : null;
    let id =
      typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : `pat-${result.length + 1}`;
    while (seenIds.has(id)) {
      id = `pat-${Math.random().toString(36).slice(2, 8)}`;
    }
    seenIds.add(id);
    const name =
      typeof rec.name === 'string' && rec.name.trim()
        ? rec.name.trim().slice(0, 20)
        : UI_TEXT[fallbackLang].patterns.defaultPatternName(result.length + 1);
    result.push({
      id,
      name,
      objects,
      groundConfig,
      groundTiles,
      guideLines,
      backdropTone,
      timeOfDay,
      wallColor,
      showWall,
      cameraBookmarks,
      activeBookmarkId,
      cameraStartupMode,
      ...(lastCamera ? { lastCamera } : {}),
    });
    if (result.length >= MAX_PATTERNS) break;
  }
  return result;
}

function getSavedDefaultPresetPayload(): GardenPresetPayload | null {
  try {
    const rawSaved = safeLocalStorageGet(DEFAULT_PRESET_STORAGE_KEY);
    if (rawSaved) {
      const parsed = parsePresetPayload(JSON.parse(rawSaved));
      if (parsed) return parsed;
    }
  } catch {
    // ignore invalid localStorage
  }
  return getBuiltinDefaultGarden();
}

function loadInitialObjects(): GardenObject[] {
  try {
    const saved = safeLocalStorageGet(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return sanitizeGardenObjectArray(parsed);
      }
    }
  } catch {
    // ignore invalid localStorage
  }
  return [];
}

function loadInitialSnapshot(): SceneSnapshot {
  const hasStoredObjectsKey = safeLocalStorageGet(STORAGE_KEY) !== null;

  if (!hasStoredObjectsKey) {
    const preset = getSavedDefaultPresetPayload();
    if (preset) {
      return {
        objects: preset.objects,
        groundConfig: preset.groundConfig,
        groundTiles: preset.groundTiles,
      };
    }
    return {
      objects: [],
      groundConfig: { ...DEFAULT_GROUND_CONFIG },
      groundTiles: {},
    };
  }

  const objects = loadInitialObjects();
  let groundConfig: GroundConfig = { ...DEFAULT_GROUND_CONFIG };
  let groundTiles: Record<string, GroundTile> = {};
  let backdropTone = DEFAULT_BACKDROP_TONE;

  try {
    const savedGround = safeLocalStorageGet(GROUND_STORAGE_KEY);
    if (savedGround) {
      const parsed = JSON.parse(savedGround);
      if (parsed && typeof parsed === 'object') {
        groundConfig = sanitizeGroundConfig((parsed as Record<string, unknown>).groundConfig, DEFAULT_GROUND_CONFIG);
        groundTiles = sanitizeGroundTiles((parsed as Record<string, unknown>).groundTiles);
        if ('backdropTone' in parsed) {
          backdropTone = Math.round(clampNum((parsed as Record<string, unknown>).backdropTone, 0, 100, DEFAULT_BACKDROP_TONE));
        }
      }
    }
    // すでに配置されている現在データを初回ロード時に自動でデフォルト登録して保護する
    if (
      !safeLocalStorageGet(DEFAULT_PRESET_STORAGE_KEY) &&
      (objects.length > 0 || Object.keys(groundTiles).length > 0)
    ) {
      const autoPreset: GardenPresetPayload = {
        version: 2,
        exportedAt: new Date().toISOString(),
        objects,
        groundConfig,
        groundTiles,
        backdropTone,
        timeOfDay: 'day',
        wallColor: '#87cefa',
        showWall: true,
      };
      safeLocalStorageSet(DEFAULT_PRESET_STORAGE_KEY, JSON.stringify(autoPreset));
    }
  } catch {
    // ignore invalid localStorage
  }

  return { objects, groundConfig, groundTiles };
}

function loadInitialBackdropTone(): number {
  try {
    const hasStoredObjectsKey = safeLocalStorageGet(STORAGE_KEY) !== null;
    if (!hasStoredObjectsKey) {
      const preset = getSavedDefaultPresetPayload();
      if (preset && typeof preset.backdropTone === 'number') {
        return preset.backdropTone;
      }
    }
    const savedGround = safeLocalStorageGet(GROUND_STORAGE_KEY);
    if (savedGround) {
      const parsed = JSON.parse(savedGround);
      if (parsed && typeof parsed === 'object' && 'backdropTone' in parsed) {
        return Math.round(clampNum((parsed as Record<string, unknown>).backdropTone, 0, 100, DEFAULT_BACKDROP_TONE));
      }
    }
  } catch {
    // ignore invalid localStorage
  }
  return DEFAULT_BACKDROP_TONE;
}

interface WallSegment2D {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function makeWallSegment2D(ax: number, az: number, bx: number, bz: number): WallSegment2D {
  return {
    ax,
    az,
    bx,
    bz,
    minX: Math.min(ax, bx),
    maxX: Math.max(ax, bx),
    minZ: Math.min(az, bz),
    maxZ: Math.max(az, bz),
  };
}

function segmentsIntersect2D(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  dx: number,
  dz: number
): boolean {
  const eps = 1e-6;
  if (
    Math.max(ax, bx) < Math.min(cx, dx) - eps ||
    Math.min(ax, bx) > Math.max(cx, dx) + eps ||
    Math.max(az, bz) < Math.min(cz, dz) - eps ||
    Math.min(az, bz) > Math.max(cz, dz) + eps
  ) {
    return false;
  }
  const orient = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number) =>
    (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  const o1 = orient(ax, az, bx, bz, cx, cz);
  const o2 = orient(ax, az, bx, bz, dx, dz);
  const o3 = orient(cx, cz, dx, dz, ax, az);
  const o4 = orient(cx, cz, dx, dz, bx, bz);

  if ((o1 > eps && o2 < -eps) || (o1 < -eps && o2 > eps)) {
    if ((o3 > eps && o4 < -eps) || (o3 < -eps && o4 > eps)) return true;
  }
  const onSegment = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number) =>
    rx >= Math.min(px, qx) - eps &&
    rx <= Math.max(px, qx) + eps &&
    rz >= Math.min(pz, qz) - eps &&
    rz <= Math.max(pz, qz) + eps;

  if (Math.abs(o1) <= eps && onSegment(ax, az, bx, bz, cx, cz)) return true;
  if (Math.abs(o2) <= eps && onSegment(ax, az, bx, bz, dx, dz)) return true;
  if (Math.abs(o3) <= eps && onSegment(cx, cz, dx, dz, ax, az)) return true;
  if (Math.abs(o4) <= eps && onSegment(cx, cz, dx, dz, bx, bz)) return true;
  return false;
}

function extractEnclosureWallSegments(objects: GardenObject[]): WallSegment2D[] {
  const segs: WallSegment2D[] = [];
  const pushBox = (cx: number, cz: number, ux: number, uz: number, vx: number, vz: number, halfW: number, halfD: number) => {
    const p0x = cx - ux * halfW - vx * halfD;
    const p0z = cz - uz * halfW - vz * halfD;
    const p1x = cx + ux * halfW - vx * halfD;
    const p1z = cz + uz * halfW - vz * halfD;
    const p2x = cx + ux * halfW + vx * halfD;
    const p2z = cz + uz * halfW + vz * halfD;
    const p3x = cx - ux * halfW + vx * halfD;
    const p3z = cz - uz * halfW + vz * halfD;
    segs.push(
      makeWallSegment2D(p0x, p0z, p1x, p1z),
      makeWallSegment2D(p1x, p1z, p2x, p2z),
      makeWallSegment2D(p2x, p2z, p3x, p3z),
      makeWallSegment2D(p3x, p3z, p0x, p0z)
    );
  };

  for (const o of objects) {
    const s = o.scale || 1.0;
    const rotY = o.rotation[1];
    const ux = Math.cos(rotY);
    const uz = -Math.sin(rotY);
    const vx = Math.sin(rotY);
    const vz = Math.cos(rotY);
    const cx = o.position[0];
    const cz = o.position[2];

    if (o.type === 'namakoWall') {
      const halfL = getNamakoLength(o) * s * 0.5 + 0.48 * s;
      segs.push(makeWallSegment2D(cx - ux * halfL, cz - uz * halfL, cx + ux * halfL, cz + uz * halfL));
    } else if (o.type === 'bambooFence') {
      const halfL = 1.2 * s + 0.35 * s;
      segs.push(makeWallSegment2D(cx - ux * halfL, cz - uz * halfL, cx + ux * halfL, cz + uz * halfL));
    } else if (o.type === 'kidoGate') {
      const halfL = 1.6 * s + 0.42 * s;
      segs.push(makeWallSegment2D(cx - ux * halfL, cz - uz * halfL, cx + ux * halfL, cz + uz * halfL));
    } else if (o.type === 'sanmon') {
      const halfL = 2.75 * s + 0.42 * s;
      segs.push(makeWallSegment2D(cx - ux * halfL, cz - uz * halfL, cx + ux * halfL, cz + uz * halfL));
    } else if (o.type === 'bukeYashiki') {
      const halfW = (getBukeYashikiLength(o) * 0.5 - 0.1) * s;
      const halfD = 1.75 * s;
      pushBox(cx - vx * (0.15 * s), cz - vz * (0.15 * s), ux, uz, vx, vz, halfW, halfD);
    } else if (o.type === 'nagaya') {
      pushBox(cx, cz, ux, uz, vx, vz, 2.6 * s, 1.15 * s);
    } else if (o.type === 'banya') {
      pushBox(cx, cz, ux, uz, vx, vz, 1.35 * s, 1.05 * s);
    } else if (o.type === 'shoka') {
      pushBox(cx, cz, ux, uz, vx, vz, 1.65 * s, 1.2 * s);
    } else if (o.type === 'izakaya') {
      pushBox(cx, cz, ux, uz, vx, vz, 1.85 * s, 1.3 * s);
    } else if (o.type === 'tenshukaku') {
      pushBox(cx, cz, ux, uz, vx, vz, 2.7 * s, 2.5 * s);
    } else if (o.type === 'bugyosho') {
      pushBox(cx - vx * (0.9 * s), cz - vz * (0.9 * s), ux, uz, vx, vz, 2.8 * s, 1.5 * s);
    } else if (o.type === 'tera') {
      pushBox(cx - vx * (0.4 * s), cz - vz * (0.4 * s), ux, uz, vx, vz, 3.1 * s, 2.7 * s);
    } else if (o.type === 'hatago') {
      pushBox(cx, cz, ux, uz, vx, vz, 2.2 * s, 1.6 * s);
    } else if (o.type === 'funayado') {
      pushBox(cx - vx * (0.2 * s), cz - vz * (0.2 * s), ux, uz, vx, vz, 2.15 * s, 1.45 * s);
    }
  }
  return segs;
}

function floodFillInsideWalls(
  seeds: [number, number][],
  wallSegments: WallSegment2D[]
): { keys: string[]; enclosed: boolean } {
  if (seeds.length === 0 || wallSegments.length === 0) {
    return { keys: [], enclosed: false };
  }

  const visited = new Set<string>();
  const queue: [number, number][] = [];
  let reachedBoundary = false;

  for (const [sx, sz] of seeds) {
    if (sx < SITE_TILE_MIN || sx > SITE_TILE_MAX || sz < SITE_TILE_MIN || sz > SITE_TILE_MAX) {
      return { keys: [], enclosed: false };
    }
    const key = `${sx},${sz}`;
    if (!visited.has(key)) {
      visited.add(key);
      queue.push([sx, sz]);
    }
  }

  const isEdgeBlocked = (cx: number, cz: number, nx: number, nz: number): boolean => {
    const px = cx + 0.5;
    const pz = cz + 0.5;
    const qx = nx + 0.5;
    const qz = nz + 0.5;
    const minX = Math.min(px, qx) - 0.01;
    const maxX = Math.max(px, qx) + 0.01;
    const minZ = Math.min(pz, qz) - 0.01;
    const maxZ = Math.max(pz, qz) + 0.01;

    for (let i = 0; i < wallSegments.length; i++) {
      const seg = wallSegments[i];
      if (seg.maxX < minX || seg.minX > maxX || seg.maxZ < minZ || seg.minZ > maxZ) continue;
      if (segmentsIntersect2D(px, pz, qx, qz, seg.ax, seg.az, seg.bx, seg.bz)) {
        return true;
      }
    }
    return false;
  };

  let head = 0;
  while (head < queue.length) {
    const [cx, cz] = queue[head++];
    if (cx === SITE_TILE_MIN || cx === SITE_TILE_MAX || cz === SITE_TILE_MIN || cz === SITE_TILE_MAX) {
      reachedBoundary = true;
      break;
    }

    const dirs: [number, number][] = [
      [cx + 1, cz],
      [cx - 1, cz],
      [cx, cz + 1],
      [cx, cz - 1],
    ];

    for (let d = 0; d < 4; d++) {
      const nx = dirs[d][0];
      const nz = dirs[d][1];
      if (nx < SITE_TILE_MIN || nx > SITE_TILE_MAX || nz < SITE_TILE_MIN || nz > SITE_TILE_MAX) {
        reachedBoundary = true;
        break;
      }
      const nKey = `${nx},${nz}`;
      if (visited.has(nKey)) continue;
      if (isEdgeBlocked(cx, cz, nx, nz)) continue;
      visited.add(nKey);
      queue.push([nx, nz]);
    }
    if (reachedBoundary) break;
  }

  if (reachedBoundary) {
    return { keys: [], enclosed: false };
  }
  return { keys: Array.from(visited), enclosed: true };
}

function applyGroundBrushAt(
  gx: number,
  gz: number,
  brushSize: BrushSize,
  brushTool: BrushTool,
  brushConfig: GroundConfig,
  prevTiles: Record<string, GroundTile>
): Record<string, GroundTile> {
  if (brushTool === 'select' || brushTool === 'enclosure') return prevTiles;
  const radius = Math.floor(brushSize / 2);
  let nextTiles: Record<string, GroundTile> | null = null;

  for (let dx = -radius; dx <= radius; dx++) {
    for (let dz = -radius; dz <= radius; dz++) {
      const tx = gx + dx;
      const tz = gz + dz;
      if (tx < SITE_TILE_MIN || tx > SITE_TILE_MAX || tz < SITE_TILE_MIN || tz > SITE_TILE_MAX) continue;
      const key = `${tx},${tz}`;
      const existing = (nextTiles ?? prevTiles)[key];

      if (brushTool === 'erase') {
        if (existing) {
          if (!nextTiles) nextTiles = { ...prevTiles };
          delete nextTiles[key];
        }
      } else {
        if (
          !existing ||
          existing.texture !== brushConfig.texture ||
          existing.color !== brushConfig.color ||
          Math.abs(existing.brightness - brushConfig.brightness) > 0.001 ||
          Math.abs((existing.elevation ?? 0) - (brushConfig.elevation ?? 0)) > 0.001
        ) {
          if (!nextTiles) nextTiles = { ...prevTiles };
          nextTiles[key] = { ...brushConfig };
        }
      }
    }
  }

  return nextTiles ?? prevTiles;
}

export default function App() {
  const initialCameraBootstrap = useMemo(() => resolveInitialCameraState(), []);
  const initialBootSnapshot = useMemo(() => loadInitialSnapshot(), []);
  const initialBootBackdrop = useMemo(() => loadInitialBackdropTone(), []);
  const initialBootLang = useMemo(() => loadInitialLang(), []);

  const [history, dispatchHistory] = useReducer(historyReducer, undefined, () => ({
    past: [],
    present: initialBootSnapshot,
    future: [],
  }));
  const present = history.present;
  const objects = present.objects;
  const groundConfig = present.groundConfig;
  const groundTiles = present.groundTiles;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [holdingObject, setHoldingObject] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [placingType, setPlacingType] = useState<ObjType | null>(null);
  const [placingRotDeg, setPlacingRotDeg] = useState<number>(0);
  const [hoverPoint, setHoverPoint] = useState<[number, number, number] | null>(null);

  const [groundPaintMode, setGroundPaintMode] = useState<boolean>(false);
  const [boxSelectMode, setBoxSelectMode] = useState<boolean>(false);
  const [marqueeBox, setMarqueeBox] = useState<{ startX: number; startY: number; curX: number; curY: number } | null>(null);
  const [brushTool, setBrushTool] = useState<BrushTool>('paint');
  const [brushSize, setBrushSize] = useState<BrushSize>(1);
  const [brushConfig, setBrushConfig] = useState<GroundConfig>({ ...DEFAULT_BRUSH_CONFIG });
  const [hoverCell, setHoverCell] = useState<[number, number] | null>(null);
  const [selectedTileKeys, setSelectedTileKeys] = useState<string[]>([]);
  const selectedTileKeySet = useMemo(() => new Set(selectedTileKeys), [selectedTileKeys]);
  const [groundRectBox, setGroundRectBox] = useState<{
    minGx: number;
    maxGx: number;
    minGz: number;
    maxGz: number;
    y: number;
    mode: 'select' | 'erase';
  } | null>(null);
  const [isDraggingTiles, setIsDraggingTiles] = useState<boolean>(false);
  const [isCopyingTiles, setIsCopyingTiles] = useState<boolean>(false);
  const [enclosureNotice, setEnclosureNotice] = useState<'notEnclosed' | null>(null);

  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);
  const [autoHeightSnap, setAutoHeightSnap] = useState<boolean>(true);
  const [continuousMode, setContinuousMode] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<ViewMode>(() => initialCameraBootstrap.initialPose?.viewMode ?? '3d');
  const [presetTrigger, setPresetTrigger] = useState<number>(0);
  const [snapTrigger, setSnapTrigger] = useState<number>(0);
  const [cameraStartupMode, setCameraStartupMode] = useState<CameraStartupMode>(
    () => initialCameraBootstrap.startupMode
  );
  const [cameraBookmarks, setCameraBookmarks] = useState<CameraBookmark[]>(
    () => initialCameraBootstrap.bookmarks
  );
  const [activeBookmarkId, setActiveBookmarkId] = useState<string | null>(
    () => initialCameraBootstrap.activeBookmarkId
  );
  const [renamingBookmarkId, setRenamingBookmarkId] = useState<string | null>(null);
  const [renameBookmarkDraft, setRenameBookmarkDraft] = useState<string>('');
  const [startViewBarOpen, setStartViewBarOpen] = useState<boolean>(false);
  const [viewDropdownOpen, setViewDropdownOpen] = useState<boolean>(false);
  const [viewDropdownPos, setViewDropdownPos] = useState<{ top: number; left: number } | null>(null);
  const [pendingDeleteBookmarkId, setPendingDeleteBookmarkId] = useState<string | null>(null);
  const viewDropdownTriggerRef = useRef<HTMLButtonElement | null>(null);
  const viewDropdownMenuRef = useRef<HTMLDivElement | null>(null);

  const initialBootGuideLines = useMemo(() => loadInitialGuideLines(), []);

  const [patterns, setPatterns] = useState<GardenPattern[]>(() => [
    {
      id: 'pat-1',
      name: UI_TEXT[initialBootLang].patterns.defaultPatternName(1),
      objects: initialBootSnapshot.objects,
      groundConfig: initialBootSnapshot.groundConfig,
      groundTiles: initialBootSnapshot.groundTiles,
      guideLines: initialBootGuideLines,
      backdropTone: initialBootBackdrop,
      timeOfDay: 'day',
      wallColor: '#87cefa',
      showWall: true,
      cameraBookmarks: initialCameraBootstrap.bookmarks,
      activeBookmarkId: initialCameraBootstrap.activeBookmarkId,
      cameraStartupMode: initialCameraBootstrap.startupMode,
      ...(initialCameraBootstrap.initialPose ? { lastCamera: initialCameraBootstrap.initialPose } : {}),
    },
  ]);
  const [activePatternId, setActivePatternId] = useState<string>('pat-1');
  const [renamingPatternId, setRenamingPatternId] = useState<string | null>(null);
  const [renamePatternDraft, setRenamePatternDraft] = useState<string>('');
  const [pendingDeletePatternId, setPendingDeletePatternId] = useState<string | null>(null);

  const [showGrid, setShowGrid] = useState<boolean>(() => loadInitialBoolStorage(SHOW_GRID_STORAGE_KEY, true));
  const [showGuides, setShowGuides] = useState<boolean>(() => loadInitialBoolStorage(SHOW_GUIDES_STORAGE_KEY, true));
  const [guideLines, setGuideLines] = useState<GuideLineItem[]>(() => initialBootGuideLines);
  const [guideWindowOpen, setGuideWindowOpen] = useState<boolean>(false);
  const [guideWindowCollapsed, setGuideWindowCollapsed] = useState<boolean>(false);
  const [guideWindowPos, setGuideWindowPos] = useState<{ x: number; y: number }>({ x: 312, y: 46 });
  const [guideEditMode, setGuideEditMode] = useState<boolean>(false);
  const [placingGuideKind, setPlacingGuideKind] = useState<GuideLineKind | null>(null);
  const [hoverGuidePoint, setHoverGuidePoint] = useState<[number, number] | null>(null);
  const [selectedGuideId, setSelectedGuideId] = useState<string | null>(null);
  const [draggingGuideId, setDraggingGuideId] = useState<string | null>(null);
  const [holdingGuide, setHoldingGuide] = useState<boolean>(false);
  const [defaultGuideColor, setDefaultGuideColor] = useState<string>(DEFAULT_GUIDE_COLOR);

  const [sidebarPos, setSidebarPos] = useState<'right' | 'left'>('right');
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('objects');
  const [activeTab, setActiveTab] = useState<ObjType | 'all'>('all');
  const [collapsedGroups, setCollapsedGroups] = useState<Partial<Record<ObjType, boolean>>>({});
  const [paletteWindowOpen, setPaletteWindowOpen] = useState<boolean>(true);
  const [paletteWindowCollapsed, setPaletteWindowCollapsed] = useState<boolean>(false);
  const [paletteWindowPos, setPaletteWindowPos] = useState<{ x: number; y: number }>({ x: 12, y: 46 });
  const [paletteLayout, setPaletteLayout] = useState<PaletteLayout>(() => loadInitialPaletteLayout());
  const paletteLayoutRef = useRef<PaletteLayout>(paletteLayout);
  paletteLayoutRef.current = paletteLayout;
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const [timeOfDay, setTimeOfDay] = useState<'day' | 'evening' | 'night'>('day');
  const [wallColor, setWallColor] = useState<string>('#87cefa');
  const [showWall, setShowWall] = useState<boolean>(true);
  const [backdropTone, setBackdropTone] = useState<number>(initialBootBackdrop);
  const [snapCornerPoint, setSnapCornerPoint] = useState<[number, number] | null>(null);
  const [dataMessage, setDataMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [exportDirHandle, setExportDirHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [exportingJson, setExportingJson] = useState<boolean>(false);
  const [exportFolderMenuOpen, setExportFolderMenuOpen] = useState<boolean>(false);
  const [exportFolderMenuPos, setExportFolderMenuPos] = useState<{ top: number; left: number } | null>(null);
  const isExportingRef = useRef<boolean>(false);
  const lastExportFileHandleRef = useRef<FileSystemFileHandle | null>(null);
  const exportFolderBtnRef = useRef<HTMLButtonElement | null>(null);
  const exportFolderMenuRef = useRef<HTMLDivElement | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<'allClear' | 'newProject' | 'loadDefault' | null>(null);
  const [hasSavedDefault, setHasSavedDefault] = useState<boolean>(() => {
    if (getBuiltinDefaultGarden() !== null) return true;
    return Boolean(safeLocalStorageGet(DEFAULT_PRESET_STORAGE_KEY));
  });

  const [studioMode, setStudioMode] = useState<StudioMode>('edit');
  const [showcaseHideHud, setShowcaseHideHud] = useState<boolean>(false);
  const [showcaseCameraMode, setShowcaseCameraMode] = useState<ShowcaseCameraMode>('orbitDrone');
  const [droneConfig, setDroneConfig] = useState<DroneConfig>(() => ({ ...DEFAULT_DRONE_CONFIG }));
  const [motionPlaying, setMotionPlaying] = useState<boolean>(true);
  const [motionResetTick, setMotionResetTick] = useState<number>(0);
  const [pickingRouteActorId, setPickingRouteActorId] = useState<string | null>(null);
  const [showcaseActorId, setShowcaseActorId] = useState<string | null>(null);
  const [bgmEnabled, setBgmEnabled] = useState<boolean>(false);
  const [bgmSource, setBgmSource] = useState<BgmSource>('builtin');
  const [builtinBgmTrack, setBuiltinBgmTrack] = useState<BuiltinBgmTrack>('koto');
  const [bgmVolume, setBgmVolume] = useState<number>(0.55);
  const [customBgm, setCustomBgm] = useState<{ name: string; url: string } | null>(null);
  const [bgmProgress, setBgmProgress] = useState<{ currentTime: number; duration: number }>({
    currentTime: 0,
    duration: 0,
  });
  const [bgmSeekingTime, setBgmSeekingTime] = useState<number | null>(null);
  const [lang, setLang] = useState<AppLang>(() => loadInitialLang());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );

  const {
    isOnline,
    isStandalone,
    canInstall,
    iosGuideOpen,
    setIosGuideOpen,
    triggerInstall,
  } = usePwaStatus();

  const handlePwaInstallClick = useCallback(async () => {
    const result = await triggerInstall();
    if (result === 'accepted') {
      setDataMessage({
        type: 'success',
        text: lang === 'en' ? 'App installed' : 'アプリをインストールしました',
      });
    }
  }, [triggerInstall, lang]);

  const t = UI_TEXT[lang];
  const itemNames = ITEM_NAMES_I18N[lang];
  const viewLabels = VIEW_LABELS_I18N[lang];
  const showcaseCameraLabels = SHOWCASE_CAMERA_LABELS_I18N[lang];
  const followAngleLabels = FOLLOW_ANGLE_LABELS_I18N[lang];
  const groundTextureLabels = GROUND_TEXTURE_LABELS_I18N[lang];

  const langRef = useRef<AppLang>(lang);
  langRef.current = lang;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bgmFileInputRef = useRef<HTMLInputElement>(null);
  const bgmEngineRef = useRef<JapaneseGardenBgmEngine | null>(null);
  const sampleAudioRef = useRef<HTMLAudioElement | null>(null);
  const sampleAudioUrlRef = useRef<string | null>(null);
  const customAudioRef = useRef<HTMLAudioElement | null>(null);
  const customBgmUrlRef = useRef<string | null>(null);
  const isScrubbingBgmRef = useRef<boolean>(false);
  const bgmSeekingTimeRef = useRef<number | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const sceneObjectsGroupRef = useRef<THREE.Group | null>(null);
  const actorGroupRefs = useRef<Map<string, THREE.Group>>(new Map());
  const actorBodyRefs = useRef<Map<string, THREE.Group>>(new Map());
  const shoroAnimRefs = useRef<Map<string, { shumoku: THREE.Group | null; bell: THREE.Group | null }>>(new Map());
  const shoroCallbackCacheRef = useRef<Map<string, (refs: { shumoku: THREE.Group | null; bell: THREE.Group | null } | null) => void>>(new Map());
  const getShoroAnimCallback = useCallback((id: string) => {
    let cb = shoroCallbackCacheRef.current.get(id);
    if (!cb) {
      cb = (refs) => {
        if (refs) shoroAnimRefs.current.set(id, refs);
        else shoroAnimRefs.current.delete(id);
      };
      shoroCallbackCacheRef.current.set(id, cb);
    }
    return cb;
  }, []);
  const cameraRef = useRef<THREE.Camera | null>(null);
  const pendingCameraGoalRef = useRef<{ pos: [number, number, number]; target: [number, number, number] } | null>(null);
  const snapCameraGoalRef = useRef<{ pos: [number, number, number]; target: [number, number, number] } | null>(null);
  const activeLiveCameraRef = useRef<CameraPose | null>(
    initialCameraBootstrap.initialPose ?? { ...CAMERA_PRESETS['3d'], viewMode: '3d' }
  );
  const getCurrentCameraPoseRef = useRef<(() => CameraPose | null) | null>(null);
  const cameraSaveTimerRef = useRef<number | null>(null);
  const canAutoSaveCamera = studioMode === 'edit' || showcaseCameraMode === 'fixed';
  const canAutoSaveCameraRef = useRef<boolean>(canAutoSaveCamera);
  canAutoSaveCameraRef.current = canAutoSaveCamera;
  const patternHistoriesRef = useRef<Map<string, HistoryState>>(new Map());
  const hasHydratedPatternsRef = useRef<boolean>(false);
  const touchedBeforeHydrateRef = useRef<boolean>(false);
  const idbDefaultPresetRef = useRef<GardenPresetPayload | null>(null);
  const detectHeightRef = useRef<(x: number, z: number, excludeIds: Set<string>, preferRoof?: boolean) => number>(() => 0);
  const paletteDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const guideWindowDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const pendingGuideDragRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    activated: boolean;
    startGroundX: number | null;
    startGroundZ: number | null;
    origX: number;
    origZ: number;
  } | null>(null);
  const gestureSnapshotRef = useRef<SceneSnapshot | null>(null);
  const pointerDownScreenRef = useRef<{ x: number; y: number } | null>(null);
  const isPaintingGroundRef = useRef<boolean>(false);
  const isSelectingTilesRef = useRef<boolean>(false);
  const selectTileModeRef = useRef<'add' | 'remove'>('add');
  const tileDragRef = useRef<{
    snapshot: SceneSnapshot;
    origTiles: Record<string, GroundTile>;
    movingItems: { gx: number; gz: number; tile: GroundTile }[];
    minDx: number;
    maxDx: number;
    minDz: number;
    maxDz: number;
    startClientX: number;
    startClientY: number;
    activated: boolean;
    startGroundX: number;
    startGroundZ: number;
    dragPlane: THREE.Plane;
    shiftKeyAtStart: boolean;
    clickGx: number;
    clickGz: number;
    lastDx: number;
    lastDz: number;
    lastIsCopy: boolean;
  } | null>(null);
  const tileRayHitVec = useMemo(() => new THREE.Vector3(), []);
  const groundRectRef = useRef<{
    startGx: number;
    startGz: number;
    curGx: number;
    curGz: number;
    planeY: number;
    mode: 'select' | 'erase';
    shiftKey: boolean;
    baseSelected: string[];
    startClientX: number;
    startClientY: number;
    activated: boolean;
  } | null>(null);
  const groundRectRaycaster = useMemo(() => new THREE.Raycaster(), []);
  const groundRectNdc = useMemo(() => new THREE.Vector2(), []);
  const groundRectHit = useMemo(() => new THREE.Vector3(), []);
  const groundRectPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const marqueeShiftRef = useRef<boolean>(false);
  const marqueeRef = useRef<{ startX: number; startY: number; curX: number; curY: number } | null>(null);
  const pendingDragRef = useRef<{
    anchorId: string;
    startClientX: number;
    startClientY: number;
    activated: boolean;
    narrowOnClick: boolean;
    startGroundX: number | null;
    startGroundZ: number | null;
    bulkIds: string[];
    origins: Map<string, [number, number, number]>;
  } | null>(null);

  const startPaletteDrag = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest('button')) return;
      e.preventDefault();
      e.stopPropagation();
      paletteDragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origX: paletteWindowPos.x,
        origY: paletteWindowPos.y,
      };
    },
    [paletteWindowPos]
  );

  const startGuideWindowDrag = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest('button')) return;
      e.preventDefault();
      e.stopPropagation();
      guideWindowDragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origX: guideWindowPos.x,
        origY: guideWindowPos.y,
      };
    },
    [guideWindowPos]
  );

  useEffect(() => {
    const vp = viewportRef.current;
    const syncViewportSize = () => {
      if (viewportRef.current) {
        setViewportSize({
          width: viewportRef.current.clientWidth,
          height: viewportRef.current.clientHeight,
        });
      }
    };
    syncViewportSize();
    let ro: ResizeObserver | null = null;
    if (vp && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncViewportSize);
      ro.observe(vp);
    }
    window.addEventListener('resize', syncViewportSize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncViewportSize);
    };
  }, [studioMode, showcaseHideHud]);

  useEffect(() => {
    safeLocalStorageSet(PALETTE_LAYOUT_STORAGE_KEY, paletteLayout);
  }, [paletteLayout]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = paletteDragRef.current;
      if (drag) {
        const vp = viewportRef.current;
        const vpW = vp ? vp.clientWidth : window.innerWidth;
        const vpH = vp ? vp.clientHeight : window.innerHeight;
        const pWidth =
          paletteLayoutRef.current === 'horizontal'
            ? Math.min(980, Math.max(360, vpW - 24))
            : 288;
        const maxX = Math.max(8, vpW - pWidth - 8);
        const maxY = Math.max(8, vpH - 64);
        const nx = Math.max(8, Math.min(maxX, drag.origX + (e.clientX - drag.startX)));
        const ny = Math.max(8, Math.min(maxY, drag.origY + (e.clientY - drag.startY)));
        setPaletteWindowPos({ x: nx, y: ny });
      }
      const gDrag = guideWindowDragRef.current;
      if (gDrag) {
        const vp = viewportRef.current;
        const maxX = vp ? Math.max(12, vp.clientWidth - 320) : 1000;
        const maxY = vp ? Math.max(12, vp.clientHeight - 60) : 700;
        const nx = Math.max(8, Math.min(maxX, gDrag.origX + (e.clientX - gDrag.startX)));
        const ny = Math.max(8, Math.min(maxY, gDrag.origY + (e.clientY - gDrag.startY)));
        setGuideWindowPos({ x: nx, y: ny });
      }
    };
    const onUp = () => {
      paletteDragRef.current = null;
      guideWindowDragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  const guideEditActive =
    studioMode === 'edit' && guideEditMode && !placingType && !groundPaintMode && !boxSelectMode;
  const selectedGuide = useMemo(
    () => guideLines.find((g) => g.id === selectedGuideId) ?? null,
    [guideLines, selectedGuideId]
  );

  useEffect(() => {
    safeLocalStorageSet(SHOW_GRID_STORAGE_KEY, String(showGrid));
  }, [showGrid]);

  useEffect(() => {
    safeLocalStorageSet(SHOW_GUIDES_STORAGE_KEY, String(showGuides));
  }, [showGuides]);

  useEffect(() => {
    if (selectedGuideId && !guideLines.some((g) => g.id === selectedGuideId)) {
      setSelectedGuideId(guideLines[0]?.id ?? null);
    }
  }, [guideLines, selectedGuideId]);

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedObjects = useMemo(
    () => objects.filter((o) => selectedIdSet.has(o.id)),
    [objects, selectedIdSet]
  );
  const selectedObj = selectedObjects.length === 1 ? selectedObjects[0] : null;
  const lockedCount = useMemo(() => objects.filter((o) => o.locked).length, [objects]);
  const actorObjects = useMemo(() => objects.filter((o) => ACTOR_TYPES.has(o.type)), [objects]);
  const actorIdSet = useMemo(() => new Set(actorObjects.map((a) => a.id)), [actorObjects]);
  const selectedActor = useMemo(() => {
    if (showcaseActorId && actorIdSet.has(showcaseActorId)) {
      return actorObjects.find((a) => a.id === showcaseActorId) ?? null;
    }
    return actorObjects[0] ?? null;
  }, [showcaseActorId, actorIdSet, actorObjects]);
  const followTargetId = useMemo(() => {
    if (droneConfig.followActorId && actorIdSet.has(droneConfig.followActorId)) {
      return droneConfig.followActorId;
    }
    if (selectedActor) return selectedActor.id;
    return actorObjects[0]?.id ?? null;
  }, [droneConfig.followActorId, actorIdSet, selectedActor, actorObjects]);

  const namakoCornerMap = useMemo(() => computeNamakoCornerMap(objects), [objects]);
  const bukeYashikiCornerMap = useMemo(() => computeBukeYashikiCornerMap(objects), [objects]);
  const suiroNetworkMap = useMemo(() => computeSuiroNetworkMap(objects), [objects]);

  const groundTileCount = useMemo(() => Object.keys(groundTiles).length, [groundTiles]);

  // 種類ごとにグループ化
  const groupedTypes = useMemo(() => {
    const map = new Map<ObjType, GardenObject[]>();
    for (const key of Object.keys(ITEM_NAMES) as ObjType[]) {
      const list = objects.filter((o) => o.type === key);
      if (list.length > 0) map.set(key, list);
    }
    return Array.from(map.entries());
  }, [objects]);

  // 選択中タブの種類が0件になったら「すべて」へ戻す
  useEffect(() => {
    if (activeTab !== 'all' && !objects.some((o) => o.type === activeTab)) {
      setActiveTab('all');
    }
  }, [objects, activeTab]);

  // オブジェクト選択時はその種類グループを自動展開
  useEffect(() => {
    if (!selectedObj) return;
    setCollapsedGroups((prev) =>
      (prev[selectedObj.type] ?? true) ? { ...prev, [selectedObj.type]: false } : prev
    );
  }, [selectedObj]);

  useEffect(() => {
    if (!dataMessage) return;
    const timer = setTimeout(() => setDataMessage(null), 3500);
    return () => clearTimeout(timer);
  }, [dataMessage]);

  // HUD・サイドバー表示切替時にキャンバスサイズを確実に再計算させる
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
    });
    return () => cancelAnimationFrame(raf);
  }, [showcaseHideHud, studioMode]);

  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage access issues
    }
  }, [lang]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setDataMessage({ type: 'error', text: UI_TEXT[lang].msg.fullscreenFailed });
    }
  }, [lang]);

  // 鑑賞モード用BGMの再生・停止・音源切替制御
  useEffect(() => {
    if (!bgmEngineRef.current) {
      bgmEngineRef.current = new JapaneseGardenBgmEngine();
    }
    const engine = bgmEngineRef.current;
    const customAudio = customAudioRef.current;
    const activeTrack =
      BUILTIN_BGM_TRACKS.find((track) => track.id === builtinBgmTrack) ?? BUILTIN_BGM_TRACKS[0];

    // 鑑賞モード中は停止中でもメタデータ（総再生時間）を読み込んで進捗ゲージを表示できるようにする
    if (studioMode === 'showcase') {
      if (bgmSource === 'custom' && customBgm) {
        if (customAudio && customAudio.src !== customBgm.url) {
          customAudio.preload = 'metadata';
          customAudio.src = customBgm.url;
          customAudio.currentTime = 0;
        }
      } else if (activeTrack.url) {
        if (!sampleAudioRef.current) {
          sampleAudioRef.current = new Audio();
          sampleAudioRef.current.preload = 'metadata';
        }
        const sampleAudio = sampleAudioRef.current;
        if (sampleAudioUrlRef.current !== activeTrack.url) {
          sampleAudio.pause();
          sampleAudio.preload = 'metadata';
          sampleAudio.src = activeTrack.url;
          sampleAudio.currentTime = 0;
          sampleAudioUrlRef.current = activeTrack.url;
          sampleAudio.load();
          setBgmProgress({ currentTime: 0, duration: 0 });
        }
      }
    }

    const shouldPlay = studioMode === 'showcase' && bgmEnabled;

    if (!shouldPlay) {
      engine.stop();
      if (sampleAudioRef.current) sampleAudioRef.current.pause();
      if (customAudio) customAudio.pause();
      return;
    }

    if (bgmSource === 'custom' && customBgm) {
      engine.stop();
      if (sampleAudioRef.current) sampleAudioRef.current.pause();
      if (customAudio) {
        if (customAudio.src !== customBgm.url) {
          customAudio.src = customBgm.url;
        }
        customAudio.loop = true;
        customAudio.volume = bgmVolume;
        customAudio.play().catch(() => {
          setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.audioPlaybackBlocked });
        });
      }
    } else if (activeTrack.url) {
      engine.stop();
      if (customAudio) customAudio.pause();
      const sampleAudio = sampleAudioRef.current!;
      sampleAudio.loop = true;
      sampleAudio.volume = bgmVolume;
      sampleAudio.play().catch(() => {
        setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.audioPlaybackBlocked });
      });
    } else {
      if (sampleAudioRef.current) sampleAudioRef.current.pause();
      if (customAudio) customAudio.pause();
      engine.setVolume(bgmVolume);
      void engine.start();
    }
  }, [studioMode, bgmEnabled, bgmSource, builtinBgmTrack, customBgm]);

  // 再生位置・総時間の進捗ゲージ同期
  useEffect(() => {
    if (studioMode !== 'showcase') return;

    const activeTrack =
      BUILTIN_BGM_TRACKS.find((track) => track.id === builtinBgmTrack) ?? BUILTIN_BGM_TRACKS[0];

    const syncProgress = () => {
      let currentTime = 0;
      let duration = 0;
      if (bgmSource === 'custom' && customBgm) {
        const audio = customAudioRef.current;
        currentTime = audio?.currentTime ?? 0;
        duration = audio && Number.isFinite(audio.duration) ? audio.duration : 0;
      } else if (activeTrack.url) {
        const audio = sampleAudioRef.current;
        currentTime = audio?.currentTime ?? 0;
        duration = audio && Number.isFinite(audio.duration) ? audio.duration : 0;
      } else {
        const engine = bgmEngineRef.current;
        currentTime = engine?.getCurrentTime() ?? 0;
        duration = engine?.getDuration() ?? 0;
      }
      setBgmProgress((prev) => {
        if (Math.abs(prev.currentTime - currentTime) < 0.08 && Math.abs(prev.duration - duration) < 0.08) {
          return prev;
        }
        return { currentTime, duration };
      });
    };

    syncProgress();
    const audioEl =
      bgmSource === 'custom' && customBgm
        ? customAudioRef.current
        : activeTrack.url
          ? sampleAudioRef.current
          : null;

    if (audioEl) {
      audioEl.addEventListener('loadedmetadata', syncProgress);
      audioEl.addEventListener('durationchange', syncProgress);
      audioEl.addEventListener('timeupdate', syncProgress);
      audioEl.addEventListener('seeked', syncProgress);
    }
    const timer = window.setInterval(syncProgress, 180);

    return () => {
      window.clearInterval(timer);
      if (audioEl) {
        audioEl.removeEventListener('loadedmetadata', syncProgress);
        audioEl.removeEventListener('durationchange', syncProgress);
        audioEl.removeEventListener('timeupdate', syncProgress);
        audioEl.removeEventListener('seeked', syncProgress);
      }
    };
  }, [studioMode, bgmEnabled, bgmSource, builtinBgmTrack, customBgm]);

  const seekBgmTo = useCallback(
    (seconds: number) => {
      const safeSec = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
      const activeTrack =
        BUILTIN_BGM_TRACKS.find((track) => track.id === builtinBgmTrack) ?? BUILTIN_BGM_TRACKS[0];

      if (bgmSource === 'custom' && customBgm) {
        const audio = customAudioRef.current;
        if (audio) {
          const maxDur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : safeSec;
          const target = Math.min(maxDur, safeSec);
          audio.currentTime = target;
          setBgmProgress((prev) => ({ ...prev, currentTime: target }));
        }
      } else if (activeTrack.url) {
        const audio = sampleAudioRef.current;
        if (audio) {
          const maxDur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : safeSec;
          const target = Math.min(maxDur, safeSec);
          audio.currentTime = target;
          setBgmProgress((prev) => ({ ...prev, currentTime: target }));
        }
      } else {
        const engine = bgmEngineRef.current;
        if (engine) {
          engine.seekTo(safeSec);
          setBgmProgress({ currentTime: engine.getCurrentTime(), duration: engine.getDuration() });
        }
      }
    },
    [bgmSource, customBgm, builtinBgmTrack]
  );

  const stopBgm = useCallback(() => {
    bgmEngineRef.current?.stop();
    if (sampleAudioRef.current) sampleAudioRef.current.pause();
    if (customAudioRef.current) customAudioRef.current.pause();
    isScrubbingBgmRef.current = false;
    bgmSeekingTimeRef.current = null;
    setBgmSeekingTime(null);
    seekBgmTo(0);
    setBgmEnabled(false);
  }, [seekBgmTo]);

  const nudgeBgmBy = useCallback(
    (deltaSeconds: number) => {
      const baseTime = bgmSeekingTimeRef.current ?? bgmProgress.currentTime;
      const dur =
        Number.isFinite(bgmProgress.duration) && bgmProgress.duration > 0 ? bgmProgress.duration : 0;
      const maxTarget = dur > 0 ? Math.max(0, dur - 0.5) : Math.max(0, baseTime + deltaSeconds);
      const nextTime = Math.max(0, Math.min(maxTarget, baseTime + deltaSeconds));
      seekBgmTo(nextTime);
    },
    [bgmProgress.currentTime, bgmProgress.duration, seekBgmTo]
  );

  useEffect(() => {
    bgmEngineRef.current?.setVolume(bgmVolume);
    if (sampleAudioRef.current) {
      sampleAudioRef.current.volume = bgmVolume;
    }
    if (customAudioRef.current) {
      customAudioRef.current.volume = bgmVolume;
    }
  }, [bgmVolume]);

  useEffect(() => {
    return () => {
      bgmEngineRef.current?.dispose();
      bgmEngineRef.current = null;
      if (sampleAudioRef.current) {
        sampleAudioRef.current.pause();
        sampleAudioRef.current.removeAttribute('src');
        sampleAudioRef.current = null;
      }
      sampleAudioUrlRef.current = null;
      if (customAudioRef.current) {
        customAudioRef.current.pause();
        customAudioRef.current.removeAttribute('src');
        customAudioRef.current = null;
      }
      if (customBgmUrlRef.current) {
        URL.revokeObjectURL(customBgmUrlRef.current);
        customBgmUrlRef.current = null;
      }
    };
  }, []);

  const stepBuiltinBgmTrack = useCallback((delta: number) => {
    setBuiltinBgmTrack((prev) => {
      const idx = BUILTIN_BGM_TRACKS.findIndex((track) => track.id === prev);
      const baseIdx = idx >= 0 ? idx : 0;
      const nextIdx = (baseIdx + delta + BUILTIN_BGM_TRACKS.length) % BUILTIN_BGM_TRACKS.length;
      return BUILTIN_BGM_TRACKS[nextIdx].id;
    });
    setBgmSource('builtin');
  }, []);

  const handleUploadBgmFile = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i.test(file.name)) {
      setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.invalidAudioType });
      return;
    }

    if (!customAudioRef.current) {
      customAudioRef.current = new Audio();
    }
    if (customBgmUrlRef.current) {
      URL.revokeObjectURL(customBgmUrlRef.current);
    }

    const nextUrl = URL.createObjectURL(file);
    customBgmUrlRef.current = nextUrl;
    setCustomBgm({ name: file.name, url: nextUrl });
    setBgmSource('custom');
    setBgmEnabled(true);
    setDataMessage({ type: 'success', text: UI_TEXT[langRef.current].msg.audioLoaded(file.name) });
  }, []);

  const clearCustomBgm = useCallback(() => {
    if (customAudioRef.current) {
      customAudioRef.current.pause();
      customAudioRef.current.removeAttribute('src');
    }
    if (customBgmUrlRef.current) {
      URL.revokeObjectURL(customBgmUrlRef.current);
      customBgmUrlRef.current = null;
    }
    setCustomBgm(null);
    setBgmSource('builtin');
    setDataMessage({ type: 'success', text: UI_TEXT[langRef.current].msg.audioCleared });
  }, []);

  const envSettings = {
    day: {
      fogColor: '#e0f7fa',
      ambientIntensity: 0.3,
      sunPosition: [15, 25, 10] as [number, number, number],
      dirLightIntensity: 1.5,
      dirLightColor: '#ffffff',
      skyTurbidity: 0.5,
      skyRayleigh: 1.2,
      cloudOpacity: 0.6,
      cloudColor: '#ffffff',
    },
    evening: {
      fogColor: '#ffdbd4',
      ambientIntensity: 0.15,
      sunPosition: [20, 2, -15] as [number, number, number],
      dirLightIntensity: 1.0,
      dirLightColor: '#ffb3a1',
      skyTurbidity: 6,
      skyRayleigh: 3.5,
      cloudOpacity: 0.5,
      cloudColor: '#ffcbbd',
    },
    night: {
      fogColor: '#080c14',
      ambientIntensity: 0.05,
      sunPosition: [0, -20, 0] as [number, number, number],
      dirLightIntensity: 0.3,
      dirLightColor: '#8ca8ff',
      skyTurbidity: 0.1,
      skyRayleigh: 0.1,
      cloudOpacity: 0.2,
      cloudColor: '#2a3a5b',
    },
  };

  const currentEnv = envSettings[timeOfDay];
  const groundMaterials = useMemo(() => getGroundMaterials(), []);
  const groundMaterial = groundMaterials[groundConfig.texture].baseMaterial;
  const baseGroundY = groundConfig.elevation ?? 0;
  const backdropHex = useMemo(() => monotoneToneToHex(backdropTone), [backdropTone]);

  // 地面全体の色調と明るさをマテリアルへ反映
  useEffect(() => {
    groundMaterial.color.set(groundConfig.color).multiplyScalar(groundConfig.brightness);
    groundMaterial.needsUpdate = true;
  }, [groundMaterial, groundConfig.color, groundConfig.brightness]);

  // アクティブパターンの現在スナップショット構築（配置・地面・ガイド線・環境・個別視点・ライブカメラ一式）
  const buildLivePatternSnapshot = useCallback(
    (base?: GardenPattern): GardenPattern => {
      const curPose =
        getCurrentCameraPoseRef.current?.() ?? activeLiveCameraRef.current ?? base?.lastCamera ?? null;
      return {
        id: base?.id ?? activePatternId,
        name: base?.name ?? UI_TEXT[langRef.current].patterns.defaultPatternName(1),
        objects: cloneGardenObjects(objects),
        groundConfig: { ...groundConfig },
        groundTiles: cloneGroundTilesMap(groundTiles),
        guideLines: cloneGuideLines(guideLines),
        backdropTone,
        timeOfDay,
        wallColor,
        showWall,
        cameraBookmarks: cloneCameraBookmarksList(cameraBookmarks),
        activeBookmarkId,
        cameraStartupMode,
        ...(curPose ? { lastCamera: curPose } : {}),
      };
    },
    [
      activePatternId,
      objects,
      groundConfig,
      groundTiles,
      guideLines,
      backdropTone,
      timeOfDay,
      wallColor,
      showWall,
      cameraBookmarks,
      activeBookmarkId,
      cameraStartupMode,
    ]
  );

  // ユーザーが初回IndexedDB読み込み前に操作したかを記録
  useEffect(() => {
    if (history.past.length > 0) {
      touchedBeforeHydrateRef.current = true;
    }
  }, [history.past.length]);

  // 初回マウント時に IndexedDB から複数パターン・デフォルトプリセットを非同期復元
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [storedWorkspace, storedDefaultRaw, storedExportDir, storedExportFile] = await Promise.all([
          loadPatternsFromIndexedDb<unknown>(),
          loadDefaultPresetFromIndexedDb(),
          loadExportDirHandleFromIndexedDb(),
          loadExportFileHandleFromIndexedDb(),
        ]);
        if (cancelled) return;

        if (storedExportDir) {
          setExportDirHandle(storedExportDir);
        }
        if (storedExportFile) {
          lastExportFileHandleRef.current = storedExportFile;
        }

        if (storedDefaultRaw) {
          const parsedDefault = parsePresetPayload(storedDefaultRaw);
          if (parsedDefault) {
            idbDefaultPresetRef.current = parsedDefault;
            setHasSavedDefault(true);
          }
        }

        if (storedWorkspace && !touchedBeforeHydrateRef.current) {
          const sanitized = sanitizePatternArray(storedWorkspace.patterns, langRef.current);
          if (sanitized.length > 0) {
            const target =
              sanitized.find((p) => p.id === storedWorkspace.activePatternId) ?? sanitized[0];
            setPatterns(sanitized);
            setActivePatternId(target.id);
            dispatchHistory({
              type: 'REPLACE_HISTORY',
              history: {
                past: [],
                present: {
                  objects: cloneGardenObjects(target.objects),
                  groundConfig: { ...target.groundConfig },
                  groundTiles: cloneGroundTilesMap(target.groundTiles),
                },
                future: [],
              },
            });
            setGuideLines(cloneGuideLines(target.guideLines ?? []));
            setBackdropTone(target.backdropTone);
            setTimeOfDay(target.timeOfDay);
            setWallColor(target.wallColor);
            setShowWall(target.showWall);
            setCameraBookmarks(cloneCameraBookmarksList(target.cameraBookmarks));
            setActiveBookmarkId(target.activeBookmarkId);
            setCameraStartupMode(target.cameraStartupMode);

            const targetBookmark =
              target.cameraBookmarks.find((b) => b.id === target.activeBookmarkId) ??
              target.cameraBookmarks[0] ??
              null;
            const desiredPose =
              target.cameraStartupMode === 'custom' && targetBookmark
                ? targetBookmark.pose
                : target.lastCamera ?? targetBookmark?.pose ?? null;
            const initPose = initialCameraBootstrap.initialPose;
            const poseChanged =
              desiredPose &&
              (!initPose ||
                Math.abs(desiredPose.pos[0] - initPose.pos[0]) > 0.05 ||
                Math.abs(desiredPose.pos[1] - initPose.pos[1]) > 0.05 ||
                Math.abs(desiredPose.pos[2] - initPose.pos[2]) > 0.05 ||
                Math.abs(desiredPose.target[0] - initPose.target[0]) > 0.05 ||
                Math.abs(desiredPose.target[1] - initPose.target[1]) > 0.05 ||
                Math.abs(desiredPose.target[2] - initPose.target[2]) > 0.05);
            if (poseChanged && desiredPose) {
              activeLiveCameraRef.current = desiredPose;
              pendingCameraGoalRef.current = null;
              snapCameraGoalRef.current = { pos: desiredPose.pos, target: desiredPose.target };
              if (
                desiredPose.viewMode &&
                (desiredPose.viewMode === 'top' ||
                  desiredPose.viewMode === '3d' ||
                  desiredPose.viewMode === 'street')
              ) {
                setViewMode(desiredPose.viewMode);
              }
              setSnapTrigger((c) => c + 1);
            } else if (desiredPose) {
              activeLiveCameraRef.current = desiredPose;
            }
          }
        }
      } finally {
        if (!cancelled) {
          hasHydratedPatternsRef.current = true;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialCameraBootstrap]);

  // IndexedDB（全パターン本体）＋ localStorage（アクティブ1件の軽量キャッシュ・容量超過時は無害にスキップ）へ自動保存
  useEffect(() => {
    const timer = setTimeout(() => {
      safeLocalStorageSet(STORAGE_KEY, JSON.stringify(objects));
      safeLocalStorageSet(GROUND_STORAGE_KEY, JSON.stringify({ groundConfig, groundTiles, backdropTone }));
      safeLocalStorageSet(GUIDE_STORAGE_KEY, JSON.stringify(guideLines));

      if (hasHydratedPatternsRef.current) {
        const nextPatterns = patterns.map((p) =>
          p.id === activePatternId ? buildLivePatternSnapshot(p) : p
        );
        void savePatternsToIndexedDb(nextPatterns, activePatternId);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [
    objects,
    groundConfig,
    groundTiles,
    guideLines,
    backdropTone,
    timeOfDay,
    wallColor,
    showWall,
    cameraBookmarks,
    activeBookmarkId,
    cameraStartupMode,
    patterns,
    activePatternId,
    buildLivePatternSnapshot,
  ]);

  // カメラ視点の自動保存・開始視点登録・呼出
  const persistLastCameraPose = useCallback((pose: CameraPose | null) => {
    if (!pose) return;
    activeLiveCameraRef.current = pose;
    safeLocalStorageSet(LAST_CAMERA_STORAGE_KEY, JSON.stringify(pose));
  }, []);

  const commitLastCameraNow = useCallback(() => {
    if (cameraSaveTimerRef.current !== null) {
      window.clearTimeout(cameraSaveTimerRef.current);
      cameraSaveTimerRef.current = null;
    }
    if (!canAutoSaveCameraRef.current) return;
    const pose = getCurrentCameraPoseRef.current?.() ?? null;
    persistLastCameraPose(pose);
    if (hasHydratedPatternsRef.current) {
      const nextPatterns = patterns.map((p) =>
        p.id === activePatternId
          ? { ...buildLivePatternSnapshot(p), ...(pose ? { lastCamera: pose } : {}) }
          : p
      );
      void savePatternsToIndexedDb(nextPatterns, activePatternId);
    }
  }, [persistLastCameraPose, patterns, activePatternId, buildLivePatternSnapshot]);

  const scheduleLastCameraSave = useCallback(() => {
    if (cameraSaveTimerRef.current !== null) {
      window.clearTimeout(cameraSaveTimerRef.current);
    }
    cameraSaveTimerRef.current = window.setTimeout(() => {
      cameraSaveTimerRef.current = null;
      if (!canAutoSaveCameraRef.current) return;
      const pose = getCurrentCameraPoseRef.current?.() ?? null;
      persistLastCameraPose(pose);
      if (hasHydratedPatternsRef.current && pose) {
        const nextPatterns = patterns.map((p) =>
          p.id === activePatternId
            ? { ...buildLivePatternSnapshot(p), lastCamera: pose }
            : p
        );
        void savePatternsToIndexedDb(nextPatterns, activePatternId);
      }
    }, 300);
  }, [persistLastCameraPose, patterns, activePatternId, buildLivePatternSnapshot]);

  useEffect(() => {
    const handlePageHide = () => {
      commitLastCameraNow();
    };
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      if (cameraSaveTimerRef.current !== null) {
        window.clearTimeout(cameraSaveTimerRef.current);
        cameraSaveTimerRef.current = null;
      }
    };
  }, [commitLastCameraNow]);

  const activeBookmark = useMemo(
    () => cameraBookmarks.find((b) => b.id === activeBookmarkId) ?? cameraBookmarks[0] ?? null,
    [cameraBookmarks, activeBookmarkId]
  );

  const persistCameraBookmarks = useCallback((nextBookmarks: CameraBookmark[], nextActiveId: string | null) => {
    safeLocalStorageSet(START_CAMERA_BOOKMARKS_STORAGE_KEY, JSON.stringify(nextBookmarks));
    if (nextActiveId) {
      safeLocalStorageSet(ACTIVE_CAMERA_BOOKMARK_STORAGE_KEY, nextActiveId);
    } else {
      safeLocalStorageRemove(ACTIVE_CAMERA_BOOKMARK_STORAGE_KEY);
    }
  }, []);

  const jumpToCameraPose = useCallback((pose: CameraPose) => {
    pendingCameraGoalRef.current = { pos: pose.pos, target: pose.target };
    if (pose.viewMode && (pose.viewMode === 'top' || pose.viewMode === '3d' || pose.viewMode === 'street')) {
      setViewMode(pose.viewMode);
    }
    setPresetTrigger((c) => c + 1);
  }, []);

  const selectCameraBookmark = useCallback(
    (bookmarkId: string) => {
      const target = cameraBookmarks.find((b) => b.id === bookmarkId);
      if (!target) return;
      setActiveBookmarkId(target.id);
      setRenamingBookmarkId(null);
      persistCameraBookmarks(cameraBookmarks, target.id);
      jumpToCameraPose(target.pose);
    },
    [cameraBookmarks, persistCameraBookmarks, jumpToCameraPose]
  );

  const addCameraBookmark = useCallback(() => {
    const pose = getCurrentCameraPoseRef.current?.() ?? null;
    if (!pose) return;
    if (cameraBookmarks.length >= MAX_CAMERA_BOOKMARKS) {
      setDataMessage({
        type: 'error',
        text: UI_TEXT[langRef.current].msg.startViewLimitReached(MAX_CAMERA_BOOKMARKS),
      });
      return;
    }
    const existingNames = new Set(cameraBookmarks.map((b) => b.name));
    const defaultPrefixRegex = /^(?:視点|View)\s+(\d+)$/i;
    let maxNum = 0;
    for (const b of cameraBookmarks) {
      const m = b.name.trim().match(defaultPrefixRegex);
      if (m) {
        const parsed = Number(m[1]);
        if (Number.isFinite(parsed) && parsed > maxNum) {
          maxNum = parsed;
        }
      }
    }
    let num = maxNum + 1;
    let candidateName = UI_TEXT[langRef.current].hud.defaultViewName(num);
    while (existingNames.has(candidateName)) {
      num += 1;
      candidateName = UI_TEXT[langRef.current].hud.defaultViewName(num);
    }
    const nextBookmark: CameraBookmark = {
      id: `cam-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: candidateName,
      pose,
    };
    const nextList = [...cameraBookmarks, nextBookmark];
    setCameraBookmarks(nextList);
    setActiveBookmarkId(nextBookmark.id);
    setRenamingBookmarkId(null);
    setPendingDeleteBookmarkId(null);
    persistCameraBookmarks(nextList, nextBookmark.id);
    persistLastCameraPose(pose);
    setDataMessage({ type: 'success', text: UI_TEXT[langRef.current].msg.startViewAdded(candidateName) });
  }, [cameraBookmarks, persistCameraBookmarks, persistLastCameraPose]);

  const overwriteActiveBookmark = useCallback(() => {
    if (!activeBookmark) {
      addCameraBookmark();
      return;
    }
    const pose = getCurrentCameraPoseRef.current?.() ?? null;
    if (!pose) return;
    const nextList = cameraBookmarks.map((b) => (b.id === activeBookmark.id ? { ...b, pose } : b));
    setCameraBookmarks(nextList);
    persistCameraBookmarks(nextList, activeBookmark.id);
    persistLastCameraPose(pose);
    setDataMessage({ type: 'success', text: UI_TEXT[langRef.current].msg.startViewUpdated(activeBookmark.name) });
  }, [activeBookmark, addCameraBookmark, cameraBookmarks, persistCameraBookmarks, persistLastCameraPose]);

  const commitRenameBookmark = useCallback(() => {
    if (!renamingBookmarkId) return;
    const target = cameraBookmarks.find((b) => b.id === renamingBookmarkId);
    const trimmed = renameBookmarkDraft.trim().slice(0, 24);
    setRenamingBookmarkId(null);
    if (!target || !trimmed || trimmed === target.name) return;
    const nextList = cameraBookmarks.map((b) => (b.id === target.id ? { ...b, name: trimmed } : b));
    setCameraBookmarks(nextList);
    persistCameraBookmarks(nextList, activeBookmark?.id ?? target.id);
    setDataMessage({ type: 'success', text: UI_TEXT[langRef.current].msg.startViewRenamed(trimmed) });
  }, [renamingBookmarkId, renameBookmarkDraft, cameraBookmarks, activeBookmark, persistCameraBookmarks]);

  const moveCameraBookmark = useCallback(
    (bookmarkId: string, delta: -1 | 1) => {
      const idx = cameraBookmarks.findIndex((b) => b.id === bookmarkId);
      if (idx < 0) return;
      const targetIdx = idx + delta;
      if (targetIdx < 0 || targetIdx >= cameraBookmarks.length) return;
      const nextList = [...cameraBookmarks];
      const [moved] = nextList.splice(idx, 1);
      nextList.splice(targetIdx, 0, moved);
      setCameraBookmarks(nextList);
      persistCameraBookmarks(nextList, activeBookmark?.id ?? null);
    },
    [cameraBookmarks, activeBookmark, persistCameraBookmarks]
  );

  const deleteBookmarkById = useCallback(
    (bookmarkId: string) => {
      const idx = cameraBookmarks.findIndex((b) => b.id === bookmarkId);
      if (idx < 0) return;
      const target = cameraBookmarks[idx];
      const nextList = cameraBookmarks.filter((b) => b.id !== bookmarkId);
      const nextActiveId =
        activeBookmark?.id === bookmarkId
          ? nextList[Math.min(idx, nextList.length - 1)]?.id ?? null
          : activeBookmark?.id ?? nextList[0]?.id ?? null;
      setCameraBookmarks(nextList);
      setActiveBookmarkId(nextActiveId);
      setRenamingBookmarkId(null);
      setPendingDeleteBookmarkId(null);
      persistCameraBookmarks(nextList, nextActiveId);
      if (nextList.length === 0 && cameraStartupMode === 'custom') {
        setCameraStartupMode('last');
        safeLocalStorageSet(CAMERA_STARTUP_MODE_STORAGE_KEY, 'last');
      }
      if (nextList.length === 0) {
        setViewDropdownOpen(false);
      }
      setDataMessage({ type: 'success', text: UI_TEXT[langRef.current].msg.startViewDeleted(target.name) });
    },
    [activeBookmark, cameraBookmarks, cameraStartupMode, persistCameraBookmarks]
  );

  useLayoutEffect(() => {
    if (!viewDropdownOpen) return;
    const updatePos = () => {
      const trigger = viewDropdownTriggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const menuWidth = 280;
      const clampedLeft = Math.max(12, Math.min(rect.left, window.innerWidth - menuWidth - 12));
      setViewDropdownPos({ top: rect.bottom + 4, left: clampedLeft });
    };
    updatePos();
    window.addEventListener('resize', updatePos);
    return () => window.removeEventListener('resize', updatePos);
  }, [viewDropdownOpen, startViewBarOpen, cameraBookmarks.length]);

  useEffect(() => {
    if (!startViewBarOpen || (studioMode === 'showcase' && (showcaseHideHud || showcaseCameraMode !== 'fixed'))) {
      setViewDropdownOpen(false);
      setPendingDeleteBookmarkId(null);
    }
  }, [startViewBarOpen, studioMode, showcaseHideHud, showcaseCameraMode]);

  useEffect(() => {
    if (!viewDropdownOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (viewDropdownTriggerRef.current?.contains(target)) return;
      if (viewDropdownMenuRef.current?.contains(target)) return;
      setViewDropdownOpen(false);
      setPendingDeleteBookmarkId(null);
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [viewDropdownOpen]);

  useLayoutEffect(() => {
    if (!exportFolderMenuOpen) return;
    const updatePos = () => {
      const trigger = exportFolderBtnRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const menuWidth = 240;
      const clampedLeft = Math.max(12, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12));
      setExportFolderMenuPos({ top: rect.bottom + 4, left: clampedLeft });
    };
    updatePos();
    window.addEventListener('resize', updatePos);
    return () => window.removeEventListener('resize', updatePos);
  }, [exportFolderMenuOpen]);

  useEffect(() => {
    if (!exportFolderMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (exportFolderBtnRef.current?.contains(target)) return;
      if (exportFolderMenuRef.current?.contains(target)) return;
      setExportFolderMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [exportFolderMenuOpen]);

  const setStartupModePreference = useCallback(
    (mode: CameraStartupMode) => {
      if (mode === 'custom' && !activeBookmark) {
        setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.startViewNotSaved });
        return;
      }
      setCameraStartupMode(mode);
      safeLocalStorageSet(CAMERA_STARTUP_MODE_STORAGE_KEY, mode);
      setDataMessage({
        type: 'success',
        text:
          mode === 'custom' && activeBookmark
            ? UI_TEXT[langRef.current].msg.startViewModeCustom(activeBookmark.name)
            : UI_TEXT[langRef.current].msg.startViewModeLast,
      });
    },
    [activeBookmark]
  );

  const applyImportedCameraBookmarks = useCallback(
    (
      importedBookmarks: CameraBookmark[] | undefined,
      importedActiveId: string | null | undefined,
      importedStartupMode: CameraStartupMode | undefined
    ) => {
      if (!importedBookmarks || importedBookmarks.length === 0) return;
      const resolvedActiveId =
        importedActiveId && importedBookmarks.some((b) => b.id === importedActiveId)
          ? importedActiveId
          : importedBookmarks[0].id;
      setCameraBookmarks(importedBookmarks);
      setActiveBookmarkId(resolvedActiveId);
      setRenamingBookmarkId(null);
      setPendingDeleteBookmarkId(null);
      setViewDropdownOpen(false);
      persistCameraBookmarks(importedBookmarks, resolvedActiveId);
      if (importedStartupMode === 'custom' || importedStartupMode === 'last') {
        setCameraStartupMode(importedStartupMode);
        safeLocalStorageSet(CAMERA_STARTUP_MODE_STORAGE_KEY, importedStartupMode);
      }
    },
    [persistCameraBookmarks]
  );

  const snapToCameraPose = useCallback(
    (pose: CameraPose) => {
      persistLastCameraPose(pose);
      pendingCameraGoalRef.current = null;
      snapCameraGoalRef.current = { pos: pose.pos, target: pose.target };
      if (pose.viewMode && (pose.viewMode === 'top' || pose.viewMode === '3d' || pose.viewMode === 'street')) {
        setViewMode(pose.viewMode);
      }
      setSnapTrigger((c) => c + 1);
    },
    [persistLastCameraPose]
  );

  // パターン比較（最大5パターン）の切替・複製・名前変更・削除制御
  const applyPatternStateToEditor = useCallback(
    (target: GardenPattern, restoredHistory?: HistoryState, options?: { preserveCamera?: boolean }) => {
      const nextHistory: HistoryState = restoredHistory ?? {
        past: [],
        present: {
          objects: cloneGardenObjects(target.objects),
          groundConfig: { ...target.groundConfig },
          groundTiles: cloneGroundTilesMap(target.groundTiles),
        },
        future: [],
      };
      dispatchHistory({ type: 'REPLACE_HISTORY', history: nextHistory });
      setGuideLines(cloneGuideLines(target.guideLines ?? []));
      setBackdropTone(target.backdropTone);
      setTimeOfDay(target.timeOfDay);
      setWallColor(target.wallColor);
      setShowWall(target.showWall);
      const clonedBookmarks = cloneCameraBookmarksList(target.cameraBookmarks);
      const resolvedActiveBm =
        target.activeBookmarkId && clonedBookmarks.some((b) => b.id === target.activeBookmarkId)
          ? target.activeBookmarkId
          : clonedBookmarks[0]?.id ?? null;
      const resolvedStartupMode: CameraStartupMode =
        target.cameraStartupMode === 'custom' && resolvedActiveBm ? 'custom' : 'last';
      setCameraBookmarks(clonedBookmarks);
      setActiveBookmarkId(resolvedActiveBm);
      setCameraStartupMode(resolvedStartupMode);
      persistCameraBookmarks(clonedBookmarks, resolvedActiveBm);
      safeLocalStorageSet(CAMERA_STARTUP_MODE_STORAGE_KEY, resolvedStartupMode);

      // 各パターン固有のライブカメラ状態を復元（複製直後のみ同カメラを維持・切替時は即時復元）
      const activeBmObj =
        clonedBookmarks.find((b) => b.id === resolvedActiveBm) ?? clonedBookmarks[0] ?? null;
      const poseToRestore: CameraPose =
        target.lastCamera ?? activeBmObj?.pose ?? { ...CAMERA_PRESETS['3d'], viewMode: '3d' };
      if (options?.preserveCamera) {
        persistLastCameraPose(poseToRestore);
      } else {
        snapToCameraPose(poseToRestore);
      }

      // 選択・操作中状態のみクリーンリセット
      setSelectedIds([]);
      setDraggingId(null);
      setHoldingObject(false);
      pendingDragRef.current = null;
      setPlacingType(null);
      setHoverPoint(null);
      setGroundPaintMode(false);
      setHoverCell(null);
      setBoxSelectMode(false);
      setMarqueeBox(null);
      marqueeRef.current = null;
      setPlacingGuideKind(null);
      setHoverGuidePoint(null);
      setDraggingGuideId(null);
      setHoldingGuide(false);
      pendingGuideDragRef.current = null;
      setSelectedGuideId(target.guideLines?.[0]?.id ?? null);
      setPickingRouteActorId(null);
      setShowcaseActorId(null);
      setRenamingBookmarkId(null);
      setPendingDeleteBookmarkId(null);
      setViewDropdownOpen(false);
      setExportFolderMenuOpen(false);
      setRenamingPatternId(null);
      setPendingDeletePatternId(null);
    },
    [persistCameraBookmarks, persistLastCameraPose, snapToCameraPose]
  );

  const switchPattern = useCallback(
    (targetPatternId: string) => {
      if (targetPatternId === activePatternId) return;
      touchedBeforeHydrateRef.current = true;
      const target = patterns.find((p) => p.id === targetPatternId);
      if (!target) return;

      const flushedPatterns = patterns.map((p) =>
        p.id === activePatternId ? buildLivePatternSnapshot(p) : p
      );
      patternHistoriesRef.current.set(activePatternId, history);

      const targetHistory = patternHistoriesRef.current.get(target.id);
      setPatterns(flushedPatterns);
      setActivePatternId(target.id);
      applyPatternStateToEditor(target, targetHistory);
      void savePatternsToIndexedDb(flushedPatterns, target.id);
    },
    [activePatternId, patterns, buildLivePatternSnapshot, history, applyPatternStateToEditor]
  );

  const duplicateCurrentPattern = useCallback(() => {
    touchedBeforeHydrateRef.current = true;
    if (patterns.length >= MAX_PATTERNS) {
      setDataMessage({
        type: 'error',
        text: UI_TEXT[langRef.current].msg.patternLimitReached(MAX_PATTERNS),
      });
      return;
    }
    const existingNames = new Set(patterns.map((p) => p.name));
    const defaultPrefixRegex = /^(?:パターン|Pattern)\s+(\d+)$/i;
    let maxNum = 0;
    for (const p of patterns) {
      const m = p.name.trim().match(defaultPrefixRegex);
      if (m) {
        const parsed = Number(m[1]);
        if (Number.isFinite(parsed) && parsed > maxNum) {
          maxNum = parsed;
        }
      }
    }
    let num = Math.max(maxNum + 1, patterns.length + 1);
    let candidateName = UI_TEXT[langRef.current].patterns.defaultPatternName(num);
    while (existingNames.has(candidateName)) {
      num += 1;
      candidateName = UI_TEXT[langRef.current].patterns.defaultPatternName(num);
    }

    const currentSaved = buildLivePatternSnapshot(patterns.find((p) => p.id === activePatternId));
    patternHistoriesRef.current.set(activePatternId, history);

    const newId = `pat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const duplicated: GardenPattern = {
      id: newId,
      name: candidateName,
      objects: cloneGardenObjects(currentSaved.objects),
      groundConfig: { ...currentSaved.groundConfig },
      groundTiles: cloneGroundTilesMap(currentSaved.groundTiles),
      guideLines: cloneGuideLines(currentSaved.guideLines ?? []),
      backdropTone: currentSaved.backdropTone,
      timeOfDay: currentSaved.timeOfDay,
      wallColor: currentSaved.wallColor,
      showWall: currentSaved.showWall,
      cameraBookmarks: cloneCameraBookmarksList(currentSaved.cameraBookmarks),
      activeBookmarkId: currentSaved.activeBookmarkId,
      cameraStartupMode: currentSaved.cameraStartupMode,
      ...(currentSaved.lastCamera ? { lastCamera: currentSaved.lastCamera } : {}),
    };

    const nextPatterns = patterns.map((p) =>
      p.id === activePatternId ? currentSaved : p
    );
    nextPatterns.push(duplicated);

    const initialHistory: HistoryState = {
      past: [],
      present: {
        objects: cloneGardenObjects(duplicated.objects),
        groundConfig: { ...duplicated.groundConfig },
        groundTiles: cloneGroundTilesMap(duplicated.groundTiles),
      },
      future: [],
    };
    patternHistoriesRef.current.set(duplicated.id, initialHistory);

    setPatterns(nextPatterns);
    setActivePatternId(duplicated.id);
    applyPatternStateToEditor(duplicated, initialHistory, { preserveCamera: true });
    void savePatternsToIndexedDb(nextPatterns, duplicated.id);
    setDataMessage({
      type: 'success',
      text: UI_TEXT[langRef.current].msg.patternDuplicated(candidateName),
    });
  }, [patterns, activePatternId, buildLivePatternSnapshot, history, applyPatternStateToEditor]);

  const commitRenamePattern = useCallback(() => {
    if (!renamingPatternId) return;
    touchedBeforeHydrateRef.current = true;
    const target = patterns.find((p) => p.id === renamingPatternId);
    const trimmed = renamePatternDraft.trim().slice(0, 20);
    setRenamingPatternId(null);
    if (!target || !trimmed || trimmed === target.name) return;

    const nextPatterns = patterns.map((p) => {
      const base = p.id === activePatternId ? buildLivePatternSnapshot(p) : p;
      return p.id === target.id ? { ...base, name: trimmed } : base;
    });
    setPatterns(nextPatterns);
    void savePatternsToIndexedDb(nextPatterns, activePatternId);
    setDataMessage({
      type: 'success',
      text: UI_TEXT[langRef.current].msg.patternRenamed(trimmed),
    });
  }, [renamingPatternId, renamePatternDraft, patterns, activePatternId, buildLivePatternSnapshot]);

  const deletePatternById = useCallback(
    (targetPatternId: string) => {
      touchedBeforeHydrateRef.current = true;
      if (patterns.length <= 1) {
        setPendingDeletePatternId(null);
        setDataMessage({
          type: 'error',
          text: UI_TEXT[langRef.current].msg.patternMinOneRequired,
        });
        return;
      }
      const idx = patterns.findIndex((p) => p.id === targetPatternId);
      if (idx < 0) return;
      const target = patterns[idx];

      const flushed = patterns.map((p) =>
        p.id === activePatternId ? buildLivePatternSnapshot(p) : p
      );
      const nextPatterns = flushed.filter((p) => p.id !== targetPatternId);
      patternHistoriesRef.current.delete(targetPatternId);

      let nextActiveId = activePatternId;
      if (targetPatternId === activePatternId) {
        const fallbackTarget = nextPatterns[Math.min(idx, nextPatterns.length - 1)] ?? nextPatterns[0];
        nextActiveId = fallbackTarget.id;
        const targetHistory = patternHistoriesRef.current.get(fallbackTarget.id);
        setPatterns(nextPatterns);
        setActivePatternId(nextActiveId);
        applyPatternStateToEditor(fallbackTarget, targetHistory);
      } else {
        setPatterns(nextPatterns);
        setPendingDeletePatternId(null);
      }
      void savePatternsToIndexedDb(nextPatterns, nextActiveId);
      setDataMessage({
        type: 'success',
        text: UI_TEXT[langRef.current].msg.patternDeleted(target.name),
      });
    },
    [patterns, activePatternId, buildLivePatternSnapshot, applyPatternStateToEditor]
  );

  // ガイドライン追加・編集・ドラッグ制御
  const addGuideAt = useCallback(
    (kind: GuideLineKind, x: number, z: number) => {
      const clampedX = Math.max(-34, Math.min(34, x));
      const clampedZ = Math.max(-34, Math.min(34, z));
      const snappedX = snapToGrid ? Math.round(clampedX * 2) / 2 : Math.round(clampedX * 100) / 100;
      const snappedZ = snapToGrid ? Math.round(clampedZ * 2) / 2 : Math.round(clampedZ * 100) / 100;
      const nextGuide: GuideLineItem = {
        id: `guide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        kind,
        x: snappedX,
        z: snappedZ,
        width: kind === 'igeta' ? 40 : 68,
        depth: kind === 'igeta' ? 40 : 68,
        armExtend: kind === 'igeta' ? 14 : 0,
        rotationY: 0,
        color: defaultGuideColor,
        visible: true,
      };
      setGuideLines((prev) => [...prev, nextGuide]);
      setSelectedGuideId(nextGuide.id);
      setShowGuides(true);
      setGuideEditMode(true);
    },
    [snapToGrid, defaultGuideColor]
  );

  const addGuideAtCenter = useCallback(
    (kind: GuideLineKind) => {
      let x = 0;
      let z = 0;
      if (kind === 'vLine') {
        for (let step = 0; step < 16; step++) {
          const offset = step === 0 ? 0 : (step % 2 === 1 ? 1 : -1) * Math.ceil(step / 2) * 2;
          if (!guideLines.some((g) => g.kind === 'vLine' && Math.abs(g.x - offset) < 0.25)) {
            x = offset;
            break;
          }
        }
      } else if (kind === 'hLine') {
        for (let step = 0; step < 16; step++) {
          const offset = step === 0 ? 0 : (step % 2 === 1 ? 1 : -1) * Math.ceil(step / 2) * 2;
          if (!guideLines.some((g) => g.kind === 'hLine' && Math.abs(g.z - offset) < 0.25)) {
            z = offset;
            break;
          }
        }
      }
      setPlacingGuideKind(null);
      setHoverGuidePoint(null);
      setPlacingType(null);
      setHoverPoint(null);
      setGroundPaintMode(false);
      setHoverCell(null);
      setBoxSelectMode(false);
      addGuideAt(kind, x, z);
    },
    [guideLines, addGuideAt]
  );

  const updateGuide = useCallback((id: string, patch: Partial<GuideLineItem>) => {
    setGuideLines((prev) =>
      prev.map((g) => {
        if (g.id !== id) return g;
        if (g.locked && patch.locked === undefined) {
          return patch.visible !== undefined ? { ...g, visible: patch.visible } : g;
        }
        return { ...g, ...patch };
      })
    );
  }, []);

  const toggleLockGuide = useCallback((id: string, forceLocked?: boolean) => {
    let nextLocked = false;
    setGuideLines((prev) =>
      prev.map((g) => {
        if (g.id !== id) return g;
        nextLocked = forceLocked !== undefined ? forceLocked : !g.locked;
        return { ...g, locked: nextLocked };
      })
    );
    if (nextLocked) {
      if (pendingGuideDragRef.current?.id === id) {
        pendingGuideDragRef.current = null;
        setHoldingGuide(false);
      }
      setDraggingGuideId((cur) => (cur === id ? null : cur));
    }
  }, []);

  const setAllGuidesLocked = useCallback(
    (locked: boolean) => {
      if (guideLines.length === 0) return;
      setGuideLines((prev) => prev.map((g) => ({ ...g, locked })));
      if (locked) {
        pendingGuideDragRef.current = null;
        setHoldingGuide(false);
        setDraggingGuideId(null);
      }
      setDataMessage({
        type: 'success',
        text: locked
          ? UI_TEXT[langRef.current].msg.guidesLockedAll(guideLines.length)
          : UI_TEXT[langRef.current].msg.guidesUnlockedAll(guideLines.length),
      });
    },
    [guideLines.length]
  );

  const scaleIgetaGuide = useCallback((id: string, factor: number) => {
    setGuideLines((prev) =>
      prev.map((g) => {
        if (g.id !== id || g.kind !== 'igeta' || g.locked) return g;
        const nextW = Math.round(clampNum(g.width * factor, 4, 64, 40) * 10) / 10;
        const nextD = Math.round(clampNum(g.depth * factor, 4, 64, 40) * 10) / 10;
        const nextArm = Math.round(clampNum(g.armExtend * factor, 0, 30, 14) * 10) / 10;
        return { ...g, width: nextW, depth: nextD, armExtend: nextArm };
      })
    );
  }, []);

  const setIgetaSizePreset = useCallback((id: string, squareSize: number, armExtend: number) => {
    setGuideLines((prev) =>
      prev.map((g) =>
        g.id === id && g.kind === 'igeta' && !g.locked
          ? { ...g, width: squareSize, depth: squareSize, armExtend }
          : g
      )
    );
  }, []);

  const duplicateGuide = useCallback((guide: GuideLineItem) => {
    const offset = guide.kind === 'vLine' ? 2 : guide.kind === 'hLine' ? 0 : 2;
    const offsetZ = guide.kind === 'hLine' ? 2 : guide.kind === 'vLine' ? 0 : 2;
    const { locked: _locked, ...rest } = guide;
    const copy: GuideLineItem = {
      ...rest,
      id: `guide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      x: clampNum(guide.x + offset, -34, 34, 0),
      z: clampNum(guide.z + offsetZ, -34, 34, 0),
      visible: true,
      locked: false,
    };
    setGuideLines((prev) => [...prev, copy]);
    setSelectedGuideId(copy.id);
    setShowGuides(true);
    setGuideEditMode(true);
  }, []);

  const deleteGuide = useCallback(
    (id: string) => {
      const target = guideLines.find((g) => g.id === id);
      if (!target) return;
      if (target.locked) {
        setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.guideLocked });
        return;
      }
      setGuideLines((prev) => prev.filter((g) => g.id !== id));
      setSelectedGuideId((cur) => (cur === id ? null : cur));
      setDraggingGuideId((cur) => (cur === id ? null : cur));
    },
    [guideLines]
  );

  const clearAllGuides = useCallback(() => {
    if (guideLines.length === 0) return;
    const unlockedCount = guideLines.filter((g) => !g.locked).length;
    const lockedCount = guideLines.length - unlockedCount;
    if (unlockedCount === 0) {
      setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.guidesAllLocked });
      return;
    }
    setGuideLines((prev) => prev.filter((g) => g.locked));
    setSelectedGuideId((cur) => (guideLines.some((g) => g.id === cur && g.locked) ? cur : null));
    setDraggingGuideId(null);
    setHoldingGuide(false);
    pendingGuideDragRef.current = null;
    setDataMessage({
      type: 'success',
      text:
        lockedCount > 0
          ? UI_TEXT[langRef.current].msg.guidesClearedUnlocked(unlockedCount, lockedCount)
          : UI_TEXT[langRef.current].msg.guidesCleared,
    });
  }, [guideLines]);

  const startGuideClickPlace = useCallback((kind: GuideLineKind) => {
    setPlacingType(null);
    setHoverPoint(null);
    setGroundPaintMode(false);
    setHoverCell(null);
    setBoxSelectMode(false);
    setShowGuides(true);
    setGuideEditMode(true);
    setPlacingGuideKind((prev) => {
      const next = prev === kind ? null : kind;
      if (!next) setHoverGuidePoint(null);
      return next;
    });
  }, []);

  const finishGuideDragGesture = useCallback(() => {
    if (pendingGuideDragRef.current) {
      pendingGuideDragRef.current = null;
    }
    setHoldingGuide(false);
    setDraggingGuideId(null);
  }, []);

  const hoverOverSelectedTile = Boolean(
    groundPaintMode &&
      brushTool === 'select' &&
      hoverCell &&
      selectedTileKeySet.has(`${hoverCell[0]},${hoverCell[1]}`) &&
      Boolean(groundTiles[`${hoverCell[0]},${hoverCell[1]}`])
  );

  // カーソル表示制御
  useEffect(() => {
    if (isCopyingTiles) {
      document.body.style.cursor = 'copy';
    } else if (draggingId || draggingGuideId || isDraggingTiles) {
      document.body.style.cursor = 'grabbing';
    } else if (hoverOverSelectedTile) {
      document.body.style.cursor = 'grab';
    } else if (placingType || placingGuideKind || groundPaintMode || boxSelectMode) {
      document.body.style.cursor = 'crosshair';
    } else {
      document.body.style.cursor = 'auto';
    }
  }, [draggingId, draggingGuideId, isDraggingTiles, isCopyingTiles, hoverOverSelectedTile, placingType, placingGuideKind, groundPaintMode, boxSelectMode]);

  // ドラッグ・ブラシストローク終了時の履歴コミット（通常時は左クリック完了で自動解除）
  const finishDragGesture = useCallback(
    (keepTool = false) => {
      const pending = pendingDragRef.current;
      if (pending) {
        pendingDragRef.current = null;
        setHoldingObject(false);
        if (!pending.activated) {
          if (pending.narrowOnClick) {
            setSelectedIds([pending.anchorId]);
          }
          setSnapCornerPoint(null);
          return;
        }
      } else {
        setHoldingObject(false);
      }

      const wasPaintingGround = isPaintingGroundRef.current;
      if (draggingId) {
        setDraggingId(null);
      }
      setSnapCornerPoint(null);
      isPaintingGroundRef.current = false;
      if (gestureSnapshotRef.current) {
        dispatchHistory({ type: 'COMMIT_SNAPSHOT', snapshot: gestureSnapshotRef.current });
        gestureSnapshotRef.current = null;
      }
      if (wasPaintingGround && !continuousMode && !keepTool) {
        setGroundPaintMode(false);
        setHoverCell(null);
      }
    },
    [draggingId, continuousMode]
  );

  useEffect(() => {
    const onWindowPointerUp = (e: PointerEvent) => {
      isSelectingTilesRef.current = false;
      if (tileDragRef.current) {
        const drag = tileDragRef.current;
        tileDragRef.current = null;
        setIsDraggingTiles(false);
        setIsCopyingTiles(false);
        if (drag.activated && (drag.lastDx !== 0 || drag.lastDz !== 0)) {
          dispatchHistory({ type: 'COMMIT_SNAPSHOT', snapshot: drag.snapshot });
        }
      }
      if (pendingGuideDragRef.current || draggingGuideId || holdingGuide) {
        finishGuideDragGesture();
      }
      if (pendingDragRef.current || draggingId || isPaintingGroundRef.current || gestureSnapshotRef.current) {
        finishDragGesture(e.shiftKey);
      }
    };
    window.addEventListener('pointerup', onWindowPointerUp);
    return () => window.removeEventListener('pointerup', onWindowPointerUp);
  }, [draggingId, draggingGuideId, holdingGuide, finishDragGesture, finishGuideDragGesture]);

  // 範囲選択（マーキー矩形ドラッグ）のウィンドウ追跡
  const completeMarqueeBox = useCallback(
    (box: { startX: number; startY: number; curX: number; curY: number }) => {
      const vp = viewportRef.current;
      const cam = cameraRef.current;
      if (!vp || !cam) return;

      const minX = Math.min(box.startX, box.curX);
      const maxX = Math.max(box.startX, box.curX);
      const minY = Math.min(box.startY, box.curY);
      const maxY = Math.max(box.startY, box.curY);

      if (maxX - minX < 6 && maxY - minY < 6) return;

      const width = vp.clientWidth;
      const height = vp.clientHeight;
      const proj = new THREE.Vector3();
      const matchedIds: string[] = [];

      for (const obj of objects) {
        if (obj.locked) continue;
        const sampleOffsets = [0.45, 0];
        let matched = false;
        for (const dy of sampleOffsets) {
          proj.set(obj.position[0], obj.position[1] + dy, obj.position[2]);
          proj.project(cam);
          if (proj.z < -1 || proj.z > 1) continue;
          const sx = (proj.x * 0.5 + 0.5) * width;
          const sy = (-proj.y * 0.5 + 0.5) * height;
          if (sx >= minX && sx <= maxX && sy >= minY && sy <= maxY) {
            matched = true;
            break;
          }
        }
        if (matched) matchedIds.push(obj.id);
      }

      if (marqueeShiftRef.current) {
        setSelectedIds((prev) => Array.from(new Set([...prev, ...matchedIds])));
      } else {
        setSelectedIds(matchedIds);
      }
      setBoxSelectMode(false);
    },
    [objects]
  );

  useEffect(() => {
    if (!marqueeBox) return;
    const onMove = (e: PointerEvent) => {
      const vp = viewportRef.current;
      const cur = marqueeRef.current;
      if (!vp || !cur) return;
      const rect = vp.getBoundingClientRect();
      const lx = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      const ly = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
      const next = { ...cur, curX: lx, curY: ly };
      marqueeRef.current = next;
      setMarqueeBox(next);
    };
    const onUp = () => {
      const finalBox = marqueeRef.current;
      marqueeRef.current = null;
      setMarqueeBox(null);
      if (finalBox) completeMarqueeBox(finalBox);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [marqueeBox !== null, completeMarqueeBox]);

  // 地面・盛土の四角範囲ドラッグ選択（ウィンドウ追跡）
  useEffect(() => {
    if (!groundRectBox) return;
    const onMove = (e: PointerEvent) => {
      const drag = groundRectRef.current;
      const vp = viewportRef.current;
      const cam = cameraRef.current;
      if (!drag || !vp || !cam) return;

      const rect = vp.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      groundRectNdc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      groundRectRaycaster.setFromCamera(groundRectNdc, cam);
      groundRectPlane.set(THREE.Object3D.DEFAULT_UP, -drag.planeY);
      if (!groundRectRaycaster.ray.intersectPlane(groundRectPlane, groundRectHit)) return;

      const gx = Math.max(SITE_TILE_MIN, Math.min(SITE_TILE_MAX, Math.floor(groundRectHit.x)));
      const gz = Math.max(SITE_TILE_MIN, Math.min(SITE_TILE_MAX, Math.floor(groundRectHit.z)));
      if (!drag.activated && Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY) >= 4) {
        drag.activated = true;
      }
      if (gx === drag.curGx && gz === drag.curGz) return;
      drag.curGx = gx;
      drag.curGz = gz;
      setHoverCell([gx, gz]);
      setGroundRectBox({
        minGx: Math.min(drag.startGx, gx),
        maxGx: Math.max(drag.startGx, gx),
        minGz: Math.min(drag.startGz, gz),
        maxGz: Math.max(drag.startGz, gz),
        y: drag.planeY,
        mode: drag.mode,
      });
    };
    const onUp = () => {
      const drag = groundRectRef.current;
      groundRectRef.current = null;
      setGroundRectBox(null);
      isSelectingTilesRef.current = false;
      if (!drag) return;

      const minGx = Math.min(drag.startGx, drag.curGx);
      const maxGx = Math.max(drag.startGx, drag.curGx);
      const minGz = Math.min(drag.startGz, drag.curGz);
      const maxGz = Math.max(drag.startGz, drag.curGz);

      if (drag.mode === 'erase') {
        const nextTiles = { ...present.groundTiles };
        const erasedSet = new Set<string>();
        let deleted = false;
        for (let tx = minGx; tx <= maxGx; tx++) {
          for (let tz = minGz; tz <= maxGz; tz++) {
            const key = `${tx},${tz}`;
            if (nextTiles[key]) {
              delete nextTiles[key];
              erasedSet.add(key);
              deleted = true;
            }
          }
        }
        if (deleted) {
          dispatchHistory({
            type: 'COMMIT',
            next: { ...present, groundTiles: nextTiles },
          });
          setSelectedTileKeys((prev) =>
            prev.some((k) => erasedSet.has(k)) ? prev.filter((k) => !erasedSet.has(k)) : prev
          );
        }
        return;
      }

      if (!drag.activated && minGx === maxGx && minGz === maxGz) {
        const key = `${drag.startGx},${drag.startGz}`;
        if (drag.shiftKey) {
          setSelectedTileKeys((prev) =>
            prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
          );
        } else {
          setSelectedTileKeys([key]);
        }
        return;
      }

      const rectKeys: string[] = [];
      for (let tx = minGx; tx <= maxGx; tx++) {
        for (let tz = minGz; tz <= maxGz; tz++) {
          rectKeys.push(`${tx},${tz}`);
        }
      }
      if (drag.shiftKey) {
        setSelectedTileKeys(Array.from(new Set([...drag.baseSelected, ...rectKeys])));
      } else {
        setSelectedTileKeys(rectKeys);
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [groundRectBox !== null, groundRectNdc, groundRectRaycaster, groundRectPlane, groundRectHit, present]);

  // Undo / Redo / Delete / Lock 操作
  const handleUndo = useCallback(() => {
    pendingDragRef.current = null;
    tileDragRef.current = null;
    groundRectRef.current = null;
    setGroundRectBox(null);
    setIsDraggingTiles(false);
    setIsCopyingTiles(false);
    setHoldingObject(false);
    setDraggingId(null);
    isPaintingGroundRef.current = false;
    isSelectingTilesRef.current = false;
    dispatchHistory({ type: 'UNDO' });
  }, []);

  const handleRedo = useCallback(() => {
    pendingDragRef.current = null;
    tileDragRef.current = null;
    groundRectRef.current = null;
    setGroundRectBox(null);
    setIsDraggingTiles(false);
    setIsCopyingTiles(false);
    setHoldingObject(false);
    setDraggingId(null);
    isPaintingGroundRef.current = false;
    isSelectingTilesRef.current = false;
    dispatchHistory({ type: 'REDO' });
  }, []);

  const deleteObject = useCallback(
    (id: string) => {
      const target = objects.find((o) => o.id === id);
      if (!target || target.locked) return;
      const nextObjects = objects.filter((o) => o.id !== id);
      dispatchHistory({ type: 'COMMIT', next: { ...present, objects: nextObjects } });
      setSelectedIds((prev) => prev.filter((sid) => sid !== id));
      if (draggingId === id) setDraggingId(null);
    },
    [present, objects, draggingId]
  );

  const deleteSelectedObjects = useCallback(() => {
    if (selectedIds.length === 0) return;
    const deletableSet = new Set(
      objects.filter((o) => selectedIdSet.has(o.id) && !o.locked).map((o) => o.id)
    );
    if (deletableSet.size === 0) {
      setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.selectedLocked });
      return;
    }
    const nextObjects = objects.filter((o) => !deletableSet.has(o.id));
    dispatchHistory({ type: 'COMMIT', next: { ...present, objects: nextObjects } });
    setSelectedIds((prev) => prev.filter((id) => !deletableSet.has(id)));
    if (draggingId && deletableSet.has(draggingId)) setDraggingId(null);
  }, [present, objects, selectedIds.length, selectedIdSet, draggingId]);

  const executeAllClear = useCallback(() => {
    touchedBeforeHydrateRef.current = true;
    dispatchHistory({
      type: 'COMMIT',
      next: {
        objects: [],
        groundConfig: { ...DEFAULT_GROUND_CONFIG },
        groundTiles: {},
      },
    });
    setSelectedIds([]);
    setDraggingId(null);
    setHoldingObject(false);
    pendingDragRef.current = null;
    setPlacingType(null);
    setHoverPoint(null);
    setGroundPaintMode(false);
    setHoverCell(null);
    setBoxSelectMode(false);
    setMarqueeBox(null);
    marqueeRef.current = null;
    setPickingRouteActorId(null);
    setShowcaseActorId(null);
    setConfirmDialog(null);
    setDataMessage({ type: 'success', text: UI_TEXT[langRef.current].msg.allCleared });
  }, []);

  const executeNewProject = useCallback(() => {
    touchedBeforeHydrateRef.current = true;
    const defaultPose: CameraPose = { ...CAMERA_PRESETS['3d'], viewMode: '3d' };
    const freshPattern: GardenPattern = {
      id: 'pat-1',
      name: UI_TEXT[langRef.current].patterns.defaultPatternName(1),
      objects: [],
      groundConfig: { ...DEFAULT_GROUND_CONFIG },
      groundTiles: {},
      guideLines: [],
      backdropTone: DEFAULT_BACKDROP_TONE,
      timeOfDay: 'day',
      wallColor: '#87cefa',
      showWall: true,
      cameraBookmarks: [],
      activeBookmarkId: null,
      cameraStartupMode: 'last',
      lastCamera: defaultPose,
    };
    const freshHistory: HistoryState = {
      past: [],
      present: {
        objects: [],
        groundConfig: { ...DEFAULT_GROUND_CONFIG },
        groundTiles: {},
      },
      future: [],
    };
    patternHistoriesRef.current.clear();
    patternHistoriesRef.current.set(freshPattern.id, freshHistory);
    dispatchHistory({ type: 'REPLACE_HISTORY', history: freshHistory });
    setPatterns([freshPattern]);
    setActivePatternId(freshPattern.id);
    setGuideLines([]);
    setSelectedGuideId(null);
    setPlacingGuideKind(null);
    setHoverGuidePoint(null);
    setDraggingGuideId(null);
    setHoldingGuide(false);
    pendingGuideDragRef.current = null;
    setRenamingPatternId(null);
    setPendingDeletePatternId(null);
    setStudioMode('edit');
    setShowcaseHideHud(false);
    setSelectedIds([]);
    setDraggingId(null);
    setHoldingObject(false);
    pendingDragRef.current = null;
    setPlacingType(null);
    setHoverPoint(null);
    setGroundPaintMode(false);
    setHoverCell(null);
    setBoxSelectMode(false);
    setMarqueeBox(null);
    marqueeRef.current = null;
    setPickingRouteActorId(null);
    setShowcaseActorId(null);
    setTimeOfDay('day');
    setWallColor('#87cefa');
    setShowWall(true);
    setBackdropTone(DEFAULT_BACKDROP_TONE);
    setCameraBookmarks([]);
    setActiveBookmarkId(null);
    setRenamingBookmarkId(null);
    setPendingDeleteBookmarkId(null);
    setViewDropdownOpen(false);
    persistCameraBookmarks([], null);
    setCameraStartupMode('last');
    safeLocalStorageSet(CAMERA_STARTUP_MODE_STORAGE_KEY, 'last');
    snapToCameraPose(defaultPose);
    void savePatternsToIndexedDb([freshPattern], freshPattern.id);
    setConfirmDialog(null);
    setDataMessage({ type: 'success', text: UI_TEXT[langRef.current].msg.newProjectStarted });
  }, [persistCameraBookmarks, snapToCameraPose]);

  const saveCurrentAsDefault = useCallback(() => {
    try {
      const currentPose = getCurrentCameraPoseRef.current?.() ?? undefined;
      const payload: GardenPresetPayload = {
        version: 2,
        exportedAt: new Date().toISOString(),
        objects,
        groundConfig,
        groundTiles,
        ...(guideLines.length > 0 ? { guideLines } : {}),
        backdropTone,
        timeOfDay,
        wallColor,
        showWall,
        ...(currentPose ? { camera: currentPose } : {}),
        ...(cameraBookmarks.length > 0 ? { cameraBookmarks } : {}),
        ...(activeBookmark && cameraBookmarks.length > 0 ? { activeBookmarkId: activeBookmark.id } : {}),
        ...(cameraBookmarks.length > 0 ? { cameraStartupMode } : {}),
      };
      idbDefaultPresetRef.current = payload;
      void saveDefaultPresetToIndexedDb(payload);
      safeLocalStorageSet(DEFAULT_PRESET_STORAGE_KEY, JSON.stringify(payload));
      setHasSavedDefault(true);
      setDataMessage({
        type: 'success',
        text: UI_TEXT[langRef.current].msg.defaultSaved(objects.length),
      });
    } catch {
      setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.defaultSaveFailed });
    }
  }, [
    objects,
    groundConfig,
    groundTiles,
    guideLines,
    backdropTone,
    timeOfDay,
    wallColor,
    showWall,
    cameraBookmarks,
    activeBookmark,
    cameraStartupMode,
  ]);

  const executeLoadDefault = useCallback(() => {
    touchedBeforeHydrateRef.current = true;
    const preset = idbDefaultPresetRef.current ?? getSavedDefaultPresetPayload();
    if (!preset) {
      setConfirmDialog(null);
      setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.defaultNotFound });
      return;
    }
    dispatchHistory({
      type: 'COMMIT',
      next: {
        objects: preset.objects,
        groundConfig: preset.groundConfig,
        groundTiles: preset.groundTiles,
      },
    });
    setGuideLines(cloneGuideLines(preset.guideLines ?? []));
    setSelectedGuideId(preset.guideLines?.[0]?.id ?? null);
    setSelectedIds([]);
    setDraggingId(null);
    setHoldingObject(false);
    pendingDragRef.current = null;
    setPlacingType(null);
    setHoverPoint(null);
    setGroundPaintMode(false);
    setHoverCell(null);
    setBoxSelectMode(false);
    setMarqueeBox(null);
    marqueeRef.current = null;
    setPlacingGuideKind(null);
    setHoverGuidePoint(null);
    setDraggingGuideId(null);
    setHoldingGuide(false);
    pendingGuideDragRef.current = null;
    setPickingRouteActorId(null);
    setShowcaseActorId(null);
    if (typeof preset.backdropTone === 'number') setBackdropTone(preset.backdropTone);
    if (preset.timeOfDay) setTimeOfDay(preset.timeOfDay);
    if (preset.wallColor) setWallColor(preset.wallColor);
    if (typeof preset.showWall === 'boolean') setShowWall(preset.showWall);
    applyImportedCameraBookmarks(preset.cameraBookmarks, preset.activeBookmarkId, preset.cameraStartupMode);
    if (preset.camera) jumpToCameraPose(preset.camera);
    setConfirmDialog(null);
    setDataMessage({
      type: 'success',
      text: UI_TEXT[langRef.current].msg.defaultLoaded(preset.objects.length),
    });
  }, [jumpToCameraPose, applyImportedCameraBookmarks]);

  const handleAllClearClick = useCallback(() => {
    if (objects.length === 0 && Object.keys(groundTiles).length === 0) return;
    setConfirmDialog('allClear');
  }, [objects.length, groundTiles]);

  const handleNewProjectClick = useCallback(() => {
    if (objects.length === 0 && Object.keys(groundTiles).length === 0 && patterns.length <= 1) {
      executeNewProject();
      return;
    }
    setConfirmDialog('newProject');
  }, [objects.length, groundTiles, patterns.length, executeNewProject]);

  const handleLoadDefaultClick = useCallback(() => {
    const preset = idbDefaultPresetRef.current ?? getSavedDefaultPresetPayload();
    if (!preset) {
      setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.saveDefaultFirst });
      return;
    }
    if (objects.length === 0 && Object.keys(groundTiles).length === 0) {
      executeLoadDefault();
      return;
    }
    setConfirmDialog('loadDefault');
  }, [objects.length, groundTiles, executeLoadDefault]);

  const duplicateObject = useCallback(
    (obj: GardenObject) => {
      const newObj: GardenObject = {
        ...obj,
        id: Math.random().toString(36).substring(2, 9),
        position: [obj.position[0] + 0.5, obj.position[1], obj.position[2] + 0.5],
        locked: undefined,
      };
      delete newObj.locked;
      dispatchHistory({ type: 'COMMIT', next: { ...present, objects: [...objects, newObj] } });
      setSelectedIds([newObj.id]);
    },
    [present, objects]
  );

  const duplicateSelectedObjects = useCallback(() => {
    if (selectedObjects.length === 0) return;
    const copies: GardenObject[] = selectedObjects.map((obj) => {
      const copy: GardenObject = {
        ...obj,
        id: Math.random().toString(36).substring(2, 9),
        position: [obj.position[0] + 0.8, obj.position[1], obj.position[2] + 0.8],
      };
      delete copy.locked;
      return copy;
    });
    dispatchHistory({ type: 'COMMIT', next: { ...present, objects: [...objects, ...copies] } });
    setSelectedIds(copies.map((c) => c.id));
  }, [present, objects, selectedObjects]);

  const toggleLockObjects = useCallback(
    (ids: string[], forceLock?: boolean) => {
      if (ids.length === 0) return;
      const targetSet = new Set(ids);
      const nextObjects = objects.map((o) => {
        if (!targetSet.has(o.id)) return o;
        const nextLocked = forceLock !== undefined ? forceLock : !o.locked;
        if (nextLocked) {
          return { ...o, locked: true };
        }
        const clone = { ...o };
        delete clone.locked;
        return clone;
      });
      dispatchHistory({ type: 'COMMIT', next: { ...present, objects: nextObjects } });
    },
    [present, objects]
  );

  const lockAllExceptSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    let newlyLocked = 0;
    const nextObjects = objects.map((o) => {
      if (selectedIdSet.has(o.id)) return o;
      if (!o.locked) newlyLocked++;
      return { ...o, locked: true };
    });
    dispatchHistory({ type: 'COMMIT', next: { ...present, objects: nextObjects } });
    setDataMessage({
      type: 'success',
      text:
        newlyLocked > 0
          ? UI_TEXT[langRef.current].msg.lockedOthers(newlyLocked)
          : UI_TEXT[langRef.current].msg.othersAlreadyLocked,
    });
  }, [present, objects, selectedIds.length, selectedIdSet]);

  const lockAllObjects = useCallback(() => {
    if (objects.length === 0) return;
    let newlyLocked = 0;
    const nextObjects = objects.map((o) => {
      if (o.locked) return o;
      newlyLocked++;
      return { ...o, locked: true };
    });
    dispatchHistory({ type: 'COMMIT', next: { ...present, objects: nextObjects } });
    setDraggingId(null);
    setHoldingObject(false);
    pendingDragRef.current = null;
    setDataMessage({
      type: 'success',
      text:
        newlyLocked > 0
          ? UI_TEXT[langRef.current].msg.lockedAll(newlyLocked)
          : UI_TEXT[langRef.current].msg.allAlreadyLocked,
    });
  }, [present, objects]);

  const unlockAllObjects = useCallback(() => {
    if (lockedCount === 0) return;
    const nextObjects = objects.map((o) => {
      if (!o.locked) return o;
      const clone = { ...o };
      delete clone.locked;
      return clone;
    });
    dispatchHistory({ type: 'COMMIT', next: { ...present, objects: nextObjects } });
    setDataMessage({ type: 'success', text: UI_TEXT[langRef.current].msg.unlockedAll(lockedCount) });
  }, [present, objects, lockedCount]);

  // === モーション設定・モード切替ヘルパー ===
  const switchStudioMode = useCallback(
    (nextMode: StudioMode) => {
      if (nextMode === studioMode) return;
      if (nextMode === 'showcase') {
        setPlacingType(null);
        setHoverPoint(null);
        setGroundPaintMode(false);
        setHoverCell(null);
        isSelectingTilesRef.current = false;
        tileDragRef.current = null;
        setIsDraggingTiles(false);
        setIsCopyingTiles(false);
        setSelectedTileKeys([]);
        setBoxSelectMode(false);
        setMarqueeBox(null);
        marqueeRef.current = null;
        pendingDragRef.current = null;
        setDraggingId(null);
        setHoldingObject(false);
        setPickingRouteActorId(null);
        setShowcaseHideHud(false);
        if (selectedObj && ACTOR_TYPES.has(selectedObj.type)) {
          setShowcaseActorId(selectedObj.id);
        } else if (!showcaseActorId || !actorIdSet.has(showcaseActorId)) {
          const firstActor = objects.find((o) => ACTOR_TYPES.has(o.type));
          if (firstActor) setShowcaseActorId(firstActor.id);
        }
      } else {
        setShowcaseHideHud(false);
        setPickingRouteActorId(null);
      }
      setStudioMode(nextMode);
    },
    [studioMode, selectedObj, objects, showcaseActorId, actorIdSet]
  );

  const updateActorMotion = useCallback(
    (actorId: string, updater: (prev: ObjectMotionConfig, actor: GardenObject) => ObjectMotionConfig) => {
      const nextObjects = objects.map((o) => {
        if (o.id !== actorId || !ACTOR_TYPES.has(o.type)) return o;
        const base = o.motion ?? getDefaultMotionForType(o.type);
        const updated = updater(base, o);
        return { ...o, motion: updated };
      });
      dispatchHistory({ type: 'COMMIT', next: { ...present, objects: nextObjects } });
    },
    [present, objects]
  );

  const setActorMotionKind = useCallback(
    (actorId: string, kind: MotionKind) => {
      updateActorMotion(actorId, (prev, actor) => {
        const next: ObjectMotionConfig = { ...prev, kind };
        if (kind === 'route' && next.waypoints.length === 0) {
          next.waypoints = [[Math.round(actor.position[0] * 10) / 10, Math.round(actor.position[2] * 10) / 10]];
        }
        return next;
      });
      if (kind !== 'route') {
        setPickingRouteActorId((cur) => (cur === actorId ? null : cur));
      }
    },
    [updateActorMotion]
  );

  const addActorWaypoint = useCallback(
    (actorId: string, wx: number, wz: number) => {
      const cx = Math.round(Math.max(-SITE_OBSTACLE_BOUND, Math.min(SITE_OBSTACLE_BOUND, wx)) * 10) / 10;
      const cz = Math.round(Math.max(-SITE_OBSTACLE_BOUND, Math.min(SITE_OBSTACLE_BOUND, wz)) * 10) / 10;
      updateActorMotion(actorId, (prev, actor) => {
        const baseWps: [number, number][] =
          prev.waypoints.length === 0
            ? [[Math.round(actor.position[0] * 10) / 10, Math.round(actor.position[2] * 10) / 10]]
            : prev.waypoints;
        const nextWaypoints: [number, number][] = [...baseWps, [cx, cz] as [number, number]].slice(0, 24);
        return {
          ...prev,
          kind: 'route',
          waypoints: nextWaypoints,
        };
      });
    },
    [updateActorMotion]
  );

  const enablePatrolForUnsetActors = useCallback(() => {
    let changed = 0;
    const nextObjects = objects.map((o) => {
      if (!ACTOR_TYPES.has(o.type)) return o;
      if (o.motion && o.motion.kind !== 'none') return o;
      changed++;
      return { ...o, motion: getDefaultMotionForType(o.type, 'patrol') };
    });
    if (changed === 0) {
      setDataMessage({ type: 'success', text: UI_TEXT[langRef.current].msg.allActorsHaveMotion });
      return;
    }
    dispatchHistory({ type: 'COMMIT', next: { ...present, objects: nextObjects } });
    setMotionPlaying(true);
    setDataMessage({ type: 'success', text: UI_TEXT[langRef.current].msg.patrolAssigned(changed) });
  }, [present, objects]);

  const stopAllActorsMotion = useCallback(() => {
    let changed = 0;
    const nextObjects = objects.map((o) => {
      if (!ACTOR_TYPES.has(o.type) || !o.motion || o.motion.kind === 'none') return o;
      changed++;
      return { ...o, motion: { ...o.motion, kind: 'none' as MotionKind } };
    });
    if (changed > 0) {
      dispatchHistory({ type: 'COMMIT', next: { ...present, objects: nextObjects } });
    }
    setPickingRouteActorId(null);
    setMotionResetTick((t) => t + 1);
    setDataMessage({ type: 'success', text: UI_TEXT[langRef.current].msg.allActorsStopped });
  }, [present, objects]);

  const adjustSelectedHeight = useCallback(
    (deltaY: number | 'zero') => {
      const movableSet = new Set(
        objects.filter((o) => selectedIdSet.has(o.id) && !o.locked).map((o) => o.id)
      );
      if (movableSet.size === 0) return;
      const nextObjects = objects.map((o) => {
        if (!movableSet.has(o.id)) return o;
        const nextY =
          deltaY === 'zero'
            ? 0
            : Math.round(Math.max(-1.0, Math.min(8.0, o.position[1] + deltaY)) * 100) / 100;
        return { ...o, position: [o.position[0], nextY, o.position[2]] as [number, number, number] };
      });
      dispatchHistory({ type: 'COMMIT', next: { ...present, objects: nextObjects } });
    },
    [present, objects, selectedIdSet]
  );

  const snapSelectedToSurface = useCallback(() => {
    const movableSet = new Set(
      objects.filter((o) => selectedIdSet.has(o.id) && !o.locked).map((o) => o.id)
    );
    if (movableSet.size === 0) return;
    const nextObjects = objects.map((o) => {
      if (!movableSet.has(o.id)) return o;
      const surfaceY = AUTO_CLIMB_TYPES.has(o.type)
        ? detectHeightRef.current(
            o.position[0],
            o.position[2],
            movableSet,
            ROOF_CLIMB_TYPES.has(o.type)
          )
        : getGroundSurfaceY(o.position[0], o.position[2], groundConfig, groundTiles);
      return { ...o, position: [o.position[0], surfaceY, o.position[2]] as [number, number, number] };
    });
    dispatchHistory({ type: 'COMMIT', next: { ...present, objects: nextObjects } });
  }, [present, objects, selectedIdSet, groundConfig, groundTiles]);

  const rotateSelectedGroup = useCallback(
    (deltaDeg: number) => {
      const movables = objects.filter((o) => selectedIdSet.has(o.id) && !o.locked);
      if (movables.length === 0) return;
      const movableSet = new Set(movables.map((o) => o.id));
      const cx = movables.reduce((acc, o) => acc + o.position[0], 0) / movables.length;
      const cz = movables.reduce((acc, o) => acc + o.position[2], 0) / movables.length;
      const rad = (deltaDeg * Math.PI) / 180;
      const cosA = Math.cos(rad);
      const sinA = Math.sin(rad);

      const nextObjects = objects.map((o) => {
        if (!movableSet.has(o.id)) return o;
        const dx = o.position[0] - cx;
        const dz = o.position[2] - cz;
        // Three.js の Y軸正回転は (x*cos + z*sin, -x*sin + z*cos)
        const rx = cx + dx * cosA + dz * sinA;
        const rz = cz - dx * sinA + dz * cosA;
        return {
          ...o,
          position: [Math.round(rx * 100) / 100, o.position[1], Math.round(rz * 100) / 100] as [
            number,
            number,
            number,
          ],
          rotation: [o.rotation[0], o.rotation[1] + rad, o.rotation[2]] as [number, number, number],
        };
      });
      dispatchHistory({ type: 'COMMIT', next: { ...present, objects: nextObjects } });
    },
    [present, objects, selectedIdSet]
  );

  const rotateSelected90 = useCallback(
    (deltaDeg: number) => {
      const movables = objects.filter((o) => selectedIdSet.has(o.id) && !o.locked);
      if (movables.length === 0) return;
      if (movables.length === 1) {
        const target = movables[0];
        const curDeg = ((Math.round((target.rotation[1] * 180) / Math.PI) % 360) + 360) % 360;
        const nextDeg = (((curDeg + deltaDeg) % 360) + 360) % 360;
        const nextRot = (nextDeg * Math.PI) / 180;
        dispatchHistory({
          type: 'COMMIT',
          next: {
            ...present,
            objects: objects.map((o) =>
              o.id === target.id ? { ...o, rotation: [o.rotation[0], nextRot, o.rotation[2]] } : o
            ),
          },
        });
        return;
      }
      rotateSelectedGroup(deltaDeg);
    },
    [present, objects, selectedIdSet, rotateSelectedGroup]
  );

  // 指定座標へオブジェクトを配置
  const placeObjectAt = useCallback(
    (type: ObjType, x: number, z: number) => {
      const clampedX = Math.max(-SITE_HALF_BOUND, Math.min(SITE_HALF_BOUND, x));
      const clampedZ = Math.max(-SITE_HALF_BOUND, Math.min(SITE_HALF_BOUND, z));
      const snappedX = snapToGrid ? Math.round(clampedX * 2) / 2 : clampedX;
      const snappedZ = snapToGrid ? Math.round(clampedZ * 2) / 2 : clampedZ;
      const baseScale = type === 'hill' ? 1.5 : type === 'river' ? 1.2 : 1.0;
      const detectedY = autoHeightSnap
        ? AUTO_CLIMB_TYPES.has(type)
          ? detectHeightRef.current(snappedX, snappedZ, EMPTY_ID_SET, ROOF_CLIMB_TYPES.has(type))
          : getGroundSurfaceY(snappedX, snappedZ, groundConfig, groundTiles)
        : 0;
      const initialRotRad = (((placingRotDeg % 360) + 360) % 360) * (Math.PI / 180);

      const newObj: GardenObject = {
        id: Math.random().toString(36).substring(2, 9),
        type,
        position: [snappedX, detectedY, snappedZ],
        rotation: [0, initialRotRad, 0],
        scale: baseScale,
        heightScale: 1.0,
        ...(type === 'namakoWall'
          ? { length: 4.0 }
          : type === 'bukeYashiki'
            ? { length: 5.6 }
            : type === 'suiro'
              ? { length: 4.0 }
              : {}),
      };
      dispatchHistory({ type: 'COMMIT', next: { ...present, objects: [...objects, newObj] } });
      setSelectedIds([newObj.id]);
    },
    [present, objects, snapToGrid, autoHeightSnap, placingRotDeg, groundConfig, groundTiles]
  );

  // 地面全体の設定変更（即時コミット）
  const commitGroundConfig = useCallback(
    (patch: Partial<GroundConfig>) => {
      dispatchHistory({
        type: 'COMMIT',
        next: {
          ...present,
          groundConfig: { ...present.groundConfig, ...patch },
        },
      });
    },
    [present]
  );

  const resetGroundConfig = useCallback(() => {
    dispatchHistory({
      type: 'COMMIT',
      next: { ...present, groundConfig: { ...DEFAULT_GROUND_CONFIG } },
    });
  }, [present]);

  const clearAllGroundTiles = useCallback(() => {
    if (groundTileCount === 0) return;
    setSelectedTileKeys([]);
    dispatchHistory({
      type: 'COMMIT',
      next: { ...present, groundTiles: {} },
    });
  }, [present, groundTileCount]);

  // 敷地グリッド範囲内のタイルをブラシ選択（未塗装の下地・塗装済みタイル・盛土いずれも選択可能）
  const collectTileKeysInBrush = useCallback(
    (gx: number, gz: number, size: BrushSize): string[] => {
      const radius = Math.floor(size / 2);
      const hits: string[] = [];
      for (let dx = -radius; dx <= radius; dx++) {
        for (let dz = -radius; dz <= radius; dz++) {
          const tx = gx + dx;
          const tz = gz + dz;
          if (tx < SITE_TILE_MIN || tx > SITE_TILE_MAX || tz < SITE_TILE_MIN || tz > SITE_TILE_MAX) continue;
          hits.push(`${tx},${tz}`);
        }
      }
      return hits;
    },
    []
  );

  const startGroundRectSelect = useCallback(
    (gx: number, gz: number, e: any, mode: 'select' | 'erase' = 'select') => {
      setEnclosureNotice(null);
      const planeY = e.point?.y ?? baseGroundY;
      groundRectRef.current = {
        startGx: gx,
        startGz: gz,
        curGx: gx,
        curGz: gz,
        planeY,
        mode,
        shiftKey: Boolean(e.shiftKey),
        baseSelected: selectedTileKeys,
        startClientX: e.clientX,
        startClientY: e.clientY,
        activated: false,
      };
      setGroundRectBox({ minGx: gx, maxGx: gx, minGz: gz, maxGz: gz, y: planeY, mode });
    },
    [baseGroundY, selectedTileKeys]
  );

  const applyTileSelectionAt = useCallback(
    (gx: number, gz: number, isPointerDown: boolean, shiftKey: boolean) => {
      const hits = collectTileKeysInBrush(gx, gz, brushSize);
      const centerKey = `${gx},${gz}`;
      setEnclosureNotice(null);

      if (isPointerDown) {
        isSelectingTilesRef.current = true;
        if (shiftKey) {
          const shouldRemove =
            hits.length > 0 &&
            (selectedTileKeySet.has(centerKey) || hits.every((k) => selectedTileKeySet.has(k)));
          selectTileModeRef.current = shouldRemove ? 'remove' : 'add';
          if (hits.length > 0) {
            const hitSet = new Set(hits);
            setSelectedTileKeys((prev) =>
              shouldRemove ? prev.filter((k) => !hitSet.has(k)) : Array.from(new Set([...prev, ...hits]))
            );
          }
        } else {
          selectTileModeRef.current = 'add';
          setSelectedTileKeys(hits);
        }
        return;
      }

      if (!isSelectingTilesRef.current || hits.length === 0) return;
      const hitSet = new Set(hits);
      if (selectTileModeRef.current === 'remove') {
        setSelectedTileKeys((prev) => prev.filter((k) => !hitSet.has(k)));
      } else {
        setSelectedTileKeys((prev) => {
          let changed = false;
          for (const k of hits) {
            if (!prev.includes(k)) {
              changed = true;
              break;
            }
          }
          return changed ? Array.from(new Set([...prev, ...hits])) : prev;
        });
      }
    },
    [brushSize, collectTileKeysInBrush, selectedTileKeySet]
  );

  const startTileMoveDrag = useCallback(
    (gx: number, gz: number, e: any): boolean => {
      if (selectedTileKeys.length === 0) return false;
      const movingItems: { gx: number; gz: number; tile: GroundTile }[] = [];
      let minGx = Infinity;
      let maxGx = -Infinity;
      let minGz = Infinity;
      let maxGz = -Infinity;

      for (const key of selectedTileKeys) {
        const tile = groundTiles[key];
        if (!tile) continue;
        const sep = key.indexOf(',');
        if (sep === -1) continue;
        const cx = Number(key.slice(0, sep));
        const cz = Number(key.slice(sep + 1));
        if (!Number.isInteger(cx) || !Number.isInteger(cz)) continue;
        movingItems.push({ gx: cx, gz: cz, tile });
        if (cx < minGx) minGx = cx;
        if (cx > maxGx) maxGx = cx;
        if (cz < minGz) minGz = cz;
        if (cz > maxGz) maxGz = cz;
      }

      if (movingItems.length === 0) return false;

      const planeY = e.point?.y ?? baseGroundY;
      tileDragRef.current = {
        snapshot: present,
        origTiles: groundTiles,
        movingItems,
        minDx: SITE_TILE_MIN - minGx,
        maxDx: SITE_TILE_MAX - maxGx,
        minDz: SITE_TILE_MIN - minGz,
        maxDz: SITE_TILE_MAX - maxGz,
        startClientX: e.clientX,
        startClientY: e.clientY,
        activated: false,
        startGroundX: e.point.x,
        startGroundZ: e.point.z,
        dragPlane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY),
        shiftKeyAtStart: Boolean(e.shiftKey),
        clickGx: gx,
        clickGz: gz,
        lastDx: 0,
        lastDz: 0,
        lastIsCopy: Boolean(e.ctrlKey || e.metaKey),
      };
      return true;
    },
    [selectedTileKeys, groundTiles, present, baseGroundY]
  );

  const updateTileMoveDrag = useCallback(
    (e: any): boolean => {
      const drag = tileDragRef.current;
      if (!drag) return false;

      const isCopy = Boolean(e.ctrlKey || e.metaKey);

      if (!drag.activated) {
        const dist = Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY);
        if (dist < 4) return true;
        drag.activated = true;
        drag.lastIsCopy = isCopy;
        setIsDraggingTiles(true);
        setIsCopyingTiles(isCopy);
      }

      let hitX = e.point.x;
      let hitZ = e.point.z;
      if (e.ray && e.ray.intersectPlane(drag.dragPlane, tileRayHitVec)) {
        hitX = tileRayHitVec.x;
        hitZ = tileRayHitVec.z;
      }

      const rawDx = Math.round(hitX - drag.startGroundX);
      const rawDz = Math.round(hitZ - drag.startGroundZ);
      const dx = Math.max(drag.minDx, Math.min(drag.maxDx, rawDx));
      const dz = Math.max(drag.minDz, Math.min(drag.maxDz, rawDz));

      if (dx === drag.lastDx && dz === drag.lastDz && isCopy === drag.lastIsCopy) return true;
      drag.lastDx = dx;
      drag.lastDz = dz;
      drag.lastIsCopy = isCopy;
      setIsCopyingTiles(isCopy);

      const nextTiles: Record<string, GroundTile> = { ...drag.origTiles };
      if (!isCopy) {
        for (const item of drag.movingItems) {
          delete nextTiles[`${item.gx},${item.gz}`];
        }
      }
      const nextSelected: string[] = [];
      for (const item of drag.movingItems) {
        const nx = item.gx + dx;
        const nz = item.gz + dz;
        const nk = `${nx},${nz}`;
        nextTiles[nk] = { ...item.tile };
        nextSelected.push(nk);
      }

      dispatchHistory({
        type: 'TRANSIENT',
        next: { ...present, groundTiles: nextTiles },
      });
      setSelectedTileKeys(nextSelected);
      return true;
    },
    [present, tileRayHitVec]
  );

  const finishTileMoveDrag = useCallback((): boolean => {
    const drag = tileDragRef.current;
    if (!drag) return false;
    tileDragRef.current = null;
    setIsDraggingTiles(false);
    setIsCopyingTiles(false);
    if (!drag.activated) {
      const clickedKey = `${drag.clickGx},${drag.clickGz}`;
      if (drag.shiftKeyAtStart) {
        setSelectedTileKeys((prev) =>
          prev.includes(clickedKey) ? prev.filter((k) => k !== clickedKey) : [...prev, clickedKey]
        );
      } else {
        setSelectedTileKeys([clickedKey]);
      }
      isSelectingTilesRef.current = false;
    } else if (drag.lastDx !== 0 || drag.lastDz !== 0) {
      dispatchHistory({ type: 'COMMIT_SNAPSHOT', snapshot: drag.snapshot });
    }
    return true;
  }, []);

  const selectConnectedGroundTiles = useCallback(() => {
    if (selectedTileKeys.length === 0) return;
    const seeds = selectedTileKeys.filter((k) => Boolean(groundTiles[k]));
    if (seeds.length === 0) return;

    const hasElevatedSeed = seeds.some((k) => (groundTiles[k].elevation ?? 0) > 0.005);
    const seedTextures = new Set(seeds.map((k) => groundTiles[k].texture));
    const visited = new Set<string>(seeds);
    const queue: string[] = [...seeds];

    while (queue.length > 0) {
      const key = queue.shift()!;
      const sep = key.indexOf(',');
      if (sep === -1) continue;
      const cx = Number(key.slice(0, sep));
      const cz = Number(key.slice(sep + 1));
      const neighbors: [number, number][] = [
        [cx + 1, cz],
        [cx - 1, cz],
        [cx, cz + 1],
        [cx, cz - 1],
      ];
      for (const [nx, nz] of neighbors) {
        if (nx < SITE_TILE_MIN || nx > SITE_TILE_MAX || nz < SITE_TILE_MIN || nz > SITE_TILE_MAX) continue;
        const nKey = `${nx},${nz}`;
        if (visited.has(nKey)) continue;
        const nTile = groundTiles[nKey];
        if (!nTile) continue;
        if (hasElevatedSeed) {
          if ((nTile.elevation ?? 0) <= 0.005) continue;
        } else {
          if ((nTile.elevation ?? 0) > 0.005) continue;
          if (seedTextures.size === 1 && !seedTextures.has(nTile.texture)) continue;
        }
        visited.add(nKey);
        queue.push(nKey);
      }
    }

    setSelectedTileKeys(Array.from(visited));
  }, [selectedTileKeys, groundTiles]);

  const selectEnclosedAreaAt = useCallback(
    (gx: number, gz: number, shiftKey: boolean) => {
      const wallSegs = extractEnclosureWallSegments(objects);
      const res = floodFillInsideWalls([[gx, gz]], wallSegs);
      if (!res.enclosed || res.keys.length === 0) {
        setEnclosureNotice('notEnclosed');
        return;
      }
      setEnclosureNotice(null);
      const areaSet = new Set(res.keys);
      const centerKey = `${gx},${gz}`;
      if (shiftKey) {
        const shouldRemove = selectedTileKeySet.has(centerKey);
        setSelectedTileKeys((prev) =>
          shouldRemove ? prev.filter((k) => !areaSet.has(k)) : Array.from(new Set([...prev, ...res.keys]))
        );
      } else {
        setSelectedTileKeys(res.keys);
      }
    },
    [objects, selectedTileKeySet]
  );

  const expandSelectionInsideWalls = useCallback(() => {
    if (selectedTileKeys.length === 0) return;
    const seeds: [number, number][] = [];
    for (const key of selectedTileKeys) {
      const sep = key.indexOf(',');
      if (sep === -1) continue;
      const cx = Number(key.slice(0, sep));
      const cz = Number(key.slice(sep + 1));
      if (!Number.isInteger(cx) || !Number.isInteger(cz)) continue;
      seeds.push([cx, cz]);
    }
    if (seeds.length === 0) return;
    const wallSegs = extractEnclosureWallSegments(objects);
    const res = floodFillInsideWalls(seeds, wallSegs);
    if (!res.enclosed || res.keys.length === 0) {
      setEnclosureNotice('notEnclosed');
      return;
    }
    setEnclosureNotice(null);
    setSelectedTileKeys(res.keys);
  }, [selectedTileKeys, objects]);

  const selectAllMoundTiles = useCallback(() => {
    const moundKeys = Object.entries(groundTiles)
      .filter(([, tile]) => (tile.elevation ?? 0) > 0.005)
      .map(([key]) => key);
    setEnclosureNotice(null);
    setSelectedTileKeys(moundKeys);
    if (moundKeys.length > 0) {
      setPlacingType(null);
      setHoverPoint(null);
      setBoxSelectMode(false);
      setPlacingGuideKind(null);
      setHoverGuidePoint(null);
      setGuideEditMode(false);
      setBrushTool('select');
      setGroundPaintMode(true);
    }
  }, [groundTiles]);

  const clearSelectedTiles = useCallback(() => {
    setSelectedTileKeys([]);
    setEnclosureNotice(null);
  }, []);

  const updateSelectedTiles = useCallback(
    (updater: (tile: GroundTile) => GroundTile, commit = true) => {
      if (selectedTileKeys.length === 0) return;
      const baseFallback: GroundTile = {
        texture: groundConfig.texture,
        color: groundConfig.color,
        brightness: groundConfig.brightness,
        elevation: groundConfig.elevation ?? 0,
      };
      let nextTiles: Record<string, GroundTile> | null = null;
      for (const key of selectedTileKeys) {
        const existing = groundTiles[key];
        const cur = existing ?? baseFallback;
        const updated = updater(cur);
        if (
          !existing ||
          updated.texture !== cur.texture ||
          updated.color !== cur.color ||
          Math.abs(updated.brightness - cur.brightness) > 0.001 ||
          Math.abs((updated.elevation ?? 0) - (cur.elevation ?? 0)) > 0.001
        ) {
          if (!nextTiles) nextTiles = { ...groundTiles };
          nextTiles[key] = updated;
        }
      }
      if (!nextTiles) return;
      dispatchHistory({
        type: commit ? 'COMMIT' : 'TRANSIENT',
        next: { ...present, groundTiles: nextTiles },
      });
    },
    [selectedTileKeys, groundTiles, groundConfig, present]
  );

  const nudgeSelectedTilesElevation = useCallback(
    (delta: number) => {
      updateSelectedTiles((tile) => {
        const nextH = Math.round(clampNum((tile.elevation ?? 0) + delta, 0, 4.0, 0) * 100) / 100;
        return { ...tile, elevation: nextH };
      }, true);
    },
    [updateSelectedTiles]
  );

  const deleteSelectedGroundTiles = useCallback(() => {
    if (selectedTileKeys.length === 0) return;
    const nextTiles = { ...groundTiles };
    let deleted = false;
    for (const key of selectedTileKeys) {
      if (nextTiles[key]) {
        delete nextTiles[key];
        deleted = true;
      }
    }
    setSelectedTileKeys([]);
    setEnclosureNotice(null);
    if (!deleted) return;
    dispatchHistory({
      type: 'COMMIT',
      next: { ...present, groundTiles: nextTiles },
    });
  }, [selectedTileKeys, groundTiles, present]);

  const selectedTileStats = useMemo(() => {
    let count = 0;
    let paintedCount = 0;
    let minElev = Infinity;
    let maxElev = -Infinity;
    let sumElev = 0;
    let commonTexture: GroundTextureKind | null = null;
    let mixedTexture = false;
    let commonColor: string | null = null;
    let mixedColor = false;
    let commonBrightness: number | null = null;
    let mixedBrightness = false;

    const baseElev = groundConfig.elevation ?? 0;

    for (const key of selectedTileKeys) {
      const sep = key.indexOf(',');
      if (sep === -1) continue;
      const gx = Number(key.slice(0, sep));
      const gz = Number(key.slice(sep + 1));
      if (!Number.isInteger(gx) || !Number.isInteger(gz)) continue;
      if (gx < SITE_TILE_MIN || gx > SITE_TILE_MAX || gz < SITE_TILE_MIN || gz > SITE_TILE_MAX) continue;

      const tile = groundTiles[key];
      if (tile) paintedCount++;
      const effTex = tile ? tile.texture : groundConfig.texture;
      const effColor = (tile ? tile.color : groundConfig.color).toLowerCase();
      const effBright = tile ? tile.brightness : groundConfig.brightness;
      const h = tile ? (tile.elevation ?? 0) : baseElev;

      count++;
      if (h < minElev) minElev = h;
      if (h > maxElev) maxElev = h;
      sumElev += h;

      if (!mixedTexture) {
        if (commonTexture === null) commonTexture = effTex;
        else if (commonTexture !== effTex) {
          commonTexture = null;
          mixedTexture = true;
        }
      }
      if (!mixedColor) {
        if (commonColor === null) commonColor = effColor;
        else if (commonColor !== effColor) {
          commonColor = null;
          mixedColor = true;
        }
      }
      if (!mixedBrightness) {
        if (commonBrightness === null) commonBrightness = effBright;
        else if (Math.abs(commonBrightness - effBright) > 0.01) {
          commonBrightness = null;
          mixedBrightness = true;
        }
      }
    }

    if (count === 0) {
      return {
        count: 0,
        paintedCount: 0,
        minElev: 0,
        maxElev: 0,
        avgElev: 0,
        isUniformElev: true,
        commonTexture: null as GroundTextureKind | null,
        commonColor: null as string | null,
        commonBrightness: null as number | null,
      };
    }

    const avgElev = sumElev / count;
    const isUniformElev = Math.abs(maxElev - minElev) < 0.01;
    return {
      count,
      paintedCount,
      minElev,
      maxElev,
      avgElev,
      isUniformElev,
      commonTexture,
      commonColor,
      commonBrightness,
    };
  }, [selectedTileKeys, groundTiles, groundConfig]);

  // 敷地グリッド範囲外のキーのみ整理（未塗装タイルの選択はUndo後も保持）
  useEffect(() => {
    if (selectedTileKeys.length === 0) return;
    const filtered = selectedTileKeys.filter((k) => {
      const sep = k.indexOf(',');
      if (sep === -1) return false;
      const gx = Number(k.slice(0, sep));
      const gz = Number(k.slice(sep + 1));
      return (
        Number.isInteger(gx) &&
        Number.isInteger(gz) &&
        gx >= SITE_TILE_MIN &&
        gx <= SITE_TILE_MAX &&
        gz >= SITE_TILE_MIN &&
        gz <= SITE_TILE_MAX
      );
    });
    if (filtered.length !== selectedTileKeys.length) {
      setSelectedTileKeys(filtered);
    }
  }, [selectedTileKeys]);

  // Undoで消えたIDの選択を自動解除
  useEffect(() => {
    if (selectedIds.length === 0) return;
    const validIds = new Set(objects.map((o) => o.id));
    const filtered = selectedIds.filter((id) => validIds.has(id));
    if (filtered.length !== selectedIds.length) {
      setSelectedIds(filtered);
    }
  }, [objects, selectedIds]);

  // キーボードショートカット (Ctrl+Z, Ctrl+Y, Delete/Backspace, Escape, H, Space)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmDialog) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setConfirmDialog(null);
        }
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' && (e.target as HTMLInputElement).type === 'text') return;

      if (pendingDeletePatternId && e.key === 'Escape') {
        e.preventDefault();
        setPendingDeletePatternId(null);
        return;
      }

      if (exportFolderMenuOpen && e.key === 'Escape') {
        e.preventDefault();
        setExportFolderMenuOpen(false);
        return;
      }

      if (viewDropdownOpen && e.key === 'Escape') {
        e.preventDefault();
        if (pendingDeleteBookmarkId) {
          setPendingDeleteBookmarkId(null);
        } else {
          setViewDropdownOpen(false);
        }
        return;
      }

      if (studioMode === 'showcase') {
        if (e.key.toLowerCase() === 'h') {
          e.preventDefault();
          setShowcaseHideHud((h) => !h);
          return;
        }
        if (e.key === ' ') {
          e.preventDefault();
          setMotionPlaying((p) => !p);
          return;
        }
        if (e.key === 'Escape') {
          if (pickingRouteActorId) {
            setPickingRouteActorId(null);
          } else if (showcaseHideHud) {
            setShowcaseHideHud(false);
          }
          return;
        }
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (!mod && !e.altKey && e.key.toLowerCase() === 'r' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        if (placingType) {
          e.preventDefault();
          setPlacingRotDeg((d) => (d + (e.shiftKey ? 270 : 90)) % 360);
          return;
        }
        if (selectedIds.length > 0 && !groundPaintMode) {
          e.preventDefault();
          rotateSelected90(e.shiftKey ? -90 : 90);
          return;
        }
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (groundPaintMode && selectedTileKeys.length > 0) {
          e.preventDefault();
          deleteSelectedGroundTiles();
        } else if (selectedIds.length > 0 && !groundPaintMode) {
          e.preventDefault();
          deleteSelectedObjects();
        } else if (guideEditActive && selectedGuideId && !groundPaintMode) {
          e.preventDefault();
          deleteGuide(selectedGuideId);
        }
        return;
      }
      if (e.key === 'Escape') {
        if (placingGuideKind) {
          setPlacingGuideKind(null);
          setHoverGuidePoint(null);
        } else if (groundRectRef.current) {
          groundRectRef.current = null;
          setGroundRectBox(null);
        } else if (groundPaintMode && (brushTool === 'select' || brushTool === 'enclosure') && selectedTileKeys.length > 0) {
          setSelectedTileKeys([]);
          setEnclosureNotice(null);
        } else if (groundPaintMode) {
          setGroundPaintMode(false);
          setHoverCell(null);
        } else if (boxSelectMode) {
          setBoxSelectMode(false);
          marqueeRef.current = null;
          setMarqueeBox(null);
        } else if (placingType) {
          setPlacingType(null);
          setHoverPoint(null);
        } else if (guideEditMode) {
          setGuideEditMode(false);
        } else if (selectedIds.length > 0) {
          setSelectedIds([]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    confirmDialog,
    pendingDeletePatternId,
    exportFolderMenuOpen,
    viewDropdownOpen,
    pendingDeleteBookmarkId,
    handleUndo,
    handleRedo,
    deleteSelectedObjects,
    deleteSelectedGroundTiles,
    deleteGuide,
    rotateSelected90,
    selectedIds.length,
    selectedTileKeys.length,
    brushTool,
    placingType,
    placingGuideKind,
    guideEditActive,
    guideEditMode,
    selectedGuideId,
    groundPaintMode,
    boxSelectMode,
    studioMode,
    pickingRouteActorId,
    showcaseHideHud,
  ]);

  const switchViewMode = (mode: ViewMode) => {
    pendingCameraGoalRef.current = null;
    setViewMode(mode);
    setPresetTrigger((c) => c + 1);
  };

  const togglePlaceType = (type: ObjType) => {
    setGroundPaintMode(false);
    setHoverCell(null);
    setBoxSelectMode(false);
    setPlacingGuideKind(null);
    setHoverGuidePoint(null);
    setGuideEditMode(false);
    setPlacingType((prev) => {
      const next = prev === type ? null : type;
      if (!next) setHoverPoint(null);
      return next;
    });
  };

  const toggleGroundPaintMode = () => {
    setPlacingType(null);
    setHoverPoint(null);
    setBoxSelectMode(false);
    setPlacingGuideKind(null);
    setHoverGuidePoint(null);
    setGuideEditMode(false);
    setGroundPaintMode((prev) => {
      const next = !prev;
      if (next) {
        setSidebarTab('ground');
      } else {
        setHoverCell(null);
      }
      return next;
    });
  };

  const toggleBoxSelectMode = () => {
    setPlacingType(null);
    setHoverPoint(null);
    setGroundPaintMode(false);
    setHoverCell(null);
    setPlacingGuideKind(null);
    setHoverGuidePoint(null);
    setGuideEditMode(false);
    setBoxSelectMode((prev) => !prev);
  };

  const takePhoto = () => {
    const canvas = document.querySelector('canvas');
    if (canvas) {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = 'solid-garden.png';
      a.click();
    }
  };

  const selectExportFolder = useCallback(async () => {
    setExportFolderMenuOpen(false);
    const dirPicker = getShowDirectoryPicker();
    if (!dirPicker) {
      setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.exportFolderRestricted });
      return;
    }
    const startTarget = exportDirHandle ?? lastExportFileHandleRef.current ?? 'downloads';
    try {
      let picked: FileSystemDirectoryHandle;
      try {
        picked = await dirPicker({
          id: 'solid-garden-export-dir',
          mode: 'readwrite',
          startIn: startTarget,
        });
      } catch (innerErr) {
        if ((innerErr as { name?: string })?.name === 'TypeError') {
          picked = await dirPicker({
            id: 'solid-garden-export-dir',
            mode: 'readwrite',
            startIn: 'downloads',
          });
        } else {
          throw innerErr;
        }
      }
      setExportDirHandle(picked);
      await saveExportDirHandleToIndexedDb(picked);
      setDataMessage({
        type: 'success',
        text: UI_TEXT[langRef.current].msg.exportFolderSet(picked.name),
      });
    } catch (err) {
      const errName = (err as { name?: string })?.name;
      if (errName === 'AbortError') return;
      if (errName === 'SecurityError') {
        setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.exportFolderRestricted });
        return;
      }
      setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.exportFailed });
    }
  }, [exportDirHandle]);

  const clearPinnedExportFolder = useCallback(async () => {
    setExportFolderMenuOpen(false);
    setExportDirHandle(null);
    await clearExportDirHandleFromIndexedDb();
    setDataMessage({
      type: 'success',
      text: UI_TEXT[langRef.current].msg.exportFolderCleared,
    });
  }, []);

  const exportData = async () => {
    if (isExportingRef.current) return;
    isExportingRef.current = true;
    setExportingJson(true);
    setExportFolderMenuOpen(false);
    try {
      const currentPose = getCurrentCameraPoseRef.current?.() ?? undefined;
      const allPatterns = patterns.map((p) =>
        p.id === activePatternId ? buildLivePatternSnapshot(p) : p
      );
      const payload: GardenPresetPayload = {
        version: 3,
        exportedAt: new Date().toISOString(),
        objects,
        groundConfig,
        groundTiles,
        ...(guideLines.length > 0 ? { guideLines } : {}),
        backdropTone,
        timeOfDay,
        wallColor,
        showWall,
        ...(currentPose ? { camera: currentPose } : {}),
        ...(cameraBookmarks.length > 0 ? { cameraBookmarks } : {}),
        ...(activeBookmark && cameraBookmarks.length > 0 ? { activeBookmarkId: activeBookmark.id } : {}),
        ...(cameraBookmarks.length > 0 ? { cameraStartupMode } : {}),
        patterns: allPatterns,
        activePatternId,
      };
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
      const fileName = `solid-garden-${stamp}.json`;

      const triggerFallbackDownload = () => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setDataMessage({
          type: 'success',
          text: UI_TEXT[langRef.current].msg.exportDownloadStarted(fileName, objects.length),
        });
      };

      let allowFallbackDownload = false;

      // 1. 固定フォルダが設定されている場合は直接そのフォルダへ保存し、完了後に通知する
      if (exportDirHandle) {
        const permitted = await ensureDirReadWritePermission(exportDirHandle);
        if (!permitted) {
          return;
        }
        try {
          const fh = await exportDirHandle.getFileHandle(fileName, { create: true });
          const writable = await fh.createWritable();
          await writable.write(blob);
          await writable.close();
          lastExportFileHandleRef.current = fh;
          void saveExportFileHandleToIndexedDb(fh);
          setDataMessage({
            type: 'success',
            text: UI_TEXT[langRef.current].msg.exportSavedToFolder(
              exportDirHandle.name,
              fileName,
              objects.length
            ),
          });
          return;
        } catch (dirErr) {
          const errName = (dirErr as { name?: string })?.name;
          if (errName === 'AbortError' || errName === 'NotAllowedError') {
            return;
          }
          if (errName === 'NotFoundError') {
            setExportDirHandle(null);
            void clearExportDirHandleFromIndexedDb();
            setDataMessage({
              type: 'error',
              text: UI_TEXT[langRef.current].msg.exportFolderNotFound,
            });
          } else if (errName === 'SecurityError') {
            allowFallbackDownload = true;
          } else {
            throw dirErr;
          }
        }
      }

      // 2. 固定フォルダ未設定時：前回の保存先フォルダを覚えて開く（showSaveFilePicker）
      const savePicker = getShowSaveFilePicker();
      if (savePicker && !allowFallbackDownload) {
        try {
          let fileHandle: FileSystemFileHandle;
          const pickerTypes = [
            {
              description: 'JSON File',
              accept: { 'application/json': ['.json'] },
            },
          ];
          try {
            fileHandle = await savePicker({
              id: 'solid-garden-export',
              suggestedName: fileName,
              startIn: lastExportFileHandleRef.current ?? 'downloads',
              types: pickerTypes,
            });
          } catch (innerErr) {
            if ((innerErr as { name?: string })?.name === 'TypeError') {
              fileHandle = await savePicker({
                id: 'solid-garden-export',
                suggestedName: fileName,
                startIn: 'downloads',
                types: pickerTypes,
              });
            } else {
              throw innerErr;
            }
          }
          const writable = await fileHandle.createWritable();
          await writable.write(blob);
          await writable.close();
          lastExportFileHandleRef.current = fileHandle;
          void saveExportFileHandleToIndexedDb(fileHandle);
          setDataMessage({
            type: 'success',
            text: UI_TEXT[langRef.current].msg.exportSavedFile(fileHandle.name, objects.length),
          });
          return;
        } catch (pickerErr) {
          const errName = (pickerErr as { name?: string })?.name;
          if (errName === 'AbortError') {
            // キャンセル時は完了メッセージを出さない
            setDataMessage(null);
            return;
          }
          if (errName === 'SecurityError') {
            allowFallbackDownload = true;
          } else {
            throw pickerErr;
          }
        }
      }

      // 3. 非対応ブラウザやiframe内制限時のフォールバック（完了ではなく開始を明示）
      triggerFallbackDownload();
    } catch {
      setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.exportFailed });
    } finally {
      isExportingRef.current = false;
      setExportingJson(false);
    }
  };

  const importData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result));
        touchedBeforeHydrateRef.current = true;

        // 複数パターン形式（version >= 3）の読み込み対応
        if (!Array.isArray(raw) && raw && typeof raw === 'object' && Array.isArray(raw.patterns)) {
          const importedPatterns = sanitizePatternArray(raw.patterns, langRef.current);
          if (importedPatterns.length > 0) {
            const targetActive =
              (typeof raw.activePatternId === 'string' &&
                importedPatterns.find((p) => p.id === raw.activePatternId)) ||
              importedPatterns[0];

            patternHistoriesRef.current.clear();
            setPatterns(importedPatterns);
            setActivePatternId(targetActive.id);
            applyPatternStateToEditor(targetActive);
            void savePatternsToIndexedDb(importedPatterns, targetActive.id);

            if (!targetActive.lastCamera && 'camera' in raw) {
              const rawCam = sanitizeCameraPose(raw.camera);
              if (rawCam) {
                snapToCameraPose(rawCam);
              }
            }
            setDataMessage({
              type: 'success',
              text: UI_TEXT[langRef.current].msg.importPatternsDone(
                importedPatterns.length,
                targetActive.name
              ),
            });
            return;
          }
        }

        const rawObjects = Array.isArray(raw) ? raw : raw?.objects;

        if (!Array.isArray(rawObjects)) {
          setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.importInvalidFormat });
          return;
        }

        const validTypes = Object.keys(ITEM_NAMES) as ObjType[];
        const isNumTuple3 = (val: unknown): val is [number, number, number] =>
          Array.isArray(val) && val.length === 3 && val.every((n) => typeof n === 'number' && Number.isFinite(n));
        const seenIds = new Set<string>();

        const sanitizedObjects: GardenObject[] = rawObjects
          .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
          .filter((item) => typeof item.type === 'string' && validTypes.includes(item.type as ObjType))
          .map((item) => {
            const scaleVal = typeof item.scale === 'number' && Number.isFinite(item.scale) && item.scale > 0 ? item.scale : 1.0;
            const heightScaleVal = typeof item.heightScale === 'number' && Number.isFinite(item.heightScale) && item.heightScale > 0 ? item.heightScale : 1.0;
            let objId = typeof item.id === 'string' && item.id.trim() ? item.id : Math.random().toString(36).substring(2, 9);
            while (seenIds.has(objId)) {
              objId = Math.random().toString(36).substring(2, 9);
            }
            seenIds.add(objId);
            const lengthVal =
              item.type === 'namakoWall'
                ? typeof item.length === 'number' && Number.isFinite(item.length)
                  ? Math.max(2.0, Math.min(24.0, item.length))
                  : 2.4
                : item.type === 'bukeYashiki'
                  ? typeof item.length === 'number' && Number.isFinite(item.length)
                    ? Math.max(5.6, Math.min(24.0, item.length))
                    : 5.6
                  : item.type === 'suiro'
                    ? typeof item.length === 'number' && Number.isFinite(item.length)
                      ? Math.max(2.0, Math.min(24.0, item.length))
                      : 4.0
                    : undefined;
            const rawPos = isNumTuple3(item.position) ? item.position : [0, 0, 0];
            const cleanMotion = sanitizeObjectMotion(item.motion, item.type as ObjType);
            return {
              id: objId,
              type: item.type as ObjType,
              position: [
                clampNum(rawPos[0], -38, 38, 0),
                clampNum(rawPos[1], -2.0, 12.0, 0),
                clampNum(rawPos[2], -38, 38, 0),
              ] as [number, number, number],
              rotation: isNumTuple3(item.rotation) ? item.rotation : [0, 0, 0],
              scale: scaleVal,
              heightScale: heightScaleVal,
              ...(lengthVal !== undefined ? { length: lengthVal } : {}),
              ...(item.locked === true ? { locked: true } : {}),
              ...(cleanMotion ? { motion: cleanMotion } : {}),
            };
          });

        if (rawObjects.length > 0 && sanitizedObjects.length === 0) {
          setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.importNoValidObjects });
          return;
        }

        const nextGroundConfig =
          !Array.isArray(raw) && raw && typeof raw === 'object' && 'groundConfig' in raw
            ? sanitizeGroundConfig(raw.groundConfig, DEFAULT_GROUND_CONFIG)
            : { ...DEFAULT_GROUND_CONFIG };
        const nextGroundTiles =
          !Array.isArray(raw) && raw && typeof raw === 'object' && 'groundTiles' in raw
            ? sanitizeGroundTiles(raw.groundTiles)
            : {};

        dispatchHistory({
          type: 'COMMIT',
          next: {
            objects: sanitizedObjects,
            groundConfig: nextGroundConfig,
            groundTiles: nextGroundTiles,
          },
        });
        setSelectedIds([]);
        setDraggingId(null);
        setHoldingObject(false);
        pendingDragRef.current = null;

        if (!Array.isArray(raw) && raw && typeof raw === 'object') {
          if (Array.isArray(raw.guideLines)) {
            const importedGuides = sanitizeGuideLines(raw.guideLines);
            setGuideLines(importedGuides);
            setSelectedGuideId(importedGuides[0]?.id ?? null);
          } else {
            setGuideLines([]);
            setSelectedGuideId(null);
          }
          if (raw.timeOfDay === 'day' || raw.timeOfDay === 'evening' || raw.timeOfDay === 'night') {
            setTimeOfDay(raw.timeOfDay);
          }
          if (typeof raw.wallColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.wallColor)) {
            setWallColor(raw.wallColor);
          }
          if (typeof raw.showWall === 'boolean') {
            setShowWall(raw.showWall);
          }
          if (typeof raw.backdropTone === 'number' && Number.isFinite(raw.backdropTone)) {
            setBackdropTone(Math.round(clampNum(raw.backdropTone, 0, 100, DEFAULT_BACKDROP_TONE)));
          }
          if (Array.isArray(raw.cameraBookmarks)) {
            const importedBookmarks = sanitizeCameraBookmarkArray(raw.cameraBookmarks);
            if (importedBookmarks.length > 0) {
              const importedActiveId = typeof raw.activeBookmarkId === 'string' ? raw.activeBookmarkId : undefined;
              const importedStartupMode: CameraStartupMode | undefined =
                raw.cameraStartupMode === 'last' || raw.cameraStartupMode === 'custom'
                  ? raw.cameraStartupMode
                  : undefined;
              applyImportedCameraBookmarks(importedBookmarks, importedActiveId, importedStartupMode);
            }
          }
          if ('camera' in raw) {
            const importedCamera = sanitizeCameraPose(raw.camera);
            if (importedCamera) {
              jumpToCameraPose(importedCamera);
            }
          }
        }

        setDataMessage({ type: 'success', text: UI_TEXT[langRef.current].msg.importDone(sanitizedObjects.length) });
      } catch {
        setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.importParseFailed });
      }
    };
    reader.onerror = () => {
      setDataMessage({ type: 'error', text: UI_TEXT[langRef.current].msg.fileReadFailed });
    };
    reader.readAsText(file);
  };

  // 共通のインダストリアル・ボタンクラス生成
  const moduleBtn = (active: boolean) =>
    `flex items-center gap-1.5 px-2.5 h-7 text-[11px] font-medium tracking-wide rounded-[2px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
      active
        ? 'bg-[#2a2e37] text-[#f4f5f7] border-[#525866] border-b-2 border-b-[#d97706] shadow-[inset_0_1px_2px_rgba(0,0,0,0.55)]'
        : 'bg-[#1b1d22] hover:bg-[#24272e] text-[#a5abb6] hover:text-[#e4e6eb] border-[#2e323b] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]'
    }`;

  // 開始視点の維持・複数作業視点登録モジュール（折りたたみ式・横スライド開閉・HUDバー連結用）
  const activeBookmarkIndex = activeBookmark
    ? cameraBookmarks.findIndex((b) => b.id === activeBookmark.id)
    : -1;
  const isRenamingActiveOnBar = Boolean(
    activeBookmark && !viewDropdownOpen && renamingBookmarkId === activeBookmark.id
  );
  const startViewControlModule = (
    <div
      data-no-marquee="true"
      className="pointer-events-auto px-1 h-full flex items-center whitespace-nowrap"
    >
      <button
        onClick={() => {
          setStartViewBarOpen((open) => {
            if (open) {
              setRenamingBookmarkId(null);
              setViewDropdownOpen(false);
              setPendingDeleteBookmarkId(null);
            }
            return !open;
          });
        }}
        aria-expanded={startViewBarOpen}
        className={`flex items-center justify-center gap-0.5 px-1.5 w-[73px] h-5.5 text-[10px] font-semibold rounded-[2px] border transition-colors cursor-pointer shrink-0 ${
          startViewBarOpen
            ? 'bg-[#20242c] text-[#e5e7eb] border-[#383e4a]'
            : 'bg-[#17191e] hover:bg-[#20242c] text-[#a5abb6] hover:text-[#f3f4f6] border-transparent'
        }`}
        title={startViewBarOpen ? t.hud.collapseStartViewTitle : t.hud.expandStartViewTitle}
      >
        <span>{t.hud.cameraStartupLabel}</span>
        <ChevronRight
          size={11}
          className={`text-[#d97706] transition-transform duration-200 ease-out ${
            startViewBarOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      <div
        className={`grid transition-[grid-template-columns,opacity,margin] duration-200 ease-out ${
          startViewBarOpen
            ? 'grid-cols-[1fr] opacity-100 ml-1'
            : 'grid-cols-[0fr] opacity-0 ml-0 pointer-events-none'
        }`}
        aria-hidden={!startViewBarOpen}
      >
        <div className="overflow-hidden min-w-0 flex items-center gap-1">
          <div className="flex items-center bg-[#0d0e11] p-0.5 rounded-[2px] border border-[#252830] gap-0.5">
            <button
              onClick={() => setStartupModePreference('last')}
              tabIndex={startViewBarOpen ? 0 : -1}
              className={`flex items-center gap-1 px-1.5 h-5 text-[10px] font-medium rounded-[2px] border transition-colors cursor-pointer ${
                cameraStartupMode === 'last'
                  ? 'bg-[#2a2e37] text-[#f4f5f7] border-[#525866] border-b-2 border-b-[#d97706]'
                  : 'bg-transparent hover:bg-[#1b1d22] text-[#8e95a2] hover:text-[#e4e6eb] border-transparent'
              }`}
              title={t.hud.startupLastTitle}
            >
              <History size={10} /> {t.hud.startupLast}
            </button>
            <button
              onClick={() => setStartupModePreference('custom')}
              disabled={!activeBookmark}
              tabIndex={startViewBarOpen ? 0 : -1}
              className={`flex items-center gap-1 px-1.5 h-5 text-[10px] font-medium rounded-[2px] border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                cameraStartupMode === 'custom' && activeBookmark
                  ? 'bg-[#2a2e37] text-[#f4f5f7] border-[#525866] border-b-2 border-b-[#d97706]'
                  : 'bg-transparent hover:bg-[#1b1d22] text-[#8e95a2] hover:text-[#e4e6eb] border-transparent'
              }`}
              title={t.hud.startupFixedTitle}
            >
              <Pin size={10} /> {t.hud.startupFixed}
            </button>
          </div>

          <div className="w-px h-4 bg-[#2c3038] shrink-0" />

          {isRenamingActiveOnBar && activeBookmark ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={renameBookmarkDraft}
                autoFocus
                maxLength={24}
                onChange={(e) => setRenameBookmarkDraft(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitRenameBookmark();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setRenamingBookmarkId(null);
                  }
                }}
                onBlur={commitRenameBookmark}
                className="w-[122px] h-5.5 px-1.5 bg-[#0d0e11] border border-[#d97706] rounded-[2px] text-[10px] text-[#f3f4f6] outline-none"
              />
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={commitRenameBookmark}
                tabIndex={startViewBarOpen ? 0 : -1}
                className="w-5.5 h-5.5 flex items-center justify-center rounded-[2px] border border-[#525866] bg-[#2a2e37] hover:bg-[#343944] text-[#f59e0b] cursor-pointer"
                title={t.hud.confirmRenameTitle}
              >
                <Check size={11} />
              </button>
            </div>
          ) : (
            <button
              ref={viewDropdownTriggerRef}
              onClick={() => {
                if (cameraBookmarks.length === 0) return;
                setViewDropdownOpen((open) => {
                  if (open) setPendingDeleteBookmarkId(null);
                  return !open;
                });
              }}
              disabled={cameraBookmarks.length === 0}
              tabIndex={startViewBarOpen ? 0 : -1}
              aria-expanded={viewDropdownOpen}
              className={`w-[124px] h-5.5 px-1.5 rounded-[2px] border flex items-center justify-between gap-1 text-[10px] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                viewDropdownOpen
                  ? 'bg-[#20242c] border-[#525866] text-[#f3f4f6]'
                  : 'bg-[#17191f] hover:bg-[#1f222a] border-[#2e323b] text-[#e5e7eb]'
              }`}
              title={t.hud.selectSavedViewTitle}
            >
              <span className="truncate text-left">
                {activeBookmark
                  ? `#${activeBookmarkIndex + 1} ${activeBookmark.name}`
                  : t.hud.noSavedViewsOption}
              </span>
              <ChevronDown
                size={11}
                className={`shrink-0 text-[#9ca3af] transition-transform duration-150 ${
                  viewDropdownOpen ? 'rotate-180 text-[#d97706]' : ''
                }`}
              />
            </button>
          )}

          {activeBookmark && !isRenamingActiveOnBar && (
            <button
              onClick={() => jumpToCameraPose(activeBookmark.pose)}
              tabIndex={startViewBarOpen ? 0 : -1}
              className="flex items-center gap-1 px-1.5 h-5.5 text-[10px] font-medium rounded-[2px] border border-[#2e323b] bg-[#17191e] hover:bg-[#24272e] text-[#cfd4dc] hover:text-[#f3f4f6] transition-colors cursor-pointer"
              title={t.hud.recallStartViewTitle}
            >
              <LocateFixed size={11} /> {t.hud.recallStartView}
            </button>
          )}

          <button
            onClick={addCameraBookmark}
            tabIndex={startViewBarOpen ? 0 : -1}
            className="flex items-center gap-1 px-1.5 h-5.5 text-[10px] font-medium rounded-[2px] border border-[#3a3f4a] bg-[#1b1d22] hover:bg-[#24272e] text-[#cfd4dc] hover:text-[#f3f4f6] transition-colors cursor-pointer"
            title={t.hud.addNewViewTitle}
          >
            <BookmarkPlus size={11} className="text-[#d97706]" /> {t.hud.addNewView}
          </button>

          {activeBookmark && (
            <>
              <button
                onClick={overwriteActiveBookmark}
                tabIndex={startViewBarOpen ? 0 : -1}
                className="flex items-center gap-1 px-1.5 h-5.5 text-[10px] font-medium rounded-[2px] border border-[#2e323b] bg-[#17191e] hover:bg-[#24272e] text-[#a5abb6] hover:text-[#f3f4f6] transition-colors cursor-pointer"
                title={t.hud.overwriteViewTitle}
              >
                <BookmarkCheck size={11} /> {t.hud.overwriteView}
              </button>
              {!isRenamingActiveOnBar && (
                <button
                  onClick={() => {
                    setViewDropdownOpen(false);
                    setPendingDeleteBookmarkId(null);
                    setRenameBookmarkDraft(activeBookmark.name);
                    setRenamingBookmarkId(activeBookmark.id);
                  }}
                  tabIndex={startViewBarOpen ? 0 : -1}
                  className="flex items-center gap-1 px-1.5 h-5.5 text-[10px] font-medium rounded-[2px] border border-[#2e323b] bg-[#17191e] hover:bg-[#24272e] text-[#9ca3af] hover:text-[#f3f4f6] transition-colors cursor-pointer"
                  title={t.hud.renameViewTitle}
                >
                  <Pencil size={10} /> {t.hud.renameViewLabel}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="w-full h-screen bg-[#0e0f12] text-[#dcdfe4] flex flex-col font-sans overflow-hidden select-none">
      {/* === インダストリアル・トップコンソール（鑑賞全画面時は非表示） === */}
      {!(studioMode === 'showcase' && showcaseHideHud) && (
      <header className="bg-[#131418] border-b border-[#282b33] shrink-0">
        {/* 上段: ブランド / モード切替 / 視点切替 / 環境 / 記録 / 言語・全画面 */}
        <div className="px-3 h-11 border-b border-[#20232a] flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-6 h-6 bg-[#1d2026] border border-[#3a3f4a] rounded-[2px] flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
              <div className="w-2.5 h-2.5 bg-[#d97706]" />
            </div>
            <h1 className="text-[12px] font-bold text-[#e6e8ec] tracking-[0.14em] whitespace-nowrap">
              SOLID JAPAN GARDEN STUDIO
            </h1>

            <div className="w-px h-5 bg-[#282b33]" />

            {/* モード切替: 設計・配置 ↔ 鑑賞・モーション */}
            <div className="flex items-center bg-[#0d0e11] p-0.5 rounded-[2px] border border-[#282b33] gap-0.5">
              <button
                onClick={() => switchStudioMode('edit')}
                className={moduleBtn(studioMode === 'edit')}
                title={t.header.designModeTitle}
              >
                <MousePointer2 size={12} /> {t.header.designMode}
              </button>
              <button
                onClick={() => switchStudioMode('showcase')}
                className={moduleBtn(studioMode === 'showcase')}
                title={t.header.showcaseModeTitle}
              >
                <Video size={12} /> {t.header.showcaseMode}
              </button>
            </div>

            <div className="w-px h-5 bg-[#282b33]" />

            {/* プロジェクト・デフォルト操作 */}
            <div className="flex items-center bg-[#0d0e11] p-0.5 rounded-[2px] border border-[#282b33] gap-0.5">
              <button
                onClick={handleNewProjectClick}
                className={moduleBtn(false)}
                title={t.header.newProjectTitle}
              >
                <FilePlus2 size={12} /> {t.header.newProject}
              </button>
              <button
                onClick={handleLoadDefaultClick}
                disabled={!hasSavedDefault}
                className={`${moduleBtn(false)} disabled:opacity-35 disabled:pointer-events-none`}
                title={t.header.loadDefaultTitle}
              >
                <RotateCcw size={12} /> {t.header.loadDefault}
              </button>
              <button
                onClick={saveCurrentAsDefault}
                className={moduleBtn(false)}
                title={t.header.saveDefaultTitle}
              >
                <Save size={12} /> {t.header.saveDefault}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* カメラ視点切替（編集モード時表示） */}
            {studioMode === 'edit' && (
            <div className="flex items-center bg-[#0d0e11] p-0.5 rounded-[2px] border border-[#282b33] gap-0.5">
              <button
                onClick={() => switchViewMode('top')}
                className={moduleBtn(viewMode === 'top')}
                title={t.header.viewTopTitle}
              >
                <MapIcon size={12} /> {viewLabels.top}
              </button>
              <button
                onClick={() => switchViewMode('3d')}
                className={moduleBtn(viewMode === '3d')}
                title={t.header.view3dTitle}
              >
                <Box size={12} /> {viewLabels['3d']}
              </button>
              <button
                onClick={() => switchViewMode('street')}
                className={moduleBtn(viewMode === 'street')}
                title={t.header.viewStreetTitle}
              >
                <Eye size={12} /> {viewLabels.street}
              </button>
            </div>
            )}

            <div className="w-px h-5 bg-[#282b33]" />

            {/* 時間帯切替 */}
            <div className="flex items-center bg-[#0d0e11] p-0.5 rounded-[2px] border border-[#282b33] gap-0.5">
              <button onClick={() => setTimeOfDay('day')} className={moduleBtn(timeOfDay === 'day')} title={t.header.dayTitle}>
                <Sun size={12} /> {t.header.day}
              </button>
              <button onClick={() => setTimeOfDay('evening')} className={moduleBtn(timeOfDay === 'evening')} title={t.header.eveningTitle}>
                <Sunset size={12} /> {t.header.evening}
              </button>
              <button onClick={() => setTimeOfDay('night')} className={moduleBtn(timeOfDay === 'night')} title={t.header.nightTitle}>
                <Moon size={12} /> {t.header.night}
              </button>
            </div>

            {/* 壁枠スイッチ */}
            <div className="flex items-center bg-[#181a1f] px-2.5 h-7 rounded-[2px] border border-[#2c3038] gap-2">
              <label className="flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={showWall}
                  onChange={(e) => setShowWall(e.target.checked)}
                  className="accent-[#d97706] w-3.5 h-3.5 rounded-[1px] cursor-pointer"
                />
                <span className="text-[11px] font-medium text-[#b5bac4]">{t.header.wallFrame}</span>
              </label>
              <div className="w-px h-3.5 bg-[#2c3038]" />
              <input
                type="color"
                value={wallColor}
                onChange={(e) => setWallColor(e.target.value)}
                disabled={!showWall}
                className="w-4 h-4 rounded-[1px] cursor-pointer border border-[#3a3f4a] bg-transparent disabled:opacity-30"
              />
            </div>

            <div className="w-px h-5 bg-[#282b33]" />

            {/* 撮影・データ入出力 */}
            <div className="flex items-center gap-1">
              <button onClick={takePhoto} className={moduleBtn(false)} title={t.header.photoTitle}>
                <Camera size={12} /> {t.header.photo}
              </button>
              <div className="flex items-center">
                <button
                  onClick={exportData}
                  disabled={exportingJson}
                  className={`${moduleBtn(false)} rounded-r-none border-r-0 disabled:opacity-50`}
                  title={
                    exportDirHandle
                      ? `${t.header.exportTitle} [${exportDirHandle.name}]`
                      : t.header.exportTitle
                  }
                >
                  <Download size={12} /> {t.header.exportBtn}
                </button>
                <button
                  ref={exportFolderBtnRef}
                  onClick={() => {
                    if (exportDirHandle) {
                      setExportFolderMenuOpen((prev) => !prev);
                    } else {
                      void selectExportFolder();
                    }
                  }}
                  aria-expanded={exportDirHandle ? exportFolderMenuOpen : undefined}
                  className={`w-7 h-7 flex items-center justify-center rounded-[2px] rounded-l-none border transition-colors shrink-0 cursor-pointer ${
                    exportDirHandle
                      ? 'bg-[#2a2e37] text-[#f4f5f7] border-[#525866] border-b-2 border-b-[#d97706] shadow-[inset_0_1px_2px_rgba(0,0,0,0.55)]'
                      : 'bg-[#1b1d22] hover:bg-[#24272e] text-[#9ea5b1] hover:text-[#e4e6eb] border-[#2e323b] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]'
                  }`}
                  title={
                    exportDirHandle
                      ? t.header.exportFolderSetTitle(exportDirHandle.name)
                      : t.header.exportFolderUnsetTitle
                  }
                  aria-label={
                    exportDirHandle
                      ? t.header.exportFolderSetTitle(exportDirHandle.name)
                      : t.header.exportFolderUnsetTitle
                  }
                >
                  {exportDirHandle ? <FolderCheck size={12} className="text-[#f59e0b]" /> : <Folder size={12} />}
                </button>
              </div>
              <button onClick={() => fileInputRef.current?.click()} className={moduleBtn(false)} title={t.header.importTitle}>
                <Upload size={12} /> {t.header.importBtn}
              </button>
              <PwaInstallButton
                canInstall={canInstall}
                onClick={handlePwaInstallClick}
                className={moduleBtn(false)}
              />
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={importData}
                className="hidden"
              />
            </div>

            <div className="w-px h-5 bg-[#282b33]" />

            {/* 言語切替 (EN / JP) & フルスクリーン */}
            <div className="flex items-center gap-1.5">
              <div
                className="flex items-center bg-[#0d0e11] p-0.5 rounded-[2px] border border-[#282b33] gap-0.5"
                title={t.header.langTitle}
              >
                <button
                  onClick={() => setLang('en')}
                  className={`px-2 h-7 text-[11px] font-bold tracking-wider rounded-[2px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    lang === 'en'
                      ? 'bg-[#2a2e37] text-[#f4f5f7] border-[#525866] border-b-2 border-b-[#d97706] shadow-[inset_0_1px_2px_rgba(0,0,0,0.55)]'
                      : 'bg-transparent hover:bg-[#1b1d22] text-[#7c8390] hover:text-[#e4e6eb] border-transparent'
                  }`}
                >
                  EN
                </button>
                <button
                  onClick={() => setLang('ja')}
                  className={`px-2 h-7 text-[11px] font-bold tracking-wider rounded-[2px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    lang === 'ja'
                      ? 'bg-[#2a2e37] text-[#f4f5f7] border-[#525866] border-b-2 border-b-[#d97706] shadow-[inset_0_1px_2px_rgba(0,0,0,0.55)]'
                      : 'bg-transparent hover:bg-[#1b1d22] text-[#7c8390] hover:text-[#e4e6eb] border-transparent'
                  }`}
                >
                  JP
                </button>
              </div>
              <button
                onClick={toggleFullscreen}
                className={`w-7 h-7 flex items-center justify-center rounded-[2px] border transition-colors shrink-0 cursor-pointer ${
                  isFullscreen
                    ? 'bg-[#2a2e37] text-[#f4f5f7] border-[#525866] border-b-2 border-b-[#d97706] shadow-[inset_0_1px_2px_rgba(0,0,0,0.55)]'
                    : 'bg-[#1b1d22] hover:bg-[#24272e] text-[#a5abb6] hover:text-[#e4e6eb] border-[#2e323b] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]'
                }`}
                title={isFullscreen ? t.header.fullscreenExitTitle : t.header.fullscreenEnterTitle}
                aria-label={isFullscreen ? t.header.fullscreenExitTitle : t.header.fullscreenEnterTitle}
              >
                {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              </button>
              <a
                href={typeof window !== 'undefined' ? window.location.href : '/'}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  const flushed = patterns.map((p) =>
                    p.id === activePatternId ? buildLivePatternSnapshot(p) : p
                  );
                  void savePatternsToIndexedDb(flushed, activePatternId);
                }}
                className="w-7 h-7 flex items-center justify-center rounded-[2px] border transition-colors shrink-0 cursor-pointer bg-[#1b1d22] hover:bg-[#24272e] text-[#a5abb6] hover:text-[#e4e6eb] border-[#2e323b] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
                title={t.header.openNewWindowTitle}
                aria-label={t.header.openNewWindowTitle}
              >
                <ExternalLink size={12} />
              </a>
            </div>
          </div>
        </div>

        {/* 下段: 設計モード時のみ編集ツールバー表示 */}
        {studioMode === 'edit' && (
        <div className="px-3 h-10 bg-[#101215] flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 shrink-0">
            {/* 選択モード / 範囲選択 / 地面ペイント / 吸着 / 段差乗せ / 連続 */}
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  setPlacingType(null);
                  setHoverPoint(null);
                  setGroundPaintMode(false);
                  setHoverCell(null);
                  setBoxSelectMode(false);
                  setPlacingGuideKind(null);
                  setHoverGuidePoint(null);
                  setGuideEditMode(false);
                }}
                className={moduleBtn(
                  placingType === null &&
                    !groundPaintMode &&
                    !boxSelectMode &&
                    !guideEditMode &&
                    !placingGuideKind
                )}
                title={t.toolbar.selectMoveTitle}
              >
                <MousePointer2 size={12} /> {t.toolbar.selectMove}
              </button>
              <button
                onClick={toggleBoxSelectMode}
                className={moduleBtn(boxSelectMode)}
                title={t.toolbar.boxSelectTitle}
              >
                <Scan size={12} /> {t.toolbar.boxSelect}
              </button>
              <button
                onClick={toggleGroundPaintMode}
                className={moduleBtn(groundPaintMode)}
                title={t.toolbar.groundPaintTitle}
              >
                <Paintbrush size={12} /> {t.toolbar.groundPaint}
              </button>
              <button
                onClick={() => setSnapToGrid((s) => !s)}
                className={moduleBtn(snapToGrid)}
                title={t.toolbar.gridSnapTitle}
              >
                <Magnet size={12} /> {t.toolbar.gridSnap}
              </button>
              <button
                onClick={() => setAutoHeightSnap((a) => !a)}
                className={moduleBtn(autoHeightSnap)}
                title={t.toolbar.heightSnapTitle}
              >
                <ArrowUpDown size={12} /> {t.toolbar.heightSnap}
              </button>
              <button
                onClick={() => setContinuousMode((c) => !c)}
                className={moduleBtn(continuousMode)}
                title={t.toolbar.continuousTitle}
              >
                <Repeat size={12} /> {t.toolbar.continuous}
              </button>
            </div>

            <div className="w-px h-5 bg-[#282b33]" />

            {/* 履歴（戻る・進む） */}
            <div className="flex items-center gap-1">
              <button
                onClick={handleUndo}
                disabled={!canUndo}
                className="flex items-center gap-1 px-2.5 h-7 text-[11px] font-medium rounded-[2px] border border-[#2e323b] bg-[#1b1d22] hover:bg-[#24272e] text-[#cfd4dc] disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
                title={t.toolbar.undoTitle}
              >
                <Undo2 size={12} /> {t.toolbar.undo}
              </button>
              <button
                onClick={handleRedo}
                disabled={!canRedo}
                className="flex items-center gap-1 px-2.5 h-7 text-[11px] font-medium rounded-[2px] border border-[#2e323b] bg-[#1b1d22] hover:bg-[#24272e] text-[#cfd4dc] disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
                title={t.toolbar.redoTitle}
              >
                <Redo2 size={12} /> {t.toolbar.redo}
              </button>
            </div>

            <div className="w-px h-5 bg-[#282b33]" />

            {/* 削除 / ロック保護 / 全消去 */}
            <div className="flex items-center gap-1">
              <button
                onClick={deleteSelectedObjects}
                disabled={selectedIds.length === 0}
                className="flex items-center gap-1 px-2.5 h-7 text-[11px] font-medium rounded-[2px] border border-[#4a2b2b] bg-[#241717] hover:bg-[#382020] text-[#e5a8a8] disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap cursor-pointer"
                title={t.toolbar.deleteTitle}
              >
                <Trash2 size={12} /> {selectedIds.length > 1 ? t.toolbar.deleteMulti(selectedIds.length) : t.toolbar.deleteLabel}
              </button>
              <button
                onClick={lockAllObjects}
                disabled={objects.length === 0 || lockedCount === objects.length}
                className="flex items-center gap-1 px-2 h-7 text-[11px] font-medium rounded-[2px] border border-[#3a3629] bg-[#1e1c16] hover:bg-[#2b271d] text-[#e2c285] disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap cursor-pointer"
                title={t.toolbar.lockAllTitle}
              >
                <Lock size={11} /> {t.toolbar.lockAll}
              </button>
              <button
                onClick={lockAllExceptSelected}
                disabled={selectedIds.length === 0 || objects.length <= 1}
                className="flex items-center gap-1 px-2 h-7 text-[11px] font-medium rounded-[2px] border border-[#3a3629] bg-[#1e1c16] hover:bg-[#2b271d] text-[#e2c285] disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap cursor-pointer"
                title={t.toolbar.lockOthersTitle}
              >
                <Lock size={11} /> {t.toolbar.lockOthers}
              </button>
              <button
                onClick={unlockAllObjects}
                disabled={lockedCount === 0}
                className="flex items-center gap-1 px-2 h-7 text-[11px] font-medium rounded-[2px] border border-[#2e323b] bg-[#1b1d22] hover:bg-[#24272e] text-[#cfd4dc] disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap cursor-pointer"
                title={t.toolbar.unlockAllTitle}
              >
                <Unlock size={11} /> {t.toolbar.unlockAll}
              </button>
              <button
                onClick={handleAllClearClick}
                disabled={objects.length === 0 && groundTileCount === 0}
                className="flex items-center gap-1 px-2.5 h-7 text-[11px] font-medium rounded-[2px] border border-[#5a2c2c] bg-[#241616] hover:bg-[#382020] text-[#e5a8a8] disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap cursor-pointer"
                title={t.toolbar.allClearTitle}
              >
                <Trash2 size={11} /> {t.toolbar.allClear}
              </button>
            </div>

            <div className="w-px h-5 bg-[#282b33]" />

            {/* 配置パレット別窓・グリッド・ガイド線トグル＆選択中スタンプ表示 */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  setPaletteWindowOpen((open) => !open);
                  setPaletteWindowCollapsed(false);
                }}
                className={moduleBtn(paletteWindowOpen)}
                title={t.toolbar.paletteBtnTitle}
              >
                <AppWindow size={12} /> {t.toolbar.paletteBtn}
              </button>
              <button
                onClick={() => setShowGrid((s) => !s)}
                className={moduleBtn(showGrid)}
                title={t.toolbar.gridToggleTitle}
              >
                <Grid3x3 size={12} /> {t.toolbar.gridToggle}
              </button>
              <button
                onClick={() => setShowGuides((s) => !s)}
                className={moduleBtn(showGuides && guideLines.length > 0)}
                title={t.toolbar.guidesToggleTitle}
              >
                {showGuides ? <Eye size={12} /> : <EyeOff size={12} />} {t.toolbar.guidesToggle}
                {guideLines.length > 0 && (
                  <span className="text-[10px] font-mono tabular-nums text-[#8e95a2]">
                    ({guideLines.length})
                  </span>
                )}
              </button>
              <button
                onClick={() => {
                  setGuideWindowOpen((open) => {
                    const next = !open;
                    if (next) {
                      setGuideWindowCollapsed(false);
                      setPlacingType(null);
                      setHoverPoint(null);
                      setGroundPaintMode(false);
                      setHoverCell(null);
                      setBoxSelectMode(false);
                      setGuideEditMode(true);
                    } else {
                      setPlacingGuideKind(null);
                      setHoverGuidePoint(null);
                      setGuideEditMode(false);
                    }
                    return next;
                  });
                }}
                className={moduleBtn(guideWindowOpen || guideEditActive)}
                title={t.toolbar.guideWinBtnTitle}
              >
                <GuideIgetaIcon /> {t.toolbar.guideWinBtn}
              </button>
              {placingType && (
                <div className="flex items-center gap-1.5 h-7 px-2 bg-[#1e1a14] border border-[#5c4520] rounded-[2px] text-[11px]">
                  <span className="text-[#f59e0b] font-semibold">{t.toolbar.placingBadge(itemNames[placingType])}</span>
                  <div className="flex items-center gap-0.5 border-l border-[#3e3322] pl-1.5 ml-0.5">
                    <button
                      onClick={() => setPlacingRotDeg((d) => (d + 270) % 360)}
                      className="h-5 px-1.5 text-[10px] font-mono bg-[#191610] hover:bg-[#2a2318] text-[#e5d2ad] border border-[#4a3a21] rounded-[2px] cursor-pointer"
                      title={t.toolbar.rotateLeft90Title}
                    >
                      -90°
                    </button>
                    <span className="w-8 text-center text-[10px] font-mono tabular-nums text-[#fbbf24]">
                      {placingRotDeg}°
                    </span>
                    <button
                      onClick={() => setPlacingRotDeg((d) => (d + 90) % 360)}
                      className="h-5 px-1.5 text-[10px] font-mono bg-[#191610] hover:bg-[#2a2318] text-[#e5d2ad] border border-[#4a3a21] rounded-[2px] cursor-pointer"
                      title={t.toolbar.rotateRight90Title}
                    >
                      +90°
                    </button>
                  </div>
                  <button
                    onClick={() => {
                      setPlacingType(null);
                      setHoverPoint(null);
                    }}
                    className="text-[#9ca3af] hover:text-[#f3f4f6] cursor-pointer ml-0.5"
                    title={t.toolbar.cancelPlaceTitle}
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
              {placingGuideKind && (
                <div className="flex items-center gap-1.5 h-7 px-2 bg-[#132018] border border-[#2f6845] rounded-[2px] text-[11px]">
                  <span className="text-[#4ade80] font-semibold">
                    {t.toolbar.placingGuideBadge(
                      placingGuideKind === 'vLine'
                        ? t.guides.kindVLine
                        : placingGuideKind === 'hLine'
                          ? t.guides.kindHLine
                          : t.guides.kindIgeta
                    )}
                  </span>
                  <button
                    onClick={() => {
                      setPlacingGuideKind(null);
                      setHoverGuidePoint(null);
                    }}
                    className="text-[#9ca3af] hover:text-[#f3f4f6] cursor-pointer"
                    title={t.toolbar.cancelGuidePlaceTitle}
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="text-[10px] font-mono tabular-nums text-[#7c8390] shrink-0 hidden md:block">
            OBJ {objects.length}{lockedCount > 0 ? ` · LOCK ${lockedCount}` : ''} · TILE {groundTileCount}
          </div>
        </div>
        )}

        {/* 比較パターン切替バー（1プロジェクト最大5パターン / 設計・鑑賞両対応） */}
        <div className="px-3 h-8 bg-[#0c0d10] border-t border-[#20232a] flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[10px] font-semibold tracking-wider text-[#7c8390] whitespace-nowrap shrink-0">
              {t.patterns.barLabel}
            </span>

            <div className="flex items-center bg-[#121418] p-0.5 rounded-[2px] border border-[#252830] gap-0.5">
              {patterns.map((pat) => {
                const isActive = pat.id === activePatternId;
                const objCount = isActive ? objects.length : pat.objects.length;

                if (renamingPatternId === pat.id) {
                  return (
                    <div key={pat.id} className="flex items-center gap-1 px-0.5">
                      <input
                        type="text"
                        value={renamePatternDraft}
                        autoFocus
                        maxLength={20}
                        onChange={(e) => setRenamePatternDraft(e.target.value)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitRenamePattern();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setRenamingPatternId(null);
                          }
                        }}
                        onBlur={commitRenamePattern}
                        className="w-[104px] h-5.5 px-1.5 bg-[#090a0d] border border-[#d97706] rounded-[2px] text-[10px] text-[#f3f4f6] outline-none"
                      />
                      <button
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={commitRenamePattern}
                        className="w-5.5 h-5.5 flex items-center justify-center rounded-[2px] border border-[#525866] bg-[#2a2e37] hover:bg-[#343944] text-[#f59e0b] cursor-pointer"
                        title={t.patterns.confirmRenameTitle}
                      >
                        <Check size={11} />
                      </button>
                    </div>
                  );
                }

                return (
                  <button
                    key={pat.id}
                    onClick={() => switchPattern(pat.id)}
                    onDoubleClick={() => {
                      setPendingDeletePatternId(null);
                      setRenamePatternDraft(pat.name);
                      setRenamingPatternId(pat.id);
                    }}
                    className={`flex items-center gap-1.5 px-2 h-5.5 text-[11px] font-medium rounded-[2px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#2a2e37] text-[#f4f5f7] border-[#525866] border-b-2 border-b-[#d97706] shadow-[inset_0_1px_2px_rgba(0,0,0,0.55)]'
                        : 'bg-transparent hover:bg-[#1b1d22] text-[#8e95a2] hover:text-[#e4e6eb] border-transparent'
                    }`}
                    title={t.patterns.switchPatternTitle(pat.name)}
                  >
                    <span className="truncate max-w-[120px]">{pat.name}</span>
                    <span className="text-[10px] font-mono tabular-nums text-[#7c8390]">
                      {objCount}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 選択中パターンの複製・名称変更・削除（誤操作防止の確認付き） */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={duplicateCurrentPattern}
                disabled={patterns.length >= MAX_PATTERNS}
                className="flex items-center gap-1 px-2 h-5.5 text-[10px] font-medium rounded-[2px] border border-[#3a3f4a] bg-[#1b1d22] hover:bg-[#24272e] text-[#cfd4dc] hover:text-[#f3f4f6] disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={
                  patterns.length >= MAX_PATTERNS
                    ? t.patterns.duplicateLimitTitle(MAX_PATTERNS)
                    : t.patterns.duplicateBtnTitle
                }
              >
                <CopyPlus size={11} className="text-[#d97706]" /> {t.patterns.duplicateBtn}
              </button>

              {renamingPatternId === null && (
                <button
                  onClick={() => {
                    const activePat = patterns.find((p) => p.id === activePatternId);
                    if (!activePat) return;
                    setPendingDeletePatternId(null);
                    setRenamePatternDraft(activePat.name);
                    setRenamingPatternId(activePat.id);
                  }}
                  className="flex items-center gap-1 px-1.5 h-5.5 text-[10px] font-medium rounded-[2px] border border-[#2e323b] bg-[#17191e] hover:bg-[#24272e] text-[#9ca3af] hover:text-[#f3f4f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title={t.patterns.renameBtnTitle}
                >
                  <Pencil size={10} /> {t.patterns.renameBtn}
                </button>
              )}

              {patterns.length > 1 && (
                pendingDeletePatternId === activePatternId ? (
                  <div className="flex items-center gap-1 px-1.5 h-5.5 rounded-[2px] border border-[#633232] bg-[#241616]">
                    <span className="text-[10px] font-semibold text-[#fca5a5] whitespace-nowrap">
                      {t.patterns.confirmDeletePrompt}
                    </span>
                    <button
                      onClick={() => deletePatternById(activePatternId)}
                      className="px-1.5 h-4 text-[10px] font-semibold rounded-[2px] border border-[#7a3434] bg-[#421e1e] hover:bg-[#572626] text-[#fecaca] cursor-pointer whitespace-nowrap"
                    >
                      {t.patterns.confirmDeleteYes}
                    </button>
                    <button
                      onClick={() => setPendingDeletePatternId(null)}
                      className="px-1.5 h-4 text-[10px] font-medium rounded-[2px] border border-[#3a3f4a] bg-[#1c1f26] hover:bg-[#272b34] text-[#cfd4dc] cursor-pointer whitespace-nowrap"
                    >
                      {t.patterns.confirmDeleteNo}
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      setRenamingPatternId(null);
                      setPendingDeletePatternId(activePatternId);
                    }}
                    className="flex items-center gap-1 px-1.5 h-5.5 text-[10px] font-medium rounded-[2px] border border-[#4a2b2b] bg-[#1c1414] hover:bg-[#2e1b1b] text-[#e5a8a8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    title={t.patterns.deleteBtnTitle}
                  >
                    <Trash2 size={10} /> {t.patterns.deleteBtn}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="text-[10px] font-mono tabular-nums text-[#6b7280] shrink-0 hidden sm:block whitespace-nowrap">
            {t.patterns.countSummary(patterns.length, MAX_PATTERNS)}
          </div>
        </div>
      </header>
      )}

      {/* === メインエリア：3Dビューポート & インダストリアル・インスペクター === */}
      <div className={`flex flex-1 min-w-0 min-h-0 overflow-hidden relative ${sidebarPos === 'left' ? 'flex-row-reverse' : 'flex-row'}`}>
        {/* 3Dキャンバス */}
        <div
          ref={viewportRef}
          className="flex-1 min-w-0 min-h-0 h-full relative overflow-hidden"
          style={{
            backgroundColor: currentEnv.fogColor,
            cursor: studioMode === 'showcase' && pickingRouteActorId ? 'crosshair' : undefined,
          }}
          onPointerDown={(e) => {
            if (studioMode !== 'edit' || !boxSelectMode || e.button !== 0) return;
            if ((e.target as HTMLElement).closest('[data-no-marquee]')) return;
            const vp = viewportRef.current;
            if (!vp) return;
            const rect = vp.getBoundingClientRect();
            const lx = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
            const ly = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
            marqueeShiftRef.current = e.shiftKey;
            const initBox = { startX: lx, startY: ly, curX: lx, curY: ly };
            marqueeRef.current = initBox;
            setMarqueeBox(initBox);
          }}
          onContextMenu={(e) => {
            if (studioMode === 'showcase') {
              if (pickingRouteActorId) {
                e.preventDefault();
                setPickingRouteActorId(null);
              }
              return;
            }
            if (placingType || placingGuideKind || groundPaintMode || boxSelectMode) {
              e.preventDefault();
              setPlacingType(null);
              setHoverPoint(null);
              setPlacingGuideKind(null);
              setHoverGuidePoint(null);
              setGroundPaintMode(false);
              setHoverCell(null);
              setBoxSelectMode(false);
            }
          }}
        >
          <Canvas
            dpr={[1, 1.5]}
            shadows
            camera={{ position: initialCameraBootstrap.initialPose?.pos ?? CAMERA_PRESETS['3d'].pos, fov: 45 }}
            gl={{
              preserveDrawingBuffer: true,
              antialias: true,
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.05,
            }}
            onPointerMissed={(e) => {
              if (
                studioMode === 'edit' &&
                !placingType &&
                !placingGuideKind &&
                !groundPaintMode &&
                !boxSelectMode &&
                !e.shiftKey
              ) {
                setSelectedIds([]);
              }
            }}
          >
            <SceneBridge
              sceneObjectsGroupRef={sceneObjectsGroupRef}
              detectHeightRef={detectHeightRef}
              cameraRef={cameraRef}
              groundConfig={groundConfig}
              groundTiles={groundTiles}
            />
            <SceneEnvironment timeOfDay={timeOfDay} />
            <CameraController
              viewMode={viewMode}
              presetTrigger={presetTrigger}
              snapTrigger={snapTrigger}
              initialCameraPose={initialCameraBootstrap.initialPose}
              pendingCameraGoalRef={pendingCameraGoalRef}
              snapCameraGoalRef={snapCameraGoalRef}
              getCurrentCameraPoseRef={getCurrentCameraPoseRef}
              canAutoSaveCamera={canAutoSaveCamera}
              onScheduleAutoSave={scheduleLastCameraSave}
              onCommitAutoSave={commitLastCameraNow}
              draggingId={draggingId ?? draggingGuideId}
              holdingObject={holdingObject || holdingGuide || isDraggingTiles}
              groundPaintActive={groundPaintMode}
              boxSelectMode={boxSelectMode}
              studioMode={studioMode}
              showcaseCameraMode={showcaseCameraMode}
              droneConfig={droneConfig}
              actorGroupRefs={actorGroupRefs}
              followTargetId={followTargetId}
            />
            <ShowcaseSimulationController
              studioMode={studioMode}
              motionPlaying={motionPlaying}
              resetTick={motionResetTick}
              objects={objects}
              actorGroupRefs={actorGroupRefs}
              actorBodyRefs={actorBodyRefs}
              shoroAnimRefs={shoroAnimRefs}
              detectHeightRef={detectHeightRef}
              actorIdSet={actorIdSet}
              bgmEnabled={bgmEnabled}
              bgmVolume={bgmVolume}
            />
            {studioMode === 'showcase' && !showcaseHideHud && (
              <MotionOverlay3D
                actor={selectedActor}
                detectHeightRef={detectHeightRef}
                actorIdSet={actorIdSet}
              />
            )}

            <color attach="background" args={[currentEnv.fogColor]} />
            <fog attach="fog" args={[currentEnv.fogColor, 45, 160]} />
            <ambientLight intensity={currentEnv.ambientIntensity} />
            <hemisphereLight
              args={[
                timeOfDay === 'night' ? '#2c3d6b' : timeOfDay === 'evening' ? '#ffd5c2' : '#cce8ff',
                timeOfDay === 'night' ? '#121821' : '#3a4a21',
                timeOfDay === 'night' ? 0.25 : timeOfDay === 'evening' ? 0.45 : 0.55,
              ]}
            />
            <directionalLight
              castShadow
              color={currentEnv.dirLightColor}
              position={currentEnv.sunPosition}
              intensity={currentEnv.dirLightIntensity}
              shadow-mapSize={[2048, 2048]}
              shadow-bias={-0.0005}
              shadow-normalBias={0.02}
            >
              <orthographicCamera attach="shadow-camera" args={[-22, 22, 22, -22, 0.1, 80]} />
            </directionalLight>

            <Sky
              sunPosition={currentEnv.sunPosition}
              turbidity={currentEnv.skyTurbidity}
              rayleigh={currentEnv.skyRayleigh}
            />
            {timeOfDay === 'night' && (
              <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
            )}
            {/* 真上マップ視点のときは視界を遮らないよう雲を非表示 */}
            {(viewMode !== 'top' || studioMode === 'showcase') && (
              <Clouds material={THREE.MeshBasicMaterial}>
                <Cloud speed={0.4} segments={20} bounds={[20, 2, 20]} volume={15} color={currentEnv.cloudColor} position={[0, 15, -10]} opacity={currentEnv.cloudOpacity} />
                <Cloud speed={0.3} segments={20} bounds={[20, 2, 20]} volume={15} color={currentEnv.cloudColor} position={[-10, 12, 10]} opacity={currentEnv.cloudOpacity * 0.7} />
              </Clouds>
            )}

            {/* 地面インタラクションプレーン（移動・拡縮・オブジェクト配置・部分地面ペイント・経路追加） */}
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, baseGroundY, 0]}
              onPointerDown={(e) => {
                pointerDownScreenRef.current = { x: e.clientX, y: e.clientY };
                if (studioMode === 'edit' && groundPaintMode && e.button === 0) {
                  e.stopPropagation();
                  const gx = Math.floor(e.point.x);
                  const gz = Math.floor(e.point.z);
                  if (gx >= SITE_TILE_MIN && gx <= SITE_TILE_MAX && gz >= SITE_TILE_MIN && gz <= SITE_TILE_MAX) {
                    setHoverCell([gx, gz]);
                    if (brushTool === 'enclosure') {
                      selectEnclosedAreaAt(gx, gz, e.shiftKey);
                    } else if (brushTool === 'select') {
                      if (
                        selectedTileKeySet.has(`${gx},${gz}`) &&
                        Boolean(groundTiles[`${gx},${gz}`]) &&
                        startTileMoveDrag(gx, gz, e)
                      ) {
                        return;
                      }
                      startGroundRectSelect(gx, gz, e, 'select');
                    } else if (brushTool === 'erase') {
                      startGroundRectSelect(gx, gz, e, 'erase');
                    } else {
                      gestureSnapshotRef.current = present;
                      isPaintingGroundRef.current = true;
                      const nextTiles = applyGroundBrushAt(gx, gz, brushSize, brushTool, brushConfig, groundTiles);
                      if (nextTiles !== groundTiles) {
                        dispatchHistory({ type: 'TRANSIENT', next: { ...present, groundTiles: nextTiles } });
                      }
                    }
                  }
                }
              }}
              onPointerMove={(e) => {
                const pendingGuide = pendingGuideDragRef.current;
                if (pendingGuide && !boxSelectMode) {
                  e.stopPropagation();
                  if (pendingGuide.startGroundX === null || pendingGuide.startGroundZ === null) {
                    pendingGuide.startGroundX = e.point.x;
                    pendingGuide.startGroundZ = e.point.z;
                  }
                  if (!pendingGuide.activated) {
                    const dist = Math.hypot(
                      e.clientX - pendingGuide.startClientX,
                      e.clientY - pendingGuide.startClientY
                    );
                    if (dist < 4) return;
                    pendingGuide.activated = true;
                    setDraggingGuideId(pendingGuide.id);
                  }
                  const rawDx = e.point.x - pendingGuide.startGroundX;
                  const rawDz = e.point.z - pendingGuide.startGroundZ;
                  const rawX = pendingGuide.origX + rawDx;
                  const rawZ = pendingGuide.origZ + rawDz;
                  const nx = Math.max(-34, Math.min(34, snapToGrid ? Math.round(rawX * 2) / 2 : Math.round(rawX * 100) / 100));
                  const nz = Math.max(-34, Math.min(34, snapToGrid ? Math.round(rawZ * 2) / 2 : Math.round(rawZ * 100) / 100));
                  setGuideLines((prev) =>
                    prev.map((g) => (g.id === pendingGuide.id && !g.locked ? { ...g, x: nx, z: nz } : g))
                  );
                  return;
                }
                const pending = pendingDragRef.current;
                if (pending && !boxSelectMode) {
                  e.stopPropagation();
                  if (pending.startGroundX === null || pending.startGroundZ === null) {
                    pending.startGroundX = e.point.x;
                    pending.startGroundZ = e.point.z;
                  }
                  if (!pending.activated) {
                    const dist = Math.hypot(e.clientX - pending.startClientX, e.clientY - pending.startClientY);
                    if (dist < 4) return;
                    pending.activated = true;
                    gestureSnapshotRef.current = present;
                    setDraggingId(pending.anchorId);
                  }

                  const bulkIds = pending.bulkIds;
                  if (bulkIds.length === 1) {
                    const targetId = bulkIds[0];
                    const nx = snapToGrid ? Math.round(e.point.x * 2) / 2 : e.point.x;
                    const nz = snapToGrid ? Math.round(e.point.z * 2) / 2 : e.point.z;
                    const draggedObj = objects.find((o) => o.id === targetId);
                    if (!draggedObj) return;

                    if (
                      draggedObj.type === 'namakoWall' ||
                      draggedObj.type === 'bukeYashiki' ||
                      draggedObj.type === 'suiro'
                    ) {
                      const snapped =
                        draggedObj.type === 'namakoWall'
                          ? snapNamakoWallDrag(draggedObj, nx, nz, objects)
                          : draggedObj.type === 'bukeYashiki'
                            ? snapBukeYashikiDrag(draggedObj, nx, nz, objects)
                            : snapSuiroDrag(draggedObj, nx, nz, objects);
                      setSnapCornerPoint(snapped.snapPoint);
                      const nextWallY = autoHeightSnap
                        ? getGroundSurfaceY(snapped.x, snapped.z, groundConfig, groundTiles)
                        : draggedObj.position[1];
                      dispatchHistory({
                        type: 'TRANSIENT',
                        next: {
                          ...present,
                          objects: objects.map((o) =>
                            o.id === targetId
                              ? {
                                  ...o,
                                  position: [snapped.x, nextWallY, snapped.z],
                                  rotation: [o.rotation[0], snapped.rotY, o.rotation[2]],
                                }
                              : o
                          ),
                        },
                      });
                    } else {
                      setSnapCornerPoint(null);
                      const nextY = autoHeightSnap
                        ? AUTO_CLIMB_TYPES.has(draggedObj.type)
                          ? detectHeightRef.current(nx, nz, new Set([targetId]), ROOF_CLIMB_TYPES.has(draggedObj.type))
                          : getGroundSurfaceY(nx, nz, groundConfig, groundTiles)
                        : draggedObj.position[1];
                      dispatchHistory({
                        type: 'TRANSIENT',
                        next: {
                          ...present,
                          objects: objects.map((o) =>
                            o.id === targetId ? { ...o, position: [nx, nextY, nz] } : o
                          ),
                        },
                      });
                    }
                  } else if (bulkIds.length > 1) {
                    setSnapCornerPoint(null);
                    const rawDx = e.point.x - pending.startGroundX;
                    const rawDz = e.point.z - pending.startGroundZ;
                    const dx = snapToGrid ? Math.round(rawDx * 2) / 2 : rawDx;
                    const dz = snapToGrid ? Math.round(rawDz * 2) / 2 : rawDz;
                    const bulkSet = new Set(bulkIds);

                    dispatchHistory({
                      type: 'TRANSIENT',
                      next: {
                        ...present,
                        objects: objects.map((o) => {
                          if (!bulkSet.has(o.id)) return o;
                          const orig = pending.origins.get(o.id);
                          if (!orig) return o;
                          return {
                            ...o,
                            position: [orig[0] + dx, orig[1], orig[2] + dz] as [number, number, number],
                          };
                        }),
                      },
                    });
                  }
                } else if (groundPaintMode) {
                  if (tileDragRef.current) {
                    e.stopPropagation();
                    updateTileMoveDrag(e);
                    return;
                  }
                  const gx = Math.floor(e.point.x);
                  const gz = Math.floor(e.point.z);
                  if (gx >= SITE_TILE_MIN && gx <= SITE_TILE_MAX && gz >= SITE_TILE_MIN && gz <= SITE_TILE_MAX) {
                    setHoverCell([gx, gz]);
                    if (brushTool === 'paint' && isPaintingGroundRef.current) {
                      e.stopPropagation();
                      const nextTiles = applyGroundBrushAt(gx, gz, brushSize, brushTool, brushConfig, groundTiles);
                      if (nextTiles !== groundTiles) {
                        dispatchHistory({ type: 'TRANSIENT', next: { ...present, groundTiles: nextTiles } });
                      }
                    }
                  } else {
                    setHoverCell(null);
                  }
                } else if (placingGuideKind) {
                  const nx = snapToGrid ? Math.round(e.point.x * 2) / 2 : e.point.x;
                  const nz = snapToGrid ? Math.round(e.point.z * 2) / 2 : e.point.z;
                  const hx = Math.max(-34, Math.min(34, nx));
                  const hz = Math.max(-34, Math.min(34, nz));
                  setHoverGuidePoint([hx, hz]);
                } else if (placingType) {
                  const nx = snapToGrid ? Math.round(e.point.x * 2) / 2 : e.point.x;
                  const nz = snapToGrid ? Math.round(e.point.z * 2) / 2 : e.point.z;
                  const hx = Math.max(-SITE_HALF_BOUND, Math.min(SITE_HALF_BOUND, nx));
                  const hz = Math.max(-SITE_HALF_BOUND, Math.min(SITE_HALF_BOUND, nz));
                  const hy = autoHeightSnap
                    ? AUTO_CLIMB_TYPES.has(placingType)
                      ? detectHeightRef.current(hx, hz, EMPTY_ID_SET, ROOF_CLIMB_TYPES.has(placingType))
                      : getGroundSurfaceY(hx, hz, groundConfig, groundTiles)
                    : 0;
                  setHoverPoint([hx, hy, hz]);
                }
              }}
              onPointerUp={(e) => {
                if (studioMode === 'showcase') {
                  if (pickingRouteActorId && e.button === 0 && pointerDownScreenRef.current) {
                    const dx = e.clientX - pointerDownScreenRef.current.x;
                    const dy = e.clientY - pointerDownScreenRef.current.y;
                    if (Math.hypot(dx, dy) < 6) {
                      e.stopPropagation();
                      addActorWaypoint(pickingRouteActorId, e.point.x, e.point.z);
                    }
                  }
                  pointerDownScreenRef.current = null;
                  return;
                }
                if (pendingGuideDragRef.current || draggingGuideId) {
                  finishGuideDragGesture();
                  pointerDownScreenRef.current = null;
                  return;
                }
                if (tileDragRef.current) {
                  finishTileMoveDrag();
                  pointerDownScreenRef.current = null;
                  return;
                }
                if (isSelectingTilesRef.current) {
                  isSelectingTilesRef.current = false;
                  pointerDownScreenRef.current = null;
                  return;
                }
                if (isPaintingGroundRef.current) {
                  finishDragGesture(e.shiftKey);
                  pointerDownScreenRef.current = null;
                  return;
                }
                if (pendingDragRef.current || draggingId) {
                  finishDragGesture(e.shiftKey);
                  pointerDownScreenRef.current = null;
                  return;
                }
                if (placingGuideKind && e.button === 0 && pointerDownScreenRef.current) {
                  const dx = e.clientX - pointerDownScreenRef.current.x;
                  const dy = e.clientY - pointerDownScreenRef.current.y;
                  if (Math.hypot(dx, dy) < 6) {
                    e.stopPropagation();
                    addGuideAt(placingGuideKind, e.point.x, e.point.z);
                    if (!continuousMode && !e.shiftKey) {
                      setPlacingGuideKind(null);
                      setHoverGuidePoint(null);
                    }
                  }
                } else if (placingType && e.button === 0 && pointerDownScreenRef.current) {
                  const dx = e.clientX - pointerDownScreenRef.current.x;
                  const dy = e.clientY - pointerDownScreenRef.current.y;
                  if (Math.hypot(dx, dy) < 6) {
                    e.stopPropagation();
                    placeObjectAt(placingType, e.point.x, e.point.z);
                    if (!continuousMode && !e.shiftKey) {
                      setPlacingType(null);
                      setHoverPoint(null);
                    }
                  }
                } else if (
                  !placingType &&
                  !placingGuideKind &&
                  !groundPaintMode &&
                  !boxSelectMode &&
                  e.button === 0 &&
                  !e.shiftKey &&
                  pointerDownScreenRef.current &&
                  selectedIds.length > 0
                ) {
                  const dx = e.clientX - pointerDownScreenRef.current.x;
                  const dy = e.clientY - pointerDownScreenRef.current.y;
                  if (Math.hypot(dx, dy) < 6) {
                    setSelectedIds([]);
                  }
                }
                pointerDownScreenRef.current = null;
              }}
              onPointerOut={() => {
                if (!draggingId) setHoverPoint(null);
                if (!draggingGuideId) setHoverGuidePoint(null);
                if (!isPaintingGroundRef.current) setHoverCell(null);
              }}
              onWheel={(e) => {
                if (draggingGuideId) {
                  e.stopPropagation();
                  const nativeDeltaY =
                    (e as any).deltaY ??
                    (e as any).nativeEvent?.deltaY ??
                    Math.sign((e as any).wheelDeltaY || 0) * -100 ??
                    0;
                  const step = Math.sign(nativeDeltaY) * -1;
                  if (!step || isNaN(step)) return;
                  setGuideLines((prev) =>
                    prev.map((g) => {
                      if (g.id !== draggingGuideId || g.locked) return g;
                      if (g.kind === 'vLine') {
                        return { ...g, depth: clampNum(g.depth + step * 2, 4, 68, 68) };
                      }
                      if (g.kind === 'hLine') {
                        return { ...g, width: clampNum(g.width + step * 2, 4, 68, 68) };
                      }
                      const factor = step > 0 ? 1.06 : 1 / 1.06;
                      return {
                        ...g,
                        width: Math.round(clampNum(g.width * factor, 4, 64, 40) * 10) / 10,
                        depth: Math.round(clampNum(g.depth * factor, 4, 64, 40) * 10) / 10,
                        armExtend: Math.round(clampNum(g.armExtend * factor, 0, 30, 14) * 10) / 10,
                      };
                    })
                  );
                  return;
                }
                if (draggingId) {
                  e.stopPropagation();
                  const nativeDeltaY =
                    (e as any).deltaY ??
                    (e as any).nativeEvent?.deltaY ??
                    Math.sign((e as any).wheelDeltaY || 0) * -100 ??
                    0;
                  const delta = Math.sign(nativeDeltaY) * -0.1;
                  if (!delta || isNaN(delta)) return;
                  const bulkIds = pendingDragRef.current?.bulkIds ?? [draggingId];
                  const targetSet = new Set(bulkIds);
                  dispatchHistory({
                    type: 'TRANSIENT',
                    next: {
                      ...present,
                      objects: objects.map((o) =>
                        targetSet.has(o.id)
                          ? { ...o, scale: Math.max(0.2, Math.min(5.0, (o.scale || 1) + delta)) }
                          : o
                      ),
                    },
                  });
                }
              }}
            >
              <planeGeometry args={[150, 150]} />
              <meshBasicMaterial visible={false} />
            </mesh>

            {showWall && (
              <mesh position={[0, 16, 0]} receiveShadow rotation={[0, Math.PI / 4, 0]}>
                <cylinderGeometry args={[48.083, 48.083, 34, 4, 1, true]} />
                <meshStandardMaterial color={wallColor} side={THREE.BackSide} roughness={1.0} />
              </mesh>
            )}

            {/* 地上の下・外周ベース（モノトーン濃度調整用） */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.156, 0]}>
              <planeGeometry args={[500, 500]} />
              <meshBasicMaterial color={backdropHex} fog={false} side={THREE.DoubleSide} />
            </mesh>

            {/* 庭園盤面の台座エッジ */}
            <mesh position={[0, baseGroundY * 0.5 - 0.085, 0]} receiveShadow>
              <boxGeometry args={[70.2, 0.14 + baseGroundY, 70.2]} />
              <meshStandardMaterial color="#23252a" roughness={0.92} metalness={0.05} />
            </mesh>

            <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, baseGroundY - 0.01, 0]} material={groundMaterial}>
              <planeGeometry args={[SITE_PLANE_SIZE, SITE_PLANE_SIZE]} />
            </mesh>

            {/* 部分ペイント済み1mタイル（平面＋盛土ボックス） */}
            <PartialGroundTiles
              groundTiles={groundTiles}
              baseElevation={baseGroundY}
              onElevatedTilePointerDown={(gx, gz, e) => {
                if (pendingDragRef.current || pendingGuideDragRef.current || draggingId || draggingGuideId) return;
                if (studioMode === 'showcase' && pickingRouteActorId && e.button === 0) {
                  e.stopPropagation();
                  pointerDownScreenRef.current = { x: e.clientX, y: e.clientY };
                  return;
                }
                if (studioMode !== 'edit' || e.button !== 0) return;
                if (groundPaintMode) {
                  e.stopPropagation();
                  pointerDownScreenRef.current = { x: e.clientX, y: e.clientY };
                  setHoverCell([gx, gz]);
                  if (brushTool === 'enclosure') {
                    selectEnclosedAreaAt(gx, gz, e.shiftKey);
                  } else if (brushTool === 'select') {
                    if (
                      selectedTileKeySet.has(`${gx},${gz}`) &&
                      Boolean(groundTiles[`${gx},${gz}`]) &&
                      startTileMoveDrag(gx, gz, e)
                    ) {
                      return;
                    }
                    startGroundRectSelect(gx, gz, e, 'select');
                  } else if (brushTool === 'erase') {
                    startGroundRectSelect(gx, gz, e, 'erase');
                  } else {
                    gestureSnapshotRef.current = present;
                    isPaintingGroundRef.current = true;
                    const nextTiles = applyGroundBrushAt(gx, gz, brushSize, brushTool, brushConfig, groundTiles);
                    if (nextTiles !== groundTiles) {
                      dispatchHistory({ type: 'TRANSIENT', next: { ...present, groundTiles: nextTiles } });
                    }
                  }
                } else if (placingType || placingGuideKind) {
                  e.stopPropagation();
                  pointerDownScreenRef.current = { x: e.clientX, y: e.clientY };
                }
              }}
              onElevatedTilePointerMove={(gx, gz, e) => {
                if (pendingDragRef.current || pendingGuideDragRef.current || draggingId || draggingGuideId) return;
                if (studioMode !== 'edit') return;
                if (groundPaintMode) {
                  e.stopPropagation();
                  if (tileDragRef.current) {
                    updateTileMoveDrag(e);
                    return;
                  }
                  setHoverCell([gx, gz]);
                  if (brushTool === 'paint' && isPaintingGroundRef.current) {
                    const nextTiles = applyGroundBrushAt(gx, gz, brushSize, brushTool, brushConfig, groundTiles);
                    if (nextTiles !== groundTiles) {
                      dispatchHistory({ type: 'TRANSIENT', next: { ...present, groundTiles: nextTiles } });
                    }
                  }
                } else if (placingGuideKind) {
                  e.stopPropagation();
                  const nx = snapToGrid ? Math.round(e.point.x * 2) / 2 : e.point.x;
                  const nz = snapToGrid ? Math.round(e.point.z * 2) / 2 : e.point.z;
                  setHoverGuidePoint([Math.max(-34, Math.min(34, nx)), Math.max(-34, Math.min(34, nz))]);
                } else if (placingType) {
                  e.stopPropagation();
                  const nx = snapToGrid ? Math.round(e.point.x * 2) / 2 : e.point.x;
                  const nz = snapToGrid ? Math.round(e.point.z * 2) / 2 : e.point.z;
                  const hx = Math.max(-SITE_HALF_BOUND, Math.min(SITE_HALF_BOUND, nx));
                  const hz = Math.max(-SITE_HALF_BOUND, Math.min(SITE_HALF_BOUND, nz));
                  const hy = autoHeightSnap
                    ? AUTO_CLIMB_TYPES.has(placingType)
                      ? detectHeightRef.current(hx, hz, EMPTY_ID_SET, ROOF_CLIMB_TYPES.has(placingType))
                      : getGroundSurfaceY(hx, hz, groundConfig, groundTiles)
                    : 0;
                  setHoverPoint([hx, hy, hz]);
                }
              }}
              onElevatedTilePointerUp={(gx, gz, e) => {
                if (pendingDragRef.current || pendingGuideDragRef.current || draggingId || draggingGuideId) return;
                if (studioMode === 'showcase' && pickingRouteActorId && e.button === 0 && pointerDownScreenRef.current) {
                  const dx = e.clientX - pointerDownScreenRef.current.x;
                  const dy = e.clientY - pointerDownScreenRef.current.y;
                  if (Math.hypot(dx, dy) < 6) {
                    e.stopPropagation();
                    addActorWaypoint(pickingRouteActorId, e.point.x, e.point.z);
                  }
                  pointerDownScreenRef.current = null;
                  return;
                }
                if (studioMode !== 'edit') return;
                if (tileDragRef.current) {
                  e.stopPropagation();
                  finishTileMoveDrag();
                  pointerDownScreenRef.current = null;
                  return;
                }
                if (isSelectingTilesRef.current) {
                  e.stopPropagation();
                  isSelectingTilesRef.current = false;
                  pointerDownScreenRef.current = null;
                  return;
                }
                if (isPaintingGroundRef.current) {
                  e.stopPropagation();
                  finishDragGesture(e.shiftKey);
                  pointerDownScreenRef.current = null;
                  return;
                }
                if (placingGuideKind && e.button === 0 && pointerDownScreenRef.current) {
                  const dx = e.clientX - pointerDownScreenRef.current.x;
                  const dy = e.clientY - pointerDownScreenRef.current.y;
                  if (Math.hypot(dx, dy) < 6) {
                    e.stopPropagation();
                    addGuideAt(placingGuideKind, e.point.x, e.point.z);
                    if (!continuousMode && !e.shiftKey) {
                      setPlacingGuideKind(null);
                      setHoverGuidePoint(null);
                    }
                  }
                  pointerDownScreenRef.current = null;
                } else if (placingType && e.button === 0 && pointerDownScreenRef.current) {
                  const dx = e.clientX - pointerDownScreenRef.current.x;
                  const dy = e.clientY - pointerDownScreenRef.current.y;
                  if (Math.hypot(dx, dy) < 6) {
                    e.stopPropagation();
                    placeObjectAt(placingType, e.point.x, e.point.z);
                    if (!continuousMode && !e.shiftKey) {
                      setPlacingType(null);
                      setHoverPoint(null);
                    }
                  }
                  pointerDownScreenRef.current = null;
                }
              }}
            />

            {/* 選択中の地面タイル・盛土ハイライト */}
            {studioMode === 'edit' && selectedTileKeys.length > 0 && (
              <SelectedGroundTilesOverlay
                selectedTileKeys={selectedTileKeys}
                groundTiles={groundTiles}
                baseElevation={baseGroundY}
              />
            )}

            {/* 地面四角範囲ドラッグ選択プレビュー */}
            {studioMode === 'edit' && groundRectBox && (
              <GroundRectSelectOverlay rect={groundRectBox} baseElevation={baseGroundY} />
            )}

            {showGrid && (
              <gridHelper
                args={[SITE_GRID_SIZE, SITE_GRID_SIZE, viewMode === 'top' ? '#242920' : '#2d3328', viewMode === 'top' ? '#363d30' : '#404839']}
                position={[0, baseGroundY + 0.01, 0]}
                onUpdate={(self) => {
                  const mat = self.material as THREE.LineBasicMaterial;
                  mat.transparent = true;
                  mat.opacity = groundPaintMode ? 0.48 : 0.28;
                }}
              />
            )}

            {/* ユーザー追加・移動可能な配置サポート用ガイドライン（設計モード時のみ） */}
            {studioMode === 'edit' && (
              <GuideLinesOverlay3D
                guideLines={guideLines}
                showGuides={showGuides}
                selectedGuideId={selectedGuideId}
                draggingGuideId={draggingGuideId}
                interactive={guideEditActive && !placingGuideKind}
                onPointerDownGuide={(e, guide) => {
                  if (!guideEditActive || placingGuideKind || e.button !== 0 || guide.locked) return;
                  e.stopPropagation();
                  pointerDownScreenRef.current = null;
                  setSelectedGuideId(guide.id);
                  setHoldingGuide(true);
                  pendingGuideDragRef.current = {
                    id: guide.id,
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    activated: false,
                    startGroundX: null,
                    startGroundZ: null,
                    origX: guide.x,
                    origZ: guide.z,
                  };
                }}
              />
            )}

            {/* ガイドクリック配置プレビュー */}
            {studioMode === 'edit' && placingGuideKind && hoverGuidePoint && (
              <GuidePlacementGhost3D
                kind={placingGuideKind}
                point={hoverGuidePoint}
                color={defaultGuideColor}
              />
            )}

            {/* 地面ペイント用ブラシプレビュー */}
            {groundPaintMode && hoverCell && !isDraggingTiles && !groundRectBox && (
              <GroundBrushGhost
                cell={hoverCell}
                brushSize={brushSize}
                brushTool={brushTool}
                brushConfig={brushConfig}
                surfaceY={getGroundSurfaceY(hoverCell[0] + 0.5, hoverCell[1] + 0.5, groundConfig, groundTiles)}
              />
            )}

            {/* 配置ブラシのゴーストプレビュー */}
            {placingType && hoverPoint && (
              <PlacementGhost
                type={placingType}
                position={hoverPoint}
                rotationY={(placingRotDeg * Math.PI) / 180}
              />
            )}

            <group
              ref={sceneObjectsGroupRef}
              onPointerMove={(e) => {
                if (studioMode !== 'edit' || !placingType || !ROOF_CLIMB_TYPES.has(placingType)) return;
                let cur: THREE.Object3D | null = e.object;
                let hitType: ObjType | undefined;
                while (cur && cur !== sceneObjectsGroupRef.current) {
                  if (cur.userData && typeof cur.userData.gardenType === 'string') {
                    hitType = cur.userData.gardenType as ObjType;
                    break;
                  }
                  cur = cur.parent;
                }
                if (!hitType || !SUPPORT_SURFACE_TYPES.has(hitType)) return;
                e.stopPropagation();
                const nx = snapToGrid ? Math.round(e.point.x * 2) / 2 : e.point.x;
                const nz = snapToGrid ? Math.round(e.point.z * 2) / 2 : e.point.z;
                const hx = Math.max(-SITE_HALF_BOUND, Math.min(SITE_HALF_BOUND, nx));
                const hz = Math.max(-SITE_HALF_BOUND, Math.min(SITE_HALF_BOUND, nz));
                const hy = autoHeightSnap
                  ? detectHeightRef.current(hx, hz, EMPTY_ID_SET, true)
                  : 0;
                setHoverPoint([hx, hy, hz]);
              }}
              onPointerDown={(e) => {
                if (studioMode === 'showcase' && pickingRouteActorId && e.button === 0) {
                  pointerDownScreenRef.current = { x: e.clientX, y: e.clientY };
                  return;
                }
                if (studioMode === 'edit' && placingType && ROOF_CLIMB_TYPES.has(placingType) && e.button === 0) {
                  let cur: THREE.Object3D | null = e.object;
                  let hitType: ObjType | undefined;
                  while (cur && cur !== sceneObjectsGroupRef.current) {
                    if (cur.userData && typeof cur.userData.gardenType === 'string') {
                      hitType = cur.userData.gardenType as ObjType;
                      break;
                    }
                    cur = cur.parent;
                  }
                  if (hitType && SUPPORT_SURFACE_TYPES.has(hitType)) {
                    e.stopPropagation();
                    pointerDownScreenRef.current = { x: e.clientX, y: e.clientY };
                  }
                }
              }}
              onPointerUp={(e) => {
                if (studioMode === 'showcase' && pickingRouteActorId && e.button === 0 && pointerDownScreenRef.current) {
                  const dx = e.clientX - pointerDownScreenRef.current.x;
                  const dy = e.clientY - pointerDownScreenRef.current.y;
                  if (Math.hypot(dx, dy) < 6) {
                    e.stopPropagation();
                    addActorWaypoint(pickingRouteActorId, e.point.x, e.point.z);
                  }
                  pointerDownScreenRef.current = null;
                  return;
                }
                if (
                  studioMode === 'edit' &&
                  placingType &&
                  ROOF_CLIMB_TYPES.has(placingType) &&
                  e.button === 0 &&
                  pointerDownScreenRef.current
                ) {
                  let cur: THREE.Object3D | null = e.object;
                  let hitType: ObjType | undefined;
                  while (cur && cur !== sceneObjectsGroupRef.current) {
                    if (cur.userData && typeof cur.userData.gardenType === 'string') {
                      hitType = cur.userData.gardenType as ObjType;
                      break;
                    }
                    cur = cur.parent;
                  }
                  if (hitType && SUPPORT_SURFACE_TYPES.has(hitType)) {
                    const dx = e.clientX - pointerDownScreenRef.current.x;
                    const dy = e.clientY - pointerDownScreenRef.current.y;
                    if (Math.hypot(dx, dy) < 6) {
                      e.stopPropagation();
                      placeObjectAt(placingType, e.point.x, e.point.z);
                      if (!continuousMode && !e.shiftKey) {
                        setPlacingType(null);
                        setHoverPoint(null);
                      }
                    }
                    pointerDownScreenRef.current = null;
                  }
                }
              }}
            >
              {objects.map((obj) => {
                const isActor = ACTOR_TYPES.has(obj.type);
                const isSelectedRaw = selectedIdSet.has(obj.id);
                const isSelected = studioMode === 'edit' && isSelectedRaw;
                const isDragging =
                  studioMode === 'edit' &&
                  (obj.id === draggingId || (Boolean(draggingId) && isSelectedRaw && !obj.locked));
                const interactive =
                  studioMode === 'edit' &&
                  placingType === null &&
                  !groundPaintMode &&
                  !boxSelectMode &&
                  !guideEditActive &&
                  !placingGuideKind &&
                  !obj.locked;
                const handlePointerDown = (e: any) => {
                  if (!interactive || e.button !== 0) return;
                  e.stopPropagation();
                  pointerDownScreenRef.current = null;

                  if (e.shiftKey) {
                    setSelectedIds((prev) =>
                      prev.includes(obj.id) ? prev.filter((id) => id !== obj.id) : [...prev, obj.id]
                    );
                    return;
                  }

                  const alreadySelected = selectedIdSet.has(obj.id);
                  const activeSelectionIds = alreadySelected ? selectedIds : [obj.id];
                  if (!alreadySelected) {
                    setSelectedIds([obj.id]);
                  }

                  const activeSet = new Set(activeSelectionIds);
                  const movableObjs = objects.filter((o) => activeSet.has(o.id) && !o.locked);
                  const origins = new Map<string, [number, number, number]>();
                  for (const m of movableObjs) {
                    origins.set(m.id, [m.position[0], m.position[1], m.position[2]]);
                  }
                  if (movableObjs.length === 0) return;

                  setHoldingObject(true);
                  pendingDragRef.current = {
                    anchorId: obj.id,
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    activated: false,
                    narrowOnClick: alreadySelected && selectedIds.length > 1,
                    startGroundX: null,
                    startGroundZ: null,
                    bulkIds: movableObjs.map((m) => m.id),
                    origins,
                  };
                };

                const safeScale = obj.scale || 1.0;
                const heightScale = obj.heightScale ?? 1.0;
                const finalScale: [number, number, number] = [safeScale, safeScale * heightScale, safeScale];

                const props = {
                  position: isActor ? ([0, 0, 0] as [number, number, number]) : obj.position,
                  rotation: isActor ? ([0, 0, 0] as [number, number, number]) : obj.rotation,
                  scale: finalScale,
                  isDragging,
                  isSelected,
                  interactive,
                  onPointerDown: handlePointerDown,
                };

                let rendered: React.ReactNode = null;
                switch (obj.type) {
                  case 'tree': rendered = <Tree {...props} />; break;
                  case 'coneTree': rendered = <ConeTree {...props} />; break;
                  case 'hill': rendered = <Hill {...props} />; break;
                  case 'stone': rendered = <Stone {...props} />; break;
                  case 'faceStone': rendered = <FaceStone {...props} />; break;
                  case 'pond': rendered = <Pond {...props} />; break;
                  case 'river': rendered = <River {...props} />; break;
                  case 'lantern': rendered = <Lantern {...props} timeOfDay={timeOfDay} />; break;
                  case 'bridge': rendered = <Bridge {...props} />; break;
                  case 'karesansui': rendered = <Karesansui {...props} />; break;
                  case 'azumaya': rendered = <Azumaya {...props} />; break;
                  case 'shishiodoshi': rendered = <Shishiodoshi {...props} />; break;
                  case 'bambooFence': rendered = <BambooFence {...props} />; break;
                  case 'bambooGrove': rendered = <BambooGrove {...props} />; break;
                  case 'ishidatami': rendered = <Ishidatami {...props} />; break;
                  case 'namakoWall':
                    rendered = (
                      <NamakoWall
                        {...props}
                        wallLength={getNamakoLength(obj)}
                        cornerInfo={namakoCornerMap[obj.id]}
                      />
                    );
                    break;
                  case 'bukeYashiki':
                    rendered = (
                      <BukeYashiki
                        {...props}
                        yashikiLength={getBukeYashikiLength(obj)}
                        cornerInfo={bukeYashikiCornerMap[obj.id]}
                        timeOfDay={timeOfDay}
                      />
                    );
                    break;
                  case 'hinomiYagura': rendered = <HinomiYagura {...props} timeOfDay={timeOfDay} />; break;
                  case 'samuraiHat': rendered = <SamuraiHat {...props} />; break;
                  case 'samuraiChonmage': rendered = <SamuraiChonmage {...props} />; break;
                  case 'daimyo': rendered = <Daimyo {...props} />; break;
                  case 'princess': rendered = <Princess {...props} />; break;
                  case 'ninja': rendered = <Ninja {...props} />; break;
                  case 'horse': rendered = <Horse {...props} />; break;
                  case 'doshin': rendered = <Doshin {...props} />; break;
                  case 'okappiki': rendered = <Okappiki {...props} timeOfDay={timeOfDay} />; break;
                  case 'kidoban': rendered = <Kidoban {...props} timeOfDay={timeOfDay} />; break;
                  case 'yomawari': rendered = <Yomawari {...props} timeOfDay={timeOfDay} />; break;
                  case 'ronin': rendered = <Ronin {...props} />; break;
                  case 'machiisha': rendered = <Machiisha {...props} />; break;
                  case 'gyoshonin': rendered = <Gyoshonin {...props} />; break;
                  case 'hikyaku': rendered = <Hikyaku {...props} />; break;
                  case 'hayakago': rendered = <Hayakago {...props} />; break;
                  case 'shokunin': rendered = <Shokunin {...props} />; break;
                  case 'akutokuShonin': rendered = <AkutokuShonin {...props} />; break;
                  case 'akudaikan': rendered = <Akudaikan {...props} />; break;
                  case 'kago': rendered = <Kago {...props} />; break;
                  case 'hashigo': rendered = <Hashigo {...props} />; break;
                  case 'hansho': rendered = <Hansho {...props} />; break;
                  case 'kidoGate': rendered = <KidoGate {...props} timeOfDay={timeOfDay} />; break;
                  case 'banya': rendered = <Banya {...props} timeOfDay={timeOfDay} />; break;
                  case 'nagaya': rendered = <Nagaya {...props} timeOfDay={timeOfDay} />; break;
                  case 'idobata': rendered = <Idobata {...props} />; break;
                  case 'suiro':
                    rendered = (
                      <Suiro
                        {...props}
                        suiroLength={getSuiroLength(obj)}
                        junctionInfo={suiroNetworkMap[obj.id]}
                      />
                    );
                    break;
                  case 'yanagi': rendered = <Yanagi {...props} />; break;
                  case 'yakatabune': rendered = <Yakatabune {...props} timeOfDay={timeOfDay} />; break;
                  case 'watashibune': rendered = <Watashibune {...props} />; break;
                  case 'chokibune': rendered = <Chokibune {...props} />; break;
                  case 'shoka': rendered = <Shoka {...props} timeOfDay={timeOfDay} />; break;
                  case 'daihachiguruma': rendered = <Daihachiguruma {...props} />; break;
                  case 'ojizo': rendered = <Ojizo {...props} />; break;
                  case 'goyoChochin': rendered = <GoyoChochin {...props} timeOfDay={timeOfDay} />; break;
                  case 'sobaYatai': rendered = <SobaYatai {...props} timeOfDay={timeOfDay} />; break;
                  case 'katsugiYatai': rendered = <KatsugiYatai {...props} timeOfDay={timeOfDay} />; break;
                  case 'furin': rendered = <Furin {...props} />; break;
                  case 'izakaya': rendered = <Izakaya {...props} timeOfDay={timeOfDay} />; break;
                  case 'komedawara': rendered = <Komedawara {...props} />; break;
                  case 'sendo': rendered = <Sendo {...props} />; break;
                  case 'rojinMale': rendered = <RojinMale {...props} />; break;
                  case 'rojinFemale': rendered = <RojinFemale {...props} />; break;
                  case 'mizuchayaGirl': rendered = <MizuchayaGirl {...props} />; break;
                  case 'geisha': rendered = <Geisha {...props} />; break;
                  case 'oiran': rendered = <Oiran {...props} />; break;
                  case 'ojochu': rendered = <Ojochu {...props} />; break;
                  case 'onnakamiyui': rendered = <Onnakamiyui {...props} />; break;
                  case 'ojosama': rendered = <Ojosama {...props} />; break;
                  case 'tenshukaku': rendered = <Tenshukaku {...props} timeOfDay={timeOfDay} />; break;
                  case 'tonosama': rendered = <Tonosama {...props} />; break;
                  case 'nagakamishimo': rendered = <Nagakamishimo {...props} />; break;
                  case 'roju': rendered = <Roju {...props} />; break;
                  case 'bugyosho': rendered = <Bugyosho {...props} timeOfDay={timeOfDay} />; break;
                  case 'obugyosama': rendered = <Obugyosama {...props} />; break;
                  case 'kunoichi': rendered = <Kunoichi {...props} />; break;
                  case 'tera': rendered = <Tera {...props} timeOfDay={timeOfDay} />; break;
                  case 'boseki': rendered = <Boseki {...props} />; break;
                  case 'haka': rendered = <Haka {...props} timeOfDay={timeOfDay} />; break;
                  case 'tanbo': rendered = <Tanbo {...props} />; break;
                  case 'hatago': rendered = <Hatago {...props} timeOfDay={timeOfDay} />; break;
                  case 'mago': rendered = <Mago {...props} />; break;
                  case 'komatsunagi': rendered = <Komatsunagi {...props} />; break;
                  case 'umatsunagiIshi': rendered = <UmatsunagiIshi {...props} />; break;
                  case 'sanmon': rendered = <Sanmon {...props} timeOfDay={timeOfDay} />; break;
                  case 'shoro': rendered = <Shoro {...props} animRefCallback={getShoroAnimCallback(obj.id)} />; break;
                  case 'bousan': rendered = <Bousan {...props} />; break;
                  case 'kashi': rendered = <Kashi {...props} timeOfDay={timeOfDay} />; break;
                  case 'watashiba': rendered = <Watashiba {...props} timeOfDay={timeOfDay} />; break;
                  case 'funayado': rendered = <Funayado {...props} timeOfDay={timeOfDay} />; break;
                  default: rendered = null;
                }

                if (!rendered) return null;
                if (isActor) {
                  return (
                    <group
                      key={obj.id}
                      ref={(el) => {
                        if (el) actorGroupRefs.current.set(obj.id, el);
                        else actorGroupRefs.current.delete(obj.id);
                      }}
                      position={obj.position}
                      rotation={obj.rotation}
                      userData={{ gardenId: obj.id, gardenType: obj.type }}
                      onPointerDown={(e) => {
                        if (studioMode === 'showcase' && !pickingRouteActorId && !showcaseHideHud && e.button === 0) {
                          e.stopPropagation();
                          setShowcaseActorId(obj.id);
                          setDroneConfig((prev) => ({ ...prev, followActorId: obj.id }));
                        }
                      }}
                    >
                      <group
                        ref={(el) => {
                          if (el) actorBodyRefs.current.set(obj.id, el);
                          else actorBodyRefs.current.delete(obj.id);
                        }}
                      >
                        {rendered}
                      </group>
                      {studioMode === 'showcase' && !showcaseHideHud && selectedActor?.id === obj.id && (
                        <ActorHeadMarker
                          headTopY={(ACTOR_HEAD_TOP_Y[obj.type] ?? 1.95) * safeScale * heightScale + 0.24}
                        />
                      )}
                    </group>
                  );
                }
                return (
                  <group key={obj.id} userData={{ gardenId: obj.id, gardenType: obj.type }}>
                    {rendered}
                  </group>
                );
              })}
            </group>

            {snapCornerPoint && (
              <group position={[snapCornerPoint[0], getGroundSurfaceY(snapCornerPoint[0], snapCornerPoint[1], groundConfig, groundTiles) + 0.04, snapCornerPoint[1]]}>
                <mesh rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.38, 0.54, 4]} />
                  <meshBasicMaterial color="#f59e0b" transparent opacity={0.95} side={THREE.DoubleSide} />
                </mesh>
                <mesh position={[0, 1.3, 0]}>
                  <cylinderGeometry args={[0.03, 0.03, 2.6, 8]} />
                  <meshBasicMaterial color="#f59e0b" transparent opacity={0.75} />
                </mesh>
              </group>
            )}

            <ContactShadows position={[0, baseGroundY, 0]} resolution={256} opacity={0.45} scale={SITE_PLANE_SIZE} blur={2} far={10} color="#1a2e05" />
          </Canvas>

          {/* 範囲選択のマーキー矩形オーバーレイ */}
          {marqueeBox && (
            <div
              className="pointer-events-none absolute z-15 border border-[#f59e0b] bg-[#f59e0b]/12"
              style={{
                left: Math.min(marqueeBox.startX, marqueeBox.curX),
                top: Math.min(marqueeBox.startY, marqueeBox.curY),
                width: Math.abs(marqueeBox.curX - marqueeBox.startX),
                height: Math.abs(marqueeBox.curY - marqueeBox.startY),
              }}
            />
          )}

          {/* ビューポート左上: 編集HUD / 鑑賞HUD / 全画面シネマミニバー + 開始視点制御 */}
          {studioMode === 'edit' ? (
            <div className="absolute top-3 left-3 z-10 pointer-events-none">
              <div className="bg-[#121418]/92 border border-[#2c3038] rounded-[2px] h-7 shadow-md flex items-center whitespace-nowrap">
                <div className="px-2 min-w-[204px] flex items-center gap-1.5 text-[11px]">
                  <span className="text-[#9ca3af] font-medium">{t.hud.view}</span>
                  <span className="text-[#f3f4f6] font-semibold">{viewLabels[viewMode]}</span>
                  <span className="text-[#3f4450]">|</span>
                  <span className="text-[#9ca3af] font-medium">{t.hud.mode}</span>
                  <span className={placingType || groundPaintMode || boxSelectMode ? 'text-[#f59e0b] font-semibold' : 'text-[#e5e7eb] font-medium'}>
                    {groundPaintMode
                      ? groundRectBox
                        ? (() => {
                            const rw = groundRectBox.maxGx - groundRectBox.minGx + 1;
                            const rd = groundRectBox.maxGz - groundRectBox.minGz + 1;
                            return groundRectBox.mode === 'erase'
                              ? t.hud.groundRectErase(rw, rd, rw * rd)
                              : t.hud.groundRectDrag(rw, rd, rw * rd);
                          })()
                        : brushTool === 'erase'
                          ? t.hud.groundEraser
                          : brushTool === 'enclosure'
                            ? t.hud.groundEnclosure(selectedTileKeys.length)
                            : brushTool === 'select'
                              ? t.hud.groundSelect(selectedTileKeys.length)
                              : t.hud.groundPaint(groundTextureLabels[brushConfig.texture], brushSize)
                      : boxSelectMode
                        ? t.hud.boxSelect
                        : placingType
                          ? t.hud.placeMode(itemNames[placingType])
                          : selectedIds.length > 1
                            ? t.hud.multiSelectMode(selectedIds.length)
                            : t.hud.selectMoveMode}
                  </span>
                  {groundPaintMode && hoverCell && (
                    <>
                      <span className="text-[#3f4450]">|</span>
                      <span className="font-mono tabular-nums text-[#cfd4dc]">
                        {t.hud.cellCoord(hoverCell[0], hoverCell[1])}
                      </span>
                    </>
                  )}
                  {hoverPoint && placingType && (
                    <>
                      <span className="text-[#3f4450]">|</span>
                      <span className="font-mono tabular-nums text-[#cfd4dc]">
                        X {hoverPoint[0].toFixed(1)}{hoverPoint[1] > 0.01 ? ` · Y ${hoverPoint[1].toFixed(2)}` : ''} / Z {hoverPoint[2].toFixed(1)}
                      </span>
                    </>
                  )}
                </div>

                <div className="w-px self-stretch bg-[#2c3038] shrink-0" />

                {/* 開始視点の維持・登録モジュール */}
                {startViewControlModule}
              </div>
            </div>
          ) : showcaseHideHud ? (
            <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5 bg-[#111317]/92 border border-[#2c3038] rounded-[2px] p-1 shadow-lg">
              <button
                onClick={() => switchStudioMode('edit')}
                className={moduleBtn(false)}
                title={t.hud.backToEditTitle}
              >
                <MousePointer2 size={12} /> {t.hud.backToEdit}
              </button>
              <button
                onClick={() => setMotionPlaying((p) => !p)}
                className={moduleBtn(motionPlaying)}
                title={t.hud.playPauseActorTitle}
              >
                {motionPlaying ? <Pause size={12} /> : <Play size={12} />}
                {motionPlaying ? t.hud.pause : t.hud.play}
              </button>
              <button
                onClick={() => setBgmEnabled((b) => !b)}
                className={moduleBtn(bgmEnabled)}
                title={bgmEnabled ? t.hud.bgmStopTitle : t.hud.bgmPlayTitle}
              >
                {bgmEnabled ? <Volume2 size={12} /> : <VolumeX size={12} />}
                BGM
              </button>
              <button
                onClick={() => setShowcaseHideHud(false)}
                className={moduleBtn(false)}
                title={t.hud.showPanelsTitle}
              >
                <Minimize2 size={12} /> {t.hud.showPanels}
              </button>
            </div>
          ) : (
            <div className="absolute top-3 left-3 z-10 pointer-events-none">
              <div className="bg-[#121418]/92 border border-[#2c3038] rounded-[2px] h-7 shadow-md flex items-center whitespace-nowrap">
                <div className="px-2 min-w-[204px] flex items-center gap-1.5 text-[11px]">
                  <span className="text-[#9ca3af] font-medium">{t.hud.cameraLabel}</span>
                  <span className="text-[#f3f4f6] font-semibold">{showcaseCameraLabels[showcaseCameraMode]}</span>
                  <span className="text-[#3f4450]">|</span>
                  <span className="text-[#9ca3af] font-medium">{t.hud.activeLabel}</span>
                  <span className="font-mono tabular-nums text-[#cfd4dc]">
                    {t.hud.actorRatio(
                      actorObjects.filter((a) => a.motion && a.motion.kind !== 'none').length,
                      actorObjects.length
                    )}
                  </span>
                  {pickingRouteActorId && (
                    <>
                      <span className="text-[#3f4450]">|</span>
                      <span className="text-[#f59e0b] font-semibold">{t.hud.pickingRouteBanner}</span>
                    </>
                  )}
                </div>

                {showcaseCameraMode === 'fixed' && (
                  <>
                    <div className="w-px self-stretch bg-[#2c3038] shrink-0" />
                    {startViewControlModule}
                  </>
                )}
              </div>
            </div>
          )}

          {dataMessage && (
            <div className="absolute top-3 right-3 z-20 pointer-events-none">
              <div
                className={`px-3 py-1.5 rounded-[2px] border text-[11px] font-medium shadow-md ${
                  dataMessage.type === 'error'
                    ? 'bg-[#261515]/95 border-[#633232] text-[#fca5a5]'
                    : 'bg-[#15171c]/95 border-[#383d47] text-[#e5e7eb]'
                }`}
              >
                {dataMessage.text}
              </div>
            </div>
          )}

          {exportFolderMenuOpen && exportFolderMenuPos && exportDirHandle && (
            <div
              ref={exportFolderMenuRef}
              data-no-marquee="true"
              onPointerDown={(e) => e.stopPropagation()}
              style={{ top: exportFolderMenuPos.top, left: exportFolderMenuPos.left }}
              className="fixed z-50 w-[240px] bg-[#14161b]/95 border border-[#323744] rounded-[2px] shadow-2xl p-1.5 space-y-1"
            >
              <div className="px-2 py-1 border-b border-[#252831]">
                <div className="text-[9px] font-bold tracking-wider text-[#7c8390] uppercase">
                  {t.header.exportFolderCurrent}
                </div>
                <div className="text-[11px] font-semibold text-[#f3f4f6] truncate mt-0.5 flex items-center gap-1.5">
                  <FolderCheck size={11} className="text-[#f59e0b] shrink-0" />
                  <span className="truncate">{exportDirHandle.name}</span>
                </div>
              </div>
              <button
                onClick={() => void selectExportFolder()}
                className="w-full text-left px-2 py-1.5 rounded-[2px] text-[11px] font-medium text-[#d1d5db] hover:bg-[#232730] hover:text-[#ffffff] transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Folder size={11} className="text-[#9ca3af] shrink-0" />
                <span>{t.header.exportFolderChange}</span>
              </button>
              <button
                onClick={() => void clearPinnedExportFolder()}
                className="w-full text-left px-2 py-1.5 rounded-[2px] text-[11px] font-medium text-[#fca5a5] hover:bg-[#2a1719] transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <X size={11} className="shrink-0" />
                <span>{t.header.exportFolderClear}</span>
              </button>
            </div>
          )}

          {/* 登録済み視点一覧カスタムプルダウン（個別名前変更・並べ替え・削除確認付き） */}
          {viewDropdownOpen && viewDropdownPos && (
            <div
              ref={viewDropdownMenuRef}
              data-no-marquee="true"
              onPointerDown={(e) => e.stopPropagation()}
              style={{ top: viewDropdownPos.top, left: viewDropdownPos.left }}
              className="fixed z-50 w-[280px] max-h-[264px] overflow-y-auto bg-[#14161b]/95 border border-[#323744] rounded-[2px] shadow-2xl p-1 space-y-0.5"
            >
              {cameraBookmarks.length === 0 ? (
                <div className="px-2 py-2 text-[10px] text-[#8e95a2] text-center">
                  {t.hud.noSavedViewsOption}
                </div>
              ) : (
                cameraBookmarks.map((bm, idx) => {
                  const isActive = activeBookmark?.id === bm.id;
                  const isPendingDelete = pendingDeleteBookmarkId === bm.id;
                  const isRenamingRow = renamingBookmarkId === bm.id;

                  if (isPendingDelete) {
                    return (
                      <div
                        key={bm.id}
                        className="px-2 py-1.5 rounded-[2px] bg-[#241616] border border-[#633232] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[10px] font-semibold text-[#fca5a5]">
                            {t.hud.confirmDeleteViewPrompt}
                          </div>
                          <div className="text-[10px] text-[#d1d5db] truncate">
                            #{idx + 1} {bm.name}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => deleteBookmarkById(bm.id)}
                            className="px-2 h-5 text-[10px] font-semibold rounded-[2px] border border-[#7a3434] bg-[#421e1e] hover:bg-[#572626] text-[#fecaca] cursor-pointer"
                          >
                            {t.hud.confirmDeleteViewYes}
                          </button>
                          <button
                            onClick={() => setPendingDeleteBookmarkId(null)}
                            className="px-1.5 h-5 text-[10px] font-medium rounded-[2px] border border-[#3a3f4a] bg-[#1c1f26] hover:bg-[#272b34] text-[#cfd4dc] cursor-pointer"
                          >
                            {t.hud.confirmDeleteViewNo}
                          </button>
                        </div>
                      </div>
                    );
                  }

                  if (isRenamingRow) {
                    return (
                      <div
                        key={bm.id}
                        className="px-1.5 py-1 rounded-[2px] bg-[#1b1e25] border border-[#d97706] flex items-center gap-1"
                      >
                        <span className="text-[10px] font-mono text-[#8e95a2] shrink-0">
                          #{idx + 1}
                        </span>
                        <input
                          type="text"
                          value={renameBookmarkDraft}
                          autoFocus
                          maxLength={24}
                          onChange={(e) => setRenameBookmarkDraft(e.target.value)}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitRenameBookmark();
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              setRenamingBookmarkId(null);
                            }
                          }}
                          onBlur={commitRenameBookmark}
                          className="flex-1 min-w-0 h-5 px-1.5 bg-[#0d0e11] border border-[#383d47] rounded-[2px] text-[10px] text-[#f3f4f6] outline-none"
                        />
                        <button
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={commitRenameBookmark}
                          className="w-5 h-5 flex items-center justify-center rounded-[2px] border border-[#525866] bg-[#2a2e37] hover:bg-[#343944] text-[#f59e0b] cursor-pointer shrink-0"
                          title={t.hud.confirmRenameTitle}
                        >
                          <Check size={10} />
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={bm.id}
                      className={`group flex items-center gap-1 px-1.5 py-1 rounded-[2px] border transition-colors ${
                        isActive
                          ? 'bg-[#232730] border-[#4b5260] border-l-2 border-l-[#d97706]'
                          : 'bg-[#17191f] hover:bg-[#1e2129] border-transparent'
                      }`}
                    >
                      <button
                        onClick={() => {
                          selectCameraBookmark(bm.id);
                          setViewDropdownOpen(false);
                          setPendingDeleteBookmarkId(null);
                        }}
                        className="flex-1 min-w-0 flex items-center gap-1.5 text-left cursor-pointer py-0.5"
                      >
                        <span
                          className={`text-[10px] font-mono tabular-nums shrink-0 ${
                            isActive ? 'text-[#f59e0b]' : 'text-[#7c8391]'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <span
                          className={`text-[11px] truncate ${
                            isActive ? 'text-[#f3f4f6] font-semibold' : 'text-[#d1d5db]'
                          }`}
                        >
                          {bm.name}
                        </span>
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          onClick={() => moveCameraBookmark(bm.id, -1)}
                          disabled={idx === 0}
                          className="w-5 h-5 flex items-center justify-center rounded-[2px] bg-[#13151a] hover:bg-[#262a34] border border-[#2a2e38] text-[#8e95a2] hover:text-[#e5e7eb] disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                          title={t.hud.moveViewUpTitle}
                        >
                          <ArrowUp size={10} />
                        </button>
                        <button
                          onClick={() => moveCameraBookmark(bm.id, 1)}
                          disabled={idx === cameraBookmarks.length - 1}
                          className="w-5 h-5 flex items-center justify-center rounded-[2px] bg-[#13151a] hover:bg-[#262a34] border border-[#2a2e38] text-[#8e95a2] hover:text-[#e5e7eb] disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                          title={t.hud.moveViewDownTitle}
                        >
                          <ArrowDown size={10} />
                        </button>
                        <button
                          onClick={() => {
                            setPendingDeleteBookmarkId(null);
                            setRenameBookmarkDraft(bm.name);
                            setRenamingBookmarkId(bm.id);
                          }}
                          className="w-5 h-5 flex items-center justify-center rounded-[2px] bg-[#13151a] hover:bg-[#262a34] border border-[#2a2e38] text-[#8e95a2] hover:text-[#f3f4f6] cursor-pointer"
                          title={t.hud.renameViewTitle}
                        >
                          <Pencil size={10} />
                        </button>
                        <button
                          onClick={() => {
                            setRenamingBookmarkId(null);
                            setPendingDeleteBookmarkId(bm.id);
                          }}
                          className="w-5 h-5 flex items-center justify-center rounded-[2px] bg-[#211618] hover:bg-[#382124] border border-[#4a2b2e] text-[#cfa0a0] hover:text-[#fca5a5] cursor-pointer"
                          title={t.hud.deleteViewTitle}
                        >
                          <X size={10} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ドラッグ可能なフローティング配置パレット別窓（設計モード時のみ） */}
          {studioMode === 'edit' && paletteWindowOpen && (() => {
            const vpW = viewportSize.width;
            const vpH = viewportSize.height;
            const paletteWidth =
              paletteLayout === 'horizontal'
                ? Math.min(980, Math.max(360, vpW - 24))
                : 288;
            const maxLeft = Math.max(8, vpW - paletteWidth - 8);
            const maxTop = Math.max(8, vpH - (paletteWindowCollapsed ? 44 : 180));
            const clampedLeft = Math.max(8, Math.min(maxLeft, paletteWindowPos.x));
            const clampedTop = Math.max(8, Math.min(maxTop, paletteWindowPos.y));
            const paletteMaxHeight = Math.max(140, vpH - clampedTop - 48);

            const switchPaletteLayout = (nextLayout: PaletteLayout) => {
              setPaletteLayout(nextLayout);
              setPaletteWindowCollapsed(false);
              const nextWidth =
                nextLayout === 'horizontal'
                  ? Math.min(980, Math.max(360, vpW - 24))
                  : 288;
              const nextMaxX = Math.max(8, vpW - nextWidth - 8);
              const nextMaxY = Math.max(8, vpH - 180);
              setPaletteWindowPos((pos) => ({
                x: Math.max(8, Math.min(nextMaxX, pos.x)),
                y: Math.max(8, Math.min(nextMaxY, pos.y)),
              }));
            };

            const paletteCategories: {
              key: string;
              label: string;
              items: { type: ObjType; icon: React.ReactNode }[];
            }[] = [
              {
                key: 'trees',
                label: t.palette.catTreesTerrain,
                items: [
                  { type: 'tree', icon: <TreeDeciduous size={12} className="shrink-0" /> },
                  { type: 'coneTree', icon: <TreePine size={12} className="shrink-0" /> },
                  { type: 'bambooGrove', icon: <Sprout size={12} className="shrink-0" /> },
                  { type: 'yanagi', icon: <Trees size={12} className="shrink-0" /> },
                  { type: 'hill', icon: <Mountain size={12} className="shrink-0" /> },
                  { type: 'tanbo', icon: <Wheat size={12} className="shrink-0" /> },
                ],
              },
              {
                key: 'stones',
                label: t.palette.catStonesWater,
                items: [
                  { type: 'stone', icon: <Hexagon size={12} className="shrink-0" /> },
                  { type: 'faceStone', icon: <Smile size={12} className="shrink-0" /> },
                  { type: 'karesansui', icon: <Grid3x3 size={12} className="shrink-0" /> },
                  { type: 'lantern', icon: <Lamp size={12} className="shrink-0" /> },
                  { type: 'pond', icon: <Circle size={12} className="shrink-0" /> },
                  { type: 'river', icon: <Waves size={12} className="shrink-0" /> },
                  { type: 'suiro', icon: <Columns2 size={12} className="shrink-0" /> },
                  { type: 'shishiodoshi', icon: <Droplets size={12} className="shrink-0" /> },
                  { type: 'idobata', icon: <Disc size={12} className="shrink-0" /> },
                  { type: 'ojizo', icon: <Tent size={12} className="shrink-0" /> },
                  { type: 'boseki', icon: <Box size={12} className="shrink-0" /> },
                  { type: 'haka', icon: <Landmark size={12} className="shrink-0" /> },
                  { type: 'umatsunagiIshi', icon: <Hexagon size={12} className="shrink-0" /> },
                  { type: 'goyoChochin', icon: <LampCeiling size={12} className="shrink-0" /> },
                ],
              },
              {
                key: 'arch',
                label: t.palette.catArchPaths,
                items: [
                  { type: 'ishidatami', icon: <LayoutGrid size={12} className="shrink-0" /> },
                  { type: 'bridge', icon: <Box size={12} className="shrink-0" /> },
                  { type: 'azumaya', icon: <Home size={12} className="shrink-0" /> },
                  { type: 'bambooFence', icon: <Columns3 size={12} className="shrink-0" /> },
                  { type: 'namakoWall', icon: <Landmark size={12} className="shrink-0" /> },
                  { type: 'tenshukaku', icon: <Landmark size={12} className="shrink-0" /> },
                  { type: 'bukeYashiki', icon: <Building2 size={12} className="shrink-0" /> },
                  { type: 'bugyosho', icon: <Gavel size={12} className="shrink-0" /> },
                  { type: 'tera', icon: <Home size={12} className="shrink-0" /> },
                  { type: 'sanmon', icon: <Landmark size={12} className="shrink-0" /> },
                  { type: 'shoro', icon: <Bell size={12} className="shrink-0" /> },
                  { type: 'hatago', icon: <Store size={12} className="shrink-0" /> },
                  { type: 'funayado', icon: <Ship size={12} className="shrink-0" /> },
                  { type: 'kashi', icon: <Anchor size={12} className="shrink-0" /> },
                  { type: 'watashiba', icon: <Sailboat size={12} className="shrink-0" /> },
                  { type: 'nagaya', icon: <Warehouse size={12} className="shrink-0" /> },
                  { type: 'shoka', icon: <Store size={12} className="shrink-0" /> },
                  { type: 'izakaya', icon: <Utensils size={12} className="shrink-0" /> },
                  { type: 'banya', icon: <ShieldAlert size={12} className="shrink-0" /> },
                  { type: 'kidoGate', icon: <DoorOpen size={12} className="shrink-0" /> },
                  { type: 'hinomiYagura', icon: <Flame size={12} className="shrink-0" /> },
                  { type: 'hansho', icon: <Bell size={12} className="shrink-0" /> },
                ],
              },
              {
                key: 'actors',
                label: t.palette.catActors,
                items: [
                  { type: 'samuraiHat', icon: <User size={12} className="shrink-0" /> },
                  { type: 'samuraiChonmage', icon: <Swords size={12} className="shrink-0" /> },
                  { type: 'ronin', icon: <Swords size={12} className="shrink-0" /> },
                  { type: 'daimyo', icon: <Crown size={12} className="shrink-0" /> },
                  { type: 'tonosama', icon: <Crown size={12} className="shrink-0" /> },
                  { type: 'nagakamishimo', icon: <Crown size={12} className="shrink-0" /> },
                  { type: 'roju', icon: <User size={12} className="shrink-0" /> },
                  { type: 'obugyosama', icon: <Gavel size={12} className="shrink-0" /> },
                  { type: 'princess', icon: <Flower2 size={12} className="shrink-0" /> },
                  { type: 'ninja', icon: <EyeOff size={12} className="shrink-0" /> },
                  { type: 'kunoichi', icon: <EyeOff size={12} className="shrink-0" /> },
                  { type: 'horse', icon: <Shield size={12} className="shrink-0" /> },
                  { type: 'mago', icon: <Footprints size={12} className="shrink-0" /> },
                  { type: 'doshin', icon: <ShieldAlert size={12} className="shrink-0" /> },
                  { type: 'okappiki', icon: <Compass size={12} className="shrink-0" /> },
                  { type: 'kidoban', icon: <DoorOpen size={12} className="shrink-0" /> },
                  { type: 'yomawari', icon: <Lamp size={12} className="shrink-0" /> },
                  { type: 'machiisha', icon: <Stethoscope size={12} className="shrink-0" /> },
                  { type: 'bousan', icon: <User size={12} className="shrink-0" /> },
                  { type: 'gyoshonin', icon: <ShoppingBag size={12} className="shrink-0" /> },
                  { type: 'hikyaku', icon: <Footprints size={12} className="shrink-0" /> },
                  { type: 'hayakago', icon: <Users size={12} className="shrink-0" /> },
                  { type: 'shokunin', icon: <Hammer size={12} className="shrink-0" /> },
                  { type: 'akutokuShonin', icon: <Coins size={12} className="shrink-0" /> },
                  { type: 'akudaikan', icon: <Gavel size={12} className="shrink-0" /> },
                  { type: 'sendo', icon: <Anchor size={12} className="shrink-0" /> },
                  { type: 'rojinMale', icon: <User size={12} className="shrink-0" /> },
                  { type: 'rojinFemale', icon: <HeartHandshake size={12} className="shrink-0" /> },
                  { type: 'mizuchayaGirl', icon: <Coffee size={12} className="shrink-0" /> },
                  { type: 'geisha', icon: <Sparkles size={12} className="shrink-0" /> },
                  { type: 'oiran', icon: <Crown size={12} className="shrink-0" /> },
                  { type: 'ojochu', icon: <Flower size={12} className="shrink-0" /> },
                  { type: 'onnakamiyui', icon: <Scissors size={12} className="shrink-0" /> },
                  { type: 'ojosama', icon: <Umbrella size={12} className="shrink-0" /> },
                ],
              },
              {
                key: 'props',
                label: t.palette.catProps,
                items: [
                  { type: 'kago', icon: <Archive size={12} className="shrink-0" /> },
                  { type: 'hashigo', icon: <AlignJustify size={12} className="shrink-0" /> },
                  { type: 'yakatabune', icon: <Ship size={12} className="shrink-0" /> },
                  { type: 'watashibune', icon: <Sailboat size={12} className="shrink-0" /> },
                  { type: 'chokibune', icon: <Anchor size={12} className="shrink-0" /> },
                  { type: 'sobaYatai', icon: <Soup size={12} className="shrink-0" /> },
                  { type: 'katsugiYatai', icon: <Package size={12} className="shrink-0" /> },
                  { type: 'daihachiguruma', icon: <ShoppingCart size={12} className="shrink-0" /> },
                  { type: 'komatsunagi', icon: <Columns3 size={12} className="shrink-0" /> },
                  { type: 'komedawara', icon: <Wheat size={12} className="shrink-0" /> },
                  { type: 'furin', icon: <Wind size={12} className="shrink-0" /> },
                ],
              },
            ];

            return (
              <div
                data-no-marquee="true"
                style={{
                  left: clampedLeft,
                  top: clampedTop,
                  width: paletteWidth,
                  maxHeight: paletteWindowCollapsed ? undefined : paletteMaxHeight,
                }}
                className="absolute z-20 bg-[#13151a]/95 border border-[#303540] rounded-[2px] shadow-2xl flex flex-col overflow-hidden"
              >
                <div
                  onPointerDown={startPaletteDrag}
                  className="h-8 px-2.5 shrink-0 bg-[#191c22] border-b border-[#2a2e38] flex items-center justify-between gap-2 cursor-move select-none"
                >
                  <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-semibold text-[#e5e7eb] tracking-wide">
                    <GripHorizontal size={13} className="text-[#8e95a2] shrink-0" />
                    <span className="truncate">{t.palette.title}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {/* 縦表示 / 横展開 切り替え */}
                    <div className="flex items-center bg-[#0f1115] border border-[#2c313b] rounded-[2px] p-0.5 gap-0.5">
                      <button
                        onClick={() => switchPaletteLayout('vertical')}
                        className={`h-4 px-1.5 flex items-center gap-1 rounded-[1px] text-[10px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          paletteLayout === 'vertical'
                            ? 'bg-[#2a2e37] text-[#f59e0b] border border-[#4a505e]'
                            : 'text-[#8e95a2] hover:text-[#e5e7eb] border border-transparent'
                        }`}
                        title={t.palette.layoutVerticalTitle}
                      >
                        <StretchVertical size={10} />
                        <span>{t.palette.layoutVertical}</span>
                      </button>
                      <button
                        onClick={() => switchPaletteLayout('horizontal')}
                        className={`h-4 px-1.5 flex items-center gap-1 rounded-[1px] text-[10px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          paletteLayout === 'horizontal'
                            ? 'bg-[#2a2e37] text-[#f59e0b] border border-[#4a505e]'
                            : 'text-[#8e95a2] hover:text-[#e5e7eb] border border-transparent'
                        }`}
                        title={t.palette.layoutHorizontalTitle}
                      >
                        <StretchHorizontal size={10} />
                        <span>{t.palette.layoutHorizontal}</span>
                      </button>
                    </div>
                    <button
                      onClick={() => setPaletteWindowCollapsed((c) => !c)}
                      className="w-5 h-5 flex items-center justify-center rounded-[2px] bg-[#20242c] hover:bg-[#2c313b] border border-[#323744] text-[#9ca3af] hover:text-[#f3f4f6] cursor-pointer"
                      title={paletteWindowCollapsed ? t.palette.expand : t.palette.collapse}
                    >
                      {paletteWindowCollapsed ? <Plus size={11} /> : <Minus size={11} />}
                    </button>
                    <button
                      onClick={() => setPaletteWindowOpen(false)}
                      className="w-5 h-5 flex items-center justify-center rounded-[2px] bg-[#241a1a] hover:bg-[#382323] border border-[#472d2d] text-[#cfa0a0] hover:text-[#fca5a5] cursor-pointer"
                      title={t.palette.close}
                    >
                      <X size={11} />
                    </button>
                  </div>
                </div>

                {!paletteWindowCollapsed && (
                  <div className="p-2.5 pb-3 flex-1 min-h-0 overflow-y-auto dark-scrollbar">
                    {paletteLayout === 'vertical' ? (
                      <div className="flex flex-col gap-2.5">
                        {paletteCategories.map((cat) => (
                          <div key={cat.key} className="flex flex-col gap-1">
                            <span className="text-[10px] font-semibold text-[#8e95a2] tracking-wider">{cat.label}</span>
                            <div className="grid grid-cols-2 gap-1">
                              {cat.items.map((item) => (
                                <button
                                  key={item.type}
                                  onClick={() => togglePlaceType(item.type)}
                                  className={`${moduleBtn(placingType === item.type)} min-w-0 overflow-hidden`}
                                  title={itemNames[item.type]}
                                >
                                  {item.icon}
                                  <span className="truncate">{itemNames[item.type]}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col divide-y divide-[#222630]">
                        {paletteCategories.map((cat) => (
                          <div key={cat.key} className="py-1.5 first:pt-0 last:pb-0 flex items-start gap-2.5">
                            <span className="w-[88px] shrink-0 pt-1.5 text-[10px] font-semibold text-[#8e95a2] tracking-wider leading-tight">
                              {cat.label}
                            </span>
                            <div className="flex-1 min-w-0 flex flex-wrap gap-1">
                              {cat.items.map((item) => (
                                <button
                                  key={item.type}
                                  onClick={() => togglePlaceType(item.type)}
                                  className={moduleBtn(placingType === item.type)}
                                  title={itemNames[item.type]}
                                >
                                  {item.icon}
                                  <span>{itemNames[item.type]}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* ドラッグ可能なフローティング ガイドライン管理ウィンドウ（設計モード時のみ） */}
          {studioMode === 'edit' && guideWindowOpen && (
            <div
              data-no-marquee="true"
              style={{ left: guideWindowPos.x, top: guideWindowPos.y }}
              className="absolute z-20 w-[308px] bg-[#13151a]/95 border border-[#303540] rounded-[2px] shadow-2xl flex flex-col overflow-hidden"
            >
              <div
                onPointerDown={startGuideWindowDrag}
                className="h-8 px-2.5 bg-[#191c22] border-b border-[#2a2e38] flex items-center justify-between cursor-move select-none"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#e5e7eb] tracking-wide">
                  <GripHorizontal size={13} className="text-[#8e95a2]" />
                  <span>{t.guides.windowTitle}</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setGuideWindowCollapsed((c) => !c)}
                    className="w-5 h-5 flex items-center justify-center rounded-[2px] bg-[#20242c] hover:bg-[#2c313b] border border-[#323744] text-[#9ca3af] hover:text-[#f3f4f6] cursor-pointer"
                    title={guideWindowCollapsed ? t.guides.expand : t.guides.collapse}
                  >
                    {guideWindowCollapsed ? <Plus size={11} /> : <Minus size={11} />}
                  </button>
                  <button
                    onClick={() => {
                      setGuideWindowOpen(false);
                      setPlacingGuideKind(null);
                      setHoverGuidePoint(null);
                      setGuideEditMode(false);
                    }}
                    className="w-5 h-5 flex items-center justify-center rounded-[2px] bg-[#241a1a] hover:bg-[#382323] border border-[#472d2d] text-[#cfa0a0] hover:text-[#fca5a5] cursor-pointer"
                    title={t.guides.close}
                  >
                    <X size={11} />
                  </button>
                </div>
              </div>

              {!guideWindowCollapsed && (
                <div className="p-2.5 flex flex-col gap-2.5 max-h-[calc(100vh-175px)] overflow-y-auto dark-scrollbar">
                  {/* 即時 表示・非表示 / グリッド / 盤面ドラッグ切替 */}
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      onClick={() => setShowGuides((s) => !s)}
                      className={moduleBtn(showGuides)}
                      title={t.toolbar.guidesToggleTitle}
                    >
                      {showGuides ? <Eye size={12} /> : <EyeOff size={12} />}
                      <span>{showGuides ? t.guides.visibleOn : t.guides.visibleOff}</span>
                    </button>
                    <button
                      onClick={() => setShowGrid((s) => !s)}
                      className={moduleBtn(showGrid)}
                      title={t.toolbar.gridToggleTitle}
                    >
                      <Grid3x3 size={12} />
                      <span>{showGrid ? t.guides.gridOn : t.guides.gridOff}</span>
                    </button>
                  </div>

                  <div className="flex flex-col gap-1">
                    <button
                      onClick={() => {
                        setPlacingType(null);
                        setHoverPoint(null);
                        setGroundPaintMode(false);
                        setHoverCell(null);
                        setBoxSelectMode(false);
                        setPlacingGuideKind(null);
                        setHoverGuidePoint(null);
                        setGuideEditMode((e) => !e);
                      }}
                      className={`${moduleBtn(guideEditActive)} w-full justify-center`}
                    >
                      {guideEditActive ? <Unlock size={12} /> : <Lock size={12} />}
                      <span>{guideEditActive ? t.guides.dragEditableOn : t.guides.dragEditableOff}</span>
                    </button>
                    <p className="text-[10px] leading-snug text-[#7c8390]">{t.guides.dragEditableHint}</p>
                  </div>

                  <div className="h-px bg-[#242831]" />

                  {/* 追加する線の色＆追加ボタン */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold text-[#8e95a2] tracking-wider">
                        {t.guides.defaultColorLabel}
                      </span>
                      <div className="flex items-center gap-1">
                        {GUIDE_COLOR_SWATCHES.map((swatch) => {
                          const label =
                            swatch === '#22c55e'
                              ? t.guides.colorGreen
                              : swatch === '#ffffff'
                                ? t.guides.colorWhite
                                : swatch === '#111827'
                                  ? t.guides.colorBlack
                                  : t.guides.colorAmber;
                          return (
                            <button
                              key={swatch}
                              onClick={() => setDefaultGuideColor(swatch)}
                              className={`h-5 px-1.5 flex items-center gap-1 rounded-[2px] border text-[10px] cursor-pointer ${
                                defaultGuideColor.toLowerCase() === swatch
                                  ? 'bg-[#2a2e37] border-[#d97706] text-[#f3f4f6]'
                                  : 'bg-[#17191f] border-[#2d323c] text-[#9ca3af] hover:text-[#e5e7eb]'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-[1px] border border-[#4b5260] shrink-0"
                                style={{ backgroundColor: swatch }}
                              />
                              <span>{label}</span>
                            </button>
                          );
                        })}
                        <input
                          type="color"
                          value={defaultGuideColor}
                          onChange={(e) => setDefaultGuideColor(e.target.value)}
                          className="w-5 h-5 rounded-[2px] cursor-pointer border border-[#3a3f4a] bg-transparent p-0"
                        />
                      </div>
                    </div>

                    <span className="text-[10px] font-semibold text-[#8e95a2] tracking-wider">
                      {t.guides.addHeading}
                    </span>

                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { kind: 'vLine' as const, label: t.guides.kindVLine, icon: <GuideVLineIcon /> },
                          { kind: 'hLine' as const, label: t.guides.kindHLine, icon: <GuideHLineIcon /> },
                          { kind: 'igeta' as const, label: t.guides.kindIgeta, icon: <GuideIgetaIcon /> },
                        ]
                      ).map((item) => (
                        <div key={item.kind} className="flex items-center">
                          <button
                            onClick={() => addGuideAtCenter(item.kind)}
                            className={`${moduleBtn(false)} flex-1 min-w-0 px-1.5 justify-center rounded-r-none border-r-0`}
                            title={`${item.label}`}
                          >
                            {item.icon}
                            <span className="truncate">{item.label}</span>
                          </button>
                          <button
                            onClick={() => startGuideClickPlace(item.kind)}
                            className={`w-6 h-7 flex items-center justify-center rounded-[2px] rounded-l-none border cursor-pointer transition-colors ${
                              placingGuideKind === item.kind
                                ? 'bg-[#2a2e37] text-[#f59e0b] border-[#525866] border-b-2 border-b-[#d97706]'
                                : 'bg-[#1b1d22] hover:bg-[#24272e] text-[#8e95a2] hover:text-[#e5e7eb] border-[#2e323b]'
                            }`}
                            title={t.guides.clickPlaceTitle(item.label)}
                          >
                            <Crosshair size={11} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="h-px bg-[#242831]" />

                  {/* 配置済みガイド一覧 */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-semibold text-[#8e95a2] tracking-wider">
                        {t.guides.listHeading(guideLines.length)}
                      </span>
                      {guideLines.length > 0 && (
                        <div className="flex items-center gap-1 shrink-0">
                          {!guideLines.every((g) => Boolean(g.locked)) && (
                            <button
                              onClick={() => setAllGuidesLocked(true)}
                              className="px-1.5 h-5 flex items-center gap-1 rounded-[2px] border border-[#323742] bg-[#1b1d22] hover:bg-[#24272e] text-[#cfd4dc] text-[10px] cursor-pointer"
                              title={t.guides.lockAllTitle}
                            >
                              <Lock size={9} /> {t.guides.lockAllBtn}
                            </button>
                          )}
                          {guideLines.some((g) => Boolean(g.locked)) && (
                            <button
                              onClick={() => setAllGuidesLocked(false)}
                              className="px-1.5 h-5 flex items-center gap-1 rounded-[2px] border border-[#664b1e] bg-[#2b2314] hover:bg-[#382d19] text-[#f59e0b] text-[10px] cursor-pointer"
                              title={t.guides.unlockAllTitle}
                            >
                              <Unlock size={9} /> {t.guides.unlockAllBtn}
                            </button>
                          )}
                          <button
                            onClick={clearAllGuides}
                            className="px-1.5 h-5 flex items-center gap-1 rounded-[2px] border border-[#5a2c2c] bg-[#241616] hover:bg-[#382020] text-[#e5a8a8] text-[10px] cursor-pointer"
                          >
                            <Trash2 size={10} /> {t.guides.clearAllBtn}
                          </button>
                        </div>
                      )}
                    </div>

                    {guideLines.length === 0 ? (
                      <p className="text-[10px] leading-relaxed text-[#7c8390] bg-[#16181e] border border-[#242832] rounded-[2px] p-2">
                        {t.guides.emptyHint}
                      </p>
                    ) : (
                      <div className="flex flex-col gap-1 max-h-[145px] overflow-y-auto dark-scrollbar pr-0.5">
                        {guideLines.map((guide, idx) => {
                          const isSel = selectedGuide?.id === guide.id;
                          const isLocked = Boolean(guide.locked);
                          const kindLabel =
                            guide.kind === 'vLine'
                              ? t.guides.kindVLine
                              : guide.kind === 'hLine'
                                ? t.guides.kindHLine
                                : t.guides.kindIgeta;
                          const dimText =
                            guide.kind === 'igeta'
                              ? `${guide.width.toFixed(1)}×${guide.depth.toFixed(1)}`
                              : guide.kind === 'vLine'
                                ? `L${guide.depth.toFixed(0)}m`
                                : `L${guide.width.toFixed(0)}m`;

                          return (
                            <div
                              key={guide.id}
                              className={`flex items-center gap-1 px-1.5 py-1 rounded-[2px] border transition-colors ${
                                isSel
                                  ? 'bg-[#222630] border-[#4b5260] border-l-2 border-l-[#d97706]'
                                  : 'bg-[#17191f] hover:bg-[#1d2028] border-[#262a34]'
                              }`}
                            >
                              <button
                                onClick={() => {
                                  setSelectedGuideId(guide.id);
                                  if (!isLocked) setGuideEditMode(true);
                                }}
                                className="flex-1 min-w-0 flex items-center gap-1.5 text-left cursor-pointer"
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-[1px] border border-[#4b5260] shrink-0"
                                  style={{ backgroundColor: guide.color }}
                                />
                                {isLocked && (
                                  <Lock size={10} className="text-[#f59e0b] shrink-0" />
                                )}
                                <span className="text-[11px] font-medium text-[#e5e7eb] truncate">
                                  #{idx + 1} {kindLabel}
                                </span>
                                <span className="text-[10px] font-mono tabular-nums text-[#8e95a2] shrink-0">
                                  ({guide.x.toFixed(1)},{guide.z.toFixed(1)}) {dimText}
                                </span>
                              </button>
                              <button
                                onClick={() => toggleLockGuide(guide.id)}
                                className={`w-5 h-5 flex items-center justify-center rounded-[2px] border cursor-pointer shrink-0 transition-colors ${
                                  isLocked
                                    ? 'bg-[#2b2314] border-[#664b1e] text-[#f59e0b] hover:bg-[#382d19]'
                                    : 'bg-[#13151a] hover:bg-[#262a34] border-[#2a2e38] text-[#9ca3af] hover:text-[#f3f4f6]'
                                }`}
                                title={isLocked ? t.guides.unlockItemTitle : t.guides.lockItemTitle}
                              >
                                {isLocked ? <Lock size={10} /> : <Unlock size={10} />}
                              </button>
                              <button
                                onClick={() => updateGuide(guide.id, { visible: !guide.visible })}
                                className="w-5 h-5 flex items-center justify-center rounded-[2px] bg-[#13151a] hover:bg-[#262a34] border border-[#2a2e38] text-[#9ca3af] hover:text-[#f3f4f6] cursor-pointer shrink-0"
                                title={t.guides.itemVisibleTitle}
                              >
                                {guide.visible ? <Eye size={10} /> : <EyeOff size={10} />}
                              </button>
                              <button
                                onClick={() => deleteGuide(guide.id)}
                                disabled={isLocked}
                                className="w-5 h-5 flex items-center justify-center rounded-[2px] bg-[#211618] hover:bg-[#382124] border border-[#4a2b2e] text-[#cfa0a0] hover:text-[#fca5a5] cursor-pointer shrink-0 disabled:opacity-30 disabled:pointer-events-none"
                                title={isLocked ? t.guides.deleteLockedTitle : t.guides.deleteBtn}
                              >
                                <Trash2 size={10} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 選択中ガイドの詳細位置・サイズ・拡大縮小・色調整 */}
                  {selectedGuide && (() => {
                    const isSelectedLocked = Boolean(selectedGuide.locked);
                    return (
                    <>
                      <div className="h-px bg-[#242831]" />
                      <div className="flex flex-col gap-2 bg-[#16181f] border border-[#292d38] rounded-[2px] p-2">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-semibold text-[#f59e0b] truncate">
                            {selectedGuide.kind === 'vLine'
                              ? t.guides.kindVLine
                              : selectedGuide.kind === 'hLine'
                                ? t.guides.kindHLine
                                : t.guides.kindIgeta}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => toggleLockGuide(selectedGuide.id)}
                              className={`px-1.5 h-5 flex items-center gap-0.5 rounded-[2px] border text-[10px] cursor-pointer ${
                                isSelectedLocked
                                  ? 'bg-[#2b2314] border-[#664b1e] text-[#f59e0b] hover:bg-[#382d19]'
                                  : 'bg-[#1b1d22] hover:bg-[#24272e] border-[#2e323b] text-[#cfd4dc]'
                              }`}
                              title={isSelectedLocked ? t.guides.unlockItemTitle : t.guides.lockItemTitle}
                            >
                              {isSelectedLocked ? <Lock size={10} /> : <Unlock size={10} />}
                              <span>{isSelectedLocked ? t.guides.lockedBtn : t.guides.lockBtn}</span>
                            </button>
                            <button
                              onClick={() => updateGuide(selectedGuide.id, { x: 0, z: 0 })}
                              disabled={isSelectedLocked}
                              className="px-1.5 h-5 flex items-center gap-0.5 rounded-[2px] border border-[#2e323b] bg-[#1b1d22] hover:bg-[#24272e] text-[#cfd4dc] text-[10px] cursor-pointer disabled:opacity-35 disabled:pointer-events-none"
                            >
                              <LocateFixed size={10} /> {t.guides.centerBtn}
                            </button>
                            <button
                              onClick={() => duplicateGuide(selectedGuide)}
                              className="px-1.5 h-5 flex items-center gap-0.5 rounded-[2px] border border-[#2e323b] bg-[#1b1d22] hover:bg-[#24272e] text-[#cfd4dc] text-[10px] cursor-pointer"
                            >
                              <Copy size={10} /> {t.guides.duplicateBtn}
                            </button>
                          </div>
                        </div>

                        {isSelectedLocked && (
                          <div className="px-2 py-1 bg-[#221c12] border border-[#523f1e] rounded-[2px] flex items-center justify-between gap-2 text-[10px] text-[#e2b96f]">
                            <span>{t.guides.lockedBanner}</span>
                            <button
                              onClick={() => toggleLockGuide(selectedGuide.id, false)}
                              className="px-1.5 py-0.5 bg-[#2d2517] hover:bg-[#3a2f1d] border border-[#664e26] rounded-[2px] text-[#fbbf24] cursor-pointer shrink-0"
                            >
                              {t.guides.unlockBtn}
                            </button>
                          </div>
                        )}

                        <div className={`flex flex-col gap-2 ${isSelectedLocked ? 'opacity-45 pointer-events-none' : ''}`}>
                        {/* X / Z 座標 */}
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex flex-col gap-0.5">
                            <div className="flex justify-between text-[10px] text-[#9ca3af] font-mono tabular-nums">
                              <span>{t.guides.posX}</span>
                              <span>{selectedGuide.x.toFixed(1)}m</span>
                            </div>
                            <input
                              type="range"
                              disabled={isSelectedLocked}
                              min={-34}
                              max={34}
                              step={0.5}
                              value={selectedGuide.x}
                              onChange={(e) => updateGuide(selectedGuide.id, { x: parseFloat(e.target.value) })}
                              className="w-full accent-[#d97706] cursor-pointer"
                            />
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <div className="flex justify-between text-[10px] text-[#9ca3af] font-mono tabular-nums">
                              <span>{t.guides.posZ}</span>
                              <span>{selectedGuide.z.toFixed(1)}m</span>
                            </div>
                            <input
                              type="range"
                              disabled={isSelectedLocked}
                              min={-34}
                              max={34}
                              step={0.5}
                              value={selectedGuide.z}
                              onChange={(e) => updateGuide(selectedGuide.id, { z: parseFloat(e.target.value) })}
                              className="w-full accent-[#d97706] cursor-pointer"
                            />
                          </div>
                        </div>

                        {/* 長さ / 井桁拡大縮小 */}
                        {selectedGuide.kind === 'vLine' && (
                          <div className="flex flex-col gap-0.5">
                            <div className="flex justify-between text-[10px] text-[#9ca3af] font-mono tabular-nums">
                              <span>{t.guides.length}</span>
                              <span>{selectedGuide.depth.toFixed(1)}m</span>
                            </div>
                            <input
                              type="range"
                              disabled={isSelectedLocked}
                              min={4}
                              max={68}
                              step={1}
                              value={selectedGuide.depth}
                              onChange={(e) => updateGuide(selectedGuide.id, { depth: parseFloat(e.target.value) })}
                              className="w-full accent-[#d97706] cursor-pointer"
                            />
                          </div>
                        )}

                        {selectedGuide.kind === 'hLine' && (
                          <div className="flex flex-col gap-0.5">
                            <div className="flex justify-between text-[10px] text-[#9ca3af] font-mono tabular-nums">
                              <span>{t.guides.length}</span>
                              <span>{selectedGuide.width.toFixed(1)}m</span>
                            </div>
                            <input
                              type="range"
                              disabled={isSelectedLocked}
                              min={4}
                              max={68}
                              step={1}
                              value={selectedGuide.width}
                              onChange={(e) => updateGuide(selectedGuide.id, { width: parseFloat(e.target.value) })}
                              className="w-full accent-[#d97706] cursor-pointer"
                            />
                          </div>
                        )}

                        {selectedGuide.kind === 'igeta' && (
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] text-[#8e95a2]">{t.guides.uniformScale}</span>
                              <div className="flex items-center gap-1">
                                <button
                                  disabled={isSelectedLocked}
                                  onClick={() => scaleIgetaGuide(selectedGuide.id, 0.9)}
                                  className="px-1.5 h-5 rounded-[2px] border border-[#2e323b] bg-[#1b1d22] hover:bg-[#24272e] text-[#cfd4dc] text-[10px] font-mono cursor-pointer"
                                >
                                  -10%
                                </button>
                                <button
                                  disabled={isSelectedLocked}
                                  onClick={() => scaleIgetaGuide(selectedGuide.id, 1.1)}
                                  className="px-1.5 h-5 rounded-[2px] border border-[#2e323b] bg-[#1b1d22] hover:bg-[#24272e] text-[#cfd4dc] text-[10px] font-mono cursor-pointer"
                                >
                                  +10%
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-1">
                              <button
                                disabled={isSelectedLocked}
                                onClick={() => setIgetaSizePreset(selectedGuide.id, 20, 12)}
                                className="h-5 rounded-[2px] border border-[#2e323b] bg-[#1b1d22] hover:bg-[#24272e] text-[#cfd4dc] text-[10px] cursor-pointer"
                              >
                                {t.guides.presetSmall}
                              </button>
                              <button
                                disabled={isSelectedLocked}
                                onClick={() => setIgetaSizePreset(selectedGuide.id, 40, 14)}
                                className="h-5 rounded-[2px] border border-[#5c4520] bg-[#1f1a12] hover:bg-[#2c2418] text-[#f59e0b] text-[10px] font-semibold cursor-pointer"
                              >
                                {t.guides.presetNamako}
                              </button>
                              <button
                                disabled={isSelectedLocked}
                                onClick={() => setIgetaSizePreset(selectedGuide.id, 56, 6)}
                                className="h-5 rounded-[2px] border border-[#2e323b] bg-[#1b1d22] hover:bg-[#24272e] text-[#cfd4dc] text-[10px] cursor-pointer"
                              >
                                {t.guides.presetWide}
                              </button>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div className="flex flex-col gap-0.5">
                                <div className="flex justify-between text-[10px] text-[#9ca3af] font-mono tabular-nums">
                                  <span>{t.guides.innerWidth}</span>
                                  <span>{selectedGuide.width.toFixed(1)}m</span>
                                </div>
                                <input
                                  type="range"
                                  disabled={isSelectedLocked}
                                  min={4}
                                  max={64}
                                  step={0.5}
                                  value={selectedGuide.width}
                                  onChange={(e) => updateGuide(selectedGuide.id, { width: parseFloat(e.target.value) })}
                                  className="w-full accent-[#d97706] cursor-pointer"
                                />
                              </div>
                              <div className="flex flex-col gap-0.5">
                                <div className="flex justify-between text-[10px] text-[#9ca3af] font-mono tabular-nums">
                                  <span>{t.guides.innerDepth}</span>
                                  <span>{selectedGuide.depth.toFixed(1)}m</span>
                                </div>
                                <input
                                  type="range"
                                  disabled={isSelectedLocked}
                                  min={4}
                                  max={64}
                                  step={0.5}
                                  value={selectedGuide.depth}
                                  onChange={(e) => updateGuide(selectedGuide.id, { depth: parseFloat(e.target.value) })}
                                  className="w-full accent-[#d97706] cursor-pointer"
                                />
                              </div>
                            </div>

                            <div className="flex flex-col gap-0.5">
                              <div className="flex justify-between text-[10px] text-[#9ca3af] font-mono tabular-nums">
                                <span>{t.guides.armExtend}</span>
                                <span>{selectedGuide.armExtend.toFixed(1)}m</span>
                              </div>
                              <input
                                type="range"
                                disabled={isSelectedLocked}
                                min={0}
                                max={30}
                                step={0.5}
                                value={selectedGuide.armExtend}
                                onChange={(e) => updateGuide(selectedGuide.id, { armExtend: parseFloat(e.target.value) })}
                                className="w-full accent-[#d97706] cursor-pointer"
                              />
                            </div>
                          </div>
                        )}

                        {/* 回転 */}
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center justify-between text-[10px] text-[#9ca3af] font-mono tabular-nums">
                            <span>{t.guides.rotation}</span>
                            <div className="flex items-center gap-1.5">
                              <span>{Math.round(((selectedGuide.rotationY * 180) / Math.PI) % 360)}°</span>
                              <button
                                disabled={isSelectedLocked}
                                onClick={() => {
                                  const snapped = Math.round(selectedGuide.rotationY / (Math.PI / 2)) * (Math.PI / 2);
                                  updateGuide(selectedGuide.id, { rotationY: snapped });
                                }}
                                className="px-1 h-4 rounded-[2px] border border-[#2e323b] bg-[#1b1d22] hover:bg-[#24272e] text-[#cfd4dc] text-[9px] cursor-pointer"
                              >
                                {t.guides.snap90}
                              </button>
                            </div>
                          </div>
                          <input
                            type="range"
                            disabled={isSelectedLocked}
                            min={0}
                            max={355}
                            step={5}
                            value={((Math.round((selectedGuide.rotationY * 180) / Math.PI) % 360) + 360) % 360}
                            onChange={(e) =>
                              updateGuide(selectedGuide.id, {
                                rotationY: (parseFloat(e.target.value) * Math.PI) / 180,
                              })
                            }
                            className="w-full accent-[#d97706] cursor-pointer"
                          />
                        </div>

                        {/* 個別線の色 */}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] text-[#9ca3af]">{t.guides.defaultColorLabel}</span>
                          <div className="flex items-center gap-1">
                            {GUIDE_COLOR_SWATCHES.map((swatch) => (
                              <button
                                key={swatch}
                                disabled={isSelectedLocked}
                                onClick={() => updateGuide(selectedGuide.id, { color: swatch })}
                                className={`w-5 h-5 flex items-center justify-center rounded-[2px] border cursor-pointer ${
                                  selectedGuide.color.toLowerCase() === swatch
                                    ? 'border-[#d97706] ring-1 ring-[#d97706]'
                                    : 'border-[#3a3f4a]'
                                }`}
                                style={{ backgroundColor: swatch }}
                              />
                            ))}
                            <input
                              type="color"
                              disabled={isSelectedLocked}
                              value={selectedGuide.color}
                              onChange={(e) => updateGuide(selectedGuide.id, { color: e.target.value })}
                              className="w-5 h-5 rounded-[2px] cursor-pointer border border-[#3a3f4a] bg-transparent p-0"
                            />
                          </div>
                        </div>
                        </div>
                      </div>
                    </>
                    );
                  })()}
                </div>
              )}
            </div>
          )}

          {/* フッター操作ガイド（編集） / 鑑賞・ドローン操作ドック（鑑賞モード） */}
          {studioMode === 'edit' ? (
            <div className="absolute bottom-3 left-0 right-0 flex justify-center pointer-events-none z-10">
              <div className="bg-[#111317]/92 text-[#cfd4dc] px-3.5 py-1.5 rounded-[2px] text-[11px] font-medium border border-[#2c3038] shadow-md">
                {placingGuideKind
                  ? continuousMode
                    ? t.footer.guidePlaceCont
                    : t.footer.guidePlaceOnce
                  : groundPaintMode
                    ? continuousMode
                      ? t.footer.paintCont
                      : t.footer.paintOnce
                    : boxSelectMode
                      ? t.footer.boxSelect
                      : placingType
                        ? continuousMode
                          ? t.footer.placeCont
                          : t.footer.placeOnce
                        : guideEditActive
                          ? t.footer.guideEditIdle
                          : viewMode === 'top'
                            ? t.footer.topIdle
                            : t.footer.orbitIdle}
              </div>
            </div>
          ) : !showcaseHideHud ? (
            <div className="absolute bottom-3 left-0 right-0 flex justify-center z-20 pointer-events-none px-3">
              <div className="pointer-events-auto bg-[#121418]/94 border border-[#2e323b] rounded-[2px] px-2.5 py-1.5 shadow-2xl flex items-center gap-2 overflow-x-auto max-w-full">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setMotionPlaying((p) => !p)}
                    className={moduleBtn(motionPlaying)}
                    title={t.showcaseDock.playPauseTitle}
                  >
                    {motionPlaying ? <Pause size={12} /> : <Play size={12} />}
                    {motionPlaying ? t.showcaseDock.pause : t.showcaseDock.play}
                  </button>
                  <button
                    onClick={() => setMotionResetTick((t) => t + 1)}
                    className={moduleBtn(false)}
                    title={t.showcaseDock.resetPosTitle}
                  >
                    <RotateCw size={12} /> {t.showcaseDock.resetPos}
                  </button>
                </div>

                <div className="w-px h-5 bg-[#282b33]" />

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setShowcaseCameraMode('fixed')}
                    className={moduleBtn(showcaseCameraMode === 'fixed')}
                    title={t.showcaseDock.camFixedTitle}
                  >
                    <Compass size={12} /> {t.showcaseDock.camFixed}
                  </button>
                  <button
                    onClick={() => setShowcaseCameraMode('orbitDrone')}
                    className={moduleBtn(showcaseCameraMode === 'orbitDrone')}
                    title={t.showcaseDock.camOrbitTitle}
                  >
                    <Video size={12} /> {t.showcaseDock.camOrbit}
                  </button>
                  <button
                    onClick={() => setShowcaseCameraMode('lowDrone')}
                    className={moduleBtn(showcaseCameraMode === 'lowDrone')}
                    title={t.showcaseDock.camLowTitle}
                  >
                    <Navigation size={12} /> {t.showcaseDock.camLow}
                  </button>
                  <button
                    onClick={() => setShowcaseCameraMode('lowDroneWide')}
                    className={moduleBtn(showcaseCameraMode === 'lowDroneWide')}
                    title={t.showcaseDock.camLowWideTitle}
                  >
                    <Route size={12} /> {t.showcaseDock.camLowWide}
                  </button>
                  <button
                    onClick={() => setShowcaseCameraMode('followActor')}
                    className={moduleBtn(showcaseCameraMode === 'followActor')}
                    title={t.showcaseDock.camFollowTitle}
                  >
                    <Crosshair size={12} /> {t.showcaseDock.camFollow}
                  </button>
                </div>

                {showcaseCameraMode === 'followActor' && (
                  <>
                    <div className="w-px h-5 bg-[#282b33]" />
                    <div className="flex items-center gap-1.5 shrink-0">
                      {actorObjects.length === 0 ? (
                        <span className="text-[10px] text-[#7c8390] px-1 whitespace-nowrap">{t.showcaseDock.noActors}</span>
                      ) : (
                        <>
                          <select
                            value={followTargetId ?? ''}
                            onChange={(e) => {
                              const nextId = e.target.value || null;
                              setDroneConfig((prev) => ({ ...prev, followActorId: nextId }));
                              if (nextId) setShowcaseActorId(nextId);
                            }}
                            className="h-7 px-2 bg-[#17191f] border border-[#2e323b] rounded-[2px] text-[11px] text-[#e5e7eb] outline-none cursor-pointer"
                            title={t.showcaseDock.selectActorTitle}
                          >
                            {actorObjects.map((act, idx) => (
                              <option key={act.id} value={act.id}>
                                #{idx + 1} {itemNames[act.type]}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center bg-[#0d0e11] p-0.5 rounded-[2px] border border-[#282b33] gap-0.5">
                            {(['back', 'sideLeft', 'sideRight', 'front'] as FollowAngle[]).map((angle) => (
                              <button
                                key={angle}
                                onClick={() => setDroneConfig((prev) => ({ ...prev, followAngle: angle }))}
                                className={`px-2 h-6 text-[10px] font-medium rounded-[2px] border transition-colors whitespace-nowrap cursor-pointer ${
                                  droneConfig.followAngle === angle
                                    ? 'bg-[#2a2e37] text-[#f4f5f7] border-[#525866] border-b-2 border-b-[#d97706]'
                                    : 'bg-[#17191e] hover:bg-[#22252c] text-[#a5abb6] hover:text-[#e4e6eb] border-transparent'
                                }`}
                                title={t.showcaseDock.followAngleTitle(followAngleLabels[angle])}
                              >
                                {followAngleLabels[angle]}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  </>
                )}

                <div className="w-px h-5 bg-[#282b33]" />

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => setBgmEnabled((b) => !b)}
                    className={moduleBtn(bgmEnabled)}
                    title={bgmEnabled ? t.showcaseDock.bgmStopTitle : t.showcaseDock.bgmPlayTitle}
                  >
                    {bgmEnabled ? <Volume2 size={12} /> : <VolumeX size={12} />}
                    {t.showcaseDock.bgmOff}
                  </button>
                  <select
                    value={bgmSource === 'custom' && customBgm ? '__custom__' : builtinBgmTrack}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__custom__') {
                        if (customBgm) setBgmSource('custom');
                        return;
                      }
                      setBuiltinBgmTrack(val as BuiltinBgmTrack);
                      setBgmSource('builtin');
                    }}
                    className={`h-7 px-2 bg-[#17191f] border rounded-[2px] text-[11px] outline-none cursor-pointer max-w-[144px] ${
                      bgmEnabled && bgmSource === 'builtin'
                        ? 'text-[#e5e7eb] border-[#525866] border-b-2 border-b-[#d97706]'
                        : 'text-[#cfd4dc] border-[#2e323b]'
                    }`}
                    title={t.showcasePanel.bgmSelectTitle}
                  >
                    {BUILTIN_BGM_TRACKS.map((track, idx) => (
                      <option key={track.id} value={track.id}>
                        {String(idx + 1).padStart(2, '0')} / {t.showcasePanel.bgmTrackShortNames[track.id]}
                      </option>
                    ))}
                    {customBgm && (
                      <option value="__custom__">
                        {t.showcasePanel.bgmCustomOption(customBgm.name)}
                      </option>
                    )}
                  </select>
                </div>

                <button
                  onClick={() => setShowcaseHideHud(true)}
                  className={moduleBtn(false)}
                  title={t.showcaseDock.hidePanelsTitle}
                >
                  <Maximize2 size={12} /> {t.showcaseDock.hidePanels}
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {/* === サイドバー：設計モード時はオブジェクト・地面インスペクター / 鑑賞モード時はドローン＆モーション制御 === */}
        {!(studioMode === 'showcase' && showcaseHideHud) && (
        <aside className="w-80 bg-[#141519] border-x border-[#282b33] flex flex-col shrink-0 z-20 min-h-0">
          <div className="px-3 h-10 border-b border-[#282b33] bg-[#191b20] flex items-center justify-between">
            <h2 className="text-[11px] font-semibold tracking-[0.08em] text-[#d6dae2] flex items-center gap-2">
              {studioMode === 'showcase' ? (
                <Video size={13} className="text-[#d97706]" />
              ) : (
                <Layers size={13} className="text-[#9ca3af]" />
              )}
              {studioMode === 'showcase' ? t.sidebar.showcaseTitle : t.sidebar.studioTitle}
            </h2>
            <button
              onClick={() => setSidebarPos(sidebarPos === 'right' ? 'left' : 'right')}
              className="p-1.5 bg-[#1f2228] hover:bg-[#2a2e36] border border-[#303540] rounded-[2px] text-[#9ca3af] hover:text-[#f3f4f6] transition-colors cursor-pointer"
              title={t.sidebar.toggleSideTitle}
            >
              {sidebarPos === 'right' ? <PanelLeft size={14} /> : <PanelRight size={14} />}
            </button>
          </div>

          {studioMode === 'edit' ? (
          <>
          {/* サイドバートップ切替タブ（オブジェクト管理 / 地面カスタマイズ） */}
          <div className="grid grid-cols-2 gap-1 p-1.5 bg-[#101216] border-b border-[#282b33] shrink-0">
            <button
              onClick={() => setSidebarTab('objects')}
              className={`h-7 text-[11px] font-medium rounded-[2px] border transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                sidebarTab === 'objects'
                  ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#525866] border-b-2 border-b-[#d97706]'
                  : 'bg-[#17191e] text-[#9ca3af] hover:text-[#e5e7eb] border-[#272a32]'
              }`}
            >
              <span>{t.sidebar.tabObjects}</span>
              <span className="font-mono tabular-nums text-[10px] text-[#d97706]">{objects.length}</span>
            </button>
            <button
              onClick={() => setSidebarTab('ground')}
              className={`h-7 text-[11px] font-medium rounded-[2px] border transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                sidebarTab === 'ground'
                  ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#525866] border-b-2 border-b-[#d97706]'
                  : 'bg-[#17191e] text-[#9ca3af] hover:text-[#e5e7eb] border-[#272a32]'
              }`}
            >
              <span>{t.sidebar.tabGround}</span>
              {groundTileCount > 0 && (
                <span className="font-mono tabular-nums text-[10px] text-[#d97706]">{groundTileCount}</span>
              )}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 dark-scrollbar flex flex-col gap-4 bg-[#121317]">
            {sidebarTab === 'objects' ? (
              <>
                {/* 選択中の対象 クイック操作＋パラメータ調整モジュール（単体・複数対応） */}
                <div className="bg-[#181a1f] border border-[#2b2e37] rounded-[2px] p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
                  <div className="flex items-center justify-between mb-2 gap-1.5">
                    <span className="text-[10px] font-semibold tracking-wider text-[#8e95a2]">
                      {selectedObjects.length > 1
                        ? t.inspector.multiSelected(selectedObjects.length)
                        : t.inspector.selectedObject}
                    </span>
                    <div className="flex items-center gap-1">
                      {selectedObjects.length > 0 && objects.length > selectedObjects.length && (
                        <button
                          onClick={lockAllExceptSelected}
                          className="px-1.5 h-5 text-[10px] bg-[#1e1c16] hover:bg-[#2b271d] text-[#e2c285] border border-[#3a3629] rounded-[2px] cursor-pointer flex items-center gap-1"
                          title={t.inspector.lockOthersTitle}
                        >
                          <Lock size={9} /> {t.inspector.lockOthers}
                        </button>
                      )}
                      {selectedObj && (
                        <>
                          <button
                            onClick={() => toggleLockObjects([selectedObj.id])}
                            className={`px-1.5 h-5 text-[10px] rounded-[2px] border cursor-pointer flex items-center gap-1 ${
                              selectedObj.locked
                                ? 'bg-[#2b2314] text-[#f59e0b] border-[#664b1e]'
                                : 'bg-[#1f2228] text-[#9ca3af] hover:text-[#f3f4f6] border-[#323742]'
                            }`}
                            title={selectedObj.locked ? t.inspector.unlockTitle : t.inspector.lockTitle}
                          >
                            {selectedObj.locked ? <Lock size={9} /> : <Unlock size={9} />}
                            {selectedObj.locked ? t.inspector.locked : t.inspector.lock}
                          </button>
                          <span className="text-[10px] font-mono tabular-nums text-[#d97706]">
                            #{String(objects.indexOf(selectedObj) + 1).padStart(2, '0')}
                          </span>
                        </>
                      )}
                      {selectedObjects.length >= 1 && (
                        <button
                          onClick={() => setSelectedIds([])}
                          className="px-1.5 h-5 text-[10px] bg-[#1f2228] hover:bg-[#2a2e36] text-[#9ca3af] hover:text-[#f3f4f6] border border-[#323742] rounded-[2px] cursor-pointer"
                          title={t.inspector.clearSelTitle}
                        >
                          {t.inspector.clearSel}
                        </button>
                      )}
                    </div>
                  </div>

                  {selectedObj ? (() => {
                    const rotDeg = ((Math.round((selectedObj.rotation[1] * 180) / Math.PI) % 360) + 360) % 360;
                    const isLocked = Boolean(selectedObj.locked);
                    return (
                      <div className="flex flex-col gap-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#eef0f3]">{itemNames[selectedObj.type]}</span>
                          <span className="text-[11px] font-mono tabular-nums text-[#9ca3af]">
                            X {selectedObj.position[0].toFixed(1)} · Y {selectedObj.position[1].toFixed(2)} · Z {selectedObj.position[2].toFixed(1)}
                          </span>
                        </div>

                        {isLocked && (
                          <div className="px-2 py-1 bg-[#221c12] border border-[#523f1e] rounded-[2px] flex items-center justify-between text-[10px] text-[#e2b96f]">
                            <span>{t.inspector.lockedBanner}</span>
                            <button
                              onClick={() => toggleLockObjects([selectedObj.id], false)}
                              className="px-1.5 py-0.5 bg-[#2d2517] hover:bg-[#3a2f1d] border border-[#664e26] rounded-[2px] text-[#fbbf24] cursor-pointer"
                            >
                              {t.inspector.unlockBtn}
                            </button>
                          </div>
                        )}

                        <div className={`flex flex-col gap-2 py-2 border-y border-[#24272f] ${isLocked ? 'opacity-45 pointer-events-none' : ''}`}>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-[#9ca3af] font-medium whitespace-nowrap w-11">{t.inspector.elevation}</span>
                            <input
                              type="range"
                              disabled={isLocked}
                              onPointerDown={() => {
                                if (!gestureSnapshotRef.current) gestureSnapshotRef.current = present;
                              }}
                              onPointerUp={() => finishDragGesture()}
                              onBlur={() => finishDragGesture()}
                              min="-1.0"
                              max="8.0"
                              step="0.05"
                              value={selectedObj.position[1]}
                              onChange={(e) => {
                                const newY = parseFloat(e.target.value);
                                dispatchHistory({
                                  type: 'TRANSIENT',
                                  next: {
                                    ...present,
                                    objects: objects.map((o) =>
                                      o.id === selectedObj.id
                                        ? { ...o, position: [o.position[0], newY, o.position[2]] }
                                        : o
                                    ),
                                  },
                                });
                              }}
                              className="industrial-slider flex-1"
                            />
                            <span className="text-[11px] text-[#cfd4dc] font-mono tabular-nums w-11 text-right">
                              {selectedObj.position[1].toFixed(2)}m
                            </span>
                            <button
                              disabled={isLocked}
                              onClick={() => {
                                if (Math.abs(selectedObj.position[1]) < 0.001) return;
                                dispatchHistory({
                                  type: 'COMMIT',
                                  next: {
                                    ...present,
                                    objects: objects.map((o) =>
                                      o.id === selectedObj.id
                                        ? { ...o, position: [o.position[0], 0, o.position[2]] }
                                        : o
                                    ),
                                  },
                                });
                              }}
                              className="px-1.5 h-5 text-[10px] font-mono bg-[#1f2228] hover:bg-[#2a2e36] text-[#cfd4dc] border border-[#323742] rounded-[2px] cursor-pointer shrink-0"
                              title={t.inspector.resetZeroTitle}
                            >
                              0m
                            </button>
                          </div>

                          <div className="flex items-center gap-2.5">
                            <span className="text-[10px] text-[#9ca3af] font-medium whitespace-nowrap w-11">{t.inspector.scale}</span>
                            <input
                              type="range"
                              disabled={isLocked}
                              onPointerDown={() => {
                                if (!gestureSnapshotRef.current) gestureSnapshotRef.current = present;
                              }}
                              onPointerUp={() => finishDragGesture()}
                              onBlur={() => finishDragGesture()}
                              min="0.2"
                              max="5.0"
                              step="0.1"
                              value={selectedObj.scale}
                              onChange={(e) => {
                                const newScale = parseFloat(e.target.value);
                                dispatchHistory({
                                  type: 'TRANSIENT',
                                  next: {
                                    ...present,
                                    objects: objects.map((o) =>
                                      o.id === selectedObj.id ? { ...o, scale: newScale } : o
                                    ),
                                  },
                                });
                              }}
                              className="industrial-slider flex-1"
                            />
                            <span className="text-[11px] text-[#cfd4dc] font-mono tabular-nums w-9 text-right">
                              {selectedObj.scale.toFixed(1)}
                            </span>
                          </div>

                          {(selectedObj.type === 'namakoWall' || selectedObj.type === 'bukeYashiki' || selectedObj.type === 'suiro') && (() => {
                            const isYashiki = selectedObj.type === 'bukeYashiki';
                            const isSuiro = selectedObj.type === 'suiro';
                            const curLen = isYashiki
                              ? getBukeYashikiLength(selectedObj)
                              : isSuiro
                                ? getSuiroLength(selectedObj)
                                : getNamakoLength(selectedObj);
                            return (
                              <div className="flex items-center gap-2.5">
                                <span className="text-[10px] text-[#9ca3af] font-medium whitespace-nowrap w-11">
                                  {isSuiro ? t.inspector.length : t.inspector.width}
                                </span>
                                <input
                                  type="range"
                                  disabled={isLocked}
                                  onPointerDown={() => {
                                    if (!gestureSnapshotRef.current) gestureSnapshotRef.current = present;
                                  }}
                                  onPointerUp={() => finishDragGesture()}
                                  onBlur={() => finishDragGesture()}
                                  min={isYashiki ? '5.6' : '2.0'}
                                  max="24.0"
                                  step={isYashiki ? '0.2' : '0.5'}
                                  value={curLen}
                                  onChange={(e) => {
                                    const newLen = parseFloat(e.target.value);
                                    dispatchHistory({
                                      type: 'TRANSIENT',
                                      next: {
                                        ...present,
                                        objects: objects.map((o) =>
                                          o.id === selectedObj.id ? { ...o, length: newLen } : o
                                        ),
                                      },
                                    });
                                  }}
                                  className="industrial-slider flex-1"
                                />
                                <span className="text-[11px] text-[#cfd4dc] font-mono tabular-nums w-9 text-right">
                                  {curLen.toFixed(1)}m
                                </span>
                              </div>
                            );
                          })()}

                          <div className="flex items-center gap-2.5">
                            <span className="text-[10px] text-[#9ca3af] font-medium whitespace-nowrap w-11">{t.inspector.heightScale}</span>
                            <input
                              type="range"
                              disabled={isLocked}
                              onPointerDown={() => {
                                if (!gestureSnapshotRef.current) gestureSnapshotRef.current = present;
                              }}
                              onPointerUp={() => finishDragGesture()}
                              onBlur={() => finishDragGesture()}
                              min="0.1"
                              max="3.0"
                              step="0.1"
                              value={selectedObj.heightScale ?? 1.0}
                              onChange={(e) => {
                                const newHS = parseFloat(e.target.value);
                                dispatchHistory({
                                  type: 'TRANSIENT',
                                  next: {
                                    ...present,
                                    objects: objects.map((o) =>
                                      o.id === selectedObj.id ? { ...o, heightScale: newHS } : o
                                    ),
                                  },
                                });
                              }}
                              className="industrial-slider flex-1"
                            />
                            <span className="text-[11px] text-[#cfd4dc] font-mono tabular-nums w-9 text-right">
                              {(selectedObj.heightScale ?? 1.0).toFixed(1)}
                            </span>
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-2.5">
                              <span className="text-[10px] text-[#9ca3af] font-medium whitespace-nowrap w-11">{t.inspector.rotation}</span>
                              <input
                                type="range"
                                disabled={isLocked}
                                onPointerDown={() => {
                                  if (!gestureSnapshotRef.current) gestureSnapshotRef.current = present;
                                }}
                                onPointerUp={() => finishDragGesture()}
                                onBlur={() => finishDragGesture()}
                                min="0"
                                max="360"
                                step="1"
                                value={rotDeg}
                                onChange={(e) => {
                                  const newRot = (parseFloat(e.target.value) * Math.PI) / 180;
                                  dispatchHistory({
                                    type: 'TRANSIENT',
                                    next: {
                                      ...present,
                                      objects: objects.map((o) =>
                                        o.id === selectedObj.id
                                          ? { ...o, rotation: [o.rotation[0], newRot, o.rotation[2]] }
                                          : o
                                      ),
                                    },
                                  });
                                }}
                                className="industrial-slider flex-1"
                              />
                              <span className="text-[11px] text-[#cfd4dc] font-mono tabular-nums w-9 text-right">
                                {rotDeg}°
                              </span>
                            </div>

                            <div className="flex items-center justify-end gap-1">
                              <button
                                disabled={isLocked}
                                onClick={() => {
                                  const nextDeg = (rotDeg + 270) % 360;
                                  const nextRot = (nextDeg * Math.PI) / 180;
                                  dispatchHistory({
                                    type: 'COMMIT',
                                    next: {
                                      ...present,
                                      objects: objects.map((o) =>
                                        o.id === selectedObj.id
                                          ? { ...o, rotation: [o.rotation[0], nextRot, o.rotation[2]] }
                                          : o
                                      ),
                                    },
                                  });
                                }}
                                className="px-2 h-6 text-[10px] font-mono bg-[#1f2228] hover:bg-[#2a2e36] text-[#cfd4dc] border border-[#323742] rounded-[2px] cursor-pointer disabled:opacity-35 disabled:pointer-events-none"
                                title="-90° (Shift+R)"
                              >
                                -90°
                              </button>
                              <button
                                disabled={isLocked}
                                onClick={() => {
                                  const snappedDeg = (Math.round(rotDeg / 90) * 90) % 360;
                                  const nextRot = (snappedDeg * Math.PI) / 180;
                                  dispatchHistory({
                                    type: 'COMMIT',
                                    next: {
                                      ...present,
                                      objects: objects.map((o) =>
                                        o.id === selectedObj.id
                                          ? { ...o, rotation: [o.rotation[0], nextRot, o.rotation[2]] }
                                          : o
                                      ),
                                    },
                                  });
                                }}
                                className="px-2 h-6 text-[10px] bg-[#1f2228] hover:bg-[#2a2e36] text-[#cfd4dc] border border-[#323742] rounded-[2px] cursor-pointer disabled:opacity-35 disabled:pointer-events-none"
                                title={t.inspector.snap90Title}
                              >
                                {t.inspector.snap90}
                              </button>
                              <button
                                disabled={isLocked}
                                onClick={() => {
                                  const nextDeg = (rotDeg + 90) % 360;
                                  const nextRot = (nextDeg * Math.PI) / 180;
                                  dispatchHistory({
                                    type: 'COMMIT',
                                    next: {
                                      ...present,
                                      objects: objects.map((o) =>
                                        o.id === selectedObj.id
                                          ? { ...o, rotation: [o.rotation[0], nextRot, o.rotation[2]] }
                                          : o
                                      ),
                                    },
                                  });
                                }}
                                className="px-2 h-6 text-[10px] font-mono bg-[#1f2228] hover:bg-[#2a2e36] text-[#cfd4dc] border border-[#323742] rounded-[2px] cursor-pointer disabled:opacity-35 disabled:pointer-events-none"
                                title="+90° (R)"
                              >
                                +90°
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={() => duplicateObject(selectedObj)}
                            className="flex items-center justify-center gap-1.5 h-7 text-[11px] font-medium bg-[#22252c] hover:bg-[#2c303a] text-[#dce0e6] border border-[#343944] rounded-[2px] transition-colors cursor-pointer"
                          >
                            <Copy size={12} /> {t.inspector.duplicate}
                          </button>
                          <button
                            onClick={() => deleteObject(selectedObj.id)}
                            disabled={isLocked}
                            className="flex items-center justify-center gap-1.5 h-7 text-[11px] font-medium bg-[#271818] hover:bg-[#3a2121] text-[#eab0b0] border border-[#4e2d2d] rounded-[2px] transition-colors cursor-pointer disabled:opacity-35 disabled:pointer-events-none"
                          >
                            <Trash2 size={12} /> {t.inspector.deleteBtn}
                          </button>
                        </div>
                      </div>
                    );
                  })() : selectedObjects.length > 1 ? (() => {
                    const lockedSelCount = selectedObjects.filter((o) => o.locked).length;
                    const unlockedSelCount = selectedObjects.length - lockedSelCount;
                    const allLocked = unlockedSelCount === 0;
                    return (
                      <div className="flex flex-col gap-2.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#cfd4dc]">
                            {t.inspector.movablePrefix} <strong className="font-mono text-[#d97706]">{t.inspector.countUnit(unlockedSelCount)}</strong>
                            {lockedSelCount > 0 && (
                              <span className="text-[#8e95a2] ml-1.5">{t.inspector.lockedInline(lockedSelCount)}</span>
                            )}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#8e95a2] leading-relaxed">
                          {t.inspector.multiDragHint(unlockedSelCount)}
                        </div>

                        <div className="flex flex-col gap-2 py-2 border-y border-[#24272f]">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10px] text-[#9ca3af] font-medium whitespace-nowrap">{t.inspector.batchHeight}</span>
                            <div className="flex items-center gap-1 flex-wrap justify-end">
                              <button
                                disabled={allLocked}
                                onClick={() => adjustSelectedHeight(-0.5)}
                                className="px-1.5 h-6 text-[10px] font-mono bg-[#1f2228] hover:bg-[#2a2e36] text-[#cfd4dc] border border-[#323742] rounded-[2px] cursor-pointer disabled:opacity-35"
                              >
                                -0.5m
                              </button>
                              <button
                                disabled={allLocked}
                                onClick={() => adjustSelectedHeight(-0.1)}
                                className="px-1.5 h-6 text-[10px] font-mono bg-[#1f2228] hover:bg-[#2a2e36] text-[#cfd4dc] border border-[#323742] rounded-[2px] cursor-pointer disabled:opacity-35"
                              >
                                -0.1m
                              </button>
                              <button
                                disabled={allLocked}
                                onClick={() => adjustSelectedHeight(0.1)}
                                className="px-1.5 h-6 text-[10px] font-mono bg-[#1f2228] hover:bg-[#2a2e36] text-[#cfd4dc] border border-[#323742] rounded-[2px] cursor-pointer disabled:opacity-35"
                              >
                                +0.1m
                              </button>
                              <button
                                disabled={allLocked}
                                onClick={() => adjustSelectedHeight(0.5)}
                                className="px-1.5 h-6 text-[10px] font-mono bg-[#1f2228] hover:bg-[#2a2e36] text-[#cfd4dc] border border-[#323742] rounded-[2px] cursor-pointer disabled:opacity-35"
                              >
                                +0.5m
                              </button>
                              <button
                                disabled={allLocked}
                                onClick={() => adjustSelectedHeight('zero')}
                                className="px-1.5 h-6 text-[10px] font-mono bg-[#1f2228] hover:bg-[#2a2e36] text-[#cfd4dc] border border-[#323742] rounded-[2px] cursor-pointer disabled:opacity-35"
                                title={t.inspector.resetAllZeroTitle}
                              >
                                0m
                              </button>
                              <button
                                disabled={allLocked}
                                onClick={snapSelectedToSurface}
                                className="px-1.5 h-6 text-[10px] bg-[#222018] hover:bg-[#2f2b1d] text-[#e2c285] border border-[#4a4129] rounded-[2px] cursor-pointer disabled:opacity-35"
                                title={t.inspector.toSurfaceTitle}
                              >
                                {t.inspector.toSurface}
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10px] text-[#9ca3af] font-medium whitespace-nowrap">{t.inspector.batchRotate}</span>
                            <div className="flex items-center gap-1">
                              <button
                                disabled={allLocked}
                                onClick={() => rotateSelectedGroup(-90)}
                                className="px-2.5 h-6 text-[10px] font-mono bg-[#1f2228] hover:bg-[#2a2e36] text-[#cfd4dc] border border-[#323742] rounded-[2px] cursor-pointer disabled:opacity-35"
                              >
                                -90°
                              </button>
                              <button
                                disabled={allLocked}
                                onClick={() => rotateSelectedGroup(90)}
                                className="px-2.5 h-6 text-[10px] font-mono bg-[#1f2228] hover:bg-[#2a2e36] text-[#cfd4dc] border border-[#323742] rounded-[2px] cursor-pointer disabled:opacity-35"
                              >
                                +90°
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            onClick={duplicateSelectedObjects}
                            className="flex items-center justify-center gap-1 h-7 text-[11px] font-medium bg-[#22252c] hover:bg-[#2c303a] text-[#dce0e6] border border-[#343944] rounded-[2px] transition-colors cursor-pointer"
                          >
                            <Copy size={11} /> {t.inspector.duplicate}
                          </button>
                          <button
                            onClick={() => toggleLockObjects(selectedIds, !allLocked)}
                            className="flex items-center justify-center gap-1 h-7 text-[11px] font-medium bg-[#1e1c16] hover:bg-[#2b271d] text-[#e2c285] border border-[#3a3629] rounded-[2px] transition-colors cursor-pointer"
                          >
                            {allLocked ? <Unlock size={11} /> : <Lock size={11} />}
                            {allLocked ? t.inspector.unlockBtn : t.inspector.lock}
                          </button>
                          <button
                            onClick={deleteSelectedObjects}
                            disabled={allLocked}
                            className="flex items-center justify-center gap-1 h-7 text-[11px] font-medium bg-[#271818] hover:bg-[#3a2121] text-[#eab0b0] border border-[#4e2d2d] rounded-[2px] transition-colors cursor-pointer disabled:opacity-35 disabled:pointer-events-none"
                          >
                            <Trash2 size={11} /> {t.inspector.deleteBtn}
                          </button>
                        </div>
                      </div>
                    );
                  })() : (
                    <div className="text-[11px] text-[#6d7480] py-1 leading-relaxed">
                      {t.inspector.emptySelectionHint}
                    </div>
                  )}
                </div>

                {/* 種類別タブ＆グループ管理リスト */}
                {objects.length > 0 ? (
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[10px] font-semibold text-[#8e95a2] tracking-wider">
                        {t.inspector.groupedHeading} <span className="font-mono tabular-nums text-[#cfd4dc] ml-1">({objects.length})</span>
                      </h3>
                      {activeTab === 'all' && groupedTypes.length > 1 && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              const next: Partial<Record<ObjType, boolean>> = {};
                              (Object.keys(ITEM_NAMES) as ObjType[]).forEach((t) => {
                                next[t] = false;
                              });
                              setCollapsedGroups(next);
                            }}
                            className="px-1.5 py-0.5 text-[10px] bg-[#1a1c21] hover:bg-[#24272e] text-[#9ca3af] hover:text-[#e5e7eb] border border-[#2b2e37] rounded-[2px] cursor-pointer"
                          >
                            {t.inspector.expandAll}
                          </button>
                          <button
                            onClick={() => setCollapsedGroups({})}
                            className="px-1.5 py-0.5 text-[10px] bg-[#1a1c21] hover:bg-[#24272e] text-[#9ca3af] hover:text-[#e5e7eb] border border-[#2b2e37] rounded-[2px] cursor-pointer"
                          >
                            {t.inspector.collapseAll}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* 種類別フィルタタブ */}
                    <div className="flex flex-wrap gap-1 bg-[#0e1013] p-1 border border-[#24272f] rounded-[2px]">
                      <button
                        onClick={() => setActiveTab('all')}
                        className={`px-2 py-1 text-[10px] font-medium rounded-[2px] border transition-colors cursor-pointer ${
                          activeTab === 'all'
                            ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#525866] border-b-2 border-b-[#d97706]'
                            : 'bg-[#17191e] text-[#9ca3af] hover:text-[#e5e7eb] border-[#272a32]'
                        }`}
                      >
                        {t.inspector.allTab} <span className="font-mono tabular-nums ml-0.5">{objects.length}</span>
                      </button>
                      {groupedTypes.map(([type, list]) => (
                        <button
                          key={type}
                          onClick={() => setActiveTab(activeTab === type ? 'all' : type)}
                          className={`px-2 py-1 text-[10px] font-medium rounded-[2px] border transition-colors cursor-pointer ${
                            activeTab === type
                              ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#525866] border-b-2 border-b-[#d97706]'
                              : 'bg-[#17191e] text-[#9ca3af] hover:text-[#e5e7eb] border-[#272a32]'
                          }`}
                        >
                          {itemNames[type]} <span className="font-mono tabular-nums text-[#d97706] ml-0.5">{list.length}</span>
                        </button>
                      ))}
                    </div>

                    {/* グループ別アコーディオン一覧 */}
                    <div className="flex flex-col gap-2">
                      {groupedTypes
                        .filter(([type]) => activeTab === 'all' || activeTab === type)
                        .map(([type, list]) => {
                          const isCollapsed = activeTab === 'all' && (collapsedGroups[type] ?? true);
                          const allGroupLocked = list.every((o) => o.locked);

                          return (
                            <div
                              key={type}
                              className="border border-[#272a32] rounded-[2px] bg-[#15171c] overflow-hidden"
                            >
                              {/* グループヘッダー */}
                              <div
                                onClick={() => {
                                  if (activeTab !== 'all') return;
                                  setCollapsedGroups((prev) => ({
                                    ...prev,
                                    [type]: !(prev[type] ?? true),
                                  }));
                                }}
                                className={`w-full px-2.5 py-1.5 bg-[#1b1d23] flex items-center justify-between text-left border-b ${
                                  isCollapsed ? 'border-transparent' : 'border-[#262932]'
                                } ${activeTab === 'all' ? 'hover:bg-[#22252d] cursor-pointer' : 'cursor-default'}`}
                              >
                                <div className="flex items-center gap-1.5">
                                  {activeTab === 'all' &&
                                    (isCollapsed ? (
                                      <ChevronRight size={13} className="text-[#8e95a2]" />
                                    ) : (
                                      <ChevronDown size={13} className="text-[#8e95a2]" />
                                    ))}
                                  <span className="text-[11px] font-semibold text-[#e5e7eb]">
                                    {itemNames[type]}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const ids = list.map((o) => o.id);
                                      setSelectedIds((prev) =>
                                        e.shiftKey ? Array.from(new Set([...prev, ...ids])) : ids
                                      );
                                    }}
                                    className="px-1.5 py-0.5 text-[9px] bg-[#22252d] hover:bg-[#2e323c] text-[#cfd4dc] border border-[#323742] rounded-[2px] cursor-pointer"
                                    title={t.inspector.selectAllTitle}
                                  >
                                    {t.inspector.selectAllBtn}
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleLockObjects(
                                        list.map((o) => o.id),
                                        !allGroupLocked
                                      );
                                    }}
                                    className={`p-1 rounded-[2px] border cursor-pointer ${
                                      allGroupLocked
                                        ? 'bg-[#2b2314] border-[#664b1e] text-[#f59e0b]'
                                        : 'bg-[#22252d] hover:bg-[#2e323c] border-[#323742] text-[#9ca3af] hover:text-[#e5e7eb]'
                                    }`}
                                    title={allGroupLocked ? t.inspector.groupUnlockTitle : t.inspector.groupLockTitle}
                                  >
                                    {allGroupLocked ? <Lock size={10} /> : <Unlock size={10} />}
                                  </button>
                                  <span className="text-[10px] font-mono tabular-nums text-[#d97706] font-semibold min-w-[26px] text-right">
                                    {t.inspector.groupCountUnit(list.length)}
                                  </span>
                                </div>
                              </div>

                              {/* グループ内の個別アイテム */}
                              {!isCollapsed && (
                                <div className="divide-y divide-[#20232b]">
                                  {list.map((obj, idxInGroup) => {
                                    const isSel = selectedIdSet.has(obj.id);
                                    const isDrag = obj.id === draggingId || (Boolean(draggingId) && isSel && !obj.locked);
                                    const rotDeg = ((Math.round((obj.rotation[1] * 180) / Math.PI) % 360) + 360) % 360;

                                    return (
                                      <div
                                        key={obj.id}
                                        onClick={(e) => {
                                          if (e.shiftKey) {
                                            setSelectedIds((prev) =>
                                              prev.includes(obj.id)
                                                ? prev.filter((id) => id !== obj.id)
                                                : [...prev, obj.id]
                                            );
                                          } else {
                                            setSelectedIds((prev) =>
                                              prev.length === 1 && prev[0] === obj.id ? [] : [obj.id]
                                            );
                                          }
                                        }}
                                        className={`px-2.5 py-2 transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                          isSel
                                            ? 'bg-[#23211b] shadow-[inset_2px_0_0_#d97706]'
                                            : isDrag
                                              ? 'bg-[#1c2128]'
                                              : 'hover:bg-[#1a1c22]'
                                        }`}
                                      >
                                        <div className="min-w-0 flex flex-col gap-0.5">
                                          <div className="flex items-center gap-1.5">
                                            <span className="text-[11px] font-mono tabular-nums font-semibold text-[#d97706]">
                                              #{String(idxInGroup + 1).padStart(2, '0')}
                                            </span>
                                            {obj.locked && (
                                              <Lock size={10} className="text-[#f59e0b] shrink-0" />
                                            )}
                                            <span className="text-[11px] font-mono tabular-nums text-[#cfd4dc]">
                                              {obj.type === 'namakoWall'
                                                ? `W ${getNamakoLength(obj).toFixed(1)}m · H ${(obj.heightScale ?? 1.0).toFixed(1)} · ${rotDeg}°`
                                                : obj.type === 'bukeYashiki'
                                                  ? `W ${getBukeYashikiLength(obj).toFixed(1)}m · H ${(obj.heightScale ?? 1.0).toFixed(1)} · ${rotDeg}°`
                                                  : obj.type === 'suiro'
                                                    ? `L ${getSuiroLength(obj).toFixed(1)}m · H ${(obj.heightScale ?? 1.0).toFixed(1)} · ${rotDeg}°`
                                                    : `S ${obj.scale.toFixed(1)} · H ${(obj.heightScale ?? 1.0).toFixed(1)} · ${rotDeg}°`}
                                            </span>
                                          </div>
                                          <div className="text-[10px] font-mono tabular-nums text-[#7c8390]">
                                            X {obj.position[0].toFixed(1)} / Y {obj.position[1].toFixed(2)} / Z {obj.position[2].toFixed(1)}
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              toggleLockObjects([obj.id]);
                                            }}
                                            className={`p-1 border rounded-[2px] transition-colors cursor-pointer ${
                                              obj.locked
                                                ? 'bg-[#2b2314] border-[#664b1e] text-[#f59e0b] hover:bg-[#382d19]'
                                                : 'bg-[#1f2228] hover:bg-[#2c303a] border-[#2f343f] text-[#8e95a2] hover:text-[#f3f4f6]'
                                            }`}
                                            title={obj.locked ? t.inspector.unlockTitle : t.inspector.lockTitle}
                                          >
                                            {obj.locked ? <Lock size={12} /> : <Unlock size={12} />}
                                          </button>
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              duplicateObject(obj);
                                            }}
                                            className="p-1 bg-[#1f2228] hover:bg-[#2c303a] border border-[#2f343f] rounded-[2px] text-[#9ca3af] hover:text-[#f3f4f6] transition-colors cursor-pointer"
                                            title={t.inspector.duplicate}
                                          >
                                            <Copy size={12} />
                                          </button>
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              deleteObject(obj.id);
                                            }}
                                            disabled={Boolean(obj.locked)}
                                            className="p-1 bg-[#221717] hover:bg-[#362020] border border-[#442a2a] rounded-[2px] text-[#c78d8d] hover:text-[#fca5a5] transition-colors cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
                                            title={obj.locked ? t.inspector.deleteLockedTitle : t.inspector.deleteBtn}
                                          >
                                            <Trash2 size={12} />
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  </div>
                ) : (
                  <div className="text-center text-[#6d7480] text-[11px] py-6 border border-dashed border-[#2b2e37] rounded-[2px] bg-[#15171b]">
                    {t.inspector.noObjects}
                  </div>
                )}
              </>
            ) : (
              /* === 地面カスタマイズパネル（全体調整＆部分ペイント） === */
              <div className="flex flex-col gap-3.5">
                {/* 1. 地面設定（選択中は選択範囲のみに適用・未選択時は全体の下地ベースに適用） */}
                {(() => {
                  const hasSelection = selectedTileStats.count > 0;
                  const activeTex = hasSelection ? selectedTileStats.commonTexture : groundConfig.texture;
                  const activeColor = hasSelection
                    ? (selectedTileStats.commonColor ?? groundConfig.color)
                    : groundConfig.color;
                  const activeBrightness = hasSelection
                    ? (selectedTileStats.commonBrightness ?? groundConfig.brightness)
                    : groundConfig.brightness;
                  const activeElev = hasSelection
                    ? (selectedTileStats.isUniformElev
                        ? selectedTileStats.minElev
                        : Math.round(selectedTileStats.avgElev * 5) / 5)
                    : (groundConfig.elevation ?? 0);

                  return (
                    <div
                      className={`bg-[#181a1f] rounded-[2px] p-2.5 flex flex-col gap-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] border ${
                        hasSelection ? 'border-[#6b4f21]' : 'border-[#2b2e37]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`text-[10px] font-semibold tracking-wider ${
                            hasSelection ? 'text-[#f59e0b]' : 'text-[#8e95a2]'
                          }`}
                        >
                          {hasSelection
                            ? t.ground.selectionTargetHeading(selectedTileStats.count)
                            : t.ground.baseHeading}
                        </span>
                        {hasSelection ? (
                          <button
                            onClick={clearSelectedTiles}
                            className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] bg-[#1e2128] hover:bg-[#272b34] text-[#cfd4dc] hover:text-[#f3f4f6] border border-[#353a46] rounded-[2px] cursor-pointer"
                          >
                            {t.ground.clearSelection}
                          </button>
                        ) : (
                          <button
                            onClick={resetGroundConfig}
                            className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] bg-[#1e2128] hover:bg-[#272b34] text-[#9ca3af] hover:text-[#e5e7eb] border border-[#2e323c] rounded-[2px] cursor-pointer"
                            title={t.ground.resetTitle}
                          >
                            <RotateCcw size={10} /> {t.ground.reset}
                          </button>
                        )}
                      </div>

                      {/* 質感選択 */}
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] text-[#9ca3af] font-medium">{t.ground.texture}</span>
                        <div className="grid grid-cols-3 gap-1">
                          {GROUND_KINDS.map((kind) => (
                            <button
                              key={kind}
                              onClick={() => {
                                if (hasSelection) {
                                  updateSelectedTiles((tile) => ({ ...tile, texture: kind }), true);
                                } else {
                                  commitGroundConfig({ texture: kind });
                                }
                              }}
                              className={`h-7 text-[11px] font-medium rounded-[2px] border transition-colors cursor-pointer ${
                                activeTex === kind
                                  ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#525866] border-b-2 border-b-[#d97706]'
                                  : 'bg-[#13151a] text-[#9ca3af] hover:text-[#e5e7eb] border-[#262932]'
                              }`}
                            >
                              {groundTextureLabels[kind]}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* 色調スウォッチ＆カラーピッカー */}
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-[#9ca3af] font-medium">{t.ground.color}</span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] uppercase">
                              {hasSelection && selectedTileStats.commonColor === null ? 'MIXED' : activeColor}
                            </span>
                            <input
                              type="color"
                              value={activeColor}
                              onPointerDown={() => {
                                if (!gestureSnapshotRef.current) gestureSnapshotRef.current = present;
                              }}
                              onBlur={() => finishDragGesture(hasSelection)}
                              onChange={(e) => {
                                const nextColor = e.target.value;
                                if (hasSelection) {
                                  updateSelectedTiles((tile) => ({ ...tile, color: nextColor }), false);
                                } else {
                                  dispatchHistory({
                                    type: 'TRANSIENT',
                                    next: {
                                      ...present,
                                      groundConfig: { ...groundConfig, color: nextColor },
                                    },
                                  });
                                }
                              }}
                              className="w-5 h-5 rounded-[2px] border border-[#3a3f4a] bg-transparent cursor-pointer"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {GROUND_COLOR_SWATCHES_I18N.map((sw) => {
                            const active = hasSelection
                              ? selectedTileStats.commonColor === sw.color.toLowerCase()
                              : groundConfig.color.toLowerCase() === sw.color.toLowerCase();
                            return (
                              <button
                                key={sw.color}
                                onClick={() => {
                                  if (hasSelection) {
                                    updateSelectedTiles((tile) => ({ ...tile, color: sw.color }), true);
                                  } else {
                                    commitGroundConfig({ color: sw.color });
                                  }
                                }}
                                className={`flex items-center gap-1.5 px-1.5 h-6 text-[10px] rounded-[2px] border transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#d97706]'
                                    : 'bg-[#13151a] text-[#a5abb6] hover:text-[#e5e7eb] border-[#262932]'
                                }`}
                                title={sw[lang]}
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-[1px] border border-black/40 shrink-0"
                                  style={{ backgroundColor: sw.color }}
                                />
                                <span className="truncate">{sw[lang]}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* 明るさスライダー */}
                      <div className="flex items-center gap-2.5 pt-1 border-t border-[#24272f]">
                        <span className="text-[10px] text-[#9ca3af] font-medium whitespace-nowrap w-10">{t.ground.brightness}</span>
                        <input
                          type="range"
                          onPointerDown={() => {
                            if (!gestureSnapshotRef.current) gestureSnapshotRef.current = present;
                          }}
                          onPointerUp={() => finishDragGesture(hasSelection)}
                          onBlur={() => finishDragGesture(hasSelection)}
                          min="0.3"
                          max="1.6"
                          step="0.05"
                          value={activeBrightness}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (hasSelection) {
                              updateSelectedTiles((tile) => ({ ...tile, brightness: val }), false);
                            } else {
                              dispatchHistory({
                                type: 'TRANSIENT',
                                next: {
                                  ...present,
                                  groundConfig: { ...groundConfig, brightness: val },
                                },
                              });
                            }
                          }}
                          className="industrial-slider flex-1"
                        />
                        <span className="text-[11px] text-[#cfd4dc] font-mono tabular-nums w-10 text-right">
                          {Math.round(activeBrightness * 100)}%
                        </span>
                      </div>

                      {/* 高さスライダー */}
                      <div className="flex items-center gap-2 pt-1 border-t border-[#24272f]">
                        <span className="text-[10px] text-[#9ca3af] font-medium whitespace-nowrap w-14">
                          {hasSelection ? t.ground.selectedHeight : t.ground.baseElevation}
                        </span>
                        <input
                          type="range"
                          onPointerDown={() => {
                            if (!gestureSnapshotRef.current) gestureSnapshotRef.current = present;
                          }}
                          onPointerUp={() => finishDragGesture(hasSelection)}
                          onBlur={() => finishDragGesture(hasSelection)}
                          min="0"
                          max="4.0"
                          step="0.2"
                          value={activeElev}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (hasSelection) {
                              updateSelectedTiles((tile) => ({ ...tile, elevation: val }), false);
                            } else {
                              dispatchHistory({
                                type: 'TRANSIENT',
                                next: {
                                  ...present,
                                  groundConfig: { ...groundConfig, elevation: val },
                                },
                              });
                            }
                          }}
                          className="industrial-slider flex-1"
                        />
                        <span className="text-[11px] text-[#cfd4dc] font-mono tabular-nums w-10 text-right">
                          {activeElev.toFixed(1)}m
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* 2. 部分カスタマイズ（エリア塗り分け・塀内選択） */}
                <div className="bg-[#181a1f] border border-[#2b2e37] rounded-[2px] p-2.5 flex flex-col gap-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold tracking-wider text-[#8e95a2]">{t.ground.localHeading}</span>
                    <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc]">
                      {t.ground.cellsCount(groundTileCount)}
                    </span>
                  </div>

                  {/* ペイント / 消しゴム / 範囲選択 / 塀の内側 切替 */}
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      onClick={() => {
                        setPlacingType(null);
                        setHoverPoint(null);
                        setEnclosureNotice(null);
                        setBrushTool('paint');
                        setGroundPaintMode(true);
                      }}
                      className={`h-7 text-[10px] font-medium rounded-[2px] border flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                        groundPaintMode && brushTool === 'paint'
                          ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#525866] border-b-2 border-b-[#d97706]'
                          : 'bg-[#13151a] text-[#a5abb6] hover:text-[#e5e7eb] border-[#282b33]'
                      }`}
                    >
                      <Paintbrush size={11} /> {t.ground.paintBtn}
                    </button>
                    <button
                      onClick={() => {
                        setPlacingType(null);
                        setHoverPoint(null);
                        setEnclosureNotice(null);
                        setBrushTool('erase');
                        setGroundPaintMode(true);
                      }}
                      className={`h-7 text-[10px] font-medium rounded-[2px] border flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                        groundPaintMode && brushTool === 'erase'
                          ? 'bg-[#2d1b1b] text-[#fca5a5] border-[#6b3434] border-b-2 border-b-[#ef4444]'
                          : 'bg-[#13151a] text-[#a5abb6] hover:text-[#e5e7eb] border-[#282b33]'
                      }`}
                    >
                      <Eraser size={11} /> {t.ground.eraserBtn}
                    </button>
                    <button
                      onClick={() => {
                        setPlacingType(null);
                        setHoverPoint(null);
                        setEnclosureNotice(null);
                        setBrushTool('select');
                        setGroundPaintMode(true);
                      }}
                      className={`h-7 text-[10px] font-medium rounded-[2px] border flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                        groundPaintMode && brushTool === 'select'
                          ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#525866] border-b-2 border-b-[#d97706]'
                          : 'bg-[#13151a] text-[#a5abb6] hover:text-[#e5e7eb] border-[#282b33]'
                      }`}
                    >
                      <MousePointer2 size={11} /> {t.ground.selectBtn}
                    </button>
                    <button
                      onClick={() => {
                        setPlacingType(null);
                        setHoverPoint(null);
                        setEnclosureNotice(null);
                        setBrushTool('enclosure');
                        setGroundPaintMode(true);
                      }}
                      className={`h-7 text-[10px] font-medium rounded-[2px] border flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                        groundPaintMode && brushTool === 'enclosure'
                          ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#525866] border-b-2 border-b-[#d97706]'
                          : 'bg-[#13151a] text-[#a5abb6] hover:text-[#e5e7eb] border-[#282b33]'
                      }`}
                    >
                      <Scan size={11} /> {t.ground.enclosureBtn}
                    </button>
                  </div>

                  {groundPaintMode && (
                    <button
                      onClick={() => {
                        setGroundPaintMode(false);
                        setHoverCell(null);
                      }}
                      className="h-7 text-[11px] font-medium rounded-[2px] border border-[#3a3f4a] bg-[#21242c] hover:bg-[#2a2e38] text-[#e5e7eb] transition-colors cursor-pointer"
                    >
                      {t.ground.backToSelectBtn}
                    </button>
                  )}

                  {/* ブラシサイズ（ペイント時のみ） */}
                  {brushTool === 'paint' && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] text-[#9ca3af] font-medium whitespace-nowrap">{t.ground.brushSize}</span>
                      <div className="grid grid-cols-3 gap-1 flex-1">
                        {([1, 3, 5] as BrushSize[]).map((sz) => (
                          <button
                            key={sz}
                            onClick={() => setBrushSize(sz)}
                            className={`h-6 text-[10px] font-mono tabular-nums rounded-[2px] border transition-colors cursor-pointer ${
                              brushSize === sz
                                ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#d97706]'
                                : 'bg-[#13151a] text-[#9ca3af] hover:text-[#e5e7eb] border-[#262932]'
                            }`}
                          >
                            {sz}×{sz}m
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 消しゴム操作ヒント（斜めドラッグ四角範囲消去） */}
                  {brushTool === 'erase' && (
                    <div className="bg-[#1a1314] border border-[#4a2b2b] rounded-[2px] p-2">
                      <p className="text-[10px] leading-relaxed text-[#f3b4b4]">
                        {t.ground.eraserHint}
                      </p>
                    </div>
                  )}

                  {/* 選択中のエリア一括編集パネル */}
                  {(brushTool === 'select' || brushTool === 'enclosure' || selectedTileStats.count > 0) && (
                    <div className="bg-[#121418] border border-[#383c46] rounded-[2px] p-2 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-1 flex-wrap">
                        <span className="text-[10px] font-semibold text-[#f59e0b]">
                          {selectedTileStats.count > 0
                            ? t.ground.selectedHeading(selectedTileStats.count)
                            : brushTool === 'enclosure'
                              ? t.ground.enclosureBtn
                              : t.ground.selectBtn}
                        </span>
                        <div className="flex items-center gap-1 flex-wrap justify-end">
                          {selectedTileStats.count > 0 && (
                            <button
                              onClick={expandSelectionInsideWalls}
                              className="px-1.5 py-0.5 text-[10px] bg-[#1e2128] hover:bg-[#2a2e37] text-[#fbbf24] border border-[#4a3c22] rounded-[2px] cursor-pointer"
                              title={t.ground.expandEnclosureTitle}
                            >
                              {t.ground.expandEnclosure}
                            </button>
                          )}
                          {selectedTileStats.count > 0 && selectedTileStats.paintedCount > 0 && (
                            <button
                              onClick={selectConnectedGroundTiles}
                              className="px-1.5 py-0.5 text-[10px] bg-[#1e2128] hover:bg-[#2a2e37] text-[#cfd4dc] border border-[#353a46] rounded-[2px] cursor-pointer"
                              title={t.ground.selectConnectedTitle}
                            >
                              {t.ground.selectConnected}
                            </button>
                          )}
                          <button
                            onClick={selectAllMoundTiles}
                            disabled={groundTileCount === 0}
                            className="px-1.5 py-0.5 text-[10px] bg-[#1e2128] hover:bg-[#2a2e37] text-[#cfd4dc] border border-[#353a46] rounded-[2px] disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                            title={t.ground.selectMoundsTitle}
                          >
                            {t.ground.selectMounds}
                          </button>
                          {selectedTileStats.count > 0 && (
                            <button
                              onClick={clearSelectedTiles}
                              className="px-1.5 py-0.5 text-[10px] bg-[#1e2128] hover:bg-[#2a2e37] text-[#9ca3af] hover:text-[#e5e7eb] border border-[#353a46] rounded-[2px] cursor-pointer"
                            >
                              {t.ground.clearSelection}
                            </button>
                          )}
                        </div>
                      </div>

                      {enclosureNotice === 'notEnclosed' && (
                        <div className="bg-[#231d14] border border-[#614a22] rounded-[2px] px-2 py-1.5 text-[10px] leading-relaxed text-[#f3cfa0]">
                          {t.ground.enclosureNotEnclosed}
                        </div>
                      )}

                      {selectedTileStats.count === 0 ? (
                        <p className="text-[10px] leading-relaxed text-[#8e95a2]">
                          {brushTool === 'enclosure' ? t.ground.enclosureHint : t.ground.selectHint}
                        </p>
                      ) : (
                        <>
                          <p className="text-[10px] leading-relaxed text-[#8e95a2]">
                            {t.ground.selectedMoveHint}
                          </p>
                          {/* 選択中タイルの高さ一括変更＆微調整 */}
                          <div className="flex flex-col gap-1.5 pt-1 border-t border-[#23262e]">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] text-[#9ca3af] font-medium">{t.ground.selectedHeight}</span>
                              <span className="text-[10px] font-mono tabular-nums text-[#fbbf24]">
                                {selectedTileStats.isUniformElev
                                  ? `${selectedTileStats.minElev.toFixed(1)}m`
                                  : t.ground.mixedHeight(selectedTileStats.minElev, selectedTileStats.maxElev)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="range"
                                onPointerDown={() => {
                                  if (!gestureSnapshotRef.current) gestureSnapshotRef.current = present;
                                }}
                                onPointerUp={() => finishDragGesture(true)}
                                onBlur={() => finishDragGesture(true)}
                                min="0"
                                max="4.0"
                                step="0.2"
                                value={
                                  selectedTileStats.isUniformElev
                                    ? selectedTileStats.minElev
                                    : Math.round(selectedTileStats.avgElev * 5) / 5
                                }
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value);
                                  updateSelectedTiles((tile) => ({ ...tile, elevation: val }), false);
                                }}
                                className="industrial-slider flex-1"
                              />
                              <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] w-9 text-right">
                                {(selectedTileStats.isUniformElev
                                  ? selectedTileStats.minElev
                                  : Math.round(selectedTileStats.avgElev * 5) / 5
                                ).toFixed(1)}m
                              </span>
                            </div>
                            {/* 相対上下ステップ */}
                            <div className="grid grid-cols-4 gap-1">
                              {[-0.6, -0.2, 0.2, 0.6].map((delta) => (
                                <button
                                  key={delta}
                                  onClick={() => nudgeSelectedTilesElevation(delta)}
                                  className="h-6 text-[10px] font-mono tabular-nums rounded-[2px] border border-[#2c303a] bg-[#181b21] hover:bg-[#242832] text-[#cfd4dc] transition-colors cursor-pointer"
                                >
                                  {delta > 0 ? `+${delta.toFixed(1)}m` : `${delta.toFixed(1)}m`}
                                </button>
                              ))}
                            </div>
                            {/* 高さプリセット */}
                            <div className="grid grid-cols-4 gap-1">
                              {[0, 0.6, 1.2, 2.0].map((h) => {
                                const active =
                                  selectedTileStats.isUniformElev &&
                                  Math.abs(selectedTileStats.minElev - h) < 0.05;
                                return (
                                  <button
                                    key={h}
                                    onClick={() => updateSelectedTiles((tile) => ({ ...tile, elevation: h }), true)}
                                    className={`h-6 text-[10px] font-mono tabular-nums rounded-[2px] border transition-colors cursor-pointer ${
                                      active
                                        ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#d97706]'
                                        : 'bg-[#13151a] text-[#9ca3af] hover:text-[#e5e7eb] border-[#262932]'
                                    }`}
                                  >
                                    {h.toFixed(1)}m
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* 選択中タイルの質感変更 */}
                          <div className="flex flex-col gap-1 pt-1 border-t border-[#23262e]">
                            <span className="text-[10px] text-[#9ca3af] font-medium">{t.ground.selectedTexture}</span>
                            <div className="grid grid-cols-3 gap-1">
                              {GROUND_KINDS.map((kind) => (
                                <button
                                  key={kind}
                                  onClick={() => updateSelectedTiles((tile) => ({ ...tile, texture: kind }), true)}
                                  className={`h-6 text-[10px] font-medium rounded-[2px] border transition-colors cursor-pointer ${
                                    selectedTileStats.commonTexture === kind
                                      ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#525866] border-b-2 border-b-[#d97706]'
                                      : 'bg-[#13151a] text-[#9ca3af] hover:text-[#e5e7eb] border-[#262932]'
                                  }`}
                                >
                                  {groundTextureLabels[kind]}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* 選択中タイルの色調変更（スウォッチ＋カラーピッカー） */}
                          <div className="flex flex-col gap-1.5 pt-1 border-t border-[#23262e]">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] text-[#9ca3af] font-medium">{t.ground.selectedColor}</span>
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] uppercase">
                                  {selectedTileStats.commonColor ?? 'MIXED'}
                                </span>
                                <input
                                  type="color"
                                  value={selectedTileStats.commonColor ?? groundConfig.color}
                                  onPointerDown={() => {
                                    if (!gestureSnapshotRef.current) gestureSnapshotRef.current = present;
                                  }}
                                  onBlur={() => finishDragGesture(true)}
                                  onChange={(e) => {
                                    const nextColor = e.target.value;
                                    updateSelectedTiles((tile) => ({ ...tile, color: nextColor }), false);
                                  }}
                                  className="w-5 h-5 rounded-[2px] border border-[#3a3f4a] bg-transparent cursor-pointer"
                                />
                              </div>
                            </div>
                            <div className="grid grid-cols-4 gap-1">
                              {GROUND_COLOR_SWATCHES_I18N.map((sw) => {
                                const active = selectedTileStats.commonColor === sw.color.toLowerCase();
                                return (
                                  <button
                                    key={sw.color}
                                    onClick={() => updateSelectedTiles((tile) => ({ ...tile, color: sw.color }), true)}
                                    className={`flex items-center gap-1 px-1 h-5.5 text-[10px] rounded-[2px] border transition-colors cursor-pointer ${
                                      active
                                        ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#d97706]'
                                        : 'bg-[#13151a] text-[#a5abb6] hover:text-[#e5e7eb] border-[#262932]'
                                    }`}
                                    title={sw[lang]}
                                  >
                                    <span
                                      className="w-2.5 h-2.5 rounded-[1px] border border-black/40 shrink-0"
                                      style={{ backgroundColor: sw.color }}
                                    />
                                    <span className="truncate">{sw[lang]}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* 選択中タイルの明るさ調整 */}
                          <div className="flex items-center gap-2 pt-1 border-t border-[#23262e]">
                            <span className="text-[10px] text-[#9ca3af] font-medium whitespace-nowrap w-10">{t.ground.brightness}</span>
                            <input
                              type="range"
                              onPointerDown={() => {
                                if (!gestureSnapshotRef.current) gestureSnapshotRef.current = present;
                              }}
                              onPointerUp={() => finishDragGesture(true)}
                              onBlur={() => finishDragGesture(true)}
                              min="0.3"
                              max="1.6"
                              step="0.05"
                              value={selectedTileStats.commonBrightness ?? groundConfig.brightness}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                updateSelectedTiles((tile) => ({ ...tile, brightness: val }), false);
                              }}
                              className="industrial-slider flex-1"
                            />
                            <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] w-9 text-right">
                              {Math.round((selectedTileStats.commonBrightness ?? groundConfig.brightness) * 100)}%
                            </span>
                          </div>

                          {/* 選択タイルを下地に戻す */}
                          {selectedTileStats.paintedCount > 0 && (
                            <button
                              onClick={deleteSelectedGroundTiles}
                              className="h-6.5 text-[10px] font-medium rounded-[2px] border border-[#4a2b2b] bg-[#241717] hover:bg-[#382020] text-[#fca5a5] transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                            >
                              <Trash2 size={11} /> {t.ground.deleteSelectedTiles(selectedTileStats.paintedCount)}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {(brushTool === 'paint' || brushTool === 'erase') && (
                    <>
                      {/* ブラシ質感 */}
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-[#9ca3af] font-medium">{t.ground.brushTexture}</span>
                          <button
                            onClick={() => setBrushConfig({ ...groundConfig })}
                            className="px-1.5 py-0.5 text-[10px] bg-[#1e2128] hover:bg-[#272b34] text-[#9ca3af] hover:text-[#e5e7eb] border border-[#2e323c] rounded-[2px] cursor-pointer"
                            title={t.ground.copyBaseTitle}
                          >
                            {t.ground.copyBase}
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {GROUND_KINDS.map((kind) => (
                            <button
                              key={kind}
                              onClick={() => {
                                setBrushConfig((prev) => ({ ...prev, texture: kind }));
                                setBrushTool('paint');
                              }}
                              className={`h-7 text-[11px] font-medium rounded-[2px] border transition-colors cursor-pointer ${
                                brushConfig.texture === kind
                                  ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#525866] border-b-2 border-b-[#d97706]'
                                  : 'bg-[#13151a] text-[#9ca3af] hover:text-[#e5e7eb] border-[#262932]'
                              }`}
                            >
                              {groundTextureLabels[kind]}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* ブラシ色調 */}
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-[#9ca3af] font-medium">{t.ground.brushColor}</span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] uppercase">
                              {brushConfig.color}
                            </span>
                            <input
                              type="color"
                              value={brushConfig.color}
                              onChange={(e) => {
                                setBrushConfig((prev) => ({ ...prev, color: e.target.value }));
                                setBrushTool('paint');
                              }}
                              className="w-5 h-5 rounded-[2px] border border-[#3a3f4a] bg-transparent cursor-pointer"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {GROUND_COLOR_SWATCHES_I18N.map((sw) => {
                            const active = brushConfig.color.toLowerCase() === sw.color.toLowerCase();
                            return (
                              <button
                                key={sw.color}
                                onClick={() => {
                                  setBrushConfig((prev) => ({ ...prev, color: sw.color }));
                                  setBrushTool('paint');
                                }}
                                className={`flex items-center gap-1.5 px-1.5 h-6 text-[10px] rounded-[2px] border transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#d97706]'
                                    : 'bg-[#13151a] text-[#a5abb6] hover:text-[#e5e7eb] border-[#262932]'
                                }`}
                                title={sw[lang]}
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-[1px] border border-black/40 shrink-0"
                                  style={{ backgroundColor: sw.color }}
                                />
                                <span className="truncate">{sw[lang]}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* ブラシ明るさ */}
                      <div className="flex items-center gap-2.5 pt-1 border-t border-[#24272f]">
                        <span className="text-[10px] text-[#9ca3af] font-medium whitespace-nowrap w-10">{t.ground.brightness}</span>
                        <input
                          type="range"
                          min="0.3"
                          max="1.6"
                          step="0.05"
                          value={brushConfig.brightness}
                          onChange={(e) => {
                            setBrushConfig((prev) => ({ ...prev, brightness: parseFloat(e.target.value) }));
                            setBrushTool('paint');
                          }}
                          className="industrial-slider flex-1"
                        />
                        <span className="text-[11px] text-[#cfd4dc] font-mono tabular-nums w-10 text-right">
                          {Math.round(brushConfig.brightness * 100)}%
                        </span>
                      </div>

                      {/* 盛土の高さスライダー＆クイックプリセット */}
                      <div className="flex flex-col gap-1.5 pt-1 border-t border-[#24272f]">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-[#9ca3af] font-medium whitespace-nowrap w-14">{t.ground.brushElevation}</span>
                          <input
                            type="range"
                            min="0"
                            max="4.0"
                            step="0.2"
                            value={brushConfig.elevation ?? 0}
                            onChange={(e) => {
                              setBrushConfig((prev) => ({ ...prev, elevation: parseFloat(e.target.value) }));
                              setBrushTool('paint');
                            }}
                            className="industrial-slider flex-1"
                          />
                          <span className="text-[11px] text-[#cfd4dc] font-mono tabular-nums w-10 text-right">
                            {(brushConfig.elevation ?? 0).toFixed(1)}m
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {[0, 0.6, 1.2, 2.0].map((h) => {
                            const active = Math.abs((brushConfig.elevation ?? 0) - h) < 0.05;
                            return (
                              <button
                                key={h}
                                onClick={() => {
                                  setBrushConfig((prev) => ({ ...prev, elevation: h }));
                                  setBrushTool('paint');
                                }}
                                className={`h-6 text-[10px] font-mono tabular-nums rounded-[2px] border transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#d97706]'
                                    : 'bg-[#13151a] text-[#9ca3af] hover:text-[#e5e7eb] border-[#262932]'
                                }`}
                              >
                                {h.toFixed(1)}m
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}

                  {/* 部分塗装全消去 */}
                  <button
                    onClick={clearAllGroundTiles}
                    disabled={groundTileCount === 0}
                    className="h-7 text-[11px] font-medium rounded-[2px] border border-[#4a2b2b] bg-[#241717] hover:bg-[#382020] text-[#e5a8a8] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Trash2 size={12} /> {t.ground.clearTiles}
                  </button>
                </div>

                {/* 3. 地上の下（外周ベース・モノトーン濃度） */}
                <div className="bg-[#181a1f] border border-[#2b2e37] rounded-[2px] p-2.5 flex flex-col gap-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold tracking-wider text-[#8e95a2]">{t.ground.backdropHeading}</span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-3 h-3 rounded-[1px] border border-[#4b515e]"
                        style={{ backgroundColor: backdropHex }}
                      />
                      <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc]">
                        {backdropTone}% · {backdropHex.toUpperCase()}
                      </span>
                    </div>
                  </div>

                  {/* モノトーンプリセット */}
                  <div className="grid grid-cols-5 gap-1">
                    {BACKDROP_PRESETS_I18N.map((preset) => {
                      const active = backdropTone === preset.tone;
                      const swatchHex = monotoneToneToHex(preset.tone);
                      return (
                        <button
                          key={preset.tone}
                          onClick={() => setBackdropTone(preset.tone)}
                          className={`flex items-center justify-center gap-1 h-6 text-[10px] font-medium rounded-[2px] border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#d97706]'
                              : 'bg-[#13151a] text-[#a5abb6] hover:text-[#e5e7eb] border-[#262932]'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-[1px] border border-[#4b515e] shrink-0"
                            style={{ backgroundColor: swatchHex }}
                          />
                          <span>{preset[lang]}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* 濃度スライダー */}
                  <div className="flex items-center gap-2.5 pt-1 border-t border-[#24272f]">
                    <span className="text-[10px] text-[#9ca3af] font-medium whitespace-nowrap w-10">{t.ground.tone}</span>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="1"
                      value={backdropTone}
                      onChange={(e) => setBackdropTone(parseInt(e.target.value, 10))}
                      className="industrial-slider flex-1"
                    />
                    <span className="text-[11px] text-[#cfd4dc] font-mono tabular-nums w-10 text-right">
                      {backdropTone}%
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
          </>
          ) : (
          /* === 鑑賞・モーション専用サイドパネル === */
          <div className="flex-1 overflow-y-auto p-3.5 dark-scrollbar flex flex-col gap-4 bg-[#121317]">
            {/* 1. ドローンカメラ＆固定視点コントロール */}
            <div className="bg-[#181a1f] border border-[#2b2e37] rounded-[2px] p-2.5 flex flex-col gap-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold tracking-wider text-[#8e95a2]">{t.showcasePanel.droneHeading}</span>
                <span className="text-[10px] font-mono text-[#d97706]">
                  {showcaseCameraMode === 'fixed' ? t.showcasePanel.manualTag : t.showcasePanel.autoTag}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1">
                <button
                  onClick={() => setShowcaseCameraMode('fixed')}
                  className={`${moduleBtn(showcaseCameraMode === 'fixed')} col-span-2`}
                >
                  <Compass size={12} /> {t.showcasePanel.camFixed}
                </button>
                <button
                  onClick={() => setShowcaseCameraMode('orbitDrone')}
                  className={moduleBtn(showcaseCameraMode === 'orbitDrone')}
                >
                  <Video size={12} /> {t.showcasePanel.camOrbit}
                </button>
                <button
                  onClick={() => setShowcaseCameraMode('followActor')}
                  className={moduleBtn(showcaseCameraMode === 'followActor')}
                >
                  <Crosshair size={12} /> {t.showcasePanel.camFollow}
                </button>
                <button
                  onClick={() => setShowcaseCameraMode('lowDrone')}
                  className={moduleBtn(showcaseCameraMode === 'lowDrone')}
                >
                  <Navigation size={12} /> {t.showcasePanel.camLow}
                </button>
                <button
                  onClick={() => setShowcaseCameraMode('lowDroneWide')}
                  className={moduleBtn(showcaseCameraMode === 'lowDroneWide')}
                >
                  <Route size={12} /> {t.showcasePanel.camLowWide}
                </button>
              </div>

              {showcaseCameraMode === 'fixed' && (
                <div className="flex flex-col gap-1.5 pt-1 border-t border-[#24272f]">
                  <p className="text-[10px] text-[#8e95a2] leading-relaxed">
                    {t.showcasePanel.manualHint}
                  </p>
                  <div className="grid grid-cols-3 gap-1">
                    <button onClick={() => switchViewMode('street')} className={moduleBtn(false)}>
                      <Eye size={11} /> {t.showcasePanel.presetStreet}
                    </button>
                    <button onClick={() => switchViewMode('3d')} className={moduleBtn(false)}>
                      <Box size={11} /> {t.showcasePanel.preset3d}
                    </button>
                    <button onClick={() => switchViewMode('top')} className={moduleBtn(false)}>
                      <MapIcon size={11} /> {t.showcasePanel.presetTop}
                    </button>
                  </div>
                </div>
              )}

              {showcaseCameraMode === 'orbitDrone' && (
                <div className="flex flex-col gap-2 pt-1.5 border-t border-[#24272f]">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-[#9ca3af] w-11 shrink-0">{t.showcasePanel.height}</span>
                    <input
                      type="range"
                      min="1.4"
                      max="16.0"
                      step="0.2"
                      value={droneConfig.orbitHeight}
                      onChange={(e) =>
                        setDroneConfig((prev) => ({ ...prev, orbitHeight: parseFloat(e.target.value) }))
                      }
                      className="industrial-slider flex-1"
                    />
                    <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] w-10 text-right">
                      {droneConfig.orbitHeight.toFixed(1)}m
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-[#9ca3af] w-11 shrink-0">{t.showcasePanel.radius}</span>
                    <input
                      type="range"
                      min="6.0"
                      max="24.0"
                      step="0.5"
                      value={droneConfig.orbitRadius}
                      onChange={(e) =>
                        setDroneConfig((prev) => ({ ...prev, orbitRadius: parseFloat(e.target.value) }))
                      }
                      className="industrial-slider flex-1"
                    />
                    <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] w-10 text-right">
                      {droneConfig.orbitRadius.toFixed(1)}m
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-[#9ca3af] w-11 shrink-0">{t.showcasePanel.speed}</span>
                    <input
                      type="range"
                      min="0.2"
                      max="2.5"
                      step="0.05"
                      value={droneConfig.orbitSpeed}
                      onChange={(e) =>
                        setDroneConfig((prev) => ({ ...prev, orbitSpeed: parseFloat(e.target.value) }))
                      }
                      className="industrial-slider flex-1"
                    />
                    <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] w-10 text-right">
                      {droneConfig.orbitSpeed.toFixed(2)}x
                    </span>
                  </div>
                </div>
              )}

              {(showcaseCameraMode === 'lowDrone' || showcaseCameraMode === 'lowDroneWide') && (() => {
                const isWideTour = showcaseCameraMode === 'lowDroneWide';
                const tourHeight = isWideTour ? droneConfig.lowWideHeight : droneConfig.lowHeight;
                const tourSpeed = isWideTour ? droneConfig.lowWideSpeed : droneConfig.lowSpeed;
                const tourRangeX = isWideTour ? droneConfig.lowWideRangeX : droneConfig.lowRangeX;
                const tourRangeZ = isWideTour ? droneConfig.lowWideRangeZ : droneConfig.lowRangeZ;
                const setTourRange = (rx: number, rz: number) => {
                  setDroneConfig((prev) =>
                    isWideTour
                      ? { ...prev, lowWideRangeX: rx, lowWideRangeZ: rz }
                      : { ...prev, lowRangeX: rx, lowRangeZ: rz }
                  );
                };
                return (
                  <div className="flex flex-col gap-2 pt-1.5 border-t border-[#24272f]">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-[#9ca3af] w-12 shrink-0">{t.showcasePanel.lowAltitude}</span>
                      <input
                        type="range"
                        min="1.2"
                        max={isWideTour ? '8.0' : '6.0'}
                        step="0.1"
                        value={tourHeight}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setDroneConfig((prev) =>
                            isWideTour ? { ...prev, lowWideHeight: val } : { ...prev, lowHeight: val }
                          );
                        }}
                        className="industrial-slider flex-1"
                      />
                      <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] w-11 text-right">
                        {tourHeight.toFixed(1)}m
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-[#9ca3af] w-12 shrink-0">{t.showcasePanel.speed}</span>
                      <input
                        type="range"
                        min="0.2"
                        max="2.5"
                        step="0.05"
                        value={tourSpeed}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setDroneConfig((prev) =>
                            isWideTour ? { ...prev, lowWideSpeed: val } : { ...prev, lowSpeed: val }
                          );
                        }}
                        className="industrial-slider flex-1"
                      />
                      <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] w-11 text-right">
                        {tourSpeed.toFixed(2)}x
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-[#9ca3af] w-12 shrink-0">{t.showcasePanel.tourRangeX}</span>
                      <input
                        type="range"
                        min="4.0"
                        max="32.5"
                        step="0.5"
                        value={tourRangeX}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setDroneConfig((prev) =>
                            isWideTour ? { ...prev, lowWideRangeX: val } : { ...prev, lowRangeX: val }
                          );
                        }}
                        className="industrial-slider flex-1"
                      />
                      <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] w-12 text-right">
                        ±{tourRangeX.toFixed(1)}m
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-[#9ca3af] w-12 shrink-0">{t.showcasePanel.tourRangeZ}</span>
                      <input
                        type="range"
                        min="4.0"
                        max="32.5"
                        step="0.5"
                        value={tourRangeZ}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setDroneConfig((prev) =>
                            isWideTour ? { ...prev, lowWideRangeZ: val } : { ...prev, lowRangeZ: val }
                          );
                        }}
                        className="industrial-slider flex-1"
                      />
                      <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] w-12 text-right">
                        ±{tourRangeZ.toFixed(1)}m
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <span className="text-[10px] text-[#8e95a2] w-12 shrink-0">{t.showcasePanel.tourPresetLabel}</span>
                      <div className="grid grid-cols-3 gap-1 flex-1">
                        {[
                          { label: t.showcasePanel.tourPresetInner, rx: 11.2, rz: 10.6 },
                          { label: t.showcasePanel.tourPresetOuter, rx: 23.0, rz: 23.0 },
                          { label: t.showcasePanel.tourPresetFull, rx: 30.0, rz: 30.0 },
                        ].map((preset) => {
                          const active =
                            Math.abs(tourRangeX - preset.rx) < 0.6 &&
                            Math.abs(tourRangeZ - preset.rz) < 0.6;
                          return (
                            <button
                              key={preset.label}
                              onClick={() => setTourRange(preset.rx, preset.rz)}
                              className={`h-6 text-[10px] font-medium rounded-[2px] border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#d97706]'
                                  : 'bg-[#13151a] text-[#9ca3af] hover:text-[#e5e7eb] border-[#262932]'
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {showcaseCameraMode === 'followActor' && (
                <div className="flex flex-col gap-2 pt-1.5 border-t border-[#24272f]">
                  {actorObjects.length === 0 ? (
                    <div className="text-[10px] text-[#7c8390]">
                      {t.showcasePanel.noActors}
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-[#9ca3af] w-11 shrink-0">{t.showcasePanel.target}</span>
                        <select
                          value={followTargetId ?? ''}
                          onChange={(e) => {
                            const nextId = e.target.value || null;
                            setDroneConfig((prev) => ({ ...prev, followActorId: nextId }));
                            if (nextId) setShowcaseActorId(nextId);
                          }}
                          className="flex-1 h-7 px-2 bg-[#13151a] border border-[#2c303a] rounded-[2px] text-[11px] text-[#e5e7eb] outline-none"
                        >
                          {actorObjects.map((act, idx) => (
                            <option key={act.id} value={act.id}>
                              #{idx + 1} {itemNames[act.type]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-[#9ca3af] w-11 shrink-0">{t.showcasePanel.angle}</span>
                        <div className="grid grid-cols-4 gap-1 flex-1">
                          {(['back', 'sideLeft', 'sideRight', 'front'] as FollowAngle[]).map((angle) => (
                            <button
                              key={angle}
                              onClick={() => setDroneConfig((prev) => ({ ...prev, followAngle: angle }))}
                              className={`h-6 text-[10px] font-medium rounded-[2px] border transition-colors cursor-pointer ${
                                droneConfig.followAngle === angle
                                  ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#d97706]'
                                  : 'bg-[#13151a] text-[#9ca3af] hover:text-[#e5e7eb] border-[#262932]'
                              }`}
                            >
                              {followAngleLabels[angle]}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-[#9ca3af] w-11 shrink-0">{t.showcasePanel.distance}</span>
                        <input
                          type="range"
                          min="2.5"
                          max="10.0"
                          step="0.2"
                          value={droneConfig.followDistance}
                          onChange={(e) =>
                            setDroneConfig((prev) => ({ ...prev, followDistance: parseFloat(e.target.value) }))
                          }
                          className="industrial-slider flex-1"
                        />
                        <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] w-10 text-right">
                          {droneConfig.followDistance.toFixed(1)}m
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-[#9ca3af] w-11 shrink-0">{t.showcasePanel.camHeight}</span>
                        <input
                          type="range"
                          min="1.1"
                          max="5.5"
                          step="0.1"
                          value={droneConfig.followHeight}
                          onChange={(e) =>
                            setDroneConfig((prev) => ({ ...prev, followHeight: parseFloat(e.target.value) }))
                          }
                          className="industrial-slider flex-1"
                        />
                        <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] w-10 text-right">
                          {droneConfig.followHeight.toFixed(1)}m
                        </span>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* 2. 和風BGM・サウンド（内蔵和楽器 / 読込音楽データ） */}
            <div className="bg-[#181a1f] border border-[#2b2e37] rounded-[2px] p-2.5 flex flex-col gap-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold tracking-wider text-[#8e95a2] flex items-center gap-1.5">
                  <Music size={11} className="text-[#d97706]" />
                  {t.showcasePanel.bgmHeading}
                </span>
                <span className="text-[10px] font-mono text-[#cfd4dc] truncate max-w-[132px]">
                  {bgmEnabled
                    ? bgmSource === 'custom' && customBgm
                      ? t.showcasePanel.bgmStatusCustom
                      : t.showcasePanel.bgmTrackShortNames[builtinBgmTrack]
                    : (bgmSeekingTime ?? bgmProgress.currentTime) > 0.2
                      ? t.showcasePanel.bgmStatusPaused
                      : t.showcasePanel.bgmStatusOff}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Volume2 size={12} className="text-[#8e95a2] shrink-0" />
                <span className="text-[10px] text-[#9ca3af] shrink-0">{t.showcasePanel.volume}</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.02"
                  value={bgmVolume}
                  onChange={(e) => setBgmVolume(parseFloat(e.target.value))}
                  className="industrial-slider flex-1"
                />
                <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] w-8 text-right shrink-0">
                  {Math.round(bgmVolume * 100)}%
                </span>
              </div>

              {(() => {
                const effectiveDuration =
                  Number.isFinite(bgmProgress.duration) && bgmProgress.duration > 0
                    ? bgmProgress.duration
                    : 0;
                const displayTime = bgmSeekingTime !== null ? bgmSeekingTime : bgmProgress.currentTime;
                const progressPercent =
                  effectiveDuration > 0
                    ? Math.max(0, Math.min(100, (displayTime / effectiveDuration) * 100))
                    : 0;
                const isPausedMidTrack = !bgmEnabled && displayTime > 0.2;
                const isStoppedAtStart = !bgmEnabled && displayTime <= 0.2;
                const transportBtnCls = (active: boolean) =>
                  `h-7 px-1.5 text-[10px] font-medium rounded-[2px] border flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#525866] border-b-2 border-b-[#d97706]'
                      : 'bg-[#15171c] hover:bg-[#22252d] text-[#c4cad4] border-[#2c303a]'
                  }`;
                return (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-[#8e95a2]">{t.showcasePanel.bgmProgressLabel}</span>
                      <span className="font-mono tabular-nums text-[#cfd4dc]">
                        {formatAudioTime(displayTime)} /{' '}
                        {effectiveDuration > 0 ? formatAudioTime(effectiveDuration) : '--:--'}
                      </span>
                    </div>
                    <div
                      className="relative h-2.5 bg-[#0a0b0d] border border-[#2a2d35] rounded-[1px] shadow-[inset_0_1px_2px_rgba(0,0,0,0.9)] overflow-hidden"
                      title={t.showcasePanel.bgmSeekTitle}
                    >
                      <div
                        className="h-full bg-[#d97706]/80 transition-[width] duration-75"
                        style={{ width: `${progressPercent}%` }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-[2px] bg-[#f59e0b] pointer-events-none"
                        style={{ left: `calc(${progressPercent}% - 1px)` }}
                      />
                      <input
                        type="range"
                        min={0}
                        max={effectiveDuration > 0 ? effectiveDuration : 1}
                        step={0.1}
                        value={Math.min(effectiveDuration > 0 ? effectiveDuration : 1, displayTime)}
                        disabled={effectiveDuration <= 0}
                        onPointerDown={() => {
                          isScrubbingBgmRef.current = true;
                          const onUp = () => {
                            isScrubbingBgmRef.current = false;
                            const target = bgmSeekingTimeRef.current;
                            bgmSeekingTimeRef.current = null;
                            setBgmSeekingTime(null);
                            if (target !== null) {
                              seekBgmTo(target);
                            }
                            window.removeEventListener('pointerup', onUp);
                            window.removeEventListener('pointercancel', onUp);
                          };
                          window.addEventListener('pointerup', onUp);
                          window.addEventListener('pointercancel', onUp);
                        }}
                        onChange={(e) => {
                          const nextTime = parseFloat(e.target.value);
                          if (isScrubbingBgmRef.current) {
                            bgmSeekingTimeRef.current = nextTime;
                            setBgmSeekingTime(nextTime);
                          } else {
                            bgmSeekingTimeRef.current = null;
                            setBgmSeekingTime(null);
                            seekBgmTo(nextTime);
                          }
                        }}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
                      />
                    </div>
                    <div className="flex items-center gap-1 pt-0.5">
                      <button
                        onClick={() => nudgeBgmBy(-10)}
                        disabled={effectiveDuration <= 0}
                        className={`${transportBtnCls(false)} w-[42px] shrink-0 disabled:opacity-35 disabled:pointer-events-none`}
                        title={t.showcasePanel.bgmRewindTitle}
                      >
                        <Rewind size={11} />
                        <span className="text-[9px] font-mono">-10</span>
                      </button>
                      <button
                        onClick={() => setBgmEnabled(true)}
                        className={`${transportBtnCls(bgmEnabled)} flex-1 min-w-0`}
                        title={t.showcasePanel.bgmPlayTitle}
                      >
                        <Play size={11} />
                        <span>{t.showcasePanel.bgmPlayLabel}</span>
                      </button>
                      <button
                        onClick={() => setBgmEnabled(false)}
                        className={`${transportBtnCls(isPausedMidTrack)} flex-1 min-w-0`}
                        title={t.showcasePanel.bgmPauseTitle}
                      >
                        <Pause size={11} />
                        <span>{t.showcasePanel.bgmPauseLabel}</span>
                      </button>
                      <button
                        onClick={stopBgm}
                        className={`${transportBtnCls(isStoppedAtStart)} flex-1 min-w-0`}
                        title={t.showcasePanel.bgmStopTitle}
                      >
                        <Square size={10} />
                        <span>{t.showcasePanel.bgmStopLabel}</span>
                      </button>
                      <button
                        onClick={() => nudgeBgmBy(10)}
                        disabled={effectiveDuration <= 0}
                        className={`${transportBtnCls(false)} w-[42px] shrink-0 disabled:opacity-35 disabled:pointer-events-none`}
                        title={t.showcasePanel.bgmForwardTitle}
                      >
                        <span className="text-[9px] font-mono">+10</span>
                        <FastForward size={11} />
                      </button>
                    </div>
                  </div>
                );
              })()}

              <div className="pt-1.5 border-t border-[#24272f] flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[10px] text-[#8e95a2]">
                  <span>{t.showcasePanel.bgmThemeHeading}</span>
                  <span className="font-mono text-[#7c8391]">
                    {bgmSource === 'custom' && customBgm
                      ? `-- / ${String(BUILTIN_BGM_TRACKS.length).padStart(2, '0')}`
                      : `${String(
                          Math.max(
                            0,
                            BUILTIN_BGM_TRACKS.findIndex((track) => track.id === builtinBgmTrack)
                          ) + 1
                        ).padStart(2, '0')} / ${String(BUILTIN_BGM_TRACKS.length).padStart(2, '0')}`}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <select
                    value={bgmSource === 'custom' && customBgm ? '__custom__' : builtinBgmTrack}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__custom__') {
                        if (customBgm) setBgmSource('custom');
                        return;
                      }
                      setBuiltinBgmTrack(val as BuiltinBgmTrack);
                      setBgmSource('builtin');
                    }}
                    className={`flex-1 min-w-0 h-7 px-2 bg-[#13151a] border rounded-[2px] text-[11px] outline-none cursor-pointer transition-colors ${
                      bgmSource === 'builtin'
                        ? 'text-[#e5e7eb] border-[#525866] border-b-2 border-b-[#d97706]'
                        : 'text-[#9ca3af] border-[#2c303a]'
                    }`}
                    title={t.showcasePanel.bgmSelectTitle}
                  >
                    {BUILTIN_BGM_TRACKS.map((track, idx) => (
                      <option key={track.id} value={track.id}>
                        {String(idx + 1).padStart(2, '0')} / {t.showcasePanel.bgmTrackNames[track.id]}
                      </option>
                    ))}
                    {customBgm && (
                      <option value="__custom__">
                        {t.showcasePanel.bgmCustomOption(customBgm.name)}
                      </option>
                    )}
                  </select>
                  <button
                    onClick={() => stepBuiltinBgmTrack(-1)}
                    className="h-7 w-7 shrink-0 flex items-center justify-center rounded-[2px] border border-[#2c303a] bg-[#13151a] hover:bg-[#1f2228] text-[#aeb4c0] hover:text-[#e5e7eb] cursor-pointer transition-colors"
                    title={t.showcasePanel.bgmPrevTitle}
                  >
                    <ChevronLeft size={13} />
                  </button>
                  <button
                    onClick={() => stepBuiltinBgmTrack(1)}
                    className="h-7 w-7 shrink-0 flex items-center justify-center rounded-[2px] border border-[#2c303a] bg-[#13151a] hover:bg-[#1f2228] text-[#aeb4c0] hover:text-[#e5e7eb] cursor-pointer transition-colors"
                    title={t.showcasePanel.bgmNextTitle}
                  >
                    <ChevronRight size={13} />
                  </button>
                </div>
              </div>

              <div className="pt-1.5 border-t border-[#24272f] flex items-center gap-1.5">
                <button
                  onClick={() => {
                    if (customBgm) setBgmSource('custom');
                    else bgmFileInputRef.current?.click();
                  }}
                  className={`${moduleBtn(bgmSource === 'custom' && Boolean(customBgm))} shrink-0`}
                  title={customBgm ? t.showcasePanel.bgmCustomLoadedTitle(customBgm.name) : t.showcasePanel.bgmCustomEmptyTitle}
                >
                  <FileAudio size={12} /> {t.showcasePanel.bgmCustomBtn}
                </button>
                <button
                  onClick={() => bgmFileInputRef.current?.click()}
                  className="flex-1 h-7 px-2 text-[10px] font-medium rounded-[2px] border border-[#2e323b] bg-[#13151a] hover:bg-[#1f2228] text-[#cfd4dc] flex items-center justify-center gap-1.5 cursor-pointer transition-colors min-w-0"
                  title={t.showcasePanel.bgmUploadTitle}
                >
                  <Upload size={11} className="shrink-0" /> <span className="truncate">{t.showcasePanel.bgmUploadBtn}</span>
                </button>
                {customBgm && (
                  <button
                    onClick={clearCustomBgm}
                    className="h-7 w-7 flex items-center justify-center rounded-[2px] border border-[#4a2b2b] bg-[#241717] hover:bg-[#382020] text-[#e5a8a8] cursor-pointer shrink-0"
                    title={t.showcasePanel.bgmClearTitle}
                  >
                    <X size={11} />
                  </button>
                )}
                <input
                  ref={bgmFileInputRef}
                  type="file"
                  accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"
                  onChange={handleUploadBgmFile}
                  className="hidden"
                />
              </div>

              {customBgm && (
                <div className="px-2 py-1 bg-[#13151a] border border-[#262932] rounded-[2px] flex items-center justify-between gap-2 text-[10px]">
                  <span className="text-[#9ca3af] shrink-0">{t.showcasePanel.bgmTrackLabel}</span>
                  <span className="text-[#e5e7eb] font-mono truncate" title={customBgm.name}>
                    {customBgm.name}
                  </span>
                </div>
              )}
            </div>

            {/* 3. キャラクター・馬の再生＆一括設定 */}
            <div className="bg-[#181a1f] border border-[#2b2e37] rounded-[2px] p-2.5 flex flex-col gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold tracking-wider text-[#8e95a2]">{t.showcasePanel.motionHeading}</span>
                <span className="text-[10px] font-mono text-[#cfd4dc]">
                  {motionPlaying ? t.showcasePanel.motionPlaying : t.showcasePanel.motionPaused}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setMotionPlaying((p) => !p)}
                  className={moduleBtn(motionPlaying)}
                >
                  {motionPlaying ? <Pause size={12} /> : <Play size={12} />}
                  {motionPlaying ? t.showcasePanel.pause : t.showcasePanel.play}
                </button>
                <button
                  onClick={() => setMotionResetTick((t) => t + 1)}
                  className={moduleBtn(false)}
                >
                  <RotateCw size={12} /> {t.showcasePanel.resetPositions}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#24272f]">
                <button
                  onClick={enablePatrolForUnsetActors}
                  disabled={actorObjects.length === 0}
                  className="h-7 px-2 text-[10px] font-medium rounded-[2px] border border-[#3a3629] bg-[#1e1c16] hover:bg-[#2b271d] text-[#e2c285] disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                  title={t.showcasePanel.autoPatrolUnsetTitle}
                >
                  {t.showcasePanel.autoPatrolUnset}
                </button>
                <button
                  onClick={stopAllActorsMotion}
                  disabled={actorObjects.length === 0}
                  className="h-7 px-2 text-[10px] font-medium rounded-[2px] border border-[#3b2626] bg-[#1b1414] hover:bg-[#2d1c1c] text-[#c78d8d] disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                >
                  {t.showcasePanel.stopAllActors}
                </button>
              </div>
            </div>

            {/* 3. 個別キャラクター・馬の設定 */}
            <div className="bg-[#181a1f] border border-[#2b2e37] rounded-[2px] p-2.5 flex flex-col gap-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold tracking-wider text-[#8e95a2]">
                  {t.showcasePanel.actorSettingsHeading(actorObjects.length)}
                </span>
              </div>

              {actorObjects.length === 0 ? (
                <div className="py-5 text-center text-[11px] text-[#7c8390] border border-dashed border-[#2c303a] rounded-[2px]">
                  {t.showcasePanel.actorEmptyHint}
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-1 max-h-32 overflow-y-auto dark-scrollbar pr-0.5">
                    {actorObjects.map((act, idx) => {
                      const active = selectedActor?.id === act.id;
                      const kind = act.motion?.kind ?? 'none';
                      const kindLabel =
                        kind === 'patrol'
                          ? t.showcasePanel.kindPatrol
                          : kind === 'route'
                            ? t.showcasePanel.kindRoute
                            : t.showcasePanel.kindIdle;
                      return (
                        <button
                          key={act.id}
                          onClick={() => {
                            setShowcaseActorId(act.id);
                            setDroneConfig((prev) => ({ ...prev, followActorId: act.id }));
                          }}
                          className={`flex items-center justify-between px-2 h-7 text-[11px] rounded-[2px] border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#2a2e37] text-[#f3f4f6] border-[#d97706]'
                              : 'bg-[#13151a] text-[#a5abb6] hover:text-[#e5e7eb] border-[#262932]'
                          }`}
                        >
                          <span className="truncate font-medium">
                            #{idx + 1} {itemNames[act.type]}
                          </span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] ${
                              kind === 'none'
                                ? 'bg-[#1d2026] text-[#7c8390]'
                                : 'bg-[#2b2113] text-[#f59e0b]'
                            }`}
                          >
                            {kindLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {selectedActor && (() => {
                    const motion = selectedActor.motion ?? getDefaultMotionForType(selectedActor.type);
                    const isPicking = pickingRouteActorId === selectedActor.id;
                    return (
                      <div className="pt-2 border-t border-[#24272f] flex flex-col gap-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#eef0f3]">
                            {t.showcasePanel.actorMotionTitle(itemNames[selectedActor.type])}
                          </span>
                          <span className="text-[10px] font-mono text-[#8e95a2]">
                            {t.showcasePanel.homePos(selectedActor.position[0].toFixed(1), selectedActor.position[2].toFixed(1))}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-1">
                          <button
                            onClick={() => setActorMotionKind(selectedActor.id, 'none')}
                            className={moduleBtn(motion.kind === 'none')}
                          >
                            <Square size={11} /> {t.showcasePanel.btnIdle}
                          </button>
                          <button
                            onClick={() => setActorMotionKind(selectedActor.id, 'patrol')}
                            className={moduleBtn(motion.kind === 'patrol')}
                          >
                            <Scan size={11} /> {t.showcasePanel.btnPatrol}
                          </button>
                          <button
                            onClick={() => setActorMotionKind(selectedActor.id, 'route')}
                            className={moduleBtn(motion.kind === 'route')}
                          >
                            <Route size={11} /> {t.showcasePanel.btnRoute}
                          </button>
                        </div>

                        {motion.kind !== 'none' && (
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-[#9ca3af] w-12 shrink-0">{t.showcasePanel.moveSpeed}</span>
                            <input
                              type="range"
                              min="0.4"
                              max="4.0"
                              step="0.05"
                              value={motion.speed}
                              onChange={(e) =>
                                updateActorMotion(selectedActor.id, (prev) => ({
                                  ...prev,
                                  speed: parseFloat(e.target.value),
                                }))
                              }
                              className="industrial-slider flex-1"
                            />
                            <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] w-11 text-right">
                              {motion.speed.toFixed(2)}m/s
                            </span>
                          </div>
                        )}

                        {motion.kind === 'patrol' && (
                          <div className="flex flex-col gap-2 bg-[#13151a] border border-[#262932] rounded-[2px] p-2">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-[#9ca3af] w-12 shrink-0">{t.showcasePanel.zoneWidth}</span>
                              <input
                                type="range"
                                min="1.5"
                                max="15.0"
                                step="0.5"
                                value={motion.zoneHalfW}
                                onChange={(e) =>
                                  updateActorMotion(selectedActor.id, (prev) => ({
                                    ...prev,
                                    zoneHalfW: parseFloat(e.target.value),
                                  }))
                                }
                                className="industrial-slider flex-1"
                              />
                              <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] w-10 text-right">
                                {(motion.zoneHalfW * 2).toFixed(0)}m
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-[#9ca3af] w-12 shrink-0">{t.showcasePanel.zoneDepth}</span>
                              <input
                                type="range"
                                min="1.5"
                                max="15.0"
                                step="0.5"
                                value={motion.zoneHalfD}
                                onChange={(e) =>
                                  updateActorMotion(selectedActor.id, (prev) => ({
                                    ...prev,
                                    zoneHalfD: parseFloat(e.target.value),
                                  }))
                                }
                                className="industrial-slider flex-1"
                              />
                              <span className="text-[10px] font-mono tabular-nums text-[#cfd4dc] w-10 text-right">
                                {(motion.zoneHalfD * 2).toFixed(0)}m
                              </span>
                            </div>
                            <p className="text-[10px] text-[#7c8390] leading-relaxed">
                              {t.showcasePanel.patrolHint}
                            </p>
                          </div>
                        )}

                        {motion.kind === 'route' && (
                          <div className="flex flex-col gap-2 bg-[#13151a] border border-[#262932] rounded-[2px] p-2">
                            <div className="grid grid-cols-2 gap-1">
                              <button
                                onClick={() =>
                                  updateActorMotion(selectedActor.id, (prev) => ({
                                    ...prev,
                                    routeMode: 'pingpong',
                                  }))
                                }
                                className={moduleBtn(motion.routeMode === 'pingpong')}
                              >
                                {t.showcasePanel.routePingPong}
                              </button>
                              <button
                                onClick={() =>
                                  updateActorMotion(selectedActor.id, (prev) => ({
                                    ...prev,
                                    routeMode: 'loop',
                                  }))
                                }
                                className={moduleBtn(motion.routeMode === 'loop')}
                              >
                                {t.showcasePanel.routeLoop}
                              </button>
                            </div>

                            <button
                              onClick={() =>
                                setPickingRouteActorId((cur) =>
                                  cur === selectedActor.id ? null : selectedActor.id
                                )
                              }
                              className={`h-8 px-2.5 text-[11px] font-medium rounded-[2px] border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                                isPicking
                                  ? 'bg-[#2d2110] text-[#fbbf24] border-[#d97706]'
                                  : 'bg-[#1b1d22] hover:bg-[#24272e] text-[#e4e6eb] border-[#303540]'
                              }`}
                            >
                              <Crosshair size={12} />
                              {isPicking ? t.showcasePanel.routePicking : t.showcasePanel.routePickStart}
                            </button>

                            <div className="flex flex-col gap-1 max-h-28 overflow-y-auto dark-scrollbar">
                              {motion.waypoints.map(([wx, wz], idx) => (
                                <div
                                  key={`${idx}-${wx}-${wz}`}
                                  className="flex items-center justify-between px-2 py-1 bg-[#181a1f] border border-[#282b33] rounded-[2px] text-[10px]"
                                >
                                  <span className="font-mono text-[#e5e7eb]">
                                    {String.fromCharCode(65 + (idx % 26))} ({wx.toFixed(1)}, {wz.toFixed(1)})
                                  </span>
                                  <button
                                    onClick={() =>
                                      updateActorMotion(selectedActor.id, (prev) => ({
                                        ...prev,
                                        waypoints: prev.waypoints.filter((_, i) => i !== idx),
                                      }))
                                    }
                                    className="text-[#8e95a2] hover:text-[#fca5a5] cursor-pointer"
                                    title={t.showcasePanel.deleteWaypointTitle}
                                  >
                                    <X size={11} />
                                  </button>
                                </div>
                              ))}
                              {motion.waypoints.length < 2 && (
                                <div className="text-[10px] text-[#a5abb6]">
                                  {t.showcasePanel.routeNeedTwo}
                                </div>
                              )}
                            </div>

                            <div className="grid grid-cols-2 gap-1">
                              <button
                                onClick={() =>
                                  updateActorMotion(selectedActor.id, (prev) => ({
                                    ...prev,
                                    waypoints: prev.waypoints.slice(0, -1),
                                  }))
                                }
                                disabled={motion.waypoints.length === 0}
                                className="h-6 text-[10px] bg-[#1b1d22] hover:bg-[#24272e] text-[#cfd4dc] border border-[#2e323b] rounded-[2px] disabled:opacity-35 cursor-pointer"
                              >
                                {t.showcasePanel.undoWaypoint}
                              </button>
                              <button
                                onClick={() =>
                                  updateActorMotion(selectedActor.id, (prev, actor) => ({
                                    ...prev,
                                    waypoints: [
                                      [
                                        Math.round(actor.position[0] * 10) / 10,
                                        Math.round(actor.position[2] * 10) / 10,
                                      ],
                                    ],
                                  }))
                                }
                                className="h-6 text-[10px] bg-[#241717] hover:bg-[#382020] text-[#e5a8a8] border border-[#4a2b2b] rounded-[2px] cursor-pointer"
                              >
                                {t.showcasePanel.resetWaypoints}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </>
              )}
            </div>
          </div>
          )}
        </aside>
        )}
      </div>

      {/* === 確認ダイアログ（オールクリア / 新規プロジェクト / デフォルト読込） === */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setConfirmDialog(null)}
        >
          <div
            className="w-[380px] max-w-[94vw] bg-[#131418] border border-[#3a3f4a] rounded-[2px] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 h-10 bg-[#181a1f] border-b border-[#282b33] flex items-center justify-between">
              <div className="flex items-center gap-2 text-[11px] font-bold tracking-[0.1em] text-[#e6e8ec]">
                <AlertTriangle
                  size={14}
                  className={confirmDialog === 'loadDefault' ? 'text-[#d97706]' : 'text-[#e5a8a8]'}
                />
                <span>
                  {confirmDialog === 'allClear'
                    ? t.dialog.allClearBadge
                    : confirmDialog === 'newProject'
                      ? t.dialog.newProjectBadge
                      : t.dialog.loadDefaultBadge}
                </span>
              </div>
              <button
                onClick={() => setConfirmDialog(null)}
                className="text-[#8b929e] hover:text-[#e6e8ec] cursor-pointer"
                title={t.dialog.closeTitle}
              >
                <X size={14} />
              </button>
            </div>

            <div className="p-4 space-y-2.5">
              <p className="text-[13px] font-bold text-[#f3f4f6]">
                {confirmDialog === 'allClear'
                  ? t.dialog.allClearTitle
                  : confirmDialog === 'newProject'
                    ? t.dialog.newProjectTitle
                    : t.dialog.loadDefaultTitle}
              </p>
              <p className="text-[11px] leading-relaxed text-[#9ca3af]">
                {confirmDialog === 'allClear'
                  ? t.dialog.allClearBody(objects.length, groundTileCount)
                  : confirmDialog === 'newProject'
                    ? t.dialog.newProjectBody(objects.length, groundTileCount)
                    : t.dialog.loadDefaultBody(objects.length)}
              </p>
            </div>

            <div className="px-4 py-3 bg-[#101215] border-t border-[#20232a] flex items-center justify-end gap-2">
              <button
                onClick={() => setConfirmDialog(null)}
                className="px-3 h-7 text-[11px] font-medium rounded-[2px] border border-[#2e323b] bg-[#1b1d22] hover:bg-[#24272e] text-[#cfd4dc] cursor-pointer"
              >
                {t.dialog.cancel}
              </button>
              {confirmDialog === 'allClear' && (
                <button
                  onClick={executeAllClear}
                  className="px-3 h-7 text-[11px] font-semibold rounded-[2px] border border-[#6b3030] bg-[#3a1c1c] hover:bg-[#4d2424] text-[#f5c2c2] cursor-pointer"
                >
                  {t.dialog.confirmAllClear}
                </button>
              )}
              {confirmDialog === 'newProject' && (
                <button
                  onClick={executeNewProject}
                  className="px-3 h-7 text-[11px] font-semibold rounded-[2px] border border-[#6b3030] bg-[#3a1c1c] hover:bg-[#4d2424] text-[#f5c2c2] cursor-pointer"
                >
                  {t.dialog.confirmNewProject}
                </button>
              )}
              {confirmDialog === 'loadDefault' && (
                <button
                  onClick={executeLoadDefault}
                  className="px-3 h-7 text-[11px] font-semibold rounded-[2px] border border-[#7c4a12] bg-[#d97706] hover:bg-[#b45309] text-[#111215] cursor-pointer"
                >
                  {t.dialog.confirmLoadDefault}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <PwaOfflineBadge isOnline={isOnline} />
      <PwaIosInstallModal
        open={iosGuideOpen && !isStandalone}
        onClose={() => setIosGuideOpen(false)}
      />
    </div>
  );
}
