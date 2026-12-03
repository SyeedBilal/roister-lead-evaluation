import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { ApiError } from '../../api/ApiClient';
import { analyticsApi, CampaignAnalytics } from '../../api/AnalyticsApi';
import { campaignApi } from '../../api/CampaignApi';
import { CampaignOutletContext } from './CampaignLayout';

export function CampaignOverviewPage() {
  const navigate = useNavigate();
  const { campaign, reloadCampaign } = useOutletContext<CampaignOutletContext>();
  const [analytics, setAnalytics] = useState<CampaignAnalytics | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  const [name, setName] = useState(campaign.name);
  const [description, setDescription] = useState(campaign.description ?? '');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    try {
      const data = await analyticsApi.getAnalytics(campaign.id);
      setAnalytics(data);
      setAnalyticsError(null);
    } catch (err) {
      setAnalyticsError(err instanceof ApiError ? err.message : 'Failed to load analytics');
    } finally {
      setAnalyticsLoading(false);
    }
  }, [campaign.id]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    if (campaign.status !== 'ACTIVE') return;
    const timer = window.setInterval(() => {
      void loadAnalytics();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [campaign.status, loadAnalytics]);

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

  const handleDeleteCampaign = async () => {
    const confirmed = window.confirm(
      `Delete campaign "${campaign.name}"? This permanently removes all leads, companies, prompts, and exports.`,
    );
    if (!confirmed) return;

    setDeleting(true);
    setSaveError(null);
    try {
      await campaignApi.remove(campaign.id);
      navigate('/campaigns');
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : 'Failed to delete campaign');
      setDeleting(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      {analyticsError && <div className="alert-error">{analyticsError}</div>}

      {analyticsLoading && !analytics ? (
        <div className="card">
          <div className="skeleton" style={{ width: '100%', height: '140px' }} />
        </div>
      ) : (
        analytics && (
          <>
            {/* Top 4 KPI Cards */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '0.875rem',
              }}
            >
              <div className="card" style={{ padding: '1rem' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Imported</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>
                  {analytics.totalImportedLeads.toLocaleString()}
                </div>
              </div>

              <div className="card" style={{ padding: '1rem' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Unique Companies</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>
                  {analytics.uniqueCompaniesIdentified.toLocaleString()}
                </div>
              </div>

              <div className="card" style={{ padding: '1rem' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Company Fit</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>
                  {analytics.leadsPassingCompanyFit.toLocaleString()}
                </div>
              </div>

              <div className="card" style={{ padding: '1rem' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Title Fit</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>
                  {analytics.leadsPassingTitleFit.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Second 3 KPI Cards */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '0.875rem',
              }}
            >
              <div className="card" style={{ padding: '1rem' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Dropped – Personal Email
                </div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>
                  {analytics.personalEmailDrops.toLocaleString()}
                </div>
              </div>

              <div className="card" style={{ padding: '1rem' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Dropped – Domain Mismatch
                </div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>
                  {analytics.domainMismatchDrops.toLocaleString()}
                </div>
              </div>

              <div
                className="card"
                style={{
                  padding: '1rem',
                  background: '#f0fdf4',
                  borderColor: '#bbf7d0',
                }}
              >
                <div style={{ fontSize: '0.75rem', color: '#166534', fontWeight: 500 }}>
                  Final Qualified Leads
                </div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#14532d' }}>
                  {analytics.finalQualifiedLeads.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Processing Breakdown */}
            <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div
                style={{
                  padding: '0.875rem 1.25rem',
                  borderBottom: '1px solid var(--border-default)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <h2 className="card-title">Processing Breakdown</h2>
                <Link to={`/campaigns/${campaign.id}/results`} className="btn btn-secondary btn-sm">
                  View Leads &rarr;
                </Link>
              </div>
              <table className="table">
                <tbody>
                  <tr>
                    <td>Blank emails (dropped)</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>
                      {analytics.blankEmailDrops.toLocaleString()}
                    </td>
                  </tr>
                  <tr>
                    <td>Malformed emails (dropped)</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>
                      {analytics.malformedEmailDrops.toLocaleString()}
                    </td>
                  </tr>
                  <tr>
                    <td>Duplicate emails (dropped)</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>
                      {analytics.duplicateEmailDrops.toLocaleString()}
                    </td>
                  </tr>
                  <tr>
                    <td>Company no fit (unique companies)</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>
                      {analytics.companyNoFitCount.toLocaleString()}
                    </td>
                  </tr>
                  <tr>
                    <td>Title no fit (unique titles)</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>
                      {analytics.titleNoFitCount.toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>
          </>
        )
      )}

      {/* Campaign Settings */}
      <section className="card">
        <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>
          Campaign Settings
        </h2>
        <form onSubmit={handleSave} style={{ display: 'grid', gap: '0.875rem', maxWidth: '520px' }}>
          <div>
            <label htmlFor="edit-name" className="field-label">
              Name
            </label>
            <input
              id="edit-name"
              type="text"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="edit-description" className="field-label">
              Description
            </label>
            <textarea
              id="edit-description"
              className="input"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{ height: 'auto', padding: '0.5rem 0.75rem' }}
            />
          </div>
          {saveError && <div className="alert-error">{saveError}</div>}
          {savedMsg && <div className="alert-success">{savedMsg}</div>}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={!isDirty || saving || deleting}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleDeleteCampaign()}
              disabled={deleting || saving}
              style={{ color: '#dc2626', borderColor: '#fecaca' }}
            >
              {deleting ? 'Deleting...' : 'Delete Campaign'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
