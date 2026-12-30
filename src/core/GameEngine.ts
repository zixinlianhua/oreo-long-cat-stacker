import {
  COSMIC_MILESTONES,
  formatDynamicAltitude,
  getMilestoneForWorldY,
} from '../config/cosmicZones';
import {
  OREO_WIDTH,
  STARTER_BASE_PIECE,
  getFlippedPiece,
  getPieceHeight,
  pickNextPiece,
} from '../config/oreoTypes';
import { SoundFX } from '../audio/SoundFX';
import { buildOreoNames, generateFinalCatTitle } from './NameGenerator';
import type {
  BestRecord,
  CatExpression,
  CatSpeech,
  ContactKind,
  FallingBlock,
  FloatingText,
  GameMode,
  GamePhase,
  MilestoneEvent,
  OreoPieceDef,
  Particle,
  SliceType,
  TowerBlock,
} from './types';

export const CAT_LEG_HEIGHT = 132;
const GRAVITY = 2400;
const BASE_PERFECT_PX = 10.5;
const BASE_MAX_LAND_PX = 54;
const FLIP_ANIM_DURATION = 0.14;
const STORAGE_KEY = 'oreo_long_cat_best_v1';

interface ContactResolution {
  kind: ContactKind;
  stick: boolean;
  pullToCenter: number;
  slideScale: number;
  /** Positive increases jelly wobble; negative damps/stabilizes tower sway */
  swayDelta: number;
}

/**
 * Core seam chemistry: compares exposed tower top (`prevTop`) with landing block bottom (`newPiece.bottom`).
 * - O + O: dry-biscuit slip/skating (heavy OOO slides 1.4x farther unless nailed Perfect!)
 * - RE + RE: super sticky glue (pulls toward center, zero slip) + soft jelly bounce wobble!
 * - O + RE / RE + O: classic crisp lock (pulls gently toward center; heavy OOO on RE acts as ultimate anchor!)
 */
function resolveContact(
  prevTop: SliceType,
  newPiece: OreoPieceDef,
  isPerfect: boolean,
): ContactResolution {
  if (prevTop === 'O' && newPiece.bottom === 'O') {
    return {
      kind: 'slip',
      stick: false,
      pullToCenter: 0,
      slideScale: isPerfect ? 0 : newPiece.id === 'OOO' ? 1.45 : 1.0,
      swayDelta: -4.2 * newPiece.massWeight,
    };
  }
  if (prevTop === 'RE' && newPiece.bottom === 'RE') {
    return {
      kind: 'sticky_jelly',
      stick: true,
      pullToCenter: 0.24,
      slideScale: 0,
      swayDelta: 7.5 + newPiece.bounceFactor * 11,
    };
  }
  return {
    kind: 'classic_lock',
    stick: true,
    pullToCenter: 0.16,
    slideScale: 0,
    swayDelta: -4.8 * newPiece.massWeight,
  };
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  layers: number;
  lives: number;
  combo: number;
  maxCombo: number;
  nextPiece: OreoPieceDef;
  towerTopFace: SliceType;
  willSlipWarning: boolean;
  canFlipNext: boolean;
  oreoEnDisplay: string;
  oreoCnDisplay: string;
  oreoEnFull: string;
  oreoCnFull: string;
  sliceCount: number;
  altitudeLabel: string;
  zoneLabel: string;
  finalTitle: string;
  finalQuote: string;
  best: BestRecord;
  tourStageLabel: string;
}

export class GameEngine {
  public phase: GamePhase = 'title';
  public mode: GameMode = 'combo';
  public sound: SoundFX;

