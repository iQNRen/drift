import type { Category } from '../types';

/** 默认分类（参考 Folo 的内容分区：文章 / 视频 / 音频 / 社交），首次启动或老数据迁移时播种 */
export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-article', name: '文章' },
  { id: 'cat-video', name: '视频' },
  { id: 'cat-audio', name: '音频' },
  { id: 'cat-social', name: '社交' },
];
