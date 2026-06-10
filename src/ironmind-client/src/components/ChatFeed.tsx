import { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '../types/game';
import type { PaletteMove } from './MovePalette';
import { MessageBubble, type TrackSuggestion, type SiteSuggestion } from './MessageBubble';
import './ChatFeed.css';

interface Props {
  messages: ChatMessage[];
  streamingText: string;
  rollCard?: React.ReactNode;
  onEditMessage?: (text: string, messageIndex: number) => void;
  onRerollMessage?: (messageIndex: number, rollResult: { actionDie: number; challengeDice: [number, number]; statValue: number; bonus: number; outcome: 'strong_hit' | 'weak_hit' | 'miss'; isMatch: boolean }) => void;
  onMoveClick?: (move: PaletteMove, stat: string) => void;
  onVowClick?: (suggestion: TrackSuggestion) => void;
  onJourneyClick?: (suggestion: TrackSuggestion) => void;
  onSiteClick?: (suggestion: SiteSuggestion) => void;
}

export function ChatFeed({ messages, streamingText, rollCard, onEditMessage, onRerollMessage, onMoveClick, onVowClick, onJourneyClick, onSiteClick }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [editWidth, setEditWidth] = useState<number | null>(null);
  const [confirmPending, setConfirmPending] = useState(false);
  const [rerollPending, setRerollPending] = useState<{ index: number; rollResult: { actionDie: number; challengeDice: [number, number]; statValue: number; bonus: number; outcome: 'strong_hit' | 'weak_hit' | 'miss'; isMatch: boolean } } | null>(null);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const bubbleRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText, rollCard]);

  useEffect(() => {
    if (editingIndex !== null && editRef.current) {
      editRef.current.focus();
      editRef.current.style.height = 'auto';
      editRef.current.style.height = editRef.current.scrollHeight + 'px';
    }
  }, [editingIndex]);

  const startEdit = (index: number, text: string) => {
    const wrapper = bubbleRefs.current.get(index);
    const el = wrapper?.querySelector('.bubble') as HTMLElement | null;
    setEditWidth(el ? el.offsetWidth : null);
    setEditingIndex(index);
    setEditText(text);
    setConfirmPending(false);
  };

  const cancelEdit = () => {
    setEditingIndex(null);
    setEditText('');
    setConfirmPending(false);
  };

  const requestSubmit = () => {
    setConfirmPending(true);
  };

  const confirmSubmit = () => {
    if (editingIndex !== null) {
      onEditMessage!(editText.trim(), editingIndex);
    }
    cancelEdit();
  };

  return (
    <div className="chat-feed">
      {messages.length === 0 && !streamingText && !rollCard && (
        <div className="chat-empty">
          <p>The iron vow weighs heavy.</p>
        </div>
      )}
      {messages.map((msg, i) => {
        let canEdit = false;
        if (msg.role === 'user' && onEditMessage && !streamingText && editingIndex === null) {
          const userIndices = messages
            .map((m, idx) => m.role === 'user' ? idx : -1)
            .filter(idx => idx >= 0);
          const lastThree = userIndices.slice(-3);
          canEdit = lastThree.includes(i);
        }

        const isEditing = editingIndex === i;

        return (
          <div key={msg.id}>
            {isEditing ? (
              <div className="bubble-wrap user">
                <div className="bubble user edit-bubble" style={editWidth ? { width: editWidth } : undefined}>
                  <textarea
                    ref={editRef}
                    className="edit-inline-textarea"
                    value={editText}
                    onChange={e => {
                      setEditText(e.target.value);
                      e.target.style.height = 'auto';
                      e.target.style.height = e.target.scrollHeight + 'px';
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); requestSubmit(); }
                      if (e.key === 'Escape') cancelEdit();
                    }}
                  />
                  <div className="edit-inline-actions">
                    <button className="edit-inline-cancel" onClick={cancelEdit}>Cancel</button>
                    <button className="edit-inline-save" onClick={requestSubmit} disabled={!editText.trim()}>Save</button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div ref={msg.role === 'user' ? (el: HTMLDivElement | null) => { if (el) bubbleRefs.current.set(i, el); } : undefined}>
                  <MessageBubble
                    message={msg}
                    onMoveClick={onMoveClick}
                    onVowClick={onVowClick}
                    onJourneyClick={onJourneyClick}
                    onSiteClick={onSiteClick}
                  />
                </div>
                {canEdit && (
                  <div className="bubble-action-row user">
                    <button
                      className="bubble-action-btn"
                      onClick={() => {
                        if (msg.rollResult && onRerollMessage) {
                          setRerollPending({ index: i, rollResult: msg.rollResult });
                        } else {
                          startEdit(i, msg.content);
                        }
                      }}
                      title={msg.rollResult ? "Re-roll this move" : "Edit and resend"}
                    >
                      <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11.5 1.5l3 3-9 9H2.5v-3z" />
                        <path d="M9.5 3.5l3 3" />
                      </svg>
                      Edit
                    </button>
                  </div>
                )}
              </>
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

      {confirmPending && (
        <div className="edit-confirm-overlay" onClick={cancelEdit}>
          <div className="edit-confirm-modal" onClick={e => e.stopPropagation()}>
            <div className="edit-confirm__title">Edit Message</div>
            <p className="edit-confirm__text">
              All messages after this point will be cleared. This cannot be undone.
            </p>
            <div className="edit-confirm__actions">
              <button className="edit-confirm__cancel" onClick={cancelEdit}>Cancel</button>
              <button className="edit-confirm__proceed" onClick={confirmSubmit}>Confirm</button>
            </div>
          </div>
        </div>
      )}

      {rerollPending && (
        <div className="edit-confirm-overlay" onClick={() => setRerollPending(null)}>
          <div className="edit-confirm-modal" onClick={e => e.stopPropagation()}>
            <div className="edit-confirm__title">Re-Roll</div>
            <p className="edit-confirm__text">
              All messages after this roll will be cleared and the move will be re-rolled. This cannot be undone.
            </p>
            <div className="edit-confirm__actions">
              <button className="edit-confirm__cancel" onClick={() => setRerollPending(null)}>Cancel</button>
              <button className="edit-confirm__proceed" onClick={() => {
                onRerollMessage!(rerollPending.index, rerollPending.rollResult);
                setRerollPending(null);
              }}>Re-Roll</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
