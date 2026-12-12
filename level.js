// Generador de Campaña Larga estilo Metal Slug (12.000 a 15.200 px por misión, 5 Zonas + Sub-Jefe + Checkpoints)
window.GROUND_Y = 496;

window.STAGE_META = [
  {
    id: 1,
    code: 'MISIÓN 01',
    name: 'PERÍMETRO EXTERIOR',
    subtitle: 'Operación de desembarco largo a través del puerto cyber-industrial',
    width: 12000,
    bgmKey: 'level1',
    skyTint: '#090a1a',
    bgFilter: 'none',
    veilColor: 'rgba(8, 12, 26, 0.22)',
    trimColor: '#22d3ee',
    pitFilter: 'none',
    midBossName: 'ACORAZADO CENTURIÓN',
    midBossHp: 520,
    bossName: 'GUARDIÁN MK-I',
    bossArchetype: 'guardian',
    bossHp: 950,
    bossSpeed: 76,
    bossFireScale: 1.02,
    bossFilter: 'none'
  },
  {
    id: 2,
    code: 'MISIÓN 02',
    name: 'REFINERÍA TÓXICA',
    subtitle: 'Cruza los complejos químicos, canales de ácido y reactores subterráneos',
    width: 12800,
    bgmKey: 'level2',
    skyTint: '#061a14',
    bgFilter: 'hue-rotate(105deg) saturate(1.2)',
    veilColor: 'rgba(4, 24, 16, 0.26)',
    trimColor: '#4ade80',
    pitFilter: 'hue-rotate(240deg) saturate(1.8)',
    midBossName: 'QUÍMICO HYDRA-X',
    midBossHp: 650,
    bossName: 'VIPER-OMEGA',
    bossArchetype: 'viper',
    bossHp: 1250,
    bossSpeed: 88,
    bossFireScale: 0.90,
    bossFilter: 'hue-rotate(115deg) saturate(1.3)'
  },
  {
    id: 3,
    code: 'MISIÓN 03',
    name: 'PUENTE AÉREO',
    subtitle: 'Ofensiva de largo alcance sobre la autopista orbital suspendida',
    width: 13600,
    bgmKey: 'level3',
    skyTint: '#081229',
    bgFilter: 'hue-rotate(205deg) brightness(1.08)',
    veilColor: 'rgba(10, 18, 42, 0.24)',
    trimColor: '#fbbf24',
    pitFilter: 'hue-rotate(180deg)',
    midBossName: 'INTERCEPTOR KESTREL',
    midBossHp: 760,
    bossName: 'VALKYRIE-7',
    bossArchetype: 'valkyrie',
    bossHp: 1500,
    bossSpeed: 104,
    bossFireScale: 0.82,
    bossFilter: 'hue-rotate(210deg) saturate(1.4)'
  },
  {
    id: 4,
    code: 'MISIÓN 04',
    name: 'FUNDICIÓN ARSENAL',
    subtitle: 'Penetra las líneas fortificadas de la megafactoría de guerra',
    width: 14400,
    bgmKey: 'level4',
    skyTint: '#1f0909',
    bgFilter: 'hue-rotate(332deg) saturate(1.45)',
    veilColor: 'rgba(34, 8, 8, 0.28)',
    trimColor: '#fb923c',
    pitFilter: 'hue-rotate(75deg) saturate(2.2) brightness(1.15)',
    midBossName: 'DEMOLEDOR CERBERUS',
    midBossHp: 880,
    bossName: 'VULCAN-REX',
    bossArchetype: 'vulcan',
    bossHp: 1800,
    bossSpeed: 116,
    bossFireScale: 0.75,
    bossFilter: 'hue-rotate(35deg) saturate(1.5)'
  },
  {
    id: 5,
    code: 'MISIÓN FINAL',
    name: 'CIUDADELA TITAN',
    subtitle: 'Asalto total a gran escala hasta el trono del Emperador Mecha',
    width: 15200,
    bgmKey: 'level5',
    skyTint: '#160724',
    bgFilter: 'hue-rotate(275deg) saturate(1.35) contrast(1.08)',
    veilColor: 'rgba(24, 6, 38, 0.28)',
    trimColor: '#e879f9',
    pitFilter: 'hue-rotate(310deg) saturate(1.8)',
    midBossName: 'EJECUTOR NEMESIS',
    midBossHp: 1020,
    bossName: 'EMPERADOR TITAN-X',
    bossArchetype: 'titan',
    bossHp: 2350,
    bossSpeed: 130,
    bossFireScale: 0.68,
    bossFilter: 'hue-rotate(290deg) saturate(1.5)'
  }
];

