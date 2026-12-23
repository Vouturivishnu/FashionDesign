/*
  ==========================================================================
  FASHIONAI 3.0 — MASTER COUTURE 3D ATELIER & AVATAR ENGINE
  Ultra-Realistic Haute Couture Atelier Form • Photorealistic Corset & Drapery
  Physical PBR Shaders with Fabric Normal Maps • Milan Runway Lighting
  Bespoke Italian Suiting • Royal Sherwani • Techwear • 4K High-Res Viewport
  ==========================================================================
*/

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { state } from './app.js';

let camera, scene, renderer, controls;
let clock = new THREE.Clock();
let avatarGroup, clothingGroup, explodedGroup;
let lightsGroup, groundGroup, turntableActive = true;
let isExploded = false;
let currentLightingPreset = 'runway'; // Default to pristine Milan Fashion Week runway lighting
let customDecalMesh = null;
let currentDisplayMode = 'atelier'; // 'atelier' (Couture Dress Form) | 'human' (Runway Model)

let humanPersonModel = null;
let animationMixer = null;
let corsetModelInstance = null;
const gltfLoader = new GLTFLoader();
const textureLoader = new THREE.TextureLoader();

// High-resolution fabric normal map for microscopic weave tactile depth
let fabricNormalMap = null;
try {
    fabricNormalMap = textureLoader.load('/fabric_normal.png');
    fabricNormalMap.wrapS = THREE.RepeatWrapping;
    fabricNormalMap.wrapT = THREE.RepeatWrapping;
    fabricNormalMap.repeat.set(8, 8);
} catch (e) {
    console.warn('Could not pre-load fabric_normal.png:', e);
}

// Procedural Pattern Canvas Textures Cache
const patternTextureCache = {};

// ============================================================
// 1. ENGINE INITIALIZATION
// ============================================================
export function initThreeEngine() {
    const container = document.getElementById('threeCanvasContainer');
    if (!container) return;
    
    // Cleanup existing renderer if active
    if (renderer) {
        if (renderer.domElement && renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
        }
        renderer.dispose();
    }

    scene = new THREE.Scene();
    scene.background = null; // Transparent for luxury dark glass UI

    const aspect = container.clientWidth > 0 && container.clientHeight > 0 
        ? container.clientWidth / container.clientHeight 
        : 1.6;

    camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 100);
    camera.position.set(1.4, 1.45, 3.6); // Elegant 3/4 editorial angle

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 560);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.target.set(0, 1.05, 0);
    controls.autoRotate = turntableActive;
    controls.autoRotateSpeed = 0.7;
    controls.maxDistance = 6.0;
    controls.minDistance = 1.0;
    controls.maxPolarAngle = Math.PI / 2 + 0.05;

    // Build Lighting Rigs
    lightsGroup = new THREE.Group();
    scene.add(lightsGroup);
    setupStudioLighting(currentLightingPreset);

    // Build Ground Showroom Podium
    setupGroundEnvironment();

    // Build Masterpiece Haute Couture Atelier Mannequin Form
    buildMorphingAvatar(state ? state.measurements : null);

    // Build Initial Realistic Couture Garment Mesh
    updateModel(state ? state.config : null);

    // Pre-load Rigged Human Model (for runway model toggle)
    loadReal3DPersonModel();

    // Window / Container Resize Handler
    const resizeObserver = new ResizeObserver(() => {
        if (!container || !camera || !renderer) return;
        const width = container.clientWidth;
        const height = container.clientHeight;
        if (width === 0 || height === 0) return;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
    });
    resizeObserver.observe(container);

    animate();
}

// ============================================================
// 2. LUXURY ATELIER SHOWROOM PODIUM & ENVIRONMENT
// ============================================================
function setupGroundEnvironment() {
    if (groundGroup) scene.remove(groundGroup);
    groundGroup = new THREE.Group();

    // 1. Circular Dark Smoked Obsidian / Polished Granite Showroom Podium
    const podiumGeo = new THREE.CylinderGeometry(1.35, 1.42, 0.05, 64);
    const podiumMat = new THREE.MeshStandardMaterial({
        color: 0x090c15,
        roughness: 0.18,
        metalness: 0.85
    });
    const podium = new THREE.Mesh(podiumGeo, podiumMat);
    podium.position.y = 0.025;
    podium.receiveShadow = true;
    groundGroup.add(podium);

    // 2. Chamfered Brushed Champagne-Gold Outer Rim Ring
    const goldRimGeo = new THREE.TorusGeometry(1.38, 0.018, 16, 64);
    const goldRimMat = new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        roughness: 0.25,
        metalness: 0.95
    });
    const goldRim = new THREE.Mesh(goldRimGeo, goldRimMat);
    goldRim.rotation.x = Math.PI / 2;
    goldRim.position.y = 0.05;
    groundGroup.add(goldRim);

    // 3. Subtle CAD / Precision Measurement Concentric Inlays
    const innerRingGeo = new THREE.RingGeometry(0.75, 0.765, 64);
    const innerRingMat = new THREE.MeshBasicMaterial({
        color: 0x00F5FF,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.35
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.052;
    groundGroup.add(innerRing);

    // 4. Soft Radial Contact Shadow Floor
    const shadowGeo = new THREE.PlaneGeometry(3.5, 3.5);
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
    grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.35)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const shadowTexture = new THREE.CanvasTexture(canvas);

    const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTexture,
        transparent: true,
        opacity: 0.75,
        depthWrite: false
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.002;
    groundGroup.add(contactShadow);

    scene.add(groundGroup);
}

// ============================================================
// 3. STUDIO LIGHTING RIGS (MILAN RUNWAY • ATELIER GOLD • CATALOG)
// ============================================================
export function setLightingPreset(presetName) {
    currentLightingPreset = presetName;
    setupStudioLighting(presetName);
}

export function selectStudioLighting(presetName) {
    setLightingPreset(presetName);
    document.querySelectorAll('[id^="step2-light-"]').forEach(btn => {
        btn.classList.toggle('active', btn.id === `step2-light-${presetName}`);
    });
}

