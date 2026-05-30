import { useState, useEffect } from 'react';
import { getPublishSettings, updatePublishSettings } from '../services/api';
import type { PublishSettings } from '../types/game';
import './PublishModal.css';

interface Props {
  campaignId: string;
  onClose: () => void;
}

export function PublishModal({ campaignId, onClose }: Props) {
  const [settings, setSettings] = useState<PublishSettings | null>(null);
  const [visibility, setVisibility] = useState<'private' | 'unlisted' | 'public'>('private');
  const [slug, setSlug] = useState('');
  const [summary, setSummary] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    getPublishSettings(campaignId).then(s => {
      setSettings(s);
      setVisibility(s.visibility);
      setSlug(s.slug ?? '');
      setSummary(s.summary ?? '');
      setExcerpt(s.excerpt ?? '');
    }).catch(() => {});
  }, [campaignId]);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const mapLabelsJson = localStorage.getItem(`ironmind-map-labels-${campaignId}`);
      const mapStartingLabelId = localStorage.getItem(`ironmind-map-player-${campaignId}`);
      const updated = await updatePublishSettings(campaignId, {
        visibility,
        slug: slug || null,
        summary: summary || null,
        excerpt: excerpt || null,
        mapLabelsJson: mapLabelsJson || null,
        mapStartingLabelId: mapStartingLabelId || null,
      });
      setSettings(updated);
      setSlug(updated.slug ?? '');
      setSuccess(visibility === 'private' ? 'Chronicle unpublished.' : 'Chronicle published!');
    } catch {
      setError('Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const publicUrl = settings?.slug ? `${window.location.origin}/chronicle/${settings.slug}` : null;

  return (
    <div className="publish-overlay" onClick={onClose}>
      <div className="publish-modal" onClick={e => e.stopPropagation()}>
        <h2 className="publish-modal__title">Publish Chronicle</h2>

        <label className="publish-label">Visibility</label>
        <div className="publish-visibility">
          {(['private', 'unlisted', 'public'] as const).map(v => (
            <button
              key={v}
              className={`publish-vis-btn${visibility === v ? ' active' : ''}`}
              onClick={() => setVisibility(v)}
            >
              {v === 'private' ? 'Private' : v === 'unlisted' ? 'Unlisted Link' : 'Public Showcase'}
            </button>
          ))}
        </div>

        {visibility !== 'private' && (
          <>
            <label className="publish-label">URL Slug</label>
            <input
              className="publish-input"
              value={slug}
              onChange={e => setSlug(e.target.value)}
              placeholder="auto-generated-from-name"
            />

            <label className="publish-label">Summary</label>
            <textarea
              className="publish-textarea"
              value={summary}
              onChange={e => setSummary(e.target.value)}
              placeholder="A short description of your campaign..."
              rows={3}
            />

            <label className="publish-label">Excerpt</label>
            <textarea
              className="publish-textarea"
              value={excerpt}
              onChange={e => setExcerpt(e.target.value)}
              placeholder="A memorable quote or passage from your adventure..."
              rows={4}
            />
          </>
        )}

        {publicUrl && visibility !== 'private' && (
          <div className="publish-url">
            <span className="publish-url__label">Shareable link:</span>
            <a href={publicUrl} className="publish-url__link" target="_blank" rel="noopener noreferrer">
              {publicUrl}
            </a>
          </div>
        )}

        {error && <p className="publish-error">{error}</p>}
        {success && <p className="publish-success">{success}</p>}

        <div className="publish-actions">
          <button className="publish-cancel" onClick={onClose}>Close</button>
          <button className="publish-save" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : visibility === 'private' ? 'Unpublish' : 'Publish'}
          </button>
        </div>
      </div>
    </div>
  );
}
