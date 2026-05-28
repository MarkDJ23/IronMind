import { useRef, useState, useCallback, useEffect } from 'react';

const CHARS_PER_TICK = 3;
const TICK_MS = 12;

export function useTextBuffer() {
  const bufferRef = useRef('');
  const displayedRef = useRef('');
  const timerRef = useRef<ReturnType<typeof setInterval>>(undefined);
  const [displayed, setDisplayed] = useState('');

  const drain = useCallback(() => {
    if (displayedRef.current.length >= bufferRef.current.length) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = undefined;
      }
      return;
    }
    const next = bufferRef.current.slice(0, displayedRef.current.length + CHARS_PER_TICK);
    displayedRef.current = next;
    setDisplayed(next);
  }, []);

  const push = useCallback((text: string) => {
    bufferRef.current = text;
    if (!timerRef.current) {
      timerRef.current = setInterval(drain, TICK_MS);
    }
  }, [drain]);

  const flush = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = undefined;
    }
    displayedRef.current = bufferRef.current;
    setDisplayed(bufferRef.current);
  }, []);

  const reset = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = undefined;
    }
    bufferRef.current = '';
    displayedRef.current = '';
    setDisplayed('');
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  return { displayed, push, flush, reset };
}
