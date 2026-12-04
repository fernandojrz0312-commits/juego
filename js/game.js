// Estado global y persistencia en navegador
let unlockedLevel = parseInt(localStorage.getItem("cybersnake_unlocked") || "1", 10);
let endlessUnlocked = localStorage.getItem("cybersnake_endless") === "true";
let bestEndlessScore = parseInt(localStorage.getItem("cybersnake_best_endless") || "0", 10);
let selectedLevelId = 1;
let totalScore = 0;

// Variables Three.js
let scene, camera, renderer, dirLight, headLight, foodLight, powerupLight;
let arenaGroup = new THREE.Group();
let snakeMeshes = [];
let foodGroup = null;
let powerupGroup = null;
let particles = [];

// Estado de la partida
let isPlaying = false;
let isPaused = false;
let isTopView = false;
let isEndlessMode = false;
let currentLevel = LEVELS[0];
let dynamicObstacles = [];
let snake = [];
let prevSnake = [];
let direction = { x: 1, z: 0 };
let inputQueue = [];
let foodPos = { x: 0, z: 0 };
let orbsCollected = 0;
let moveAccumulator = 0;
let lastFrameTime = performance.now();
let shakeIntensity = 0;

// Potenciadores
let spawnedPowerup = null; // { type, x, z, ttl }
let powerupSpawnTimer = 6.0;
let activePowerup = null; // { type, remaining, maxDuration }

// Referencias DOM
const container = document.getElementById("game-container");
const hud = document.getElementById("hud");
const hudPowerup = document.getElementById("hud-powerup");
const hudPowerupName = document.getElementById("hud-powerup-name");
const hudPowerupBar = document.getElementById("hud-powerup-bar");
const overlayMenu = document.getElementById("overlay-menu");
const overlayPause = document.getElementById("overlay-pause");
const overlayModal = document.getElementById("overlay-modal");
const levelGrid = document.getElementById("level-grid");
const btnPlayCurrent = document.getElementById("btn-play-current");
const btnEndless = document.getElementById("btn-endless");

function initThree() {
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x060913, 0.022);

  camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.position.set(0, 21, 18);
  camera.lookAt(0, 0, 0);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  container.appendChild(renderer.domElement);

  const ambient = new THREE.AmbientLight(0xffffff, 0.45);
  scene.add(ambient);

  dirLight = new THREE.DirectionalLight(0xffffff, 0.95);
  dirLight.position.set(12, 24, 14);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 55;
  const d = 14;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  scene.add(dirLight);

  headLight = new THREE.PointLight(0x00f0ff, 2.2, 8);
  scene.add(headLight);

  foodLight = new THREE.PointLight(0x38ef7d, 2.5, 9);
  scene.add(foodLight);

  powerupLight = new THREE.PointLight(0xffd166, 0, 8);
  scene.add(powerupLight);

  scene.add(arenaGroup);

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

function createGridTexture(accentHex) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#080d1a";
  ctx.fillRect(0, 0, 1024, 1024);

  const step = 1024 / GRID_SIZE;
  const colorStr = "#" + new THREE.Color(accentHex).getHexString();

  ctx.strokeStyle = colorStr + "33";
  ctx.lineWidth = 2;

  for (let i = 0; i <= GRID_SIZE; i++) {
    const pos = i * step;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, 1024);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(1024, pos);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  return tex;
}

function addObstacleMesh(obs, theme) {
  const obsMat = new THREE.MeshStandardMaterial({
    color: theme.obstacle,
    roughness: 0.3,
    metalness: 0.7
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: theme.wall,
    emissive: theme.wall,
    emissiveIntensity: 0.8
  });

  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.92, obs.h, 0.92), obsMat);
  pillar.position.set(obs.x, obs.h / 2, obs.z);
  pillar.castShadow = true;
  pillar.receiveShadow = true;
  arenaGroup.add(pillar);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.1, 0.96), capMat);
  cap.position.set(obs.x, obs.h + 0.05, obs.z);
  arenaGroup.add(cap);
}

