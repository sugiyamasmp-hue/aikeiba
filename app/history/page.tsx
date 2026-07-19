import Link from 'next/link';
import ResearchHistoryList from '@/components/ResearchHistoryList';

export default function HistoryPage() {
  return (
    <div className="wrap">
      <header>
        <div className="eyebrow">Keiba Lab</div>
        <h1>研究会ログ</h1>
        <div className="sub">
          過去の研究会を再表示できます。
          <br />
          <Link href="/">← 新しい研究会をはじめる</Link>
        </div>
      </header>

      <div>
        <div className="section-eyebrow">履歴一覧</div>
        <ResearchHistoryList />
      </div>

      <footer className="app-footer">競馬研究所</footer>
    </div>
  );
}
