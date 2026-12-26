import type { Catalog, Collection, VideoItem } from '../types';
import coursesJson from './courses.json';

// 公开共享目录：随仓库发布，所有人可见。
// 标记 visibility: 'private' 的视频只在家长浏览器本地保存，不会进入导出的共享目录或仓库。
// 课程（合集）默认顺序解锁：孩子只能从当前进度继续，不能跳集。
interface CourseSeed {
  id: string;
  title: string;
  categoryId: string;
  description?: string;
  provider: string;
  playlistId?: string;
  episodes: Array<{ videoId: string; title: string; durationSec?: number }>;
}

const courses = coursesJson as CourseSeed[];

const episodeId = (courseId: string, index: number) =>
  `${courseId}-ep${String(index).padStart(3, '0')}`;

const collections: Collection[] = courses.map((c) => ({
  id: c.id,
  title: c.title,
  description: c.description,
  categoryId: c.categoryId,
  playlistId: c.playlistId,
  sequential: true,
  videoIds: c.episodes.map((_, i) => episodeId(c.id, i + 1)),
}));

const videos: VideoItem[] = courses.flatMap((c) =>
  c.episodes.map((ep, i) => ({
    id: episodeId(c.id, i + 1),
    provider: c.provider === 'bilibili' ? ('bilibili' as const) : c.provider === 'mp4' ? ('mp4' as const) : ('youtube' as const),
    videoId: ep.videoId,
    title: `${String(i + 1).padStart(2, '0')} · ${ep.title}`,
    categoryId: c.categoryId,
    collectionIds: [c.id],
    visibility: 'shared' as const,
    episode: i + 1,
    durationSec: ep.durationSec,
    quiz: [],
  })),
);

export const defaultCatalog: Catalog = {
  version: 2,
  categories: [
    { id: 'english', name: '英语', icon: 'globe' },
    { id: 'drawing', name: '画画', icon: 'palette' },
    { id: 'finnish', name: '芬兰语', icon: 'book' },
    { id: 'math', name: '数学', icon: 'math' },
    { id: 'science', name: '科学', icon: 'flask' },
  ],
  collections,
  videos,
  shop: [
    { id: 'water', name: '清泉水', price: 1, water: 25, food: 0, mood: 2, description: '给宠物解解渴', icon: 'water' },
    { id: 'milk', name: '蓝莓牛奶', price: 2, water: 16, food: 10, mood: 5, description: '甜甜的一点心意', icon: 'milk' },
    { id: 'apple', name: '苹果片', price: 2, water: 4, food: 26, mood: 4, description: '脆脆的健康小食', icon: 'apple' },
    { id: 'sandwich', name: '森林三明治', price: 3, water: 0, food: 42, mood: 6, description: '吃饱才有力气玩', icon: 'sandwich' },
    { id: 'fish', name: '小鱼干', price: 4, water: 0, food: 34, mood: 16, description: '宠物最爱的奖励', icon: 'fish' },
    { id: 'cake', name: '星星蛋糕', price: 7, water: 0, food: 50, mood: 28, description: '庆祝大进步', icon: 'cake' },
  ],
};