function setupStudioLighting(preset) {
    if (!lightsGroup) return;
    while (lightsGroup.children.length > 0) {
        lightsGroup.remove(lightsGroup.children[0]);
    }

    if (preset === 'runway' || !preset) {
        // Milan Fashion Week Runway Spotlights (Pure, High-CRI Editorial Illumination)
        const ambient = new THREE.AmbientLight(0xffffff, 1.1);
        lightsGroup.add(ambient);

        // Key Overhead Runway Follow-Spotlight
        const keySpot = new THREE.SpotLight(0xffffff, 3.2, 18, Math.PI / 4.5, 0.35);
        keySpot.position.set(1.5, 8.5, 4.0);
        keySpot.castShadow = true;
        keySpot.shadow.mapSize.width = 2048;
        keySpot.shadow.mapSize.height = 2048;
        keySpot.shadow.bias = -0.0001;
        lightsGroup.add(keySpot);

        // Crisp Cool Rim Light for Fabric Sheen & Silhouette Edge
        const rimSpot = new THREE.SpotLight(0xe0f2fe, 2.8, 14, Math.PI / 3.5, 0.4);
        rimSpot.position.set(-3.2, 5.0, -3.5);
        lightsGroup.add(rimSpot);

        // Soft Warm Fill Light
        const fillDir = new THREE.DirectionalLight(0xfef3c7, 1.2);
        fillDir.position.set(-3.5, 3.0, 3.0);
        lightsGroup.add(fillDir);

        // Subtle Back Stage Accent
        const backRim = new THREE.DirectionalLight(0xffffff, 0.8);
        backRim.position.set(0, 3.5, -4.5);
        lightsGroup.add(backRim);

    } else if (preset === 'golden') {
        // Haute Couture Golden Hour / Champagne Atelier Atmosphere
        const ambient = new THREE.AmbientLight(0x2a1a08, 1.5);
        lightsGroup.add(ambient);

        const sunKey = new THREE.DirectionalLight(0xffc107, 3.0);
        sunKey.position.set(4.5, 7.0, 3.5);
        sunKey.castShadow = true;
        sunKey.shadow.mapSize.width = 2048;
        sunKey.shadow.mapSize.height = 2048;
        lightsGroup.add(sunKey);

        const warmRim = new THREE.SpotLight(0xf59e0b, 3.5, 12, Math.PI / 4);
        warmRim.position.set(-3.8, 4.5, -3.8);
        lightsGroup.add(warmRim);

        const softSky = new THREE.HemisphereLight(0xffedd5, 0x1e1b4b, 1.0);
        lightsGroup.add(softSky);

    } else if (preset === 'commercial') {
        // High-Key Crisp Catalog Studio (Even, Shadowless Luxury Clarity)
        const ambient = new THREE.AmbientLight(0xffffff, 1.8);
        lightsGroup.add(ambient);

        const softTop = new THREE.DirectionalLight(0xffffff, 1.6);
        softTop.position.set(0, 9.5, 2.5);
        softTop.castShadow = true;
        lightsGroup.add(softTop);

        const fillL = new THREE.DirectionalLight(0xf8fafc, 1.2);
        fillL.position.set(-5, 3, 3);
        lightsGroup.add(fillL);

        const fillR = new THREE.DirectionalLight(0xf8fafc, 1.2);
        fillR.position.set(5, 3, 3);
        lightsGroup.add(fillR);

    } else if (preset === 'cyberpunk') {
        // Futuristic Cyber Cyan & Neon Violet Atelier
        const ambient = new THREE.AmbientLight(0x060c18, 1.4);
        lightsGroup.add(ambient);

        const keyCyan = new THREE.SpotLight(0x00F5FF, 3.8, 14, Math.PI / 4, 0.3);
        keyCyan.position.set(3.5, 6.5, 3.5);
        keyCyan.castShadow = true;
        lightsGroup.add(keyCyan);

        const rimViolet = new THREE.SpotLight(0xa855f7, 3.2, 14, Math.PI / 4, 0.3);
        rimViolet.position.set(-3.5, 5.0, -3.2);
        lightsGroup.add(rimViolet);

        const underGlow = new THREE.PointLight(0x00F5FF, 1.4, 5);
        underGlow.position.set(0, 0.15, 0);
        lightsGroup.add(underGlow);
    }
}

