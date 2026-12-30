import type { SliceType } from './types';
import { getMilestoneForWorldY } from '../config/cosmicZones';

/**
 * Generates English ("OREOREREREORE") and Chinese ("奥利奥利利利奥长猫") names
 * from the stacked slice history (ordered bottom -> top; read top -> bottom like the meme!).
 */
export function buildOreoNames(slicesBottomToTop: SliceType[]): {
  enFull: string;
  enDisplay: string;
  cnFull: string;
  cnDisplay: string;
} {
  // Read from top to bottom (newest first) just like reading the tall Oreo column
  const topToBottom = [...slicesBottomToTop].reverse();
  const enFull = topToBottom.join('') || 'OREO';
  const cnCore = topToBottom.map((s) => (s === 'O' ? '奥' : '利')).join('') || '奥利奥';
  const cnFull = `${cnCore}长猫`;

  // For compact HUD ticker, show the latest tail so player sees every new slice appended live
  const maxEn = 24;
  const enDisplay = enFull.length > maxEn ? `${enFull.slice(0, maxEn)}…` : enFull;
  const maxCn = 16;
  const cnDisplay =
    cnCore.length > maxCn ? `${cnCore.slice(0, maxCn)}…长猫` : `${cnCore}长猫`;

  return { enFull, enDisplay, cnFull, cnDisplay };
}

export function generateFinalCatTitle(
  slicesBottomToTop: SliceType[],
  worldY: number,
  superCreamCount: number,
): { title: string; quote: string } {
  const milestone = getMilestoneForWorldY(worldY);
  const total = Math.max(1, slicesBottomToTop.length);
  const reCount = slicesBottomToTop.filter((s) => s === 'RE').length;
  const reRatio = reCount / total;

  let flavorTag = '均衡奥利奥';
  let quote = '「本猫已经变成奥利奥长猫了喵！」';

  if (reRatio >= 0.68 || superCreamCount >= 3) {
    flavorTag = '极厚奶油软绵绵';
    quote = '「全身都是 RE-RE-RE 极厚奶油层，甜度突破宇宙了喵！」';
  } else if (reRatio <= 0.32) {
    flavorTag = '硬核纯黑炭烧';
    quote = '「全是黑饼干 O！本猫硬核得连黑洞都咬不动喵！」';
  } else if (worldY >= 5800) {
    flavorTag = '超越宇宙神级';
    quote = '「>10²⁸ m！@Grok 都证实不了本猫有多长了喵！」';
  } else if (worldY >= 1260) {
    flavorTag = '星际穿越';
    quote = '「太阳系吃瓜群众已经看呆了喵～！」';
  }

  const prefix =
    milestone.label === '地表' || milestone.label === '地球'
      ? '地球 0 km 级'
      : `${milestone.label}级`;

  return {
    title: `${prefix}·${flavorTag}长猫`,
    quote,
  };
}
