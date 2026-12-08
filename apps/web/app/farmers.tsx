'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Plus, ScanLine } from 'lucide-react';
import { allowed, api, timeText, titleCase, type Crate, type FarmerAction } from './data';
import type { useWorkspace } from './use-workspace';
import { Scanner } from './scanner';

type Work = ReturnType<typeof useWorkspace>;
type DateRecord = { id: string; createdAt: string };
type FarmerSummary = {
  id: string; name: string; active: boolean; siteId: string; site: { name: string };
  issued: number; returned: number; outstanding: number; openExceptions: number;
  missing: number; damaged: number; disputed: number; lastIssue: string | null; lastReturn: string | null;
};
type Farmer = {
  id: string; name: string; contact: string | null; siteId: string; active: boolean; supervisor: string;
  allocations: { id: string; crate: Pick<Crate, 'id' | 'code' | 'stockState'>; issuedEvent: DateRecord; returnedEvent: DateRecord | null }[];
  events: (DateRecord & { action: FarmerAction; _count: { issued: number; returned: number } })[];
  cases: (DateRecord & { kind: string; crateCode: string | null; evidence: string })[];
};
type Selection = { id: string; scan: string; code: string; state: string };
type Screen = 'profile' | 'register' | 'ISSUE' | 'RETURN' | 'case';
const activityName = (action: FarmerAction) => action === 'ISSUE' ? 'Issue crates to farmer' : 'Receive crates from farmer';