// ============================================================
// 4. MASTERPIECE HAUTE COUTURE ATELIER DRESSMAKER FORM (STOCKMAN PARIS)
// ============================================================
export function buildMorphingAvatar(measurements) {
    if (!scene) return;
    if (avatarGroup) scene.remove(avatarGroup);

    avatarGroup = new THREE.Group();

    const m = measurements || (state ? state.measurements : {
        height: 174,
        shoulder: 44,
        chest: 96,
        waist: 78,
        hip: 98
    });

    const scaleY = (m.height || 174) / 170;
    const scaleShoulder = (m.shoulder || 44) / 42;
    const scaleChest = (m.chest || 96) / 94;
    const scaleWaist = (m.waist || 78) / 80;
    const scaleHip = (m.hip || 98) / 96;

    // --- Luxury Materials ---
    // French Linen Fabric for the Mannequin Body
    const linenMat = new THREE.MeshStandardMaterial({
        color: 0xeee7dc, // Authentic cream/ecru French atelier linen
        roughness: 0.85,
        metalness: 0.05,
        normalMap: fabricNormalMap,
        normalScale: new THREE.Vector2(0.5, 0.5)
    });

    // Satin Seam Tape Ribbons (Black & Gold Couture Tailor Marks)
    const seamTapeMat = new THREE.MeshStandardMaterial({
        color: 0x1e2026,
        roughness: 0.35,
        metalness: 0.2
    });

    const goldTrimMat = new THREE.MeshStandardMaterial({
        color: 0xd4af37, // Polished Champagne Gold
        roughness: 0.2,
        metalness: 0.95
    });

    const walnutWoodMat = new THREE.MeshStandardMaterial({
        color: 0x2b1810, // Dark Turned French Walnut Wood
        roughness: 0.45,
        metalness: 0.1
    });

    const castIronMat = new THREE.MeshStandardMaterial({
        color: 0x12151c, // Cast Iron Heavy Atelier Stand
        roughness: 0.65,
        metalness: 0.75
    });

    // --------------------------------------------------------
    // A. Sculpted Couture Torso Form (Anatomical Dressmaker Silhouette)
    // --------------------------------------------------------
    const torsoGroup = new THREE.Group();

    // 1. Neck Block
    const neckGeo = new THREE.CylinderGeometry(0.062 * scaleChest, 0.072 * scaleChest, 0.14 * scaleY, 32);
    const neck = new THREE.Mesh(neckGeo, linenMat);
    neck.position.y = 1.62 * scaleY;
    neck.castShadow = true;
    torsoGroup.add(neck);

    // Turned Brass Neck Cap & Finial Top
    const neckCapGeo = new THREE.CylinderGeometry(0.065 * scaleChest, 0.065 * scaleChest, 0.024, 32);
    const neckCap = new THREE.Mesh(neckCapGeo, goldTrimMat);
    neckCap.position.y = 1.69 * scaleY;
    torsoGroup.add(neckCap);

    const finialGeo = new THREE.SphereGeometry(0.035, 24, 24);
    finialGeo.scale(1, 1.4, 1);
    const finial = new THREE.Mesh(finialGeo, goldTrimMat);
    finial.position.y = 1.74 * scaleY;
    torsoGroup.add(finial);

    // 2. Sculpted Bustier & Shoulders
    const bustierGeo = new THREE.CylinderGeometry(0.24 * scaleShoulder, 0.20 * scaleChest, 0.34 * scaleY, 36);
    bustierGeo.scale(1.15 * scaleChest, 1, 0.88 * scaleChest);
    const bustier = new THREE.Mesh(bustierGeo, linenMat);
    bustier.position.y = 1.42 * scaleY;
    bustier.castShadow = true;
    bustier.receiveShadow = true;
    torsoGroup.add(bustier);

    // Left and Right Natural Bust Curves
    const bustCurveGeo = new THREE.SphereGeometry(0.095 * scaleChest, 24, 24);
    bustCurveGeo.scale(1, 1.15, 0.85);

    const bustL = new THREE.Mesh(bustCurveGeo, linenMat);
    bustL.position.set(-0.09 * scaleChest, 1.42 * scaleY, 0.11 * scaleChest);
    bustL.castShadow = true;
    torsoGroup.add(bustL);

    const bustR = new THREE.Mesh(bustCurveGeo, linenMat);
    bustR.position.set(0.09 * scaleChest, 1.42 * scaleY, 0.11 * scaleChest);
    bustR.castShadow = true;
    torsoGroup.add(bustR);

    // 3. Tapered French Waist
    const waistGeo = new THREE.CylinderGeometry(0.20 * scaleChest, 0.175 * scaleWaist, 0.22 * scaleY, 36);
    waistGeo.scale(1.12 * scaleWaist, 1, 0.84 * scaleWaist);
    const waist = new THREE.Mesh(waistGeo, linenMat);
    waist.position.y = 1.16 * scaleY;
    waist.castShadow = true;
    torsoGroup.add(waist);

    // 4. Graceful High Hip & Pelvic Flare
    const hipGeo = new THREE.CylinderGeometry(0.175 * scaleWaist, 0.235 * scaleHip, 0.32 * scaleY, 36);
    hipGeo.scale(1.16 * scaleHip, 1, 0.86 * scaleHip);
    const hip = new THREE.Mesh(hipGeo, linenMat);
    hip.position.y = 0.92 * scaleY;
    hip.castShadow = true;
    torsoGroup.add(hip);

    // 5. Mid-Thigh Base Termination Cap
    const baseCapGeo = new THREE.CylinderGeometry(0.235 * scaleHip, 0.225 * scaleHip, 0.04 * scaleY, 36);
    baseCapGeo.scale(1.16 * scaleHip, 1, 0.86 * scaleHip);
    const baseCap = new THREE.Mesh(baseCapGeo, goldTrimMat);
    baseCap.position.y = 0.74 * scaleY;
    torsoGroup.add(baseCap);

    // --------------------------------------------------------
    // B. Tailor's Seam Ribbon Lines (Grosgrain Princess Lines & Center Plumb)
    // --------------------------------------------------------
    // Center Front Vertical Seam Line
    const cfSeamGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.86 * scaleY, 12);
    const cfSeam = new THREE.Mesh(cfSeamGeo, seamTapeMat);
    cfSeam.position.set(0, 1.18 * scaleY, 0.205 * scaleChest);
    torsoGroup.add(cfSeam);

    // Horizontal Waist Measurement Ribbon Tape
    const waistTapeGeo = new THREE.TorusGeometry(0.185 * scaleWaist, 0.005, 12, 48);
    waistTapeGeo.scale(1.12, 0.84, 1);
    const waistTape = new THREE.Mesh(waistTapeGeo, seamTapeMat);
    waistTape.rotation.x = Math.PI / 2;
    waistTape.position.y = 1.07 * scaleY;
    torsoGroup.add(waistTape);

    // Princess Seams (Curving over bust)
    for (const side of [-1, 1]) {
        const pSeamGeo = new THREE.CylinderGeometry(0.0025, 0.0025, 0.78 * scaleY, 12);
        const pSeam = new THREE.Mesh(pSeamGeo, seamTapeMat);
        pSeam.position.set(side * 0.10 * scaleChest, 1.22 * scaleY, 0.185 * scaleChest);
        pSeam.rotation.z = side * 0.06;
        torsoGroup.add(pSeam);
    }

    avatarGroup.add(torsoGroup);

    // --------------------------------------------------------
    // C. Heavy Cast-Iron & Turned Walnut Atelier Pedestal Stand
    // --------------------------------------------------------
    const standGroup = new THREE.Group();

    // Turned Walnut Collar Under Torso
    const woodCollarGeo = new THREE.CylinderGeometry(0.075, 0.055, 0.08 * scaleY, 32);
    const woodCollar = new THREE.Mesh(woodCollarGeo, walnutWoodMat);
    woodCollar.position.y = 0.69 * scaleY;
    standGroup.add(woodCollar);

    // Telescoping Polished Graphite Steel Pole
    const poleGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.68 * scaleY, 24);
    const pole = new THREE.Mesh(poleGeo, castIronMat);
    pole.position.y = 0.34 * scaleY;
    pole.castShadow = true;
    standGroup.add(pole);

    // Brass Height Adjustment Turn-Key / Wing Knob
    const knobGeo = new THREE.TorusGeometry(0.024, 0.006, 12, 24);
    const knob = new THREE.Mesh(knobGeo, goldTrimMat);
    knob.position.set(0.022, 0.38 * scaleY, 0);
    knob.rotation.y = Math.PI / 2;
    standGroup.add(knob);

    // Heavy Cast-Iron Tripod Base Hub
    const hubGeo = new THREE.CylinderGeometry(0.075, 0.095, 0.06, 24);
    const hub = new THREE.Mesh(hubGeo, castIronMat);
    hub.position.y = 0.08;
    hub.castShadow = true;
    standGroup.add(hub);

    // 3 Gracefully Arched Claw Legs with Brass Casters
    for (let i = 0; i < 3; i++) {
        const legAngle = (i * Math.PI * 2) / 3;
        const legGroup = new THREE.Group();

        const legGeo = new THREE.CylinderGeometry(0.014, 0.018, 0.38, 16);
        const leg = new THREE.Mesh(legGeo, castIronMat);
        leg.rotation.z = Math.PI / 2.7;
        leg.position.set(0.18, 0.035, 0);
        leg.castShadow = true;
        legGroup.add(leg);

        // Brass Caster Wheel
        const wheelGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.014, 16);
        const wheel = new THREE.Mesh(wheelGeo, goldTrimMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(0.34, 0.018, 0);
        legGroup.add(wheel);

        legGroup.rotation.y = legAngle;
        standGroup.add(legGroup);
    }

    avatarGroup.add(standGroup);

    // Apply shadow properties across all avatar parts
    avatarGroup.traverse(c => {
        if (c.isMesh) {
            c.castShadow = true;
            c.receiveShadow = true;
        }
    });

    scene.add(avatarGroup);

    // Ensure display mode visibility is respected
    if (currentDisplayMode === 'human' && humanPersonModel) {
        avatarGroup.visible = false;
    } else {
        avatarGroup.visible = true;
    }
}

