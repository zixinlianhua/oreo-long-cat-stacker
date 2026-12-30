export interface HachiNoodleSprites {
  /** Upper head + ears + paws + holding hand (drawn IN FRONT of top Oreo) */
  frontHead: HTMLCanvasElement;
  backHair: HTMLCanvasElement;
  /** Seamless tileable purple-white torso (exact [341..585] = 245px width matching head & feet!) */
  torsoTile: HTMLCanvasElement;
  /** Bottom paws, skirt charms & fluffy tail anchored at 0 km grass (exact 245px waist width!) */
  feet: HTMLCanvasElement;
  cx: number;
  headAnchorY: number;
  /** Distance in native sprite pixels from headAnchorY up to very top of cat's ahoge/ears */
  headTopHeight: number;
  hairAnchorY: number;
  feetGroundY: number;
  bodyW: number;
}

export interface GameAssets {
  loaded: boolean;
  bgPanorama: HTMLImageElement | null;
  grokSpectator: HTMLImageElement | null;
  hachiNormal: HachiNoodleSprites | null;
  hachiPanic: HachiNoodleSprites | null;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function buildHachiSprites(img: HTMLImageElement, panic = false): HachiNoodleSprites {
  const w = img.naturalWidth;
  const h = img.naturalHeight;

  const cx = 463;
  const torsoLeft = 341;
  const torsoRight = 585;
  const bodyW = torsoRight - torsoLeft + 1; // 245px exact!

  const pitY = 456;
  const hairTopY = 420;
  const hairBottomY = panic ? 930 : 918;
  const cut1 = 950;
  const cut2 = 1125;
  const feetCutY = 1245;
  const footY = 1584;

  // 1. Front Head + Paws + Holding Hand
  const frontHead = document.createElement('canvas');
  frontHead.width = w;
  frontHead.height = 525;
  const fctx = frontHead.getContext('2d')!;
  // The panic pose sits five native pixels lower. Keep the fingers and cuff intact.
  const offset = panic ? 5 : 0;
  fctx.translate(0, offset);
  fctx.clip(new Path2D('M0 -8 H981 V520 H600 L575 503 L550 489 L544 474 H404 L398 501 L368 508 L348 493 L344 477 H0 Z'));
  // End the bitmap at the cuff so the fabric can extend toward the upper right.
  const cuff = new Path2D('M0 -8 H777 V369 Q810 428 781 508 H0 Z');
  fctx.clip(cuff);
  fctx.drawImage(img, 0, -offset);
  fctx.strokeStyle = '#171229';
  fctx.lineWidth = 8;
  fctx.stroke(new Path2D('M777 369 Q810 428 781 508'));

  // Follow the inner edges of the ruffles, pendants and curls in the 981x1602 sprites.
  const backHair = document.createElement('canvas');
  backHair.width = w;
  backHair.height = hairBottomY - hairTopY;
  const hctx = backHair.getContext('2d')!;
  hctx.translate(0, offset - hairTopY);
  const left = new Path2D('M372 470 Q367 538 356 613 L369 604 L383 622 L370 639 L393 671 L367 706 L379 727 L363 746 L357 737 L359 845 L344 835 Q345 898 302 912');
  const right = new Path2D('M568 470 Q575 545 579 617 L556 604 L542 622 L555 639 L532 671 L555 706 L543 727 L560 746 L566 737 L565 845 L582 832 Q581 898 621 912');
  const drawLock = (edge: Path2D, outerX: number, innerX: number) => {
    const mask = new Path2D(edge);
    mask.lineTo(outerX, 940);
    mask.lineTo(outerX, 410);
    mask.lineTo(innerX, 410);
    mask.closePath();
    hctx.save();
    hctx.clip(mask);
    hctx.drawImage(img, 0, -offset);
    hctx.strokeStyle = '#211337';
    hctx.lineJoin = 'round';
    hctx.lineWidth = 8;
    hctx.stroke(edge);
    hctx.restore();
  };
  drawLock(left, 0, 372);
  // Do not duplicate the hand and cuff in the moving rear layer.
  hctx.clip(new Path2D('M550 410 H630 V494 H690 V530 H981 V940 H550 Z'));
  drawLock(right, w, 568);

  // 3. Seamless Tileable Torso Strip (exact [341..585] = 245px wide with native dark borders!)
  const torsoTile = document.createElement('canvas');
  torsoTile.width = bodyW;
  torsoTile.height = cut2 - cut1;
  const tctx = torsoTile.getContext('2d')!;
  tctx.drawImage(
    img,
    torsoLeft,
    cut1,
    bodyW,
    cut2 - cut1,
    0,
    0,
    bodyW,
    cut2 - cut1,
  );

  // 4. Bottom Legs, Skirt Charms & Fluffy Tail (SINGLE-PASS destination-in gradient so feet stay 100% opaque!)
  const feetH = h - feetCutY;
  const feet = document.createElement('canvas');
  feet.width = w;
  feet.height = feetH;
  const bctx = feet.getContext('2d')!;
  bctx.drawImage(img, 0, feetCutY, w, feetH, 0, 0, w, feetH);

  bctx.save();
  bctx.globalCompositeOperation = 'destination-in';
  const fade = bctx.createLinearGradient(0, 0, 0, feetH);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(Math.min(0.12, 24 / feetH), 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,1)');
  bctx.fillStyle = fade;
  bctx.fillRect(0, 0, w, feetH);
  bctx.restore();

  return {
    frontHead,
    backHair,
    torsoTile,
    feet,
    cx,
    headAnchorY: pitY + 14,
    headTopHeight: pitY + 14 - 18,
    hairAnchorY: pitY + 14 - hairTopY,
    feetGroundY: footY - feetCutY,
    bodyW,
  };
}

export function createEmptyAssets(): GameAssets {
  return {
    loaded: false,
    bgPanorama: null,
    grokSpectator: null,
    hachiNormal: null,
    hachiPanic: null,
  };
}

export async function loadAllGameAssets(target: GameAssets): Promise<void> {
  const [bgPanorama, grokSpectator, animeHeld, animePanic] = await Promise.all([
    loadImage('./assets/bg_cosmic_panorama.jpg'),
    loadImage('./assets/grok_spectator.png'),
    loadImage('./assets/hachipet/anime/noodle_held.png'),
    loadImage('./assets/hachipet/anime/noodle_panic.png'),
  ]);

  target.bgPanorama = bgPanorama;
  target.grokSpectator = grokSpectator;
  if (animeHeld) target.hachiNormal = buildHachiSprites(animeHeld);
  if (animePanic) target.hachiPanic = buildHachiSprites(animePanic, true);
  target.loaded = true;
}
