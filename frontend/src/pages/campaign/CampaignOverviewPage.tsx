import { FormEvent, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ApiError } from '../../api/ApiClient';
import { campaignApi } from '../../api/CampaignApi';
import { CampaignOutletContext } from './CampaignLayout';

export function CampaignOverviewPage() {
  const { campaign, statusInfo, reloadCampaign } = useOutletContext<CampaignOutletContext>();
  const [name, setName] = useState(campaign.name);
  const [description, setDescription] = useState(campaign.description ?? '');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    setName(campaign.name);
    setDescription(campaign.description ?? '');
  }, [campaign.id, campaign.name, campaign.description]);

  const isDirty =
    name.trim() !== campaign.name || description.trim() !== (campaign.description ?? '');

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setSaveError('Campaign name cannot be empty.');
      return;
    }

    setSaving(true);
    setSaveError(null);
    setSavedMsg(null);
    try {
      await campaignApi.update(campaign.id, {
        name: name.trim(),
        description: description.trim() ? description.trim() : null,
      });
      await reloadCampaign();
      setSavedMsg('Changes saved.');
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : 'Failed to update campaign');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setName(campaign.name);
    setDescription(campaign.description ?? '');
    setSaveError(null);
    setSavedMsg(null);
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(campaign.id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard unavailable in non-secure context
    }
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: '1.25rem',
        alignItems: 'start',
      }}
    >
      <section className="card">
        <div style={{ marginBottom: '1rem' }}>
          <h2 className="card-title">Campaign Settings</h2>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
            Update the campaign title or notes for your team.
          </p>
        </div>

        <form onSubmit={handleSave} style={{ display: 'grid', gap: '1rem' }}>
          <div>
            <label htmlFor="edit-name" className="field-label">
              Name
            </label>
            <input
              id="edit-name"
              type="text"
              className="input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSavedMsg(null);
              }}
              disabled={saving}
            />
          </div>

          <div>
            <label htmlFor="edit-desc" className="field-label">
              Description
            </label>
            <textarea
              id="edit-desc"
              className="textarea"
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setSavedMsg(null);
              }}
              placeholder="Optional notes..."
              disabled={saving}
            />
          </div>

          {saveError && <div className="alert-error">{saveError}</div>}
          {savedMsg && <div className="alert-success">{savedMsg}</div>}

          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <button type="submit" className="btn btn-primary" disabled={saving || !isDirty}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            {isDirty && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={handleReset}
                disabled={saving}
              >
                Reset
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="card" style={{ display: 'grid', gap: '1rem' }}>
        <div>
          <h2 className="card-title">Campaign Summary</h2>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
            Current pipeline state and identifiers.
          </p>
        </div>

        <dl
          style={{
            display: 'grid',
            gridTemplateColumns: '130px 1fr',
            gap: '0.625rem 1rem',
            margin: 0,
            fontSize: '0.8125rem',
          }}
        >
          <dt style={{ color: 'var(--text-muted)' }}>Campaign ID</dt>
          <dd style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className="mono" style={{ fontSize: '0.75rem', wordBreak: 'break-all' }}>
              {campaign.id}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleCopyId()}
              style={{ height: '24px', padding: '0 0.5rem' }}
            >
              {copiedId ? 'Copied' : 'Copy'}
            </button>
          </dd>

          <dt style={{ color: 'var(--text-muted)' }}>Status</dt>
          <dd style={{ margin: 0, fontWeight: 500 }}>{campaign.status}</dd>

          <dt style={{ color: 'var(--text-muted)' }}>Current Stage</dt>
          <dd style={{ margin: 0 }}>{campaign.currentStage}</dd>

          <dt style={{ color: 'var(--text-muted)' }}>Processing</dt>
          <dd style={{ margin: 0 }}>{statusInfo?.processing?.status ?? 'IDLE'}</dd>

          <dt style={{ color: 'var(--text-muted)' }}>Created</dt>
          <dd style={{ margin: 0 }}>{new Date(campaign.createdAt).toLocaleString()}</dd>

          <dt style={{ color: 'var(--text-muted)' }}>Last Updated</dt>
          <dd style={{ margin: 0 }}>{new Date(campaign.updatedAt).toLocaleString()}</dd>
        </dl>

        <div
          style={{
            paddingTop: '0.875rem',
            borderTop: '1px solid var(--border-default)',
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <Link to={`/campaigns/${campaign.id}/upload`} className="btn btn-secondary">
            Continue to Upload &rarr;
          </Link>
        </div>
      </section>
    </div>
  );
}
