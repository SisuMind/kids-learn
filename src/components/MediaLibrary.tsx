import { useState } from 'react';
import { defaultCatalog } from '../data/defaultCatalog';
import { useApp } from '../state/AppContext';
import { matchFiles, mediaKey, removeMedia, saveMedia } from '../lib/localMedia';

export function MediaLibrary() {
  const { state, media, setMedia, mediaStatus } = useApp();
  const base = state.catalogOverride ?? defaultCatalog;
  const [course, setCourse] = useState('');
  const [start, setStart] = useState(0);
  const [category, setCategory] = useState(base.categories[0]?.id ?? 'english');
  const [files, setFiles] = useState<File[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const ids = base.collections.find(c => c.id === course)?.videoIds;
  const byId = new Map(base.videos.map(v => [v.id, v]));
  const targets = course === '*' ? base.videos : (ids ?? []).map(id => byId.get(id)!).filter(Boolean);
  const byKey = new Map(base.videos.map(v => [mediaKey(v), v.title]));
  const batch = matchFiles(files, targets, start);
  const overflow = !!course && batch.some(item => !item.video);
  const replacing = batch.filter(({ video }) => video && media.some(m => m.target === mediaKey(video))).length;
  function choose(input: HTMLInputElement) {
    const all = Array.from(input.files ?? []);
    input.value = '';
    if (!all.length) return;
    const accepted = all.filter(f => f.size && /\.(mp4|webm|m4v)$/i.test(f.name));
    setFiles(accepted);
    setMessage(accepted.length === all.length ? '' : '已跳过 ' + (all.length - accepted.length) + ' 个非视频或空文件。');
  }
  async function commit(remove: boolean) {
    if (remove && !confirm('从本浏览器移除选中的 ' + selected.length + ' 个视频？不会删除设备上的原文件。')) return;
    if (!remove && replacing && !confirm('将替换 ' + replacing + ' 个已导入的本机片源，继续吗？')) return;
    setBusy(true);
    try {
      const rows = await (remove ? removeMedia(selected) : saveMedia(batch, category));
      setMedia(rows);
      setSelected([]);
      if (!remove) setFiles([]);
      setMessage(remove ? '已移除选中视频。' : '已保存 ' + batch.length + ' 个本机视频。');
    } catch {
      setMessage('未能保存本次更改。请检查浏览器存储权限和可用空间，或分批重试。');
    } finally { setBusy(false); }
  }
  return <section className="card page-stack media-admin">
    <h2>本机视频库 · {media.length} 个</h2>
    <p className="muted small">仅导入你有权使用的视频。文件保存在本浏览器，所有孩子共用，不上传、不随进度备份。清理站点数据可能丢失，请保留原文件。</p>
    {mediaStatus !== 'ready' ? <p>{mediaStatus === 'loading' ? '正在读取…' : '本机存储不可用，请检查浏览器权限。'}</p> :
      <fieldset disabled={busy} className="page-stack">
        <label className="field">导入方式
          <select value={course} onChange={e => { setCourse(e.target.value); setStart(0); }}>
            <option value="">新增到「单独添加的视频」</option>
            <option value="*">为任意已有视频匹配片源</option>
            {base.collections.filter(c => c.videoIds.length).map(c =>
              <option key={c.id} value={c.id}>匹配课程 · {c.title}</option>)}
          </select>
        </label>
        {course ? <label className="field">从这一集开始，按文件名数字顺序依次匹配
          <select value={start} onChange={e => setStart(Number(e.target.value))}>
            {targets.map((v, i) => <option key={v.id} value={i}>{v.title}</option>)}
          </select>
        </label> : <label className="field">视频分类
          <select value={category} onChange={e => setCategory(e.target.value)}>
            {base.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>}
        <div className="row gap wrap">
          <label className="btn outline">选择视频<input type="file" hidden multiple accept=".mp4,.webm,.m4v" onChange={e => choose(e.currentTarget)} /></label>
          <label className="btn outline">选择文件夹<input type="file" hidden multiple ref={el => { el?.setAttribute('webkitdirectory', ''); }} onChange={e => choose(e.currentTarget)} /></label>
        </div>
        <small>支持 MP4、WebM、M4V。能否播放取决于浏览器的解码能力。</small>
        {!!batch.length && <>
          <b>核对匹配结果 · {batch.length} 个文件</b>
          <ol>{batch.map(({file, video}, i) => <li key={i}>{file.webkitRelativePath || file.name} → {video?.title ?? (course ? '无对应集数' : '新增视频')}</li>)}</ol>
          {overflow && <p role="alert">超出课程范围，请减少文件或调整起始集。</p>}
          <div className="row gap wrap">
            <button className="btn primary" disabled={overflow} onClick={() => commit(false)}>{busy ? '处理中…' : '确认导入'}</button>
            <button className="btn ghost" onClick={() => setFiles([])}>取消</button>
          </div>
        </>}
        {!!media.length && <>
          <b>已保存 · {(media.reduce((sum, m) => sum + m.size, 0) / 1048576).toFixed(1)} MB</b>
          <div className="media-files">{media.map(m =>
            <label key={m.id}><input type="checkbox" checked={selected.includes(m.id)}
              onChange={e => setSelected(e.target.checked ? [...selected, m.id] : selected.filter(id => id !== m.id))} />
              {m.name} · {m.target ? byKey.get(m.target) ?? '原课程已移除' : '独立视频'}</label>)}</div>
          <div className="row gap wrap">
            <button className="btn outline" onClick={() => setSelected(selected.length === media.length ? [] : media.map(m => m.id))}>
              {selected.length === media.length ? '取消全选' : '全选'}</button>
            <button className="btn danger" disabled={!selected.length} onClick={() => commit(true)}>移除选中（{selected.length}）</button>
          </div>
        </>}
      </fieldset>}
    <div role="status">{message}</div>
  </section>;
}
