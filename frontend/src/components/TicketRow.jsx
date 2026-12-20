import Button from './Button';
import StatusPill from './StatusPill';
import { formatTime, initials } from '../utils/format';

export default function TicketRow({
  ticket,
  timeField = 'created_at',
  timePrefix = '',
  onSkip,
  busy,
}) {
  const timeStr = formatTime(ticket[timeField]);

  return (
    <div className="row">
      <div className="row__lead">
        <span className="row__number num">#{ticket.ticket_number}</span>
        <span className="avatar" aria-hidden="true">
          {initials(ticket.customer_name)}
        </span>
        <div className="row__meta">
          <span className="row__name">{ticket.customer_name}</span>
          <span className="row__time-mobile num">{timeStr}</span>
        </div>
      </div>

      <div className="row__tail">
        <span className="row__time num">
          {timePrefix}
          {timeStr}
        </span>
        {onSkip ? (
          <Button
            variant="secondary"
            size="small"
            loading={busy === `skip-${ticket.id}`}
            disabled={Boolean(busy)}
            onClick={() => onSkip(ticket.id)}
          >
            Skip
          </Button>
        ) : (
          <StatusPill status={ticket.status} />
        )}
      </div>
    </div>
  );
}
