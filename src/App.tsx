import { sourceFor } from './lib/playback';
import { Panel } from './components/Panel';
import { useEffect, useRef, useState } from 'react';
import { AppProvider, useApp } from './state/AppContext';
import { availableStars, completeWatch, courseOf, isUnlocked, nextEpisode, settleQuiz, streakInfo } from './lib/engine';
import type { QuizResult, VideoItem } from './types';
import { Icon } from './components/Icons';
import { KidHome } from './components/KidHome';
import { VideoLibrary } from './components/VideoLibrary';
import { VideoPlayer } from './components/VideoPlayer';
import { QuizView } from './components/QuizView';
import { companion } from './lib/companion';
import { lumiPreview, type PalDock } from './lib/pals';
import { Companion } from './components/Companion';
import { PetView } from './components/PetView';
import { GrowthView } from './components/GrowthView';
import { ParentCenter } from './components/ParentCenter';

import { Timetable } from './components/Timetable';

type Tab = 'week' | 'home' | 'library' | 'pet' | 'parent';
type Focus = { kind: 'video' | 'quiz'; videoId: string } | null;

const avatars = { fox: '🦊', bear: '🐻', owl: '🦉', cat: '🐱', rabbit: '🐰' };

const tabs: Array<{ id: Tab; label: string; icon: string }> = [
  { id: 'home', label: '今日', icon: 'home' },
  { id: 'week', label: '课表', icon: 'calendar' },
  { id: 'library', label: '视频库', icon: 'library' },
];