function buildArena(level, obstaclesList) {
  while (arenaGroup.children.length > 0) {
    arenaGroup.remove(arenaGroup.children[0]);
  }

  scene.fog.color.setHex(level.theme.fog);
  renderer.setClearColor(level.theme.fog);

  const gridTex = createGridTexture(level.theme.wall);
  const floorGeo = new THREE.PlaneGeometry(GRID_SIZE, GRID_SIZE);
  const floorMat = new THREE.MeshStandardMaterial({
    map: gridTex,
    roughness: 0.35,
    metalness: 0.65
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  arenaGroup.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({
    color: level.theme.wall,
    emissive: level.theme.wall,
    emissiveIntensity: 0.65,
    roughness: 0.2
  });

  const half = GRID_SIZE / 2 + 0.25;
  const wallConfigs = [
    { pos: [0, 0.4, -half], size: [GRID_SIZE + 1, 0.8, 0.5] },
    { pos: [0, 0.4, half], size: [GRID_SIZE + 1, 0.8, 0.5] },
    { pos: [-half, 0.4, 0], size: [0.5, 0.8, GRID_SIZE] },
    { pos: [half, 0.4, 0], size: [0.5, 0.8, GRID_SIZE] }
  ];

  wallConfigs.forEach(cfg => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...cfg.size), wallMat);
    mesh.position.set(...cfg.pos);
    mesh.castShadow = true;
    arenaGroup.add(mesh);
  });

  obstaclesList.forEach(obs => addObstacleMesh(obs, level.theme));
}

function createFoodMesh(colorHex) {
  if (foodGroup) scene.remove(foodGroup);
  foodGroup = new THREE.Group();

  const coreMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.9,
    roughness: 0.15
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), coreMat);
  core.castShadow = true;
  foodGroup.add(core);

  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.03, 8, 32), ringMat);
  ring.rotation.x = Math.PI / 2;
  foodGroup.add(ring);

  scene.add(foodGroup);
  foodLight.color.setHex(colorHex);
}

function isCellOccupied(x, z) {
  const hitSnake = snake.some(s => s.x === x && s.z === z);
  const hitObs = dynamicObstacles.some(o => o.x === x && o.z === z);
  const hitFood = foodPos.x === x && foodPos.z === z;
  const hitPow = spawnedPowerup && spawnedPowerup.x === x && spawnedPowerup.z === z;
  return hitSnake || hitObs || hitFood || hitPow;
}

function findFreeCell() {
  const limit = Math.floor(GRID_SIZE / 2);
  for (let attempts = 0; attempts < 200; attempts++) {
    const x = Math.floor(Math.random() * GRID_SIZE) - limit;
    const z = Math.floor(Math.random() * GRID_SIZE) - limit;
    if (!isCellOccupied(x, z)) return { x, z };
  }
  return { x: 0, z: 0 };
}

function spawnFood() {
  foodPos = findFreeCell();
  foodGroup.position.set(foodPos.x, 0.55, foodPos.z);
  foodLight.position.set(foodPos.x, 1.4, foodPos.z);
}

function clearSpawnedPowerup() {
  if (powerupGroup) {
    scene.remove(powerupGroup);
    powerupGroup = null;
  }
  spawnedPowerup = null;
  powerupLight.intensity = 0;
}

function spawnPowerup() {
  const keys = Object.keys(POWERUP_TYPES);
  const type = POWERUP_TYPES[keys[Math.floor(Math.random() * keys.length)]];
  const cell = findFreeCell();

  clearSpawnedPowerup();
  spawnedPowerup = { type, x: cell.x, z: cell.z, ttl: 12.0 };

  powerupGroup = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: type.color,
    emissive: type.color,
    emissiveIntensity: 0.95,
    roughness: 0.1
  });
  const gem = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), mat);
  gem.castShadow = true;
  powerupGroup.add(gem);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.48, 0.58, 24),
    new THREE.MeshBasicMaterial({ color: type.color, side: THREE.DoubleSide })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = -0.45;
  powerupGroup.add(halo);

  powerupGroup.position.set(cell.x, 0.58, cell.z);
  scene.add(powerupGroup);

  powerupLight.color.setHex(type.color);
  powerupLight.position.set(cell.x, 1.4, cell.z);
  powerupLight.intensity = 2.4;
}