window.LEVEL_WIDTH = window.STAGE_META[0].width;

// Módulos arquitectónicos de combate estilo Metal Slug (cada módulo mide 950–1250 px)
const CHUNK_BUILDERS = {
  // 0: Asalto de búnker con barriles explosivos y pasarela media
  bunkerAssault(ctx, x) {
    const w = 1040;
    ctx.platforms.push(
      { x, y: 496, w, h: 90, oneWay: false, style: 'ground' },
      { x: x + 310, y: 430, w: 105, h: 66, oneWay: false, style: 'crate' },
      { x: x + 700, y: 424, w: 110, h: 72, oneWay: false, style: 'crate' },
      { x: x + 150, y: 404, w: 190, h: 16, oneWay: true, style: 'catwalk' },
      { x: x + 440, y: 325, w: 250, h: 16, oneWay: true, style: 'catwalk' }
    );
    ctx.barrels.push(
      { x: x + 510, y: 452, w: 28, h: 44, hp: 20 },
      { x: x + 544, y: 452, w: 28, h: 44, hp: 20 },
      { x: x + 560, y: 281, w: 28, h: 44, hp: 20 }
    );
    ctx.enemies.push(
      { type: 'trooper', x: x + 470, y: 444 },
      { type: 'commando', x: x + 600, y: 444 },
      { type: 'trooper', x: x + 510, y: 273 },
      { type: 'turret', x: x + 730, y: 380 },
      { type: 'drone', x: x + 880, y: 210 }
    );
    ctx.pickups.push({ x: x + 490, y: 291, type: 'rockets', label: '+COHETES' });
    return x + w;
  },

  // 1: Puente colgante sobre foso de ácido con emboscada aérea
  acidBridge(ctx, x) {
    const pitW = 135;
    ctx.platforms.push(
      { x, y: 496, w: 360, h: 90, oneWay: false, style: 'ground' },
      { x: x + 360 + pitW, y: 496, w: 520, h: 90, oneWay: false, style: 'ground' },
      { x: x + 280, y: 398, w: 295, h: 16, oneWay: true, style: 'bridge' },
      { x: x + 560, y: 312, w: 240, h: 16, oneWay: true, style: 'catwalk' },
      { x: x + 680, y: 226, w: 200, h: 16, oneWay: true, style: 'catwalk' }
    );
    ctx.pits.push({ x: x + 360, w: pitW });
    ctx.barrels.push({ x: x + 640, y: 452, w: 28, h: 44, hp: 20 });
    ctx.enemies.push(
      { type: 'commando', x: x + 390, y: 346 },
      { type: 'drone', x: x + 460, y: 195 },
      { type: 'trooper', x: x + 690, y: 444 },
      { type: 'trooper', x: x + 650, y: 260 },
      { type: 'commando', x: x + 860, y: 444 }
    );
    ctx.hostages.push({ x: x + 755, y: 180 });
    return x + 360 + pitW + 520;
  },

  // 2: Fortaleza vertical de 3 pisos con torretas cruzadas y rehén SOS arriba
  verticalFortress(ctx, x) {
    const w = 1120;
    ctx.platforms.push(
      { x, y: 496, w, h: 90, oneWay: false, style: 'ground' },
      { x: x + 460, y: 422, w: 125, h: 74, oneWay: false, style: 'crate' },
      { x: x + 130, y: 404, w: 230, h: 16, oneWay: true, style: 'catwalk' },
      { x: x + 330, y: 316, w: 260, h: 16, oneWay: true, style: 'catwalk' },
      { x: x + 560, y: 228, w: 250, h: 16, oneWay: true, style: 'catwalk' },
      { x: x + 760, y: 340, w: 240, h: 16, oneWay: true, style: 'catwalk' }
    );
    ctx.barrels.push(
      { x: x + 290, y: 452, w: 28, h: 44, hp: 20 },
      { x: x + 410, y: 272, w: 28, h: 44, hp: 20 },
      { x: x + 850, y: 452, w: 28, h: 44, hp: 20 }
    );
    ctx.enemies.push(
      { type: 'trooper', x: x + 220, y: 352 },
      { type: 'turret', x: x + 498, y: 378 },
      { type: 'commando', x: x + 490, y: 264 },
      { type: 'turret', x: x + 650, y: 184 },
      { type: 'commando', x: x + 820, y: 444 },
      { type: 'trooper', x: x + 880, y: 288 },
      { type: 'drone', x: x + 960, y: 180 }
    );
    ctx.pickups.push({ x: x + 605, y: 194, type: 'overdrive', label: 'FURIA x1.5!' });
    ctx.hostages.push({ x: x + 735, y: 182 });
    return x + w;
  },

  // 3: Doble foso químico con islas tácticas y escuadrón de drones
  twinCanyon(ctx, x) {
    const pit1 = 130;
    const pit2 = 135;
    const g1 = 300;
    const g2 = 380;
    const g3 = 340;
    ctx.platforms.push(
      { x, y: 496, w: g1, h: 90, oneWay: false, style: 'ground' },
      { x: x + g1 + pit1, y: 496, w: g2, h: 90, oneWay: false, style: 'ground' },
      { x: x + g1 + pit1 + g2 + pit2, y: 496, w: g3, h: 90, oneWay: false, style: 'ground' },

      { x: x + 220, y: 398, w: 260, h: 16, oneWay: true, style: 'bridge' },
      { x: x + 500, y: 310, w: 250, h: 16, oneWay: true, style: 'catwalk' },
      { x: x + 740, y: 396, w: 260, h: 16, oneWay: true, style: 'bridge' },
      { x: x + 980, y: 318, w: 220, h: 16, oneWay: true, style: 'catwalk' }
    );
    ctx.pits.push(
      { x: x + g1, w: pit1 },
      { x: x + g1 + pit1 + g2, w: pit2 }
    );
    ctx.barrels.push({ x: x + 600, y: 452, w: 28, h: 44, hp: 20 });
    ctx.enemies.push(
      { type: 'drone', x: x + 360, y: 200 },
      { type: 'trooper', x: x + 560, y: 444 },
      { type: 'turret', x: x + 590, y: 266 },
      { type: 'drone', x: x + 860, y: 190 },
      { type: 'commando', x: x + 1060, y: 444 },
      { type: 'trooper', x: x + 1060, y: 266 }
    );
    ctx.pickups.push({ x: x + 530, y: 276, type: 'health', label: '+BOTIQUÍN' });
    return x + g1 + pit1 + g2 + pit2 + g3;
  },

  // 4: Depósito explosivo (reacción en cadena masiva estilo Metal Slug)
  ammoDepot(ctx, x) {
    const w = 1060;
    ctx.platforms.push(
      { x, y: 496, w, h: 90, oneWay: false, style: 'ground' },
      { x: x + 240, y: 428, w: 100, h: 68, oneWay: false, style: 'crate' },
      { x: x + 660, y: 428, w: 100, h: 68, oneWay: false, style: 'crate' },
      { x: x + 360, y: 392, w: 280, h: 16, oneWay: true, style: 'catwalk' },
      { x: x + 220, y: 298, w: 240, h: 16, oneWay: true, style: 'catwalk' },
      { x: x + 640, y: 298, w: 250, h: 16, oneWay: true, style: 'catwalk' }
    );
    ctx.barrels.push(
      { x: x + 415, y: 452, w: 28, h: 44, hp: 20 },
      { x: x + 455, y: 452, w: 28, h: 44, hp: 20 },
      { x: x + 495, y: 452, w: 28, h: 44, hp: 20 },
      { x: x + 475, y: 348, w: 28, h: 44, hp: 20 },
      { x: x + 750, y: 254, w: 28, h: 44, hp: 20 }
    );
    ctx.enemies.push(
      { type: 'turret', x: x + 266, y: 384 },
      { type: 'commando', x: x + 440, y: 444 },
      { type: 'commando', x: x + 540, y: 444 },
      { type: 'trooper', x: x + 310, y: 246 },
      { type: 'turret', x: x + 686, y: 384 },
      { type: 'trooper', x: x + 800, y: 246 },
      { type: 'drone', x: x + 920, y: 185 }
    );
    ctx.pickups.push(
      { x: x + 280, y: 264, type: 'rockets', label: '+COHETES' },
      { x: x + 835, y: 264, type: 'health', label: '+BOTIQUÍN' }
    );
    ctx.hostages.push({ x: x + 500, y: 450 });
    return x + w;
  },

  // 5: Plaza del Sub-Jefe (Mid-Boss Arena) + Punto de Control al cruzarla
  midBossPlaza(ctx, x, meta) {
    const w = 1180;
    ctx.platforms.push(
      { x, y: 496, w, h: 90, oneWay: false, style: 'ground' },
      { x: x + 160, y: 404, w: 210, h: 16, oneWay: true, style: 'catwalk' },
      { x: x + 380, y: 315, w: 240, h: 16, oneWay: true, style: 'catwalk' },
      { x: x + 640, y: 404, w: 210, h: 16, oneWay: true, style: 'catwalk' }
    );
    ctx.pickups.push(
      { x: x + 235, y: 370, type: 'health', label: '+BOTIQUÍN' },
      { x: x + 485, y: 281, type: 'rockets', label: '+COHETES' }
    );
    ctx.midBoss = {
      name: meta.midBossName,
      x: x + 760,
      y: 268,
      w: 148,
      h: 114,
      hp: meta.midBossHp,
      maxHp: meta.midBossHp,
      triggerX: x + 60,
      minPatrolX: x + 560,
      maxPatrolX: x + 880,
      active: false,
      defeated: false
    };
    // Checkpoint justo al salir de la plaza del Sub-Jefe
    ctx.checkpoints.push({ x: x + 1040, y: 496, reached: false, label: 'CHECKPOINT ALFA' });
    ctx.hostages.push({ x: x + 980, y: 450 });
    return x + w;
  }
};

