import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { tokenStore, toApiError } from '../api/client';
import { login } from '../api/tickets';
import Button from '../components/Button';
import ErrorBanner from '../components/ErrorBanner';

export default function StaffLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [bannerError, setBannerError] = useState('');

  if (tokenStore.get()) {
    return <Navigate to="/staff" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setBannerError('');

    try {
      const res = await login(email.trim(), password);
      tokenStore.set(res.token);
      navigate('/staff', { replace: true });
    } catch (err) {
      const apiErr = toApiError(err);
      if (apiErr.status === 422 && Object.keys(apiErr.fieldErrors).length > 0) {
        setFieldErrors(apiErr.fieldErrors);
      } else if (apiErr.status === 401) {
        setBannerError('Invalid email or password.');
      } else {
        setBannerError(apiErr.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="center-page">
      <div className="card card--auth stack">
        <div>
          <p className="label">Queue</p>
          <h1 className="title" style={{ marginTop: 4 }}>Staff sign in</h1>
        </div>

        <ErrorBanner tone="error" message={bannerError} onDismiss={() => setBannerError('')} />

        <form className="stack" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="staff-email">Email</label>
            <input
              id="staff-email"
              name="email"
              type="email"
              className="input"
              value={email}
              autoFocus
              autoComplete="email"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'staff-email-error' : undefined}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
              }}
            />
            {fieldErrors.email && (
              <span id="staff-email-error" className="field-error">
                {fieldErrors.email}
              </span>
            )}
          </div>

          <div className="field">
            <label htmlFor="staff-password">Password</label>
            <input
              id="staff-password"
              name="password"
              type="password"
              className="input"
              value={password}
              autoComplete="current-password"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'staff-password-error' : undefined}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
              }}
            />
            {fieldErrors.password && (
              <span id="staff-password-error" className="field-error">
                {fieldErrors.password}
              </span>
            )}
          </div>

          <Button type="submit" block loading={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      </div>
    </main>
  );
}
