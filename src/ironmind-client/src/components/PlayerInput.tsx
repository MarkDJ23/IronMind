import { useState, useEffect, useRef } from 'react';
import './PlayerInput.css';

interface Props {
  disabled: boolean;
  onSubmit: (text: string) => void;
  editText?: string | null;
  onEditConsumed?: () => void;
}

export function PlayerInput({ disabled, onSubmit, editText, onEditConsumed }: Props) {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editText != null) {
      setText(editText);
      onEditConsumed?.();
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.style.height = 'auto';
          textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 120) + 'px';
          textareaRef.current.focus();
        }
      });
    }
  }, [editText]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleSubmit = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSubmit(trimmed);
    setText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
  };

  return (
    <div className="player-input-bar">
      <textarea
        ref={textareaRef}
        className="player-textarea"
        value={text}
        onChange={handleInput}
        onKeyDown={handleKeyDown}
        placeholder={disabled ? 'Waiting...' : 'What do you do?'}
        disabled={disabled}
        rows={1}
      />
      <button
        className="send-btn"
        onClick={handleSubmit}
        disabled={disabled || !text.trim()}
      >
        ➤
      </button>
    </div>
  );
}