// Secuencias de módulos para cada una de las 5 misiones (12.000 px -> 15.200 px)
const STAGE_SEQUENCES = [
  // Misión 1 (~12.000 px): 10 grandes sectores
  ['bunkerAssault', 'acidBridge', 'verticalFortress', 'ammoDepot', 'midBossPlaza', 'bunkerAssault', 'twinCanyon', 'verticalFortress', 'ammoDepot'],
  // Misión 2 (~12.800 px): 10 sectores con énfasis químico y fosos
  ['acidBridge', 'bunkerAssault', 'twinCanyon', 'verticalFortress', 'midBossPlaza', 'ammoDepot', 'acidBridge', 'twinCanyon', 'verticalFortress', 'bunkerAssault'],
  // Misión 3 (~13.600 px): 11 sectores aéreos y puentes
  ['bunkerAssault', 'twinCanyon', 'verticalFortress', 'acidBridge', 'ammoDepot', 'midBossPlaza', 'twinCanyon', 'verticalFortress', 'acidBridge', 'ammoDepot', 'bunkerAssault'],
  // Misión 4 (~14.400 px): 12 sectores pesados de fundición y depósitos
  ['ammoDepot', 'bunkerAssault', 'verticalFortress', 'twinCanyon', 'ammoDepot', 'midBossPlaza', 'bunkerAssault', 'acidBridge', 'verticalFortress', 'ammoDepot', 'twinCanyon'],
  // Misión 5 (~15.200 px): 12 sectores de máxima intensidad hacia el Emperador
  ['verticalFortress', 'ammoDepot', 'twinCanyon', 'bunkerAssault', 'verticalFortress', 'midBossPlaza', 'ammoDepot', 'twinCanyon', 'verticalFortress', 'acidBridge', 'ammoDepot', 'verticalFortress']
];

