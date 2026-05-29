import { useRef, useState, useCallback, useEffect } from 'react';

const INITIAL_DELAY_MS = 1000;
const MS_PER_CHAR = 20;

export function useTextBuffer() {
  const bufferRef = useRef('');
  const displayedRef = useRef('');
  const rafRef = useRef<number>(0);
  const delayRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const startTimeRef = useRef(0);
  const startLenRef = useRef(0);
  const activeRef = useRef(false);
  const doneRef = useRef(false);
  const [displayed, setDisplayed] = useState('');

  const tick = useCallback(() => {
    const elapsed = performance.now() - startTimeRef.current;
    const targetLen = startLenRef.current + Math.floor(elapsed / MS_PER_CHAR);
    const bufLen = bufferRef.current.length;
    const nextLen = Math.min(targetLen, bufLen);

    if (nextLen > displayedRef.current.length) {
      displayedRef.current = bufferRef.current.slice(0, nextLen);
      setDisplayed(displayedRef.current);
    }

    if (nextLen >= bufLen && doneRef.current) {
      activeRef.current = false;
      return;
    }

    if (targetLen >= bufLen && !doneRef.current) {
      startTimeRef.current = performance.now();
      startLenRef.current = displayedRef.current.length;
    }

    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const ensureRunning = useCallback(() => {
    if (!activeRef.current) {
      activeRef.current = true;
      startTimeRef.current = performance.now();
      startLenRef.current = displayedRef.current.length;
      rafRef.current = requestAnimationFrame(tick);
    }
  }, [tick]);

  const push = useCallback((text: string) => {
    bufferRef.current = text;
    doneRef.current = false;
    if (!activeRef.current && !delayRef.current) {
      delayRef.current = setTimeout(() => {
        delayRef.current = undefined;
        ensureRunning();
      }, INITIAL_DELAY_MS);
    } else if (activeRef.current && !rafRef.current) {
      rafRef.current = requestAnimationFrame(tick);
    }
  }, [ensureRunning, tick]);

  const flush = useCallback(() => {
    doneRef.current = true;
    if (delayRef.current) {
      clearTimeout(delayRef.current);
      delayRef.current = undefined;
      ensureRunning();
    }
  }, [ensureRunning]);

  const reset = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (delayRef.current) {
      clearTimeout(delayRef.current);
      delayRef.current = undefined;
    }
    activeRef.current = false;
    doneRef.current = false;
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
