import { useEffect, useState } from 'react';
import './ProgressToast.css';

interface Props {
  message: string | null;
}

export function ProgressToast({ message }: Props) {
  const [visible, setVisible] = useState(false);
  const [text, setText] = useState('');

  useEffect(() => {
    if (!message) return;
    setText(message);
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 3500);
    return () => clearTimeout(t);
  }, [message]);

  if (!visible) return null;
  return <div className="progress-toast">{text}</div>;
}
