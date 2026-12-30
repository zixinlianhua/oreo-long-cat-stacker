import './style.css';
import { SoundFX } from './audio/SoundFX';
import { formatDynamicAltitude } from './config/cosmicZones';
import { OREO_WIDTH, getPieceHeight } from './config/oreoTypes';
import { GameEngine, type HudSnapshot } from './core/GameEngine';
import type { GameMode } from './core/types';
import { createEmptyAssets, loadAllGameAssets } from './render/AssetLoader';
import { drawCosmicBackground } from './render/BackgroundRenderer';
import {
  drawCatBackHair,
  drawCatBottomLegs,
  drawCatHeadHeightLine,
  drawCatHeadTop,
  drawContinuousTwistingCatBody,
  type SpineSample,
} from './render/CatRenderer';
import { renderFullTowerOverview } from './render/FullTowerPreview';
import {
  drawFallingBlocks,
  drawFloatingTexts,
  drawOreoPiece,
  pieceHeightScale,
  drawParticles,
  drawSwingingCrane,
} from './render/OreoRenderer';
import { drawCosmicRuler } from './render/RulerHUD';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

// HUD & Overlay Elements
const hudEl = document.getElementById('hud')!;
const tickerEl = document.getElementById('name-ticker')!;
const tourBanner = document.getElementById('tour-banner')!;
const tourStageText = document.getElementById('tour-stage-text')!;
const startScreen = document.getElementById('start-screen')!;
const gameoverScreen = document.getElementById('gameover-screen')!;

const hudScore = document.getElementById('hud-score')!;
const hudLayers = document.getElementById('hud-layers')!;
const hudLives = document.getElementById('hud-lives')!;
const hudPieceDots = document.getElementById('hud-piece-dots')!;
const hudPieceName = document.getElementById('hud-piece-name')!;
const hudPieceTrait = document.getElementById('hud-piece-trait')!;
const hudTopFace = document.getElementById('hud-top-face')!;
const hudCombo = document.getElementById('hud-combo')!;
const hudOreoEn = document.getElementById('hud-oreo-en')!;
const hudOreoCn = document.getElementById('hud-oreo-cn')!;
const startBestRecord = document.getElementById('start-best-record')!;
const btnFlip = document.getElementById('btn-flip')!;

const goFullPreview = document.getElementById('go-full-preview') as HTMLCanvasElement;
const goZoneBadge = document.getElementById('go-zone-badge')!;
const goCatTitle = document.getElementById('go-cat-title')!;
const goQuote = document.getElementById('go-quote')!;
const goScore = document.getElementById('go-score')!;
const goLayers = document.getElementById('go-layers')!;
const goAltitude = document.getElementById('go-altitude')!;
const goMaxCombo = document.getElementById('go-max-combo')!;
const goSliceCount = document.getElementById('go-slice-count')!;
const goNameEn = document.getElementById('go-name-en')!;
const goNameCn = document.getElementById('go-name-cn')!;
const goGeminiCpp = document.getElementById('go-gemini-cpp')!;

const btnStart = document.getElementById('btn-start')!;
const btnRetry = document.getElementById('btn-retry')!;
const btnMenu = document.getElementById('btn-menu')!;
const btnSavePoster = document.getElementById('btn-save-poster')!;
const btnSkipTour = document.getElementById('btn-skip-tour')!;
const btnMute = document.getElementById('btn-mute')!;
const btnRestartMini = document.getElementById('btn-restart-mini')!;
const modeBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.mode-btn'));

const assets = createEmptyAssets();
void loadAllGameAssets(assets);

const sound = new SoundFX();
const engine = new GameEngine(sound);

let viewWidth = window.innerWidth;
let viewHeight = window.innerHeight;

