'use client';

import { Activity, Archive, ArrowRight, Boxes, CheckCircle2, CircleAlert, ClipboardList, House, LogOut, MapPin,
  Plus, Printer, RefreshCw, ScanLine, Search, Shield, Truck, UserRound, UsersRound } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { allowed, api, receiveRoles, registerRoles, scanRoles, timeText, titleCase, writeRoles,
  type Crate, type CrateDetail, type Destination, type Shipment } from './data';
import { Scanner } from './scanner';
import { useWorkspace, type ScanResult } from './use-workspace';
import { FarmerDesk } from './farmers';
import { SupervisorShipments } from './supervisor-shipments';

const desktop = [
  ['home', 'Overview', House], ['inventory', 'Inventory', Boxes], ['shipments', 'Shipments', Truck],
  ['scan', 'Scan crate', ScanLine], ['exceptions', 'Exceptions', CircleAlert], ['activity', 'Activity', Activity],
  ['reports', 'Reports & audit', ClipboardList],
] as const;
const mobile = [desktop[0], desktop[2], desktop[3], desktop[5], ['account', 'Account', UserRound] as const];
const farmerTab = ['farmers', 'Farmers', UsersRound] as const;
type View = typeof desktop[number][0] | 'account' | 'farmers';
type ScanMode = 'lookup' | 'load' | 'receipt' | 'driver';
type Modal = 'register' | 'draft' | 'shipment' | 'crate' | 'label' | 'exception' | 'confirm' | null;
type Confirmation = { title: string; detail: string; action: () => Promise<void> };
const choices = ['MISSING', 'UNEXPECTED', 'DAMAGED', 'DISPUTED', 'DRIVER_SUBSTITUTION'];

function Pill({ value }: { value: string }) {
  const tone = ['REJECTED', 'CONFLICT', 'DAMAGED', 'MISSING', 'UNEXPECTED'].includes(value) ? 'warning'
    : ['DISPATCHED', 'PARTIALLY_RECEIVED', 'PENDING', 'DRAFT'].includes(value) ? 'neutral' : 'positive';
  return <span className={'pill ' + tone}>{value === 'PENDING' ? 'Pending synchronization' : titleCase(value)}</span>;
}

function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="dialog-head"><h2 id="dialog-title">{title}</h2><button className="button secondary" type="button" onClick={onClose}>Close</button></div>
    {children}
  </dialog>;
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

function crateState(crate: Crate) {
  if (crate.inFarmerCustody) return 'Empty issued to farmer';
  if (crate.items.length) return crate.stockState === 'EMPTY' ? 'Empty in transit' : 'Filled in transit';
  if (crate.stockState === 'AWAITING_REVIEW') return 'Filled awaiting shop review';
  if (crate.stockState === 'APPROVED') return 'Filled approved for stock';
  if (crate.stockState === 'FILLED') return 'Filled held at site';
  return /^(shop|warehouse)$/i.test(crate.location.kind) ? 'Empty available at shop' : 'Empty held at site';
}

