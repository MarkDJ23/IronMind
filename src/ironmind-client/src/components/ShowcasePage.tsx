import { useState, useEffect } from 'react';
import { fetchShowcase, fetchFeatured } from '../services/showcase';
import { deleteChronicleBySlug } from '../services/api';
import type { UserInfo } from '../services/auth';
import type { ShowcaseCampaign } from '../types/game';
import './ShowcasePage.css';

function randomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

interface Props {
  currentUser: UserInfo | null;
  onOpenChronicle: (slug: string) => void;
  onBack: () => void;
  onStartChronicle: (slug: string) => void;
}

export function ShowcasePage({ currentUser, onOpenChronicle, onBack }: Props) {
  const [campaigns, setCampaigns] = useState<ShowcaseCampaign[]>([]);
  const [featured, setFeatured] = useState<ShowcaseCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<ShowcaseCampaign | null>(null);
  const [deleteCode, setDeleteCode] = useState('');
  const [deleteInput, setDeleteInput] = useState('');
  const [deleting, setDeleting] = useState(false);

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

  function canDelete(c: ShowcaseCampaign): boolean {
    if (!currentUser) return false;
    return currentUser.id === c.userId || currentUser.isAdmin;
  }

  function openDeleteModal(e: React.MouseEvent, campaign: ShowcaseCampaign) {
    e.preventDefault();
    e.stopPropagation();
    setDeleteTarget(campaign);
    setDeleteCode(randomCode());
    setDeleteInput('');
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteChronicleBySlug(deleteTarget.slug);
      setCampaigns(prev => prev.filter(c => c.slug !== deleteTarget.slug));
      setFeatured(prev => prev.filter(c => c.slug !== deleteTarget.slug));
      setDeleteTarget(null);
    } catch {
      // silent
    } finally {
      setDeleting(false);
    }
  }

  function closeDeleteModal() {
    setDeleteTarget(null);
    setDeleteInput('');
  }

  const codeMatch = deleteInput.toUpperCase() === deleteCode;

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  function renderCard(c: ShowcaseCampaign, isFeatured: boolean) {
    return (
      <div key={c.slug} className="showcase-card-wrapper">
        <button onClick={() => onOpenChronicle(c.slug)} className={`showcase-card${isFeatured ? ' showcase-card--featured' : ''}`}>
          <span className="showcase-card__title">{c.title}</span>
          <span className="showcase-card__character">{c.characterName}</span>
          {isFeatured && c.excerptPreview && (
            <p className="showcase-card__excerpt">{c.excerptPreview}</p>
          )}
          {!isFeatured && c.summary && (
            <p className="showcase-card__summary">{c.summary}</p>
          )}
          <span className="showcase-card__date">{formatDate(c.updatedAt)}</span>
        </button>
        {canDelete(c) && (
          <button
            className="showcase-card__delete"
            onClick={(e) => openDeleteModal(e, c)}
            aria-label={`Delete ${c.title}`}
            title="Delete chronicle"
          >
            &#10005;
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="showcase-page">
      <header className="showcase-header">
        <h1 className="showcase-title">IronMind</h1>
        <p className="showcase-subtitle">Campaign Chronicles</p>
      </header>

      {featured.length > 0 && (
        <section className="showcase-featured">
          <h2 className="showcase-section-title">Featured Chronicles</h2>
          <div className="showcase-grid">
            {featured.map(c => renderCard(c, true))}
          </div>
        </section>
      )}

      <section className="showcase-all">
        <h2 className="showcase-section-title">All Chronicles</h2>
        {campaigns.length === 0 && !loading && (
          <p className="showcase-empty">No chronicles have been shared yet.</p>
        )}
        <div className="showcase-grid">
          {campaigns.map(c => renderCard(c, false))}
        </div>
        {loading && <p className="showcase-loading">Loading...</p>}
        {hasMore && !loading && campaigns.length > 0 && (
          <button className="showcase-load-more" onClick={() => setPage(p => p + 1)}>
            Load More
          </button>
        )}
      </section>

      <footer className="showcase-footer">
        <button className="showcase-back" onClick={onBack}>Back</button>
      </footer>

      {deleteTarget && (
        <div className="delete-modal-overlay" onClick={closeDeleteModal}>
          <div className="delete-modal" onClick={e => e.stopPropagation()}>
            <div className="delete-modal__title">Delete Chronicle</div>
            <p className="delete-modal__text">
              This will permanently delete <strong>{deleteTarget.title}</strong> from the showcase.
              This cannot be undone.
            </p>
            <p className="delete-modal__text">
              Type <span className="delete-modal__code">{deleteCode}</span> to confirm:
            </p>
            <input
              className="delete-modal__input"
              value={deleteInput}
              onChange={e => setDeleteInput(e.target.value)}
              placeholder={deleteCode}
              autoFocus
              onKeyDown={e => { if (e.key === 'Enter' && codeMatch) handleDelete(); }}
            />
            <div className="delete-modal__actions">
              <button className="delete-modal__cancel" onClick={closeDeleteModal}>Cancel</button>
              <button
                className="delete-modal__confirm"
                onClick={handleDelete}
                disabled={deleting || !codeMatch}
              >
                {deleting ? 'Deleting...' : 'Delete Forever'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
