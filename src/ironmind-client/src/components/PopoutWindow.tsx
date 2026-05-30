import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface Props {
  title: string;
  width?: number;
  height?: number;
  onClose: () => void;
  children: ReactNode;
  externalWindow?: Window | null;
}

export function openPopupWindow(title: string, width: number, height: number): Window | null {
  const left = window.screenX + Math.round((window.outerWidth - width) / 2);
  const top = window.screenY + Math.round((window.outerHeight - height) / 2);
  const popup = window.open(
    'about:blank',
    `popout-${title}`,
    `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
  );
  if (popup) popup.opener = null;
  return popup;
}

export function PopoutWindow({ title, width = 400, height = 500, onClose, children, externalWindow }: Props) {
  const windowRef = useRef<Window | null>(null);
  const [container, setContainer] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    const isExternal = !!externalWindow && !externalWindow.closed;
    const popup = isExternal ? externalWindow : openPopupWindow(title, width, height);

    if (!popup || popup.closed) {
      onClose();
      return;
    }

    windowRef.current = popup;

    popup.document.head.innerHTML = '';
    popup.document.body.innerHTML = '';

    popup.document.title = `${title} — IronMind`;

    const parentStyles = document.querySelectorAll('style, link[rel="stylesheet"]');
    parentStyles.forEach(node => {
      popup.document.head.appendChild(node.cloneNode(true));
    });

    const root = popup.document.createElement('div');
    root.id = 'popout-root';
    root.setAttribute('data-ui-size', document.documentElement.getAttribute('data-ui-size') ?? 'normal');
    popup.document.body.style.margin = '0';
    popup.document.body.style.background = 'var(--bg)';
    popup.document.body.style.color = 'var(--text)';
    popup.document.body.appendChild(root);

    setContainer(root);

    popup.addEventListener('beforeunload', onClose);

    return () => {
      popup.removeEventListener('beforeunload', onClose);
      if (!isExternal) popup.close();
      windowRef.current = null;
    };
  }, []);

  if (!container) return null;
  return createPortal(children, container);
}
