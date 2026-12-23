import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import {
  isFirebaseConfigured,
  initAuthListener,
  signUpAccount,
  signInAccount,
  signOutAccount,
  apiFetch,
  syncDesignsFromCloud,
  saveDesignToCloud,
  renameDesignInCloud,
  deleteDesignFromCloud,
  syncCustomTailorsFromCloud,
  saveCustomTailorToCloud,
  syncOrdersFromCloud,
  createOrderInCloud,
  updateOrderStageInCloud,
  deleteOrderFromCloud,
  saveColorAnalysisToCloud
} from './api/client.js';

const STORAGE_KEY = 'STITCH3D_SAVED_DESIGNS_V1';

const GARMENTS = [
  { id: 'Polo Shirt', icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 3l4 2 4-2 5 4-2.5 4-2.5-1.5V21H8V9.5L5.5 11 3 7l5-4z"/></svg>' },
  { id: 'Hoodie', icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 3c0-1 1.5-1.5 3-1.5S15 2 15 3l5 3.5L21 15l-3 .8V21H6v-5.2L3 15l1-8.5L9 3z"/></svg>' },
  { id: 'Jacket', icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 3h8l5 4-1 10-3 .5V21h-4.5V8h-1v13H7v-3.5L4 17 3 7l5-4z"/></svg>' },
  { id: 'T-Shirt', icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 3c1 1.5 5 1.5 6 0l6 4-2.5 4-2.5-1.5V21H8V9.5L5.5 11 3 7l6-4z"/></svg>' },
  { id: "Women's Top", icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 3h2l2 3 2-3h2l1.5 5.5L16 12l1 9H7l1-9-1.5-3.5L8 3z"/></svg>' },
  { id: 'Sweatshirt', icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 3.5c1 1.3 5 1.3 6 0l5.5 3.8L21.5 16l-3.2.8L17.5 11V21h-11V11l-.8 5.8L2.5 16l1-8.7L9 3.5z"/></svg>' },
  { id: 'Shirt', icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 3l4 2 4-2 5 4-1.5 10-3-.5V21H7.5v-4.5l-3 .5L3 7l5-4z"/></svg>' },
  { id: 'Jeans', icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 3h12l1 18h-5l-2-10-2 10H5L6 3z"/></svg>' },
  { id: 'Trousers', icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 3h12v18h-4.5L12 10l-1.5 11H6V3z"/></svg>' },
  { id: 'Dress', icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 3l3 2 3-2 2 5-2 4 4 9H5l4-9-2-4 2-5z"/></svg>' },
  { id: 'Skirt', icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4h10l3 16H4L7 4z"/></svg>' }
];

const PANTONE = [
  { hex: '#F3EFE6', name: 'Ivory Cream' },
  { hex: '#D9C7B2', name: 'Sand Beige' },
  { hex: '#C6B094', name: 'Warm Khaki' },
  { hex: '#B8A99A', name: 'Stone Taupe' },
  { hex: '#C95B3C', name: 'Terracotta' },
  { hex: '#D96B27', name: 'Rust Amber' },
  { hex: '#9E1B32', name: 'Crimson Wine' },
  { hex: '#6E183D', name: 'Plum Berry' },
  { hex: '#4A5D73', name: 'Slate Denim' },
  { hex: '#CBBBA0', name: 'Oatmeal Heather' },
  { hex: '#264982', name: 'Cobalt Blue' },
  { hex: '#4A3B32', name: 'Espresso Brown' },
  { hex: '#1F3B2C', name: 'Forest Pine' },
  { hex: '#123542', name: 'Deep Teal' },
  { hex: '#0D1B36', name: 'Midnight Navy' },
  { hex: '#18191C', name: 'Obsidian Noir' }
];

const COLOR_COMBOS = [
  { label: 'Oat + Noir', body: '#CBBBA0', sleeves: '#CBBBA0', collar: '#18191C', pockets: '#B8A99A' },
  { label: 'Navy + Ivory', body: '#0D1B36', sleeves: '#0D1B36', collar: '#F3EFE6', pockets: '#1E3A8A' },
  { label: 'Pine + Sand', body: '#1F3B2C', sleeves: '#1F3B2C', collar: '#D9C7B2', pockets: '#1F3B2C' },
  { label: 'Varsity', body: '#264982', sleeves: '#F3EFE6', collar: '#0D1B36', pockets: '#F3EFE6' }
];

const FABRICS = [
  { name: 'Pique Knit', gsm: '220 GSM', rough: 0.88, metal: 0.0, clear: 0.0, sheen: 0.55, sheenRough: 0.65, nScale: 0.24, bg: 'radial-gradient(circle, #d6ccb8 1px, #b9ad99 1px)', size: '4px 4px' },
  { name: 'Jersey', gsm: '180 GSM', rough: 0.86, metal: 0.0, clear: 0.0, sheen: 0.58, sheenRough: 0.62, nScale: 0.16, bg: 'linear-gradient(135deg, #767a80 25%, #8a8f96 50%, #6d7177 75%)', size: '6px 6px' },
  { name: 'Interlock', gsm: '240 GSM', rough: 0.82, metal: 0.0, clear: 0.0, sheen: 0.60, sheenRough: 0.58, nScale: 0.14, bg: 'linear-gradient(90deg, #8b8f96 50%, #7d8188 50%)', size: '4px 4px' },
  { name: 'Rib Knit', gsm: '260 GSM', rough: 0.89, metal: 0.0, clear: 0.0, sheen: 0.50, sheenRough: 0.68, nScale: 0.30, bg: 'repeating-linear-gradient(90deg, #9a8670 0 2px, #7b6955 2px 4px)', size: '6px 6px' },
  { name: 'Oxford', gsm: '165 GSM', rough: 0.84, metal: 0.0, clear: 0.0, sheen: 0.38, sheenRough: 0.65, nScale: 0.22, bg: 'repeating-linear-gradient(45deg, #b8bcc4 0 2px, #9aa0a9 2px 4px)', size: '5px 5px' },
  { name: 'Cotton', gsm: '190 GSM', rough: 0.88, metal: 0.0, clear: 0.0, sheen: 0.44, sheenRough: 0.66, nScale: 0.18, bg: 'radial-gradient(#cbd5e1 1px, #94a3b8 1px)', size: '3px 3px' },
  { name: 'Denim', gsm: '380 GSM', rough: 0.91, metal: 0.0, clear: 0.0, sheen: 0.28, sheenRough: 0.72, nScale: 0.28, bg: 'repeating-linear-gradient(-45deg, #334e73 0 2px, #243b5a 2px 4px)', size: '6px 6px' },
  { name: 'Silk', gsm: '110 GSM', rough: 0.38, metal: 0.0, clear: 0.0, sheen: 0.92, sheenRough: 0.28, nScale: 0.08, bg: 'linear-gradient(135deg, #e2e8f0, #94a3b8, #f8fafc)', size: '100% 100%' },
  { name: 'Polyester', gsm: '155 GSM', rough: 0.56, metal: 0.01, clear: 0.0, sheen: 0.48, sheenRough: 0.45, nScale: 0.12, bg: 'linear-gradient(90deg, #64748b, #94a3b8)', size: '8px 8px' },
  { name: 'Linen', gsm: '205 GSM', rough: 0.93, metal: 0.0, clear: 0.0, sheen: 0.28, sheenRough: 0.74, nScale: 0.26, bg: 'repeating-linear-gradient(0deg, #d6ccb8 0 2px, #bfb39d 2px 5px)', size: '6px 6px' },
  { name: 'Leather', gsm: '460 GSM', rough: 0.38, metal: 0.02, clear: 0.14, sheen: 0.10, sheenRough: 0.42, nScale: 0.24, bg: 'radial-gradient(#3b3532 1px, #1f1b19 1px)', size: '4px 4px' },
  { name: 'Wool', gsm: '360 GSM', rough: 0.94, metal: 0.0, clear: 0.0, sheen: 0.68, sheenRough: 0.70, nScale: 0.25, bg: 'radial-gradient(#6b7280 1px, #4b5563 1px)', size: '3px 3px' }
];

const state = {
  id: null,
  title: 'Bespoke Oatmeal Polo',
  garment: 'Polo Shirt',
  activeZone: 'all',
  colors: { body: '#CBBBA0', sleeves: '#CBBBA0', collar: '#CBBBA0', pockets: '#B8A99A' },
  fabric: 'Pique Knit',
  layers: [
    { id: 'lay_logo', name: 'Logo', kind: 'logo', visible: true, thumb: 'FA' },
    { id: 'lay_pattern', name: 'Pattern', kind: 'pattern', visible: false, thumb: 'PAT' },
    { id: 'lay_texture', name: 'Texture', kind: 'texture', visible: true, thumb: 'TEX' },
    { id: 'lay_base', name: 'Base Fabric', kind: 'baseFabric', visible: true, thumb: 'BASE' }
  ],
  selectedLayerId: 'lay_logo',
  placement: { zone: 'front', u: 0.36, v: 0.34, scale: 1.0, rotationDeg: 0, imageUrl: null },
  gridVisible: true,
  turntable: false
};

const pbrMapCache = {};
const texLoader = new THREE.TextureLoader();

// ============================================================
// 1. RENDERER + ATELIER SOFTBOX STUDIO PHOTOGRAPHY ENVIRONMENT
// ============================================================
const container = document.getElementById('viewport');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b1f27);
scene.fog = new THREE.FogExp2(0x1b1f27, 0.028);

const initW = Math.max(container.clientWidth || window.innerWidth, 1);
const initH = Math.max(container.clientHeight || (window.innerHeight - 46), 1);
const camera = new THREE.PerspectiveCamera(24, initW / initH, 0.1, 100);
camera.position.set(0.24, 1.23, 2.34);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(initW, initH);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);
const studioEnv = new THREE.Scene();
studioEnv.background = new THREE.Color(0x191d24);
const makeLightCard = (w, h, col, int, pos, look) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col }));
  m.material.color.multiplyScalar(int);
  m.position.set(...pos); m.lookAt(...look);
  studioEnv.add(m);
};
makeLightCard(8.5, 6.5, 0xfff8ef, 1.80, [4.6, 5.0, 4.4], [0, 1.2, 0]);
makeLightCard(7.0, 5.5, 0xdbeafe, 1.15, [-5.2, 2.4, 3.8], [0, 1.2, 0]);
makeLightCard(3.5, 6.5, 0xf1f5f9, 1.20, [-4.8, 3.4, -3.2], [0, 1.2, 0]);
makeLightCard(9.0, 9.0, 0x262b34, 0.85, [0, -3.5, 0], [0, 1.2, 0]);
scene.environment = pmrem.fromScene(studioEnv, 0.06).texture;
scene.environmentIntensity = 0.48;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 1.19, 0);
controls.minDistance = 0.9;
controls.maxDistance = 5.5;
controls.maxPolarAngle = Math.PI / 2 + 0.08;
controls.minPolarAngle = 0.2;

// NATURAL 3-POINT SOFTBOX STUDIO PHOTOGRAPHY RIG
const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x2a313d, 0.78);
scene.add(hemiLight);

const keyLight = new THREE.SpotLight(0xfff7ed, 3.2, 22, Math.PI / 3.2, 0.86);
keyLight.position.set(2.5, 4.1, 3.3);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.bias = -0.0002;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xdce8ff, 0.82);
fillLight.position.set(-3.4, 2.2, 2.8);
scene.add(fillLight);

const rimLight = new THREE.SpotLight(0xf8fafc, 1.55, 16, Math.PI / 2.6, 0.80);
rimLight.position.set(-2.4, 3.5, -2.9);
scene.add(rimLight);

// SEAMLESS DARK ATELIER CYCLORAMA STUDIO STAGE
const envGroup = new THREE.Group();
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(18, 64),
  new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.78, metalness: 0.04 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
envGroup.add(floor);

const gridHelper = new THREE.GridHelper(6, 24, 0x64748b, 0x334155);
gridHelper.position.y = 0.004;
gridHelper.material.transparent = true;
gridHelper.material.opacity = 0.12;
gridHelper.visible = true;
envGroup.add(gridHelper);

const wallTexCanvas = document.createElement('canvas');
wallTexCanvas.width = 512; wallTexCanvas.height = 512;
const wctx = wallTexCanvas.getContext('2d');
const wg = wctx.createRadialGradient(256, 220, 40, 256, 256, 360);
wg.addColorStop(0.0, '#333b48');
wg.addColorStop(0.55, '#242934');
wg.addColorStop(1.0, '#161a22');
wctx.fillStyle = wg;
wctx.fillRect(0, 0, 512, 512);
const wallTex = new THREE.CanvasTexture(wallTexCanvas);
wallTex.colorSpace = THREE.SRGBColorSpace;

const wall = new THREE.Mesh(
  new THREE.CylinderGeometry(8.5, 8.5, 6.4, 64, 1, true, Math.PI * 0.45, Math.PI * 1.10),
  new THREE.MeshBasicMaterial({ map: wallTex, side: THREE.BackSide })
);
wall.position.y = 2.6;
envGroup.add(wall);

const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = 256; shadowCanvas.height = 256;
const sctx = shadowCanvas.getContext('2d');
const sgrad = sctx.createRadialGradient(128, 128, 14, 128, 128, 128);
sgrad.addColorStop(0, 'rgba(0,0,0,0.48)');
sgrad.addColorStop(0.55, 'rgba(0,0,0,0.16)');
sgrad.addColorStop(1, 'rgba(0,0,0,0)');
sctx.fillStyle = sgrad; sctx.fillRect(0, 0, 256, 256);
const contactShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(2.4, 2.4),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
);
contactShadow.rotation.x = -Math.PI / 2;
contactShadow.position.y = 0.006;
envGroup.add(contactShadow);
scene.add(envGroup);

let clothingGroup = new THREE.Group();
let defaultEmblem = null;
let customDecal = null;
let customPatternTex = null;
scene.add(clothingGroup);

// ============================================================
// 2. YARN ALBEDO + TANGENT-SPACE NORMAL + ROUGHNESS MAPS
// ============================================================
function getFabricPBRMaps(fabricName) {
  if (pbrMapCache[fabricName]) return pbrMapCache[fabricName];
  const N = 512;
  const height = new Float32Array(N * N);
  const grain = new Float32Array(N * N);
  const lower = fabricName.toLowerCase();

  const hash = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let h = 0.5, g = 0.99;
      const rnd = hash(x, y);
      const fiber = (hash(Math.floor(x / 2), Math.floor(y / 2)) - 0.5) * 0.025;
      const slub = (hash(Math.floor(x / 8), Math.floor(y / 4)) - 0.5) * 0.018;
      if (lower.includes('pique')) {
        // Staggered organic micro-cell knit (zero horizontal moire banding!)
        const freq = (Math.PI * 2) / 5.5;
        const rx = x * 0.9239 - y * 0.3827;
        const ry = x * 0.3827 + y * 0.9239;
        const pit = Math.cos(rx * freq) * 0.5 + Math.cos(ry * freq) * 0.5;
        h = 0.44 + pit * 0.20 + fiber * 1.1 + slub;
        g = 0.978 + pit * 0.018 + (rnd - 0.5) * 0.014 + slub * 0.35;
      } else if (lower.includes('rib')) {
        const rib = 0.5 + 0.42 * Math.sin((x / 6) * Math.PI * 2);
        h = 0.32 + rib * 0.56 + Math.sin((y / 4) * Math.PI * 2) * 0.05 + fiber;
        g = 0.955 + rib * 0.06 + (rnd - 0.5) * 0.015;
      } else if (lower.includes('denim')) {
        const freq = (Math.PI * 2) / 5;
        const twill = 0.5 + 0.5 * Math.sin((x + y * 1.2) * freq);
        const indigoVar = (hash(Math.floor(x / 4), Math.floor(y / 3)) - 0.5) * 0.045;
        h = 0.34 + twill * 0.48 + indigoVar;
        g = 0.95 + twill * 0.065 + (rnd - 0.5) * 0.022 + indigoVar * 0.5;
      } else if (lower.includes('oxford') || lower.includes('linen')) {
        const freq = (Math.PI * 2) / 4;
        const warp = Math.sin(x * freq), weft = Math.sin(y * freq);
        const basket = 0.5 + 0.32 * (warp * 0.5 - weft * 0.5);
        const linenSlub = lower.includes('linen') ? (Math.sin(y * 0.22 + hash(0, Math.floor(y / 5)) * 2.2) * 0.08) : 0;
        h = basket + linenSlub + fiber;
        g = 0.965 + basket * 0.045 + (rnd - 0.5) * 0.018;
      } else if (lower.includes('leather')) {
        h = 0.5 + 0.20 * Math.sin(x * 0.28 + Math.cos(y * 0.25) * 1.8) * Math.cos(y * 0.29 + Math.sin(x * 0.22) * 1.5);
        g = 0.97 + h * 0.04 + (rnd - 0.5) * 0.015;
      } else if (lower.includes('wool')) {
        h = 0.5 + 0.14 * Math.sin(x * 0.32 + y * 0.24) + (rnd - 0.5) * 0.22 + slub;
        g = 0.955 + h * 0.055 + (rnd - 0.5) * 0.032;
      } else if (lower.includes('silk')) {
        h = 0.5 + 0.04 * Math.sin(y * 1.1 + x * 0.25);
        g = 0.985 + h * 0.02;
      } else {
        const freq = (Math.PI * 2) / 5;
        const vKnit = 0.5 + 0.24 * Math.cos(x * freq) * Math.sin((y + Math.abs(Math.sin(x * freq * 0.5)) * 1.6) * freq);
        h = vKnit + fiber + slub;
        g = 0.97 + vKnit * 0.04 + (rnd - 0.5) * 0.016;
      }
      height[y * N + x] = Math.max(0, Math.min(1, h));
      grain[y * N + x] = Math.max(0.88, Math.min(1.03, g));
    }
  }

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = N; albedoCanvas.height = N;
  const actx = albedoCanvas.getContext('2d');
  const aImg = actx.createImageData(N, N);

  const normCanvas = document.createElement('canvas');
  normCanvas.width = N; normCanvas.height = N;
  const nctx = normCanvas.getContext('2d');
  const nImg = nctx.createImageData(N, N);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = N; roughCanvas.height = N;
  const rctx = roughCanvas.getContext('2d');
  const rImg = rctx.createImageData(N, N);

  const strength = 1.9;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const xm = (x - 1 + N) % N, xp = (x + 1) % N;
      const ym = (y - 1 + N) % N, yp = (y + 1) % N;
      const dx = (height[y * N + xp] - height[y * N + xm]) * strength;
      const dy = (height[yp * N + x] - height[ym * N + x]) * strength;
      const len = Math.hypot(dx, dy, 1);
      const idx = (y * N + x) * 4;

      const av = Math.min(255, Math.round(grain[y * N + x] * 250));
      aImg.data[idx] = av; aImg.data[idx + 1] = av; aImg.data[idx + 2] = av; aImg.data[idx + 3] = 255;

      nImg.data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;

      const rv = Math.round((0.76 + (1 - height[y * N + x]) * 0.24) * 255);
      rImg.data[idx] = rv; rImg.data[idx + 1] = rv; rImg.data[idx + 2] = rv; rImg.data[idx + 3] = 255;
    }
  }
  actx.putImageData(aImg, 0, 0);
  nctx.putImageData(nImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 8);
  const makeRepTex = (canvas, isColor = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.repeat.set(34, 18);
    return tex;
  };

  pbrMapCache[fabricName] = {
    albedoMap: makeRepTex(albedoCanvas, true),
    normalMap: makeRepTex(normCanvas, false),
    roughnessMap: makeRepTex(roughCanvas, false)
  };
  return pbrMapCache[fabricName];
}

function getPatternMap(hex) {
  if (customPatternTex) return customPatternTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  // Yarn-dyed multi-weight shirting stripe pattern anchored to active garment base color
  const baseCol = new THREE.Color(hex || '#5b84b1');
  const lightStripe = baseCol.clone().lerp(new THREE.Color('#f7f7f4'), 0.78).getStyle();
  const deepStripe = baseCol.clone().offsetHSL(0, 0.06, -0.18).getStyle();
  const accentStripe = baseCol.getHSL({}).l > 0.45 ? 'rgba(138, 36, 52, 0.62)' : 'rgba(226, 232, 240, 0.55)';
  ctx.fillStyle = baseCol.getStyle();
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = lightStripe;
    ctx.fillRect(x + 2, 0, 7, 256);
    ctx.fillRect(x + 15, 0, 4, 256);
    ctx.fillStyle = deepStripe;
    ctx.fillRect(x + 10, 0, 3, 256);
    ctx.fillRect(x + 24, 0, 2, 256);
    ctx.fillStyle = accentStripe;
    ctx.fillRect(x + 21, 0, 1.5, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(9, 4);
  return tex;
}

function isLayerVisible(kind) {
  return state.layers.some(l => l.kind === kind && l.visible);
}

function fillUniformAO(geo, shade = 0.96) {
  const count = geo.attributes.position.count;
  const cols = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = shade; cols[i * 3 + 1] = shade; cols[i * 3 + 2] = shade;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}

function makePartMaterial(partKey) {
  const fab = FABRICS.find(f => f.name === state.fabric) || FABRICS[0];
  const baseVis = isLayerVisible('baseFabric');
  const texVis = isLayerVisible('texture');
  const patVis = isLayerVisible('pattern');
  const col = baseVis ? (state.colors[partKey] || state.colors.body) : '#555b66';
  const maps = getFabricPBRMaps(state.fabric);
  const fabIdx = (() => {
    const l = state.fabric.toLowerCase();
    if (l.includes('pique')) return 1;
    if (l.includes('rib')) return 2;
    if (l.includes('denim')) return 3;
    if (l.includes('oxford') || l.includes('linen')) return 4;
    if (l.includes('silk')) return 5;
    if (l.includes('leather')) return 6;
    return 7;
  })();

  const mat = new THREE.MeshPhysicalMaterial({
    color: patVis ? new THREE.Color('#ffffff') : new THREE.Color(col),
    map: patVis ? getPatternMap(col) : (texVis ? maps.albedoMap : null),
    normalMap: texVis ? maps.normalMap : null,
    normalScale: texVis ? new THREE.Vector2(fab.nScale, fab.nScale) : new THREE.Vector2(0, 0),
    roughnessMap: texVis ? maps.roughnessMap : null,
    roughness: fab.rough,
    metalness: fab.metal,
    clearcoat: fab.clear,
    clearcoatRoughness: 0.42,
    sheen: fab.sheen,
    sheenRoughness: fab.sheenRough || 0.48,
    sheenColor: new THREE.Color(col).offsetHSL(0, 0, 0.24),
    vertexColors: true,
    side: THREE.DoubleSide
  });

  // Realistic cloth-drape wrinkle normal & crease shading + triplanar micro-weave
  const drapeStrength = lowerName => {
    if (lowerName.includes('leather')) return 0.35;
    if (lowerName.includes('wool') || lowerName.includes('denim')) return 0.72;
    if (lowerName.includes('linen')) return 1.25;
    if (lowerName.includes('silk')) return 1.15;
    return 1.0;
  };
  const dStr = drapeStrength(state.fabric.toLowerCase());
  mat.customProgramCacheKey = () => `cloth_v3_${fabIdx}_${texVis ? 1 : 0}_${Math.round(dStr * 10)}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFabId = { value: fabIdx };
    shader.uniforms.uTexOn = { value: texVis ? 1.0 : 0.0 };
    shader.uniforms.uDrapeStr = { value: dStr };
    shader.vertexShader = 'varying vec3 vClothWPos;\nvarying vec3 vClothWNorm;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nvClothWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvClothWNorm = normalize(mat3(modelMatrix) * objectNormal);'
    );
    shader.fragmentShader = 'varying vec3 vClothWPos;\nvarying vec3 vClothWNorm;\nuniform float uFabId;\nuniform float uTexOn;\nuniform float uDrapeStr;\n' + shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float clothMicroH = 0.0;
        float clothDrapeH = 0.0;
        {
          // Asymmetric real-garment cloth wrinkles (underarm pulls, pressed torso folds, elbow crinkles)
          vec3 wp = vClothWPos;
          float asym = sin(wp.x * 5.7 + 0.8) * 0.14 + cos(wp.y * 4.3 - 0.5) * 0.10;
          // 1) Crisp narrow underarm diagonal tension creases radiating into ribs
          float armL = exp(-pow(length(wp.xy - vec2(-0.20, 1.38)) / 0.19, 2.0));
          float armR = exp(-pow(length(wp.xy - vec2( 0.20, 1.38)) / 0.19, 2.0));
          float diagL = sin((wp.y - wp.x * 0.85) * 42.0 + wp.y * 4.0);
          float diagR = sin((wp.y + wp.x * 0.85) * 40.0 + wp.y * 3.5 + 0.7);
          // 2) Smooth long vertical gravity drape folds (zero lumpy stomach craters!)
          float midW = smoothstep(1.42, 0.96, wp.y) * smoothstep(0.28, 0.02, abs(wp.x));
          float vFold1 = sin(wp.x * 16.5 + wp.y * 1.8 + 0.5);
          float vFold2 = cos(wp.x * 27.0 - wp.y * 2.4 + 1.3);
          // 3) Sleeve elbow & forearm cloth creases
          float slvW = smoothstep(0.21, 0.27, abs(wp.x));
          float slvCrease = sin(wp.y * 36.0 + wp.x * 12.0 * sign(wp.x) + sin(wp.y * 8.0) * 1.1);
          // 4) Placket subtle sewing pucker
          float placketW = exp(-pow(wp.x / 0.026, 2.0)) * smoothstep(0.84, 1.48, wp.y);
          float pucker = sin(wp.y * 54.0) * placketW * 0.28;
          float rawDrape = (armL * diagL * 0.42 + armR * diagR * 0.42)
                         + midW * (vFold1 * 0.36 + vFold2 * 0.18)
                         + slvW * slvCrease * 0.46
                         + pucker;
          clothDrapeH = rawDrape * uDrapeStr;
          diffuseColor.rgb *= clamp(0.968 + clothDrapeH * 0.048, 0.88, 1.035);
        }
        if (uTexOn > 0.5) {
          vec3 tpW = abs(normalize(vClothWNorm));
          tpW = pow(tpW, vec3(4.0));
          tpW /= max(0.001, tpW.x + tpW.y + tpW.z);
          vec2 uvF = vClothWPos.xy * 1150.0;
          vec2 uvS = vClothWPos.zy * 1150.0;
          float atten = clamp(1.0 - max(fwidth(uvF.x), fwidth(uvF.y)) * 0.45, 0.05, 1.0);
          float micro = 0.0;
          if (uFabId < 1.5) {
            float g1 = cos(uvF.x * 0.62 + uvF.y * 0.41) * cos(uvF.y * 0.68 - uvF.x * 0.36);
            float g2 = cos(uvS.x * 0.62 + uvS.y * 0.41) * cos(uvS.y * 0.68 - uvS.x * 0.36);
            micro = (g1 * tpW.z + g2 * (tpW.x + tpW.y)) * atten;
            clothMicroH = micro * 0.6;
            diffuseColor.rgb *= (0.997 + 0.005 * micro);
          } else if (uFabId < 3.5) {
            float tF = sin(uvF.x * 0.8 + uvF.y * 0.85);
            float tS = sin(uvS.x * 0.8 + uvS.y * 0.85);
            micro = (tF * tpW.z + tS * (tpW.x + tpW.y)) * atten;
            clothMicroH = micro;
            diffuseColor.rgb *= (0.995 + 0.010 * micro);
          } else if (uFabId < 4.5) {
            float oF = (sin(uvF.x * 0.9) * 0.5 - sin(uvF.y * 0.9) * 0.5) * atten;
            clothMicroH = oF;
            diffuseColor.rgb *= (0.995 + 0.009 * oF);
          } else if (uFabId > 6.5) {
            float jF = cos(uvF.x * 1.1) * sin(uvF.y * 1.1) * atten;
            clothMicroH = jF * 0.55;
            diffuseColor.rgb *= (0.996 + 0.007 * jF);
          }
        }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 dPosX = dFdx(vViewPosition);
          vec3 dPosY = dFdy(vViewPosition);
          vec3 r1 = cross(dPosY, normal);
          vec3 r2 = cross(normal, dPosX);
          float det = dot(dPosX, r1);
          if (abs(det) > 1e-7) {
            float totalH = clothDrapeH * 0.011 + (uTexOn > 0.5 ? clothMicroH * 0.00030 : 0.0);
            float dHdx = dFdx(totalH);
            float dHdy = dFdy(totalH);
            vec3 surfGrad = sign(det) * (dHdx * r1 + dHdy * r2);
            normal = normalize(abs(det) * normal - surfGrad);
          }
        }`
      );
  };
  return mat;
}

function makeInnerLiningMaterial(baseHex) {
  const c = new THREE.Color(baseHex || '#3a3f4a');
  const hsl = {};
  c.getHSL(hsl);
  const innerCol = new THREE.Color().setHSL(hsl.h, hsl.s * 0.65, Math.max(0.10, hsl.l * 0.36));
  return new THREE.MeshStandardMaterial({
    color: innerCol,
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.BackSide
  });
}

function makeStitchMaterial(baseHex, subtle = false) {
  const c = new THREE.Color(baseHex);
  const lum = c.getHSL({}).l;
  const shift = subtle ? (lum > 0.45 ? -0.10 : 0.10) : (lum > 0.45 ? -0.32 : 0.26);
  const stitchColor = c.clone().offsetHSL(0, -0.05, shift);
  return new THREE.MeshStandardMaterial({
    color: stitchColor,
    roughness: 0.85,
    metalness: 0.0
  });
}

