export type SliceType = 'O' | 'RE';

export type GameMode = 'combo' | 'pure';

export type GamePhase = 'title' | 'playing' | 'tour' | 'gameover';

export type CatExpression = 'normal' | 'happy' | 'perfect' | 'panic' | 'super';

export type ContactKind = 'slip' | 'sticky_jelly' | 'classic_lock';

export interface OreoPieceDef {
  id: string;
  nameCn: string;
  code: string;
  /** Slices ordered from BOTTOM to TOP for rendering & stacking */
  slicesBottomToTop: SliceType[];
  /** Exposed TOP face (left for the next block to land on) */
  top: SliceType;
  /** Landing BOTTOM face (collides with prevTop of tower) */
  bottom: SliceType;
  /** Target piece id when flipped 180° (undefined if vertically symmetric!) */
  flipToId?: string;
  /** Dominant tactile material */
  dominant: SliceType;
  /** Mass weight: heavy OOO acts as a strong anti-sway anchor (or super skater on O+O!) */
  massWeight: number;
  traitLabel: string;
  baseScore: number;
  /** Multiplier to landing & perfect forgiveness window */
  toleranceMult: number;
  /** Visual squish / bounciness upon landing */
  bounceFactor: number;
  /** Selection weight in combo mode */
  weight: number;
  /** Minimum layer count before this block can appear */
  minLayer: number;
}

export interface TowerBlock {
  index: number;
  def: OreoPieceDef;
  /** Relative X offset from block below (can drift during O+O ice-slide!) */
  localOffsetX: number;
  /** Cumulative X offset without dynamic sway */
  cumOffsetX: number;
  /** World Y of bottom of this block */
  bottomY: number;
  /** Visual height in world pixels */
  height: number;
  /** Visual width in world pixels */
  width: number;
  /** Landing squish spring state (0..1 decays to 0) */
  squish: number;
  /** Active horizontal slide velocity (px/s) for O+O dry-biscuit slip! */
  slideVel: number;
  /** Remaining slide duration */
  slideTimer: number;
  /** Time when placed (for glow effects) */
  placedAt: number;
  wasPerfect: boolean;
}

export interface FallingBlock {
  def: OreoPieceDef;
  x: number;
  y: number; // bottomY in world coordinates
  vx: number;
  vy: number;
  width: number;
  height: number;
  rotation: number;
  angularVel: number;
  /** true once it missed or slid off the tower and is tumbling away */
  missed: boolean;
}

export interface Particle {
  x: number;
  y: number; // worldY
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'star' | 'circle' | 'crumb' | 'ring';
  rotation: number;
  rotSpeed: number;
}

export interface FloatingText {
  text: string;
  subText?: string;
  x: number; // worldX
  y: number; // worldY
  vy: number;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface CatSpeech {
  text: string;
  timer: number;
  maxTimer: number;
  style: 'normal' | 'perfect' | 'panic' | 'super';
}

export interface MilestoneEvent {
  id: string;
  title: string;
  subtitle: string;
  timer: number;
  maxTimer: number;
}

export interface BestRecord {
  bestLayers: number;
  bestScore: number;
  bestAltitudeLabel: string;
}
