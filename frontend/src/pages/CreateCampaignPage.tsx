import { DragEvent, FormEvent, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/ApiClient';
import { campaignApi } from '../api/CampaignApi';
import { DirectUploadProgress, uploadFileDirectly } from '../utils/directUpload';

export function CreateCampaignPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [csvDragging, setCsvDragging] = useState(false);
  const [pdfDragging, setPdfDragging] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [csvProgress, setCsvProgress] = useState<DirectUploadProgress | null>(null);
  const [pdfProgress, setPdfProgress] = useState<DirectUploadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const csvInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const handleSelectCsv = (file: File | null) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Leads file must be a .csv file.');
      return;
    }
    setError(null);
    setCsvFile(file);
  };

  const handleSelectPdf = (file: File | null) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('ICP document must be a .pdf file.');
      return;
    }
    setError(null);
    setPdfFile(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Campaign name is required.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      setStatusMessage('Creating campaign...');
      const campaign = await campaignApi.create({ name: name.trim() });

      if (csvFile) {
        setStatusMessage(`Uploading ${csvFile.name}...`);
        await uploadFileDirectly(campaign.id, 'LEADS_CSV', csvFile, (p) => setCsvProgress(p));
      }

      if (pdfFile) {
        setStatusMessage(`Uploading ${pdfFile.name}...`);
        await uploadFileDirectly(campaign.id, 'ICP_PDF', pdfFile, (p) => setPdfProgress(p));
      }

      if (csvFile || pdfFile) {
        navigate(`/campaigns/${campaign.id}/processing`);
      } else {
        navigate(`/campaigns/${campaign.id}/upload`);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : (err as Error).message || 'Failed to create campaign');
      setStatusMessage(null);
    } finally {
      setSubmitting(false);
    }
  };

  const onDropCsv = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setCsvDragging(false);
    handleSelectCsv(e.dataTransfer.files[0] ?? null);
  };

  const onDropPdf = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setPdfDragging(false);
    handleSelectPdf(e.dataTransfer.files[0] ?? null);
  };

  return (
    <div style={{ maxWidth: '680px', display: 'grid', gap: '1.25rem' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.375rem', fontWeight: 600 }}>Create Campaign</h1>
        <p style={{ margin: '0.25rem 0 0', fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Name your campaign and upload your leads CSV and Ideal Customer Profile PDF.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card" style={{ display: 'grid', gap: '1.25rem' }}>
        {error && <div className="alert-error">{error}</div>}

        <div>
          <label htmlFor="campaign-name" className="field-label">
            Campaign Name
          </label>
          <input
            id="campaign-name"
            type="text"
            className="input"
            placeholder="e.g. Honeybadger – Tech Companies"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={submitting}
            required
          />
        </div>

        <div>
          <span className="field-label">Upload Leads CSV</span>
          <div
            className={`dropzone${csvDragging ? ' dragging' : ''}${submitting ? ' disabled' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              if (!submitting) setCsvDragging(true);
            }}
            onDragLeave={() => setCsvDragging(false)}
            onDrop={onDropCsv}
            onClick={() => !submitting && csvInputRef.current?.click()}
          >
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              style={{ display: 'none' }}
              onChange={(e) => handleSelectCsv(e.target.files?.[0] ?? null)}
            />
            {csvFile ? (
              <div>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{csvFile.name}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                  {(csvFile.size / (1024 * 1024)).toFixed(2)} MB &bull; Click to replace
                </div>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  Drag and drop your CSV here, or{' '}
                  <span style={{ color: '#2563eb', fontWeight: 500 }}>choose file</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                  CSV (up to 110 MB)
                </div>
              </div>
            )}
          </div>
          {csvProgress && (
            <div style={{ marginTop: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              Uploading CSV: {csvProgress.percent}%
            </div>
          )}
        </div>

        <div>
          <span className="field-label">Upload ICP (PDF)</span>
          <div
            className={`dropzone${pdfDragging ? ' dragging' : ''}${submitting ? ' disabled' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              if (!submitting) setPdfDragging(true);
            }}
            onDragLeave={() => setPdfDragging(false)}
            onDrop={onDropPdf}
            onClick={() => !submitting && pdfInputRef.current?.click()}
          >
            <input
              ref={pdfInputRef}
              type="file"
              accept=".pdf,application/pdf"
              style={{ display: 'none' }}
              onChange={(e) => handleSelectPdf(e.target.files?.[0] ?? null)}
            />
            {pdfFile ? (
              <div>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{pdfFile.name}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                  {(pdfFile.size / 1024).toFixed(1)} KB &bull; Click to replace
                </div>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  Drag and drop your ICP here, or{' '}
                  <span style={{ color: '#2563eb', fontWeight: 500 }}>choose file</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                  PDF (ICP / Targeting Definition, up to 20 MB)
                </div>
              </div>
            )}
          </div>
          {pdfProgress && (
            <div style={{ marginTop: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              Uploading ICP PDF: {pdfProgress.percent}%
            </div>
          )}
        </div>

        {statusMessage && (
          <div style={{ fontSize: '0.8125rem', color: '#2563eb', fontWeight: 500 }}>
            {statusMessage}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.25rem' }}>
          <Link to="/campaigns" className="btn btn-secondary">
            Cancel
          </Link>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Creating & Uploading...' : 'Create Campaign'}
          </button>
        </div>
      </form>
    </div>
  );
}
