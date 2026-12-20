export default function LiveDot({ offline = false }) {
  return (
    <span className={`live ${offline ? 'live--offline' : ''}`}>
      <span className="live__dot" aria-hidden="true" />
      <span>{offline ? 'Reconnecting…' : 'Live'}</span>
    </span>
  );
}