function activatePowerup(type) {
  activePowerup = {
    type,
    remaining: type.duration,
    maxDuration: type.duration
  };
  hudPowerup.classList.remove("hidden");
  hudPowerupName.textContent = type.label;
  hudPowerupBar.style.width = "100%";
  updateSnakeAppearance();
}

function updateSnakeAppearance() {
  const shieldActive = activePowerup && activePowerup.type.id === "SHIELD";
  snakeMeshes.forEach((mesh, idx) => {
    const isHead = idx === 0;
    const baseColor = shieldActive
      ? 0xffd166
      : isHead
      ? currentLevel.theme.snakeHead
      : currentLevel.theme.snakeBody;
    mesh.material.color.setHex(baseColor);
    mesh.material.emissive.setHex(baseColor);
    mesh.material.transparent = shieldActive;
    mesh.material.opacity = shieldActive ? 0.72 : 1.0;
  });
}

function syncSnakeMeshes() {
  while (snakeMeshes.length < snake.length) {
    const idx = snakeMeshes.length;
    const isHead = idx === 0;
    const geo = isHead
      ? new THREE.BoxGeometry(0.88, 0.68, 0.88)
      : new THREE.BoxGeometry(0.78, 0.56, 0.78);

    const mat = new THREE.MeshStandardMaterial({
      color: isHead ? currentLevel.theme.snakeHead : currentLevel.theme.snakeBody,
      emissive: isHead ? currentLevel.theme.snakeHead : currentLevel.theme.snakeBody,
      emissiveIntensity: isHead ? 0.65 : 0.3,
      roughness: 0.25,
      metalness: 0.5
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    if (isHead) {
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.18, 0.35),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      visor.position.set(0, 0.12, 0.25);
      mesh.add(visor);
    }

    scene.add(mesh);
    snakeMeshes.push(mesh);
  }

  while (snakeMeshes.length > snake.length) {
    const removed = snakeMeshes.pop();
    scene.remove(removed);
  }
  updateSnakeAppearance();
}

function spawnParticles(x, z, colorHex, count = 18) {
  const geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  const mat = new THREE.MeshBasicMaterial({ color: colorHex });

  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0.5, z);
    scene.add(mesh);

    const angle = Math.random() * Math.PI * 2;
    const speed = 2 + Math.random() * 5;
    particles.push({
      mesh,
      vx: Math.cos(angle) * speed,
      vy: 3 + Math.random() * 4,
      vz: Math.sin(angle) * speed,
      life: 1.0
    });
  }
}

