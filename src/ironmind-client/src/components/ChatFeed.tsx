import { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '../types/game';
import type { PaletteMove } from './MovePalette';
import { MessageBubble, type TrackSuggestion } from './MessageBubble';
import './ChatFeed.css';

interface Props {
  messages: ChatMessage[];
  streamingText: string;
  rollCard?: React.ReactNode;
  onEditMessage?: (text: string, messageIndex: number) => void;
  onMoveClick?: (move: PaletteMove, stat: string) => void;
  onVowClick?: (suggestion: TrackSuggestion) => void;
  onJourneyClick?: (suggestion: TrackSuggestion) => void;
}

export function ChatFeed({ messages, streamingText, rollCard, onEditMessage, onMoveClick, onVowClick, onJourneyClick }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const [editConfirm, setEditConfirm] = useState<{ text: string; index: number } | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText, rollCard]);

  return (
    <div className="chat-feed">
      {messages.length === 0 && !streamingText && !rollCard && (
        <div className="chat-empty">
          <p>The iron vow weighs heavy.</p>
        </div>
      )}
      {messages.map((msg, i) => {
        let canEdit = false;
        if (msg.role === 'user' && onEditMessage && !streamingText) {
          const userIndices = messages
            .map((m, idx) => m.role === 'user' ? idx : -1)
            .filter(idx => idx >= 0);
          const lastThree = userIndices.slice(-3);
          canEdit = lastThree.includes(i);
        }
        return (
          <div key={msg.id}>
            <MessageBubble
              message={msg}
              onMoveClick={onMoveClick}
              onVowClick={onVowClick}
              onJourneyClick={onJourneyClick}
            />
            {canEdit && (
              <div className="bubble-action-row user">
                <button
                  className="bubble-action-btn"
                  onClick={() => setEditConfirm({ text: msg.content, index: i })}
                  title="Edit and resend"
                >
                  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11.5 1.5l3 3-9 9H2.5v-3z" />
                    <path d="M9.5 3.5l3 3" />
                  </svg>
                  Edit
                </button>
              </div>
            )}
          </div>
        );
      })}
      {streamingText && (
        <div className="bubble-wrap assistant">
          <div className="bubble assistant streaming">
            {streamingText
              .replace(/<<[^>]*>>/g, '')
              .replace(/<<[^>]*$/, '')
              .trimEnd()
              .split('\n').map((line, i) => (
              <p key={i}>{line || ' '}</p>
            ))}
            <span className="cursor">▋</span>
          </div>
        </div>
      )}
      {rollCard}
      <div ref={bottomRef} />

      {editConfirm && (
        <div className="edit-confirm-overlay" onClick={() => setEditConfirm(null)}>
          <div className="edit-confirm-modal" onClick={e => e.stopPropagation()}>
            <div className="edit-confirm__title">Edit Message</div>
            <p className="edit-confirm__text">
              All messages after this point will be cleared. This cannot be undone.
            </p>
            <div className="edit-confirm__actions">
              <button className="edit-confirm__cancel" onClick={() => setEditConfirm(null)}>Cancel</button>
              <button className="edit-confirm__proceed" onClick={() => {
                onEditMessage!(editConfirm.text, editConfirm.index);
                setEditConfirm(null);
              }}>Edit</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
