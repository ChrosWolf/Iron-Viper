// Cargador centralizado de sprites Pixel-Art gratuitos (Colección Warped CC0 por Ansimuz)
(() => {
  const manifest = {
    bgSky: 'assets/bg_sky.png',
    bgFar: 'assets/bg_far.png',
    bgNear: 'assets/bg_near.png',
    carPolice: 'assets/car_police.png',
    carRed: 'assets/car_red.png',
    carYellow: 'assets/car_yellow.png',

    tileset: 'assets/tileset.png',
    block1: 'assets/block1.png',
    block4: 'assets/block4.png',
    catwalk: 'assets/catwalk.png',
    acid: 'assets/acid.png',
    antenna: 'assets/antenna.png',
    neon1: 'assets/neon1.png',
    neon2: 'assets/neon2.png',
    crateBox: 'assets/crate_box.png',

    playerIdle: 'assets/player_idle.png',
    playerStand: 'assets/player_stand.png',
    playerRun: 'assets/player_run.png',
    playerRunShoot: 'assets/player_run_shoot.png',
    playerJump: 'assets/player_jump.png',
    playerDuck: 'assets/player_duck.png',
    playerShootUp: 'assets/player_shoot_up.png',
    playerHurt: 'assets/player_hurt.png',

    drone: 'assets/drone.png',
    turret: 'assets/turret.png',
    boss: 'assets/boss.png',
    bossThrust: 'assets/boss_thrust.png',

    shotBlaster: 'assets/shot_blaster.png',
    shotHit: 'assets/shot_hit.png',
    shotPlasma: 'assets/shot_plasma.png',
    fxCharged: 'assets/fx_charged.png',
    enemyShot: 'assets/enemy_shot.png',
    explosion: 'assets/explosion.png',
    explosionBig: 'assets/explosion_big.png',
    explosionEnemy: 'assets/explosion_enemy.png',
    powerupOrb: 'assets/powerup_orb.png',
    energyOrb: 'assets/energy_orb.png',
    flame: 'assets/flame.png'
  };

  for (let i = 1; i <= 3; i++) manifest[`copIdle${i}`] = `assets/cop_idle_${i}.png`;
  for (let i = 1; i <= 10; i++) manifest[`copRun${i}`] = `assets/cop_run_${i}.png`;
  for (let i = 1; i <= 2; i++) manifest[`eggIdle${i}`] = `assets/egg_idle_${i}.png`;
  for (let i = 1; i <= 4; i++) manifest[`eggShoot${i}`] = `assets/egg_shoot_${i}.png`;

  const images = {};
  const keys = Object.keys(manifest);
  const readyCallbacks = [];
  let loadedCount = 0;

  function checkAllLoaded() {
    if (loadedCount >= keys.length) {
      while (readyCallbacks.length > 0) {
        const fn = readyCallbacks.shift();
        try { fn(); } catch (_) {}
      }
    }
  }

  keys.forEach((key) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      loadedCount++;
      checkAllLoaded();
    };
    img.onerror = () => {
      loadedCount++;
      checkAllLoaded();
    };
    img.src = manifest[key];
    images[key] = img;
  });

  window.ASSETS = {
    images,
    isReady(key) {
      const img = images[key];
      return Boolean(img && img.complete && img.naturalWidth > 0);
    },
    progress() {
      return keys.length === 0 ? 1 : loadedCount / keys.length;
    },
    onAllLoaded(fn) {
      if (typeof fn !== 'function') return;
      if (loadedCount >= keys.length) {
        try { fn(); } catch (_) {}
      } else {
        readyCallbacks.push(fn);
      }
    }
  };
})();
