// Procedural PBR-style Canvas2D textures for armor plates, rivets, stencils, concrete, and terrain.
window.IronfallTextures = (() => {
  const cache = {};

  function seededRandom(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function makeArmorTexture(baseHex, weatheringLevel = 1, decalText = '', emblemType = 'bars') {
    const key = `armor_${baseHex}_${weatheringLevel}_${decalText}_${emblemType}`;
    if (cache[key]) return cache[key];

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const rng = seededRandom(baseHex.split('').reduce((a, c) => a + c.charCodeAt(0) * 31, 7) + weatheringLevel * 101);

    // Base coat
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle tonal mottling (powder-coat metal)
    for (let i = 0; i < 900; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 4 + rng() * 24;
      const alpha = 0.018 + rng() * 0.028;
      ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
      ctx.fillRect(x, y, r, r * 0.7);
    }

    // Brushed directional grain
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 240; i++) {
      const y = rng() * size;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y + (rng() - 0.5) * 4);
      ctx.stroke();
    }

    // Panel seam lines
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, size - 36, size - 36);
    ctx.beginPath();
    ctx.moveTo(18, size * 0.52);
    ctx.lineTo(size - 18, size * 0.52);
    ctx.moveTo(size * 0.48, 18);
    ctx.lineTo(size * 0.48, size * 0.52);
    ctx.moveTo(size * 0.72, size * 0.52);
    ctx.lineTo(size * 0.72, size - 18);
    ctx.stroke();

    // Inner specular bevel lines next to seams
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(21, size * 0.52 + 3);
    ctx.lineTo(size - 21, size * 0.52 + 3);
    ctx.moveTo(size * 0.48 + 3, 21);
    ctx.lineTo(size * 0.48 + 3, size * 0.52 - 3);
    ctx.stroke();

    // Industrial vents/louvers in bottom right panel
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(size * 0.76, size * 0.62 + i * 18, size * 0.16, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(size * 0.76, size * 0.62 + i * 18 + 8, size * 0.16, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.52)';
    }

    // Rivets along seams
    const drawRivet = (x, y) => {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.beginPath();
      ctx.arc(x + 1, y + 1, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(235,242,248,0.28)';
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    };
    for (let p = 38; p <= size - 38; p += 46) {
      drawRivet(p, 30);
      drawRivet(p, size - 30);
      drawRivet(30, p);
      drawRivet(size - 30, p);
      drawRivet(p, size * 0.52 - 12);
    }

    // Bolted secondary armor patch (mid-poly military hardware detail)
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(size * 0.14, size * 0.58, size * 0.28, size * 0.18);
    ctx.strokeStyle = 'rgba(0,0,0,0.62)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(size * 0.14, size * 0.58, size * 0.28, size * 0.18);
    drawRivet(size * 0.16, size * 0.60);
    drawRivet(size * 0.40, size * 0.60);
    drawRivet(size * 0.16, size * 0.74);
    drawRivet(size * 0.40, size * 0.74);

    // Subtle heat/soot discoloration band near upper edge
    const sootG = ctx.createLinearGradient(0, 0, 0, 72);
    sootG.addColorStop(0, 'rgba(32,24,16,0.28)');
    sootG.addColorStop(1, 'rgba(32,24,16,0)');
    ctx.fillStyle = sootG;
    ctx.fillRect(0, 0, size, 72);

    // Hazard stripe accent along lower edge
    ctx.save();
    ctx.beginPath();
    ctx.rect(36, size - 68, 128, 16);
    ctx.clip();
    ctx.fillStyle = '#c8912d';
    ctx.fillRect(36, size - 68, 128, 16);
    ctx.fillStyle = '#181e22';
    for (let x = 20; x < 180; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, size - 52);
      ctx.lineTo(x + 10, size - 52);
      ctx.lineTo(x + 22, size - 68);
      ctx.lineTo(x + 12, size - 68);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Weathering: oil streaks, edge chipping, mud grime
    if (weatheringLevel > 0) {
      const chipCount = weatheringLevel === 1 ? 85 : 220;
      for (let i = 0; i < chipCount; i++) {
        const edge = Math.floor(rng() * 4);
        const x = edge === 0 ? 18 + rng() * 14 : edge === 1 ? size - 32 + rng() * 14 : rng() * size;
        const y = edge === 2 ? 18 + rng() * 14 : edge === 3 ? size - 32 + rng() * 14 : rng() * size;
        ctx.fillStyle = rng() > 0.35 ? 'rgba(180,188,194,0.34)' : 'rgba(20,24,28,0.52)';
        ctx.fillRect(x, y, 2 + rng() * 8, 2 + rng() * 5);
      }

      const streakCount = weatheringLevel === 1 ? 14 : 36;
      for (let i = 0; i < streakCount; i++) {
        const x = 30 + rng() * (size - 60);
        const y = rng() * size * 0.65;
        const h = 40 + rng() * 110;
        const grad = ctx.createLinearGradient(0, y, 0, y + h);
        grad.addColorStop(0, rng() > 0.5 ? 'rgba(28,22,16,0.28)' : 'rgba(12,15,18,0.34)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, 2 + rng() * 6, h);
      }

      if (weatheringLevel >= 2) {
        const mudGrad = ctx.createLinearGradient(0, size * 0.72, 0, size);
        mudGrad.addColorStop(0, 'rgba(72, 60, 44, 0)');
        mudGrad.addColorStop(1, 'rgba(58, 48, 36, 0.42)');
        ctx.fillStyle = mudGrad;
        ctx.fillRect(0, size * 0.72, size, size * 0.28);
      }
    }

    // Stenciled callsign & emblem
    if (decalText) {
      ctx.save();
      ctx.fillStyle = 'rgba(232, 240, 244, 0.84)';
      ctx.font = 'bold 64px "Bahnschrift", "DIN Alternate", "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(decalText.toUpperCase().slice(0, 6), 44, 62);
      ctx.font = 'bold 16px monospace';
      ctx.fillStyle = 'rgba(232, 240, 244, 0.56)';
      ctx.fillText('CAUTION // HIGH-PRESSURE HYD', 44, 134);
      ctx.restore();
    }

    if (emblemType === 'bars') {
      // Triple-bar KR-01 style industrial stencil emblem
      ctx.fillStyle = 'rgba(232, 240, 244, 0.78)';
      ctx.fillRect(size - 165, 62, 18, 78);
      ctx.fillRect(size - 135, 62, 18, 92);
      ctx.fillRect(size - 105, 62, 18, 78);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    cache[key] = tex;
    return tex;
  }

  function makeArmorBump() {
    if (cache.armorBump) return cache.armorBump;
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);

    // Panel recesses
    ctx.strokeStyle = '#303030';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, size - 20, size - 20);
    ctx.beginPath();
    ctx.moveTo(10, size * 0.52);
    ctx.lineTo(size - 10, size * 0.52);
    ctx.moveTo(size * 0.48, 10);
    ctx.lineTo(size * 0.48, size * 0.52);
    ctx.stroke();

    // Raised rivets
    ctx.fillStyle = '#dcdcdc';
    for (let p = 20; p < size - 15; p += 24) {
      ctx.beginPath(); ctx.arc(p, 16, 2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(p, size - 16, 2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(16, p, 2, 0, Math.PI * 2); ctx.fill();
    }

    // Subtle micro-grain
    const rng = seededRandom(42);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = rng() > 0.5 ? '#8e8e8e' : '#727272';
      ctx.fillRect(rng() * size, rng() * size, 2, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    cache.armorBump = tex;
    return tex;
  }

  function makeShoulderDecalTexture(baseHex, line1, line2, hasBars = false) {
    const key = `decal_${baseHex}_${line1}_${line2}_${hasBars}`;
    if (cache[key]) return cache[key];
    const w = 256, h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    // Subtle edge grime
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, w - 24, h - 24);

    if (hasBars) {
      ctx.fillStyle = 'rgba(235, 240, 242, 0.88)';
      ctx.fillRect(w * 0.28, 46, 26, 130);
      ctx.beginPath();
      ctx.moveTo(w * 0.28, 176); ctx.lineTo(w * 0.28 + 26, 176); ctx.lineTo(w * 0.28 + 13, 198); ctx.closePath(); ctx.fill();
      ctx.fillRect(w * 0.45, 46, 26, 152);
      ctx.beginPath();
      ctx.moveTo(w * 0.45, 198); ctx.lineTo(w * 0.45 + 26, 198); ctx.lineTo(w * 0.45 + 13, 218); ctx.closePath(); ctx.fill();
      ctx.fillRect(w * 0.62, 46, 26, 130);
      ctx.beginPath();
      ctx.moveTo(w * 0.62, 176); ctx.lineTo(w * 0.62 + 26, 176); ctx.lineTo(w * 0.62 + 13, 198); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(235, 240, 242, 0.9)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 84px "Bahnschrift", "DIN Alternate", "Segoe UI", sans-serif';
      ctx.fillText((line1 || 'KR').toUpperCase().slice(0, 4), w / 2, h * 0.36);
      ctx.font = '800 88px "Bahnschrift", "DIN Alternate", "Segoe UI", sans-serif';
      ctx.fillText((line2 || '01').toUpperCase().slice(0, 4), w / 2, h * 0.70);
    }

    // Light scratches
    const rng = seededRandom(line1.length * 91 + 17);
    for (let i = 0; i < 45; i++) {
      ctx.fillStyle = rng() > 0.5 ? baseHex : 'rgba(18,22,26,0.35)';
      ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 14, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    cache[key] = tex;
    return tex;
  }

  function makeConcreteTexture(repeatX = 1, repeatY = 1) {
    const key = `concrete_${repeatX}_${repeatY}`;
    if (cache[key]) return cache[key];
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const rng = seededRandom(303);

    ctx.fillStyle = '#4e555a';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 3200; i++) {
      const v = 64 + Math.floor(rng() * 38);
      ctx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.22)`;
      ctx.fillRect(rng() * size, rng() * size, 3 + rng() * 8, 3 + rng() * 8);
    }

    // Expansion joints
    ctx.strokeStyle = 'rgba(20, 24, 26, 0.65)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, size - 4, size - 4);
    ctx.beginPath();
    ctx.moveTo(0, size / 2); ctx.lineTo(size, size / 2);
    ctx.moveTo(size / 2, 0); ctx.lineTo(size / 2, size);
    ctx.stroke();

    // Oil stain patches
    for (let i = 0; i < 8; i++) {
      const x = rng() * size, y = rng() * size, r = 18 + rng() * 44;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, 'rgba(22,24,26,0.28)');
      g.addColorStop(1, 'rgba(22,24,26,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    cache[key] = tex;
    return tex;
  }

  function makeTerrainTexture() {
    if (cache.terrain) return cache.terrain;
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const rng = seededRandom(808);

    ctx.fillStyle = '#53604a';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 4200; i++) {
      const pick = rng();
      if (pick < 0.45) ctx.fillStyle = 'rgba(72, 86, 58, 0.30)';
      else if (pick < 0.8) ctx.fillStyle = 'rgba(98, 92, 70, 0.25)';
      else ctx.fillStyle = 'rgba(60, 66, 52, 0.28)';
      ctx.fillRect(rng() * size, rng() * size, 4 + rng() * 14, 4 + rng() * 14);
    }

    // Small pebbles / dry grass streaks
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(130, 128, 98, 0.22)' : 'rgba(42, 48, 36, 0.24)';
      ctx.fillRect(rng() * size, rng() * size, 2, 3);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(28, 28);
    tex.anisotropy = 4;
    cache.terrain = tex;
    return tex;
  }

  function makeTargetTexture() {
    if (cache.target) return cache.target;
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#c8c6bc';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#252a2e';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, size - 10, size - 10);

    const cx = size / 2, cy = size / 2;
    [95, 66, 38, 16].forEach((r, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#2b3238' : '#d65e3d';
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    });
    const tex = new THREE.CanvasTexture(canvas);
    cache.target = tex;
    return tex;
  }

  function makeHazardTexture(repeatX = 1) {
    const key = `hazard_${repeatX}`;
    if (cache[key]) return cache[key];
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#c7922e';
    ctx.fillRect(0, 0, 128, 32);
    ctx.fillStyle = '#1b2024';
    for (let x = -32; x < 160; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 32); ctx.lineTo(x + 14, 32); ctx.lineTo(x + 30, 0); ctx.lineTo(x + 16, 0);
      ctx.closePath(); ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, 1);
    cache[key] = tex;
    return tex;
  }

  function makeHangarPadTexture() {
    if (cache.hangarPad) return cache.hangarPad;
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#333b42';
    ctx.fillRect(0, 0, size, size);

    const rng = seededRandom(55);
    for (let i = 0; i < 2000; i++) {
      const v = 42 + Math.floor(rng() * 30);
      ctx.fillStyle = `rgba(${v},${v+3},${v+6},0.22)`;
      ctx.fillRect(rng() * size, rng() * size, 4, 4);
    }

    // Outer octagonal warning ring
    ctx.strokeStyle = '#c99733';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.42, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(218, 232, 238, 0.42)';
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 12]);
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(218, 232, 238, 0.65)';
    ctx.font = '800 44px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BAY 01', size / 2, size * 0.16);
    ctx.font = 'bold 18px monospace';
    ctx.fillText('CLEARANCE REQUIRED', size / 2, size * 0.87);

    // Crosshairs
    ctx.strokeStyle = 'rgba(218,232,238,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(size * 0.12, size / 2); ctx.lineTo(size * 0.88, size / 2);
    ctx.moveTo(size / 2, size * 0.19); ctx.lineTo(size / 2, size * 0.81);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    cache.hangarPad = tex;
    return tex;
  }

  function makeTerrainBump() {
    if (cache.terrainBump) return cache.terrainBump;
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, size, size);
    const rng = seededRandom(909);
    for (let i = 0; i < 3600; i++) {
      const v = 90 + Math.floor(rng() * 86);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      const s = 1 + rng() * 3;
      ctx.fillRect(rng() * size, rng() * size, s, s);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(32, 32);
    cache.terrainBump = tex;
    return tex;
  }

  return {
    makeArmorTexture,
    makeArmorBump,
    makeShoulderDecalTexture,
    makeConcreteTexture,
    makeTerrainTexture,
    makeTerrainBump,
    makeTargetTexture,
    makeHazardTexture,
    makeHangarPadTexture
  };
})();
