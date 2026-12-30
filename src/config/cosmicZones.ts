export interface CosmicMilestone {
  /** World height (in pixels above grass) where this milestone sits on the ruler */
  worldY: number;
  label: string;
  subLabel: string;
  /** Short altitude badge text */
  altitudeText: string;
  /** Optional funny popup when first crossed */
  toastTitle?: string;
  toastSub?: string;
  /** Left-side meme bracket tag if applicable */
  leftTag?: string;
}

// Ruler positions use the same world coordinates as the cookie stack.
export const COSMIC_MILESTONES: CosmicMilestone[] = [
  {
    worldY: 0,
    label: '地表',
    subLabel: '0 km · 绿草地',
    altitudeText: '0 km',
  },
  {
    worldY: 130,
    label: '地球',
    subLabel: '0 km · 饼干底座 O',
    altitudeText: '0 km',
  },
  {
    worldY: 255,
    label: '地球',
    subLabel: '590 m · 奶油云顶',
    altitudeText: '590 m',
  },
  {
    worldY: 430,
    label: '对流层 / 平流层',
    subLabel: '客机与热气球巡航区',
    altitudeText: '28 km',
    toastTitle: '塔台，有只猫在超车！',
    toastSub: '左舷是猫，右舷……还是猫。'
  },
  {
    worldY: 660,
    label: '卡门线',
    subLabel: '100 km · 大气层边界',
    altitudeText: '100 km',
    toastTitle: '冲破卡门线 100 km！',
    toastSub: '前方有猫，请在合适的位置掉头。',
  },
  {
    worldY: 940,
    label: '地球级 RE',
    subLabel: '近地轨道 · 地月系统',
    altitudeText: '3.8×10⁵ km',
    leftTag: '地球级 RE',
  },
  {
    worldY: 1260,
    label: '太阳系',
    subLabel: '行星轨道 · 吃瓜警报',
    altitudeText: '~10¹² m',
    leftTag: '太阳系',
    toastTitle: '@Grok is this real?!',
    toastSub: '太阳系吃瓜群众已发现奥利奥长猫！',
  },
  {
    worldY: 1620,
    label: '局部恒星际空间',
    subLabel: '冲出日球层顶',
    altitudeText: '~10¹⁷ m',
  },
  {
    worldY: 1980,
    label: '邻近星系',
    subLabel: '跨越星际尘埃',
    altitudeText: '~10²⁰ m',
  },
  {
    worldY: 2380,
    label: '银河系',
    subLabel: '~10²¹ m · 奥利奥饼干层 O',
    altitudeText: '~10²¹ m',
    leftTag: '银河系级 RE-RE-RE',
    toastTitle: '银河系级奥利奥长猫！',
    toastSub: '直径 10 万光年不过尔尔喵～',
  },
  {
    worldY: 2800,
    label: '本星系群',
    subLabel: '仙女座都在脚下',
    altitudeText: '~10²³ m',
  },
  {
    worldY: 3220,
    label: '星系团',
    subLabel: '室女座星系团',
    altitudeText: '~10²⁴ m',
  },
  {
    worldY: 3680,
    label: '超星系团',
    subLabel: 'RE-RE-RE 极厚奶油层',
    altitudeText: '~10²⁵ m',
    leftTag: '超星系团 RE',
    toastTitle: '超星系团级极厚奶油层！',
    toastSub: '拉尼亚凯亚超星系团被猫猫拉长了！',
  },
  {
    worldY: 4160,
    label: '宇宙大尺度结构',
    subLabel: '紫色暗物质丝网',
    altitudeText: '~10²⁶ m',
    leftTag: '宇宙级 O',
  },
  {
    worldY: 4680,
    label: '可观测宇宙直径',
    subLabel: '~8.8×10²⁶ m · 930 亿光年',
    altitudeText: '8.8×10²⁶ m',
    toastTitle: '触及可观测宇宙边界！',
    toastSub: '930 亿光年就在眼前！',
  },
  {
    worldY: 5220,
    label: '宇宙整体尺度',
    subLabel: '~10²⁷ m',
    altitudeText: '~10²⁷ m',
  },
  {
    worldY: 5800,
    label: '超越可观测宇宙',
    subLabel: '>10²⁸ m · 多重宇宙猫神',
    altitudeText: '>10²⁸ m',
    toastTitle: '超越可观测宇宙 >10²⁸ m!!',
    toastSub: '本猫已经变成宇宙级奥利奥长猫了喵！',
  },
];

/**
 * Sky/Space palette stops keyed by worldY for smooth gradient interpolation
 */
export interface SkyColorStop {
  worldY: number;
  top: [number, number, number];
  bottom: [number, number, number];
}

export const SKY_COLOR_STOPS: SkyColorStop[] = [
  { worldY: 0, top: [88, 174, 240], bottom: [212, 240, 255] }, // sunny grass day
  { worldY: 420, top: [26, 78, 168], bottom: [110, 184, 246] }, // stratosphere
  { worldY: 720, top: [10, 18, 56], bottom: [34, 72, 148] }, // Karman line
  { worldY: 1150, top: [7, 8, 28], bottom: [16, 22, 58] }, // Earth orbit / Solar system
  { worldY: 2350, top: [12, 8, 36], bottom: [26, 16, 62] }, // Milky Way
  { worldY: 3800, top: [20, 8, 48], bottom: [36, 14, 76] }, // Cosmic web
  { worldY: 5600, top: [36, 10, 68], bottom: [16, 6, 42] }, // Beyond observable universe
];

export function getMilestoneForWorldY(worldY: number): CosmicMilestone {
  let current = COSMIC_MILESTONES[0];
  for (const m of COSMIC_MILESTONES) {
    if (worldY >= m.worldY) {
      current = m;
    } else {
      break;
    }
  }
  return current;
}

export function formatDynamicAltitude(worldY: number): string {
  // Starter stack ends at 196. Show the first few bites in metres.
  if (worldY <= 196) return '0 m';
  const metres = worldY <= 255
    ? (worldY - 196) * 10
    : worldY <= 430
      ? 590 + (worldY - 255) * (28000 - 590) / 175
      : 28000 + (worldY - 430) * 72000 / 230;
  if (worldY < 660) {
    if (metres < 1000) return Math.round(metres) + ' m';
    return Number((metres / 1000).toFixed(1)) + ' km';
  }
  if (worldY < 1050) {
    const km = Math.round(100 + Math.pow((worldY - 660) / 390, 2.2) * 384000);
    return `${km.toLocaleString()} km`;
  }
  // Exponential cosmic scale from 10^9 m up to 10^29+ m
  const progress = (worldY - 1050) / (5800 - 1050);
  const exp = 9 + progress * 19.2;
  const wholeExp = Math.floor(exp);
  const mantissa = Math.pow(10, exp - wholeExp);
  const rounded = Math.round(mantissa * 10) / 10;
  return `${rounded.toFixed(1)}×10^${wholeExp} m`;
}
