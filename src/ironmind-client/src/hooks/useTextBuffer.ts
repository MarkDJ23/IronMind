import { useRef, useState, useCallback, useEffect } from 'react';

const INITIAL_DELAY_MS = 800;
const MIN_CHARS = 1;
const MAX_CHARS = 8;
const TARGET_LEAD = 60;

export function useTextBuffer() {
  const bufferRef = useRef('');
  const displayedRef = useRef('');
  const rafRef = useRef<number>(0);
  const delayRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastFrameRef = useRef(0);
  const drainingRef = useRef(false);
  const [displayed, setDisplayed] = useState('');

  const tick = useCallback((now: number) => {
    const elapsed = now - lastFrameRef.current;
    if (elapsed < 16) {
      rafRef.current = requestAnimationFrame(tick);
      return;
    }
    lastFrameRef.current = now;

    const bufLen = bufferRef.current.length;
    const dispLen = displayedRef.current.length;

    if (dispLen >= bufLen) {
      drainingRef.current = false;
      rafRef.current = 0;
      return;
    }

    const lead = bufLen - dispLen;
    const t = Math.min(lead / TARGET_LEAD, 1);
    const chars = Math.round(MIN_CHARS + t * (MAX_CHARS - MIN_CHARS));

    const next = bufferRef.current.slice(0, dispLen + chars);
    displayedRef.current = next;
    setDisplayed(next);

    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const startDrain = useCallback(() => {
    if (!drainingRef.current) {
      drainingRef.current = true;
      lastFrameRef.current = performance.now();
      rafRef.current = requestAnimationFrame(tick);
    }
  }, [tick]);

  const push = useCallback((text: string) => {
    bufferRef.current = text;
    if (!drainingRef.current && !delayRef.current) {
      delayRef.current = setTimeout(() => {
        delayRef.current = undefined;
        startDrain();
      }, INITIAL_DELAY_MS);
    } else if (drainingRef.current && !rafRef.current) {
      rafRef.current = requestAnimationFrame(tick);
    }
  }, [startDrain, tick]);

  const flush = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    drainingRef.current = false;
    displayedRef.current = bufferRef.current;
    setDisplayed(bufferRef.current);
  }, []);

  const reset = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (delayRef.current) {
      clearTimeout(delayRef.current);
      delayRef.current = undefined;
    }
    drainingRef.current = false;
    bufferRef.current = '';
    displayedRef.current = '';
    setDisplayed('');
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (delayRef.current) clearTimeout(delayRef.current);
    };
  }, []);

  return { displayed, push, flush, reset };
}