export function Workspace() {
  const work = useWorkspace();
  const { actor, data, online, busy } = work;
  const [view, setView] = useState<View>('home');
  const [site, setSite] = useState('');
  const [modal, setModal] = useState<Modal>(null);
  const [shipmentId, setShipmentId] = useState('');
  const [shipmentFilter, setShipmentFilter] = useState('ALL');
  const [showStandardShipments, setShowStandardShipments] = useState(false);
  const [filter, setFilter] = useState('');
  const [email, setEmail] = useState('admin@example.test');
  const [password, setPassword] = useState('');
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [draftDestination, setDraftDestination] = useState('');
  const [detail, setDetail] = useState<CrateDetail | null>(null);
  const [label, setLabel] = useState<{ code: string; image: string } | null>(null);
  const [scanMode, setScanMode] = useState<ScanMode>('lookup');
  const [selected, setSelected] = useState<string[]>([]);
  const [lastScan, setLastScan] = useState<ScanResult['crate']>(null);
  const [reviewing, setReviewing] = useState(false);
  const [scanNotice, setScanNotice] = useState('');
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [installPrompt, setInstallPrompt] = useState<(Event & { prompt(): Promise<void> }) | null>(null);
  const activeSite = data.locations.some(location => location.id === site)
    ? site : (data.locations.find(location => location.kind === 'Warehouse') ?? data.locations[0])?.id ?? '';
  const siteName = (id: string) => data.locations.find(location => location.id === id)?.name ?? 'Other site';
  const shipment = data.shipments.find(item => item.id === shipmentId);
  const writable = Boolean(actor?.csrf && online && !busy);
  const canRegister = actor && allowed(actor, activeSite, registerRoles);
  const canDispatch = actor && allowed(actor, activeSite, writeRoles);
  const fieldOnly = actor && allowed(actor, activeSite, ['FIELD_SUPERVISOR']) && !allowed(actor, activeSite, registerRoles);
  const hasField = actor?.grants.some(grant => grant.role === 'FIELD_SUPERVISOR');
  const pageNames: Record<View, string> = { home: 'Operations overview', inventory: 'Crate inventory', shipments: 'Shipments',
    scan: 'Scan crate', exceptions: 'Exceptions', activity: 'Activity & sync', reports: 'Reports & audit', account: 'Account',
    farmers: 'Field supervisor dashboard' };

  useEffect(() => {
    function install(event: Event) {
      event.preventDefault();
      setInstallPrompt(event as Event & { prompt(): Promise<void> });
    }
    window.addEventListener('beforeinstallprompt', install);
    return () => window.removeEventListener('beforeinstallprompt', install);
  }, []);

  function navigate(next: View) {
    setModal(null); setView(next); setFilter('');
    if (next === 'shipments') setShowStandardShipments(false);
    if (next === 'scan') beginScan('lookup');
  }

  function openShipment(item: Shipment) { setShipmentId(item.id); setModal('shipment'); }

  async function openCrate(id: string) {
    try { setDetail(await api<CrateDetail>('/crates/' + id)); setModal('crate'); }
    catch (error) { work.setError(error instanceof Error ? error.message : 'Could not load crate'); }
  }

  async function openLabel(id: string) {
    try { setLabel(await api<{ code: string; image: string }>('/crates/' + id + '/label')); setModal('label'); }
    catch (error) { work.setError(error instanceof Error ? error.message : 'Could not generate label'); }
  }

  async function openDraft() {
    try {
      const options = await api<Destination[]>('/destinations?origin=' + activeSite);
      setDestinations(options); setDraftDestination(options[0]?.id ?? ''); setModal('draft');
    }
    catch (error) { work.setError(error instanceof Error ? error.message : 'Could not load permitted locations'); }
  }

  function beginScan(mode: ScanMode, item?: Shipment) {
    setScanMode(mode); setView('scan'); setModal(null); setLastScan(null); setScanNotice(''); setReviewing(false);
    setShipmentId(item?.id ?? '');
    setSelected(mode === 'load' && item ? item.items.map(crate => crate.crateId) : []);
  }

  async function onScan(input: string) {
    const result = await work.capture(input, primarySite ?? '', scanMode === 'lookup' ? undefined : shipment?.id);
    if (!result) { setScanNotice('Check Activity for capture status. Pending scans cannot enter a custody confirmation.'); return; }
    const crate = result.crate;
    setLastScan(crate);
    if (!crate) { setScanNotice('Observation recorded. No crate was resolved in this scope. If unexpected, report it from the shipment.'); return; }
    if (scanMode === 'lookup' || scanMode === 'driver') { setScanNotice('Observation recorded. Custody unchanged.'); return; }
    if (scanMode === 'receipt') {
      const item = shipment?.items.find(row => row.crateId === crate.id);
      if (!item) { setScanNotice(crate.code + ' is unexpected and was excluded. Report it as an exception.'); return; }
      if (!item.active || item.receivedAt) { setScanNotice(crate.code + ' is already received or no longer outstanding.'); return; }
    } else if (crate.location.id !== shipment?.originId || data.crates.find(row => row.id === crate.id)?.items.length) {
      setScanNotice(crate.code + ' is not available at this origin.'); return;
    }
    if (selected.includes(crate.id)) { setScanNotice(crate.code + ' is already in this selection.'); return; }
    setSelected(values => values.includes(crate.id) ? values : [...values, crate.id]);
    setScanNotice(crate.code + ' added for review. Custody unchanged.');
  }

  function confirm(title: string, detailText: string, action: () => Promise<void>) {
    setConfirmation({ title, detail: detailText, action }); setModal('confirm');
  }

  async function submitRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const tare = String(form.get('tare') ?? '');
    const result = await work.change('/crates', { code: form.get('code'), type: form.get('type'), site: activeSite, tareKg: tare ? Number(tare) : null }, 'Crate registered');
    if (result?.id) await openCrate(result.id);
  }

  async function submitDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const recipient = form.get('recipient');
    const result = await work.change('/shipments', { reference: form.get('reference'), origin: activeSite, destination: form.get('destination'),
      driver: form.get('driver'), vehicle: form.get('vehicle'), purpose: form.get('purpose'), recipient: recipient || undefined }, 'Shipment draft created');
    if (result?.id) { setShipmentId(result.id); setModal('shipment'); }
  }

  async function submitException(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!shipment || !actor) return;
    const form = new FormData(event.currentTarget);
    const crateCode = String(form.get('code') ?? '').trim();
    const caseSite = activeSite === shipment.originId || activeSite === shipment.destinationId
      ? activeSite : allowed(actor, shipment.destinationId, scanRoles) ? shipment.destinationId : shipment.originId;
    const result = await work.change('/shipments/' + shipment.id + '/cases', {
      kind: form.get('kind'), site: caseSite, crateCode: crateCode || undefined, note: form.get('note'),
    }, 'Exception reported');
    if (result) setModal('shipment');
  }

  function shipmentRows(rows: Shipment[]) {
    return <div className="record-list">{rows.length ? rows.map(row => <button className="record" key={row.id} onClick={() => openShipment(row)}>
      <span className="record-icon"><Truck size={19} /></span>
      <span className="record-main"><strong>{row.reference}</strong><small>{row.origin.name} to {row.destination.name}</small></span>
      <span className="record-count">{row.items.filter(item => item.receivedAt).length} / {row.items.length} received</span>
      <Pill value={row.state} /><ArrowRight className="record-arrow" size={17} />
    </button>) : <Empty>No matching shipments.</Empty>}</div>;
  }

  if (!work.ready) return <main className="login-shell"><p role="status">Opening CrateTrack…</p></main>;
  if (!actor) return <main className="login-shell">
    <section className="login-card">
      <span className="brand-mark"><Boxes size={25} /></span><p className="eyebrow">FarmMate workspace</p><h1>CrateTrack</h1>
      <p className="subtle">Sign in to manage crates and confirm handovers.</p>
      <p className="demo-note"><Shield size={16} /> DEMO ONLY · Fictional records</p>
      <form className="stack" onSubmit={(event) => { event.preventDefault(); void work.signIn(email, password); }}>
        <label>Email<input type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} required /></label>
        <label>Password<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required /></label>
        {work.error && <p className="notice warning" role="alert">{work.error}</p>}
        <button className="button primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <a className="button secondary" href="/demo">CrateTrack Demo</a>
    </section>
  </main>;

  const outstanding = data.shipments.reduce((total, row) => total + row.items.filter(item => item.active).length, 0);
  const openCases = data.shipments.reduce((total, row) => total + row.cases.filter(item => !item.resolvedAt).length, 0);
  const pendingCount = work.queue.filter(item => item.status === 'PENDING').length;
  const close = () => setModal(null);
  const activeShipments = data.shipments.filter(s => s.state === 'DISPATCHED' || s.state === 'PARTIALLY_RECEIVED');
  const inventory = data.crates.filter(crate => [crate.code, crate.type, crate.location.name, crateState(crate)].some(text => text.toLowerCase().includes(filter.toLowerCase())));
  const primarySite = scanMode === 'receipt' ? shipment?.destinationId : scanMode === 'load' ? shipment?.originId
    : scanMode === 'driver' && shipment && ![shipment.originId, shipment.destinationId].includes(activeSite) ? shipment.originId : activeSite;
  const cases = data.shipments.flatMap(row => row.cases.map(item => ({ row, item })));
  const receiveHere = shipment && (shipment.recipientId === actor.id ||
    (!shipment.recipientId && allowed(actor, shipment.destinationId, ['ADMIN', 'OPERATIONS', 'RECEIVER']))) &&
    allowed(actor, shipment.destinationId, receiveRoles);
  const recipientOptions = destinations.find(location => location.id === draftDestination)?.supervisors ?? [];

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark"><Boxes size={22} /></span><div><strong>CrateTrack</strong><small>FarmMate workspace</small></div></div>
      <nav aria-label="Workspace">{(hasField ? [...desktop, farmerTab] : desktop).map(([key, name, Icon]) => <button key={key} aria-current={view === key ? 'page' : undefined} onClick={() => navigate(key)}><Icon size={19} />{name}</button>)}</nav>
      <button className="sidebar-account" onClick={() => navigate('account')}><UserRound size={19} /><span>{actor.name}<small>Fictional demo account</small></span></button>
    </aside>
    <div className="workspace">
      <header className="topbar"><div className="topbar-label"><Boxes size={19} /> <span>CrateTrack</span> <span className="demo-badge">DEMO ONLY</span></div>
        <div className="topbar-actions"><span className={online ? 'connection' : 'connection offline'}>{online ? 'Local server' : 'Offline'}</span>
          <button className="icon-button" onClick={work.refresh} aria-label="Refresh and synchronize" title="Refresh and synchronize"><RefreshCw size={18} /></button>
        </div>
      </header>
      <main className="content">
        <div className="page-title"><div><p className="eyebrow">FarmMate · Local demo workspace</p><h1>{pageNames[view]}</h1></div>
          <label className="site-select"><MapPin size={17} /><span className="sr-only">Active location</span><select value={activeSite} onChange={event => { setSite(event.target.value); if (view === 'scan') beginScan('lookup'); }}>
            {data.locations.map(location => <option key={location.id} value={location.id}>{location.name}</option>)}
          </select></label>
        </div>
        {!online && <p className="notice warning">Offline captures remain pending. Dispatch, receipt and other writes require the local server.</p>}
        {work.error && <p className="notice warning" role="alert">{work.error}</p>}
        {work.message && <p className="notice positive" role="status">{work.message}</p>}

        {view === 'home' && <>
          <section className="hero"><div><p className="eyebrow">Field operations</p><h2>Every crate accounted for.</h2><p>Scan labels, verify handovers, and see what still needs a receipt.</p>
            <div className="actions"><button className="button bright" onClick={() => beginScan('lookup')}><ScanLine size={19} /> Scan crate</button>
              {hasField && <button className="button secondary" onClick={() => navigate('farmers')}>Field supervisor dashboard</button>}</div></div>
            <div className="hero-mark" aria-hidden="true"><ScanLine size={136} strokeWidth={0.8} /><Boxes size={65} strokeWidth={1} /></div>
          </section>
          <div className="metrics">
            {[[Boxes, 'Registered crates', data.crates.length, 'inventory'], [Truck, 'In-transit shipments', activeShipments.length, 'shipments'],
              [Archive, 'Awaiting receipt', outstanding, 'shipments'], [CircleAlert, 'Open exceptions', openCases, 'exceptions']].map(([Item, labelText, count, target]) => {
                const Icon = Item as typeof Boxes;
                return <button className="metric" key={String(target) + labelText} onClick={() => {
                  navigate(target as View); if (target === 'shipments') setShipmentFilter(labelText === 'Awaiting receipt' ? 'OUTSTANDING' : 'ACTIVE');
                }}><span><Icon size={20} />{String(labelText)}</span><strong>{String(count)}</strong></button>;
              })}
          </div>
          <section className="panel"><div className="section-head"><div><h2>Recent shipments</h2><p>Review dispatch, receipt and outstanding crates.</p></div><button className="button secondary" onClick={() => { setShipmentFilter('ALL'); navigate('shipments'); }}>View shipments</button></div>{shipmentRows(data.shipments.slice(0, 5))}</section>
        </>}

        {view === 'inventory' && <section className="panel">
          <div className="section-head"><div><h2>Crate records</h2><p>Confirmed location and custodian for your visible crates.</p></div>
            {canRegister && <button className="button primary" disabled={!writable} onClick={() => setModal('register')}><Plus size={18} /> Register crate</button>}</div>
          <label className="search"><Search size={18} /><span className="sr-only">Search crates</span><input placeholder="Search by code, type or location" value={filter} onChange={e => setFilter(e.target.value)} /></label>
          <div className="record-list">{inventory.length ? inventory.map(crate => <button className="record" key={crate.id} onClick={() => openCrate(crate.id)}>
            <span className="record-icon"><Boxes size={18} /></span><span className="record-main"><strong>{crate.code}</strong><small>{crate.type} · {crate.location.name}</small></span>
            <span className="record-count">{crate.farmer?.name ?? crate.custodian?.displayName}</span>
            <span className="pill neutral">{crateState(crate)}</span><ArrowRight className="record-arrow" size={17} />
          </button>) : <Empty>No crates match this search.</Empty>}</div>
        </section>}

        {view === 'shipments' && hasField && !showStandardShipments && <SupervisorShipments actor={actor} shipments={data.shipments}
          onOpen={openShipment} onScan={item => beginScan('receipt', item)} onNewReturn={fieldOnly ? openDraft : undefined} canStartReturn={writable} />}

        {view === 'shipments' && (!hasField || showStandardShipments) && <section className="panel">
          <div className="section-head"><div><h2>Shipment records</h2><p>Open a manifest, record a receipt or review a case.</p></div>
            {canDispatch && <button className="button primary" disabled={!writable} onClick={openDraft}><Plus size={18} /> {fieldOnly ? 'New return to shop' : 'New shipment'}</button>}</div>
          <label className="filter">Show<select value={shipmentFilter} onChange={event => setShipmentFilter(event.target.value)}>
            <option value="ALL">All shipments</option><option value="ACTIVE">In transit</option><option value="OUTSTANDING">Awaiting receipt</option><option value="DRAFT">Drafts</option>
          </select></label>
          {shipmentRows(data.shipments.filter(item => shipmentFilter === 'ALL' || (shipmentFilter === 'ACTIVE' && activeShipments.includes(item)) ||
            (shipmentFilter === 'OUTSTANDING' && item.items.some(crate => crate.active)) || item.state === shipmentFilter))}
        </section>}

        {view === 'shipments' && hasField && actor.grants.some(grant => grant.role !== 'FIELD_SUPERVISOR') &&
          <button className="button secondary shipment-view-toggle" onClick={() => setShowStandardShipments(visible => !visible)}>
            {showStandardShipments ? 'Show field supervisor shipments' : 'Show shipments for other roles'}
          </button>}

        {view === 'scan' && <section className="panel scan-panel">
          <div className="section-head"><div><h2>{scanMode === 'load' ? 'Build dispatch manifest' : scanMode === 'receipt' ? 'Capture receipt batch' : 'Observe or identify a crate'}</h2>
            <p>{shipment ? shipment.reference + ' · ' + siteName(primarySite ?? '') : 'A scan records an observation. It does not change custody.'}</p></div>
            {shipment && <button className="button secondary" onClick={() => openShipment(shipment)}>Shipment details</button>}</div>
          {!reviewing && <Scanner unavailable={!primarySite || !allowed(actor, primarySite, scanRoles)} onScan={onScan} />}
          {scanNotice && <p className="notice positive" role="status">{scanNotice}</p>}
          {lastScan && <div className="scan-result"><strong>{lastScan.code}</strong><span>{lastScan.location.name} · {lastScan.custodian?.displayName ?? 'Farmer custody'}</span>
            {scanMode === 'lookup' && <button className="button secondary" onClick={() => openCrate(lastScan.id)}>View crate history</button>}</div>}
          {shipment && <>
            {scanMode !== 'driver' && <><div className="section-head"><h3>{selected.length} distinct crates selected</h3>
              {reviewing ? <button className="button secondary" onClick={() => setReviewing(false)}>Back to scanning</button>
                : <button className="button secondary" disabled={!selected.length} onClick={() => setReviewing(true)}>Review selection</button>}</div>
            {reviewing && <><ul className="chip-list">{selected.map(id => <li key={id}>{data.crates.find(crate => crate.id === id)?.code ?? shipment.items.find(item => item.crateId === id)?.crate.code ?? id.slice(0, 8)}
              <button type="button" aria-label="Remove crate from selection" onClick={() => setSelected(ids => ids.filter(value => value !== id))}>×</button></li>)}</ul>
              {scanMode === 'load' && <button className="button primary" disabled={!writable || !selected.length} onClick={async () => {
                const result = await work.change('/shipments/' + shipment.id + '/manifest', { version: shipment.version, crates: selected }, 'Manifest saved', 'PUT');
                if (result) openShipment(shipment);
              }}>Save manifest</button>}
              {scanMode === 'receipt' && <button className="button primary" disabled={!writable || !selected.length} onClick={() => confirm('Confirm receipt',
                'Record destination custody for ' + selected.length + ' reviewed crates. Unreceived crates stay outstanding.', async () => {
                  const result = await work.change('/shipments/' + shipment.id + '/receipts', { version: shipment.version, crates: selected }, 'Receipt confirmed');
                  if (result) { setSelected([]); setReviewing(false); openShipment(shipment); }
                })}>Confirm receipt</button>}
            </>}</>}
            {(scanMode === 'receipt' || scanMode === 'driver') && <button className="button quiet" disabled={!writable} onClick={() => setModal('exception')}><CircleAlert size={17} /> Report exception</button>}
          </>}
        </section>}

        {view === 'exceptions' && <section className="panel"><div className="section-head"><div><h2>Shipment exceptions</h2><p>Cases preserve evidence and do not change custody.</p></div></div>
          {cases.length ? cases.map(({ row, item }) => <button className="record" key={item.id} onClick={() => openShipment(row)}>
            <span className="record-icon"><CircleAlert size={18} /></span><span className="record-main"><strong>{titleCase(item.kind)} · {row.reference}</strong><small>{item.crateCode || item.note}</small></span><Pill value={item.resolvedAt ? 'RESOLVED' : 'OPEN'} />
          </button>) : <Empty>No visible exception cases.</Empty>}
        </section>}

        {view === 'activity' && <section className="panel">
          <div className="section-head"><div><h2>Device synchronization</h2><p>{pendingCount} pending · observations only</p></div><button className="button secondary" disabled={!online} onClick={work.refresh}><RefreshCw size={17} /> Sync now</button></div>
          {work.attempts.map(attempt => <div className="record" key={attempt.id}><span className="record-main"><strong>{attempt.label}</strong><small>Confirmation outcome unknown</small></span>
            <button className="button secondary" disabled={!writable} onClick={() => work.retry(attempt)}>Recover attempt</button></div>)}
          {work.queue.length ? work.queue.map(item => <div className="record" key={item.clientId}><span className="record-main"><strong>{item.code ?? 'Crate scan'}</strong><small>{timeText(item.capturedAt)}{item.message ? ' · ' + item.message : ''}</small></span><Pill value={item.status} /></div>) : <Empty>No captures made on this account yet.</Empty>}
        </section>}

        {view === 'reports' && <section className="panel">
          <div className="section-head"><div><h2>Activity report</h2><p>Fictional dataset · visible operations and audit events</p></div></div>
          <div className="report-summary"><span>{data.crates.length} visible crates</span><span>{outstanding} outstanding</span><span>{openCases} open exceptions</span></div>
          {data.audit.length ? data.audit.map(event => <div className="record" key={event.id}><span className="record-main">
            <strong>{titleCase(event.action)}</strong><small>{timeText(event.createdAt)} · {siteName(event.locationId)}{event.actorName ? ' · ' + event.actorName : ''}</small></span><span className="monospace">{event.resourceId.slice(0, 8)}</span></div>) : <Empty>No audit events visible to this role.</Empty>}
        </section>}

        {view === 'farmers' && hasField && <FarmerDesk work={work} activeSite={activeSite} onShipments={() => {
          navigate('shipments'); if (fieldOnly && writable) void openDraft();
        }} />}
        {view === 'account' && <section className="panel"><div className="section-head"><div><h2>{actor.name}</h2><p>{actor.email} · fictional account</p></div>
          <button className="button secondary" disabled={!online} onClick={work.signOut}><LogOut size={17} /> Sign out</button></div>
          <p>Local development workspace. Do not enter real operational data.</p>
          {installPrompt ? <button className="button primary" onClick={async () => { await installPrompt.prompt(); setInstallPrompt(null); }}>Install CrateTrack</button>
            : <p className="subtle">Use your browser’s install menu when available.</p>}
          <div className="actions"><button className="button secondary" onClick={() => navigate('inventory')}>Inventory</button>
            <button className="button secondary" onClick={() => navigate('exceptions')}>Exceptions</button>
            <button className="button secondary" onClick={() => navigate('reports')}>Reports & audit</button></div>
        </section>}
      </main>
    </div>
    <nav className="mobile-nav" aria-label="Mobile workspace">{(hasField ? [mobile[0], mobile[1], farmerTab, mobile[3], mobile[4]] : mobile).map(([key, name, Icon]) => <button key={key} onClick={() => navigate(key)}
      aria-current={view === key ? 'page' : undefined}><Icon size={20} /><span>{key === 'home' ? 'Home' : key === 'scan' ? 'Scan' : name}</span></button>)}</nav>

    {modal && <Dialog key={modal} title={modal === 'register' ? 'Register crate' : modal === 'draft' ? (fieldOnly ? 'Prepare return to shop' : 'Prepare shipment') : modal === 'shipment' ? shipment?.reference ?? 'Shipment'
      : modal === 'crate' ? detail?.code ?? 'Crate' : modal === 'label' ? 'Print crate label' : modal === 'exception' ? 'Report exception' : confirmation?.title ?? 'Confirm'} onClose={close}>
      {work.error && <p className="notice warning" role="alert">{work.error}</p>}
      {modal === 'register' && <form className="stack" onSubmit={submitRegistration}>
        <p>Register a permanent identity at {siteName(activeSite)}.</p>
        <label>Crate code<input name="code" placeholder="CT-LOCAL-101" minLength={3} maxLength={32} required /></label>
        <label>Crate type<input name="type" defaultValue="Vented produce crate" maxLength={80} required /></label>
        <label>Tare weight (kg, optional)<input name="tare" type="number" min="0" max="9999" step="0.001" /></label>
        <button className="button primary" disabled={!writable}>Register crate</button>
      </form>}
      {modal === 'draft' && <form className="stack" onSubmit={submitDraft}>
        <label>Shipment reference<input name="reference" placeholder="SH-LOCAL-101" minLength={3} maxLength={32} required /></label>
        <label>Destination<select name="destination" value={draftDestination} onChange={event => setDraftDestination(event.target.value)} required>{destinations.map(location => <option value={location.id} key={location.id}>{location.name}</option>)}</select></label>
        {recipientOptions.length > 0 && <label>Receiving field supervisor<select name="recipient" key={draftDestination} defaultValue="">
          <option value="">Standard site receipt</option>{recipientOptions.map(person => <option value={person.id} key={person.id}>{person.displayName}</option>)}</select></label>}
        <label>Assigned driver<select name="driver" required>{data.drivers.map(driver => <option value={driver.id} key={driver.id}>{driver.displayName}</option>)}</select></label>
        <label>Vehicle reference<input name="vehicle" defaultValue="DEMO-VAN-01" maxLength={80} required /></label>
        <label>Purpose<select name="purpose">{!fieldOnly && <><option>DISTRIBUTION</option><option>TRANSFER</option></>}<option>RETURN</option></select></label>
        <button className="button primary" disabled={!writable || !destinations.length || !data.drivers.length}>Save shipment draft</button>
      </form>}
      {modal === 'shipment' && shipment && <div className="stack">
        <div className="section-head"><div><strong>{shipment.origin.name} to {shipment.destination.name}</strong><p>{shipment.driver.displayName} · {shipment.vehicle}</p>
          {shipment.recipient && <p>Receiving supervisor: {shipment.recipient.displayName}</p>}</div><Pill value={shipment.state} /></div>
        <div className="report-summary"><span>{shipment.items.length} expected</span><span>{shipment.items.filter(item => item.receivedAt).length} received</span><span>{shipment.items.filter(item => item.active).length} outstanding</span></div>
        <div className="actions">
          {shipment.state === 'DRAFT' && allowed(actor, shipment.originId, writeRoles) && <><button className="button secondary" onClick={() => beginScan('load', shipment)}><ScanLine size={17} /> Scan manifest</button>
            <button className="button primary" disabled={!writable || !shipment.items.length} onClick={() => confirm('Confirm dispatch',
              'Verify the ' + shipment.items.length + ' manifest crates before recording handover to ' + shipment.driver.displayName + '.', async () => {
                const result = await work.change('/shipments/' + shipment.id + '/dispatch', { version: shipment.version }, 'Dispatch confirmed');
                if (result) setModal('shipment');
              })}>Verify and confirm dispatch</button></>}
          {activeShipments.includes(shipment) && receiveHere && <button className="button primary" onClick={() => beginScan('receipt', shipment)}><ScanLine size={17} /> Scan receipt</button>}
          {activeShipments.includes(shipment) && shipment.driverId === actor.id && !shipment.pickupAt && <button className="button primary" disabled={!writable}
            onClick={() => work.change('/shipments/' + shipment.id + '/pickup', {}, 'Pickup evidence recorded')}>Acknowledge pickup</button>}
          {activeShipments.includes(shipment) && shipment.driverId === actor.id &&
            <button className="button secondary" onClick={() => beginScan('driver', shipment)}><ScanLine size={17} /> Scan assigned crates</button>}
          {shipment.state === 'RECEIVED' && receiveHere &&
            <button className="button primary" disabled={!writable || shipment.cases.some(item => !item.resolvedAt)}
              onClick={() => confirm('Reconcile shipment', 'All expected receipts are recorded. Close reconciliation.', async () => {
                const result = await work.change('/shipments/' + shipment.id + '/reconcile', { version: shipment.version }, 'Shipment reconciled');
                if (result) setModal('shipment');
              })}>Reconcile shipment</button>}
          {shipment.state !== 'RECONCILED' && [shipment.originId, shipment.destinationId].some(id => allowed(actor, id, scanRoles)) &&
            <button className="button secondary" disabled={!writable} onClick={() => setModal('exception')}>Report exception</button>}
        </div>
        {shipment.state === 'DRAFT' && allowed(actor, shipment.originId, writeRoles) && data.drivers.length > 1 &&
          <details className="case-box"><summary>Change draft driver</summary><form className="stack" onSubmit={async event => {
            event.preventDefault(); const form = new FormData(event.currentTarget);
            await work.change('/shipments/' + shipment.id + '/driver', { version: shipment.version, driver: form.get('driver') }, 'Driver updated. Verify the load again', 'PUT');
          }}><label>Replacement driver<select name="driver" defaultValue={shipment.driverId}>{data.drivers.map(driver =>
            <option key={driver.id} value={driver.id}>{driver.displayName}</option>)}</select></label>
            <button className="button secondary" disabled={!writable}>Save driver change</button>
          </form></details>}
        {shipment.pickupAt && <p className="notice positive"><CheckCircle2 size={16} /> Pickup evidence recorded {timeText(shipment.pickupAt)}</p>}
        <h3>Manifest</h3>{shipment.items.length ? <ul className="manifest">{shipment.items.map(item => <li key={item.crateId}>
          <span><strong>{item.crate.code}</strong> <small>{titleCase(item.crate.stockState)}</small></span>
          <Pill value={item.receivedAt ? 'RECEIVED' : item.active ? 'OUTSTANDING' : 'DRAFT'} /></li>)}</ul> : <Empty>No crates selected.</Empty>}
        {shipment.batches.length > 0 && <><h3>Receipt batches</h3><ul className="manifest">{shipment.batches.map(batch => <li key={batch.id}><span>{timeText(batch.createdAt)}</span><strong>{batch._count.items} received</strong></li>)}</ul></>}
        {shipment.cases.length > 0 && <><h3>Exception cases</h3>{shipment.cases.map(item => <div className="case-box" key={item.id}>
          <strong>{titleCase(item.kind)}{item.crateCode ? ' · ' + item.crateCode : ''}</strong><p>{item.note}</p>
          {item.resolvedAt ? <p>Resolved · {item.resolution}</p> : allowed(actor, shipment.destinationId, ['ADMIN', 'OPERATIONS']) &&
            <form className="stack" onSubmit={async event => { event.preventDefault(); const form = new FormData(event.currentTarget);
              await work.change('/shipments/' + shipment.id + '/cases/' + item.id + '/resolve', { note: form.get('note') }, 'Case resolved'); }}>
              <label>Resolution evidence<input name="note" minLength={3} maxLength={1000} required /></label><button className="button secondary" disabled={!writable}>Resolve case</button></form>}
        </div>)}</>}
      </div>}
      {modal === 'crate' && detail && <div className="stack"><div className="report-summary"><span>{detail.type}</span><span>{detail.location.name}</span>
        <span>{detail.farmer?.name ?? detail.custodian?.displayName}</span><span>{titleCase(detail.stockState)}</span></div>
        {detail.tareKg && <p>Tare {detail.tareKg} kg</p>}
        {allowed(actor, detail.location.id, registerRoles) && <button className="button primary" onClick={() => openLabel(detail.id)}><Printer size={17} /> Generate print label</button>}
        {detail.stockState === 'AWAITING_REVIEW' && (data.stockReviewEnabled && allowed(actor, detail.location.id, ['ADMIN', 'OPERATIONS'])
          ? <form className="stack" onSubmit={async event => { event.preventDefault(); const form = new FormData(event.currentTarget);
            if (await work.change('/crates/' + detail.id + '/stock-approval', { note: form.get('note') }, 'Shop stock approved')) await openCrate(detail.id); }}>
            <label>Review evidence<input name="note" minLength={3} maxLength={1000} required /></label>
            <button className="button secondary" disabled={!writable}>Approve for shop stock</button></form>
          : <p>Filled crate awaiting shop review. It is not approved for stock.</p>)}
        <h3>Movement history</h3>{detail.history.length ? <ul className="manifest">{detail.history.map(event => <li key={event.id}>
          <strong>{titleCase(event.action)}</strong><span>{timeText(event.createdAt)}{event.actorName ? ' · ' + event.actorName : ''}</span></li>)}</ul> : <Empty>No visible movements.</Empty>}
        <h3>Observations</h3>{detail.observations.length ? <ul className="manifest">{detail.observations.map(event => <li key={event.id}><span>{siteName(event.locationId)}</span><span>{timeText(event.capturedAt)}</span></li>)}</ul> : <Empty>No visible observations.</Empty>}
      </div>}
      {modal === 'label' && label && <div className="stack"><div className="print-label"><img src={label.image} alt={'QR label for ' + label.code} width={240} height={240} /><strong>{label.code}</strong><span>DEMO ONLY</span></div>
        <button className="button primary" onClick={() => window.print()}><Printer size={18} /> Print QR label</button></div>}
      {modal === 'exception' && shipment && <form className="stack" onSubmit={submitException}>
        <p>{shipment.reference} · Reporting records evidence without changing custody.</p>
        <label>Exception type<select name="kind">{choices.filter(kind => !actor.grants.every(grant => grant.role === 'DRIVER') ||
          ['MISSING', 'DAMAGED', 'UNEXPECTED'].includes(kind)).map(kind => <option value={kind} key={kind}>{titleCase(kind)}</option>)}</select></label>
        <label>Crate code (enter for a missing crate)<input name="code" maxLength={32} defaultValue={lastScan?.code ?? ''} /></label>
        <label>Reason and evidence<textarea name="note" minLength={3} maxLength={1000} required /></label>
        <button className="button primary" disabled={!writable}>Report exception</button>
      </form>}
      {modal === 'confirm' && confirmation && <div className="stack"><p>{confirmation.detail}</p><p className="demo-note">DEMO ONLY · Writes to the local fictional database</p>
        <button className="button primary" disabled={!writable} onClick={() => confirmation.action()}>{confirmation.title}</button></div>}
    </Dialog>}
  </div>;
}
