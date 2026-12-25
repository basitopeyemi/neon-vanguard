// Neon Cyberpunk visual primitives, background starfield/grid, and game entities

export const SHIP_SKINS = {
  cyan: {
    name: 'STRIKER',
    primary: '#00f0ff',
    secondary: '#0066ff',
    accent: '#ff2a85',
    bullet: '#00f0ff',
  },
  magenta: {
    name: 'VIPER',
    primary: '#ff2a85',
    secondary: '#9d4edd',
    accent: '#00f0ff',
    bullet: '#ff5ca8',
  },
  gold: {
    name: 'PHANTOM',
    primary: '#ffd166',
    secondary: '#ff6b35',
    accent: '#06ffa5',
    bullet: '#ffe066',
  },
};

export class CyberBackground {
  constructor(width, height) {
    this.resize(width, height);
    this.gridOffset = 0;
  }

  resize(width, height) {
    this.w = width;
    this.h = height;
    this.stars = [];
    const count = Math.min(90, Math.floor((width * height) / 4800));
    for (let i = 0; i < count; i++) {
      const layer = Math.random() < 0.25 ? 3 : Math.random() < 0.6 ? 2 : 1;
      this.stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: layer * 0.75 + 0.5,
        speed: layer * 42 + 18,
        alpha: 0.25 + layer * 0.22,
        color: layer === 3 ? '#00f0ff' : layer === 2 ? '#ff8ec7' : '#ffffff',
      });
    }
  }

  update(dt, speedBoost = 1) {
    this.gridOffset = (this.gridOffset + dt * 52 * speedBoost) % 48;
    for (const s of this.stars) {
      s.y += s.speed * speedBoost * dt;
      if (s.y > this.h + 4) {
        s.y = -4;
        s.x = Math.random() * this.w;
      }
    }
  }

  draw(ctx) {
    // Deep space gradient
    const grad = ctx.createLinearGradient(0, 0, 0, this.h);
    grad.addColorStop(0, '#050512');
    grad.addColorStop(0.6, '#090922');
    grad.addColorStop(1, '#120826');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.w, this.h);

    // Subtle synthwave scrolling grid
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.055)';
    ctx.lineWidth = 1;
    const step = 48;
    for (let x = 0; x <= this.w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.h);
      ctx.stroke();
    }
    for (let y = this.gridOffset - step; y <= this.h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.w, y);
      ctx.stroke();
    }
    ctx.restore();

    // Stars
    for (const s of this.stars) {
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

export class Particle {
  constructor(x, y, vx, vy, color, size, life) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.size = size;
    this.life = life;
    this.maxLife = life;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.96;
    this.vy *= 0.96;
    this.life -= dt;
  }

  draw(ctx) {
    const a = Math.max(0, this.life / this.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, Math.max(0.6, this.size * a), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

export class FloatingText {
  constructor(x, y, text, color = '#ffffff', size = 14) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.size = size;
    this.life = 0.75;
    this.maxLife = 0.75;
  }

  update(dt) {
    this.y -= 42 * dt;
    this.life -= dt;
  }

  draw(ctx) {
    const a = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `900 ${this.size}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 10;
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}

export class Shockwave {
  constructor(x, y, maxRadius, color = '#00f0ff') {
    this.x = x;
    this.y = y;
    this.radius = 12;
    this.maxRadius = maxRadius;
    this.color = color;
    this.life = 0.55;
    this.maxLife = 0.55;
  }

  update(dt) {
    this.life -= dt;
    const p = 1 - Math.max(0, this.life / this.maxLife);
    this.radius = 12 + (this.maxRadius - 12) * (1 - Math.pow(1 - p, 3));
  }

  draw(ctx) {
    const a = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = a * 0.85;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 6 * a + 1.5;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export class Player {
  constructor(x, y, skinKey = 'cyan') {
    this.x = x;
    this.y = y;
    this.targetX = x;
    this.targetY = y;
    this.radius = 15;
    this.skin = SHIP_SKINS[skinKey] || SHIP_SKINS.cyan;
    this.lives = 3;
    this.maxLives = 5;
    this.weaponLevel = 1;
    this.shield = false;
    this.overdriveTimer = 0;
    this.invulnTimer = 0;
    this.fireCooldown = 0;
    this.tilt = 0;
    this.thrusterPhase = 0;
  }

  setSkin(skinKey) {
    this.skin = SHIP_SKINS[skinKey] || SHIP_SKINS.cyan;
  }

  update(dt, boundsW, boundsH) {
    const prevX = this.x;
    const lerp = Math.min(1, dt * 22);
    this.x += (this.targetX - this.x) * lerp;
    this.y += (this.targetY - this.y) * lerp;

    const padX = 24;
    const padTop = 76;
    const padBottom = 36;
    this.x = Math.max(padX, Math.min(boundsW - padX, this.x));
    this.y = Math.max(padTop, Math.min(boundsH - padBottom, this.y));
    this.targetX = Math.max(padX, Math.min(boundsW - padX, this.targetX));
    this.targetY = Math.max(padTop, Math.min(boundsH - padBottom, this.targetY));

    const vx = (this.x - prevX) / Math.max(dt, 0.001);
    const targetTilt = Math.max(-0.28, Math.min(0.28, vx * 0.00055));
    this.tilt += (targetTilt - this.tilt) * Math.min(1, dt * 14);

    this.thrusterPhase += dt * 28;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.overdriveTimer > 0) this.overdriveTimer -= dt;
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
  }

  draw(ctx) {
    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 0) {
      return;
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.tilt);

    // Thruster flame
    const flameH = 14 + Math.sin(this.thrusterPhase) * 5 + (this.overdriveTimer > 0 ? 8 : 0);
    ctx.fillStyle = this.overdriveTimer > 0 ? '#ffd166' : this.skin.accent;
    ctx.shadowColor = this.skin.accent;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(-6, 16);
    ctx.lineTo(0, 16 + flameH);
    ctx.lineTo(6, 16);
    ctx.closePath();
    ctx.fill();

    // Wings
    ctx.fillStyle = this.skin.secondary;
    ctx.shadowColor = this.skin.primary;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(-24, 15);
    ctx.lineTo(-12, 18);
    ctx.lineTo(0, 8);
    ctx.lineTo(12, 18);
    ctx.lineTo(24, 15);
    ctx.closePath();
    ctx.fill();

    // Main hull
    ctx.fillStyle = this.skin.primary;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(-10, 14);
    ctx.lineTo(0, 20);
    ctx.lineTo(10, 14);
    ctx.closePath();
    ctx.fill();

    // Cockpit
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#08091a';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(-4.5, 4);
    ctx.lineTo(0, 8);
    ctx.lineTo(4.5, 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = this.skin.accent;
    ctx.beginPath();
    ctx.arc(0, -3, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Shield ring
    if (this.shield) {
      ctx.strokeStyle = '#06ffa5';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#06ffa5';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Overdrive aura
    if (this.overdriveTimer > 0) {
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 33, this.thrusterPhase * 0.1, this.thrusterPhase * 0.1 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }
}

export class Bullet {
  constructor(x, y, vx, vy, color, damage = 1, fromEnemy = false, radius = 4) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.damage = damage;
    this.fromEnemy = fromEnemy;
    this.radius = radius;
    this.dead = false;
  }

  update(dt, w, h) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.x < -30 || this.x > w + 30 || this.y < -40 || this.y > h + 40) {
      this.dead = true;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 10;
    if (this.fromEnemy) {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.translate(this.x, this.y);
      const angle = Math.atan2(this.vy, this.vx) + Math.PI / 2;
      ctx.rotate(angle);
      ctx.fillRect(-2.2, -10, 4.4, 18);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1, -8, 2, 12);
    }
    ctx.restore();
  }
}

export class Enemy {
  constructor(type, x, y, wave) {
    this.type = type;
    this.x = x;
    this.y = y;
    this.age = 0;
    this.hitFlash = 0;
    this.dead = false;
    this.baseX = x;
    this.phase = Math.random() * Math.PI * 2;
    const scale = 1 + (wave - 1) * 0.14;

    if (type === 'scout') {
      this.radius = 15;
      this.hp = Math.round(2 * scale);
      this.speed = 135 + wave * 6;
      this.score = 100;
      this.color = '#00f0ff';
      this.fireTimer = 999;
    } else if (type === 'striker') {
      this.radius = 18;
      this.hp = Math.round(4 * scale);
      this.speed = 92 + wave * 4;
      this.score = 200;
      this.color = '#ffd166';
      this.fireTimer = 0.8 + Math.random() * 0.8;
    } else if (type === 'interceptor') {
      this.radius = 16;
      this.hp = Math.round(3 * scale);
      this.speed = 120 + wave * 5;
      this.score = 180;
      this.color = '#b5179e';
      this.fireTimer = 1.2 + Math.random() * 0.7;
    } else {
      // heavy cruiser
      this.radius = 26;
      this.hp = Math.round(12 * scale);
      this.speed = 56 + wave * 2.5;
      this.score = 450;
      this.color = '#ff2a85';
      this.fireTimer = 1.1 + Math.random() * 0.6;
    }
    this.maxHp = this.hp;
  }

  update(dt, w, h, player, spawnBullet) {
    this.age += dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;

    if (this.type === 'scout') {
      this.y += this.speed * dt;
      this.x = this.baseX + Math.sin(this.age * 3.5 + this.phase) * 34;
    } else if (this.type === 'interceptor') {
      this.y += this.speed * dt;
      this.x = this.baseX + Math.sin(this.age * 5.2 + this.phase) * 72;
    } else if (this.type === 'striker') {
      this.y += this.speed * dt;
      this.x = this.baseX + Math.cos(this.age * 2.2 + this.phase) * 44;
    } else {
      this.y += this.speed * dt;
    }

    this.x = Math.max(24, Math.min(w - 24, this.x));

    // Shooting
    this.fireTimer -= dt;
    if (this.fireTimer <= 0 && this.y > 20 && this.y < h * 0.72) {
      if (this.type === 'striker') {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.hypot(dx, dy) || 1;
        spawnBullet(this.x, this.y + 12, (dx / dist) * 230, (dy / dist) * 230, '#ffd166', 1, true, 4.5);
        this.fireTimer = 1.65;
      } else if (this.type === 'interceptor') {
        spawnBullet(this.x, this.y + 10, 0, 270, '#ff4d94', 1, true, 4.5);
        this.fireTimer = 1.45;
      } else if (this.type === 'heavy') {
        const angles = [-0.34, 0, 0.34];
        for (const a of angles) {
          spawnBullet(
            this.x,
            this.y + 18,
            Math.sin(a) * 210,
            Math.cos(a) * 210,
            '#ff2a85',
            1,
            true,
            5.5
          );
        }
        this.fireTimer = 1.9;
      }
    }

    if (this.y > h + 50) {
      this.dead = true;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const col = this.hitFlash > 0 ? '#ffffff' : this.color;
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = 12;

    if (this.type === 'scout') {
      ctx.beginPath();
      ctx.moveTo(0, 15);
      ctx.lineTo(-14, -10);
      ctx.lineTo(0, -4);
      ctx.lineTo(14, -10);
      ctx.closePath();
      ctx.fill();
    } else if (this.type === 'striker') {
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(-18, -4);
      ctx.lineTo(-9, -15);
      ctx.lineTo(9, -15);
      ctx.lineTo(18, -4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#08091a';
      ctx.beginPath();
      ctx.arc(0, 2, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === 'interceptor') {
      ctx.beginPath();
      ctx.moveTo(0, 17);
      ctx.lineTo(-16, 2);
      ctx.lineTo(-6, -15);
      ctx.lineTo(0, -6);
      ctx.lineTo(6, -15);
      ctx.lineTo(16, 2);
      ctx.closePath();
      ctx.fill();
    } else {
      // Heavy cruiser
      ctx.beginPath();
      ctx.moveTo(0, 24);
      ctx.lineTo(-26, 4);
      ctx.lineTo(-20, -20);
      ctx.lineTo(20, -20);
      ctx.lineTo(26, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#120826';
      ctx.fillRect(-10, -8, 20, 14);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();

      // Mini HP bar
      if (this.hp < this.maxHp) {
        ctx.shadowBlur = 0;
        const bw = 38;
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(-bw / 2, -30, bw, 4);
        ctx.fillStyle = '#ff2a85';
        ctx.fillRect(-bw / 2, -30, bw * (this.hp / this.maxHp), 4);
      }
    }

    ctx.restore();
  }
}

export class Boss {
  constructor(wave, w) {
    const tier = Math.max(1, Math.floor(wave / 5));
    const names = ['OVERLORD MK-I', 'CYBER HYDRA', 'NEXUS CORE', 'OMEGA DREADNOUGHT'];
    this.name = names[(tier - 1) % names.length] + (tier > names.length ? ` v${tier}` : '');
    this.x = w / 2;
    this.y = -90;
    this.targetY = 128;
    this.radius = 50;
    this.maxHp = 95 + wave * 28;
    this.hp = this.maxHp;
    this.age = 0;
    this.hitFlash = 0;
    this.dead = false;
    this.score = 2500 + wave * 300;
    this.attackTimer = 1.2;
    this.patternIndex = 0;
  }

  update(dt, w, player, spawnBullet) {
    this.age += dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;

    if (this.y < this.targetY) {
      this.y += 110 * dt;
      return;
    }

    // Horizontal weave
    const rage = this.hp < this.maxHp * 0.45 ? 1.45 : 1;
    this.x = w / 2 + Math.sin(this.age * 1.15 * rage) * (w * 0.31);

    this.attackTimer -= dt;
    if (this.attackTimer <= 0) {
      const pattern = this.patternIndex % 3;
      this.patternIndex++;

      if (pattern === 0) {
        // Radial neon curtain
        const count = rage > 1 ? 14 : 10;
        for (let i = 0; i < count; i++) {
          const a = (Math.PI * 2 * i) / count + this.age * 0.5;
          spawnBullet(
            this.x,
            this.y + 12,
            Math.cos(a) * 175,
            Math.sin(a) * 175,
            '#ff2a85',
            1,
            true,
            5.5
          );
        }
        this.attackTimer = 1.25 / rage;
      } else if (pattern === 1) {
        // Aimed 5-way burst
        const base = Math.atan2(player.y - this.y, player.x - this.x);
        for (let i = -2; i <= 2; i++) {
          const a = base + i * 0.18;
          spawnBullet(
            this.x,
            this.y + 24,
            Math.cos(a) * 245,
            Math.sin(a) * 245,
            '#ffd166',
            1,
            true,
            5
          );
        }
        this.attackTimer = 1.0 / rage;
      } else {
        // Twin wing cannons
        for (const ox of [-36, 36]) {
          for (let j = -1; j <= 1; j++) {
            spawnBullet(
              this.x + ox,
              this.y + 20,
              j * 55,
              250,
              '#9d4edd',
              1,
              true,
              5.5
            );
          }
        }
        this.attackTimer = 0.95 / rage;
      }
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const enraged = this.hp < this.maxHp * 0.45;
    const primary = this.hitFlash > 0 ? '#ffffff' : enraged ? '#ff2a85' : '#9d4edd';
    const accent = enraged ? '#ffd166' : '#00f0ff';

    ctx.shadowColor = primary;
    ctx.shadowBlur = 22;

    // Outer wing armor
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(0, 44);
    ctx.lineTo(-56, 8);
    ctx.lineTo(-46, -34);
    ctx.lineTo(-18, -22);
    ctx.lineTo(0, -40);
    ctx.lineTo(18, -22);
    ctx.lineTo(46, -34);
    ctx.lineTo(56, 8);
    ctx.closePath();
    ctx.fill();

    // Inner armored core
    ctx.fillStyle = '#0d0924';
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.lineTo(-26, 2);
    ctx.lineTo(-18, -18);
    ctx.lineTo(18, -18);
    ctx.lineTo(26, 2);
    ctx.closePath();
    ctx.fill();

    // Pulsing reactor eye
    const pulse = 10 + Math.sin(this.age * 8) * 2.5;
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(0, 2, pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

export class PowerUp {
  constructor(x, y, kind) {
    this.x = x;
    this.y = y;
    this.kind = kind; // 'weapon' | 'shield' | 'overdrive' | 'heal'
    this.radius = 15;
    this.vy = 92;
    this.age = 0;
    this.dead = false;
  }

  update(dt, h) {
    this.age += dt;
    this.y += this.vy * dt;
    if (this.y > h + 30) this.dead = true;
  }

  draw(ctx) {
    const map = {
      weapon: { color: '#00f0ff', label: 'W' },
      shield: { color: '#06ffa5', label: 'S' },
      overdrive: { color: '#ffd166', label: '⚡' },
      heal: { color: '#ff2a85', label: '+' },
    };
    const cfg = map[this.kind] || map.weapon;
    const scale = 1 + Math.sin(this.age * 7) * 0.08;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(scale, scale);
    ctx.strokeStyle = cfg.color;
    ctx.fillStyle = 'rgba(8, 10, 28, 0.88)';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = cfg.color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = cfg.color;
    ctx.font = '900 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cfg.label, 0, 1);
    ctx.restore();
  }
}

export class Gem {
  constructor(x, y, value = 50) {
    this.x = x;
    this.y = y;
    this.vx = (Math.random() - 0.5) * 90;
    this.vy = -40 + Math.random() * 40;
    this.value = value;
    this.radius = 7;
    this.dead = false;
  }

  update(dt, h, player) {
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 135 && dist > 1) {
      // Magnetic pull
      const pull = 520 * (1 - dist / 135) + 180;
      this.vx += (dx / dist) * pull * dt * 3;
      this.vy += (dy / dist) * pull * dt * 3;
    } else {
      this.vy += 170 * dt;
      this.vx *= 0.96;
    }

    const speed = Math.hypot(this.vx, this.vy);
    if (speed > 460) {
      this.vx = (this.vx / speed) * 460;
      this.vy = (this.vy / speed) * 460;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y > h + 30) this.dead = true;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.fillStyle = '#06ffa5';
    ctx.shadowColor = '#06ffa5';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 7);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