// ============================================================
// 3. ANATOMICAL LOFTED SURFACE & CURVED SLEEVE ENGINE
// ============================================================
function evaluateTorsoRadius(t, angle, opts = {}) {
  const {
    yMin = 0.85,
    yMax = 1.58,
    shoulderW = 0.252,
    chestW = 0.238,
    waistW = 0.220,
    hemW = 0.224,
    chestD = 0.116,
    waistD = 0.104,
    hemD = 0.108,
    neckDrop = 0.068,
    neckWidth = 0.084,
    isTop = true,
    isDress = false,
    isPelvis = false
  } = opts;

  let rx, rz;
  if (isDress) {
    // Monotonic smooth A-line bell curve (zero horizontal wave bulges!)
    const bell = Math.pow(1 - t, 1.38);
    rx = shoulderW * (1 - bell) + hemW * bell;
    rz = chestD * (1 - bell) + hemD * bell;
  } else if (!isTop) {
    if (t < 0.35) {
      const k = t / 0.35, s = k * k * (3 - 2 * k);
      rx = hemW * (1 - s) + waistW * s;
      rz = hemD * (1 - s) + waistD * s;
    } else if (t < 0.72) {
      const k = (t - 0.35) / 0.37, s = k * k * (3 - 2 * k);
      rx = waistW * (1 - s) + chestW * s;
      rz = waistD * (1 - s) + chestD * s;
    } else {
      const k = (t - 0.72) / 0.28, s = k * k * (3 - 2 * k);
      rx = chestW * (1 - s) + shoulderW * s;
      rz = chestD * (1 - s) + (hemD * 0.4 + waistD * 0.6) * s;
    }
  } else {
    // Smooth upper torso: hem -> tapered waist -> chest -> sloped shoulder -> fitted neck
    if (t < 0.36) {
      const k = t / 0.36, s = k * k * (3 - 2 * k);
      rx = hemW * (1 - s) + waistW * s;
      rz = hemD * (1 - s) + waistD * s;
    } else if (t < 0.76) {
      const k = (t - 0.36) / 0.40, s = k * k * (3 - 2 * k);
      rx = waistW * (1 - s) + chestW * s;
      rz = waistD * (1 - s) + chestD * s;
    } else if (t < 0.87) {
      const k = (t - 0.76) / 0.11, s = k * k * (3 - 2 * k);
      rx = chestW * (1 - s) + shoulderW * s;
      rz = chestD * (1 - s) + (chestD * 0.84) * s;
    } else {
      const k = (t - 0.87) / 0.13, s = k * k * (3 - 2 * k);
      rx = shoulderW * (1 - s) + neckWidth * s;
      rz = (chestD * 0.84) * (1 - s) + (neckWidth * 0.85) * s;
    }
  }

  const sinA = Math.sin(angle);
  const cosA = Math.cos(angle);
  let drapeOffset = 0;

  // Multi-octave organic cloth creases & tailored compression wrinkles (press-and-wear cotton drape)
  let fbmFold = 0;
  if (isTop || isPelvis) {
    const lowFade = Math.exp(-Math.pow(Math.max(0, t - 0.10) / 0.56, 2));
    const vertDrape1 = Math.sin(angle * 3.0 + t * 1.4 + 0.4) * 0.0082 * lowFade;
    const vertDrape2 = Math.cos(angle * 7.0 - t * 2.5 + 1.1) * 0.0038 * Math.sin(t * Math.PI);
    const organicCrease = Math.sin(angle * 11.0 + Math.sin(t * 7.5 + angle) * 2.2) * 0.0022 * Math.sin(t * Math.PI);
    const hipSlack = Math.sin(angle * 2.0 + 0.35) * 0.0046 * (1 - t);
    fbmFold = vertDrape1 + vertDrape2 + organicCrease + hipSlack;
  }

  if (isTop) {
    if (sinA > 0) {
      const chestFactor = Math.exp(-Math.pow((t - 0.68) / 0.22, 2));
      rz += 0.014 * chestFactor * sinA;
      // Subtle diagonal tension folds radiating softly from underarm across chest & ribs
      const armPhase = (t - 0.48) * 10.5 - Math.abs(cosA) * 4.2;
      const armPull = Math.sin(armPhase) * 0.0028 * Math.exp(-Math.pow((t - 0.62) / 0.18, 2));
      drapeOffset = (fbmFold + armPull) * (1 - Math.max(0, t - 0.78) * 4.2);
      rx += drapeOffset * Math.abs(cosA);
      rz += drapeOffset * sinA;
    } else {
      const spine = -0.007 * Math.exp(-Math.pow(cosA / 0.32, 2)) * Math.sin(t * Math.PI);
      drapeOffset = fbmFold * 0.75 * (1 - Math.max(0, t - 0.78) * 4.2);
      rz += spine + drapeOffset;
    }
  }

  let y = yMin + t * (yMax - yMin);
  if (isTop && t < 0.16) {
    // Soft organic fabric hem ripple so bottom edge drapes like real sewn cloth
    const hemK = 1 - t / 0.16;
    y += (Math.sin(angle * 3.0 + 0.6) * 0.0032 + Math.cos(angle * 5.0 - 0.9) * 0.0018) * hemK;
  }
  if (isTop && t > 0.78) {
    // Crisp straight-tailored shoulder slope from neck down-outward to sharp armhole tip
    const topK = (t - 0.78) / 0.22;
    const sDrop = opts.sideDrop !== undefined ? opts.sideDrop : 0.048;
    const sideDrop = sDrop * Math.pow(Math.abs(cosA), 1.15) * topK;
    const frontScoop = sinA > 0 ? neckDrop * Math.pow(sinA, 1.30) * Math.pow(topK, 1.15) : 0.012 * Math.pow(-sinA, 1.35) * topK;
    y -= (sideDrop + frontScoop);
  }

  if (isPelvis && t < 0.35) {
    // U-shaped crotch fork: thighs arch upward cleanly into the legs (no horizontal hip ledge!)
    const forkK = 1 - t / 0.35;
    const sideFactor = Math.min(1, Math.max(0, (Math.abs(cosA) - 0.12) * 1.6));
    y += 0.135 * forkK * sideFactor;
    rx *= (1 - 0.04 * forkK * sideFactor);
    rz *= (1 - 0.06 * forkK * sideFactor);
  }

  if (isDress) {
    // Rich vertical draped pleats growing naturally from waist to hem
    const skirtFlare = Math.pow(1 - t, 1.25);
    const pleat = Math.cos(angle * 10 + t * 0.6) * 0.020 * skirtFlare;
    drapeOffset = pleat;
    rx += pleat * Math.abs(cosA);
    rz += pleat * Math.abs(sinA);
  }

  return { pos: new THREE.Vector3(cosA * rx, y, sinA * rz), drapeOffset };
}

function buildSculptedTorso(mat, opts = {}) {
  const grp = new THREE.Group();
  const rings = 48;
  const segs = 72;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const { isTop = true, isDress = false } = opts;

  for (let r = 0; r <= rings; r++) {
    const rawT = r / rings;
    // Turn last bottom ring subtly inward for hem thickness
    const isHemCurl = (r === 0) && (isTop || isDress);
    const t = isHemCurl ? 0.0 : rawT;
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const angle = u * Math.PI * 2;
      const res = evaluateTorsoRadius(t, angle, opts);
      const p = res.pos.clone();
      if (isHemCurl) {
        p.x *= 0.986; p.z *= 0.986; p.y += 0.005;
      }
      positions.push(p.x, p.y, p.z);
      uvs.push(u, t);

      // Soft natural Vertex Ambient Occlusion for textile photorealism
      let ao = 0.99;
      if (isHemCurl) ao = 0.78;
      else if (isTop) {
        const cosA = Math.cos(angle);
        const underArmAO = Math.exp(-Math.pow((t - 0.66) / 0.14, 2)) * Math.pow(Math.abs(cosA), 3) * 0.10;
        const neckAO = t > 0.94 ? ((t - 0.94) / 0.06) * 0.08 : 0;
        const creaseAO = res.drapeOffset < 0 ? Math.min(0.11, -res.drapeOffset * 14) : -Math.min(0.03, res.drapeOffset * 8);
        const hemAO = t < 0.05 ? (1 - t / 0.05) * 0.05 : 0;
        ao = Math.max(0.80, Math.min(1.03, 1.0 - underArmAO - neckAO - creaseAO - hemAO));
      } else if (isDress) {
        const topWaistAO = t > 0.92 ? ((t - 0.92) / 0.08) * 0.12 : 0;
        const pleatAO = res.drapeOffset < 0 ? Math.min(0.14, -res.drapeOffset * 8) : -Math.min(0.04, res.drapeOffset * 3);
        ao = Math.max(0.78, Math.min(1.03, 0.99 - topWaistAO - pleatAO));
      } else {
        const edgeAO = (t < 0.10 || t > 0.90) ? 0.05 : 0;
        ao = 0.99 - edgeAO;
      }
      colors.push(ao, ao, ao);
    }
  }

  const stride = segs + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s, b = a + 1, c = (r + 1) * stride + s, d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  grp.add(new THREE.Mesh(geo, mat));

  // Soft self-fabric inner hem lining so bottom edge has realistic garment depth
  if (isTop || isDress) {
    const innerMat = makeInnerLiningMaterial(state.colors.body);
    const iPos = [], iIdx = [];
    const tBands = isTop ? [0.02, 0.10] : [0.02, 0.14];
    for (let r = 0; r < tBands.length; r++) {
      for (let s = 0; s <= segs; s++) {
        const p = evaluateTorsoRadius(tBands[r], (s / segs) * Math.PI * 2, opts).pos;
        iPos.push(p.x * 0.975, p.y, p.z * 0.975);
      }
    }
    const addBand = (r0, r1) => {
      for (let s = 0; s < segs; s++) {
        const a = r0 * stride + s, b = a + 1, c = r1 * stride + s, d = c + 1;
        iIdx.push(a, b, d, a, d, c);
      }
    };
    addBand(0, 1);
    const iGeo = new THREE.BufferGeometry();
    iGeo.setAttribute('position', new THREE.Float32BufferAttribute(iPos, 3));
    iGeo.setIndex(iIdx);
    iGeo.computeVertexNormals();
    grp.add(new THREE.Mesh(iGeo, innerMat));
  }

  return grp;
}

// 1-Piece Topologically Welded Torso + Sleeves Mesh (0 overlapping shoulder joints!)
function buildWeldedTop(bodyMat, sleeveMat, stitchMat, opts = {}, sleeveOpts = {}) {
  const grp = new THREE.Group();
  const {
    yMin = 0.85, yMax = 1.568,
    shoulderW = 0.264, chestW = 0.256
  } = opts;
  const {
    long = false, capOnly = false, withRibCuff = true, withTipping = false, tailoredCuff = false
  } = sleeveOpts;

  const rings = 88, segs = 112, stride = segs + 1;
  const positions = [], uvs = [], colors = [];
  const holeR0 = 60, holeR1 = 78;
  const leftHole = { side: -1, s0: 20, s1: 36, cA: Math.PI };
  const rightHole = { side: 1, s0: 76, s1: 92, cA: Math.PI * 2 };

  const inHoleQuad = (r, s) =>
    (r >= holeR0 && r < holeR1) &&
    ((s >= leftHole.s0 && s < leftHole.s1) || (s >= rightHole.s0 && s < rightHole.s1));

  // 1. Build continuous torso vertex grid starting front-center (+Z = PI/2) so holes stay interior
  for (let r = 0; r <= rings; r++) {
    const rawT = r / rings;
    const isHemCurl = (r === 0);
    const t = isHemCurl ? 0.0 : rawT;
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const angle = u * Math.PI * 2 + Math.PI * 0.5;
      const res = evaluateTorsoRadius(t, angle, opts);
      const p = res.pos.clone();
      if (isHemCurl) { p.x *= 0.986; p.z *= 0.986; p.y += 0.005; }
      positions.push(p.x, p.y, p.z);
      uvs.push(u, t);

      let ao = 0.99;
      if (isHemCurl) ao = 0.78;
      else {
        const cosA = Math.cos(angle);
        const underArmAO = Math.exp(-Math.pow((t - 0.64) / 0.12, 2)) * Math.pow(Math.abs(cosA), 3) * 0.10;
        const neckAO = t > 0.94 ? ((t - 0.94) / 0.06) * 0.07 : 0;
        const creaseAO = res.drapeOffset < 0 ? Math.min(0.11, -res.drapeOffset * 14) : -Math.min(0.03, res.drapeOffset * 8);
        const hemAO = t < 0.05 ? (1 - t / 0.05) * 0.05 : 0;
        ao = Math.max(0.80, Math.min(1.03, 1.0 - underArmAO - neckAO - creaseAO - hemAO));
      }
      colors.push(ao, ao, ao);
    }
  }

  const torsoIndices = [];
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      if (inHoleQuad(r, s)) continue;
      const a = r * stride + s, b = a + 1, c = (r + 1) * stride + s, d = c + 1;
      torsoIndices.push(a, b, d, a, d, c);
    }
  }

  // 2. Gather exact CCW boundary vertex loops & extrude left/right sleeves directly from torso vertices!
  const sleeveIndices = [];
  for (const h of [leftHole, rightHole]) {
    const ring0 = [];
    for (let s = h.s0; s < h.s1; s++) ring0.push(holeR0 * stride + s);
    for (let r = holeR0; r < holeR1; r++) ring0.push(r * stride + h.s1);
    for (let s = h.s1; s > h.s0; s--) ring0.push(holeR1 * stride + s);
    for (let r = holeR1; r > holeR0; r--) ring0.push(r * stride + h.s0);

    const M = ring0.length; // 40 exact welded vertices!
    const loopPts = [];
    const loopUVs = [];
    let cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < M; i++) {
      const phi = (i / M) * Math.PI * 2 - Math.PI * 0.75;
      const sp = Math.sin(phi);
      const tLoop = 0.785 + 0.108 * (sp >= 0 ? Math.pow(sp, 0.70) : sp);
      const aLoop = h.cA + 0.36 * Math.cos(phi);
      const pt = evaluateTorsoRadius(tLoop, aLoop, opts).pos;
      const vi = ring0[i];
      positions[vi * 3] = pt.x; positions[vi * 3 + 1] = pt.y; positions[vi * 3 + 2] = pt.z;
      loopPts.push(pt.clone());
      loopUVs.push([uvs[vi * 2], uvs[vi * 2 + 1]]);
      cx += pt.x; cy += pt.y; cz += pt.z;
    }
    cx /= M; cy /= M; cz /= M;

    const armEndY = capOnly ? (cy - 0.082) : (long ? (yMin - 0.03) : (cy - 0.215));
    const asymSide = h.side > 0 ? 0.006 : -0.004;
    const midX = cx + h.side * 0.026;
    const endX = cx + h.side * (capOnly ? 0.052 : (long ? 0.148 : 0.088)) + asymSide;
    const curvePts = capOnly
      ? [new THREE.Vector3(cx, cy, cz), new THREE.Vector3(cx + h.side * 0.026, cy - 0.028, 0.003), new THREE.Vector3(endX, armEndY, 0.005)]
      : long
      ? [new THREE.Vector3(cx, cy, cz), new THREE.Vector3(midX, cy - 0.050, 0.003), new THREE.Vector3(cx + h.side * 0.078, cy - 0.195, 0.009), new THREE.Vector3(cx + h.side * 0.114, (cy + armEndY) * 0.5 - 0.05, 0.015), new THREE.Vector3(endX, armEndY, 0.022)]
      : [new THREE.Vector3(cx, cy, cz), new THREE.Vector3(midX, cy - 0.044, 0.003), new THREE.Vector3(cx + h.side * 0.058, cy - 0.130, 0.007), new THREE.Vector3(endX, armEndY, 0.010)];

    const curve = new THREE.CatmullRomCurve3(curvePts);
    const outerRings = long ? 42 : (capOnly ? 16 : 24);
    const totalRings = outerRings + 3;
    const F = new THREE.Vector3(0, 0, h.side);

    let prevRing = ring0;
    for (let kr = 1; kr <= totalRings; kr++) {
      const isInward = kr > outerRings;
      const inStep = kr - outerRings;
      const tk = isInward ? (inStep === 1 ? 0.992 : inStep === 2 ? 0.960 : 0.915) : (kr / outerRings);
      const pt = curve.getPointAt(tk);
      const T = curve.getTangentAt(tk);
      const U = new THREE.Vector3().crossVectors(F, T).normalize();

      const baseR = capOnly
        ? (0.056 - tk * 0.008)
        : long
        ? (0.068 * (1 - tk * 0.36) + Math.sin(tk * Math.PI) * 0.003)
        : (0.068 * (1 - tk * 0.18));
      const shrink = isInward ? (inStep === 1 ? 0.975 : inStep === 2 ? 0.915 : 0.84) : 1.0;
      const blend = kr <= 6 ? ((kr / 6) * (kr / 6) * (3 - 2 * (kr / 6))) : 1.0;

      const curRing = [];
      for (let i = 0; i < M; i++) {
        const phi = (i / M) * Math.PI * 2 - Math.PI * 0.75;
        const cosP = Math.cos(phi), sinP = Math.sin(phi);
        // Natural inner-elbow & forearm fabric compression crinkles + elliptical flat-sleeve profile
        const crinkle = long
          ? Math.sin(tk * 24.0 + Math.cos(phi * 2) * 1.4 + h.side) * 0.0032 * Math.sin(tk * Math.PI)
          : 0.0;
        const fold = (Math.sin(phi * 3 + tk * 3.2 + h.side) * 0.0034 + Math.cos(phi * 5 - tk * 4.5) * 0.0018) * Math.sin(tk * Math.PI) + crinkle;
        // Subtle 2mm seam tuck right at armhole junction so set-in sleeve reads naturally without outline tubes
        const seamTuck = kr === 1 ? 0.975 : 1.0;
        const rx = (baseR * 0.74 + fold) * shrink * seamTuck;
        const ry = (baseR * 1.12 + fold) * shrink * seamTuck;

        const cylX = pt.x + (cosP * rx * F.x + sinP * ry * U.x);
        const cylY = pt.y + (cosP * rx * F.y + sinP * ry * U.y);
        const cylZ = pt.z + (cosP * rx * F.z + sinP * ry * U.z);

        const baseP = loopPts[i];
        const driftX = baseP.x + (pt.x - cx), driftY = baseP.y + (pt.y - cy), driftZ = baseP.z + (pt.z - cz);
        const vx = driftX * (1 - blend) + cylX * blend;
        const vy = driftY * (1 - blend) + cylY * blend;
        const vz = driftZ * (1 - blend) + cylZ * blend;

        const vIdx = positions.length / 3;
        positions.push(vx, vy, vz);
        uvs.push(loopUVs[i][0] + (vx - baseP.x) * 0.6, loopUVs[i][1] + (vy - baseP.y) * 1.1);

        let ao = 0.99;
        if (isInward) ao = inStep === 1 ? 0.92 : (inStep === 2 ? 0.85 : 0.78);
        else if (vy < pt.y && tk < 0.25) ao = 0.89 + (tk / 0.25) * 0.10;
        else if (sinP < -0.35) ao = 0.94;
        colors.push(ao, ao, ao);
        curRing.push(vIdx);
      }

      for (let i = 0; i < M; i++) {
        const next = (i + 1) % M;
        const a = prevRing[i], b = prevRing[next], c = curRing[i], d = curRing[next];
        sleeveIndices.push(a, b, d, a, d, c);
      }
      prevRing = curRing;
    }

    // Softly shadowed self-fabric sleeve interior plug tucked cleanly inside cuff
    const endPt = curve.getPointAt(0.95), endDir = curve.getPointAt(1.0);
    const endR = capOnly ? 0.036 : (long ? 0.033 : 0.042);
    const innerCapMat = makeInnerLiningMaterial(state.colors.sleeves);
    innerCapMat.side = THREE.DoubleSide;
    const innerCap = new THREE.Mesh(
      new THREE.CircleGeometry(endR, 24),
      innerCapMat
    );
    innerCap.position.copy(curve.getPointAt(0.87));
    innerCap.lookAt(endDir);
    grp.add(innerCap);

    if (tailoredCuff && long) {
      // Structured 5.4cm flat-pressed dress shirt barrel cuff with cuff button
      const cuffMid = curve.getPointAt(0.945);
      const cuffTan = curve.getTangentAt(0.945);
      const cuffGeo = fillUniformAO(new THREE.CylinderGeometry(0.048, 0.047, 0.056, 28, 1, true), 0.98);
      const cuffMesh = new THREE.Mesh(cuffGeo, sleeveMat);
      cuffMesh.position.copy(cuffMid);
      cuffMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), cuffTan);
      cuffMesh.scale.set(1.12, 1.0, 0.72);
      grp.add(cuffMesh);
      const cuffBtn = buildTailoredButton(0.0052, 0xf2f0ea, false);
      cuffBtn.position.set(cuffMid.x + h.side * 0.018, cuffMid.y, cuffMid.z + 0.033);
      grp.add(cuffBtn);
    } else if (withRibCuff) {
      const cuffR = long ? 0.045 : 0.056;
      const cuffGeo = fillUniformAO(new THREE.TorusGeometry(cuffR, 0.0040, 10, 32), 0.96);
      const cuff = new THREE.Mesh(cuffGeo, sleeveMat);
      cuff.position.copy(endPt); cuff.lookAt(endDir);
      cuff.scale.set(0.75, 1.10, 1.0);
      grp.add(cuff);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex([...torsoIndices, ...sleeveIndices]);
  geo.addGroup(0, torsoIndices.length, 0);
  geo.addGroup(torsoIndices.length, sleeveIndices.length, 1);
  geo.computeVertexNormals();
  grp.add(new THREE.Mesh(geo, [bodyMat, sleeveMat]));

  // Soft self-fabric bottom hem interior lining
  const innerMat = makeInnerLiningMaterial(state.colors.body);
  const iPos = [], iIdx = [];
  for (const rt of [0.02, 0.10]) {
    for (let s = 0; s <= segs; s++) {
      const p = evaluateTorsoRadius(rt, (s / segs) * Math.PI * 2 + Math.PI * 0.5, opts).pos;
      iPos.push(p.x * 0.975, p.y, p.z * 0.975);
    }
  }
  for (let s = 0; s < segs; s++) {
    const a = s, b = s + 1, c = stride + s, d = stride + s + 1;
    iIdx.push(a, b, d, a, d, c);
  }
  const iGeo = new THREE.BufferGeometry();
  iGeo.setAttribute('position', new THREE.Float32BufferAttribute(iPos, 3));
  iGeo.setIndex(iIdx);
  iGeo.computeVertexNormals();
  grp.add(new THREE.Mesh(iGeo, innerMat));

  return grp;
}

// Anatomical Curved Sleeve Lofted Along Spline + Rolled Cuff & Dark Interior
function buildCurvedSleeve(side, sleeveMat, stitchMat, opts = {}) {
  const {
    long = false,
    capOnly = false,
    withRibCuff = true,
    withTipping = false
  } = opts;

  const sleeveGroup = new THREE.Group();
  const curvePts = capOnly
    ? [
        new THREE.Vector3(side * 0.158, 1.422, 0.0),
        new THREE.Vector3(side * 0.212, 1.404, 0.004),
        new THREE.Vector3(side * 0.244, 1.352, 0.008)
      ]
    : long
    ? [
        new THREE.Vector3(side * 0.165, 1.418, -0.004),
        new THREE.Vector3(side * 0.236, 1.396, 0.002),
        new THREE.Vector3(side * 0.288, 1.255, 0.014),
        new THREE.Vector3(side * 0.320, 1.080, 0.030),
        new THREE.Vector3(side * 0.336, 0.905, 0.045)
      ]
    : [
        new THREE.Vector3(side * 0.165, 1.418, -0.004),
        new THREE.Vector3(side * 0.238, 1.396, 0.002),
        new THREE.Vector3(side * 0.284, 1.305, 0.010),
        new THREE.Vector3(side * 0.304, 1.215, 0.016)
      ];

  const curve = new THREE.CatmullRomCurve3(curvePts);
  const outerRings = long ? 32 : 20;
  const totalRings = outerRings + 3; // +3 rings curl neatly inside cuff for 3D wall thickness!
  const segs = 32;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const frames = curve.computeFrenetFrames(outerRings, false);
  for (let r = 0; r <= totalRings; r++) {
    const isInward = r > outerRings;
    const t = isInward ? Math.max(0.84, 1.0 - (r - outerRings) * 0.04) : r / outerRings;
    const pt = curve.getPointAt(t);
    const fIdx = Math.min(outerRings, Math.round(t * outerRings));
    const N = frames.normals[fIdx];
    const B = frames.binormals[fIdx];

    const baseR = capOnly
      ? (0.068 - t * 0.013)
      : long
      ? ((0.082 + Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) * 0.006) * (1 - t * 0.40))
      : ((0.084 + Math.sin(Math.min(1, t * 2.4) * Math.PI * 0.5) * 0.006) * (1 - t * 0.25));

    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const ang = u * Math.PI * 2;
      // Asymmetric organic arm/elbow gravity creases instead of rigid uniform ripples
      const fold = (Math.sin(ang * 3 + t * 4.5 + side) * 0.0022 + Math.cos(ang * 5 - t * 7.2) * 0.0014) * Math.sin(t * Math.PI);
      const shrink = isInward ? (r === outerRings + 1 ? 0.94 : 0.88) : 1.0;
      const rad = (baseR + fold) * shrink;
      const ellipX = (t < 0.35 ? 1.04 : 1.0);
      const ellipZ = (t < 0.35 ? 0.88 : 0.96);

      const vx = pt.x + (N.x * Math.cos(ang) * ellipX + B.x * Math.sin(ang) * ellipZ) * rad;
      const vy = pt.y + (N.y * Math.cos(ang) * ellipX + B.y * Math.sin(ang) * ellipZ) * rad;
      const vz = pt.z + (N.z * Math.cos(ang) * ellipX + B.z * Math.sin(ang) * ellipZ) * rad;
      positions.push(vx, vy, vz);
      uvs.push(u, t);

      let ao = 0.99;
      if (isInward) ao = 0.38;
      else if (t < 0.22 && vy < pt.y) ao = 0.80 + (t / 0.22) * 0.19; // shade underside armpit ONLY, keep top shoulder smooth!
      else if (Math.sin(ang) < -0.3) ao = 0.92;
      colors.push(ao, ao, ao);
    }
  }

  const stride = segs + 1;
  for (let r = 0; r < totalRings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s, b = a + 1, c = (r + 1) * stride + s, d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Seamless armscye normal transfer: smoothly blend sleeve-root normals into torso deltoid normal so shoulder looks 1-piece continuous!
  const normAttr = geo.attributes.normal;
  const posAttr = geo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const ringIdx = Math.floor(i / stride);
    const t = ringIdx / outerRings;
    if (t < 0.32) {
      const blend = 1 - (t / 0.32);
      const s = blend * blend * (3 - 2 * blend);
      const px = posAttr.getX(i), py = posAttr.getY(i), pz = posAttr.getZ(i);
      // Outward deltoid shoulder dome normal centered around (0, 1.24, 0)
      const txN = new THREE.Vector3(px * 0.85, (py - 1.24) * 1.45, pz * 1.15).normalize();
      const curN = new THREE.Vector3(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
      curN.lerp(txN, s * 0.78).normalize();
      normAttr.setXYZ(i, curN.x, curN.y, curN.z);
    }
  }
  normAttr.needsUpdate = true;

  sleeveGroup.add(new THREE.Mesh(geo, sleeveMat));

  // Dark shadowed interior cap inside sleeve cuff opening
  const endPt = curve.getPointAt(0.95);
  const endDir = curve.getPointAt(1.0);
  const endR = capOnly ? 0.052 : (long ? 0.048 : 0.062);
  const innerCap = new THREE.Mesh(
    new THREE.CircleGeometry(endR, 24),
    new THREE.MeshStandardMaterial({ color: 0x0d0f14, roughness: 0.98, side: THREE.DoubleSide })
  );
  innerCap.position.copy(curve.getPointAt(0.91));
  innerCap.lookAt(endDir);
  sleeveGroup.add(innerCap);

  // Ribbed cuff & contrast tipping tightly wrapped to sleeve end
  if (withTipping || withRibCuff) {
    const cuffR = long ? 0.053 : 0.067;
    if (withRibCuff) {
      const cuffGeo = fillUniformAO(new THREE.TorusGeometry(cuffR, 0.0055, 10, 32), 0.92);
      const cuff = new THREE.Mesh(cuffGeo, sleeveMat);
      cuff.position.copy(endPt);
      cuff.lookAt(endDir);
      sleeveGroup.add(cuff);
    }
    if (withTipping) {
      for (const tPos of [0.91, 0.96]) {
        const tp = curve.getPointAt(tPos);
        const tip = new THREE.Mesh(new THREE.TorusGeometry(cuffR, 0.0018, 8, 32), stitchMat);
        tip.position.copy(tp);
        tip.lookAt(endDir);
        sleeveGroup.add(tip);
      }
    }
  }

  return sleeveGroup;
}