function startLevel(levelId, endless = false) {
  sfx.init();
  isEndlessMode = endless;
  isPaused = false;
  overlayPause.classList.add("hidden");

  if (endless) {
    currentLevel = {
      id: 99,
      name: "Supervivencia Infinita",
      targetOrbs: Infinity,
      speed: 112,
      theme: {
        snakeHead: 0x00f0ff,
        snakeBody: 0xff2a85,
        food: 0x38ef7d,
        wall: 0xff2a85,
        obstacle: 0x24103a,
        fog: 0x080412
      },
      obstacles: [
        { x: -5, z: -5, h: 2.2 }, { x: 5, z: -5, h: 2.2 },
        { x: -5, z: 3, h: 2.2 },  { x: 5, z: 3, h: 2.2 }
      ]
    };
  } else {
    currentLevel = LEVELS.find(l => l.id === levelId) || LEVELS[0];
    selectedLevelId = currentLevel.id;
  }

  dynamicObstacles = currentLevel.obstacles.map(o => ({ ...o }));
  buildArena(currentLevel, dynamicObstacles);
  createFoodMesh(currentLevel.theme.food);
  clearSpawnedPowerup();
  activePowerup = null;
  hudPowerup.classList.add("hidden");
  powerupSpawnTimer = 5.0;

  snake = [
    { x: -2, z: 7 },
    { x: -3, z: 7 },
    { x: -4, z: 7 }
  ];
  prevSnake = snake.map(s => ({ ...s }));
  direction = { x: 1, z: 0 };
  inputQueue = [];
  orbsCollected = 0;
  moveAccumulator = 0;

  headLight.color.setHex(currentLevel.theme.snakeHead);
  syncSnakeMeshes();
  spawnFood();
  updateHUD();

  overlayMenu.classList.add("hidden");
  overlayModal.classList.add("hidden");
  hud.classList.remove("hidden");
  isPlaying = true;
}

function updateHUD() {
  if (isEndlessMode) {
    document.getElementById("hud-level").textContent = "INFINITO";
    document.getElementById("hud-level-name").textContent = `Récord: ${bestEndlessScore}`;
    document.getElementById("hud-orbs").textContent = `${orbsCollected} núcleos`;
    document.getElementById("hud-progress").style.width = "100%";
  } else {
    document.getElementById("hud-level").textContent = `${currentLevel.id} / ${LEVELS.length}`;
    document.getElementById("hud-level-name").textContent = currentLevel.name;
    document.getElementById("hud-orbs").textContent = `${orbsCollected} / ${currentLevel.targetOrbs}`;
    const pct = Math.min((orbsCollected / currentLevel.targetOrbs) * 100, 100);
    document.getElementById("hud-progress").style.width = `${pct}%`;
  }
  document.getElementById("hud-score").textContent = totalScore;
}