function resizeCanvas(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewWidth = window.innerWidth;
  viewHeight = window.innerHeight;
  canvas.width = Math.floor(viewWidth * dpr);
  canvas.height = Math.floor(viewHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

function renderHud(snap: HudSnapshot): void {
  const playing = snap.phase === 'playing';
  const touring = snap.phase === 'tour';
  hudEl.classList.toggle('hidden', !playing);
  btnFlip.classList.toggle('hidden', !playing);
  tickerEl.classList.toggle('hidden', !playing && !touring);
  tourBanner.classList.toggle('hidden', !touring);
  startScreen.classList.toggle('hidden', snap.phase !== 'title');
  gameoverScreen.classList.toggle('hidden', snap.phase !== 'gameover');

  if (touring) {
    tourStageText.textContent = snap.tourStageLabel;
  }

  startBestRecord.textContent = `历史最高纪录：${snap.best.bestLayers} 层 · ${snap.best.bestAltitudeLabel}（${snap.best.bestScore} 分）`;

  hudScore.textContent = String(snap.score);
  hudLayers.textContent = String(snap.layers);
  hudLives.innerHTML =
    '<span class="life-on">♥</span>'.repeat(snap.lives) +
    '<span class="life-off">♡</span>'.repeat(Math.max(0, 3 - snap.lives));

  hudPieceDots.innerHTML = '';
  const slicesTopDown = [...snap.nextPiece.slicesBottomToTop].reverse();
  for (const s of slicesTopDown) {
    const dot = document.createElement('span');
    dot.className = `piece-dot ${s === 'O' ? 'o' : 're'}`;
    hudPieceDots.appendChild(dot);
  }
  hudPieceName.textContent = snap.nextPiece.nameCn;
  hudPieceTrait.textContent = snap.nextPiece.traitLabel;
  hudPieceTrait.className = `piece-trait ${snap.nextPiece.dominant === 'O' ? 'trait-o' : 'trait-re'}`;

  hudTopFace.textContent = snap.towerTopFace === 'O' ? '塔顶: ⚫奥' : '塔顶: ⚪利';
  hudTopFace.classList.toggle('slip-alert', snap.willSlipWarning);
  btnFlip.classList.toggle('pulse-suggest', snap.canFlipNext && snap.willSlipWarning);

  if (snap.combo >= 2) {
    hudCombo.classList.remove('hidden');
    hudCombo.textContent = `极其连击 x${snap.combo}`;
  } else {
    hudCombo.classList.add('hidden');
  }

  hudOreoEn.textContent = snap.oreoEnDisplay;
  hudOreoCn.textContent = snap.oreoCnDisplay;

  if (snap.phase === 'gameover') {
    goZoneBadge.textContent = `${snap.zoneLabel} · ${snap.altitudeLabel}`;
    goCatTitle.textContent = snap.finalTitle;
    goQuote.textContent = snap.finalQuote;
    goScore.textContent = String(snap.score);
    goLayers.textContent = `${snap.layers} 层`;
    goAltitude.textContent = snap.altitudeLabel;
    goMaxCombo.textContent = `x${snap.maxCombo}`;
    goSliceCount.textContent = String(snap.sliceCount);
    goNameEn.textContent = snap.oreoEnFull;
    goNameCn.textContent = snap.oreoCnFull;

    const hexCode = `0x${((snap.layers * 17 + snap.score) & 0xff)
      .toString(16)
      .toUpperCase()
      .padStart(2, '0')}`;
    goGeminiCpp.textContent = [
      `// Gemini.cpp :: OreoStackOverflow (${snap.layers} layers)`,
      `[ 极其 喵 ${hexCode} 极其 喵 ]`,
      `[ 喵 极其 (=ω=) 喵 极其 ]`,
      `[ 喵 404 极其 喵 极其 ]`,
    ].join('\n');
  }
}

engine.onHudUpdate = renderHud;
engine.onEnterGameOver = () => {
  renderFullTowerOverview(goFullPreview, engine, assets);
};
engine.emitHud();

// UI Interactions
modeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.mode as GameMode;
    modeBtns.forEach((b) => b.classList.toggle('active', b === btn));
    engine.setMode(mode);
  });
});