// ============================================================
// 5. PHYSICAL PBR MATERIAL CREATOR (SILK • VELVET • WOOL • LEATHER)
// ============================================================
export function createPBRFabricMaterial(conf) {
    const col = (conf && conf.color) ? conf.color : '#00F5FF';
    const fabricType = (conf && conf.fabric) ? conf.fabric : 'Silk';
    const patternType = (conf && conf.pattern) ? conf.pattern : 'Plain';

    let patternMap = null;
    if (patternType && patternType !== 'Plain') {
        patternMap = generateProceduralFabricTexture(patternType, col, '#ffffff');
    }

    let roughness = 0.25;
    let metalness = 0.12;
    let clearcoat = 0.5;
    let clearcoatRoughness = 0.15;
    let sheen = 0.8;
    let sheenRoughness = 0.25;
    let sheenColor = new THREE.Color(col);

    switch (fabricType) {
        case 'Silk':
        case 'Satin':
        case 'Mulberry Silk':
            roughness = 0.18;
            metalness = 0.18;
            clearcoat = 0.75;
            clearcoatRoughness = 0.12;
            sheen = 1.0;
            sheenRoughness = 0.2;
            sheenColor = new THREE.Color(0xffffff);
            break;

        case 'Velvet':
        case 'Royal Velvet':
            roughness = 0.88;
            metalness = 0.05;
            clearcoat = 0.0;
            sheen = 1.0;
            sheenRoughness = 0.45;
            sheenColor = new THREE.Color(col).offsetHSL(0, 0.1, 0.15);
            break;

        case 'Wool':
        case 'Cashmere':
        case 'Italian Wool':
            roughness = 0.78;
            metalness = 0.04;
            clearcoat = 0.0;
            sheen = 0.3;
            break;

        case 'Leather':
        case 'Latex':
            roughness = 0.14;
            metalness = 0.35;
            clearcoat = 1.0;
            clearcoatRoughness = 0.06;
            sheen = 0.4;
            break;

        case 'Linen':
        case 'Cotton':
            roughness = 0.86;
            metalness = 0.02;
            clearcoat = 0.0;
            sheen = 0.2;
            break;

        case 'Techwear':
        case 'Carbon':
            roughness = 0.32;
            metalness = 0.75;
            clearcoat = 0.4;
            sheen = 0.5;
            break;

        default:
            roughness = 0.35;
            metalness = 0.15;
            clearcoat = 0.3;
            sheen = 0.6;
    }

    return new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(col),
        map: patternMap,
        normalMap: fabricNormalMap,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: roughness,
        metalness: metalness,
        clearcoat: clearcoat,
        clearcoatRoughness: clearcoatRoughness,
        sheen: sheen,
        sheenRoughness: sheenRoughness,
        sheenColor: sheenColor,
        side: THREE.DoubleSide
    });
}

// ============================================================
// 6. REALISTIC 3D COUTURE GARMENT BUILDERS
// ============================================================
export function updateModel(config) {
    if (!scene) return;
    if (clothingGroup) scene.remove(clothingGroup);
    if (explodedGroup) scene.remove(explodedGroup);

    clothingGroup = new THREE.Group();
    explodedGroup = new THREE.Group();

    const conf = config || (state ? state.config : { category: 'dress', fabric: 'Silk', color: '#00F5FF' });
    const m = state ? state.measurements : { height: 174, shoulder: 44, chest: 96, waist: 78, hip: 98 };

    const scaleY = (m.height || 174) / 170;
    const scaleShoulder = (m.shoulder || 44) / 42;
    const scaleChest = (m.chest || 96) / 94;
    const scaleWaist = (m.waist || 78) / 80;
    const scaleHip = (m.hip || 98) / 96;

    const mainMaterial = createPBRFabricMaterial(conf);
    const category = (conf.category || conf.type || 'dress').toLowerCase();

    if (category.includes('gown') || category.includes('dress') || category === 'haute') {
        buildLuxuryHauteGown(conf, mainMaterial, scaleY, scaleChest, scaleWaist, scaleHip);
    } else if (category.includes('suit') || category.includes('tuxedo')) {
        buildBespokeItalianSuit(conf, mainMaterial, scaleY, scaleShoulder, scaleChest, scaleWaist, scaleHip);
    } else if (category.includes('sherwani')) {
        buildRoyalSherwaniCoat(conf, mainMaterial, scaleY, scaleShoulder, scaleChest, scaleWaist, scaleHip);
    } else if (category.includes('jacket') || category.includes('techwear')) {
        buildTechwearUtilityJacket(conf, mainMaterial, scaleY, scaleShoulder, scaleChest, scaleWaist);
    } else if (category.includes('hoodie') || category.includes('streetwear')) {
        buildLuxuryStreetwearHoodie(conf, mainMaterial, scaleY, scaleShoulder, scaleChest, scaleWaist);
    } else if (category.includes('kurta')) {
        buildRoyalEthnicKurta(conf, mainMaterial, scaleY, scaleShoulder, scaleChest, scaleWaist, scaleHip);
    } else {
        buildLuxuryHauteGown(conf, mainMaterial, scaleY, scaleChest, scaleWaist, scaleHip);
    }

    if (customDecalMesh) {
        clothingGroup.add(customDecalMesh);
    }

    clothingGroup.traverse(c => {
        if (c.isMesh) {
            c.castShadow = true;
            c.receiveShadow = true;
        }
    });

    scene.add(clothingGroup);
    applyPersonGarmentColor(conf.color);
}

