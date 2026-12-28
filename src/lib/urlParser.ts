import type { Provider } from '../types';

export interface ParsedVideo {
  provider: Provider;
  videoId: string;
  bilibiliPage?: number;
  playlistId?: string;
  embedUrl: string;
  sourceUrl: string;
}

export type ParseResult = { ok: true; value: ParsedVideo } | { ok: false; error: string };

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const BV_ID = /^BV[0-9A-Za-z]{10}$/;
const PLAYLIST_ID = /^[A-Za-z0-9_-]{10,40}$/;

export function bilibiliEmbedUrl(videoId: string, page = 1, retryMuted = false): string {
  // Only a user-requested retry may start muted. Normal launches wait for a tap.
  const start = retryMuted ? 'autoplay=1&muted=1&poster=0' : 'autoplay=0&muted=0&poster=1';
  return `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(videoId)}&p=${Number.isSafeInteger(page) && page > 0 ? page : 1}&danmaku=0&${start}`;
}

export function embedUrlFor(provider: Provider, videoId: string, playlistId?: string): string {
  if (provider === 'youtube') {
    const list = playlistId && PLAYLIST_ID.test(playlistId) ? `&list=${encodeURIComponent(playlistId)}` : '';
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0&playsinline=1&cc_load_policy=1${list}`;
  }
  if (provider === 'bilibili') {
    return bilibiliEmbedUrl(videoId);
  }
  return videoId;
}

export function sourceUrlFor(provider: Provider, videoId: string, playlistId?: string): string {
  if (provider === 'youtube') {
    const list = playlistId && PLAYLIST_ID.test(playlistId) ? `&list=${encodeURIComponent(playlistId)}` : '';
    return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}${list}`;
  }
  if (provider === 'bilibili') return `https://www.bilibili.com/video/${encodeURIComponent(videoId)}`;
  return videoId;
}

export function parseVideoUrl(rawInput: string): ParseResult {
  const raw = rawInput.trim();
  if (!raw) return { ok: false, error: '链接为空' };

  // Local MP4 relative to the site root (parent hosts files in public/media/)
  if (/^\.?\/?media\/[A-Za-z0-9._/-]+\.mp4$/i.test(raw) && !raw.includes('..')) {
    const path = raw.startsWith('./') ? raw.slice(2) : raw.replace(/^\//, '');
    return {
      ok: true,
      value: { provider: 'mp4', videoId: path, embedUrl: path, sourceUrl: path },
    };
  }

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return { ok: false, error: '不是有效的网址' };
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return { ok: false, error: '只支持 https / http 链接' };
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, '');

  if (host === 'youtu.be' || host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
    let id = '';
    if (host === 'youtu.be') {
      id = url.pathname.split('/').filter(Boolean)[0] ?? '';
    } else if (url.searchParams.has('v')) {
      id = url.searchParams.get('v') ?? '';
    } else {
      const parts = url.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) {
        id = parts[1];
      }
    }
    if (!YT_ID.test(id)) return { ok: false, error: '未能识别 YouTube 视频 ID（需 11 位）' };
    const rawList = url.searchParams.get('list') ?? undefined;
    const playlistId = rawList && PLAYLIST_ID.test(rawList) ? rawList : undefined;
    return {
      ok: true,
      value: {
        provider: 'youtube',
        videoId: id,
        playlistId,
        embedUrl: embedUrlFor('youtube', id, playlistId),
        sourceUrl: sourceUrlFor('youtube', id, playlistId),
      },
    };
  }

  if (host === 'bilibili.com' || host === 'm.bilibili.com') {
    const parts = url.pathname.split('/').filter(Boolean);
    const id = parts[0] === 'video' ? (parts[1] ?? '') : '';
    if (!BV_ID.test(id)) return { ok: false, error: '只支持 BV 号链接，例如 bilibili.com/video/BV1xx411c7mu' };
    const rawPage = url.searchParams.get('p') ?? '1';
    const page = Number(rawPage);
    if (!/^[1-9][0-9]*$/.test(rawPage) || !Number.isSafeInteger(page)) {
      return { ok: false, error: 'B 站分集编号必须为正整数' };
    }
    return { ok: true, value: {
      provider: 'bilibili', videoId: id, bilibiliPage: page,
      embedUrl: bilibiliEmbedUrl(id, page),
      sourceUrl: sourceUrlFor('bilibili', id) + (page > 1 ? '?p=' + page : ''),
    } };
  }

  if (host === 'b23.tv') {
    return { ok: false, error: 'b23.tv 短链接无法在静态网站解析，请打开后复制完整 BV 链接' };
  }

  return { ok: false, error: '暂不支持该站点，仅允许 YouTube / B 站 / 本站 MP4' };
}
