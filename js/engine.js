// IRONFALL Core Engine (Build 0.8): Chunky Industrial Mechs, 8-Zone Damage & Detachment,
// 1-10 vs 1-10 Custom Teams, 390m Far Spawns, Full-Arsenal AI, Particle Pool, Persistent Fires & Markers.
window.IronfallEngine = (() => {
  const C = () => window.IronfallCatalog;
  const M = () => window.IronfallMechs;
  const W = () => window.IronfallWorld;

  let renderer, scene, camera, world, playerMech, radarCtx, markerCtx;
  let onHudUpdate = null, onMatchEnd = null;
  let rafId = null, lastTime = 0, mode = 'menu', matchMode = 'demo', matchOver = false, currentMapId = 'industrial';
  let mpTeam = 'blue', mpCallbacks = null, mpStateAccum = 0, addRemote = null, overSent = false, remoteUnit = null, remotes = {}, myNetId = null;
  let camView = 0; // 0: chase, 1: wide, 2: first-person cockpit

  let playerConfig = {
    mechId: 'kr01', paint: '#6d7379', weathering: 1, decal: 'KR01', optic: '#e0a23f',
    weaponR: 'autocannon', weaponL: 'rotary', podR: 'missile16', podL: 'smoke',
    core: 'balanced', equipment: ['reactive', 'coolant', 'radar']
  };

  const mechIds = ['kr01', 'mf09', 'drg11', 'grf19', 'vz05', 'bst08', 'lyn03', 'hmr14', 'snt22', 'vpr07'];
  function makeDefaultSlot(team, idx, mechId) {
    const id = mechId || mechIds[idx % mechIds.length];
    const spec = C().MECHS[id];
    const nameOffset = team === 'blue' ? 0 : 10;
    return {
      name: C().AI_CALLSIGNS[(nameOffset + idx) % C().AI_CALLSIGNS.length],
      mechId: id,
      weaponR: spec.defaultLoadout.weaponR,
      weaponL: spec.defaultLoadout.weaponL,
      podR: spec.defaultLoadout.podR,
      podL: spec.defaultLoadout.podL
    };
  }

  let skirmishCfg = {
    team: 'blue',
    allyCount: 2,
    enemyCount: 3,
    mode: 'dm',       // 'dm' | 'hp' | 'cap'
    scoreLimit: 20,   // 0 = unlimited
    difficulty: 'veteran',
    allyRoster: Array.from({ length: 10 }, (_, i) => makeDefaultSlot('blue', i)),
    enemyRoster: Array.from({ length: 10 }, (_, i) => makeDefaultSlot('red', i))
  };

  let gfxSettings = {
    preset: 'high', shadows: 'high', effects: 'high',
    particleDensity: 1.0, envDetail: 'high', scale: 1.0, resMode: ('ontouchstart' in window) ? 'auto' : 'high', ao: true, showFps: true
  };
  let fpsFrameAccum = 0, fpsTimeAccum = 0, measuredFps = 60, measuredMs = 16.6;

  const keys = {};
  let fireR = false, fireL = false, firePodR = false, firePodL = false;
  let isDragging = false, lastX = 0, lastY = 0, orbitAngle = 0.58, orbitPitch = 0.14;
  let toastTimer = 0;

  function makeFreshLimbs() {
    return { head: 100, torso: 100, lArm: 100, rArm: 100, lLeg: 100, rLeg: 100, shoulders: 100, weapons: 100 };
  }

  const player = {
    pos: new THREE.Vector3(0, 0, 18), vel: new THREE.Vector3(),
    yaw: 0, torsoYaw: 0, pitch: 0, grounded: true, isRunning: false,
    limbs: makeFreshLimbs(),
    alive: true, heat: 0, overheated: false,
    ammoR: 30, maxAmmoR: 30, ammoL: 80, maxAmmoL: 80,
    mslR: 16, maxMslR: 16, mslL: 8, maxMslL: 8,
    cdR: 0, cdL: 0, cdPodR: 0, cdPodL: 0,
    rldR: 0, rldL: 0, rldPodR: 0, rldPodL: 0,
    shake: 0, stepShake: 0
  };

  const projectiles = [], missiles = [], debris = [], aiUnits = [], fireEmitters = [];

  // === OPTIMIZED PARTICLE POOL (Zero per-frame Mesh/Material Allocation!) ===
  const POOL_SIZE = 200;
  const particlePool = [];
  const sharedParticleGeo = new THREE.BoxGeometry(1, 1, 1);
  const sharedDebrisGeo = new THREE.BoxGeometry(0.75, 0.5, 0.75);
  const sharedBeamGeo = new THREE.BoxGeometry(0.28, 0.28, 1.7);
  const sharedPlateGeo = new THREE.BoxGeometry(1.15, 0.18, 0.9);
  const sharedProjGeo = new THREE.BoxGeometry(0.16, 0.16, 2.8);
  const sharedMissileGeo = new THREE.CylinderGeometry(0.13, 0.16, 1.25, 6).rotateX(Math.PI / 2);
  const sharedFlareGeo = new THREE.ConeGeometry(0.18, 0.85, 6).rotateX(-Math.PI / 2);
  const sharedArtilleryGeo = new THREE.SphereGeometry(0.32, 8, 6);
  const makeMissileMesh = (col = 0xe4eaed, artillery = false) => {
    const g = new THREE.Group();
    if (artillery) {
      g.add(new THREE.Mesh(sharedArtilleryGeo, new THREE.MeshBasicMaterial({ color: 0xffb84d })));
      const tail = new THREE.Mesh(sharedFlareGeo, new THREE.MeshBasicMaterial({ color: 0xff6b22 }));
      tail.position.z = -0.55; g.add(tail);
    } else {
      g.add(new THREE.Mesh(sharedMissileGeo, new THREE.MeshBasicMaterial({ color: col })));
      const flare = new THREE.Mesh(sharedFlareGeo, new THREE.MeshBasicMaterial({ color: 0xff9a36 }));
      flare.position.z = -0.9; g.add(flare);
    }
    return g;
  };

  function initParticlePool() {
    for (let i = 0; i < POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
      const mesh = new THREE.Mesh(sharedParticleGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      particlePool.push({ mesh, mat, active: false, vel: new THREE.Vector3(), age: 0, life: 1, gravity: 0, baseScale: 0.4, grow: 1.5 });
    }
  }

  let poolCursor = 0;
  function spawnParticle(pos, vel, color, size, life, grow = 1.6, gravity = 0) {
    if (Math.random() > gfxSettings.particleDensity) return;
    // Find free or overwrite oldest slot at cursor
    let p = particlePool[poolCursor];
    poolCursor = (poolCursor + 1) % POOL_SIZE;
    p.active = true;
    p.age = 0;
    p.life = life;
    p.gravity = gravity;
    p.baseScale = size;
    p.grow = grow;
    p.vel.copy(vel);
    p.mat.color.setHex(color);
    p.mat.opacity = 0.88;
    p.mesh.position.copy(pos);
    p.mesh.scale.setScalar(size);
    p.mesh.visible = true;
  }

  function addFireEmitter(pos, fireDuration = 18, smokeDuration = 34, scale = 1.0) {
    if (fireEmitters.length > 26) fireEmitters.shift();
    fireEmitters.push({ pos: pos.clone(), age: 0, fireDuration, smokeDuration, scale, timer: 0 });
  }

  function showToast(msg, dur = 1.9) {
    if (!/DESTROYED|OVERHEAT|LEFT|JOINED/.test(msg)) return;
    const el = document.getElementById('hud-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('visible');
    toastTimer = dur;
  }

  const hasEq = id => playerConfig.equipment.includes(id);

  function buildEnvironmentMap() {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x5a6875);
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(20, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x6b7a87, side: THREE.BackSide })
    );
    envScene.add(skyDome);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x3b3f3a })
    );
    ground.position.y = -3; envScene.add(ground);
    const sunBulb = new THREE.Mesh(new THREE.SphereGeometry(2.5, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0d4 }));
    sunBulb.position.set(12, 10, 8); envScene.add(sunBulb);
    const rimBulb = new THREE.Mesh(new THREE.SphereGeometry(2.5, 10, 8), new THREE.MeshBasicMaterial({ color: 0x8bb8d6 }));
    rimBulb.position.set(-10, 6, -10); envScene.add(rimBulb);
    const rt = pmrem.fromScene(envScene);
    scene.environment = rt.texture;
    pmrem.dispose();
  }

  function init(canvas, hudCb, endCb) {
    onHudUpdate = hudCb;
    onMatchEnd = endCb;
    radarCtx = document.getElementById('radar-canvas')?.getContext('2d') || null;
    markerCtx = document.getElementById('marker-canvas')?.getContext('2d') || null;

    renderer = new THREE.WebGLRenderer({ canvas, antialias: !('ontouchstart' in window), powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 'ontouchstart' in window ? 1 : 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x8e9fa8);
    scene.fog = new THREE.FogExp2(0x95a6af, 0.0019); // Lower density for crisp 390m battlefield visibility!

    camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.3, 950);

    // Bright Industrial Sky Shader
    const skyUniforms = {
      topColor: { value: new THREE.Color(0x527591) },
      horizonColor: { value: new THREE.Color(0xc2cfd6) },
      bottomColor: { value: new THREE.Color(0x636960) }
    };
    window._ironfallSkyUniforms = skyUniforms;
    const skyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.0)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.0); }',
      fragmentShader: 'uniform vec3 topColor,horizonColor,bottomColor; varying vec3 vW; void main(){ float h=normalize(vW).y; vec3 c=h>=0.0?mix(horizonColor,topColor,pow(h,0.6)):mix(horizonColor,bottomColor,pow(-h,0.8)); gl_FragColor=vec4(c,1.0); }'
    });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(760, 24, 14), skyMat));

    const hemi = new THREE.HemisphereLight(0xeaf4ff, 0x8a8f88, 0.85);
    scene.add(hemi);
    window._ironfallHemi = hemi;

    const sun = new THREE.DirectionalLight(0xffe6c4, 1.38);
    sun.position.set(110, 155, 85);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 20; sun.shadow.camera.far = 520;
    const sd = 190;
    sun.shadow.camera.left = -sd; sun.shadow.camera.right = sd; sun.shadow.camera.top = sd; sun.shadow.camera.bottom = -sd;
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    window._ironfallSun = sun;

    const rim = new THREE.DirectionalLight(0x7ca2bd, 0.52);
    rim.position.set(-100, 75, -90);
    scene.add(rim);
    window._ironfallRim = rim;

    buildEnvironmentMap();
    initParticlePool();
    world = W().buildWorld(scene, currentMapId); applyMapLighting(currentMapId);
    rebuildPlayerMech();

    bindPointerAndResize(canvas);
    lastTime = performance.now();
    loop(lastTime);
  }

  function bindPointerAndResize(canvas) {
    window.addEventListener('resize', () => {
      if (!renderer || !camera) return;
      const w = window.innerWidth, h = window.innerHeight;
      camera.aspect = w / h; camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      const mc = document.getElementById('marker-canvas');
      if (mc) { mc.width = w; mc.height = h; }
    });
    const mc = document.getElementById('marker-canvas');
    if (mc) { mc.width = window.innerWidth; mc.height = window.innerHeight; }

    canvas.addEventListener('mousedown', e => {
      if (mode === 'playing') {
        if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
        if (e.button === 0) fireR = true;
        if (e.button === 2) fireL = true;
      } else { isDragging = true; lastX = e.clientX; lastY = e.clientY; }
    });
    window.addEventListener('mouseup', e => {
      if (e.button === 0) fireR = false;
      if (e.button === 2) fireL = false;
      isDragging = false;
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('mousemove', e => {
      if (mode === 'playing') {
        if (document.pointerLockElement === canvas || isDragging) {
          const dx = THREE.MathUtils.clamp(e.movementX || 0, -55, 55);
          const dy = THREE.MathUtils.clamp(e.movementY || 0, -45, 45);
          player.torsoYaw -= dx * 0.0024;
          player.pitch = THREE.MathUtils.clamp(player.pitch - dy * 0.0022, -0.58, 0.58);
        }
      } else if (isDragging) {
        orbitAngle -= (e.clientX - lastX) * 0.008;
        orbitPitch = THREE.MathUtils.clamp(orbitPitch + (e.clientY - lastY) * 0.006, -0.1, 0.72);
        lastX = e.clientX; lastY = e.clientY;
      }
    });
  }

  function clearAiUnits() {
    aiUnits.forEach(u => scene.remove(u.mech.root));
    aiUnits.length = 0;
  }

  function syncPlayerAmmo() {
    const wR = C().WEAPONS.find(w => w.id === playerConfig.weaponR) || C().WEAPONS[0];
    const wL = C().WEAPONS.find(w => w.id === playerConfig.weaponL) || C().WEAPONS[1];
    const pR = C().PODS.find(p => p.id === playerConfig.podR) || C().PODS[0];
    const pL = C().PODS.find(p => p.id === playerConfig.podL) || C().PODS[1];
    player.maxAmmoR = player.ammoR = wR.mag;
    player.maxAmmoL = player.ammoL = wL.mag;
    player.maxMslR = player.mslR = pR.mag;
    player.maxMslL = player.mslL = pL.mag;
    player.rldR = player.rldL = player.rldPodR = player.rldPodL = 0;
  }

  function rebuildPlayerMech(partial = {}) {
    playerConfig = { ...playerConfig, ...partial };
    if (playerMech) scene.remove(playerMech.root);
    playerMech = M().buildMech({ ...playerConfig, team: skirmishCfg.team });
    scene.add(playerMech.root);
    playerMech.root.position.copy(mode === 'playing' ? player.pos : new THREE.Vector3(0, 0, 0));
    syncPlayerAmmo();
  }

  function switchMechLive(mechId) {
    const spec = C().MECHS[mechId];
    if (!spec) return;
    rebuildPlayerMech({
      mechId, paint: spec.defaultPaint, decal: spec.defaultDecal, optic: spec.defaultOptic,
      weaponR: spec.defaultLoadout.weaponR, weaponL: spec.defaultLoadout.weaponL,
      podR: spec.defaultLoadout.podR, podL: spec.defaultLoadout.podL
    });
    if (mode === 'playing') showToast(`CHASSIS: ${spec.code} ${spec.name}`);
  }

  
  function applyMapLighting(mapId) {
    const cfg = W().MAP_LIST.find(m => m.id === mapId) || W().MAP_LIST[0];
    if (!window._ironfallSkyUniforms || !window._ironfallSun) return;
    scene.background.setHex(cfg.fog);
    scene.fog.color.setHex(cfg.fog);
    scene.fog.density = cfg.fogD;
    window._ironfallSkyUniforms.topColor.value.setHex(cfg.sky);
    window._ironfallSkyUniforms.horizonColor.value.setHex(cfg.horizon);
    window._ironfallSkyUniforms.bottomColor.value.setHex(cfg.ground);
    window._ironfallSun.color.setHex(cfg.sun);
    window._ironfallSun.intensity = cfg.sunInt;
    window._ironfallHemi.intensity = cfg.hemiInt;
  }

  function loadMap(mapId) {
    currentMapId = mapId || 'industrial';
    if (world) world.dispose();
    world = W().buildWorld(scene, currentMapId);
    applyMapLighting(currentMapId);
    if (mode !== 'playing') playerMech.root.position.set(0, 0, 0);
  }

  function resetDemoWorld() {
    clearAiUnits();
    fireEmitters.length = 0;
    if (world) world.dispose();
    world = W().buildWorld(scene, currentMapId); applyMapLighting(currentMapId);
    player.pos.set(0, world.getTerrainHeight(0, 18), 18);
    player.limbs = makeFreshLimbs();
    player.alive = true; player.heat = 0; player.overheated = false;
    playerMech.applyDamageVisuals(player.limbs);
    playerMech.root.rotation.set(0, 0, 0);
    syncPlayerAmmo();
    showToast('SECTOR RESET');
  }

  function spawnSpreadPos(team, slotIndex, totalInTeam) {
    // Spread up to 10 mechs cleanly in staggered wide formation facing opposing end!
    const zBase = team === 'blue' ? 195 : -195;
    const cols = Math.min(5, totalInTeam);
    const col = slotIndex % cols;
    const row = Math.floor(slotIndex / cols);
    const spacingX = 16;
    const x = (col - (cols - 1) / 2) * spacingX;
    const z = zBase + (team === 'blue' ? row * 16 : -row * 16);
    return new THREE.Vector3(x, world.getTerrainHeight(x, z), z);
  }

  function randomLoadoutFor() {
    const pick = arr => arr[Math.floor(Math.random() * arr.length)].id;
    return { weaponR: pick(C().WEAPONS), weaponL: pick(C().WEAPONS), podR: pick(C().PODS), podL: pick(C().PODS) };
  }
  function spawnAiUnit(team, slotCfg, spawnPos, faceYaw) {
    const isRand = slotCfg.mechId === 'random';
    const pickedId = isRand ? mechIds[Math.floor(Math.random() * mechIds.length)] : slotCfg.mechId;
    const spec = C().MECHS[pickedId] || C().MECHS.kr01;
    const lo = isRand ? randomLoadoutFor() : slotCfg;
    const paint = team === 'red' ? '#63483f' : spec.defaultPaint;
    const mech = M().buildMech({
      mechId: spec.id, paint, decal: slotCfg.name.slice(0, 5),
      optic: team === 'red' ? '#df3f3a' : '#4cc9ff',
      weaponR: lo.weaponR, weaponL: lo.weaponL,
      podR: lo.podR, podL: lo.podL,
      team, weathering: 1
    });
    mech.root.position.copy(spawnPos);
    mech.root.rotation.y = faceYaw;
    scene.add(mech.root);

    const wR = C().WEAPONS.find(w => w.id === lo.weaponR) || C().WEAPONS[0];
    const wL = C().WEAPONS.find(w => w.id === lo.weaponL) || C().WEAPONS[1];
    const pR = C().PODS.find(p => p.id === lo.podR) || C().PODS[0];
    const pL = C().PODS.find(p => p.id === lo.podL) || C().PODS[1];
    const baseHp = 180 + spec.stats.armor * 2.2;

    aiUnits.push({
      team, name: slotCfg.name, mech, spec, pos: spawnPos.clone(), vel: new THREE.Vector3(),
      yaw: faceYaw, hp: baseHp, maxHp: baseHp, alive: true,
      limbs: makeFreshLimbs(),
      wR, wL, pR, pL,
      ammoR: wR.mag, ammoL: wL.mag, mslR: pR.mag, mslL: pL.mag,
      cdR: 0.4 + Math.random() * 0.6, cdL: 0.6 + Math.random() * 0.6,
      cdPodR: 1.5 + Math.random() * 1.5, cdPodL: 2.0 + Math.random() * 1.5,
      rldR: 0, rldL: 0, rldPodR: 0, rldPodL: 0,
      targetRef: null, targetTimer: Math.random() * 0.4,
      tacticTimer: 1 + Math.random() * 1.5, strafeDir: Math.random() > 0.5 ? 1 : -1,
      dodgeTimer: 0, dodgeDir: 1, fallAngle: 0
    });
  }

  function deploy(opts = {}) {
    matchMode = opts.mode || 'demo';
    matchOver = false;
    if (opts.mapId && opts.mapId !== currentMapId) loadMap(opts.mapId);
    clearAiUnits();
    fireEmitters.length = 0;

    player.limbs = makeFreshLimbs();
    player.alive = true; player.heat = 0; player.overheated = false;
    player.vel.set(0, 0, 0); player.pitch = 0;
    syncPlayerAmmo();
    playerMech.applyDamageVisuals(player.limbs);
    playerMech.root.rotation.set(0, 0, 0);

    remoteUnit = null; remotes = {}; myNetId = opts.myId;
    gameType = ['dm', 'hp', 'cap'].includes(opts.gameType) ? opts.gameType : (matchMode === 'skirmish' ? skirmishCfg.mode : 'dm');
    matchScoreLimit = Number.isFinite(Number(opts.scoreLimit)) ? Number(opts.scoreLimit) : (matchMode === 'skirmish' ? skirmishCfg.scoreLimit : (gameType === 'cap' ? 100 : gameType === 'hp' ? 30 : 20));
    overSent = false; hpClock = 0; capClock = 0; killerId = null; player.res = fullReserve(); mpScore = { blue: 0, red: 0 }; mpRound++;
    waitingToSpawn = !!opts.waitForSpawn;
    if (document.getElementById('cap-strip')) document.getElementById('cap-strip').style.display = gameType === 'cap' ? 'flex' : 'none';
    if (document.getElementById('dm-score')) document.getElementById('dm-score').remove();
    if (opts.mode === 'multiplayer' || opts.mode === 'skirmish') scoreBoard();
    if (matchMode === 'multiplayer') {
      mpTeam = opts.localTeam === 'red' ? 'red' : 'blue';
      // Wide-open unobstructed 44m duel lane on all 5 maps
      const myX = mpTeam === 'blue' ? -22 : 22;
      const duelZ = 44;
      const slotZ = i => duelZ + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 7;
      const slots = { blue: 0, red: 0 };
      const order = opts.players || [];
      const zOf = {}; order.forEach(pl => { zOf[pl.id] = slotZ(slots[pl.team]++); });
      const myZ = zOf[opts.myId] ?? duelZ;
      player.pos.set(myX, Math.max(0, world.getTerrainHeight(myX, myZ)), myZ);
      // Local mech faces opponent directly across the open apron
      player.yaw = mpTeam === 'blue' ? Math.PI / 2 : -Math.PI / 2;
      player.torsoYaw = mpTeam === 'blue' ? -Math.PI / 2 : Math.PI / 2;
      playerMech.root.visible = true;
      playerMech.headPivot.visible = true;

      addRemote = pl => {
      zOf[pl.id] = zOf[pl.id] ?? duelZ + (Math.random() - 0.5) * 30;
      const oppTeam = pl.team;
      const oppX = oppTeam === 'blue' ? -22 : 22;
      const oppSpec = C().MECHS[pl?.mechId] || C().MECHS.kr01;
      const oppMech = M().buildMech({
        mechId: oppSpec.id,
        team: oppTeam,
        paint: oppTeam === 'blue' ? '#5b7f9e' : '#9e5348',
        optic: oppTeam === 'blue' ? '#58c9b9' : '#ff5f52',
        decal: (pl?.callsign || 'RIVAL').slice(0, 4).toUpperCase(),
        weaponR: oppSpec.defaultLoadout.weaponR,
        weaponL: oppSpec.defaultLoadout.weaponL,
        podR: oppSpec.defaultLoadout.podR,
        podL: oppSpec.defaultLoadout.podL
      });
      // High-visibility ground ring so the opponent mech is unmistakable in all lighting/fog
      const ringGeo = new THREE.RingGeometry(2.3, 2.85, 24).rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({ color: oppTeam === 'blue' ? 0x4ea3d9 : 0xe05248, side: THREE.DoubleSide, transparent: true, opacity: 0.82, depthWrite: false });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.12;
      oppMech.root.add(ring);

      const oppPos = new THREE.Vector3(oppX, Math.max(0, world.getTerrainHeight(oppX, zOf[pl.id])), zOf[pl.id]);
      oppMech.root.position.copy(oppPos);
      oppMech.root.rotation.y = oppTeam === 'blue' ? Math.PI / 2 : -Math.PI / 2;
      oppMech.root.visible = true;
      scene.add(oppMech.root);
      remoteUnit = {
        isRemote: true,
        id: pl?.id || 'remote',
        team: oppTeam,
        name: pl?.callsign || 'OPPONENT',
        spec: oppSpec,
        mech: oppMech,
        pos: oppPos.clone(),
        targetPos: oppPos.clone(),
        yaw: oppTeam === 'blue' ? Math.PI / 2 : -Math.PI / 2,
        targetYaw: oppTeam === 'blue' ? Math.PI / 2 : -Math.PI / 2,
        torsoYaw: oppTeam === 'blue' ? -Math.PI / 2 : Math.PI / 2,
        targetTorsoYaw: oppTeam === 'blue' ? -Math.PI / 2 : Math.PI / 2,
        pitch: 0,
        targetPitch: 0,
        grounded: true,
        isRunning: false,
        vel: new THREE.Vector3(),
        speed: 0,
        hp: 100,
        maxHp: 100,
        alive: true,
        limbs: makeFreshLimbs(),
        fallAngle: 0
      };
      aiUnits.push(remoteUnit);
      remotes[pl.id] = remoteUnit;
      };
      order.filter(pl => pl.id !== opts.myId).forEach(addRemote);
      showToast(`ONLINE // ${slots.blue}v${slots.red}`);
    } else if (matchMode === 'skirmish') {
      const allyCount = Math.max(1, Math.min(10, skirmishCfg.allyCount));
      const enemyCount = Math.max(1, Math.min(10, skirmishCfg.enemyCount));
      const pTeam = skirmishCfg.team;
      const eTeam = pTeam === 'blue' ? 'red' : 'blue';

      // Player spawns center front of their team's far apron (390m apart!)
      const myPos = spawnSpreadPos(pTeam, 0, allyCount);
      player.pos.copy(myPos);
      player.yaw = pTeam === 'blue' ? Math.PI : 0;
      player.torsoYaw = pTeam === 'blue' ? 0 : Math.PI;

      for (let i = 1; i < allyCount; i++) {
        spawnAiUnit(pTeam, skirmishCfg.allyRoster[i], spawnSpreadPos(pTeam, i, allyCount), pTeam === 'blue' ? Math.PI : 0);
      }
      for (let i = 0; i < enemyCount; i++) {
        spawnAiUnit(eTeam, skirmishCfg.enemyRoster[i], spawnSpreadPos(eTeam, i, enemyCount), eTeam === 'blue' ? Math.PI : 0);
      }
      showToast(`${allyCount}v${enemyCount} DEPLOYED // 390M SEPARATION`);
    } else {
      player.pos.set(0, world.getTerrainHeight(0, 22), 22);
      player.yaw = Math.PI; player.torsoYaw = 0;
      showToast('FREE RANGE SANDBOX');
    }
    mode = 'playing';
  }

  function setMode(next) {
    mode = next;
    if (next !== 'playing' && document.pointerLockElement) document.exitPointerLock?.();
    if (next === 'menu' || next === 'select' || next === 'customize' || next === 'skirmish') {
      playerMech.root.position.set(0, 0, 0);
      playerMech.root.rotation.set(0, 0, 0);
      playerMech.torsoPivot.rotation.set(0, 0, 0);
      playerMech.headPivot.visible = true;
    }
  }

  function spawnDebris(pos, color, count = 6, scale = 1.0) {
    for (let i = 0; i < count; i++) {
      if (debris.length > 42) {
        const old = debris.shift();
        scene.remove(old.mesh);
      }
      const pickGeo = i % 3 === 0 ? sharedPlateGeo : i % 3 === 1 ? sharedBeamGeo : sharedDebrisGeo;
      const m = new THREE.Mesh(pickGeo, new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.25 }));
      m.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 1.6, Math.random() * 1.2, (Math.random() - 0.5) * 1.6));
      m.scale.setScalar(scale * (0.65 + Math.random() * 0.9));
      scene.add(m);
      debris.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 14, 6 + Math.random() * 10, (Math.random() - 0.5) * 14),
        rot: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
        age: 0, life: 4.5 + Math.random() * 2.5, sleeping: false
      });
    }
  }

  function spawnDustPuff(pos, count = 4) {
    for (let i = 0; i < count; i++) {
      spawnParticle(
        pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.3, (Math.random() - 0.5) * 1.4)),
        new THREE.Vector3((Math.random() - 0.5) * 4, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 4),
        0x9c988c, 0.65, 0.85, 2.2, 0
      );
    }
  }

  function spawnExplosion(pos, scale = 1.0, smokeCloud = false) {
    const mult = gfxSettings.effects === 'low' ? 0.55 : 1.0;
    if (smokeCloud) {
      for (let i = 0; i < Math.round(12 * mult); i++) {
        spawnParticle(pos.clone(), new THREE.Vector3((Math.random() - 0.5) * 9, 2 + Math.random() * 4, (Math.random() - 0.5) * 9), 0xd4d8db, 1.8 * scale, 4.5, 2.6, 0);
      }
      return;
    }
    // Flash core
    spawnParticle(pos.clone(), new THREE.Vector3(0, 1.2, 0), 0xffe4a0, 1.8 * scale, 0.22, 3.2, 0);
    // Fireballs
    for (let i = 0; i < Math.round(7 * mult); i++) {
      spawnParticle(pos.clone(), new THREE.Vector3((Math.random() - 0.5) * 10 * scale, 3 + Math.random() * 7 * scale, (Math.random() - 0.5) * 10 * scale), i % 2 === 0 ? 0xff7b2e : 0xffb84d, 0.9 * scale, 0.55, 2.1, -1.5);
    }
    // Dark smoke plume
    for (let i = 0; i < Math.round(6 * mult); i++) {
      spawnParticle(pos.clone(), new THREE.Vector3((Math.random() - 0.5) * 6 * scale, 2.5 + Math.random() * 5 * scale, (Math.random() - 0.5) * 6 * scale), 0x3b3d3e, 1.1 * scale, 1.8, 2.8, -0.8);
    }
    window.IronfallAudio.playExplosion(scale);
  }

  function applyDamageToLimbs(limbs, mechRef, dmg, hitPart) {
    const part = hitPart || ['torso', 'torso', 'rArm', 'lArm', 'shoulders', 'lLeg', 'rLeg', 'head'][Math.floor(Math.random() * 8)];
    const prev = limbs[part];
    limbs[part] = Math.max(0, limbs[part] - dmg);
    if (part !== 'torso') limbs.torso = Math.max(0, limbs.torso - dmg * 0.28);

    // Physical part detachment when hitting 0!
    if (prev > 0 && limbs[part] <= 0 && (part === 'rArm' || part === 'lArm' || part === 'shoulders')) {
      const wp = mechRef.getPartWorldPos(part);
      spawnExplosion(wp, 0.95);
      spawnDebris(wp, 0x3f4347, 6, 1.3);
      addFireEmitter(wp, 8, 18, 0.65);
    }
    mechRef.applyDamageVisuals(limbs);
    return part;
  }

  function applyDamageToPlayer(dmg) {
    if (!player.alive || matchOver) return;
    const part = applyDamageToLimbs(player.limbs, playerMech, dmg * (hasEq('reactive') ? 0.78 : 1.0));
    player.shake = Math.min(0.32, player.shake + 0.14);
    if (player.limbs[part] <= 0 && (part === 'rArm' || part === 'lArm' || part === 'shoulders')) {
      showToast(`${part.toUpperCase()} DESTROYED`);
    }
    if (player.limbs.torso <= 0 && player.alive) {
      player.alive = false;
      spawnExplosion(player.pos.clone().add(new THREE.Vector3(0, 2.5, 0)), 1.9);
      addFireEmitter(player.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), 22, 40, 1.2);
      playerMech.root.rotation.x = Math.PI / 2.15;

      // AUTOMATIC ALLIED PILOT TRANSFER — pick healthiest surviving ally!
      if (matchMode === 'skirmish') {
        const allies = aiUnits.filter(u => u.team === skirmishCfg.team && u.alive);
        if (allies.length > 0) {
          allies.sort((a, b) => (b.hp / b.maxHp) - (a.hp / a.maxHp));
          const best = allies[0];
          const idx = aiUnits.indexOf(best);
          if (idx >= 0) aiUnits.splice(idx, 1);
          scene.remove(best.mech.root);

          player.pos.copy(best.pos);
          player.yaw = best.yaw;
          player.torsoYaw = best.yaw - Math.PI;
          player.vel.set(0, 0, 0);
          player.limbs = { ...best.limbs };
          player.alive = true;
          player.heat = 0; player.overheated = false;

          rebuildPlayerMech({
            mechId: best.spec.id,
            paint: best.spec.defaultPaint,
            decal: best.name.slice(0, 5),
            weaponR: best.wR.id,
            weaponL: best.wL.id,
            podR: best.pR.id,
            podL: best.pL.id
          });
          playerMech.root.position.copy(player.pos);
          playerMech.applyDamageVisuals(player.limbs);
          showToast(`PILOT TRANSFER → ${best.name} (${best.spec.code})`, 2.6);
          return;
        }
      }
      showToast('CHASSIS CRITICAL');
      if (matchMode === 'multiplayer' && mpCallbacks?.onState) {
        mpCallbacks.onState({
          pos: [player.pos.x, player.pos.y, player.pos.z],
          yaw: player.yaw,
          torsoYaw: player.torsoYaw,
          speed: 0,
          limbs: player.limbs,
          hp: 0,
          alive: false
        });
      }
      if (matchMode === 'multiplayer') {
        countDeath(mpTeam); scheduleRespawn();
      } else {
        checkMatchOutcome();
      }
    }
  }

  function applyTestDamage() {
    applyDamageToPlayer(28);
    showToast('DIAGNOSTIC IMPACT');
  }

  function damageDestructible(d, dmg, hitPos, fromRemote = false) {
    if (d.destroyed) return;
    d.hp -= dmg;
    if (d.kind === 'tree') d.wobble = 1.0;
    spawnParticle(hitPos, new THREE.Vector3((Math.random() - 0.5) * 6, 3, (Math.random() - 0.5) * 6), d.kind === 'tree' ? 0x5c4734 : 0xffcc6e, 0.35, 0.4, 1.4, 14);
    if (d.hp < d.maxHp * 0.5 && Math.random() < 0.4) {
      spawnParticle(d.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), new THREE.Vector3(0, 3.2, 0), 0x424446, 0.9, 1.6, 2.2, 0);
    }
    if (d.hp <= 0) {
      d.destroyed = true;
      if (d.collider) d.collider.active = false;
      if (!fromRemote && matchMode === 'multiplayer' && mpCallbacks?.onDestruct) {
        const idx = world.destructibles.indexOf(d);
        if (idx >= 0) mpCallbacks.onDestruct({ idx });
      }
      if (d.kind === 'silo') {
        spawnExplosion(d.pos, 2.0);
        spawnDebris(d.pos, 0x52565a, 10, 1.2);
        addFireEmitter(d.pos.clone().setY(world.getTerrainHeight(d.pos.x, d.pos.z) + 1.2), 24, 42, 1.3);
      } else if (d.kind === 'structure' || d.kind === 'container') {
        spawnExplosion(d.pos, 1.35);
        spawnDebris(d.pos, 0x4d4a44, 12, 1.4);
        spawnDustPuff(d.pos, 10);
        addFireEmitter(d.pos.clone().setY(world.getTerrainHeight(d.pos.x, d.pos.z) + 1.0), 18, 36, 1.1);
      } else if (d.kind === 'tree') {
        spawnDebris(d.pos, 0x4a3b2c, 4, 0.7);
        spawnDustPuff(d.pos, 4);
      } else {
        spawnExplosion(d.pos, 1.45);
        spawnDebris(d.pos, 0x3b3532, 8, 1.1);
      }
    }
  }

  function damageAiUnit(u, dmg, hitPos) {
    if (!u.alive) return;
    if (u.isRemote && matchMode === 'multiplayer') {
      spawnParticle(hitPos, new THREE.Vector3((Math.random() - 0.5) * 8, 4.5, (Math.random() - 0.5) * 8), 0xffc864, 0.3, 0.45, 1.1, 16);
      if (mpCallbacks?.onHit) mpCallbacks.onHit({ to: u.id, damage: Math.max(4, dmg * 0.6) });
      return;
    }
    u.hp -= dmg;
    const hitRatio = dmg / u.maxHp;
    applyDamageToLimbs(u.limbs, u.mech, Math.max(10, hitRatio * 240));
    spawnParticle(hitPos, new THREE.Vector3((Math.random() - 0.5) * 8, 4.5, (Math.random() - 0.5) * 8), 0xffc864, 0.3, 0.45, 1.1, 16);
    if (u.hp <= 0) {
      u.alive = false;
      spawnExplosion(u.pos.clone().add(new THREE.Vector3(0, 2.4, 0)), 1.75);
      spawnDebris(u.pos.clone().add(new THREE.Vector3(0, 2.2, 0)), 0x3b3532, 10, 1.2);
      addFireEmitter(u.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 22, 40, 1.15);
      showToast(`${u.name} DESTROYED`);
      if (matchMode === 'skirmish' && gameType === 'dm') countDeath(u.team);
      if (matchMode === 'skirmish' && gameType !== 'dm') setTimeout(() => { if (!matchOver && u.mech) { u.alive = true; u.hp = u.maxHp; u.limbs = makeFreshLimbs(); u.fallAngle = 0; u.mech.root.rotation.x = 0; const sp = spawnSpreadPos(u.team, Math.floor(Math.random() * 5), 5); u.pos.copy(sp); u.mech.root.position.copy(sp); u.mech.applyDamageVisuals(u.limbs); } }, 4500);
      checkMatchOutcome();
    }
  }

  function applySplash(pos, radius, dmg, ownerTeam, smokeCloud = false) {
    spawnExplosion(pos, Math.min(2.0, 0.65 + radius * 0.14), smokeCloud);
    if (smokeCloud) return;
    world.destructibles.forEach(d => { if (!d.destroyed && d.pos.distanceTo(pos) < radius + d.radius) damageDestructible(d, dmg * 0.75, pos); });
    aiUnits.forEach(u => { if (u.alive && u.team !== ownerTeam && u.pos.distanceTo(pos) < radius + 3.0) damageAiUnit(u, dmg * 0.85, pos); });
    if (matchMode === 'skirmish' && ownerTeam !== skirmishCfg.team && player.pos.distanceTo(pos) < radius + 2.8) applyDamageToPlayer(dmg * 0.7);
  }

  let mpScore = { blue: 0, red: 0 }, mpRound = 0, matchScoreLimit = 20, capClock = 0, capMeshes = [], waitingToSpawn = false;
  function modeLabel() {
    const lim = matchScoreLimit === 0 ? '∞' : matchScoreLimit;
    return gameType === 'hp' ? `HARDLINE ${lim}` : gameType === 'cap' ? `CAPTURE ${lim}` : `DEATHMATCH ${lim}`;
  }
  function scoreBoard(text) {
    let d = document.getElementById('dm-score');
    if (!d) {
      d = document.createElement('div'); d.id = 'dm-score';
      d.style.cssText = 'position:absolute;left:50%;top:8px;transform:translateX(-50%);font:bold 16px monospace;color:#fff;text-shadow:0 0 6px #000;pointer-events:none;white-space:nowrap;z-index:15';
      document.getElementById('screen-hud').appendChild(d);
    }
    d.textContent = text || `BLUE ${mpScore.blue}  |  ${modeLabel()}  |  ${mpScore.red} RED`;
  }
  function countDeath(team) {
    if ((matchMode !== 'multiplayer' && matchMode !== 'skirmish') || matchOver || gameType !== 'dm') return;
    const winner = team === 'blue' ? 'red' : 'blue';
    mpScore[winner]++; scoreBoard();
    const myT = matchMode === 'multiplayer' ? mpTeam : skirmishCfg.team;
    if (matchScoreLimit > 0 && mpScore[winner] >= matchScoreLimit) { matchOver = true; onMatchEnd?.(winner === myT ? 'VICTORY' : 'DEFEAT'); }
  }
  function checkTeams() {
    if (matchMode !== 'multiplayer' || matchOver) return;
    if (!Object.values(remotes).some(u => u.team !== mpTeam)) { matchOver = true; onMatchEnd?.('VICTORY'); }
  }
  function farSpawn() {
    const foes = Object.values(remotes).filter(u => u.team !== mpTeam && u.alive);
    const spots = [];
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2, r = 25 + Math.random() * 55, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (world.getTerrainHeight(x, z) < -0.3 || world.colliders.some(c => c.active && Math.hypot(x - c.x, z - c.z) < c.r + 3)) continue;
      spots.push({ x, z, d: Math.min(999, ...foes.map(f => Math.hypot(x - f.pos.x, z - f.pos.z))) });
    }
    spots.sort((m, n) => n.d - m.d);
    return spots[Math.floor(Math.random() * Math.min(4, spots.length))] || { x: 0, z: 44 };
  }
  function scheduleRespawn() {
    const round = mpRound;
    let left = 5;
    let choice = playerConfig.mechId;
    const picker = document.createElement('div');
    picker.style.cssText = 'position:absolute;left:50%;top:38px;transform:translateX(-50%);z-index:50;display:flex;gap:6px;pointer-events:auto';
    Object.values(C().MECHS).forEach(m => {
      const btn = document.createElement('button');
      btn.className = 'tac-btn small' + (m.id === choice ? ' amber' : ''); btn.textContent = m.code;
      btn.onpointerdown = e => { e.stopPropagation(); choice = m.id; [...picker.children].forEach(c => c.classList.toggle('amber', c === btn)); };
      picker.appendChild(btn);
    });
    document.exitPointerLock?.();
    document.getElementById('screen-hud').appendChild(picker);
    const tick = () => {
      if (round !== mpRound || matchOver) return picker.remove();
      if (left > 0) { scoreBoard(`BLUE ${mpScore.blue} | RESPAWN ${left--} | ${mpScore.red} RED`); return setTimeout(tick, 1000); }
      const spot = farSpawn();
      player.pos.set(spot.x, Math.max(0, world.getTerrainHeight(spot.x, spot.z)), spot.z);
      player.vel.set(0, 0, 0);
      player.res = fullReserve(); player.ammoR = player.maxAmmoR; player.ammoL = player.maxAmmoL; player.mslR = player.maxMslR; player.mslL = player.maxMslL;
      player.limbs = makeFreshLimbs(); player.hp = 100; player.alive = true; player.heat = 0; player.overheated = false;
      picker.remove();
      rebuildPlayerMech(choice === playerConfig.mechId ? {} : { mechId: choice, ...C().MECHS[choice].defaultLoadout });
      playerMech.root.position.copy(player.pos);
      scoreBoard();
    };
    tick();
  }

  function checkMatchOutcome() {
    if (matchMode !== 'skirmish' || matchOver || gameType !== 'dm' || matchScoreLimit === 0) return;
    const myTeam = skirmishCfg.team;
    const enemyTeam = myTeam === 'blue' ? 'red' : 'blue';
    const myAlive = (player.alive ? 1 : 0) + aiUnits.filter(u => u.team === myTeam && u.alive).length;
    const enemyAlive = aiUnits.filter(u => u.team === enemyTeam && u.alive).length;
    if (enemyAlive === 0 || myAlive === 0) {
      matchOver = true;
      if (onMatchEnd) onMatchEnd(enemyAlive === 0 ? 'VICTORY' : 'DEFEAT');
    }
  }

  function getAimDir(origin) {
    const ray = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(player.pitch, player.torsoYaw, 0, 'YXZ'));
    return camera.position.clone().addScaledVector(ray, 140).sub(origin).normalize();
  }

  function fireHand(side) {
    if (!player.alive) return;
    const isR = side === 'R';
    if (isR ? player.limbs.rArm <= 0 : player.limbs.lArm <= 0) return; // Destroyed arm disabled!
    const wpn = C().WEAPONS.find(w => w.id === (isR ? playerConfig.weaponR : playerConfig.weaponL)) || C().WEAPONS[0];
    const core = C().CORES.find(c => c.id === playerConfig.core) || C().CORES[0];
    if (isR ? (player.cdR > 0 || player.rldR > 0) : (player.cdL > 0 || player.rldL > 0)) return;
    if (player.overheated) return;
    const ammoKey = isR ? 'ammoR' : 'ammoL';
    if (player[ammoKey] <= 0) { startReloadPrimary(side); return; }

    player[ammoKey] -= 1;
    if (isR) player.cdR = wpn.fireRate; else player.cdL = wpn.fireRate;
    player.heat = Math.min(100, player.heat + wpn.heatPerShot * (hasEq('coolant') ? 0.65 : 1.0) / core.coolMult);
    if (player.heat >= 100) { player.overheated = true; showToast('THERMAL OVERHEAT'); }

    const muzzle = new THREE.Vector3();
    (isR ? playerMech.muzzleR : playerMech.muzzleL).getWorldPosition(muzzle);
    const dmg = wpn.damage * core.damageMult * (hasEq('overcharge') ? 1.18 : 1.0);
    const ownerTeam = matchMode === 'multiplayer' ? mpTeam : (matchMode === 'skirmish' ? skirmishCfg.team : 'blue');

    for (let p = 0; p < (wpn.pellets || 1); p++) {
      const dir = getAimDir(muzzle);
      const sp = wpn.spread * (hasEq('lockon') ? 0.6 : 1.0);
      dir.x += (Math.random() - 0.5) * sp; dir.y += (Math.random() - 0.5) * sp; dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();
      const mesh = new THREE.Mesh(sharedProjGeo, new THREE.MeshBasicMaterial({ color: wpn.color }));
      mesh.position.copy(muzzle); mesh.lookAt(muzzle.clone().add(dir)); scene.add(mesh);
      const velVec = dir.clone().multiplyScalar(wpn.speed);
      projectiles.push({ mesh, pos: muzzle.clone(), vel: velVec, damage: dmg, splash: wpn.splash || 0, ownerTeam, life: 2.5 });
      if (matchMode === 'multiplayer' && mpCallbacks?.onFire) {
        mpCallbacks.onFire({ origin: [muzzle.x, muzzle.y, muzzle.z], vel: [velVec.x, velVec.y, velVec.z], color: wpn.color, damage: dmg, splash: wpn.splash || 0 });
      }
    }
    spawnParticle(muzzle, new THREE.Vector3(0, 0.4, 0), wpn.color, 0.5, 0.08, 2.0, 0);
    spawnParticle(muzzle, new THREE.Vector3(0, 0, 0), 0xfff2a8, 1.1, 0.07, 3.0, 0);
    for (let k = 0; k < 3; k++) spawnParticle(muzzle, new THREE.Vector3((Math.random() - 0.5) * 9, Math.random() * 6, (Math.random() - 0.5) * 9), 0xffb030, 0.18, 0.25, 0.8, 18);
    if (isR) playerMech.triggerRecoilR(wpn.recoil * 2.5); else playerMech.triggerRecoilL(wpn.recoil * 2.5);
    player.shake = Math.min(0.26, player.shake + wpn.recoil * (hasEq('stabilizer') ? 0.07 : 0.14));
    window.IronfallAudio.playWeaponFire(wpn.sfx);
  }

  function firePod(side) {
    if (!player.alive || player.limbs.shoulders <= 0) return;
    const isR = side === 'R';
    const pod = C().PODS.find(p => p.id === (isR ? playerConfig.podR : playerConfig.podL)) || C().PODS[0];
    if (isR ? (player.cdPodR > 0 || player.rldPodR > 0) : (player.cdPodL > 0 || player.rldPodL > 0)) return;
    const countKey = isR ? 'mslR' : 'mslL';
    if (player[countKey] <= 0) { startReloadSecondary(side); return; }

    const salvo = Math.min(pod.salvo, player[countKey]);
    player[countKey] -= salvo;
    if (isR) player.cdPodR = pod.cooldown; else player.cdPodL = pod.cooldown;
    if (player[countKey] <= 0) startReloadSecondary(side);

    const aimDir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(player.pitch, player.torsoYaw, 0, 'YXZ'));
    const aimPt = camera.position.clone().addScaledVector(aimDir, 110);
    const lps = isR ? playerMech.launchPointsR : playerMech.launchPointsL;
    const ownerTeam = matchMode === 'multiplayer' ? mpTeam : (matchMode === 'skirmish' ? skirmishCfg.team : 'blue');

    for (let i = 0; i < salvo; i++) {
      const sp = new THREE.Vector3(); lps[i % lps.length].getWorldPosition(sp);
      const mesh = pod.direct ? new THREE.Mesh(sharedMissileGeo, new THREE.MeshBasicMaterial({ color: 0x62ecff })) : makeMissileMesh(0xe4eaed, !!pod.artillery);
      mesh.position.copy(sp); scene.add(mesh);
      if (pod.direct) {
        const dVel = getAimDir(sp).multiplyScalar(pod.speed);
        projectiles.push({ mesh, pos: sp, vel: dVel, damage: pod.damage, splash: pod.splash, ownerTeam, life: 2.8 });
        if (matchMode === 'multiplayer' && mpCallbacks?.onFire) {
          mpCallbacks.onFire({ origin: [sp.x, sp.y, sp.z], vel: [dVel.x, dVel.y, dVel.z], color: 0x62ecff, damage: pod.damage, splash: pod.splash });
        }
      } else {
        const mVel = new THREE.Vector3((Math.random() - 0.5) * 6 + aimDir.x * (pod.artillery ? 12 : 18), (pod.artillery ? 29 : 14) + Math.random() * 5, (Math.random() - 0.5) * 6 + aimDir.z * (pod.artillery ? 12 : 18));
        const mTarget = aimPt.clone().add(new THREE.Vector3((Math.random() - 0.5) * 5, 0, (Math.random() - 0.5) * 5));
        missiles.push({
          mesh, pos: sp, ownerTeam, vel: mVel, target: mTarget,
          speed: pod.speed, damage: pod.damage, splash: pod.splash, artillery: !!pod.artillery, smokeCloud: !!pod.smokeCloud, age: 0, life: pod.artillery ? 7.5 : 5.5, smokeTimer: 0
        });
        if (matchMode === 'multiplayer' && mpCallbacks?.onFire) {
          mpCallbacks.onFire({ missile: true, origin: [sp.x, sp.y, sp.z], vel: [mVel.x, mVel.y, mVel.z], target: [mTarget.x, mTarget.y, mTarget.z], speed: pod.speed, damage: pod.damage, splash: pod.splash, smokeCloud: !!pod.smokeCloud });
        }
      }
    }
    window.IronfallAudio.playMissileLaunch();
  }

  // v2.1: limited ammo, supply crates, killer spectate (multiplayer)
  let crates = [], killerId = null;
  const fullReserve = () => ({ R: 3, L: 3, PR: 2, PL: 2 });
  function useMag(k) {
    if (matchMode !== 'multiplayer') return true;
    player.res = player.res || fullReserve();
    if (player.res[k] <= 0) return false;
    player.res[k]--; return true;
  }
  let gameType = 'dm', zone = null, hpClock = 0;
  function applyScore(sc) {
    if (matchMode !== 'multiplayer' || matchOver || !sc) return;
    mpScore = { blue: sc.blue, red: sc.red };
    if (player.alive) scoreBoard();
    const limit = matchScoreLimit;
    const winner = limit > 0 ? (mpScore.blue >= limit ? 'blue' : mpScore.red >= limit ? 'red' : null) : null;
    if (winner) { matchOver = true; onMatchEnd?.(winner === mpTeam ? 'VICTORY' : 'DEFEAT'); }
  }
  function captureABC(dt) {
    const on = (matchMode === 'multiplayer' || matchMode === 'skirmish') && gameType === 'cap';
    const strip = document.getElementById('cap-strip');
    if (strip) strip.style.display = on ? 'flex' : 'none';
    if (!on) { capMeshes.forEach(c => { c.ring.visible = false; }); return; }
    const pts = world.capturePoints || [{ id: 'A', x: -58, z: 54 }, { id: 'B', x: 0, z: 0 }, { id: 'C', x: 58, z: -54 }];
    if (!capMeshes.length) {
      pts.forEach(p => {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 1.8, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false }));
        ring.position.set(p.x, Math.max(0, world.getTerrainHeight(p.x, p.z)) + 0.9, p.z);
        scene.add(ring);
        capMeshes.push({ id: p.id, x: p.x, z: p.z, ring, owner: null });
      });
    }
    const myT = matchMode === 'multiplayer' ? mpTeam : skirmishCfg.team;
    const allUnits = [...aiUnits, ...(player.alive && !waitingToSpawn ? [{ alive: true, team: myT, pos: player.pos }] : [])];
    let blueOwned = 0, redOwned = 0;
    capMeshes.forEach(cm => {
      cm.ring.visible = true;
      cm.ring.position.set(cm.x, Math.max(0, world.getTerrainHeight(cm.x, cm.z)) + 0.9, cm.z);
      const present = new Set(allUnits.filter(u => u.alive && Math.hypot(u.pos.x - cm.x, u.pos.z - cm.z) < 12).map(u => u.team));
      if (present.size === 1) cm.owner = [...present][0];
      const contested = present.size > 1;
      cm.ring.material.color.setHex(contested ? 0xffd040 : cm.owner === 'blue' ? 0x3aa0ff : cm.owner === 'red' ? 0xff5040 : 0xffffff);
      const b = document.getElementById(`cap-badge-${cm.id}`);
      if (b) { b.className = 'cap-badge' + (contested ? ' contested' : cm.owner ? ' ' + cm.owner : ''); }
      if (cm.owner === 'blue') blueOwned++; else if (cm.owner === 'red') redOwned++;
    });
    if (matchOver) return;
    if (matchMode === 'multiplayer' && !mpCallbacks?.isHost?.()) return;
    capClock += dt;
    if (capClock >= 1) {
      capClock = 0;
      const sc = { blue: mpScore.blue + blueOwned, red: mpScore.red + redOwned };
      if (sc.blue !== mpScore.blue || sc.red !== mpScore.red) {
        if (matchMode === 'multiplayer') { mpCallbacks.onScore(sc); applyScore(sc); }
        else { mpScore = sc; scoreBoard(); if (matchScoreLimit > 0 && (mpScore.blue >= matchScoreLimit || mpScore.red >= matchScoreLimit)) { matchOver = true; onMatchEnd?.((mpScore.blue >= matchScoreLimit ? 'blue' : 'red') === myT ? 'VICTORY' : 'DEFEAT'); } }
      }
    }
  }

  function hardpoint(dt) {
    captureABC(dt);
    const on = (matchMode === 'multiplayer' || matchMode === 'skirmish') && gameType === 'hp';
    if (zone) zone.visible = on;
    if (!on || matchOver) return;
    if (!zone) {
      zone = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 1.2, 40, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
      zone.position.set(0, Math.max(0, world.getTerrainHeight(0, 44)) + 0.6, 44); scene.add(zone);
    }
    const inside = u => u.alive && Math.hypot(u.pos.x, u.pos.z - 44) < 10;
    const teams = new Set(Object.values(remotes).filter(inside).map(u => u.team));
    const myT = matchMode === 'multiplayer' ? mpTeam : skirmishCfg.team;
    if (matchMode === 'skirmish') aiUnits.filter(inside).forEach(u => teams.add(u.team));
    if (player.alive && !waitingToSpawn && inside(player)) teams.add(myT);
    const holder = teams.size === 1 ? [...teams][0] : null;
    zone.material.color.setHex(holder === 'blue' ? 0x3aa0ff : holder === 'red' ? 0xff5040 : teams.size ? 0xffd040 : 0xffffff);
    if (matchMode === 'multiplayer' && !mpCallbacks?.isHost?.()) return;
    hpClock = holder ? hpClock + dt : 0;
    if (hpClock >= 1) {
      hpClock = 0;
      const sc = { ...mpScore, [holder]: mpScore[holder] + 1 };
      if (matchMode === 'multiplayer') { mpCallbacks.onScore(sc); applyScore(sc); }
      else { mpScore = sc; scoreBoard(); if (matchScoreLimit > 0 && mpScore[holder] >= matchScoreLimit) { matchOver = true; onMatchEnd?.(holder === myT ? 'VICTORY' : 'DEFEAT'); } }
    }
  }

  function mpExtras(dt) {
    hardpoint(dt);
    if (matchMode !== 'multiplayer') { crates.forEach(c => c.mesh.visible = false); return; }
    if (!crates.length) {
      crates = [[0, 44], [0, -44], [44, 0], [-44, 0], [25, 25], [-25, -25]].map(([x, z]) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.6), new THREE.MeshBasicMaterial({ color: 0x4dff9a }));
        mesh.position.set(x, Math.max(0, world.getTerrainHeight(x, z)) + 1, z); scene.add(mesh);
        return { mesh, wait: 0 };
      });
    }
    crates.forEach(c => {
      c.wait -= dt; c.mesh.visible = c.wait <= 0; c.mesh.rotation.y += dt * 2;
      if (c.mesh.visible && player.alive && Math.hypot(player.pos.x - c.mesh.position.x, player.pos.z - c.mesh.position.z) < 4) { player.res = fullReserve(); c.wait = 20; }
    });
    const k = !player.alive && remotes[killerId];
    if (k && k.alive) {
      const back = new THREE.Vector3(0, 0, 14).applyAxisAngle(new THREE.Vector3(0, 1, 0), k.torsoYaw || 0);
      camera.position.copy(k.pos).add(back); camera.position.y += 9;
      camera.lookAt(k.pos.x, k.pos.y + 3, k.pos.z);
    }
  }

  function startReloadPrimary(side = 'BOTH') {
    const mod = hasEq('autoloader') ? 0.72 : 1.0;
    if ((side === 'R' || side === 'BOTH') && player.rldR <= 0 && player.ammoR < player.maxAmmoR && useMag('R')) player.rldR = C().WEAPONS.find(x => x.id === playerConfig.weaponR).reloadTime * mod;
    if ((side === 'L' || side === 'BOTH') && player.rldL <= 0 && player.ammoL < player.maxAmmoL && useMag('L')) player.rldL = C().WEAPONS.find(x => x.id === playerConfig.weaponL).reloadTime * mod;
  }

  function startReloadSecondary(side = 'BOTH') {
    const mod = hasEq('autoloader') ? 0.72 : 1.0;
    if ((side === 'R' || side === 'BOTH') && player.rldPodR <= 0 && player.mslR < player.maxMslR && useMag('PR')) player.rldPodR = C().PODS.find(x => x.id === playerConfig.podR).reloadTime * mod;
    if ((side === 'L' || side === 'BOTH') && player.rldPodL <= 0 && player.mslL < player.maxMslL && useMag('PL')) player.rldPodL = C().PODS.find(x => x.id === playerConfig.podL).reloadTime * mod;
  }

  function shortestAngleDiff(target, current) {
    let d = target - current;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  // === ADVANCED FULL-ARSENAL AI (Allies & Enemies, All 4 Weapon Slots, Personalities, Cached Targets) ===
  function updateAiUnits(dt) {
    if ((matchMode !== 'skirmish' && matchMode !== 'multiplayer') || matchOver) return;
    const diff = skirmishCfg.difficulty;

    for (let i = 0; i < aiUnits.length; i++) {
      const u = aiUnits[i];
      if (!u.alive) {
        if (u.fallAngle < Math.PI / 2.1) {
          u.fallAngle = Math.min(Math.PI / 2.1, u.fallAngle + dt * 1.6);
          u.mech.root.rotation.x = u.fallAngle;
        }
        continue;
      }
      if (u.isRemote) {
        u.mech.root.visible = true;
        if (u.pos.distanceTo(u.targetPos) > 25) u.pos.copy(u.targetPos);
        else u.pos.lerp(u.targetPos, Math.min(1, dt * 16));
        u.yaw += shortestAngleDiff(u.targetYaw, u.yaw) * Math.min(1, dt * 16);
        u.torsoYaw += shortestAngleDiff(u.targetTorsoYaw, u.torsoYaw) * Math.min(1, dt * 16);
        u.pitch += ((u.targetPitch || 0) - (u.pitch || 0)) * Math.min(1, dt * 16);
        u.mech.root.position.copy(u.pos);
        u.mech.root.rotation.y = u.yaw;
        u.mech.torsoPivot.rotation.y = shortestAngleDiff(u.torsoYaw + Math.PI, u.yaw);
        u.mech.setAimPitch(-(u.pitch || 0));
        u.mech.updateAnimation(dt, u.speed || 0, u.spec.runSpeed, u.grounded !== false, !!u.isRunning, null, 1);
        continue;
      }

      // Tick all 4 weapon cooldowns & reloads!
      u.cdR = Math.max(0, u.cdR - dt); u.cdL = Math.max(0, u.cdL - dt);
      u.cdPodR = Math.max(0, u.cdPodR - dt); u.cdPodL = Math.max(0, u.cdPodL - dt);
      if (u.rldR > 0 && (u.rldR -= dt) <= 0) u.ammoR = u.wR.mag;
      if (u.rldL > 0 && (u.rldL -= dt) <= 0) u.ammoL = u.wL.mag;
      if (u.rldPodR > 0 && (u.rldPodR -= dt) <= 0) u.mslR = u.pR.mag;
      if (u.rldPodL > 0 && (u.rldPodL -= dt) <= 0) u.mslL = u.pL.mag;

      // Cached target search (performance optimization for 10v10!)
      u.targetTimer -= dt;
      if (u.targetTimer <= 0 || !u.targetRef || !u.targetRef.alive) {
        u.targetTimer = 0.38 + Math.random() * 0.25;
        let best = null, bestD = 9999;
        if (u.team !== skirmishCfg.team && player.alive) {
          best = player; bestD = u.pos.distanceTo(player.pos);
        }
        for (let j = 0; j < aiUnits.length; j++) {
          const o = aiUnits[j];
          if (o.alive && o.team !== u.team) {
            const d = u.pos.distanceTo(o.pos);
            if (d < bestD) { bestD = d; best = o; }
          }
        }
        u.targetRef = best;
      }

      if (!u.targetRef) { u.mech.updateAnimation(dt, 0, u.spec.runSpeed, true, false); continue; }
      const targetPos = u.targetRef.pos;
      const targetDist = u.pos.distanceTo(targetPos);

      const toT = new THREE.Vector3().subVectors(targetPos, u.pos); toT.y = 0;
      const desiredYaw = Math.atan2(toT.x, toT.z);
      u.yaw += shortestAngleDiff(desiredYaw, u.yaw) * Math.min(1, dt * (diff === 'ace' ? 4.2 : 2.6));

      u.tacticTimer -= dt; u.dodgeTimer = Math.max(0, u.dodgeTimer - dt);
      if (u.tacticTimer <= 0) { u.tacticTimer = diff === 'ace' ? 1.5 : 2.6; u.strafeDir = Math.random() > 0.5 ? 1 : -1; }

      // Personality-based preferred range
      const pType = u.spec.personality || 'skirmisher';
      const optDist = pType === 'artillery' ? 95 : pType === 'brawler' ? 42 : pType === 'flanker' ? 36 : 58;
      const legFac = Math.min(u.limbs.lLeg, u.limbs.rLeg) / 100;
      const hpRatio = u.hp / u.maxHp;

      let moveDir = new THREE.Vector3();
      let isRunning = false;
      if (diff === 'ace' && u.dodgeTimer <= 0 && targetDist < 95 && Math.random() < dt * 0.65) {
        u.dodgeTimer = 0.68; u.dodgeDir = Math.random() > 0.5 ? 1 : -1;
      }
      if (u.dodgeTimer > 0) {
        moveDir.set(Math.cos(u.yaw) * u.dodgeDir, 0, -Math.sin(u.yaw) * u.dodgeDir); isRunning = true;
      } else if (diff === 'ace' && hpRatio < 0.36) {
        moveDir.copy(toT).normalize().multiplyScalar(-0.85);
        moveDir.x += Math.cos(u.yaw) * u.strafeDir * 0.55; moveDir.z += -Math.sin(u.yaw) * u.strafeDir * 0.55;
        isRunning = true;
      } else if (targetDist > optDist + 18) {
        moveDir.copy(toT).normalize();
        isRunning = targetDist > 110;
      } else if (targetDist < optDist - 14) {
        moveDir.copy(toT).normalize().multiplyScalar(-0.65);
      } else if (diff !== 'recruit') {
        moveDir.set(Math.cos(u.yaw) * u.strafeDir, 0, -Math.sin(u.yaw) * u.strafeDir);
      }

      const spd = (isRunning ? u.spec.runSpeed : u.spec.walkSpeed) * (0.55 + 0.45 * legFac);
      if (moveDir.lengthSq() > 0.01) {
        moveDir.normalize();
        u.vel.x = THREE.MathUtils.lerp(u.vel.x, moveDir.x * spd, dt * 6.5);
        u.vel.z = THREE.MathUtils.lerp(u.vel.z, moveDir.z * spd, dt * 6.5);
      } else { u.vel.x *= Math.pow(0.05, dt); u.vel.z *= Math.pow(0.05, dt); }

      u.pos.x = THREE.MathUtils.clamp(u.pos.x + u.vel.x * dt, -world.WORLD_RADIUS + 8, world.WORLD_RADIUS - 8);
      u.pos.z = THREE.MathUtils.clamp(u.pos.z + u.vel.z * dt, -world.WORLD_RADIUS + 8, world.WORLD_RADIUS - 8);
      u.pos.y = world.getTerrainHeight(u.pos.x, u.pos.z);

      // Gentle separation so 10v10 mechs never overlap!
      for (let j = i + 1; j < aiUnits.length; j++) {
        const o = aiUnits[j]; if (!o.alive) continue;
        const dx = u.pos.x - o.pos.x, dz = u.pos.z - o.pos.z, d = Math.hypot(dx, dz);
        if (d < 5.5 && d > 0.01) {
          const push = (5.5 - d) * 0.5;
          u.pos.x += (dx / d) * push; u.pos.z += (dz / d) * push;
          o.pos.x -= (dx / d) * push; o.pos.z -= (dz / d) * push;
        }
      }

      u.mech.root.position.copy(u.pos);
      u.mech.root.rotation.y = u.yaw;
      u.mech.updateAnimation(dt, Math.hypot(u.vel.x, u.vel.z), u.spec.runSpeed, true, isRunning, null, legFac);

      // Fire ALL 4 equipped weapon slots intelligently!
      const err = diff === 'ace' ? 0.025 : diff === 'veteran' ? 0.055 : 0.095;
      const fireAiHand = (side) => {
        const isR = side === 'R';
        if (isR ? u.limbs.rArm <= 0 : u.limbs.lArm <= 0) return;
        const w = isR ? u.wR : u.wL;
        if (targetDist > (w.range || 140)) return;
        if (isR ? (u.cdR > 0 || u.rldR > 0) : (u.cdL > 0 || u.rldL > 0)) return;
        const key = isR ? 'ammoR' : 'ammoL';
        if (u[key] <= 0) { if (isR) u.rldR = w.reloadTime; else u.rldL = w.reloadTime; return; }
        u[key] -= 1;
        if (isR) u.cdR = w.fireRate * 1.45; else u.cdL = w.fireRate * 1.55;
        const muz = new THREE.Vector3(); (isR ? u.mech.muzzleR : u.mech.muzzleL).getWorldPosition(muz);
        const dir = new THREE.Vector3().subVectors(targetPos.clone().add(new THREE.Vector3(0, 2.5, 0)), muz).normalize();
        dir.x += (Math.random() - 0.5) * err; dir.y += (Math.random() - 0.5) * err * 0.5; dir.z += (Math.random() - 0.5) * err; dir.normalize();
        const mesh = new THREE.Mesh(sharedProjGeo, new THREE.MeshBasicMaterial({ color: u.team === 'red' ? 0xff7052 : 0x67b7e6 }));
        mesh.position.copy(muz); mesh.lookAt(muz.clone().add(dir)); scene.add(mesh);
        projectiles.push({ mesh, pos: muz, vel: dir.multiplyScalar(w.speed), damage: w.damage * 0.65, splash: w.splash || 0, ownerTeam: u.team, life: 2.3 });
        if (isR) u.mech.triggerRecoilR(0.6); else u.mech.triggerRecoilL(0.6);
        if (targetDist < 75 && Math.random() < 0.45) window.IronfallAudio.playWeaponFire(w.sfx);
      };

      const fireAiPod = (side) => {
        if (u.limbs.shoulders <= 0) return;
        const isR = side === 'R';
        const pod = isR ? u.pR : u.pL;
        if (targetDist < (pod.minRange || 24) || targetDist > (pod.maxRange || 175)) return;
        if (isR ? (u.cdPodR > 0 || u.rldPodR > 0) : (u.cdPodL > 0 || u.rldPodL > 0)) return;
        const key = isR ? 'mslR' : 'mslL';
        if (u[key] <= 0) { if (isR) u.rldPodR = pod.reloadTime; else u.rldPodL = pod.reloadTime; return; }
        const salvo = Math.min(pod.salvo, u[key]);
        u[key] -= salvo;
        if (isR) u.cdPodR = pod.cooldown * 3.0; else u.cdPodL = pod.cooldown * 3.2;
        const lps = isR ? u.mech.launchPointsR : u.mech.launchPointsL;
        for (let s = 0; s < Math.min(salvo, 2); s++) {
          const sp = new THREE.Vector3(); lps[s % lps.length].getWorldPosition(sp);
          const mesh = makeMissileMesh(u.team === 'red' ? 0xff9b6b : 0x8be2f0, !!pod.artillery);
          mesh.position.copy(sp); scene.add(mesh);
          missiles.push({
            mesh, pos: sp, ownerTeam: u.team,
            vel: new THREE.Vector3((Math.random() - 0.5) * 6, 13, (Math.random() - 0.5) * 6),
            target: targetPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6)),
            speed: pod.speed, damage: pod.damage * 0.65, splash: pod.splash, smokeCloud: !!pod.smokeCloud, age: 0, life: 5.5, smokeTimer: 0
          });
        }
      };

      fireAiHand('R');
      fireAiHand('L');
      fireAiPod('R');
      fireAiPod('L');
    }
  }

  function updatePlaying(dt) {
    const core = C().CORES.find(c => c.id === playerConfig.core) || C().CORES[0];
    player.cdR = Math.max(0, player.cdR - dt); player.cdL = Math.max(0, player.cdL - dt);
    player.cdPodR = Math.max(0, player.cdPodR - dt); player.cdPodL = Math.max(0, player.cdPodL - dt);
    player.shake = Math.max(0, player.shake - dt * 1.4); player.stepShake = Math.max(0, player.stepShake - dt * 1.8);

    if (hasEq('nanite') && player.alive) {
      Object.keys(player.limbs).forEach(k => { if (player.limbs[k] < 100) player.limbs[k] = Math.min(100, player.limbs[k] + dt * 4.0); });
      playerMech.applyDamageVisuals(player.limbs);
    }
    player.heat = Math.max(0, player.heat - 22 * core.coolMult * (hasEq('coolant') ? 1.35 : 1.0) * dt);
    if (player.overheated && player.heat < 25) { player.overheated = false; showToast('THERMAL NOMINAL'); }

    if (player.rldR > 0 && (player.rldR -= dt) <= 0) player.ammoR = player.maxAmmoR;
    if (player.rldL > 0 && (player.rldL -= dt) <= 0) player.ammoL = player.maxAmmoL;
    if (player.rldPodR > 0 && (player.rldPodR -= dt) <= 0) player.mslR = player.maxMslR;
    if (player.rldPodL > 0 && (player.rldPodL -= dt) <= 0) player.mslL = player.maxMslL;

    let moveF = 0, moveS = 0;
    if (player.alive && !waitingToSpawn) {
      if (keys['KeyW'] || keys['ArrowUp']) moveF += 1;
      if (keys['KeyS'] || keys['ArrowDown']) moveF -= 1;
      if (keys['KeyA'] || keys['ArrowLeft']) moveS -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) moveS += 1;
    }

    const inputLen = Math.hypot(moveF, moveS);
    const legFac = Math.min(player.limbs.lLeg, player.limbs.rLeg) / 100;
    player.isRunning = !!(keys['ShiftLeft'] || keys['ShiftRight']) && inputLen > 0.1 && legFac > 0.2;
    const speedBoost = core.speedMult * (hasEq('turbo') ? 1.2 : 1.0) * (0.48 + 0.52 * legFac);
    const targetSpeed = inputLen > 0.05 ? (player.isRunning ? playerMech.spec.runSpeed : playerMech.spec.walkSpeed) * speedBoost : 0;

    if (inputLen > 0.05) {
      moveF /= inputLen; moveS /= inputLen;
      const forward = new THREE.Vector3(-Math.sin(player.torsoYaw), 0, -Math.cos(player.torsoYaw));
      const right = new THREE.Vector3(Math.cos(player.torsoYaw), 0, -Math.sin(player.torsoYaw));
      const wishDir = forward.multiplyScalar(moveF).add(right.multiplyScalar(moveS)).normalize();
      player.yaw += shortestAngleDiff(Math.atan2(wishDir.x, wishDir.z), player.yaw) * Math.min(1, dt * playerMech.spec.turnRate * 2.2);
      player.vel.x = THREE.MathUtils.lerp(player.vel.x, wishDir.x * targetSpeed, dt * (player.isRunning ? 4.2 : 3.4));
      player.vel.z = THREE.MathUtils.lerp(player.vel.z, wishDir.z * targetSpeed, dt * (player.isRunning ? 4.2 : 3.4));
    } else {
      player.vel.x = THREE.MathUtils.lerp(player.vel.x, 0, dt * 4.5);
      player.vel.z = THREE.MathUtils.lerp(player.vel.z, 0, dt * 4.5);
    }

    if (player.alive && keys['Space'] && player.grounded) {
      player.vel.y = hasEq('jumpjet') ? 14.5 : 10.2;
      player.grounded = false; spawnDustPuff(player.pos, 6); window.IronfallAudio.playFootstep(1.1);
    }
    player.vel.y -= 24 * dt;
    player.pos.addScaledVector(player.vel, dt);

    const dist = Math.hypot(player.pos.x, player.pos.z);
    if (dist > world.WORLD_RADIUS) { player.pos.x = (player.pos.x / dist) * world.WORLD_RADIUS; player.pos.z = (player.pos.z / dist) * world.WORLD_RADIUS; }
    world.colliders.forEach(col => {
      if (!col.active) return;
      const dx = player.pos.x - col.x, dz = player.pos.z - col.z, d = Math.hypot(dx, dz), minD = col.r + 2.2;
      if (d < minD && d > 0.001) { player.pos.x = col.x + (dx / d) * minD; player.pos.z = col.z + (dz / d) * minD; }
    });

    aiUnits.forEach(u => {
      if (!u.alive) return;
      const dx = player.pos.x - u.pos.x, dz = player.pos.z - u.pos.z, d = Math.hypot(dx, dz), min = 4.2;
      if (d >= min || d < 0.001 || Math.abs(player.pos.y - u.pos.y) > 4) return;
      player.pos.x = u.pos.x + (dx / d) * min; player.pos.z = u.pos.z + (dz / d) * min;
      if (Math.hypot(player.vel.x, player.vel.z) > 3) player.shake = Math.max(player.shake, 0.16);
      player.vel.x *= 0.6; player.vel.z *= 0.6;
    });
    if (world.destructibles.some(t => t.kind === 'tree' && !t.destroyed && Math.hypot(player.pos.x - t.pos.x, player.pos.z - t.pos.z) < 2)) {
      const drag = Math.pow(0.12, dt); player.vel.x *= drag; player.vel.z *= drag;
    }

    const gy = Math.max(-0.5, world.getTerrainHeight(player.pos.x, player.pos.z));
    if (player.pos.y <= gy) {
      if (!player.grounded && player.vel.y < -6) { spawnDustPuff(player.pos, 6); player.stepShake = hasEq('shocks') ? 0.06 : 0.18; window.IronfallAudio.playFootstep(playerMech.spec.stepWeight * 1.15); }
      player.pos.y = gy; player.vel.y = 0; player.grounded = true;
    }

    playerMech.root.position.copy(player.pos);
    playerMech.root.rotation.y = player.yaw;
    playerMech.torsoPivot.rotation.y = shortestAngleDiff(player.torsoYaw + Math.PI, player.yaw);
    playerMech.setAimPitch(-player.pitch);

    const horizSpeed = Math.hypot(player.vel.x, player.vel.z);
    playerMech.updateAnimation(dt, horizSpeed, playerMech.spec.runSpeed, player.grounded, player.isRunning, (side, weight) => {
      const fp = playerMech.getFootWorldPos(side); fp.y = world.getTerrainHeight(fp.x, fp.z);
      spawnDustPuff(fp, player.isRunning ? 5 : 3);
      player.stepShake = Math.max(player.stepShake, (hasEq('shocks') ? 0.02 : 0.06) * weight);
      window.IronfallAudio.playFootstep(weight);
    }, legFac);

    if (!waitingToSpawn && fireR) { fireHand('R'); if (playerMech.rotaryR) playerMech.rotaryR.rotation.z += dt * 30; }
    if (!waitingToSpawn && fireL) { fireHand('L'); if (playerMech.rotaryL) playerMech.rotaryL.rotation.z += dt * 30; }
    if (!waitingToSpawn && firePodR) firePod('R');
    if (!waitingToSpawn && firePodL) firePod('L');

    window.IronfallAudio.updateEngine(horizSpeed / (playerMech.spec.runSpeed * speedBoost), true);

    const sx = (Math.random() - 0.5) * (player.shake + player.stepShake);
    const sy = (Math.random() - 0.5) * (player.shake + player.stepShake);
    const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(player.pitch, player.torsoYaw, 0, 'YXZ'));

    if (camView === 2) {
      playerMech.headPivot.visible = false;
      const eye = new THREE.Vector3(); playerMech.headPivot.getWorldPosition(eye);
      eye.addScaledVector(lookDir, 0.35); eye.y += 0.25;
      camera.position.set(eye.x + sx * 0.35, eye.y + sy * 0.35, eye.z);
      camera.lookAt(eye.clone().addScaledVector(lookDir, 45));
    } else {
      playerMech.headPivot.visible = true;
      const distBack = camView === 0 ? 11.4 : 18.2;
      const heightOff = camView === 0 ? playerMech.spec.height + 0.9 : playerMech.spec.height + 3.4;
      const rightVec = new THREE.Vector3(Math.cos(player.torsoYaw), 0, -Math.sin(player.torsoYaw));
      const anchor = new THREE.Vector3(player.pos.x, player.pos.y + heightOff, player.pos.z);
      const cp = anchor.clone().addScaledVector(lookDir, -distBack).addScaledVector(rightVec, camView === 0 ? 2.2 : 0);
      const minY = world.getTerrainHeight(cp.x, cp.z) + 1.3;
      if (cp.y < minY) cp.y = minY;
      camera.position.set(cp.x + sx, cp.y + sy, cp.z);
      camera.lookAt(anchor.clone().addScaledVector(lookDir, 48));
    }
  }

  function updateProjectilesAndFX(dt) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i]; p.life -= dt; p.pos.addScaledVector(p.vel, dt); p.mesh.position.copy(p.pos);
      let hit = false;
      for (const u of aiUnits) {
        if (u.alive && u.team !== p.ownerTeam && p.pos.distanceTo(u.pos) < 3.8) {
          if (!p.visualOnly) {
            if (p.splash > 0) applySplash(p.pos, p.splash, p.damage, p.ownerTeam); else damageAiUnit(u, p.damage, p.pos);
          } else {
            spawnParticle(p.pos, new THREE.Vector3((Math.random() - 0.5) * 6, 3, (Math.random() - 0.5) * 6), 0xffc864, 0.25, 0.4, 1.0, 12);
          }
          hit = true; break;
        }
      }
      if (!hit && matchMode === 'skirmish' && player.alive && p.ownerTeam !== skirmishCfg.team && p.pos.distanceTo(player.pos) < 3.2) {
        applyDamageToPlayer(p.damage); hit = true;
      }
      if (!hit) {
        for (const d of world.destructibles) {
          if (!d.destroyed && p.pos.distanceTo(d.pos) < d.radius) {
            if (p.splash > 0) applySplash(p.pos, p.splash, p.damage, p.ownerTeam); else damageDestructible(d, p.damage, p.pos);
            hit = true; break;
          }
        }
      }
      const gy = world.getTerrainHeight(p.pos.x, p.pos.z);
      if (!hit && p.pos.y <= gy) {
        if (p.splash > 0) applySplash(p.pos, p.splash, p.damage, p.ownerTeam); else spawnDustPuff(new THREE.Vector3(p.pos.x, gy, p.pos.z), 3);
        hit = true;
      }
      if (hit || p.life <= 0) { scene.remove(p.mesh); projectiles.splice(i, 1); }
    }

    for (let i = missiles.length - 1; i >= 0; i--) {
      const m = missiles[i]; m.age += dt; m.life -= dt; m.smokeTimer -= dt;
      const toT = m.target.clone().sub(m.pos).normalize();
      if (m.artillery) { m.vel.y -= 18 * dt; if (m.age > 0.35) { const flat = toT.clone(); flat.y = 0; if (flat.lengthSq() > 0.01) m.vel.lerp(new THREE.Vector3(flat.x * m.speed, m.vel.y, flat.z * m.speed), Math.min(1, dt * 1.4)); } } else if (m.age > 0.22) m.vel.lerp(toT.multiplyScalar(m.speed), Math.min(1, dt * 4.5)); else m.vel.y -= 9 * dt;
      m.pos.addScaledVector(m.vel, dt); m.mesh.position.copy(m.pos); m.mesh.lookAt(m.pos.clone().add(m.vel));
      if (m.smokeTimer <= 0) { m.smokeTimer = m.artillery ? 0.04 : 0.05; spawnParticle(m.pos.clone(), new THREE.Vector3(0, 0.6, 0), m.artillery ? 0xffb878 : 0xd8dde0, m.artillery ? 0.55 : 0.42, 0.72, 2.5, 0); }
      let boom = m.pos.y <= world.getTerrainHeight(m.pos.x, m.pos.z) || m.life <= 0;
      if (!boom) {
        for (const d of world.destructibles) { if (!d.destroyed && m.pos.distanceTo(d.pos) < d.radius + 1.4) { boom = true; break; } }
        for (const u of aiUnits) { if (u.alive && u.team !== m.ownerTeam && m.pos.distanceTo(u.pos) < 3.6) { boom = true; break; } }
      }
      if (boom) { applySplash(m.pos, m.splash, m.damage, m.ownerTeam, m.smokeCloud); scene.remove(m.mesh); missiles.splice(i, 1); }
    }

    // Persistent Fire & Smoke Emitters
    for (let i = fireEmitters.length - 1; i >= 0; i--) {
      const fe = fireEmitters[i]; fe.age += dt; fe.timer -= dt;
      if (fe.age > fe.smokeDuration) { fireEmitters.splice(i, 1); continue; }
      if (fe.timer <= 0) {
        fe.timer = 0.14;
        if (fe.age < fe.fireDuration) {
          spawnParticle(fe.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.3, (Math.random() - 0.5) * 1.4)), new THREE.Vector3((Math.random() - 0.5) * 1.2, 3.2 + Math.random() * 2, (Math.random() - 0.5) * 1.2), Math.random() > 0.4 ? 0xff7b2e : 0xffbe54, 0.75 * fe.scale, 0.55, 1.4, 0);
        }
        spawnParticle(fe.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, 1.4, (Math.random() - 0.5) * 1.6)), new THREE.Vector3((Math.random() - 0.5) * 1.5, 4.2 + Math.random() * 1.8, (Math.random() - 0.5) * 1.5), 0x353738, 1.05 * fe.scale, 2.2, 2.4, 0);
      }
    }

    // Debris physics with automatic sleeping!
    for (let i = debris.length - 1; i >= 0; i--) {
      const db = debris[i]; db.age += dt;
      if (!db.sleeping) {
        db.vel.y -= 26 * dt; db.mesh.position.addScaledVector(db.vel, dt);
        db.mesh.rotation.x += db.rot.x * dt; db.mesh.rotation.y += db.rot.y * dt;
        const gy = world.getTerrainHeight(db.mesh.position.x, db.mesh.position.z) + 0.25;
        if (db.mesh.position.y < gy) {
          db.mesh.position.y = gy; db.vel.multiplyScalar(0.32);
          if (db.vel.lengthSq() < 0.8) db.sleeping = true;
        }
      }
      if (db.age > db.life) { scene.remove(db.mesh); debris.splice(i, 1); }
    }

    // Update pooled particles
    for (let i = 0; i < POOL_SIZE; i++) {
      const pt = particlePool[i];
      if (!pt.active) continue;
      pt.age += dt;
      if (pt.age >= pt.life) { pt.active = false; pt.mesh.visible = false; continue; }
      pt.vel.y -= pt.gravity * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      const t = pt.age / pt.life;
      pt.mat.opacity = (1 - t) * 0.85;
      const s = pt.baseScale * (1 + t * pt.grow);
      pt.mesh.scale.setScalar(s);
    }
  }

  function drawMarkers() {
    if (!markerCtx || mode !== 'playing') { if (markerCtx) markerCtx.clearRect(0, 0, markerCtx.canvas.width, markerCtx.canvas.height); return; }
    const ctx = markerCtx, w = ctx.canvas.width, h = ctx.canvas.height;
    ctx.clearRect(0, 0, w, h);
    const v = new THREE.Vector3();
    ctx.font = '600 10px "Cascadia Mono", Consolas, monospace';
    ctx.textAlign = 'center';

    aiUnits.forEach(u => {
      if (!u.alive) return;
      v.copy(u.pos).add(new THREE.Vector3(0, u.spec.height + 1.4, 0));
      v.project(camera);
      if (v.z > 1 || v.x < -1.05 || v.x > 1.05 || v.y < -1.05 || v.y > 1.05) return;
      const sx = (v.x * 0.5 + 0.5) * w;
      const sy = (-v.y * 0.5 + 0.5) * h;
      const isAlly = u.team === (matchMode === 'multiplayer' ? mpTeam : skirmishCfg.team);
      const col = isAlly ? '#64bd82' : '#e05248';
      // Diamond marker
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(sx, sy - 6); ctx.lineTo(sx + 5, sy); ctx.lineTo(sx, sy + 6); ctx.lineTo(sx - 5, sy); ctx.closePath(); ctx.fill();
      // Name + HP bar
      ctx.fillStyle = 'rgba(237,241,245,0.9)';
      const distM = Math.round(u.pos.distanceTo(player.pos));
      ctx.fillText(`${u.name} (${distM}M)`, sx, sy - 11);
      const pct = Math.max(0, u.hp / u.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(sx - 18, sy + 9, 36, 3);
      ctx.fillStyle = col; ctx.fillRect(sx - 18, sy + 9, 36 * pct, 3);
    });
  }

  function drawRadar() {
    if (!radarCtx) return;
    const c = radarCtx, w = c.canvas.width, h = c.canvas.height, cx = w / 2, cy = h / 2, r = w / 2 - 4;
    const scale = r / (hasEq('radar') ? 320 : 240);
    c.clearRect(0, 0, w, h);
    c.strokeStyle = 'rgba(212, 168, 86, 0.22)'; c.lineWidth = 1;
    [0.35, 0.7, 1.0].forEach(f => { c.beginPath(); c.arc(cx, cy, r * f, 0, Math.PI * 2); c.stroke(); });
    const toRadar = (wx, wz) => {
      const dx = wx - player.pos.x, dz = wz - player.pos.z, cos = Math.cos(player.torsoYaw), sin = Math.sin(player.torsoYaw);
      return { x: cx + (dx * cos - dz * sin) * scale, y: cy + (dx * sin + dz * cos) * scale };
    };
    const hp = toRadar(0, 0); c.fillStyle = '#d4a856'; c.fillRect(hp.x - 2, hp.y - 2, 4, 4);
    aiUnits.forEach(u => {
      if (!u.alive) return;
      const p = toRadar(u.pos.x, u.pos.z);
      if (Math.hypot(p.x - cx, p.y - cy) < r) {
        c.fillStyle = u.team === (matchMode === 'multiplayer' ? mpTeam : skirmishCfg.team) ? '#64bd82' : '#d95248';
        c.beginPath(); c.arc(p.x, p.y, 3.5, 0, Math.PI * 2); c.fill();
      }
    });
    c.fillStyle = '#edf1f5'; c.beginPath(); c.moveTo(cx, cy - 5); c.lineTo(cx - 4, cy + 4); c.lineTo(cx + 4, cy + 4); c.closePath(); c.fill();
  }

  function loop(now) {
    rafId = requestAnimationFrame(loop);
    const rawMs = Math.max(0.1, now - lastTime);
    const dt = Math.min(0.05, rawMs / 1000); lastTime = now;
    fpsFrameAccum++; fpsTimeAccum += rawMs;
    if (fpsTimeAccum >= 350) {
      measuredFps = Math.round((fpsFrameAccum * 1000) / fpsTimeAccum);
      measuredMs = Math.round((fpsTimeAccum / fpsFrameAccum) * 10) / 10;
      fpsFrameAccum = 0; fpsTimeAccum = 0;
      const fpsEl = document.getElementById('fps-badge');
      if (fpsEl) fpsEl.textContent = `${measuredFps} FPS // ${measuredMs} ms // ${renderer.info.render.calls} DC`;
    }

    world.update(dt);
    if (mode === 'playing') {
      updatePlaying(dt);
      mpExtras(dt);
      updateAiUnits(dt);
      updateProjectilesAndFX(dt);
      if (false) { // position is now sent by the timer in setMultiplayerCallbacks
        mpStateAccum += dt;
        if (mpStateAccum >= 0.03) {
          mpStateAccum = 0;
          mpCallbacks.onState({
            pos: [player.pos.x, player.pos.y, player.pos.z],
            yaw: player.yaw,
            torsoYaw: player.torsoYaw,
            pitch: player.pitch,
            grounded: player.grounded,
            isRunning: player.isRunning,
            speed: Math.hypot(player.vel.x, player.vel.z),
            limbs: player.limbs,
            hp: Math.round((player.limbs.head + player.limbs.torso + player.limbs.lArm + player.limbs.rArm + player.limbs.lLeg + player.limbs.rLeg) / 6),
            alive: player.alive
          });
        }
      }
      drawRadar();
      drawMarkers();
      if (toastTimer > 0 && (toastTimer -= dt) <= 0) document.getElementById('hud-toast')?.classList.remove('visible');
      if (onHudUpdate) {
        const wR = C().WEAPONS.find(w => w.id === playerConfig.weaponR);
        const wL = C().WEAPONS.find(w => w.id === playerConfig.weaponL);
        const pR = C().PODS.find(p => p.id === playerConfig.podR);
        const pL = C().PODS.find(p => p.id === playerConfig.podL);
        const activeMyTeam = matchMode === 'multiplayer' ? mpTeam : skirmishCfg.team;
        const blueAlive = ((matchMode === 'skirmish' || matchMode === 'multiplayer') && activeMyTeam === 'blue' && player.alive ? 1 : 0) + aiUnits.filter(u => u.team === 'blue' && u.alive).length;
        const redAlive = ((matchMode === 'skirmish' || matchMode === 'multiplayer') && activeMyTeam === 'red' && player.alive ? 1 : 0) + aiUnits.filter(u => u.team === 'red' && u.alive).length;
        onHudUpdate({
          spec: playerMech.spec, heat: player.heat, overheated: player.overheated,
          speedKmh: Math.round(Math.hypot(player.vel.x, player.vel.z) * 3.6), isRunning: player.isRunning,
          heading: ((-player.torsoYaw * 180 / Math.PI) % 360 + 360) % 360,
          limbs: player.limbs, thermal: hasEq('thermal'), matchMode, blueAlive, redAlive,
          wR: { name: wR.short + (matchMode === 'multiplayer' ? ` x${player.res?.R ?? 0}` : ''), ammo: player.ammoR, max: player.maxAmmoR, rld: player.rldR / wR.reloadTime },
          wL: { name: wL.short + (matchMode === 'multiplayer' ? ` x${player.res?.L ?? 0}` : ''), ammo: player.ammoL, max: player.maxAmmoL, rld: player.rldL / wL.reloadTime },
          pR: { name: pR.short, ammo: player.mslR, max: player.maxMslR, rld: player.rldPodR / pR.reloadTime },
          pL: { name: pL.short, ammo: player.mslL, max: player.maxMslL, rld: player.rldPodL / pL.reloadTime },
          zone: matchMode === 'multiplayer' ? `ONLINE // ${mpTeam.toUpperCase()} TEAM` : (matchMode === 'skirmish' ? `SKIRMISH ${skirmishCfg.allyCount}v${skirmishCfg.enemyCount} // ${skirmishCfg.difficulty.toUpperCase()} AI` : 'SECTOR A // DEMO VALLEY')
        });
      }
    } else {
      if (!isDragging && mode === 'menu') orbitAngle += dt * 0.14;
      playerMech.headPivot.visible = true;
      playerMech.updateAnimation(dt, 0, 10, true, false);
      updateProjectilesAndFX(dt);
      drawMarkers();
      window.IronfallAudio.updateEngine(0, false);
      const offsetSide = mode === 'menu' ? -2.2 : mode === 'customize' ? 2.6 : 0;
      const dist = mode === 'menu' ? 11.4 : mode === 'customize' ? 9.8 : 10.6;
      const target = new THREE.Vector3(offsetSide, playerMech.spec.height * 0.56, 0);
      camera.position.lerp(new THREE.Vector3(
        target.x + Math.sin(orbitAngle) * Math.cos(orbitPitch) * dist,
        target.y + Math.sin(orbitPitch) * dist + 0.6,
        target.z + Math.cos(orbitAngle) * Math.cos(orbitPitch) * dist
      ), Math.min(1, dt * 6));
      camera.lookAt(target);
    }
    menuBattle(dt);
    hangarShow(dt);
    renderer.render(scene, camera);
  }

  // v3.0: LIVE 10v10 UNLIMITED WAR behind Main Menu & Multiplayer screens
  const bgWarUnits = [];
  let bgWarBuilt = false, bgWarCamT = 0, bgWarShotAccum = 0;
  function spawnBgWarUnit(team, idx) {
    const id = mechIds[(idx + (team === 'red' ? 3 : 0)) % mechIds.length];
    const spec = C().MECHS[id] || C().MECHS.kr01;
    const mech = M().buildMech({
      mechId: spec.id, team,
      paint: team === 'red' ? '#6c4036' : spec.defaultPaint,
      optic: team === 'red' ? '#ff5f52' : '#56e6ff',
      decal: team === 'red' ? `R${idx}` : `B${idx}`,
      ...spec.defaultLoadout
    });
    const x = (team === 'blue' ? -46 : 46) + (Math.random() - 0.5) * 28;
    const z = (idx - 4.5) * 11 + (Math.random() - 0.5) * 8;
    const y = Math.max(0, world.getTerrainHeight(x, z));
    mech.root.position.set(x, y, z);
    mech.root.rotation.y = team === 'blue' ? Math.PI / 2 : -Math.PI / 2;
    scene.add(mech.root);
    return { team, idx, mech, spec, pos: new THREE.Vector3(x, y, z), hp: 100, alive: true, respawn: 0, shotCd: 0.4 + Math.random() * 1.4, phase: Math.random() * Math.PI * 2, mslCd: 2.5 + Math.random() * 4.5 };
  }
  function menuBattle(dt) {
    const warOn = ['screen-menu', 'screen-mp', 'screen-mp-host', 'screen-mp-join', 'screen-mp-lobby']
      .some(id => document.getElementById(id)?.classList.contains('active'));
    if (playerMech) {
      const showOwn = !warOn;
      if (mode !== 'playing') playerMech.root.visible = showOwn;
    }
    if (warOn && !bgWarBuilt) {
      bgWarBuilt = true;
      for (let i = 0; i < 10; i++) { bgWarUnits.push(spawnBgWarUnit('blue', i)); bgWarUnits.push(spawnBgWarUnit('red', i)); }
    }
    bgWarUnits.forEach(u => { u.mech.root.visible = warOn; });
    if (!warOn) return;

    bgWarCamT += dt * 0.08;
    // Cinematic sweeping wide war camera (keeps left side open for MWII menu)
    camera.position.set(Math.sin(bgWarCamT) * 28 - 10, 26 + Math.sin(bgWarCamT * 1.3) * 4, 88 + Math.cos(bgWarCamT) * 16);
    camera.lookAt(8, 5, 0);

    bgWarUnits.forEach(u => {
      if (!u.alive) {
        u.respawn -= dt;
        u.mech.root.rotation.x = Math.min(Math.PI / 2.2, u.mech.root.rotation.x + dt * 1.5);
        if (u.respawn <= 0) {
          u.alive = true; u.hp = 100; u.mech.root.rotation.x = 0;
          u.pos.set((u.team === 'blue' ? -52 : 52) + (Math.random() - 0.5) * 24, 0, (u.idx - 4.5) * 11 + (Math.random() - 0.5) * 10);
          u.pos.y = Math.max(0, world.getTerrainHeight(u.pos.x, u.pos.z));
          u.mech.root.position.copy(u.pos);
        }
        return;
      }
      u.phase += dt * 0.85;
      const moveX = (u.team === 'blue' ? 1 : -1) * Math.sin(u.phase * 0.7) * 2.2;
      const moveZ = Math.cos(u.phase) * 3.4;
      u.pos.x += moveX * dt; u.pos.z += moveZ * dt;
      u.pos.x = THREE.MathUtils.clamp(u.pos.x, u.team === 'blue' ? -68 : 12, u.team === 'blue' ? -12 : 68);
      u.pos.z = THREE.MathUtils.clamp(u.pos.z, -65, 65);
      u.pos.y = Math.max(0, world.getTerrainHeight(u.pos.x, u.pos.z));
      u.mech.root.position.copy(u.pos);
      const yawTarget = u.team === 'blue' ? Math.PI / 2 + Math.sin(u.phase) * 0.25 : -Math.PI / 2 + Math.sin(u.phase) * 0.25;
      u.mech.root.rotation.y = yawTarget;
      u.mech.updateAnimation(dt, Math.hypot(moveX, moveZ), u.spec.runSpeed, true, false);

      u.shotCd -= dt;
      if (u.shotCd <= 0) {
        u.shotCd = 0.55 + Math.random() * 1.1;
        const foes = bgWarUnits.filter(f => f.alive && f.team !== u.team);
        if (foes.length) {
          const foe = foes[Math.floor(Math.random() * foes.length)];
          const from = u.pos.clone().add(new THREE.Vector3(0, 3.0, 0));
          const to = foe.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 2.6, (Math.random() - 0.5) * 3));
          const dir = to.sub(from).normalize();
          const pm = new THREE.Mesh(sharedProjGeo, new THREE.MeshBasicMaterial({ color: u.team === 'red' ? 0xff7b4d : 0x67d0ff }));
          pm.position.copy(from); pm.lookAt(from.clone().add(dir)); scene.add(pm);
          projectiles.push({ mesh: pm, pos: from, vel: dir.multiplyScalar(115), damage: 0, splash: 0, ownerTeam: u.team, life: 1.1, visualOnly: true });
          foe.hp -= 16 + Math.random() * 14;
          if (foe.hp <= 0) {
            foe.alive = false; foe.respawn = 2.6 + Math.random() * 1.8;
            spawnExplosion(foe.pos.clone().add(new THREE.Vector3(0, 2.2, 0)), 1.35);
            spawnDebris(foe.pos.clone().add(new THREE.Vector3(0, 2.0, 0)), 0x45494c, 6, 1.0);
          }
        }
      }
      u.mslCd -= dt;
      if (u.mslCd <= 0) {
        u.mslCd = 4.5 + Math.random() * 6.0;
        const foes = bgWarUnits.filter(f => f.alive && f.team !== u.team);
        if (foes.length) {
          const foe = foes[Math.floor(Math.random() * foes.length)];
          const from = u.pos.clone().add(new THREE.Vector3(0, 4.0, 0));
          const isArt = Math.random() < 0.35;
          const mm = makeMissileMesh(u.team === 'red' ? 0xffa060 : 0x8be2ff, isArt);
          mm.position.copy(from); scene.add(mm);
          missiles.push({
            mesh: mm, pos: from, ownerTeam: u.team,
            vel: new THREE.Vector3((Math.random() - 0.5) * 6, isArt ? 28 : 14, (Math.random() - 0.5) * 6),
            target: foe.pos.clone(), speed: isArt ? 38 : 50, damage: 0, splash: 5.0, artillery: isArt, smokeCloud: false, age: 0, life: 4.5, smokeTimer: 0
          });
        }
      }
    });
  }

  // v2.6 hangar preview: turntable, spotlight, mech framed beside the panel
  let stand = null, inHangar = false;
  function hangarShow(dt) {
    const on = !!document.getElementById('screen-customize')?.classList.contains('active') && !!playerMech;
    if (on && !stand) {
      stand = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.7, 0.25, 40), new THREE.MeshStandardMaterial({ color: 0x0e151d, metalness: 0.2, roughness: 0.9 }));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.07, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3cd8ff }));
      ring.position.y = 0.15;
      const lamp = new THREE.PointLight(0xbfe4ff, 0.25, 22); lamp.position.set(4, 8, 5);
      stand.add(disc, ring, lamp); scene.add(stand);
    }
    if (stand) stand.visible = on;
    if (on) {
      stand.position.copy(playerMech.root.position);
      playerMech.root.rotation.y += dt * 0.5;
      const w = window.innerWidth, h = window.innerHeight;
      if (w > h && w >= 720) camera.setViewOffset(w, h, w * 0.22, 0, w, h);
      else camera.setViewOffset(w, h, 0, -h * 0.14, w, h);
      inHangar = true;
    } else if (inHangar) {
      inHangar = false; camera.clearViewOffset(); playerMech.root.rotation.y = 0;
    }
  }

  function applyGraphics(partial = {}) {
    gfxSettings = { ...gfxSettings, ...partial };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (gfxSettings.preset === 'low' && !partial.scale && !partial.particleDensity) {
      gfxSettings.scale = 0.7; gfxSettings.shadows = 'off'; gfxSettings.effects = 'low'; gfxSettings.particleDensity = 0.45;
    }
    if (gfxSettings.preset === 'medium' && !partial.scale && !partial.particleDensity) {
      gfxSettings.scale = 0.85; gfxSettings.shadows = 'low'; gfxSettings.effects = 'med'; gfxSettings.particleDensity = 0.75;
    }
    if (gfxSettings.preset === 'high' && !partial.scale && !partial.particleDensity) {
      gfxSettings.scale = 1.0; gfxSettings.shadows = 'high'; gfxSettings.effects = 'high'; gfxSettings.particleDensity = 1.0;
    }
    if (gfxSettings.preset === 'ultra' && !partial.scale && !partial.particleDensity) {
      gfxSettings.scale = 1.25; gfxSettings.shadows = 'high'; gfxSettings.effects = 'high'; gfxSettings.particleDensity = 1.2;
    }
    if (renderer) {
      const capDpr = gfxSettings.resMode === 'max' ? (window.devicePixelRatio || 2) : gfxSettings.resMode === 'high' ? Math.min(dpr, 1.5) : Math.min(dpr, 'ontouchstart' in window ? 1.0 : 1.25);
      renderer.setPixelRatio(Math.max(0.5, capDpr * gfxSettings.scale));
      renderer.shadowMap.enabled = gfxSettings.shadows !== 'off';
      renderer.setSize(window.innerWidth, window.innerHeight);
    }
    if (window._ironfallSun) {
      const sz = gfxSettings.shadows === 'high' ? 2048 : 1024;
      if (window._ironfallSun.shadow.mapSize.width !== sz) {
        window._ironfallSun.shadow.mapSize.set(sz, sz);
        if (window._ironfallSun.shadow.map) { window._ironfallSun.shadow.map.dispose(); window._ironfallSun.shadow.map = null; }
      }
      window._ironfallSun.castShadow = gfxSettings.shadows !== 'off';
    }
  }

  function applyLightingTheme(theme = 'industrial') {
    const sky = window._ironfallSkyUniforms; if (!sky || !window._ironfallSun) return;
    if (theme === 'snow') {
      scene.background.setHex(0xc4d8e8); scene.fog.color.setHex(0xc8dbe8); scene.fog.density = 0.0022;
      sky.topColor.value.setHex(0x6d99ba); sky.horizonColor.value.setHex(0xd6e4ee); sky.bottomColor.value.setHex(0x9fb0bc);
      window._ironfallSun.color.setHex(0xeef6ff); window._ironfallSun.intensity = 1.9; window._ironfallHemi.intensity = 1.15;
    } else if (theme === 'sunny') {
      scene.background.setHex(0xa8bfd0); scene.fog.color.setHex(0xcdbca4); scene.fog.density = 0.0015;
      sky.topColor.value.setHex(0x3a6f9e); sky.horizonColor.value.setHex(0xe6d4b8); sky.bottomColor.value.setHex(0x7c6e58);
      window._ironfallSun.color.setHex(0xffe5b8); window._ironfallSun.intensity = 2.25; window._ironfallHemi.intensity = 1.0;
    } else {
      scene.background.setHex(0xc9d8e6); scene.fog.color.setHex(0xd3dee8); scene.fog.density = 0.0014;
      sky.topColor.value.setHex(0x527591); sky.horizonColor.value.setHex(0xc2cfd6); sky.bottomColor.value.setHex(0x636960);
      window._ironfallSun.color.setHex(0xfff1dc); window._ironfallSun.intensity = 1.9; window._ironfallHemi.intensity = 1.05;
    }
  }

  return {
    init, setMode, deploy, rebuildPlayerMech, switchMechLive, resetDemoWorld,
    applyGraphics, applyLightingTheme, loadMap, getMapId: () => currentMapId,
    setMultiplayerCallbacks: (cbs) => {
      mpCallbacks = cbs;
      clearInterval(window.__netTimer);
      window.__netTimer = setInterval(() => {
        if (matchMode === 'multiplayer' && matchOver && !overSent && mpCallbacks?.isHost?.()) { overSent = true; mpCallbacks.onOver(); }
        if (matchMode !== 'multiplayer' || matchOver || !player || !player.alive || !mpCallbacks?.onState) return;
        mpCallbacks.onState({
          pos: [player.pos.x, player.pos.y, player.pos.z], yaw: player.yaw,
          torsoYaw: player.torsoYaw, pitch: player.pitch,
          grounded: player.grounded, isRunning: player.isRunning,
          speed: Math.hypot(player.vel.x, player.vel.z), mechId: playerConfig.mechId,
          limbs: player.limbs, hp: player.hp, alive: true
        });
      }, 50);
    },
    applyScore,
    getScore: () => ({ ...mpScore }),
    completeMpSpawn: () => { waitingToSpawn = false; showToast('DEPLOYED'); },
    isWaitingToSpawn: () => waitingToSpawn,
    randomizeRoster: (team) => {
      const list = team === 'blue' ? skirmishCfg.allyRoster : skirmishCfg.enemyRoster;
      for (let i = 0; i < list.length; i++) {
        const id = mechIds[Math.floor(Math.random() * mechIds.length)];
        const lo = randomLoadoutFor();
        list[i] = { ...list[i], mechId: id, ...lo };
      }
    },
    addPlayer: pl => { if (matchMode === 'multiplayer' && !matchOver && pl && !remotes[pl.id]) { addRemote(pl); showToast(`${pl.callsign} JOINED`); } },
    applyRemoteState: (msg) => {
      remoteUnit = remotes[msg?.from];
      if (!remoteUnit || !msg) return;
      if (Array.isArray(msg.pos)) {
        remoteUnit.targetPos.set(msg.pos[0], msg.pos[1], msg.pos[2]);
        remoteUnit.pos.lerp(remoteUnit.targetPos, 0.5);
        remoteUnit.mech.root.position.copy(remoteUnit.pos);
      }
      if (typeof msg.yaw === 'number') remoteUnit.targetYaw = msg.yaw;
      if (typeof msg.torsoYaw === 'number') remoteUnit.targetTorsoYaw = msg.torsoYaw;
      if (typeof msg.pitch === 'number') remoteUnit.targetPitch = msg.pitch;
      if (typeof msg.grounded === 'boolean') remoteUnit.grounded = msg.grounded;
      if (typeof msg.isRunning === 'boolean') remoteUnit.isRunning = msg.isRunning;
      if (typeof msg.speed === 'number') remoteUnit.speed = msg.speed;
      if (typeof msg.hp === 'number') remoteUnit.hp = Math.max(0, Math.min(100, msg.hp));
      if (msg.limbs && JSON.stringify(msg.limbs) !== remoteUnit.limbKey) { remoteUnit.limbKey = JSON.stringify(msg.limbs); remoteUnit.limbs = msg.limbs; remoteUnit.mech.applyDamageVisuals(remoteUnit.limbs); }
      const next = msg.mechId && msg.mechId !== remoteUnit.spec.id && C().MECHS[msg.mechId];
      if (next) {
        const old = remoteUnit.mech.root;
        const mech = M().buildMech({ mechId: next.id, team: remoteUnit.team, paint: remoteUnit.team === 'blue' ? '#5b7f9e' : '#9e5348', ...next.defaultLoadout });
        mech.root.position.copy(old.position); mech.root.rotation.y = old.rotation.y;
        const ring = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.85, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: remoteUnit.team === 'blue' ? 0x4ea3d9 : 0xe05248, side: THREE.DoubleSide }));
        ring.position.y = 0.12; mech.root.add(ring);
        scene.remove(old); scene.add(mech.root);
        remoteUnit.mech = mech; remoteUnit.spec = next; remoteUnit.limbKey = '';
      }
      if (msg.alive === true && !remoteUnit.alive) {
        remoteUnit.alive = true; remoteUnit.fallAngle = 0;
        remoteUnit.mech.root.rotation.x = 0; remoteUnit.mech.root.rotation.z = 0;
        remoteUnit.pos.set(msg.pos[0], msg.pos[1], msg.pos[2]); remoteUnit.mech.root.position.copy(remoteUnit.pos);
      }
      if (msg.alive === false && remoteUnit.alive) {
        remoteUnit.alive = false;
        remoteUnit.hp = 0;
        spawnExplosion(remoteUnit.pos.clone().add(new THREE.Vector3(0, 2.5, 0)), 1.6);
        showToast(`${remoteUnit.name} DESTROYED`); countDeath(remoteUnit.team);
      }
    },
    spawnRemoteProjectile: (msg) => {
      remoteUnit = remotes[msg?.from];
      if (!remoteUnit || !msg || !Array.isArray(msg.origin) || !Array.isArray(msg.vel)) return;
      const origin = new THREE.Vector3(msg.origin[0], msg.origin[1], msg.origin[2]);
      const vel = new THREE.Vector3(msg.vel[0], msg.vel[1], msg.vel[2]);
      if (msg.missile && Array.isArray(msg.target)) {
        const mesh = makeMissileMesh(0xe4eaed, !!msg.artillery);
        mesh.position.copy(origin); scene.add(mesh);
        missiles.push({
          mesh, pos: origin, ownerTeam: remoteUnit.team, vel,
          target: new THREE.Vector3(msg.target[0], msg.target[1], msg.target[2]),
          speed: msg.speed || 65, damage: msg.damage || 14, splash: msg.splash || 5,
          smokeCloud: !!msg.smokeCloud, age: 0, life: 5.5, smokeTimer: 0
        });
        return;
      }
      const mesh = new THREE.Mesh(sharedProjGeo, new THREE.MeshBasicMaterial({ color: msg.color || 0xff7052 }));
      mesh.position.copy(origin); mesh.lookAt(origin.clone().add(vel)); scene.add(mesh);
      projectiles.push({ mesh, pos: origin, vel, damage: msg.damage || 12, splash: msg.splash || 0, ownerTeam: remoteUnit.team, life: 2.5, visualOnly: true });
    },
    applyRemoteDestruct: (msg) => {
      if (!world || !msg || typeof msg.idx !== 'number') return;
      const d = world.destructibles[msg.idx];
      if (d && !d.destroyed) damageDestructible(d, d.hp + 999, d.pos, true);
    },
    applyRemoteHit: (msg) => {
      if (matchMode !== 'multiplayer' || !player.alive || matchOver || msg?.to !== myNetId) return;
      const dmg = Math.max(2, Number(msg?.damage) || 8);
      killerId = msg.from;
      applyDamageToPlayer(dmg);
    },
    handleRemoteDisconnect: (id) => {
      const u = remotes[id];
      if (matchMode !== 'multiplayer' || !u) return;
      u.alive = false; u.mech.root.visible = false;
      showToast(`${u.name} LEFT`);
      delete remotes[id];
      checkTeams();
    },
    getGraphics: () => ({ ...gfxSettings }),
    getPerf: () => ({ fps: measuredFps, ms: measuredMs }),
    getConfig: () => ({ ...playerConfig, equipment: [...playerConfig.equipment] }),
    getSkirmishConfig: () => skirmishCfg,
    setSkirmishConfig: cfg => { skirmishCfg = { ...skirmishCfg, ...cfg }; },
    updateRosterSlot: (team, idx, mechId) => {
      const list = team === 'blue' ? skirmishCfg.allyRoster : skirmishCfg.enemyRoster;
      if (!list[idx]) return;
      const spec = C().MECHS[mechId] || C().MECHS.kr01;
      list[idx] = { ...list[idx], mechId, weaponR: spec.defaultLoadout.weaponR, weaponL: spec.defaultLoadout.weaponL, podR: spec.defaultLoadout.podR, podL: spec.defaultLoadout.podL };
    },
    toggleCamera: () => {
      camView = (camView + 1) % 3;
      document.getElementById('cockpit-frame')?.classList.toggle('visible', camView === 2);
      showToast(['CHASE CAM', 'WIDE CAM', 'COCKPIT VIEW'][camView]);
    },
    startReloadPrimary, startReloadSecondary, applyTestDamage,
    addLookDelta: (dx, dy) => {
      if (mode !== 'playing') return;
      player.torsoYaw -= THREE.MathUtils.clamp(dx, -65, 65) * 0.0042;
      player.pitch = THREE.MathUtils.clamp(player.pitch - THREE.MathUtils.clamp(dy, -55, 55) * 0.0036, -0.58, 0.58);
    },
    setKey: (code, val) => { keys[code] = val; },
    setFireR: v => { fireR = v; }, setFireL: v => { fireL = v; },
    setFirePodR: v => { firePodR = v; }, setFirePodL: v => { firePodL = v; }
  };
})();