// ------------------------------------------------------------
// A. HAUTE EVENING GOWN (CORSET BODICE + UNDULATING PLEATED SKIRT)
// ------------------------------------------------------------
function buildLuxuryHauteGown(conf, mat, sy, sc, sw, sh) {
    const gownGroup = new THREE.Group();

    // 1. Flowing, Undulating Pleated Floor-Length Skirt
    const skirtHeight = 0.98 * sy;
    const radialSegs = 64;
    const heightSegs = 32;
    const skirtGeo = new THREE.CylinderGeometry(0.185 * sw, 0.64 * sh, skirtHeight, radialSegs, heightSegs, true);
    
    const pos = skirtGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const flareProgress = (0.49 * sy - y) / skirtHeight;
        if (flareProgress > 0.05) {
            const x = pos.getX(i);
            const z = pos.getZ(i);
            const angle = Math.atan2(z, x);
            const radius = Math.sqrt(x * x + z * z);
            const wave = (Math.sin(angle * 10) * 0.042 + Math.sin(angle * 20) * 0.014) * Math.pow(flareProgress, 1.2);
            const newR = radius + wave;
            pos.setX(i, Math.cos(angle) * newR);
            pos.setZ(i, Math.sin(angle) * newR);
        }
    }
    skirtGeo.computeVertexNormals();

    const skirt = new THREE.Mesh(skirtGeo, mat);
    skirt.position.y = 0.54 * sy;
    gownGroup.add(skirt);

    // 2. Sculpted Sweetheart Bodice / Corset with Boning Lines
    const bodiceGeo = new THREE.CylinderGeometry(0.235 * sc, 0.18 * sw, 0.44 * sy, 36, 16, true);
    bodiceGeo.scale(1.15 * sc, 1, 0.88 * sc);
    const bodice = new THREE.Mesh(bodiceGeo, mat);
    bodice.position.y = 1.25 * sy;
    gownGroup.add(bodice);

    // Sweetheart Neckline Curved Border Trim
    const sweetHeartGeo = new THREE.TorusGeometry(0.22 * sc, 0.012, 16, 48, Math.PI * 1.3);
    const goldAccMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.2, metalness: 0.95 });
    const sweetHeartBorder = new THREE.Mesh(sweetHeartGeo, goldAccMat);
    sweetHeartBorder.rotation.x = Math.PI / 2.1;
    sweetHeartBorder.rotation.z = Math.PI / 1.15;
    sweetHeartBorder.position.set(0, 1.48 * sy, 0.05 * sc);
    gownGroup.add(sweetHeartBorder);

    // French Corset Boning Strips
    for (let b = -3; b <= 3; b++) {
        if (b === 0) continue;
        const boneAngle = b * 0.22;
        const boneGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.42 * sy, 12);
        const boneMesh = new THREE.Mesh(boneGeo, goldAccMat);
        boneMesh.position.set(Math.sin(boneAngle) * 0.21 * sc, 1.25 * sy, Math.cos(boneAngle) * 0.18 * sc);
        gownGroup.add(boneMesh);
    }

    // 3. Tailored Silk Waist Sash with Polished Gold Buckle
    const sashGeo = new THREE.CylinderGeometry(0.186 * sw, 0.186 * sw, 0.065 * sy, 36);
    sashGeo.scale(1.14, 1, 0.86);
    const sash = new THREE.Mesh(sashGeo, goldAccMat);
    sash.position.y = 1.05 * sy;
    gownGroup.add(sash);

    const buckleGeo = new THREE.BoxGeometry(0.045, 0.04, 0.015);
    const buckle = new THREE.Mesh(buckleGeo, goldAccMat);
    buckle.position.set(0, 1.05 * sy, 0.19 * sw);
    gownGroup.add(buckle);

    // 4. Translucent Silk Chiffon Shoulder Wrap / Stole
    const stoleGeo = new THREE.TorusGeometry(0.32 * sc, 0.05 * sy, 16, 48, Math.PI * 1.4);
    const stoleMat = new THREE.MeshPhysicalMaterial({
        color: mat.color,
        roughness: 0.3,
        transmission: 0.65,
        opacity: 0.75,
        transparent: true,
        sheen: 1.0,
        sheenColor: new THREE.Color(0xffffff)
    });
    const stole = new THREE.Mesh(stoleGeo, stoleMat);
    stole.rotation.x = Math.PI / 2.2;
    stole.rotation.z = Math.PI / 1.1;
    stole.position.set(0, 1.48 * sy, -0.02);
    gownGroup.add(stole);

    // 5. Try attaching photorealistic Corset GLB model if loaded
    loadPhotorealisticCorset(gownGroup, sy, conf ? conf.color : '#00F5FF');

    clothingGroup.add(gownGroup);
}

// Helper to load high-resolution Corset GLTF asset
function loadPhotorealisticCorset(parentGroup, sy, colorHex) {
    gltfLoader.load(
        '/corset.glb',
        (gltf) => {
            const corset = gltf.scene;
            corset.scale.set(8.5, 8.5, 8.5);
            corset.position.set(0, 0.98 * sy, 0);

            const color = new THREE.Color(colorHex);
            corset.traverse(c => {
                if (c.isMesh) {
                    c.castShadow = true;
                    c.receiveShadow = true;
                    if (c.material) {
                        c.material = c.material.clone();
                        c.material.color = color;
                        c.material.needsUpdate = true;
                    }
                }
            });
            corsetModelInstance = corset;
            parentGroup.add(corset);
        },
        undefined,
        () => {}
    );
}

