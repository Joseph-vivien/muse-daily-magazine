import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Headphones, Pause, Play, Square, Volume2 } from 'lucide-react';
import type { Article } from '@shared/types';

interface AudioBriefPlayerProps {
  article: Article;
  autoStart?: boolean;
  onClose?: () => void;
}

interface AudioSegment {
  label: string;
  text: string;
}

function buildBroadcastScript(article: Article): AudioSegment[] {
  const sec = article.sections;
  const segments: AudioSegment[] = [
    {
      label: '01 开篇导读',
      text: `晨刊深度播报，${article.topic}专题：${article.title}。${article.whatsappHook || article.summary}`
    },
    {
      label: '02 到底发生了什么',
      text: `先看核心事实。${sec.whatHappened.lead} 关键要点包括：${sec.whatHappened.keyFacts.join('；')}。`
    },
    {
      label: '03 核心争议与多方观点',
      text: `再看各方交锋。${sec.perspectives.controversySummary} ${sec.perspectives.viewpoints
        .slice(0, 2)
        .map((vp) => `${vp.stance}认为：${vp.argument}`)
        .join(' ')}`
    },
    {
      label: '04 与你何干及未来展望',
      text: `最后，这件事对普通人的影响是：${sec.impacts.individuals} 展望未来，${
        sec.futureOutlook.scenarios[0]
          ? `${sec.futureOutlook.scenarios[0].scenario}，${sec.futureOutlook.scenarios[0].description}`
          : ''
      } 本篇重点播报完毕。`
    }
  ];
  return segments;
}

/**
 * 零成本通勤语音听杂志组件（基于浏览器原生 Web Speech API 中文语音合成）
 * 无需服务器与外部音频 API，打开即听，自动按章节分段播报并支持倍速切换。
 */
export const AudioBriefPlayer: React.FC<AudioBriefPlayerProps> = ({
  article,
  autoStart = false,
  onClose
}) => {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const segments = useMemo(() => buildBroadcastScript(article), [article]);

  const [status, setStatus] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [segmentIndex, setSegmentIndex] = useState(0);
  const [rate, setRate] = useState<number>(1.08);
  const cancelledRef = useRef(false);

  const pickChineseVoice = (): SpeechSynthesisVoice | null => {
    if (!supported) return null;
    const voices = window.speechSynthesis.getVoices();
    const zh = voices.filter((v) => v.lang.toLowerCase().startsWith('zh'));
    return (
      zh.find((v) => /natural|online|xiaoxiao|yunxi|tingting|sinji/i.test(v.name)) ||
      zh[0] ||
      null
    );
  };

  const speakFrom = (index: number, currentRate: number) => {
    if (!supported || index >= segments.length) {
      setStatus('idle');
      setSegmentIndex(0);
      return;
    }

    cancelledRef.current = false;
    window.speechSynthesis.cancel();
    setSegmentIndex(index);
    setStatus('playing');

    const utter = new SpeechSynthesisUtterance(segments[index].text);
    utter.lang = 'zh-CN';
    utter.rate = currentRate;
    const voice = pickChineseVoice();
    if (voice) utter.voice = voice;

    utter.onend = () => {
      if (cancelledRef.current) return;
      if (index + 1 < segments.length) {
        speakFrom(index + 1, currentRate);
      } else {
        setStatus('idle');
        setSegmentIndex(0);
      }
    };

    utter.onerror = () => {
      if (!cancelledRef.current) {
        setStatus('idle');
      }
    };

    window.speechSynthesis.speak(utter);
  };

  useEffect(() => {
    if (autoStart && supported) {
      speakFrom(0, rate);
    }
    return () => {
      if (supported) {
        cancelledRef.current = true;
        window.speechSynthesis.cancel();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [article.id]);

  const handlePlayPause = () => {
    if (!supported) return;
    if (status === 'playing') {
      window.speechSynthesis.pause();
      setStatus('paused');
    } else if (status === 'paused') {
      window.speechSynthesis.resume();
      setStatus('playing');
    } else {
      speakFrom(segmentIndex, rate);
    }
  };

  const handleStop = () => {
    if (!supported) return;
    cancelledRef.current = true;
    window.speechSynthesis.cancel();
    setStatus('idle');
    setSegmentIndex(0);
  };

  const handleRateChange = (nextRate: number) => {
    setRate(nextRate);
    if (status === 'playing') {
      speakFrom(segmentIndex, nextRate);
    }
  };

  if (!supported) {
    return (
      <div className="boundary-callout" style={{ marginTop: 0, marginBottom: '1.2rem' }}>
        当前浏览器暂不支持原生语音播报（Web Speech API），建议在 Chrome / Safari / Edge 中体验「语音听杂志」。
      </div>
    );
  }

  return (
    <div
      style={{
        maxWidth: '1020px',
        margin: '0 auto 1.4rem',
        padding: '0.9rem 1.15rem',
        background: 'var(--bg-surface)',
        border: '1px solid var(--accent-secondary)',
        borderLeft: '4px solid var(--accent-primary)',
        borderRadius: 'var(--radius-sm)',
        fontFamily: 'var(--font-ui)'
      }}
      role="region"
      aria-label="语音听杂志播报器"
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.8rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={handlePlayPause}>
            {status === 'playing' ? <Pause size={14} /> : <Play size={14} />}
            {status === 'playing' ? '暂停播报' : status === 'paused' ? '继续收听' : '播放 2 分钟重点语音'}
          </button>

          {status !== 'idle' && (
            <button type="button" className="btn btn-subtle btn-sm" onClick={handleStop}>
              <Square size={12} />
              停止
            </button>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
            {status === 'playing' ? <Volume2 size={14} style={{ color: 'var(--accent-primary)' }} /> : <Headphones size={14} />}
            <span>
              {status === 'idle'
                ? '通勤 / 洗漱免盯屏模式 · 自动播报核心事实、正反争议与未来展望'
                : `正在播报：${segments[segmentIndex]?.label}（${segmentIndex + 1}/${segments.length} 段）`}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
          {[
            { val: 0.92, label: '0.9x' },
            { val: 1.08, label: '1.1x' },
            { val: 1.32, label: '1.3x' }
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              className={`fb-pill ${rate === opt.val ? 'active-bookmark' : ''}`}
              onClick={() => handleRateChange(opt.val)}
            >
              {opt.label}
            </button>
          ))}
          {onClose && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                handleStop();
                onClose();
              }}
            >
              收起
            </button>
          )}
        </div>
      </div>

      {/* 章节快跳条 */}
      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.65rem' }}>
        {segments.map((seg, idx) => (
          <button
            key={seg.label}
            type="button"
            className={`fb-pill ${status !== 'idle' && segmentIndex === idx ? 'active-like' : ''}`}
            onClick={() => speakFrom(idx, rate)}
            style={{ fontSize: '0.72rem' }}
          >
            {seg.label}
          </button>
        ))}
      </div>
    </div>
  );
};
