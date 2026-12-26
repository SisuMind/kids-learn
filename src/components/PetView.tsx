import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { availableStars, feedPet, petStage } from '../lib/engine';
import { Icon } from './Icons';
import { PetArt } from './PetArt';

export function PetView() {
  const { profile, catalog, date, updateProfile } = useApp();
  const [message, setMessage] = useState('');
  const stars = availableStars(profile);
  const stage = petStage(profile.pet.careCount);
  const mood = profile.pet.mood >= 65 ? 'happy' : profile.pet.mood >= 35 ? 'ok' : 'sad';
  const nextStageAt = profile.pet.careCount < 3 ? 3 : profile.pet.careCount < 10 ? 10 : profile.pet.careCount < 25 ? 25 : null;

  function buy(itemId: string) {
    const item = catalog.shop.find((s) => s.id === itemId);
    if (!item) return;
    const outcome = feedPet(profile, item, date);
    if (!outcome.ok) {
      setMessage(outcome.reason ?? '暂时不能投喂');
      return;
    }
    updateProfile(() => outcome.profile);
    setMessage(`给「${profile.pet.name}」喂了${item.name}，真贴心！`);
  }

  return (
    <div className="page-stack">
      <section className="pet-hero card">
        <div className="pet-stage-art">
          <PetArt stage={stage.key} mood={mood} size={230} />
        </div>
        <div className="pet-info">
          <p className="eyebrow">{stage.name}</p>
          <h1>{profile.pet.name}</h1>
          <p className="muted">
            {mood === 'happy' ? '今天心情很好，蹦蹦跳跳的！' : mood === 'ok' ? '有点安静，想和你玩一会儿。' : '有点渴也有点饿，快来照顾它吧。'}
          </p>
          <div className="bars">
            <div className="bar-row"><Icon name="water" size={18} /><span>水分</span><div className="bar"><i style={{ width: `${profile.pet.water}%` }} /></div><b>{profile.pet.water}</b></div>
            <div className="bar-row"><Icon name="apple" size={18} /><span>饱腹</span><div className="bar food"><i style={{ width: `${profile.pet.food}%` }} /></div><b>{profile.pet.food}</b></div>
            <div className="bar-row"><Icon name="star" size={18} /><span>心情</span><div className="bar mood"><i style={{ width: `${profile.pet.mood}%` }} /></div><b>{profile.pet.mood}</b></div>
          </div>
          <p className="muted small">
            已照顾 {profile.pet.careCount} 次{nextStageAt ? ` · 再照顾 ${nextStageAt - profile.pet.careCount} 次进化为下一阶段` : ' · 已是最终形态'}
            <br />状态按每天变化，宠物不会生病或离开，放心慢慢来。
          </p>
        </div>
      </section>

      <section className="card">
        <div className="section-head">
          <h2><Icon name="star" /> 星星商店</h2>
          <span className="metric"><Icon name="star" /> {stars} 颗可用星</span>
        </div>
        {message && <div className="notice" role="status">{message}</div>}
        <div className="shop-grid">
          {catalog.shop.map((item) => (
            <div key={item.id} className="shop-item">
              <div className="shop-icon"><Icon name={item.icon} size={26} /></div>
              <b>{item.name}</b>
              <span className="muted small">{item.description}</span>
              <button type="button" className="btn primary" disabled={stars < item.price} onClick={() => buy(item.id)}>
                <Icon name="star" size={16} /> {item.price} 星 · 投喂
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