window.buildLevel = function (stageIndex = 0) {
  const idx = Math.max(0, Math.min(window.STAGE_META.length - 1, stageIndex));
  const meta = window.STAGE_META[idx];

  const ctx = {
    platforms: [],
    pits: [],
    barrels: [],
    pickups: [],
    enemies: [],
    hostages: [],
    checkpoints: [],
    midBoss: null
  };

  // Zona de aterrizaje inicial segura (0 .. 460 px)
  ctx.platforms.push(
    { x: 0, y: 496, w: 480, h: 90, oneWay: false, style: 'ground' },
    { x: 210, y: 406, w: 190, h: 16, oneWay: true, style: 'catwalk' }
  );
  ctx.pickups.push({ x: 285, y: 372, type: 'rockets', label: '+COHETES' });

  let cursorX = 480;
  const seq = STAGE_SEQUENCES[idx];

  for (let s = 0; s < seq.length; s++) {
    const chunkName = seq[s];
    if (chunkName === 'midBossPlaza') {
      cursorX = CHUNK_BUILDERS.midBossPlaza(ctx, cursorX, meta);
    } else {
      cursorX = CHUNK_BUILDERS[chunkName](ctx, cursorX);
    }
  }

  // Segundo Checkpoint justo antes del Bastión del Jefe Final
  ctx.checkpoints.push({
    x: cursorX + 110,
    y: 496,
    reached: false,
    label: 'CHECKPOINT OMEGA'
  });

  // Gran Arena del Jefe de Sector (1150 px finales)
  const bossArenaW = 1160;
  ctx.platforms.push(
    { x: cursorX, y: 496, w: bossArenaW, h: 90, oneWay: false, style: 'ground' },
    { x: cursorX + 240, y: 402, w: 210, h: 16, oneWay: true, style: 'catwalk' },
    { x: cursorX + 440, y: 310, w: 240, h: 16, oneWay: true, style: 'catwalk' },
    { x: cursorX + 670, y: 402, w: 195, h: 16, oneWay: true, style: 'catwalk' }
  );
  ctx.pickups.push(
    { x: cursorX + 315, y: 368, type: 'health', label: '+BOTIQUÍN' },
    { x: cursorX + 540, y: 276, type: 'rockets', label: '+COHETES' }
  );

  const totalWidth = cursorX + bossArenaW;
  meta.width = totalWidth;
  window.LEVEL_WIDTH = totalWidth;

  const arenaTriggerX = totalWidth - 960;
  const arenaMinX = totalWidth - 940;

  const boss = {
    name: meta.bossName,
    archetype: meta.bossArchetype || 'guardian',
    x: totalWidth - 310,
    y: 255,
    w: 176,
    h: 136,
    hp: meta.bossHp,
    maxHp: meta.bossHp,
    speed: meta.bossSpeed,
    fireScale: meta.bossFireScale,
    filter: meta.bossFilter,
    arenaTriggerX,
    arenaMinX,
    minPatrolX: totalWidth - 435,
    maxPatrolX: totalWidth - 200,
    active: false,
    defeated: false
  };

  return {
    meta,
    platforms: ctx.platforms,
    pits: ctx.pits,
    barrels: ctx.barrels,
    pickups: ctx.pickups,
    enemies: ctx.enemies,
    hostages: ctx.hostages,
    checkpoints: ctx.checkpoints,
    midBoss: ctx.midBoss,
    boss
  };
};
