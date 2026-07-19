import { getModelGenerator } from '@/lib/models';
import {
  compressSystemPrompt,
  formatSessionSummary,
  parseSessionSummary,
  parseTags,
  sessionCloseSystemPrompt,
  tagExtractionSystemPrompt,
} from '@/lib/prompts';
import type { DebateTurn, SessionSummary } from '@/lib/types';

// 要約・タグ抽出は精度が必要なため常に claude-sonnet-5 を使う（安価なモデルへの格下げはしない）。
const SUMMARY_MODEL = 'claude' as const;

function transcriptToLog(transcript: DebateTurn[]): string {
  return transcript.map((t) => `${t.speaker}: ${t.text}`).join('\n');
}

// 会話ログを「決定事項／保留事項／重要な気づき」に圧縮する。
// これがトークン節約設計の中核：以後のターン生成にはこの圧縮結果のみを渡し、全文は渡さない。
export async function compressTranscript(
  transcript: DebateTurn[],
  previousRunningSummary: string,
): Promise<{ summary: SessionSummary; runningSummaryText: string }> {
  const generate = getModelGenerator(SUMMARY_MODEL);
  const userPrompt = previousRunningSummary
    ? `【これまでの要点】\n${previousRunningSummary}\n\n【直近の会話ログ】\n${transcriptToLog(transcript)}`
    : `【会話ログ】\n${transcriptToLog(transcript)}`;
  const raw = await generate(compressSystemPrompt(), userPrompt);
  const summary = parseSessionSummary(raw);
  return { summary, runningSummaryText: formatSessionSummary(summary) };
}

export async function closeSession(transcript: DebateTurn[], runningSummary: string): Promise<SessionSummary> {
  const generate = getModelGenerator(SUMMARY_MODEL);
  const userPrompt = runningSummary
    ? `【これまでの要点】\n${runningSummary}\n\n【直近の会話ログ】\n${transcriptToLog(transcript)}`
    : `【会話ログ】\n${transcriptToLog(transcript)}`;
  const raw = await generate(sessionCloseSystemPrompt(), userPrompt);
  return parseSessionSummary(raw);
}

export async function extractTags(text: string): Promise<string[]> {
  const generate = getModelGenerator(SUMMARY_MODEL);
  const raw = await generate(tagExtractionSystemPrompt(), text);
  return parseTags(raw);
}
