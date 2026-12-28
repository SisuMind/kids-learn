import { Companion } from './Companion';
import { useState, useEffect, useRef } from 'react';
import { useApp } from '../state/AppContext';
import { availableStars, feedPet, wearCoat } from '../lib/engine';
import { mountWardrobe, dress, palSummary, milestones, spendTime, wallet, carePreview, homes, homeIds, ownsHome, useHome, coatIds, coats, garden, isPlant, ownsCoat, pals, selectPal, species, stageFile, stageLabel } from '../lib/pals';
import type { Coat, ShopItem } from '../types';
import { Icon } from './Icons';
import { palImage, ForestActor } from './PetArt';

export function PetView() {
  const { profile, catalog, date, updateProfile } = useApp();
  const { pet } = profile;
  const active = pet.species ?? 'fox';
  const [reaction, setReaction] = useState('');
  const [message, setMessage] = useState('');
  const [name, setName] = useState(pet.name);
  const [preview, setPreview] = useState<Coat | null>(null);
  const colour = preview ?? pet.coat ?? 'classic';
  const price = ownsCoat(profile, colour) ? 0 : coats[colour].price;
  const stars = availableStars(profile);
  const ledger = wallet(profile,date);
  const played = (pet.lastPlayDate ?? '') >= date;
  const home = profile.home ?? 'meadow';
  const goal = profile.goal;
  const plant = isPlant(active);
  const summary = palSummary(pet);
  const {level, next, remaining} = summary;
  function jump(id: string) {
    const target = document.getElementById(id);
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:'start'});
  }
  const [peek,setPeek] = useState<number | null>(null);
  const wardrobe = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open || !wardrobe.current) return;
    mountWardrobe(wardrobe.current,profile,import.meta.env.BASE_URL+'pals/','zh',(ids,quote) => {
      updateProfile(p => p.id === profile.id && p.pet.species === pet.species ? dress(p,ids,date,quote) : p);
      setPreview(null); setPeek(null);
      setMessage('搭配已更新，已拥有的配饰可以免费换穿。');
    });
  }, [profile, open, date, pet.species, updateProfile]);
  const shown = peek ?? level;
  const stageName = (i:number) => stageLabel({...pet,careCount:milestones[i]!});
  function care(item: ShopItem) {
    const { reason, free } = carePreview(profile, item, date);
    if (reason) { setMessage(reason); return; }
    updateProfile(p => feedPet(p, item, date).profile);
    setPreview(null); setPeek(null);
    const grown = !free && pet.careCount + 1 === next;
    const kind = grown ? 'grow' : item.water > 0 && item.water > item.food ? 'water' : 'food';
    setReaction(kind + ':' + pet.careCount);
    if (grown) { setMessage(pet.name+'长大啦！进入「'+stageName(level+1)+'」阶段。'); return; }
    setMessage(`${pet.name}收到了${item.name}，谢谢你！`);
  }
  return (
    <div className="page-stack">
      <div className="forest-head">
        <img src={palImage('sisu')} width="74" height="74" alt="松树精灵 Sisu" />
        <div><h1>极光森林</h1><p>我是 Sisu。选一位伙伴，和你一起长大吧！</p></div>
      </div>
      <section className="pet-hero card pal-anchor" id="pal-current" tabIndex={-1}>
        <div className={`pet-stage-art scene-${home}`}>
          <span className="scene-label">{homes[home].label}</span>
          <ForestActor pet={{...pet, coat: colour, careCount: milestones[shown]!}} size={204} reaction={reaction}/>
          <b>{peek !== null ? '造型预览 · ' + stageName(shown) : preview ? '试穿中 · ' + coats[colour].label : pet.name + ' · ' + stageLabel(pet)}</b>
        </div>
        <div className="pet-info">
          <div className="pal-heading">
            <h2>{pet.name} · {summary.stage}</h2>
            <span className="metric"><Icon name="star" /> {stars} 颗可用星</span>
          </div>
          <div className="pal-growth">
            <strong>{remaining ? `再照顾 ${remaining} 次就到「${stageName(level+1)}」啦` : '已成为森林守护者！'}</strong>
            <small>已照顾 {pet.careCount} 次</small>
            <progress aria-label="本阶段成长进度" value={summary.value} max={summary.max}/>
          </div>
          <div className="pal-stats">
            {summary.stats.map(([label,value,icon]) => <label key={icon}>
              <Icon name={icon} size={18}/>{label}<b>{value}</b>
              <progress max={100} value={value}/>
            </label>)}
          </div>
          <div className="pal-actions">
            <button className="btn outline" disabled={played} onClick={() => {
              setPreview(null); setPeek(null); setReaction('play:'+date);
              updateProfile(p => spendTime(p,date));
              setMessage(`和${pet.name}度过了一段快乐时光！`);
            }}>{played ? '今天已陪伴' : (plant ? '说说话 · 免费' : '一起玩 · 免费')}</button>
            <button className="btn primary" onClick={()=>jump('pal-care')}>{plant ? '浇水与施肥' : '喝水与投喂'}</button>
            <button className="btn ghost" onClick={()=>jump('pal-picker')}>换伙伴</button>
          </div>
          <p className="muted small">用星星照顾伙伴才能长大。免费陪伴会增加心情和亲密度。</p>
          <details className="pal-tools" onToggle={e => {
            setOpen(e.currentTarget.open);
            if (e.currentTarget.open) { setPreview(null); setPeek(null); }
          }}>
            <summary>配饰衣柜 · 免费试穿</summary>
            <small>同一档案解锁一次，所有同类伙伴都能穿。换下配饰不退星。</small>
            <div ref={wardrobe}/>
          </details>
          <div className="pal-trail" role="group" aria-label="成长造型预览">
            {milestones.map((count,i) => <button type="button" key={count}
              aria-pressed={shown===i} aria-current={level===i ? 'step' : undefined}
              onClick={() => {setReaction(''); setPeek(level===i || i===peek ? null : i);}}>
              <img src={import.meta.env.BASE_URL+'pals/'+stageFile(active,i)} alt="" width="48" height="48"/>
              <strong>{stageName(i)}</strong>
              <small>{level===i?'当前':count+' 次'}</small>
            </button>)}
          </div>
          {peek!==null && <button type="button" className="btn ghost" onClick={()=>setPeek(null)}>返回当前造型</button>}
          <details className="pal-tools" onToggle={e => { if (!e.currentTarget.open) setPreview(null); }}>
            <summary>改名与星星衣柜 · {summary.look}</summary>
            <form className="pal-name" onSubmit={event => {
              event.preventDefault();
              if (!name.trim()) return;
              updateProfile(p => ({ ...p, pet: { ...p.pet, name: name.trim() } }));
              setMessage('新名字已保存');
            }}>
              <input aria-label="伙伴昵称" maxLength={12} value={name} onChange={e => setName(e.target.value)}/>
              <button className="btn outline" disabled={!name.trim() || name.trim() === pet.name}>改名</button>
            </form>

            <div className="row gap">
              {coatIds.map(id => <button key={id} className={'chip ' + (id === colour ? 'active' : '')}
                aria-pressed={colour === id} onClick={() => { setPeek(null); setPreview(id); }}>
                {coats[id].label}{ownsCoat(profile,id) ? '' : ' · ' + coats[id].price + '★'}
              </button>)}
            </div>
            {preview && <div className="row gap">
              <button className="btn primary" disabled={stars < price} onClick={() => {
                updateProfile(p => wearCoat(p, colour, date));
                setPreview(null); setMessage('已换上' + coats[colour].label + '装扮');
              }}>{price ? (stars < price ? '星星还不够' : `用 ${price} 星解锁并穿上`) : '穿上它'}</button>
              <button className="btn ghost" onClick={() => setPreview(null)}>取消试穿</button>
            </div>}
            <small>试穿免费，解锁一次就能给你所有的伙伴穿。</small>
          </details>
        </div>
      </section>
      {message && <div className="notice pal-feedback" role="status">{message}</div>}
      <section className="card pal-anchor" id="pal-care" tabIndex={-1}>
        <div className="section-head">
          <h2><Icon name="star" /> {plant ? '花园小屋' : '星星商店'}</h2>
          <span className="metric"><Icon name="star" /> {stars} 颗可用星</span>
        </div>
        <p className="small muted">今天已得 {ledger.earned} / {ledger.cap} 星 · 已花 {ledger.spent} 星。做小测可以攒星星，花掉星星不会重置每日上限。</p>
        <div className="shop-grid">
          {(plant ? garden : catalog.shop).map(item => {
            const effect = carePreview(profile, item, date);
            const gains = [effect.water && '水分 +' + effect.water,
              effect.food && (plant ? '养分 +' : '饱腹 +') + effect.food,
              effect.mood && '心情 +' + effect.mood].filter(Boolean);
            return (
            <div key={item.id} className="shop-item">
              <div className="shop-icon"><Icon name={item.icon} size={26} /></div>
              <b>{item.name}</b><span className="muted small">{item.description}</span>
              <small>{effect.reason || gains.join(' · ')}</small>
              <button type="button" className="btn primary" disabled={Boolean(effect.reason)} onClick={() => care(item)}>
                {item.price ? `${item.price} 星` : '免费'} · {plant ? '照顾' : '投喂'}
              </button>
            </div>
          );})}
        </div>
      </section>
      <section className="card">
        <h2>我的家园</h2>
        <p className="muted small">选一个想去的地方慢慢存星。设置目标不扣星，解锁后可以随时回来。</p>
        {goal && <div className="saving-goal">
          <b>{homes[goal].label} · {stars >= homes[goal].price ? '可以解锁啦！' : '还差 ' + (homes[goal].price - stars) + ' 颗星'}</b>
          <progress aria-label="家园储蓄进度" value={Math.min(stars, homes[goal].price)} max={homes[goal].price}/>
          <button className="btn ghost" onClick={() => updateProfile(p => ({ ...p, goal: undefined }))}>取消目标</button>
        </div>}
        <div className="home-grid">{homeIds.map(id => {
          const owned = ownsHome(profile,id);
          const item = homes[id];
          return <article className="home-tile" key={id}>
            <div className={'scene-' + id} aria-hidden="true"/>
            <b>{item.label}</b>
            <button className="btn outline" disabled={home === id || (!owned && stars < item.price)}
              onClick={() => updateProfile(p => useHome(p, id, date))}>
              {home === id ? '当前家园' : owned ? '搬到这里' : `用 ${item.price} 星解锁`}
            </button>
            {!owned && goal !== id && stars < item.price &&
              <button className="btn ghost" onClick={() => updateProfile(p => ({...p, goal:id}))}>设为目标</button>}
          </article>;
        })}</div>
      </section>
      <section className="card pal-anchor" id="pal-picker" tabIndex={-1}>
        <h2>我的伙伴</h2>
        <div className="pal-grid">
          {species.map(id => <button key={id} aria-pressed={id === active} onClick={() => {
            jump('pal-current');
            if (id === active) return;
            updateProfile(p => selectPal(p, id, date));
            setName(profile.resting?.[id]?.name ?? pals[id][0]);
            setMessage(''); setPreview(null); setPeek(null); setReaction('');
          }}>
            <img src={palImage(id)} alt="" />
            <b>{pals[id][0]}</b><small lang="fi">{pals[id][1]}</small>
          </button>)}
        </div>
        <p className="small muted">换伙伴时，原来的伙伴会在森林里休息，名字和成长记录都会保留。</p>
      </section>
      <section className="card">
      <h2>伙伴陪伴</h2>
      {profile.blockPalDock ? <p className="muted">家长已关闭悬浮伙伴，你仍然可以在这里照顾它。</p> :
      <label className="check-inline"><input type="checkbox" checked={!profile.hidePal}
        onChange={e => { const hidePal = !e.target.checked; updateProfile(p => ({...p, hidePal})); }}/>
        在今日、视频库和成长页启用悬浮伙伴</label>}
      {!profile.hidePal && !profile.blockPalDock && <Companion view="pet" />}
      {profile.mutePal && <p className="small muted">家长已关闭伙伴音效。</p>}
      </section>
    </div>
  );
}
