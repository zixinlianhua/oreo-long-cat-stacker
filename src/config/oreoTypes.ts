import type { GameMode, OreoPieceDef, SliceType } from '../core/types';

// Chunkier Tower Bloxx-style block proportions so every landed floor feels bold & readable!
export const SLICE_HEIGHT: Record<SliceType, number> = {
  O: 22,
  RE: 20,
};

export const OREO_WIDTH = 122;

export function getPieceHeight(slices: SliceType[]): number {
  const raw = slices.reduce((sum, s) => sum + SLICE_HEIGHT[s], 0);
  // Give 1-slice pieces a chunkier minimum height so they feel like solid Tower Bloxx floors
  return slices.length === 1 ? raw + 12 : raw;
}

/**
 * Slices are stored BOTTOM -> TOP for vertical stacking & rendering.
 * Reading a name like "奥利" (O-RE) from top to bottom means:
 *   top = 'O' (黑饼干，留给下一块踩), bottom = 'RE' (白奶油，自己用来粘住上一块) -> slicesBottomToTop = ['RE', 'O'].
 */
export const COMBO_PIECES: OreoPieceDef[] = [
  {
    id: 'ORE',
    nameCn: '奥利',
    code: 'O-RE',
    slicesBottomToTop: ['RE', 'O'],
    top: 'O',
    bottom: 'RE',
    flipToId: 'REO',
    dominant: 'RE',
    massWeight: 1.0,
    traitLabel: '上奥下利 · 自己好粘',
    baseScore: 120,
    toleranceMult: 1.15,
    bounceFactor: 0.32,
    weight: 26,
    minLayer: 0,
  },
  {
    id: 'REO',
    nameCn: '利奥',
    code: 'RE-O',
    slicesBottomToTop: ['O', 'RE'],
    top: 'RE',
    bottom: 'O',
    flipToId: 'ORE',
    dominant: 'O',
    massWeight: 1.05,
    traitLabel: '上利下奥 · 翻盘垫奶油',
    baseScore: 145,
    toleranceMult: 1.0,
    bounceFactor: 0.25,
    weight: 26,
    minLayer: 0,
  },
  {
    id: 'OREO',
    nameCn: '奥利奥',
    code: 'O-RE-O',
    slicesBottomToTop: ['O', 'RE', 'O'],
    top: 'O',
    bottom: 'O',
    dominant: 'O',
    massWeight: 1.25,
    traitLabel: '经典双干 · 稳压高分',
    baseScore: 160,
    toleranceMult: 0.98,
    bounceFactor: 0.2,
    weight: 16,
    minLayer: 0,
  },
  {
    id: 'OOO',
    nameCn: '奥奥奥',
    code: 'O-O-O',
    slicesBottomToTop: ['O', 'O', 'O'],
    top: 'O',
    bottom: 'O',
    dominant: 'O',
    massWeight: 1.85,
    traitLabel: '超重压舱石 · 踩奥会滑冰!',
    baseScore: 260,
    toleranceMult: 0.92,
    bounceFactor: 0.08,
    weight: 15,
    minLayer: 3,
  },
  {
    id: 'RERERE',
    nameCn: '利利利',
    code: 'RE-RE-RE',
    slicesBottomToTop: ['RE', 'RE', 'RE'],
    top: 'RE',
    bottom: 'RE',
    dominant: 'RE',
    massWeight: 0.8,
    traitLabel: '极厚奶油 · 粘死但变果冻!',
    baseScore: 200,
    toleranceMult: 1.32,
    bounceFactor: 0.88,
    weight: 15,
    minLayer: 3,
  },
  {
    id: 'ORERE',
    nameCn: '奥利利',
    code: 'O-RE-RE',
    slicesBottomToTop: ['RE', 'RE', 'O'],
    top: 'O',
    bottom: 'RE',
    flipToId: 'REREO',
    dominant: 'RE',
    massWeight: 0.95,
    traitLabel: '上奥下双利 · 超稳粘合',
    baseScore: 165,
    toleranceMult: 1.22,
    bounceFactor: 0.52,
    weight: 8,
    minLayer: 5,
  },
  {
    id: 'REREO',
    nameCn: '利利奥',
    code: 'RE-RE-O',
    slicesBottomToTop: ['O', 'RE', 'RE'],
    top: 'RE',
    bottom: 'O',
    flipToId: 'ORERE',
    dominant: 'O',
    massWeight: 1.05,
    traitLabel: '上双利下奥 · 铺双倍奶油',
    baseScore: 175,
    toleranceMult: 1.02,
    bounceFactor: 0.44,
    weight: 8,
    minLayer: 5,
  },
  {
    id: 'REORE',
    nameCn: '利奥利',
    code: 'RE-O-RE',
    slicesBottomToTop: ['RE', 'O', 'RE'],
    top: 'RE',
    bottom: 'RE',
    dominant: 'RE',
    massWeight: 1.0,
    traitLabel: '反奥利奥 · 上下双粘',
    baseScore: 185,
    toleranceMult: 1.22,
    bounceFactor: 0.48,
    weight: 8,
    minLayer: 6,
  },
];

