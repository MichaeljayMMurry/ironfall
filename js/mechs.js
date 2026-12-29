// IRONFALL Industrial Mech Builder (Build 0.9): Angled & rounded layered armor housings,
// articulated elbows/knees/ankles, spherical joint drums, exposed pistons & cables.
// Distinct Kuratas & Mecha Front inspired silhouettes — NOT walking boxes, NOT Gundam/anime.
window.IronfallMechs = (() => {
  const T = () => window.IronfallTextures;
  const C = () => window.IronfallCatalog;

  const sharedBox = new THREE.BoxGeometry(1, 1, 1);
  const sharedCyl = new THREE.CylinderGeometry(1, 1, 1, 12);
  const sharedSphere = new THREE.SphereGeometry(1, 12, 10);

  function bevelPlate(w, h, d, bevel = 0.08) {
    const hw = w / 2 - bevel, hh = h / 2 - bevel;
    const s = new THREE.Shape();
    s.moveTo(-hw, -hh); s.lineTo(hw, -hh); s.lineTo(hw, hh); s.lineTo(-hw, hh); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.04, d - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
    g.center();
    return g;
  }

  function meshPlate(w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, bev = 0.09) {
    const m = new THREE.Mesh(bevelPlate(w, h, d, bev), mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  function box(w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(sharedBox, mat);
    m.scale.set(w, h, d); m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  function cyl(rTop, h, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, rBot = null) {
    const geo = rBot !== null && rBot !== rTop ? new THREE.CylinderGeometry(rTop, rBot, h, 12) : sharedCyl;
    const m = new THREE.Mesh(geo, mat);
    if (geo === sharedCyl) m.scale.set(rTop, h, rTop);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  function sph(r, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
    const m = new THREE.Mesh(sharedSphere, mat);
    m.scale.set(r * sx, r * sy, r * sz);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  function cable(p0, p1, p2, mat, r = 0.036) {
    return new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, p1, p2), 6, r, 5, false), mat);
  }

  function buildWeaponMesh(wpnId, side, darkMat, metalMat, trimMat) {
    const g = new THREE.Group();
    const muzzle = new THREE.Object3D();
    let rotary = null;

    if (wpnId === 'rotary') {
      g.add(meshPlate(0.42, 0.4, 0.72, darkMat, 0, 0, 0.1, 0, 0, 0, 0.06));
      const bg = new THREE.Group(); bg.position.set(0, 0, 0.52);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        bg.add(cyl(0.034, 1.32, metalMat, Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0.52, Math.PI / 2));
      }
      bg.add(cyl(0.16, 0.08, darkMat, 0, 0, 0.85, Math.PI / 2));
      g.add(bg); rotary = bg;
      muzzle.position.set(0, 0, 1.82);
    } else if (wpnId === 'rail') {
      g.add(meshPlate(0.28, 0.34, 1.05, darkMat, 0, 0, 0.22, 0, 0, 0, 0.05));
      g.add(box(0.09, 0.11, 1.65, metalMat, 0.09, 0.05, 1.02));
      g.add(box(0.09, 0.11, 1.65, metalMat, -0.09, 0.05, 1.02));
      g.add(meshPlate(0.22, 0.12, 0.58, trimMat, 0, -0.14, 0.55, 0, 0, 0, 0.03));
      muzzle.position.set(0, 0.05, 1.9);
    } else if (wpnId === 'cannon120') {
      g.add(meshPlate(0.48, 0.44, 0.85, darkMat, 0, 0, 0.08, 0, 0, 0, 0.07));
      g.add(cyl(0.13, 1.55, darkMat, 0, 0.04, 1.15, Math.PI / 2, 0, 0, 0.15));
      g.add(cyl(0.17, 0.32, metalMat, 0, 0.04, 1.88, Math.PI / 2));
      muzzle.position.set(0, 0.04, 2.12);
    } else if (wpnId === 'plasma') {
      g.add(meshPlate(0.36, 0.34, 0.88, darkMat, 0, 0, 0.16, 0, 0, 0, 0.06));
      g.add(cyl(0.075, 1.02, metalMat, -0.1, 0, 0.88, Math.PI / 2));
      g.add(cyl(0.075, 1.02, metalMat, 0.1, 0, 0.88, Math.PI / 2));
      muzzle.position.set(0, 0, 1.46);
    } else if (wpnId === 'flak') {
      g.add(meshPlate(0.44, 0.36, 0.78, darkMat, 0, 0, 0.1, 0, 0, 0, 0.06));
      g.add(meshPlate(0.36, 0.24, 0.88, metalMat, 0, 0.03, 0.82, 0, 0, 0, 0.04));
      muzzle.position.set(0, 0.03, 1.34);
    } else {
      g.add(meshPlate(0.32, 0.34, 0.8, darkMat, 0, 0, 0.1, 0, 0, 0, 0.05));
      g.add(cyl(0.072, 1.24, metalMat, 0, 0.04, 0.92, Math.PI / 2));
      g.add(cyl(0.1, 0.18, darkMat, 0, 0.04, 1.5, Math.PI / 2));
      g.add(meshPlate(0.18, 0.22, 0.34, trimMat, side * 0.2, -0.04, 0.18, 0, 0, 0, 0.03));
      muzzle.position.set(0, 0.04, 1.62);
    }
    g.add(muzzle);
    return { group: g, muzzle, rotary };
  }

  function buildPodMesh(podId, paintMat, darkMat, metalMat) {
    const g = new THREE.Group();
    const lps = [];
    if (podId === 'missile16' || podId === 'swarm') {
      g.add(meshPlate(0.76, 0.82, 0.96, paintMat, 0, 0.36, 0, 0, 0, 0, 0.07));
      g.add(box(0.7, 0.76, 0.08, darkMat, 0, 0.36, 0.46));
      const rows = podId === 'missile16' ? 3 : 2;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < 3; c++) {
          const px = (c - 1) * 0.2, py = 0.16 + r * 0.22;
          g.add(cyl(0.072, 0.14, darkMat, px, py, 0.5, Math.PI / 2));
          const lp = new THREE.Object3D(); lp.position.set(px, py, 0.62); g.add(lp); lps.push(lp);
        }
      }
    } else if (podId === 'srail') {
      g.add(meshPlate(0.42, 0.42, 0.95, darkMat, 0, 0.22, 0.08, 0, 0, 0, 0.05));
      g.add(box(0.14, 0.16, 1.68, metalMat, 0, 0.22, 1.15));
      const lp = new THREE.Object3D(); lp.position.set(0, 0.22, 2.04); g.add(lp); lps.push(lp);
    } else {
      g.add(meshPlate(0.66, 0.52, 0.78, paintMat, 0, 0.24, 0, 0, 0, 0, 0.07));
      g.add(cyl(0.13, 0.84, darkMat, -0.17, 0.34, 0.2, Math.PI / 3));
      g.add(cyl(0.13, 0.84, darkMat, 0.17, 0.34, 0.2, Math.PI / 3));
      const lp1 = new THREE.Object3D(); lp1.position.set(-0.17, 0.56, 0.54); g.add(lp1); lps.push(lp1);
      const lp2 = new THREE.Object3D(); lp2.position.set(0.17, 0.56, 0.54); g.add(lp2); lps.push(lp2);
    }
    return { group: g, launchPoints: lps };
  }

  function buildArticulatedLeg(side, opts, armorMat, trimMat, darkMat, metalMat, pistonMat, jointAccentMat) {
    const hip = new THREE.Group();
    hip.position.set(side * opts.hipX, opts.hipY, 0);

    // Spherical/drum hip joint with recessed bearing ring
    hip.add(cyl(opts.jointR, 0.54, darkMat, -side * 0.14, 0, 0, 0, 0, Math.PI / 2));
    hip.add(cyl(opts.jointR * 0.58, 0.62, jointAccentMat || metalMat, -side * 0.14, 0, 0, 0, 0, Math.PI / 2));

    // Tapered thigh armor cover over dark inner strut
    const thighPitch = opts.reverse ? 0.38 : -0.22;
    hip.add(cyl(opts.thighW * 0.26, opts.thighH * 0.92, darkMat, 0, -opts.thighH * 0.44, opts.reverse ? -0.14 : 0.1, thighPitch));
    hip.add(meshPlate(opts.thighW, opts.thighH * 0.84, opts.thighD, armorMat, side * 0.04, -opts.thighH * 0.42, opts.reverse ? -0.12 : 0.14, thighPitch, 0, 0, 0.08));
    // Exposed hydraulic piston rod
    hip.add(cyl(0.052, opts.thighH * 0.88, pistonMat, side * (opts.thighW * 0.44), -opts.thighH * 0.4, opts.reverse ? 0.14 : -0.18, -thighPitch * 0.85));

    const knee = new THREE.Group();
    knee.position.set(0, -opts.thighH * 0.88, opts.reverse ? -0.34 : 0.24);
    hip.add(knee);

    // Rounded knee drum + angled armor kneecap
    knee.add(cyl(opts.jointR * 0.78, opts.shinW + 0.18, darkMat, 0, 0, 0, 0, 0, Math.PI / 2));
    knee.add(meshPlate(opts.shinW * 1.06, opts.shinW * 0.74, 0.36, trimMat, 0, 0.04, opts.reverse ? -0.24 : 0.26, opts.reverse ? -0.3 : 0.3, 0, 0, 0.06));

    // Tapered shin armor + rear ankle damper
    const shinPitch = opts.reverse ? -0.24 : 0.1;
    knee.add(cyl(opts.shinW * 0.22, opts.shinH * 0.92, darkMat, 0, -opts.shinH * 0.48, opts.reverse ? 0.12 : -0.05, shinPitch));
    knee.add(meshPlate(opts.shinW, opts.shinH * 0.82, opts.shinD * 0.9, armorMat, 0, -opts.shinH * 0.46, opts.reverse ? 0.18 : 0.02, shinPitch, 0, 0, 0.07));
    knee.add(cyl(0.048, opts.shinH * 0.7, metalMat, 0, -opts.shinH * 0.48, opts.reverse ? -0.2 : -0.26, shinPitch * 0.5));

    // Mechanical ankle sphere + wide proportioned splayed toes
    const foot = new THREE.Group();
    foot.position.set(0, -opts.shinH, opts.reverse ? 0.26 : 0);
    knee.add(foot);
    foot.add(sph(opts.jointR * 0.62, darkMat, 0, 0.04, 0));
    foot.add(meshPlate(opts.footW * 0.84, 0.26, opts.footD * 0.54, darkMat, 0, -0.1, -0.04, 0, 0, 0, 0.05));
    foot.add(meshPlate(opts.footW * 0.33, 0.22, opts.footD * 0.5, trimMat, -opts.footW * 0.32, -0.12, opts.footD * 0.34, 0.08, 0.18, 0, 0.04));
    foot.add(meshPlate(opts.footW * 0.33, 0.22, opts.footD * 0.5, trimMat, opts.footW * 0.32, -0.12, opts.footD * 0.34, 0.08, -0.18, 0, 0.04));
    if (opts.threeToe) {
      foot.add(meshPlate(opts.footW * 0.28, 0.2, opts.footD * 0.48, armorMat, 0, -0.12, opts.footD * 0.4, 0.08, 0, 0, 0.04));
    }
    foot.add(meshPlate(opts.footW * 0.42, 0.2, opts.footD * 0.38, darkMat, 0, -0.12, -opts.footD * 0.35, -0.06, 0, 0, 0.04));

    return { hip, knee, foot };
  }

  function buildMech(cfg) {
    const spec = C().MECHS[cfg.mechId] || C().MECHS.kr01;
    const baseHex = cfg.paint || spec.defaultPaint;
    const decal = (cfg.decal || spec.defaultDecal || spec.code).toUpperCase();
    const opticHex = cfg.optic || spec.defaultOptic;
    const wIdR = cfg.weaponR || spec.defaultLoadout.weaponR;
    const wIdL = cfg.weaponL || spec.defaultLoadout.weaponL;
    const pIdR = cfg.podR || spec.defaultLoadout.podR;
    const pIdL = cfg.podL || spec.defaultLoadout.podL;
    const weathering = cfg.weathering !== undefined ? cfg.weathering : 1;

    const armorMat = new THREE.MeshStandardMaterial({
      map: T().makeArmorTexture(baseHex, weathering, '', 'none'), bumpMap: T().makeArmorBump(), bumpScale: 0.055, roughness: 0.78, metalness: 0.22
    });
    const decalMat = new THREE.MeshStandardMaterial({
      map: T().makeArmorTexture(baseHex, weathering, decal, 'decal'), bumpMap: T().makeArmorBump(), bumpScale: 0.05, roughness: 0.76, metalness: 0.2
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      map: T().makeArmorTexture(baseHex, weathering, '', 'stripes'), bumpMap: T().makeArmorBump(), bumpScale: 0.05, roughness: 0.76, metalness: 0.2
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: spec.defaultTrim || '#2b3035', roughness: 0.76, metalness: 0.32 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c2024, roughness: 0.62, metalness: 0.56 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x6f777f, roughness: 0.42, metalness: 0.74 });
    const pistonMat = new THREE.MeshStandardMaterial({ color: spec.id === 'kr01' ? 0xd9a026 : 0x9aa2a8, roughness: 0.34, metalness: 0.7 });
    const jointAccentMat = new THREE.MeshStandardMaterial({
      color: spec.id === 'drg11' ? 0xd97524 : spec.id === 'mf09' ? 0x6b604e : 0x525a62, roughness: 0.54, metalness: 0.4
    });
    const opticMat = new THREE.MeshStandardMaterial({ color: opticHex, emissive: opticHex, emissiveIntensity: 0.85, roughness: 0.22, metalness: 0.2 });
    const teamColor = cfg.team === 'red' ? 0xd95248 : cfg.team === 'blue' ? 0x4ea3d9 : 0xd4a856;
    const teamMat = new THREE.MeshBasicMaterial({ color: teamColor });

    const root = new THREE.Group();
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(spec.id === 'grf19' ? 2.45 : 2.1, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x050708, transparent: true, opacity: 0.52, depthWrite: false })
    );
    shadowDisc.position.y = 0.04;
    root.add(shadowDisc);

    let legOpts;
    if (spec.id === 'kr01') {
      legOpts = { hipX: 0.98, hipY: 2.02, thighW: 0.64, thighH: 1.12, thighD: 0.78, shinW: 0.54, shinH: 1.06, shinD: 0.68, footW: 1.02, footD: 1.44, jointR: 0.28, reverse: false, threeToe: false };
    } else if (spec.id === 'mf09') {
      legOpts = { hipX: 1.1, hipY: 2.14, thighW: 0.7, thighH: 1.16, thighD: 0.82, shinW: 0.54, shinH: 1.2, shinD: 0.7, footW: 1.2, footD: 1.56, jointR: 0.32, reverse: true, threeToe: true };
    } else if (spec.id === 'drg11') {
      legOpts = { hipX: 0.92, hipY: 1.88, thighW: 0.56, thighH: 1.0, thighD: 0.68, shinW: 0.46, shinH: 1.04, shinD: 0.58, footW: 0.96, footD: 1.32, jointR: 0.25, reverse: true, threeToe: false };
    } else if (spec.id === 'bst08') {
      legOpts = { hipX: 1.24, hipY: 2.04, thighW: 0.88, thighH: 1.02, thighD: 0.92, shinW: 0.78, shinH: 1.04, shinD: 0.86, footW: 1.42, footD: 1.68, jointR: 0.36, reverse: false, threeToe: true };
    } else if (spec.id === 'lyn03') {
      legOpts = { hipX: 0.78, hipY: 1.7, thighW: 0.44, thighH: 0.9, thighD: 0.54, shinW: 0.36, shinH: 0.94, shinD: 0.46, footW: 0.8, footD: 1.14, jointR: 0.21, reverse: true, threeToe: false };
    } else if (spec.id === 'hmr14') {
      legOpts = { hipX: 1.14, hipY: 2.08, thighW: 0.78, thighH: 1.1, thighD: 0.86, shinW: 0.68, shinH: 1.12, shinD: 0.76, footW: 1.26, footD: 1.56, jointR: 0.33, reverse: false, threeToe: true };
    } else if (spec.id === 'snt22') {
      legOpts = { hipX: 1.0, hipY: 2.1, thighW: 0.6, thighH: 1.16, thighD: 0.74, shinW: 0.5, shinH: 1.14, shinD: 0.64, footW: 1.06, footD: 1.48, jointR: 0.28, reverse: false, threeToe: false };
    } else if (spec.id === 'vpr07') {
      legOpts = { hipX: 0.94, hipY: 1.9, thighW: 0.56, thighH: 1.02, thighD: 0.68, shinW: 0.48, shinH: 1.04, shinD: 0.6, footW: 0.98, footD: 1.38, jointR: 0.26, reverse: true, threeToe: false };
    } else if (spec.id === 'bst08') {
      // BST-08 Bastion: super-heavy artillery block with twin dorsal exhaust/mortar cowls
      torsoPivot.add(meshPlate(2.38, 1.56, 1.96, armorMat, 0, 1.06, 0, 0, 0, 0, 0.16));
      torsoPivot.add(meshPlate(1.78, 0.78, 0.56, trimMat, 0, 0.9, 0.98, 0.18, 0, 0, 0.08));
      torsoPivot.add(cyl(0.28, 1.35, darkMat, -0.72, 1.95, -0.22, Math.PI / 2.2));
      torsoPivot.add(cyl(0.28, 1.35, darkMat, 0.72, 1.95, -0.22, Math.PI / 2.2));
      torsoPivot.add(box(1.1, 0.12, 0.1, teamMat, 0, 1.88, 0.94));
      headPivot.position.set(0, 1.94, 0.36);
      headPivot.add(meshPlate(0.68, 0.42, 0.54, darkMat, 0, 0, 0, 0, 0, 0, 0.06));
      headPivot.add(box(0.42, 0.12, 0.06, opticMat, 0, 0, 0.28));
      shoulderArmorR.add(meshPlate(0.76, 1.18, 1.42, decalMat, -1.56, 1.32, 0.04, 0, 0, 0.08, 0.1));
      shoulderArmorL.add(meshPlate(0.76, 1.18, 1.42, stripeMat, 1.56, 1.32, 0.04, 0, 0, -0.08, 0.1));
      armPivotR.position.set(-1.62, 0.96, 0.18);
      armPivotL.position.set(1.62, 0.96, 0.18);
      podMountR.position.set(-1.12, 2.04, -0.44);
      podMountL.position.set(1.12, 2.04, -0.44);
    } else if (spec.id === 'lyn03') {
      // LYN-03 Lynx: slim desert scout with protruding sensor nose & twin antennas
      torsoPivot.add(meshPlate(1.36, 0.96, 1.38, armorMat, 0, 0.74, 0.08, 0.18, 0, 0, 0.12));
      torsoPivot.add(meshPlate(0.88, 0.54, 0.86, trimMat, 0, 0.72, 0.86, 0.3, 0, 0, 0.08));
      torsoPivot.add(cyl(0.032, 1.5, metalMat, -0.52, 1.72, -0.45, -0.15, 0, 0.12));
      torsoPivot.add(cyl(0.032, 1.25, metalMat, 0.52, 1.6, -0.45, -0.15, 0, -0.12));
      torsoPivot.add(box(0.58, 0.08, 0.08, teamMat, 0, 1.26, 0.52));
      headPivot.position.set(0, 1.28, 0.42);
      headPivot.add(sph(0.28, darkMat, 0, 0, 0, 0.95, 0.66, 1.28));
      headPivot.add(box(0.28, 0.1, 0.06, opticMat, 0, 0.02, 0.34));
      shoulderArmorR.add(meshPlate(0.38, 0.56, 0.88, decalMat, -0.92, 0.94, 0.02, 0, 0, 0.2, 0.06));
      shoulderArmorL.add(meshPlate(0.38, 0.56, 0.88, stripeMat, 0.92, 0.94, 0.02, 0, 0, -0.2, 0.06));
      armPivotR.position.set(-0.96, 0.68, 0.14);
      armPivotL.position.set(0.96, 0.68, 0.14);
      podMountR.position.set(-0.84, 1.22, -0.16);
      podMountL.position.set(0.84, 1.22, -0.16);
    } else if (spec.id === 'hmr14') {
      // HMR-14 Hammer: bulky breacher with slab shield chest & oversized piston shoulders
      torsoPivot.add(meshPlate(2.14, 1.54, 1.68, armorMat, 0, 1.0, 0.06, 0, 0, 0, 0.14));
      torsoPivot.add(meshPlate(1.92, 1.08, 0.48, trimMat, 0, 0.96, 0.98, 0.08, 0, 0, 0.09));
      torsoPivot.add(cyl(0.11, 1.28, pistonMat, -1.04, 1.12, -0.1, 0, 0, 0.12));
      torsoPivot.add(cyl(0.11, 1.28, pistonMat, 1.04, 1.12, -0.1, 0, 0, -0.12));
      torsoPivot.add(box(0.86, 0.1, 0.08, teamMat, 0, 1.68, 0.92));
      headPivot.position.set(0, 1.9, 0.16);
      headPivot.add(meshPlate(0.56, 0.36, 0.52, armorMat, 0, 0, 0, 0, 0, 0, 0.06));
      headPivot.add(box(0.32, 0.1, 0.06, opticMat, 0, 0, 0.26));
      shoulderArmorR.add(meshPlate(0.74, 1.22, 1.22, decalMat, -1.42, 1.44, 0.06, 0, 0, 0.08, 0.1));
      shoulderArmorL.add(meshPlate(0.74, 1.22, 1.22, stripeMat, 1.42, 1.44, 0.06, 0, 0, -0.08, 0.1));
      armPivotR.position.set(-1.46, 0.96, 0.18);
      armPivotL.position.set(1.46, 0.96, 0.18);
      podMountR.position.set(-1.02, 1.96, -0.34);
      podMountL.position.set(1.02, 1.96, -0.34);
    } else if (spec.id === 'snt22') {
      // SNT-22 Sentinel: tall sniper support with elevated sensor mast & angled recoil brace
      torsoPivot.add(meshPlate(1.74, 1.42, 1.54, armorMat, 0, 1.02, 0, 0, 0, 0, 0.13));
      torsoPivot.add(meshPlate(1.18, 0.68, 0.52, trimMat, 0, 1.02, 0.78, 0.2, 0, 0, 0.07));
      torsoPivot.add(meshPlate(0.28, 1.18, 0.28, darkMat, -0.58, 2.08, -0.24, 0, 0, 0, 0.04));
      torsoPivot.add(box(0.34, 0.18, 0.1, opticMat, -0.58, 2.52, -0.08));
      torsoPivot.add(box(0.76, 0.09, 0.08, teamMat, 0, 1.66, 0.76));
      headPivot.position.set(0, 1.9, 0.18);
      headPivot.add(meshPlate(0.5, 0.34, 0.64, darkMat, 0, 0, 0, 0, 0, 0, 0.05));
      headPivot.add(box(0.26, 0.12, 0.06, opticMat, 0, 0.02, 0.32));
      shoulderArmorR.add(meshPlate(0.5, 1.12, 1.12, decalMat, -1.2, 1.44, 0.02, 0, 0, 0.06, 0.07));
      shoulderArmorL.add(meshPlate(0.5, 1.12, 1.12, stripeMat, 1.2, 1.44, 0.02, 0, 0, -0.06, 0.07));
      armPivotR.position.set(-1.24, 1.02, 0.12);
      armPivotL.position.set(1.24, 1.02, 0.12);
      podMountR.position.set(-0.92, 1.9, -0.34);
      podMountL.position.set(0.92, 1.9, -0.34);
    } else if (spec.id === 'vpr07') {
      // VPR-07 Viper: low-slung charcoal/bronze flanker with swept cooling wings
      torsoPivot.add(meshPlate(1.68, 1.12, 1.66, armorMat, 0, 0.84, 0.12, 0.2, 0, 0, 0.14));
      torsoPivot.add(meshPlate(1.18, 0.52, 0.76, trimMat, 0, 0.88, 0.84, 0.36, 0, 0, 0.07));
      torsoPivot.add(meshPlate(0.16, 1.08, 0.82, trimMat, -0.78, 1.48, -0.44, -0.32, 0, 0.42, 0.03));
      torsoPivot.add(meshPlate(0.16, 1.08, 0.82, trimMat, 0.78, 1.48, -0.44, -0.32, 0, -0.42, 0.03));
      torsoPivot.add(box(0.82, 0.08, 0.08, teamMat, 0, 1.38, 0.62));
      headPivot.position.set(0, 1.5, 0.24);
      headPivot.add(sph(0.3, darkMat, 0, 0, 0, 1.02, 0.62, 1.2));
      headPivot.add(box(0.34, 0.09, 0.06, opticMat, 0, 0.02, 0.32));
      shoulderArmorR.add(meshPlate(0.48, 0.72, 1.08, decalMat, -1.16, 1.1, 0.04, 0, 0, 0.16, 0.07));
      shoulderArmorL.add(meshPlate(0.48, 0.72, 1.08, stripeMat, 1.16, 1.1, 0.04, 0, 0, -0.16, 0.07));
      armPivotR.position.set(-1.18, 0.78, 0.14);
      armPivotL.position.set(1.18, 0.78, 0.14);
      podMountR.position.set(-1.02, 1.38, -0.22);
      podMountL.position.set(1.02, 1.38, -0.22);
    } else if (spec.id === 'vz05') {
      legOpts = { hipX: 0.82, hipY: 1.72, thighW: 0.48, thighH: 0.92, thighD: 0.58, shinW: 0.4, shinH: 0.96, shinD: 0.5, footW: 0.84, footD: 1.18, jointR: 0.22, reverse: true, threeToe: false };
    } else {
      legOpts = { hipX: 1.18, hipY: 1.98, thighW: 0.84, thighH: 0.98, thighD: 0.88, shinW: 0.76, shinH: 1.02, shinD: 0.82, footW: 1.34, footD: 1.62, jointR: 0.34, reverse: false, threeToe: true };
    }

    const pelvis = new THREE.Group(); pelvis.position.y = legOpts.hipY; root.add(pelvis);
    pelvis.add(meshPlate(legOpts.hipX * 1.7, 0.48, 1.18, darkMat, 0, 0.08, 0, 0, 0, 0, 0.08));
    pelvis.add(meshPlate(0.76, 0.56, 1.04, trimMat, 0, -0.14, 0.16, 0.15, 0, 0, 0.08));
    pelvis.add(cable(new THREE.Vector3(-0.38, -0.32, 0.18), new THREE.Vector3(0, -0.58, 0.34), new THREE.Vector3(0.38, -0.32, 0.18), darkMat));

    const leftLeg = buildArticulatedLeg(-1, legOpts, armorMat, trimMat, darkMat, metalMat, pistonMat, jointAccentMat);
    const rightLeg = buildArticulatedLeg(1, legOpts, armorMat, trimMat, darkMat, metalMat, pistonMat, jointAccentMat);
    root.add(leftLeg.hip, rightLeg.hip);

    const torsoPivot = new THREE.Group(); torsoPivot.position.y = 0.4; pelvis.add(torsoPivot);
    torsoPivot.add(cyl(0.64, 0.34, darkMat, 0, 0.08, 0));

    const headPivot = new THREE.Group();
    const armPivotR = new THREE.Group(), armPivotL = new THREE.Group();
    const podMountR = new THREE.Group(), podMountL = new THREE.Group();
    const shoulderArmorR = new THREE.Group(), shoulderArmorL = new THREE.Group();
    torsoPivot.add(headPivot, armPivotR, armPivotL, podMountR, podMountL, shoulderArmorR, shoulderArmorL);

    // === 4 DISTINCT LAYERED & ANGLED INDUSTRIAL SILHOUETTES ===
    if (spec.id === 'kr01') {
      torsoPivot.add(meshPlate(1.82, 1.44, 1.56, armorMat, 0, 0.98, 0, 0, 0, 0, 0.14));
      torsoPivot.add(meshPlate(1.36, 0.72, 0.46, trimMat, 0, 0.86, 0.76, 0.24, 0, 0, 0.08));
      torsoPivot.add(meshPlate(1.42, 1.0, 0.62, darkMat, 0, 1.02, -0.92, 0, 0, 0, 0.09));
      torsoPivot.add(box(0.28, 0.08, 0.08, teamMat, 0, 1.54, 0.8));
      torsoPivot.add(cyl(0.075, 1.12, pistonMat, -0.88, 0.95, -0.18, 0, 0, 0.16));
      torsoPivot.add(cyl(0.075, 1.12, pistonMat, 0.88, 0.95, -0.18, 0, 0, -0.16));
      // Compact rounded Kuratas head pod
      headPivot.position.set(0, 1.94, 0.18);
      headPivot.add(sph(0.42, armorMat, 0, 0, 0, 0.92, 0.76, 1.12));
      headPivot.add(meshPlate(0.38, 0.28, 0.16, darkMat, 0, -0.02, 0.4, 0, 0, 0, 0.04));
      headPivot.add(box(0.2, 0.14, 0.06, opticMat, 0, -0.02, 0.48));
      // Angled shoulder shields
      shoulderArmorR.add(meshPlate(0.44, 1.24, 1.04, decalMat, -1.24, 1.44, 0.04, 0, 0, 0.08, 0.06));
      shoulderArmorL.add(meshPlate(0.44, 1.24, 1.04, stripeMat, 1.24, 1.44, 0.04, 0, 0, -0.08, 0.06));
      armPivotR.position.set(-1.26, 1.04, 0.1);
      armPivotL.position.set(1.26, 1.04, 0.1);
      podMountR.position.set(-0.92, 1.88, -0.42);
      podMountL.position.set(0.92, 1.88, -0.42);
    } else if (spec.id === 'mf09') {
      // Mecha Front sloped hull + recessed orange cockpit canopy + cheek barrels
      torsoPivot.add(meshPlate(2.04, 1.38, 2.1, armorMat, 0, 0.96, 0.12, 0, 0, 0, 0.16));
      torsoPivot.add(meshPlate(1.36, 0.84, 1.18, armorMat, 0, 1.0, 1.34, 0.22, 0, 0, 0.12));
      torsoPivot.add(meshPlate(0.86, 0.34, 0.46, opticMat, 0, 1.5, 1.18, 0.44, 0, 0, 0.06));
      torsoPivot.add(box(1.2, 0.1, 0.1, teamMat, 0, 1.72, 0.52));
      torsoPivot.add(cyl(0.058, 0.72, darkMat, -0.82, 0.94, 1.58, Math.PI / 2));
      torsoPivot.add(cyl(0.058, 0.72, darkMat, 0.82, 0.94, 1.58, Math.PI / 2));
      headPivot.position.set(0, 1.82, 0.26);
      headPivot.add(sph(0.32, darkMat, 0, 0, 0, 1.0, 0.72, 1.0));
      headPivot.add(box(0.24, 0.12, 0.08, opticMat, 0, 0.04, 0.3));
      shoulderArmorR.add(meshPlate(0.7, 0.84, 1.34, armorMat, -1.42, 1.32, 0.08, 0, 0, 0.12, 0.1));
      shoulderArmorL.add(meshPlate(0.7, 0.84, 1.34, armorMat, 1.42, 1.32, 0.08, 0, 0, -0.12, 0.1));
      armPivotR.position.set(-1.46, 0.9, 0.18);
      armPivotL.position.set(1.46, 0.9, 0.18);
      podMountR.position.set(-1.58, 1.66, -0.12);
      podMountL.position.set(1.58, 1.66, -0.12);
    } else if (spec.id === 'drg11') {
      // Compact rounded striker with armored collar & orange accents
      torsoPivot.add(meshPlate(1.78, 1.16, 1.48, armorMat, 0, 0.84, 0.04, 0, 0, 0, 0.15));
      torsoPivot.add(meshPlate(0.98, 0.82, 0.78, trimMat, 0, 0.82, 0.64, 0.16, 0, 0, 0.1));
      torsoPivot.add(box(0.74, 0.1, 0.1, teamMat, 0, 1.45, 0.42));
      headPivot.position.set(0, 0.98, 0.88);
      headPivot.add(sph(0.29, darkMat, 0, 0, 0, 1.0, 0.82, 0.92));
      headPivot.add(box(0.32, 0.1, 0.08, opticMat, 0, 0.08, 0.24));
      shoulderArmorR.add(meshPlate(0.56, 0.72, 1.06, jointAccentMat, -1.2, 1.06, -0.04, 0, 0, 0.1, 0.09));
      shoulderArmorL.add(meshPlate(0.56, 0.72, 1.06, armorMat, 1.2, 1.06, -0.04, 0, 0, -0.1, 0.09));
      armPivotR.position.set(-1.22, 0.78, 0.1);
      armPivotL.position.set(1.22, 0.78, 0.1);
      podMountR.position.set(-1.32, 1.32, 0.04);
      podMountL.position.set(1.32, 1.32, 0.04);
    } else if (spec.id === 'vz05') {
      // VZ-05 Kestrel: compact sleek blue fighter frame with angled dorsal stabilizers & cyan visor
      torsoPivot.add(meshPlate(1.48, 1.06, 1.46, armorMat, 0, 0.78, 0.08, 0.14, 0, 0, 0.14));
      torsoPivot.add(meshPlate(1.06, 0.56, 0.72, trimMat, 0, 0.86, 0.72, 0.34, 0, 0, 0.08));
      torsoPivot.add(meshPlate(0.86, 0.26, 0.36, opticMat, 0, 1.06, 0.86, 0.42, 0, 0, 0.05));
      torsoPivot.add(box(0.76, 0.08, 0.08, teamMat, 0, 1.32, 0.48));
      // Twin angled dorsal fighter fins
      torsoPivot.add(meshPlate(0.14, 1.25, 0.62, armorMat, -0.58, 1.62, -0.46, -0.28, 0, 0.36, 0.03));
      torsoPivot.add(meshPlate(0.14, 1.25, 0.62, armorMat, 0.58, 1.62, -0.46, -0.28, 0, -0.36, 0.03));
      headPivot.position.set(0, 1.44, 0.2);
      headPivot.add(sph(0.28, armorMat, 0, 0, 0, 0.96, 0.68, 1.18));
      headPivot.add(box(0.3, 0.1, 0.08, opticMat, 0, 0.02, 0.28));
      shoulderArmorR.add(meshPlate(0.46, 0.64, 0.96, decalMat, -1.02, 1.04, 0.04, 0, 0, 0.18, 0.07));
      shoulderArmorL.add(meshPlate(0.46, 0.64, 0.96, stripeMat, 1.02, 1.04, 0.04, 0, 0, -0.18, 0.07));
      armPivotR.position.set(-1.04, 0.72, 0.14);
      armPivotL.position.set(1.04, 0.72, 0.14);
      podMountR.position.set(-0.98, 1.28, -0.18);
      podMountL.position.set(0.98, 1.28, -0.18);
    } else {
      // GRF-19 War Dog: wide angled olive heavy hull + spherical sensor turret dome
      torsoPivot.add(meshPlate(2.48, 1.48, 1.72, armorMat, 0, 1.02, 0, 0, 0, 0, 0.18));
      torsoPivot.add(meshPlate(2.58, 0.42, 1.8, trimMat, 0, 0.24, 0, 0, 0, 0, 0.08));
      torsoPivot.add(box(1.12, 0.1, 0.1, teamMat, 0, 1.82, 0.7));
      headPivot.position.set(0, 1.04, 0.92);
      headPivot.add(sph(0.46, darkMat));
      headPivot.add(sph(0.14, opticMat, 0.14, 0.08, 0.39));
      shoulderArmorR.add(meshPlate(0.68, 1.04, 1.22, armorMat, -1.58, 1.2, 0, 0, 0, 0.08, 0.12));
      shoulderArmorL.add(meshPlate(0.68, 1.04, 1.22, armorMat, 1.58, 1.2, 0, 0, 0, -0.08, 0.12));
      armPivotR.position.set(-1.62, 0.84, 0.14);
      armPivotL.position.set(1.62, 0.84, 0.14);
      podMountR.position.set(-1.0, 1.84, -0.14);
      podMountL.position.set(1.0, 1.84, -0.14);
    }

    // Articulated spherical elbow joints + weapon mounts
    const wR = buildWeaponMesh(wIdR, -1, darkMat, metalMat, trimMat);
    const wL = buildWeaponMesh(wIdL, 1, darkMat, metalMat, trimMat);
    armPivotR.add(sph(0.24, darkMat, 0, 0, 0));
    armPivotR.add(cyl(0.14, 0.56, metalMat, 0, -0.05, 0.22, Math.PI / 2));
    armPivotR.add(wR.group); wR.group.position.set(0, -0.08, 0.38);

    armPivotL.add(sph(0.24, darkMat, 0, 0, 0));
    armPivotL.add(cyl(0.14, 0.56, metalMat, 0, -0.05, 0.22, Math.PI / 2));
    armPivotL.add(wL.group); wL.group.position.set(0, -0.08, 0.38);

    const pR = buildPodMesh(pIdR, armorMat, darkMat, metalMat);
    const pL = buildPodMesh(pIdL, armorMat, darkMat, metalMat);
    podMountR.add(pR.group);
    podMountL.add(pL.group);

    let shieldMesh = null;
    if (cfg.equipment && cfg.equipment.includes('shield')) {
      shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(3.1, 14, 10), new THREE.MeshBasicMaterial({ color: 0x5cb8cc, transparent: true, opacity: 0.11, wireframe: true }));
      shieldMesh.position.y = spec.height * 0.52; root.add(shieldMesh);
    }
    if (cfg.equipment && cfg.equipment.includes('stealth')) {
      [armorMat, decalMat, stripeMat].forEach(m => { m.transparent = true; m.opacity = 0.42; });
    }

    let stridePhase = Math.random() * Math.PI * 2, lastFootSide = 0, recoilR = 0, recoilL = 0;
    const baseArmorColor = armorMat.color.clone();

    function updateAnimation(dt, speed, maxSpeed, grounded, isRunning, onStep, legHealthFactor = 1.0) {
      const moveRatio = Math.min(1.4, speed / Math.max(0.1, maxSpeed));
      const limp = legHealthFactor < 0.65 ? (0.65 - legHealthFactor) * 0.6 : 0;
      if (moveRatio > 0.06 && grounded) {
        const freq = isRunning ? 6.0 : 3.5;
        stridePhase += dt * freq * (0.6 + moveRatio * 0.5) * (0.65 + 0.35 * legHealthFactor);
        const s = Math.sin(stridePhase), c = Math.cos(stridePhase), amp = isRunning ? 0.54 : 0.35;
        leftLeg.hip.rotation.x = s * amp;
        rightLeg.hip.rotation.x = -s * amp * (1 - limp * 0.4);
        leftLeg.knee.rotation.x = Math.max(0, -c) * amp * 0.9;
        rightLeg.knee.rotation.x = Math.max(0, c) * amp * 0.9;
        leftLeg.foot.rotation.x = -leftLeg.hip.rotation.x * 0.45;
        rightLeg.foot.rotation.x = -rightLeg.hip.rotation.x * 0.45;
        pelvis.position.y = legOpts.hipY + Math.abs(c) * (isRunning ? 0.2 : 0.1);
        torsoPivot.rotation.z = -s * (isRunning ? 0.042 : 0.022) + limp * 0.22;
        const side = s > 0 ? 1 : -1;
        if (onStep && side !== lastFootSide && Math.abs(c) > 0.85) {
          lastFootSide = side; onStep(side > 0 ? 'L' : 'R', spec.stepWeight * (isRunning ? 1.1 : 0.85));
        }
      } else {
        stridePhase += dt * 1.4;
        [leftLeg.hip, rightLeg.hip, leftLeg.knee, rightLeg.knee, leftLeg.foot, rightLeg.foot].forEach(p => { p.rotation.x *= Math.pow(0.05, dt); });
        pelvis.position.y = THREE.MathUtils.lerp(pelvis.position.y, legOpts.hipY + Math.sin(stridePhase) * 0.035, dt * 5);
        torsoPivot.rotation.z = THREE.MathUtils.lerp(torsoPivot.rotation.z, limp * 0.22, dt * 5);
      }
      recoilR = Math.max(0, recoilR - dt * 5.2); recoilL = Math.max(0, recoilL - dt * 5.2);
      wR.group.position.z = 0.38 - recoilR * 0.3; wL.group.position.z = 0.38 - recoilL * 0.3;
      if (shieldMesh) shieldMesh.rotation.y += dt * 0.35;
      for (let i = 0; i < rearLegs.length; i++) { const r = rearLegs[i]; r.joints[0].rotation.x = r.gait.hip.rotation.x; r.joints[1].rotation.x = r.gait.knee.rotation.x; r.joints[2].rotation.x = r.gait.foot.rotation.x; }
    }

    function applyDamageVisuals(limbs) {
      const torsoRatio = Math.max(0, Math.min(1, limbs.torso / 100));
      armorMat.color.copy(baseArmorColor).multiplyScalar(0.45 + 0.55 * torsoRatio);
      armPivotR.visible = limbs.rArm > 0;
      armPivotL.visible = limbs.lArm > 0;
      if (limbs.shoulders !== undefined) {
        podMountR.visible = limbs.shoulders > 0; podMountL.visible = limbs.shoulders > 0;
        shoulderArmorR.visible = limbs.shoulders > 15; shoulderArmorL.visible = limbs.shoulders > 15;
      }
      if (limbs.head <= 0) opticMat.emissiveIntensity = 0.08;
    }

    function getPartWorldPos(part) {
      const v = new THREE.Vector3();
      if (part === 'rArm') armPivotR.getWorldPosition(v);
      else if (part === 'lArm') armPivotL.getWorldPosition(v);
      else if (part === 'shoulders') podMountR.getWorldPosition(v);
      else if (part === 'head') headPivot.getWorldPosition(v);
      else torsoPivot.getWorldPosition(v);
      return v;
    }

    // v2.7 WALKER: GRF-19 becomes a tan four-legged walker
    const walker = spec.id === 'grf19';
    const rearLegs = [];
    if (walker) {
      if (!cfg.paint || cfg.paint === spec.defaultPaint) { armorMat.color.set('#b59a52'); baseArmorColor.copy(armorMat.color); }
      [[leftLeg, rightLeg], [rightLeg, leftLeg]].forEach(([own, gait]) => {
        const rear = own.hip.clone(true);
        const joints = [rear, rear.children[own.hip.children.indexOf(own.knee)], null];
        joints[2] = joints[1].children[own.knee.children.indexOf(own.foot)];
        own.hip.position.z += 1.25; rear.position.z -= 1.25;
        own.hip.position.x *= 1.35; rear.position.x = own.hip.position.x;
        root.add(rear);
        rearLegs.push({ joints, gait });
      });
      pelvis.add(meshPlate(2.0, 0.55, 3.4, armorMat, 0, 0.15, 0, 0, 0, 0, 0.18));
    }

    // v2.0 heavy look: wider body, thicker legs, knee armour, back cannon
    torsoPivot.scale.set(1.2, 1.06, 1.18);
    [leftLeg, rightLeg].forEach(l => {
      l.hip.scale.set(1.3, 1, 1.3);
      l.knee.add(meshPlate(0.62, 0.7, 0.34, armorMat, 0, -0.1, 0.34, 0, 0, 0, 0.08));
      l.foot.add(meshPlate(0.9, 0.22, 1.2, darkMat, 0, 0, 0.1, 0, 0, 0, 0.06));
    });
    torsoPivot.add(meshPlate(0.7, 0.5, 1.1, armorMat, 0.35, 2.05, -0.3, 0, 0, 0, 0.1));
    torsoPivot.add(cyl(0.13, 2.1, darkMat, 0.35, 2.1, 1.0, Math.PI / 2));
    rearLegs.forEach(r => { r.joints[1].add(meshPlate(0.62, 0.7, 0.34, armorMat, 0, -0.1, -0.34, 0, 0, 0, 0.08)); r.joints[2].add(meshPlate(0.9, 0.22, 1.2, darkMat, 0, 0, 0.1, 0, 0, 0, 0.06)); });
    if (walker) { rearLegs.forEach(r => r.joints[0].scale.set(1.3, 1, 1.3)); torsoPivot.add(cyl(0.2, 2.6, darkMat, -0.3, 2.35, 1.2, Math.PI / 2)); }

    return {
      root, spec, torsoPivot, headPivot, armPivotR, armPivotL,
      muzzleR: wR.muzzle, muzzleL: wL.muzzle, rotaryR: wR.rotary, rotaryL: wL.rotary,
      launchPointsR: pR.launchPoints, launchPointsL: pL.launchPoints,
      updateAnimation, applyDamageVisuals, getPartWorldPos,
      setAimPitch: p => { const c = THREE.MathUtils.clamp(p, -0.55, 0.55); armPivotR.rotation.x = c; armPivotL.rotation.x = c; },
      triggerRecoilR: amt => { recoilR = Math.min(1.2, recoilR + amt * 0.45); },
      triggerRecoilL: amt => { recoilL = Math.min(1.2, recoilL + amt * 0.45); },
      getFootWorldPos: side => { const v = new THREE.Vector3(); (side === 'L' ? leftLeg.foot : rightLeg.foot).getWorldPosition(v); return v; }
    };
  }

  return { buildMech };
})();
