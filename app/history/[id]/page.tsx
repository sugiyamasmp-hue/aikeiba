'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import ResearchFeed from '@/components/ResearchFeed';
import ResearchSummaryCard from '@/components/ResearchSummaryCard';
import { getResearchSession } from '@/lib/firebase';
import type { ResearchSession } from '@/lib/types';

export default function HistoryDetailPage() {
  const params = useParams<{ id: string }>();
  const [session, setSession] = useState<ResearchSession | null | undefined>(undefined);

  useEffect(() => {
    getResearchSession(params.id).then(setSession);
  }, [params.id]);

  return (
    <div className="wrap">
      <header>
        <div className="eyebrow">Keiba Lab</div>
        <h1>研究会ログ</h1>
        <div className="sub">
          <Link href="/history">← 履歴一覧へ戻る</Link>
        </div>
      </header>

      {session === undefined && <div className="sub" style={{ textAlign: 'center' }}>読み込み中…</div>}
      {session === null && (
        <div className="sub" style={{ textAlign: 'center' }}>
          この研究会ログは見つかりませんでした
        </div>
      )}

      {session && (
        <>
          <div className="card">
            <div className="field" style={{ marginBottom: 0 }}>
              <label>議題</label>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{session.topic}</div>
            </div>
            {session.tags.length > 0 && (
              <div className="related-tags" style={{ marginTop: 12 }}>
                {session.tags.map((t) => (
                  <span className="tag-chip" key={t}>
                    {t}
                  </span>
                ))}
              </div>
            )}
            {session.attachedDocument && (
              <div className="sub" style={{ marginTop: 12 }}>
                添付資料：{session.attachedDocument.fileName}
              </div>
            )}
          </div>

          <div className="section-eyebrow">議事</div>
          <ResearchFeed turns={session.transcript} participants={session.participants} />
          <div className="sub" style={{ marginBottom: 20 }}>
            表示中のログは直近分のみです（要約前の全文は fullLog に保持されています）。
          </div>

          {session.runningSummary && (
            <div>
              <div className="section-eyebrow">これまでの要点（圧縮済み）</div>
              <div className="card">
                <div className="feed-body">{session.runningSummary}</div>
              </div>
            </div>
          )}

          {session.sessionSummary && <ResearchSummaryCard summary={session.sessionSummary} />}
        </>
      )}

      <footer className="app-footer">競馬研究所</footer>
    </div>
  );
}
