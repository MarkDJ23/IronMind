import { useState, useEffect, useCallback } from 'react';
import { loadMapImage, saveMapImage, deleteMapImage } from '../services/mapStorage';

let cachedUrl: string | null = null;
let loaded = false;
let listeners: Array<(url: string | null) => void> = [];

function notify(url: string | null) {
  cachedUrl = url;
  loaded = true;
  listeners.forEach(fn => fn(url));
}

export function useMapImage() {
  const [mapUrl, setMapUrl] = useState<string | null>(cachedUrl);
  const [loading, setLoading] = useState(!loaded);

  useEffect(() => {
    let active = true;
    listeners.push(setMapUrl);

    if (!loaded) {
      loadMapImage().then(url => {
        if (!active) return;
        notify(url);
        setLoading(false);
      }).catch(() => {
        if (!active) return;
        loaded = true;
        setLoading(false);
      });
    }

    return () => {
      active = false;
      listeners = listeners.filter(fn => fn !== setMapUrl);
    };
  }, []);

  const upload = useCallback(async (file: File) => {
    try {
      const blob = new Blob([await file.arrayBuffer()], { type: file.type });
      await saveMapImage(blob);
      if (cachedUrl) URL.revokeObjectURL(cachedUrl);
      const url = URL.createObjectURL(blob);
      notify(url);
    } catch {
      // storage failed — still show the image for this session
      if (cachedUrl) URL.revokeObjectURL(cachedUrl);
      const url = URL.createObjectURL(file);
      notify(url);
    }
  }, []);

  const remove = useCallback(async () => {
    await deleteMapImage();
    if (cachedUrl) URL.revokeObjectURL(cachedUrl);
    notify(null);
  }, []);

  return { mapUrl, loading, upload, remove };
}