// ------------------------------------------------------------
// B. BESPOKE ITALIAN SUIT & TUXEDO
// ------------------------------------------------------------
function buildBespokeItalianSuit(conf, mat, sy, ssh, sc, sw, sh) {
    const suitGroup = new THREE.Group();

    const jacketGeo = new THREE.CylinderGeometry(0.265 * ssh, 0.25 * sw, 0.74 * sy, 36);
    jacketGeo.scale(1.22 * sc, 1, 0.90 * sc);
    const jacket = new THREE.Mesh(jacketGeo, mat);
    jacket.position.y = 1.22 * sy;
    suitGroup.add(jacket);

    for (const side of [-1, 1]) {
        const padGeo = new THREE.SphereGeometry(0.09 * ssh, 24, 16);
        padGeo.scale(1.3, 0.45, 0.95);
        const pad = new THREE.Mesh(padGeo, mat);
        pad.position.set(side * 0.28 * ssh, 1.54 * sy, 0);
        suitGroup.add(pad);
    }

    const lapelMat = new THREE.MeshStandardMaterial({
        color: 0x0c0f18,
        roughness: 0.18,
        metalness: 0.4
    });

    const lapelLGeo = new THREE.BoxGeometry(0.08, 0.44 * sy, 0.025);
    lapelLGeo.rotateZ(0.22);
    const lapelL = new THREE.Mesh(lapelLGeo, lapelMat);
    lapelL.position.set(-0.11 * sc, 1.34 * sy, 0.205 * sc);
    suitGroup.add(lapelL);

    const lapelRGeo = new THREE.BoxGeometry(0.08, 0.44 * sy, 0.025);
    lapelRGeo.rotateZ(-0.22);
    const lapelR = new THREE.Mesh(lapelRGeo, lapelMat);
    lapelR.position.set(0.11 * sc, 1.34 * sy, 0.205 * sc);
    suitGroup.add(lapelR);

    const pocketGeo = new THREE.BoxGeometry(0.085, 0.016, 0.02);
    const pocket = new THREE.Mesh(pocketGeo, lapelMat);
    pocket.position.set(-0.14 * sc, 1.38 * sy, 0.205 * sc);
    suitGroup.add(pocket);

    const squareGeo = new THREE.ConeGeometry(0.035, 0.045, 3);
    const squareMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
    const pocketSquare = new THREE.Mesh(squareGeo, squareMat);
    pocketSquare.rotation.z = Math.PI / 1.1;
    pocketSquare.position.set(-0.14 * sc, 1.41 * sy, 0.21 * sc);
    suitGroup.add(pocketSquare);

    const buttonMat = new THREE.MeshStandardMaterial({ color: 0x111319, roughness: 0.2, metalness: 0.3 });
    for (let b = 0; b < 2; b++) {
        const btnGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.008, 16);
        const btn = new THREE.Mesh(btnGeo, buttonMat);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(0, (1.18 - b * 0.12) * sy, 0.225 * sc);
        suitGroup.add(btn);
    }

    buildTailoredSleeves(suitGroup, mat, sy, ssh, true);

    for (const side of [-1, 1]) {
        const legGroup = new THREE.Group();
        const trouserGeo = new THREE.CylinderGeometry(0.115, 0.085, 0.84 * sy, 32);
        trouserGeo.scale(1.15, 1, 0.95);
        const trouser = new THREE.Mesh(trouserGeo, mat);
        trouser.position.set(0, 0.44 * sy, 0);
        legGroup.add(trouser);

        const creaseGeo = new THREE.CylinderGeometry(0.002, 0.002, 0.84 * sy, 8);
        const crease = new THREE.Mesh(creaseGeo, lapelMat);
        crease.position.set(0, 0.44 * sy, 0.105);
        legGroup.add(crease);

        legGroup.position.x = side * 0.12 * sw;
        suitGroup.add(legGroup);
    }

    clothingGroup.add(suitGroup);
}

// ------------------------------------------------------------
// C. ROYAL EMBROIDERED SHERWANI
// ------------------------------------------------------------
function buildRoyalSherwaniCoat(conf, mat, sy, ssh, sc, sw, sh) {
    const sherwaniGroup = new THREE.Group();

    const coatGeo = new THREE.CylinderGeometry(0.26 * ssh, 0.38 * sh, 1.18 * sy, 36);
    coatGeo.scale(1.2 * sc, 1, 0.88 * sc);
    const coat = new THREE.Mesh(coatGeo, mat);
    coat.position.y = 0.98 * sy;
    sherwaniGroup.add(coat);

    const goldCollarMat = new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        roughness: 0.25,
        metalness: 0.95
    });
    const collarGeo = new THREE.CylinderGeometry(0.095 * sc, 0.105 * sc, 0.08 * sy, 32, 1, true);
    const collar = new THREE.Mesh(collarGeo, goldCollarMat);
    collar.position.y = 1.60 * sy;
    sherwaniGroup.add(collar);

    const placketGeo = new THREE.PlaneGeometry(0.05, 1.10 * sy);
    const placket = new THREE.Mesh(placketGeo, goldCollarMat);
    placket.position.set(0, 1.02 * sy, 0.235 * sc);
    sherwaniGroup.add(placket);

    for (let i = 0; i < 9; i++) {
        const btnGeo = new THREE.SphereGeometry(0.012, 16, 16);
        const btn = new THREE.Mesh(btnGeo, goldCollarMat);
        btn.position.set(0, (1.48 - i * 0.065) * sy, 0.245 * sc);
        sherwaniGroup.add(btn);
    }

    const stoleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.24 * ssh, 1.55 * sy, 0.05),
        new THREE.Vector3(-0.18 * ssh, 1.35 * sy, 0.22),
        new THREE.Vector3(-0.16 * ssh, 0.95 * sy, 0.25),
        new THREE.Vector3(-0.18 * ssh, 0.55 * sy, 0.28)
    ]);
    const stoleGeo = new THREE.TubeGeometry(stoleCurve, 32, 0.055, 16, false);
    const stole = new THREE.Mesh(stoleGeo, goldCollarMat);
    sherwaniGroup.add(stole);

    buildTailoredSleeves(sherwaniGroup, mat, sy, ssh, true);

    clothingGroup.add(sherwaniGroup);
}

// ------------------------------------------------------------
// D. TECHWEAR / CYBERPUNK UTILITY JACKET
// ------------------------------------------------------------
function buildTechwearUtilityJacket(conf, mat, sy, ssh, sc, sw) {
    const techGroup = new THREE.Group();

    const jacketGeo = new THREE.CylinderGeometry(0.275 * ssh, 0.265 * sw, 0.78 * sy, 36);
    jacketGeo.scale(1.24 * sc, 1, 0.95 * sc);
    const jacket = new THREE.Mesh(jacketGeo, mat);
    jacket.position.y = 1.20 * sy;
    techGroup.add(jacket);

    const collarGeo = new THREE.CylinderGeometry(0.12 * sc, 0.135 * sc, 0.14 * sy, 32, 1, true);
    const collar = new THREE.Mesh(collarGeo, mat);
    collar.position.y = 1.60 * sy;
    techGroup.add(collar);

    const zipGeo = new THREE.PlaneGeometry(0.024, 0.78 * sy);
    const zipMat = new THREE.MeshBasicMaterial({ color: 0x00F5FF, side: THREE.DoubleSide });
    const zip = new THREE.Mesh(zipGeo, zipMat);
    zip.position.set(0, 1.20 * sy, 0.255 * sc);
    techGroup.add(zip);

    const buckleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.9 });
    for (const side of [-1, 1]) {
        const pocketGeo = new THREE.BoxGeometry(0.10, 0.12, 0.035);
        const pocket = new THREE.Mesh(pocketGeo, mat);
        pocket.position.set(side * 0.14 * sc, 1.26 * sy, 0.245 * sc);
        techGroup.add(pocket);

        const strapGeo = new THREE.BoxGeometry(0.22, 0.028, 0.012);
        const strap = new THREE.Mesh(strapGeo, buckleMat);
        strap.position.set(side * 0.12 * sc, 1.36 * sy, 0.25 * sc);
        techGroup.add(strap);
    }

    buildTailoredSleeves(techGroup, mat, sy, ssh, true);

    clothingGroup.add(techGroup);
}

