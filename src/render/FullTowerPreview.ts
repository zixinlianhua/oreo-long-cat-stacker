import { formatDynamicAltitude, getMilestoneForWorldY } from '../config/cosmicZones';
import type { GameEngine } from '../core/GameEngine';
import type { GameAssets } from './AssetLoader';
import {
  drawCatBackHair,
  drawCatBottomLegs,
  drawCatHeadTop,
  drawContinuousTwistingCatBody,
  type SpineSample,
} from './CatRenderer';
import { drawOreoPiece, roundRect } from './OreoRenderer';

/**
 * Renders the ENTIRE Oreo Long Cat from 0 km grass feet all the way up to her crown
 * onto the Game Over full-tower preview canvas (auto-scaled to fit 100% cleanly!).
 */
export function renderFullTowerOverview(
  canvas: HTMLCanvasElement,
  engine: GameEngine,
  assets: GameAssets,
): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = 260;
  const cssH = 440;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;

  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const topWorldY = engine.getTopWorldY();
  const layers = engine.getLayersCount();
  const altText = formatDynamicAltitude(topWorldY);
  const milestone = getMilestoneForWorldY(topWorldY);

  // 1. Background: proportional slice of the painted cosmic panorama from 0 km up to reached altitude!
  const bgGrad = ctx.createLinearGradient(0, 0, 0, cssH);
  bgGrad.addColorStop(0, '#140b34');
  bgGrad.addColorStop(0.6, '#284d9c');
  bgGrad.addColorStop(1, '#79bd62');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, cssW, cssH);

  const pano = assets.bgPanorama;
  if (pano && pano.complete && pano.naturalWidth > 0) {
    // Show from bottom of panorama up to the cosmic band reached (minimum 26% so sky+grass always look rich!)
    const reachFrac = Math.max(0.26, Math.min(1, (topWorldY + 320) / 5800));
    const srcH = pano.naturalHeight * reachFrac;
    const srcY = pano.naturalHeight - srcH;
    ctx.drawImage(pano, 0, srcY, pano.naturalWidth, srcH, 0, 0, cssW, cssH);
    ctx.fillStyle = 'rgba(10, 6, 26, 0.14)';
    ctx.fillRect(0, 0, cssW, cssH);
  }

  // 2. Compute bounding box of the entire cat + crooked Tower Bloxx stack
  let minX = -110;
  let maxX = 110;
  for (const blk of engine.stack) {
    minX = Math.min(minX, blk.cumOffsetX - blk.width * 0.85);
    maxX = Math.max(maxX, blk.cumOffsetX + blk.width * 0.85);
  }
  const spanX = Math.max(250, maxX - minX + 60);
  const midWorldX = (minX + maxX) * 0.5;

  const totalWorldH = topWorldY + 230; // extra headroom for cat ears, ahoge & dashed line
  const padTop = 44;
  const padBottom = 34;
  const availH = cssH - padTop - padBottom;
  const availW = cssW - 24;

  const scale = Math.min(availH / totalWorldH, availW / spanX, 0.62);

  const worldToX = (wx: number): number => cssW * 0.48 + (wx - midWorldX) * scale;
  const worldToY = (wy: number): number => cssH - padBottom - wy * scale;

  const groundY = worldToY(0);

  // 3. Back cascading hair drawn FIRST behind continuous cat body & Oreos!
  const topBlk = engine.getTopBlock();
  const topCatX = worldToX(topBlk.cumOffsetX);
  const topCatY = worldToY(topWorldY);
  drawCatBackHair(ctx, topCatX, topCatY, 'happy', assets, 0, scale, 0);

  // 4. Continuous twisting cat body spine through EVERY stacked Oreo block!
  const spine: SpineSample[] = [{ x: worldToX(0), y: worldToY(72) }];
  for (let i = 0; i < engine.stack.length; i++) {
    const blk = engine.stack[i];
    spine.push({
      x: worldToX(blk.cumOffsetX),
      y: worldToY(blk.bottomY + blk.height * 0.5),
    });
  }
  spine.push({ x: topCatX, y: topCatY - 4 * scale });
  drawContinuousTwistingCatBody(ctx, spine, assets, cssH, scale);

  // 5. Cat bottom legs, skirt charms & tail at 0 km grass (blended seamlessly into torso!)
  drawCatBottomLegs(ctx, worldToX(0), groundY, 0, assets, scale);

  // 6. All stacked Oreo blocks in their exact Tower Bloxx silhouette!
  for (let i = 0; i < engine.stack.length; i++) {
    const blk = engine.stack[i];
    const sx = worldToX(blk.cumOffsetX);
    const sy = worldToY(blk.bottomY);
    drawOreoPiece(
      ctx,
      blk.def,
      sx,
      sy,
      blk.width * scale,
      0,
      0,
      false,
      blk.height * scale,
    );
  }

  // 7. Cat head perched seamlessly on top
  const headTopY = drawCatHeadTop(
    ctx,
    topCatX,
    topCatY,
    'happy',
    null,
    0,
    cssW,
    assets,
    0,
    scale,
    true,
    0,
  );

  // 8. Dashed measurement line right across her crown + vertical height bracket!
  const lineY = Math.max(26, headTopY - 4);
  ctx.save();
  ctx.strokeStyle = '#ffe57f';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(14, lineY);
  ctx.lineTo(cssW - 14, lineY);
  ctx.stroke();

  // Vertical double-arrow ruler on right edge connecting 0 km -> head crown
  const rulerX = cssW - 18;
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(255, 240, 175, 0.78)';
  ctx.beginPath();
  ctx.moveTo(rulerX, lineY);
  ctx.lineTo(rulerX, groundY);
  ctx.stroke();
  ctx.setLineDash([]);

  // 0 km ground baseline marker
  ctx.fillStyle = '#fff';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('0 km', cssW - 22, groundY + 4);

  // Top badge showing full achieved length!
  const badgeText = `全长 ${altText} · ${layers} 层 (${milestone.label})`;
  ctx.font = '800 11px "PingFang SC", "Microsoft YaHei", sans-serif';
  const bw = Math.min(cssW - 16, ctx.measureText(badgeText).width + 18);
  const bx = (cssW - bw) / 2;
  const by = 8;
  ctx.fillStyle = 'rgba(20, 12, 48, 0.88)';
  ctx.strokeStyle = '#ffe078';
  ctx.lineWidth = 1.5;
  roundRect(ctx, bx, by, bw, 22, 11);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffefad';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, cssW / 2, by + 11.5);
  ctx.restore();
}
