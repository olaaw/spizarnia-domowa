// ============================================================================
// Spiżarnia Domowa — Interactive 3D Pantry & Kitchen View (Three.js, lazy-loaded)
// ============================================================================

const THREE_CDN = "https://esm.sh/three@0.170.0";
const ORBIT_CDN = "https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js";

let threeModulesPromise = null;

async function loadThreeModules() {
  if (!threeModulesPromise) {
    threeModulesPromise = Promise.all([import(THREE_CDN), import(ORBIT_CDN)]).then(([THREE, orbitMod]) => ({
      THREE,
      OrbitControls: orbitMod.OrbitControls
    }));
  }
  return threeModulesPromise;
}

const ZONE_META = {
  lodowka: { icon: "❄️", name: "Lodówka", accent: 0x60a5fa, focusX: -1.85, focusY: 1.55, focusZ: 0.1 },
  zamrazarka: { icon: "🧊", name: "Zamrażarka", accent: 0x38bdf8, focusX: -1.85, focusY: 0.45, focusZ: 0.35 },
  kuchnia: { icon: "🥣", name: "Kuchnia", accent: 0x52b788, focusX: 0.05, focusY: 1.0, focusZ: 0.1 },
  spizarnia: { icon: "📦", name: "Spiżarnia", accent: 0xf59e0b, focusX: 2.05, focusY: 1.2, focusZ: 0.1 }
};

const DEFAULT_CAMERA_POS = { x: 0.2, y: 2.35, z: 5.75 };
const DEFAULT_TARGET = { x: 0.1, y: 1.12, z: 0.0 };

const ITEM_COLORS = [
  0x52b788, 0x60a5fa, 0xf59e0b, 0xef4444, 0xa78bfa, 0x34d399, 0xfbbf24, 0xfb7185, 0x38bdf8, 0xe2e8f0
];

export class Pantry3DScene {
  constructor(containerEl, { onSelectZone, initialZone = null, zoneStats = {} } = {}) {
    this.containerEl = containerEl;
    this.onSelectZone = onSelectZone || (() => {});
    this.activeZone = initialZone;
    this.zoneStats = zoneStats;
    this.disposed = false;
    this.rafId = null;
    this.resizeObserver = null;
    this.zones = {};
    this.clickableMeshes = [];
    this.labelEls = {};
    this.hoveredZone = null;
    this.pointerDownPos = null;
    this.desiredTarget = { ...DEFAULT_TARGET };
    this.desiredCamPos = null;
  }

  async init() {
    if (this.disposed || !this.containerEl) return;
    this.containerEl.innerHTML = `
      <div class="scene3d-loading">
        <div class="scene3d-spinner"></div>
        <span>Ładowanie widoku 3D kuchni i spiżarni...</span>
      </div>
    `;

    let THREE;
    let OrbitControls;
    try {
      const mods = await loadThreeModules();
      THREE = mods.THREE;
      OrbitControls = mods.OrbitControls;
    } catch (err) {
      if (this.disposed) return;
      this.containerEl.innerHTML = `
        <div class="scene3d-fallback">
          <div style="font-size:1.6rem; margin-bottom:6px;">🧊</div>
          <strong>Widok 3D wymaga chwilowego połączenia z internetem</strong>
          <p class="muted" style="margin:6px 0 0; font-size:0.84rem;">
            Nie udało się pobrać silnika 3D (jesteś offline). Możesz kliknąć jedną ze stref powyżej, aby podejrzeć produkty, lub przełączyć na Kategorie / Półki.
          </p>
        </div>
      `;
      return;
    }

    if (this.disposed) return;
    this.THREE = THREE;
    this.containerEl.innerHTML = "";

    const width = Math.max(280, this.containerEl.clientWidth || 640);
    const height = Math.max(280, this.containerEl.clientHeight || 400);

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111714);
    scene.fog = new THREE.Fog(0x111714, 9, 18);
    this.scene = scene;

