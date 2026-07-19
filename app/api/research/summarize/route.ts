import { NextRequest, NextResponse } from 'next/server';
import { compressTranscript } from '@/lib/research';
import { RECENT_TURNS_KEPT_AFTER_SUMMARY, type DebateTurn } from '@/lib/types';

interface SummarizeRequestBody {
  transcript: DebateTurn[];
  runningSummary: string;
}

// 内部利用・自動トリガー用。turn API内部でも同じロジック（lib/research.ts）を直接呼んでいるが、
// 人間参加者の発言でも20発言超過時にクライアントから直接この経路を叩けるよう独立ルートとしても公開する。
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as SummarizeRequestBody;
    const { transcript, runningSummary } = body;

    if (!transcript?.length) {
      return NextResponse.json({ error: 'transcript は必須です' }, { status: 400 });
    }

    const { summary, runningSummaryText } = await compressTranscript(transcript, runningSummary ?? '');
    const newTranscript = transcript.slice(-RECENT_TURNS_KEPT_AFTER_SUMMARY);

    return NextResponse.json({
      summary,
      runningSummary: runningSummaryText,
      transcript: newTranscript,
      turnCountSinceSummary: newTranscript.length,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : '不明なエラー';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