// Classic Tailored 2-Piece Pointed Spread Collar + Inner Yoke & Woven Navy Neck Tag
function buildSpreadCollar(collarMat, stitchMat, withTipping = true) {
  const collarGrp = new THREE.Group();

  const bladeRings = 18, bladeSegs = 64;
  const bPos = [], bUvs = [], bCols = [], bIdx = [];
  const arcStart = Math.PI * 0.565;
  const arcSpan = Math.PI * 1.87;

  const evalCollarPos = (u, k) => {
    const a = arcStart + u * arcSpan;
    const cosA = Math.cos(a), sinA = Math.sin(a);
    const distToTip = Math.min(u, 1 - u);
    const tipTaper = distToTip < 0.12 ? Math.pow(distToTip / 0.12, 0.36) : 1.0;
    const tipBonus = distToTip < 0.24 ? (0.24 - distToTip) * 0.17 : 0;
    // Fitted neckband + relaxed downward collar leaves hugging chest slope cleanly
    const rad = 0.082 + k * (0.044 + tipBonus) * (0.72 + 0.28 * tipTaper);
    const rearHigh = sinA < 0 ? Math.pow(-sinA, 1.2) * 0.022 : -Math.pow(sinA, 1.05) * 0.036;
    const shoulderSlope = Math.pow(Math.abs(cosA), 1.35) * 0.022 + (sinA > 0 ? Math.pow(sinA, 1.15) * 0.042 : Math.pow(-sinA, 1.3) * 0.008);
    const rollArch = Math.sin(Math.min(1, k * 2.4) * Math.PI * 0.54) * 0.014;
    const yCrest = 1.568 + rearHigh;
    const yRest = 1.530 + rearHigh * 0.45 - shoulderSlope - tipBonus * 0.36;
    const y = yCrest * (1 - Math.pow(k, 0.85)) + yRest * Math.pow(k, 0.85) + rollArch * (1 - k * 0.78);
    return new THREE.Vector3(cosA * rad * 1.02, y, sinA * rad * 0.86 - 0.001);
  };

  for (let r = 0; r <= bladeRings + 1; r++) {
    const isUnderFold = r > bladeRings;
    const k = isUnderFold ? 0.985 : (r / bladeRings);
    for (let s = 0; s <= bladeSegs; s++) {
      const u = s / bladeSegs;
      const p = evalCollarPos(u, k);
      if (isUnderFold) {
        p.y -= 0.0022;
        p.x *= 0.988;
        p.z *= 0.988;
      }
      bPos.push(p.x, p.y, p.z);
      bUvs.push(u * 0.35, k * 0.25);
      // Soft physical contact shadow under collar outer fold (no harsh cartoon ink line!)
      const ao = isUnderFold ? 0.56 : (0.91 + Math.sin(k * Math.PI * 0.76) * 0.09 - (k > 0.92 ? (k - 0.92) * 1.4 : 0));
      bCols.push(ao, ao, ao);
    }
  }
  const stride = bladeSegs + 1;
  for (let r = 0; r <= bladeRings; r++) {
    for (let s = 0; s < bladeSegs; s++) {
      const a = r * stride + s, b = a + 1, c = (r + 1) * stride + s, d = c + 1;
      bIdx.push(a, b, d, a, d, c);
    }
  }
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
  bGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bUvs, 2));
  bGeo.setAttribute('color', new THREE.Float32BufferAttribute(bCols, 3));
  bGeo.setIndex(bIdx);
  bGeo.computeVertexNormals();
  collarGrp.add(new THREE.Mesh(bGeo, collarMat));

  // Inner collar stand & rear neck yoke facing
  const standRings = 12, standSegs = 48;
  const stPos = [], stUvs = [], stCols = [], stIdx = [];
  for (let r = 0; r <= standRings; r++) {
    const ks = r / standRings;
    for (let s = 0; s <= standSegs; s++) {
      const u = s / standSegs;
      const a = arcStart + u * arcSpan;
      const cosA = Math.cos(a), sinA = Math.sin(a);
      const rearHigh = sinA < 0 ? Math.pow(-sinA, 1.2) * 0.022 : -Math.pow(sinA, 1.05) * 0.036;
      const yTop = 1.568 + rearHigh + 0.002;
      const yBot = 1.482 - (sinA > 0 ? sinA * 0.016 : 0);
      const y = yBot * (1 - ks) + yTop * ks;
      const rad = 0.088 * (1 - ks) + 0.080 * ks;
      stPos.push(cosA * rad * 1.02, y, sinA * rad * 0.86 - 0.002);
      stUvs.push(u * 0.35, ks * 0.2);
      const ao = 0.72 + ks * 0.18 + (sinA > 0 ? sinA * 0.08 : 0);
      stCols.push(ao, ao, ao);
    }
  }
  const stStride = standSegs + 1;
  for (let r = 0; r < standRings; r++) {
    for (let s = 0; s < standSegs; s++) {
      const a = r * stStride + s, b = a + 1, c = (r + 1) * stStride + s, d = c + 1;
      stIdx.push(a, b, d, a, d, c);
    }
  }
  const stGeo = new THREE.BufferGeometry();
  stGeo.setAttribute('position', new THREE.Float32BufferAttribute(stPos, 3));
  stGeo.setAttribute('uv', new THREE.Float32BufferAttribute(stUvs, 2));
  stGeo.setAttribute('color', new THREE.Float32BufferAttribute(stCols, 3));
  stGeo.setIndex(stIdx);
  stGeo.computeVertexNormals();
  collarGrp.add(new THREE.Mesh(stGeo, collarMat));

  // Woven dark-navy inner brand label cleanly framed inside rear collar
  const lblCanvas = document.createElement('canvas');
  lblCanvas.width = 192; lblCanvas.height = 84;
  const lctx = lblCanvas.getContext('2d');
  lctx.fillStyle = '#14233d'; lctx.fillRect(0, 0, 192, 84);
  lctx.strokeStyle = 'rgba(203, 213, 225, 0.35)'; lctx.lineWidth = 3; lctx.strokeRect(5, 5, 182, 74);
  lctx.fillStyle = '#e2c98d'; lctx.font = 'bold 26px Georgia, serif'; lctx.textAlign = 'center';
  lctx.fillText('ATELIER', 96, 40);
  lctx.fillStyle = '#cbd5e1'; lctx.font = '12px sans-serif';
  lctx.fillText('3D BESPOKE', 96, 62);
  const lblTex = new THREE.CanvasTexture(lblCanvas);
  lblTex.colorSpace = THREE.SRGBColorSpace;
  const lbl = new THREE.Mesh(
    new THREE.PlaneGeometry(0.058, 0.025),
    new THREE.MeshStandardMaterial({ map: lblTex, roughness: 0.88 })
  );
  lbl.position.set(0, 1.536, -0.066);
  collarGrp.add(lbl);

  return collarGrp;
}

// Real Contoured 3D Draped Hood (replaces sphere primitive!)
function buildSculptedHood(collarMat, stitchMat) {
  const hoodGrp = new THREE.Group();
  const rings = 16, segs = 36;
  const pos = [], uvs = [], cols = [], idx = [];
  for (let r = 0; r <= rings; r++) {
    const k = r / rings; // 0 = shoulder cowl ring -> 1 = hood crown back
    const radX = 0.125 + Math.sin(k * Math.PI * 0.7) * 0.058 * (1 - k * 0.35);
    const radZ = 0.115 + Math.sin(k * Math.PI * 0.75) * 0.075;
    const cy = 1.54 + k * 0.175 - Math.pow(k, 2) * 0.055;
    const cz = -0.01 - k * 0.085;
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const a = Math.PI * 0.66 + u * Math.PI * 1.68; // open face cutout in front
      const fold = Math.sin(u * Math.PI * 5 + k * 3) * 0.008 * Math.sin(k * Math.PI);
      pos.push(Math.cos(a) * (radX + fold), cy + Math.sin(a) * 0.012, cz + Math.sin(a) * (radZ + fold));
      uvs.push(u, k);
      const ao = 0.72 + Math.sin(k * Math.PI) * 0.28 - (Math.sin(a) > 0 ? 0.12 : 0);
      cols.push(ao, ao, ao);
    }
  }
  const st = segs + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * st + s, b = a + 1, c = (r + 1) * st + s, d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  }
  const hGeo = new THREE.BufferGeometry();
  hGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  hGeo.setIndex(idx);
  hGeo.computeVertexNormals();
  hoodGrp.add(new THREE.Mesh(hGeo, collarMat));

  const innerHoodMat = makeInnerLiningMaterial(state.colors.collar || state.colors.body);
  const innerHood = new THREE.Mesh(hGeo.clone(), innerHoodMat);
  innerHood.scale.set(0.95, 0.96, 0.95);
  innerHood.position.set(0, 0.055, -0.003);
  hoodGrp.add(innerHood);
  return hoodGrp;
}

// Machined Concave Dished 4-Hole Button (Outward-wound LatheGeometry + subtle tonal buttonhole)
function buildTailoredButton(radius = 0.0076, colorHex = 0xebe6dc, withButtonhole = false) {
  const bg = new THREE.Group();
  if (withButtonhole) {
    const holeSlit = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 0.24, radius * 1.45, 0.0006),
      makeStitchMaterial(state.colors.body || '#CBBBA0', true)
    );
    holeSlit.position.set(0, 0, -0.0011);
    holeSlit.userData.noSelfShadow = true;
    bg.add(holeSlit);
  }
  // Bottom-to-top profile order guarantees outward +Y (and after PI/2 X-rotation, +Z) normals!
  const lathePts = [
    new THREE.Vector2(0.0, -0.0012),
    new THREE.Vector2(radius, -0.0012),
    new THREE.Vector2(radius, 0.0020),
    new THREE.Vector2(radius * 0.78, 0.0022),
    new THREE.Vector2(radius * 0.62, 0.0010),
    new THREE.Vector2(0.0, 0.0008)
  ];
  const disc = new THREE.Mesh(
    new THREE.LatheGeometry(lathePts, 24),
    new THREE.MeshPhysicalMaterial({
      color: colorHex,
      roughness: 0.28,
      metalness: 0.04,
      clearcoat: 0.35,
      side: THREE.DoubleSide
    })
  );
  disc.rotation.x = Math.PI / 2;
  disc.userData.noSelfShadow = true;
  bg.add(disc);
  const cBtn = new THREE.Color(colorHex);
  const tColor = cBtn.getHSL({}).l > 0.5 ? 0x8f877a : 0xd6d3cd;
  const threadMat = new THREE.MeshStandardMaterial({ color: tColor, roughness: 0.72 });
  for (const [sx, sy] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) {
    const hole = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.10, 6, 6), threadMat);
    hole.position.set(sx * radius * 0.22, sy * radius * 0.22, 0.0012);
    hole.userData.noSelfShadow = true;
    bg.add(hole);
  }
  return bg;
}

// Sculpted Lower Garment (Seamless Contoured Waistband -> Pelvis -> Dual Tapered Legs)
function buildSculptedPants(bodyMat, collarMat, pocketMat, stitchMat, isJeans) {
  const pantsGroup = new THREE.Group();

  // Contoured Waistband overlapping cleanly into Pelvis (isTop: false)
  const wb = buildSculptedTorso(collarMat, {
    isTop: false, yMin: 1.40, yMax: 1.48,
    shoulderW: 0.222, chestW: 0.224, waistW: 0.226, hemW: 0.228,
    chestD: 0.150, waistD: 0.152, hemD: 0.154
  });
  pantsGroup.add(wb);

  // 4 Flush Belt Loops + Metallic Shank Waist Button
  for (const lx of [-0.17, -0.08, 0.08, 0.17]) {
    const ang = Math.acos(lx / 0.225);
    const z = Math.sin(ang) * 0.152;
    const loop = new THREE.Mesh(fillUniformAO(new THREE.BoxGeometry(0.015, 0.072, 0.012), 0.90), collarMat);
    loop.position.set(lx, 1.44, z + 0.004);
    loop.rotation.y = lx * 1.4;
    pantsGroup.add(loop);
  }
  const topBtn = buildTailoredButton(0.011, 0x94a3b8);
  topBtn.position.set(0, 1.44, 0.158);
  pantsGroup.add(topBtn);

  // Continuous Bifurcated Lower Garment (True Pattern-Drafted Legs Flowing Seamlessly into Hip & Waistband!)
  const rivetMat = new THREE.MeshStandardMaterial({ color: isJeans ? 0xc28550 : 0x64748b, roughness: 0.30, metalness: 0.85 });

  for (const side of [-1, 1]) {
    const outerRings = 36, cuffRings = 2, segs = 36;
    const pos = [], uvs = [], cols = [], idx = [];
    const totalRings = outerRings + cuffRings;

    for (let r = 0; r <= totalRings; r++) {
      const isInward = r < cuffRings;
      const legT = isInward ? ((cuffRings - r) * 0.025) : ((r - cuffRings) / outerRings); // 0 = ankle (0.48), 1 = waist (1.42)
      const y = 0.48 + legT * 0.94 + (isInward ? (cuffRings - r) * 0.012 : 0);

      const cx = side * (0.132 - Math.pow(legT, 1.1) * 0.014);
      const legZ = Math.sin(legT * Math.PI) * 0.005;
      const rad = 0.082 + legT * 0.042;
      const shrink = isInward ? (r === 0 ? 0.85 : 0.93) : 1.0;

      // Smooth crotch-to-hip transition between y=1.10 (legT=0.66) and y=1.42 (legT=1.0)
      const rawHip = legT < 0.66 ? 0 : (legT - 0.66) / 0.34;
      const hipS = rawHip * rawHip * (3 - 2 * rawHip);
      const swell = Math.sin(rawHip * Math.PI) * 0.014;

      for (let s = 0; s <= segs; s++) {
        const u = s / segs, a = u * Math.PI * 2;
        const cosA = Math.cos(a), sinA = Math.sin(a);
        const fold = Math.sin(a * 4 + legT * 6) * 0.0022 * Math.sin(legT * Math.PI) * (1 - hipS * 0.7);

        const lx = cx + cosA * (rad * 1.04 + fold) * shrink;
        const lz = legZ + sinA * (rad * 0.96 + fold) * shrink;

        // Half-pelvis target fused cleanly at center fly/seat (x = 0) and rounding around outer hip
        const isOuter = (cosA * side) >= 0;
        const hx = isOuter ? cosA * (0.228 + swell) : side * 0.002;
        const hz = sinA * 0.152;

        const vx = lx * (1 - hipS) + hx * hipS;
        const vz = lz * (1 - hipS) + hz * hipS;
        pos.push(vx, y, vz);
        uvs.push(u, legT);

        let ao = 0.98;
        if (isInward) ao = 0.60;
        else if (hipS > 0.05 && hipS < 0.85 && !isOuter) ao = 0.86 + hipS * 0.10;
        else if (legT > 0.93) ao = 0.92;
        if (isJeans && legT > 0.25 && legT < 0.58 && sinA > 0.3) ao = Math.min(1.04, ao + 0.05);
        cols.push(ao, ao, ao);
      }
    }
    const st = segs + 1;
    for (let r = 0; r < totalRings; r++) {
      for (let s = 0; s < segs; s++) {
        const a = r * st + s, b = a + 1, c = (r + 1) * st + s, d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }
    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    lGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    lGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    lGeo.setIndex(idx);
    lGeo.computeVertexNormals();
    pantsGroup.add(new THREE.Mesh(lGeo, bodyMat));

    // Softly shadowed self-fabric ankle interior plug
    const ankleMat = makeInnerLiningMaterial(state.colors.body);
    ankleMat.side = THREE.DoubleSide;
    const ankleCap = new THREE.Mesh(
      new THREE.CircleGeometry(0.072, 24),
      ankleMat
    );
    ankleCap.rotation.x = Math.PI / 2;
    ankleCap.position.set(side * 0.132, 0.505, 0);
    pantsGroup.add(ankleCap);

    if (isJeans) {
      // Curved J-pocket piping + brushed copper corner rivet
      const scoopCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.132, 1.395, 0.130),
        new THREE.Vector3(side * 0.175, 1.355, 0.095),
        new THREE.Vector3(side * 0.215, 1.310, 0.048)
      ]);
      pantsGroup.add(new THREE.Mesh(new THREE.TubeGeometry(scoopCurve, 14, 0.0014, 6, false), stitchMat));
      const riv = new THREE.Mesh(new THREE.SphereGeometry(0.0040, 10, 10), rivetMat);
      riv.position.set(side * 0.134, 1.392, 0.134);
      pantsGroup.add(riv);

      // Beveled Pentagon Jeans Back Pocket + Classic Back Yoke Seam
      const pShape = new THREE.Shape();
      pShape.moveTo(-0.048, 0.056); pShape.lineTo(0.048, 0.056);
      pShape.lineTo(0.044, -0.025); pShape.lineTo(0, -0.058); pShape.lineTo(-0.044, -0.025);
      pShape.closePath();
      const bpGeo = fillUniformAO(new THREE.ExtrudeGeometry(pShape, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.0018, bevelSize: 0.0018, bevelSegments: 2 }), 0.94);
      const bp = new THREE.Mesh(bpGeo, pocketMat);
      bp.position.set(side * 0.115, 1.28, -0.156);
      bp.rotation.y = Math.PI + side * 0.16;
      pantsGroup.add(bp);

      const yoke = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.355, -0.153),
        new THREE.Vector3(side * 0.125, 1.385, -0.130),
        new THREE.Vector3(side * 0.228, 1.410, -0.015)
      ]);
      pantsGroup.add(new THREE.Mesh(new THREE.TubeGeometry(yoke, 16, 0.0012, 6, false), stitchMat));
    } else {
      // Subtle tailored front trouser ironed pleat crease
      const crease = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.120, 1.35, 0.136),
        new THREE.Vector3(side * 0.128, 0.88, 0.106),
        new THREE.Vector3(side * 0.132, 0.48, 0.080)
      ]);
      pantsGroup.add(new THREE.Mesh(new THREE.TubeGeometry(crease, 20, 0.0010, 6, false), makeStitchMaterial(state.colors.body, true)));
    }
  }

  return pantsGroup;
}

// ============================================================
// 4. MASTER GARMENT BUILDER (ALL 11 GARMENTS — ZERO HUMAN BODY)
// ============================================================
function rebuildGarment() {
  scene.remove(clothingGroup);
  clothingGroup = new THREE.Group();
  defaultEmblem = null;

  const bodyMat = makePartMaterial('body');
  const sleeveMat = makePartMaterial('sleeves');
  const collarMat = makePartMaterial('collar');
  const pocketMat = makePartMaterial('pockets');
  const stitchMat = makeStitchMaterial(state.colors.body, false);
  const tonalSeamMat = makeStitchMaterial(state.colors.body, true);
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xd8dce3, roughness: 0.22, metalness: 0.92 });

  const g = state.garment;

  const buildPlacketStrip = (tStart, tEnd, halfW, opts, mat, zPush = 0.0036) => {
    const steps = 18, pos = [], uvs = [], cols = [], idx = [];
    for (let i = 0; i <= steps; i++) {
      const t = tStart + (i / steps) * (tEnd - tStart);
      const pL = evaluateTorsoRadius(t, Math.PI / 2 - halfW, opts).pos;
      const pR = evaluateTorsoRadius(t, Math.PI / 2 + halfW, opts).pos;
      const pLO = evaluateTorsoRadius(t, Math.PI / 2 - halfW * 1.18, opts).pos;
      const pRO = evaluateTorsoRadius(t, Math.PI / 2 + halfW * 1.18, opts).pos;
      pos.push(pRO.x, pRO.y, pRO.z + 0.0005, pR.x, pR.y, pR.z + zPush, pL.x, pL.y, pL.z + zPush, pLO.x, pLO.y, pLO.z + 0.0005);
      // Match torso world-space UV scale so woven stripes continue cleanly onto placket
      uvs.push(0.5 + pRO.x * 0.65, t, 0.5 + pR.x * 0.65, t, 0.5 + pL.x * 0.65, t, 0.5 + pLO.x * 0.65, t);
      cols.push(0.90, 0.90, 0.90, 0.99, 0.99, 0.99, 0.99, 0.99, 0.99, 0.90, 0.90, 0.90);
      if (i < steps) {
        const r0 = i * 4, r1 = (i + 1) * 4;
        for (let k = 0; k < 3; k++) idx.push(r0 + k, r0 + k + 1, r1 + k + 1, r0 + k, r1 + k + 1, r1 + k);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  };

  // Helper to craft natural embroidered chest crest texture (replaces blocky bar mesh)
  const buildEmbroideredCrest = (opts) => {
    const embPt = evaluateTorsoRadius(0.73, Math.PI / 2 - 0.44, opts).pos;
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const colTone = new THREE.Color(state.colors.body || '#CBBBA0');
    const isLight = colTone.getHSL({}).l > 0.45;
    const ink = isLight ? 'rgba(30, 35, 44, 0.86)' : 'rgba(241, 245, 249, 0.88)';
    ctx.strokeStyle = ink; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(64, 64, 44, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = ink; ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('FA', 64, 66);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const crest = new THREE.Mesh(
      new THREE.PlaneGeometry(0.036, 0.036),
      new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.78, depthWrite: false })
    );
    crest.position.set(embPt.x, embPt.y, embPt.z + 0.004);
    crest.rotation.y = 0.34;
    return crest;
  };

  // Tailored shoulder-top seam cleanly connecting collar to deltoid on welded mesh
  const addTailoredSeams = (opts) => {
    for (const side of [-1, 1]) {
      const shPts = [];
      for (let k = 0; k <= 6; k++) {
        const t = 0.82 + (k / 6) * 0.16;
        const ang = side > 0 ? 0.06 : Math.PI - 0.06;
        const p = evaluateTorsoRadius(t, ang, opts).pos;
        shPts.push(new THREE.Vector3(p.x, p.y + 0.0009, p.z));
      }
      clothingGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(shPts), 14, 0.0007, 6, false), tonalSeamMat));
    }
  };

  // Tonal horn/mother-of-pearl button color harmonizing naturally with base fabric
  const bodyLum = new THREE.Color(state.colors.body || '#CBBBA0').getHSL({}).l;
  const hornColor = bodyLum > 0.45 ? 0xf2eee4 : 0xd6d2c8;

  if (g === 'Polo Shirt') {
    const poloOpts = {
      yMin: 0.84, yMax: 1.564, shoulderW: 0.238, chestW: 0.228, waistW: 0.214, hemW: 0.218,
      chestD: 0.114, waistD: 0.102, hemD: 0.106, neckDrop: 0.062, neckWidth: 0.084, sideDrop: 0.044
    };
    clothingGroup.add(buildWeldedTop(bodyMat, sleeveMat, stitchMat, poloOpts, { long: false, withRibCuff: false, withTipping: true }));
    clothingGroup.add(buildSpreadCollar(collarMat, stitchMat, true));

    clothingGroup.add(buildPlacketStrip(0.62, 0.89, 0.072, poloOpts, collarMat, 0.0042));

    for (let i = 0; i < 2; i++) {
      const tB = 0.825 - i * 0.072;
      const ptB = evaluateTorsoRadius(tB, Math.PI / 2, poloOpts).pos;
      const btn = buildTailoredButton(0.0072, hornColor, true);
      btn.position.set(0, ptB.y, ptB.z + 0.0062);
      clothingGroup.add(btn);
    }

    defaultEmblem = buildEmbroideredCrest(poloOpts);
    clothingGroup.add(defaultEmblem);

  } else if (g === 'Shirt') {
    const shirtOpts = {
      yMin: 0.84, yMax: 1.566, shoulderW: 0.244, chestW: 0.234, waistW: 0.220, hemW: 0.224,
      chestD: 0.112, waistD: 0.100, hemD: 0.104, neckDrop: 0.046, neckWidth: 0.084, sideDrop: 0.046
    };
    clothingGroup.add(buildWeldedTop(bodyMat, sleeveMat, stitchMat, shirtOpts, { long: true, withRibCuff: false, tailoredCuff: true }));
    clothingGroup.add(buildSpreadCollar(collarMat, stitchMat, false));

    clothingGroup.add(buildPlacketStrip(0.01, 0.92, 0.068, shirtOpts, collarMat, 0.0032));
    for (let i = 0; i < 6; i++) {
      const tB = 0.89 - i * 0.155;
      const ptB = evaluateTorsoRadius(tB, Math.PI / 2, shirtOpts).pos;
      const btn = buildTailoredButton(0.0064, 0xf2f0ea, true);
      btn.position.set(0, ptB.y, ptB.z + 0.0062);
      clothingGroup.add(btn);
    }

    // Flush sewn rounded-bottom Oxford chest pocket + subtle embroidered corner crest
    const pkPt = evaluateTorsoRadius(0.66, Math.PI / 2 - 0.44, shirtOpts).pos;
    const pkShape = new THREE.Shape();
    pkShape.moveTo(-0.044, 0.048); pkShape.lineTo(0.044, 0.048);
    pkShape.lineTo(0.043, -0.032);
    pkShape.quadraticCurveTo(0.042, -0.048, 0.022, -0.048);
    pkShape.lineTo(-0.022, -0.048);
    pkShape.quadraticCurveTo(-0.042, -0.048, -0.043, -0.032);
    pkShape.closePath();
    const pkGeo = fillUniformAO(new THREE.ExtrudeGeometry(pkShape, { depth: 0.0008, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0006, bevelSegments: 1 }), 0.97);
    const pocket = new THREE.Mesh(pkGeo, pocketMat);
    pocket.position.set(pkPt.x, pkPt.y, pkPt.z + 0.0022);
    pocket.rotation.y = 0.24;
    clothingGroup.add(pocket);
    const pkCrest = buildEmbroideredCrest(shirtOpts);
    pkCrest.scale.set(0.65, 0.65, 0.65);
    pkCrest.position.set(pkPt.x + 0.016, pkPt.y + 0.014, pkPt.z + 0.0042);
    pkCrest.rotation.y = 0.24;
    clothingGroup.add(pkCrest);

  } else if (g === 'T-Shirt') {
    const tOpts = {
      yMin: 0.85, yMax: 1.566, shoulderW: 0.240, chestW: 0.232, waistW: 0.218, hemW: 0.222,
      chestD: 0.116, waistD: 0.104, hemD: 0.108, neckDrop: 0.068, neckWidth: 0.090, sideDrop: 0.042
    };
    clothingGroup.add(buildWeldedTop(bodyMat, sleeveMat, stitchMat, tOpts, { long: false, withRibCuff: false }));
    const crewPts = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const scoop = Math.sin(a) > 0 ? Math.sin(a) * 0.048 : Math.sin(-a) * 0.010;
      crewPts.push(new THREE.Vector3(Math.cos(a) * 0.092, 1.552 - scoop, Math.sin(a) * 0.078 - 0.003));
    }
    const crewGeo = fillUniformAO(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(crewPts, true), 64, 0.011, 12, true), 0.96);
    clothingGroup.add(new THREE.Mesh(crewGeo, collarMat));

  } else if (g === "Women's Top") {
    clothingGroup.add(buildWeldedTop(bodyMat, sleeveMat, stitchMat, {
      yMin: 0.90, yMax: 1.56, shoulderW: 0.224, chestW: 0.218, waistW: 0.178, hemW: 0.206,
      chestD: 0.114, waistD: 0.094, hemD: 0.104, neckDrop: 0.084, neckWidth: 0.088, sideDrop: 0.042
    }, { capOnly: true, withRibCuff: false }));
    const scoopPts = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const scoop = Math.sin(a) > 0 ? Math.sin(a) * 0.068 : Math.sin(-a) * 0.012;
      scoopPts.push(new THREE.Vector3(Math.cos(a) * 0.092, 1.545 - scoop, Math.sin(a) * 0.078 - 0.003));
    }
    clothingGroup.add(new THREE.Mesh(fillUniformAO(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(scoopPts, true), 64, 0.010, 10, true), 0.95), collarMat));

  } else if (g === 'Sweatshirt') {
    clothingGroup.add(buildWeldedTop(bodyMat, sleeveMat, stitchMat, {
      yMin: 0.87, yMax: 1.58, shoulderW: 0.252, chestW: 0.246, waistW: 0.228, hemW: 0.220,
      chestD: 0.128, waistD: 0.118, hemD: 0.114, neckDrop: 0.058, neckWidth: 0.090, sideDrop: 0.044
    }, { long: true, withRibCuff: true }));
    const crewPts = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const scoop = Math.sin(a) > 0 ? Math.sin(a) * 0.044 : Math.sin(-a) * 0.008;
      crewPts.push(new THREE.Vector3(Math.cos(a) * 0.094, 1.564 - scoop, Math.sin(a) * 0.078 - 0.003));
    }
    clothingGroup.add(new THREE.Mesh(fillUniformAO(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(crewPts, true), 64, 0.016, 12, true), 0.95), collarMat));

    const wb = buildSculptedTorso(collarMat, {
      isTop: false, yMin: 0.81, yMax: 0.89, shoulderW: 0.222, chestW: 0.222, waistW: 0.218, hemW: 0.212,
      chestD: 0.115, waistD: 0.113, hemD: 0.109
    });
    clothingGroup.add(wb);

  } else if (g === 'Hoodie') {
    const hOpts = {
      yMin: 0.87, yMax: 1.58, shoulderW: 0.254, chestW: 0.248, waistW: 0.230, hemW: 0.222,
      chestD: 0.130, waistD: 0.120, hemD: 0.115, neckDrop: 0.052, neckWidth: 0.092, sideDrop: 0.044
    };
    clothingGroup.add(buildWeldedTop(bodyMat, sleeveMat, stitchMat, hOpts, { long: true, withRibCuff: true }));
    clothingGroup.add(buildSculptedHood(collarMat, stitchMat));

    clothingGroup.add(buildPlacketStrip(0.06, 0.34, 0.54, hOpts, pocketMat, 0.007));

    for (const side of [-1, 1]) {
      const a = Math.PI / 2 - side * 0.16;
      const p0 = evaluateTorsoRadius(0.91, a, hOpts).pos;
      const p1 = evaluateTorsoRadius(0.79, a, hOpts).pos;
      const p2 = evaluateTorsoRadius(0.67, a, hOpts).pos;
      const cordCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(p0.x, p0.y, p0.z + 0.010),
        new THREE.Vector3(p1.x, p1.y, p1.z + 0.008),
        new THREE.Vector3(p2.x, p2.y, p2.z + 0.007)
      ]);
      clothingGroup.add(new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 16, 0.0040, 8, false), stitchMat));
      const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0048, 0.016, 10), metalMat);
      aglet.position.set(p2.x, p2.y - 0.010, p2.z + 0.007);
      clothingGroup.add(aglet);
    }

    const wb = buildSculptedTorso(collarMat, {
      isTop: false, yMin: 0.81, yMax: 0.89, shoulderW: 0.224, chestW: 0.224, waistW: 0.220, hemW: 0.214,
      chestD: 0.116, waistD: 0.114, hemD: 0.110
    });
    clothingGroup.add(wb);

  } else if (g === 'Jacket') {
    const jOpts = {
      yMin: 0.87, yMax: 1.585, shoulderW: 0.256, chestW: 0.250, waistW: 0.232, hemW: 0.224,
      chestD: 0.132, waistD: 0.122, hemD: 0.118, neckDrop: 0.044, neckWidth: 0.092, sideDrop: 0.044
    };
    clothingGroup.add(buildWeldedTop(bodyMat, sleeveMat, stitchMat, jOpts, { long: true, withRibCuff: true }));
    const stand = buildSculptedTorso(collarMat, {
      isTop: false, yMin: 1.540, yMax: 1.615,
      shoulderW: 0.092, chestW: 0.096, waistW: 0.100, hemW: 0.102,
      chestD: 0.078, waistD: 0.082, hemD: 0.084
    });
    clothingGroup.add(stand);

    clothingGroup.add(buildPlacketStrip(0.01, 0.88, 0.068, jOpts, collarMat, 0.003));
    const zipPts = [];
    for (let k = 0; k <= 12; k++) {
      const t = (k / 12) * 0.89;
      const pt = evaluateTorsoRadius(t, Math.PI / 2, jOpts).pos;
      zipPts.push(new THREE.Vector3(0, pt.y, pt.z + 0.005));
    }
    const zipCurve = new THREE.CatmullRomCurve3(zipPts);
    clothingGroup.add(new THREE.Mesh(new THREE.TubeGeometry(zipCurve, 32, 0.0038, 8, false), metalMat));
    const pullPos = evaluateTorsoRadius(0.84, Math.PI / 2, jOpts).pos;
    const puller = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.018, 4, 8), metalMat);
    puller.position.set(0, pullPos.y - 0.008, pullPos.z + 0.010);
    clothingGroup.add(puller);

    for (const side of [-1, 1]) {
      const wp = evaluateTorsoRadius(0.24, Math.PI / 2 - side * 0.52, jOpts).pos;
      const welt = new THREE.Mesh(fillUniformAO(new THREE.BoxGeometry(0.022, 0.13, 0.014), 0.92), pocketMat);
      welt.position.set(wp.x, wp.y, wp.z + 0.006);
      welt.rotation.z = side * 0.28; welt.rotation.y = side * 0.35;
      clothingGroup.add(welt);
    }

    const wb = buildSculptedTorso(collarMat, {
      isTop: false, yMin: 0.81, yMax: 0.89, shoulderW: 0.238, chestW: 0.238, waistW: 0.234, hemW: 0.226,
      chestD: 0.165, waistD: 0.161, hemD: 0.155
    });
    clothingGroup.add(wb);

  } else if (g === 'Jeans' || g === 'Trousers') {
    clothingGroup.add(buildSculptedPants(bodyMat, collarMat, pocketMat, stitchMat, g === 'Jeans'));

  } else if (g === 'Dress') {
    clothingGroup.add(buildWeldedTop(bodyMat, sleeveMat, stitchMat, {
      yMin: 1.12, yMax: 1.56, shoulderW: 0.228, chestW: 0.228, waistW: 0.184, hemW: 0.186,
      chestD: 0.166, waistD: 0.132, hemD: 0.134, neckDrop: 0.088, neckWidth: 0.104
    }, { capOnly: true, withRibCuff: false }));
    const sash = buildSculptedTorso(collarMat, {
      isTop: false, yMin: 1.07, yMax: 1.14, shoulderW: 0.188, chestW: 0.188, waistW: 0.188, hemW: 0.194,
      chestD: 0.135, waistD: 0.135, hemD: 0.138
    });
    clothingGroup.add(sash);
    clothingGroup.add(buildSculptedTorso(bodyMat, {
      isTop: false, isDress: true, yMin: 0.48, yMax: 1.09,
      shoulderW: 0.192, chestW: 0.26, waistW: 0.34, hemW: 0.40,
      chestD: 0.138, waistD: 0.22, hemD: 0.32
    }));

  } else if (g === 'Skirt') {
    const wb = buildSculptedTorso(collarMat, {
      isTop: false, yMin: 1.24, yMax: 1.32, shoulderW: 0.205, chestW: 0.206, waistW: 0.206, hemW: 0.212,
      chestD: 0.145, waistD: 0.146, hemD: 0.150
    });
    clothingGroup.add(wb);
    clothingGroup.add(buildSculptedTorso(bodyMat, {
      isTop: false, isDress: true, yMin: 0.62, yMax: 1.26,
      shoulderW: 0.210, chestW: 0.28, waistW: 0.35, hemW: 0.415,
      chestD: 0.148, waistD: 0.22, hemD: 0.315
    }));
  }

  applyDecal();
  clothingGroup.traverse(c => {
    if (c.isMesh) {
      c.castShadow = !c.userData?.noSelfShadow;
      c.receiveShadow = !c.userData?.noSelfShadow;
    }
  });
  scene.add(clothingGroup);
  updateSpecSummary();
}

