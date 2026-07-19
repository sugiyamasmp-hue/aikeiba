'use client';

interface Props {
  onAccept: () => void;
  onDismiss: () => void;
  busy: boolean;
}

export default function LongSessionBanner({ onAccept, onDismiss, busy }: Props) {
  return (
    <div className="banner">
      <div className="banner-text">
        このセッションは長くなってきました。
        <br />
        要約して新しい議題で研究会を始めますか？
      </div>
      <div className="banner-actions">
        <button type="button" className="ghost" onClick={onDismiss} disabled={busy}>
          続ける
        </button>
        <button type="button" className="secondary" onClick={onAccept} disabled={busy}>
          {busy ? '準備中…' : 'はい'}
        </button>
      </div>
    </div>
  );
}
