import { useState, useEffect, useRef, useCallback, type ReactNode } from 'react';
import { sendOoc, fetchOocMessages, type TokenUsage } from '../services/api';
import './OocPanel.css';

function renderMarkdown(text: string): ReactNode[] {
  return text.split('\n').map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <p key={i}>&nbsp;</p>;

    const isBullet = /^[-*]\s+/.test(trimmed);
    const content = isBullet ? trimmed.replace(/^[-*]\s+/, '') : trimmed;

    const parts: ReactNode[] = [];
    let last = 0;
    const re = /\*\*(.+?)\*\*/g;
    let match;
    while ((match = re.exec(content)) !== null) {
      if (match.index > last) parts.push(content.slice(last, match.index));
      parts.push(<strong key={`${i}-${match.index}`}>{match[1]}</strong>);
      last = match.index + match[0].length;
    }
    if (last < content.length) parts.push(content.slice(last));

    if (isBullet) {
      return <p key={i} className="ooc-bullet">{parts}</p>;
    }
    return <p key={i}>{parts}</p>;
  });
}

interface Props {
  campaignId: string;
  model: string;
  fontSize?: number;
  clearKey?: number;
  onUsage: (usage: TokenUsage) => void;
}

type OocMessage = { id: string; role: 'user' | 'assistant'; content: string };

let nextId = 0;

export function OocPanel({ campaignId, model, fontSize = 13, clearKey = 0, onUsage }: Props) {
  const [messages, setMessages] = useState<OocMessage[]>([]);
  const [streaming, setStreaming] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchOocMessages(campaignId).then(history => {
      if (history.length > 0) {
        setMessages(history.map(m => ({ id: `ooc-${nextId++}`, role: m.role, content: m.content })));
      }
    });
  }, [campaignId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  useEffect(() => {
    if (clearKey > 0) {
      setMessages([]);
      setStreaming('');
    }
  }, [clearKey]);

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
      <div className="ooc-feed" style={{ fontSize: `${fontSize}px` }}>
        {messages.length === 0 && !streaming && (
          <p className="ooc-empty">Ask about rules, brainstorm vows, create enemies...</p>
        )}
        {messages.map(msg => (
          <div key={msg.id} className={`ooc-msg ${msg.role}`}>
            {renderMarkdown(msg.content)}
          </div>
        ))}
        {streaming && (
          <div className="ooc-msg assistant streaming">
            {renderMarkdown(streaming)}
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
          &#10148;
        </button>
      </div>
    </div>
  );
}