    // Camera (pull back slightly on narrow mobile screens so all 4 furniture pieces fit)
    const aspect = width / height;
    const initialZ = aspect < 1.25 ? 7.6 : DEFAULT_CAMERA_POS.z;
    const camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 40);
    camera.position.set(DEFAULT_CAMERA_POS.x, DEFAULT_CAMERA_POS.y + (aspect < 1.25 ? 0.35 : 0), initialZ);
    this.camera = camera;

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    this.renderer = renderer;

    renderer.domElement.className = "scene3d-canvas";
    this.containerEl.appendChild(renderer.domElement);

    // Overlay container for projected 3D labels
    const labelsLayer = document.createElement("div");
    labelsLayer.className = "scene3d-labels-layer";
    this.containerEl.appendChild(labelsLayer);
    this.labelsLayer = labelsLayer;

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(DEFAULT_TARGET.x, DEFAULT_TARGET.y, DEFAULT_TARGET.z);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 3.2;
    controls.maxDistance = 8.6;
    controls.minPolarAngle = Math.PI * 0.18;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minAzimuthAngle = -Math.PI * 0.42;
    controls.maxAzimuthAngle = Math.PI * 0.42;
    controls.update();
    this.controls = controls;

    // Lights
    this._setupLights();
    // Room backdrop
    this._buildRoom();
    // 4 interactive furniture zones
    this._buildFridgeAndFreezer();
    this._buildKitchenCabinet();
    this._buildPantryRack();

    // Populate items & floating labels
    this._createLabels();
    this.updateStats(this.zoneStats);
    this.setActiveZone(this.activeZone, false);

    // Interaction
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    this._bindEvents();

    // Resize observer
    this.resizeObserver = new ResizeObserver(() => this._handleResize());
    this.resizeObserver.observe(this.containerEl);

    // Animation loop
    this.clock = new THREE.Clock();
    this._animate();
  }

  _setupLights() {
    const THREE = this.THREE;
    const hemi = new THREE.HemisphereLight(0xeef7f1, 0x1b221e, 0.95);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.35);
    keyLight.position.set(3.5, 6.2, 4.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.0;
    keyLight.shadow.camera.bottom = -2.0;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x8ecae6, 0.42);
    fillLight.position.set(-4.5, 3.0, 2.5);
    this.scene.add(fillLight);

    const accentWarm = new THREE.PointLight(0xffd6a5, 0.55, 7);
    accentWarm.position.set(0.1, 2.6, 1.4);
    this.scene.add(accentWarm);
  }

  _buildRoom() {
    const THREE = this.THREE;
    // Floor
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x1a221e, roughness: 0.85, metalness: 0.05 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.14, 5.2), floorMat);
    floor.position.set(0.1, -0.07, 0.5);
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Subtle floor tile grid accent
    const rugMat = new THREE.MeshStandardMaterial({ color: 0x222c27, roughness: 0.92 });
    const rug = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.02, 2.2), rugMat);
    rug.position.set(0.1, 0.01, 1.05);
    rug.receiveShadow = true;
    this.scene.add(rug);

    // Back wall
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x161d1a, roughness: 0.9 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(9.2, 3.6, 0.16), wallMat);
    backWall.position.set(0.1, 1.8, -0.78);
    backWall.receiveShadow = true;
    this.scene.add(backWall);

    // Decorative sage molding strip along the back wall
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x2d4a3c, roughness: 0.6 });
    const trim = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.06, 0.05), trimMat);
    trim.position.set(0.1, 2.75, -0.68);
    this.scene.add(trim);
  }

  _tagZone(object3d, zoneKey) {
    object3d.traverse((child) => {
      if (child.isMesh) {
        child.userData.zoneKey = zoneKey;
        this.clickableMeshes.push(child);
      }
    });
  }

  _buildFridgeAndFreezer() {
    const THREE = this.THREE;
    const baseX = -1.85;
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2b3438, roughness: 0.35, metalness: 0.55 });
    const innerMat = new THREE.MeshStandardMaterial({ color: 0xdbe7ee, roughness: 0.55 });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x39464c, roughness: 0.28, metalness: 0.62 });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbfe3ff,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.45
    });

    // --- UPPER: FRIDGE (lodowka) ---
    const fridgeGroup = new THREE.Group();
    fridgeGroup.position.set(baseX, 0.85, 0);

    // Hollow cabinet: back, left, right, top, bottom
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.56, 0.08), bodyMat);
    back.position.set(0, 0.78, -0.44);
    back.castShadow = true;
    back.receiveShadow = true;
    fridgeGroup.add(back);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.56, 0.96), bodyMat);
    leftWall.position.set(-0.54, 0.78, 0);
    leftWall.castShadow = true;
    fridgeGroup.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.56, 0.96), bodyMat);
    rightWall.position.set(0.54, 0.78, 0);
    rightWall.castShadow = true;
    fridgeGroup.add(rightWall);

    const topPanel = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 0.96), bodyMat);
    topPanel.position.set(0, 1.52, 0);
    topPanel.castShadow = true;
    fridgeGroup.add(topPanel);

    const botPanel = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.06, 0.96), bodyMat);
    botPanel.position.set(0, 0.03, 0);
    fridgeGroup.add(botPanel);

    // Bright interior liner
    const liner = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.42, 0.04), innerMat);
    liner.position.set(0, 0.78, -0.39);
    fridgeGroup.add(liner);

    // Glass shelves inside fridge
    const shelfYs = [0.42, 0.82, 1.18];
    shelfYs.forEach((sy) => {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.025, 0.76), glassMat);
      shelf.position.set(0, sy, -0.02);
      fridgeGroup.add(shelf);
    });

    // Interior LED light (intensifies when open)
    const fridgeLight = new THREE.PointLight(0xdff4ff, 0.1, 2.2);
    fridgeLight.position.set(0, 1.38, 0.05);
    fridgeGroup.add(fridgeLight);

    // Items container inside fridge
    const fridgeItemsGroup = new THREE.Group();
    fridgeGroup.add(fridgeItemsGroup);

    // Hinged door on left edge
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.57, 0.78, 0.48);
    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.14, 1.52, 0.07), doorMat);
    doorMesh.position.set(0.57, 0, 0.035);
    doorMesh.castShadow = true;
    doorMesh.receiveShadow = true;
    doorPivot.add(doorMesh);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.56, 0.05), handleMat);
    handle.position.set(1.03, -0.05, 0.09);
    doorPivot.add(handle);

    // Cool status LED bar on door
    const ledMat = new THREE.MeshStandardMaterial({ color: 0x60a5fa, emissive: 0x3b82f6, emissiveIntensity: 0.7 });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.01), ledMat);
    led.position.set(0.57, 0.58, 0.075);
    doorPivot.add(led);

    fridgeGroup.add(doorPivot);
    this.scene.add(fridgeGroup);
    this._tagZone(fridgeGroup, "lodowka");

    this.zones.lodowka = {
      group: fridgeGroup,
      doorPivot,
      light: fridgeLight,
      itemsGroup: fridgeItemsGroup,
      shelfYs: [0.07, 0.44, 0.84, 1.2],
      shelfWidth: 0.84,
      shelfDepth: 0.56,
      labelAnchor: new THREE.Vector3(baseX, 2.55, 0.1),
      highlightMat: doorMat,
      openProgress: 0
    };

    // --- LOWER: FREEZER DRAWER (zamrazarka) ---
    const freezerGroup = new THREE.Group();
    freezerGroup.position.set(baseX, 0, 0);

    const fShellMat = new THREE.MeshStandardMaterial({ color: 0x242e33, roughness: 0.4, metalness: 0.5 });
    const fShell = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.84, 0.96), fShellMat);
    fShell.position.set(0, 0.42, 0);
    fShell.castShadow = true;
    fShell.receiveShadow = true;
    freezerGroup.add(fShell);

    const drawerGroup = new THREE.Group();
    drawerGroup.position.set(0, 0.42, 0);

    const drawerFrontMat = new THREE.MeshStandardMaterial({ color: 0x33444f, roughness: 0.3, metalness: 0.55 });
    const drawerFront = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.78, 0.07), drawerFrontMat);
    drawerFront.position.set(0, 0, 0.515);
    drawerFront.castShadow = true;
    drawerGroup.add(drawerFront);

    const fHandle = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.045, 0.05), handleMat);
    fHandle.position.set(0, 0.24, 0.57);
    drawerGroup.add(fHandle);

    // Frosty accent line
    const frostLedMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.75 });
    const frostLed = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.01), frostLedMat);
    frostLed.position.set(0, -0.25, 0.555);
    drawerGroup.add(frostLed);

    // Drawer basket walls & bottom
    const basketMat = new THREE.MeshStandardMaterial({ color: 0xcbe9f9, roughness: 0.5, transparent: true, opacity: 0.82 });
    const bBottom = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.04, 0.8), basketMat);
    bBottom.position.set(0, -0.32, 0.08);
    drawerGroup.add(bBottom);
    const bLeft = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.8), basketMat);
    bLeft.position.set(-0.48, -0.15, 0.08);
    drawerGroup.add(bLeft);
    const bRight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.8), basketMat);
    bRight.position.set(0.48, -0.15, 0.08);
    drawerGroup.add(bRight);

    const freezerItemsGroup = new THREE.Group();
    freezerItemsGroup.position.set(0, -0.29, 0.08);
    drawerGroup.add(freezerItemsGroup);

    freezerGroup.add(drawerGroup);
    this.scene.add(freezerGroup);
    this._tagZone(freezerGroup, "zamrazarka");

    this.zones.zamrazarka = {
      group: freezerGroup,
      drawerGroup,
      itemsGroup: freezerItemsGroup,
      shelfYs: [0.02],
      shelfWidth: 0.82,
      shelfDepth: 0.6,
      labelAnchor: new THREE.Vector3(baseX, 0.55, 0.65),
      highlightMat: drawerFrontMat,
      openProgress: 0
    };
  }

  _buildKitchenCabinet() {
    const THREE = this.THREE;
    const baseX = 0.05;
    const cabGroup = new THREE.Group();
    cabGroup.position.set(baseX, 0, 0);

    const woodBodyMat = new THREE.MeshStandardMaterial({ color: 0x202d27, roughness: 0.7 });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x2a3d34, roughness: 0.55 });
    const counterMat = new THREE.MeshStandardMaterial({ color: 0x8b6b4d, roughness: 0.52 });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.3, metalness: 0.7 });
    const innerMat = new THREE.MeshStandardMaterial({ color: 0x35463e, roughness: 0.75 });

    // Lower cabinet hollow shell
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.02, 0.08), woodBodyMat);
    back.position.set(0, 0.51, -0.44);
    back.castShadow = true;
    cabGroup.add(back);

    const left = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.02, 0.92), woodBodyMat);
    left.position.set(-0.82, 0.51, 0);
    left.castShadow = true;
    cabGroup.add(left);

    const right = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.02, 0.92), woodBodyMat);
    right.position.set(0.82, 0.51, 0);
    right.castShadow = true;
    cabGroup.add(right);

    const bottom = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 0.92), woodBodyMat);
    bottom.position.set(0, 0.04, 0);
    cabGroup.add(bottom);

    const midShelf = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.04, 0.8), innerMat);
    midShelf.position.set(0, 0.52, -0.02);
    cabGroup.add(midShelf);

    // Warm oak countertop
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.09, 1.04), counterMat);
    counter.position.set(0, 1.065, 0.04);
    counter.castShadow = true;
    counter.receiveShadow = true;
    cabGroup.add(counter);

    // Upper spice wall shelf above countertop
    const upperShelf = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.06, 0.34), counterMat);
    upperShelf.position.set(0, 1.78, -0.34);
    upperShelf.castShadow = true;
    cabGroup.add(upperShelf);

    // Double hinged doors
    const leftDoorPivot = new THREE.Group();
    leftDoorPivot.position.set(-0.82, 0.52, 0.46);
    const lDoor = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.94, 0.05), doorMat);
    lDoor.position.set(0.4, 0, 0.025);
    lDoor.castShadow = true;
    leftDoorPivot.add(lDoor);
    const lKnob = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), handleMat);
    lKnob.position.set(0.72, 0.18, 0.07);
    leftDoorPivot.add(lKnob);
    cabGroup.add(leftDoorPivot);

    const rightDoorPivot = new THREE.Group();
    rightDoorPivot.position.set(0.82, 0.52, 0.46);
    const rDoor = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.94, 0.05), doorMat);
    rDoor.position.set(-0.4, 0, 0.025);
    rDoor.castShadow = true;
    rightDoorPivot.add(rDoor);
    const rKnob = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), handleMat);
    rKnob.position.set(-0.72, 0.18, 0.07);
    rightDoorPivot.add(rKnob);
    cabGroup.add(rightDoorPivot);

    const kitchenItemsGroup = new THREE.Group();
    cabGroup.add(kitchenItemsGroup);

    this.scene.add(cabGroup);
    this._tagZone(cabGroup, "kuchnia");

    this.zones.kuchnia = {
      group: cabGroup,
      leftDoorPivot,
      rightDoorPivot,
      itemsGroup: kitchenItemsGroup,
      shelfYs: [0.09, 0.55, 1.12, 1.82],
      shelfWidth: 1.4,
      shelfDepth: 0.45,
      labelAnchor: new THREE.Vector3(baseX, 2.18, -0.1),
      highlightMat: doorMat,
      openProgress: 0
    };
  }

  _buildPantryRack() {
    const THREE = this.THREE;
    const baseX = 2.05;
    const rackGroup = new THREE.Group();
    rackGroup.position.set(baseX, 0, 0);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x262d2a, roughness: 0.5, metalness: 0.4 });
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.62 });

    // 4 vertical metal posts
    const postPositions = [
      [-0.68, -0.36],
      [0.68, -0.36],
      [-0.68, 0.36],
      [0.68, 0.36]
    ];
    postPositions.forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.38, 0.06), frameMat);
      post.position.set(px, 1.19, pz);
      post.castShadow = true;
      rackGroup.add(post);
    });

    // 4 wooden shelves + top cap
    const shelfYs = [0.28, 0.86, 1.44, 2.02];
    shelfYs.forEach((sy) => {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.055, 0.78), shelfMat);
      plank.position.set(0, sy, 0);
      plank.castShadow = true;
      plank.receiveShadow = true;
      rackGroup.add(plank);
    });

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.04, 0.78), frameMat);
    topCap.position.set(0, 2.36, 0);
    rackGroup.add(topCap);

    const pantryItemsGroup = new THREE.Group();
    rackGroup.add(pantryItemsGroup);

    this.scene.add(rackGroup);
    this._tagZone(rackGroup, "spizarnia");

    this.zones.spizarnia = {
      group: rackGroup,
      itemsGroup: pantryItemsGroup,
      shelfYs: [0.31, 0.89, 1.47, 2.05],
      shelfWidth: 1.22,
      shelfDepth: 0.52,
      labelAnchor: new THREE.Vector3(baseX, 2.55, 0.05),
      highlightMat: shelfMat,
      baseZ: 0,
      openProgress: 0
    };
  }

  _populateZoneItems(zoneKey, count) {
    const THREE = this.THREE;
    const z = this.zones[zoneKey];
    if (!z || !z.itemsGroup) return;

    // Clear previous miniature items
    while (z.itemsGroup.children.length > 0) {
      const ch = z.itemsGroup.children.pop();
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material) ch.material.dispose();
    }

    // Represent up to 16 visual items cleanly across the zone's shelves
    const visualCount = Math.min(Math.max(count, 0), zoneKey === "zamrazarka" ? 8 : 16);
    if (visualCount === 0) return;

    const shelves = z.shelfYs;
    const perShelf = Math.ceil(visualCount / shelves.length);

    for (let i = 0; i < visualCount; i++) {
      const shelfIdx = Math.floor(i / perShelf) % shelves.length;
      const slotIdx = i % perShelf;
      const slotsOnThisShelf = Math.min(perShelf, visualCount - shelfIdx * perShelf);

      const xSpan = z.shelfWidth;
      const x =
        slotsOnThisShelf === 1
          ? 0
          : -xSpan / 2 + (slotIdx / Math.max(1, slotsOnThisShelf - 1)) * xSpan;
      const zOffset = ((i * 37) % 100) / 100 * (z.shelfDepth * 0.45) - z.shelfDepth * 0.22;
      const shelfY = shelves[shelfIdx];

      const color = ITEM_COLORS[(i + zoneKey.length * 3) % ITEM_COLORS.length];
      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.42,
        metalness: 0.08
      });

      const shapeType = i % 3;
      let mesh;
      let itemH = 0.2;
      if (shapeType === 0) {
        // Bottle / jar cylinder
        itemH = zoneKey === "zamrazarka" ? 0.16 : 0.22 + (i % 2) * 0.06;
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, itemH, 12), mat);
      } else if (shapeType === 1) {
        // Carton / box
        itemH = zoneKey === "zamrazarka" ? 0.14 : 0.19 + (i % 3) * 0.03;
        mesh = new THREE.Mesh(new THREE.BoxGeometry(0.13, itemH, 0.11), mat);
      } else {
        // Wide canister / bowl
        itemH = 0.14;
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, itemH, 12), mat);
      }

      const finalZ = zoneKey === "kuchnia" && shelfIdx === 3 ? -0.34 : zOffset;
      mesh.position.set(x, shelfY + itemH / 2, finalZ);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.zoneKey = zoneKey;
      z.itemsGroup.add(mesh);
    }
  }

  _createLabels() {
    if (!this.labelsLayer) return;
    this.labelsLayer.innerHTML = "";
    Object.keys(ZONE_META).forEach((key) => {
      const meta = ZONE_META[key];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "scene3d-label";
      btn.dataset.zone = key;
      btn.innerHTML = `
        <span class="s3d-lbl-icon">${meta.icon}</span>
        <span class="s3d-lbl-name">${meta.name}</span>
        <span class="s3d-lbl-count">0</span>
        <span class="s3d-lbl-dots"></span>
      `;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.onSelectZone(key);
      });
      this.labelsLayer.appendChild(btn);
      this.labelEls[key] = btn;
    });
  }

  updateStats(zoneStats = {}) {
    this.zoneStats = zoneStats;
    Object.keys(ZONE_META).forEach((key) => {
      const st = zoneStats[key] || { count: 0, opened: 0, low: 0, expiring: 0 };
      if (this.THREE && this.zones[key]) {
        this._populateZoneItems(key, st.count);
      }
      const el = this.labelEls[key];
      if (el) {
        const countEl = el.querySelector(".s3d-lbl-count");
        if (countEl) countEl.textContent = String(st.count);
        const dotsEl = el.querySelector(".s3d-lbl-dots");
        if (dotsEl) {
          const dots = [];
          if (st.expiring > 0) dots.push(`<span class="s3d-dot dot-exp" title="Krótki termin"></span>`);
          if (st.low > 0) dots.push(`<span class="s3d-dot dot-low" title="Kończy się"></span>`);
          if (st.opened > 0) dots.push(`<span class="s3d-dot dot-open" title="Otwarte"></span>`);
          dotsEl.innerHTML = dots.join("");
        }
      }
    });
  }

  setActiveZone(zoneKey, animateFocus = true) {
    this.activeZone = zoneKey || null;
    Object.keys(this.labelEls).forEach((k) => {
      this.labelEls[k].classList.toggle("is-active", k === this.activeZone);
    });

    if (animateFocus) {
      if (this.activeZone && ZONE_META[this.activeZone]) {
        const m = ZONE_META[this.activeZone];
        this.desiredTarget = { x: m.focusX * 0.55, y: m.focusY * 0.9, z: m.focusZ };
      } else {
        this.desiredTarget = { ...DEFAULT_TARGET };
      }
    }
  }

  resetView() {
    const aspect = this.camera ? this.camera.aspect : 1.5;
    this.desiredTarget = { ...DEFAULT_TARGET };
    this.desiredCamPos = {
      x: DEFAULT_CAMERA_POS.x,
      y: DEFAULT_CAMERA_POS.y + (aspect < 1.25 ? 0.35 : 0),
      z: aspect < 1.25 ? 7.6 : DEFAULT_CAMERA_POS.z
    };
  }

  _bindEvents() {
    const dom = this.renderer.domElement;
    this._onPointerDown = (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.desiredCamPos = null; // user took manual camera control
    };
    this._onPointerMove = (e) => {
      const hit = this._raycast(e);
      this.hoveredZone = hit;
      dom.style.cursor = hit ? "pointer" : "grab";
    };
    this._onPointerUp = (e) => {
      if (!this.pointerDownPos) return;
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      this.pointerDownPos = null;
      if (Math.hypot(dx, dy) > 8) return; // was orbiting, not clicking
      const hit = this._raycast(e);
      if (hit) {
        this.onSelectZone(hit);
      }
    };

    dom.addEventListener("pointerdown", this._onPointerDown);
    dom.addEventListener("pointermove", this._onPointerMove);
    dom.addEventListener("pointerup", this._onPointerUp);
  }

  _raycast(e) {
    if (!this.renderer || !this.camera) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
    if (hits.length > 0) {
      return hits[0].object.userData.zoneKey || null;
    }
    return null;
  }

  _handleResize() {
    if (this.disposed || !this.containerEl || !this.renderer || !this.camera) return;
    const w = Math.max(260, this.containerEl.clientWidth);
    const h = Math.max(260, this.containerEl.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _animate() {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(() => this._animate());

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const speed = Math.min(1, dt * 7.5);

    // Smooth door / drawer / rack animations
    Object.keys(this.zones).forEach((key) => {
      const z = this.zones[key];
      const targetOpen = this.activeZone === key ? 1 : 0;
      z.openProgress += (targetOpen - z.openProgress) * speed;

      if (key === "lodowka") {
        z.doorPivot.rotation.y = -1.42 * z.openProgress;
        if (z.light) z.light.intensity = 0.08 + 1.35 * z.openProgress;
      } else if (key === "zamrazarka") {
        z.drawerGroup.position.z = 0.56 * z.openProgress;
      } else if (key === "kuchnia") {
        z.leftDoorPivot.rotation.y = -1.35 * z.openProgress;
        z.rightDoorPivot.rotation.y = 1.35 * z.openProgress;
      } else if (key === "spizarnia") {
        z.group.position.z = z.baseZ + 0.24 * z.openProgress;
      }

      // Subtle hover / active emissive glow
      if (z.highlightMat && z.highlightMat.emissive) {
        const glow = this.activeZone === key ? 0.14 : this.hoveredZone === key ? 0.08 : 0;
        z.highlightMat.emissive.setHex(ZONE_META[key].accent);
        z.highlightMat.emissiveIntensity += (glow - z.highlightMat.emissiveIntensity) * speed;
      }
    });

    // Smooth target & optional camera reset
    this.controls.target.x += (this.desiredTarget.x - this.controls.target.x) * Math.min(1, dt * 4.5);
    this.controls.target.y += (this.desiredTarget.y - this.controls.target.y) * Math.min(1, dt * 4.5);
    this.controls.target.z += (this.desiredTarget.z - this.controls.target.z) * Math.min(1, dt * 4.5);

    if (this.desiredCamPos) {
      this.camera.position.x += (this.desiredCamPos.x - this.camera.position.x) * Math.min(1, dt * 5);
      this.camera.position.y += (this.desiredCamPos.y - this.camera.position.y) * Math.min(1, dt * 5);
      this.camera.position.z += (this.desiredCamPos.z - this.camera.position.z) * Math.min(1, dt * 5);
      if (
        Math.abs(this.camera.position.x - this.desiredCamPos.x) < 0.02 &&
        Math.abs(this.camera.position.z - this.desiredCamPos.z) < 0.02
      ) {
        this.desiredCamPos = null;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this._updateLabelPositions();
  }

  _updateLabelPositions() {
    if (!this.camera || !this.renderer) return;
    const w = this.renderer.domElement.clientWidth;
    const h = this.renderer.domElement.clientHeight;
    const proj = new this.THREE.Vector3();

    Object.keys(this.zones).forEach((key) => {
      const el = this.labelEls[key];
      const z = this.zones[key];
      if (!el || !z) return;
      proj.copy(z.labelAnchor).project(this.camera);
      const x = (proj.x * 0.5 + 0.5) * w;
      const y = (-proj.y * 0.5 + 0.5) * h;
      const visible = proj.z < 1 && x >= 10 && x <= w - 10 && y >= 10 && y <= h - 10;
      el.style.opacity = visible ? "1" : "0";
      el.style.transform = `translate(-50%, -50%) translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    });
  }

  destroy() {
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.resizeObserver) this.resizeObserver.disconnect();
    if (this.renderer && this.renderer.domElement) {
      const dom = this.renderer.domElement;
      if (this._onPointerDown) dom.removeEventListener("pointerdown", this._onPointerDown);
      if (this._onPointerMove) dom.removeEventListener("pointermove", this._onPointerMove);
      if (this._onPointerUp) dom.removeEventListener("pointerup", this._onPointerUp);
    }
    if (this.controls) this.controls.dispose();
    if (this.scene) {
      this.scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
    if (this.renderer) this.renderer.dispose();
    this.scene = null;
    this.renderer = null;
    this.controls = null;
    this.zones = {};
    this.clickableMeshes = [];
  }
}
