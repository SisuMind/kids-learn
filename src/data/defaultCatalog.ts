import { provisions } from '../lib/pals';
import { practice } from './practice';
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
  episodes: Array<{ videoId: string; bilibiliPage?: number; title: string; durationSec?: number }>;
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
    bilibiliPage: ep.bilibiliPage,
    title: `${String(i + 1).padStart(2, '0')} · ${ep.title}`,
    categoryId: c.categoryId,
    collectionIds: [c.id],
    visibility: 'shared' as const,
    episode: i + 1,
    durationSec: ep.durationSec,
    quiz: practice(c.id, i, c.categoryId),
  })),
);

export const defaultCatalog: Catalog = {
  version: 3,
  categories: [
    { id: 'english', name: '英语', icon: 'globe' },
    { id: 'drawing', name: '画画', icon: 'palette' },
    { id: 'finnish', name: '芬兰语', icon: 'book' },
    { id: 'math', name: '数学', icon: 'math' },
    { id: 'science', name: '科学', icon: 'flask' },
  ],
  collections,
  videos,
  shop: provisions,
};
