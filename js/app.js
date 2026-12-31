/* =========================================================
   折纸鸢 · 元旦彩蛋
   Vanilla JS — no libraries, no build step, no network calls.
   ========================================================= */

(() => {
  'use strict';

  /* ---------- Small helpers ---------- */

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (start, end, amount) => start + (end - start) * amount;
  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (items) => items[Math.floor(Math.random() * items.length)];
  const TAU = Math.PI * 2;

  /* ---------- DOM ---------- */

  const body = document.body;
  const intro = $('#intro');
  const wish = $('#wish');
  const introCrane = $('#introCrane');
  const wishTitle = $('#wishTitle');
  const startBtn = $('#startBtn');
  const skipBtn = $('#skipBtn');
  const replayBtn = $('#replayBtn');
  const brandBtn = $('#brandBtn');
  const soundToggle = $('#soundToggle');
  const soundState = $('#soundState');
  const fireworkBtn = $('#fireworkBtn');
  const signatureTrigger = $('#signatureTrigger');
  const flightLayer = $('#flightLayer');
  const burstFlash = $('#burstFlash');
  const fxCanvas = $('#fx');
  const skyCanvas = $('#sky');
  const cursorGlow = $('#cursorGlow');
  const toast = $('#toast');
  const toastText = $('#toastText');
  const toastSign = $('#toastSign');
  const announcer = $('#announcer');

  /* ---------- Year ---------- */

  // Dec 31 -> the coming year, Jan 1 -> the current year.
  const DIGITS_CN = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  function getNewYear() {
    const now = new Date();
    if (now.getMonth() === 0 && now.getDate() === 1) return now.getFullYear();
    return now.getFullYear() + 1;
  }
  const newYear = getNewYear();
  const newYearCN = String(newYear).split('').map((digit) => DIGITS_CN[Number(digit)] || digit).join('');
  $$('.js-year').forEach((node) => { node.textContent = String(newYear); });
  $$('.js-year-cn').forEach((node) => { node.textContent = newYearCN; });

  /* ---------- Motion preference ---------- */

  const motionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };
  let reducedMotion = Boolean(motionQuery.matches);

  /* ---------- Tracked timers (cleared on replay) ---------- */

  const timeline = new Set();

  function later(callback, delay) {
    const id = window.setTimeout(() => {
      timeline.delete(id);
      callback();
    }, delay);
    timeline.add(id);
    return id;
  }

  function clearTimeline() {
    timeline.forEach((id) => window.clearTimeout(id));
    timeline.clear();
  }

  /* =========================================================
     NightSky — stars, slow dust and the occasional shooting star
     ========================================================= */

  class NightSky {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.stars = [];
      this.motes = [];
      this.shooting = [];
      this.shootIn = 2.4;
      this.reduced = reducedMotion;
      this.resize();
    }

    resize() {
      this.width = Math.max(1, window.innerWidth);
      this.height = Math.max(1, window.innerHeight);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.seed();
    }

    seed() {
      const area = this.width * this.height;
      const starCount = clamp(Math.round(area / 5800), 42, 260);
      this.stars = [];

      for (let i = 0; i < starCount; i += 1) {
        const roll = Math.random();
        const radius = 0.35 + Math.pow(Math.random(), 2.25) * 1.45;
        this.stars.push({
          x: Math.random(),
          y: Math.pow(Math.random(), 1.08) * 0.9,
          r: radius,
          alpha: rand(0.2, 0.9),
          speed: rand(0.35, 1.55),
          phase: rand(0, TAU),
          color: roll < 0.24 ? '#ffe6b8' : roll < 0.4 ? '#c8e1f0' : '#edf3f8',
          glow: radius > 1.12 && Math.random() < 0.68
        });
      }

      const moteCount = clamp(Math.round(area / 62000), 9, 28);
      this.motes = [];
      for (let i = 0; i < moteCount; i += 1) {
        this.motes.push({
          x: Math.random(),
          y: Math.random(),
          r: rand(0.8, 2.05),
          alpha: rand(0.12, 0.4),
          vy: rand(0.007, 0.019),
          drift: rand(0.004, 0.014),
          speed: rand(0.3, 0.95),
          phase: rand(0, TAU),
          warm: Math.random() < 0.72
        });
      }

      this.shooting = [];
      this.shootIn = rand(2.2, 5.2);
    }

    spawnShootingStar() {
      const fromRight = Math.random() > 0.24;
      const angle = fromRight ? rand(2.5, 2.68) : rand(2.35, 2.53);
      const speed = rand(540, 780);
      const life = rand(0.62, 0.9);
      this.shooting.push({
        x: fromRight ? rand(this.width * 0.45, this.width * 1.04) : rand(0, this.width * 0.2),
        y: rand(-20, this.height * 0.25),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: life
      });
    }

    draw(time, dt) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      // Stars
      for (let i = 0; i < this.stars.length; i += 1) {
        const star = this.stars[i];
        const x = star.x * this.width;
        const y = star.y * this.height;
        const twinkle = this.reduced ? 0.82 : 0.68 + 0.32 * Math.sin(time * star.speed + star.phase);
        ctx.globalAlpha = star.alpha * twinkle;
        ctx.fillStyle = star.color;
        ctx.beginPath();
        ctx.arc(x, y, star.r, 0, TAU);
        ctx.fill();

        if (!this.reduced && star.glow) {
          const ray = star.r * 3.9 * (0.85 + 0.15 * Math.sin(time * star.speed * 0.7 + star.phase));
          ctx.strokeStyle = star.color;
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(x - ray, y);
          ctx.lineTo(x + ray, y);
          ctx.moveTo(x, y - ray);
          ctx.lineTo(x, y + ray);
          ctx.stroke();
        }
      }

      if (!this.reduced) {
        // Slow golden dust
        for (let i = 0; i < this.motes.length; i += 1) {
          const mote = this.motes[i];
          mote.y -= mote.vy * dt;
          mote.x += Math.sin(time * mote.speed + mote.phase) * mote.drift * dt;
          if (mote.y < -0.04) {
            mote.y = 1.04;
            mote.x = Math.random();
          }
          if (mote.x < -0.05) mote.x = 1.05;
          if (mote.x > 1.05) mote.x = -0.05;

          const x = mote.x * this.width;
          const y = mote.y * this.height;
          const pulse = 0.74 + 0.26 * Math.sin(time * mote.speed * 1.8 + mote.phase);
          ctx.globalAlpha = mote.alpha * pulse;
          ctx.fillStyle = mote.warm ? '#ffda9d' : '#bce3df';
          ctx.beginPath();
          ctx.arc(x, y, mote.r, 0, TAU);
          ctx.fill();
        }

        // Shooting stars
        this.shootIn -= dt;
        if (this.shootIn <= 0 && this.shooting.length < 2) {
          this.spawnShootingStar();
          this.shootIn = rand(4.6, 9.2);
        }

        for (let i = this.shooting.length - 1; i >= 0; i -= 1) {
          const star = this.shooting[i];
          star.x += star.vx * dt;
          star.y += star.vy * dt;
          star.life -= dt;
          if (star.life <= 0) {
            this.shooting.splice(i, 1);
            continue;
          }

          const alpha = clamp(star.life / star.maxLife, 0, 1);
          const tailX = star.x - star.vx * 0.16;
          const tailY = star.y - star.vy * 0.16;
          const gradient = ctx.createLinearGradient(tailX, tailY, star.x, star.y);
          gradient.addColorStop(0, 'rgba(255,234,192,0)');
          gradient.addColorStop(1, `rgba(255,240,207,${0.9 * alpha})`);

          ctx.globalAlpha = 1;
          ctx.strokeStyle = gradient;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(star.x, star.y);
          ctx.stroke();

          ctx.globalAlpha = alpha;
          ctx.fillStyle = '#fff7e6';
          ctx.beginPath();
          ctx.arc(star.x, star.y, 1.8, 0, TAU);
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
    }
  }

  /* =========================================================
     Fireworks — additive canvas particle bursts & rockets
     ========================================================= */

  class Fireworks {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.particles = [];
      this.rockets = [];
      this.flashes = [];

      this.palettes = {
        gold: ['#ffe8ae', '#f4cf8d', '#e9af62', '#fff6dd', '#ef8e67'],
        jade: ['#b7f1df', '#77d5c4', '#57b9ad', '#f3e6b3', '#ffe7ae'],
        rose: ['#ffc3af', '#f69888', '#ffdac6', '#f2c47c', '#fff0d5'],
        dawn: ['#ffe2a8', '#ffb680', '#e77e6f', '#8ed8ce', '#fff3d5']
      };

      this.resize();
    }

    resize() {
      this.width = Math.max(1, window.innerWidth);
      this.height = Math.max(1, window.innerHeight);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    addParticle(particle) {
      if (this.particles.length >= 1350) return;
      this.particles.push(particle);
    }

    emitTrail(x, y, intensity = 1) {
      const count = intensity > 1 ? 3 : 2;
      for (let i = 0; i < count; i += 1) {
        const angle = rand(0, TAU);
        const speed = rand(7, 35) * intensity;
        const life = rand(0.42, 0.98);
        this.addParticle({
          x: x + rand(-4, 4),
          y: y + rand(-4, 4),
          vx: Math.cos(angle) * speed + rand(-14, 14),
          vy: Math.sin(angle) * speed + rand(8, 30),
          life,
          maxLife: life,
          size: rand(0.8, 1.9),
          color: Math.random() < 0.62 ? '#ffe2a5' : Math.random() < 0.5 ? '#f4bd79' : '#fff3d4',
          gravity: 20,
          drag: 0.97,
          kind: 'trail',
          twinkle: Math.random()
        });
      }
    }

    burst(x, y, options = {}) {
      const paletteName = options.palette || 'gold';
      const palette = this.palettes[paletteName] || this.palettes.gold;
      const baseScale = clamp(Math.min(this.width, this.height) / 780, 0.56, 1.16);
      const power = options.power || 1;
      const count = Math.round((options.count || 150) * clamp(baseScale, 0.56, 1.06));
      const maxSpeed = 388 * baseScale * power;
      const gravity = 70 * baseScale;
      const driftX = options.driftX || 0;
      const driftY = options.driftY || 0;

      // Bloom
      for (let i = 0; i < count; i += 1) {
        const ring = i % 6 === 0;
        const angle = rand(0, TAU);
        const speed = ring
          ? maxSpeed * rand(0.76, 0.84)
          : maxSpeed * (0.1 + 0.9 * Math.pow(Math.random(), 0.55));
        const life = ring ? rand(1.22, 1.7) : rand(1.28, 2.35);
        this.addParticle({
          x,
          y,
          vx: Math.cos(angle) * speed + driftX,
          vy: Math.sin(angle) * speed + driftY,
          life,
          maxLife: life,
          size: ring ? rand(1.25, 1.95) : rand(0.95, 2.25) * (baseScale < 0.75 ? 1.15 : 1),
          color: ring ? palette[Math.floor(i / 6) % 2 === 0 ? 3 : 0] : pick(palette),
          gravity: ring ? gravity * 0.55 : gravity,
          drag: ring ? 0.987 : 0.98,
          kind: ring ? 'ring' : 'spark',
          twinkle: Math.random()
        });
      }

      // Hot core
      const coreCount = Math.round(18 * Math.max(0.7, baseScale));
      for (let i = 0; i < coreCount; i += 1) {
        const angle = rand(0, TAU);
        const speed = rand(32, 150) * baseScale * power;
        const life = rand(0.48, 0.96);
        this.addParticle({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life,
          maxLife: life,
          size: rand(1.25, 2.5),
          color: pick(['#fff8e6', '#ffe7b0', '#ffecc8']),
          gravity: gravity * 0.4,
          drag: 0.95,
          kind: 'core',
          twinkle: Math.random()
        });
      }

      // Slow falling embers
      if (options.glitter !== false) {
        const glitterCount = Math.round(22 * Math.max(0.65, baseScale));
        for (let i = 0; i < glitterCount; i += 1) {
          const angle = rand(0, TAU);
          const speed = rand(28, 152) * baseScale * power;
          const life = rand(1.8, 2.9);
          this.addParticle({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life,
            maxLife: life,
            size: rand(0.75, 1.35),
            color: pick(palette),
            gravity: gravity * 0.88,
            drag: 0.963,
            kind: 'glitter',
            twinkle: Math.random()
          });
        }
      }

      this.flashes.push({
        x,
        y,
        age: 0,
        duration: 0.7,
        radius: (options.flashR || 172) * baseScale
      });
    }

    launch(targetX, targetY, options = {}) {
      if (this.rockets.length > 7) this.rockets.shift();
      const startX = clamp(targetX + rand(-0.045, 0.045) * this.width, 12, this.width - 12);
      const ty = clamp(targetY, 36, this.height * 0.84);
      const duration = clamp(0.5 + ((this.height - ty) / this.height) * 0.5, 0.5, 1.04);
      this.rockets.push({
        startX,
        startY: this.height + 10,
        targetX: clamp(targetX, 18, this.width - 18),
        targetY: ty,
        x: startX,
        y: this.height + 10,
        u: 0,
        duration,
        palette: options.palette || 'gold',
        count: options.count || 130,
        power: options.power || 0.9,
        flashR: options.flashR || 150,
        trailClock: 0,
        onExplode: options.onExplode || null
      });
    }

    update(time, dt) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      // Rising rockets
      for (let i = this.rockets.length - 1; i >= 0; i -= 1) {
        const rocket = this.rockets[i];
        rocket.u += dt / rocket.duration;
        const u = Math.min(rocket.u, 1);
        const eased = 1 - Math.pow(1 - u, 2.35);
        rocket.x = lerp(rocket.startX, rocket.targetX, eased);
        rocket.y = lerp(rocket.startY, rocket.targetY, eased);

        ctx.globalAlpha = 0.95;
        ctx.fillStyle = '#fff1cf';
        ctx.beginPath();
        ctx.arc(rocket.x, rocket.y, 2.4, 0, TAU);
        ctx.fill();

        rocket.trailClock += dt;
        if (rocket.trailClock >= 0.014) {
          rocket.trailClock = 0;
          this.emitTrail(rocket.x + rand(-2, 2), rocket.y + rand(2, 8), 0.85);
        }

        if (rocket.u >= 1) {
          if (this.rockets[i] === rocket) this.rockets.splice(i, 1);
          this.burst(rocket.x, rocket.y, {
            palette: rocket.palette,
            count: rocket.count,
            power: rocket.power,
            flashR: rocket.flashR
          });
          if (typeof rocket.onExplode === 'function') rocket.onExplode(rocket.x, rocket.y);
        }
      }

      // Bloom particles
      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const particle = this.particles[i];
        const drag = Math.pow(particle.drag, dt * 60);
        particle.vx *= drag;
        particle.vy = particle.vy * drag + particle.gravity * dt;
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.life -= dt;

        if (
          particle.life <= 0 ||
          particle.y > this.height + 90 ||
          particle.x < -90 ||
          particle.x > this.width + 90
        ) {
          this.particles[i] = this.particles[this.particles.length - 1];
          this.particles.pop();
          continue;
        }

        const lifeT = clamp(particle.life / particle.maxLife, 0, 1);
        let alpha = Math.pow(lifeT, 0.7);

        if (particle.kind === 'ring') {
          alpha = Math.pow(lifeT, 0.8) * 0.95;
        } else if (particle.kind === 'glitter') {
          alpha = Math.pow(lifeT, 0.62) * (0.42 + 0.58 * Math.max(0, Math.sin(time * 22 + particle.twinkle * 40)));
        }

        if ((particle.kind === 'spark' || particle.kind === 'ring' || particle.kind === 'trail') && particle.twinkle > 0.82) {
          alpha *= 0.72 + 0.28 * Math.sin(time * 28 + particle.twinkle * 40);
        }

        const tailTime = particle.kind === 'glitter' ? 0.012 : particle.kind === 'core' ? 0.035 : 0.058;
        const tailX = particle.x - particle.vx * tailTime;
        const tailY = particle.y - particle.vy * tailTime;

        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.strokeStyle = particle.color;
        ctx.lineWidth = Math.max(0.65, particle.size * (0.62 + 0.5 * lifeT));
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(particle.x, particle.y);
        ctx.stroke();

        if (particle.kind === 'glitter') {
          ctx.fillStyle = particle.color;
          ctx.beginPath();
          ctx.arc(particle.x, particle.y, Math.max(0.6, particle.size * 0.8), 0, TAU);
          ctx.fill();
        }
      }

      // Soft light flashes
      for (let i = this.flashes.length - 1; i >= 0; i -= 1) {
        const flash = this.flashes[i];
        flash.age += dt;
        if (flash.age >= flash.duration) {
          this.flashes.splice(i, 1);
          continue;
        }

        const lifeT = clamp(1 - flash.age / flash.duration, 0, 1);
        const radius = flash.radius * (0.52 + 0.95 * (1 - lifeT));
        const gradient = ctx.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, radius);
        gradient.addColorStop(0, `rgba(255,244,218,${0.82 * Math.pow(lifeT, 1.25)})`);
        gradient.addColorStop(0.24, `rgba(255,216,151,${0.28 * Math.pow(lifeT, 1.35)})`);
        gradient.addColorStop(1, 'rgba(255,208,140,0)');

        ctx.globalAlpha = 1;
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(flash.x, flash.y, radius, 0, TAU);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    clear() {
      this.particles.length = 0;
      this.rockets.length = 0;
      this.flashes.length = 0;
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
  }

  /* =========================================================
     SoundDesigner — soft wind, chimes and far-off fireworks
     ========================================================= */

  class SoundDesigner {
    constructor() {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      this.supported = Boolean(AudioContextClass);
      this.enabled = this.supported;
      this.AudioContextClass = AudioContextClass;
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.masterLevel = 0.8;
    }

    ensure() {
      if (!this.supported) return null;
      try {
        if (!this.ctx) {
          this.ctx = new this.AudioContextClass();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.enabled ? this.masterLevel : 0;
          this.master.connect(this.ctx.destination);

          const sampleRate = this.ctx.sampleRate;
          const buffer = this.ctx.createBuffer(1, sampleRate * 3, sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < data.length; i += 1) {
            data[i] = Math.random() * 2 - 1;
          }
          this.noiseBuffer = buffer;
        }
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      } catch (error) {
        this.supported = false;
        this.enabled = false;
        return null;
      }
      return this.ctx;
    }

    setEnabled(enabled) {
      this.enabled = Boolean(enabled) && this.supported;
      if (this.enabled) {
        const ctx = this.ensure();
        if (ctx && this.master) {
          this.master.gain.setTargetAtTime(this.masterLevel, ctx.currentTime, 0.03);
        }
      } else if (this.ctx && this.master) {
        this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
      }
    }

    whoosh(duration = 2.2) {
      if (!this.enabled) return;
      const ctx = this.ensure();
      if (!ctx) return;

      const start = ctx.currentTime + 0.01;
      const end = start + Math.max(0.25, duration);
      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 0.85;
      filter.frequency.setValueAtTime(360, start);
      filter.frequency.exponentialRampToValueAtTime(1220, start + duration * 0.38);
      filter.frequency.exponentialRampToValueAtTime(440, end);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.052, start + duration * 0.28);
      gain.gain.setValueAtTime(0.052, start + duration * 0.64);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start(start);
      source.stop(end + 0.06);
    }

    chime(frequency, delay = 0, volume = 0.052, duration = 2.7) {
      if (!this.enabled) return;
      const ctx = this.ensure();
      if (!ctx) return;

      const start = ctx.currentTime + Math.max(0, delay);
      const partials = [
        [1, 1, 1],
        [2.003, 0.2, 0.72],
        [3.012, 0.065, 0.5],
        [0.5, 0.13, 1.08]
      ];

      for (let i = 0; i < partials.length; i += 1) {
        const [ratio, amplitude, lengthFactor] = partials[i];
        const oscillator = ctx.createOscillator();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency * ratio;
        oscillator.detune.value = i === 0 ? 0 : rand(-3.5, 3.5);

        const gain = ctx.createGain();
        const end = start + duration * lengthFactor;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume * amplitude), start + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, end);

        oscillator.connect(gain);
        gain.connect(this.master);
        oscillator.start(start);
        oscillator.stop(end + 0.05);
      }
    }

    boom(delay = 0, strength = 1) {
      if (!this.enabled) return;
      const ctx = this.ensure();
      if (!ctx) return;

      const start = ctx.currentTime + Math.max(0, delay);

      // Low, rounded thump
      const oscillator = ctx.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(112, start);
      oscillator.frequency.exponentialRampToValueAtTime(42, start + 0.42);

      const thumpGain = ctx.createGain();
      thumpGain.gain.setValueAtTime(0.0001, start);
      thumpGain.gain.exponentialRampToValueAtTime(0.15 * strength, start + 0.02);
      thumpGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.78);

      oscillator.connect(thumpGain);
      thumpGain.connect(this.master);
      oscillator.start(start);
      oscillator.stop(start + 0.82);

      // Airy tail
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      noise.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(640, start);
      lowpass.frequency.exponentialRampToValueAtTime(190, start + 0.42);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, start);
      noiseGain.gain.exponentialRampToValueAtTime(0.068 * strength, start + 0.025);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);

      noise.connect(lowpass);
      lowpass.connect(noiseGain);
      noiseGain.connect(this.master);
      noise.start(start, Math.random() * 1.6);
      noise.stop(start + 0.46);
    }

    sparkle(delay = 0, volume = 0.025) {
      const notes = [1318.51, 1567.98, 2093, 2637.02];
      notes.forEach((frequency, index) => {
        this.chime(frequency, delay + index * 0.065, volume, 0.9);
      });
    }
  }

  /* =========================================================
     Instantiate the night
     ========================================================= */

  const sky = new NightSky(skyCanvas);
  const fx = new Fireworks(fxCanvas);
  const sound = new SoundDesigner();

  /* =========================================================
     Experience state
     ========================================================= */

  const FLIGHT_MS = 2100;
  const REVEAL_SETTLE_MS = 2700;
  const SECRET_TEXT = '愿每一阵风，都站在你这边。';
  const SECRET_SIGN = '— Zephyr_JY';

  let appState = 'intro';
  let flightToken = 0;
  let flightRaf = 0;
  let activeFlight = null;
  let lastBurstPos = { x: 0, y: 0 };
  let toastGeneration = 0;
  let secretProgress = 0;
  let lastSecretKeyAt = 0;
  let lastSecretAt = 0;

  function setState(next) {
    appState = next;
    body.dataset.state = next;
  }

  function canReveal() {
    return appState === 'revealing' || appState === 'final';
  }

  /* ---------- Toast ---------- */

  function hideToast() {
    toast.classList.remove('is-visible');
    toast.hidden = true;
    toast.setAttribute('aria-hidden', 'true');
  }

  function showToast(text, sign) {
    toastGeneration += 1;
    const generation = toastGeneration;
    toastText.textContent = text;
    toastSign.textContent = sign;
    toast.hidden = false;
    toast.setAttribute('aria-hidden', 'false');

    window.requestAnimationFrame(() => {
      if (generation !== toastGeneration || toast.hidden) return;
      toast.classList.add('is-visible');
    });

    later(() => {
      if (generation !== toastGeneration) return;
      toast.classList.remove('is-visible');
      later(() => {
        if (generation !== toastGeneration) return;
        toast.hidden = true;
        toast.setAttribute('aria-hidden', 'true');
      }, 560);
    }, 6400);
  }

  /* ---------- Sound control ---------- */

  function updateSoundUI() {
    soundToggle.classList.toggle('is-muted', !sound.enabled);
    soundToggle.setAttribute('aria-pressed', String(sound.enabled));
    soundToggle.setAttribute('aria-label', sound.enabled ? '关闭音效' : '开启音效');
    soundState.textContent = sound.enabled ? '开' : '关';
    soundToggle.disabled = !sound.supported;
  }

  updateSoundUI();

  soundToggle.addEventListener('click', () => {
    if (!sound.supported) return;
    sound.setEnabled(!sound.enabled);
    updateSoundUI();
    if (sound.enabled) {
      sound.chime(880, 0.01, 0.038, 1.35);
      sound.sparkle(0.07, 0.018);
    }
  });

  /* ---------- Choreography: Act I -> flight ---------- */

  function startExperience() {
    if (appState !== 'intro') return;

    clearTimeline();
    toastGeneration += 1;
    hideToast();

    setState('playing');
    replayBtn.hidden = true;
    skipBtn.hidden = false;
    burstFlash.classList.remove('is-on');

    // Reset both scenes before the little crane takes off.
    intro.hidden = false;
    intro.removeAttribute('aria-hidden');
    intro.classList.remove('is-leaving');
    wish.classList.remove('is-active');
    wish.hidden = true;
    wish.setAttribute('aria-hidden', 'true');
    announcer.textContent = '';
    secretProgress = 0;

    if (fx.particles.length > 0) fx.clear();

    if (sound.enabled) {
      sound.whoosh(reducedMotion ? 0.32 : 2.2);
    }

    const craneRect = introCrane.getBoundingClientRect();
    const W = window.innerWidth;
    const H = window.innerHeight;
    const narrow = W <= 920;

    lastBurstPos = {
      x: clamp(W * (narrow ? 0.58 : 0.69), 64, W - 64),
      y: clamp(H * (narrow ? 0.29 : 0.38), 86, H * 0.62)
    };

    flightToken += 1;
    const token = flightToken;

    const flyer = document.createElement('div');
    flyer.className = 'flyer';
    flyer.style.width = `${craneRect.width}px`;
    flyer.style.height = `${craneRect.height}px`;

    const clone = introCrane.cloneNode(true);
    clone.removeAttribute('id');
    clone.setAttribute('aria-hidden', 'true');
    flyer.appendChild(clone);
    flightLayer.replaceChildren(flyer);

    activeFlight = {
      token,
      x: lastBurstPos.x,
      y: lastBurstPos.y
    };

    intro.classList.add('is-leaving');

    if (reducedMotion) {
      flyer.style.opacity = '0';
      later(() => {
        if (appState === 'playing' && activeFlight && activeFlight.token === token) {
          finishFlight(lastBurstPos.x, lastBurstPos.y);
        }
      }, 320);
      return;
    }

    const p0 = {
      x: craneRect.left + craneRect.width / 2,
      y: craneRect.top + craneRect.height / 2
    };
    const c1 = {
      x: W * (narrow ? -0.08 : 0.15),
      y: H * (narrow ? 0.46 : 0.44)
    };
    const c2 = {
      x: W * (narrow ? 0.32 : 0.42),
      y: H * (narrow ? 0.07 : 0.02)
    };
    const p3 = { x: lastBurstPos.x, y: lastBurstPos.y };
    const startedAt = performance.now();
    let lastTrailAt = 0;

    const tickFlight = (now) => {
      if (appState !== 'playing' || !activeFlight || activeFlight.token !== token) return;

      const raw = clamp((now - startedAt) / FLIGHT_MS, 0, 1);
      const t = raw < 0.5
        ? 4 * raw * raw * raw
        : 1 - Math.pow(-2 * raw + 2, 3) / 2;
      const u = 1 - t;

      const x = u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p3.x;
      const y = u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p3.y;
      const dx = 3 * u * u * (c1.x - p0.x) + 6 * u * t * (c2.x - c1.x) + 3 * t * t * (p3.x - c2.x);
      const dy = 3 * u * u * (c1.y - p0.y) + 6 * u * t * (c2.y - c1.y) + 3 * t * t * (p3.y - c2.y);

      const angle = Math.atan2(dy, dx) * 180 / Math.PI;
      const facingLeft = dx < 0;
      const rotation = angle - (facingLeft ? 180 : 0) - 4;
      const scale = 1 + Math.sin(Math.PI * t) * 0.16;
      const scaleX = facingLeft ? -scale : scale;

      flyer.style.transform = `translate3d(${x - craneRect.width / 2}px, ${y - craneRect.height / 2}px, 0) rotate(${rotation}deg) scale(${scaleX}, ${scale})`;

      activeFlight.x = x;
      activeFlight.y = y;

      const length = Math.hypot(dx, dy) || 1;
      const dirX = dx / length;
      const dirY = dy / length;
      const tailX = x - dirX * craneRect.width * 0.29;
      const tailY = y - dirY * craneRect.width * 0.29 + craneRect.height * 0.03;

      if (now - lastTrailAt > 14) {
        lastTrailAt = now;
        fx.emitTrail(tailX, tailY, 1.15);
        if (raw > 0.15) {
          fx.emitTrail(
            x - dirX * craneRect.width * 0.12 + rand(-8, 8),
            y - dirY * craneRect.height * 0.12 + rand(-8, 8),
            0.75
          );
        }
      }

      if (raw >= 1) {
        finishFlight(p3.x, p3.y);
        return;
      }

      flightRaf = window.requestAnimationFrame(tickFlight);
    };

    flightRaf = window.requestAnimationFrame(tickFlight);
  }

  function skipFlight() {
    if (appState !== 'playing') return;
    const position = activeFlight
      ? { x: activeFlight.x, y: activeFlight.y }
      : lastBurstPos;
    finishFlight(position.x, position.y);
  }

  function finishFlight(x, y) {
    if (appState !== 'playing') return;

    window.cancelAnimationFrame(flightRaf);
    flightRaf = 0;
    activeFlight = null;
    flightLayer.replaceChildren();
    skipBtn.hidden = true;

    intro.classList.add('is-leaving');
    intro.hidden = true;
    intro.setAttribute('aria-hidden', 'true');
    intro.classList.remove('is-leaving');

    lastBurstPos = {
      x: clamp(x, 20, window.innerWidth - 20),
      y: clamp(y, 50, window.innerHeight - 50)
    };

    revealFinal();
  }

  /* ---------- Choreography: Act II reveal ---------- */

  function revealFinal() {
    if (appState !== 'playing') return;

    clearTimeline();
    setState('revealing');
    hideToast();

    wish.hidden = false;
    wish.setAttribute('aria-hidden', 'false');

    // Force a reflow so the reveal transitions always start from zero.
    void wish.offsetWidth;
    wish.classList.add('is-active');

    burstFlash.style.setProperty('--flash-x', `${lastBurstPos.x}px`);
    burstFlash.style.setProperty('--flash-y', `${lastBurstPos.y}px`);
    burstFlash.classList.remove('is-on');
    void burstFlash.offsetWidth;
    burstFlash.classList.add('is-on');

    const W = window.innerWidth;
    const H = window.innerHeight;
    const narrow = W <= 920;

    // The crane becomes the first firework.
    fx.burst(lastBurstPos.x, lastBurstPos.y, {
      palette: 'gold',
      count: reducedMotion ? 55 : 195,
      power: reducedMotion ? 0.55 : 1,
      flashR: reducedMotion ? 95 : narrow ? 150 : 195,
      glitter: !reducedMotion
    });
    sound.boom(0.02, reducedMotion ? 0.3 : 0.86);

    if (!reducedMotion) {
      const shortLandscape = H < 560;
      const positions = narrow && !shortLandscape
        ? [[0.46, 0.21], [0.7, 0.25], [0.72, 0.61]]
        : [[0.44, 0.3], [0.83, 0.29], [0.8, 0.62]];

      const secondary = [
        { delay: 260, x: W * positions[0][0], y: H * positions[0][1], palette: 'jade', count: 120, power: 0.78, flashR: narrow ? 100 : 148, boom: 0.3 },
        { delay: 560, x: W * positions[1][0], y: H * positions[1][1], palette: 'rose', count: 110, power: 0.76, flashR: narrow ? 96 : 142, boom: 0.28 },
        { delay: 880, x: W * positions[2][0], y: H * positions[2][1], palette: 'dawn', count: 86, power: 0.64, flashR: narrow ? 84 : 124, boom: 0.22 }
      ];

      secondary.forEach((shot) => {
        later(() => {
          if (!canReveal()) return;
          fx.burst(shot.x, shot.y, {
            palette: shot.palette,
            count: shot.count,
            power: shot.power,
            flashR: shot.flashR
          });
          sound.boom(0.01, shot.boom);
        }, shot.delay);
      });
    }

    const chimes = reducedMotion
      ? [[783.99, 0.06, 0.04]]
      : [
          [783.99, 0.1, 0.052],
          [880, 0.42, 0.04],
          [987.77, 0.72, 0.039],
          [1174.66, 1.02, 0.035],
          [1318.51, 1.32, 0.029],
          [783.99, 1.7, 0.022]
        ];
    chimes.forEach(([frequency, delay, volume]) => {
      sound.chime(frequency, delay, volume, 2.8);
    });

    later(() => {
      announcer.textContent = '元旦彩蛋已开启。zjy，折纸鸢，Zephyr_JY。祝你元旦快乐，新年天天开心。';
    }, reducedMotion ? 80 : 240);

    later(() => {
      if (wish.hidden) return;
      try {
        wishTitle.focus({ preventScroll: true });
      } catch (error) {
        wishTitle.focus();
      }
    }, reducedMotion ? 140 : 320);

    later(() => {
      if (appState === 'revealing') {
        setState('final');
        replayBtn.hidden = false;
      }
    }, reducedMotion ? 480 : REVEAL_SETTLE_MS);
  }

  /* ---------- Replay / home ---------- */

  function resetExperience() {
    clearTimeline();
    window.cancelAnimationFrame(flightRaf);
    flightRaf = 0;
    flightToken += 1;
    activeFlight = null;
    flightLayer.replaceChildren();

    skipBtn.hidden = true;
    replayBtn.hidden = true;
    burstFlash.classList.remove('is-on');

    fx.clear();
    toastGeneration += 1;
    hideToast();
    secretProgress = 0;
    lastSecretAt = 0;
    lastSecretKeyAt = 0;
    body.classList.remove('has-secret');
    announcer.textContent = '';

    wish.classList.remove('is-active');
    wish.hidden = true;
    wish.setAttribute('aria-hidden', 'true');

    intro.hidden = false;
    intro.removeAttribute('aria-hidden');
    intro.classList.remove('is-leaving');

    setState('intro');
  }

  function goHome() {
    if (appState === 'intro') {
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      return;
    }

    resetExperience();
    window.scrollTo(0, 0);
    later(() => {
      try {
        startBtn.focus({ preventScroll: true });
      } catch (error) {
        startBtn.focus();
      }
    }, 80);
  }

  function replayExperience() {
    if (!canReveal()) return;
    resetExperience();
    window.scrollTo(0, 0);

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (appState === 'intro') startExperience();
      });
    });
  }

  /* ---------- Fireworks on demand ---------- */

  function launchFireworkAt(x, y, palette) {
    if (!canReveal()) return;

    const chosenPalette = palette || pick(['gold', 'jade', 'rose', 'dawn']);
    fx.launch(x, y, {
      palette: chosenPalette,
      count: 160,
      power: 0.88,
      flashR: 142,
      onExplode: () => {
        sound.boom(0, 0.36);
        sound.sparkle(0.03, 0.018);
      }
    });
  }

  function launchRandomFirework() {
    if (!canReveal()) return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const narrow = W <= 920;
    const shortLandscape = H < 560;
    const x = rand(W * 0.26, W * 0.74);
    const yMin = H * (shortLandscape ? 0.36 : narrow ? 0.21 : 0.32);
    const yMax = H * (shortLandscape ? 0.55 : narrow ? 0.4 : 0.55);
    const y = rand(yMin, yMax);
    launchFireworkAt(x, y, pick(['gold', 'jade', 'rose', 'dawn']));
  }

  fireworkBtn.addEventListener('click', () => {
    launchRandomFirework();
  });

  document.addEventListener('click', (event) => {
    if (!canReveal()) return;
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.target.closest('button, a, input, textarea, select, label, .toast')) return;

    const x = clamp(event.clientX, 24, window.innerWidth - 24);
    const y = clamp(event.clientY, 70, window.innerHeight - 110);
    launchFireworkAt(x, y);
  });

  /* ---------- Hidden layer: the Z · J · Y signature ---------- */

  function unlockSecret() {
    if (!canReveal()) return;

    const now = performance.now();
    if (now - lastSecretAt < 1400) return;
    lastSecretAt = now;

    const W = window.innerWidth;
    const H = window.innerHeight;
    const narrow = W <= 920;
    const shortLandscape = H < 560;
    const points = narrow && !shortLandscape
      ? [[W * 0.26, H * 0.24, 0.86], [W * 0.73, H * 0.25, 0.84], [W * 0.5, H * 0.18, 0.8]]
      : [[W * 0.3, H * 0.33, 0.86], [W * 0.72, H * 0.33, 0.82], [W * 0.52, H * 0.3, 0.78]];
    const colors = ['jade', 'rose', 'gold'];

    points.forEach(([x, y, power], index) => {
      later(() => {
        if (!canReveal()) return;
        fx.burst(x, y, {
          palette: colors[index],
          count: 138,
          power,
          flashR: narrow ? 115 : 155
        });
        sound.boom(0.01, 0.42);
      }, index * 170);
    });

    sound.sparkle(0.03, 0.027);
    sound.chime(1046.5, 0.05, 0.03, 2.2);
    sound.chime(1318.51, 0.22, 0.026, 2.2);

    body.classList.add('has-secret');
    showToast(SECRET_TEXT, SECRET_SIGN);
  }

  signatureTrigger.addEventListener('click', unlockSecret);

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.key === 'Escape') {
      if (appState === 'playing') {
        event.preventDefault();
        skipFlight();
        return;
      }
      if (!toast.hidden) hideToast();
      return;
    }

    const target = event.target;
    const tagName = target && target.tagName ? target.tagName.toLowerCase() : '';
    if (tagName === 'input' || tagName === 'textarea' || tagName === 'select' || (target && target.isContentEditable)) {
      return;
    }

    if (!canReveal() || event.repeat) return;

    const key = String(event.key || '').toLowerCase();
    if (key !== 'z' && key !== 'j' && key !== 'y') return;

    const now = performance.now();
    if (now - lastSecretKeyAt > 1800) secretProgress = 0;
    lastSecretKeyAt = now;

    const expected = 'zjy';
    if (key === expected[secretProgress]) {
      secretProgress += 1;
    } else {
      secretProgress = key === 'z' ? 1 : 0;
    }

    if (secretProgress === 3) {
      secretProgress = 0;
      unlockSecret();
    }
  });

  /* ---------- Global controls ---------- */

  startBtn.addEventListener('click', startExperience);
  skipBtn.addEventListener('click', skipFlight);
  replayBtn.addEventListener('click', replayExperience);
  brandBtn.addEventListener('click', goHome);

  /* ---------- Fine-pointer glow ---------- */

  const finePointerQuery = window.matchMedia
    ? window.matchMedia('(hover: hover) and (pointer: fine)')
    : { matches: false };

  if (finePointerQuery.matches) {
    window.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      cursorGlow.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
      body.classList.add('has-pointer');
    }, { passive: true });

    document.documentElement.addEventListener('mouseleave', () => {
      body.classList.remove('has-pointer');
    });
  }

  /* ---------- Resize & motion preference ---------- */

  let resizeFrame = 0;
  window.addEventListener('resize', () => {
    if (resizeFrame) return;
    resizeFrame = window.requestAnimationFrame(() => {
      resizeFrame = 0;
      sky.resize();
      fx.resize();
    });
  }, { passive: true });

  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', (event) => {
      reducedMotion = event.matches;
      sky.reduced = event.matches;
    });
  }

  /* ---------- One shared animation loop ---------- */

  let previousTime = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - previousTime) / 1000));
    previousTime = now;

    sky.draw(now / 1000, dt);
    fx.update(now / 1000, dt);

    window.requestAnimationFrame(frame);
  }

  window.requestAnimationFrame((now) => {
    previousTime = now;
    frame(now);
  });

})();
