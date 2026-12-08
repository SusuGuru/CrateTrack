'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Boxes, Check, Monitor, RotateCcw, ScanLine } from 'lucide-react';
import { Scanner } from '../scanner';
import { api, timeText, titleCase } from '../data';
import { actorFor, confirmTask, custody, finalRecords, prepareTask, reference, reviewTask, roleNames, scanTask,
  setupRun, stages, storageKey, tasks, type Evidence, type FinalCrate, type Run, type Task } from './workflow';

type Saved = { key: string; run?: Run; cursor: number };
const fresh = (): Saved => ({ key: crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase(), cursor: 0 });
const confirmLabels = { dispatch: 'Confirm dispatch', receipt: 'Confirm receipt', issue: 'Confirm farmer handover',
  return: 'Confirm farmer return', reconcile: 'Reconcile shipment' };

function shipmentStatus(done: number, outbound: boolean) {
  if (outbound) {
    if (done >= 11) return 'Completed / Reconciled';
    if (done >= 10) return 'Received';
    if (done >= 9) return 'In transit';
    return 'Not dispatched';
  }
  if (done >= 4) return 'Completed / Reconciled';
  if (done >= 3) return 'Received';
  if (done >= 2) return 'Partially received';
  if (done >= 1) return 'Dispatched';
  return 'Not dispatched';
}

function movementContext(crate: FinalCrate, event: FinalCrate['history'][number], run: Run) {
  const farmer = event.toFarmerId ?? event.fromFarmerId;
  if (farmer) return farmer === run.farmers.A ? 'Farmer A' : farmer === run.farmers.B ? 'Farmer B' : 'Farmer';
  const origin = crate.history.at(-1)?.toLocationId;
  const site = (event.fromLocationId ?? event.toLocationId) === origin ? 'Cedar Warehouse' : 'Willow Farm';
  if (event.action === 'DISPATCHED') return site + ' → Driver';
  if (event.action === 'RECEIVED') return event.toLocationId === origin ? 'Driver → Cedar Warehouse' : 'Driver → Willow Farm';
  return site;
}

function Summary({ records, run }: { records: FinalCrate[]; run: Run }) {
  return <section className="panel stack">
    <h2>Final custody of all ten crates</h2>
    <p>Six filled crates are at Cedar Warehouse awaiting review. Two remain with Farmer A and two remain with Farmer B.</p>
    <p>Both shipments are completed and reconciled. Expand a crate to see its recorded movement history.</p>
    {records.map(crate => {
      const farmer = crate.history[0]?.toFarmerId;
      const holder = farmer === run.farmers.A ? 'Farmer A · Outstanding' : farmer === run.farmers.B ? 'Farmer B · Outstanding'
        : (crate.custodian?.displayName ?? crate.location.name) + ' · ' + titleCase(crate.stockState);
      return <details className="demo-trail" key={crate.id}>
        <summary><strong>{crate.code}</strong><span>{holder}</span></summary>
        <ol className="stack">{[...crate.history].reverse().map(event => <li key={event.id}>
          <strong>{titleCase(event.action)}</strong>
          <span>{movementContext(crate, event, run)}</span>
          <span>{timeText(event.createdAt)} · {event.actorName ?? 'Recorded actor'}</span>
        </li>)}</ol>
      </details>;
    })}
  </section>;
}

