import { useState, useEffect, useCallback } from 'react';
import { fetchChronicle } from '../services/showcase';
import type { ChronicleDetail } from '../types/game';
import { TRUTH_CATEGORIES } from '../data/truths';
import './ChroniclePage.css';

interface Props {
  slug: string;
  onBack: () => void;
  onStartChronicle: (slug: string) => void;
}

type Truth = { category: string; text: string };

function lookupDescription(category: string, label: string): string | null {
  const cat = TRUTH_CATEGORIES.find(c => c.name === category);
  if (!cat) return null;
  const opt = cat.options.find(o => o.label === label);
  return opt?.description ?? null;
}

function WorldTruths({ raw }: { raw: string }) {
  const [openCat, setOpenCat] = useState<string | null>(null);

  let truths: Truth[];
  try {
    truths = JSON.parse(raw);
    if (!Array.isArray(truths)) throw 0;
  } catch {
    return <p className="chronicle-text">{raw}</p>;
  }

  return (
    <div className="chronicle-truths">
      {truths.map(t => {
        const isOpen = openCat === t.category;
        const description = lookupDescription(t.category, t.text);
        return (
          <button
            key={t.category}
            className={`chronicle-truth${isOpen ? ' open' : ''}`}
            onClick={() => setOpenCat(isOpen ? null : t.category)}
          >
            <div className="chronicle-truth__header">
              <span className="chronicle-truth__category">{t.category}</span>
              <span className="chronicle-truth__chevron">{isOpen ? '▴' : '▾'}</span>
            </div>
            <p className="chronicle-truth__label">{t.text}</p>
            {isOpen && description && (
              <p className="chronicle-truth__desc">{description}</p>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function ChroniclePage({ slug, onBack, onStartChronicle }: Props) {
  const [chronicle, setChronicle] = useState<ChronicleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    fetchChronicle(slug)
      .then(data => {
        if (!data) setNotFound(true);
        else setChronicle(data);
        setLoading(false);
      })
      .catch(() => { setNotFound(true); setLoading(false); });
  }, [slug]);

  if (loading) return (
    <div className="chronicle-page">
      <p className="chronicle-loading">Loading chronicle...</p>
    </div>
  );

  if (notFound || !chronicle) return (
    <div className="chronicle-page">
      <div className="chronicle-not-found">
        <h2>Chronicle Not Found</h2>
        <p>This chronicle may have been removed or set to private.</p>
        <button onClick={onBack} className="chronicle-back">Back to Showcase</button>
      </div>
    </div>
  );

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  };

  const rankLabel = (rank: string) =>
    rank.charAt(0).toUpperCase() + rank.slice(1);

  const progressBoxes = (progress: number) => {
    const filled = Math.floor(progress / 4);
    const ticks = progress % 4;
    return Array.from({ length: 10 }, (_, i) => {
      if (i < filled) return 'full';
      if (i === filled && ticks > 0) return 'partial';
      return 'empty';
    });
  };

  return (
    <div className="chronicle-page">
      <nav className="chronicle-nav">
        <button onClick={onBack} className="chronicle-back">Back to Showcase</button>
      </nav>

      <header className="chronicle-header">
        <h1 className="chronicle-title">{chronicle.title}</h1>
        <p className="chronicle-character">{chronicle.characterName}</p>
        {chronicle.publishedAt && (
          <p className="chronicle-date">Published {formatDate(chronicle.publishedAt)}</p>
        )}
      </header>

      {chronicle.summary && (
        <section className="chronicle-section">
          <p className="chronicle-summary">{chronicle.summary}</p>
        </section>
      )}

      {chronicle.worldTruths && (
        <section className="chronicle-section">
          <h2 className="chronicle-section-title">World Truths</h2>
          <WorldTruths raw={chronicle.worldTruths} />
        </section>
      )}

      {chronicle.activeVows.length > 0 && (
        <section className="chronicle-section">
          <h2 className="chronicle-section-title">Active Vows</h2>
          <div className="chronicle-vows">
            {chronicle.activeVows.map((vow, i) => (
              <div key={i} className="chronicle-vow">
                <div className="chronicle-vow__header">
                  <span className="chronicle-vow__name">{vow.name}</span>
                  <span className="chronicle-vow__rank">{rankLabel(vow.rank)}</span>
                </div>
                <div className="chronicle-progress">
                  {progressBoxes(vow.progress).map((state, j) => (
                    <div key={j} className={`chronicle-progress__box chronicle-progress__box--${state}`} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {chronicle.notableNpcs.length > 0 && (
        <section className="chronicle-section">
          <h2 className="chronicle-section-title">Notable Characters</h2>
          <div className="chronicle-npcs">
            {chronicle.notableNpcs.map((npc, i) => (
              <div key={i} className="chronicle-npc">
                <span className="chronicle-npc__name">{npc.name}</span>
                {npc.role && <span className="chronicle-npc__role">{npc.role}</span>}
              </div>
            ))}
          </div>
        </section>
      )}

      {chronicle.excerpt && (
        <section className="chronicle-section">
          <h2 className="chronicle-section-title">Excerpt</h2>
          <blockquote className="chronicle-excerpt">{chronicle.excerpt}</blockquote>
        </section>
      )}

      <div className="chronicle-start">
        <button onClick={() => onStartChronicle(chronicle.slug)} className="chronicle-start-btn">
          Start this Adventure
        </button>
      </div>

      <footer className="chronicle-footer">
        <p>Played on <a href="/" className="chronicle-link">IronMind</a></p>
      </footer>
    </div>
  );
}
