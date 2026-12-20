import { useEffect, useState } from 'react';
import { toApiError } from '../api/client';
import { registerStaff } from '../api/tickets';
import Button from './Button';
import ErrorBanner from './ErrorBanner';
import { CloseIcon } from './Icons';

export default function AddStaffModal({ onClose, onCreated }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [bannerError, setBannerError] = useState('');

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, submitting]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setBannerError('');

    try {
      const res = await registerStaff(name.trim(), email.trim(), password);
      onCreated(res.user);
    } catch (err) {
      const apiErr = toApiError(err);
      if (apiErr.status === 422 && Object.keys(apiErr.fieldErrors).length > 0) {
        setFieldErrors(apiErr.fieldErrors);
      } else if (apiErr.status !== 401) {
        setBannerError(apiErr.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-staff-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="modal stack">
        <div className="card__top">
          <div>
            <p className="label">Admin Only</p>
            <h2 id="add-staff-title" className="title" style={{ marginTop: 2, fontSize: 20 }}>
              Add staff account
            </h2>
          </div>
          <button
            type="button"
            className="btn--icon"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
          >
            <CloseIcon />
          </button>
        </div>

        <ErrorBanner tone="error" message={bannerError} onDismiss={() => setBannerError('')} />

        <form className="stack" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="new-staff-name">Name</label>
            <input
              id="new-staff-name"
              type="text"
              className="input"
              value={name}
              maxLength={100}
              autoFocus
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? 'new-staff-name-error' : undefined}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: '' }));
              }}
            />
            {fieldErrors.name && (
              <span id="new-staff-name-error" className="field-error">
                {fieldErrors.name}
              </span>
            )}
          </div>

          <div className="field">
            <label htmlFor="new-staff-email">Email</label>
            <input
              id="new-staff-email"
              type="email"
              className="input"
              value={email}
              autoComplete="off"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'new-staff-email-error' : undefined}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
              }}
            />
            {fieldErrors.email && (
              <span id="new-staff-email-error" className="field-error">
                {fieldErrors.email}
              </span>
            )}
          </div>

          <div className="field">
            <label htmlFor="new-staff-password">Password (min 8 chars)</label>
            <input
              id="new-staff-password"
              type="password"
              className="input"
              value={password}
              autoComplete="new-password"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'new-staff-password-error' : undefined}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
              }}
            />
            {fieldErrors.password && (
              <span id="new-staff-password-error" className="field-error">
                {fieldErrors.password}
              </span>
            )}
          </div>

          <div className="actions" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
            <Button variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {submitting ? 'Creating…' : 'Create staff'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
