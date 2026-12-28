import { useEffect, useState } from 'react';
import type { QuizResult, VideoItem } from '../types';
import { Icon } from './Icons';

interface QuizViewProps {
  video: VideoItem;
  onCorrect?: () => void;
  onFinish: (answers: number[]) => QuizResult;
  onBack: () => void;
  onGoPet: () => void;
}

function readAloud(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'zh-CN';
  u.rate = 0.9;
  window.speechSynthesis.speak(u);
}

export function QuizView({ video, onCorrect, onFinish, onBack, onGoPet }: QuizViewProps) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [result, setResult] = useState<QuizResult | null>(null);
  const q = video.quiz[index];
  useEffect(() => () => window.speechSynthesis?.cancel(), [index, result]);

  if (result) {
    return (
      <section className="focus-view" aria-label="小测结果">
        <div className="focus-bar">
          <button type="button" className="btn ghost" onClick={onBack}><Icon name="back" /> 返回</button>
          <span className="focus-title">小测结果</span>
        </div>
        <div className="result-card">
          <div className="result-stars" aria-label={`获得 ${result.awardedStars} 颗星`}>
            {Array.from({length: Math.max(3, result.awardedStars)}, (_, i) => i).map((i) => (
              <Icon key={i} name="star" size={42} className={i < result.awardedStars ? 'star-on' : 'star-off'} />
            ))}
          </div>
          <h2>答对 {result.correct} / {result.total} 题</h2>
          <p className="muted">
            {result.awardedStars > 0
              ? `真棒！又得到 ${result.awardedStars} 颗星星。`
              : result.correct === result.total ? '全部答对啦！今天没有新增奖励。' : '答错的题明天会再来找你。'}
          </p>
          <div className="row gap">
            <button type="button" className="btn primary big" onClick={onGoPet}><Icon name="paw" /> 去看伙伴</button>
            <button type="button" className="btn outline big" onClick={onBack}>回到今日</button>
          </div>
        </div>
      </section>
    );
  }

  if (!q) {
    return (
      <section className="focus-view">
        <p>这个视频还没有小测题。</p>
        <button type="button" className="btn primary" onClick={onBack}>返回</button>
      </section>
    );
  }

  const correct = chosen === q.answerIndex;
  const isLast = index === video.quiz.length - 1;

  function next() {
    if (chosen === null) return;
    const nextAnswers = [...answers, chosen];
    if (isLast) {
      const r = onFinish(nextAnswers);
      setResult(r);
    } else {
      setAnswers(nextAnswers);
      setChosen(null);
      setIndex((i) => i + 1);
    }
  }

  return (
    <section className="focus-view" aria-label="知识点小测">
      <div className="focus-bar">
        <button type="button" className="btn ghost" onClick={onBack}><Icon name="back" /> 返回</button>
        <span className="focus-title">{video.title}</span>
        <span className="pill">第 {index + 1} / {video.quiz.length} 题</span>
      </div>
      <div className="quiz-card">
        <div className="quiz-progress"><span style={{ width: `${((index + (chosen === null ? 0 : 1)) / video.quiz.length) * 100}%` }} /></div>
        <div className="quiz-head">
          <span className="pill soft">{q.type === 'boolean' ? '判断' : '选择'}</span>
          <button type="button" className="btn tiny ghost" onClick={() => readAloud([q.prompt, ...q.options].join('。'))} aria-label="朗读题目">
            <Icon name="book" size={17} /> 读题
          </button>
        </div>
        <h2 className="quiz-prompt">{q.prompt}</h2>
        <div className="quiz-options">
          {q.options.map((opt, i) => {
            const isAnswer = i === q.answerIndex;
            const isPicked = i === chosen;
            let cls = 'quiz-option';
            if (chosen !== null && isAnswer) cls += ' is-correct';
            else if (isPicked && !correct) cls += ' is-wrong';
            return (
              <button
                key={i}
                type="button"
                className={cls}
                disabled={chosen !== null}
                onClick={() => {
                  setChosen(i);
                  if (isAnswer) onCorrect?.();
                }}
              >
                <span className="opt-letter">{String.fromCharCode(65 + i)}</span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>
        {chosen !== null && (
          <div className={`quiz-feedback ${correct ? 'good' : 'retry'}`} role="status">
            <strong>{correct ? '答对啦！' : '差一点点～'}</strong>
            {q.explanation && <span> {q.explanation}</span>}
            <div className="row gap end">
              <button type="button" className="btn primary" onClick={next}>
                {isLast ? '看结果' : '下一题'} →
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