function stepGame() {
  if (inputQueue.length > 0) {
    direction = inputQueue.shift();
  }

  prevSnake = snake.map(s => ({ ...s }));
  const head = { x: snake[0].x + direction.x, z: snake[0].z + direction.z };
  const limit = Math.floor(GRID_SIZE / 2);
  const shieldActive = activePowerup && activePowerup.type.id === "SHIELD";
  const magnetActive = activePowerup && activePowerup.type.id === "MAGNET";

  const hitWall = Math.abs(head.x) > limit || Math.abs(head.z) > limit;
  const hitObstacle = !shieldActive && dynamicObstacles.some(o => o.x === head.x && o.z === head.z);
  const hitSelf = !shieldActive && snake.some(s => s.x === head.x && s.z === head.z);

  if (hitWall || hitObstacle || hitSelf) {
    isPlaying = false;
    shakeIntensity = 0.65;
    sfx.playCrash();
    spawnParticles(snake[0].x, snake[0].z, 0xff2a55, 35);
    if (isEndlessMode && totalScore > bestEndlessScore) {
      bestEndlessScore = totalScore;
      localStorage.setItem("cybersnake_best_endless", String(bestEndlessScore));
    }
    showModal(false);
    return;
  }

  snake.unshift(head);

  // Efecto de imán: acerca el núcleo si está a <= 4 cuadros
  if (magnetActive) {
    const dx = head.x - foodPos.x;
    const dz = head.z - foodPos.z;
    if (Math.abs(dx) <= 4 && Math.abs(dz) <= 4 && (dx !== 0 || dz !== 0)) {
      const stepX = dx === 0 ? 0 : dx > 0 ? 1 : -1;
      const stepZ = dz === 0 ? 0 : dz > 0 ? 1 : -1;
      const nextX = foodPos.x + stepX;
      const nextZ = foodPos.z + stepZ;
      if (!dynamicObstacles.some(o => o.x === nextX && o.z === nextZ)) {
        foodPos.x = nextX;
        foodPos.z = nextZ;
        foodGroup.position.set(foodPos.x, 0.55, foodPos.z);
        foodLight.position.set(foodPos.x, 1.4, foodPos.z);
      }
    }
  }

  // Recolección de potenciador
  if (spawnedPowerup && head.x === spawnedPowerup.x && head.z === spawnedPowerup.z) {
    const picked = spawnedPowerup.type;
    sfx.playPowerUp();
    spawnParticles(head.x, head.z, picked.color, 24);
    clearSpawnedPowerup();
    activatePowerup(picked);
  }

  // Recolección de núcleo
  if (head.x === foodPos.x && head.z === foodPos.z) {
    orbsCollected++;
    totalScore += 100 * (isEndlessMode ? 5 : currentLevel.id);
    shakeIntensity = 0.2;
    sfx.playEat(orbsCollected);
    spawnParticles(foodPos.x, foodPos.z, currentLevel.theme.food, 20);
    prevSnake.push({ ...prevSnake[prevSnake.length - 1] });
    syncSnakeMeshes();
    updateHUD();

    if (isEndlessMode) {
      if (orbsCollected % 4 === 0) {
        currentLevel.speed = Math.max(66, currentLevel.speed - 3);
        const newObsCell = findFreeCell();
        if (Math.abs(newObsCell.x - head.x) > 3 || Math.abs(newObsCell.z - head.z) > 3) {
          const newObs = { x: newObsCell.x, z: newObsCell.z, h: 1.8 + Math.random() * 1.2 };
          dynamicObstacles.push(newObs);
          addObstacleMesh(newObs, currentLevel.theme);
        }
      }
      spawnFood();
      return;
    }

    if (orbsCollected >= currentLevel.targetOrbs) {
      isPlaying = false;
      sfx.playLevelUp();
      if (currentLevel.id >= unlockedLevel && currentLevel.id < LEVELS.length) {
        unlockedLevel = currentLevel.id + 1;
        localStorage.setItem("cybersnake_unlocked", String(unlockedLevel));
      }
      if (currentLevel.id === LEVELS.length) {
        endlessUnlocked = true;
        localStorage.setItem("cybersnake_endless", "true");
      }
      showModal(true);
      return;
    }

    spawnFood();
  } else {
    snake.pop();
  }
}

function showModal(victory) {
  const title = document.getElementById("modal-title");
  const desc = document.getElementById("modal-desc");
  const btnAction = document.getElementById("btn-modal-action");
  document.getElementById("modal-score").textContent = totalScore;

  if (victory) {
    if (currentLevel.id < LEVELS.length) {
      title.textContent = `¡NIVEL ${currentLevel.id} COMPLETADO!`;
      desc.textContent = `Acceso concedido al Nivel ${currentLevel.id + 1}: ${LEVELS[currentLevel.id].name}.`;
      btnAction.textContent = "SIGUIENTE NIVEL";
      btnAction.onclick = () => startLevel(currentLevel.id + 1, false);
    } else {
      title.textContent = "¡10 SECTORES COMPLETADOS!";
      desc.textContent = "Has desbloqueado el Modo Infinito. ¿Quieres probar tu resistencia?";
      btnAction.textContent = "JUGAR MODO INFINITO";
      btnAction.onclick = () => {
        totalScore = 0;
        startLevel(99, true);
      };
    }
  } else {
    title.textContent = isEndlessMode ? "FIN DE TRANSMISIÓN" : "COLISIÓN DETECTADA";
    desc.textContent = isEndlessMode
      ? `Sobreviviste recolectando ${orbsCollected} núcleos.`
      : `Caíste en el Nivel ${currentLevel.id} (${currentLevel.name}).`;
    btnAction.textContent = "REINTENTAR";
    btnAction.onclick = () => {
      if (isEndlessMode) totalScore = 0;
      startLevel(currentLevel.id, isEndlessMode);
    };
  }

  overlayModal.classList.remove("hidden");
}