// ------------------------------------------------------------
// E. LUXURY STREETWEAR HOODIE
// ------------------------------------------------------------
function buildLuxuryStreetwearHoodie(conf, mat, sy, ssh, sc, sw) {
    const hoodieGroup = new THREE.Group();

    const bodyGeo = new THREE.CylinderGeometry(0.285 * ssh, 0.275 * sw, 0.82 * sy, 36);
    bodyGeo.scale(1.22 * sc, 1, 0.95 * sc);
    const body = new THREE.Mesh(bodyGeo, mat);
    body.position.y = 1.18 * sy;
    hoodieGroup.add(body);

    const hoodGeo = new THREE.SphereGeometry(0.25 * sc, 32, 24, 0, Math.PI * 2, 0, Math.PI / 1.4);
    const hood = new THREE.Mesh(hoodGeo, mat);
    hood.rotation.x = -0.35;
    hood.position.set(0, 1.62 * sy, -0.05);
    hoodieGroup.add(hood);

    const pouchGeo = new THREE.BoxGeometry(0.32 * sc, 0.22 * sy, 0.04);
    const pouch = new THREE.Mesh(pouchGeo, mat);
    pouch.position.set(0, 1.04 * sy, 0.24 * sc);
    hoodieGroup.add(pouch);

    buildTailoredSleeves(hoodieGroup, mat, sy, ssh, true);

    clothingGroup.add(hoodieGroup);
}

// ------------------------------------------------------------
// F. ROYAL ETHNIC KURTA
// ------------------------------------------------------------
function buildRoyalEthnicKurta(conf, mat, sy, ssh, sc, sw, sh) {
    const kurtaGroup = new THREE.Group();

    const kurtaGeo = new THREE.CylinderGeometry(0.255 * ssh, 0.34 * sh, 1.08 * sy, 36);
    kurtaGeo.scale(1.18 * sc, 1, 0.88 * sc);
    const kurta = new THREE.Mesh(kurtaGeo, mat);
    kurta.position.y = 1.05 * sy;
    kurtaGroup.add(kurta);

    const placketGeo = new THREE.PlaneGeometry(0.042, 0.42 * sy);
    const placketMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.9, side: THREE.DoubleSide });
    const placket = new THREE.Mesh(placketGeo, placketMat);
    placket.position.set(0, 1.36 * sy, 0.225 * sc);
    kurtaGroup.add(placket);

    buildTailoredSleeves(kurtaGroup, mat, sy, ssh, true);

    clothingGroup.add(kurtaGroup);
}

function buildTailoredSleeves(parentGroup, mat, sy, ssh, isFull) {
    for (const side of [-1, 1]) {
        const upperLen = 0.32 * sy;
        const upperGeo = new THREE.CylinderGeometry(0.082 * ssh, 0.068 * ssh, upperLen, 24);
        const upper = new THREE.Mesh(upperGeo, mat);
        upper.position.set(side * 0.32 * ssh, 1.36 * sy, 0);
        upper.rotation.z = -side * 0.16;
        parentGroup.add(upper);

        if (isFull) {
            const lowerLen = 0.34 * sy;
            const lowerGeo = new THREE.CylinderGeometry(0.068 * ssh, 0.055 * ssh, lowerLen, 24);
            const lower = new THREE.Mesh(lowerGeo, mat);
            lower.position.set(side * 0.37 * ssh, 1.06 * sy, 0.02);
            lower.rotation.z = -side * 0.09;
            parentGroup.add(lower);

            const cuffGeo = new THREE.CylinderGeometry(0.058 * ssh, 0.058 * ssh, 0.04, 24);
            const cuffMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 });
            const cuff = new THREE.Mesh(cuffGeo, cuffMat);
            cuff.position.set(side * 0.39 * ssh, 0.88 * sy, 0.03);
            parentGroup.add(cuff);
        }
    }
}

// ============================================================
// 7. RIGGED HUMAN MODEL LOADER & REALISTIC SKIN SHADING
// ============================================================
export function loadReal3DPersonModel() {
    if (!scene) return;

    gltfLoader.load(
        '/model.glb',
        (gltf) => {
            if (humanPersonModel) {
                scene.remove(humanPersonModel);
            }
            humanPersonModel = gltf.scene;

            const box = new THREE.Box3().setFromObject(humanPersonModel);
            const size = new THREE.Vector3();
            box.getSize(size);
            const scaleFactor = 1.74 / (size.y || 1);
            humanPersonModel.scale.set(scaleFactor, scaleFactor, scaleFactor);

            const newBox = new THREE.Box3().setFromObject(humanPersonModel);
            humanPersonModel.position.set(0, 0.05 - newBox.min.y, 0);

            humanPersonModel.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;

                    const childName = (child.name || '').toLowerCase();

                    if (childName.includes('joint') || childName.includes('beta_joint')) {
                        child.visible = false;
                        return;
                    }

                    if (child.material) {
                        child.material = new THREE.MeshStandardMaterial({
                            color: new THREE.Color(0xd8b498),
                            roughness: 0.58,
                            metalness: 0.08,
                            skinning: true
                        });
                    }
                }
            });

            if (gltf.animations && gltf.animations.length > 0) {
                animationMixer = new THREE.AnimationMixer(humanPersonModel);
                const idleAnim = gltf.animations.find(a => a.name.toLowerCase().includes('idle')) || gltf.animations[0];
                if (idleAnim) {
                    const action = animationMixer.clipAction(idleAnim);
                    action.play();
                }
            }

            humanPersonModel.visible = (currentDisplayMode === 'human');
            scene.add(humanPersonModel);
        },
        undefined,
        (err) => {
            console.warn('Real human model GLB fallback:', err);
        }
    );
}

