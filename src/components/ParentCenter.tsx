import { MediaLibrary } from './MediaLibrary';
import { Panel } from './Panel';
import { WeekEditor } from './Timetable';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppContext';
import { defaultCatalog } from '../data/defaultCatalog';
import { parseVideoUrl } from '../lib/urlParser';
import { mergeProfiles, parseBackup, previousState, serializeBackup } from '../lib/storage';
import { acceptOffer, LOCAL_PAL, offeredPal } from '../lib/pals';
import { createInitialState, createProfile, sharedCatalog } from '../lib/engine';
import type { Collection, Profile, VideoItem } from '../types';
import { Icon } from './Icons';

function download(filename: string, text: string) {
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

interface ParsedLine {
  line: string;
  ok: boolean;
  title?: string;
  error?: string;
  provider?: VideoItem['provider'];
  videoId?: string;
  bilibiliPage?: number;
  playlistId?: string;
}

const avatars = { fox: '🦊', bear: '🐻', owl: '🦉', cat: '🐱', rabbit: '🐰' };

function ProfileActions({ child }: { child: Profile }) {
  const { state, manageProfile, date } = useApp();
  const [action, setAction] = useState<'edit' | 'delete'>();
  const [name, setName] = useState(child.name);
  const [avatar, setAvatar] = useState(child.avatar);
  const close = () => setAction(undefined);
  const saveCopy = () => download(`kids-learn-backup-child-${date}.json`, serializeBackup({
    ...createInitialState(), profiles: [child], activeProfileId: child.id,
  }));
  return <>
    <button className="btn outline" aria-label={'管理' + child.name} onClick={() => {
      setName(child.name);
      setAvatar(child.avatar);
      setAction('edit');
    }}>管理</button>
    {action === 'edit' && <Panel title={'管理档案 · ' + child.name} close={close}>
      <label className="field">名字<input value={name} maxLength={20} onChange={e => setName(e.target.value)} /></label>
      <label className="field">头像<select value={avatar} onChange={e => setAvatar(e.target.value as Profile['avatar'])}>
        {Object.entries(avatars).map(([id, icon]) => <option key={id} value={id}>{icon}</option>)}
      </select></label>
      <button className="btn primary" disabled={!name.trim()} onClick={() => {
        manageProfile(child.id, { name: name.trim(), avatar });
        close();
      }}>保存修改</button>
      <hr />
      <p className="small muted">单人备份不含家庭课程和原 PIN，请用「仅添加新孩子档案」导入。</p>
      <div className="row gap wrap">
        <button className="btn outline" onClick={saveCopy}>导出档案</button>
        <button className="btn danger" disabled={state.profiles.length < 2} onClick={() => setAction('delete')}>删除档案</button>
      </div>
      {state.profiles.length < 2 && <p>至少保留一个孩子档案。</p>}
    </Panel>}
    {action === 'delete' && <Panel title={'确认删除「' + child.name + '」？'} close={close}>
      <p>将移除该孩子的课程进度、课表、打卡、星星、勋章和伙伴，并解除伙伴共享。其他孩子和家庭课程不受影响。</p>
      <p className="muted small">已有备份和上一份进度可能仍包含此档案。</p>
      <div className="row gap wrap">
        <button className="btn outline" onClick={close}>取消</button>
        <button className="btn outline" onClick={saveCopy}>先导出档案</button>
        <button className="btn danger" onClick={() => { manageProfile(child.id, null); close(); }}>确认删除</button>
      </div>
    </Panel>}
  </>;
}

const sections = [
  ['profiles', '孩子档案'], ['week', '课程安排'], ['tasks', '学习任务'],
  ['collections', '课程管理'], ['playback', '播放安全'], ['pet', '伙伴设置'], ['time', '时间管理'], ['backup', '安全备份'],
] as const;

export function ParentCenter() {
  const { state, playback, setPlayback, profile, catalog, date, updateCatalog, addProfile, setActiveProfile, updateProfile, verifyPin, setPin, replaceState, resetAll } = useApp();
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [tab, setTab] = useState<typeof sections[number][0]>('profiles');

  const [rawLines, setRawLines] = useState('');
  const [categoryId, setCategoryId] = useState(catalog.categories[0]?.id ?? 'english');
  const [collectionId, setCollectionId] = useState<string>('none');
  const [visibility, setVisibility] = useState<'private' | 'shared'>('private');
  const [importMsg, setImportMsg] = useState('');

  const [newName, setNewName] = useState('');
  const [newAvatar, setNewAvatar] = useState<Profile['avatar']>('bear');
  const [newPin, setNewPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [newCollectionTitle, setNewCollectionTitle] = useState('');
  const mergeOnly = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [invite, setInvite] = useState<ReturnType<typeof offeredPal>>();
  useEffect(() => {
    if (!unlocked || tab !== 'profiles') return;
    const refresh = (event?: StorageEvent) => {
      if (!event?.key || event.key === LOCAL_PAL) setInvite(offeredPal());
    };
    refresh();
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [unlocked, tab]);

  if (!unlocked) {
    return (
      <section className="card pin-gate">
        <div className="pin-icon"><Icon name="lock" size={32} /></div>
        <h1>家长中心</h1>
        <p className="muted">导入视频、设置每日任务和查看全部成长记录需要输入家长 PIN。</p>
        <form onSubmit={(e) => {
          e.preventDefault();
          if (verifyPin(pinInput)) { setUnlocked(true); setPinInput(''); setPinError(''); }
          else setPinError('PIN 不对，请再试一次');
        }}>
          <label className="field">
            <span>家长 PIN</span>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="输入 4 位数字"
            />
          </label>
          {pinError && <p className="error-text" role="alert">{pinError}</p>}
          <button type="submit" className="btn primary big">进入家长中心</button>
        </form>
        <p className="muted small">首次使用请家长查看项目说明中的默认 PIN 并及时修改。PIN 只是防误触的界面保护，不是加密账户。</p>
      </section>
    );
  }

  const parsed: ParsedLine[] = rawLines
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const [urlPart, ...titleParts] = line.split('|');
      const result = parseVideoUrl(urlPart ?? '');
      if (!result.ok) return { line, ok: false, error: result.error };
      return { line, ok: true, provider: result.value.provider, videoId: result.value.videoId, bilibiliPage: result.value.bilibiliPage, playlistId: result.value.playlistId, title: titleParts.join('|').trim() || undefined };
    });

  function importVideos() {
    const good = parsed.filter((p) => p.ok);
    if (good.length === 0) { setImportMsg('没有可导入的有效链接'); return; }
    const base = state.catalogOverride ?? defaultCatalog;
    const stamp = Date.now().toString(36);
    const newVideos: VideoItem[] = good.map((p, i) => ({
      id: `v-${stamp}-${i}`,
      provider: p.provider as VideoItem['provider'],
      videoId: p.videoId as string,
      bilibiliPage: p.bilibiliPage,
      title: p.title || `${p.provider === 'youtube' ? 'YouTube' : p.provider === 'bilibili' ? 'B 站' : '本地'} 视频 ${String(p.videoId).slice(0, 10)}${p.bilibiliPage ? ' · 第 ' + p.bilibiliPage + ' 集' : ''}`,
      categoryId,
      collectionIds: collectionId === 'none' ? [] : [collectionId],
      visibility,
      playlistId: p.playlistId,
      quiz: [],
    }));
    const collections = base.collections.map((c) =>
      c.id === collectionId ? { ...c, videoIds: [...c.videoIds, ...newVideos.map((v) => v.id)] } : c,
    );
    updateCatalog({ ...base, videos: [...base.videos, ...newVideos], collections });
    setRawLines('');
    setImportMsg(
      visibility === 'private'
        ? `已导入 ${newVideos.length} 个仅本机私密的视频，不会出现在导出的共享目录中。`
        : `已导入 ${newVideos.length} 个可共享视频；导出共享目录并提交到仓库后，才会同步给所有设备。`,
    );
  }

  function addCollection() {
    const title = newCollectionTitle.trim();
    if (!title) return;
    const base = state.catalogOverride ?? defaultCatalog;
    const col: Collection = { id: `c-${Date.now().toString(36)}`, title, categoryId, videoIds: [] };
    updateCatalog({ ...base, collections: [...base.collections, col] });
    setNewCollectionTitle('');
  }

  function toggleSequential(courseId: string) {
    const base = state.catalogOverride ?? defaultCatalog;
    const collections = base.collections.map((c) =>
      c.id === courseId ? { ...c, sequential: !c.sequential } : c,
    );
    updateCatalog({ ...base, collections });
  }

  function handleBackupFile(file: File | undefined) {
    if (!file) return;
    file.text().then((text) => {
      const next = parseBackup(text);
      if (!next) { setImportMsg('备份文件格式不正确'); return; }
      for (const p of next.profiles) delete p.sharePal;
      if (mergeOnly.current) {
        const merged = mergeProfiles(state, next);
        if (merged === state) { setImportMsg('没有新档案，同一编号的孩子已跳过。'); return; }
        if (!window.confirm(`添加 ${merged.profiles.length - state.profiles.length} 个新档案？保留本机课程和 PIN，私密课程需另行迁移。`)) return;
        replaceState(merged);
        setImportMsg('已添加新档案，原有档案已保留。');
      } else {
        if (!window.confirm(`用备份中的 ${next.profiles.length} 个档案、课程和 PIN 替换本机数据？`)) return;
        replaceState(next);
        setImportMsg('已载入备份');
      }
    }).catch(() => setImportMsg('无法读取备份，请重新选择文件。'));
  }

  return (
    <div className="page-stack">
      <section className="card parent-head">
        <div className="section-head">
          <h1><Icon name="parent" /> 家长中心</h1>
          <button type="button" className="btn tiny ghost" onClick={() => setUnlocked(false)}>锁定</button>
        </div>
      </section>
      <div className="parent-layout">
        <nav className="parent-nav" aria-label="家长工具">
          {sections.map(([key, label]) =>
            <button key={key} type="button" aria-current={tab === key ? 'page' : undefined}
              onClick={() => setTab(key)}>{label}</button>)}
        </nav>
        <div className="page-stack">
          {['week', 'tasks', 'pet', 'time'].includes(tab) &&
            <label className="admin-child">正在管理
              <select value={profile.id} onChange={e => setActiveProfile(e.target.value)}>
                {state.profiles.map(p => <option key={p.id} value={p.id}>{avatars[p.avatar]} {p.name}</option>)}
              </select>
            </label>}

      {tab === 'collections' && <MediaLibrary />}
      {tab === 'collections' && (
        <section className="card">
          <h2><Icon name="upload" /> 批量导入视频链接</h2>
          <p className="muted small">每行一个链接，可用 <code>链接 | 自定义标题</code>。支持 YouTube（watch / youtu.be / shorts / embed）、B 站 BV 链接和本站 media/ 下的 MP4。</p>
          <label className="field">
            <span>视频链接</span>
            <textarea
              rows={6}
              value={rawLines}
              onChange={(e) => setRawLines(e.target.value)}
              placeholder={'https://www.youtube.com/watch?v=xxxxxxxxxxx | 我的标题\nhttps://www.bilibili.com/video/BV1xx411c7mu'}
            />
          </label>
          <div className="row gap wrap">
            <label className="field compact">
              <span>分类</span>
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {catalog.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className="field compact">
              <span>加入合集</span>
              <select value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
                <option value="none">暂不加入</option>
                {catalog.collections.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </label>
            <label className="field compact">
              <span>共享范围</span>
              <select value={visibility} onChange={(e) => setVisibility(e.target.value as 'private' | 'shared')}>
                <option value="private">仅本机私密（默认）</option>
                <option value="shared">可共享（导出目录包含）</option>
              </select>
            </label>
          </div>
          {parsed.length > 0 && (
            <div className="parse-preview">
              <b>解析预览（{parsed.filter((p) => p.ok).length} 成功 / {parsed.filter((p) => !p.ok).length} 失败）</b>
              <ul>
                {parsed.map((p, i) => (
                  <li key={i} className={p.ok ? 'ok' : 'bad'}>
                    {p.ok ? <Icon name="checkCircle" size={16} /> : <Icon name="warning" size={16} />}
                    <span>{p.ok ? `${p.provider} · ${p.videoId}${p.bilibiliPage ? ' · P' + p.bilibiliPage : ''}${p.playlistId ? ` · 合集 ${p.playlistId}` : ''}${p.title ? ` · ${p.title}` : ''}` : `${p.line} → ${p.error}`}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {importMsg && <div className="notice" role="status">{importMsg}</div>}
          <button type="button" className="btn primary big" disabled={!parsed.some((p) => p.ok)} onClick={importVideos}>
            <Icon name="plus" /> 加入目录
          </button>
          <p className="muted small">
            提示：UP 主可关闭嵌入权限，年龄限制或地区限制也会影响播放；导入后请点开确认，不能嵌入的视频会显示「在源站打开」降级入口。
          </p>
        </section>
      )}

      {tab === 'profiles' && (
        <>
          <section className="card">
            <h2>孩子档案</h2>
            {invite && !state.profiles.some(p => p.id === invite.id) && (
              <div className="card">
                <b>Finnish Learn 的伙伴「{invite.name}」请求连接</b>
                <p className="small">确认后将新建独立档案，转入伙伴、星星和奖励去重记录。原有孩子的档案保持不变。以后可在学习伙伴设置中撤销共享。</p>
                <button type="button" className="btn primary" onClick={() => {
                  const fresh = createProfile(invite.name, 'fox', date);
                  const accepted = acceptOffer(fresh, invite.id, date);
                  if (!accepted) { setInvite(offeredPal()); return; }
                  replaceState({...state, profiles: [...state.profiles, accepted], activeProfileId: accepted.id});
                }}>新建档案并允许共享</button>
              </div>
            )}
            <div className="profile-list">
              {state.profiles.map((p) => (
                <div key={p.id} className="child-line">
                <button type="button" className={`profile-row ${p.id === state.activeProfileId ? 'active' : ''}`} onClick={() => setActiveProfile(p.id)}>
                  <span className="avatar-dot">{avatars[p.avatar]}</span>
                  <b>{p.name}</b>
                  <span className="muted small">学习 {p.studyDays.length} 天 · 伙伴「{p.pet.name}」</span>
                  <span className="pill">{p.id === state.activeProfileId ? '当前' : '切换'}</span>
                </button>
                <ProfileActions child={p} />
                </div>
              ))}
            </div>
            <div className="row gap wrap">
              <label className="field compact"><span>新孩子名字</span><input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="例如：妹妹" /></label>
              <label className="field compact"><span>头像</span>
                <select value={newAvatar} onChange={(e) => setNewAvatar(e.target.value as Profile['avatar'])}>
                  <option value="fox">小狐狸</option><option value="bear">小熊</option><option value="owl">小猫头鹰</option><option value="cat">小猫</option><option value="rabbit">小兔</option>
                </select>
              </label>
              <button type="button" className="btn primary" disabled={!newName.trim()} onClick={() => { addProfile(newName.trim(), newAvatar); setNewName(''); }}><Icon name="plus" /> 添加孩子</button>
            </div>
          </section>
        </>
      )}
      {tab === 'pet' && (
          <section className="card">
            <h2>学习伙伴 · {profile.name}</h2>
            <label className="check-inline"><input type="checkbox" checked={!profile.blockPalDock}
              onChange={e => { const blockPalDock = !e.target.checked; updateProfile(p => ({...p,blockPalDock})); }} />
              允许显示悬浮伙伴</label>
            <label className="check-inline"><input type="checkbox" checked={!profile.mutePal}
              onChange={e => { const mutePal = !e.target.checked; updateProfile(p => ({...p,mutePal})); }} />
              允许伙伴互动音效</label>
            <p className="small muted">只对当前孩子生效。看视频和做题时伙伴会自动收起。关闭悬浮后，仍能从头像菜单的「我的伙伴」照顾它。</p>
            <label className="check-inline"><input type="checkbox" checked={Boolean(profile.sharePal)}
              onChange={e => { const sharePal = e.target.checked; updateProfile(p => ({ ...p, sharePal })); }} />
              允许本机 Finnish Learn 连接这个孩子的伙伴</label>
            <p className="small muted">仅在同一站点和浏览器共享档案编号、伙伴昵称、形象、装扮和阶段。请勿用真名作昵称。到 Finnish Learn 的「我的」选择伙伴，首次完成一个普通新组可得 2 颗伙伴星，受每日上限约束。</p>
          </section>
      )}
      {tab === 'playback' && (
        <section className="card page-stack">
          <h2><Icon name="lock" /> 播放安全 · 全部孩子</h2>
          <label className="check-inline"><input type="checkbox" checked={playback.strict}
            onChange={e => setPlayback({ ...playback, strict: e.target.checked })} />
            严格站内模式</label>
          <p className="muted small">开启后仅播放本机或本站视频，不加载第三方播放器和封面。切换后自动保存，不会自动连播。</p>
          <label className="check-inline"><input type="checkbox" disabled={playback.strict}
            checked={!playback.strict && playback.bilibili}
            onChange={e => setPlayback({ ...playback, bilibili: e.target.checked })} />
            允许 B 站受限嵌入</label>
          <p className="muted small">限制弹窗和顶层跳转，播放器内仍可能显示推荐或切换内容。</p>
          <label className="check-inline"><input type="checkbox" disabled={playback.strict}
            checked={!playback.strict && playback.youtube}
            onChange={e => setPlayback({ ...playback, youtube: e.target.checked })} />
            允许 YouTube 官方嵌入</label>
          <p className="muted small">开启后可能出现登录要求、推荐和可离开本站的链接。需要完全避免外跳时，请使用严格站内模式。</p>
          <label className="field">缺少允许播放的片源时
            <select value={playback.missing} onChange={e => setPlayback({ ...playback, missing: e.target.value === 'quiz' ? 'quiz' : 'notice' })}>
              <option value="notice">提示联系家长</option>
              <option value="quiz">有小测时直接练习</option>
            </select>
          </label>
        </section>
      )}
      {tab === 'time' && (
          <section className="card">
            <h2>时间管理</h2>
            <label className="field compact">每日播放器前台时间
              <select value={profile.settings.dailyMinutes ?? 0} onChange={e => updateProfile(p => ({
                ...p, settings: { ...p.settings, dailyMinutes: Number(e.target.value) }
              }))}>
                {[0, 10, 15, 20, 30, 45, 60].map(n => <option key={n} value={n}>{n ? n + ' 分钟' : '不限时'}</option>)}
              </select>
            </label>
            <p className="small muted">暂停也计入前台时间，切到后台暂停计时。到时关闭播放，仍可做题。</p>
          </section>
      )}
      {tab === 'tasks' && (
          <section className="card">
            <h2>每日学习任务</h2>
            <div className="row gap wrap">
              <label className="field compact"><span>每天看几个视频</span>
                <select
                  value={profile.settings.videosPerDay ?? 2}
                  onChange={(e) => updateProfile((p) => ({ ...p, settings: { ...p.settings, videosPerDay: Number(e.target.value), quizPerDay: Math.min(p.settings.quizPerDay, Number(e.target.value)) } }))}
                >{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} 个</option>)}</select>
              </label>
              <label className="field compact"><span>每天几次小测</span>
                <select
                  value={profile.settings.quizPerDay ?? 2}
                  onChange={(e) => updateProfile((p) => ({ ...p, settings: { ...p.settings, quizPerDay: Number(e.target.value) } }))}
                >{[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} 次</option>)}</select>
              </label>
              <label className="field compact"><span>每日星星上限</span>
                <select
                  value={profile.settings.dailyStarCap ?? 12}
                  onChange={(e) => updateProfile((p) => ({ ...p, settings: { ...p.settings, dailyStarCap: Number(e.target.value) } }))}
                >{[6, 9, 12, 18, 24].map((n) => <option key={n} value={n}>{n} 颗</option>)}</select>
              </label>
            </div>
            <p className="muted small">观看只记进度。小测按成绩提高补差，每组最多 3 星。每天首次订正到期错题另得 1 星，均受每日上限约束。</p>
          </section>
      )}
      {tab === 'week' && <WeekEditor key={profile.id} />}

      {tab === 'collections' && (
        <section className="card">
          <h2><Icon name="book" /> 课程管理</h2>
          <p className="muted small">课程默认顺序解锁；第三方播放器权限请在「播放安全」中设置。家长可在这里查看播放列表来源，或临时关闭顺序解锁。</p>
          <div className="course-admin-list">
            {catalog.collections.map((c) => (
              <div key={c.id} className="course-admin-row">
                <div>
                  <b>{c.title}</b>
                  <span className="muted small"> · {c.videoIds.length} 集</span>
                  {c.description && <p className="muted small">{c.description}</p>}
                </div>
                <div className="row gap wrap">
                  <label className="check-inline">
                    <input type="checkbox" checked={Boolean(c.sequential)} onChange={() => toggleSequential(c.id)} />
                    <span>顺序解锁</span>
                  </label>
                  {c.playlistId && (
                    <a className="btn tiny outline" href={`https://www.youtube.com/playlist?list=${c.playlistId}`} target="_blank" rel="noopener noreferrer">
                      播放列表 ↗
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="row gap wrap">
            <label className="field compact"><span>新建合集</span><input value={newCollectionTitle} onChange={(e) => setNewCollectionTitle(e.target.value)} placeholder="例如：芬兰语颜色" /></label>
            <button type="button" className="btn primary" disabled={!newCollectionTitle.trim()} onClick={addCollection}><Icon name="plus" /> 新建</button>
          </div>
          <h3 className="subhead">知识点题库</h3>
          <p className="muted small">内置课程每集配 3 道主题练习，包含英语或绘画知识以及芬兰语词汇。自行导入的视频默认不配题。</p>
        </section>
      )}

      {tab === 'backup' && (
        <>
          <section className="card">
            <h2>导出与备份</h2>
            <div className="row gap wrap">
              <button type="button" className="btn outline" onClick={() => download('catalog.json', JSON.stringify(sharedCatalog(catalog), null, 2))}>
                <Icon name="download" /> 导出共享目录 catalog.json
              </button>
              <button type="button" className="btn outline" onClick={() => download(`kids-learn-backup-${date}.json`, serializeBackup(state))}>
                <Icon name="download" /> 导出全部进度备份
              </button>
              <button type="button" className="btn outline" onClick={() => { mergeOnly.current = false; fileRef.current?.click(); }}>
                <Icon name="upload" /> 导入备份
              </button>
              <button className="btn outline" onClick={() => { mergeOnly.current = true; fileRef.current?.click(); }}>仅添加新孩子档案</button>
              <button className="btn outline" onClick={() => {
                const previous = previousState();
                if (!previous) { setImportMsg('没有可恢复的上一份进度'); return; }
                if (window.confirm('恢复上次保存前的全部档案、课程和 PIN 吗？')) {
                  replaceState(previous);
                  setImportMsg('已载入上一份进度');
                }
              }}>恢复上一份进度</button>
              <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => { handleBackupFile(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
            <p className="muted small">「共享目录」只包含可共享视频，提交到仓库后所有设备可见；「全部进度备份」含私密视频与星星/伙伴/成长记录，只属于当前浏览器，请勿公开提交。</p>
            {importMsg && <div className="notice" role="status">{importMsg}</div>}
          </section>
          <section className="card">
            <h2>修改家长 PIN</h2>
            <div className="row gap wrap">
              <label className="field compact"><span>新 PIN（建议 4–6 位数字）</span><input type="password" inputMode="numeric" value={newPin} onChange={(e) => setNewPin(e.target.value)} /></label>
              <button type="button" className="btn primary" disabled={!/^\d{4,6}$/.test(newPin)} onClick={() => { setPin(newPin); setNewPin(''); setPinMsg('PIN 已更新'); }}>保存新 PIN</button>
            </div>
            {pinMsg && <div className="notice" role="status">{pinMsg}</div>}
            <hr />
            <button type="button" className="btn danger" onClick={() => {
              if (window.confirm('确定清空所有孩子、本机视频、星星、伙伴与成长记录吗？此操作不可撤销，请先导出备份。')) resetAll();
            }}>清空本机全部数据</button>
          </section>
        </>
      )}
        </div>
      </div>
    </div>
  );
}
