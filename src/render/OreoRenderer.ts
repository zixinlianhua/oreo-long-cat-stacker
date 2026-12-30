import { SLICE_HEIGHT, getPieceHeight } from '../config/oreoTypes';
import type { FallingBlock, FloatingText, OreoPieceDef, Particle, SliceType } from '../core/types';

export function pieceHeightScale(squish: number): number {
  return 1 - squish * 0.22;
}

export function drawOreoPiece(
  ctx: CanvasRenderingContext2D,
  def: OreoPieceDef,
  centerX: number,
  bottomScreenY: number,
  width: number,
  squish = 0,
  rotation = 0,
  highlightPerfect = false,
  customTotalH?: number,
): void {
  ctx.save();

  const totalH = customTotalH ?? getPieceHeight(def.slicesBottomToTop);
  const rawH = def.slicesBottomToTop.reduce((s, t) => s + SLICE_HEIGHT[t], 0);
  const hScale = rawH > 0 ? totalH / rawH : 1;

  // Elastic squash-and-stretch on landing (volume-preserving)
  const scaleX = 1 + squish * 0.16;
  const scaleY = pieceHeightScale(squish);

  ctx.translate(centerX, bottomScreenY);
  if (rotation !== 0) {
    ctx.rotate(rotation);
  }
  ctx.scale(scaleX, scaleY);

  // Crisp Tower Bloxx drop shadow underneath each floor
  ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
  ctx.beginPath();
  ctx.ellipse(0, 2, width * 0.48, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  let cursorY = 0; // goes negative upward from bottomScreenY
  for (let i = 0; i < def.slicesBottomToTop.length; i++) {
    const slice = def.slicesBottomToTop[i];
    const h = SLICE_HEIGHT[slice] * hScale;
    drawSingleSlice(ctx, slice, 0, cursorY - h, width, h);
    cursorY -= h;
  }

  // Brief golden rim glow on Perfect placement
  if (highlightPerfect) {
    ctx.strokeStyle = 'rgba(255, 232, 130, 0.9)';
    ctx.lineWidth = 3;
    roundRect(ctx, -width / 2 - 2, -totalH - 2, width + 4, totalH + 4, 8);
    ctx.stroke();
  }

  ctx.restore();
}

function drawSingleSlice(
  ctx: CanvasRenderingContext2D,
  slice: SliceType,
  cx: number,
  topY: number,
  width: number,
  h: number,
): void {
  if (slice === 'O') {
    const w = width;
    const x = cx - w / 2;
    // Rich cel-shaded baked cocoa Oreo wafer gradient
    const grad = ctx.createLinearGradient(x, topY, x + w, topY);
    grad.addColorStop(0, '#1e131a');
    grad.addColorStop(0.18, '#3b2733');
    grad.addColorStop(0.45, '#4c3543');
    grad.addColorStop(0.75, '#35222e');
    grad.addColorStop(1, '#1a1017');

    ctx.fillStyle = grad;
    roundRect(ctx, x, topY, w, h, 5.5);
    ctx.fill();

    // Warm top bevel highlight & bottom bounce shadow
    ctx.fillStyle = 'rgba(255, 228, 214, 0.16)';
    roundRect(ctx, x + 5, topY + 1.4, w - 10, 3, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(10, 4, 9, 0.35)';
    roundRect(ctx, x + 4, topY + h - 3.2, w - 8, 2.6, 1.5);
    ctx.fill();

    // Embossed Oreo rim ridges with tiny highlight next to each notch
    const notchCount = 12;
    const step = (w - 16) / notchCount;
    for (let i = 0; i <= notchCount; i++) {
      const nx = x + 8 + i * step;
      ctx.fillStyle = 'rgba(14, 7, 12, 0.62)';
      ctx.fillRect(nx - 1.3, topY + 3.8, 2.5, h - 6.8);
      ctx.fillStyle = 'rgba(145, 110, 130, 0.22)';
      ctx.fillRect(nx + 1.2, topY + 4.2, 1.2, h - 7.6);
    }

    // Crisp anime ink outline
    ctx.strokeStyle = '#190d16';
    ctx.lineWidth = 1.6;
    roundRect(ctx, x, topY, w, h, 5.5);
    ctx.stroke();
  } else {
    // Plump cel-shaded vanilla cream RE layer
    const w = width - 6;
    const x = cx - w / 2;
    const grad = ctx.createLinearGradient(x, topY, x + w, topY);
    grad.addColorStop(0, '#e3d5bc');
    grad.addColorStop(0.22, '#fffdf6');
    grad.addColorStop(0.52, '#ffffff');
    grad.addColorStop(0.82, '#f7ecd8');
    grad.addColorStop(1, '#d9c8ab');

    ctx.fillStyle = grad;
    roundRect(ctx, x, topY, w, h, 6.5);
    ctx.fill();

    // Soft warm lower cel shadow band for juicy thickness
    ctx.fillStyle = 'rgba(196, 174, 140, 0.34)';
    roundRect(ctx, x + 3, topY + h - 4, w - 6, 3.2, 2);
    ctx.fill();

    // Glossy cream specular highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    roundRect(ctx, x + 12, topY + 2, w * 0.44, 2.8, 2);
    ctx.fill();

    // Soft anime outline
    ctx.strokeStyle = '#5c4950';
    ctx.lineWidth = 1.35;
    roundRect(ctx, x, topY, w, h, 6.5);
    ctx.stroke();
  }
}

export function drawSwingingCrane(
  ctx: CanvasRenderingContext2D,
  pivotScreenX: number,
  pivotScreenY: number,
  bobScreenX: number,
  bobBottomScreenY: number,
  piece: OreoPieceDef,
  pieceWidth: number,
  pieceHeight: number,
  angle: number,
  hasPiece: boolean,
  showGuide: boolean,
  flipScaleY = 1,
  showFlipHint = false,
  willSlip = false,
  time = 0,
): void {
  const attachY = bobBottomScreenY - pieceHeight;

  ctx.save();

  // Faint alignment helper line for early layers
  if (showGuide && hasPiece) {
    ctx.save();
    ctx.setLineDash([5, 6]);
    ctx.strokeStyle = willSlip ? 'rgba(130, 224, 255, 0.35)' : 'rgba(255, 240, 175, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bobScreenX, bobBottomScreenY + 4);
    ctx.lineTo(bobScreenX, bobBottomScreenY + 190);
    ctx.stroke();
    ctx.restore();
  }

  // Classic Tower Bloxx steel crane cable dropping cleanly from top of viewport!
  ctx.strokeStyle = 'rgba(226, 212, 255, 0.84)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(pivotScreenX, Math.min(-20, pivotScreenY - 120));
  ctx.lineTo(pivotScreenX, pivotScreenY);
  ctx.lineTo(bobScreenX, attachY);
  ctx.stroke();

  // Pivot hub
  ctx.fillStyle = '#332459';
  ctx.strokeStyle = '#c8b0ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pivotScreenX, pivotScreenY, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute cat-claw gripper holding the Oreo
  ctx.save();
  ctx.translate(bobScreenX, attachY);
  ctx.rotate(angle * 0.25);

  ctx.fillStyle = '#f2e8ff';
  ctx.strokeStyle = '#5c418f';
  ctx.lineWidth = 2;

  const spread = hasPiece ? pieceWidth * 0.36 : pieceWidth * 0.48;
  ctx.beginPath();
  ctx.moveTo(-8, -4);
  ctx.quadraticCurveTo(-spread - 6, 4, -spread, hasPiece ? 14 : 8);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(8, -4);
  ctx.quadraticCurveTo(spread + 6, 4, spread, hasPiece ? 14 : 8);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, -6, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff9ecb';
  ctx.beginPath();
  ctx.arc(0, -5, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Draw the Oreo block held by the crane (with snappy vertical 180° flip squash!)
  if (hasPiece) {
    ctx.save();
    const midY = bobBottomScreenY - pieceHeight / 2;
    ctx.translate(bobScreenX, midY);
    ctx.scale(1, flipScaleY);
    ctx.translate(-bobScreenX, -midY);
    drawOreoPiece(
      ctx,
      piece,
      bobScreenX,
      bobBottomScreenY,
      pieceWidth,
      0,
      angle * 0.14,
      false,
      pieceHeight,
    );
    ctx.restore();

    // Compact floating piece label right above the claw
    ctx.font = 'bold 12px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    const slipBadge = willSlip ? ' ❄️易滑' : '';
    const tagText = `${piece.nameCn} (${piece.code})${slipBadge}`;
    const tw = ctx.measureText(tagText).width + 16;
    ctx.fillStyle = willSlip ? 'rgba(18, 42, 72, 0.88)' : 'rgba(18, 12, 42, 0.78)';
    roundRect(ctx, bobScreenX - tw / 2, attachY - 38, tw, 20, 10);
    ctx.fill();
    ctx.strokeStyle = willSlip ? '#7ce2ff' : piece.dominant === 'O' ? '#9cb9ff' : '#ffe399';
    ctx.lineWidth = willSlip ? 1.5 : 1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(tagText, bobScreenX, attachY - 24);

    // Conditional smart anti-forgetfulness flip hint:
    // ONLY shown when a flippable piece's 'O' bottom is about to skate on tower top 'O' (first 10 layers)!
    if (showFlipHint) {
      const pulse = 0.78 + 0.22 * Math.sin(time * 7.5);
      ctx.save();
      ctx.globalAlpha = pulse;
      const hintText = '↻ 翻面让奶油朝下';
      ctx.font = '800 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      const hw = ctx.measureText(hintText).width + 16;
      const side = pieceWidth * 0.54 + 6;
      const right = bobScreenX + side;
      const hx = right + hw < ctx.canvas.width / ctx.getTransform().a - 6
        ? right : Math.max(6, bobScreenX - side - hw);
      const hy = bobBottomScreenY - pieceHeight * 0.5 - 12;

      ctx.fillStyle = 'rgba(255, 240, 165, 0.94)';
      ctx.strokeStyle = '#ff7b47';
      ctx.lineWidth = 1.8;
      roundRect(ctx, hx, hy, hw, 24, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#2d1236';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hintText, hx + hw / 2, hy + 12.5);
      ctx.restore();
    }
  }

  ctx.restore();
}

export function drawFallingBlocks(
  ctx: CanvasRenderingContext2D,
  fallingBlocks: FallingBlock[],
  worldToScreenX: (wx: number) => number,
  worldToScreenY: (wy: number) => number,
): void {
  for (const fb of fallingBlocks) {
    const sx = worldToScreenX(fb.x);
    const sy = worldToScreenY(fb.y);
    drawOreoPiece(ctx, fb.def, sx, sy, fb.width, 0, fb.rotation, false);
  }
}

export function drawParticles(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  worldToScreenX: (wx: number) => number,
  worldToScreenY: (wy: number) => number,
): void {
  ctx.save();
  for (const p of particles) {
    const sx = worldToScreenX(p.x);
    const sy = worldToScreenY(p.y);
    ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));

    if (p.shape === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(sx, sy, p.size, p.size * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.shape === 'star') {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      drawStar(ctx, 0, 0, 5, p.size, p.size * 0.45);
      ctx.fill();
      ctx.restore();
    } else if (p.shape === 'crumb') {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.75);
      ctx.restore();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawFloatingTexts(
  ctx: CanvasRenderingContext2D,
  texts: FloatingText[],
  worldToScreenX: (wx: number) => number,
  worldToScreenY: (wy: number) => number,
): void {
  ctx.save();
  ctx.textAlign = 'center';
  for (const ft of texts) {
    const sx = worldToScreenX(ft.x);
    const sy = worldToScreenY(ft.y);
    const t = ft.life / ft.maxLife;
    ctx.globalAlpha = Math.min(1, t * 2.1);

    const fontSize = Math.round(22 * ft.scale);
    ctx.font = `900 ${fontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(18, 10, 38, 0.85)';
    ctx.strokeText(ft.text, sx, sy);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, sx, sy);

    if (ft.subText) {
      ctx.font = 'bold 13px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeText(ft.subText, sx, sy + 18);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(ft.subText, sx, sy + 18);
    }
  }
  ctx.restore();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerRadius: number,
  innerRadius: number,
): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
    rot += step;
  }
  ctx.closePath();
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
