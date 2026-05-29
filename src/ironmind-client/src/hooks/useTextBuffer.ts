import { useRef, useState, useCallback, useEffect } from 'react';

const CHARS_PER_TICK = 2;
const TICK_MS = 16;
const BUFFER_DELAY_MS = 150;

export function useTextBuffer() {
  const bufferRef = useRef('');
  const displayedRef = useRef('');
  const timerRef = useRef<ReturnType<typeof setInterval>>(undefined);
  const delayRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [displayed, setDisplayed] = useState('');

  const drain = useCallback(() => {
    if (displayedRef.current.length >= bufferRef.current.length) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = undefined;
      }
      return;
    }
    const remaining = bufferRef.current.length - displayedRef.current.length;
    const speed = remaining > 80 ? 6 : remaining > 30 ? 4 : CHARS_PER_TICK;
    const next = bufferRef.current.slice(0, displayedRef.current.length + speed);
    displayedRef.current = next;
    setDisplayed(next);
  }, []);

  const startDrain = useCallback(() => {
    if (!timerRef.current) {
      timerRef.current = setInterval(drain, TICK_MS);
    }
  }, [drain]);

  const push = useCallback((text: string) => {
    bufferRef.current = text;
    if (!timerRef.current && !delayRef.current) {
      delayRef.current = setTimeout(() => {
        delayRef.current = undefined;
        startDrain();
      }, BUFFER_DELAY_MS);
    } else if (timerRef.current) {
      // already draining
    }
  }, [startDrain]);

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
    if (delayRef.current) {
      clearTimeout(delayRef.current);
      delayRef.current = undefined;
    }
    bufferRef.current = '';
    displayedRef.current = '';
    setDisplayed('');
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (delayRef.current) clearTimeout(delayRef.current);
    };
  }, []);

  return { displayed, push, flush, reset };
}
