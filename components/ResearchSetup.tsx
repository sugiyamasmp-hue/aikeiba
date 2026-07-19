'use client';

import { useEffect, useRef, useState } from 'react';
import { findRelatedClosedSessions } from '@/lib/firebase';
import { RESEARCH_PARTICIPANTS, type RelatedSummary } from '@/lib/types';

interface Props {
  topic: string;
  onTopicChange: (topic: string) => void;
  onStart: (relatedKnowledge: RelatedSummary[]) => void;
  isRunning: boolean;
  startLabel: string;
}

export default function ResearchSetup({ topic, onTopicChange, onStart, isRunning, startLabel }: Props) {
  const [related, setRelated] = useState<RelatedSummary[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = topic.trim();
    if (trimmed.length < 4) {
      setRelated([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setIsSearching(true);
      try {
        // 議題からタグを抽出（サーバー側でclaude-sonnet-5を使用）
        const res = await fetch(`/api/research/related?topic=${encodeURIComponent(trimmed)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        // 抽出したタグでFirestoreを検索し、過去のクローズ済みセッションの「要約のみ」を取得する
        const found = await findRelatedClosedSessions(data.tags ?? []);
        setRelated(found);
      } catch {
        setRelated([]);
      } finally {
        setIsSearching(false);
      }
    }, 700);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [topic]);

  return (
    <div className="card">
      <div className="field">
        <label>議題</label>
        <textarea
          value={topic}
          onChange={(e) => onTopicChange(e.target.value)}
          placeholder="例）ダート短距離戦におけるラップ指数の傾向について"
        />
      </div>

      {isSearching && <div className="sub" style={{ margin: '0 0 16px' }}>関連する過去の研究を検索中…</div>}

      {related.length > 0 && (
        <div className="field">
          <label>これまでの研究所の知見</label>
          <div className="related-list">
            {related.map((r) => (
              <div className="related-item" key={r.sessionId}>
                <div className="related-topic">前回の関連研究：{r.topic}</div>
                <div className="related-tags">
                  {r.tags.map((t) => (
                    <span className="tag-chip" key={t}>
                      {t}
                    </span>
                  ))}
                </div>
                {r.summary.insights.slice(0, 2).map((ins, i) => (
                  <div className="related-insight" key={i}>
                    ・{ins}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="field">
        <label>参加メンバー</label>
        <div className="members">
          {RESEARCH_PARTICIPANTS.map((p) => (
            <div className="badge" key={p.name}>
              <span className={`avatar ${p.model === 'human' ? 'you' : ''}`}>{p.name.slice(0, 1)}</span>
              {p.name}
              {p.model === 'human' ? '（あなた）' : ''}
            </div>
          ))}
        </div>
      </div>

      <button className="primary" onClick={() => onStart(related)} disabled={isRunning}>
        {startLabel}
      </button>
    </div>
  );
}
