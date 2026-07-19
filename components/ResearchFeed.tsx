'use client';

import type { DebateTurn, Participant } from '@/lib/types';

interface Props {
  turns: DebateTurn[];
  participants: Participant[];
  thinkingSpeaker?: string | null;
}

export default function ResearchFeed({ turns, participants, thinkingSpeaker }: Props) {
  function participantFor(speaker: string) {
    return participants.find((p) => p.name === speaker);
  }

  return (
    <div id="feed">
      {turns.map((turn, i) => {
        const participant = participantFor(turn.speaker);
        const isHuman = participant?.model === 'human';
        return (
          <div key={i} className="feed-item">
            <div className={`feed-avatar ${isHuman ? 'you' : ''}`}>{turn.speaker.slice(0, 1)}</div>
            <div className="feed-content">
              <div className="feed-head">
                <span className="feed-name">
                  {turn.speaker}
                  {isHuman ? '（あなた）' : ''}
                </span>
                {turn.replyTo && <span className="feed-reply">→ {turn.replyTo}へ</span>}
              </div>
              <div className="feed-body">{turn.text}</div>
            </div>
          </div>
        );
      })}
      {thinkingSpeaker && (
        <div className="thinking">
          {thinkingSpeaker}が考え中 <span className="dot">・</span>
          <span className="dot">・</span>
          <span className="dot">・</span>
        </div>
      )}
    </div>
  );
}
