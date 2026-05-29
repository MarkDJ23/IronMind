import { useState, useEffect } from 'react';
import { fetchShowcase, fetchFeatured } from '../services/showcase';
import type { ShowcaseCampaign } from '../types/game';
import './ShowcasePage.css';

export function ShowcasePage() {
  const [campaigns, setCampaigns] = useState<ShowcaseCampaign[]>([]);
  const [featured, setFeatured] = useState<ShowcaseCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  useEffect(() => {
    fetchFeatured().then(setFeatured).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchShowcase(page)
      .then(results => {
        setCampaigns(prev => page === 1 ? results : [...prev, ...results]);
        setHasMore(results.length === 12);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [page]);

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="showcase-page">
      <header className="showcase-header">
        <h1 className="showcase-title">IronMind</h1>
        <p className="showcase-subtitle">Campaign Chronicles</p>
        <a href="/" className="showcase-signin">Back</a>
      </header>

      {featured.length > 0 && (
        <section className="showcase-featured">
          <h2 className="showcase-section-title">Featured Chronicles</h2>
          <div className="showcase-grid">
            {featured.map(c => (
              <a key={c.slug} href={`/chronicle/${c.slug}`} className="showcase-card showcase-card--featured">
                <span className="showcase-card__title">{c.title}</span>
                <span className="showcase-card__character">{c.characterName}</span>
                {c.excerptPreview && (
                  <p className="showcase-card__excerpt">{c.excerptPreview}</p>
                )}
                <span className="showcase-card__date">{formatDate(c.updatedAt)}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      <section className="showcase-all">
        <h2 className="showcase-section-title">All Chronicles</h2>
        {campaigns.length === 0 && !loading && (
          <p className="showcase-empty">No chronicles have been shared yet.</p>
        )}
        <div className="showcase-grid">
          {campaigns.map(c => (
            <a key={c.slug} href={`/chronicle/${c.slug}`} className="showcase-card">
              <span className="showcase-card__title">{c.title}</span>
              <span className="showcase-card__character">{c.characterName}</span>
              {c.summary && (
                <p className="showcase-card__summary">{c.summary}</p>
              )}
              <span className="showcase-card__date">{formatDate(c.updatedAt)}</span>
            </a>
          ))}
        </div>
        {loading && <p className="showcase-loading">Loading...</p>}
        {hasMore && !loading && campaigns.length > 0 && (
          <button className="showcase-load-more" onClick={() => setPage(p => p + 1)}>
            Load More
          </button>
        )}
      </section>
    </div>
  );
}