export function toggle3DDisplayMode(mode) {
    currentDisplayMode = mode || (currentDisplayMode === 'atelier' ? 'human' : 'atelier');

    if (currentDisplayMode === 'human') {
        if (avatarGroup) avatarGroup.visible = false;
        if (humanPersonModel) humanPersonModel.visible = true;
    } else {
        if (avatarGroup) avatarGroup.visible = true;
        if (humanPersonModel) humanPersonModel.visible = false;
    }

    document.querySelectorAll('[id^="step2-mode-"]').forEach(btn => {
        btn.classList.toggle('active', btn.id === `step2-mode-${currentDisplayMode}`);
    });
}

// ============================================================
// 8. LIVE GARMENT COLOR CONTROLLER
// ============================================================
export function applyPersonGarmentColor(hex) {
    if (!hex) return;
    const color = new THREE.Color(hex);

    if (clothingGroup) {
        clothingGroup.traverse(child => {
            if (child.isMesh && child.material) {
                const matCol = child.material.color;
                if (matCol && !child.material.metalness || child.material.metalness < 0.8) {
                    child.material.color = color;
                    if (child.material.sheenColor) {
                        child.material.sheenColor = color.clone().offsetHSL(0, 0, 0.2);
                    }
                    child.material.needsUpdate = true;
                }
            }
        });
    }

    if (corsetModelInstance) {
        corsetModelInstance.traverse(child => {
            if (child.isMesh && child.material) {
                child.material.color = color;
                child.material.needsUpdate = true;
            }
        });
    }
}

// ============================================================
// 9. PROCEDURAL PBR PATTERN TEXTURE SYNTHESIS
// ============================================================
export function generateProceduralFabricTexture(patternType, primaryColorHex, accentColorHex = '#ffffff') {
    const key = `${patternType}_${primaryColorHex}_${accentColorHex}`;
    if (patternTextureCache[key]) {
        return patternTextureCache[key];
    }

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = primaryColorHex;
    ctx.fillRect(0, 0, 512, 512);

    switch (patternType) {
        case 'Geometric':
        case 'Cyber Grid':
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = 'rgba(0, 245, 255, 0.4)';
            for (let i = 0; i <= 512; i += 32) {
                ctx.beginPath();
                ctx.moveTo(i, 0); ctx.lineTo(i, 512);
                ctx.moveTo(0, i); ctx.lineTo(512, i);
                ctx.stroke();
            }
            break;

        case 'Striped':
        case 'Pinstripe':
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
            for (let x = 0; x < 512; x += 24) {
                ctx.beginPath();
                ctx.moveTo(x, 0); ctx.lineTo(x, 512);
                ctx.stroke();
            }
            break;

        case 'Embroidered':
        case 'Gold Zari':
            ctx.strokeStyle = 'rgba(212, 175, 55, 0.85)';
            ctx.lineWidth = 2.0;
            for (let y = 30; y < 512; y += 80) {
                for (let x = 30; x < 512; x += 80) {
                    ctx.beginPath();
                    ctx.arc(x, y, 16, 0, Math.PI * 2);
                    ctx.stroke();
                }
            }
            break;

        case 'Plain':
        default:
            break;
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(4, 4);
    patternTextureCache[key] = texture;
    return texture;
}

// ============================================================
// 10. EXPLODED FABRIC LAYER VIEW
// ============================================================
export function toggleExplodedView() {
    isExploded = !isExploded;
    if (!clothingGroup) return;

    let index = 0;
    clothingGroup.traverse(c => {
        if (c.isMesh) {
            index++;
            const targetZ = isExploded ? (index % 2 === 0 ? 0.35 : -0.35) : 0;
            const targetX = isExploded ? (index % 3 === 0 ? 0.30 : -0.30) : 0;
            c.position.z += targetZ;
            c.position.x += targetX;
        }
    });
}

// ============================================================
// 11. CAMERA VIEW PRESETS & CONTROLS
// ============================================================
export function setCameraPreset(preset) {
    if (!camera || !controls) return;

    controls.autoRotate = false;

    switch (preset) {
        case 'front':
            camera.position.set(0, 1.35, 3.8);
            controls.target.set(0, 1.1, 0);
            break;
        case 'hero':
            camera.position.set(1.4, 1.45, 3.4);
            controls.target.set(0, 1.05, 0);
            break;
        case 'side':
            camera.position.set(3.5, 1.35, 0);
            controls.target.set(0, 1.1, 0);
            break;
        case 'back':
            camera.position.set(0, 1.35, -3.8);
            controls.target.set(0, 1.1, 0);
            break;
        case 'close':
            camera.position.set(0.35, 1.35, 1.25);
            controls.target.set(0, 1.30, 0);
            break;
        case 'turntable':
            turntableActive = !turntableActive;
            controls.autoRotate = turntableActive;
            break;
    }
    controls.update();
}

export function selectCameraPreset(preset) {
    setCameraPreset(preset);
    if (preset !== 'turntable') {
        document.querySelectorAll('.hud-icon-btn').forEach(btn => {
            const onclickAttr = btn.getAttribute('onclick') || '';
            if (onclickAttr.includes(`'${preset}'`)) {
                btn.classList.add('active');
            } else if (!onclickAttr.includes('turntable')) {
                btn.classList.remove('active');
            }
        });
    }
}

// ============================================================
// 12. 4K SNAPSHOT & CUSTOM DECAL ATTACHMENT
// ============================================================
export function capture4KSnapshot() {
    if (!renderer || !scene || !camera) return null;
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png', 1.0);
}

export function placeDecalOnGarment(imageUrl) {
    if (!imageUrl) return;
    textureLoader.load(imageUrl, (tex) => {
        if (customDecalMesh && clothingGroup) {
            clothingGroup.remove(customDecalMesh);
        }
        const decalGeo = new THREE.PlaneGeometry(0.18, 0.18);
        const decalMat = new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            side: THREE.DoubleSide
        });
        customDecalMesh = new THREE.Mesh(decalGeo, decalMat);
        customDecalMesh.position.set(0, 1.32, 0.22);
        if (clothingGroup) {
            clothingGroup.add(customDecalMesh);
        }
    });
}

// ============================================================
// 13. RENDER LOOP
// ============================================================
function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();
    if (animationMixer) animationMixer.update(delta);
    if (controls) controls.update();
    if (renderer && scene && camera) {
        renderer.render(scene, camera);
    }
}

if (typeof window !== 'undefined') {
    window.selectStudioLighting = selectStudioLighting;
    window.selectCameraPreset = selectCameraPreset;
    window.toggle3DDisplayMode = toggle3DDisplayMode;
}
