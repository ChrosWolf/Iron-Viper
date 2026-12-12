// Sistema de idioma bilingüe (Español / Inglés) para IRON VIPER
(() => {
  const LANG_STORAGE_KEY = 'iron_viper_lang';

  const DICT = {
    es: {
      // Barra superior y controles
      'brand.badge': 'RUN & GUN',
      'ctrl.move': 'Mover',
      'ctrl.jump': 'Saltar',
      'ctrl.shoot': 'Disparar',
      'ctrl.parry': 'Parry',
      'ctrl.weapons': 'Armas',
      'ctrl.resetLevel': 'Reset Nivel',
      'ctrl.resetRun': 'Reset Run',
      'ctrl.stage': 'Nivel',
      'ctrl.audio': 'Audio',
      'ctrl.space': 'Espacio',
      'ctrl.click': 'Clic',

      // Leaderboard
      'lb.title': 'LEADERBOARD',
      'lb.statusOnline': 'GLOBAL LIVE',
      'lb.statusLocal': 'MODO LOCAL',
      'lb.nickLabel': 'Tu Piloto',
      'lb.nickPlaceholder': 'Tu alias...',
      'lb.nickOk': 'OK',
      'lb.tabCampaign': '5 NIV.',
      'lb.colPilot': 'PILOTO',
      'lb.colTime': 'TIEMPO',
      'lb.colPts': 'PTS',
      'lb.hintDefault': 'Completa una misión para registrar tu tiempo.',
      'lb.refresh': '↻ Actualizar',
      'lb.empty': 'Aún no hay marcas en {cat}. ¡Sé el primero!',
      'lb.anon': 'Anónimo',
      'lb.pilotActive': 'Piloto activo: {nick}',
      'lb.savedLocal': 'Guardado local: {time}',
      'lb.submitted': '¡Marca enviada al ranking global! ({nick})',
      'lb.submitFail': 'No se pudo subir ({err})',
      'lb.offline': 'Sin conexión global ({err}). Mostrando local.',
      'lb.errMinLen': 'Escribe al menos 2 caracteres.',
      'lb.errGeneric': 'Elige un alias único (no uses el nombre genérico).',
      'lb.errNeedNick': 'Ingresa tu nombre para registrar tu marca.',

      // Modal de piloto
      'modal.badge': 'REGISTRO OBLIGATORIO',
      'modal.title': 'IDENTIFICACIÓN DE PILOTO',
      'modal.desc': 'Ingresa tu alias para aparecer en la <strong>Leaderboard global</strong> antes de iniciar la misión.',
      'modal.placeholder': 'Ej: Kratos, Neo, Ace...',
      'modal.submit': 'CONFIRMAR Y JUGAR ▶',

      // Categorías
      'cat.campaign': 'Campaña (5 Niveles)',
      'cat.stage_1': 'Misión 01',
      'cat.stage_2': 'Misión 02',
      'cat.stage_3': 'Misión 03',
      'cat.stage_4': 'Misión 04',
      'cat.stage_5': 'Misión 05',
      'cat.bossrush': 'Boss Rush (5 Jefes)',

      // Modos de juego
      'mode.normal': 'NORMAL',
      'mode.hardcore': 'HARDCORE',
      'mode.bossrush': 'BOSS RUSH',
      'mode.descNormal': 'Campaña estándar • 100 HP • Checkpoints activos',
      'mode.descHardcore': '60 HP • Sin Checkpoints • Escopeta inicial • Aliados = Arsenal 10s',
      'mode.descBossRush': 'Los 5 Jefes seguidos • Suministros entre combates',
      'lb.myRank': 'Tu puesto: #{rank} de {total}',
      'lb.myRankNone': 'Sin marca aún ({total} registros)',
      'lb.errAliasTaken': 'Alias protegido por otro piloto. Elige otro nombre.',
      'lb.errRateLimit': 'Espera unos segundos antes de volver a enviar.',
      'lb.errInvalidTime': 'Tiempo rechazado por validación del servidor.',

      // Armas
      'weapon.pistol': 'BLASTER',
      'weapon.shotgun': 'ESCOPETA',
      'weapon.plasma': 'PLASMA',
      'weapon.rocket': 'COHETES',
      'weapon.inf': '∞ INF',

      // Modal de historia / prólogo
      'lore.btnTitle': 'Historia / Prólogo (H)',
      'lore.badge': 'ARCHIVO CLASIFICADO // IRON VIPER',
      'lore.title': 'LA TRAICIÓN DE TITAN-X',
      'lore.p1': 'Un ingeniero descubre que el Proyecto TITAN-X, creado por el gobierno, es en realidad un plan para controlar a la población.',
      'lore.p2': 'Tras ser traicionado y expulsado, regresa años después como IRON VIPER, decidido a usar su propio proyecto para derrocar al gobierno corrupto.',
      'lore.p3': 'Infíltrate en 4 sectores estratégicos, destruye los nodos de la Ciudadela Titan y libera a tus antiguos compañeros para recuperar la libertad y consumar tu venganza.',
      'lore.close': 'ENTENDIDO — IR A MISIÓN ▶',

      // Misiones
      'stage.1.code': 'MISIÓN 01',
      'stage.1.name': 'PERÍMETRO EXTERIOR',
      'stage.1.sub': 'Operación de desembarco largo a través del puerto cyber-industrial',
      'stage.1.brief': 'Años tras la traición, vuelves como IRON VIPER. Cruza el puerto, libera al equipo y derriba a Guardián MK-I.',
      'stage.1.mid': '¡Acorazado Centurión bloqueando la compuerta! Destrúyelo.',
      'stage.1.boss': 'Batería portuaria GUARDIÁN MK-I activa. ¡Rompe su defensa!',
      'stage.1.clear': '1er nodo destruido: acceso subterráneo abierto hacia los reactores del régimen.',
      'stage.2.code': 'MISIÓN 02',
      'stage.2.name': 'REFINERÍA TÓXICA',
      'stage.2.sub': 'Cruza los complejos químicos, canales de ácido y reactores subterráneos',
      'stage.2.brief': 'El gobierno usó tus planos para crear a VIPER-OMEGA. Sabotea los reactores y destrúyelo.',
      'stage.2.mid': 'Tanque químico Hydra-X en ruta. Esquiva sus descargas ácidas.',
      'stage.2.boss': '¡Prototipo robado VIPER-OMEGA activo! Demuéstrale quién diseñó esta tecnología.',
      'stage.2.clear': '2º nodo purgado: reactores fuera de línea. Sube por el Puente Aéreo.',
      'stage.3.code': 'MISIÓN 03',
      'stage.3.name': 'PUENTE AÉREO',
      'stage.3.sub': 'Ofensiva de largo alcance sobre la autopista orbital suspendida',
      'stage.3.brief': 'Ruta hacia la Ciudadela Titan. Rescata a tus excompañeros y abate a VALKYRIE-7.',
      'stage.3.mid': 'Interceptor Kestrel bloqueando la pasarela orbital.',
      'stage.3.boss': 'VALKYRIE-7 fijó su láser orbital. ¡Haz Parry a sus misiles!',
      'stage.3.clear': '3er nodo caído: vía despejada hacia la megafactoría militar del gobierno.',
      'stage.4.code': 'MISIÓN 04',
      'stage.4.name': 'FUNDICIÓN ARSENAL',
      'stage.4.sub': 'Penetra las líneas fortificadas de la megafactoría de guerra',
      'stage.4.brief': 'Aquí fabrican los autómatas de control ciudadano. Sabotea los hornos y destruye a VULCAN-REX.',
      'stage.4.mid': 'Demoledor Cerberus defendiendo la línea de ensamblaje.',
      'stage.4.boss': '¡Alerta térmica! VULCAN-REX protege el último nodo de la Ciudadela Titan.',
      'stage.4.clear': '4º nodo destruido: el escudo de la Ciudadela Titan colapsó. Es hora de ajustar cuentas.',
      'stage.5.code': 'MISIÓN FINAL',
      'stage.5.name': 'CIUDADELA TITAN',
      'stage.5.sub': 'Asalto total hasta el núcleo central del Proyecto TITAN-X',
      'stage.5.brief': 'OBJETIVO FINAL: Toma la Ciudadela Titan y destruye tu propio proyecto para liberar las ciudades.',
      'stage.5.mid': 'Ejecutor Nemesis custodia la cámara central antes del Proyecto TITAN-X.',
      'stage.5.boss': 'PROYECTO TITAN-X frente a ti. ¡Derroca al gobierno y consuma tu venganza!',
      'stage.5.clear': 'Proyecto TITAN-X aniquilado.',

      // Eventos y textos del juego
      'game.noAmmo': 'SIN MUNICIÓN',
      'game.rocketsEmpty': 'COHETES AGOTADOS',
      'game.critHit': '¡IMPACTO CRÍTICO -{dmg}!',
      'game.destroyed': '+{pts} ¡{name} DESTRUIDO!',
      'game.respawnCp': '¡REAPARICIÓN EN CHECKPOINT!',
      'game.midAlert': '¡SUB-JEFE: {name}!',
      'game.bossAlert': '¡ALERTA: {name}!',
      'game.thanks': '¡CAMARADA LIBRE! +400',
      'game.sos': '¡SOS!',
      'game.cpActive': 'ACTIVO',
      'game.cpControl': 'CONTROL',
      'game.cpPopup': '¡{label} (+30 HP)!',
      'game.pickupHealth': '+BOTIQUÍN',
      'game.pickupHealthDrop': '+VIDA',
      'game.pickupRockets': '+6 COHETES',
      'game.pickupOverdrive': 'FURIA x1.5!',
      'game.tagHealth': '+VIDA',
      'game.tagRockets': 'COHETES',
      'game.tagOverdrive': 'FURIA',

      // Toasts sistema
      'toast.muted': '🔇 SONIDO SILENCIADO',
      'toast.unmuted': '🔊 SONIDO ACTIVO ({vol}%)',
      'toast.bgmVol': '♪ VOLUMEN BGM: {vol}%',
      'toast.fpsOn': '📊 MONITOR FPS: ACTIVADO (F9)',
      'toast.fpsOff': '📊 MONITOR FPS: OCULTO',
      'toast.runReset': '⏱ SPEEDRUN COMPLETO REINICIADO (00:00.00)',
      'toast.lvlReset': '⏱ CRONÓMETRO DE NIVEL REINICIADO',

      // HUD y pantallas
      'hud.pts': 'PTS: {score}',
      'hud.armor': 'BLINDAJE {hp} / {max}',
      'hud.practice': 'PRÁCTICA IL',
      'hud.bossPrefix': 'JEFE DE SECTOR',
      'hud.midBossPrefix': 'SUB-JEFE INTERMEDIO',
      'title.sub1': 'Objetivo Final: Destruye los 4 nodos de TITAN-X, libera a tus compañeros y derroca al régimen',
      'title.sub2': 'Armas: Pistola [1] • Escopeta [2] • Plasma [3] • Cohetes [4] • Parry [F/RMB]',
      'title.records': '⏱ RÉCORD NIVEL: {stagePB}   |   RÉCORD CAMPAÑA (5 NIVELES): {campPB}',
      'title.bgmHint': '♪ BGM: {track}   (Usa ◀ / ▶ o A / D para elegir nivel)',
      'title.startHint': 'Haz CLIC o presiona ESPACIO para lanzar la misión',
      'pause.title': 'JUEGO EN PAUSA',
      'pause.body': '{code}: {name}\n♪ {track}\nUsa F1-F5 para saltar a otro nivel o R para reiniciar éste.',
      'pause.hint': 'Presiona P o ESC para continuar',
      'clear.title': '¡{code} COMPLETADA!',
      'clear.newPb': '  ★ ¡NUEVO RÉCORD!',
      'clear.lvlTime': 'Tiempo de nivel: {time}{delta}{pb}',
      'clear.campTotal': 'Tiempo acumulado de campaña: {time}',
      'clear.supplies': 'Puntos: {score}  •  Suministros: +50 HP y +8 Cohetes',
      'clear.next': 'Siguiente: {code} — {name}',
      'clear.hint': 'Presiona ESPACIO, ENTER o CLIC para avanzar al siguiente nivel',
      'over.title': '¡CAÍSTE EN COMBATE!',
      'over.body': 'Sector actual: {code} — {name}\nPuntuación alcanzada: {score}\n(Pulsa R para reiniciar nivel desde cero o ESC para volver al menú)',
      'over.hintCp': 'Presiona ESPACIO o ENTER para continuar desde el último CHECKPOINT',
      'over.hintRetry': 'Presiona ESPACIO o ENTER para reintentar esta misión',
      'vic.title': '¡CAMPAÑA COMPLETADA!',
      'vic.campLine': 'Tiempo Total Speedrun (5 Niveles): {time}{pb}',
      'vic.stageLine': 'Tiempo Misión Final: {time}{pb}',
      'vic.body': '¡Destruiste el Proyecto TITAN-X y derrocaste al régimen!\n{epilogue}\n{line}  •  Puntos: {score}',
      'vic.epilogue': 'La Ciudadela colapsa, tus compañeros están a salvo y las ciudades vuelven a ser libres.',
      'vic.hint': 'Presiona ESPACIO o ENTER para volver al menú principal',

      // Panel de configuración
      'set.btn': 'Config',
      'set.title': 'CONFIGURACIÓN',
      'set.saved': 'AUTO-GUARDADO',
      'set.bgm': 'Volumen Música (BGM)',
      'set.sfx': 'Volumen Efectos (SFX)',
      'set.mute': 'Silenciar Audio (M)',
      'set.shake': 'Vibración de Cámara',
      'set.particles': 'Partículas y Casquillos',
      'set.scanlines': 'Filtro Retro CRT',
      'set.splits': 'Mostrar Splits en HUD',
      'set.autoFire': 'Auto-Disparo Continuo',
      'set.fps': 'Monitor FPS (F9)',
      'set.story': 'Radio Narrativa',
      'hud.commsPrefix': '📡 VIPER COMMS',
      'set.touch': 'Controles Táctiles',
      'set.touchAuto': 'Auto',
      'set.touchOn': 'Activado',
      'set.touchOff': 'Oculto',
      'set.keysTitle': 'REMAPEO DE TECLAS',
      'set.keyLeft': 'Izquierda',
      'set.keyRight': 'Derecha',
      'set.keyJump': 'Saltar',
      'set.keyDown': 'Agachar',
      'set.keyShoot': 'Disparar',
      'set.keyParry': 'Parry',
      'set.keyWpn': 'Arma +',
      'set.clearPbs': 'Borrar PBs locales',
      'set.clearPbsConfirm': '¿Confirmar?',
      'set.clearPbsDone': 'PBs borrados',
      'set.reset': 'Restaurar valores',
      'hud.splitLabel': 'SPLIT',
      'hud.noHit': 'SIN DAÑO',
      'title.modeHint': 'Modo: [▲/▼ o clic en barra] {mode} — {desc}',
      'title.padHint': '🎮 Mando/Gamepad y táctil compatibles',
      'clear.brNext': 'Siguiente Jefe ({cur}/5): {name}',
      'vic.brTitle': '¡BOSS RUSH COMPLETADO!',
      'vic.brLine': 'Tiempo Boss Rush (5 Jefes): {time}{pb}',
      'game.parry': '+PARRY! +20 HP',
      'game.projBoost': 'IMPULSO PROYECTIL!',
      'game.hcLocked': '¡SOLO ESCOPETA! RESCATA ALIADO',
      'game.hcArsenal10s': '¡ARSENAL COMPLETO 10s!',
      'game.hcArsenalEnd': '¡TIEMPO AGOTADO: SOLO ESCOPETA!',
      'game.titanPhase2': '¡FASE II: NÚCLEO TITAN-X DESATADO!'
    },

    en: {
      // Top bar & controls
      'brand.badge': 'RUN & GUN',
      'ctrl.move': 'Move',
      'ctrl.jump': 'Jump',
      'ctrl.shoot': 'Shoot',
      'ctrl.parry': 'Parry',
      'ctrl.weapons': 'Weapons',
      'ctrl.resetLevel': 'Reset Stage',
      'ctrl.resetRun': 'Reset Run',
      'ctrl.stage': 'Stage',
      'ctrl.audio': 'Audio',
      'ctrl.space': 'Space',
      'ctrl.click': 'Click',

      // Leaderboard
      'lb.title': 'LEADERBOARD',
      'lb.statusOnline': 'GLOBAL LIVE',
      'lb.statusLocal': 'LOCAL MODE',
      'lb.nickLabel': 'Your Pilot',
      'lb.nickPlaceholder': 'Your alias...',
      'lb.nickOk': 'OK',
      'lb.tabCampaign': '5 STG.',
      'lb.colPilot': 'PILOT',
      'lb.colTime': 'TIME',
      'lb.colPts': 'PTS',
      'lb.hintDefault': 'Clear a mission to submit your speedrun time.',
      'lb.refresh': '↻ Refresh',
      'lb.empty': 'No times in {cat} yet. Be the first!',
      'lb.anon': 'Anonymous',
      'lb.pilotActive': 'Active pilot: {nick}',
      'lb.savedLocal': 'Saved locally: {time}',
      'lb.submitted': 'Submitted to global leaderboard! ({nick})',
      'lb.submitFail': 'Upload failed ({err})',
      'lb.offline': 'Offline ({err}). Showing local board.',
      'lb.errMinLen': 'Enter at least 2 characters.',
      'lb.errGeneric': 'Pick a unique alias (avoid generic names).',
      'lb.errNeedNick': 'Enter your pilot name to submit your run.',

      // Pilot modal
      'modal.badge': 'PILOT REGISTRATION',
      'modal.title': 'PILOT IDENTIFICATION',
      'modal.desc': 'Enter your callsign to appear on the <strong>Global Leaderboard</strong> before deployment.',
      'modal.placeholder': 'e.g. Kratos, Neo, Ace...',
      'modal.submit': 'CONFIRM & PLAY ▶',

      // Categories
      'cat.campaign': 'Campaign (5 Stages)',
      'cat.stage_1': 'Mission 01',
      'cat.stage_2': 'Mission 02',
      'cat.stage_3': 'Mission 03',
      'cat.stage_4': 'Mission 04',
      'cat.stage_5': 'Mission 05',
      'cat.bossrush': 'Boss Rush (5 Bosses)',

      // Game modes
      'mode.normal': 'NORMAL',
      'mode.hardcore': 'HARDCORE',
      'mode.bossrush': 'BOSS RUSH',
      'mode.descNormal': 'Standard campaign • 100 HP • Checkpoints enabled',
      'mode.descHardcore': '60 HP • No Checkpoints • Shotgun start • Allies = All Weapons 10s',
      'mode.descBossRush': 'All 5 Bosses back-to-back • Refills between fights',
      'lb.myRank': 'Your rank: #{rank} of {total}',
      'lb.myRankNone': 'No run yet ({total} entries)',
      'lb.errAliasTaken': 'Alias is protected by another pilot. Choose another.',
      'lb.errRateLimit': 'Wait a moment before submitting again.',
      'lb.errInvalidTime': 'Time rejected by server validation.',

      // Weapons
      'weapon.pistol': 'BLASTER',
      'weapon.shotgun': 'SHOTGUN',
      'weapon.plasma': 'PLASMA',
      'weapon.rocket': 'ROCKETS',
      'weapon.inf': '∞ INF',

      // Story / Prologue modal
      'lore.btnTitle': 'Story / Prologue (H)',
      'lore.badge': 'CLASSIFIED DOSSIER // IRON VIPER',
      'lore.title': 'THE TITAN-X BETRAYAL',
      'lore.p1': 'An engineer uncovers that Project TITAN-X, built for the government, is in truth a weapon designed to control the population.',
      'lore.p2': 'Betrayed and exiled, he returns years later as IRON VIPER, determined to turn his own project against the corrupt regime.',
      'lore.p3': 'Infiltrate 4 strategic sectors, shatter the Titan Citadel power nodes, and free your former squadmates to reclaim freedom and exact your revenge.',
      'lore.close': 'UNDERSTOOD — DEPLOY ▶',

      // Stages
      'stage.1.code': 'MISSION 01',
      'stage.1.name': 'OUTER PERIMETER',
      'stage.1.sub': 'Long-range landing assault through the cyber-industrial harbor',
      'stage.1.brief': 'Years after the betrayal, you return as IRON VIPER. Breach the harbor, free your team, and take down Guardian MK-I.',
      'stage.1.mid': 'Centurion Gunship blocking the inner bulkhead. Take it down!',
      'stage.1.boss': 'Harbor battery GUARDIAN MK-I online. Breach the perimeter!',
      'stage.1.clear': '1st power node down: underground access to the regime reactors is open.',
      'stage.2.code': 'MISSION 02',
      'stage.2.name': 'TOXIC REFINERY',
      'stage.2.sub': 'Cross chemical plants, acid trenches, and underground reactors',
      'stage.2.brief': 'The government stole your blueprints to build VIPER-OMEGA. Sabotage the reactors and scrap it.',
      'stage.2.mid': 'Hydra-X chemical tank ahead. Watch out for acid bursts.',
      'stage.2.boss': 'Stolen prototype VIPER-OMEGA online! Show it who designed this tech.',
      'stage.2.clear': '2nd power node purged: ascending toward the orbital Skybridge.',
      'stage.3.code': 'MISSION 03',
      'stage.3.name': 'SKYBRIDGE HIGHWAY',
      'stage.3.sub': 'High-altitude offensive across suspended orbital catwalks',
      'stage.3.brief': 'Skyway to the Titan Citadel. Rescue your former squadmates and shoot down VALKYRIE-7.',
      'stage.3.mid': 'Kestrel Interceptor patrolling the bridge. Hold your footing.',
      'stage.3.boss': 'VALKYRIE-7 locking orbital laser. Parry its homing missiles!',
      'stage.3.clear': '3rd power node felled: skyway cleared toward the government war Foundry.',
      'stage.4.code': 'MISSION 04',
      'stage.4.name': 'ARSENAL FOUNDRY',
      'stage.4.sub': 'Breach the fortified lines of the heavy war megafactory',
      'stage.4.brief': 'They build population-control mechs here. Wreck the furnaces and crush VULCAN-REX.',
      'stage.4.mid': 'Cerberus Crusher guarding the assembly lines.',
      'stage.4.boss': 'Thermal spike! VULCAN-REX defends the final Titan Citadel node.',
      'stage.4.clear': '4th power node shattered: Titan Citadel shields collapsed. Time to settle the score.',
      'stage.5.code': 'FINAL MISSION',
      'stage.5.name': 'TITAN CITADEL',
      'stage.5.sub': 'All-out assault straight to the central core of Project TITAN-X',
      'stage.5.brief': 'FINAL OBJECTIVE: Storm the Titan Citadel and destroy your own project to free the cities.',
      'stage.5.mid': 'Nemesis Enforcer guards the central chamber before Project TITAN-X.',
      'stage.5.boss': 'PROJECT TITAN-X ahead. Topple the corrupt regime and claim your vengeance!',
      'stage.5.clear': 'Project TITAN-X annihilated.',

      // In-game events & popups
      'game.noAmmo': 'OUT OF AMMO',
      'game.rocketsEmpty': 'ROCKETS DEPLETED',
      'game.critHit': 'CRITICAL HIT -{dmg}!',
      'game.destroyed': '+{pts} {name} DESTROYED!',
      'game.respawnCp': 'CHECKPOINT RESPAWN!',
      'game.midAlert': 'MID-BOSS: {name}!',
      'game.bossAlert': 'WARNING: {name}!',
      'game.thanks': 'SQUAD SAVED! +400',
      'game.sos': 'SOS!',
      'game.cpActive': 'ACTIVE',
      'game.cpControl': 'CHECK',
      'game.cpPopup': '{label} (+30 HP)!',
      'game.pickupHealth': '+MEDKIT',
      'game.pickupHealthDrop': '+HP',
      'game.pickupRockets': '+6 ROCKETS',
      'game.pickupOverdrive': 'OVERDRIVE x1.5!',
      'game.tagHealth': '+HP',
      'game.tagRockets': 'ROCKETS',
      'game.tagOverdrive': 'FURY',

      // System toasts
      'toast.muted': '🔇 AUDIO MUTED',
      'toast.unmuted': '🔊 AUDIO ON ({vol}%)',
      'toast.bgmVol': '♪ BGM VOLUME: {vol}%',
      'toast.fpsOn': '📊 FPS MONITOR: ON (F9)',
      'toast.fpsOff': '📊 FPS MONITOR: OFF',
      'toast.runReset': '⏱ FULL SPEEDRUN RESET (00:00.00)',
      'toast.lvlReset': '⏱ STAGE TIMER RESET',

      // HUD & overlays
      'hud.pts': 'PTS: {score}',
      'hud.armor': 'ARMOR {hp} / {max}',
      'hud.practice': 'IL PRACTICE',
      'hud.bossPrefix': 'SECTOR BOSS',
      'hud.midBossPrefix': 'MID-STAGE BOSS',
      'title.sub1': 'Final Objective: Destroy all 4 TITAN-X nodes, free your squadmates & overthrow the regime',
      'title.sub2': 'Weapons: Blaster [1] • Shotgun [2] • Plasma [3] • Rockets [4] • Parry [F/RMB]',
      'title.records': '⏱ STAGE PB: {stagePB}   |   CAMPAIGN PB (5 STAGES): {campPB}',
      'title.bgmHint': '♪ BGM: {track}   (Use ◀ / ▶ or A / D to select stage)',
      'title.startHint': 'CLICK or press SPACE to launch mission',
      'pause.title': 'GAME PAUSED',
      'pause.body': '{code}: {name}\n♪ {track}\nPress F1-F5 to jump to another stage or R to restart this one.',
      'pause.hint': 'Press P or ESC to resume',
      'clear.title': '{code} CLEARED!',
      'clear.newPb': '  ★ NEW RECORD!',
      'clear.lvlTime': 'Stage time: {time}{delta}{pb}',
      'clear.campTotal': 'Total campaign time: {time}',
      'clear.supplies': 'Score: {score}  •  Supplies: +50 HP & +8 Rockets',
      'clear.next': 'Next up: {code} — {name}',
      'clear.hint': 'Press SPACE, ENTER, or CLICK for next stage',
      'over.title': 'MIA IN ACTION!',
      'over.body': 'Current sector: {code} — {name}\nScore reached: {score}\n(Press R to restart stage from start or ESC for main menu)',
      'over.hintCp': 'Press SPACE or ENTER to continue from last CHECKPOINT',
      'over.hintRetry': 'Press SPACE or ENTER to retry this mission',
      'vic.title': 'CAMPAIGN COMPLETE!',
      'vic.campLine': 'Total Speedrun Time (5 Stages): {time}{pb}',
      'vic.stageLine': 'Final Mission Time: {time}{pb}',
      'vic.body': 'You destroyed Project TITAN-X and toppled the regime!\n{epilogue}\n{line}  •  Score: {score}',
      'vic.epilogue': 'The Citadel collapses, your squadmates are safe, and the cities are free once more.',
      'vic.hint': 'Press SPACE or ENTER to return to main menu',

      // Settings dropdown
      'set.btn': 'Settings',
      'set.title': 'SETTINGS',
      'set.saved': 'AUTO-SAVED',
      'set.bgm': 'Music Volume (BGM)',
      'set.sfx': 'Effects Volume (SFX)',
      'set.mute': 'Mute Audio (M)',
      'set.shake': 'Screen Shake',
      'set.particles': 'Particles & Shells',
      'set.scanlines': 'Retro CRT Scanlines',
      'set.splits': 'Show HUD Splits',
      'set.autoFire': 'Continuous Auto-Fire',
      'set.fps': 'FPS Monitor (F9)',
      'set.story': 'Story Radio Comms',
      'hud.commsPrefix': '📡 VIPER COMMS',
      'set.touch': 'Touch Controls',
      'set.touchAuto': 'Auto',
      'set.touchOn': 'Always On',
      'set.touchOff': 'Hidden',
      'set.keysTitle': 'KEYBINDINGS',
      'set.keyLeft': 'Move Left',
      'set.keyRight': 'Move Right',
      'set.keyJump': 'Jump',
      'set.keyDown': 'Crouch / Drop',
      'set.keyShoot': 'Shoot',
      'set.keyParry': 'Parry',
      'set.keyWpn': 'Next Weapon',
      'set.clearPbs': 'Clear Local PBs',
      'set.clearPbsConfirm': 'Confirm?',
      'set.clearPbsDone': 'PBs Cleared',
      'set.reset': 'Reset Defaults',
      'hud.splitLabel': 'SPLIT',
      'hud.noHit': 'NO-HIT',
      'title.modeHint': 'Mode: [▲/▼] {mode} — {desc}',
      'title.padHint': '🎮 Gamepad & touch supported',
      'clear.brNext': 'Next Boss ({cur}/5): {name}',
      'vic.brTitle': 'BOSS RUSH COMPLETE!',
      'vic.brLine': 'Boss Rush Time (5 Bosses): {time}{pb}',
      'game.parry': '+PARRY! +20 HP',
      'game.projBoost': 'PROJECTILE BOOST!',
      'game.hcLocked': 'SHOTGUN ONLY! FREE AN ALLY',
      'game.hcArsenal10s': 'FULL ARSENAL 10s!',
      'game.hcArsenalEnd': 'TIME UP: SHOTGUN ONLY!',
      'game.titanPhase2': 'PHASE II: TITAN-X CORE UNLEASHED!'
    }
  };

  let currentLang = 'es';
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'es') {
      currentLang = saved;
    }
  } catch (_) {}

  const listeners = new Set();

  function t(key, vars = null) {
    const table = DICT[currentLang] || DICT.es;
    let str = table[key] !== undefined ? table[key] : (DICT.es[key] !== undefined ? DICT.es[key] : key);
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        str = str.replaceAll(`{${k}}`, String(v));
      }
    }
    return str;
  }

  function applyDOM() {
    document.documentElement.lang = currentLang;

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      el.textContent = t(key);
    });

    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const key = el.getAttribute('data-i18n-html');
      el.innerHTML = t(key);
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      el.setAttribute('placeholder', t(key));
    });

    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const key = el.getAttribute('data-i18n-title');
      el.setAttribute('title', t(key));
    });

    const toggleBtn = document.getElementById('langToggleBtn');
    if (toggleBtn) {
      const esSpan = toggleBtn.querySelector('[data-lang="es"]');
      const enSpan = toggleBtn.querySelector('[data-lang="en"]');
      if (esSpan) esSpan.classList.toggle('active', currentLang === 'es');
      if (enSpan) enSpan.classList.toggle('active', currentLang === 'en');
    }
  }

  function setLang(lang) {
    if (lang !== 'es' && lang !== 'en') return currentLang;
    currentLang = lang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, currentLang);
    } catch (_) {}
    applyDOM();
    listeners.forEach((fn) => {
      try { fn(currentLang); } catch (_) {}
    });
    return currentLang;
  }

  function toggleLang() {
    return setLang(currentLang === 'es' ? 'en' : 'es');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const toggleBtn = document.getElementById('langToggleBtn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        toggleLang();
        toggleBtn.blur();
      });
    }
    applyDOM();
  });

  window.I18N = {
    t,
    getLang: () => currentLang,
    setLang,
    toggleLang,
    applyDOM,
    onChange(fn) {
      listeners.add(fn);
    }
  };
})();
