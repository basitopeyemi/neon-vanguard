import { SoundEngine } from './audio.js';
import {
  CyberBackground,
  Player,
  Bullet,
  Enemy,
  Boss,
  PowerUp,
  Gem,
  Particle,
  FloatingText,
  Shockwave,
} from './entities.js';

const STORAGE_KEY = 'neon_vanguard_save_v1';

class NeonVanguardGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.sound = new SoundEngine();

    // UI elements
    this.ui = {
      hud: document.getElementById('hud'),
      score: document.getElementById('hud-score'),
      comboWrap: document.getElementById('combo-wrap'),
      comboBadge: document.getElementById('hud-combo'),
      comboBar: document.getElementById('combo-bar'),
      wave: document.getElementById('hud-wave'),
      weapon: document.getElementById('hud-weapon'),
      lives: document.getElementById('hud-lives'),
      bossWrap: document.getElementById('boss-bar-wrap'),
      bossName: document.getElementById('boss-name'),
      bossHpPct: document.getElementById('boss-hp-pct'),
      bossFill: document.getElementById('boss-bar-fill'),
      banner: document.getElementById('banner'),
      bannerSub: document.getElementById('banner-sub'),
      bannerTitle: document.getElementById('banner-title'),
      btnEmp: document.getElementById('btn-emp'),
      empPct: document.getElementById('emp-pct'),
      screenStart: document.getElementById('screen-start'),
      screenPause: document.getElementById('screen-pause'),
      screenGameOver: document.getElementById('screen-gameover'),
      screenInstall: document.getElementById('screen-install'),
      startBestScore: document.getElementById('start-best-score'),
      startBestWave: document.getElementById('start-best-wave'),
      goScore: document.getElementById('go-score'),
      goWave: document.getElementById('go-wave'),
      goBest: document.getElementById('go-best'),
      newRecordBadge: document.getElementById('new-record-badge'),
      btnSound: document.getElementById('btn-sound'),
      btnHaptics: document.getElementById('btn-haptics'),
      btnInstall: document.getElementById('btn-install'),
    };

    // Persistent save
    this.save = this.loadSave();
    this.sound.soundEnabled = this.save.sound;
    this.sound.hapticsEnabled = this.save.haptics;

    // Dimensions
    this.w = 390;
    this.h = 844;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.bg = new CyberBackground(this.w, this.h);

    // State
    this.state = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'
    this.player = new Player(this.w / 2, this.h * 0.78, this.save.skin);
    this.bullets = [];
    this.enemies = [];
    this.boss = null;
    this.powerUps = [];
    this.gems = [];
    this.particles = [];
    this.texts = [];
    this.shockwaves = [];

    this.score = 0;
    this.wave = 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.empCharge = 0; // 0..100
    this.shakeTime = 0;
    this.shakeMag = 0;

    // Wave spawner
    this.waveQueue = [];
    this.spawnTimer = 0;
    this.waveClearDelay = 0;
    this.bannerTimer = 0;

    // Input
    this.pointerActive = false;
    this.activePointerId = null;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.keys = new Set();

    // PWA install prompt
    this.deferredInstallPrompt = null;

    this.resize();
    this.bindEvents();
    this.syncMenuUI();
    this.registerServiceWorker();

    this.lastFrame = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          bestScore: Number(parsed.bestScore) || 0,
          bestWave: Number(parsed.bestWave) || 1,
          skin: parsed.skin || 'cyan',
          sound: parsed.sound !== false,
          haptics: parsed.haptics !== false,
        };
      }
    } catch (_) {}
    return { bestScore: 0, bestWave: 1, skin: 'cyan', sound: true, haptics: true };
  }

  persistSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.save));
    } catch (_) {}
  }

  resize() {
    const app = document.getElementById('app');
    const rect = app.getBoundingClientRect();
    this.w = Math.max(300, Math.floor(rect.width));
    this.h = Math.max(480, Math.floor(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.floor(this.w * this.dpr);
    this.canvas.height = Math.floor(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.bg.resize(this.w, this.h);

    if (this.state === 'menu') {
      this.player.x = this.w / 2;
      this.player.y = this.h * 0.78;
      this.player.targetX = this.player.x;
      this.player.targetY = this.player.y;
    }
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());

    // Auto-pause if app goes to background on mobile
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') {
        this.pauseGame();
      }
    });

    // Pointer (touch + mouse) drag-to-move
    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing') return;
      this.sound.unlock();
      this.canvas.setPointerCapture(e.pointerId);
      const pos = getPos(e);
      this.pointerActive = true;
      this.activePointerId = e.pointerId;
      this.lastPointerX = pos.x;
      this.lastPointerY = pos.y;
      // Gently glide toward touch point if tapped far away (with thumb offset so finger doesn't hide ship)
      if (e.pointerType === 'touch') {
        this.player.targetX = pos.x;
        this.player.targetY = Math.max(84, pos.y - 46);
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.pointerActive || e.pointerId !== this.activePointerId || this.state !== 'playing') {
        return;
      }
      const pos = getPos(e);
      const dx = pos.x - this.lastPointerX;
      const dy = pos.y - this.lastPointerY;
      this.lastPointerX = pos.x;
      this.lastPointerY = pos.y;
      // 1:1 relative drag feels crisp and responsive on mobile
      this.player.targetX += dx * 1.12;
      this.player.targetY += dy * 1.12;
    });

    const endPointer = (e) => {
      if (e.pointerId === this.activePointerId) {
        this.pointerActive = false;
        this.activePointerId = null;
      }
    };
    this.canvas.addEventListener('pointerup', endPointer);
    this.canvas.addEventListener('pointercancel', endPointer);

    // Keyboard support for desktop testing
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'Space' && this.state === 'playing') {
        e.preventDefault();
        this.triggerEmp();
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.state === 'playing') this.pauseGame();
        else if (this.state === 'paused') this.resumeGame();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    // Menu & HUD buttons
    document.getElementById('btn-play').addEventListener('click', () => {
      this.sound.unlock();
      this.startGame();
    });
    document.getElementById('btn-pause').addEventListener('click', () => this.pauseGame());
    document.getElementById('btn-resume').addEventListener('click', () => this.resumeGame());
    document.getElementById('btn-restart-pause').addEventListener('click', () => this.startGame());
    document.getElementById('btn-quit').addEventListener('click', () => this.goToMenu());
    document.getElementById('btn-retry').addEventListener('click', () => this.startGame());
    document.getElementById('btn-go-menu').addEventListener('click', () => this.goToMenu());
    this.ui.btnEmp.addEventListener('click', () => this.triggerEmp());

    // Skin selector
    document.querySelectorAll('.skin-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const skin = btn.dataset.skin;
        this.save.skin = skin;
        this.player.setSkin(skin);
        this.persistSave();
        this.syncMenuUI();
      });
    });

    // Audio & haptics toggles
    this.ui.btnSound.addEventListener('click', () => {
      this.sound.unlock();
      this.save.sound = !this.save.sound;
      this.sound.soundEnabled = this.save.sound;
      this.persistSave();
      this.syncMenuUI();
    });
    this.ui.btnHaptics.addEventListener('click', () => {
      this.save.haptics = !this.save.haptics;
      this.sound.hapticsEnabled = this.save.haptics;
      if (this.save.haptics) this.sound.vibrate(15);
      this.persistSave();
      this.syncMenuUI();
    });

    // Install guide modal
    document.getElementById('btn-ios-guide').addEventListener('click', () => {
      this.ui.screenInstall.classList.remove('hidden');
    });
    document.getElementById('btn-close-install').addEventListener('click', () => {
      this.ui.screenInstall.classList.add('hidden');
    });

    // Native PWA install prompt (Android / Chrome / Edge)
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      this.ui.btnInstall.classList.remove('hidden');
    });

    this.ui.btnInstall.addEventListener('click', async () => {
      if (!this.deferredInstallPrompt) return;
      this.deferredInstallPrompt.prompt();
      await this.deferredInstallPrompt.userChoice;
      this.deferredInstallPrompt = null;
      this.ui.btnInstall.classList.add('hidden');
    });

    window.addEventListener('appinstalled', () => {
      this.deferredInstallPrompt = null;
      this.ui.btnInstall.classList.add('hidden');
    });
  }

  registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
  }

  syncMenuUI() {
    this.ui.startBestScore.textContent = this.save.bestScore.toLocaleString();
    this.ui.startBestWave.textContent = String(this.save.bestWave);
    this.ui.btnSound.textContent = this.save.sound ? '🔊 SFX: ON' : '🔇 SFX: OFF';
    this.ui.btnSound.setAttribute('aria-pressed', String(this.save.sound));
    this.ui.btnHaptics.textContent = this.save.haptics ? '📳 HAPTICS: ON' : '📴 HAPTICS: OFF';
    this.ui.btnHaptics.setAttribute('aria-pressed', String(this.save.haptics));
    document.querySelectorAll('.skin-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.skin === this.save.skin);
    });
  }

  startGame() {
    this.state = 'playing';
    this.score = 0;
    this.wave = 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.empCharge = 35;
    this.shakeTime = 0;

    this.bullets = [];
    this.enemies = [];
    this.boss = null;
    this.powerUps = [];
    this.gems = [];
    this.particles = [];
    this.texts = [];
    this.shockwaves = [];

    this.player = new Player(this.w / 2, this.h * 0.78, this.save.skin);

    this.ui.screenStart.classList.add('hidden');
    this.ui.screenPause.classList.add('hidden');
    this.ui.screenGameOver.classList.add('hidden');
    this.ui.hud.classList.remove('hidden');

    this.startWave(1);
    this.updateHUD();
  }

  pauseGame() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.pointerActive = false;
    this.ui.screenPause.classList.remove('hidden');
  }

  resumeGame() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.ui.screenPause.classList.add('hidden');
    this.lastFrame = performance.now();
  }

  goToMenu() {
    this.state = 'menu';
    this.pointerActive = false;
    this.ui.hud.classList.add('hidden');
    this.ui.screenPause.classList.add('hidden');
    this.ui.screenGameOver.classList.add('hidden');
    this.ui.screenStart.classList.remove('hidden');
    this.syncMenuUI();
  }

  gameOver() {
    this.state = 'gameover';
    this.pointerActive = false;
    const isNewRecord = this.score > this.save.bestScore;
    if (isNewRecord) this.save.bestScore = this.score;
    if (this.wave > this.save.bestWave) this.save.bestWave = this.wave;
    this.persistSave();

    this.ui.goScore.textContent = this.score.toLocaleString();
    this.ui.goWave.textContent = String(this.wave);
    this.ui.goBest.textContent = this.save.bestScore.toLocaleString();
    this.ui.newRecordBadge.classList.toggle('hidden', !isNewRecord);
    this.ui.screenGameOver.classList.remove('hidden');
  }

  showBanner(sub, title, isBoss = false) {
    this.ui.bannerSub.textContent = sub;
    this.ui.bannerTitle.textContent = title;
    this.ui.banner.classList.toggle('boss-alert', isBoss);
    this.ui.banner.classList.remove('hidden');
    this.bannerTimer = isBoss ? 2.4 : 1.7;
  }

  startWave(waveNum) {
    this.wave = waveNum;
    this.waveQueue = [];
    this.waveClearDelay = 0;

    if (waveNum % 5 === 0) {
      // Boss Wave!
      this.boss = new Boss(waveNum, this.w);
      this.showBanner('WARNING // BOSS DETECTED', this.boss.name, true);
      this.sound.playBossWarning();
      this.ui.bossWrap.classList.remove('hidden');
      this.ui.bossName.textContent = this.boss.name;
      return;
    }

    this.ui.bossWrap.classList.add('hidden');
    this.showBanner('SECTOR ENGAGED', `WAVE ${waveNum}`, false);

    const totalEnemies = 8 + waveNum * 3;
    for (let i = 0; i < totalEnemies; i++) {
      const r = Math.random();
      let type = 'scout';
      if (waveNum >= 3 && r < 0.16) type = 'heavy';
      else if (waveNum >= 2 && r < 0.45) type = 'interceptor';
      else if (r < 0.72) type = 'striker';
      this.waveQueue.push(type);
    }
    this.spawnTimer = 0.65;
  }

  firePlayerWeapons() {
    const p = this.player;
    const baseRate = p.overdriveTimer > 0 ? 0.085 : 0.155;
    if (p.fireCooldown > 0) return;
    p.fireCooldown = baseRate;

    const col = p.overdriveTimer > 0 ? '#ffd166' : p.skin.bullet;
    const speed = -640;

    if (p.weaponLevel === 1) {
      this.bullets.push(new Bullet(p.x, p.y - 22, 0, speed, col, 1));
    } else if (p.weaponLevel === 2) {
      this.bullets.push(new Bullet(p.x - 10, p.y - 16, 0, speed, col, 1));
      this.bullets.push(new Bullet(p.x + 10, p.y - 16, 0, speed, col, 1));
    } else if (p.weaponLevel === 3) {
      this.bullets.push(new Bullet(p.x, p.y - 24, 0, speed, col, 1.15));
      this.bullets.push(new Bullet(p.x - 12, p.y - 14, -95, speed * 0.96, col, 1));
      this.bullets.push(new Bullet(p.x + 12, p.y - 14, 95, speed * 0.96, col, 1));
    } else {
      // Level 4: Hyper Spread + Dual Center
      this.bullets.push(new Bullet(p.x - 7, p.y - 22, 0, speed * 1.05, col, 1.2));
      this.bullets.push(new Bullet(p.x + 7, p.y - 22, 0, speed * 1.05, col, 1.2));
      this.bullets.push(new Bullet(p.x - 15, p.y - 12, -135, speed * 0.94, col, 1));
      this.bullets.push(new Bullet(p.x + 15, p.y - 12, 135, speed * 0.94, col, 1));
    }

    this.sound.playShot(p.weaponLevel);
  }

  triggerEmp() {
    if (this.state !== 'playing' || this.empCharge < 100) return;
    this.empCharge = 0;
    this.sound.playEmp();
    this.addShake(12, 0.35);
    this.shockwaves.push(new Shockwave(this.player.x, this.player.y, Math.max(this.w, this.h) * 0.85, '#00f0ff'));

    // Clear all enemy bullets
    for (const b of this.bullets) {
      if (b.fromEnemy) {
        b.dead = true;
        this.spawnParticles(b.x, b.y, '#00f0ff', 4);
      }
    }

    // Massive damage to all enemies
    for (const e of this.enemies) {
      e.hp -= 12;
      e.hitFlash = 0.14;
      if (e.hp <= 0) {
        this.destroyEnemy(e);
      }
    }

    // Damage boss
    if (this.boss && !this.boss.dead) {
      this.boss.hp -= 28;
      this.boss.hitFlash = 0.16;
      this.texts.push(new FloatingText(this.boss.x, this.boss.y, 'EMP -28', '#00f0ff', 18));
      if (this.boss.hp <= 0) {
        this.destroyBoss();
      }
    }

    this.updateHUD();
  }

  addShake(mag, duration) {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  spawnParticles(x, y, color, count = 12, speed = 170) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      this.particles.push(
        new Particle(x, y, Math.cos(a) * spd, Math.sin(a) * spd, color, 2 + Math.random() * 2.5, 0.25 + Math.random() * 0.35)
      );
    }
  }

  addScore(basePoints, x, y, label = null) {
    const gained = Math.round(basePoints * this.combo);
    this.score += gained;
    this.combo = Math.min(8, this.combo + 0.25);
    this.comboTimer = 3.2;
    this.empCharge = Math.min(100, this.empCharge + 4.5);
    this.texts.push(new FloatingText(x, y, label || `+${gained}`, this.combo >= 4 ? '#ffd166' : '#ffffff', 13));
  }

  destroyEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    const isHeavy = e.type === 'heavy';
    this.sound.playExplosion(isHeavy);
    this.addShake(isHeavy ? 8 : 3.5, isHeavy ? 0.2 : 0.1);
    this.spawnParticles(e.x, e.y, e.color, isHeavy ? 26 : 14, isHeavy ? 220 : 160);
    this.addScore(e.score, e.x, e.y);

    // Drop gems
    const gemCount = isHeavy ? 3 : 1;
    for (let i = 0; i < gemCount; i++) {
      this.gems.push(new Gem(e.x, e.y, 40));
    }

    // Chance to drop power-up
    const dropChance = isHeavy ? 0.45 : 0.11;
    if (Math.random() < dropChance) {
      const r = Math.random();
      let kind = 'weapon';
      if (this.player.lives < 3 && r < 0.28) kind = 'heal';
      else if (r < 0.52 && this.player.weaponLevel < 4) kind = 'weapon';
      else if (r < 0.78 && !this.player.shield) kind = 'shield';
      else kind = 'overdrive';
      this.powerUps.push(new PowerUp(e.x, e.y, kind));
    }
  }

  destroyBoss() {
    if (!this.boss || this.boss.dead) return;
    const b = this.boss;
    b.dead = true;
    this.sound.playExplosion(true);
    this.addShake(16, 0.55);
    this.shockwaves.push(new Shockwave(b.x, b.y, 260, '#ff2a85'));
    this.spawnParticles(b.x, b.y, '#ff2a85', 45, 290);
    this.spawnParticles(b.x, b.y, '#ffd166', 35, 240);
    this.addScore(b.score, b.x, b.y, `BOSS DOWN +${Math.round(b.score * this.combo)}`);

    // Jackpot drops
    for (let i = 0; i < 10; i++) {
      this.gems.push(new Gem(b.x + (Math.random() - 0.5) * 60, b.y + (Math.random() - 0.5) * 40, 80));
    }
    this.powerUps.push(new PowerUp(b.x - 24, b.y, 'weapon'));
    this.powerUps.push(new PowerUp(b.x + 24, b.y, 'heal'));

    // Clear remaining enemy bullets
    for (const bullet of this.bullets) {
      if (bullet.fromEnemy) bullet.dead = true;
    }

    this.boss = null;
    this.ui.bossWrap.classList.add('hidden');
    this.waveClearDelay = 2.0;
  }

  damagePlayer() {
    const p = this.player;
    if (p.invulnTimer > 0) return;

    if (p.shield) {
      p.shield = false;
      p.invulnTimer = 1.2;
      this.sound.playExplosion(false);
      this.addShake(7, 0.2);
      this.shockwaves.push(new Shockwave(p.x, p.y, 90, '#06ffa5'));
      this.spawnParticles(p.x, p.y, '#06ffa5', 20, 190);
      this.texts.push(new FloatingText(p.x, p.y - 24, 'SHIELD BROKEN', '#06ffa5', 14));
      return;
    }

    p.lives -= 1;
    p.weaponLevel = Math.max(1, p.weaponLevel - 1);
    p.invulnTimer = 1.8;
    this.combo = 1;
    this.comboTimer = 0;
    this.sound.playPlayerDamage();
    this.addShake(11, 0.3);
    this.spawnParticles(p.x, p.y, '#ff2a85', 26, 210);
    this.updateHUD();

    if (p.lives <= 0) {
      this.sound.playExplosion(true);
      this.shockwaves.push(new Shockwave(p.x, p.y, 180, '#ff2a85'));
      this.gameOver();
    }
  }

  collectPowerUp(pu) {
    pu.dead = true;
    this.sound.playPowerUp();
    const p = this.player;

    if (pu.kind === 'weapon') {
      if (p.weaponLevel < 4) {
        p.weaponLevel++;
        this.texts.push(new FloatingText(p.x, p.y - 24, `WEAPON LVL ${p.weaponLevel}`, '#00f0ff', 14));
      } else {
        this.addScore(500, p.x, p.y - 24, 'MAX WEAPON +500');
      }
    } else if (pu.kind === 'shield') {
      p.shield = true;
      this.texts.push(new FloatingText(p.x, p.y - 24, 'SHIELD ONLINE', '#06ffa5', 14));
    } else if (pu.kind === 'overdrive') {
      p.overdriveTimer = 7.0;
      this.texts.push(new FloatingText(p.x, p.y - 24, 'OVERDRIVE!', '#ffd166', 15));
    } else if (pu.kind === 'heal') {
      if (p.lives < p.maxLives) {
        p.lives++;
        this.texts.push(new FloatingText(p.x, p.y - 24, '+1 HULL', '#ff2a85', 14));
      } else {
        this.addScore(400, p.x, p.y - 24, 'FULL HULL +400');
      }
    }
    this.updateHUD();
  }

  updateHUD() {
    this.ui.score.textContent = this.score.toLocaleString();
    this.ui.wave.textContent = `WAVE ${this.wave}`;
    this.ui.weapon.textContent = this.player.overdriveTimer > 0 ? 'OVERDRIVE' : `LVL ${this.player.weaponLevel}`;

    // Combo
    if (this.combo >= 1.5 && this.comboTimer > 0) {
      this.ui.comboWrap.classList.remove('hidden');
      this.ui.comboBadge.textContent = `x${Math.floor(this.combo)}`;
      this.ui.comboBar.style.width = `${Math.max(0, (this.comboTimer / 3.2) * 100)}%`;
    } else {
      this.ui.comboWrap.classList.add('hidden');
    }

    // Lives
    let heartsHtml = '';
    const slots = Math.max(3, this.player.lives);
    for (let i = 0; i < slots; i++) {
      heartsHtml += `<span class="heart ${i >= this.player.lives ? 'lost' : ''}">♥</span>`;
    }
    this.ui.lives.innerHTML = heartsHtml;

    // EMP button
    const pct = Math.floor(this.empCharge);
    this.ui.empPct.textContent = pct >= 100 ? 'READY' : `${pct}%`;
    const ready = pct >= 100;
    this.ui.btnEmp.disabled = !ready;
    this.ui.btnEmp.classList.toggle('ready', ready);

    // Boss bar
    if (this.boss && !this.boss.dead) {
      const hpPct = Math.max(0, Math.ceil((this.boss.hp / this.boss.maxHp) * 100));
      this.ui.bossHpPct.textContent = `${hpPct}%`;
      this.ui.bossFill.style.width = `${hpPct}%`;
    }
  }

  update(dt) {
    this.bg.update(dt, this.state === 'playing' ? (this.boss ? 1.5 : 1.1) : 0.45);

    if (this.state !== 'playing') {
      // Idle hover animation on menu
      if (this.state === 'menu') {
        this.player.thrusterPhase += dt * 20;
        this.player.y = this.h * 0.78 + Math.sin(performance.now() * 0.003) * 6;
      }
      return;
    }

    // Keyboard movement fallback
    const keySpeed = 370;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) this.player.targetX -= keySpeed * dt;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) this.player.targetX += keySpeed * dt;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) this.player.targetY -= keySpeed * dt;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) this.player.targetY += keySpeed * dt;

    this.player.update(dt, this.w, this.h);
    this.firePlayerWeapons();

    // Banner hide timer
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.ui.banner.classList.add('hidden');
      }
    }

    // Combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    // Shake decay
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      if (this.shakeTime <= 0) this.shakeMag = 0;
    }

    // Spawn wave enemies
    if (!this.boss) {
      if (this.waveQueue.length > 0) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          const type = this.waveQueue.shift();
          const x = 36 + Math.random() * (this.w - 72);
          this.enemies.push(new Enemy(type, x, -32, this.wave));
          const baseInterval = Math.max(0.32, 0.92 - this.wave * 0.045);
          this.spawnTimer = type === 'heavy' ? baseInterval * 1.6 : baseInterval;
        }
      } else if (this.enemies.length === 0) {
        this.waveClearDelay -= dt;
        if (this.waveClearDelay <= 0) {
          this.startWave(this.wave + 1);
        }
      }
    }

    const spawnBullet = (x, y, vx, vy, color, dmg, fromEnemy, radius) => {
      this.bullets.push(new Bullet(x, y, vx, vy, color, dmg, fromEnemy, radius));
    };

    // Update entities
    for (const b of this.bullets) b.update(dt, this.w, this.h);
    for (const e of this.enemies) e.update(dt, this.w, this.h, this.player, spawnBullet);
    if (this.boss) this.boss.update(dt, this.w, this.player, spawnBullet);
    for (const pu of this.powerUps) pu.update(dt, this.h);
    for (const g of this.gems) g.update(dt, this.h, this.player);
    for (const pt of this.particles) pt.update(dt);
    for (const tx of this.texts) tx.update(dt);
    for (const sw of this.shockwaves) sw.update(dt);

    // Collisions: Player bullets vs Enemies & Boss
    for (const b of this.bullets) {
      if (b.dead || b.fromEnemy) continue;

      if (this.boss && !this.boss.dead) {
        const dist = Math.hypot(b.x - this.boss.x, b.y - this.boss.y);
        if (dist < this.boss.radius + b.radius) {
          b.dead = true;
          this.boss.hp -= b.damage;
          this.boss.hitFlash = 0.06;
          this.sound.playHit();
          this.spawnParticles(b.x, b.y, '#ffd166', 4, 110);
          if (this.boss.hp <= 0) {
            this.destroyBoss();
          }
          continue;
        }
      }

      for (const e of this.enemies) {
        if (e.dead) continue;
        const dist = Math.hypot(b.x - e.x, b.y - e.y);
        if (dist < e.radius + b.radius + 2) {
          b.dead = true;
          e.hp -= b.damage;
          e.hitFlash = 0.07;
          this.sound.playHit();
          this.spawnParticles(b.x, b.y, b.color, 4, 100);
          if (e.hp <= 0) {
            this.destroyEnemy(e);
          }
          break;
        }
      }
    }

    // Collisions: Enemy bullets & Enemies vs Player
    const p = this.player;
    for (const b of this.bullets) {
      if (b.dead || !b.fromEnemy) continue;
      if (Math.hypot(b.x - p.x, b.y - p.y) < p.radius + b.radius - 2) {
        b.dead = true;
        this.damagePlayer();
      }
    }

    for (const e of this.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) < p.radius + e.radius - 3) {
        this.destroyEnemy(e);
        this.damagePlayer();
      }
    }

    if (this.boss && !this.boss.dead) {
      if (Math.hypot(this.boss.x - p.x, this.boss.y - p.y) < p.radius + this.boss.radius - 8) {
        this.damagePlayer();
      }
    }

    // Pickups
    for (const pu of this.powerUps) {
      if (!pu.dead && Math.hypot(pu.x - p.x, pu.y - p.y) < p.radius + pu.radius + 8) {
        this.collectPowerUp(pu);
      }
    }
    for (const g of this.gems) {
      if (!g.dead && Math.hypot(g.x - p.x, g.y - p.y) < p.radius + g.radius + 10) {
        g.dead = true;
        this.sound.playGem();
        this.score += Math.round(g.value * this.combo);
        this.empCharge = Math.min(100, this.empCharge + 2.5);
      }
    }

    // Prune dead entities
    this.bullets = this.bullets.filter((b) => !b.dead);
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.powerUps = this.powerUps.filter((pu) => !pu.dead);
    this.gems = this.gems.filter((g) => !g.dead);
    this.particles = this.particles.filter((pt) => pt.life > 0);
    this.texts = this.texts.filter((tx) => tx.life > 0);
    this.shockwaves = this.shockwaves.filter((sw) => sw.life > 0);

    this.updateHUD();
  }

  draw() {
    const ctx = this.ctx;
    ctx.save();

    if (this.shakeTime > 0 && this.shakeMag > 0) {
      const sx = (Math.random() - 0.5) * this.shakeMag;
      const sy = (Math.random() - 0.5) * this.shakeMag;
      ctx.translate(sx, sy);
    }

    this.bg.draw(ctx);

    for (const sw of this.shockwaves) sw.draw(ctx);
    for (const g of this.gems) g.draw(ctx);
    for (const pu of this.powerUps) pu.draw(ctx);
    for (const b of this.bullets) b.draw(ctx);
    for (const e of this.enemies) e.draw(ctx);
    if (this.boss && !this.boss.dead) this.boss.draw(ctx);

    if (this.state !== 'gameover') {
      this.player.draw(ctx);
    }

    for (const pt of this.particles) pt.draw(ctx);
    for (const tx of this.texts) tx.draw(ctx);

    ctx.restore();
  }

  loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    this.update(dt);
    this.draw();
    requestAnimationFrame((t) => this.loop(t));
  }
}

new NeonVanguardGame();
