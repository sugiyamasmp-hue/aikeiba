'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { listResearchSessions } from '@/lib/firebase';
import type { ResearchSession } from '@/lib/types';

export default function ResearchHistoryList() {
  const router = useRouter();
  const [sessions, setSessions] = useState<ResearchSession[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);

  useEffect(() => {
    listResearchSessions()
      .then(setSessions)
      .catch((e) => setError(e instanceof Error ? e.message : '履歴の取得に失敗しました'));
  }, []);

  const allTags = useMemo(() => {
    if (!sessions) return [];
    const set = new Set<string>();
    sessions.forEach((s) => s.tags.forEach((t) => set.add(t)));
    return Array.from(set);
  }, [sessions]);

  const filtered = useMemo(() => {
    if (!sessions) return [];
    if (!activeTag) return sessions;
    return sessions.filter((s) => s.tags.includes(activeTag));
  }, [sessions, activeTag]);

  if (error) {
    return <div className="sub">{error}</div>;
  }

  if (!sessions) {
    return <div className="sub">読み込み中…</div>;
  }

  if (sessions.length === 0) {
    return <div className="sub">まだ研究会のログはありません</div>;
  }

  return (
    <div>
      {allTags.length > 0 && (
        <div className="related-tags" style={{ marginBottom: 14 }}>
          <span
            className={`tag-chip selectable ${activeTag === null ? 'active' : ''}`}
            onClick={() => setActiveTag(null)}
          >
            すべて
          </span>
          {allTags.map((t) => (
            <span
              className={`tag-chip selectable ${activeTag === t ? 'active' : ''}`}
              key={t}
              onClick={() => setActiveTag(t)}
            >
              {t}
            </span>
          ))}
        </div>
      )}
      <div id="historyList">
        {filtered.map((s) => {
          const date = new Date(s.updatedAt);
          return (
            <div className="history-item" key={s.id} onClick={() => router.push(`/history/${s.id}`)}>
              <span className={`history-status-dot ${s.status}`} title={s.status === 'active' ? '進行中' : '終了'} />
              <span className="history-topic">{s.topic}</span>
              <span className="meta">
                {s.status === 'active' ? '進行中' : '終了'} ・ {date.getMonth() + 1}/{date.getDate()}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
