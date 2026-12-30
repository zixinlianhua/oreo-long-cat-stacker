import { SKY_COLOR_STOPS } from '../config/cosmicZones';
import type { BestRecord } from '../core/types';
import type { GameAssets } from './AssetLoader';
import { roundRect } from './OreoRenderer';

interface Star {
  xFrac: number;
  yFrac: number;
  size: number;
  twinkleOffset: number;
  hue: string;
}

const STARS: Star[] = Array.from({ length: 120 }, (_, i) => {
  const seed = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  const frac1 = seed - Math.floor(seed);
  const seed2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
  const frac2 = seed2 - Math.floor(seed2);
  const hues = ['#ffffff', '#dce8ff', '#ffe7c2', '#e4c2ff'];
  return {
    xFrac: frac1,
    yFrac: frac2,
    size: 0.9 + (i % 4) * 0.65,
    twinkleOffset: i * 0.73,
    hue: hues[i % hues.length],
  };
});

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function getSkyGradientColors(cameraY: number): { top: string; bottom: string } {
  const stops = SKY_COLOR_STOPS;
  if (cameraY <= stops[0].worldY) {
    const c = stops[0];
    return {
      top: `rgb(${c.top.join(',')})`,
      bottom: `rgb(${c.bottom.join(',')})`,
    };
  }
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (cameraY >= a.worldY && cameraY <= b.worldY) {
      const t = (cameraY - a.worldY) / (b.worldY - a.worldY);
      const top = [
        Math.round(lerp(a.top[0], b.top[0], t)),
        Math.round(lerp(a.top[1], b.top[1], t)),
        Math.round(lerp(a.top[2], b.top[2], t)),
      ];
      const bottom = [
        Math.round(lerp(a.bottom[0], b.bottom[0], t)),
        Math.round(lerp(a.bottom[1], b.bottom[1], t)),
        Math.round(lerp(a.bottom[2], b.bottom[2], t)),
      ];
      return {
        top: `rgb(${top.join(',')})`,
        bottom: `rgb(${bottom.join(',')})`,
      };
    }
  }
  const last = stops[stops.length - 1];
  return {
    top: `rgb(${last.top.join(',')})`,
    bottom: `rgb(${last.bottom.join(',')})`,
  };
}

/**
 * Renders the lush illustrated anime vertical cosmic panorama (`bg_cosmic_panorama.jpg`)
 * scrolling seamlessly from 0 km grass meadow -> jets & clouds -> aurora Karman line
 * -> Earth/Moon & astronauts -> Solar System -> Milky Way -> Cosmic Web -> Multiverse Rift,
 * layered with live twinkling stars, 0 km wooden record sign, and the real-art @Grok spectator!
 */
