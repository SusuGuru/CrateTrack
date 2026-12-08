'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, localDb, type Actor, type Attempt, type Capture, type Crate, type FarmerContext, type Overview } from './data';

const empty: Overview = { locations: [], drivers: [], crates: [], shipments: [], audit: [], stockReviewEnabled: false };
export type ScanResult = { id: string; status: string; crate: Pick<Crate, 'id' | 'code' | 'type' | 'location' | 'custodian' | 'stockState'> | null };
type SyncResult = { clientId: string; id?: string; status: string; message?: string; crate?: { id: string; code: string } | null };
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Could not complete the action';

export function useWorkspace() {
  const [actor, setActor] = useState<Actor | null>(null);
  const [data, setData] = useState<Overview>(empty);
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [queue, setQueue] = useState<Capture[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const syncing = useRef(false);
  const sending = useRef(false);

  const refreshQueue = useCallback(async (who: string) => {
    setQueue((await localDb.captures.where('owner').equals(who).toArray()).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt)));
    setAttempts(await localDb.attempts.where('owner').equals(who).toArray());
  }, []);

  const refresh = useCallback(async (current?: Actor) => {
    const user = current ?? await api<Actor>('/auth/session');
    const overview = await api<Overview>('/overview');
    setActor(user);
    setData(overview);
    setOnline(true);
    const { csrf, ...cached } = user;
    await localDb.snapshots.put({ id: 'active', actor: cached, locations: overview.locations, savedAt: Date.now() });
    await refreshQueue(user.id);
    return user;
  }, [refreshQueue]);

  const sync = useCallback(async (current: Actor) => {
    if (!current.csrf || syncing.current) return;
    syncing.current = true;
    try {
      const pending = (await localDb.captures.where('owner').equals(current.id).toArray()).filter(item => item.status === 'PENDING');
      for (let offset = 0; offset < pending.length; offset += 25) {
        const events = pending.slice(offset, offset + 25).map(({ clientId, site, shipmentId, input, capturedAt, farmerId, farmerAction }) =>
          ({ clientId, site, shipmentId, input, capturedAt, farmerId, farmerAction }));
        const { results } = await api<{ results: SyncResult[] }>('/sync/events', {
          method: 'POST', body: { events }, csrf: current.csrf, captureActor: current.id,
        });
        for (const result of results) {
          if (result.status === 'ACCEPTED' || result.status === 'REJECTED' || result.status === 'CONFLICT') {
            await localDb.captures.update(result.clientId, { status: result.status, message: result.message, code: result.crate?.code,
              observationId: result.id, crateId: result.crate?.id });
          }
        }
      }
      if (pending.length) setMessage('Synchronization finished. Review the scan queue for individual outcomes.');
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      syncing.current = false;
      await refreshQueue(current.id);
    }
  }, [refreshQueue]);

  useEffect(() => {
    let mounted = true;
    async function boot() {
      try {
        const current = await refresh();
        if (mounted) void sync(current);
      } catch (failure) {
        if (failure instanceof ApiError && failure.status === 401) {
          await localDb.snapshots.delete('active');
        } else {
          const snapshot = await localDb.snapshots.get('active');
          if (mounted && snapshot && Date.now() - snapshot.savedAt < 8 * 60 * 60_000) {
            setActor({ ...snapshot.actor, csrf: '' });
            setData({ ...empty, locations: snapshot.locations });
            setOnline(false);
            await refreshQueue(snapshot.actor.id);
          } else if (mounted) setError('Server unavailable. A verified session is required for offline capture.');
        }
      } finally { if (mounted) setReady(true); }
    }
    void boot();
    function disconnected() {
      setOnline(false);
      setMessage('Offline. Scans can be captured locally and will remain pending.');
    }
    async function connected() {
      try { const current = await refresh(); await sync(current); }
      catch (failure) {
        if (failure instanceof ApiError && failure.status === 401) {
          setActor(null); setData(empty);
          await localDb.snapshots.delete('active');
        }
        setError(errorText(failure));
      }
    }
    window.addEventListener('offline', disconnected);
    window.addEventListener('online', connected);
    if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    return () => {
      mounted = false;
      window.removeEventListener('offline', disconnected);
      window.removeEventListener('online', connected);
    };
  }, [refresh, refreshQueue, sync]);

  async function signIn(email: string, password: string) {
    setBusy(true); setError('');
    try {
      await api('/auth/login', { method: 'POST', body: { email, password } });
      const current = await refresh();
      setMessage('Signed in to the local demo workspace.');
      void sync(current);
    } catch (failure) { setError(errorText(failure)); }
    finally { setBusy(false); }
  }

  async function signOut() {
    if (!actor) return;
    setError('');
    try {
      if (!online || !actor.csrf) throw new Error('Reconnect to securely end the server session.');
      await api('/auth/logout', { method: 'POST', csrf: actor.csrf });
      setActor(null); setData(empty); setQueue([]); setAttempts([]); setMessage('');
      await localDb.snapshots.delete('active');
    } catch (failure) { setError(errorText(failure)); }
  }

  async function capture(input: string, site: string, shipmentId?: string, farmer?: FarmerContext): Promise<ScanResult | undefined> {
    if (!actor || !site) return;
    const attempt: Capture = { clientId: crypto.randomUUID(), owner: actor.id, input, site, shipmentId,
      ...farmer, status: 'PENDING', capturedAt: new Date().toISOString() };
    setError('');
    try { await localDb.captures.add(attempt); }
    catch (failure) { setError('Could not store the scan on this device. ' + errorText(failure)); return; }
    await refreshQueue(actor.id);
    if (!online || !actor.csrf) { setMessage('Locally captured · pending synchronization.'); return; }
    try {
      const { clientId, capturedAt } = attempt;
      const result = await api<ScanResult>('/observations', { method: 'POST', csrf: actor.csrf, body: { clientId, site, shipmentId, input, capturedAt, ...farmer } });
      await localDb.captures.update(clientId, { status: 'ACCEPTED', code: result.crate?.code, observationId: result.id, crateId: result.crate?.id });
      return result;
    } catch (failure) {
      if (failure instanceof ApiError && failure.status < 500 && failure.status !== 401 && failure.status !== 429) {
        await localDb.captures.update(attempt.clientId, { status: failure.status === 409 ? 'CONFLICT' : 'REJECTED', message: failure.message });
        setError(failure.message);
      } else {
        setMessage('Locally captured · pending synchronization.');
      }
    } finally { await refreshQueue(actor.id); }
  }

  async function send(attempt: Attempt, current: Actor) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true); setError('');
    try {
      const result = await api<{ id?: string }>(attempt.path, { method: attempt.method, csrf: current.csrf, body: attempt.body, id: attempt.id });
      await localDb.attempts.delete(attempt.id);
      setMessage(attempt.label + ' · recorded by the local server.');
      try { await refresh(current); } catch { setError('Action recorded. Refresh to load the latest records.'); }
      return result;
    } catch (failure) {
      if (failure instanceof ApiError && failure.status < 500 && ![401, 429].includes(failure.status)) {
        await localDb.attempts.delete(attempt.id);
        setError(failure.message);
        if (failure.status === 409) await refresh(current).catch(() => undefined);
      } else {
        setError('Confirmation outcome unknown. Recover the original attempt from Activity.');
      }
    } finally {
      sending.current = false; setBusy(false);
      await refreshQueue(current.id);
    }
  }

  async function change(path: string, body: unknown, label: string, method: 'POST' | 'PUT' = 'POST') {
    if (!actor || !actor.csrf || !online || sending.current) return;
    if ((await localDb.attempts.where('owner').equals(actor.id).toArray()).some(item => item.path === path)) {
      setError('Recover the previous attempt from Activity first.'); return;
    }
    const attempt: Attempt = { id: crypto.randomUUID(), owner: actor.id, path, method, body, label };
    try { await localDb.attempts.add(attempt); } catch { setError('Could not save command recovery information locally.'); return; }
    return send(attempt, actor);
  }

  return { actor, data, ready, online, busy, message, error, queue, attempts, setError, setMessage,
    refresh: async () => { try { const current = await refresh(); await sync(current); } catch (failure) { setError(errorText(failure)); } },
    signIn, signOut, capture, change, retry: (attempt: Attempt) => actor && online && actor.csrf ? send(attempt, actor) : undefined };
}