function Dashboard({ run }: { run: Run }) {
  const counts = new Map<string, number>();
  for (const [slot] of run.crates.entries()) {
    const group = custody(run, slot);
    counts.set(group, (counts.get(group) ?? 0) + 1);
  }
  return <section className="panel stack" aria-label="Custody dashboard">
    <h2>Custody dashboard</h2>
    <dl className="demo-counts">{Array.from(counts, ([label, count]) => <div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}</dl>
    <dl className="demo-shipments">{(run.done >= 8 ? [false, true] : [false]).map(outbound => {
      const status = shipmentStatus(run.done, outbound);
      const tone = status === 'Partially received' ? 'warning' : /^Received|^Completed/.test(status) ? 'positive' : 'neutral';
      return <div key={String(outbound)}><dt>{reference(run.key, outbound)}</dt><dd className={'pill ' + tone}>{status}</dd></div>;
    })}</dl>
  </section>;
}

export function GuidedDemo() {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [presentation, setPresentation] = useState(false);
  const [scanner, setScanner] = useState(false);
  const [label, setLabel] = useState<{ code: string; image: string } | null>(null);
  const [history, setHistory] = useState<FinalCrate[]>([]);

  useEffect(() => {
    try {
      const prior = sessionStorage.getItem(storageKey);
      if (prior) setSaved(JSON.parse(prior));
    } catch {
      setError('The browser could not restore the previous demo.');
    }
    setReady(true);
  }, []);

  function save(value: Saved) {
    sessionStorage.setItem(storageKey, JSON.stringify(value));
    setSaved(value);
  }

  async function act(work: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try { await work(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'The demo could not complete this step.'); }
    finally { setBusy(false); busyRef.current = false; }
  }

  function start(value: Saved) {
    return act(async () => {
      setScanner(false);
      setLabel(null);
      setHistory([]);
      save(value);
      save({ ...value, run: await setupRun(value.key) });
    });
  }

  const run = saved?.run;
  const cursor = saved?.cursor ?? 0;
  const task = tasks[cursor];
  const summary = run && !task;
  const active = Boolean(run && task && cursor === run.done);
  const completed = Boolean(run && cursor < run.done);
  const stage = task?.stage ?? stages.length;
  const farmer = task?.farmer;
  const scanned = run && active ? Object.keys(run.scans).length : completed ? task?.slots.length ?? 0 : 0;
  const opened = Boolean(run?.opened);

  function go(index: number) {
    if (!saved || !run) return;
    setScanner(false);
    setLabel(null);
    setError('');
    setNotice('');
    save({ ...saved, cursor: index });
    window.scrollTo(0, 0);
    if (index === tasks.length) void act(async () => setHistory(await finalRecords(run)));
  }

  async function scan(input: string, method: Evidence['method']) {
    if (!saved || !run || !active || !task) return;
    return act(async () => {
      save({ ...saved, run: await scanTask(run, task, input, method) });
      setNotice(method + ' recorded as an observation. Custody unchanged.');
    });
  }

  async function scanBatch(current: Run, step: Task, state: Saved) {
    await act(async () => {
      let updated = current;
      for (const slot of step.slots) {
        const crate = updated.crates[slot];
        if (updated.scans[crate.id]) continue;
        updated = await scanTask(updated, step, crate.code, 'Simulated scan');
        save({ ...state, run: updated });
      }
      setNotice('Simulated scans recorded as observations. Custody unchanged.');
    });
  }

  const showFarmerRoster = stage === 2 || stage === 3;
  return <main className={'demo-guide stack' + (presentation ? ' demo-presentation' : '')}>
    <header className="demo-header">
      <div><p className="eyebrow"><Boxes size={16} /> FarmMate · Fictional data</p><h1>CrateTrack Demo</h1></div>
      <div className="actions">
        <button className="button secondary" aria-pressed={presentation} onClick={() => setPresentation(value => !value)}>
          <Monitor size={18} /> {presentation ? 'Exit presentation mode' : 'Presentation mode'}
        </button>
        {saved && <button className="button secondary" disabled={busy} onClick={() => {
          if (window.confirm('Start a fresh ten-crate scenario? Previous demo history will be kept.')) void start(fresh());
        }}><RotateCcw size={17} /> Reset demo</button>}
      </div>
    </header>

    {!ready && <p role="status">Loading demo…</p>}
    {ready && !run && <section className="panel stack demo-welcome">
      <h2>Follow ten crates from warehouse to farmers and back</h2>
      <p>The demo prepares the inventory and farmers. You operate the warehouse and supervisor screens in order, using simulated scans or a camera.</p>
      <p className="demo-note">DEMO ONLY · A scan records an observation. Confirming the handover changes custody in the demo database.</p>
      <div className="actions"><button className="button primary" disabled={busy} onClick={() => start(saved ?? fresh())}>
        {busy ? 'Preparing demo…' : saved ? 'Retry setup' : 'Start demonstration'} <ArrowRight size={18} />
      </button></div>
    </section>}

    {error && <p className="notice warning" role="alert">{error}</p>}
    {run && <nav aria-label="Demo progress">
      <ol className="demo-progress">{stages.map((name, index) => <li key={name} aria-current={index === stage ? 'step' : undefined}>
        <span>{stage > index ? <Check size={15} aria-label="Completed" /> : index + 1}</span>{name}
      </li>)}</ol>
    </nav>}

    {run && saved && task && <div className="demo-columns">
      <section className="panel stack" aria-label="Current demonstration step">
        <p className="eyebrow">Stage {stage + 1} of 6 · {roleNames[task.role]}</p>
        <h2>{task.title}</h2>
        <p>{task.instruction}</p>
        {!farmer && <p><strong>Shipment</strong> {reference(run.key, task.outbound)}</p>}
        {!farmer && <p>{task.outbound ? 'Willow Farm → Cedar Warehouse' : 'Cedar Warehouse → Willow Farm · Receiving supervisor: Demo Field Supervisor'}</p>}
        {showFarmerRoster && <ul className="demo-roster">
          {(['A', 'B'] as const).map(letter => <li key={letter}><strong>Farmer {letter}</strong>
            <span>{run.crates.filter((_, slot) => custody(run, slot).startsWith('Farmer ' + letter)).length} outstanding</span>
            {letter === farmer && active && !opened &&
              <button className="button primary" disabled={busy} onClick={() => act(async () => {
                await prepareTask(run, task);
                save({ ...saved, run: { ...run, opened: true } });
              })}>Open Farmer {letter}</button>}
          </li>)}
        </ul>}
        {(task.kind === 'receipt' || task.kind === 'dispatch') && <BatchCounts task={task} done={run.done} scanned={scanned} />}
        {completed && <p className="notice positive"><Check size={18} /> Step completed. Next step continues the journey.</p>}
        {active && !opened && !farmer && <div className="actions"><button className="button primary" disabled={busy} onClick={() => act(async () => {
          const shipmentId = await prepareTask(run, task);
          save({ ...saved, run: { ...run, opened: true, shipmentId, reviewed: task.kind === 'reconcile' } });
        })}>{task.kind === 'dispatch' ? 'Create shipment' : 'Open shipment'}</button></div>}
        {task.slots.length > 0 && <ul className="demo-crates" aria-label="Crates in this step">
          {task.slots.map(slot => {
            const crate = run.crates[slot];
            const evidence = active ? run.scans[crate.id] : undefined;
            return <li key={crate.id}><span><strong>{crate.code}</strong><small>{evidence?.method ?? custody(run, slot)}</small></span>
              <div className="actions">
                {active && cursor === 0 && !presentation && <button className="button quiet" disabled={busy} onClick={() => act(async () => {
                  await actorFor('warehouse');
                  setLabel(await api<{ image: string; code: string }>('/crates/' + crate.id + '/label'));
                })}>QR label</button>}
                {active && opened && !run.reviewed && !evidence && <button className="button secondary" disabled={busy}
                  onClick={() => scan(crate.code, 'Simulated scan')}>Simulate scan</button>}
              </div>
            </li>;
          })}
        </ul>}
        {label && <div className="demo-label">
          {/* The existing label endpoint returns a local PNG data URL. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={label.image} width={160} height={160} alt={'QR label for ' + label.code} />
          <button className="button secondary" onClick={() => setLabel(null)}>Close label</button>
        </div>}
        {active && opened && task.slots.length > 0 && !run.reviewed && <>
          <p className="demo-note">Simulate scan uses the fictional crate code. Camera and manual observations are labelled separately. Scanning leaves custody unchanged.</p>
          <div className="actions">
            <button className="button primary" disabled={busy || scanned === task.slots.length}
              onClick={() => scanBatch(run, task, saved)}><ScanLine size={17} /> Simulate all remaining scans</button>
            <button className="button secondary" aria-expanded={scanner} disabled={busy} onClick={() => setScanner(value => !value)}>
              {scanner ? 'Close scanner' : 'Use camera or enter code'}</button>
            <button className="button secondary" disabled={busy || scanned !== task.slots.length} onClick={() => act(async () => {
              await reviewTask(run, task);
              setScanner(false);
              save({ ...saved, run: { ...run, reviewed: true } });
            })}>{task.kind === 'dispatch' ? 'Review manifest' : 'Review selection'}</button>
          </div>
          {scanner && <Scanner unavailable={busy} onScan={(input, source) => scan(input, source === 'camera' ? 'Camera scan' : 'Manual entry')} />}
        </>}
        {active && run.reviewed && <div className="case-box stack">
          <strong>{task.kind === 'reconcile' ? 'All receipts recorded' : 'Review complete'}</strong>
          <p>{task.kind === 'reconcile' ? 'Reconciliation records completion.' : 'Confirmation records the custody transfer for the reviewed crates.'}</p>
          <div className="actions"><button className="button primary" disabled={busy} onClick={() => act(async () => {
            await confirmTask(run, task);
            save({ ...saved, run: { ...run, done: run.done + 1, scans: {}, reviewed: false, opened: false, shipmentId: undefined } });
          })}>{confirmLabels[task.kind]}</button></div>
        </div>}
        {notice && <p className="notice positive" role="status">{notice}</p>}
      </section>
      <Dashboard run={run} />
    </div>}

    {summary && run && <>
      <Dashboard run={run} />
      {history.length ? <Summary records={history} run={run} /> : <section className="panel stack">
        <h2>Final custody of all ten crates</h2>
        <div className="actions"><button className="button primary" disabled={busy}
          onClick={() => act(async () => setHistory(await finalRecords(run)))}>{busy ? 'Loading history…' : 'Load final history'}</button></div>
      </section>}
    </>}

    {run && <footer className="demo-navigation">
      <button className="button secondary" disabled={busy || cursor === 0} onClick={() => go(cursor - 1)}><ArrowLeft size={18} /> Previous step</button>
      {task && <button className="button primary" disabled={busy || !completed} onClick={() => go(cursor + 1)}>
        {cursor === tasks.length - 1 ? 'View final summary' : 'Next step'} <ArrowRight size={18} />
      </button>}
    </footer>}
  </main>;
}

function BatchCounts({ task, done, scanned }: { task: Task; done: number; scanned: number }) {
  const expected = task.outbound ? 6 : 10;
  const received = task.outbound ? (done >= 10 ? 6 : 0) : done >= 3 ? 10 : done >= 2 ? 8 : 0;
  const dispatched = done >= (task.outbound ? 9 : 1);
  const counts = [['Expected', expected], ['Scanned in this step', scanned], ['Received', received], ['Outstanding', dispatched ? expected - received : 0]];
  return <dl className="demo-counts" aria-label="Shipment counts">
    {counts.map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}
  </dl>;
}
