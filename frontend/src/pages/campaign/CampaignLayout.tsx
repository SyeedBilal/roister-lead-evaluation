import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useParams } from 'react-router-dom';
import { ApiError } from '../../api/ApiClient';
import { Campaign, campaignApi, CampaignStatus, CampaignStatusResponse } from '../../api/CampaignApi';

export interface CampaignOutletContext {
  campaign: Campaign;
  statusInfo: CampaignStatusResponse | null;
  reloadCampaign: () => Promise<void>;
}

const steps = [
  { index: '0', path: 'overview', label: 'Overview' },
  { index: '1', path: 'upload', label: 'Upload CSV & ICP' },
  { index: '2', path: 'prompts', label: 'Review Prompts' },
  { index: '3', path: 'processing', label: 'Qualification Progress' },
  { index: '4', path: 'results', label: 'Results & Export' },
];

function getStatusDotClass(status: CampaignStatus): string {
  switch (status) {
    case 'ACTIVE':
    case 'COMPLETED':
      return 'status-dot-ok';
    case 'PAUSED':
      return 'status-dot-warn';
    case 'FAILED':
      return 'status-dot-err';
    default:
      return 'status-dot-muted';
  }
}

export function CampaignLayout() {
  const { id } = useParams<{ id: string }>();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [statusInfo, setStatusInfo] = useState<CampaignStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCampaign = useCallback(async () => {
    if (!id) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [details, status] = await Promise.all([
        campaignApi.getById(id),
        campaignApi.getStatus(id),
      ]);
      setCampaign(details);
      setStatusInfo(status);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to load campaign';
      setError(msg);
      setCampaign(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadCampaign();
  }, [loadCampaign]);

  if (loading) {
    return (
      <div className="card" style={{ display: 'grid', gap: '0.75rem' }}>
        <div className="skeleton" style={{ width: '140px', height: '12px' }} />
        <div className="skeleton" style={{ width: '280px', height: '24px' }} />
        <div className="skeleton" style={{ width: '100%', height: '38px', marginTop: '0.5rem' }} />
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="card">
        <h2 className="card-title" style={{ marginBottom: '0.5rem' }}>
          Campaign Unavailable
        </h2>
        <div className="alert-error" style={{ marginBottom: '1rem' }}>
          {error ?? 'Campaign not found'}
        </div>
        <Link to="/campaigns" className="btn btn-secondary btn-sm">
          &larr; Back to Campaigns
        </Link>
      </div>
    );
  }

  const activeStatus = statusInfo?.status ?? campaign.status;
  const activeStage = statusInfo?.currentStage ?? campaign.currentStage;

  return (
    <div>
      <div style={{ marginBottom: '1.25rem' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.375rem',
            fontSize: '0.8125rem',
            color: 'var(--text-muted)',
            marginBottom: '0.5rem',
          }}
        >
          <Link to="/campaigns" style={{ color: 'var(--text-secondary)' }}>
            Campaigns
          </Link>
          <span>/</span>
          <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{campaign.name}</span>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h1 className="page-title">{campaign.name}</h1>
            {campaign.description && <p className="page-subtitle">{campaign.description}</p>}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className="badge">
              <span className={`status-dot ${getStatusDotClass(activeStatus)}`} />
              {activeStatus}
            </span>
            <span className="badge">{activeStage.replace(/_/g, ' ')}</span>
          </div>
        </div>
      </div>

      <nav className="stepper" aria-label="Campaign workflow steps">
        {steps.map((step) => (
          <NavLink
            key={step.path}
            to={`/campaigns/${campaign.id}/${step.path}`}
            className={({ isActive }) => (isActive ? 'active' : undefined)}
          >
            <span className="step-index">{step.index}</span>
            <span>{step.label}</span>
          </NavLink>
        ))}
      </nav>

      <Outlet
        context={
          { campaign, statusInfo, reloadCampaign: loadCampaign } satisfies CampaignOutletContext
        }
      />
    </div>
  );
}
