import { CloseIcon } from './Icons';

export default function ErrorBanner({ tone = 'error', message, onDismiss }) {
  if (!message) return null;

  return (
    <div className={`banner banner--${tone}`} role="alert">
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          className="btn--icon"
          onClick={onDismiss}
          aria-label="Dismiss message"
        >
          <CloseIcon />
        </button>
      )}
    </div>
  );
}