export function drawCosmicBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cameraY: number,
  groundScreenY: number,
  centerX: number,
  time: number,
  best: BestRecord,
  grokPopupTimer: number,
  assets: GameAssets,
): void {
  // 1. Base altitude-matched sky/space gradient (visible as fallback or past 10^28 m)
  const { top, bottom } = getSkyGradientColors(cameraY);
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, top);
  bgGrad.addColorStop(1, bottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Real illustrated anime vertical cosmic panorama!
  const pano = assets.bgPanorama;
  if (pano && pano.complete && pano.naturalWidth > 0) {
    // Map worldY 0 -> bottom of panorama; worldY 5800 -> top of panorama.
    // Choose a tall panoramic draw height so each zone feels grand and richly detailed.
    const panoAspect = pano.naturalWidth / pano.naturalHeight; // 756 / 1344 = 0.5625
    const drawW = Math.max(width, height * panoAspect);
    const drawH = Math.max(drawW / panoAspect, height * 3.15);

    const progress = Math.max(0, Math.min(1, cameraY / 5800));
    const maxScroll = Math.max(0, drawH - height);
    // Align bottom of panorama to bottom of viewport at progress = 0, scrolling smoothly upward!
    const drawX = (width - drawW) / 2;
    const drawY = height - drawH + progress * maxScroll;

    ctx.drawImage(pano, drawX, drawY, drawW, drawH);

    // Subtle dark vignette at high cosmic altitudes to make the Oreo column & cat pop
    const spaceFade = Math.max(0, Math.min(0.24, (cameraY - 700) / 2400));
    if (spaceFade > 0.01) {
      ctx.fillStyle = `rgba(8, 4, 24, ${spaceFade})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // 3. Live twinkling stars overlay once climbing into upper atmosphere & space
  const starAlpha = Math.max(0, Math.min(0.9, (cameraY - 520) / 420));
  if (starAlpha > 0.01) {
    ctx.save();
    for (const s of STARS) {
      const sx = s.xFrac * width;
      const rawY = (s.yFrac * height + cameraY * 0.16) % height;
      const sy = rawY < 0 ? rawY + height : rawY;
      const twinkle = 0.45 + 0.55 * Math.sin(time * 2.8 + s.twinkleOffset);
      ctx.globalAlpha = starAlpha * twinkle;
      ctx.fillStyle = s.hue;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. 0 km Grass Anchor Details: subtle paw prints & iconic wooden record sign
  if (groundScreenY < height + 180) {
    drawGroundMemeDetails(ctx, width, groundScreenY, centerX, best);
  }

  // 5. Extra comic satellite / alien bubbles from the vertical strip meme!
  if (cameraY > 820 && cameraY < 1180) {
    drawMiniSpaceBubble(
      ctx,
      Math.min(width - 230, centerX + 125),
      height * 0.32 + Math.sin(time * 2.4) * 5,
      '🛰️ 「这根本望不到头啊！」',
    );
  } else if (cameraY > 2180 && cameraY < 2680) {
    drawMiniSpaceBubble(
      ctx,
      Math.min(width - 210, centerX + 130),
      height * 0.3 + Math.sin(time * 2.8) * 6,
      '👽🔭 「?! 这猫怎么比银河还长」',
    );
  }

  // 6. Real-art @Grok Observation Satellite Popcorn Girl Easter Egg!
  const nearSolar = cameraY > 1080 && cameraY < 1760;
  if (nearSolar || grokPopupTimer > 0) {
    const popY = height * 0.36;
    drawGrokSpectatorPopup(ctx, Math.max(12, centerX - 340), popY, time, width, assets);
  }
}

function drawGroundMemeDetails(
  ctx: CanvasRenderingContext2D,
  width: number,
  groundScreenY: number,
  centerX: number,
  best: BestRecord,
): void {
  ctx.save();

  // Subtle translucent grass shadow band so cat paws blend naturally onto the painted meadow
  const meadowBlend = ctx.createLinearGradient(0, groundScreenY - 10, 0, groundScreenY + 26);
  meadowBlend.addColorStop(0, 'rgba(72, 138, 48, 0)');
  meadowBlend.addColorStop(0.5, 'rgba(56, 118, 38, 0.22)');
  meadowBlend.addColorStop(1, 'rgba(42, 92, 28, 0)');
  ctx.fillStyle = meadowBlend;
  ctx.fillRect(0, groundScreenY - 10, width, 36);

  // Cute cat paw prints on the grass
  ctx.fillStyle = 'rgba(38, 68, 28, 0.52)';
  [-118, -82, 88, 128].forEach((ox, idx) => {
    const px = centerX + ox;
    const py = groundScreenY + 14 + (idx % 2) * 10;
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.arc(px - 4, py - 5, 2, 0, Math.PI * 2);
    ctx.arc(px, py - 6.5, 2, 0, Math.PI * 2);
    ctx.arc(px + 4, py - 5, 2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Iconic wooden record sign placed cleanly on open grass well to the right of cat's hair & tail!
  const signX = Math.min(width - 170, centerX + 265);
  const signY = groundScreenY - 30;
  ctx.save();
  ctx.translate(signX, signY);
  ctx.rotate(0.045);

  ctx.shadowColor = 'rgba(20, 40, 14, 0.35)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#734524';
  ctx.fillRect(-4, 16, 8, 34);

  ctx.fillStyle = '#fff4d4';
  ctx.strokeStyle = '#6e3f1d';
  ctx.lineWidth = 3;
  roundRect(ctx, -60, -22, 120, 42, 7);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#472512';
  ctx.font = '800 11px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  const recLine1 = best.bestLayers > 0 ? `本猫 ${best.bestAltitudeLabel}` : '本猫 10²⁸ m';
  const recLine2 = best.bestLayers > 0 ? `${best.bestLayers} 层新纪录!` : '奥利奥新纪录!';
  ctx.fillText(recLine1, 0, -5);
  ctx.fillText(recLine2, 0, 12);
  ctx.restore();

  ctx.restore();
}

function drawMiniSpaceBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
): void {
  ctx.save();
  ctx.font = '800 12px "PingFang SC", "Microsoft YaHei", sans-serif';
  const w = ctx.measureText(text).width + 20;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.strokeStyle = '#78b8ff';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, 30, 15);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1b1438';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + 15.5);
  ctx.restore();
}

/**
 * Draws the real transparent anime chibi Grok Observation Satellite spectator sticker
 * floating with her comic speech bubble!
 */
function drawGrokSpectatorPopup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  canvasWidth: number,
  assets: GameAssets,
): void {
  const bob = Math.sin(time * 3.1) * 7;
  const safeX = Math.max(10, Math.min(x, canvasWidth - 310));
  const gy = y + bob;

  ctx.save();

  const stickerSize = canvasWidth < 560 ? 92 : 122;
  const img = assets.grokSpectator;
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.save();
    ctx.translate(safeX + stickerSize / 2, gy + stickerSize / 2);
    ctx.rotate(Math.sin(time * 2.2) * 0.05);
    ctx.drawImage(img, -stickerSize / 2, -stickerSize / 2, stickerSize, stickerSize);
    ctx.restore();
  }

  // Comic speech bubble next to the Grok spectator
  const bx = safeX + stickerSize - 10;
  const by = gy + 10;
  const bw = Math.min(228, canvasWidth - bx - 125);
  if (bw >= 130) {
    ctx.shadowColor = 'rgba(10, 6, 30, 0.45)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.strokeStyle = '#ff6b9d';
    ctx.lineWidth = 2.4;
    roundRect(ctx, bx, by, bw, 62, 14);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#24123b';
    ctx.font = '900 12px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('@Grok 救命！', bx + 11, by + 20);
    ctx.font = '700 11px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('奥利奥长猫突破宇宙了?!', bx + 11, by + 37);
    ctx.fillStyle = '#d6336c';
    ctx.font = '900 11.5px system-ui, sans-serif';
    ctx.fillText('@Grok is this real?!', bx + 11, by + 53);
  }

  ctx.restore();
}