btnStart.addEventListener('click', () => engine.startGame());
btnRetry.addEventListener('click', () => engine.startGame());
btnMenu.addEventListener('click', () => engine.returnToTitle());
btnSkipTour.addEventListener('click', (e) => {
  e.stopPropagation();
  engine.skipTour();
});
btnSavePoster.addEventListener('click', () => {
  const link = document.createElement('a');
  link.download = `oreo-long-cat-${engine.getLayersCount()}layers.png`;
  link.href = goFullPreview.toDataURL('image/png');
  link.click();
});
btnRestartMini.addEventListener('click', (e) => {
  e.stopPropagation();
  engine.startGame();
});
btnMute.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.muted = !sound.muted;
  btnMute.textContent = sound.muted ? '🔇' : '🔊';
});

btnFlip.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
});
btnFlip.addEventListener('click', (e) => {
  e.stopPropagation();
  engine.flipCurrentPiece();
});

// Intercept browser context menu on the entire game area so right-click flips cleanly!
const appEl = document.getElementById('app')!;
appEl.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 2) {
    // Right-click flips the hanging Oreo 180° in mid-air (never drops!)
    e.preventDefault();
    if (engine.phase === 'playing') {
      engine.flipCurrentPiece();
    }
    return;
  }
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  if (engine.phase === 'playing' || engine.phase === 'tour') {
    engine.dropCurrentPiece();
  }
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowDown') {
    e.preventDefault();
    if (engine.phase === 'playing' || engine.phase === 'tour') {
      engine.dropCurrentPiece();
    } else if (engine.phase === 'title' || engine.phase === 'gameover') {
      engine.startGame();
    }
  } else if (
    e.code === 'KeyE' ||
    e.code === 'KeyF' ||
    e.code === 'ArrowUp' ||
    e.code === 'ShiftLeft' ||
    e.code === 'ShiftRight'
  ) {
    if (engine.phase === 'playing') {
      e.preventDefault();
      engine.flipCurrentPiece();
    }
  } else if (e.code === 'KeyR' && engine.phase === 'playing') {
    engine.startGame();
  }
});

// Main 60FPS Render Loop
let lastTime = performance.now();

function frame(now: number): void {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  engine.update(dt);
  drawScene();

  requestAnimationFrame(frame);
}