// Curved Surface Patch Decal (hugs anatomical torso curvature cleanly!)
function applyDecal() {
  if (customDecal && customDecal.parent) customDecal.parent.remove(customDecal);
  if (!isLayerVisible('logo')) {
    if (defaultEmblem) defaultEmblem.visible = false;
    return;
  }
  const p = state.placement;
  if (!p.imageUrl && p.zone === 'front' && Math.abs(p.u - 0.36) < 0.04 && Math.abs(p.v - 0.34) < 0.04 && p.rotationDeg === 0) {
    if (defaultEmblem) defaultEmblem.visible = true;
    return;
  }
  if (defaultEmblem) defaultEmblem.visible = false;

  const mountDecal = (tex) => {
    const size = 0.155 * p.scale;
    const rotZ = (p.rotationDeg * Math.PI) / 180;

    if (p.zone === 'leftSleeve' || p.zone === 'rightSleeve') {
      const sign = p.zone === 'leftSleeve' ? -1 : 1;
      customDecal = new THREE.Mesh(
        new THREE.PlaneGeometry(size * 0.72, size * 0.72),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide })
      );
      customDecal.position.set(sign * 0.338, 1.36, 0.075);
      customDecal.rotation.set(0, sign * Math.PI / 2.2, rotZ);
      clothingGroup.add(customDecal);
      return;
    }

    // Build curved patch conforming to torso surface
    const segs = 10;
    const pGeo = new THREE.PlaneGeometry(size, size, segs, segs);
    const pos = pGeo.attributes.position;
    const uOff = (p.u - 0.5) * 0.34;
    const baseY = 1.48 - p.v * 0.54;
    const isBack = p.zone === 'back';

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const ly = pos.getY(i);
      const rx = lx * Math.cos(rotZ) - ly * Math.sin(rotZ);
      const ry = lx * Math.sin(rotZ) + ly * Math.cos(rotZ);
      const wx = (isBack ? -uOff : uOff) + rx;
      const wy = baseY + ry;
      const t = Math.max(0.05, Math.min(0.9, (wy - 0.85) / 0.73));
      const radZ = 0.168 + 0.02 * Math.exp(-Math.pow((t - 0.70) / 0.22, 2));
      const curveZ = Math.sqrt(Math.max(0.01, 1 - Math.pow(wx / 0.255, 2))) * radZ + 0.007;
      pos.setXYZ(i, wx, wy, isBack ? -curveZ : curveZ);
    }
    pGeo.computeVertexNormals();
    customDecal = new THREE.Mesh(
      pGeo,
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide })
    );
    clothingGroup.add(customDecal);
  };

  if (p.imageUrl) {
    texLoader.load(p.imageUrl, mountDecal);
  } else {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.strokeStyle = '#18191c'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(128, 128, 92, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#18191c'; ctx.font = 'bold 64px Outfit, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('FA', 128, 132);
    mountDecal(new THREE.CanvasTexture(c));
  }
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(window.__tt);
  window.__tt = setTimeout(() => t.classList.remove('show'), 2200);
}

const GARMENT_BASE_INR = {
  'T-Shirt': 799,
  'Polo Shirt': 1199,
  "Women's Top": 1299,
  'Shirt': 1499,
  'Skirt': 1599,
  'Sweatshirt': 1699,
  'Trousers': 1899,
  'Hoodie': 1999,
  'Jeans': 2199,
  'Dress': 2999,
  'Jacket': 3499
};

const FABRIC_ADDON_INR = {
  'Jersey': 0,
  'Interlock': 0,
  'Cotton Twill': 150,
  'Poplin': 250,
  'Oxford': 250,
  'Pique Knit': 300,
  'Rib Knit': 300,
  'Linen': 450,
  'Denim': 500,
  'Silk': 1200,
  'Wool': 1400,
  'Leather': 2500
};

function formatINR(amount) {
  return '₹' + Math.round(Number(amount) || 0).toLocaleString('en-IN');
}

function parseFeeINR(feeStr) {
  if (typeof feeStr === 'number') return feeStr;
  const digits = String(feeStr || '').replace(/[^0-9]/g, '');
  return digits ? Number(digits) : 999;
}

function calculateGarmentDesignPrice({ garment, fabric, layers = [], placement = {}, colors = {}, fit = 'Regular Classic', tailorFee = 0 } = {}) {
  const garmentBase = GARMENT_BASE_INR[garment] ?? 1299;
  const fabricAddon = FABRIC_ADDON_INR[fabric] ?? 200;
  const hasLogo = Array.isArray(layers)
    ? layers.some(l => l.kind === 'logo' && l.visible)
    : false;
  const hasPattern = Array.isArray(layers)
    ? layers.some(l => l.kind === 'pattern' && l.visible)
    : false;
  const artworkAddon = (hasLogo || placement?.imageUrl) ? 350 : 0;
  const patternAddon = hasPattern ? 400 : 0;
  const distinctColors = new Set(
    [colors?.body, colors?.sleeves, colors?.collar, colors?.pockets]
      .filter(Boolean)
      .map(c => String(c).toUpperCase())
  );
  const colorBlockAddon = distinctColors.size > 1 ? 200 : 0;
  const fitAddon = fit === 'Slim Tailored' ? 200 : (fit === 'Relaxed / Streetwear Boxy' ? 150 : 0);

  const designPrice = garmentBase + fabricAddon + artworkAddon + patternAddon + colorBlockAddon + fitAddon;
  const parsedTailorFee = tailorFee ? parseFeeINR(tailorFee) : 0;
  const totalPrice = designPrice + parsedTailorFee;

  return {
    garmentBase,
    fabricAddon,
    artworkAddon,
    patternAddon,
    colorBlockAddon,
    fitAddon,
    designPrice,
    tailorFee: parsedTailorFee,
    totalPrice,
    formattedDesignPrice: formatINR(designPrice),
    formattedTailorFee: formatINR(parsedTailorFee),
    formattedTotal: formatINR(totalPrice)
  };
}

function updateSpecSummary() {
  const fab = FABRICS.find(f => f.name === state.fabric) || FABRICS[0];
  const priceInfo = calculateGarmentDesignPrice({
    garment: state.garment,
    fabric: state.fabric,
    layers: state.layers,
    placement: state.placement,
    colors: state.colors
  });
  document.getElementById('spec-summary').textContent = `${state.garment} · ${state.fabric} (${fab.gsm}) · ${state.colors.body} · Est. ${priceInfo.formattedDesignPrice}`;
  const priceBadge = document.getElementById('studio-price-badge');
  if (priceBadge) priceBadge.textContent = `Est. ${priceInfo.formattedDesignPrice}`;
  document.getElementById('fabric-gsm-badge').textContent = fab.gsm;
}

function renderLeftRightPanels() {
  document.getElementById('garment-list').innerHTML = GARMENTS.map(g => `
    <button class="garment-btn ${state.garment === g.id ? 'active' : ''}" data-g="${g.id}">
      ${g.icon}<span>${g.id}</span>
    </button>
  `).join('');
  document.querySelectorAll('.garment-btn').forEach(b => b.onclick = () => {
    state.garment = b.dataset.g;
    renderLeftRightPanels();
    rebuildGarment();
    setCameraView('hero');
    showToast(`Garment: ${state.garment}`);
  });

  const zoneCol = state.activeZone === 'all' ? state.colors.body : state.colors[state.activeZone];
  document.getElementById('color-picker').value = zoneCol;
  document.getElementById('hex-input').value = zoneCol.toUpperCase();
  document.getElementById('active-zone-label').textContent =
    state.activeZone === 'all' ? 'All Sections' : state.activeZone.toUpperCase();

  document.getElementById('pantone-grid').innerHTML = PANTONE.map(sw => {
    const active = sw.hex.toUpperCase() === zoneCol.toUpperCase();
    const clean = sw.hex.replace('#', '');
    const lum = parseInt(clean.slice(0,2),16)*0.299 + parseInt(clean.slice(2,4),16)*0.587 + parseInt(clean.slice(4,6),16)*0.114;
    return `<button class="swatch-btn ${active ? 'active' : ''}" data-hex="${sw.hex}" data-name="${sw.name}" style="background:${sw.hex};color:${lum>155?'#18191c':'#ffffff'};" title="${sw.name}">${active ? '✓' : ''}</button>`;
  }).join('');
  document.querySelectorAll('.swatch-btn').forEach(b => b.onclick = () => applyColorToActiveZone(b.dataset.hex, b.dataset.name));

  document.getElementById('combo-row').innerHTML = COLOR_COMBOS.map((c, idx) => `
    <button class="combo-pill" data-cidx="${idx}">
      <span class="combo-dot" style="background:${c.body};"></span>
      <span class="combo-dot" style="background:${c.collar};"></span>
      ${c.label}
    </button>
  `).join('');
  document.querySelectorAll('.combo-pill').forEach(b => b.onclick = () => {
    const c = COLOR_COMBOS[Number(b.dataset.cidx)];
    state.colors = { body: c.body, sleeves: c.sleeves, collar: c.collar, pockets: c.pockets };
    renderLeftRightPanels(); rebuildGarment(); renderLayers();
    showToast(`Applied ${c.label} combo`);
  });

  document.getElementById('fabric-circles').innerHTML = FABRICS.slice(0, 8).map(f => `
    <button class="fabric-circle ${state.fabric === f.name ? 'active' : ''}" data-f="${f.name}" title="${f.name}" style="background-image:${f.bg};background-size:${f.size};"></button>
  `).join('');
  document.querySelectorAll('.fabric-circle').forEach(b => b.onclick = () => {
    state.fabric = b.dataset.f;
    renderLeftRightPanels(); rebuildGarment(); showToast(`Fabric: ${state.fabric}`);
  });

  document.getElementById('fabric-list').innerHTML = FABRICS.map(f => `
    <button class="fabric-row ${state.fabric === f.name ? 'active' : ''}" data-f="${f.name}">
      <span class="fabric-thumb" style="background-image:${f.bg};background-size:${f.size};"></span>
      <span>${f.name}</span>
      <span class="fabric-meta">${f.gsm}</span>
    </button>
  `).join('');
  document.querySelectorAll('.fabric-row').forEach(b => b.onclick = () => {
    state.fabric = b.dataset.f;
    renderLeftRightPanels(); rebuildGarment(); showToast(`Fabric: ${state.fabric}`);
  });
}

function applyColorToActiveZone(hex, name) {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) return;
  if (state.activeZone === 'all') {
    state.colors = { body: hex, sleeves: hex, collar: hex, pockets: hex };
  } else {
    state.colors[state.activeZone] = hex;
  }
  document.getElementById('active-color-name').textContent = name || hex.toUpperCase();
  renderLeftRightPanels();
  renderLayers();
  rebuildGarment();
}

function renderLayers() {
  const box = document.getElementById('layers-list');
  box.innerHTML = state.layers.map((l, idx) => {
    let thumbStyle = 'background:#f1f5f9;color:#111827;';
    if (l.kind === 'pattern') thumbStyle = 'background:repeating-linear-gradient(45deg,#cbd5e1 0 3px,#475569 3px 6px);color:transparent;';
    else if (l.kind === 'texture') thumbStyle = 'background:radial-gradient(#e2e8f0 1px,#64748b 1px);background-size:4px 4px;color:transparent;';
    else if (l.kind === 'baseFabric') thumbStyle = `background:${state.colors.body};color:transparent;`;
    else if (l.imageUrl) thumbStyle = `background-image:url(${l.imageUrl});color:transparent;`;

    return `
      <div class="layer-row ${state.selectedLayerId === l.id ? 'selected' : ''}" data-lid="${l.id}">
        <span class="layer-thumb" style="${thumbStyle}">${l.thumb}</span>
        <span class="layer-name">${l.name}</span>
        <div class="layer-actions">
          <button class="ico-mini" data-act="up" data-idx="${idx}" title="Move Up">↑</button>
          <button class="ico-mini" data-act="down" data-idx="${idx}" title="Move Down">↓</button>
          <button class="ico-mini" data-act="rename" data-idx="${idx}" title="Rename">✎</button>
          <button class="ico-mini ${l.visible ? 'active' : ''}" data-act="eye" data-idx="${idx}" title="Show/Hide">👁</button>
          ${state.layers.length > 1 ? `<button class="ico-mini" data-act="del" data-idx="${idx}" title="Delete">✕</button>` : ''}
        </div>
      </div>
    `;
  }).join('');

  box.querySelectorAll('.layer-row').forEach(row => {
    row.onclick = (e) => {
      const btn = e.target.closest('button');
      if (!btn) { state.selectedLayerId = row.dataset.lid; renderLayers(); return; }
      const act = btn.dataset.act, idx = Number(btn.dataset.idx);
      if (act === 'eye') state.layers[idx].visible = !state.layers[idx].visible;
      else if (act === 'up' && idx > 0) [state.layers[idx - 1], state.layers[idx]] = [state.layers[idx], state.layers[idx - 1]];
      else if (act === 'down' && idx < state.layers.length - 1) [state.layers[idx + 1], state.layers[idx]] = [state.layers[idx], state.layers[idx + 1]];
      else if (act === 'rename') {
        const nn = prompt('Rename layer:', state.layers[idx].name);
        if (nn && nn.trim()) state.layers[idx].name = nn.trim();
      } else if (act === 'del') state.layers.splice(idx, 1);
      renderLayers(); rebuildGarment();
    };
  });
}

document.querySelectorAll('.zone-tab').forEach(t => t.onclick = () => {
  document.querySelectorAll('.zone-tab').forEach(x => x.classList.remove('active'));
  t.classList.add('active'); state.activeZone = t.dataset.zone; renderLeftRightPanels();
});
document.getElementById('color-picker').addEventListener('input', e => applyColorToActiveZone(e.target.value));
document.getElementById('hex-input').addEventListener('change', e => {
  let val = e.target.value.trim(); if (!val.startsWith('#')) val = '#' + val; applyColorToActiveZone(val);
});

document.getElementById('tab-layers').onclick = () => {
  document.getElementById('tab-layers').classList.add('active');
  document.getElementById('tab-artwork').classList.remove('active');
  document.getElementById('layers-list').style.display = 'flex';
  document.getElementById('pane-artwork').classList.remove('active');
};
document.getElementById('tab-artwork').onclick = () => {
  document.getElementById('tab-artwork').classList.add('active');
  document.getElementById('tab-layers').classList.remove('active');
  document.getElementById('layers-list').style.display = 'none';
  document.getElementById('pane-artwork').classList.add('active');
};

document.getElementById('btn-add-layer').onclick = () => {
  const id = 'lay_' + Date.now();
  state.layers.unshift({ id, name: `Artwork ${state.layers.length + 1}`, kind: 'logo', visible: true, thumb: 'ART' });
  state.selectedLayerId = id; renderLayers(); rebuildGarment(); showToast('New artwork layer added');
};

document.querySelectorAll('[data-preset]').forEach(btn => btn.onclick = () => {
  document.querySelectorAll('[data-preset]').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const p = btn.dataset.preset, logoLayer = state.layers.find(l => l.kind === 'logo');
  if (p === 'none') { if (logoLayer) logoLayer.visible = false; state.placement.imageUrl = null; }
  else if (p === 'atelier') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8; ctx.strokeRect(26, 26, 204, 204);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 40px Outfit, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('ATELIER', 128, 128);
    if (logoLayer) logoLayer.visible = true;
    state.placement.imageUrl = c.toDataURL('image/png');
  } else { if (logoLayer) logoLayer.visible = true; state.placement.imageUrl = null; }
  renderLayers(); rebuildGarment();
});

document.getElementById('upload-logo').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = ev => {
    state.placement.imageUrl = ev.target.result;
    const logoLayer = state.layers.find(l => l.kind === 'logo');
    if (logoLayer) { logoLayer.visible = true; logoLayer.imageUrl = ev.target.result; }
    renderLayers(); rebuildGarment(); showToast('Custom logo applied');
  };
  r.readAsDataURL(f);
});

document.getElementById('upload-pattern').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = ev => {
    customPatternTex = texLoader.load(ev.target.result, () => rebuildGarment());
    customPatternTex.wrapS = THREE.RepeatWrapping; customPatternTex.wrapT = THREE.RepeatWrapping; customPatternTex.repeat.set(4, 4);
    const patLayer = state.layers.find(l => l.kind === 'pattern');
    if (patLayer) patLayer.visible = true;
    renderLayers(); showToast('Custom pattern applied');
  };
  r.readAsDataURL(f);
});

function syncReticles() {
  const p = state.placement;
  const rf = document.getElementById('reticle-front');
  const rb = document.getElementById('reticle-back');
  rf.style.display = p.zone === 'front' ? 'block' : 'none';
  rf.style.left = `${Math.round(p.u * 100)}%`; rf.style.top = `${Math.round(p.v * 100)}%`;
  rb.style.display = p.zone === 'back' ? 'block' : 'none';
  rb.style.left = `${Math.round(p.u * 100)}%`; rb.style.top = `${Math.round(p.v * 100)}%`;
}

function setCameraView(view) {
  document.querySelectorAll('.cam-chip').forEach(c => c.classList.toggle('active', c.dataset.cam === view));
  controls.autoRotate = false; state.turntable = false;
  document.getElementById('dock-rotate').classList.remove('active');
  const fullLength = ['Dress', 'Jeans', 'Trousers', 'Skirt'].includes(state.garment);
  const yTgt = fullLength ? 0.98 : 1.19;
  const baseDist = fullLength ? 2.68 : 2.32;
  const aspectBoost = camera.aspect < 0.88 ? Math.min(1.85, 0.88 / Math.max(0.42, camera.aspect)) : 1.0;
  const dist = baseDist * aspectBoost;
  if (view === 'front') camera.position.set(0, yTgt + 0.04, dist + 0.06);
  else if (view === 'back') camera.position.set(0, yTgt + 0.04, -(dist + 0.06));
  else if (view === 'side') camera.position.set(dist + 0.06, yTgt + 0.04, 0);
  else camera.position.set(0.30 * aspectBoost, yTgt + 0.08, dist);
  controls.target.set(0, yTgt, 0); controls.update();
}

document.querySelectorAll('.cam-chip').forEach(c => c.onclick = () => setCameraView(c.dataset.cam));

document.querySelectorAll('.uv-tool').forEach(btn => btn.onclick = () => {
  document.querySelectorAll('.uv-tool').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state.placement.zone = btn.dataset.pzone;
  if (state.placement.zone === 'front') { state.placement.u = 0.36; state.placement.v = 0.34; setCameraView('front'); }
  else if (state.placement.zone === 'back') { state.placement.u = 0.50; state.placement.v = 0.34; setCameraView('back'); }
  else if (state.placement.zone === 'leftSleeve') { setCameraView('side'); camera.position.set(-2.1, 1.35, 0.8); controls.update(); }
  else if (state.placement.zone === 'rightSleeve') { setCameraView('side'); camera.position.set(2.1, 1.35, 0.8); controls.update(); }
  const logoLayer = state.layers.find(l => l.kind === 'logo');
  if (logoLayer) logoLayer.visible = true;
  renderLayers(); syncReticles(); applyDecal();
});

function handleUVDrag(e, zone) {
  const rect = e.currentTarget.getBoundingClientRect();
  state.placement.zone = zone;
  state.placement.u = Math.min(0.78, Math.max(0.22, (e.clientX - rect.left) / rect.width));
  state.placement.v = Math.min(0.82, Math.max(0.18, (e.clientY - rect.top) / rect.height));
  const logoLayer = state.layers.find(l => l.kind === 'logo');
  if (logoLayer) logoLayer.visible = true;
  renderLayers(); syncReticles(); applyDecal(); setCameraView(zone);
}

['front', 'back'].forEach(z => {
  const el = document.getElementById(`uv-${z}`);
  el.addEventListener('click', e => handleUVDrag(e, z));
  el.addEventListener('mousemove', e => { if (e.buttons === 1) handleUVDrag(e, z); });
});

document.getElementById('uv-scale').addEventListener('input', e => { state.placement.scale = parseFloat(e.target.value) || 1.0; applyDecal(); });
document.getElementById('uv-rot').addEventListener('input', e => { state.placement.rotationDeg = parseFloat(e.target.value) || 0; applyDecal(); });

document.getElementById('dock-rotate').onclick = () => {
  controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
  state.turntable = !state.turntable;
  controls.autoRotate = state.turntable;
  document.getElementById('dock-rotate').classList.toggle('active', state.turntable);
  document.getElementById('dock-pan').classList.remove('active');
};
document.getElementById('dock-zoom-in').onclick = () => {
  const off = camera.position.clone().sub(controls.target);
  off.setLength(Math.max(0.95, off.length() * 0.85));
  camera.position.copy(controls.target).add(off); controls.update();
};
document.getElementById('dock-zoom-out').onclick = () => {
  const off = camera.position.clone().sub(controls.target);
  off.setLength(Math.min(5.8, off.length() * 1.18));
  camera.position.copy(controls.target).add(off); controls.update();
};
document.getElementById('dock-pan').onclick = () => {
  controls.autoRotate = false; state.turntable = false;
  controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
  document.getElementById('dock-pan').classList.add('active');
  document.getElementById('dock-rotate').classList.remove('active');
};
document.getElementById('dock-fit').onclick = () => setCameraView('hero');
document.getElementById('dock-grid').onclick = () => {
  state.gridVisible = !state.gridVisible;
  gridHelper.visible = state.gridVisible;
  document.getElementById('dock-grid').classList.toggle('active', state.gridVisible);
};

