import { OREO_WIDTH } from '../config/oreoTypes';
import type { CatExpression, CatSpeech } from '../core/types';
import type { GameAssets, HachiNoodleSprites } from './AssetLoader';
import { roundRect } from './OreoRenderer';

export interface SpineSample {
  x: number; // screen X
  y: number; // screen Y
}

/** Single unified scale shared by feet, torso ribbon, back hair, and head — ZERO step seams! */
function getUnifiedCatScale(hachi: HachiNoodleSprites, scaleMult: number): number {
  return ((OREO_WIDTH * 0.94) / hachi.bodyW) * scaleMult;
}

/**
 * Draws HachiPet's legs, skirt charms & fluffy tail planted on the 0 km grass!
 */
export function drawCatBottomLegs(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  groundScreenY: number,
  time: number,
  assets: GameAssets,
  scaleMult = 1,
): void {
  // Soft shadow on 0 km grass
  ctx.save();
  ctx.fillStyle = 'rgba(18, 52, 26, 0.38)';
  ctx.beginPath();
  ctx.ellipse(centerX, groundScreenY + 3 * scaleMult, 56 * scaleMult, 10 * scaleMult, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const hachi = assets.hachiNormal;
  if (!hachi) return;

  const scale = getUnifiedCatScale(hachi, scaleMult);
  const drawW = hachi.feet.width * scale;
  const drawH = hachi.feet.height * scale;
  const destX = centerX - hachi.cx * scale;
  const destY = groundScreenY - hachi.feetGroundY * scale + 3 * scaleMult;

  const breath = 1 + Math.sin(time * 2.6) * 0.006;
  ctx.save();
  ctx.translate(centerX, groundScreenY);
  ctx.scale(breath, 1 / breath);
  ctx.translate(-centerX, -groundScreenY);
  ctx.drawImage(hachi.feet, destX, destY, drawW, drawH);
  ctx.restore();
}


/** Horizontal sections remain ordered even when the tower bends back on itself. */
export function drawContinuousTwistingCatBody(
  ctx: CanvasRenderingContext2D,
  spinePoints: SpineSample[],
  assets: GameAssets,
  viewportHeight: number,
  scaleMult = 1,
): void {
  if (spinePoints.length < 2 || !assets.hachiNormal) return;
  const waist = spinePoints[0].y;
  const collar = spinePoints[spinePoints.length - 1].y;
  const smooth = (v: number) => {
    const t = Math.max(0, Math.min(1, v));
    return t * t * (3 - 2 * t);
  };

  // Interpolate in screen height, keeping both ends attached to the sprites.
  const rows: Array<SpineSample & { flare: number }> = [];
  for (let i = 1; i < spinePoints.length; i++) {
    const a = spinePoints[i - 1], b = spinePoints[i];
    if (b.y > viewportHeight + 180 * scaleMult || a.y < -180 * scaleMult) continue;
    const steps = Math.max(2, Math.ceil((a.y - b.y) / (6 * scaleMult)));
    for (let j = rows.length ? 1 : 0; j <= steps; j++) {
      const t = j / steps;
      const y = a.y + (b.y - a.y) * t;
      const flare = smooth(((waist - y) / scaleMult - 56) / 52)
        * smooth((y - collar) / (34 * scaleMult));
      rows.push({ x: a.x + (b.x - a.x) * t, y, flare });
    }
  }
  if (rows.length < 2) return;
  // Two scales of smoothing keep the overall lean while damping local offsets.
  // Uniform world-space radii also work on the scaled-down poster.
  const smoothX = (radius: number) => rows.map((r, i) => {
    const reach = radius * scaleMult;
    let sum = r.x, weight = 1;
    for (const direction of [-1, 1]) {
      for (let j = i + direction; rows[j]; j += direction) {
        const d = Math.abs(rows[j].y - r.y) / reach;
        if (d >= 1) break;
        const w = (1 - d * d) ** 2;
        sum += rows[j].x * w;
        weight += w;
      }
    }
    return sum / weight;
  });
  const local = smoothX(78);
  const trend = smoothX(170);
  rows.forEach((r, i) => {
    const blend = smooth(Math.min(waist - r.y, r.y - collar) / (72 * scaleMult));
    r.x += (0.6 * local[i] + 0.4 * trend[i] - r.x) * blend;
  });

  ctx.save();
  // Nested bands give the coat a dark outline, lavender rim and cream belly.
  const band = (base: number, extra: number, color: string) => {
    ctx.beginPath();
    for (const side of [-1, 1]) {
      for (let j = 0; j < rows.length; j++) {
        const r = rows[side === -1 ? j : rows.length - 1 - j];
        ctx.lineTo(r.x + side * (base + extra * r.flare) * scaleMult, r.y);
      }
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  // Narrow the middle while matching the native sprite at the neck and hips.
  const expansion = OREO_WIDTH * 0.85 / 2 - 57.3;
  band(57.3, expansion, '#23163e');
  band(54.4, expansion, '#71589c');
  band(51, expansion, '#9072bc');
  band(48, expansion, '#785ba5');
  band(36, expansion, '#e3cce6');
  band(34, expansion, '#fdefed');
  ctx.restore();
}

/**
 * Draws the uncut cascading purple-pink back hair BEHIND BOTH the continuous cat torso AND the Oreos!
 * Note: panic shake is now unified across the ENTIRE cat spine inside GameEngine.getBlockWorldX,
 * so backHair, torso, Oreos, and frontHead NEVER split apart during shaking or bouncing!
 */
export function drawCatBackHair(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topOreoScreenY: number,
  expression: CatExpression,
  assets: GameAssets,
  tiltAngle = 0,
  scaleMult = 1,
  squish = 0,
): void {
  const hachi: HachiNoodleSprites | null =
    expression === 'panic' && assets.hachiPanic ? assets.hachiPanic : assets.hachiNormal;
  if (!hachi) return;

  const scale = getUnifiedCatScale(hachi, scaleMult);
  const drawW = hachi.backHair.width * scale;
  const drawH = hachi.backHair.height * scale;

  ctx.save();
  ctx.translate(centerX, topOreoScreenY);
  ctx.rotate(tiltAngle);
  ctx.scale(1 + squish * 0.06, 1 - squish * 0.07);
  ctx.drawImage(
    hachi.backHair,
    -hachi.cx * scale,
    -hachi.hairAnchorY * scale + 8 * scaleMult,
    drawW,
    drawH,
  );
  ctx.restore();
}

/**
 * Draws HachiPet's adorable head, paws & holding hand IN FRONT on top of the highest Oreo!
 * Moves as ONE unified piece with her continuous body (zero floating gap, zero detached panic shake!).
 */
export function drawCatHeadTop(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topOreoScreenY: number,
  expression: CatExpression,
  speech: CatSpeech | null,
  time: number,
  canvasWidth: number,
  assets: GameAssets,
  tiltAngle = 0,
  scaleMult = 1,
  drawSleeve = true,
  squish = 0,
): number {
  const isPanic = expression === 'panic';
  const isCelebrate = expression === 'perfect' || expression === 'super';

  const hachi: HachiNoodleSprites | null =
    isPanic && assets.hachiPanic ? assets.hachiPanic : assets.hachiNormal;

  if (!hachi) {
    return topOreoScreenY - 150 * scaleMult;
  }

  const scale = getUnifiedCatScale(hachi, scaleMult);
  const drawW = hachi.frontHead.width * scale;
  const drawH = hachi.frontHead.height * scale;
  const headTopScreenY = topOreoScreenY - hachi.headTopHeight * scale * (1 - squish * 0.07) + 8 * scaleMult;

  ctx.save();

  // Golden celebration aura behind cat on Perfect / Super Cream!
  if (isCelebrate) {
    const pulse = 1 + Math.sin(time * 12) * 0.08;
    const aura = ctx.createRadialGradient(
      centerX,
      topOreoScreenY - 68 * scaleMult,
      14,
      centerX,
      topOreoScreenY - 68 * scaleMult,
      108 * pulse * scaleMult,
    );
    aura.addColorStop(0, 'rgba(255, 236, 130, 0.55)');
    aura.addColorStop(0.55, 'rgba(255, 160, 230, 0.24)');
    aura.addColorStop(1, 'rgba(255, 220, 120, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(centerX, topOreoScreenY - 68 * scaleMult, 108 * pulse * scaleMult, 0, Math.PI * 2);
    ctx.fill();
  }

  // Seamlessly extend the dark anime cuff sleeve all the way to the right edge
  if (drawSleeve) {
    // Project the cuff through the same transform as the hand.
    const u = ((785 - hachi.cx) * scale) * (1 + squish * 0.06);
    const v = (8 * scaleMult + ((isPanic ? 445 : 440) - hachi.headAnchorY) * scale) * (1 - squish * 0.07);
    const wristX = centerX + u * Math.cos(tiltAngle) - v * Math.sin(tiltAngle);
    const wristY = topOreoScreenY + u * Math.sin(tiltAngle) + v * Math.cos(tiltAngle);
    if (wristX < canvasWidth + 36) {
      drawSeamlessSleeveExtension(ctx, wristX, wristY, canvasWidth, scaleMult);
    }
  }

  ctx.save();
  ctx.translate(centerX, topOreoScreenY);
  ctx.rotate(tiltAngle);
  ctx.scale(1 + squish * 0.06, 1 - squish * 0.07);
  ctx.drawImage(
    hachi.frontHead,
    -hachi.cx * scale,
    -hachi.headAnchorY * scale + 8 * scaleMult,
    drawW,
    drawH,
  );
  if (expression !== 'normal') {
    ctx.translate(-hachi.cx * scale, -hachi.headAnchorY * scale + 8 * scaleMult);
    ctx.scale(scale, scale);
    drawFaceReaction(ctx, expression, time);
  }
  ctx.restore();

  if (isCelebrate) {
    drawCelebrationSparkles(ctx, centerX, topOreoScreenY - 82 * scaleMult, time, 1);
  } else if (expression === 'happy') {
    drawCelebrationSparkles(ctx, centerX, topOreoScreenY - 82 * scaleMult, time, 0.55);
  }

  if (isPanic) {
    drawPanicSweatDrops(ctx, centerX, topOreoScreenY - 96 * scaleMult, time);
  }

  ctx.restore();

  if (speech && speech.timer > 0) {
    const speechY = topOreoScreenY - hachi.headTopHeight * scale * 0.62;
    drawCatSpeechBubble(ctx, centerX, speechY, speech, canvasWidth);
  }

  return headTopScreenY;
}

/**
 * Draws the horizontal dashed measurement line right above the cat's head,
 * connecting her crown cleanly to the right cosmic ruler with a live length pill!
 */
export function drawCatHeadHeightLine(
  ctx: CanvasRenderingContext2D,
  catX: number,
  headTopScreenY: number,
  canvasWidth: number,
  altitudeLabel: string,
  layersCount: number,
  isNarrow: boolean,
): void {
  const lineY = Math.max(74, headTopScreenY - 8);
  const rulerX = canvasWidth - (isNarrow ? 82 : 122);
  const leftStart = Math.max(16, catX - (isNarrow ? 96 : 155));

  ctx.save();

  ctx.strokeStyle = 'rgba(255, 232, 138, 0.88)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.shadowColor = 'rgba(255, 180, 90, 0.65)';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(leftStart, lineY);
  ctx.lineTo(rulerX - 4, lineY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#ffe57f';
  ctx.beginPath();
  ctx.arc(leftStart, lineY, 3.5, 0, Math.PI * 2);
  ctx.fill();

  const label = `📏 当前总长 ${altitudeLabel} · ${layersCount} 层`;
  ctx.font = `800 ${isNarrow ? 10.5 : 12}px "PingFang SC", "Microsoft YaHei", sans-serif`;
  const tw = ctx.measureText(label).width + 18;
  const pillH = 24;
  const pillX = Math.max(14, Math.min(catX - tw - 54, rulerX - tw - 18));
  const pillY = lineY - pillH / 2;

  ctx.fillStyle = 'rgba(22, 13, 52, 0.88)';
  ctx.strokeStyle = '#ffe078';
  ctx.lineWidth = 1.6;
  roundRect(ctx, pillX, pillY, tw, pillH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffefad';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, pillX + tw / 2, lineY + 0.5);

  ctx.restore();
}

function drawSeamlessSleeveExtension(
  ctx: CanvasRenderingContext2D,
  wristX: number,
  wristY: number,
  canvasWidth: number,
  scaleMult: number,
): void {
  // A broad, gently rising sleeve behind the original blue cuff.
  const length = Math.max(80, (canvasWidth - wristX) / scaleMult + 45);
  const rise = Math.min(114, length * 0.19);
  ctx.save();
  ctx.translate(wristX, wristY);
  ctx.scale(scaleMult, scaleMult);
  const fabric = ctx.createLinearGradient(0, -30, 10, 31);
  fabric.addColorStop(0, '#484267');
  fabric.addColorStop(0.58, '#3b365c');
  fabric.addColorStop(1, '#302a50');
  ctx.fillStyle = fabric;
  ctx.strokeStyle = '#171229';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-12, -29);
  ctx.quadraticCurveTo(length * 0.32, -29 - rise * 0.21, length, -42 - rise);
  ctx.lineTo(length, 39 - rise);
  ctx.quadraticCurveTo(length * 0.35, 35 - rise * 0.24, -12, 29);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.clip();
  ctx.fillStyle = 'rgba(24,16,51,0.38)';
  ctx.beginPath();
  ctx.moveTo(-14, 13);
  ctx.bezierCurveTo(45, 36, length * 0.56, 2 - rise * 0.54, length, 10 - rise);
  ctx.lineTo(length, 56);
  ctx.lineTo(-14, 56);
  ctx.fill();
  ctx.restore();
}

// Native sprite coordinates keep cheek marks, eye glints and tears attached during recoil.
function drawFaceReaction(ctx: CanvasRenderingContext2D, expression: CatExpression, time: number): void {
  ctx.save();
  for (const side of [-1, 1]) {
    const cheek = 458 + side * 88;
    if (expression === 'panic') {
      ctx.fillStyle = '#92eaff';
      ctx.strokeStyle = '#45336b';
      ctx.lineWidth = 2;
      const y = 321 + 11 * (1 + Math.sin(time * 14 + side));
      ctx.beginPath();
      ctx.moveTo(cheek, y - 13);
      ctx.bezierCurveTo(cheek - 22, y + 16, cheek + 22, y + 16, cheek, y - 13);
      ctx.fill();
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = 'rgba(255,105,139,0.43)';
    ctx.beginPath();
    ctx.ellipse(cheek, 328, 21, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    if (expression === 'happy') continue;
    ctx.save();
    ctx.translate(side < 0 ? 399 : 513, 299);
    const pulse = 1 + 0.12 * Math.sin(time * 13);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = expression === 'super' ? '#ff719f' : '#ffe37c';
    ctx.strokeStyle = '#fff7e9';
    ctx.lineWidth = 2.8;
    const glint = new Path2D(expression === 'super'
      ? 'M0 13 C-26 -5 -9 -18 0 -8 C9 -18 26 -5 0 13Z'
      : 'M0 -16 L5 -5 L15 0 L5 5 L0 16 L-5 5 L-15 0 L-5 -5Z');
    ctx.fill(glint);
    ctx.stroke(glint);
    ctx.restore();
  }
  ctx.restore();
}

function drawCelebrationSparkles(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  time: number,
  alpha = 1,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  const pts = [
    [-68, -24, 9],
    [70, -28, 10],
    [-60, 22, 7],
    [64, 20, 8],
  ];
  for (let i = 0; i < pts.length; i++) {
    const [ox, oy, r] = pts[i];
    const pulse = 0.75 + 0.35 * Math.sin(time * 9 + i * 1.7);
    const sx = cx + ox;
    const sy = cy + oy + Math.sin(time * 4 + i) * 5;
    ctx.fillStyle = i % 2 === 0 ? '#ffe96b' : '#fff5c4';
    ctx.beginPath();
    ctx.moveTo(sx, sy - r * pulse);
    ctx.lineTo(sx + r * 0.3 * pulse, sy - r * 0.3 * pulse);
    ctx.lineTo(sx + r * pulse, sy);
    ctx.lineTo(sx + r * 0.3 * pulse, sy + r * 0.3 * pulse);
    ctx.lineTo(sx, sy + r * pulse);
    ctx.lineTo(sx - r * 0.3 * pulse, sy + r * 0.3 * pulse);
    ctx.lineTo(sx - r * pulse, sy);
    ctx.lineTo(sx - r * 0.3 * pulse, sy - r * 0.3 * pulse);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawPanicSweatDrops(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  time: number,
): void {
  ctx.save();
  ctx.fillStyle = '#7cd8ff';
  ctx.strokeStyle = '#1f5a9e';
  ctx.lineWidth = 1.6;
  [-56, 58].forEach((ox, i) => {
    const dy = ((time * 55 + i * 18) % 28) - 10;
    const sx = cx + ox;
    const sy = cy + dy;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 9);
    ctx.quadraticCurveTo(sx + 6, sy + 2, sx, sy + 6);
    ctx.quadraticCurveTo(sx - 6, sy + 2, sx, sy - 9);
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
}

function drawCatSpeechBubble(
  ctx: CanvasRenderingContext2D,
  catX: number,
  bubbleY: number,
  speech: CatSpeech,
  canvasWidth: number,
): void {
  ctx.save();
  ctx.font = '800 13.5px "PingFang SC", "Microsoft YaHei", sans-serif';
  const textW = ctx.measureText(speech.text).width;
  const padX = 13;
  const w = textW + padX * 2;
  const h = 32;

  let bx = catX + 100;
  const maxRight = canvasWidth - 135;
  if (bx + w > maxRight) {
    bx = catX - 100 - w;
  }
  bx = Math.max(12, bx);
  const tight = bx + w > catX - 90 && bx < catX + 90;
  if (tight) bx = Math.max(6, Math.min(catX - w / 2, canvasWidth - w - 6));
  const by = Math.max(84, tight ? bubbleY + 172 : bubbleY - h / 2);

  const alpha = Math.min(1, speech.timer * 3);
  ctx.globalAlpha = alpha;

  const bgColor =
    speech.style === 'panic'
      ? '#fff0f3'
      : speech.style === 'super'
        ? '#fff8d6'
        : speech.style === 'perfect'
          ? '#fffbe6'
          : '#ffffff';
  const borderColor =
    speech.style === 'panic'
      ? '#ff4d79'
      : speech.style === 'super'
        ? '#ff9d2e'
        : speech.style === 'perfect'
          ? '#f5b800'
          : '#7d56e6';

  ctx.shadowColor = 'rgba(18, 8, 42, 0.25)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = bgColor;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2.4;
  roundRect(ctx, bx, by, w, h, 16);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = speech.style === 'panic' ? '#c9184a' : '#261447';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(speech.text, bx + w / 2, by + h / 2 + 1);

  ctx.restore();
}
