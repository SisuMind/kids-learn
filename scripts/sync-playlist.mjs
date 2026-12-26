#!/usr/bin/env node
// 同步 YouTube 播放列表的逐集数据到 src/data/courses.json。
// 在能访问 YouTube 的环境运行（本地或 GitHub Actions），例如：
//   node scripts/sync-playlist.mjs --course course-cutiemelon --playlist PLt43g5oYwawf_Qvof5GqNZBLW0InWkWqx --limit 201
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const courseId = arg('course');
const playlistId = arg('playlist');
const limit = Number(arg('limit') ?? 200);
const file = path.join(root, 'src/data/courses.json');

if (!courseId || !playlistId) {
  console.error('用法: --course <courseId> --playlist <playlistId> [--limit N]');
  process.exit(2);
}

const INVIDIOUS = [
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
  'https://yewtu.be',
  'https://invidious.f5.si',
];

async function fetchJson(url, init) {
  const res = await fetch(url, { ...init, headers: { 'user-agent': 'Mozilla/5.0', ...(init?.headers ?? {}) } });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return res.json();
}

async function fromInvidious() {
  for (const host of INVIDIOUS) {
    try {
      const data = await fetchJson(`${host}/api/v1/playlists/${playlistId}`);
      const items = (data.videos ?? []).map((v) => ({
        videoId: v.videoId,
        title: String(v.title ?? '').trim(),
        ...(v.lengthSeconds ? { durationSec: Number(v.lengthSeconds) } : {}),
      }));
      if (items.length) {
        console.log(`来源: ${host}（共 ${items.length} 集）`);
        return items;
      }
    } catch (err) {
      console.warn(`跳过 ${host}: ${err.message}`);
    }
  }
  throw new Error('所有 Invidious 实例均失败');
}

const textOf = (t) =>
  t?.simpleText ?? (Array.isArray(t?.runs) ? t.runs.map((r) => r.text).join('') : '');

function secondsOf(lengthText) {
  const parts = textOf(lengthText).split(':').map((n) => Number(n));
  if (parts.some((n) => Number.isNaN(n)) || parts.length === 0) return undefined;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

function collect(node, out) {
  if (Array.isArray(node)) {
    node.forEach((n) => collect(n, out));
    return;
  }
  if (!node || typeof node !== 'object') return;
  const r = node.playlistVideoRenderer;
  if (r?.videoId) {
    const durationSec = secondsOf(r.lengthText);
    out.items.push({
      videoId: r.videoId,
      title: textOf(r.title).trim(),
      ...(durationSec ? { durationSec } : {}),
    });
  }
  const token = node.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token;
  if (token) out.continuation = token;
  for (const value of Object.values(node)) collect(value, out);
}

async function fromYouTube() {
  const res = await fetch(`https://www.youtube.com/playlist?list=${playlistId}&hl=en`, {
    headers: { 'user-agent': 'Mozilla/5.0', 'accept-language': 'en-US,en;q=0.9' },
  });
  if (!res.ok) throw new Error(`playlist page -> ${res.status}`);
  const html = await res.text();
  const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
  if (!match) throw new Error('未找到 ytInitialData');
  const out = { items: [], continuation: undefined };
  collect(JSON.parse(match[1]), out);

  // Follow continuation tokens for long playlists.
  while (out.continuation && out.items.length < limit) {
    const token = out.continuation;
    out.continuation = undefined;
    const json = await fetchJson('https://www.youtube.com/youtubei/v1/browse?prettyPrint=false', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        context: { client: { clientName: 'WEB', clientVersion: '2.20240101.00.00', hl: 'en' } },
        continuation: token,
      }),
    });
    collect(json, out);
  }
  if (!out.items.length) throw new Error('YouTube 页面未解析到视频');
  console.log(`来源: YouTube 页面（已取 ${out.items.length} 集）`);
  return out.items;
}

const episodes = (await (async () => {
  try {
    return await fromInvidious();
  } catch (err) {
    console.warn(`Invidious 失败，改用 YouTube 页面解析：${err.message}`);
    return await fromYouTube();
  }
})()).slice(0, limit);

const courses = JSON.parse(await readFile(file, 'utf8'));
const course = courses.find((c) => c.id === courseId);
if (!course) {
  console.error(`courses.json 中没有课程 ${courseId}`);
  process.exit(1);
}
course.playlistId = playlistId;
course.episodes = episodes;
await writeFile(file, `${JSON.stringify(courses, null, 2)}\n`);
console.log(`已更新 ${course.title}：${episodes.length} 集（限制 ${limit}）`);