function captureViewPNG(posVec, bgHex = '#f3f4f6', lookAtY = null) {
  const prevBg = scene.background, prevFog = scene.fog;
  const prevPos = camera.position.clone(), prevTgt = controls.target.clone();
  const prevEnv = envGroup.visible;
  const prevClearCol = renderer.getClearColor(new THREE.Color());
  const prevClearAlpha = renderer.getClearAlpha();
  const fullLength = ['Dress', 'Jeans', 'Trousers', 'Skirt'].includes(state.garment);
  const targetY = lookAtY !== null ? lookAtY : (fullLength ? 0.98 : 1.21);
  try {
    if (bgHex) {
      scene.background = new THREE.Color(bgHex);
      renderer.setClearColor(new THREE.Color(bgHex), 1);
    } else {
      scene.background = null;
      renderer.setClearColor(0x000000, 0);
    }
    scene.fog = null; envGroup.visible = false;
    camera.position.copy(posVec); camera.lookAt(0, targetY, 0);
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png', 1.0);
  } finally {
    scene.background = prevBg; scene.fog = prevFog; envGroup.visible = prevEnv;
    renderer.setClearColor(prevClearCol, prevClearAlpha);
    camera.position.copy(prevPos); controls.target.copy(prevTgt); controls.update();
    renderer.render(scene, camera);
  }
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function downloadDataUrl(url, filename) {
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
}

document.getElementById('dock-screenshot').onclick = () => {
  renderer.render(scene, camera);
  downloadDataUrl(renderer.domElement.toDataURL('image/png', 1.0), `${state.title.replace(/\s+/g, '_')}_studio.png`);
};

const expMenu = document.getElementById('export-dropdown');
document.getElementById('btn-export-menu').onclick = (e) => { e.stopPropagation(); expMenu.classList.toggle('open'); };
window.addEventListener('click', () => expMenu.classList.remove('open'));

document.getElementById('exp-preview-png').onclick = () => {
  downloadDataUrl(captureViewPNG(new THREE.Vector3(0.28, 1.34, 2.25)), `${state.title.replace(/\s+/g, '_')}_preview.png`);
};
document.getElementById('exp-front-back').onclick = () => {
  downloadDataUrl(captureViewPNG(new THREE.Vector3(0, 1.24, 2.25)), `${state.title.replace(/\s+/g, '_')}_FRONT.png`);
  setTimeout(() => downloadDataUrl(captureViewPNG(new THREE.Vector3(0, 1.24, -2.25)), `${state.title.replace(/\s+/g, '_')}_BACK.png`), 250);
  showToast('Exported Front & Back PNGs');
};
document.getElementById('exp-glb').onclick = () => {
  new GLTFExporter().parse(clothingGroup, (gltf) => {
    downloadBlob(new Blob([gltf], { type: 'model/gltf-binary' }), `${state.title.replace(/\s+/g, '_')}.glb`);
    showToast('Exported 3D .GLB model');
  }, (err) => showToast('GLB export error: ' + err.message), { binary: true });
};
document.getElementById('exp-obj').onclick = () => {
  const objStr = new OBJExporter().parse(clothingGroup);
  downloadBlob(new Blob([objStr], { type: 'text/plain' }), `${state.title.replace(/\s+/g, '_')}.obj`);
  showToast('Exported 3D .OBJ mesh');
};

document.getElementById('exp-pdf').onclick = async () => {
  const frontUrl = captureViewPNG(new THREE.Vector3(0, 1.24, 2.25), '#f8fafc');
  const backUrl = captureViewPNG(new THREE.Vector3(0, 1.24, -2.25), '#f8fafc');
  const fab = FABRICS.find(f => f.name === state.fabric) || FABRICS[0];
  const sheet = document.createElement('canvas'); sheet.width = 1240; sheet.height = 1754;
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 1240, 1754);
  ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 1240, 140);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 36px Outfit, sans-serif';
  ctx.fillText('TAILOR-READY GARMENT SPECIFICATION PACK', 60, 72);
  ctx.fillStyle = '#94a3b8'; ctx.font = '20px Inter, sans-serif';
  ctx.fillText(`Design: ${state.title}   |   Category: ${state.garment}   |   Generated: ${new Date().toLocaleDateString()}`, 60, 110);

  const loadImg = (src) => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = src; });
  const [fImg, bImg] = await Promise.all([loadImg(frontUrl), loadImg(backUrl)]);
  ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2;
  ctx.strokeRect(60, 180, 540, 620); ctx.drawImage(fImg, 70, 190, 520, 560);
  ctx.fillStyle = '#0f172a'; ctx.font = 'bold 20px Inter, sans-serif'; ctx.fillText('FRONT ELEVATION', 240, 785);
  ctx.strokeRect(640, 180, 540, 620); ctx.drawImage(bImg, 650, 190, 520, 560);
  ctx.fillText('BACK ELEVATION', 830, 785);

  let y = 860;
  const drawRow = (k, v, sw) => {
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(60, y, 1120, 60);
    ctx.strokeStyle = '#e2e8f0'; ctx.strokeRect(60, y, 1120, 60);
    ctx.fillStyle = '#475569'; ctx.font = 'bold 20px Inter, sans-serif'; ctx.fillText(k, 85, y + 38);
    ctx.fillStyle = '#0f172a'; ctx.font = '20px Inter, sans-serif'; ctx.fillText(v, 440, y + 38);
    if (sw) { ctx.fillStyle = sw; ctx.fillRect(1080, y + 14, 70, 32); ctx.strokeStyle = '#0f172a'; ctx.strokeRect(1080, y + 14, 70, 32); }
    y += 66;
  };
  drawRow('Garment Silhouette', state.garment);
  drawRow('Master Fabric & Weight', `${state.fabric} (${fab.gsm}) · Roughness ${fab.rough}`);
  drawRow('Body Colour (HEX)', state.colors.body.toUpperCase(), state.colors.body);
  drawRow('Sleeves Colour (HEX)', state.colors.sleeves.toUpperCase(), state.colors.sleeves);
  drawRow('Collar / Waistband (HEX)', state.colors.collar.toUpperCase(), state.colors.collar);
  drawRow('Pockets / Trim (HEX)', state.colors.pockets.toUpperCase(), state.colors.pockets);
  drawRow('Active Layers', state.layers.filter(l => l.visible).map(l => l.name).join(', '));
  drawRow('Artwork Placement', `Zone: ${state.placement.zone} | Scale: ${state.placement.scale}x | Angle: ${state.placement.rotationDeg} deg`);
  drawRow('Seam & Stitching Spec', '14 SPI Lockstitch · 1.5 cm Seam Allowance · Tolerance +/- 0.3 cm');

  const binStr = atob(sheet.toDataURL('image/jpeg', 0.92).split(',')[1]);
  const imgBytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) imgBytes[i] = binStr.charCodeAt(i);
  const enc = new TextEncoder(), parts = [], offsets = [];
  let totalLen = 0;
  const pushStr = (s) => { const b = enc.encode(s); parts.push(b); totalLen += b.length; };
  pushStr('%PDF-1.4\n');
  offsets.push(totalLen); pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  offsets.push(totalLen); pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  offsets.push(totalLen); pushStr('3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n');
  offsets.push(totalLen); pushStr(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`);
  parts.push(imgBytes); totalLen += imgBytes.length;
  pushStr('\nendstream\nendobj\n');
  const cs = 'q\n595 0 0 842 0 0 cm\n/Im0 Do\nQ\n';
  offsets.push(totalLen); pushStr(`5 0 obj\n<< /Length ${cs.length} >>\nstream\n${cs}endstream\nendobj\n`);
  const xrefStart = totalLen;
  pushStr(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`);
  offsets.forEach(o => pushStr(String(o).padStart(10, '0') + ' 00000 n \n'));
  pushStr(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);
  downloadBlob(new Blob(parts, { type: 'application/pdf' }), `${state.title.replace(/\s+/g, '_')}_Tailor_Spec.pdf`);
  showToast('Tailor-Ready PDF downloaded!');
};

function getSavedDesigns() { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; } }
function setSavedDesigns(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  document.getElementById('saved-count').textContent = list.length;
  if (typeof renderHomeSavedGrid === 'function') renderHomeSavedGrid();
}

document.getElementById('design-title-input').addEventListener('input', e => { state.title = e.target.value || 'Untitled Garment'; });
document.getElementById('btn-save-design').onclick = async () => {
  const list = getSavedDesigns();
  const thumb = captureViewPNG(new THREE.Vector3(0.28, 1.34, 2.25), '#14171c');
  const entry = {
    id: state.id || 'des_' + Date.now(),
    title: document.getElementById('design-title-input').value.trim() || 'Untitled Garment',
    garment: state.garment, colors: { ...state.colors }, fabric: state.fabric,
    layers: JSON.parse(JSON.stringify(state.layers)), placement: { ...state.placement },
    thumb, updatedAt: new Date().toLocaleString()
  };
  state.id = entry.id;
  const sess = getSession();
  const synced = await saveDesignToCloud(sess?.uid, entry);
  const idx = list.findIndex(x => x.id === synced.id);
  if (idx >= 0) list[idx] = synced; else list.unshift(synced);
  setSavedDesigns(list);
  showToast(`Saved "${synced.title}"`);
};

function renderSavedModal() {
  const list = getSavedDesigns(), grid = document.getElementById('saved-grid');
  if (!list.length) { grid.innerHTML = '<div style="color:var(--muted);font-size:12px;">No saved designs yet.</div>'; return; }
  grid.innerHTML = list.map(d => `
    <div class="saved-item">
      <img src="${d.thumb}" alt="${d.title}" />
      <div class="saved-item-body">
        <div style="font-size:13px;font-weight:700;">${d.title}</div>
        <div style="font-size:11px;color:var(--muted);">${d.garment} · ${d.fabric}</div>
        <div style="display:flex;gap:5px;margin-top:4px;">
          <button class="mini-chip" data-sact="load" data-id="${d.id}">Edit</button>
          <button class="mini-chip" data-sact="rename" data-id="${d.id}">Rename</button>
          <button class="mini-chip" data-sact="del" data-id="${d.id}">Delete</button>
        </div>
      </div>
    </div>
  `).join('');
  grid.querySelectorAll('button').forEach(b => b.onclick = () => {
    const list2 = getSavedDesigns(), item = list2.find(x => x.id === b.dataset.id);
    if (!item) return;
    if (b.dataset.sact === 'load') {
      state.id = item.id; state.title = item.title; state.garment = item.garment;
      state.colors = { ...item.colors }; state.fabric = item.fabric;
      state.layers = JSON.parse(JSON.stringify(item.layers)); state.placement = { ...item.placement };
      document.getElementById('design-title-input').value = state.title;
      renderLeftRightPanels(); renderLayers(); syncReticles(); rebuildGarment();
      document.getElementById('saved-modal').classList.remove('open');
      showToast(`Loaded "${item.title}"`);
    } else if (b.dataset.sact === 'rename') {
      const nn = prompt('New design name:', item.title);
      if (nn && nn.trim()) {
        item.title = nn.trim();
        if (state.id === item.id) { state.title = item.title; document.getElementById('design-title-input').value = item.title; }
        setSavedDesigns(list2); renderSavedModal();
        renameDesignInCloud(getSession()?.uid, item.id, item.title);
      }
    } else if (b.dataset.sact === 'del') {
      setSavedDesigns(list2.filter(x => x.id !== item.id));
      renderSavedModal();
      deleteDesignFromCloud(getSession()?.uid, item.id);
    }
  });
}

document.getElementById('btn-open-saved').onclick = () => { renderSavedModal(); document.getElementById('saved-modal').classList.add('open'); };
document.getElementById('btn-close-saved').onclick = () => document.getElementById('saved-modal').classList.remove('open');

// ============================================================
// 10. AUTHENTICATION, HOME DASHBOARD & SCREEN ROUTING
// ============================================================
const USERS_KEY = 'STITCH3D_USERS_V1';
const SESSION_KEY = 'STITCH3D_SESSION_V1';
let authMode = 'login';

const HOME_TEMPLATES = [
  { title: 'Bespoke Oatmeal Polo', garment: 'Polo Shirt', fabric: 'Pique Knit', img: '/garment_polo.jpg', colors: { body: '#CBBBA0', sleeves: '#CBBBA0', collar: '#CBBBA0', pockets: '#1E2530' }, desc: 'Spread rib collar, 2-button box placket & structured knit pique' },
  { title: 'Charcoal Street Hoodie', garment: 'Hoodie', fabric: 'Jersey', img: '/garment_hoodie.jpg', colors: { body: '#262930', sleeves: '#262930', collar: '#1E2530', pockets: '#1E2530' }, desc: 'Double-lined 3-panel hood, kangaroo pocket & tubular cuffs' },
  { title: 'Slate Bomber Jacket', garment: 'Jacket', fabric: 'Leather', img: '/garment_jacket.jpg', colors: { body: '#1E2530', sleeves: '#1E2530', collar: '#15181C', pockets: '#3E4348' }, desc: 'Stand bomber rib collar, metallic storm zipper & welt pockets' },
  { title: 'Minimalist Slate Tee', garment: 'T-Shirt', fabric: 'Interlock', img: '/garment_tee.jpg', colors: { body: '#E5E7EB', sleeves: '#E5E7EB', collar: '#D1D5DB', pockets: '#1E2530' }, desc: 'Drop-shoulder streetwear block with clean rib crew neckline' },
  { title: 'Tailored Oxford Shirt', garment: 'Shirt', fabric: 'Oxford', img: '/garment_shirt.jpg', colors: { body: '#7C98B3', sleeves: '#7C98B3', collar: '#FFFFFF', pockets: '#1E2530' }, desc: 'Structured dress collar, button cuffs & French front placket' },
  { title: 'Studio Rib Sweatshirt', garment: 'Sweatshirt', fabric: 'Rib Knit', img: '/garment_sweatshirt.jpg', colors: { body: '#3F4B3B', sleeves: '#3F4B3B', collar: '#293026', pockets: '#15181C' }, desc: 'Heavyweight fleece block with V-gusset collar & deep rib hem' },
  { title: 'Raw Indigo Tapered Jeans', garment: 'Jeans', fabric: 'Denim', img: '/garment_jeans.jpg', colors: { body: '#28364A', sleeves: '#28364A', collar: '#1E2530', pockets: '#634E3C' }, desc: '5-pocket twill block with waistband belt loops & fly stitch' },
  { title: 'Sculpted Silk Dress', garment: 'Dress', fabric: 'Silk', img: '/garment_dress.jpg', colors: { body: '#6E263D', sleeves: '#6E263D', collar: '#6E263D', pockets: '#15181C' }, desc: 'Contoured bodice with A-line flared skirt & fluid silk drape' }
];

function getUsers() { try { return JSON.parse(localStorage.getItem(USERS_KEY) || '[]'); } catch { return []; } }
function saveUsers(list) { localStorage.setItem(USERS_KEY, JSON.stringify(list)); }
function getSession() { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; } }
function setSession(user) {
  if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  else localStorage.removeItem(SESSION_KEY);
}

function resizeStudioViewport() {
  if (!container.clientWidth || !container.clientHeight) return;
  camera.aspect = container.clientWidth / container.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(container.clientWidth, container.clientHeight);
}

function syncUserUI(user) {
  if (!user) return;
  const displayName = (user.name || user.email.split('@')[0] || 'Designer').trim();
  const initials = displayName.split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase() || '3D';
  document.getElementById('home-avatar').textContent = initials;
  document.getElementById('studio-avatar').textContent = initials;
  const tryAvatar = document.getElementById('tryon-avatar');
  const advAvatar = document.getElementById('advisor-avatar');
  if (tryAvatar) tryAvatar.textContent = initials;
  if (advAvatar) advAvatar.textContent = initials;
  document.getElementById('home-user-label').textContent = user.phone ? `${displayName} · ${user.phone}` : displayName;
  document.getElementById('studio-user-name').textContent = displayName;
  const tryName = document.getElementById('tryon-user-name');
  const advName = document.getElementById('advisor-user-name');
  const tlrAvatar = document.getElementById('tailor-avatar');
  const tlrName = document.getElementById('tailor-user-name');
  if (tryName) tryName.textContent = displayName;
  if (advName) advName.textContent = displayName;
  if (tlrAvatar) tlrAvatar.textContent = initials;
  if (tlrName) tlrName.textContent = displayName;
  document.getElementById('home-welcome-title').textContent = `Welcome back, ${displayName}`;
  const phoneMeta = user.phone ? ` (${user.phone})` : '';
  document.getElementById('home-welcome-meta').textContent = `Signed in as ${user.email}${phoneMeta} · Choose a module below or resume a saved 3D garment project.`;
}

function openDesignInStudio(cfg) {
  state.id = cfg.id || null;
  state.title = cfg.title || 'Bespoke Garment';
  state.garment = cfg.garment || 'Polo Shirt';
  state.fabric = cfg.fabric || 'Pique Knit';
  state.colors = { ...(cfg.colors || { body: '#CBBBA0', sleeves: '#CBBBA0', collar: '#CBBBA0', pockets: '#1E2530' }) };
  if (cfg.layers) state.layers = JSON.parse(JSON.stringify(cfg.layers));
  if (cfg.placement) state.placement = { ...cfg.placement };
  document.getElementById('design-title-input').value = state.title;
  renderLeftRightPanels();
  renderLayers();
  syncReticles();
  rebuildGarment();
  showScreen('studio');
}

function renderHomeTemplates() {
  const grid = document.getElementById('home-template-grid');
  if (!grid) return;
  grid.innerHTML = HOME_TEMPLATES.map((t, idx) => {
    const fabObj = (typeof FABRICS !== 'undefined') ? FABRICS.find(f => f.name === t.fabric) : null;
    const gsm = fabObj ? fabObj.gsm : t.fabric;
    const blkCode = 'BLK-' + String(idx + 1).padStart(2, '0');
    const tplPrice = calculateGarmentDesignPrice({ garment: t.garment, fabric: t.fabric, colors: t.colors });
    return `
      <div class="tpl-card" data-tpl="${idx}">
        <div class="tpl-preview">
          <span class="tpl-code">${blkCode} · ${tplPrice.formattedDesignPrice}</span>
          <span class="tpl-gsm">${t.fabric} · ${gsm}</span>
          <img src="${t.img}" alt="${t.title}" loading="lazy" />
        </div>
        <div style="display:flex;flex-direction:column;gap:3px;">
          <div style="font-size:13.5px;font-weight:700;color:#ffffff;">${t.title}</div>
          <div style="font-size:11px;color:var(--muted);line-height:1.45;">${t.garment} · ${t.desc}</div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:auto;padding-top:4px;border-top:1px solid var(--border);">
          <div class="tpl-dots">
            <span class="tpl-dot" style="background:${t.colors.body};" title="Body"></span>
            <span class="tpl-dot" style="background:${t.colors.collar};" title="Collar"></span>
            <span class="tpl-dot" style="background:${t.colors.pockets};" title="Trim"></span>
          </div>
          <button class="tpl-cta">Open in CAD →</button>
        </div>
      </div>
    `;
  }).join('');
  grid.querySelectorAll('.tpl-card').forEach(card => {
    card.onclick = () => {
      const tpl = HOME_TEMPLATES[Number(card.dataset.tpl)];
      if (tpl) openDesignInStudio(tpl);
    };
  });
}

function applyDesignAction(action, id, onDone) {
  const list = getSavedDesigns(), item = list.find(x => x.id === id);
  if (!item) return;
  if (action === 'load') {
    openDesignInStudio(item);
    showToast(`Loaded "${item.title}"`);
  } else if (action === 'rename') {
    const nn = prompt('New design name:', item.title);
    if (nn && nn.trim()) {
      item.title = nn.trim();
      if (state.id === item.id) { state.title = item.title; document.getElementById('design-title-input').value = item.title; }
      setSavedDesigns(list);
      if (onDone) onDone();
      renameDesignInCloud(getSession()?.uid, item.id, item.title);
    }
  } else if (action === 'del') {
    setSavedDesigns(list.filter(x => x.id !== item.id));
    if (onDone) onDone();
    deleteDesignFromCloud(getSession()?.uid, item.id);
  }
}

function renderHomeSavedGrid() {
  const list = getSavedDesigns();
  const stat = document.getElementById('home-stat-saved');
  if (stat) stat.textContent = list.length;
  const grid = document.getElementById('home-saved-grid');
  if (!grid) return;
  if (!list.length) {
    grid.innerHTML = '<div style="grid-column:1/-1;background:var(--panel-bg);border:1px dashed var(--border-strong);border-radius:12px;padding:24px;text-align:center;color:var(--muted);font-size:13px;">No saved designs yet. Open any template above and click <strong>Save</strong> in the 3D Studio to build your portfolio.</div>';
    return;
  }
  grid.innerHTML = list.map(d => `
    <div class="saved-item">
      <img src="${d.thumb}" alt="${d.title}" />
      <div class="saved-item-body">
        <div style="font-size:13px;font-weight:700;color:#fff;">${d.title}</div>
        <div style="font-size:11px;color:var(--muted);">${d.garment} · ${d.fabric}</div>
        <div style="font-size:10px;color:#64748b;">${d.updatedAt || ''}</div>
        <div style="display:flex;gap:5px;margin-top:4px;">
          <button class="mini-chip" data-hact="load" data-id="${d.id}" style="background:#38bdf8;color:#0f172a;border-color:#38bdf8;font-weight:700;">Edit in 3D</button>
          <button class="mini-chip" data-hact="rename" data-id="${d.id}">Rename</button>
          <button class="mini-chip" data-hact="del" data-id="${d.id}">Delete</button>
        </div>
      </div>
    </div>
  `).join('');
  grid.querySelectorAll('button').forEach(b => {
    b.onclick = () => applyDesignAction(b.dataset.hact, b.dataset.id, renderHomeSavedGrid);
  });
}

function closeMobileStudioDrawer() {
  document.getElementById('studio-screen').classList.remove('mob-drawer-open');
  document.querySelectorAll('.glass-panel.mob-open').forEach(p => p.classList.remove('mob-open'));
  document.querySelectorAll('#mob-inspector-bar .mob-insp-btn').forEach(b => b.classList.remove('active'));
}

document.querySelectorAll('#mob-inspector-bar .mob-insp-btn').forEach(btn => {
  btn.onclick = () => {
    const key = btn.dataset.mpanel;
    const target = document.querySelector(`.glass-panel[data-mobpanel="${key}"]`);
    if (!target) return;
    const alreadyOpen = target.classList.contains('mob-open');
    closeMobileStudioDrawer();
    if (!alreadyOpen) {
      target.classList.add('mob-open');
      btn.classList.add('active');
      document.getElementById('studio-screen').classList.add('mob-drawer-open');
    }
  };
});
document.querySelectorAll('.mob-panel-close').forEach(btn => {
  btn.onclick = closeMobileStudioDrawer;
});
document.querySelectorAll('.journey-step[data-jstep]').forEach(btn => {
  btn.onclick = () => showScreen(btn.dataset.jstep);
});
document.querySelectorAll('#mobile-tabbar .mob-tab[data-mobscreen]').forEach(btn => {
  btn.onclick = () => showScreen(btn.dataset.mobscreen);
});

function showScreen(name) {
  document.getElementById('auth-screen').classList.toggle('active', name === 'auth');
  document.getElementById('home-screen').classList.toggle('active', name === 'home');
  document.getElementById('studio-screen').classList.toggle('active', name === 'studio');
  document.getElementById('tryon-screen').classList.toggle('active', name === 'tryon');
  document.getElementById('advisor-screen').classList.toggle('active', name === 'advisor');
  document.getElementById('tailor-screen').classList.toggle('active', name === 'tailor');
  closeMobileStudioDrawer();
  const mobBar = document.getElementById('mobile-tabbar');
  if (mobBar) {
    mobBar.classList.toggle('visible', name !== 'auth');
    mobBar.querySelectorAll('.mob-tab').forEach(t => t.classList.toggle('active', t.dataset.mobscreen === name));
  }
  if (name !== 'advisor' && typeof stopAdvCamera === 'function') stopAdvCamera();

  if (name === 'home') {
    syncUserUI(getSession());
    renderHomeTemplates();
    renderHomeSavedGrid();
    renderHomeOrderHistory();
    if (typeof updateOrderCounters === 'function') updateOrderCounters();
    refreshUserOrdersFromBackend();
  } else if (name === 'studio') {
    syncUserUI(getSession());
    requestAnimationFrame(() => {
      resizeStudioViewport();
      setCameraView('hero');
    });
  } else if (name === 'tryon') {
    syncUserUI(getSession());
    initVtonModules();
  } else if (name === 'advisor') {
    syncUserUI(getSession());
    initVtonModules();
  } else if (name === 'tailor') {
    syncUserUI(getSession());
    openTailorScreen();
  }
}

function setAuthMode(mode) {
  authMode = mode;
  document.getElementById('auth-tab-login').classList.toggle('active', mode === 'login');
  document.getElementById('auth-tab-signup').classList.toggle('active', mode === 'signup');
  document.getElementById('grp-fullname').style.display = mode === 'signup' ? 'flex' : 'none';
  document.getElementById('auth-heading').textContent = mode === 'signup' ? 'Create Studio Account' : 'Welcome back';
  document.getElementById('auth-sub').textContent = mode === 'signup'
    ? 'Register with your name, email, phone number & password to save 3D designs.'
    : 'Sign in with your email, phone number, and password to open your design workspace.';
  document.getElementById('auth-submit-btn').textContent = mode === 'signup' ? 'Create Account & Continue →' : 'Sign In to Home Studio →';
  const errBox = document.getElementById('auth-error');
  errBox.style.display = 'none'; errBox.textContent = '';
}

document.getElementById('auth-tab-login').onclick = () => setAuthMode('login');
document.getElementById('auth-tab-signup').onclick = () => setAuthMode('signup');
document.getElementById('btn-toggle-pass').onclick = () => {
  const p = document.getElementById('auth-password');
  p.type = p.type === 'password' ? 'text' : 'password';
};

async function hydrateUserCloudData(user) {
  if (!user) return;
  try {
    const uid = user.uid || user.email;
    const [designs, customTailors, orders] = await Promise.all([
      syncDesignsFromCloud(uid),
      syncCustomTailorsFromCloud(uid),
      syncOrdersFromCloud(uid)
    ]);
    if (Array.isArray(designs)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(designs));
      const sc = document.getElementById('saved-count');
      if (sc) sc.textContent = designs.length;
      if (typeof renderHomeSavedGrid === 'function') renderHomeSavedGrid();
    }
    if (Array.isArray(customTailors)) {
      localStorage.setItem(CUSTOM_TAILORS_KEY, JSON.stringify(customTailors));
      if (typeof renderTailorsList === 'function') renderTailorsList();
    }
    if (Array.isArray(orders)) {
      localStorage.setItem(TAILOR_ORDERS_KEY, JSON.stringify(orders));
      if (typeof updateOrderCounters === 'function') updateOrderCounters();
      if (typeof renderTailorOrders === 'function') renderTailorOrders();
    }
  } catch (err) {
    console.warn('[CloudSync] Hydration warning:', err.message);
  }
}

document.getElementById('auth-form').onsubmit = async (e) => {
  e.preventDefault();
  const errBox = document.getElementById('auth-error');
  const submitBtn = document.getElementById('auth-submit-btn');
  const showErr = (msg) => { errBox.textContent = msg; errBox.style.display = 'block'; };
  const name = document.getElementById('auth-name').value.trim();
  const email = document.getElementById('auth-email').value.trim().toLowerCase();
  const phone = document.getElementById('auth-phone').value.trim();
  const password = document.getElementById('auth-password').value;

  if (authMode === 'signup' && name.length < 2) return showErr('Please enter your full name.');
  if (!email.includes('@') || !email.includes('.')) return showErr('Please enter a valid email address.');
  if (phone.replace(/\D/g, '').length < 7) return showErr('Please enter a valid phone number (at least 7 digits).');
  if (password.length < 6) return showErr('Password must be at least 6 characters.');

  errBox.style.display = 'none';
  const prevBtnText = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = authMode === 'signup' ? 'Creating Account...' : 'Signing In...';

  try {
    const { user, provider } = authMode === 'signup'
      ? await signUpAccount({ name, email, phone, password })
      : await signInAccount({ email, phone, password });
    setSession(user);
    await hydrateUserCloudData(user);
    showToast(
      authMode === 'signup'
        ? `Account created for ${user.name} (${provider})`
        : `Signed in successfully (${provider})`
    );
    showScreen('home');
  } catch (err) {
    showErr(err.message || 'Authentication failed.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = prevBtnText;
  }
};

async function handleSignOut() {
  await signOutAccount();
  setSession(null);
  document.getElementById('auth-password').value = '';
  showScreen('auth');
  showToast('Signed out');
}

document.getElementById('btn-home-logout').onclick = handleSignOut;
document.getElementById('btn-studio-logout').onclick = handleSignOut;
document.getElementById('btn-tryon-logout').onclick = handleSignOut;
document.getElementById('btn-advisor-logout').onclick = handleSignOut;
document.getElementById('btn-tailor-logout').onclick = handleSignOut;

document.getElementById('btn-back-home').onclick = () => showScreen('home');
document.getElementById('btn-tryon-home').onclick = () => showScreen('home');
document.getElementById('btn-advisor-home').onclick = () => showScreen('home');
document.getElementById('btn-tailor-home').onclick = () => showScreen('home');

document.getElementById('nav-go-studio').onclick = () => showScreen('studio');
document.getElementById('nav-go-tryon').onclick = () => showScreen('tryon');
document.getElementById('nav-go-advisor').onclick = () => showScreen('advisor');
document.getElementById('nav-go-tailor').onclick = () => showScreen('tailor');

document.getElementById('card-open-studio').onclick = () => showScreen('studio');
document.getElementById('card-open-tryon').onclick = () => showScreen('tryon');
document.getElementById('card-open-advisor').onclick = () => showScreen('advisor');
document.getElementById('card-open-tailor').onclick = () => showScreen('tailor');

document.getElementById('tryon-go-studio').onclick = () => showScreen('studio');
document.getElementById('tryon-go-advisor').onclick = () => showScreen('advisor');
document.getElementById('tryon-go-tailor').onclick = () => showScreen('tailor');
document.getElementById('advisor-go-studio').onclick = () => showScreen('studio');
document.getElementById('advisor-go-tryon').onclick = () => showScreen('tryon');
document.getElementById('advisor-go-tailor').onclick = () => showScreen('tailor');
document.getElementById('tailor-go-studio').onclick = () => showScreen('studio');
document.getElementById('tailor-go-tryon').onclick = () => showScreen('tryon');
document.getElementById('tailor-go-advisor').onclick = () => showScreen('advisor');
document.getElementById('btn-studio-advisor').onclick = () => showScreen('advisor');
document.getElementById('btn-vton-open-advisor').onclick = () => showScreen('advisor');
document.getElementById('btn-studio-tailor').onclick = () => {
  selectedTlrDesignKey = '__current__';
  showScreen('tailor');
  showToast(`Prepared "${state.title}" for Tailor selection`);
};

document.getElementById('btn-new-design').onclick = () => openDesignInStudio({
  title: 'Untitled Garment', garment: 'Polo Shirt', fabric: 'Pique Knit',
  colors: { body: '#CBBBA0', sleeves: '#CBBBA0', collar: '#CBBBA0', pockets: '#1E2530' }
});
document.getElementById('btn-home-start-flow').onclick = () => showScreen('advisor');
document.getElementById('btn-launch-studio').onclick = () => showScreen('studio');
document.getElementById('adv-step-back').onclick = () => showScreen('home');
document.getElementById('adv-step-next').onclick = () => showScreen('studio');
document.getElementById('vton-step-back').onclick = () => showScreen('studio');
document.getElementById('vton-step-next').onclick = () => {
  selectedTlrDesignKey = '__current__';
  showScreen('tailor');
};
document.getElementById('tlr-step-back').onclick = () => showScreen('tryon');
document.getElementById('tlr-step-home').onclick = () => showScreen('home');
document.getElementById('btn-browse-templates').onclick = () => {
  document.getElementById('sec-templates').scrollIntoView({ behavior: 'smooth' });
};
document.querySelectorAll('.home-nav-btn[data-hsec]').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.home-nav-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const el = document.getElementById(btn.dataset.hsec);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
});

// ============================================================
// 11. VIRTUAL TRY-ON STUDIO & CAMERA COLOUR ADVISOR
// ============================================================
const VTON_LOCAL_KEY = 'STITCH3D_VTON_LOCAL_V1';
let vtonData = null, vtonStatus = null, vtonBackendOnline = false;
let vtonPerson = null, vtonGarment = null, advLastItem = null;
let advCamStream = null;
let starterGarmentCache = null;

function getLocalVtonStore() {
  try {
    const parsed = JSON.parse(localStorage.getItem(VTON_LOCAL_KEY) || '{}');
    return {
      uploads: Array.isArray(parsed.uploads) ? parsed.uploads : [],
      outputs: Array.isArray(parsed.outputs) ? parsed.outputs : [],
      hiddenIds: Array.isArray(parsed.hiddenIds) ? parsed.hiddenIds : []
    };
  } catch {
    return { uploads: [], outputs: [], hiddenIds: [] };
  }
}

function saveLocalVtonStore(store) {
  const trimmed = {
    uploads: (store.uploads || []).slice(0, 16),
    outputs: (store.outputs || []).slice(0, 8),
    hiddenIds: Array.isArray(store.hiddenIds) ? store.hiddenIds.slice(0, 100) : []
  };
  try {
    localStorage.setItem(VTON_LOCAL_KEY, JSON.stringify(trimmed));
  } catch {
    // Trim older entries if localStorage quota is tight
    trimmed.outputs = trimmed.outputs.slice(0, 3);
    trimmed.uploads = trimmed.uploads.slice(0, 6);
    try { localStorage.setItem(VTON_LOCAL_KEY, JSON.stringify(trimmed)); } catch {}
  }
}

