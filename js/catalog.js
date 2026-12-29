// IRONFALL Catalog: 5 Distinct Chunky Industrial Mechs, 8 Primary Weapons, 6 Secondary Pods, 5 Cores, 15 Equipment Modules.
window.IronfallCatalog = (() => {
  const MECHS = {
    kr01: {
      id: 'kr01',
      code: 'KR-01',
      name: 'VALKYRIE',
      role: 'BALANCED GENERAL-PURPOSE',
      classLabel: 'MEDIUM GENERAL',
      personality: 'skirmisher',
      desc: 'Boxy industrial matte-gray frame inspired by diesel-hydraulic prototypes. Stenciled shoulder shield, exposed yellow pistons, and balanced bipedal stride.',
      height: 4.8,
      massTons: 44,
      walkSpeed: 6.2,
      runSpeed: 13.4,
      turnRate: 2.25,
      strideLength: 2.7,
      stepWeight: 1.0,
      hasWheels: false,
      defaultPaint: '#6d7379',
      defaultTrim: '#2b3035',
      defaultDecal: 'KR01',
      defaultOptic: '#e0a23f',
      defaultLoadout: { weaponR: 'autocannon', weaponL: 'rotary', podR: 'missile16', podL: 'smoke' },
      stats: { armor: 76, mobility: 84, firepower: 78, stability: 84 }
    },
    mf09: {
      id: 'mf09',
      code: 'MF-09',
      name: 'COLOSSUS',
      role: 'HEAVY ARMORED ASSAULT',
      classLabel: 'HEAVY ASSAULT',
      personality: 'artillery',
      desc: 'Chunky khaki-tan armored walker with forward-sloped cockpit canopy, twin cheek autocannons, side rocket pods, and heavy reverse-joint legs.',
      height: 4.9,
      massTons: 68,
      walkSpeed: 5.0,
      runSpeed: 10.2,
      turnRate: 1.65,
      strideLength: 2.5,
      stepWeight: 1.32,
      hasWheels: false,
      defaultPaint: '#a89678',
      defaultTrim: '#3a342c',
      defaultDecal: 'MF09',
      defaultOptic: '#e86f28',
      defaultLoadout: { weaponR: 'cannon120', weaponL: 'autocannon', podR: 'mortar', podL: 'missile16' },
      stats: { armor: 92, mobility: 58, firepower: 94, stability: 90 }
    },
    drg11: {
      id: 'drg11',
      code: 'DRG-11',
      name: 'ROOK',
      role: 'COMPACT MOBILE STRIKER',
      classLabel: 'LIGHT-MED STRIKER',
      personality: 'flanker',
      desc: 'Compact dark-brown industrial walker with amber joint plates, oversized 4-tube right shoulder missile pod, twin left arm guns, and agile reverse-joint legs.',
      height: 4.3,
      massTons: 38,
      walkSpeed: 7.0,
      runSpeed: 15.0,
      turnRate: 2.6,
      strideLength: 2.6,
      stepWeight: 0.9,
      hasWheels: false,
      defaultPaint: '#6a553e',
      defaultTrim: '#23201d',
      defaultDecal: 'R11',
      defaultOptic: '#f08a24',
      defaultLoadout: { weaponR: 'smg', weaponL: 'flak', podR: 'swarm', podL: 'sflak' },
      stats: { armor: 68, mobility: 94, firepower: 80, stability: 78 }
    },
    grf19: {
      id: 'grf19',
      code: 'GRF-19',
      name: 'WALKER',
      role: 'SIEGE & SUPPRESSION',
      classLabel: 'HEAVY BRAWLER',
      personality: 'brawler',
      desc: 'Wide boxy olive-green armor block with a central spherical sensor dome, twin angled dorsal cannons, short stubby arms, and massive flat-toed feet.',
      height: 5.0,
      massTons: 74,
      walkSpeed: 4.6,
      runSpeed: 9.4,
      turnRate: 1.5,
      strideLength: 2.35,
      stepWeight: 1.45,
      hasWheels: false,
      defaultPaint: '#576148',
      defaultTrim: '#252922',
      defaultDecal: 'WD19',
      defaultOptic: '#df3f3a',
      defaultLoadout: { weaponR: 'rail', weaponL: 'plasma', podR: 'srail', podL: 'mortar' },
      stats: { armor: 96, mobility: 50, firepower: 92, stability: 96 }
    },
    vz05: {
      id: 'vz05',
      code: 'VZ-05',
      name: 'KESTREL',
      role: 'LIGHT AGILE FIGHTER',
      classLabel: 'LIGHT FIGHTER',
      personality: 'flanker',
      desc: 'Compact cobalt-blue interceptor frame with angled dorsal stabilizers, cyan visor canopy, twin arm mounts, and high-speed reverse-joint legs.',
      height: 4.0,
      massTons: 31,
      walkSpeed: 7.6,
      runSpeed: 16.5,
      turnRate: 2.85,
      strideLength: 2.55,
      stepWeight: 0.72,
      hasWheels: false,
      defaultPaint: '#2f6fb5',
      defaultTrim: '#1c2b3d',
      defaultDecal: 'VZ05',
      defaultOptic: '#56e6ff',
      defaultLoadout: { weaponR: 'smg', weaponL: 'autocannon', podR: 'swarm', podL: 'smoke' },
      stats: { armor: 60, mobility: 98, firepower: 76, stability: 82 }
    }
  };

  const PAINTS = [
    { id: 'indgray', name: 'Ind. Gray', hex: '#6d7379', trim: '#2b3035' },
    { id: 'beige', name: 'Desert Tan', hex: '#a89678', trim: '#3a342c' },
    { id: 'brown', name: 'Field Brown', hex: '#6a553e', trim: '#23201d' },
    { id: 'olive', name: 'Olive Drab', hex: '#576148', trim: '#252922' },
    { id: 'slate', name: 'Slate Steel', hex: '#48525b', trim: '#1d2226' },
    { id: 'cobalt', name: 'Cobalt Blue', hex: '#2f6fb5', trim: '#1c2b3d' },
    { id: 'rust', name: 'Oxide Red', hex: '#703d32', trim: '#301b16' }
  ];

  const OPTICS = [
    { id: 'amber', name: 'Amber', hex: '#e0a23f' },
    { id: 'orange', name: 'Canopy', hex: '#e86f28' },
    { id: 'crimson', name: 'Crimson', hex: '#df3f3a' },
    { id: 'cyan', name: 'Optic Blue', hex: '#67b7c7' }
  ];

  const WEAPONS = [
    { id: 'autocannon', name: '30mm Autocannon', short: '30MM AC', category: 'BALLISTIC', desc: 'High-caliber rotary-feed autocannon built for sustained armor suppression and clean demolition against fortified walls.', fireRate: 0.25, damage: 28, speed: 125, mag: 30, reloadTime: 1.4, spread: 0.012, recoil: 0.25, heatPerShot: 4.0, sfx: 'autocannon', color: 0xffc86b, range: 135 },
    { id: 'rail', name: 'Rail Rifle MK-IV', short: 'RAIL MK4', category: 'ELECTROMAG', desc: 'Electromagnetic accelerator rifle firing hypersonic tungsten darts. Zero drop, piercing velocity, heavy thermal spike per shot.', fireRate: 0.62, damage: 78, speed: 220, mag: 8, reloadTime: 1.8, spread: 0.002, recoil: 0.45, heatPerShot: 14.0, sfx: 'rail', color: 0x8be2f0, range: 185 },
    { id: 'rotary', name: 'Vulcan Rotary', short: 'VULCAN', category: 'BALLISTIC', desc: 'Six-barrel electrically driven gatling gun. Shreds pine groves, training frames, and exposed plating at blistering fire rates.', fireRate: 0.075, damage: 13, speed: 118, mag: 80, reloadTime: 2.0, spread: 0.036, recoil: 0.09, heatPerShot: 1.9, sfx: 'rotary', color: 0xffbc5e, range: 105 },
    { id: 'cannon120', name: '120mm Heavy Cannon', short: '120MM HC', category: 'ORDNANCE', desc: 'Main-battle-tank caliber cannon adapted for heavy mech arms. Massive blast radius that drops silos and hangar walls in two hits.', fireRate: 1.05, damage: 125, speed: 95, mag: 5, reloadTime: 2.3, spread: 0.005, recoil: 0.62, heatPerShot: 19.0, sfx: 'cannon', color: 0xff9238, splash: 6.5, range: 155 },
    { id: 'plasma', name: 'Twin Plasma Lance', short: 'PLASMA', category: 'ENERGY', desc: 'Dual magnetic-containment plasma bolts with intense thermal bloom. Melts target armor steadily with minimal mechanical recoil.', fireRate: 0.38, damage: 46, speed: 105, mag: 16, reloadTime: 1.6, spread: 0.008, recoil: 0.16, heatPerShot: 9.5, sfx: 'rail', color: 0x5be0aa, range: 120 },
    { id: 'flak', name: 'Flak Burst Shotgun', short: 'FLAK SG', category: 'BALLISTIC', desc: 'Wide-bore breaching cannon ejecting six shrapnel slugs per trigger pull. Devastating at close range against clusters and cover.', fireRate: 0.72, damage: 18, speed: 102, mag: 8, reloadTime: 1.7, spread: 0.075, recoil: 0.48, heatPerShot: 10.0, sfx: 'cannon', color: 0xffcc70, pellets: 6, range: 65 },
    { id: 'beam', name: 'Thermal Carbine', short: 'THERM CB', category: 'ENERGY', desc: 'Rapid-pulse directed thermal carbine offering pinpoint accuracy, low recoil, and effortless sustained fire.', fireRate: 0.16, damage: 22, speed: 165, mag: 24, reloadTime: 1.35, spread: 0.004, recoil: 0.08, heatPerShot: 3.6, sfx: 'rail', color: 0xff754f, range: 140 },
    { id: 'smg', name: 'Compact SMG Repeater', short: 'SMG-R', category: 'BALLISTIC', desc: 'Lightweight high-cycle kinetic repeater designed for mobile reconnaissance units performing rapid flanking passes.', fireRate: 0.11, damage: 16, speed: 112, mag: 42, reloadTime: 1.25, spread: 0.028, recoil: 0.07, heatPerShot: 2.1, sfx: 'rotary', color: 0xffdfa0, range: 85 }
  ];

  const PODS = [
    { id: 'missile16', name: '16-Tube Missile Pod', short: 'MSL-16', category: 'GUIDED', desc: 'Signature 4x4 armored launcher housing high-explosive arcing micro-missiles with smoke trails and wide splash impact.', salvo: 4, mag: 16, reloadTime: 2.8, cooldown: 1.4, damage: 52, speed: 46, splash: 6.0, minRange: 28, maxRange: 175 },
    { id: 'mortar', name: 'Twin Mortar Launcher', short: 'MORTAR', category: 'ARTILLERY', desc: 'Short-barrel heavy bombardment tubes lobbing high-arc demolition shells built for cracking fortified hangar bunkers.', salvo: 2, mag: 6, reloadTime: 3.0, cooldown: 1.7, damage: 85, speed: 38, splash: 8.5, minRange: 35, maxRange: 195 },
    { id: 'swarm', name: 'Swarm Micro-Pod', short: 'SWARM-6', category: 'GUIDED', desc: 'Releases six fast-curving micro-rockets per volley to blanket moving target mechs and firing lanes in smoke.', salvo: 6, mag: 18, reloadTime: 3.2, cooldown: 1.8, damage: 28, speed: 52, splash: 4.5, minRange: 24, maxRange: 160 },
    { id: 'srail', name: 'Shoulder Rail Slugger', short: 'SH-RAIL', category: 'ELECTROMAG', desc: 'Heavy back-mounted rail cannon firing a single armor-piercing sabot directly along the optic line.', salvo: 1, mag: 4, reloadTime: 2.4, cooldown: 1.3, damage: 110, speed: 190, splash: 2.0, direct: true, minRange: 12, maxRange: 210 },
    { id: 'smoke', name: 'Smoke / Flare Mortar', short: 'SMOKE-P', category: 'UTILITY', desc: 'Deploys thick grey-white obscuring smoke clouds and blinding magnesium flares to mask movement across open valleys.', salvo: 2, mag: 8, reloadTime: 2.4, cooldown: 1.8, damage: 14, speed: 34, splash: 5.0, smokeCloud: true, minRange: 18, maxRange: 120 },
    { id: 'sflak', name: 'Heavy Flak Pod', short: 'FLAK-P', category: 'AREA', desc: 'Fires proximity-fused airburst rockets that detonate cleanly near elevated towers, trees, and target frames.', salvo: 3, mag: 9, reloadTime: 2.6, cooldown: 1.5, damage: 44, speed: 58, splash: 7.0, minRange: 20, maxRange: 150 }
  ];

  const CORES = [
    { id: 'balanced', name: 'Standard Mark-II Core', category: 'BALANCED', desc: 'Factory-issued diesel-hydraulic reactor delivering dependable armor plating, cooling curves, and torque output.', hpMult: 1.0, speedMult: 1.0, coolMult: 1.0, damageMult: 1.0 },
    { id: 'aegis', name: 'Aegis Heavy Core', category: 'ARMOR', desc: 'Thick composite-steel bulkhead core prioritizing survivability and blast dampening at a slight mobility penalty.', hpMult: 1.35, speedMult: 0.88, coolMult: 0.95, damageMult: 1.0 },
    { id: 'valkyrie', name: 'Valkyrie Agile Core', category: 'MOBILITY', desc: 'Stripped-weight turbine core tuned for brisk acceleration, higher run speed, and responsive torso slew.', hpMult: 0.85, speedMult: 1.22, coolMult: 1.05, damageMult: 1.0 },
    { id: 'cryo', name: 'Cryo-Sink Core', category: 'THERMAL', desc: 'Liquid-nitrogen radiator jacket boosting heat recovery so energy and rotary weapons run near-continuously.', hpMult: 0.96, speedMult: 0.96, coolMult: 1.55, damageMult: 1.0 },
    { id: 'overdrive', name: 'Reactor Overdrive Core', category: 'OFFENSE', desc: 'High-output capacitor core channeling surplus current into arm weapons for significantly higher projectile punch.', hpMult: 0.9, speedMult: 1.08, coolMult: 0.88, damageMult: 1.24 }
  ];

  const EQUIPMENT = [
    { id: 'stealth', name: 'Optical Stealth Cloak', cat: 'TACTICAL', desc: 'Refractive hull field rendering your mech semi-transparent and masking its radar signature during patrol.' },
    { id: 'shield', name: 'Energy Barrier Dome', cat: 'DEFENSE', desc: 'Projects a translucent directional energy shell around the chassis absorbing heavy impact bursts.' },
    { id: 'reactive', name: 'Reactive Armor Plates', cat: 'DEFENSE', desc: 'Explosive-reactive ceramic tiles bolted across torso plates, boosting maximum hull integrity by 25%.' },
    { id: 'coolant', name: 'Aux Coolant Vents', cat: 'THERMAL', desc: 'Enlarged dorsal radiator louvers that accelerate reactor heat dissipation by 35%.' },
    { id: 'turbo', name: 'Turbo Actuators', cat: 'MOBILITY', desc: 'Over-pressurized hydraulic leg pistons increasing default walk and sprint velocity by 20%.' },
    { id: 'jumpjet', name: 'Jump-Jet Boosters', cat: 'MOBILITY', desc: 'Twin thruster nozzles increasing vertical jump-hop clearance across craters and walls.' },
    { id: 'lockon', name: 'Target Lock Computer', cat: 'OPTICS', desc: 'Predictive gyro stabilization tightening primary weapon spread by 40%.' },
    { id: 'autoloader', name: 'Auto-Loader Servos', cat: 'ORDNANCE', desc: 'Motorized feed drums cutting primary and secondary shoulder reload cycles by 28%.' },
    { id: 'emp', name: 'EMP Pulse Emitter', cat: 'TACTICAL', desc: 'Emits subtle capacitor pulses that stabilize energy weapons under rapid fire.' },
    { id: 'nanite', name: 'Repair Nanite Bay', cat: 'SUPPORT', desc: 'Autonomous micro-welders slowly restoring damaged limb integrity and hull armor over time.' },
    { id: 'thermal', name: 'Thermal Optic Overlay', cat: 'OPTICS', desc: 'Highlights structural silhouettes and target mechs with high-contrast amber HUD tinting.' },
    { id: 'stabilizer', name: 'Recoil Stabilizers', cat: 'ORDNANCE', desc: 'Counter-mass arm dampers cutting weapon recoil kick and camera shake in half.' },
    { id: 'radar', name: 'Extended Radar Array', cat: 'OPTICS', desc: 'High-gain mast transceiver expanding tactical minimap detection range by 50%.' },
    { id: 'shocks', name: 'Shock Absorber Knees', cat: 'MOBILITY', desc: 'Nitrogen-charged leg dampers smoothing heavy footstep impacts and high-drop landings.' },
    { id: 'overcharge', name: 'Overcharge Capacitor', cat: 'OFFENSE', desc: 'Boosts muzzle energy delivery across both hand weapons by 18%.' }
  ];

  const AI_CALLSIGNS = [
    'IRON-1', 'ANVIL-2', 'ROOK-3', 'KESTREL-4', 'FORGE-5', 'MULE-6', 'BADGER-7', 'SLEDGE-8', 'WARDEN-9', 'CINDER-10',
    'VIPER-1', 'HAMMER-2', 'SABRE-3', 'JACKAL-4', 'CRAG-5', 'BOLT-6', 'CROW-7', 'GRIT-8', 'FANG-9', 'EMBER-10'
  ];

  return { MECHS, PAINTS, OPTICS, WEAPONS, PODS, CORES, EQUIPMENT, AI_CALLSIGNS };
})();
