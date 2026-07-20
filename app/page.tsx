'use client';

import { useState } from 'react';
import ResearchSetup from '@/components/ResearchSetup';
import ResearchFeed from '@/components/ResearchFeed';
import ResearchControls from '@/components/ResearchControls';
import LongSessionBanner from '@/components/LongSessionBanner';
import ResearchSummaryCard from '@/components/ResearchSummaryCard';
import ResearchHistoryList from '@/components/ResearchHistoryList';
import Toast from '@/components/Toast';
import { appendFullLogTurn, saveResearchSession } from '@/lib/firebase';
import {
  LONG_SESSION_BANNER_TURN_COUNT,
  RESEARCH_PARTICIPANTS,
  SUMMARY_TRIGGER_TURN_COUNT,
  type AttachedDocument,
  type DebateTurn,
  type Participant,
  type RelatedSummary,
  type ResearchSession,
  type SessionSummary,
} from '@/lib/types';

function newSessionId(): string {
  return `research_${Date.now()}`;
}

export default function Home() {
  const [topic, setTopic] = useState('');
  const [carryOverSummary, setCarryOverSummary] = useState('');
  const [carryOverLinked, setCarryOverLinked] = useState<string[]>([]);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<DebateTurn[]>([]);
  const [runningSummary, setRunningSummary] = useState('');
  const [turnCountSinceSummary, setTurnCountSinceSummary] = useState(0);
  const [totalTurnCount, setTotalTurnCount] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [linkedPastSummaries, setLinkedPastSummaries] = useState<string[]>([]);
  // 研究会開始時に取得した過去の知見。以後のターン生成にも同じ内容を渡す（数百字程度に収まるため毎回渡しても問題ない）。
  const [relatedKnowledge, setRelatedKnowledge] = useState<RelatedSummary[]>([]);
  // 研究会開始時に添付した資料（txt/md/pdf/docxから抽出したテキスト）。以後のターン生成にも同じ内容を渡す。
  const [attachedDocument, setAttachedDocument] = useState<AttachedDocument | undefined>(undefined);

  const [showSession, setShowSession] = useState(false);
  const [thinkingSpeaker, setThinkingSpeaker] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [bannerVisible, setBannerVisible] = useState(false);
  const [sessionSummary, setSessionSummary] = useState<SessionSummary | null>(null);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [historyKey, setHistoryKey] = useState(0);

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  }

  function currentSession(overrides: Partial<ResearchSession> = {}): ResearchSession {
    return {
      id: sessionId ?? newSessionId(),
      topic,
      tags,
      participants: RESEARCH_PARTICIPANTS,
      transcript,
      turnCountSinceSummary,
      totalTurnCount,
      runningSummary,
      linkedPastSummaries,
      // FirestoreはフィールドにundefinedをセットできないためattachedDocumentが無い場合はキー自体を含めない
      ...(attachedDocument ? { attachedDocument } : {}),
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...overrides,
    };
  }

  async function startSession(relatedKnowledge: RelatedSummary[], attachedDoc?: AttachedDocument) {
    if (!topic.trim()) {
      showToast('議題を入力してください');
      return;
    }
    const id = newSessionId();
    const linked = Array.from(new Set([...carryOverLinked, ...relatedKnowledge.map((r) => r.sessionId)]));

    setSessionId(id);
    setTranscript([]);
    setRunningSummary(carryOverSummary);
    setTurnCountSinceSummary(0);
    setTotalTurnCount(0);
    setTags([]);
    setLinkedPastSummaries(linked);
    setSessionSummary(null);
    setError(null);
    setBannerVisible(false);
    setShowSession(true);
    setRelatedKnowledge(relatedKnowledge);
    setAttachedDocument(attachedDoc);

    const session: ResearchSession = {
      id,
      topic,
      tags: [],
      participants: RESEARCH_PARTICIPANTS,
      transcript: [],
      turnCountSinceSummary: 0,
      totalTurnCount: 0,
      runningSummary: carryOverSummary,
      linkedPastSummaries: linked,
      // FirestoreはフィールドにundefinedをセットできないためattachedDocが無い場合はキー自体を含めない
      ...(attachedDoc ? { attachedDocument: attachedDoc } : {}),
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    try {
      await saveResearchSession(session);
      setHistoryKey((k) => k + 1);
    } catch (e) {
      console.error('session save failed', e);
      showToast('Firestoreへの保存に失敗しました');
    }
  }

  async function continueTurn(participant: Participant) {
    if (isBusy || isSummarizing || !sessionId) return;
    setIsBusy(true);
    setThinkingSpeaker(participant.name);
    setError(null);
    try {
      const opponentNames = RESEARCH_PARTICIPANTS.filter((p) => p.name !== participant.name).map((p) => p.name);
      const res = await fetch('/api/research/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          participant,
          opponentNames,
          runningSummary,
          recentTranscript: transcript,
          relatedKnowledge,
          attachedDocument,
          turnCountSinceSummary,
          totalTurnCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTPエラー ${res.status}`);

      // まず画面表示用のローカル状態を確定させる。Firestoreへの保存は別途ベストエフォートで行い、
      // 保存に失敗しても発言済みの内容が画面から消えたり再試行不能になったりしないようにする。
      setTranscript(data.transcript);
      setTurnCountSinceSummary(data.turnCountSinceSummary);
      setTotalTurnCount(data.totalTurnCount);
      setRunningSummary(data.runningSummary);

      if (data.summarized) {
        showToast('20発言を超えたため自動で要約しました（以後は要約＋直近5発言のみでAPIに送ります）');
      }
      if (data.totalTurnCount > LONG_SESSION_BANNER_TURN_COUNT) {
        setBannerVisible(true);
      }

      persistTurn(sessionId, data.turn as DebateTurn, {
        transcript: data.transcript,
        turnCountSinceSummary: data.turnCountSinceSummary,
        totalTurnCount: data.totalTurnCount,
        runningSummary: data.runningSummary,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : '不明なエラー');
      showToast('エラーが発生しました');
    } finally {
      setThinkingSpeaker(null);
      setIsBusy(false);
    }
  }

  // Firestoreへの保存はベストエフォート。失敗してもトースト表示のみで、会話の続行はブロックしない。
  async function persistTurn(sid: string, turn: DebateTurn, overrides: Partial<ResearchSession>) {
    try {
      await appendFullLogTurn(sid, turn);
      await saveResearchSession(currentSession(overrides));
      setHistoryKey((k) => k + 1);
    } catch (e) {
      console.error('session save failed', e);
      showToast('Firestoreへの保存に失敗しました（会話は続行できます）');
    }
  }

  async function sayAsHuman(text: string) {
    if (!sessionId) return;
    const human = RESEARCH_PARTICIPANTS.find((p) => p.model === 'human');
    if (!human) return;

    const replyTo = transcript.length === 0 ? null : transcript[transcript.length - 1].speaker;
    const turn: DebateTurn = { speaker: human.name, replyTo, text, round: totalTurnCount + 1 };

    let newTranscript = [...transcript, turn];
    let newTurnCountSinceSummary = turnCountSinceSummary + 1;
    const newTotalTurnCount = totalTurnCount + 1;
    let newRunningSummary = runningSummary;

    if (newTurnCountSinceSummary > SUMMARY_TRIGGER_TURN_COUNT) {
      setIsSummarizing(true);
      try {
        const res = await fetch('/api/research/summarize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transcript: newTranscript, runningSummary }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `HTTPエラー ${res.status}`);
        newTranscript = data.transcript;
        newTurnCountSinceSummary = data.turnCountSinceSummary;
        newRunningSummary = data.runningSummary;
        showToast('20発言を超えたため自動で要約しました（以後は要約＋直近5発言のみでAPIに送ります）');
      } catch (e) {
        showToast('要約でエラーが発生しました: ' + (e instanceof Error ? e.message : '不明なエラー'));
      } finally {
        setIsSummarizing(false);
      }
    }

    setTranscript(newTranscript);
    setTurnCountSinceSummary(newTurnCountSinceSummary);
    setTotalTurnCount(newTotalTurnCount);
    setRunningSummary(newRunningSummary);
    if (newTotalTurnCount > LONG_SESSION_BANNER_TURN_COUNT) {
      setBannerVisible(true);
    }

    persistTurn(sessionId, turn, {
      transcript: newTranscript,
      turnCountSinceSummary: newTurnCountSinceSummary,
      totalTurnCount: newTotalTurnCount,
      runningSummary: newRunningSummary,
    });
  }

  async function closeCurrentSession(): Promise<SessionSummary | null> {
    if (!sessionId || transcript.length === 0) {
      showToast('研究会ログがありません');
      return null;
    }
    setIsClosing(true);
    try {
      const res = await fetch('/api/research/close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, transcript, runningSummary, tags: tags.length ? tags : undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTPエラー ${res.status}`);

      const finalSummary = data.sessionSummary as SessionSummary;
      const finalTags = (data.tags as string[]) ?? [];
      setSessionSummary(finalSummary);
      setTags(finalTags);

      // まとめの生成自体は成功しているので、保存の失敗は別途トーストするだけにとどめる。
      try {
        await saveResearchSession(
          currentSession({
            tags: finalTags,
            sessionSummary: finalSummary,
            status: 'closed',
          }),
        );
        setHistoryKey((k) => k + 1);
      } catch (e) {
        console.error('session save failed', e);
        showToast('Firestoreへの保存に失敗しました');
      }
      return finalSummary;
    } catch (e) {
      showToast('まとめの生成でエラーが発生しました: ' + (e instanceof Error ? e.message : '不明なエラー'));
      return null;
    } finally {
      setIsClosing(false);
    }
  }

  async function endSession() {
    await closeCurrentSession();
    setBannerVisible(false);
  }

  async function acceptLongSessionSplit() {
    const finalSummary = await closeCurrentSession();
    if (!finalSummary) return;

    const carriedText = [
      `前回セッション「${topic}」からの引き継ぎ`,
      `決定事項: ${finalSummary.decisions.join(' / ') || '（なし）'}`,
      `保留事項: ${finalSummary.pending.join(' / ') || '（なし）'}`,
      `重要な気づき: ${finalSummary.insights.join(' / ') || '（なし）'}`,
    ].join('\n');

    setCarryOverSummary(carriedText);
    setCarryOverLinked(sessionId ? [sessionId] : []);
    setShowSession(false);
    setBannerVisible(false);
    setSessionId(null);
    setTopic('');
    setSessionSummary(null);
    setAttachedDocument(undefined);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('前セッションを保存しました。新しい議題を入力してください');
  }

  return (
    <div className="wrap">
      <header>
        <div className="eyebrow">Keiba Lab</div>
        <h1>競馬研究所</h1>
        <div className="sub">
          クロちゃん・チャーリー・浩之さんの3者で、血統・ラップ指数・コース傾向などのテーマを継続的に議論する研究会。
        </div>
      </header>

      {!showSession && (
        <ResearchSetup
          topic={topic}
          onTopicChange={setTopic}
          onStart={startSession}
          isRunning={isBusy}
          startLabel={carryOverSummary ? '引き継いで研究会をはじめる' : '研究会をはじめる'}
        />
      )}

      {showSession && (
        <div>
          <div className="section-eyebrow">議題：{topic}</div>
          {attachedDocument && (
            <div className="sub" style={{ margin: '-14px 0 20px' }}>
              添付資料：{attachedDocument.fileName}
            </div>
          )}

          {bannerVisible && (
            <LongSessionBanner onAccept={acceptLongSessionSplit} onDismiss={() => setBannerVisible(false)} busy={isClosing} />
          )}

          <ResearchFeed turns={transcript} participants={RESEARCH_PARTICIPANTS} thinkingSpeaker={thinkingSpeaker} />

          {error && (
            <div className="error-box">
              通信でエラーが発生しました： {error}
              {'\n'}もう一度ボタンを押して再試行してください。
            </div>
          )}

          {!sessionSummary && (
            <ResearchControls
              aiParticipants={RESEARCH_PARTICIPANTS.filter((p) => p.model !== 'human')}
              onContinue={continueTurn}
              onSay={sayAsHuman}
              onEnd={endSession}
              busy={isBusy}
              isSummarizing={isSummarizing || isClosing}
              hasTranscript={transcript.length > 0}
            />
          )}

          {sessionSummary && <ResearchSummaryCard summary={sessionSummary} />}

          {sessionSummary && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setShowSession(false);
                setSessionId(null);
                setTopic('');
                setCarryOverSummary('');
                setCarryOverLinked([]);
                setSessionSummary(null);
                setAttachedDocument(undefined);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              新しい議題で研究会をはじめる
            </button>
          )}
        </div>
      )}

      <div>
        <div className="section-eyebrow">研究会一覧</div>
        <ResearchHistoryList key={historyKey} />
      </div>

      <footer className="app-footer">競馬研究所</footer>

      <Toast message={toastMsg} />
    </div>
  );
}