function getStandaloneSeedItems() {
  if (!starterGarmentCache) {
    starterGarmentCache = [
      { id: 'studio_polo', name: 'Oatmeal Pique Polo (3D CAD)', url: '/garment_polo.jpg', role: 'garment', category: 'tops', photo_type: 'model', transparent: false, width: 1024, height: 1024 },
      { id: 'studio_navy_polo', name: 'Navy & Ivory Polo (3D CAD)', url: '/garment_navy_polo.jpg', role: 'garment', category: 'tops', photo_type: 'model', transparent: false, width: 1024, height: 1024 },
      { id: 'studio_shirt', name: 'Tailored Oxford Shirt (3D CAD)', url: '/garment_shirt.jpg', role: 'garment', category: 'tops', photo_type: 'model', transparent: false, width: 1024, height: 1024 },
      { id: 'studio_varsity_jacket', name: 'Varsity Wool Bomber (3D CAD)', url: '/garment_varsity_jacket.jpg', role: 'garment', category: 'tops', photo_type: 'model', transparent: false, width: 1024, height: 1024 },
      { id: 'studio_jacket', name: 'Obsidian Leather Bomber (3D CAD)', url: '/garment_jacket.jpg', role: 'garment', category: 'tops', photo_type: 'model', transparent: false, width: 1024, height: 1024 },
      { id: 'studio_hoodie', name: 'Charcoal Fleece Hoodie (3D CAD)', url: '/garment_hoodie.jpg', role: 'garment', category: 'tops', photo_type: 'model', transparent: false, width: 1024, height: 1024 },
      { id: 'studio_linen_kurta', name: 'Azure Linen Kurta (3D CAD)', url: '/garment_linen_kurta.png', role: 'garment', category: 'tops', photo_type: 'model', transparent: false, width: 1024, height: 1024 },
      { id: 'studio_dress', name: 'Crimson Silk Dress (3D CAD)', url: '/garment_dress.jpg', role: 'garment', category: 'one-pieces', photo_type: 'model', transparent: false, width: 1024, height: 1024 },
      { id: 'studio_skirt', name: 'Midnight Pleated Skirt (3D CAD)', url: '/garment_skirt.jpg', role: 'garment', category: 'bottoms', photo_type: 'model', transparent: false, width: 1024, height: 1024 }
    ];
  }
  const persons = [
    { id: 'repo_person_1', name: 'Studio Editorial (Woman)', url: '/trend_1.png', role: 'person', width: 1024, height: 1024 },
    { id: 'repo_person_2', name: 'Studio Linen (Man)', url: '/trend_2.png', role: 'person', width: 1024, height: 1024 },
    { id: 'repo_person_3', name: 'Runway Couture Model', url: '/futuristic_dress_ai_1778556219358.png', role: 'person', width: 1024, height: 1024 },
    { id: 'repo_person_4', name: 'Streetwear Lookbook', url: '/neon_streetwear_jacket_1778556337428.png', role: 'person', width: 1024, height: 1024 }
  ];
  return [...persons, ...starterGarmentCache];
}

function readFileScaledDataUrl(file, maxDim = 960) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve({ dataUrl: reader.result, width: 0, height: 0 });
      img.onload = () => {
        let w = img.naturalWidth || 768, h = img.naturalHeight || 1024;
        if (Math.max(w, h) > maxDim) {
          const s = maxDim / Math.max(w, h);
          w = Math.round(w * s); h = Math.round(h * s);
        }
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        const isPng = file.type === 'image/png' || /\.png$/i.test(file.name);
        resolve({
          dataUrl: c.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.9),
          width: w,
          height: h
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function stopAdvCamera() {
  if (advCamStream) {
    advCamStream.getTracks().forEach(t => t.stop());
    advCamStream = null;
  }
  document.getElementById('adv-video').style.display = 'none';
  document.getElementById('btn-adv-cam-capture').style.display = 'none';
  document.getElementById('btn-adv-cam-stop').style.display = 'none';
  document.getElementById('btn-adv-cam-start').style.display = 'inline-flex';
}

function selectVtonPerson(item) {
  vtonPerson = item;
  const img = document.getElementById('vton-person-preview');
  const empty = document.getElementById('vton-person-empty');
  if (item) {
    img.src = item.url; img.style.display = 'block'; empty.style.display = 'none';
    document.getElementById('vton-person-meta').textContent = `${item.name} · ${item.width || '?'}×${item.height || '?'} px`;
  } else {
    img.style.display = 'none'; empty.style.display = 'inline';
  }
  renderVtonThumbs();
}

function selectVtonGarment(item) {
  vtonGarment = item;
  const img = document.getElementById('vton-garment-preview');
  const empty = document.getElementById('vton-garment-empty');
  if (item) {
    img.src = item.url; img.style.display = 'block'; empty.style.display = 'none';
    document.getElementById('vton-garment-meta').textContent = `${item.name} · ${item.width || '?'}×${item.height || '?'} px`;
    if (item.category) {
      const catEl = document.getElementById('vton-category');
      if (catEl) catEl.value = item.category;
    }
    if (item.photo_type) {
      const ptEl = document.getElementById('vton-photo-type');
      if (ptEl) ptEl.value = item.photo_type;
    }
  } else {
    img.style.display = 'none'; empty.style.display = 'inline';
  }
  renderVtonThumbs();
}

function renderVtonThumbs() {
  if (!vtonData) return;
  const localStore = getLocalVtonStore();
  const hiddenSet = new Set(localStore.hiddenIds || []);
  const all = [...(vtonData.examples || []), ...(vtonData.uploads || [])].filter(i => !hiddenSet.has(i.id));
  const persons = all.filter(i => i.role === 'person' || !i.role);
  const garments = all.filter(i => i.role === 'garment' || !i.role);

  const hasHidden = hiddenSet.size > 0 || (vtonData.hidden_count || 0) > 0;
  ['btn-vton-restore-persons', 'btn-vton-restore-garments'].forEach(bid => {
    const rb = document.getElementById(bid);
    if (rb) rb.style.display = hasHidden ? 'inline-block' : 'none';
  });

  const mkStrip = (elId, items, activeItem, onPick, extraCls = '', allowRemove = true) => {
    const box = document.getElementById(elId);
    if (!box) return;
    if (!items.length) {
      box.innerHTML = '<span style="font-size:11.5px;color:#64748b;">No photos left. Upload a photo or click Restore removed.</span>';
      return;
    }
    box.innerHTML = items.map(it => `
      <div class="vton-thumb ${extraCls} ${activeItem && activeItem.id === it.id ? 'selected' : ''}" data-vid="${it.id}" title="${it.name}">
        <img src="${it.url}" alt="${it.name}" />
        <span>${it.name}</span>
        ${allowRemove ? `<button type="button" class="vton-thumb-del" data-del-id="${it.id}" title="Remove photo" aria-label="Remove ${it.name}">×</button>` : ''}
      </div>
    `).join('');
    box.querySelectorAll('.vton-thumb').forEach(el => {
      el.onclick = () => {
        const found = items.find(x => x.id === el.dataset.vid);
        if (found) onPick(found);
      };
    });
    box.querySelectorAll('.vton-thumb-del').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const found = items.find(x => x.id === btn.dataset.delId);
        if (found) removeVtonPhoto(found);
      };
    });
  };

  mkStrip('vton-person-thumbs', persons, vtonPerson, selectVtonPerson);
  mkStrip('vton-garment-thumbs', garments, vtonGarment, selectVtonGarment, 'garment-thumb');
  mkStrip('adv-thumbs', persons, vtonPerson, (it) => {
    selectVtonPerson(it);
    runColorAdvice({ image_id: it.id, previewUrl: it.url, item: it });
  }, '', false);

  const bSel = document.getElementById('vton-bottom-garment');
  if (bSel) {
    const cur = bSel.value;
    bSel.innerHTML = '<option value="">Same as Garment Image</option>' + garments.map(g => `<option value="${g.id}">${g.name}</option>`).join('');
    if (cur) bSel.value = cur;
  }

  const outBox = document.getElementById('vton-outputs-strip');
  if (outBox) {
    const outs = (vtonData.outputs || []).filter(o => !hiddenSet.has(o.id || o.url));
    outBox.innerHTML = outs.length
      ? outs.map(o => `<div class="vton-thumb" data-url="${o.url}" data-name="${o.name}" data-oid="${o.id || o.url}" title="${o.name}"><img src="${o.url}" alt="${o.name}" /><span>${o.name}</span><button type="button" class="vton-thumb-del" data-del-out="${o.id || o.url}" title="Remove photo">×</button></div>`).join('')
      : '<span style="font-size:11.5px;color:#64748b;">No try-on outputs generated yet.</span>';
    outBox.querySelectorAll('.vton-thumb').forEach(el => {
      el.onclick = () => showVtonResult(el.dataset.url, el.dataset.name);
    });
    outBox.querySelectorAll('.vton-thumb-del').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const oid = btn.dataset.delOut;
        const found = outs.find(x => (x.id || x.url) === oid);
        if (found) removeVtonPhoto({ ...found, id: found.id || found.url, role: 'output' });
      };
    });
  }
}

async function removeVtonPhoto(item) {
  const id = item?.id || item?.url;
  if (!id) return;
  const store = getLocalVtonStore();
  store.uploads = (store.uploads || []).filter(x => x.id !== id);
  store.outputs = (store.outputs || []).filter(x => (x.id || x.url) !== id);
  if (!id.startsWith('local_') && !store.hiddenIds.includes(id)) {
    store.hiddenIds.push(id);
  }
  saveLocalVtonStore(store);

  if (vtonData) {
    vtonData.examples = (vtonData.examples || []).filter(x => x.id !== id);
    vtonData.uploads = (vtonData.uploads || []).filter(x => x.id !== id);
    vtonData.outputs = (vtonData.outputs || []).filter(x => (x.id || x.url) !== id);
    if (!id.startsWith('local_')) {
      vtonData.hidden_count = (vtonData.hidden_count || 0) + 1;
    }
  }

  if (vtonBackendOnline && vtonStatus?.ready_for_inference && !id.startsWith('local_')) {
    try {
      await apiFetch('/api/delete-image', {
        method: 'POST',
        body: JSON.stringify({ id })
      });
    } catch {}
  }

  const allRem = [...(vtonData?.examples || []), ...(vtonData?.uploads || [])];
  if (vtonPerson && vtonPerson.id === id) {
    selectVtonPerson(allRem.find(i => i.role === 'person' || !i.role) || null);
  }
  if (vtonGarment && vtonGarment.id === id) {
    selectVtonGarment(allRem.find(i => i.role === 'garment' || !i.role) || null);
  }
  renderVtonThumbs();
  showToast(`Removed "${item.name || 'photo'}"`);
}

async function restoreHiddenVtonPhotos() {
  const store = getLocalVtonStore();
  store.hiddenIds = [];
  saveLocalVtonStore(store);
  if (vtonBackendOnline && vtonStatus?.ready_for_inference) {
    try {
      await apiFetch('/api/restore-photos', { method: 'POST', body: '{}' });
    } catch {}
  }
  await initVtonModules();
  showToast('Restored removed starter photos');
}

document.getElementById('btn-vton-restore-persons')?.addEventListener('click', restoreHiddenVtonPhotos);
document.getElementById('btn-vton-restore-garments')?.addEventListener('click', restoreHiddenVtonPhotos);

function showVtonResult(url, name) {
  const img = document.getElementById('vton-result-preview');
  const ph = document.getElementById('vton-result-placeholder');
  img.src = url.startsWith('data:') ? url : (url + (url.includes('?') ? '&' : '?') + 't=' + Date.now());
  img.style.display = 'block';
  ph.style.display = 'none';
  document.getElementById('vton-result-actions').innerHTML = `<a class="hdr-btn primary" href="${url}" download="${name || 'tryon_result.png'}" style="text-decoration:none;"><svg class="svg-ico" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>Download ${name || 'Result'}</a>`;
}

function loadStandaloneVtonData() {
  const store = getLocalVtonStore();
  const hiddenSet = new Set(store.hiddenIds || []);
  vtonData = {
    examples: getStandaloneSeedItems().filter(i => !hiddenSet.has(i.id)),
    uploads: (store.uploads || []).filter(i => !hiddenSet.has(i.id)),
    outputs: (store.outputs || []).filter(o => !hiddenSet.has(o.id || o.url)),
    hidden_count: hiddenSet.size
  };
  if (!vtonPerson) {
    const p = vtonData.uploads.find(i => i.role === 'person') || vtonData.examples.find(i => i.role === 'person');
    if (p) selectVtonPerson(p);
  }
  if (!vtonGarment) {
    const g = vtonData.uploads.find(i => i.role === 'garment') || vtonData.examples.find(i => i.role === 'garment');
    if (g) selectVtonGarment(g);
  }
  renderVtonThumbs();
}

async function initVtonModules() {
  const banner = document.getElementById('vton-backend-banner');
  getQuickPoseLandmarker().catch(() => {});
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1400);
    const sRes = await apiFetch('/api/status?t=' + Date.now(), { signal: ctrl.signal });
    clearTimeout(timer);
    if (!sRes.ok) throw new Error('Backend unavailable');
    vtonStatus = await sRes.json();
    vtonBackendOnline = true;
    if (vtonStatus.ready_for_inference) {
      const dRes = await apiFetch('/api/data?t=' + Date.now());
      if (dRes.ok) vtonData = await dRes.json();
      else loadStandaloneVtonData();
    } else {
      loadStandaloneVtonData();
    }
    if (!vtonPerson && vtonData) {
      const p = (vtonData.examples || []).find(i => i.role === 'person') || (vtonData.uploads || [])[0];
      if (p) selectVtonPerson(p);
    }
    if (!vtonGarment && vtonData) {
      const g = (vtonData.examples || []).find(i => i.role === 'garment') || (vtonData.uploads || [])[0];
      if (g) selectVtonGarment(g);
    }
    renderVtonThumbs();
    banner.className = 'vton-notice ok';
    banner.innerHTML = vtonStatus.ready_for_inference
      ? `<strong>Virtual Try-On Backend Ready:</strong> <code>TryOnPipeline</code> active on <code>${vtonStatus.device}</code> · Use Fast AI, Instant HD Pose-Warp (&lt;5s), or your custom 3D Studio garments.`
      : `<strong>PHP + SQL Backend Connected:</strong> Uploads, designs &amp; orders sync to SQL (${vtonStatus.db_driver || vtonStatus.store_mode || 'sql'}). Instant Pose-Warp compositor ready.`;
  } catch {
    vtonBackendOnline = false;
    loadStandaloneVtonData();
    banner.className = 'vton-notice ok';
    banner.innerHTML = `<strong>Standalone Try-On Studio Ready:</strong> Repo portraits, local photo uploads, 3D garment sync &amp; client-side Pose-Warp compositing are active offline. (Connect <code>127.0.0.1:8765</code> anytime for neural diffusion.)`;
  }
}