function renderLevelMenu() {
  levelGrid.innerHTML = "";
  LEVELS.forEach(lvl => {
    const unlocked = lvl.id <= unlockedLevel;
    const btn = document.createElement("button");
    btn.className = `level-btn ${unlocked ? "unlocked" : "locked"} ${lvl.id === selectedLevelId ? "selected" : ""}`;
    btn.innerHTML = `
      <span class="num">${unlocked ? lvl.id : "🔒"}</span>
      <span class="tag">${lvl.name}</span>
    `;

    if (unlocked) {
      btn.onclick = () => {
        selectedLevelId = lvl.id;
        btnPlayCurrent.textContent = `JUGAR NIVEL ${lvl.id}`;
        renderLevelMenu();
      };
    }
    levelGrid.appendChild(btn);
  });

  if (endlessUnlocked) {
    btnEndless.classList.remove("hidden");
  } else {
    btnEndless.classList.add("hidden");
  }
}

function togglePause() {
  if (!isPlaying) return;
  isPaused = !isPaused;
  if (isPaused) {
    overlayPause.classList.remove("hidden");
  } else {
    overlayPause.classList.add("hidden");
    lastFrameTime = performance.now();
  }
}

function queueDirection(newDir) {
  if (isPaused) return;
  const lastDir = inputQueue.length > 0 ? inputQueue[inputQueue.length - 1] : direction;
  if (lastDir.x + newDir.x === 0 && lastDir.z + newDir.z === 0) return;
  if (lastDir.x === newDir.x && lastDir.z === newDir.z) return;
  if (inputQueue.length < 2) {
    inputQueue.push(newDir);
    sfx.playTurn();
  }
}

// Eventos de teclado y botones
window.addEventListener("keydown", e => {
  const key = e.key.toLowerCase();
  if (key === "p" || key === "escape") {
    togglePause();
    return;
  }
  if (key === "c") {
    isTopView = !isTopView;
    return;
  }
  if (!isPlaying || isPaused) return;
  if (key === "arrowup" || key === "w") queueDirection({ x: 0, z: -1 });
  if (key === "arrowdown" || key === "s") queueDirection({ x: 0, z: 1 });
  if (key === "arrowleft" || key === "a") queueDirection({ x: -1, z: 0 });
  if (key === "arrowright" || key === "d") queueDirection({ x: 1, z: 0 });
});

document.querySelectorAll(".dpad").forEach(btn => {
  btn.addEventListener("touchstart", e => {
    e.preventDefault();
    const dir = btn.dataset.dir;
    if (dir === "UP") queueDirection({ x: 0, z: -1 });
    if (dir === "DOWN") queueDirection({ x: 0, z: 1 });
    if (dir === "LEFT") queueDirection({ x: -1, z: 0 });
    if (dir === "RIGHT") queueDirection({ x: 1, z: 0 });
  });
});

btnPlayCurrent.onclick = () => startLevel(selectedLevelId, false);
btnEndless.onclick = () => {
  totalScore = 0;
  startLevel(99, true);
};

document.getElementById("btn-reset-progress").onclick = () => {
  unlockedLevel = 1;
  endlessUnlocked = false;
  selectedLevelId = 1;
  totalScore = 0;
  localStorage.setItem("cybersnake_unlocked", "1");
  localStorage.setItem("cybersnake_endless", "false");
  btnPlayCurrent.textContent = "JUGAR NIVEL 1";
  renderLevelMenu();
};

document.getElementById("btn-pause").onclick = togglePause;
document.getElementById("btn-resume").onclick = togglePause;

function returnToMenu() {
  isPlaying = false;
  isPaused = false;
  overlayPause.classList.add("hidden");
  overlayModal.classList.add("hidden");
  hud.classList.add("hidden");
  renderLevelMenu();
  overlayMenu.classList.remove("hidden");
}

