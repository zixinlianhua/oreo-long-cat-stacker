import {
  COSMIC_MILESTONES,
  formatDynamicAltitude,
} from '../config/cosmicZones';
import type { MilestoneEvent } from '../core/types';
import { roundRect } from './OreoRenderer';

// Scroll the altitude ruler with the camera.
export function drawCosmicRuler(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cameraY: number,
  groundScreenY: number,
  topWorldY: number,
  milestoneToast: MilestoneEvent | null,
): void {
  const isNarrow = width < 560;
  const rulerX = width - (isNarrow ? 82 : 122);

  ctx.save();

  // Translucent dark strip backing so ruler text is readable over both daytime sky & space
  const stripGrad = ctx.createLinearGradient(rulerX - 18, 0, width, 0);
  stripGrad.addColorStop(0, 'rgba(10, 8, 28, 0)');
  stripGrad.addColorStop(0.28, 'rgba(10, 8, 28, 0.44)');
  stripGrad.addColorStop(1, 'rgba(10, 8, 28, 0.62)');
  ctx.fillStyle = stripGrad;
  ctx.fillRect(rulerX - 18, 0, width - (rulerX - 18), height);

  // Dashed vertical axis line (matching reference meme!)
  ctx.strokeStyle = 'rgba(235, 226, 255, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(rulerX, 58);
  ctx.lineTo(rulerX, height - 16);
  ctx.stroke();
  ctx.setLineDash([]);

  // Render visible milestone ticks & labels
  for (const m of COSMIC_MILESTONES) {
    const sy = groundScreenY - (m.worldY - cameraY);
    if (sy < 64 || sy > height - 12) continue;

    const reached = topWorldY >= m.worldY;
    ctx.strokeStyle = reached ? '#ffe285' : 'rgba(232, 224, 255, 0.72)';
    ctx.lineWidth = reached ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.moveTo(rulerX - 7, sy);
    ctx.lineTo(rulerX + 7, sy);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = reached ? '#ffe999' : '#f2ecff';
    ctx.font = `800 ${isNarrow ? 10.5 : 12}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.fillText(m.label, rulerX + 12, sy - 1);

    ctx.fillStyle = reached ? 'rgba(255, 232, 168, 0.9)' : 'rgba(204, 194, 235, 0.8)';
    ctx.font = `600 ${isNarrow ? 9 : 10}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.fillText(m.subLabel, rulerX + 12, sy + 12);
  }

  // Live cat-top altitude pin on the ruler
  const pinY = Math.max(78, Math.min(height - 32, groundScreenY - (topWorldY - cameraY)));
  const altStr = formatDynamicAltitude(topWorldY);

  ctx.fillStyle = '#ff7bc3';
  ctx.beginPath();
  ctx.moveTo(rulerX - 2, pinY);
  ctx.lineTo(rulerX - 11, pinY - 6);
  ctx.lineTo(rulerX - 11, pinY + 6);
  ctx.closePath();
  ctx.fill();

  ctx.font = '900 11px system-ui, sans-serif';
  const tw = ctx.measureText(altStr).width + 14;
  const pillX = rulerX - 14 - tw;
  ctx.fillStyle = 'rgba(255, 114, 192, 0.92)';
  roundRect(ctx, pillX, pinY - 11, tw, 22, 11);
  ctx.fill();

  ctx.fillStyle = '#1b0926';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(altStr, pillX + tw / 2, pinY + 0.5);

  ctx.restore();

  // Milestone celebration banner toast
  if (milestoneToast && milestoneToast.timer > 0) {
    drawMilestoneToast(ctx, width, milestoneToast);
  }
}

function drawMilestoneToast(
  ctx: CanvasRenderingContext2D,
  width: number,
  toast: MilestoneEvent,
): void {
  ctx.save();
  const progress = toast.timer / toast.maxTimer;
  const alpha = progress > 0.85 ? (1 - progress) / 0.15 : Math.min(1, progress * 3.5);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  const w = Math.min(340, width - 40);
  const h = 58;
  const x = (width - w) / 2;
  const y = 112;

  ctx.fillStyle = 'rgba(24, 14, 56, 0.88)';
  ctx.strokeStyle = '#ffdf78';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe585';
  ctx.font = '900 16px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(toast.title, x + w / 2, y + 24);

  ctx.fillStyle = '#efe8ff';
  ctx.font = '600 12px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(toast.subtitle, x + w / 2, y + 44);

  ctx.restore();
}
