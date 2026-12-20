import Button from './Button';
import { formatTime } from '../utils/format';

export default function TicketRow({ ticket, timeField = 'created_at', onSkip, busy }) {
  return (
    <div className="row">
      <span className="row__number num">#{ticket.ticket_number}</span>
      <span className="row__name">{ticket.customer_name}</span>
      <span className="row__time num">{formatTime(ticket[timeField])}</span>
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
        <span />
      )}
    </div>
  );
}
