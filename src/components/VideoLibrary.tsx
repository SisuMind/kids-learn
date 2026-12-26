import { useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import type { VideoItem } from '../types';
import { Icon } from './Icons';

interface VideoLibraryProps {
  onOpenVideo: (video: VideoItem) => void;
}

export function VideoLibrary({ onOpenVideo }: VideoLibraryProps) {
  const { catalog, profile } = useApp();
  const [categoryId, setCategoryId] = useState<string>('all');
  const [collectionId, setCollectionId] = useState<string>('all');
  const [query, setQuery] = useState('');

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.videos.filter((v) => {
      if (categoryId !== 'all' && v.categoryId !== categoryId) return false;
      if (collectionId !== 'all' && !v.collectionIds.includes(collectionId)) return false;
      if (q && !v.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [catalog.videos, categoryId, collectionId, query]);

  return (
    <div className="page-stack">
      <section className="card">
        <div className="section-head"><h2><Icon name="library" /> 视频库</h2></div>
        <label className="search-wrap">
          <span className="sr-only">搜索视频标题</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索视频名字…"
          />
        </label>
        <div className="chip-row" role="group" aria-label="按分类筛选">
          <button type="button" className={`chip ${categoryId === 'all' ? 'active' : ''}`} onClick={() => { setCategoryId('all'); setCollectionId('all'); }}>全部</button>
          {catalog.categories.map((c) => (
            <button key={c.id} type="button" className={`chip ${categoryId === c.id ? 'active' : ''}`} onClick={() => { setCategoryId(c.id); setCollectionId('all'); }}>
              <Icon name={c.icon} size={16} /> {c.name}
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h2><Icon name="book" /> 合集</h2>
        <div className="collection-row">
          <button type="button" className={`collection-card ${collectionId === 'all' ? 'active' : ''}`} onClick={() => setCollectionId('all')}>
            <b>全部视频</b><span className="muted small">{catalog.videos.length} 个</span>
          </button>
          {catalog.collections
            .filter((c) => categoryId === 'all' || c.categoryId === categoryId)
            .map((c) => (
              <button key={c.id} type="button" className={`collection-card ${collectionId === c.id ? 'active' : ''}`} onClick={() => setCollectionId(c.id)}>
                <b>{c.title}</b>
                <span className="muted small">{c.videoIds.length} 个{c.description ? ` · ${c.description}` : ''}</span>
              </button>
            ))}
        </div>
      </section>

      <section className="card">
        <div className="section-head"><h2>选一个开始看</h2><span className="pill">{visible.length} 个视频</span></div>
        {visible.length === 0 ? (
          <p className="muted">这个分类还没有视频。请家长在「家长中心」粘贴链接添加。</p>
        ) : (
          <div className="video-grid">
            {visible.map((v) => {
              const cat = catalog.categories.find((c) => c.id === v.categoryId);
              const watched = Boolean(profile.videos[v.id]);
              return (
                <button key={v.id} type="button" className="video-card" onClick={() => onOpenVideo(v)}>
                  <div className="video-thumb">
                    {v.provider === 'youtube' && (
                      <img
                        src={`https://i.ytimg.com/vi/${encodeURIComponent(v.videoId)}/hqdefault.jpg`}
                        alt=""
                        width="480"
                        height="360"
                        loading="lazy"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    )}
                    <span className="thumb-play"><Icon name="play" size={28} /></span>
                    <span className="thumb-platform">{v.playlistId ? '完整合集' : v.provider === 'youtube' ? 'YouTube' : v.provider === 'bilibili' ? 'B 站' : 'MP4'}</span>
                  </div>
                  <div className="video-meta">
                    <span className="pill soft">{cat?.name ?? '学习'}</span>
                    {v.playlistId && <span className="pill">合集课程</span>}
                    {watched && <span className="pill done-pill"><Icon name="check" size={13} /> 看过</span>}
                  </div>
                  <h3>{v.title}</h3>
                  <p className="muted small">{v.quiz.length > 0 ? `${v.quiz.length} 道知识点题` : '暂无小测'}{v.note ? ` · ${v.note}` : ''}</p>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
