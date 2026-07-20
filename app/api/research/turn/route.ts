import { NextRequest, NextResponse } from 'next/server';
import { getModelGenerator } from '@/lib/models';
import { researchPersonaSystemPrompt } from '@/lib/prompts';
import { compressTranscript } from '@/lib/research';
import {
  RECENT_TURNS_KEPT_AFTER_SUMMARY,
  SUMMARY_TRIGGER_TURN_COUNT,
  type AttachedDocument,
  type DebateTurn,
  type Participant,
  type RelatedSummary,
} from '@/lib/types';

interface ResearchTurnRequestBody {
  topic: string;
  participant: Participant;
  opponentNames: string[];
  runningSummary: string;
  recentTranscript: DebateTurn[]; // 前回要約以降の生ログ（全文transcriptではない）
  relatedKnowledge?: RelatedSummary[];
  attachedDocument?: AttachedDocument;
  turnCountSinceSummary: number;
  totalTurnCount: number;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ResearchTurnRequestBody;
    const {
      topic,
      participant,
      opponentNames,
      runningSummary,
      recentTranscript,
      relatedKnowledge = [],
      attachedDocument,
      turnCountSinceSummary,
      totalTurnCount,
    } = body;

    if (!topic || !participant?.name || !participant?.model) {
      return NextResponse.json({ error: 'topic / participant は必須です' }, { status: 400 });
    }
    if (participant.model === 'human') {
      return NextResponse.json({ error: 'human参加者の発言はAPIを経由しません' }, { status: 400 });
    }

    // システムプロンプトには runningSummary（圧縮済みの要点）＋直近5発言分の生ログのみを渡す。
    // 全文transcriptは送らない（トークン節約設計の必須要件）。
    const lastFive = (recentTranscript ?? []).slice(-RECENT_TURNS_KEPT_AFTER_SUMMARY);

    const system = researchPersonaSystemPrompt(
      participant.name,
      participant.role,
      opponentNames,
      topic,
      runningSummary,
      relatedKnowledge,
      attachedDocument,
    );
    const userPrompt =
      lastFive.length === 0
        ? '研究会の口火を切ってください。'
        : `直近の会話ログ:\n${lastFive.map((t) => `${t.speaker}: ${t.text}`).join('\n')}\n\n直前の発言（特に人間参加者の発言があれば最優先で）に反応して発言してください。`;

    const generate = getModelGenerator(participant.model);
    const text = await generate(system, userPrompt);

    const replyTo = lastFive.length === 0 ? null : lastFive[lastFive.length - 1].speaker;
    const turn: DebateTurn = { speaker: participant.name, replyTo, text, round: totalTurnCount + 1 };

    let newTranscript: DebateTurn[] = [...recentTranscript, turn];
    let newRunningSummary = runningSummary;
    let newTurnCountSinceSummary = turnCountSinceSummary + 1;
    let summarized = false;

    // 20発言を超えたら自動で要約し、以後は要約＋直近5発言のみを前提にする。
    if (newTurnCountSinceSummary > SUMMARY_TRIGGER_TURN_COUNT) {
      const { runningSummaryText } = await compressTranscript(newTranscript, runningSummary);
      newRunningSummary = runningSummaryText;
      newTranscript = newTranscript.slice(-RECENT_TURNS_KEPT_AFTER_SUMMARY);
      newTurnCountSinceSummary = newTranscript.length;
      summarized = true;
    }

    return NextResponse.json({
      turn,
      turnCountSinceSummary: newTurnCountSinceSummary,
      totalTurnCount: totalTurnCount + 1,
      runningSummary: newRunningSummary,
      transcript: newTranscript,
      summarized,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : '不明なエラー';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