function drawScene(): void {
  const isNarrow = viewWidth < 560;
  const centerX = isNarrow ? viewWidth * 0.44 : viewWidth * 0.47;
  const groundMargin = Math.max(88, Math.min(126, viewHeight * 0.145));

  const shakeX =
    engine.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * engine.shakeStrength : 0;
  const shakeY =
    engine.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * engine.shakeStrength : 0;

  const worldToScreenX = (wx: number): number => centerX + wx + shakeX;
  const worldToScreenY = (wy: number): number =>
    viewHeight - groundMargin - (wy - engine.cameraY) + shakeY;

  const groundScreenY = worldToScreenY(0);
  const topWorldY = engine.getTopWorldY();

  // 1. Illustrated Cosmic Panorama + 0km Grass Record Sign + @Grok Spectator Sticker
  drawCosmicBackground(
    ctx,
    viewWidth,
    viewHeight,
    engine.cameraY,
    groundScreenY,
    centerX + shakeX,
    engine.time,
    engine.best,
    engine.grokPopupTimer,
    assets,
  );

  // 2. Back flowing purple-pink hair drawn FIRST behind the entire unified cat & Oreos (ZERO hair cuts!)
  const topIdx = engine.stack.length - 1;
  // The top biscuit rotates about its bottom edge and compresses on impact.
  const top = engine.getTopBlock();
  const topTilt = engine.getBlockTiltAngle(topIdx);
  const topH = top.height * pieceHeightScale(top.squish);
  const topCatX = worldToScreenX(engine.getBlockWorldX(topIdx)) + Math.sin(topTilt) * topH;
  const topCatY = worldToScreenY(top.bottomY + Math.cos(topTilt) * topH);
  const baseFeetX = worldToScreenX(engine.getBaseFeetWorldX());

  drawCatBackHair(
    ctx,
    topCatX,
    topCatY,
    engine.catExpression,
    assets,
    topTilt,
    1,
    engine.catSquish,
  );

  // 3. CONTINUOUS TWISTING CAT BODY snaking smoothly from 0 km legs up to her collar (exact unified width!)
  const spine: SpineSample[] = [{ x: baseFeetX, y: worldToScreenY(72) }];
  for (let i = 0; i < engine.stack.length; i++) {
    const blk = engine.stack[i];
    spine.push({
      x: worldToScreenX(engine.getBlockWorldX(i)),
      y: worldToScreenY(blk.bottomY + blk.height * 0.5),
    });
  }
  spine.push({ x: topCatX, y: topCatY - 6 });
  drawContinuousTwistingCatBody(ctx, spine, assets, viewHeight);

  // 4. HachiPet Cat Bottom Legs, Skirt Charms & Fluffy Tail planted on 0 km grass (feathered into torso!)
  if (groundScreenY < viewHeight + 180) {
    drawCatBottomLegs(ctx, baseFeetX, groundScreenY, engine.time, assets);
  }

  // 5. Oreo Stack in Tower Bloxx proportions & subtle lean tilt!
  for (let i = 0; i < engine.stack.length; i++) {
    const blk = engine.stack[i];
    const syBottom = worldToScreenY(blk.bottomY);
    if (syBottom < -100 || syBottom - blk.height > viewHeight + 100) continue;

    const sx = worldToScreenX(engine.getBlockWorldX(i));
    const tilt = engine.getBlockTiltAngle(i);
    const recentlyPerfect = blk.wasPerfect && engine.time - blk.placedAt < 0.45;
    drawOreoPiece(
      ctx,
      blk.def,
      sx,
      syBottom,
      blk.width,
      blk.squish,
      tilt,
      recentlyPerfect,
      blk.height,
    );
  }

  // 6. HachiPet Cat Head & Paws perched seamlessly on top of the highest Oreo + Dashed Crown Height Line!
  const headTopScreenY = drawCatHeadTop(
    ctx,
    topCatX,
    topCatY,
    engine.catExpression,
    engine.catSpeech,
    engine.time,
    viewWidth,
    assets,
    topTilt,
    1,
    true,
    engine.catSquish,
  );

  if (engine.phase === 'playing' || engine.phase === 'tour') {
    // Only show crown dashed line while head is visible on screen
    if (headTopScreenY > 40 && headTopScreenY < viewHeight - 30) {
      drawCatHeadHeightLine(
        ctx,
        topCatX,
        headTopScreenY,
        viewWidth,
        formatDynamicAltitude(topWorldY),
        engine.getLayersCount(),
        isNarrow,
      );
    }
  }

  // 7. Falling / Tumbling Oreo blocks
  drawFallingBlocks(ctx, engine.fallingBlocks, worldToScreenX, worldToScreenY);

  // 8. Top Swinging Pendulum Crane (Tower Bloxx style)
  if (engine.phase === 'playing') {
    const bob = engine.getCraneBobPos();
    const pieceH = getPieceHeight(engine.currentPiece.slicesBottomToTop);
    drawSwingingCrane(
      ctx,
      worldToScreenX(engine.cranePivotX),
      worldToScreenY(engine.cranePivotY),
      worldToScreenX(bob.x),
      worldToScreenY(bob.bottomY),
      engine.currentPiece,
      OREO_WIDTH,
      pieceH,
      bob.angle,
      engine.hasCranePiece,
      engine.getLayersCount() < 4,
      engine.getCraneFlipScaleY(),
      engine.shouldShowFlipHint(),
      engine.willCurrentPieceSlip(),
      engine.time,
    );
  }

  // 9. Particles & Floating Score / Shout Popups
  drawParticles(ctx, engine.particles, worldToScreenX, worldToScreenY);
  drawFloatingTexts(ctx, engine.floatingTexts, worldToScreenX, worldToScreenY);

  // 10. Right-hand Cosmic Altitude Ruler & Milestone Toast
  drawCosmicRuler(
    ctx,
    viewWidth,
    viewHeight,
    engine.cameraY,
    groundScreenY,
    topWorldY,
    engine.milestoneToast,
  );
}

requestAnimationFrame(frame);
