import './styles.css';
import { FIXED_DT_MS } from './game/constants';
import { GameEngine, VictorySummary } from './game/GameEngine';
import { InputController } from './game/InputController';
import { SoundEngine } from './audio/SoundEngine';
import { CanvasRenderer } from './render/CanvasRenderer';
import { COLOR_THEMES } from './render/Palette';
import { ParticleSystem } from './render/Particles';

function getElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing DOM element #${id}`);
  }
  return el as T;
}

function bootstrap(): void {
  const canvas = getElement<HTMLCanvasElement>('game-canvas');
  const hudLevelLabel = getElement<HTMLSpanElement>('hud-level-label');
  const shotCountEl = getElement<HTMLElement>('shot-count');
  const parTargetEl = getElement<HTMLSpanElement>('par-target');
  const ballPillsEl = getElement<HTMLDivElement>('ball-pills');
  const turnBadgeEl = getElement<HTMLSpanElement>('turn-badge');
  const subtitleEl = getElement<HTMLParagraphElement>('level-subtitle');

  const btnLevels = getElement<HTMLButtonElement>('btn-levels');
  const btnReset = getElement<HTMLButtonElement>('btn-reset');
  const btnMute = getElement<HTMLButtonElement>('btn-mute');
  const muteIcon = getElement<HTMLSpanElement>('mute-icon');

  const victoryModal = getElement<HTMLDivElement>('victory-modal');
  const victoryKicker = getElement<HTMLSpanElement>('victory-kicker');
  const victoryTitle = getElement<HTMLHeadingElement>('victory-title');
  const victoryStars = getElement<HTMLDivElement>('victory-stars');
  const victoryShots = getElement<HTMLElement>('victory-shots');
  const victoryPar = getElement<HTMLElement>('victory-par');
  const victoryBest = getElement<HTMLElement>('victory-best');
  const btnRetry = getElement<HTMLButtonElement>('btn-retry');
  const btnNext = getElement<HTMLButtonElement>('btn-next');

  const levelsModal = getElement<HTMLDivElement>('levels-modal');
  const btnCloseLevels = getElement<HTMLButtonElement>('btn-close-levels');
  const levelsGrid = getElement<HTMLDivElement>('levels-grid');

  const particles = new ParticleSystem();
  const sound = new SoundEngine();
  const renderer = new CanvasRenderer(canvas, particles);

  let engine!: GameEngine;

  const syncHud = (): void => {
    if (!engine) return;
    const level = engine.getCurrentLevel();
    const index = engine.getCurrentLevelIndex();
    const total = engine.levels.length;
    const phase = engine.getPhase();
    const selectedId = engine.getSelectedBallId();

    hudLevelLabel.textContent = `Fase ${index + 1}/${total} • ${level.name}`;
    shotCountEl.textContent = String(engine.getShots());
    parTargetEl.textContent = `★★★ ≤ ${level.par[0]}`;
    subtitleEl.textContent = level.subtitle;

    // Mute button
    const muted = engine.isMuted();
    sound.setMuted(muted);
    btnMute.setAttribute('aria-pressed', String(muted));
    muteIcon.textContent = muted ? '🔇' : '🔊';

    // Turn badge
    turnBadgeEl.classList.remove('is-aiming', 'is-simulating', 'is-victory');
    if (phase === 'AIMING') {
      turnBadgeEl.textContent = 'Sua vez';
      turnBadgeEl.classList.add('is-aiming');
    } else if (phase === 'SIMULATING') {
      turnBadgeEl.textContent = 'Em movimento';
      turnBadgeEl.classList.add('is-simulating');
    } else {
      turnBadgeEl.textContent = 'Concluída!';
      turnBadgeEl.classList.add('is-victory');
    }

    // Ball selector pills
    ballPillsEl.innerHTML = '';
    const canSelect = phase === 'AIMING';
    for (const ball of engine.physics.getBalls()) {
      const theme = COLOR_THEMES[ball.color];
      const scored = ball.scoredBucketId !== null;
      const isSelected = ball.id === selectedId && canSelect;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ball-pill';
      if (isSelected) btn.classList.add('is-selected');
      if (scored) btn.classList.add('is-scored');
      btn.disabled = !canSelect || scored;
      btn.title = scored
        ? `${theme.label}: no balde`
        : `Selecionar bola ${theme.label}`;

      const dot = document.createElement('span');
      dot.className = `ball-dot ${ball.color}`;
      btn.appendChild(dot);

      const label = document.createElement('span');
      label.textContent = scored ? `${theme.label} ✓` : theme.label;
      btn.appendChild(label);

      btn.addEventListener('click', () => {
        sound.unlock();
        engine.selectBall(ball.id);
      });

      ballPillsEl.appendChild(btn);
    }
  };

  const renderVictoryModal = (summary: VictorySummary): void => {
    const level = engine.getCurrentLevel();
    const save = engine.getSaveData().levels[summary.levelId];

    victoryKicker.textContent = `Fase ${engine.getCurrentLevelIndex() + 1} • ${level.name}`;
    victoryTitle.textContent = summary.isLastLevel
      ? 'Todas as Fases Concluídas!'
      : 'Fase Concluída!';

    victoryStars.innerHTML = '';
    for (let i = 1; i <= 3; i++) {
      const star = document.createElement('span');
      star.className = `star-glyph ${i <= summary.stars ? 'earned' : 'empty'}`;
      star.style.animationDelay = `${(i - 1) * 0.12}s`;
      star.textContent = '★';
      victoryStars.appendChild(star);
    }

    victoryShots.textContent = String(summary.shots);
    victoryPar.textContent = `≤ ${summary.par[0]}`;
    victoryBest.textContent = String(save?.bestShots ?? summary.shots);

    btnNext.textContent = summary.isLastLevel
      ? 'Voltar à Fase 1 →'
      : 'Próxima Fase →';

    victoryModal.classList.remove('hidden');
  };

  const renderLevelsModal = (): void => {
    const save = engine.getSaveData();
    const currentIdx = engine.getCurrentLevelIndex();
    levelsGrid.innerHTML = '';

    engine.levels.forEach((lvl, idx) => {
      const prog = save.levels[lvl.id];
      const bestStars = prog?.bestStars ?? 0;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'level-card-btn';
      if (idx === currentIdx) card.classList.add('is-current');

      const num = document.createElement('span');
      num.className = 'level-card-num';
      num.textContent = `Fase ${idx + 1}`;
      card.appendChild(num);

      const name = document.createElement('span');
      name.className = 'level-card-name';
      name.textContent = lvl.name;
      card.appendChild(name);

      const meta = document.createElement('div');
      meta.className = 'level-card-meta';

      const starsSpan = document.createElement('span');
      starsSpan.className = 'level-card-stars';
      for (let s = 1; s <= 3; s++) {
        const g = document.createElement('span');
        g.textContent = '★';
        if (s > bestStars) g.className = 'dim';
        starsSpan.appendChild(g);
      }
      meta.appendChild(starsSpan);

      const bestSpan = document.createElement('span');
      bestSpan.className = 'level-card-best';
      bestSpan.textContent = prog ? `Melhor: ${prog.bestShots}` : `Par: ${lvl.par[0]}`;
      meta.appendChild(bestSpan);

      card.appendChild(meta);

      card.addEventListener('click', () => {
        sound.unlock();
        sound.playSelect();
        levelsModal.classList.add('hidden');
        victoryModal.classList.add('hidden');
        engine.loadLevel(idx);
      });

      levelsGrid.appendChild(card);
    });
  };

  engine = new GameEngine(undefined, {
    onStateChange: syncHud,
    onPhysicsEvents: (events) => {
      for (const ev of events) {
        particles.handlePhysicsEvent(ev);
        sound.handlePhysicsEvent(ev);
      }
    },
    onLaunch: (_ball, power) => {
      sound.playLaunch(power);
    },
    onSelectBall: () => {
      sound.playSelect();
    },
    onVictory: (summary) => {
      particles.spawnVictory();
      sound.playVictory();
      renderVictoryModal(summary);
    },
  });

  const input = new InputController(
    canvas,
    engine,
    renderer.clientToWorld,
    () => sound.unlock(),
  );

  // Initial HUD sync
  syncHud();

  btnReset.addEventListener('click', () => {
    sound.unlock();
    sound.playSelect();
    victoryModal.classList.add('hidden');
    input.cancelAim();
    engine.resetLevel();
  });

  btnMute.addEventListener('click', () => {
    const muted = engine.toggleMuted();
    if (!muted) {
      sound.unlock();
      sound.playSelect();
    }
  });

  btnLevels.addEventListener('click', () => {
    sound.unlock();
    sound.playSelect();
    renderLevelsModal();
    levelsModal.classList.remove('hidden');
  });

  btnCloseLevels.addEventListener('click', () => {
    levelsModal.classList.add('hidden');
  });

  levelsModal.addEventListener('click', (e) => {
    if (e.target === levelsModal) {
      levelsModal.classList.add('hidden');
    }
  });

  btnRetry.addEventListener('click', () => {
    sound.unlock();
    sound.playSelect();
    victoryModal.classList.add('hidden');
    engine.resetLevel();
  });

  btnNext.addEventListener('click', () => {
    sound.unlock();
    sound.playSelect();
    victoryModal.classList.add('hidden');
    if (!engine.nextLevel()) {
      engine.loadLevel(0);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      victoryModal.classList.add('hidden');
      levelsModal.classList.add('hidden');
      input.cancelAim();
      engine.resetLevel();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      sound.unlock();
      engine.cycleSelectedBall();
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      engine.toggleMuted();
    } else if (e.key === 'Escape') {
      input.cancelAim();
      levelsModal.classList.add('hidden');
    }
  });

  window.addEventListener('resize', () => renderer.resize());

  // Fixed-timestep simulation + RAF render loop
  let lastTime = performance.now();
  let accumulator = 0;

  const frame = (now: number): void => {
    const delta = Math.min(50, Math.max(0, now - lastTime));
    lastTime = now;
    accumulator += delta;

    while (accumulator >= FIXED_DT_MS) {
      engine.update(FIXED_DT_MS);
      particles.update(FIXED_DT_MS);
      accumulator -= FIXED_DT_MS;
    }

    renderer.render(engine, now / 1000);
    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

bootstrap();