function Shell() {
  const { media, profile, catalog, playback, date, updateProfile, state, setActiveProfile } = useApp();
  const dock = useRef<PalDock | null>(null);
  const [tab, setTab] = useState<Tab>('home');
  const [focus, setFocus] = useState<Focus>(null);
  const [toast, setToast] = useState('');
  const [profileMenu, setProfileMenu] = useState(false);

  const [growth, setGrowth] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!profileMenu) return;
    function outside(e: PointerEvent) {
      if (!menu.current?.contains(e.target as Node)) setProfileMenu(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') setProfileMenu(false);
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [profileMenu]);

  const focusVideo = focus ? catalog.videos.find((v) => v.id === focus.videoId) : undefined;
  const order = focusVideo && courseOf(catalog, focusVideo)?.videoIds;
  const previousId = order && focusVideo ? order[order.indexOf(focusVideo.id) - 1] : undefined;
  const previous = catalog.videos.find(v => v.id === previousId);
  const day = profile.days[date];
  const stars = availableStars(profile);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function openVideo(video: VideoItem) {
    if (!isUnlocked(profile, catalog, video)) return;
    if (!sourceFor(video, playback, media) && playback.missing === 'quiz' && video.quiz.length) {
      openQuiz(video);
      return;
    }
    setFocus({ kind: 'video', videoId: video.id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openQuiz(video: VideoItem) {
    setFocus({ kind: 'quiz', videoId: video.id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleWatch(video: VideoItem) {
    const outcome = completeWatch(profile, video, date);
    updateProfile(() => outcome.profile);
    setToast(outcome.alreadyDone ? '今天已经记录过啦' : '已记录观看进度');
  }

  function handleQuizFinish(video: VideoItem, answers: number[]): QuizResult {
    const outcome = settleQuiz(profile, video, answers, date);
    if (outcome) {
      updateProfile(() => outcome.profile);
      // Only acknowledge a real change. Retrying a completed quiz at the
      // same score must never look like a second wallet credit.
      const extended = !profile.studyDays.includes(date) &&
        streakInfo(outcome.profile.studyDays, date).current > 1;
      if (extended) dock.current?.feedback('streak');
      else dock.current?.feedback(outcome.result.awardedStars > 0 ? 'stars' : 'complete');
      return outcome.result;
    }
    return { score: 0, correct: 0, total: 0, awardedStars: 0 };
  }

  function navigate(next: Tab) {
    setFocus(null);
    setTab(next);
    setProfileMenu(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className={`app ${focus ? 'in-focus' : ''}`}>
      <header className="topbar wrap">
        <button type="button" className="brand" onClick={() => navigate('home')} aria-label="回到今日">
          <img src={import.meta.env.BASE_URL + 'star.svg'} alt="" width="42" height="42" />
          <span>星星学堂</span>
        </button>
      {!focus && (
        <nav className="tabbar" aria-label="主导航">
          {tabs.map((t) => (
            <button key={t.id} type="button" className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => navigate(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
              <Icon name={t.icon} size={21} />
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
      )}

        <div className="topbar-right">
          <span className="star-badge" aria-label={`可用星星 ${stars}`}><Icon name="star" /> {stars}</span>
          <div className="profile-switch" ref={menu}>
            <button type="button" className="profile-chip" onClick={() => setProfileMenu((v) => !v)} aria-expanded={profileMenu}>
              <span className="avatar-dot small">{avatars[profile.avatar]}</span>{profile.name}
            </button>
            {profileMenu && (
              <div className="profile-menu" role="menu">
                {state.profiles.map((p) => (
                  <button key={p.id} type="button" role="menuitem" className={p.id === profile.id ? 'active' : ''} onClick={() => {
                    if (p.id !== profile.id) {
                      setToast('');
                      navigate('home');
                      setActiveProfile(p.id);
                    } else {
                      setProfileMenu(false);
                    }
                  }}>
                    <span className="avatar-dot small">{avatars[p.avatar]}</span> {p.name}
                  </button>
                ))}
                <hr />
                <button role="menuitem" onClick={() => navigate('pet')}><Icon name="paw" /> 我的伙伴</button>
                {!focus && tab !== 'parent' && <button role="menuitem" onClick={() => {
                  setProfileMenu(false);
                  setGrowth(true);
                }}><Icon name="growth" /> 我的成长</button>}
                {tab !== 'parent' && <button role="menuitem" onClick={() => navigate('parent')}><Icon name="lock" /> 家长中心</button>}
              </div>
            )}
          </div>

        </div>
      </header>

      <main className="main wrap">
        {focusVideo && focus?.kind === 'video' ? (
          <VideoPlayer
            key={focusVideo.id + date}
            video={focusVideo}
            watched={Boolean(day?.watchedVideoIds.includes(focusVideo.id))}
            hasQuiz={focusVideo.quiz.length > 0}
            quizDone={Boolean(day?.quizVideoIds.includes(focusVideo.id))}
            previousEpisode={previous}
            onPrevious={() => previous && openVideo(previous)}
            nextEpisode={nextEpisode(catalog, focusVideo)}
            onBack={() => setFocus(null)}
            onWatched={() => handleWatch(focusVideo)}
            onQuiz={() => openQuiz(focusVideo)}
            onNext={() => {
              const next = nextEpisode(catalog, focusVideo);
              if (next) openVideo(next);
            }}
          />
        ) : focusVideo && focus?.kind === 'quiz' ? (
          <QuizView
            video={focusVideo}
            onBack={() => navigate('home')}
            onGoPet={() => navigate('pet')}
            onCorrect={() => dock.current?.feedback('correct')}
            onFinish={(answers) => handleQuizFinish(focusVideo, answers)}
          />
        ) : tab === 'home' ? (
          <KidHome onOpenWeek={() => navigate('week')} onOpenVideo={openVideo} onOpenQuiz={openQuiz} onGoPet={() => navigate('pet')} onGoGrowth={() => setGrowth(true)} />
        ) : tab === 'week' ? (
          <Timetable key={profile.id + date} />
        ) : tab === 'library' ? (
          <VideoLibrary onOpenVideo={openVideo} onOpenQuiz={openQuiz} />
        ) : tab === 'pet' ? (
          <PetView />
        ) : (
          <ParentCenter />
        )}
      </main>

      {growth && <Panel title="我的成长" wide close={() => setGrowth(false)}><GrowthView /></Panel>}
      {!growth && (!focus || (focus.kind === 'quiz' && lumiPreview(companion(profile)))) && !profileMenu && !profile.hidePal && !profile.blockPalDock && (tab === 'library' || tab === 'week' || tab === 'home') &&
        <Companion controller={dock} view={focus ? 'quiz' : tab} onHome={() => navigate('pet')} />}
      {toast && <div className="toast" role="status"><Icon name="star" /> {toast}</div>}
    </div>
  );
}

export default function App() {
  return <AppProvider><Shell /></AppProvider>;
}