export function FarmerDesk({ work, activeSite, onShipments }: { work: Work; activeSite: string; onShipments: () => void }) {
  const [farmers, setFarmers] = useState<FarmerSummary[]>([]);
  const [farmer, setFarmer] = useState<Farmer | null>(null);
  const [filter, setFilter] = useState('');
  const [screen, setScreen] = useState<Screen>('profile');
  const [selected, setSelected] = useState<Selection[]>([]);
  const [review, setReview] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [rejectedCode, setRejectedCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const actor = work.actor;
  const writable = Boolean(work.online && actor?.csrf && !work.busy);
  const fieldSites = work.data.locations.filter(site => actor && allowed(actor, site.id, ['FIELD_SUPERVISOR']));
  const action = screen === 'ISSUE' || screen === 'RETURN' ? screen : null;
  const outstanding = farmer?.allocations.filter(record => !record.returnedEvent) ?? [];

  useEffect(() => {
    if (!work.online || !actor?.csrf) { setLoading(false); return; }
    let current = true;
    void api<FarmerSummary[]>('/farmers').then(rows => { if (current) setFarmers(rows); })
      .catch(failure => { if (current) setError(failure.message); }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [work.online, actor?.csrf]);

  async function load(farmerId?: string) {
    try {
      const list = await api<FarmerSummary[]>('/farmers');
      setFarmers(list);
      if (farmerId) setFarmer(await api<Farmer>('/farmers/' + farmerId));
      setError('');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not refresh farmers'); }
  }

  function show(next: Screen) {
    setScreen(next);
    setFeedback('');
    setRejectedCode('');
    setSelected([]);
    setReview(false);
  }

  async function scan(input: string) {
    if (!farmer || !action) return;
    const result = await work.capture(input, farmer.siteId, undefined, { farmerId: farmer.id, farmerAction: action });
    if (!result) { setFeedback('Check Activity for synchronization status. Pending scans cannot be confirmed.'); return; }
    if (!result.crate) {
      setRejectedCode(/^[a-z\d][a-z\d-]{2,31}$/i.test(input) ? input : '');
      setFeedback('Crate is not eligible for this farmer and action. It was excluded. Report an exception if needed.');
      return;
    }
    const { id, code, stockState } = result.crate;
    if (selected.some(row => row.id === id)) { setFeedback(code + ' is already selected.'); return; }
    setSelected(rows => rows.some(row => row.id === id) ? rows : [...rows, { id, code, state: stockState, scan: result.id }]);
    setFeedback(code + ' added for review. Custody unchanged.');
  }

  const eligible = new Set(action === 'RETURN' ? outstanding.map(entry => entry.crate.id)
    : work.data.crates.filter(crate => crate.location.id === farmer?.siteId && crate.custodian?.id === actor?.id &&
      !crate.farmer && !crate.items.length && crate.stockState === 'EMPTY').map(crate => crate.id));
  const synced = action && farmer ? work.queue.filter(item => item.farmerId === farmer.id && item.farmerAction === action &&
    item.status === 'ACCEPTED' && item.observationId && item.crateId && eligible.has(item.crateId) && !selected.some(row => row.id === item.crateId)) : [];

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const result = await work.change('/farmers', { name: data.get('name'), site: data.get('site'), contact: data.get('contact') }, 'Farmer registered');
    if (result?.id) { show('profile'); await load(result.id); }
  }

  async function confirm() {
    if (!farmer || !action || !selected.length) return;
    const result = await work.change('/farmers/' + farmer.id + (action === 'ISSUE' ? '/issues' : '/returns'),
      { scans: selected.map(item => item.scan) }, action === 'ISSUE' ? 'Farmer handover confirmed' : 'Farmer return confirmed');
    if (result) { show('profile'); await load(farmer.id); }
  }

  async function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!farmer) return;
    const data = new FormData(event.currentTarget);
    const crateCode = String(data.get('code') ?? '').trim();
    const result = await work.change('/farmers/' + farmer.id + '/cases',
      { kind: data.get('kind'), crateCode: crateCode || undefined, evidence: data.get('evidence') }, 'Farmer exception recorded');
    if (result) { show('profile'); await load(farmer.id); }
  }

  return <div className="stack">
    {error && <p className="notice warning" role="alert">{error}</p>}
    {!work.online && <p className="notice warning">Balances shown here were loaded before disconnecting. Keep this farmer open to capture scans. Confirmations require a connection.</p>}
    {!farmer && screen === 'profile' && <>
      <div className="report-summary">
        <span>{farmers.length} assigned farmers</span><span>{farmers.reduce((n, row) => n + row.outstanding, 0)} outstanding with farmers</span>
        <span>{farmers.reduce((n, row) => n + row.returned, 0)} returned</span><span>{farmers.reduce((n, row) => n + row.openExceptions, 0)} open exceptions</span>
      </div>
      <section className="panel">
        <div className="section-head"><div><h2>Farmers</h2><p>Search your assigned farmers and see what each one still holds.</p></div>
          <div className="actions"><button className="button primary" disabled={!writable || !fieldSites.length} onClick={() => show('register')}><Plus size={18} /> Register farmer</button>
            <button className="button secondary" onClick={onShipments}>Return to shop</button></div></div>
        <label className="stack">Search farmers<input value={filter} onChange={event => setFilter(event.target.value)} /></label>
        <div className="record-list">{farmers.filter(item => (item.name + ' ' + item.site.name + ' ' + item.id).toLowerCase().includes(filter.trim().toLowerCase())).map(item =>
          <button className="record" key={item.id} disabled={!work.online} onClick={() => load(item.id)}>
            <span className="record-main"><strong>{item.name}</strong><small>{item.site.name} · {item.active ? 'Active' : 'Inactive'}</small>
              {item.lastIssue && <small>Last handover {timeText(item.lastIssue)}</small>}</span>
            <span className="pill neutral">{item.outstanding} outstanding</span></button>)}</div>
        {loading && <p className="empty" role="status">Loading farmers…</p>}
        {!loading && !farmers.length && <p className="empty">No assigned farmers are available.</p>}
      </section>
      {farmers.some(item => item.lastIssue) && <section className="panel"><h2>Recent farmer handovers</h2>
        <ul className="manifest">{farmers.filter(item => item.lastIssue)
          .sort((left, right) => right.lastIssue!.localeCompare(left.lastIssue!)).slice(0, 5).map(item =>
            <li key={item.id}><strong>{item.name}</strong><span>Issued {timeText(item.lastIssue!)}</span>
              {item.lastReturn && <span>Last return {timeText(item.lastReturn)}</span>}</li>)}</ul>
      </section>}
    </>}
    {screen === 'register' && <section className="panel">
      <div className="section-head"><h2>Register farmer</h2><button className="button secondary" onClick={() => show('profile')}>Back to farmers</button></div>
      <form className="stack" onSubmit={register}>
        <label>Full name<input name="name" required maxLength={80} /></label>
        <label>Contact number (optional)<input name="contact" type="tel" maxLength={48} /></label>
        <label>Operating location<select name="site" defaultValue={fieldSites.find(site => site.id === activeSite)?.id ?? fieldSites[0]?.id}>
          {fieldSites.map(site => <option key={site.id} value={site.id}>{site.name}</option>)}</select></label>
        <button className="button primary" disabled={!writable || !fieldSites.length}>Save farmer</button>
      </form>
    </section>}
    {farmer && screen === 'profile' && <section className="panel stack">
      <div className="section-head"><div><h2>{farmer.name}</h2><p>{fieldSites.find(site => site.id === farmer.siteId)?.name} · {farmer.active ? 'Active' : 'Inactive'}</p></div>
        <button className="button secondary" onClick={() => { setFarmer(null); show('profile'); }}>Back to farmers</button></div>
      <p>Farmer ID <span className="monospace">{farmer.id}</span></p>
      <p>Assigned supervisor: {farmer.supervisor}{farmer.contact ? ' · ' + farmer.contact : ''}</p>
      <div className="report-summary"><span>{farmer.allocations.length} issued</span><span>{farmer.allocations.length - outstanding.length} returned</span>
        <span>{outstanding.length} outstanding</span>{(['MISSING', 'DAMAGED', 'DISPUTED'] as const).map(kind => <span key={kind}>
          {new Set(farmer.cases.filter(item => item.kind === kind).map(item => item.crateCode ?? item.id)).size} {kind.toLowerCase()}</span>)}</div>
      <div className="actions"><button className="button primary" disabled={!farmer.active} onClick={() => show('ISSUE')}>Issue crates to farmer</button>
        <button className="button secondary" disabled={!farmer.active} onClick={() => show('RETURN')}>Receive crates from farmer</button>
        <button className="button secondary" disabled={!writable} onClick={() => show('case')}>Report farmer exception</button>
        <button className="button secondary" disabled={!writable || (farmer.active && outstanding.length > 0)} onClick={async () => {
          if (await work.change('/farmers/' + farmer.id + '/status', { active: !farmer.active }, 'Farmer status updated', 'PUT')) await load(farmer.id);
        }}>{farmer.active ? 'Deactivate farmer' : 'Activate farmer'}</button></div>
      <h3>Outstanding crate identities</h3>
      {outstanding.length ? <ul className="manifest">{outstanding.map(item => <li key={item.id}><strong>{item.crate.code}</strong><span>Issued {timeText(item.issuedEvent.createdAt)}</span></li>)}</ul>
        : <p>No crates outstanding.</p>}
      <h3>Farmer transaction history</h3>
      {farmer.events.length ? <ul className="manifest">{farmer.events.map(event => <li key={event.id}>
        <div><strong>{event.action === 'ISSUE' ? 'Handover to farmer' : 'Return from farmer'}</strong><br />
          <small>{farmer.supervisor} · {timeText(event.createdAt)}</small></div>
        <span>{event._count.issued + event._count.returned} crates</span>
      </li>)}</ul> : <p>No confirmed transactions.</p>}
      <h3>Previous returns</h3>
      <ul className="manifest">{farmer.allocations.filter(item => item.returnedEvent).map(item => <li key={item.id}>
        <strong>{item.crate.code}</strong><span>{timeText(item.returnedEvent!.createdAt)}</span></li>)}</ul>
      <h3>Farmer exceptions and disputes</h3>
      {farmer.cases.length ? <ul className="manifest">{farmer.cases.map(item => <li key={item.id}>
        <div><strong>{titleCase(item.kind)}{item.crateCode ? ' · ' + item.crateCode : ''}</strong><p>{item.evidence}</p></div>
        <small>{timeText(item.createdAt)}</small></li>)}</ul> : <p>No farmer exceptions recorded.</p>}
    </section>}
    {farmer && action && <section className="panel stack">
      <div className="section-head"><div><h2>{activityName(action)}</h2><p>{farmer.name} · {outstanding.length} currently outstanding</p></div>
        <button className="button secondary" onClick={() => show('profile')}>Back to farmer</button></div>
      {action === 'RETURN' && <p>Outstanding: {outstanding.map(item => item.crate.code).join(', ') || 'None'}</p>}
      {!review && <Scanner unavailable={!farmer.active} onScan={scan} />}
      {feedback && <p className="notice positive" role="status">{feedback}</p>}
      {synced.length > 0 && !review && <button className="button secondary" onClick={() => {
        const merged = new Map(selected.map(item => [item.id, item]));
        for (const item of synced) if (item.crateId && item.observationId && item.code) merged.set(item.crateId,
          { id: item.crateId, scan: item.observationId, code: item.code, state: 'Synced observation' });
        setSelected([...merged.values()]);
      }}>Add synchronized scans</button>}
      <h3>{selected.length} distinct crates selected</h3>
      <ul className="manifest">{selected.map(item => <li key={item.id}><strong>{item.code}</strong><span>{titleCase(item.state)}</span>
        <button className="button quiet" onClick={() => setSelected(rows => rows.filter(row => row !== item))}>Remove {item.code}</button></li>)}</ul>
      <div className="actions">
        {review ? <><button className="button primary" disabled={!writable || !selected.length} onClick={confirm}>{action === 'ISSUE' ? 'Confirm farmer handover' : 'Confirm farmer return'}</button>
          <button className="button secondary" onClick={() => setReview(false)}>Back to scanning</button></>
          : <button className="button primary" disabled={!selected.length} onClick={() => setReview(true)}>Review farmer crates</button>}
        <button className="button secondary" disabled={!writable} onClick={() => setScreen('case')}>Report farmer exception</button>
      </div>
    </section>}
    {farmer && screen === 'case' && <section className="panel"><div className="section-head"><h2>Report farmer exception</h2>
      <button className="button secondary" onClick={() => show('profile')}>Back to farmer</button></div>
      <form className="stack" onSubmit={report}>
        <p>{farmer.name} · An exception records evidence. Custody remains unchanged.</p>
        <label>Exception type<select name="kind" defaultValue="UNEXPECTED">{['MISSING', 'UNEXPECTED', 'DAMAGED', 'DISPUTED'].map(kind => <option key={kind} value={kind}>{titleCase(kind)}</option>)}</select></label>
        <label>Crate code<input name="code" defaultValue={rejectedCode} maxLength={32} /></label>
        <label>Evidence<textarea name="evidence" minLength={3} maxLength={1000} required /></label>
        <button className="button primary" disabled={!writable}>Save farmer exception</button>
      </form>
    </section>}
  </div>;
}