function saveLocalVtonItem(kind, name, dataUrl, width = 768, height = 960, extra = {}) {
  const store = getLocalVtonStore();
  const item = {
    id: `local_${kind}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name,
    url: dataUrl,
    role: kind,
    width,
    height,
    local: true,
    ...extra
  };
  store.uploads.unshift(item);
  saveLocalVtonStore(store);
  loadStandaloneVtonData();
  return item;
}

async function sendCurrent3DDesignToTryOn() {
  const btn = document.getElementById('btn-studio-tryon');
  const prevHtml = btn.innerHTML;
  btn.disabled = true; btn.textContent = 'Sending 3D Design...';
  try {
    const category = ['Jeans', 'Trousers', 'Skirt'].includes(state.garment)
      ? 'bottoms'
      : (state.garment === 'Dress' ? 'one-pieces' : 'tops');
    const fullLength = ['Dress', 'Jeans', 'Trousers', 'Skirt'].includes(state.garment);
    const camPos = fullLength ? new THREE.Vector3(0, 0.98, 2.65) : new THREE.Vector3(0, 1.21, 2.05);
    const filename = `3d_${state.title.replace(/[^a-z0-9]+/gi, '_')}_${state.garment.replace(/\s+/g, '_')}.png`;

    if (vtonBackendOnline && vtonStatus?.ready_for_inference) {
      const pngData = captureViewPNG(camPos, '#ffffff');
      const res = await apiFetch('/api/upload', {
        method: 'POST',
        body: JSON.stringify({ filename, data_url: pngData, kind: 'garment' })
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'Upload failed');
      await initVtonModules();
      selectVtonGarment(json.item);
      const ptEl = document.getElementById('vton-photo-type');
      if (ptEl) ptEl.value = 'flat-lay';
    } else {
      // Transparent alpha 3D render capture for clean lighting-matched compositing onto any user portrait
      const pngData = captureViewPNG(camPos, null);
      const item = saveLocalVtonItem('garment', `${state.title} (3D)`, pngData, renderer.domElement.width || 720, renderer.domElement.height || 900, {
        category,
        transparent: true,
        is3D: true
      });
      selectVtonGarment(item);
    }
    const catEl = document.getElementById('vton-category');
    if (catEl) catEl.value = category;
    showScreen('tryon');
    showToast(`Sent "${state.title}" to Try-On Studio`);
  } catch (err) {
    // Fallback to local capture if backend upload errored mid-flight
    const fullLength = ['Dress', 'Jeans', 'Trousers', 'Skirt'].includes(state.garment);
    const camPos = fullLength ? new THREE.Vector3(0, 0.98, 2.65) : new THREE.Vector3(0, 1.21, 2.05);
    const pngData = captureViewPNG(camPos, null);
    const category = ['Jeans', 'Trousers', 'Skirt'].includes(state.garment)
      ? 'bottoms'
      : (state.garment === 'Dress' ? 'one-pieces' : 'tops');
    const item = saveLocalVtonItem('garment', `${state.title} (3D)`, pngData, renderer.domElement.width || 720, renderer.domElement.height || 900, {
      category,
      transparent: true
    });
    selectVtonGarment(item);
    showScreen('tryon');
    showToast(`Loaded "${state.title}" in Standalone Try-On (${err.message})`);
  } finally {
    btn.disabled = false; btn.innerHTML = prevHtml;
  }
}

document.getElementById('btn-studio-tryon').onclick = sendCurrent3DDesignToTryOn;
document.getElementById('btn-vton-use-3d').onclick = sendCurrent3DDesignToTryOn;

async function uploadVtonFile(file, kind) {
  try {
    const { dataUrl, width, height } = await readFileScaledDataUrl(file, 960);
    if (vtonBackendOnline && vtonStatus?.ready_for_inference) {
      const res = await apiFetch('/api/upload', {
        method: 'POST',
        body: JSON.stringify({ filename: file.name, data_url: dataUrl, kind })
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      await initVtonModules();
      if (kind === 'person') selectVtonPerson(json.item);
      else selectVtonGarment(json.item);
      showToast(`Uploaded ${file.name}`);
      return;
    }
    const item = saveLocalVtonItem(kind, file.name, dataUrl, width, height);
    if (kind === 'person') selectVtonPerson(item);
    else selectVtonGarment(item);
    showToast(`Added ${file.name} to Try-On Studio`);
  } catch (err) {
    showToast('Upload failed: ' + err.message);
  }
}

document.getElementById('vton-upload-person').addEventListener('change', e => {
  if (e.target.files[0]) uploadVtonFile(e.target.files[0], 'person');
});
document.getElementById('vton-upload-garment').addEventListener('change', e => {
  if (e.target.files[0]) uploadVtonFile(e.target.files[0], 'garment');
});
document.getElementById('vton-steps').addEventListener('input', e => {
  document.getElementById('vton-lbl-steps').textContent = e.target.value;
});

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image for try-on'));
    img.src = src;
  });
}

let quickPosePromise = null;
let quickPoseDetector = null;
async function getQuickPoseLandmarker() {
  if (quickPoseDetector) return quickPoseDetector;
  if (!quickPosePromise) {
    quickPosePromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
      quickPoseDetector = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: '/mediapipe/models/pose_landmarker_lite.task', delegate: 'CPU' },
        runningMode: 'IMAGE',
        numPoses: 1,
        minPoseDetectionConfidence: 0.3,
        minPosePresenceConfidence: 0.3
      });
      return quickPoseDetector;
    })();
  }
  try { return await quickPosePromise; } catch (e) { quickPosePromise = null; throw e; }
}

async function detectPortraitZones(personImg) {
  const pW = personImg.naturalWidth || personImg.width || 768;
  const pH = personImg.naturalHeight || personImg.height || 1024;
  const imgAspect = pW / Math.max(1, pH);

  // 1. Primary: MediaPipe PoseLandmarker (handles webcam lower-half framing, angled shoulders, dark walls/curtains)
  try {
    const pl = await getQuickPoseLandmarker();
    const wMax = 512;
    const wScale = Math.min(1, wMax / Math.max(pW, pH));
    const wc = document.createElement('canvas');
    wc.width = Math.max(128, Math.round(pW * wScale));
    wc.height = Math.max(128, Math.round(pH * wScale));
    wc.getContext('2d').drawImage(personImg, 0, 0, wc.width, wc.height);
    const res = pl.detect(wc);
    const lms = res?.landmarks?.[0];
    if (lms && lms.length >= 25 && (lms[11].visibility ?? 1) > 0.25 && (lms[12].visibility ?? 1) > 0.25) {
      const flipped = lms[12].x < lms[11].x;
      const shL = flipped ? lms[12] : lms[11];
      const shR = flipped ? lms[11] : lms[12];
      const hipL = flipped ? lms[24] : lms[23];
      const hipR = flipped ? lms[23] : lms[24];
      const earL = flipped ? lms[8] : lms[7];
      const earR = flipped ? lms[7] : lms[8];
      const mouthL = flipped ? lms[10] : lms[9];
      const mouthR = flipped ? lms[9] : lms[10];
      const nose = lms[0];

      const dxS = shR.x - shL.x;
      const dyS = shR.y - shL.y;
      const boneSpan = Math.max(0.10, Math.hypot(dxS, dyS));
      const tiltRad = Math.max(-0.35, Math.min(0.35, Math.atan2(dyS, Math.max(0.04, dxS))));
      const earSpan = Math.hypot(earR.x - earL.x, earR.y - earL.y);
      const faceW = Math.max(0.08, Math.min(0.38, Math.max(earSpan * 0.95, boneSpan * 0.42)));
      const faceH = Math.max(0.09, Math.min(0.45, faceW * 1.28 * imgAspect));
      const mouthY = (mouthL.y + mouthR.y) * 0.5;
      const chinY = Math.max(nose.y + 0.03, Math.min(0.88, mouthY + faceH * 0.28));

      const shMidX = (shL.x + shR.x) * 0.5;
      const shMidY = (shL.y + shR.y) * 0.5;
      const neckDrop = Math.max(0.02, faceH * 0.20);
      const shoulderY = Math.max(0.14, Math.min(0.92, Math.max(shMidY, chinY + neckDrop)));
      const torsoW = Math.max(0.24, Math.min(0.86, Math.max(boneSpan * 1.48, faceW * 2.75)));

      const hipsOk = hipL.y < 0.97 && hipR.y < 0.97 && (((hipL.y + hipR.y) * 0.5) - shoulderY) > boneSpan * 0.7;
      const waistY = hipsOk
        ? Math.max(shoulderY + 0.14, ((hipL.y + hipR.y) * 0.5 + shoulderY) * 0.52)
        : Math.max(shoulderY + 0.18, shoulderY + torsoW * 0.85 * imgAspect);
      const hemY = hipsOk
        ? ((hipL.y + hipR.y) * 0.5 + torsoW * 0.16 * imgAspect)
        : (shoulderY + torsoW * 1.25 * imgAspect);

      return {
        centerX: Math.max(0.14, Math.min(0.86, shMidX)),
        chinY,
        faceH,
        faceW,
        shoulderY,
        waistY,
        hemY,
        torsoW,
        tiltRad
      };
    }
  } catch { /* fall back to FaceDetector / skin cluster below */ }

  // 2. Fallback: Native FaceDetector or full-frame YCbCr skin cluster (scans y=4%..88%)
  const aw = 160, ah = 160;
  const ac = document.createElement('canvas');
  ac.width = aw; ac.height = ah;
  const actx = ac.getContext('2d');
  actx.drawImage(personImg, 0, 0, aw, ah);
  const data = actx.getImageData(0, 0, aw, ah).data;
  const cornerIdx = [0, (aw - 1) * 4, (aw * 4) * 4, (aw * 4 + aw - 1) * 4];
  let br = 0, bg = 0, bb = 0;
  cornerIdx.forEach(i => { br += data[i]; bg += data[i + 1]; bb += data[i + 2]; });
  br /= 4; bg /= 4; bb /= 4;

  let faceBox = null;
  if (typeof window !== 'undefined' && 'FaceDetector' in window) {
    try {
      const detector = new window.FaceDetector({ fastMode: false, maxDetectedFaces: 2 });
      const faces = await detector.detect(personImg);
      if (faces && faces.length > 0) {
        const best = faces.reduce((a, b) =>
          (b.boundingBox.width * b.boundingBox.height) > (a.boundingBox.width * a.boundingBox.height) ? b : a
        );
        const r = best.boundingBox;
        faceBox = {
          cx: (r.x + r.width / 2) / pW,
          chinY: (r.y + r.height) / pH,
          faceW: r.width / pW,
          faceH: r.height / pH
        };
      }
    } catch {}
  }

  if (!faceBox) {
    const gridN = 16;
    const cellW = aw / gridN, cellH = ah / gridN;
    const skinMask = new Uint8Array(aw * ah);
    const cellCounts = new Int32Array(gridN * gridN);
    for (let y = Math.floor(ah * 0.04); y < Math.floor(ah * 0.88); y++) {
      for (let x = Math.floor(aw * 0.08); x < Math.floor(aw * 0.92); x++) {
        const idx = (y * aw + x) * 4;
        const r = data[idx], g = data[idx + 1], b = data[idx + 2];
        const bgDiff = Math.abs(r - br) + Math.abs(g - bg) + Math.abs(b - bb);
        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        if (r > 55 && g > 35 && b > 20 && r > g && r > b && (r - Math.min(g, b)) > 12 &&
            cb >= 75 && cb <= 132 && cr >= 132 && cr <= 178 && bgDiff > 28) {
          skinMask[y * aw + x] = 1;
          cellCounts[Math.min(gridN - 1, Math.floor(y / cellH)) * gridN + Math.min(gridN - 1, Math.floor(x / cellW))]++;
        }
      }
    }
    let bestScore = 0, bestGx = 8, bestGy = 4;
    for (let gy = 1; gy < gridN - 2; gy++) {
      for (let gx = 1; gx < gridN - 2; gx++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += cellCounts[(gy + dy) * gridN + (gx + dx)];
        if (sum > bestScore) { bestScore = sum; bestGx = gx; bestGy = gy; }
      }
    }
    if (bestScore > 25) {
      const px = ((bestGx + 0.5) / gridN) * aw, py = ((bestGy + 0.5) / gridN) * ah;
      const x0 = Math.max(0, Math.floor(px - aw * 0.18)), x1 = Math.min(aw - 1, Math.ceil(px + aw * 0.18));
      const y0 = Math.max(0, Math.floor(py - ah * 0.20)), y1 = Math.min(ah - 1, Math.ceil(py + ah * 0.22));
      let sx = 0, cnt = 0, minX = aw, maxX = 0, minY = ah, maxY = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (skinMask[y * aw + x]) {
        sx += x; cnt++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      if (cnt > 18) {
        faceBox = {
          cx: (sx / cnt) / aw,
          chinY: maxY / ah,
          faceW: Math.max(0.09, (maxX - minX) / aw),
          faceH: Math.max(0.11, (maxY - minY) / ah)
        };
      }
    }
  }

  if (!faceBox) faceBox = { cx: 0.5, chinY: 0.24, faceW: 0.16, faceH: 0.16 };
  const centerX = Math.max(0.16, Math.min(0.84, faceBox.cx));
  const chinY = Math.max(0.12, Math.min(0.86, faceBox.chinY));
  const faceH = Math.max(0.08, Math.min(0.45, faceBox.faceH));
  const faceW = Math.max(0.08, Math.min(0.42, faceBox.faceW));
  const shoulderY = Math.max(0.16, Math.min(0.91, chinY + Math.max(0.02, faceH * 0.20)));
  const torsoW = Math.max(0.24, Math.min(0.86, faceW * 2.75));
  return {
    centerX,
    chinY,
    faceH,
    faceW,
    shoulderY,
    waistY: shoulderY + Math.max(0.20, torsoW * 0.85 * imgAspect),
    hemY: shoulderY + Math.max(0.30, torsoW * 1.25 * imgAspect),
    torsoW,
    tiltRad: 0
  };
}

function extractGarmentCutout(garmentImg, alreadyTransparent = false) {
  const maxS = 640;
  const scale = Math.min(1, maxS / Math.max(garmentImg.naturalWidth || 512, garmentImg.naturalHeight || 512));
  const w = Math.max(64, Math.round((garmentImg.naturalWidth || 512) * scale));
  const h = Math.max(64, Math.round((garmentImg.naturalHeight || 512) * scale));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(garmentImg, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  if (!alreadyTransparent) {
    // Sample border corners to detect studio light/solid background and flood-fill from perimeter
    // so interior white collars, cuffs, or light fabrics are preserved intact.
    const corners = [
      0, (w - 1) * 4, ((h - 1) * w) * 4, ((h - 1) * w + (w - 1)) * 4
    ];
    let br = 0, bg = 0, bb = 0, ba = 0;
    corners.forEach(i => { br += d[i]; bg += d[i + 1]; bb += d[i + 2]; ba += d[i + 3]; });
    br /= 4; bg /= 4; bb /= 4; ba /= 4;
    const cornerLuma = 0.299 * br + 0.587 * bg + 0.114 * bb;
    if (ba > 240 && cornerLuma > 205) {
      const total = w * h;
      const visited = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0, tail = 0;

      const pushIfBg = (x, y) => {
        if (x < 0 || x >= w || y < 0 || y >= h) return;
        const p = y * w + x;
        if (visited[p]) return;
        const idx = p * 4;
        const dist = Math.hypot(d[idx] - br, d[idx + 1] - bg, d[idx + 2] - bb);
        if (dist < 38) {
          visited[p] = 1;
          queue[tail++] = p;
        }
      };

      for (let x = 0; x < w; x++) { pushIfBg(x, 0); pushIfBg(x, h - 1); }
      for (let y = 1; y < h - 1; y++) { pushIfBg(0, y); pushIfBg(w - 1, y); }

      while (head < tail) {
        const p = queue[head++];
        const x = p % w, y = (p / w) | 0;
        d[p * 4 + 3] = 0;
        pushIfBg(x + 1, y);
        pushIfBg(x - 1, y);
        pushIfBg(x, y + 1);
        pushIfBg(x, y - 1);
      }

      // Soft 1px feather along garment boundary adjacent to cleared background
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const p = y * w + x;
          if (visited[p]) continue;
          if (visited[p - 1] || visited[p + 1] || visited[p - w] || visited[p + w]) {
            const idx = p * 4;
            const dist = Math.hypot(d[idx] - br, d[idx + 1] - bg, d[idx + 2] - bb);
            if (dist < 56) d[idx + 3] = Math.round(((dist - 24) / 32) * d[idx + 3]);
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }
  }

  // Compute tight non-transparent bounding box
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 18) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return c;
  const cw = maxX - minX + 1, ch = maxY - minY + 1;
  const cropped = document.createElement('canvas');
  cropped.width = cw; cropped.height = ch;
  cropped.getContext('2d').drawImage(c, minX, minY, cw, ch, 0, 0, cw, ch);
  return cropped;
}

function saveLocalVtonOutput(name, dataUrl) {
  const store = getLocalVtonStore();
  store.outputs.unshift({ id: 'out_' + Date.now(), name, url: dataUrl });
  saveLocalVtonStore(store);
  loadStandaloneVtonData();
}

async function runStandalonePreprocess(personItem, category) {
  const personImg = await loadImageElement(personItem.url);
  const zones = await detectPortraitZones(personImg);
  const W = 576, H = 864;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, W, H);

  const scale = Math.min(W / (personImg.naturalWidth || W), H / (personImg.naturalHeight || H));
  const dw = (personImg.naturalWidth || W) * scale;
  const dh = (personImg.naturalHeight || H) * scale;
  const dx = (W - dw) / 2, dy = (H - dh) / 2;
  ctx.drawImage(personImg, dx, dy, dw, dh);

  const cx = dx + zones.centerX * dw;
  const sy = dy + zones.shoulderY * dh;
  const wy = dy + zones.waistY * dh;
  const hy = dy + zones.hemY * dh;
  const tw = zones.torsoW * dw;

  // Draw Pose & Garment Fit Mask Overlay
  let maskTop = sy, maskBottom = wy + (hy - wy) * 0.45;
  if (category === 'bottoms') { maskTop = wy; maskBottom = dy + dh * 0.92; }
  else if (category === 'one-pieces' || category === 'full-outfit') { maskTop = sy; maskBottom = dy + dh * 0.90; }

  ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.fillRect(cx - tw * 0.56, maskTop, tw * 1.12, maskBottom - maskTop);
  ctx.strokeRect(cx - tw * 0.56, maskTop, tw * 1.12, maskBottom - maskTop);

  // Shoulder & Center axis guides
  ctx.strokeStyle = '#34d399';
  ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.moveTo(cx - tw * 0.65, sy); ctx.lineTo(cx + tw * 0.65, sy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, dy + 24); ctx.lineTo(cx, dy + dh - 24); ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(9, 11, 15, 0.85)';
  ctx.fillRect(16, 16, 260, 48);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = 'bold 13px monospace';
  ctx.fillText(`POSE MASK · ${category.toUpperCase()}`, 26, 36);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '11px monospace';
  ctx.fillText(`576×864 · SHOULDER ${(zones.shoulderY * 100).toFixed(0)}%`, 26, 54);

  const url = c.toDataURL('image/png');
  const name = `pose_mask_${category}.png`;
  saveLocalVtonOutput(name, url);
  return { url, name, zones };
}

async function runStandaloneTryOn({ personItem, garmentItem, bottomItem, category, mode, onProgress }) {
  onProgress(16, 'Analyzing portrait pose & shoulder anchors...');
  const [personImg, garmentImg] = await Promise.all([
    loadImageElement(personItem.url),
    loadImageElement(garmentItem.url)
  ]);
  const zones = await detectPortraitZones(personImg);

  onProgress(48, 'Extracting garment silhouette & weave shading...');
  await new Promise(r => setTimeout(r, 120));
  const garmentCutout = extractGarmentCutout(garmentImg, Boolean(garmentItem.transparent));
  let bottomCutout = null;
  if (category === 'full-outfit' && bottomItem) {
    const bImg = await loadImageElement(bottomItem.url);
    bottomCutout = extractGarmentCutout(bImg, Boolean(bottomItem.transparent));
  }

  onProgress(82, `Compositing ${mode} pose-warp try-on...`);
  await new Promise(r => setTimeout(r, 120));

  const pW = personImg.naturalWidth || 768, pH = personImg.naturalHeight || 1024;
  const imgAspect = pW / Math.max(1, pH);
  const outW = imgAspect >= 1.1 ? 960 : 768;
  const outH = Math.max(540, Math.min(1080, Math.round(outW / Math.max(0.55, Math.min(1.85, imgAspect)))));
  const canvas = document.createElement('canvas');
  canvas.width = outW; canvas.height = outH;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0f131a';
  ctx.fillRect(0, 0, outW, outH);

  // Fit person portrait cleanly while preserving natural aspect
  const pScale = Math.min(outW / pW, outH / pH);
  const dw = pW * pScale, dh = pH * pScale;
  const dx = (outW - dw) / 2, dy = (outH - dh) / 2;
  ctx.drawImage(personImg, dx, dy, dw, dh);

  const cx = dx + zones.centerX * dw;
  const shoulderY = dy + zones.shoulderY * dh;
  const waistY = dy + zones.waistY * dh;
  const chinPixelY = dy + zones.chinY * dh;
  const torsoW = zones.torsoW * dw;
  const isCloseUp = zones.chinY > 0.45 || (zones.faceH || 0.14) >= 0.19;

  const drawGarmentLayer = (cutout, targetTop, targetHeight, widthBoost = 1.12) => {
    const aspect = cutout.width / Math.max(1, cutout.height);
    let gw = torsoW * widthBoost;
    let gh = gw / Math.max(0.25, aspect);
    if (!isCloseUp && gh > targetHeight * 1.18) {
      gh = targetHeight * 1.18;
      gw = gh * aspect;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(dx, dy, dw, dh);
    ctx.clip();

    // Align shoulder top slightly tilted with user's collar slope, centered on cx
    ctx.translate(cx, targetTop);
    ctx.rotate(zones.tiltRad || 0);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.globalAlpha = 0.96;
    ctx.drawImage(cutout, -gw / 2, -gh * 0.03, gw, gh);
    ctx.restore();

    // Protect head & chin cleanly above the collar boundary
    const protectBottom = Math.min(dy + dh, chinPixelY + Math.max(4, (zones.faceH || 0.14) * dh * 0.05));
    if (protectBottom > dy) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(dx, dy, dw, protectBottom - dy);
      ctx.clip();
      ctx.drawImage(personImg, dx, dy, dw, dh);
      ctx.restore();
    }
  };

  if (category === 'bottoms') {
    drawGarmentLayer(garmentCutout, waistY - dh * 0.03, dh * 0.46, 0.98);
  } else if (category === 'one-pieces') {
    drawGarmentLayer(garmentCutout, shoulderY - dh * 0.02, dh * 0.66, 1.24);
  } else if (category === 'full-outfit') {
    if (bottomCutout) {
      drawGarmentLayer(bottomCutout, waistY - dh * 0.02, dh * 0.46, 0.96);
    }
    drawGarmentLayer(garmentCutout, shoulderY - dh * 0.02, dh * 0.36, 1.20);
  } else {
    drawGarmentLayer(garmentCutout, shoulderY - dh * 0.02, dh * 0.36, 1.20);
  }

  onProgress(100, 'Done · Standalone Pose-Warp Ready');
  const outUrl = canvas.toDataURL('image/png');
  const outName = `tryon_${garmentItem.name.replace(/[^a-z0-9]+/gi, '_')}.png`;
  saveLocalVtonOutput(outName, outUrl);
  return { url: outUrl, name: outName };
}

document.getElementById('btn-vton-preprocess').onclick = async () => {
  if (!vtonPerson || !vtonGarment) return showToast('Select both Person and Garment photos');
  const btn = document.getElementById('btn-vton-preprocess');
  const status = document.getElementById('vton-status');
  const cat = document.getElementById('vton-category').value;
  btn.disabled = true;
  status.innerHTML = '<div class="vton-notice">Running 864×576 preprocessing &amp; pose mask...</div>';
  try {
    if (vtonBackendOnline && vtonStatus?.ready_for_inference) {
      const res = await apiFetch('/api/preprocess', {
        method: 'POST',
        body: JSON.stringify({ person_id: vtonPerson.id, garment_id: vtonGarment.id, category: cat })
      });
      const json = await res.json();
      if (!json.ok) {
        status.innerHTML = `<div class="vton-notice err"><strong>Error:</strong> ${json.error}</div>`;
      } else {
        status.innerHTML = `<div class="vton-notice ok"><strong>Preprocessed to 864×576!</strong> Padding: <code>${json.padding_mem.join(', ')}</code></div>`;
        showVtonResult(json.person_pose || json.person_preprocessed, 'preprocessed_pose.png');
        await initVtonModules();
      }
      return;
    }
    const out = await runStandalonePreprocess(vtonPerson, cat);
    status.innerHTML = `<div class="vton-notice ok"><strong>Pose &amp; Fit Zone Analyzed!</strong> Torso anchor ${(out.zones.shoulderY * 100).toFixed(0)}% · Width ${(out.zones.torsoW * 100).toFixed(0)}%</div>`;
    showVtonResult(out.url, out.name);
  } catch (err) {
    status.innerHTML = `<div class="vton-notice err"><strong>Error:</strong> ${err.message}</div>`;
  } finally { btn.disabled = false; }
};

document.getElementById('btn-vton-run').onclick = async () => {
  if (!vtonPerson || !vtonGarment) return showToast('Select both Person and Garment photos');
  const btn = document.getElementById('btn-vton-run');
  const status = document.getElementById('vton-status');
  const pWrap = document.getElementById('vton-progress-wrap');
  const pBar = document.getElementById('vton-progress-bar');
  const pTxt = document.getElementById('vton-progress-text');
  const mode = document.getElementById('vton-mode').value;
  const category = document.getElementById('vton-category').value;
  const bottomId = document.getElementById('vton-bottom-garment').value || null;
  btn.disabled = true;
  pWrap.style.display = 'block';
  pBar.style.width = '6%';
  pTxt.textContent = (vtonBackendOnline && vtonStatus?.ready_for_inference) ? 'Starting TryOnPipeline job...' : 'Initializing client-side Pose-Warp engine...';
  status.innerHTML = '<div class="vton-notice">Generating try-on result...</div>';

  const runClientFallback = async () => {
    const allG = [...(vtonData?.examples || []), ...(vtonData?.uploads || [])];
    const bottomItem = bottomId ? allG.find(x => x.id === bottomId) : null;
    const t0 = performance.now();
    const result = await runStandaloneTryOn({
      personItem: vtonPerson,
      garmentItem: vtonGarment,
      bottomItem,
      category,
      mode,
      onProgress: (pct, msg) => {
        pBar.style.width = pct + '%';
        pTxt.textContent = msg;
      }
    });
    const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
    status.innerHTML = `<div class="vton-notice ok"><strong>Generated in ${elapsed}s</strong> via <code>Client Pose-Warp Compositor</code></div>`;
    showVtonResult(result.url, result.name);
  };

  if (!vtonBackendOnline || !vtonStatus?.ready_for_inference) {
    try {
      await runClientFallback();
    } catch (err) {
      pWrap.style.display = 'none';
      status.innerHTML = `<div class="vton-notice err"><strong>Try-On Error:</strong> ${err.message}</div>`;
    } finally {
      btn.disabled = false;
    }
    return;
  }

  try {
    const res = await apiFetch('/api/tryon', {
      method: 'POST',
      body: JSON.stringify({
        person_id: vtonPerson.id,
        garment_id: vtonGarment.id,
        bottom_garment_id: bottomId,
        mode,
        category,
        garment_photo_type: document.getElementById('vton-photo-type').value,
        num_timesteps: Number(document.getElementById('vton-steps').value),
        guidance_scale: 1.5,
        num_samples: 1,
        seed: Number(document.getElementById('vton-seed').value),
        segmentation_free: true
      })
    });
    const startJson = await res.json();
    if (!startJson.ok) {
      pWrap.style.display = 'none';
      status.innerHTML = `<div class="vton-notice err"><strong>Try-On Unavailable:</strong> ${startJson.error}</div>`;
      btn.disabled = false;
      return;
    }
    const jobId = startJson.job_id;
    const poll = async () => {
      try {
        const jr = await apiFetch('/api/jobs/' + jobId + '?t=' + Date.now());
        const jdata = await jr.json();
        if (!jdata.ok) {
          status.innerHTML = `<div class="vton-notice err">${jdata.error}</div>`;
          btn.disabled = false; return;
        }
        const job = jdata.job;
        const pct = job.total_steps > 0 ? Math.max(8, Math.round((job.step / job.total_steps) * 100)) : 8;
        pBar.style.width = (job.status === 'done' ? 100 : pct) + '%';
        pTxt.textContent = `${job.stage} · ${job.elapsed_seconds}s`;
        if (job.status === 'done') {
          status.innerHTML = `<div class="vton-notice ok"><strong>Generated in ${job.elapsed_seconds}s</strong> on <code>${job.device}</code></div>`;
          if (job.images && job.images.length) showVtonResult(job.images[0].url, job.images[0].name);
          await initVtonModules();
          btn.disabled = false;
        } else if (job.status === 'error') {
          status.innerHTML = `<div class="vton-notice err">${job.error}</div>`;
          btn.disabled = false;
        } else {
          setTimeout(poll, 1400);
        }
      } catch (err) {
        status.innerHTML = `<div class="vton-notice err">${err.message}</div>`;
        btn.disabled = false;
      }
    };
    setTimeout(poll, 900);
  } catch {
    vtonBackendOnline = false;
    try {
      await runClientFallback();
    } catch (err) {
      pWrap.style.display = 'none';
      status.innerHTML = `<div class="vton-notice err"><strong>Try-On Error:</strong> ${err.message}</div>`;
    } finally {
      btn.disabled = false;
    }
  }
};

// Colour Advisor logic (Camera + Upload + Local Fallback + Direct Apply to 3D Studio)
document.getElementById('btn-adv-cam-start').onclick = async () => {
  const box = document.getElementById('adv-status');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    box.innerHTML = '<div class="vton-notice err">Camera access unavailable in this browser context. Use <strong>Upload Photo</strong> instead.</div>';
    return;
  }
  try {
    advCamStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    const vid = document.getElementById('adv-video');
    vid.srcObject = advCamStream;
    vid.style.display = 'block';
    document.getElementById('adv-preview').style.display = 'none';
    document.getElementById('adv-placeholder').style.display = 'none';
    document.getElementById('btn-adv-cam-start').style.display = 'none';
    document.getElementById('btn-adv-cam-capture').style.display = 'inline-flex';
    document.getElementById('btn-adv-cam-stop').style.display = 'inline-flex';
    box.innerHTML = '<div class="vton-notice ok">Camera active! Face good lighting and click <strong>Take Photo &amp; Analyze</strong>.</div>';
  } catch (err) {
    box.innerHTML = `<div class="vton-notice err">Camera permission denied or unavailable: ${err.message}</div>`;
  }
};

document.getElementById('btn-adv-cam-stop').onclick = stopAdvCamera;
document.getElementById('btn-adv-cam-capture').onclick = async () => {
  const vid = document.getElementById('adv-video');
  const canvas = document.getElementById('adv-canvas');
  if (!vid.videoWidth || !vid.videoHeight) return;
  canvas.width = vid.videoWidth; canvas.height = vid.videoHeight;
  canvas.getContext('2d').drawImage(vid, 0, 0);
  const dataUrl = canvas.toDataURL('image/png');
  stopAdvCamera();
  await runColorAdvice({ data_url: dataUrl, previewUrl: dataUrl });
};

document.getElementById('adv-upload-input').addEventListener('change', e => {
  const f = e.target.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => runColorAdvice({ data_url: reader.result, previewUrl: reader.result });
  reader.readAsDataURL(f);
});

document.getElementById('btn-adv-analyze-selected').onclick = () => {
  if (vtonPerson) runColorAdvice({ image_id: vtonPerson.id, previewUrl: vtonPerson.url, item: vtonPerson });
  else showToast('Select or upload a person photo first');
};

async function fallbackClientSkinAnalysis(srcUrl) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = srcUrl; });
  const c = document.createElement('canvas');
  c.width = 120; c.height = 120;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, 120, 120);
  const d = ctx.getImageData(36, 24, 48, 42).data;
  let rs = 0, gs = 0, bs = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { rs += d[i]; gs += d[i + 1]; bs += d[i + 2]; n++; }
  const r = Math.round(rs / n), g = Math.round(gs / n), b = Math.round(bs / n);
  const hex = '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  const warmScore = (r - b);
  const undertone = warmScore > 26 ? 'Warm' : (warmScore < 12 ? 'Cool' : 'Neutral');
  const luma = (0.299 * r + 0.587 * g + 0.114 * b);
  const depth = luma > 185 ? 'Light' : (luma > 125 ? 'Intermediate / Medium' : 'Rich / Deep');
  if (undertone === 'Warm') {
    return {
      face_detected: false, skin_hex: hex, season: 'Autumn / Spring (Warm)', depth, undertone, contrast: 'Medium', ita_degrees: 28,
      top_colors: [
        { name: 'Olive Green', hex: '#556B2F', reason: 'Earthy green complements warm golden undertones.' },
        { name: 'Terracotta Rust', hex: '#B84A39', reason: 'Rich warm shade enhances healthy skin glow.' },
        { name: 'Warm Ivory', hex: '#F5EFE0', reason: 'Softer and warmer than stark optical white.' },
        { name: 'Petrol Teal', hex: '#1F6F78', reason: 'Warm-leaning blue gives crisp contrast.' }
      ],
      bottom_colors: [
        { name: 'Warm Khaki', hex: '#C3A887', reason: 'Balanced neutral trouser tone for warm palettes.' },
        { name: 'Dark Indigo', hex: '#1F2E4D', reason: 'Classic dark pairing with earthy tops.' }
      ],
      avoid_colors: [{ name: 'Neon Cool Pink', hex: '#FF4FA3', reason: 'Clashes with golden skin warmth.' }]
    };
  }
  if (undertone === 'Cool') {
    return {
      face_detected: false, skin_hex: hex, season: 'Winter / Summer (Cool)', depth, undertone, contrast: 'High', ita_degrees: 35,
      top_colors: [
        { name: 'Royal Cobalt', hex: '#1D4ED8', reason: 'Crisp cool blue brightens cool undertones.' },
        { name: 'Emerald Green', hex: '#047857', reason: 'Jewel tone creates clean studio contrast.' },
        { name: 'Burgundy Wine', hex: '#7F1D1D', reason: 'Deep cool red flatters cool skin tones.' },
        { name: 'Pure White', hex: '#F8FAFC', reason: 'Crisp high-contrast classic.' }
      ],
      bottom_colors: [
        { name: 'Jet Black', hex: '#111827', reason: 'Sharp foundational staple.' },
        { name: 'Slate Charcoal', hex: '#475569', reason: 'Smooth cool neutral pairing.' }
      ],
      avoid_colors: [{ name: 'Mustard Yellow', hex: '#CA8A04', reason: 'May clash with rosy/cool undertones.' }]
    };
  }
  return {
    face_detected: false, skin_hex: hex, season: 'Neutral Balanced', depth, undertone, contrast: 'Medium', ita_degrees: 30,
    top_colors: [
      { name: 'Deep Navy', hex: '#1E3A5F', reason: 'Universally sharp across neutral lighting.' },
      { name: 'Sage Forest', hex: '#2E5A44', reason: 'Balanced earthy green.' },
      { name: 'Soft Off-White', hex: '#F4F1EA', reason: 'Fresh daylight highlight.' },
      { name: 'Berry Maroon', hex: '#7B2D3B', reason: 'Deep balanced accent tone.' }
    ],
    bottom_colors: [
      { name: 'Stone Khaki', hex: '#C2B29B', reason: 'Clean casual contrast.' },
      { name: 'Charcoal Gray', hex: '#3F3F46', reason: 'Polished everyday trouser shade.' }
    ],
    avoid_colors: [{ name: 'Neon Yellow', hex: '#E2FF32', reason: 'Overpowers natural skin balance.' }]
  };
}

function applyAdvisedColorTo3D(hex, zoneLabel, colorName) {
  const upper = hex.toUpperCase();
  if (zoneLabel === 'bottom' && !['Jeans', 'Trousers', 'Skirt'].includes(state.garment)) {
    state.garment = 'Trousers';
  }
  state.colors.body = upper;
  state.colors.sleeves = upper;
  if (zoneLabel === 'top') state.colors.collar = upper;
  state.title = `${colorName} ${state.garment}`;
  document.getElementById('design-title-input').value = state.title;
  renderLeftRightPanels();
  rebuildGarment();
  showScreen('studio');
  showToast(`Applied ${colorName} (${upper}) to 3D ${state.garment}`);
}

async function runColorAdvice(opts) {
  const box = document.getElementById('adv-status');
  const resBox = document.getElementById('adv-results');
  const prev = document.getElementById('adv-preview');
  const ph = document.getElementById('adv-placeholder');
  if (opts.previewUrl) {
    prev.src = opts.previewUrl; prev.style.display = 'block'; ph.style.display = 'none';
  }
  box.innerHTML = '<div class="vton-notice">Analyzing facial skin tone &amp; undertone...</div>';

  let a = null;
  let usedServer = false;
  try {
    if (!vtonBackendOnline || !vtonStatus?.ready_for_inference) throw new Error('Client colorimetry');
    const payload = opts.data_url ? { data_url: opts.data_url } : { image_id: opts.image_id };
    const res = await apiFetch('/api/color-advice', {
      method: 'POST', body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error);
    a = json.analysis;
    usedServer = true;
    if (json.saved_item) { advLastItem = json.saved_item; await initVtonModules(); }
    else if (opts.item) { advLastItem = opts.item; }
  } catch {
    a = await fallbackClientSkinAnalysis(opts.previewUrl || opts.data_url);
    if (opts.item) {
      advLastItem = opts.item;
    } else if (opts.data_url) {
      advLastItem = saveLocalVtonItem('person', `Advisor_Portrait_${Date.now()}.png`, opts.data_url, 720, 960);
    }
  }

  if (a) {
    saveColorAnalysisToCloud(getSession()?.uid, a);
  }
  box.innerHTML = `<div class="vton-notice ok"><strong>Analysis Complete!</strong> ${usedServer && a.face_detected ? 'Face region detected via FashnHumanParser.' : 'Central portrait region analyzed.'}</div>`;
  const mkCards = (title, list, zoneType, allowApply = true) => `
    <div style="margin-top:14px;">
      <div style="font-weight:700;color:#ffffff;font-size:13px;">${title}</div>
      <div class="advice-grid">
        ${list.map(c => `
          <div class="advice-card">
            <div style="display:flex;gap:10px;align-items:center;">
              <div style="width:28px;height:28px;border-radius:7px;background:${c.hex};border:1px solid rgba(255,255,255,0.3);flex-shrink:0;"></div>
              <div>
                <div style="font-size:12.5px;font-weight:700;color:#fff;">${c.name}</div>
                <code style="font-size:10.5px;color:#7dd3fc;">${c.hex}</code>
              </div>
            </div>
            <div style="font-size:11px;color:#94a3b8;line-height:1.4;flex:1;">${c.reason}</div>
            ${allowApply ? `<button class="mini-chip" data-applyhex="${c.hex}" data-applyzone="${zoneType}" data-applyname="${c.name}" style="width:100%;font-weight:600;">Apply to 3D Design →</button>` : ''}
          </div>
        `).join('')}
      </div>
    </div>
  `;

  resBox.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.12);border-radius:11px;padding:12px;">
      <div style="width:46px;height:46px;border-radius:10px;background:${a.skin_hex};border:2px solid rgba(255,255,255,0.35);"></div>
      <div style="flex:1;min-width:200px;">
        <div style="font-size:15px;font-weight:700;color:#fff;">${a.season}</div>
        <div style="font-size:11.5px;color:#94a3b8;">Tone: <b>${a.depth}</b> · Undertone: <b>${a.undertone}</b> · Contrast: <b>${a.contrast}</b> · Skin <code>${a.skin_hex}</code> (ITA ${a.ita_degrees}°)</div>
      </div>
      ${advLastItem ? `<button class="hdr-btn primary" id="btn-adv-to-tryon">Use Photo in Try-On →</button>` : ''}
    </div>
    ${mkCards('Best Shirt / Top Colours for You', a.top_colors, 'top', true)}
    ${mkCards('Best Pants / Bottoms Colours', a.bottom_colors, 'bottom', true)}
    ${mkCards('Colours to Use Sparingly', a.avoid_colors, 'avoid', false)}
  `;

  resBox.querySelectorAll('button[data-applyhex]').forEach(b => {
    b.onclick = () => applyAdvisedColorTo3D(b.dataset.applyhex, b.dataset.applyzone, b.dataset.applyname);
  });
  const tryBtn = document.getElementById('btn-adv-to-tryon');
  if (tryBtn && advLastItem) {
    tryBtn.onclick = () => {
      selectVtonPerson(advLastItem);
      showScreen('tryon');
    };
  }
}

// ============================================================
// 12. BESPOKE TAILOR SELECTION & GARMENT DISPATCH MODULE
// ============================================================
const TAILOR_ORDERS_KEY = 'STITCH3D_TAILOR_ORDERS_V1';
const CUSTOM_TAILORS_KEY = 'STITCH3D_CUSTOM_TAILORS_V1';
const REGISTERED_TAILORS_KEY = 'STITCH3D_REGISTERED_TAILORS_V1';

const DEFAULT_TAILORS = [
  { id: 'tlr_1', name: 'Aarav Verma', shop: 'Verma Bespoke Atelier', city: 'Mumbai', rating: '4.9', reviews: 142, category: 'Shirts', specialties: ['Polo Shirt', 'Shirt', 'T-Shirt'], eta: '4 days', fee: '₹899', available: true, isDefault: true, bio: 'Master cutter for spread-collar polos, Oxford shirts & custom pique knits.' },
  { id: 'tlr_2', name: 'Elena Rossi', shop: 'Milano Sartoria Direct', city: 'Milan / Global', rating: '5.0', reviews: 98, category: 'Couture', specialties: ['Dress', 'Skirt', "Women's Top"], eta: '5 days', fee: '₹1,499', available: true, isDefault: true, bio: 'Couture drape specialist for silk dresses, structured tops & tailored skirts.' },
  { id: 'tlr_3', name: 'Karthik Rao', shop: 'Urban Stitch Lab', city: 'Bengaluru', rating: '4.8', reviews: 116, category: 'Outerwear', specialties: ['Hoodie', 'Sweatshirt', 'Jacket'], eta: '4 days', fee: '₹1,199', available: true, isDefault: true, bio: 'Heavyweight fleece hoodies, bomber jackets & ribbed streetwear blocks.' },
  { id: 'tlr_4', name: 'Zain Siddiqui', shop: 'Heritage Selvedge Co.', city: 'New Delhi', rating: '4.8', reviews: 87, category: 'Denim', specialties: ['Jeans', 'Trousers'], eta: '3 days', fee: '₹1,099', available: true, isDefault: true, bio: 'Raw indigo selvedge denim & tapered pleated trousers with bar-tack stitching.' },
  { id: 'tlr_5', name: 'Meera Nair', shop: 'Atelier Silk & Linen', city: 'Chennai', rating: '4.9', reviews: 109, category: 'Shirts', specialties: ['Shirt', "Women's Top", 'Dress'], eta: '4 days', fee: '₹999', available: true, isDefault: true, bio: 'Breathable organic linen & mulberry silk garments finished with French seams.' },
  { id: 'tlr_6', name: 'Noah Vance', shop: 'Vance Outerwear Guild', city: 'Hyderabad', rating: '4.7', reviews: 74, category: 'Outerwear', specialties: ['Jacket', 'Leather', 'Hoodie'], eta: '6 days', fee: '₹1,699', available: true, isDefault: true, bio: 'Technical shell & full-grain leather jackets with YKK metal hardware.' }
];

const SIZE_PRESETS = {
  XS: { chest: 88, waist: 74, shoulder: 41, length: 67 },
  S:  { chest: 93, waist: 79, shoulder: 43, length: 69 },
  M:  { chest: 98, waist: 84, shoulder: 45, length: 71 },
  L:  { chest: 104, waist: 90, shoulder: 47, length: 73 },
  XL: { chest: 112, waist: 98, shoulder: 49, length: 75 }
};

const ORDER_STAGES = [
  'Sent to Tailor',
  'Accepted / Designing Acknowledged',
  'Pattern Cutting',
  'Stitching in Progress',
  'Quality Check',
  'Ready / Dispatched'
];
let selectedTlrDesignKey = '__current__';
let selectedTailorId = DEFAULT_TAILORS[0].id;
let activeTailorFilter = 'ALL';

function getCustomTailors() { try { return JSON.parse(localStorage.getItem(CUSTOM_TAILORS_KEY) || '[]'); } catch { return []; } }
function saveCustomTailors(list) { localStorage.setItem(CUSTOM_TAILORS_KEY, JSON.stringify(list)); }
function getRegisteredWorkshopTailors() { try { return JSON.parse(localStorage.getItem(REGISTERED_TAILORS_KEY) || '[]'); } catch { return []; } }
function getTailorOrders() { try { return JSON.parse(localStorage.getItem(TAILOR_ORDERS_KEY) || '[]'); } catch { return []; } }
function saveTailorOrders(list) {
  localStorage.setItem(TAILOR_ORDERS_KEY, JSON.stringify(list));
  updateOrderCounters();
}

async function refreshTailorDirectoryFromBackend() {
  try {
    const cloudTailors = await syncCustomTailorsFromCloud();
    if (Array.isArray(cloudTailors)) {
      saveCustomTailors(cloudTailors);
      if (document.getElementById('tailor-screen')?.classList.contains('active')) {
        renderTailorsList();
        updateTailorDispatchSummary();
      }
    }
  } catch (err) {
    console.warn('[TailorDir] Refresh warning:', err.message);
  }
}

async function refreshUserOrdersFromBackend() {
  const sess = getSession();
  if (!sess) return;
  try {
    const cloudOrders = await syncOrdersFromCloud(sess.uid || sess.email);
    if (Array.isArray(cloudOrders)) {
      const localOrders = getTailorOrders();
      const byId = new Map();
      for (const o of cloudOrders) byId.set(o.orderId, o);
      for (const o of localOrders) {
        if (!byId.has(o.orderId)) byId.set(o.orderId, o);
      }
      const merged = Array.from(byId.values()).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      saveTailorOrders(merged);
      renderHomeOrderHistory();
      if (document.getElementById('tailor-screen')?.classList.contains('active')) {
        renderTailorOrders();
      }
    }
  } catch (err) {
    console.warn('[OrderSync] Refresh warning:', err.message);
  }
}

function buildOrderPipelineAndHistoryHtml(o) {
  const sIdx = Math.max(0, ORDER_STAGES.indexOf(o.status));
  const shortStages = ['Dispatched', "Ack'd", 'Pattern', 'Stitching', 'QC', 'Delivered'];
  const pipeHtml = shortStages.map((lbl, i) => `
    <div class="pipe-step">
      <div class="pipe-bar ${i < sIdx ? 'done' : (i === sIdx ? 'curr' : '')}"></div>
      <span class="pipe-lbl ${i === sIdx ? 'curr' : ''}">${lbl}</span>
    </div>
  `).join('');

  const isAcknowledged = o.status !== 'Sent to Tailor' || Boolean(o.tailorNote);
  const ackHtml = isAcknowledged
    ? `<div class="ack-banner"><strong>Tailor Acknowledgement:</strong> ${o.tailorNote ? o.tailorNote : `Tailor confirmed design — current stage: ${o.status}`}</div>`
    : `<div class="ack-banner pending"><strong>Awaiting Tailor Acknowledgement:</strong> Your 3D design is in the tailor's workshop queue.</div>`;

  const hist = Array.isArray(o.statusHistory) && o.statusHistory.length
    ? o.statusHistory
    : [{ status: o.status, note: 'Dispatched to tailor', by: 'Customer', timestamp: o.createdAt || '' }];
  const histHtml = `
    <div class="user-history-log">
      <div class="user-history-log-title">Designing Status History</div>
      ${hist.slice().reverse().map(h => `
        <div class="user-history-row">
          <span><b>${h.status}</b> · ${h.note || ''} <em style="color:#64748b;">(${h.by || 'System'})</em></span>
          <span class="mono" style="font-size:10px;color:#64748b;white-space:nowrap;">${h.timestamp || ''}</span>
        </div>
      `).join('')}
    </div>
  `;
  return { pipeHtml, ackHtml, histHtml };
}

function renderHomeOrderHistory() {
  updateOrderCounters();
  const box = document.getElementById('home-orders-history');
  if (!box) return;
  const list = getTailorOrders();
  if (!list.length) {
    box.innerHTML = '<div style="background:var(--surface-1);border:1px dashed var(--border-strong);border-radius:12px;padding:24px;text-align:center;color:var(--muted);font-size:13px;">No orders sent to a tailor yet. Design a garment in 3D Studio and click <strong>Send Design to Tailor</strong> to track tailor acknowledgements and status history here.</div>';
    return;
  }

  box.innerHTML = list.map(o => {
    const { pipeHtml, ackHtml, histHtml } = buildOrderPipelineAndHistoryHtml(o);
    return `
      <div class="user-history-card">
        <img src="${o.design?.thumb || '/garment_polo.jpg'}" alt="${o.design?.title || 'Garment'}" style="width:88px;height:88px;object-fit:cover;border-radius:8px;background:#11151d;border:1px solid var(--border);" />
        <div style="display:flex;flex-direction:column;gap:4px;">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <strong style="font-size:14px;color:#fff;">${o.design?.title || 'Custom 3D Garment'}</strong>
            <code style="font-size:10.5px;color:#7dd3fc;">#${o.orderId}</code>
            <span class="mono" style="font-size:10px;padding:2px 7px;border-radius:4px;background:rgba(52,211,153,0.1);border:1px solid rgba(52,211,153,0.3);color:#6ee7b7;">${o.status}</span>
            ${o.pricing?.formattedTotal ? `<span class="mono" style="font-size:10.5px;padding:2px 7px;border-radius:4px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.35);color:#7dd3fc;">${o.pricing.formattedTotal}</span>` : ''}
          </div>
          <div style="font-size:11.5px;color:#cbd5e1;">
            Tailor: <b>${o.tailor?.name || 'Workshop'}</b> · ${o.tailor?.shop || ''} (${o.tailor?.city || ''})
          </div>
          <div class="mono" style="font-size:10.5px;color:var(--muted);">
            ${o.design?.garment || ''} · ${o.design?.fabric || ''} · ${o.fit || 'Regular Classic'} · C:${o.measurements?.chest || 98} W:${o.measurements?.waist || 84} S:${o.measurements?.shoulder || 45} L:${o.measurements?.length || 71}cm
          </div>
          ${ackHtml}
          <div class="order-pipeline">${pipeHtml}</div>
          ${histHtml}
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <button type="button" class="mini-chip" data-hord-act="edit3d" data-oid="${o.orderId}">Edit in 3D</button>
          <button type="button" class="mini-chip" data-hord-act="track" data-oid="${o.orderId}">Tailor Tab →</button>
        </div>
      </div>
    `;
  }).join('');

  box.querySelectorAll('button[data-hord-act]').forEach(b => {
    b.onclick = () => {
      const ord = getTailorOrders().find(x => x.orderId === b.dataset.oid);
      if (!ord) return;
      if (b.dataset.hord-act === 'edit3d') {
        openDesignInStudio(ord.design);
      } else if (b.dataset.hord-act === 'track') {
        showScreen('tailor');
      }
    };
  });
}

function updateOrderCounters() {
  const count = getTailorOrders().length;
  const hStat = document.getElementById('home-stat-orders');
  const tStat = document.getElementById('tlr-order-count');
  if (hStat) hStat.textContent = count;
  if (tStat) tStat.textContent = count;
}

function getAllTailors() {
  const byId = new Map();
  for (const t of [...getCustomTailors(), ...getRegisteredWorkshopTailors(), ...DEFAULT_TAILORS]) {
    if (!t || !t.id) continue;
    if (!byId.has(t.id)) {
      byId.set(t.id, t);
    }
  }
  return Array.from(byId.values());
}

function getActiveTailorDesignObj() {
  if (selectedTlrDesignKey === '__current__') {
    const thumb = captureViewPNG(new THREE.Vector3(0.28, 1.34, 2.25), '#14171c');
    return {
      id: state.id || 'live_3d',
      title: document.getElementById('design-title-input').value.trim() || state.title,
      garment: state.garment,
      fabric: state.fabric,
      colors: { ...state.colors },
      layers: JSON.parse(JSON.stringify(state.layers)),
      placement: { ...state.placement },
      thumb
    };
  }
  const saved = getSavedDesigns().find(d => d.id === selectedTlrDesignKey);
  return saved || getActiveTailorDesignObjFallback();
}

function getActiveTailorDesignObjFallback() {
  selectedTlrDesignKey = '__current__';
  return getActiveTailorDesignObj();
}

function renderTailorDesignPreview() {
  const sel = document.getElementById('tlr-design-select');
  const saved = getSavedDesigns();
  sel.innerHTML = `<option value="__current__">Current 3D Studio Design — ${state.title} (${state.garment})</option>` +
    saved.map(d => `<option value="${d.id}">Saved: ${d.title} (${d.garment} · ${d.fabric})</option>`).join('');
  if (selectedTlrDesignKey !== '__current__' && !saved.some(d => d.id === selectedTlrDesignKey)) {
    selectedTlrDesignKey = '__current__';
  }
  sel.value = selectedTlrDesignKey;

  const d = getActiveTailorDesignObj();
  const fitVal = document.getElementById('tlr-fit')?.value || 'Regular Classic';
  const priceInfo = calculateGarmentDesignPrice({
    garment: d.garment,
    fabric: d.fabric,
    layers: d.layers,
    placement: d.placement,
    colors: d.colors,
    fit: fitVal
  });
  document.getElementById('tlr-garment-thumb').src = d.thumb;
  document.getElementById('tlr-garment-spec').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
      <span style="font-size:14px;font-weight:700;color:#fff;">${d.title}</span>
      <span class="mono" style="font-size:12.5px;font-weight:700;color:#34d399;background:rgba(52,211,153,0.12);border:1px solid rgba(52,211,153,0.3);padding:2px 8px;border-radius:5px;">Design: ${priceInfo.formattedDesignPrice}</span>
    </div>
    <div>Silhouette: <b>${d.garment}</b> (${formatINR(priceInfo.garmentBase)}) · Fabric: <b>${d.fabric}</b> (${priceInfo.fabricAddon ? '+' + formatINR(priceInfo.fabricAddon) : 'Included'})</div>
    <div style="font-size:11px;color:#94a3b8;margin-top:3px;">
      Modules:
      ${priceInfo.artworkAddon ? `Logo +${formatINR(priceInfo.artworkAddon)}` : 'No Logo'} ·
      ${priceInfo.patternAddon ? `Pattern +${formatINR(priceInfo.patternAddon)}` : 'No Pattern'} ·
      ${priceInfo.colorBlockAddon ? `Multi-Zone Colour +${formatINR(priceInfo.colorBlockAddon)}` : 'Single Tone'}
      ${priceInfo.fitAddon ? ` · ${fitVal} +${formatINR(priceInfo.fitAddon)}` : ''}
    </div>
    <div style="display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap;">
      <span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:12px;height:12px;border-radius:50%;background:${d.colors.body};border:1px solid #fff3;"></span>Body ${d.colors.body}</span>
      <span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:12px;height:12px;border-radius:50%;background:${d.colors.collar};border:1px solid #fff3;"></span>Collar ${d.colors.collar}</span>
      <span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:12px;height:12px;border-radius:50%;background:${d.colors.pockets};border:1px solid #fff3;"></span>Trim ${d.colors.pockets}</span>
    </div>
  `;
  updateTailorDispatchSummary();
}

function renderTailorsList() {
  const q = (document.getElementById('tlr-search').value || '').toLowerCase();
  const all = getAllTailors();
  const filtered = all.filter(t => {
    if (activeTailorFilter !== 'ALL' && t.category !== activeTailorFilter && !t.isCustom) return false;
    if (!q) return true;
    return [t.name, t.shop, t.city, t.bio, ...(t.specialties || [])].join(' ').toLowerCase().includes(q);
  });
  const grid = document.getElementById('tlr-tailor-grid');
  if (!filtered.length) {
    grid.innerHTML = '<div style="grid-column:1/-1;padding:18px;text-align:center;color:#94a3b8;font-size:12px;border:1px dashed rgba(255,255,255,0.16);border-radius:10px;">No tailors matched your search. Click <strong>+ Add My Own Tailor</strong> above to enter your personal tailor.</div>';
    return;
  }
  grid.innerHTML = filtered.map(t => {
    const isSel = t.id === selectedTailorId;
    const initials = t.name.split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase();
    const isNewWorkshop = !t.isDefault && !t.isCustom;
    const badgeHtml = isNewWorkshop
      ? '<span class="mono" style="font-size:9.5px;color:#34d399;background:rgba(52,211,153,0.12);border:1px solid rgba(52,211,153,0.35);padding:1px 6px;border-radius:4px;">NEW WORKSHOP</span>'
      : (t.isCustom ? '<span class="mono" style="font-size:9.5px;color:#7dd3fc;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.35);padding:1px 6px;border-radius:4px;">PERSONAL</span>' : '');
    const availHtml = t.available === false
      ? '<span style="font-size:10px;color:#fbbf24;">○ Busy</span>'
      : '<span style="font-size:10px;color:#34d399;">● Open</span>';
    return `
      <div class="tailor-card ${isSel ? 'selected' : ''}" data-tid="${t.id}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div style="display:flex;align-items:center;gap:9px;">
            <span class="user-avatar" style="width:30px;height:30px;font-size:11px;">${initials}</span>
            <div>
              <div style="font-size:13px;font-weight:700;color:#fff;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">${t.name} ${badgeHtml}</div>
              <div style="font-size:10.5px;color:var(--muted);">${t.shop} · ${t.city}</div>
            </div>
          </div>
          <span class="mono" style="font-size:10.5px;color:#cbd5e1;background:var(--bg);border:1px solid var(--border);padding:2px 6px;border-radius:4px;">${t.rating || '5.0'}/5</span>
        </div>
        <div style="font-size:11px;color:#9aa7ba;line-height:1.4;">${t.bio || 'Custom personal tailor'}</div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;">
          ${(t.specialties || ['Custom Fit']).map(s => `<span style="font-size:10px;padding:2px 6px;border-radius:4px;background:var(--bg);border:1px solid var(--border);color:#cbd5e1;">${s}</span>`).join('')}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding-top:6px;border-top:1px solid var(--border);font-size:11px;gap:8px;">
          <span class="mono" style="color:var(--muted);white-space:nowrap;">${availHtml} · ${t.eta || '4d'} · <b style="color:#eef2f7;">${t.fee || '₹999'}</b></span>
          <span style="font-weight:700;color:${isSel ? '#38bdf8' : '#cbd5e1'};white-space:nowrap;">${isSel ? 'Selected' : 'Select →'}</span>
        </div>
      </div>
    `;
  }).join('');
  grid.querySelectorAll('.tailor-card').forEach(el => {
    el.onclick = () => {
      selectedTailorId = el.dataset.tid;
      renderTailorsList();
      updateTailorDispatchSummary();
    };
  });
}

function updateTailorDispatchSummary() {
  const box = document.getElementById('tlr-dispatch-summary');
  const d = getActiveTailorDesignObj();
  const t = getAllTailors().find(x => x.id === selectedTailorId);
  if (!box) return;
  const fitVal = document.getElementById('tlr-fit')?.value || 'Regular Classic';
  const priceInfo = calculateGarmentDesignPrice({
    garment: d.garment,
    fabric: d.fabric,
    layers: d.layers,
    placement: d.placement,
    colors: d.colors,
    fit: fitVal,
    tailorFee: t?.fee || 0
  });
  box.innerHTML = t
    ? `Ready to send <strong>${d.title}</strong> (${d.garment} · ${d.fabric}) to <strong>${t.name}</strong> (${t.shop}, ${t.city}) · Est. ${t.eta || '4 days'}<br><span class="mono" style="font-size:11px;color:#34d399;">Total Order Price: <b>${priceInfo.formattedTotal}</b> (Design ${priceInfo.formattedDesignPrice} + Tailor ${priceInfo.formattedTailorFee})</span>`
    : `Select a tailor card above before sending your clothing design.`;
}

function renderTailorOrders() {
  updateOrderCounters();
  renderHomeOrderHistory();
  const list = getTailorOrders();
  const box = document.getElementById('tlr-orders-list');
  if (!list.length) {
    box.innerHTML = '<div style="padding:20px;text-align:center;color:#64748b;font-size:12.5px;border:1px dashed rgba(255,255,255,0.14);border-radius:10px;">No clothing designs sent to a tailor yet. Select your design and tailor above, then click <strong>Send Clothes to Selected Tailor →</strong>.</div>';
    return;
  }
  box.innerHTML = list.map(o => {
    const { pipeHtml, ackHtml, histHtml } = buildOrderPipelineAndHistoryHtml(o);
    return `
    <div class="tlr-order-card">
      <img src="${o.design.thumb}" alt="${o.design.title}" style="width:78px;height:78px;object-fit:cover;border-radius:7px;background:#11151d;border:1px solid var(--border);" />
      <div style="display:flex;flex-direction:column;gap:4px;">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <strong style="font-size:13.5px;color:#fff;">${o.design.title}</strong>
          <code style="font-size:10.5px;color:#7dd3fc;">#${o.orderId}</code>
          <span class="mono" style="font-size:10px;padding:2px 7px;border-radius:4px;background:rgba(52,211,153,0.1);border:1px solid rgba(52,211,153,0.3);color:#6ee7b7;">${o.status}</span>
          ${o.pricing?.formattedTotal ? `<span class="mono" style="font-size:10.5px;padding:2px 7px;border-radius:4px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.35);color:#7dd3fc;">${o.pricing.formattedTotal}</span>` : ''}
        </div>
        <div style="font-size:11.5px;color:#cbd5e1;">
          Tailor: <b>${o.tailor.name}</b> · ${o.tailor.shop}, ${o.tailor.city}${o.tailor.phone ? ' (' + o.tailor.phone + ')' : ''}
        </div>
        <div class="mono" style="font-size:10.5px;color:var(--muted);">
          ${o.design.garment} · ${o.design.fabric} · ${o.fit} · C:${o.measurements.chest} W:${o.measurements.waist} S:${o.measurements.shoulder} L:${o.measurements.length}cm
        </div>
        ${o.notes ? `<div style="font-size:11px;color:#93c5fd;">Spec Note: ${o.notes}</div>` : ''}
        ${ackHtml}
        <div class="order-pipeline">${pipeHtml}</div>
        ${histHtml}
      </div>
      <div style="display:flex;flex-direction:column;gap:5px;">
        <button class="mini-chip" data-oact="edit3d" data-oid="${o.orderId}">Open in 3D</button>
        <button class="mini-chip" data-oact="cancel" data-oid="${o.orderId}">Remove</button>
      </div>
    </div>
  `; }).join('');

  box.querySelectorAll('button[data-oact]').forEach(b => {
    b.onclick = () => {
      const orders = getTailorOrders();
      const ord = orders.find(x => x.orderId === b.dataset.oid);
      if (!ord) return;
      if (b.dataset.oact === 'edit3d') {
        openDesignInStudio(ord.design);
        showToast(`Loaded "${ord.design.title}" into 3D Studio`);
      } else if (b.dataset.oact === 'cancel') {
        saveTailorOrders(orders.filter(x => x.orderId !== ord.orderId));
        renderTailorOrders();
        deleteOrderFromCloud(getSession()?.uid, ord.orderId);
        showToast(`Removed order #${ord.orderId}`);
      }
    };
  });
}

