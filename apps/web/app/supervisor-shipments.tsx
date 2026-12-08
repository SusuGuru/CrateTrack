import { Plus, ScanLine } from 'lucide-react';
import { allowed, receiveRoles, timeText, titleCase, type Actor, type Shipment } from './data';

type Direction = 'incoming' | 'outgoing';
type Entry = { shipment: Shipment; direction: Direction };

const priority: Record<Direction, Record<string, number>> = {
  incoming: { PARTIALLY_RECEIVED: 0, DISPATCHED: 1, RECEIVED: 2 },
  outgoing: { DISPATCHED: 0, PARTIALLY_RECEIVED: 1, RECEIVED: 2, DRAFT: 3 },
};

function status(entry: Entry) {
  const { shipment, direction } = entry;
  const statuses: Record<string, [string, string]> = {
    DISPATCHED: direction === 'incoming' ? ['Awaiting receipt', 'warning'] : ['In transit', 'neutral'],
    PARTIALLY_RECEIVED: ['Partially received', 'warning'],
    RECEIVED: ['Awaiting reconciliation', 'warning'],
    RECONCILED: ['Completed / Reconciled', 'positive'],
    DRAFT: ['Draft', 'neutral'],
  };
  return statuses[shipment.state] ?? [titleCase(shipment.state), 'neutral'];
}

export function SupervisorShipments({ actor, shipments, onOpen, onScan, onNewReturn, canStartReturn }: {
  actor: Actor;
  shipments: Shipment[];
  onOpen: (shipment: Shipment) => void;
  onScan: (shipment: Shipment) => void;
  onNewReturn?: () => void;
  canStartReturn: boolean;
}) {
  const fieldSites = new Set(actor.grants.filter(grant => grant.role === 'FIELD_SUPERVISOR').map(grant => grant.locationId));
  const incoming: Entry[] = [];
  const outgoing: Entry[] = [];
  const completed: Entry[] = [];

  for (const shipment of shipments) {
    if (shipment.recipientId === actor.id && fieldSites.has(shipment.destinationId) && shipment.state !== 'DRAFT') {
      (shipment.state === 'RECONCILED' ? completed : incoming).push({ shipment, direction: 'incoming' });
    } else if (shipment.plannerId === actor.id && fieldSites.has(shipment.originId) && shipment.purpose === 'RETURN' &&
      /^(shop|warehouse)$/i.test(shipment.destination.kind)) {
      (shipment.state === 'RECONCILED' ? completed : outgoing).push({ shipment, direction: 'outgoing' });
    }
  }

  const newestFirst = (left: Entry, right: Entry) =>
    (right.shipment.dispatchedAt ?? '').localeCompare(left.shipment.dispatchedAt ?? '');
  const operationalOrder = (left: Entry, right: Entry) =>
    (priority[left.direction][left.shipment.state] ?? 4) - (priority[right.direction][right.shipment.state] ?? 4) ||
    newestFirst(left, right);

  const sections = [
    { id: 'incoming', title: 'Incoming shipments — Receive from FarmMate shop', entries: incoming.sort(operationalOrder),
      empty: 'No incoming shipments are assigned to you for receipt or reconciliation.' },
    { id: 'outgoing', title: 'Outgoing shipments — Returned to FarmMate warehouse', entries: outgoing.sort(operationalOrder),
      empty: 'No warehouse returns are in progress. Start a return when filled crates are ready.' },
    { id: 'completed', title: 'Completed shipments', entries: completed.sort(newestFirst),
      empty: 'Reconciled incoming shipments and warehouse returns will appear here.' },
  ];

  return <div className="stack">
    {sections.map(section => <section className="panel" key={section.id} aria-labelledby={'shipments-' + section.id}>
      <div className="section-head">
        <h2 id={'shipments-' + section.id}>{section.title}</h2>
        {section.id === 'outgoing' && onNewReturn && <button className="button primary" disabled={!canStartReturn} onClick={onNewReturn}>
          <Plus size={18} /> New return to shop
        </button>}
      </div>
      {section.entries.length ? <ul className="shipment-cards">
        {section.entries.map(entry => {
          const { direction, shipment } = entry;
          const [label, tone] = status(entry);
          const received = shipment.items.filter(item => item.receivedAt).length;
          const outstanding = shipment.items.filter(item => item.active && !item.receivedAt).length;
          const canScan = direction === 'incoming' && ['DISPATCHED', 'PARTIALLY_RECEIVED'].includes(shipment.state) &&
            allowed(actor, shipment.destinationId, receiveRoles);
          return <li className="shipment-card" key={shipment.id}>
            <div className="shipment-card-heading">
              <h3>{shipment.reference}</h3><span className={'pill ' + tone}>{label}</span>
            </div>
            <p>{direction === 'incoming' ? 'From ' + shipment.origin.name : 'To ' + shipment.destination.name}</p>
            <small>{shipment.dispatchedAt ? <>Dispatched <time dateTime={shipment.dispatchedAt}>{timeText(shipment.dispatchedAt)}</time></> : 'Dispatch pending'}</small>
            <dl className="shipment-counts">
              <div><dt>Expected</dt><dd>{shipment.items.length}</dd></div>
              <div><dt>Received</dt><dd>{received}</dd></div>
              <div><dt>Outstanding</dt><dd>{outstanding}</dd></div>
            </dl>
            <div className="actions">
              {canScan && <button className="button primary" onClick={() => onScan(shipment)}><ScanLine size={17} /> Scan receipt</button>}
              <button className="button secondary" aria-label={'Open shipment ' + shipment.reference} onClick={() => onOpen(shipment)}>Open shipment</button>
            </div>
          </li>;
        })}
      </ul> : <p className="empty">{section.empty}</p>}
    </section>)}
  </div>;
}