  public stack: TowerBlock[] = [];
  public allSlices: SliceType[] = [];
  public fallingBlocks: FallingBlock[] = [];
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];

  // Scoring & state
  public score = 0;
  public lives = 3;
  public perfectCombo = 0;
  public maxCombo = 0;
  public superCreamTriggers = 0;
  public best: BestRecord = {
    bestLayers: 0,
    bestScore: 0,
    bestAltitudeLabel: '0 km',
  };

  // Pure-math Tower Bloxx inverted-pendulum sway + impact recoil (zero rigid-body jitter!)
  public time = 0;
  public swayPhase = 0;
  public swayAmp = 0;
  public imbalance = 0;
  private recoilOffset = 0;
  private recoilVel = 0;

  // Classic Tower Bloxx top-edge pendulum crane + 180° flip animation state
  public cranePhase = 0;
  public cranePivotX = 0;
  public cranePivotY = 510;
  public craneRopeLength = 155;
  public currentPiece: OreoPieceDef = STARTER_BASE_PIECE;
  public hasCranePiece = true;
  public flipAnimTimer = 0;
  private spawnDelayTimer = 0;
  private tourTriggerDelayTimer = 0;

  // End-of-game panoramic camera tour (top -> bottom -> top)
  private tourStage: 'down' | 'pauseBottom' | 'up' = 'down';
  private tourTimer = 0;
  private tourStartY = 0;
  private tourDownDuration = 1.6;
  private tourUpDuration = 1.6;
  public tourStageLabel = '';

  // Camera & screen shake
  public cameraY = 0;
  public targetCameraY = 0;
  public shakeTimer = 0;
  public shakeStrength = 0;

  // Cat head unified elastic squish (ZERO detached floating hop gap!)
  public catExpression: CatExpression = 'normal';
  private catExprTimer = 0;
  public catSquish = 0;
  public catSpeech: CatSpeech | null = null;

  // Milestones & @Grok easter egg
  private learnedContacts = new Set<string>();
  private crossedMilestoneIds = new Set<string>();
  public milestoneToast: MilestoneEvent | null = null;
  public grokPopupTimer = 0;
  public grokTriggered = false;

  public onHudUpdate?: (snap: HudSnapshot) => void;
  public onEnterGameOver?: () => void;

  constructor(sound: SoundFX) {
    this.sound = sound;
    this.loadBestRecord();
    this.resetWorld('title');
  }

  private loadBestRecord(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<BestRecord>;
        this.best = {
          bestLayers: parsed.bestLayers ?? 0,
          bestScore: parsed.bestScore ?? 0,
          bestAltitudeLabel: parsed.bestAltitudeLabel ?? '0 km',
        };
      }
    } catch {
      // Ignore storage errors
    }
  }

  private saveBestRecord(): void {
    const layers = this.getLayersCount();
    const topY = this.getTopWorldY();
    let changed = false;
    if (layers > this.best.bestLayers) {
      this.best.bestLayers = layers;
      this.best.bestAltitudeLabel = formatDynamicAltitude(topY);
      changed = true;
    }
    if (this.score > this.best.bestScore) {
      this.best.bestScore = this.score;
      changed = true;
    }
    if (changed) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.best));
      } catch {
        // Ignore storage errors
      }
    }
  }

  public setMode(mode: GameMode): void {
    this.mode = mode;
    if (this.phase === 'title') {
      this.currentPiece = pickNextPiece(this.mode, 0, 0);
      this.emitHud();
    }
  }

  public startGame(): void {
    this.sound.unlock();
    this.resetWorld('playing');
    this.setCatSpeech('对准猫爪，点一下放下！', 'normal', 3.5);
    this.emitHud();
  }

  public returnToTitle(): void {
    this.resetWorld('title');
    this.emitHud();
  }

  public skipTour(): void {
    if (this.phase !== 'tour') return;
    this.finishTourToGameOver();
  }

  public resetWorld(nextPhase: GamePhase): void {
    this.phase = nextPhase;
    this.score = 0;
    this.lives = 3;
    this.perfectCombo = 0;
    this.maxCombo = 0;
    this.superCreamTriggers = 0;

    this.swayPhase = 0;
    this.swayAmp = 0;
    this.imbalance = 0;
    this.recoilOffset = 0;
    this.recoilVel = 0;

    this.cranePhase = 0;
    this.cranePivotX = 0;
    this.flipAnimTimer = 0;
    this.spawnDelayTimer = 0;
    this.tourTriggerDelayTimer = 0;
    this.tourStage = 'down';
    this.tourTimer = 0;
    this.tourStageLabel = '';

    this.fallingBlocks = [];
    this.particles = [];
    this.floatingTexts = [];
    this.crossedMilestoneIds.clear();
    this.milestoneToast = null;
    this.grokPopupTimer = 0;
    this.grokTriggered = false;

    this.catExpression = 'normal';
    this.catExprTimer = 0;
    this.catSquish = 0;
    this.catSpeech = null;

    const starterH = getPieceHeight(STARTER_BASE_PIECE.slicesBottomToTop);
    this.stack = [
      {
        index: 0,
        def: STARTER_BASE_PIECE,
        localOffsetX: 0,
        cumOffsetX: 0,
        bottomY: CAT_LEG_HEIGHT,
        height: starterH,
        width: OREO_WIDTH,
        squish: 0,
        slideVel: 0,
        slideTimer: 0,
        placedAt: this.time,
        wasPerfect: false,
      },
    ];
    this.allSlices = [...STARTER_BASE_PIECE.slicesBottomToTop];

    this.currentPiece = pickNextPiece(this.mode, 0, 0);
    this.hasCranePiece = true;

    this.cameraY = 0;
    this.targetCameraY = 0;
    this.cranePivotY = this.getTopWorldY() + 450;
  }

  public getLayersCount(): number {
    return Math.max(0, this.stack.length - 1);
  }

  public getTopBlock(): TowerBlock {
    return this.stack[this.stack.length - 1];
  }

  public getTopWorldY(): number {
    const top = this.getTopBlock();
    return top.bottomY + top.height;
  }

  public getTowerTopFace(): SliceType {
    return this.getTopBlock().def.top;
  }

  /** True when the currently hanging crane block's bottom 'O' will skate on the tower's top 'O'! */
  public willCurrentPieceSlip(): boolean {
    if (!this.hasCranePiece) return false;
    return this.getTowerTopFace() === 'O' && this.currentPiece.bottom === 'O';
  }

  /** Smart anti-forgetfulness hint: show "↻ 右键翻面" ONLY when a flippable piece is about to O+O slip (first 10 layers)! */
  public shouldShowFlipHint(): boolean {
    if (this.phase !== 'playing' || !this.hasCranePiece) return false;
    if (this.getLayersCount() >= 10) return false;
    return Boolean(this.currentPiece.flipToId) && this.willCurrentPieceSlip();
  }

  /** Vertical scaleY multiplier during the snappy 0.14s 180° flip animation */
  public getCraneFlipScaleY(): number {
    if (this.flipAnimTimer <= 0) return 1;
    // progress 0 -> 1: goes 1 -> 0.08 -> 1 cleanly!
    const p = 1 - this.flipAnimTimer / FLIP_ANIM_DURATION;
    return Math.max(0.08, Math.abs(Math.cos(p * Math.PI)));
  }

  /**
   * Mid-air 180° flip (Right-Click / E / F / Shift / ArrowUp / Mobile Button):
   * - Asymmetric pieces (奥利 ↔ 利奥, 奥利利 ↔ 利利奥) flip their top & bottom faces!
   * - Symmetric pieces (奥奥奥 / 利利利 / 奥利奥 / 单奥 / 单利) spin & deliver the "翻了个寂寞" cold joke!
   */
  public flipCurrentPiece(): void {
    if (this.phase !== 'playing') return;
    if (!this.hasCranePiece || this.tourTriggerDelayTimer > 0) return;
    if (this.flipAnimTimer > 0.02) return; // tiny cooldown prevents ceiling-fan jitter

    this.sound.unlock();
    this.flipAnimTimer = FLIP_ANIM_DURATION;

    const bob = this.getCraneBobPos();
    const flipped = getFlippedPiece(this.currentPiece);

    if (flipped) {
      this.currentPiece = flipped;
      this.sound.playFlip(false);
      this.floatingTexts.push({
        text: `↻ 翻成 ${flipped.nameCn}!`,
        subText: flipped.bottom === 'RE' ? '底面变奶油·粘稳啦' : '顶面变奶油·铺胶水',
        x: bob.x,
        y: bob.bottomY - 12,
        vy: 42,
        color: '#a8f0ff',
        scale: 0.92,
        life: 0.78,
        maxLife: 0.78,
      });
      this.emitHud();
    } else {
      // Symmetric piece cold joke!
      this.sound.playFlip(true);
      let joke = '翻了个寂寞喵！';
      if (this.currentPiece.id === 'OOO' || this.currentPiece.id === 'PURE_O') {
        joke = '还是奥！翻了个寂寞喵！';
      } else if (this.currentPiece.id === 'RERERE' || this.currentPiece.id === 'PURE_RE') {
        joke = '全是奶油！翻了个寂寞喵！';
      } else {
        joke = '上下对称！翻了个寂寞喵！';
      }
      this.setCatSpeech(joke, 'normal', 1.15);
      this.floatingTexts.push({
        text: '↻ 翻了个寂寞!',
        subText: this.currentPiece.id === 'OOO' ? '还是奥!!' : '上下一模一样喵',
        x: bob.x,
        y: bob.bottomY - 12,
        vy: 44,
        color: '#ffd6f5',
        scale: 0.9,
        life: 0.85,
        maxLife: 0.85,
      });
    }
  }

  /**
   * Unified Cat + Tower X position for block i:
   * Includes BOTH Tower Bloxx inverted-pendulum sway AND unified panic tremor so the entire cat
   * (feet -> continuous body -> Oreos -> head + hair) shakes as ONE solid organic creature!
   */
  public getBlockWorldX(index: number): number {
    const blk = this.stack[index];
    if (!blk) return 0;
    const topIdx = this.stack.length - 1;
    const panicFactor = this.catExpression === 'panic' ? Math.sin(this.time * 54) * 5.2 : 0;
    if (topIdx <= 0) {
      return blk.cumOffsetX + panicFactor * 0.7;
    }
    const t = index / topIdx;
    const bendCurve = Math.pow(t, 1.55);
    const dynamicSway = (Math.sin(this.swayPhase) * this.swayAmp + this.recoilOffset) * bendCurve;
    // Smooth panic tremor along the whole body (0.18 at waist -> 1.0 at head)
    const unifiedPanic = panicFactor * (0.18 + 0.82 * Math.pow(t, 0.75));
    return blk.cumOffsetX + dynamicSway + unifiedPanic;
  }

  /** Unified subtle panic tremor at the 0 km feet anchor */
  public getBaseFeetWorldX(): number {
    return this.catExpression === 'panic' ? Math.sin(this.time * 54) * 0.9 : 0;
  }

  public getBlockTiltAngle(index: number): number {
    const topIdx = this.stack.length - 1;
    if (index <= 0 || topIdx <= 0) return 0;
    const t = index / topIdx;
    const tipDisplacement = Math.sin(this.swayPhase) * this.swayAmp + this.recoilOffset;
    const towerHeight = Math.max(220, this.getTopWorldY() - CAT_LEG_HEIGHT);
    const slope = (tipDisplacement * 1.45 * Math.pow(t, 0.55)) / towerHeight;
    return Math.max(-0.14, Math.min(0.14, slope * 0.72));
  }

  public getCraneBobPos(): { x: number; bottomY: number; angle: number; vx: number } {
    const layers = this.getLayersCount();
    const speed = Math.min(3.0, 1.82 + layers * 0.02);
    const maxAngle = Math.min(0.88, 0.62 + layers * 0.0045);
    const angle = Math.sin(this.cranePhase) * maxAngle;
    const dAngleDt = Math.cos(this.cranePhase) * maxAngle * speed;

    const x = this.cranePivotX + Math.sin(angle) * this.craneRopeLength;
    const attachY = this.cranePivotY - Math.cos(angle) * this.craneRopeLength;
    const pieceH = getPieceHeight(this.currentPiece.slicesBottomToTop);
    const vx = Math.cos(angle) * this.craneRopeLength * dAngleDt;

    return {
      x,
      bottomY: attachY - pieceH,
      angle,
      vx,
    };
  }

  public dropCurrentPiece(): void {
    if (this.phase === 'tour') {
      this.skipTour();
      return;
    }
    if (this.phase !== 'playing') return;
    if (!this.hasCranePiece || this.tourTriggerDelayTimer > 0) return;

    const hasActiveFalling = this.fallingBlocks.some((f) => !f.missed);
    if (hasActiveFalling) return;

    this.sound.unlock();
    this.sound.playDrop();

    const bob = this.getCraneBobPos();
    const pieceH = getPieceHeight(this.currentPiece.slicesBottomToTop);

    this.fallingBlocks.push({
      def: this.currentPiece,
      x: bob.x,
      y: bob.bottomY,
      vx: bob.vx * 0.06,
      vy: -160,
      width: OREO_WIDTH,
      height: pieceH,
      rotation: bob.angle * 0.18,
      angularVel: 0,
      missed: false,
    });

    this.hasCranePiece = false;
  }

  public update(dt: number): void {
    const clampedDt = Math.min(dt, 0.04);
    this.time += clampedDt;

    if (this.flipAnimTimer > 0) {
      this.flipAnimTimer = Math.max(0, this.flipAnimTimer - clampedDt);
    }

    const layers = this.getLayersCount();
    const swayFreq = Math.min(2.2, 1.42 + layers * 0.011);
    this.swayPhase += swayFreq * clampedDt;

    const targetSwayAmp =
      layers <= 1
        ? 0
        : Math.max(0, Math.min(78, (layers - 1) * 0.72 + this.imbalance * 0.85));
    this.swayAmp += (targetSwayAmp - this.swayAmp) * Math.min(1, clampedDt * 3.4);

    // Damped spring recoil on impact
    const springK = 28;
    const damping = 5.4;
    const accel = -springK * this.recoilOffset - damping * this.recoilVel;
    this.recoilVel += accel * clampedDt;
    this.recoilOffset += this.recoilVel * clampedDt;

    // Update active O+O post-landing ice-slide on top block!
    this.updateTopBlockSlide(clampedDt);

    // Swinging crane pendulum
    const craneSpeed = Math.min(3.0, 1.82 + layers * 0.02);
    this.cranePhase += craneSpeed * clampedDt;

    const topY = this.getTopWorldY();
    const topBlock = this.getTopBlock();
    const desiredPivotX = topBlock.cumOffsetX * 0.65;
    this.cranePivotX += (desiredPivotX - this.cranePivotX) * Math.min(1, clampedDt * 3.4);
    const desiredPivotY = topY + 455;
    this.cranePivotY += (desiredPivotY - this.cranePivotY) * Math.min(1, clampedDt * 6.0);

    if (this.phase === 'tour') {
      this.updateCameraTour(clampedDt);
    } else {
      this.targetCameraY = Math.max(0, topY - 150);
      this.cameraY += (this.targetCameraY - this.cameraY) * Math.min(1, clampedDt * 5.2);
    }

    for (let i = Math.max(0, this.stack.length - 8); i < this.stack.length; i++) {
      const b = this.stack[i];
      if (b.squish > 0.001) {
        b.squish *= Math.exp(-clampedDt * 11);
      } else {
        b.squish = 0;
      }
    }

    if (this.catSquish > 0.001) {
      this.catSquish *= Math.exp(-clampedDt * 12);
    } else {
      this.catSquish = 0;
    }

    if (this.catExprTimer > 0) {
      this.catExprTimer -= clampedDt;
      if (this.catExprTimer <= 0 && this.phase === 'playing') {
        this.catExpression = 'normal';
      }
    }

    if (this.catSpeech) {
      this.catSpeech.timer -= clampedDt;
      if (this.catSpeech.timer <= 0) {
        this.catSpeech = null;
      }
    }

    if (this.milestoneToast) {
      this.milestoneToast.timer -= clampedDt;
      if (this.milestoneToast.timer <= 0) {
        this.milestoneToast = null;
      }
    }
    if (this.grokPopupTimer > 0) {
      this.grokPopupTimer -= clampedDt;
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer -= clampedDt;
      if (this.shakeTimer <= 0) {
        this.shakeTimer = 0;
        this.shakeStrength = 0;
      }
    }

    if (this.phase === 'playing' && !this.hasCranePiece && this.spawnDelayTimer > 0) {
      this.spawnDelayTimer -= clampedDt;
      if (this.spawnDelayTimer <= 0 && this.tourTriggerDelayTimer <= 0) {
        this.currentPiece = pickNextPiece(
          this.mode,
          this.getLayersCount(),
          this.swayAmp,
          this.currentPiece.id,
        );
        this.hasCranePiece = true;
        this.emitHud();
      }
    }

    if (this.tourTriggerDelayTimer > 0) {
      this.tourTriggerDelayTimer -= clampedDt;
      if (this.tourTriggerDelayTimer <= 0 && this.phase === 'playing') {
        this.beginPanoramicTour();
      }
    }

    this.updateFallingBlocks(clampedDt);
    this.updateParticles(clampedDt);
    this.updateFloatingTexts(clampedDt);
  }

  /**
   * Simulates the dry-biscuit O+O ice-skid after landing!
   * If a slippery block slides too far past the overhang edge, it slips right off and tumbles!
   */
  private updateTopBlockSlide(dt: number): void {
    if (this.phase !== 'playing' || this.stack.length <= 1) return;
    const topIdx = this.stack.length - 1;
    const top = this.stack[topIdx];
    if (top.slideTimer <= 0 || Math.abs(top.slideVel) < 1) {
      top.slideTimer = 0;
      top.slideVel = 0;
      return;
    }

    top.slideTimer -= dt;
    const stepX = top.slideVel * dt;
    top.localOffsetX += stepX;
    top.cumOffsetX += stepX;
    top.slideVel *= Math.exp(-dt * 5.2);

    // Emit subtle skating friction sparks while sliding
    if (Math.random() < 0.55) {
      const worldX = this.getBlockWorldX(topIdx);
      this.particles.push({
        x: worldX - Math.sign(top.slideVel) * (top.width * 0.25),
        y: top.bottomY + 2,
        vx: -top.slideVel * 0.35 + (Math.random() - 0.5) * 35,
        vy: 35 + Math.random() * 45,
        size: 3.5,
        color: '#b8e8ff',
        alpha: 0.95,
        life: 0.35,
        maxLife: 0.35,
        shape: 'circle',
        rotation: 0,
        rotSpeed: 0,
      });
    }

    // Did it skate right off the edge of the biscuit below?!
    const slipOffLimit = BASE_MAX_LAND_PX * top.def.toleranceMult + 14;
    if (Math.abs(top.localOffsetX) > slipOffLimit || Math.abs(top.cumOffsetX) > 148) {
      const slippedX = this.getBlockWorldX(topIdx);
      const dir = top.slideVel >= 0 ? 1 : -1;

      // Pop it off the stack and undo its slices
      this.stack.pop();
      this.allSlices.splice(
        Math.max(0, this.allSlices.length - top.def.slicesBottomToTop.length),
        top.def.slicesBottomToTop.length,
      );

      // Convert into a tumbling falling block!
      this.fallingBlocks.push({
        def: top.def,
        x: slippedX,
        y: top.bottomY,
        vx: dir * (165 + Math.abs(top.slideVel) * 0.5),
        vy: 75,
        width: top.width,
        height: top.height,
        rotation: 0,
        angularVel: dir * 6.8,
        missed: true,
      });

      this.perfectCombo = 0;
      this.lives = Math.max(0, this.lives - 1);
      this.sound.playMiss();
      this.setCatExpression('panic', 1.4);
      this.setCatSpeech('奥+奥滑下去了喵!!', 'panic', 1.4);
      this.shakeTimer = 0.28;
      this.shakeStrength = 9;

      this.floatingTexts.push({
        text: '滋溜滑飞!!',
        subText: this.lives > 0 ? '奥+奥太滑了! 右键可翻面' : '猫爪耗尽!',
        x: slippedX,
        y: top.bottomY + 34,
        vy: 44,
        color: '#8ce2ff',
        scale: 1.15,
        life: 1.15,
        maxLife: 1.15,
      });

      if (this.lives <= 0) {
        this.tourTriggerDelayTimer = 0.95;
      } else {
        this.spawnDelayTimer = 0.45;
      }
      this.emitHud();
    }
  }

  private beginPanoramicTour(): void {
    this.saveBestRecord();
    const topCam = Math.max(0, this.getTopWorldY() - 150);

    if (topCam < 60) {
      this.finishTourToGameOver();
      return;
    }

    this.phase = 'tour';
    this.tourStage = 'down';
    this.tourTimer = 0;
    this.tourStartY = this.cameraY;
    const dist = Math.max(120, this.tourStartY);
    this.tourDownDuration = Math.max(1.2, Math.min(2.8, 0.9 + dist / 900));
    this.tourUpDuration = Math.max(1.2, Math.min(2.6, 0.85 + dist / 950));
    this.tourStageLabel = '⬇️ 全景巡礼：从塔顶一路看到 0 km 草地…';
    this.catExpression = 'happy';
    this.setCatSpeech('快看本猫长得多长喵！', 'normal', 4.5);
    this.emitHud();
  }

  private updateCameraTour(dt: number): void {
    const easeInOutCubic = (t: number): number =>
      t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    this.tourTimer += dt;
    if (this.tourStage === 'down') {
      const p = Math.min(1, this.tourTimer / this.tourDownDuration);
      this.cameraY = this.tourStartY * (1 - easeInOutCubic(p));
      if (p >= 1) {
        this.tourStage = 'pauseBottom';
        this.tourTimer = 0;
        this.tourStageLabel = '🐾 已抵达 0 km 草地猫脚丫！准备升空回览…';
        this.emitHud();
      }
    } else if (this.tourStage === 'pauseBottom') {
      this.cameraY = 0;
      if (this.tourTimer >= 0.48) {
        this.tourStage = 'up';
        this.tourTimer = 0;
        this.tourStageLabel = '⬆️ 全景巡礼：从 0 km 直冲云霄回到猫猫头顶！';
        this.emitHud();
      }
    } else if (this.tourStage === 'up') {
      const p = Math.min(1, this.tourTimer / this.tourUpDuration);
      this.cameraY = this.tourStartY * easeInOutCubic(p);
      if (p >= 1) {
        this.finishTourToGameOver();
      }
    }
  }

  private finishTourToGameOver(): void {
    this.cameraY = Math.max(0, this.getTopWorldY() - 150);
    this.phase = 'gameover';
    this.tourStageLabel = '';
    this.saveBestRecord();
    this.emitHud();
    if (this.onEnterGameOver) {
      this.onEnterGameOver();
    }
  }

  private updateFallingBlocks(dt: number): void {
    const topIdx = this.stack.length - 1;
    const topBlock = this.stack[topIdx];
    const topY = topBlock.bottomY + topBlock.height;
    const topWorldX = this.getBlockWorldX(topIdx);

    for (let i = this.fallingBlocks.length - 1; i >= 0; i--) {
      const fb = this.fallingBlocks[i];
      fb.vy -= GRAVITY * dt;
      fb.x += fb.vx * dt;
      fb.y += fb.vy * dt;
      fb.rotation += fb.angularVel * dt;

      if (!fb.missed) {
        fb.rotation *= Math.exp(-dt * 9);

        if (fb.y <= topY) {
          const deltaX = fb.x - topWorldX;
          const absDelta = Math.abs(deltaX);
          const maxLand = Math.min(68, BASE_MAX_LAND_PX * fb.def.toleranceMult);
          const projectedCumX = topBlock.cumOffsetX + deltaX;
          const tooLeanedOut = Math.abs(projectedCumX) > 138;

          if (absDelta <= maxLand && !tooLeanedOut) {
            this.handleSuccessfulLanding(fb, deltaX, topY, topWorldX);
            this.fallingBlocks.splice(i, 1);
            continue;
          } else {
            this.handleMiss(fb, deltaX, topY);
          }
        }
      } else {
        if (fb.y < this.cameraY - 560) {
          this.fallingBlocks.splice(i, 1);
        }
      }
    }
  }

  private handleSuccessfulLanding(
    fb: FallingBlock,
    deltaX: number,
    topY: number,
    topWorldX: number,
  ): void {
    const def = fb.def;
    const topBlock = this.getTopBlock();
    const prevTop = topBlock.def.top;

    // Cream contact widens perfect window; dry O+O tightens it slightly!
    const seamTolBonus = prevTop === 'RE' || def.bottom === 'RE' ? 1.15 : 0.9;
    const perfectThreshold = BASE_PERFECT_PX * def.toleranceMult * seamTolBonus;
    const isPerfect = Math.abs(deltaX) <= perfectThreshold;
    const maxLand = Math.min(68, BASE_MAX_LAND_PX * def.toleranceMult);

    const contact = resolveContact(prevTop, def, isPerfect);

    // Compute initial landed offset using sticky pullToCenter vs crisp Tower Bloxx placement
    let finalLocalOffset = 0;
    if (isPerfect) {
      finalLocalOffset = 0;
    } else if (contact.stick) {
      // Sticky cream pulls the block slightly back toward center!
      finalLocalOffset = deltaX * (1 - contact.pullToCenter);
    } else {
      finalLocalOffset = deltaX;
    }

    // Compute O+O ice-slide velocity (0 if sticky or Perfect!)
    let slideVel = 0;
    let slideTimer = 0;
    if (contact.slideScale > 0) {
      const swayDir = Math.cos(this.swayPhase) * this.swayAmp * 0.25;
      const pushDir = Math.abs(deltaX) > 3 ? Math.sign(deltaX) : swayDir >= 0 ? 1 : -1;
      // Stronger slide when further off-center; heavy OOO magnifies slide 1.45x!
      slideVel = pushDir * (72 + Math.abs(deltaX) * 2.1) * contact.slideScale;
      slideTimer = 0.42;
    }

    const newCumOffset = topBlock.cumOffsetX + finalLocalOffset;

    const newBlock: TowerBlock = {
      index: this.stack.length,
      def,
      localOffsetX: finalLocalOffset,
      cumOffsetX: newCumOffset,
      bottomY: topY,
      height: fb.height,
      width: fb.width,
      squish: def.bounceFactor,
      slideVel,
      slideTimer,
      placedAt: this.time,
      wasPerfect: isPerfect,
    };

    this.stack.push(newBlock);
    this.allSlices.push(...def.slicesBottomToTop);

    // Apply sway physics from contact chemistry (jelly wobble vs heavy anchor!)
    if (isPerfect) {
      this.perfectCombo++;
      this.maxCombo = Math.max(this.maxCombo, this.perfectCombo);
      this.imbalance = Math.max(0, this.imbalance * 0.56 - 7);
      this.swayAmp = Math.max(0, this.swayAmp * 0.72);
      this.recoilVel *= 0.3;
    } else {
      this.perfectCombo = 0;
      const offRatio = Math.abs(deltaX) / maxLand;
      this.recoilVel +=
        deltaX * (contact.kind === 'sticky_jelly' ? 2.6 : contact.kind === 'slip' ? 2.2 : 1.4);

      this.imbalance = Math.max(
        0,
        Math.min(98, this.imbalance + offRatio * 10 + contact.swayDelta),
      );
      if (contact.swayDelta < 0 && this.swayAmp > 8) {
        // Anchor damping immediately calms jelly wobble!
        this.swayAmp = Math.max(0, this.swayAmp + contact.swayDelta * 0.95);
      } else if (contact.swayDelta > 0) {
        // Jelly cream wobble immediately feels bouncy!
        this.swayAmp = Math.min(78, this.swayAmp + contact.swayDelta * 0.45);
      }
    }

    let earned = def.baseScore;
    if (isPerfect) {
      earned = Math.round(earned * (1.5 + Math.min(2.0, this.perfectCombo * 0.25)));
    }

    // Check RE-RE-RE consecutive cream streak ("超级夹心")!
    let trailingRE = 0;
    for (let k = this.allSlices.length - 1; k >= 0; k--) {
      if (this.allSlices[k] === 'RE') trailingRE++;
      else break;
    }
    const pieceAddedRE = def.slicesBottomToTop.includes('RE');
    const triggeredSuperCream = pieceAddedRE && trailingRE >= 3;

    if (triggeredSuperCream) {
      this.superCreamTriggers++;
      const creamBonus = 150 + trailingRE * 45;
      earned += creamBonus;
      this.sound.playSuperCream();
      this.setCatExpression('super', 1.25);
      this.setCatSpeech('奶油三连！本猫变布丁了！', 'super', 1.45);
      this.spawnBurst(topWorldX, topY + fb.height, 'super');
      this.floatingTexts.push({
        text: `超级夹心 RE×${trailingRE}!`,
        subText: `+${earned} 粘死但变果冻摇摆~`,
        x: topWorldX - 110,
        y: topY + fb.height + 36,
        vy: 56,
        color: '#ffe885',
        scale: 1.24,
        life: 1.35,
        maxLife: 1.35,
      });
    } else if (isPerfect) {
      this.sound.playPerfect(this.perfectCombo);
      this.setCatExpression('perfect', 1.05);
      const isDryPerfect = prevTop === 'O' && def.bottom === 'O';
      const shouts = isDryPerfect
        ? ['爪子抓稳了！', '冰面也能稳稳落地！']
        : ['正中猫爪！', '再来一层，够月亮！', '塔台，猫还在长！', '本猫申请入轨！'];
      const shout = shouts[(this.perfectCombo - 1) % shouts.length];
      this.setCatSpeech(shout, 'perfect', 1.15);
      this.spawnBurst(topWorldX, topY + fb.height * 0.6, 'perfect');
      this.floatingTexts.push({
        text: this.perfectCombo >= 2 ? `极其! x${this.perfectCombo}` : '极其!',
        subText: isDryPerfect ? `+${earned} 干贴不滑!` : `+${earned}`,
        x: topWorldX - 102,
        y: topY + fb.height + 32,
        vy: 54,
        color: '#ffe57f',
        scale: 1.18,
        life: 1.1,
        maxLife: 1.1,
      });
    } else if (contact.kind === 'slip') {
      // Dry O + O skating feedback!
      this.sound.playSlide();
      this.setCatExpression('panic', 0.65);
      this.setCatSpeech(
        def.id === 'OOO' ? '奥奥奥重锚滑冰啦喵!!' : '奥+奥打滑啦喵!',
        'panic',
        0.95,
      );
      this.spawnBurst(topWorldX + deltaX * 0.5, topY + 4, 'o');
      this.floatingTexts.push({
        text: def.id === 'OOO' ? '❄️ 超级滑冰!' : '❄️ 奥+奥打滑!',
        subText: `+${earned} 容易偏!`,
        x: topWorldX - 102,
        y: topY + fb.height + 22,
        vy: 48,
        color: '#9ee8ff',
        scale: 1.05,
        life: 0.95,
        maxLife: 0.95,
      });
    } else if (contact.kind === 'sticky_jelly') {
      // Sticky RE + RE jelly wobble feedback!
      this.sound.playLandRE();
      this.setCatExpression('happy', 0.7);
      if (this.getLayersCount() % 3 === 0 || def.id === 'RERERE') {
        this.setCatSpeech('利+利粘死啦！好Q弹喵~', 'normal', 0.95);
      }
      this.spawnBurst(topWorldX + deltaX * 0.4, topY + 6, 're');
      this.floatingTexts.push({
        text: `+${earned}`,
        subText: '⚪ 利+利粘稳 · 果冻晃↑',
        x: topWorldX - 100,
        y: topY + fb.height + 20,
        vy: 46,
        color: '#fff5d6',
        scale: 0.98,
        life: 0.9,
        maxLife: 0.9,
      });
    } else {
      // Classic O + RE or RE + O crisp lock!
      if (def.dominant === 'O') this.sound.playLandO();
      else this.sound.playLandRE();
      this.setCatExpression('happy', 0.65);
      const isHeavyAnchor = def.id === 'OOO' && prevTop === 'RE';
      if (isHeavyAnchor) {
        this.setCatSpeech('奥奥奥压住奶油稳塔啦喵！', 'perfect', 1.1);
      } else if (this.getLayersCount() % 4 === 0) {
        this.setCatSpeech('黑白夹心咬死啦喵！', 'normal', 0.9);
      }
      this.spawnBurst(topWorldX + deltaX * 0.4, topY + 6, def.dominant === 'O' ? 'o' : 're');
      this.floatingTexts.push({
        text: isHeavyAnchor ? `⚓ 镇塔压舱 +${earned}` : `+${earned}`,
        subText: isHeavyAnchor ? '晃动大幅↓!' : '黑白夹心 · 稳咬↓',
        x: topWorldX - 100,
        y: topY + fb.height + 20,
        vy: 46,
        color: isHeavyAnchor ? '#a8d8ff' : '#d8e8ff',
        scale: isHeavyAnchor ? 1.08 : 0.96,
        life: 0.92,
        maxLife: 0.92,
      });
    }

    // Teach each contact once per visit, leaving later reactions free for jokes.
    if (!isPerfect && !triggeredSuperCream && !this.learnedContacts.has(contact.kind)) {
      this.learnedContacts.add(contact.kind);
      if (contact.kind === 'slip') {
        this.setCatSpeech('饼干碰饼干会滑，瞄准中间！', 'panic', 2.1);
      } else if (contact.kind === 'sticky_jelly') {
        this.setCatSpeech('奶油粘得牢，叠多了会晃！', 'normal', 2.1);
      } else {
        this.setCatSpeech('饼干配奶油，稳稳粘住！', 'normal', 2);
      }
    }
    this.score += earned;
    this.catSquish = Math.min(1, 0.45 + def.bounceFactor * 0.55);

    this.checkMilestones(topY + fb.height);
    this.saveBestRecord();

    this.spawnDelayTimer = slideTimer > 0 ? 0.3 : 0.16;
    this.emitHud();
  }

  private handleMiss(fb: FallingBlock, deltaX: number, topY: number): void {
    fb.missed = true;
    const dir = deltaX >= 0 ? 1 : -1;
    fb.vx = dir * (145 + Math.min(180, Math.abs(deltaX) * 1.4));
    fb.vy = 145;
    fb.angularVel = dir * 6.2;

    this.perfectCombo = 0;
    this.lives = Math.max(0, this.lives - 1);
    this.sound.playMiss();

    this.setCatExpression('panic', 1.35);
    const panicLines = ['报告，饼干脱离轨道！', '谁把重力打开了？', '歪啦！瞄准两只爪中间！', '我的饼干先着陆了！'];
    const line = panicLines[Math.floor(Math.random() * panicLines.length)];
    this.setCatSpeech(line, 'panic', 1.35);

    this.shakeTimer = 0.28;
    this.shakeStrength = 9;

    this.floatingTexts.push({
      text: '歪了!!',
      subText: this.lives > 0 ? `剩余猫爪 ${this.lives}` : '猫爪耗尽!',
      x: fb.x + (deltaX >= 0 ? 52 : -52),
      y: topY + 34,
      vy: 42,
      color: '#ff8a9e',
      scale: 1.15,
      life: 1.0,
      maxLife: 1.0,
    });

    if (this.lives <= 0) {
      this.tourTriggerDelayTimer = 0.95;
    } else {
      this.spawnDelayTimer = 0.45;
    }
    this.emitHud();
  }

  private checkMilestones(newTopY: number): void {
    for (const m of COSMIC_MILESTONES) {
      if (newTopY >= m.worldY && !this.crossedMilestoneIds.has(m.label + m.worldY)) {
        this.crossedMilestoneIds.add(m.label + m.worldY);
        if (m.toastTitle) {
          this.milestoneToast = {
            id: m.label,
            title: m.toastTitle,
            subtitle: m.toastSub ?? m.subLabel,
            timer: 3.1,
            maxTimer: 3.1,
          };
        }
        if (m.label === '太阳系' && !this.grokTriggered) {
          this.grokTriggered = true;
          this.grokPopupTimer = 7.5;
        }
      }
    }
  }

  private setCatExpression(expr: CatExpression, duration: number): void {
    this.catExpression = expr;
    this.catExprTimer = duration;
  }

  private setCatSpeech(
    text: string,
    style: CatSpeech['style'],
    duration: number,
  ): void {
    this.catSpeech = { text, style, timer: duration, maxTimer: duration };
  }

  private spawnBurst(x: number, y: number, kind: 'perfect' | 'super' | 'o' | 're'): void {
    const count = kind === 'super' ? 26 : kind === 'perfect' ? 18 : 9;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed =
        kind === 'super'
          ? 120 + Math.random() * 210
          : kind === 'perfect'
            ? 90 + Math.random() * 170
            : 45 + Math.random() * 90;

      let color = '#ffe57f';
      let shape: Particle['shape'] = 'star';
      if (kind === 'super') {
        color = i % 2 === 0 ? '#fff7d1' : '#ff9ee0';
        shape = i % 3 === 0 ? 'star' : 'circle';
      } else if (kind === 'perfect') {
        color = i % 2 === 0 ? '#ffe56b' : '#ffffff';
        shape = 'star';
      } else if (kind === 'o') {
        color = i % 2 === 0 ? '#4d3a46' : '#856b7d';
        shape = 'crumb';
      } else {
        color = i % 2 === 0 ? '#fffdf5' : '#f7e9c8';
        shape = 'circle';
      }

      this.particles.push({
        x: x + (Math.random() - 0.5) * 44,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.75 + 55,
        size: shape === 'star' ? 6 + Math.random() * 6 : 3 + Math.random() * 4,
        color,
        alpha: 1,
        life: 0.55 + Math.random() * 0.45,
        maxLife: 0.9,
        shape,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 8,
      });
    }

    if (kind === 'perfect' || kind === 'super') {
      this.particles.push({
        x,
        y,
        vx: 0,
        vy: 0,
        size: 16,
        color: kind === 'super' ? '#ffb3f0' : '#ffe985',
        alpha: 0.9,
        life: 0.42,
        maxLife: 0.42,
        shape: 'ring',
        rotation: 0,
        rotSpeed: 0,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.shape === 'ring') {
        p.size += dt * 210;
        p.alpha = p.life / p.maxLife;
      } else {
        p.vy -= 360 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.rotSpeed * dt;
        p.alpha = Math.min(1, p.life / (p.maxLife * 0.55));
      }
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.exp(-dt * 2.2);
    }
  }

  public getHudSnapshot(): HudSnapshot {
    const topY = this.getTopWorldY();
    const names = buildOreoNames(this.allSlices);
    const milestone = getMilestoneForWorldY(topY);
    const finalMeta = generateFinalCatTitle(
      this.allSlices,
      topY,
      this.superCreamTriggers,
    );

    return {
      phase: this.phase,
      score: this.score,
      layers: this.getLayersCount(),
      lives: this.lives,
      combo: this.perfectCombo,
      maxCombo: this.maxCombo,
      nextPiece: this.currentPiece,
      towerTopFace: this.getTowerTopFace(),
      willSlipWarning: this.willCurrentPieceSlip(),
      canFlipNext: Boolean(this.currentPiece.flipToId),
      oreoEnDisplay: names.enDisplay,
      oreoCnDisplay: names.cnDisplay,
      oreoEnFull: names.enFull,
      oreoCnFull: names.cnFull,
      sliceCount: this.allSlices.length,
      altitudeLabel: formatDynamicAltitude(topY),
      zoneLabel: milestone.label,
      finalTitle: finalMeta.title,
      finalQuote: finalMeta.quote,
      best: this.best,
      tourStageLabel: this.tourStageLabel,
    };
  }

  public emitHud(): void {
    if (this.onHudUpdate) {
      this.onHudUpdate(this.getHudSnapshot());
    }
  }
}
