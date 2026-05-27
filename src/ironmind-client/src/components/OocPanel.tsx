import { useState, useEffect, useRef, useCallback } from 'react';
import { sendOoc, type TokenUsage } from '../services/api';
import './OocPanel.css';

interface Props {
  campaignId: string;
  model: string;
  onUsage: (usage: TokenUsage) => void;
  onClose: () => void;
}

type OocMessage = { id: string; role: 'user' | 'assistant'; content: string };

let nextId = 0;

export function OocPanel({ campaignId, model, onUsage, onClose }: Props) {
  const [messages, setMessages] = useState<OocMessage[]>([]);
  const [streaming, setStreaming] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  const handleSubmit = useCallback(() => {
    const text = input.trim();
    if (!text || waiting) return;
    setInput('');
    setWaiting(true);

    const userMsg: OocMessage = { id: `ooc-${nextId++}`, role: 'user', content: text };
    setMessages(prev => [...prev, userMsg]);

    let acc = '';
    sendOoc(campaignId, text, {
      onText: (chunk) => {
        acc += chunk;
        setStreaming(acc);
      },
      onUsage: onUsage,
      onDone: () => {
        setStreaming('');
        if (acc.trim()) {
          setMessages(prev => [...prev, { id: `ooc-${nextId++}`, role: 'assistant', content: acc.trim() }]);
        }
        setWaiting(false);
      },
      onError: () => {
        setStreaming('');
        setMessages(prev => [...prev, { id: `ooc-${nextId++}`, role: 'assistant', content: 'Connection error.' }]);
        setWaiting(false);
      },
    }, model);
  }, [campaignId, input, waiting, model, onUsage]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="ooc-panel">
      <div className="ooc-header">
        <span className="ooc-title">OOC Chat</span>
        <button className="ooc-collapse-btn" onClick={onClose} title="Close">✕</button>
      </div>

      <div className="ooc-feed">
        {messages.length === 0 && !streaming && (
          <p className="ooc-empty">Ask about rules, brainstorm vows, create enemies...</p>
        )}
        {messages.map(msg => (
          <div key={msg.id} className={`ooc-msg ${msg.role}`}>
            {msg.content.split('\n').map((line, i) => (
              <p key={i}>{line || ' '}</p>
            ))}
          </div>
        ))}
        {streaming && (
          <div className="ooc-msg assistant streaming">
            {streaming.split('\n').map((line, i) => (
              <p key={i}>{line || ' '}</p>
            ))}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="ooc-input-bar">
        <textarea
          className="ooc-textarea"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={waiting ? 'Thinking...' : 'Ask OOC...'}
          disabled={waiting}
          rows={1}
        />
        <button
          className="ooc-send"
          onClick={handleSubmit}
          disabled={waiting || !input.trim()}
        >
          ➤
        </button>
      </div>
    </div>
  );
}
