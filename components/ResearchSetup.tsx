'use client';

import { useEffect, useRef, useState } from 'react';
import { findRelatedClosedSessions } from '@/lib/firebase';
import {
  MAX_ATTACHED_FILE_BYTES,
  RESEARCH_PARTICIPANTS,
  type AttachedDocument,
  type RelatedSummary,
} from '@/lib/types';

const ACCEPTED_FILE_EXTENSIONS = '.txt,.md,.pdf,.docx';
const MAX_ATTACHED_FILE_MB = Math.floor(MAX_ATTACHED_FILE_BYTES / (1024 * 1024));

// サーバーが必ずJSONを返すとは限らない（Vercelの413応答などはHTMLになる）。
// content-typeを見ずに.json()すると、ブラウザによっては原因不明のエラーになるため
// ステータスコードから具体的な理由を組み立てる。
async function parseExtractResponse(res: Response): Promise<{ fileName: string; text: string; truncated: boolean }> {
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    if (res.status === 413) {
      throw new Error(`ファイルサイズが大きすぎます（${MAX_ATTACHED_FILE_MB}MBまで対応）`);
    }
    throw new Error(`サーバーエラーが発生しました（ステータス: ${res.status}）`);
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTPエラー ${res.status}`);
  return data;
}

interface Props {
  topic: string;
  onTopicChange: (topic: string) => void;
  onStart: (relatedKnowledge: RelatedSummary[], attachedDocument?: AttachedDocument) => void;
  isRunning: boolean;
  startLabel: string;
}

export default function ResearchSetup({ topic, onTopicChange, onStart, isRunning, startLabel }: Props) {
  const [related, setRelated] = useState<RelatedSummary[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [attachedDocument, setAttachedDocument] = useState<AttachedDocument | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // 同じファイルを選び直しても onChange が発火するようにする
    if (!file) return;

    setFileError(null);
    setAttachedDocument(null);

    // サーバー（Vercel）はリクエストボディが4.5MBを超えるとアプリのコードに到達する前に
    // 413を返してしまうため、送信前にここで弾いて明確なエラーを出す。
    if (file.size > MAX_ATTACHED_FILE_BYTES) {
      setFileError(`ファイルサイズが大きすぎます（${MAX_ATTACHED_FILE_MB}MBまで対応）`);
      return;
    }

    setIsExtracting(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/research/extract-file', { method: 'POST', body: form });
      const data = await parseExtractResponse(res);
      setAttachedDocument({ fileName: data.fileName, text: data.text, truncated: data.truncated });
    } catch (err) {
      setFileError(err instanceof Error ? err.message : '不明なエラー');
    } finally {
      setIsExtracting(false);
    }
  }

  function clearAttachedFile() {
    setAttachedDocument(null);
    setFileError(null);
  }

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
        <label>添付資料（任意）</label>
        <div className="sub" style={{ margin: '0 0 10px' }}>
          txt / md / pdf / docx に対応（画像スキャンPDFのOCRは非対応です）
        </div>

        {!attachedDocument && (
          <button
            type="button"
            className="secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={isExtracting}
          >
            {isExtracting ? '読み込み中…' : 'ファイルを選択'}
          </button>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_FILE_EXTENSIONS}
          onChange={handleFileSelect}
          style={{ display: 'none' }}
        />

        {attachedDocument && (
          <div className="file-chip">
            <span className="file-chip-name">{attachedDocument.fileName}</span>
            {attachedDocument.truncated && <span className="file-chip-note">（長いため冒頭のみ使用）</span>}
            <button type="button" className="file-chip-remove" onClick={clearAttachedFile} aria-label="添付を削除">
              ✕
            </button>
          </div>
        )}

        {fileError && <div className="error-box" style={{ marginTop: 12, marginBottom: 0 }}>{fileError}</div>}
      </div>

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

      <button
        className="primary"
        onClick={() => onStart(related, attachedDocument ?? undefined)}
        disabled={isRunning || isExtracting}
      >
        {startLabel}
      </button>
    </div>
  );
}
