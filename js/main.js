// UI Controller (Build 0.8): CDPR Menu, Custom 1-10 vs 1-10 Roster, Expanded Settings, 6-Zone HUD, Live Switch [1-4].
(() => {
  const C = () => window.IronfallCatalog;
  const E = () => window.IronfallEngine;
  const A = () => window.IronfallAudio;

  const W = () => window.IronfallWorld;
  let activeScreen = 'menu';
  let activeCustTab = 'arms';
  let currentTheme = 'industrial';
  let selectedMapId = 'industrial';

  // Real WebSocket multiplayer client state (no fake rooms or simulated players)
  let mpSocket = null;
  let mpConnected = false;
  let mpSelfId = null;
  let mpRooms = [];
  let mpCurrentRoom = null;
  let mpHostMapId = 'industrial';
  let mpHostMode = 'dm';
  let mpHostPublic = true;
  let mpReady = false;
  let preSpawnTimer = null;
  let preSpawnLeft = 0;
  let fromPreSpawn = false;

  function showScreen(name) {
    activeScreen = name;
    document.querySelectorAll('.screen').forEach(el => el.classList.toggle('active', el.id === `screen-${name}`));
    if (name === 'hud') E().setMode('playing');
    else if (name === 'pause') E().setMode('paused');
    else if (name === 'menu' || name === 'select' || name === 'customize' || name === 'skirmish') {
      E().setMode(name === 'select' ? 'select' : name);
      if (name === 'select') renderMechSelect();
      if (name === 'customize') renderCustomize();
      if (name === 'skirmish') renderSkirmish();
      updateActiveRigPill();
    } else if (name === 'settings') {
      renderSettings();
    } else if (name === 'mp') {
      updateMpStatus();
      if (!mpConnected && !mpSocket) {
        connectMpServer();
      }
    } else if (name === 'mp-host') {
      const hm = document.getElementById('mp-host-msg');
      if (hm) { hm.style.display = 'none'; hm.textContent = ''; }
      renderMpHostMap();
    } else if (name === 'mp-join') {
      renderMpRooms();
      if (mpConnected) mpSend({ type: 'list_rooms' });
    } else if (name === 'mp-lobby') {
      renderMpLobby();
    }
  }

  function updateActiveRigPill() {
    const cfg = E().getConfig();
    const spec = C().MECHS[cfg.mechId];
    const wR = C().WEAPONS.find(w => w.id === cfg.weaponR);
    const wL = C().WEAPONS.find(w => w.id === cfg.weaponL);
    const pill = document.getElementById('active-rig-name');
    const sub = document.getElementById('active-rig-sub');
    if (pill) pill.textContent = `${spec.code} ${spec.name}`;
    if (sub) sub.textContent = `${wR.short} + ${wL.short} // ${cfg.decal}`;
    document.querySelectorAll('[data-quick-mech]').forEach(b => b.classList.toggle('active', b.dataset.quickMech === cfg.mechId));
  }

  function setDescription(title, category, text, metaLines = []) {
    document.getElementById('desc-title').textContent = title;
    document.getElementById('desc-cat').textContent = category;
    document.getElementById('desc-body').textContent = text;
    document.getElementById('desc-meta').innerHTML = metaLines.map(m => `<span>${m}</span>`).join('');
  }

  function renderSettings() {
    const g = E().getGraphics();
    document.querySelectorAll('[data-gfx-preset]').forEach(b => b.classList.toggle('active', b.dataset.gfxPreset === g.preset));
    document.querySelectorAll('[data-gfx-shadows]').forEach(b => b.classList.toggle('active', b.dataset.gfxShadows === g.shadows));
    document.querySelectorAll('[data-gfx-effects]').forEach(b => b.classList.toggle('active', b.dataset.gfxEffects === g.effects));
    document.querySelectorAll('[data-gfx-res]').forEach(b => b.classList.toggle('active', b.dataset.gfxRes === (g.resMode || 'auto')));
    document.querySelectorAll('[data-gfx-theme]').forEach(b => b.classList.toggle('active', b.dataset.gfxTheme === currentTheme));

    const pct = Math.round((g.scale || 1) * 100);
    document.getElementById('gfx-scale-slider').value = pct;
    document.getElementById('gfx-scale-val').textContent = `${pct}%`;

    const partPct = Math.round((g.particleDensity || 1) * 100);
    document.getElementById('gfx-part-slider').value = partPct;
    document.getElementById('gfx-part-val').textContent = `${partPct}%`;

    const fpsBtn = document.getElementById('btn-toggle-fps');
    fpsBtn.textContent = `FPS / DC Meter: ${g.showFps ? 'ON' : 'OFF'}`;
    fpsBtn.classList.toggle('active', !!g.showFps);
    document.getElementById('fps-badge').classList.toggle('hidden', !g.showFps);
  }

  function renderMechSelect() {
    const cfg = E().getConfig();
    const listEl = document.getElementById('mech-list');
    if (!listEl) return;
    listEl.innerHTML = '';
    Object.values(C().MECHS).forEach((spec, idx) => {
      const card = document.createElement('button');
      card.className = `mech-card ${cfg.mechId === spec.id ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="mech-card-top">
          <span class="mech-card-code">[${idx + 1}] ${spec.code}</span>
          <span class="mech-card-class">${spec.classLabel}</span>
        </div>
        <div class="mech-card-name">${spec.name}</div>
        <div class="mech-card-desc">${spec.desc}</div>
      `;
      card.addEventListener('click', () => {
        A().init(); A().playUIClick(); E().switchMechLive(spec.id); renderMechSelect(); updateActiveRigPill();
      });
      listEl.appendChild(card);
    });
    const spec = C().MECHS[cfg.mechId];
    document.getElementById('spec-name').textContent = `${spec.code} ${spec.name}`;
    document.getElementById('spec-role').textContent = spec.role;
    document.getElementById('spec-mass').textContent = `${spec.massTons} TONS`;
    document.getElementById('spec-height').textContent = `${spec.height.toFixed(1)} M`;
    document.getElementById('spec-drive').textContent = 'BIPEDAL STRIDE';
    document.getElementById('spec-speed').textContent = `${Math.round(spec.runSpeed * 3.6)} KM/H`;
    [['stat-armor', spec.stats.armor], ['stat-mobility', spec.stats.mobility], ['stat-firepower', spec.stats.firepower], ['stat-stability', spec.stats.stability]]
      .forEach(([id, val]) => {
        document.getElementById(id).style.width = `${val}%`;
        document.getElementById(`${id}-val`).textContent = val;
      });
  }

  function renderRosterColumn(containerId, team, count, roster) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = '';
    const optsHtml = '<option value="random">RANDOM MECH + GEAR</option>' + Object.values(C().MECHS).map(m => `<option value="${m.id}">${m.code} ${m.name}</option>`).join('');
    for (let i = 0; i < count; i++) {
      const row = document.createElement('div');
      row.className = 'roster-row';
      const isPlayer = team === E().getSkirmishConfig().team && i === 0;
      const slot = roster[i];
      const lbl = document.createElement('span');
      lbl.textContent = isPlayer ? 'YOU (CMD)' : slot.name;
      if (isPlayer) lbl.style.color = '#d4a856';
      row.appendChild(lbl);

      if (isPlayer) {
        const tag = document.createElement('span');
        tag.textContent = C().MECHS[E().getConfig().mechId].code;
        tag.style.color = '#d4a856';
        row.appendChild(tag);
      } else {
        const sel = document.createElement('select');
        sel.className = 'roster-select';
        sel.innerHTML = optsHtml;
        sel.value = slot.mechId;
        sel.addEventListener('change', () => { E().updateRosterSlot(team, i, sel.value); A().playUIClick(); });
        row.appendChild(sel);
      }
      el.appendChild(row);
    }
  }

  function renderMapGrid(containerId, activeId, onPick) {
    const el = document.getElementById(containerId);
    if (!el || !W() || !W().MAP_LIST) return;
    el.innerHTML = '';
    W().MAP_LIST.forEach(m => {
      const b = document.createElement('button');
      b.className = `opt-btn ${m.id === activeId ? 'active' : ''}`;
      b.innerHTML = `${m.name.split(' ')[0]}<small>${m.tag}</small>`;
      b.title = m.name;
      b.addEventListener('click', () => { A().playUIClick(); onPick(m.id); });
      el.appendChild(b);
    });
  }

  function renderMpHostMap() {
    renderMapGrid('mp-host-map-grid', mpHostMapId, id => {
      mpHostMapId = id;
      renderMpHostMap();
    });
  }

  function updatePreSpawnUI() {
    const title = document.getElementById('prespawn-title');
    const btn = document.getElementById('btn-prespawn-spawn');
    if (preSpawnLeft > 0) {
      if (title) title.textContent = `STANDBY — ${preSpawnLeft}S`;
      if (btn) { btn.disabled = true; btn.textContent = `SPAWN (${preSpawnLeft})`; }
    } else {
      if (title) title.textContent = 'READY TO DEPLOY';
      if (btn) { btn.disabled = false; btn.textContent = 'SPAWN'; }
    }
  }
  function startPreSpawn(seconds = 10) {
    clearInterval(preSpawnTimer);
    preSpawnLeft = seconds;
    showScreen('prespawn');
    updatePreSpawnUI();
    preSpawnTimer = setInterval(() => {
      preSpawnLeft = Math.max(0, preSpawnLeft - 1);
      updatePreSpawnUI();
      if (preSpawnLeft <= 0) { clearInterval(preSpawnTimer); preSpawnTimer = null; }
    }, 1000);
  }

  function showToastMsg(msg) {
    const t = document.getElementById('hud-toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('visible');
    clearTimeout(window.__mpToastTimer);
    window.__mpToastTimer = setTimeout(() => t.classList.remove('visible'), 2800);
  }

  function updateMpStatus(customText) {
    const box = document.getElementById('mp-conn-status');
    const txt = document.getElementById('mp-conn-text');
    const btn = document.getElementById('btn-mp-connect');
    if (!box || !txt) return;
    box.classList.toggle('connected', mpConnected);
    txt.textContent = customText || (mpConnected ? 'CONNECTED TO RELAY' : 'DISCONNECTED');
    if (btn) btn.textContent = mpConnected ? 'Disconnect' : 'Connect';
  }

  function mpSend(obj) {
    if (mpSocket && mpSocket.readyState === 1) {
      mpSocket.send(JSON.stringify(obj));
      return true;
    }
    return false;
  }

  function connectMpServer() {
    if (mpSocket && (mpSocket.readyState === 0 || mpSocket.readyState === 1)) {
      mpSocket.close();
      return;
    }
    const url = (document.getElementById('mp-server-url')?.value || '').trim();
    if (!url || (!url.startsWith('ws://') && !url.startsWith('wss://'))) {
      updateMpStatus('ENTER VALID WS:// OR WSS:// URL');
      return;
    }
    updateMpStatus('CONNECTING TO RENDER (UP TO 60S)...');
    try {
      const ws = new WebSocket(url);
      mpSocket = ws;
      ws.addEventListener('open', () => {
        mpConnected = true;
        updateMpStatus('CONNECTED TO RELAY');
        showToastMsg('CONNECTED TO MULTIPLAYER RELAY');
      });
      ws.addEventListener('message', ev => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch { return; }
        if (msg.type === 'welcome') {
          mpSelfId = msg.id;
          mpRooms = msg.rooms || [];
          renderMpRooms();
        } else if (msg.type === 'rooms_list') {
          mpRooms = msg.rooms || [];
          renderMpRooms();
        } else if (msg.type === 'room_joined' || msg.type === 'room_update') {
          mpCurrentRoom = msg.room;
          if (msg.yourId) mpSelfId = msg.yourId;
          const me = mpCurrentRoom.players.find(pl => pl.id === mpSelfId);
          mpReady = me ? Boolean(me.ready) : false;
          // Never reopen the lobby overlay on top of an active match!
          if (msg.type === 'room_joined' || (activeScreen !== 'hud' && activeScreen !== 'result' && mpCurrentRoom.status !== 'in_match')) {
            if (activeScreen !== 'mp-lobby') showScreen('mp-lobby');
            else renderMpLobby();
          }
        } else if (msg.type === 'left_room') {
          mpCurrentRoom = null;
          mpRooms = msg.rooms || [];
          showScreen('mp-join');
        } else if (msg.type === 'match_start') {
          mpCurrentRoom = msg.room;
          selectedMapId = msg.room.mapId || 'industrial';
          const me = msg.room.players.find(pl => pl.id === mpSelfId) || { team: 'blue' };
          E().setMultiplayerCallbacks({
            isHost: () => mpCurrentRoom?.hostId === mpSelfId,
            onOver: () => mpSend({ type: 'match_over' }),
            onScore: (sc) => mpSend({ type: 'score', ...sc }),
            onState: (s) => mpSend({ type: 'state', ...s }),
            onFire: (f) => mpSend({ type: 'fire', ...f }),
            onHit: (h) => mpSend({ type: 'hit', ...h }),
            onDestruct: (d) => mpSend({ type: 'destruct', ...d })
          });
          E().deploy({
            mode: 'multiplayer', mapId: selectedMapId,
            gameType: msg.room.mode || 'dm',
            scoreLimit: msg.room.scoreLimit,
            localTeam: me.team, players: msg.room.players, myId: mpSelfId,
            waitForSpawn: true
          });
          startPreSpawn(msg.preSpawnSec || 10);
        } else if (msg.type === 'state') {
          E().applyRemoteState(msg);
        } else if (msg.type === 'fire') {
          E().spawnRemoteProjectile(msg);
        } else if (msg.type === 'player_joined') {
          E().addPlayer(msg.player);
          if (mpCurrentRoom?.hostId === mpSelfId) mpSend({ type: 'score', ...E().getScore() });
        } else if (msg.type === 'score') {
          E().applyScore(msg);
        } else if (msg.type === 'hit') {
          E().applyRemoteHit(msg);
        } else if (msg.type === 'destruct') {
          E().applyRemoteDestruct(msg);
        } else if (msg.type === 'peer_left') {
          E().handleRemoteDisconnect(msg.peerId);
        } else if (msg.type === 'error') {
          showToastMsg(msg.message || 'SERVER ERROR');
        }
      });
      ws.addEventListener('close', () => {
        mpConnected = false;
        mpSocket = null;
        mpCurrentRoom = null;
        updateMpStatus('DISCONNECTED');
      });
      ws.addEventListener('error', () => {
        updateMpStatus('SERVER UNREACHABLE');
        showToastMsg('COULD NOT REACH RELAY SERVER');
      });
    } catch {
      updateMpStatus('CONNECTION FAILED');
    }
  }

  function renderMpRooms() {
    const el = document.getElementById('mp-rooms-list');
    if (!el) return;
    if (!mpConnected) {
      el.innerHTML = '<div class="mono" style="font-size:10px;color:#78848e;padding:12px;text-align:center">Disconnected — connect to your Node.js relay server first.</div>';
      return;
    }
    if (!mpRooms.length) {
      el.innerHTML = '<div class="mono" style="font-size:10px;color:#78848e;padding:12px;text-align:center">No public rooms open yet. Host one to start.</div>';
      return;
    }
    el.innerHTML = '';
    mpRooms.forEach(r => {
      const row = document.createElement('div');
      row.className = 'mp-room-row';
      const mapObj = W().MAP_LIST.find(m => m.id === r.mapId);
      row.innerHTML = `<div><div style="color:#edf1f5">${r.name}</div><div style="color:#78848e;font-size:9px">${mapObj ? mapObj.name : r.mapId} · ${r.players}/${r.maxPlayers}${r.hasPassword ? ' · LOCKED' : ''}</div></div>`;
      const btn = document.createElement('button');
      btn.className = 'tac-btn small primary';
      btn.textContent = 'Join';
      btn.addEventListener('click', () => {
        A().playUIClick();
        const pass = r.hasPassword ? (document.getElementById('mp-join-pass')?.value || '') : '';
        mpSend({
          type: 'join_room', team: document.getElementById('mp-join-team')?.value,
          code: r.code,
          password: pass,
          callsign: document.getElementById('mp-callsign')?.value || 'PILOT',
          mechId: E().getConfig().mechId
        });
      });
      row.appendChild(btn);
      el.appendChild(row);
    });
  }

  function renderMpLobby() {
    if (!mpCurrentRoom) return;
    const mapObj = W().MAP_LIST.find(m => m.id === mpCurrentRoom.mapId);
    document.getElementById('mp-lobby-name').textContent = mpCurrentRoom.name;
    document.getElementById('mp-lobby-map').textContent = `MAP: ${(mapObj ? mapObj.name : mpCurrentRoom.mapId).toUpperCase()}`;
    document.getElementById('mp-lobby-code').textContent = mpCurrentRoom.code;
    const list = document.getElementById('mp-lobby-players');
    list.innerHTML = '';
    mpCurrentRoom.players.forEach(pl => {
      const row = document.createElement('div');
      row.className = 'mp-room-row';
      const spec = C().MECHS[pl.mechId] || C().MECHS.kr01;
      const teamCol = pl.team === 'blue' ? '#4ea3d9' : '#d95248';
      row.innerHTML = `<div><span style="color:${teamCol};margin-right:8px">${pl.team.toUpperCase()}</span><strong style="color:#edf1f5">${pl.callsign}</strong><div style="color:#78848e;font-size:9px">${spec.code} ${spec.name}</div></div><span style="color:${pl.ready ? '#64bd82' : '#d4a856'}">${pl.ready ? 'READY' : 'WAITING'}</span>`;
      list.appendChild(row);
    });
    const isHost = mpCurrentRoom.hostId === mpSelfId;
    const modeBtn = document.getElementById('btn-mp-mode');
    if (modeBtn) { const lbl = mpCurrentRoom.mode === 'hp' ? 'Hardline' : mpCurrentRoom.mode === 'cap' ? 'Capture A·B·C' : 'Deathmatch'; modeBtn.textContent = `Mode: ${lbl} (${mpCurrentRoom.scoreLimit || 20})`; modeBtn.disabled = !isHost; }
    document.getElementById('btn-mp-ready').textContent = mpReady ? 'Unready' : 'Ready';
    document.getElementById('btn-mp-start').style.display = isHost ? 'inline-flex' : 'none';
  }

  function renderSkirmish() {
    renderMapGrid('sk-map-grid', selectedMapId, id => {
      selectedMapId = id;
      E().loadMap(selectedMapId);
      renderSkirmish();
    });
    const sc = E().getSkirmishConfig();
    document.getElementById('sk-ally-slider').value = sc.allyCount;
    document.getElementById('sk-ally-val').textContent = sc.allyCount;
    document.getElementById('sk-enemy-slider').value = sc.enemyCount;
    document.getElementById('sk-enemy-val').textContent = sc.enemyCount;
    document.querySelectorAll('[data-sk-mode]').forEach(b => b.classList.toggle('active', b.dataset.skMode === sc.mode));
    const ls = document.getElementById('sk-limit-slider');
    const li = document.getElementById('sk-limit-input');
    const lv = document.getElementById('sk-limit-val');
    if (ls) ls.value = Math.min(200, sc.scoreLimit);
    if (li) li.value = sc.scoreLimit;
    if (lv) lv.textContent = sc.scoreLimit === 0 ? 'UNLIMITED' : sc.scoreLimit;
    document.querySelectorAll('[data-sk-team]').forEach(b => b.classList.toggle('active', b.dataset.skTeam === sc.team));
    document.querySelectorAll('[data-sk-diff]').forEach(b => b.classList.toggle('active', b.dataset.skDiff === sc.difficulty));

    const desc = {
      recruit: 'Standard reaction speed, fires all equipped weapons at moderate cadence. Identical weapon damage and armor.',
      veteran: 'Strafes cleanly, uses full arm & shoulder weapon loadout at optimal range. Identical weapon damage and armor.',
      ace: 'Tactical AI brain: uses all 4 weapons intelligently, dodges laterally, flanks per chassis personality, and retreats below 36% integrity.'
    };
    document.getElementById('sk-diff-desc').textContent = desc[sc.difficulty] || '';

    renderRosterColumn('sk-ally-roster', sc.team, sc.allyCount, sc.team === 'blue' ? sc.allyRoster : sc.enemyRoster);
    const eTeam = sc.team === 'blue' ? 'red' : 'blue';
    renderRosterColumn('sk-enemy-roster', eTeam, sc.enemyCount, eTeam === 'blue' ? sc.allyRoster : sc.enemyRoster);
  }

  function renderCustomize() {
    const cfg = E().getConfig();
    document.querySelectorAll('[data-cust-tab]').forEach(b => b.classList.toggle('active', b.dataset.custTab === activeCustTab));
    const host = document.getElementById('cust-tab-body');
    if (!host) return;
    host.innerHTML = '';

    if (activeCustTab === 'arms') {
      ['R', 'L'].forEach(side => {
        const lbl = document.createElement('div'); lbl.className = 'cust-group-label';
        lbl.textContent = side === 'R' ? 'RIGHT HAND PRIMARY [LMB]' : 'LEFT HAND PRIMARY [RMB]'; host.appendChild(lbl);
        const grid = document.createElement('div'); grid.className = 'option-grid cols-2';
        C().WEAPONS.forEach(w => {
          const b = document.createElement('button');
          b.className = `opt-btn ${(side === 'R' ? cfg.weaponR : cfg.weaponL) === w.id ? 'active' : ''}`;
          b.innerHTML = `${w.short}<small>${w.category} // ${w.damage} DMG</small>`;
          b.addEventListener('click', () => {
            A().playUIClick(); E().rebuildPlayerMech(side === 'R' ? { weaponR: w.id } : { weaponL: w.id });
            setDescription(w.name, `${w.category} // ${side === 'R' ? 'R-ARM' : 'L-ARM'}`, w.desc, [`DMG ${w.damage}`, `MAG ${w.mag}/∞`, `RLD ${w.reloadTime}s`, `HEAT ${w.heatPerShot}`]);
            renderCustomize(); updateActiveRigPill();
          });
          grid.appendChild(b);
        });
        host.appendChild(grid);
      });
    } else if (activeCustTab === 'shoulders') {
      ['R', 'L'].forEach(side => {
        const lbl = document.createElement('div'); lbl.className = 'cust-group-label';
        lbl.textContent = side === 'R' ? 'RIGHT SHOULDER [F]' : 'LEFT SHOULDER [Q]'; host.appendChild(lbl);
        const grid = document.createElement('div'); grid.className = 'option-grid cols-2';
        C().PODS.forEach(p => {
          const b = document.createElement('button');
          b.className = `opt-btn ${(side === 'R' ? cfg.podR : cfg.podL) === p.id ? 'active' : ''}`;
          b.innerHTML = `${p.short}<small>${p.category} // x${p.salvo}</small>`;
          b.addEventListener('click', () => {
            A().playUIClick(); E().rebuildPlayerMech(side === 'R' ? { podR: p.id } : { podL: p.id });
            setDescription(p.name, `${p.category} // ${side === 'R' ? 'R-SHLDR' : 'L-SHLDR'}`, p.desc, [`DMG ${p.damage}`, `SALVO ${p.salvo}`, `POD ${p.mag}/∞`, `CYCLE ${p.reloadTime}s`]);
            renderCustomize();
          });
          grid.appendChild(b);
        });
        host.appendChild(grid);
      });
    } else if (activeCustTab === 'core') {
      const grid = document.createElement('div'); grid.className = 'option-grid';
      C().CORES.forEach(core => {
        const b = document.createElement('button'); b.className = `opt-btn ${cfg.core === core.id ? 'active' : ''}`;
        b.innerHTML = `${core.name}<small>${core.category} // ARM x${core.hpMult} · SPD x${core.speedMult} · COOL x${core.coolMult}</small>`;
        b.addEventListener('click', () => {
          A().playUIClick(); E().rebuildPlayerMech({ core: core.id });
          setDescription(core.name, `CORE // ${core.category}`, core.desc, [`ARMOR x${core.hpMult}`, `SPEED x${core.speedMult}`, `COOL x${core.coolMult}`, `DMG x${core.damageMult}`]);
          renderCustomize();
        });
        grid.appendChild(b);
      });
      host.appendChild(grid);
    } else if (activeCustTab === 'equip') {
      const lbl = document.createElement('div'); lbl.className = 'cust-group-label'; lbl.textContent = `MODULES (${cfg.equipment.length}/3 EQUIPPED)`; host.appendChild(lbl);
      const grid = document.createElement('div'); grid.className = 'option-grid cols-2';
      C().EQUIPMENT.forEach(eq => {
        const isOn = cfg.equipment.includes(eq.id);
        const b = document.createElement('button'); b.className = `opt-btn ${isOn ? 'active' : ''}`;
        b.innerHTML = `${eq.name}<small>${eq.cat}${isOn ? ' // ON' : ''}</small>`;
        b.addEventListener('click', () => {
          A().playUIClick();
          let list = [...cfg.equipment];
          if (list.includes(eq.id)) list = list.filter(x => x !== eq.id);
          else { if (list.length >= 3) list.shift(); list.push(eq.id); }
          E().rebuildPlayerMech({ equipment: list });
          setDescription(eq.name, `MODULE // ${eq.cat}`, eq.desc, [list.includes(eq.id) ? 'STATUS: ACTIVE' : 'STATUS: STANDBY']);
          renderCustomize();
        });
        grid.appendChild(b);
      });
      host.appendChild(grid);
    } else {
      const pGrid = document.createElement('div'); pGrid.className = 'swatch-grid';
      C().PAINTS.forEach(p => {
        const b = document.createElement('button'); b.className = `swatch-btn ${cfg.paint === p.hex ? 'active' : ''}`;
        b.innerHTML = `<span class="swatch-dot" style="background:${p.hex}"></span><span>${p.name}</span>`;
        b.addEventListener('click', () => { A().playUIClick(); E().rebuildPlayerMech({ paint: p.hex }); renderCustomize(); });
        pGrid.appendChild(b);
      });
      host.appendChild(pGrid);
      const oLbl = document.createElement('div'); oLbl.className = 'cust-group-label'; oLbl.style.marginTop = '10px'; oLbl.textContent = 'OPTICS'; host.appendChild(oLbl);
      const oGrid = document.createElement('div'); oGrid.className = 'swatch-grid';
      C().OPTICS.forEach(o => {
        const b = document.createElement('button'); b.className = `swatch-btn ${cfg.optic === o.hex ? 'active' : ''}`;
        b.innerHTML = `<span class="swatch-dot" style="background:${o.hex}"></span><span>${o.name}</span>`;
        b.addEventListener('click', () => { A().playUIClick(); E().rebuildPlayerMech({ optic: o.hex }); renderCustomize(); });
        oGrid.appendChild(b);
      });
      host.appendChild(oGrid);
      const dLbl = document.createElement('div'); dLbl.className = 'cust-group-label'; dLbl.style.marginTop = '10px'; dLbl.textContent = 'STENCIL CALLSIGN'; host.appendChild(dLbl);
      const inp = document.createElement('input'); inp.className = 'decal-input'; inp.maxLength = 6; inp.value = cfg.decal || 'KR01';
      inp.addEventListener('input', () => {
        const clean = inp.value.replace(/[^a-zA-Z0-9-]/g, '').toUpperCase().slice(0, 6);
        inp.value = clean;
        if (clean.length > 0) { E().rebuildPlayerMech({ decal: clean }); updateActiveRigPill(); }
      });
      host.appendChild(inp);
    }
  }

  function limbColor(hp) {
    if (hp <= 0) return '#3b1818';
    if (hp < 35) return '#d95248';
    if (hp < 70) return '#e2a246';
    return '#64bd82';
  }

  function updateHud(state) {
    document.getElementById('hud-mech-name').textContent = `${state.spec.code} ${state.spec.name}`;
    const modeTag = document.getElementById('hud-mode-tag');
    modeTag.textContent = state.isRunning ? 'SPRINT' : 'WALK';
    modeTag.classList.toggle('roll', state.isRunning);

    const heatFill = document.getElementById('hud-heat-fill');
    heatFill.style.width = `${Math.round(state.heat)}%`;
    heatFill.style.background = state.overheated ? '#d95248' : 'linear-gradient(90deg, #5cb8cc, #d4a856)';
    document.getElementById('hud-heat-val').textContent = state.overheated ? 'OVERHEAT' : `${Math.round(state.heat)}%`;
    document.getElementById('hud-speed-val').textContent = state.speedKmh;
    document.getElementById('hud-zone').innerHTML = `<span>■</span>${state.zone}`;

    const corePct = Math.round(state.limbs.torso);
    const legsPct = Math.round((state.limbs.lLeg + state.limbs.rLeg) / 2);
    const totalPct = Math.round((state.limbs.head + state.limbs.torso + state.limbs.lArm + state.limbs.rArm + state.limbs.lLeg + state.limbs.rLeg) / 6);
    document.getElementById('hud-ally-status').textContent = `CHASSIS INTEGRITY: ${totalPct}%`;
    document.getElementById('hud-core-pct').textContent = `${corePct}%`;
    document.getElementById('hud-legs-pct').textContent = `${legsPct}%`;

    const tb = document.getElementById('team-score-bar');
    tb.style.display = (state.matchMode === 'skirmish' || state.matchMode === 'multiplayer') ? 'flex' : 'none';
    document.getElementById('score-blue').textContent = state.blueAlive;
    document.getElementById('score-red').textContent = state.redAlive;

    ['head', 'torso', 'lArm', 'rArm', 'lLeg', 'rLeg'].forEach(p => {
      document.getElementById(`doll-${p}`)?.setAttribute('fill', limbColor(state.limbs[p]));
    });

    const fmt = (obj, elVal, elBar, elLbl, baseColor) => {
      elLbl.textContent = obj.name;
      if (obj.rld > 0) {
        elVal.innerHTML = 'RLD'; elBar.style.width = `${Math.round((1 - obj.rld) * 100)}%`; elBar.style.background = '#e2a246';
      } else {
        elVal.innerHTML = `${obj.ammo}<span>/∞</span>`; elBar.style.width = `${Math.round((obj.ammo / obj.max) * 100)}%`; elBar.style.background = baseColor;
      }
    };
    fmt(state.wR, document.getElementById('hud-wr-val'), document.getElementById('hud-wr-bar'), document.getElementById('hud-wr-name'), '#5cb8cc');
    fmt(state.wL, document.getElementById('hud-wl-val'), document.getElementById('hud-wl-bar'), document.getElementById('hud-wl-name'), '#5cb8cc');
    fmt(state.pR, document.getElementById('hud-pr-val'), document.getElementById('hud-pr-bar'), document.getElementById('hud-pr-name'), '#d4a856');
    fmt(state.pL, document.getElementById('hud-pl-val'), document.getElementById('hud-pl-bar'), document.getElementById('hud-pl-name'), '#d4a856');

    document.getElementById('thermal-tint').classList.toggle('visible', !!state.thermal);
    const strip = document.getElementById('compass-strip');
    if (strip) strip.style.transform = `translateX(${-((state.heading + 360) * 2.6) + strip.parentElement.clientWidth / 2}px)`;
  }

  function onMatchEnd(result) {
    document.getElementById('result-title').textContent = result;
    document.getElementById('result-title').style.color = result === 'VICTORY' ? '#64bd82' : '#d95248';
    showScreen('result');
  }

  function buildCompassStrip() {
    const strip = document.getElementById('compass-strip');
    if (!strip) return;
    const labels = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    let html = '';
    for (let rep = 0; rep < 3; rep++) {
      for (let d = 0; d < 360; d += 15) {
        html += `<span style="display:inline-block;width:${15 * 2.6}px;text-align:center;color:${labels[d] ? '#d4a856' : '#66737e'}">${labels[d] || (d % 30 === 0 ? d : '·')}</span>`;
      }
    }
    strip.innerHTML = html;
  }

  function wireEvents() {
    document.getElementById('btn-skirmish').addEventListener('click', () => { A().init(); A().playUIClick(); showScreen('skirmish'); });
    document.getElementById('btn-battle-config').addEventListener('click', () => { A().init(); A().playUIClick(); showScreen('skirmish'); });
    document.getElementById('btn-choose-mech').addEventListener('click', () => { A().init(); A().playUIClick(); showScreen('select'); });
    document.getElementById('btn-customize').addEventListener('click', () => { A().init(); A().playUIClick(); showScreen('customize'); });
    document.getElementById('btn-multiplayer').addEventListener('click', () => { A().init(); A().playUIClick(); showScreen('mp'); });
    document.getElementById('btn-settings').addEventListener('click', () => { A().init(); A().playUIClick(); showScreen('settings'); });
    document.getElementById('btn-mp-connect').addEventListener('click', () => { A().playUIClick(); connectMpServer(); });
    document.getElementById('btn-mp-host').addEventListener('click', () => { A().playUIClick(); showScreen('mp-host'); });
    document.getElementById('btn-mp-join').addEventListener('click', () => { A().playUIClick(); showScreen('mp-join'); });
    document.getElementById('btn-mp-host-back').addEventListener('click', () => { A().playUIClick(); showScreen('mp'); });
    document.getElementById('btn-mp-join-back').addEventListener('click', () => { A().playUIClick(); showScreen('mp'); });
    document.querySelectorAll('[data-mp-vis]').forEach(b => b.addEventListener('click', () => {
      A().playUIClick();
      mpHostPublic = b.dataset.mpVis === 'public';
      document.querySelectorAll('[data-mp-vis]').forEach(x => x.classList.toggle('active', x === b));
    }));
    document.getElementById('btn-mp-host-solo').addEventListener('click', () => {
      A().playUIClick();
      selectedMapId = mpHostMapId;
      showToastMsg('OFFLINE SOLO MAP PREVIEW');
      showScreen('hud');
      E().deploy({ mode: 'demo', mapId: selectedMapId });
    });
    document.getElementById('btn-mp-create-room').addEventListener('click', () => {
      A().playUIClick();
      const msgEl = document.getElementById('mp-host-msg');
      if (!mpConnected) {
        const txt = 'No relay server connected. Start server/multiplayer_server.js (npm start) and click Connect on the previous screen, or click Launch Offline Solo to play this map right now.';
        if (msgEl) { msgEl.textContent = txt; msgEl.style.display = 'block'; }
        showToastMsg('RELAY SERVER NOT CONNECTED');
        return;
      }
      if (msgEl) msgEl.style.display = 'none';
      mpSend({
        type: 'create_room',
        name: document.getElementById('mp-host-name')?.value || 'IRONFALL DUEL',
        mapId: mpHostMapId,
        mode: mpHostMode,
        scoreLimit: parseInt(document.getElementById('mp-host-limit')?.value || '20', 10),
        password: document.getElementById('mp-host-pass')?.value || '',
        isPublic: mpHostPublic,
        callsign: document.getElementById('mp-callsign')?.value || 'HOST',
        mechId: E().getConfig().mechId
      });
    });
    document.getElementById('btn-mp-refresh').addEventListener('click', () => {
      A().playUIClick();
      if (mpConnected) mpSend({ type: 'list_rooms' });
      else showToastMsg('NOT CONNECTED TO RELAY');
    });
    document.getElementById('btn-mp-join-code').addEventListener('click', () => {
      A().playUIClick();
      if (!mpConnected) { showToastMsg('CONNECT TO RELAY SERVER FIRST'); showScreen('mp'); return; }
      const code = (document.getElementById('mp-join-code')?.value || '').trim().toUpperCase();
      if (code.length < 4) { showToastMsg('ENTER VALID ROOM CODE'); return; }
      mpSend({
        type: 'join_room', team: document.getElementById('mp-join-team')?.value,
        code,
        password: document.getElementById('mp-join-pass')?.value || '',
        callsign: document.getElementById('mp-callsign')?.value || 'PILOT',
        mechId: E().getConfig().mechId
      });
    });
    const sw = document.createElement('button');
    sw.className = 'tac-btn small'; sw.textContent = 'Switch Team';
    sw.addEventListener('click', () => {
      const me = mpCurrentRoom?.players.find(p => p.id === mpSelfId);
      if (me) mpSend({ type: 'set_team', team: me.team === 'blue' ? 'red' : 'blue' });
    });
    document.getElementById('btn-mp-ready').before(sw);
    const md = document.createElement('button');
    md.id = 'btn-mp-mode'; md.className = 'tac-btn small'; md.textContent = 'Mode: Deathmatch';
    md.addEventListener('click', () => { const order = ['dm', 'hp', 'cap']; const nxt = order[(order.indexOf(mpCurrentRoom?.mode || 'dm') + 1) % order.length]; mpSend({ type: 'set_mode', mode: nxt }); });
    sw.before(md);
    document.getElementById('btn-mp-ready').addEventListener('click', () => {
      A().playUIClick();
      mpReady = !mpReady;
      mpSend({ type: 'set_ready', ready: mpReady, mechId: E().getConfig().mechId });
    });
    document.getElementById('btn-mp-start').addEventListener('click', () => {
      A().playUIClick();
      mpSend({ type: 'start_match' });
    });
    document.getElementById('btn-mp-leave').addEventListener('click', () => {
      A().playUIClick();
      mpSend({ type: 'leave_room' });
      mpCurrentRoom = null;
      showScreen('mp');
    });
    document.getElementById('btn-exit').addEventListener('click', () => { A().init(); A().playUIClick(); showScreen('exit'); });
    document.getElementById('btn-play').addEventListener('click', () => { A().init(); A().playUIClick(); showScreen('hud'); E().deploy({ mode: 'demo', mapId: selectedMapId }); });
    document.getElementById('btn-launch-skirmish').addEventListener('click', () => { A().init(); A().playUIClick(); showScreen('hud'); E().deploy({ mode: 'skirmish', mapId: selectedMapId }); });

    // Custom 1–10 sliders & presets
    document.getElementById('sk-ally-slider').addEventListener('input', e => {
      E().setSkirmishConfig({ allyCount: parseInt(e.target.value, 10) }); renderSkirmish();
    });
    document.getElementById('sk-enemy-slider').addEventListener('input', e => {
      E().setSkirmishConfig({ enemyCount: parseInt(e.target.value, 10) }); renderSkirmish();
    });
    document.querySelectorAll('[data-sk-preset]').forEach(b => b.addEventListener('click', () => {
      const [a, en] = b.dataset.skPreset.split(',').map(n => parseInt(n, 10));
      A().playUIClick(); E().setSkirmishConfig({ allyCount: a, enemyCount: en }); renderSkirmish();
    }));
    document.querySelectorAll('[data-sk-team]').forEach(b => b.addEventListener('click', () => { A().playUIClick(); E().setSkirmishConfig({ team: b.dataset.skTeam }); renderSkirmish(); }));
    document.querySelectorAll('[data-sk-diff]').forEach(b => b.addEventListener('click', () => { A().playUIClick(); E().setSkirmishConfig({ difficulty: b.dataset.skDiff }); renderSkirmish(); }));

    document.querySelectorAll('[data-back-menu]').forEach(b => b.addEventListener('click', () => { A().playUIClick(); if (fromPreSpawn) { fromPreSpawn = false; showScreen('prespawn'); updatePreSpawnUI(); return; } showScreen(window.__toMp ? 'mp' : 'menu'); window.__toMp = false; }));
    const tp = document.createElement('select');
    tp.id = 'mp-join-team'; tp.style.cssText = 'padding:8px;margin:6px;background:#102030;color:#fff';
    tp.innerHTML = '<option value="">Team: Auto</option><option value="blue">Join Blue</option><option value="red">Join Red</option>';
    document.getElementById('btn-mp-join-code').before(tp);
    const cm = document.createElement('button');
    cm.className = 'tac-btn'; cm.textContent = 'Customize Mech'; cm.style.justifyContent = 'center';
    cm.addEventListener('click', () => { window.__toMp = true; A().playUIClick(); showScreen('customize'); });
    document.getElementById('btn-mp-host').before(cm);
    document.querySelectorAll('[data-deploy]').forEach(b => b.addEventListener('click', () => { A().init(); A().playUIClick(); showScreen('hud'); E().deploy({ mode: 'demo', mapId: selectedMapId }); }));
    document.getElementById('btn-select-to-cust').addEventListener('click', () => { A().playUIClick(); showScreen('customize'); });
    document.querySelectorAll('[data-sk-mode]').forEach(b => b.addEventListener('click', () => {
      A().playUIClick();
      const defLim = b.dataset.skMode === 'cap' ? 100 : b.dataset.skMode === 'hp' ? 30 : 20;
      E().setSkirmishConfig({ mode: b.dataset.skMode, scoreLimit: defLim });
      renderSkirmish();
    }));
    document.getElementById('sk-limit-slider')?.addEventListener('input', e => {
      E().setSkirmishConfig({ scoreLimit: parseInt(e.target.value, 10) || 0 });
      renderSkirmish();
    });
    document.getElementById('sk-limit-input')?.addEventListener('input', e => {
      const v = Math.max(0, Math.min(999, parseInt(e.target.value, 10) || 0));
      E().setSkirmishConfig({ scoreLimit: v });
      const lv = document.getElementById('sk-limit-val'); if (lv) lv.textContent = v === 0 ? 'UNLIMITED' : v;
    });
    document.getElementById('btn-rand-allies')?.addEventListener('click', () => { A().playUIClick(); E().randomizeRoster(E().getSkirmishConfig().team); renderSkirmish(); showToastMsg('ALLIES RANDOMIZED'); });
    document.getElementById('btn-rand-enemies')?.addEventListener('click', () => { A().playUIClick(); const et = E().getSkirmishConfig().team === 'blue' ? 'red' : 'blue'; E().randomizeRoster(et); renderSkirmish(); showToastMsg('ENEMIES RANDOMIZED'); });
    document.querySelectorAll('[data-mp-mode]').forEach(b => b.addEventListener('click', () => {
      A().playUIClick(); mpHostMode = b.dataset.mpMode;
      document.querySelectorAll('[data-mp-mode]').forEach(x => x.classList.toggle('active', x === b));
      const li = document.getElementById('mp-host-limit');
      if (li) li.value = mpHostMode === 'cap' ? 100 : mpHostMode === 'hp' ? 30 : 20;
    }));
    document.querySelectorAll('[data-gfx-res]').forEach(b => b.addEventListener('click', () => {
      A().playUIClick(); E().applyGraphics({ resMode: b.dataset.gfxRes }); renderSettings();
    }));
    document.getElementById('btn-prespawn-build')?.addEventListener('click', () => {
      A().playUIClick(); fromPreSpawn = true; showScreen('customize');
    });
    document.getElementById('btn-prespawn-spawn')?.addEventListener('click', () => {
      if (preSpawnLeft > 0) return;
      A().playUIClick(); fromPreSpawn = false;
      E().completeMpSpawn();
      showScreen('hud');
    });

    // Settings
    document.querySelectorAll('[data-gfx-preset]').forEach(b => b.addEventListener('click', () => { A().playUIClick(); E().applyGraphics({ preset: b.dataset.gfxPreset }); renderSettings(); }));
    document.querySelectorAll('[data-gfx-shadows]').forEach(b => b.addEventListener('click', () => { A().playUIClick(); E().applyGraphics({ shadows: b.dataset.gfxShadows }); renderSettings(); }));
    document.querySelectorAll('[data-gfx-effects]').forEach(b => b.addEventListener('click', () => { A().playUIClick(); E().applyGraphics({ effects: b.dataset.gfxEffects }); renderSettings(); }));
    document.querySelectorAll('[data-gfx-theme]').forEach(b => b.addEventListener('click', () => { A().playUIClick(); currentTheme = b.dataset.gfxTheme; E().applyLightingTheme(currentTheme); renderSettings(); }));
    document.getElementById('gfx-scale-slider').addEventListener('input', e => {
      E().applyGraphics({ scale: parseInt(e.target.value, 10) / 100 });
      document.getElementById('gfx-scale-val').textContent = `${e.target.value}%`;
    });
    document.getElementById('gfx-part-slider').addEventListener('input', e => {
      E().applyGraphics({ particleDensity: parseInt(e.target.value, 10) / 100 });
      document.getElementById('gfx-part-val').textContent = `${e.target.value}%`;
    });
    document.getElementById('btn-toggle-fps').addEventListener('click', () => {
      A().playUIClick(); const g = E().getGraphics(); E().applyGraphics({ showFps: !g.showFps }); renderSettings();
    });
    document.getElementById('btn-settings-controls').addEventListener('click', () => { A().playUIClick(); showScreen('controls'); });
    document.getElementById('btn-controls-back').addEventListener('click', () => { A().playUIClick(); showScreen('settings'); });

    document.querySelectorAll('[data-cust-tab]').forEach(btn => btn.addEventListener('click', () => { A().playUIClick(); activeCustTab = btn.dataset.custTab; renderCustomize(); }));
    document.querySelectorAll('[data-quick-mech]').forEach(btn => btn.addEventListener('click', () => { A().init(); E().switchMechLive(btn.dataset.quickMech); updateActiveRigPill(); }));

    document.getElementById('btn-hud-cam').addEventListener('click', () => { A().playUIClick(); E().toggleCamera(); });
    document.getElementById('btn-hud-hangar').addEventListener('click', () => { A().playUIClick(); showScreen('pause'); });
    document.getElementById('btn-rematch').addEventListener('click', () => { A().playUIClick(); if (mpCurrentRoom) { showScreen('mp-lobby'); } else { showScreen('hud'); E().deploy({ mode: 'skirmish', mapId: selectedMapId }); } });
    document.getElementById('btn-result-menu').addEventListener('click', () => { A().playUIClick(); showScreen('menu'); });

    document.querySelectorAll('.btn-mute').forEach(btn => btn.addEventListener('click', () => {
      A().init(); A().setMuted(!A().isMuted()); A().playUIClick();
      document.querySelectorAll('.btn-mute').forEach(b => { b.textContent = A().isMuted() ? 'AUDIO: OFF' : 'AUDIO: ON'; });
    }));

    document.getElementById('btn-resume').addEventListener('click', () => { A().playUIClick(); showScreen('hud'); });
    document.getElementById('btn-reset-map').addEventListener('click', () => { A().playUIClick(); E().resetDemoWorld(); showScreen('hud'); });
    document.getElementById('btn-pause-cust').addEventListener('click', () => { A().playUIClick(); showScreen('customize'); });
    document.getElementById('btn-pause-mech').addEventListener('click', () => { A().playUIClick(); showScreen('select'); });
    document.getElementById('btn-pause-settings').addEventListener('click', () => { A().playUIClick(); showScreen('settings'); });
    document.getElementById('btn-pause-menu').addEventListener('click', () => { A().playUIClick(); showScreen('menu'); });

    window.addEventListener('keydown', e => {
      if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
      E().setKey(e.code, true);
      if (e.code === 'Escape' || e.code === 'Tab') {
        if (activeScreen === 'hud') { e.preventDefault(); showScreen('pause'); }
        else if (activeScreen === 'pause') { e.preventDefault(); showScreen('hud'); }
        else if (activeScreen !== 'menu') { e.preventDefault(); showScreen('menu'); }
      }
      if (activeScreen === 'hud') {
        if (e.code === 'KeyC') E().toggleCamera();
        if (e.code === 'KeyR') E().startReloadPrimary('BOTH');
        if (e.code === 'KeyT') E().startReloadSecondary('BOTH');
        if (e.code === 'KeyF') E().setFirePodR(true);
        if (e.code === 'KeyQ') E().setFirePodL(true);
        if (e.code === 'KeyK') E().applyTestDamage();
        const swapMap = { Digit1: 'kr01', Digit2: 'mf09', Digit3: 'drg11', Digit4: 'grf19', Digit5: 'vz05', Digit6: 'bst08', Digit7: 'lyn03', Digit8: 'hmr14', Digit9: 'snt22', Digit0: 'vpr07' };
        if (swapMap[e.code]) { E().switchMechLive(swapMap[e.code]); updateActiveRigPill(); }
      }
    });
    window.addEventListener('keyup', e => {
      E().setKey(e.code, false);
      if (e.code === 'KeyF') E().setFirePodR(false);
      if (e.code === 'KeyQ') E().setFirePodL(false);
    });
  }

  function initTouchControls() {
    const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    let touchEnabled = isTouch;
    const syncTouchUI = () => {
      document.body.classList.toggle('touch-ui', touchEnabled);
      const tb = document.getElementById('btn-hud-touch');
      if (tb) tb.textContent = touchEnabled ? 'TOUCH: ON' : 'TOUCH';
    };
    syncTouchUI();
    if (isTouch) {
      // Gentle default scale for smoother phone frame pacing
      try { E().applyGraphics({ scale: 0.8 }); } catch {}
    }

    document.getElementById('btn-hud-touch')?.addEventListener('click', () => {
      A().init(); A().playUIClick();
      touchEnabled = !touchEnabled;
      syncTouchUI();
      showToastMsg(touchEnabled ? 'TOUCH CONTROLS ON' : 'TOUCH CONTROLS OFF');
    });

    // Left virtual joystick -> WASD + auto-sprint past 82% radius
    const joy = document.getElementById('touch-joy');
    const knob = document.getElementById('touch-joy-knob');
    if (joy && knob) {
      let joyId = null, cx = 0, cy = 0;
      const maxR = 44;
      const releaseJoy = () => {
        joyId = null;
        knob.style.transform = 'translate(0px, 0px)';
        E().setKey('KeyW', false); E().setKey('KeyS', false);
        E().setKey('KeyA', false); E().setKey('KeyD', false);
        E().setKey('ShiftLeft', false);
      };
      const updateJoy = (t) => {
        let dx = t.clientX - cx, dy = t.clientY - cy;
        const d = Math.hypot(dx, dy);
        if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        const nx = dx / maxR, ny = dy / maxR;
        E().setKey('KeyW', ny < -0.22);
        E().setKey('KeyS', ny > 0.22);
        E().setKey('KeyA', nx < -0.22);
        E().setKey('KeyD', nx > 0.22);
        E().setKey('ShiftLeft', Math.hypot(nx, ny) > 0.82);
      };
      joy.addEventListener('touchstart', e => {
        e.preventDefault(); A().init();
        if (joyId !== null) return;
        const t = e.changedTouches[0]; joyId = t.identifier;
        const rect = joy.getBoundingClientRect();
        cx = rect.left + rect.width / 2; cy = rect.top + rect.height / 2;
        updateJoy(t);
      }, { passive: false });
      joy.addEventListener('touchmove', e => {
        e.preventDefault();
        for (const t of e.changedTouches) if (t.identifier === joyId) updateJoy(t);
      }, { passive: false });
      joy.addEventListener('touchend', e => {
        for (const t of e.changedTouches) if (t.identifier === joyId) releaseJoy();
      });
      joy.addEventListener('touchcancel', releaseJoy);
    }

    // Right-side touch-look zone (smooth 360° drag aiming without Pointer Lock)
    const look = document.getElementById('touch-look-zone');
    if (look) {
      let lookId = null, lx = 0, ly = 0;
      look.addEventListener('touchstart', e => {
        e.preventDefault(); A().init();
        if (lookId !== null) return;
        const t = e.changedTouches[0]; lookId = t.identifier;
        lx = t.clientX; ly = t.clientY;
      }, { passive: false });
      look.addEventListener('touchmove', e => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (t.identifier === lookId) {
            E().addLookDelta(t.clientX - lx, t.clientY - ly);
            lx = t.clientX; ly = t.clientY;
          }
        }
      }, { passive: false });
      const endLook = e => {
        for (const t of e.changedTouches) if (t.identifier === lookId) lookId = null;
      };
      look.addEventListener('touchend', endLook);
      look.addEventListener('touchcancel', endLook);
    }

    // Hold-to-fire & action buttons
    const bindHold = (id, fn) => {
      const el = document.getElementById(id); if (!el) return;
      const on = e => { e.preventDefault(); A().init(); el.classList.add('pressed'); fn(true); };
      const off = e => { e.preventDefault(); el.classList.remove('pressed'); fn(false); };
      el.addEventListener('touchstart', on, { passive: false });
      el.addEventListener('touchend', off, { passive: false });
      el.addEventListener('touchcancel', off, { passive: false });
      el.addEventListener('mousedown', on);
      window.addEventListener('mouseup', () => { if (el.classList.contains('pressed')) { el.classList.remove('pressed'); fn(false); } });
    };
    bindHold('tbtn-firer', v => E().setFireR(v));
    bindHold('tbtn-firel', v => E().setFireL(v));
    bindHold('tbtn-podr', v => E().setFirePodR(v));
    bindHold('tbtn-podl', v => E().setFirePodL(v));
    bindHold('tbtn-jump', v => E().setKey('Space', v));
    document.getElementById('tbtn-rld')?.addEventListener('touchstart', e => {
      e.preventDefault(); A().init();
      E().startReloadPrimary('BOTH'); E().startReloadSecondary('BOTH');
      showToastMsg('RELOADING ALL WEAPONS');
    }, { passive: false });
  }

  window.addEventListener('load', () => {
    buildCompassStrip();
    E().init(document.getElementById('game-canvas'), updateHud, onMatchEnd);
    wireEvents();
    initTouchControls();
    updateActiveRigPill();
    showScreen('menu');
  });
})();
