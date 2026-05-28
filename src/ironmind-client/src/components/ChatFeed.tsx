import { useEffect, useRef } from 'react';
import type { ChatMessage } from '../types/game';
import { MessageBubble } from './MessageBubble';
import './ChatFeed.css';

interface Props {
  messages: ChatMessage[];
  streamingText: string;
  rollCard?: React.ReactNode;
}

export function ChatFeed({ messages, streamingText, rollCard }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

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
      {messages.map(msg => (
        <MessageBubble key={msg.id} message={msg} />
      ))}
      {streamingText && (
        <div className="bubble-wrap assistant">
          <div className="bubble assistant streaming">
            {streamingText.split('\n').map((line, i) => (
              <p key={i}>{line || ' '}</p>
            ))}
            <span className="cursor">▋</span>
          </div>
        </div>
      )}
      {rollCard}
      <div ref={bottomRef} />
    </div>
  );
}
