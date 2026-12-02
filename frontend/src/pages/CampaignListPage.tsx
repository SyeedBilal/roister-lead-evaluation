import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/ApiClient';
import { Campaign, campaignApi, CampaignStatus } from '../api/CampaignApi';

type StatusFilter = 'ALL' | CampaignStatus;

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PAUSED', label: 'Paused' },
  { value: 'COMPLETED', label: 'Completed' },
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

function formatStage(stage: string): string {
  return stage
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function CampaignListPage() {
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const pageSize = 10;

  const loadCampaigns = useCallback(async (targetPage: number) => {
    setLoading(true);
    setError(null);
    try {
      const data = await campaignApi.list(targetPage, pageSize);
      setCampaigns(data.items);
      setTotalPages(data.pagination.totalPages);
      setTotalItems(data.pagination.totalItems);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to load campaigns';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCampaigns(page);
  }, [page, loadCampaigns]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !creating) {
        setModalOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, creating]);

  const filteredCampaigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return campaigns.filter((c) => {
      const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.description && c.description.toLowerCase().includes(q));
      return matchesStatus && matchesQuery;
    });
  }, [campaigns, searchQuery, statusFilter]);

  const openCreateModal = () => {
    setCreateError(null);
    setModalOpen(true);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setCreateError('Campaign name is required.');
      return;
    }

    setCreating(true);
    setCreateError(null);
    try {
      const created = await campaignApi.create({
        name: name.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
      });
      setName('');
      setDescription('');
      setModalOpen(false);
      navigate(`/campaigns/${created.id}`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to create campaign';
      setCreateError(msg);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div>
      <div className="section-header">
        <div>
          <h1 className="page-title">Campaigns</h1>
          <p className="page-subtitle">
            Manage lead qualification runs, upload CSVs and ICP criteria, and export qualified lists.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          + New Campaign
        </button>
      </div>

      <section className="card" style={{ padding: '1.25rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
            marginBottom: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <input
              type="search"
              className="input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by name or notes..."
              aria-label="Filter campaigns"
              style={{ width: '240px', height: '34px' }}
            />

            <div className="tabs" role="tablist" aria-label="Filter by status">
              {STATUS_FILTERS.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === tab.value}
                  className={`tab-btn${statusFilter === tab.value ? ' active' : ''}`}
                  onClick={() => setStatusFilter(tab.value)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
              {totalItems} {totalItems === 1 ? 'campaign' : 'campaigns'}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void loadCampaigns(page)}
              disabled={loading}
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        {loading && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Status</th>
                  <th>Stage</th>
                  <th>Created</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {[1, 2, 3].map((row) => (
                  <tr key={row}>
                    <td>
                      <div className="skeleton" style={{ width: '180px' }} />
                    </td>
                    <td>
                      <div className="skeleton" style={{ width: '72px' }} />
                    </td>
                    <td>
                      <div className="skeleton" style={{ width: '110px' }} />
                    </td>
                    <td>
                      <div className="skeleton" style={{ width: '130px' }} />
                    </td>
                    <td>
                      <div className="skeleton" style={{ width: '48px', marginLeft: 'auto' }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && error && <div className="alert-error">{error}</div>}

        {!loading && !error && campaigns.length === 0 && (
          <div
            style={{
              textAlign: 'center',
              padding: '3rem 1rem',
              border: '1px dashed var(--border-default)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            <p style={{ margin: 0, fontWeight: 500, color: 'var(--text-primary)' }}>
              No campaigns yet
            </p>
            <p style={{ margin: '0.375rem 0 1rem', fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
              Create your first lead qualification campaign to upload a CSV and ICP document.
            </p>
            <button type="button" className="btn btn-primary" onClick={openCreateModal}>
              + Create Campaign
            </button>
          </div>
        )}

        {!loading && !error && campaigns.length > 0 && filteredCampaigns.length === 0 && (
          <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-muted)' }}>
            No campaigns match your current filter.{' '}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('ALL');
              }}
            >
              Clear filters
            </button>
          </div>
        )}

        {!loading && !error && filteredCampaigns.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Campaign</th>
                    <th>Status</th>
                    <th>Stage</th>
                    <th>Created</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCampaigns.map((c) => (
                    <tr
                      key={c.id}
                      className="clickable-row"
                      onClick={() => navigate(`/campaigns/${c.id}`)}
                    >
                      <td>
                        <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{c.name}</div>
                        {c.description && (
                          <div
                            style={{
                              fontSize: '0.8125rem',
                              color: 'var(--text-muted)',
                              marginTop: '0.125rem',
                              maxWidth: '420px',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {c.description}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="badge">
                          <span className={`status-dot ${getStatusDotClass(c.status)}`} />
                          {c.status}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
                        {formatStage(c.currentStage)}
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>
                        {new Date(c.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>
                      <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                        <Link
                          to={`/campaigns/${c.id}`}
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          Open &rarr;
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: '1rem',
                }}
              >
                <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                  Page {page} of {totalPages}
                </span>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {modalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (!creating) setModalOpen(false);
          }}
        >
          <div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-campaign-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1rem',
              }}
            >
              <h2 id="create-campaign-title" className="card-title" style={{ fontSize: '1.0625rem' }}>
                New Campaign
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setModalOpen(false)}
                disabled={creating}
                aria-label="Close modal"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleCreate} style={{ display: 'grid', gap: '1rem' }}>
              <div>
                <label htmlFor="campaign-name" className="field-label">
                  Campaign Name <span style={{ color: 'var(--status-err-dot)' }}>*</span>
                </label>
                <input
                  id="campaign-name"
                  type="text"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Q1 Enterprise SaaS Outbound"
                  disabled={creating}
                  autoFocus
                />
              </div>

              <div>
                <label htmlFor="campaign-desc" className="field-label">
                  Description
                </label>
                <textarea
                  id="campaign-desc"
                  className="textarea"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional notes about target segment or ICP..."
                  rows={3}
                  disabled={creating}
                />
              </div>

              {createError && <div className="alert-error">{createError}</div>}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.25rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setModalOpen(false)}
                  disabled={creating}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? 'Creating...' : 'Create Campaign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
