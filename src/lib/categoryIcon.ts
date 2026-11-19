import { Ionicons } from '@expo/vector-icons';

type IoniconName = keyof typeof Ionicons.glyphMap;

// 常见分类名 → 专属图标（[outline, filled] 变体）。同一分类始终拿到同一图标，保证视觉稳定。
const CATEGORY_ICONS: Record<string, [IoniconName, IoniconName]> = {
  文章: ['document-text-outline', 'document-text'],
  博客: ['document-text-outline', 'document-text'],
  资讯: ['newspaper-outline', 'newspaper'],
  新闻: ['newspaper-outline', 'newspaper'],
  视频: ['videocam-outline', 'videocam'],
  音频: ['musical-notes-outline', 'musical-notes'],
  音乐: ['musical-notes-outline', 'musical-notes'],
  播客: ['mic-outline', 'mic'],
  社交: ['people-outline', 'people'],
  社区: ['people-outline', 'people'],
  科技: ['hardware-chip-outline', 'hardware-chip'],
  开发: ['code-slash-outline', 'code-slash'],
  编程: ['code-slash-outline', 'code-slash'],
  财经: ['cash-outline', 'cash'],
  金融: ['cash-outline', 'cash'],
  游戏: ['game-controller-outline', 'game-controller'],
  教育: ['school-outline', 'school'],
  设计: ['color-palette-outline', 'color-palette'],
  生活: ['home-outline', 'home'],
  健康: ['heart-outline', 'heart'],
  美食: ['restaurant-outline', 'restaurant'],
  旅行: ['airplane-outline', 'airplane'],
  摄影: ['camera-outline', 'camera'],
  购物: ['cart-outline', 'cart'],
  科学: ['flask-outline', 'flask'],
};

// 兜底图标池：未知分类名按名字 hash 稳定选取，保证不同分类拿到不同图标
const FALLBACK: [IoniconName, IoniconName][] = [
  ['book-outline', 'book'],
  ['layers-outline', 'layers'],
  ['library-outline', 'library'],
  ['globe-outline', 'globe'],
  ['cube-outline', 'cube'],
  ['sparkles-outline', 'sparkles'],
];

/** 供用户新建分类时选择的候选图标（Ionicons 名，outline 变体即可，渲染时自动配对 filled） */
export const CATEGORY_ICON_CHOICES: IoniconName[] = [
  'book-outline',
  'newspaper-outline',
  'videocam-outline',
  'musical-notes-outline',
  'mic-outline',
  'people-outline',
  'hardware-chip-outline',
  'code-slash-outline',
  'cash-outline',
  'game-controller-outline',
  'school-outline',
  'color-palette-outline',
  'home-outline',
  'heart-outline',
  'restaurant-outline',
  'airplane-outline',
  'camera-outline',
  'cart-outline',
  'flask-outline',
  'star-outline',
  'flame-outline',
  'leaf-outline',
  'planet-outline',
  'rocket-outline',
];

function hashName(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function categoryIcon(name: string): { icon: IoniconName; activeIcon: IoniconName } {
  const match = CATEGORY_ICONS[name];
  if (match) return { icon: match[0], activeIcon: match[1] };
  const [icon, activeIcon] = FALLBACK[hashName(name) % FALLBACK.length];
  return { icon, activeIcon };
}

/** 优先使用用户显式选择的图标（显式名存 outline 变体），否则按名字推断 */
export function categoryIconWith(
  name: string,
  icon?: string,
): { icon: IoniconName; activeIcon: IoniconName } {
  if (icon) {
    const outline = icon as IoniconName;
    const filledName = icon.endsWith('-outline') ? icon.slice(0, -8) : icon;
    const filledNameKey = filledName as keyof typeof Ionicons.glyphMap;
    const filled = (Ionicons.glyphMap[filledNameKey] ? filledName : outline) as IoniconName;
    return { icon: outline, activeIcon: filled };
  }
  return categoryIcon(name);
}
