'use client';

import type { SessionSummary } from '@/lib/types';

interface Props {
  summary: SessionSummary;
  title?: string;
}

export default function ResearchSummaryCard({ summary, title = '研究会のまとめ' }: Props) {
  return (
    <div>
      <div className="section-eyebrow">{title}</div>
      <div className="card summary-block">
        <h3>決定事項</h3>
        <ul>
          {summary.decisions.length ? summary.decisions.map((d, i) => <li key={i}>{d}</li>) : <li>（なし）</li>}
        </ul>
        <h3>保留事項</h3>
        <ul>
          {summary.pending.length ? summary.pending.map((d, i) => <li key={i}>{d}</li>) : <li>（なし）</li>}
        </ul>
        <h3>重要な気づき</h3>
        <ul>
          {summary.insights.length ? summary.insights.map((d, i) => <li key={i}>{d}</li>) : <li>（なし）</li>}
        </ul>
      </div>
    </div>
  );
}
