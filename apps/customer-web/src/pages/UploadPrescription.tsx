import React, { useState, useMemo } from 'react';
import type { NavItem } from '../types';
import {
  FileUp,
  FileText,
  ShieldCheck,
  Check,
  AlertTriangle,
  ArrowRight,
  Eye,
  X,
} from '../components/Icons';

export interface UploadPrescriptionProps {
  prescriptionFile: File | null;
  prescriptionPreviewUrl: string;
  prescriptionNotes: string;
  prescriptionError: string;
  prescriptionIssueDate: string;
  isIssueDateUnconfirmed: boolean;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveFile: () => void;
  onChangeNotes: (notes: string) => void;
  onChangeIssueDate: (date: string) => void;
  onChangeUnconfirmed: (unconfirmed: boolean) => void;
  onNavigate: (nav: NavItem) => void;
}

export const UploadPrescription: React.FC<UploadPrescriptionProps> = ({
  prescriptionFile,
  prescriptionPreviewUrl,
  prescriptionNotes,
  prescriptionError,
  prescriptionIssueDate,
  isIssueDateUnconfirmed,
  onFileSelect,
  onRemoveFile,
  onChangeNotes,
  onChangeIssueDate,
  onChangeUnconfirmed,
  onNavigate,
}) => {
  const [showFullPreview, setShowFullPreview] = useState(false);

  // Requirement 1: Calculate 3-month expiry date from issue date
  const { expiryDate, isExpired, expiryError } = useMemo(() => {
    if (!prescriptionIssueDate) {
      return { expiryDate: null, isExpired: false, expiryError: '' };
    }
    const issue = new Date(prescriptionIssueDate);
    if (isNaN(issue.getTime())) {
      return { expiryDate: null, isExpired: false, expiryError: 'Invalid issue date format' };
    }
    const now = new Date();
    if (issue.getTime() > now.getTime() + 24 * 3600 * 1000) {
      return { expiryDate: null, isExpired: false, expiryError: 'Prescription issue date cannot be in the future.' };
    }
    const exp = new Date(issue);
    exp.setMonth(exp.getMonth() + 3);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const expired = exp.getTime() < todayStart.getTime();
    return {
      expiryDate: exp,
      isExpired: expired,
      expiryError: expired
        ? 'This prescription has expired. Prescriptions older than 3 months cannot be uploaded. Please upload a valid prescription.'
        : '',
    };
  }, [prescriptionIssueDate]);

  const activeError = prescriptionError || expiryError;
  const canProceed = Boolean(prescriptionFile && prescriptionIssueDate && !isExpired && !expiryError);

  return (
    <div style={{ width: '100%', margin: 0 }}>
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Upload Doctor's Prescription</h1>
          <p className="page-subheading">
            Attach a clear digital scan, photo, or PDF prescription for licensed pharmacist verification.
          </p>
        </div>
      </div>

      {/* Requirement 2: Mandatory Medical Prescription Notice */}
      <div
        style={{
          backgroundColor: '#eff6ff',
          border: '1px solid #bfdbfe',
          borderRadius: 12,
          padding: 16,
          marginBottom: 16,
          fontSize: 13,
          color: '#1e40af',
          lineHeight: 1.5,
          display: 'flex',
          alignItems: 'flex-start',
          gap: 12,
        }}
      >
        <ShieldCheck size={20} color="#1d4ed8" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong style={{ display: 'block', marginBottom: 2 }}>Medical Prescription Verification Requirement</strong>
          <span>
            Please upload a valid medical prescription issued by a qualified healthcare professional. Ordinary handwritten papers, personal notes, and unrelated documents are not accepted.
          </span>
        </div>
      </div>

      {/* Drag and Drop Upload Zone */}
      <div
        style={{
          border: '2px dashed #93c5aa',
          borderRadius: 16,
          padding: '36px 24px',
          textAlign: 'center',
          backgroundColor: '#ffffff',
          marginBottom: 18,
          cursor: 'pointer',
          transition: 'all 0.2s ease',
        }}
        onClick={() => document.getElementById('prescriptionFileInput')?.click()}
      >
        <input
          id="prescriptionFileInput"
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          style={{ display: 'none' }}
          onChange={onFileSelect}
        />
        <FileUp size={44} color="var(--color-primary)" style={{ display: 'block', margin: '0 auto 12px' }} />
        <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 600, color: 'var(--color-text-primary)' }}>
          Click or drag doctor prescription here
        </h3>
        <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--color-text-muted)' }}>
          Supports PDF, JPG, PNG or WebP files (up to 10 MB)
        </p>
        <button
          type="button"
          className="btn-primary"
          style={{ width: 'auto', margin: '0 auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <FileUp size={15} />
          <span>Select Prescription File</span>
        </button>
      </div>

      {/* Error Banner */}
      {activeError && (
        <div
          className="error-banner"
          style={{
            marginBottom: 18,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
            padding: '12px 16px',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: 10,
            color: '#b91c1c',
            fontSize: 13,
            lineHeight: 1.45,
          }}
        >
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{activeError}</span>
        </div>
      )}

      {/* Requirement 1: Prescription Issue Date & Validity Calculation */}
      <div
        style={{
          backgroundColor: '#ffffff',
          border: '1px solid var(--color-border)',
          borderRadius: 14,
          padding: 20,
          marginBottom: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' }}>
            1. Prescription Issue Date (Required)
          </h3>
          <span style={{ fontSize: 11, background: '#ecfdf5', color: '#047857', padding: '2px 8px', borderRadius: 4, fontWeight: 600 }}>
            3 Months Validity Rule
          </span>
        </div>
        <p style={{ margin: '0 0 14px', fontSize: 12.5, color: 'var(--color-text-muted)', lineHeight: 1.45 }}>
          Enter the date your prescription was issued by your healthcare provider. MediGo calculates validity as exactly 3 months from this date. The upload date is never used as the prescription issue date.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 16, alignItems: 'start' }}>
          <div>
            <label className="form-label" htmlFor="prescriptionIssueDateInput" style={{ fontSize: 12, fontWeight: 600 }}>
              Prescription Issue Date *
            </label>
            <input
              id="prescriptionIssueDateInput"
              type="date"
              className="form-input"
              max={new Date().toISOString().slice(0, 10)}
              value={prescriptionIssueDate}
              onChange={(e) => onChangeIssueDate(e.target.value)}
              style={{
                width: '100%',
                padding: '9px 12px',
                fontSize: 14,
                borderColor: isExpired ? '#ef4444' : undefined,
              }}
            />
          </div>

          {expiryDate && (
            <div
              style={{
                background: isExpired ? '#fef2f2' : '#f0fdf4',
                border: `1px solid ${isExpired ? '#fca5a5' : '#86efac'}`,
                borderRadius: 10,
                padding: '12px 16px',
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: isExpired ? '#991b1b' : '#166534' }}>
                {isExpired ? 'Status: Prescription Expired' : 'Calculated Expiry Date'}
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: isExpired ? '#dc2626' : '#15803d', marginTop: 2 }}>
                {expiryDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </div>
              <div style={{ fontSize: 11.5, color: isExpired ? '#b91c1c' : '#166534', marginTop: 3 }}>
                {isExpired
                  ? 'Prescriptions older than 3 months cannot be uploaded.'
                  : 'Valid for 3 months from doctor issue date.'}
              </div>
            </div>
          )}
        </div>

        {/* Missing / Unclear Date Checkbox */}
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: 10 }}>
          <input
            type="checkbox"
            id="issueDateUnconfirmedCheckbox"
            checked={isIssueDateUnconfirmed}
            onChange={(e) => onChangeUnconfirmed(e.target.checked)}
            style={{ width: 16, height: 16, cursor: 'pointer', accentColor: 'var(--color-primary)' }}
          />
          <label htmlFor="issueDateUnconfirmedCheckbox" style={{ fontSize: 12.5, color: '#334155', cursor: 'pointer', lineHeight: 1.4 }}>
            The issue date on my prescription is faint, handwritten, or missing. <strong>(Flag for manual pharmacy verification)</strong>
          </label>
        </div>
      </div>

      {/* Requirement 2: Attachment Preview Card */}
      {prescriptionFile && (
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid var(--color-border)',
            borderRadius: 14,
            padding: 18,
            marginBottom: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              {prescriptionPreviewUrl ? (
                <img
                  src={prescriptionPreviewUrl}
                  alt="Rx Preview Thumbnail"
                  style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--color-border)', cursor: 'pointer' }}
                  onClick={() => setShowFullPreview(true)}
                />
              ) : (
                <div
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 8,
                    backgroundColor: 'var(--color-primary-light)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--color-primary)',
                  }}
                >
                  <FileText size={30} />
                </div>
              )}
              <div>
                <strong style={{ fontSize: 14.5, color: 'var(--color-text-primary)' }}>{prescriptionFile.name}</strong>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 3, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>{(prescriptionFile.size / 1024).toFixed(1)} KB · {prescriptionFile.type || 'Document'}</span>
                  <span>•</span>
                  <Check size={12} color="#15803d" />
                  <span style={{ color: '#15803d', fontWeight: 600 }}>Ready for manual pharmacy review</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn-outline"
                style={{ padding: '6px 14px', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                onClick={() => setShowFullPreview(true)}
              >
                <Eye size={13} />
                <span>Check Preview</span>
              </button>
              <button
                type="button"
                style={{ background: 'none', border: 'none', color: 'var(--color-danger)', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}
                onClick={onRemoveFile}
              >
                Remove
              </button>
            </div>
          </div>

          <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #f1f5f9', fontSize: 12, color: '#64748b', lineHeight: 1.45 }}>
            <em>Preview notice:</em> Please verify that doctor details, patient name, and medicines are legible before proceeding. MediGo does not use AI or automated OCR to extract details; your original document will be manually examined by the selected pharmacy.
          </div>
        </div>
      )}

      {/* Special Dispensing Notes */}
      <div className="form-group" style={{ marginBottom: 24 }}>
        <label className="form-label">Special Dispensing Notes for Pharmacist (Optional)</label>
        <textarea
          className="form-input"
          rows={3}
          placeholder="e.g. Please deliver for 30 days; call me if specific brand is out of stock…"
          value={prescriptionNotes}
          onChange={(e) => onChangeNotes(e.target.value)}
        />
      </div>

      {/* Action Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <button type="button" className="btn-outline" onClick={() => onNavigate('dashboard')}>
          Cancel
        </button>
        <button
          type="button"
          className="btn-primary"
          style={{ width: 'auto', padding: '10px 24px', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          disabled={!canProceed}
          onClick={() => onNavigate('request-review')}
        >
          <span>Proceed to Request Review</span>
          <ArrowRight size={14} />
        </button>
      </div>

      {/* Full Size Document Preview Modal */}
      {showFullPreview && prescriptionFile && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 20,
          }}
          onClick={() => setShowFullPreview(false)}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: 16,
              maxWidth: 720,
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ fontSize: 15, color: '#1e293b' }}>Prescription Document Preview</strong>
                <div style={{ fontSize: 12, color: '#64748b' }}>{prescriptionFile.name}</div>
              </div>
              <button
                type="button"
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
                onClick={() => setShowFullPreview(false)}
              >
                <X size={20} color="#64748b" />
              </button>
            </div>

            <div style={{ padding: 20, overflowY: 'auto', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300, background: '#f8fafc' }}>
              {prescriptionPreviewUrl ? (
                <img
                  src={prescriptionPreviewUrl}
                  alt="Full Prescription Preview"
                  style={{ maxWidth: '100%', maxHeight: '65vh', objectFit: 'contain', borderRadius: 8 }}
                />
              ) : (
                <div style={{ textAlign: 'center', padding: 40 }}>
                  <FileText size={48} color="#0284c7" style={{ margin: '0 auto 12px' }} />
                  <strong style={{ display: 'block', fontSize: 15, color: '#0f172a' }}>{prescriptionFile.name}</strong>
                  <span style={{ fontSize: 13, color: '#64748b', display: 'block', marginTop: 4 }}>
                    PDF document ready for upload ({(prescriptionFile.size / 1024).toFixed(1)} KB)
                  </span>
                </div>
              )}
            </div>

            <div style={{ padding: '12px 20px', borderTop: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: '#64748b' }}>
                Issue Date: {prescriptionIssueDate || 'Not specified'} {expiryDate ? `· Valid until: ${expiryDate.toLocaleDateString('en-IN')}` : ''}
              </span>
              <button type="button" className="btn-primary" style={{ padding: '6px 16px', fontSize: 13 }} onClick={() => setShowFullPreview(false)}>
                Done Checking
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UploadPrescription;
