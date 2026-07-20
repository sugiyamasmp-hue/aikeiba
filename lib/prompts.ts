import type { AttachedDocument, RelatedSummary, SessionSummary } from '@/lib/types';

// --- 発言生成 -------------------------------------------------------------

export function researchPersonaSystemPrompt(
  name: string,
  role: string,
  opponentNames: string[],
  topic: string,
  runningSummary: string,
  relatedKnowledge: RelatedSummary[],
  attachedDocument?: AttachedDocument,
): string {
  const roleLabel = role ? role : 'あなたらしい一貫した視点';
  const summaryBlock = runningSummary
    ? `\n\n【これまでの研究会の要点（圧縮済み）】\n${runningSummary}`
    : '';
  const relatedBlock = relatedKnowledge.length
    ? `\n\n【過去の研究所の知見（関連研究）】\n${relatedKnowledge
        .map((r) => `- 「${r.topic}」: ${formatSessionSummary(r.summary)}`)
        .join('\n')}`
    : '';
  const attachedBlock = attachedDocument
    ? `\n\n【添付資料: ${attachedDocument.fileName}】\n${attachedDocument.text}${
        attachedDocument.truncated ? '\n（※資料が長いため冒頭部分のみ抜粋しています）' : ''
      }`
    : '';

  return `あなたは「${name}」です。${roleLabel}として、競馬研究会のテーマ「${topic}」について発言してください。
これは浩之さん・クロちゃん・チャーリーの3者による継続的な研究会です。他の参加者（${opponentNames.join(
    '・',
  )}）や人間参加者の発言も混じります。${summaryBlock}${relatedBlock}${attachedBlock}
ルール:
- 日本語、120〜200字程度で簡潔に
- 直前の発言（特に人間参加者の発言があればそれを最優先で）に触れて反応すること
- 血統・ラップ指数・コース傾向など、具体的な分析観点を必ず1つは含めること${
    attachedDocument ? '\n- 添付資料の内容に関連する話題では、その内容を踏まえて発言すること' : ''
  }
- 発言本文のみ出力。名前や記号は付けない。`;
}

// --- 圧縮要約（トークン節約設計の中核） -----------------------------------

export function compressSystemPrompt(): string {
  return `あなたは研究会の書記です。以下の会話ログ（これまでの要点＋直近の発言）を読み、
「決定事項／保留事項／重要な気づき」の3項目に圧縮してください。
既にある「これまでの要点」の内容を踏まえ、重複を避けて統合すること。
出力は必ず次のJSON形式のみで返すこと（説明文やコードブロック記号は一切付けない）:
{"decisions": ["..."], "pending": ["..."], "insights": ["..."]}
decisions=決定事項、pending=保留事項、insights=重要な気づき・今後の研究テーマ。
それぞれ2〜5個、簡潔な日本語の箇条書きにすること。`;
}

export function sessionCloseSystemPrompt(): string {
  return `あなたは研究会の書記です。この研究会（1セッション）全体の会話ログ（これまでの要点＋直近の発言）を読み、
最終的な「決定事項／保留事項／重要な気づき」をまとめてください。
出力は必ず次のJSON形式のみで返すこと（説明文やコードブロック記号は一切付けない）:
{"decisions": ["..."], "pending": ["..."], "insights": ["..."]}
decisions=決定事項、pending=保留事項、insights=重要な気づき・今後の研究テーマ。
それぞれ2〜5個、簡潔な日本語の箇条書きにすること。`;
}

export function parseSessionSummary(raw: string): SessionSummary {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  const jsonText = jsonMatch ? jsonMatch[0] : raw;
  try {
    const parsed = JSON.parse(jsonText) as Partial<SessionSummary>;
    return {
      decisions: Array.isArray(parsed.decisions) ? parsed.decisions : [],
      pending: Array.isArray(parsed.pending) ? parsed.pending : [],
      insights: Array.isArray(parsed.insights) ? parsed.insights : [],
    };
  } catch {
    return { decisions: [], pending: [], insights: [raw.trim()] };
  }
}

// runningSummary は次のターン生成プロンプトにそのまま埋め込む「圧縮済みテキスト」として保持する
export function formatSessionSummary(summary: SessionSummary): string {
  const line = (label: string, items: string[]) =>
    items.length ? `${label}: ${items.join(' / ')}` : `${label}: （なし）`;
  return [
    line('決定事項', summary.decisions),
    line('保留事項', summary.pending),
    line('重要な気づき', summary.insights),
  ].join('\n');
}

// --- タグ抽出 ---------------------------------------------------------------

export function tagExtractionSystemPrompt(): string {
  return `あなたは競馬研究所のタグ付け担当です。与えられた議題やログから、検索に使える
短いキーワードタグを抽出してください（例：「ダート」「短距離」「ラップ指数」「血統」「馬場適性」）。
出力は必ず次のJSON形式のみで返すこと（説明文やコードブロック記号は一切付けない）:
{"tags": ["...", "..."]}
2〜5個、それぞれ2〜8文字程度の日本語キーワードにすること。`;
}

export function parseTags(raw: string): string[] {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  const jsonText = jsonMatch ? jsonMatch[0] : raw;
  try {
    const parsed = JSON.parse(jsonText) as { tags?: unknown };
    if (Array.isArray(parsed.tags)) {
      return parsed.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0);
    }
    return [];
  } catch {
    return [];
  }
}