function openTailorScreen() {
  const sess = getSession();
  const contactInp = document.getElementById('tlr-contact');
  if (sess && contactInp && !contactInp.value) {
    contactInp.value = `${sess.phone || ''} · ${sess.email || ''}`.trim();
  }
  renderTailorDesignPreview();
  renderTailorsList();
  renderTailorOrders();
  refreshTailorDirectoryFromBackend();
  refreshUserOrdersFromBackend();
}

document.getElementById('tlr-design-select').addEventListener('change', e => {
  selectedTlrDesignKey = e.target.value;
  renderTailorDesignPreview();
});
document.getElementById('btn-tlr-edit-3d').onclick = () => {
  openDesignInStudio(getActiveTailorDesignObj());
};
document.getElementById('btn-tlr-pdf').onclick = () => {
  document.getElementById('exp-pdf').click();
};
document.getElementById('tlr-search').addEventListener('input', renderTailorsList);
document.querySelectorAll('#tlr-filter-pills button').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('#tlr-filter-pills button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeTailorFilter = btn.dataset.tfilter;
    renderTailorsList();
  };
});
document.querySelectorAll('#tlr-size-pills button').forEach(btn => {
  btn.onclick = () => {
    const p = SIZE_PRESETS[btn.dataset.size];
    if (!p) return;
    document.querySelectorAll('#tlr-size-pills button').forEach(b => {
      b.style.background = ''; b.style.color = ''; b.style.borderColor = '';
    });
    btn.style.background = '#38bdf8'; btn.style.color = '#0b0e14'; btn.style.borderColor = '#38bdf8';
    document.getElementById('tlr-m-chest').value = p.chest;
    document.getElementById('tlr-m-waist').value = p.waist;
    document.getElementById('tlr-m-shoulder').value = p.shoulder;
    document.getElementById('tlr-m-length').value = p.length;
  };
});

document.getElementById('btn-tlr-toggle-custom').onclick = () => {
  const box = document.getElementById('tlr-custom-box');
  box.style.display = box.style.display === 'none' ? 'flex' : 'none';
};
document.getElementById('btn-cancel-custom-tailor').onclick = () => {
  document.getElementById('tlr-custom-box').style.display = 'none';
};
document.getElementById('btn-save-custom-tailor').onclick = () => {
  const name = document.getElementById('cust-tlr-name').value.trim();
  const shop = document.getElementById('cust-tlr-shop').value.trim() || 'Independent Tailor Workshop';
  const city = document.getElementById('cust-tlr-city').value.trim() || 'Local Studio';
  const phone = document.getElementById('cust-tlr-phone').value.trim();
  if (name.length < 2) return showToast('Please enter your tailor’s name');
  const custom = {
    id: 'cust_' + Date.now(), name, shop, city, phone, rating: '5.0', category: 'ALL', isCustom: true,
    specialties: ['Personal Tailor', 'Custom Fit'], eta: 'Custom Schedule', fee: 'Direct Quote',
    bio: `Personal tailor added by user${phone ? ' · ' + phone : ''}`
  };
  const list = getCustomTailors();
  list.unshift(custom);
  saveCustomTailors(list);
  saveCustomTailorToCloud(getSession()?.uid, custom);
  selectedTailorId = custom.id;
  document.getElementById('tlr-custom-box').style.display = 'none';
  ['cust-tlr-name', 'cust-tlr-shop', 'cust-tlr-city', 'cust-tlr-phone'].forEach(id => { document.getElementById(id).value = ''; });
  renderTailorsList();
  updateTailorDispatchSummary();
  showToast(`Added & selected personal tailor: ${custom.name}`);
};

document.getElementById('btn-tlr-submit').onclick = async () => {
  const tailor = getAllTailors().find(x => x.id === selectedTailorId);
  if (!tailor) return showToast('Please select a tailor first');
  const d = getActiveTailorDesignObj();
  const sess = getSession();
  const createdAt = new Date().toLocaleString();
  const fitVal = document.getElementById('tlr-fit').value;
  const pricing = calculateGarmentDesignPrice({
    garment: d.garment,
    fabric: d.fabric,
    layers: d.layers,
    placement: d.placement,
    colors: d.colors,
    fit: fitVal,
    tailorFee: tailor.fee
  });
  const order = {
    orderId: 'TLR-' + String(Math.floor(1000 + Math.random() * 9000)),
    createdAt,
    createdAtMs: Date.now(),
    status: 'Sent to Tailor',
    design: { ...d, formattedPrice: pricing.formattedDesignPrice },
    tailor,
    pricing,
    fit: fitVal,
    contact: document.getElementById('tlr-contact').value.trim(),
    notes: document.getElementById('tlr-notes').value.trim(),
    tailorNote: '',
    statusHistory: [
      {
        status: 'Sent to Tailor',
        note: `Design "${d.title}" (${pricing.formattedTotal}) dispatched to ${tailor.name}`,
        by: sess?.name || 'Customer',
        timestamp: createdAt
      }
    ],
    measurements: {
      chest: Number(document.getElementById('tlr-m-chest').value) || 98,
      waist: Number(document.getElementById('tlr-m-waist').value) || 84,
      shoulder: Number(document.getElementById('tlr-m-shoulder').value) || 45,
      length: Number(document.getElementById('tlr-m-length').value) || 71
    }
  };
  const syncedOrder = await createOrderInCloud(sess?.uid, order);
  const orders = getTailorOrders();
  orders.unshift(syncedOrder);
  saveTailorOrders(orders);
  renderTailorOrders();
  showToast(`Sent "${d.title}" (${pricing.formattedTotal}) to ${tailor.name}!`);
};

document.getElementById('tlr-fit').addEventListener('change', () => {
  renderTailorDesignPreview();
});
const btnTlrRefreshDir = document.getElementById('btn-tlr-refresh-dir');
if (btnTlrRefreshDir) {
  btnTlrRefreshDir.onclick = async () => {
    await refreshTailorDirectoryFromBackend();
    showToast('Tailor directory refreshed');
  };
}

const btnRefreshHomeOrders = document.getElementById('btn-refresh-user-orders');
if (btnRefreshHomeOrders) {
  btnRefreshHomeOrders.onclick = async () => {
    await refreshUserOrdersFromBackend();
    showToast('Tailor order statuses refreshed');
  };
}
const btnHomeSendTailor = document.getElementById('btn-home-send-tailor');
if (btnHomeSendTailor) {
  btnHomeSendTailor.onclick = () => {
    selectedTlrDesignKey = '__current__';
    showScreen('tailor');
  };
}
const btnTlrRefreshOrders = document.getElementById('btn-tlr-refresh-orders');
if (btnTlrRefreshOrders) {
  btnTlrRefreshOrders.onclick = async () => {
    await refreshUserOrdersFromBackend();
    showToast('Dispatch queue refreshed');
  };
}

window.addEventListener('focus', () => {
  if (getSession() && (document.getElementById('home-screen')?.classList.contains('active') || document.getElementById('tailor-screen')?.classList.contains('active'))) {
    refreshUserOrdersFromBackend();
    refreshTailorDirectoryFromBackend();
  }
});

new ResizeObserver(resizeStudioViewport).observe(container);

function animate() {
  requestAnimationFrame(animate);
  if (container.clientWidth > 0 && container.clientHeight > 0) {
    controls.update();
    renderer.render(scene, camera);
  }
}

document.getElementById('saved-count').textContent = getSavedDesigns().length;
renderLeftRightPanels();
renderLayers();
syncReticles();
rebuildGarment();
animate();

const isEmbedded3D = new URLSearchParams(window.location.search).get('embed3d') === '1';

function postToReactNative(payload) {
  if (typeof window !== 'undefined' && window.ReactNativeWebView?.postMessage) {
    window.ReactNativeWebView.postMessage(JSON.stringify(payload));
  }
}

window.__ATELIER_RN_BRIDGE__ = {
  setGarment(garment) {
    if (GARMENTS.some(g => g.id === garment)) {
      state.garment = garment;
      renderLeftRightPanels();
      rebuildGarment();
      postToReactNative({ type: 'state', garment: state.garment, fabric: state.fabric, colors: state.colors, title: state.title });
    }
  },
  setFabric(fabric) {
    if (FABRICS.some(f => f.id === fabric)) {
      state.fabric = fabric;
      renderLeftRightPanels();
      rebuildGarment();
      postToReactNative({ type: 'state', garment: state.garment, fabric: state.fabric, colors: state.colors, title: state.title });
    }
  },
  setZoneColor(zone, hex) {
    if (state.colors && zone in state.colors) {
      state.colors[zone] = hex;
      renderLeftRightPanels();
      rebuildGarment();
      postToReactNative({ type: 'state', garment: state.garment, fabric: state.fabric, colors: state.colors, title: state.title });
    }
  },
  setTitle(title) {
    state.title = title || state.title;
    const inp = document.getElementById('design-title-input');
    if (inp) inp.value = state.title;
  },
  setCamera(view) {
    setCameraView(view || 'hero');
  },
  captureSnapshot() {
    const fullLength = ['Dress', 'Jeans', 'Trousers', 'Skirt'].includes(state.garment);
    const camPos = fullLength ? new THREE.Vector3(0, 0.98, 2.65) : new THREE.Vector3(0, 1.21, 2.05);
    const vtonPng = captureViewPNG(camPos, '#ffffff');
    const thumb = captureViewPNG(new THREE.Vector3(0.28, 1.34, 2.25), '#14171c');
    postToReactNative({
      type: 'snapshot',
      vtonPng,
      thumb,
      design: {
        title: state.title,
        garment: state.garment,
        fabric: state.fabric,
        colors: state.colors,
        layers: state.layers,
        placement: state.placement
      }
    });
  }
};

if (isEmbedded3D) {
  showScreen('studio');
  const authEl = document.getElementById('auth-screen');
  const hdr = document.querySelector('#studio-screen .studio-header');
  const mobInsp = document.getElementById('mob-inspector-bar');
  const mobTab = document.getElementById('mobile-tabbar');
  const leftP = document.querySelector('.glass-panel.left');
  const rightP = document.querySelector('.glass-panel.right');
  const dock = document.querySelector('.canvas-dock');
  if (authEl) authEl.style.display = 'none';
  if (hdr) hdr.style.display = 'none';
  if (mobInsp) mobInsp.style.display = 'none';
  if (mobTab) mobTab.style.display = 'none';
  if (leftP) leftP.style.display = 'none';
  if (rightP) rightP.style.display = 'none';
  if (dock) dock.style.bottom = '14px';
  requestAnimationFrame(() => {
    resizeStudioViewport();
    setCameraView('hero');
    postToReactNative({ type: 'ready' });
  });
} else {
  initAuthListener(async (sess) => {
    if (sess) {
      await hydrateUserCloudData(sess);
      showScreen('home');
    } else {
      showScreen('auth');
    }
  });
}
