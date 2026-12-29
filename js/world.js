// IRONFALL 5 Unique Destructible Battle Maps (Build 0.9):
// 1. industrial — Industrial Frontier | 2. desert — Desert Outpost | 3. snow — Snowbound Facility
// 4. village — Mountain Village | 5. coastal — Coastal Military Base
window.IronfallWorld = (() => {
  const T = () => window.IronfallTextures;
  const WORLD_RADIUS = 320;
  let activeMapId = 'industrial';

  const MAP_LIST = [
    { id: 'industrial', name: 'Industrial Frontier', tag: 'FACTORIES', sky: 0x3b5368, horizon: 0x8799a6, ground: 0x434a40, fog: 0x6f7f8c, fogD: 0.0021, sun: 0xffe6c4, sunInt: 1.38, hemiInt: 0.58 },
    { id: 'desert', name: 'Desert Outpost', tag: 'ARID', sky: 0x3a648c, horizon: 0xc8b291, ground: 0x8f7752, fog: 0xb09d82, fogD: 0.0018, sun: 0xffd79e, sunInt: 1.55, hemiInt: 0.54 },
    { id: 'snow', name: 'Snowbound Facility', tag: 'ARCTIC', sky: 0x4a6b86, horizon: 0xaabcc9, ground: 0x8a9aa6, fog: 0x9aaab6, fogD: 0.0023, sun: 0xe6f2ff, sunInt: 1.3, hemiInt: 0.62 },
    { id: 'village', name: 'Mountain Village', tag: 'HIGHLANDS', sky: 0x3a5d7c, horizon: 0x9fb0bc, ground: 0x48543d, fog: 0x7e909c, fogD: 0.0020, sun: 0xffe8c9, sunInt: 1.42, hemiInt: 0.58 },
    { id: 'coastal', name: 'Coastal Military Base', tag: 'MARITIME', sky: 0x314c63, horizon: 0x8094a3, ground: 0x495148, fog: 0x6b7e8c, fogD: 0.0022, sun: 0xf7e3c6, sunInt: 1.36, hemiInt: 0.58 }
  ];

  function getTerrainHeight(x, z, mapId = activeMapId) {
    const dist = Math.hypot(x, z);
    const flatCenter = THREE.MathUtils.smoothstep(dist, 36, 100);
    const allyFlat = THREE.MathUtils.smoothstep(Math.hypot(x, z - 195), 42, 85);
    const enemyFlat = THREE.MathUtils.smoothstep(Math.hypot(x, z + 195), 42, 85);
    const flatten = flatCenter * allyFlat * enemyFlat;

    const amp = mapId === 'village' ? 14.5 : mapId === 'desert' ? 6.8 : mapId === 'snow' ? 12.0 : 9.0;
    const hills =
      Math.sin(x * 0.016) * Math.cos(z * 0.015) * amp +
      Math.sin((x + z) * 0.009) * (amp * 0.52) +
      Math.cos(x * 0.036 - z * 0.028) * 2.0;
    const rim = Math.pow(THREE.MathUtils.clamp((dist - 265) / 85, 0, 1.5), 1.85) * 38;

    let cut = 0;
    if (mapId === 'coastal' && x < -95) {
      cut = -THREE.MathUtils.smoothstep(-95 - x, 0, 48) * 4.5;
    } else if (mapId === 'industrial' && Math.hypot(x + 110, z - 55) < 42) {
      cut = -THREE.MathUtils.smoothstep(42 - Math.hypot(x + 110, z - 55), 0, 20) * 3.8;
    }
    return Math.max(-2.8, hills * flatten + rim + cut);
  }

  function buildWorld(scene, mapId = 'industrial') {
    activeMapId = mapId;
    const cfg = MAP_LIST.find(m => m.id === mapId) || MAP_LIST[0];
    const worldRoot = new THREE.Group();
    scene.add(worldRoot);

    const colliders = [], destructibles = [], windTurbines = [], radarDishes = [], targetMechs = [], npcMechs = [];

    const concreteMat = new THREE.MeshStandardMaterial({ map: T().makeConcreteTexture(8, 8), bumpMap: T().makeTerrainBump(), bumpScale: 0.08, color: mapId === 'desert' ? 0x998c76 : mapId === 'snow' ? 0x8d9aa4 : 0x6f767d, roughness: 0.94, metalness: 0.04 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.62, metalness: 0.58 });
    const lightMetalMat = new THREE.MeshStandardMaterial({ color: mapId === 'desert' ? 0x8b7e68 : 0x5c646c, roughness: 0.64, metalness: 0.42 });
    const hazardMat = new THREE.MeshStandardMaterial({ map: T().makeHazardTexture(6), roughness: 0.68 });
    const rubbleMat = new THREE.MeshStandardMaterial({ color: 0x3b3834, roughness: 0.96 });
    const roofMat = new THREE.MeshStandardMaterial({ color: mapId === 'village' ? 0x5c362c : 0x34393e, roughness: 0.85, metalness: 0.25 });

    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 2.4, 6);
    const cone1Geo = new THREE.ConeGeometry(2.2, 4.6, 6);
    const cone2Geo = new THREE.ConeGeometry(1.7, 4.0, 6);
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rubbleGeo = new THREE.BoxGeometry(1, 1, 1);

    // 1. Map-specific Terrain Palette & Elevation
    const terrainGeo = new THREE.PlaneGeometry(720, 720, 128, 128);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    const colors = [];
    const baseC = new THREE.Color(cfg.ground);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vz = pos.getZ(i), vy = getTerrainHeight(vx, vz, mapId);
      pos.setY(i, vy);
      const c = baseC.clone();
      if (mapId === 'snow') {
        if (vy > 14) c.setHex(0x6e7b85); else c.multiplyScalar(0.92 + Math.min(0.14, vy * 0.008));
      } else if (mapId === 'desert') {
        if (vy > 12) c.setHex(0x705c43); else c.multiplyScalar(0.88 + Math.min(0.16, vy * 0.01));
      } else if (vy > 18) c.setHex(0x464a4a);
      else if (vy < -0.5) c.setHex(0x363a37);
      colors.push(c.r, c.g, c.b);
    }
    terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();
    const terrainMesh = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({
      map: T().makeTerrainTexture(), bumpMap: T().makeTerrainBump(), bumpScale: 0.14, vertexColors: true, roughness: 0.97, metalness: 0.02
    }));
    terrainMesh.receiveShadow = true; worldRoot.add(terrainMesh);

    // Water (Coastal ocean bay or Industrial reservoir)
    if (mapId === 'coastal' || mapId === 'industrial') {
      const wMat = new THREE.MeshStandardMaterial({ color: 0x1e3642, roughness: 0.25, metalness: 0.65, transparent: true, opacity: 0.9 });
      const water = mapId === 'coastal'
        ? new THREE.Mesh(new THREE.PlaneGeometry(360, 720).rotateX(-Math.PI / 2), wMat)
        : new THREE.Mesh(new THREE.CircleGeometry(46, 36).rotateX(-Math.PI / 2), wMat);
      water.position.set(mapId === 'coastal' ? -275 : -110, -0.7, mapId === 'coastal' ? 0 : 55);
      worldRoot.add(water);
    }

    // Center & Opposing Spawn Aprons (390m apart)
    const apron = new THREE.Mesh(new THREE.BoxGeometry(58, 0.35, 58), concreteMat);
    apron.position.set(0, -0.08, 0); apron.receiveShadow = true; worldRoot.add(apron);
    [195, -195].forEach(sz => {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(88, 0.32, 34), concreteMat);
      sp.position.set(0, -0.06, sz); sp.receiveShadow = true; worldRoot.add(sp);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(84, 0.35, 1.4), hazardMat);
      stripe.position.set(0, -0.04, sz + (sz > 0 ? -15 : 15)); worldRoot.add(stripe);
    });
    const road = new THREE.Mesh(new THREE.BoxGeometry(12, 0.18, 390), new THREE.MeshStandardMaterial({ map: T().makeConcreteTexture(2, 24), color: mapId === 'snow' ? 0x62707a : 0x5c6268, roughness: 0.95 }));
    road.position.set(0, 0.08, 0); road.receiveShadow = true; worldRoot.add(road);

    function reg(obj, worldPos, radius, hp, kind = 'structure', colRadius = 0, mechRef = null) {
      const e = { obj, baseY: obj.position.y, pos: worldPos.clone(), radius, hp, maxHp: hp, kind, destroyed: false, collapseProg: 0, wobble: 0, fallAngle: 0, fallAxis: Math.random() * Math.PI * 2, collider: null, mechRef, rubbleMesh: null };
      if (colRadius > 0) { const col = { x: worldPos.x, z: worldPos.z, r: colRadius, active: true }; colliders.push(col); e.collider = col; }
      destructibles.push(e);
      return e;
    }

    function addBuilding(x, z, w, h, d, colorHex, hp = 180, pitched = false) {
      const y = getTerrainHeight(x, z, mapId);
      const g = new THREE.Group(); g.position.set(x, y, z);
      const mat = new THREE.MeshStandardMaterial({ map: T().makeArmorTexture('#' + colorHex.toString(16), 1, '', 'none'), bumpMap: T().makeArmorBump(), bumpScale: 0.06, roughness: 0.86, metalness: 0.16 });
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 3.0, d + 0.3), darkMetalMat);
      plinth.position.y = -1.45; plinth.receiveShadow = true; g.add(plinth);
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      body.position.y = h / 2; body.castShadow = true; body.receiveShadow = true; g.add(body);
      if (pitched) {
        const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, h * 0.42, 4), roofMat);
        roof.position.y = h + h * 0.2; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
      } else {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.65, d + 0.4), darkMetalMat);
        trim.position.y = h + 0.2; g.add(trim);
      }
      // Subtle recessed window band
      const win = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, Math.min(1.4, h * 0.22), d * 0.72), new THREE.MeshBasicMaterial({ color: 0x1e2933 }));
      win.position.y = h * 0.65; g.add(win);
      worldRoot.add(g);
      reg(g, new THREE.Vector3(x, y + h / 2, z), Math.max(w, d) * 0.56, hp, 'structure', Math.min(w, d) * 0.52);
    }

    function addSilo(x, z, r = 2.8, h = 9.5) {
      const y = getTerrainHeight(x, z, mapId);
      const grp = new THREE.Group(); grp.position.set(x, y, z);
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.3, r + 0.5, 2.8, 12), darkMetalMat);
      plinth.position.y = -1.35; grp.add(plinth);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), lightMetalMat.clone());
      body.position.y = h / 2; body.castShadow = true; body.receiveShadow = true; grp.add(body);
      grp.add(new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), lightMetalMat.clone()).translateY(h));
      grp.add(new THREE.Mesh(new THREE.CylinderGeometry(r + 0.06, r + 0.06, 0.7, 14), hazardMat).translateY(2.2));
      worldRoot.add(grp);
      reg(grp, new THREE.Vector3(x, y + h * 0.5, z), r * 1.4, 95, 'silo', r + 1.0);
    }

    function addRadarTower(x, z) {
      const y = getTerrainHeight(x, z, mapId);
      const g = new THREE.Group(); g.position.set(x, y, z);
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(1.3, 3.0, 16, 4), darkMetalMat).translateY(8));
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(3.0, 2.6, 1.2, 8), darkMetalMat).translateY(16));
      const dish = new THREE.Group(); dish.position.y = 18.2;
      dish.add(new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.8, 0.35), lightMetalMat));
      g.add(dish); radarDishes.push(dish);
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), new THREE.MeshBasicMaterial({ color: 0xe6a94b })).translateY(20.1));
      worldRoot.add(g);
      reg(g, new THREE.Vector3(x, y + 8, z), 5.0, 145, 'structure', 3.4);
    }

    // === MAP-SPECIFIC ARCHITECTURE ===
    if (mapId === 'desert') {
      addBuilding(-28, 0, 16, 7.5, 12, 0x9c8868, 170);
      addBuilding(30, -18, 18, 8, 14, 0x8f7a5c, 180);
      addBuilding(0, 72, 14, 6, 8, 0x947d5e, 130);
      addBuilding(0, -72, 14, 6, 8, 0x947d5e, 130);
      addBuilding(-48, -68, 6, 14, 6, 0x7d6c52, 110); // Watchtower
      addBuilding(48, 68, 6, 14, 6, 0x7d6c52, 110);
      addSilo(-44, 16, 3.0, 8.5); addSilo(-44, 24, 3.0, 8.5);
      addSilo(44, -22, 2.8, 8.5);
    } else if (mapId === 'snow') {
      addBuilding(0, -24, 32, 13, 20, 0x62707a, 240);
      addBuilding(-38, 22, 14, 8, 12, 0x5c6b75, 160);
      addBuilding(38, -28, 14, 8, 12, 0x5c6b75, 160);
      addBuilding(-28, -90, 12, 7, 10, 0x6e7b84, 140);
      addRadarTower(34, 48); addRadarTower(-34, -52);
      addSilo(28, 18, 2.8, 9); addSilo(-26, -12, 2.8, 9);
    } else if (mapId === 'village') {
      // Mountain village with pitched-roof houses & checkpoints
      [[-28, 24, 11, 7, 9, 0x8c7b66], [28, 22, 10, 6.5, 9, 0x7a6c5a], [-32, -26, 12, 7.5, 10, 0x80725f], [30, -28, 11, 7, 10, 0x6e6253], [-16, 72, 9, 6, 8, 0x877763], [18, -72, 10, 6.5, 8, 0x786a59]].forEach(b => addBuilding(...b, 120, true));
      // Bridge span across central ravine road
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(20, 1.4, 24), concreteMat);
      bridge.position.set(0, 0.7, 0); bridge.receiveShadow = true; worldRoot.add(bridge);
      // Bridge kept indestructible so central lane never collapses underground
    } else if (mapId === 'coastal') {
      addBuilding(18, -22, 30, 13, 18, 0x546069, 240);
      addBuilding(42, 22, 16, 9, 14, 0x4b5760, 170);
      addBuilding(-32, 32, 14, 6.5, 10, 0x5c6469, 160); // Concrete bunker
      addBuilding(-32, -36, 14, 6.5, 10, 0x5c6469, 160);
      addRadarTower(-48, 0); addRadarTower(58, -64);
      addSilo(28, 62, 3.0, 9.5); addSilo(38, 62, 3.0, 9.5);
    } else {
      // Industrial Frontier
      addBuilding(0, -26, 34, 14, 20, 0x474f57, 240);
      addBuilding(-38, 16, 18, 10, 14, 0x524c46, 190);
      addBuilding(38, -22, 16, 9, 14, 0x454f54, 180);
      addBuilding(-24, 86, 12, 6, 10, 0x56463e, 140);
      addBuilding(24, -86, 12, 6, 10, 0x56463e, 140);
      addSilo(-28, -14, 3.0, 10); addSilo(-28, -22, 3.0, 10); addSilo(52, 62, 2.8, 9);
      addRadarTower(42, -46);
    }

    // Wind turbines on distant skyline
    [[ -95, -95, 42], [102, -145, 44], [138, 86, 40]].forEach(([tx, tz, th]) => {
      if (mapId === 'coastal' && tx < -80) tx = 115;
      const y = getTerrainHeight(tx, tz, mapId);
      const base = new THREE.Group(); base.position.set(tx, y, tz);
      base.add(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.98, th, 10), lightMetalMat).translateY(th / 2));
      const rotor = new THREE.Group(); rotor.position.set(0, th, 1.8);
      for (let i = 0; i < 3; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.45, 12.5, 0.14), lightMetalMat); blade.position.y = 6.2;
        const h = new THREE.Group(); h.rotation.z = (i / 3) * Math.PI * 2; h.add(blade); rotor.add(h);
      }
      base.add(rotor); worldRoot.add(base); colliders.push({ x: tx, z: tz, r: 1.8, active: true }); windTurbines.push({ rotor, speed: 0.45 + Math.random() * 0.2 });
    });

    // Trees & Rocks (Biome-matched!)
    const treeCount = mapId === 'desert' ? 24 : mapId === 'village' ? 125 : 88;
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2e24, roughness: 0.95 });
    const fMat = new THREE.MeshStandardMaterial({ color: mapId === 'snow' ? 0x3b5248 : mapId === 'desert' ? 0x4f5238 : 0x2b402e, roughness: 0.92 });
    const rockMat = new THREE.MeshStandardMaterial({ color: mapId === 'desert' ? 0x7a654b : mapId === 'snow' ? 0x5c6870 : 0x525759, roughness: 0.94 });

    let seed = 1337 + mapId.length * 91;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    for (let i = 0; i < treeCount; i++) {
      const a = rand() * Math.PI * 2, d = 56 + rand() * 210, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(x) < 16 || Math.hypot(x, z - 195) < 52 || Math.hypot(x, z + 195) < 52) continue;
      if (mapId === 'coastal' && x < -90) continue;
      const y = getTerrainHeight(x, z, mapId); if (y < -0.3) continue;
      const sc = 0.85 + rand() * 0.85;
      const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(sc);
      g.add(new THREE.Mesh(trunkGeo, trunkMat).translateY(1.2));
      g.add(new THREE.Mesh(cone1Geo, fMat).translateY(3.8));
      g.add(new THREE.Mesh(cone2Geo, fMat).translateY(6.2));
      worldRoot.add(g);
      reg(g, new THREE.Vector3(x, y + 3.5 * sc, z), 2.4 * sc, 36, 'tree', 0);
    }

    for (let i = 0; i < 36; i++) {
      const a = rand() * Math.PI * 2, d = 54 + rand() * 195, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(x) < 16 || Math.hypot(x, z - 195) < 50 || Math.hypot(x, z + 195) < 50) continue;
      if (mapId === 'coastal' && x < -90) continue;
      const y = getTerrainHeight(x, z, mapId);
      if (y < -0.3) continue;
      const s = 1.4 + rand() * 2.6;
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.set(x, y + s * 0.36, z); rock.scale.set(s * 1.2, s * 0.72, s * 1.15);
      rock.castShadow = true; rock.receiveShadow = true; worldRoot.add(rock);
      colliders.push({ x, z, r: s * 0.95, active: true });
    }

    // Target Practice Mechs (Sandbox)
    [{ x: 52, z: -56, mechId: 'drg11', decal: 'T01' }, { x: 64, z: -58, mechId: 'grf19', decal: 'T02' }, { x: 76, z: -56, mechId: 'kr01', decal: 'T03' }].forEach(st => {
      const m = window.IronfallMechs.buildMech({ mechId: st.mechId, paint: '#7a4b38', decal: st.decal, optic: '#e2554c', weathering: 2 });
      const y = getTerrainHeight(st.x, st.z, mapId);
      m.root.position.set(st.x, y, st.z); m.root.rotation.y = Math.PI + 0.35; worldRoot.add(m.root);
      targetMechs.push({ entry: reg(m.root, new THREE.Vector3(st.x, y + 2.8, st.z), 3.1, 140, 'target_mech', 2.0, m), mech: m, respawnTimer: 0 });
    });

    function update(dt) {
      windTurbines.forEach(t => { t.rotor.rotation.z -= t.speed * dt; });
      radarDishes.forEach(d => { d.rotation.y += 0.65 * dt; });
      destructibles.forEach(d => {
        if (d.wobble > 0) { d.wobble = Math.max(0, d.wobble - dt * 2.5); if (!d.destroyed && d.kind === 'tree') d.obj.rotation.z = Math.sin(performance.now() * 0.03) * 0.14 * d.wobble; }
        if (d.destroyed) {
          if (d.kind === 'tree' || d.kind === 'silo' || d.kind === 'target_mech') {
            if (d.fallAngle < Math.PI / 2) { d.fallAngle = Math.min(Math.PI / 2, d.fallAngle + dt * 1.85); d.obj.rotation.z = Math.cos(d.fallAxis) * d.fallAngle; d.obj.rotation.x = Math.sin(d.fallAxis) * d.fallAngle; }
          } else if (d.kind === 'structure' && d.collapseProg < 1) {
            d.collapseProg = Math.min(1, d.collapseProg + dt * 0.9);
            d.obj.position.y = d.baseY - d.collapseProg * 6.5;
            d.obj.rotation.x = d.collapseProg * 0.22; d.obj.rotation.z = d.collapseProg * 0.14;
            if (d.collapseProg >= 0.35 && !d.rubbleMesh) {
              const rm = new THREE.Mesh(rubbleGeo, rubbleMat);
              rm.position.set(d.pos.x, getTerrainHeight(d.pos.x, d.pos.z, mapId) + 0.55, d.pos.z);
              rm.scale.set(d.radius * 1.4, 1.35, d.radius * 1.1); rm.receiveShadow = true; worldRoot.add(rm); d.rubbleMesh = rm;
            }
          }
        }
      });
      targetMechs.forEach(tm => {
        if (tm.entry.destroyed) {
          tm.respawnTimer += dt;
          if (tm.respawnTimer > 8.0) { tm.respawnTimer = 0; tm.entry.destroyed = false; tm.entry.hp = tm.entry.maxHp; tm.entry.fallAngle = 0; tm.entry.obj.rotation.set(0, Math.PI + 0.35, 0); if (tm.entry.collider) tm.entry.collider.active = true; }
          return;
        }
        tm.mech.updateAnimation(dt, 0, tm.mech.spec.runSpeed, true, false);
      });
    }

    const capturePoints = [
      { id: 'A', x: -58, z: 54 },
      { id: 'B', x: 0, z: 0 },
      { id: 'C', x: 58, z: -54 }
    ];
    return { WORLD_RADIUS, mapId, cfg, capturePoints, getTerrainHeight: (x, z) => getTerrainHeight(x, z, mapId), colliders, destructibles, targetMechs, npcMechs, update, dispose: () => scene.remove(worldRoot) };
  }

  return { MAP_LIST, getTerrainHeight, buildWorld };
})();
