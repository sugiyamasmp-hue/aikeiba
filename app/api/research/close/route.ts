import { NextRequest, NextResponse } from 'next/server';
import { closeSession, extractTags } from '@/lib/research';
import type { DebateTurn } from '@/lib/types';

interface CloseRequestBody {
  topic: string;
  transcript: DebateTurn[];
  runningSummary: string;
  tags?: string[];
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as CloseRequestBody;
    const { topic, transcript, runningSummary, tags } = body;

    if (!topic || !transcript?.length) {
      return NextResponse.json({ error: 'topic / transcript は必須です' }, { status: 400 });
    }

    // タグが未確定なら（研究会開始時に抽出済みでなければ）ここで再抽出して確定させる。
    const [sessionSummary, resolvedTags] = await Promise.all([
      closeSession(transcript, runningSummary ?? ''),
      tags?.length ? Promise.resolve(tags) : extractTags(topic),
    ]);

    return NextResponse.json({ sessionSummary, tags: resolvedTags });
  } catch (err) {
    const message = err instanceof Error ? err.message : '不明なエラー';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
