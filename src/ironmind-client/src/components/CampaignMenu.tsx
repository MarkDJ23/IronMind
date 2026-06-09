import { useEffect, useState } from 'react';
import type { CampaignSummary } from '../types/game';
import { fetchCampaigns, deleteCampaign } from '../services/api';
import './CampaignMenu.css';

interface Props {
  onSelect: (id: string, name: string) => void;
  onCreate: () => void;
  onSettings: () => void;
  onChronicles: () => void;
  isAdmin?: boolean;
  onAdmin?: () => void;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function randomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

export function CampaignMenu({ onSelect, onCreate, onSettings, onChronicles, isAdmin, onAdmin }: Props) {
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CampaignSummary | null>(null);
  const [deleteCode, setDeleteCode] = useState('');
  const [deleteInput, setDeleteInput] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchCampaigns()
      .then(setCampaigns)
      .catch(() => setError('Could not load campaigns. Is the server running?'))
      .finally(() => setLoading(false));
  }, []);

  function openDeleteModal(e: React.MouseEvent, campaign: CampaignSummary) {
    e.stopPropagation();
    setDeleteTarget(campaign);
    setDeleteCode(randomCode());
    setDeleteInput('');
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCampaign(deleteTarget.id);
      setCampaigns(prev => prev.filter(c => c.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      console.error('Delete failed:', err);
    } finally {
      setDeleting(false);
    }
  }

  function closeDeleteModal() {
    setDeleteTarget(null);
    setDeleteInput('');
  }

  const codeMatch = deleteInput.toUpperCase() === deleteCode;

  return (
    <div className="campaign-menu">
      <div className="campaign-menu__rulebook-badge">
        <a href="https://tomkinpress.com/pages/ironsworn" target="_blank" rel="noopener noreferrer">Get the Ironsworn Rulebook free here.</a>
        <a href="https://tomkinpress.com/pages/ironsworn-delve" target="_blank" rel="noopener noreferrer">Purchase Ironsworn: Delve here.</a>
        <span className="campaign-menu__attribution">Ironsworn and Delve content is used under the terms of the Ironsworn System Reference Document and applicable Creative Commons licenses. Ironsworn is created by Shawn Tomkin.</span>
      </div>
      <div className="campaign-menu__top-bar">
        <button className="campaign-menu__admin-btn" onClick={onChronicles}>Chronicles</button>
        {isAdmin && onAdmin && (
          <button className="campaign-menu__admin-btn" onClick={onAdmin}>Admin</button>
        )}
        <button className="campaign-menu__settings-btn" onClick={onSettings} aria-label="Settings">&#9881;</button>
      </div>
      <div className="campaign-menu__inner">
        <header className="campaign-menu__header">
          <h1 className="campaign-menu__title">IronMind</h1>
          <p className="campaign-menu__subtitle">Ironsworn Solo Companion</p>
        </header>

        {loading && (
          <div className="campaign-menu__loading">Loading your journeys...</div>
        )}

        {error && (
          <div className="campaign-menu__error">{error}</div>
        )}

        {!loading && !error && campaigns.length === 0 && (
          <div className="campaign-menu__empty">
            <p>No journeys yet. Begin your first iron vow.</p>
          </div>
        )}

        {!loading && !error && campaigns.length > 0 && (
          <div className="campaign-menu__list">
            {campaigns.map(c => (
              <div key={c.id} className="campaign-card-wrapper">
                <button
                  className="campaign-card"
                  onClick={() => onSelect(c.id, c.name)}
                >
                  <div className="campaign-card__name">{c.name}</div>
                  <div className="campaign-card__character">{c.characterName}</div>
                  <div className="campaign-card__date">Last played {formatDate(c.updatedAt)}</div>
                </button>
                <button
                  className="campaign-card__delete"
                  onClick={(e) => openDeleteModal(e, c)}
                  aria-label={`Delete ${c.name}`}
                  title="Delete campaign"
                >
                  &#10005;
                </button>
              </div>
            ))}
          </div>
        )}

        <button className="campaign-menu__new-btn" onClick={onCreate}>
          + New Journey
        </button>
      </div>

      {deleteTarget && (
        <div className="delete-modal-overlay" onClick={closeDeleteModal}>
          <div className="delete-modal" onClick={e => e.stopPropagation()}>
            <div className="delete-modal__title">Delete Campaign</div>
            <p className="delete-modal__text">
              This will permanently delete <strong>{deleteTarget.name}</strong> and all its data.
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
              onKeyDown={e => { if (e.key === 'Enter') handleDelete(); }}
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