export const PURE_O_PIECE: OreoPieceDef = {
  id: 'PURE_O',
  nameCn: '黑饼干 O',
  code: 'O',
  slicesBottomToTop: ['O'],
  top: 'O',
  bottom: 'O',
  dominant: 'O',
  massWeight: 1.45,
  traitLabel: '干饼干 · 压稳但踩奥易滑',
  baseScore: 140,
  toleranceMult: 0.96,
  bounceFactor: 0.1,
  weight: 50,
  minLayer: 0,
};

export const PURE_RE_PIECE: OreoPieceDef = {
  id: 'PURE_RE',
  nameCn: '白奶油 RE',
  code: 'RE',
  slicesBottomToTop: ['RE'],
  top: 'RE',
  bottom: 'RE',
  dominant: 'RE',
  massWeight: 0.85,
  traitLabel: '粘人奶油 · Q弹宽容救场',
  baseScore: 100,
  toleranceMult: 1.28,
  bounceFactor: 0.65,
  weight: 50,
  minLayer: 0,
};

/** Starter base leaves a friendly 'RE' (cream) or 'O' top — let's use O-RE-O base or RE-O base!
 * Using classic 奥利奥 (O-RE-O) base leaves an 'O' top, immediately teaching players why '奥利' sticks and '利奥' can be flipped! */
export const STARTER_BASE_PIECE: OreoPieceDef = {
  id: 'STARTER',
  nameCn: '奥利奥底座',
  code: 'O-RE-O',
  slicesBottomToTop: ['O', 'RE', 'O'],
  top: 'O',
  bottom: 'O',
  dominant: 'O',
  massWeight: 1.5,
  traitLabel: '猫猫初始底座',
  baseScore: 0,
  toleranceMult: 1.0,
  bounceFactor: 0.2,
  weight: 0,
  minLayer: 0,
};

const PIECE_BY_ID = new Map<string, OreoPieceDef>(
  [...COMBO_PIECES, PURE_O_PIECE, PURE_RE_PIECE].map((p) => [p.id, p]),
);

export function getFlippedPiece(piece: OreoPieceDef): OreoPieceDef | null {
  if (!piece.flipToId) return null;
  return PIECE_BY_ID.get(piece.flipToId) ?? null;
}

export function pickNextPiece(
  mode: GameMode,
  layerCount: number,
  currentSwayAmp: number,
  lastPieceId?: string,
): OreoPieceDef {
  if (mode === 'pure') {
    const reProb = currentSwayAmp > 28 ? 0.56 : 0.48;
    return Math.random() < reProb ? PURE_RE_PIECE : PURE_O_PIECE;
  }

  // Smooth onboarding: first 3 layers spawn mainly 奥利 / 利奥 (and occasional 奥利奥)
  // so players immediately feel sticky vs slippery & flip without eating 3 OOO blocks right away!
  if (layerCount === 0) {
    return PIECE_BY_ID.get('REO')!; // Starts with 利奥 over O-top -> instant opportunity to see flip hint or test O+O!
  }
  if (layerCount < 3) {
    const pool = [PIECE_BY_ID.get('ORE')!, PIECE_BY_ID.get('REO')!, PIECE_BY_ID.get('OREO')!];
    const filtered = pool.filter((p) => p.id !== lastPieceId);
    return filtered[Math.floor(Math.random() * filtered.length)];
  }

  const eligible = COMBO_PIECES.filter((p) => layerCount >= p.minLayer);
  let totalWeight = 0;
  const weights = eligible.map((p) => {
    let w = p.weight;
    if (p.id === lastPieceId) w *= 0.42;
    // Dynamic pacing: when tower is wobbling like jelly, gently boost OOO anchor & ORE/REO!
    if (currentSwayAmp > 32 && (p.id === 'OOO' || p.id === 'RERERE')) {
      w *= 1.3;
    }
    totalWeight += w;
    return w;
  });

  let r = Math.random() * totalWeight;
  for (let i = 0; i < eligible.length; i++) {
    r -= weights[i];
    if (r <= 0) return eligible[i];
  }
  return eligible[0];
}