document.getElementById("btn-menu").onclick = returnToMenu;
document.getElementById("btn-pause-menu").onclick = returnToMenu;
document.getElementById("btn-modal-menu").onclick = returnToMenu;

document.getElementById("btn-camera").onclick = () => {
  isTopView = !isTopView;
};

document.getElementById("btn-sound").onclick = e => {
  const muted = sfx.toggleMute();
  e.target.textContent = muted ? "🔇" : "🔊";
};

// Bucle principal de renderizado a 60 FPS
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastFrameTime) / 1000, 0.1);
  lastFrameTime = now;

  if (isPlaying && !isPaused) {
    // Gestión de aparición y duración de potenciadores
    if (!spawnedPowerup) {
      powerupSpawnTimer -= dt;
      if (powerupSpawnTimer <= 0) {
        spawnPowerup();
        powerupSpawnTimer = 11 + Math.random() * 5;
      }
    } else {
      spawnedPowerup.ttl -= dt;
      if (spawnedPowerup.ttl <= 0) {
        clearSpawnedPowerup();
      }
    }

    if (activePowerup) {
      activePowerup.remaining -= dt;
      if (activePowerup.remaining <= 0) {
        activePowerup = null;
        hudPowerup.classList.add("hidden");
        updateSnakeAppearance();
      } else {
        const pct = (activePowerup.remaining / activePowerup.maxDuration) * 100;
        hudPowerupBar.style.width = `${pct}%`;
      }
    }

    const effectiveSpeed =
      activePowerup && activePowerup.type.id === "SLOW"
        ? currentLevel.speed * 1.48
        : currentLevel.speed;

    moveAccumulator += dt * 1000;
    while (moveAccumulator >= effectiveSpeed && isPlaying && !isPaused) {
      moveAccumulator -= effectiveSpeed;
      stepGame();
    }

    const alpha = Math.min(moveAccumulator / effectiveSpeed, 1);
    for (let i = 0; i < snake.length; i++) {
      const curr = snake[i];
      const prev = prevSnake[i] || curr;
      const ix = prev.x + (curr.x - prev.x) * alpha;
      const iz = prev.z + (curr.z - prev.z) * alpha;

      if (snakeMeshes[i]) {
        snakeMeshes[i].position.set(ix, 0.36, iz);
        if (i === 0) {
          snakeMeshes[0].rotation.y = Math.atan2(direction.x, direction.z);
          headLight.position.set(ix, 1.3, iz);
        }
      }
    }
  }

  if (foodGroup) {
    foodGroup.rotation.y += dt * 2.5;
    foodGroup.position.y = 0.55 + Math.sin(now * 0.005) * 0.12;
  }

  if (powerupGroup) {
    powerupGroup.rotation.y -= dt * 3.2;
    powerupGroup.position.y = 0.58 + Math.cos(now * 0.006) * 0.14;
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt * 1.8;
    if (p.life <= 0) {
      scene.remove(p.mesh);
      particles.splice(i, 1);
      continue;
    }
    p.vy -= 14 * dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
    p.mesh.position.z += p.vz * dt;
    p.mesh.scale.setScalar(p.life);
  }

  const targetPos = isTopView
    ? new THREE.Vector3(0, 26, 2)
    : new THREE.Vector3((snake[0]?.x || 0) * 0.25, 20, 17.5 + (snake[0]?.z || 0) * 0.2);

  camera.position.lerp(targetPos, 0.08);
  if (shakeIntensity > 0.01) {
    camera.position.x += (Math.random() - 0.5) * shakeIntensity;
    camera.position.y += (Math.random() - 0.5) * shakeIntensity;
    shakeIntensity *= 0.88;
  }
  camera.lookAt(0, 0, 0);

  renderer.render(scene, camera);
}

// Arranque inicial
initThree();
buildArena(LEVELS[0], LEVELS[0].obstacles);
renderLevelMenu();
animate(performance.now());
