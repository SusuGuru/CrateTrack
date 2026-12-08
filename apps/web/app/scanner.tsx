'use client';

import { Camera, ScanLine, Square } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';

export function Scanner({ onScan, unavailable }: { onScan: (value: string, source: 'camera' | 'manual') => Promise<void>; unavailable: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const callback = useRef(onScan);
  const last = useRef<{ value: string; at: number } | null>(null);
  const active = useRef(false);
  const [camera, setCamera] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { callback.current = onScan; }, [onScan]);

  useEffect(() => {
    if (!camera || !video.current) return;
    let cancelled = false;
    let stream: MediaStream | undefined;
    let stop: (() => void) | undefined;
    const element = video.current;
    const close = () => {
      cancelled = true;
      stop?.();
      stream?.getTracks().forEach(track => track.stop());
    };
    const onHidden = () => { if (document.hidden) setCamera(false); };
    document.addEventListener('visibilitychange', onHidden);
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera needs HTTPS or localhost.');
        const { BrowserQRCodeReader } = await import('@zxing/browser');
        if (cancelled) return;
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } });
        if (cancelled) return close();
        const controls = await new BrowserQRCodeReader().decodeFromStream(stream, element, result => {
          if (cancelled || !result || active.current) return;
          const value = result.getText();
          if (last.current?.value === value && Date.now() - last.current.at < 2200) return;
          last.current = { value, at: Date.now() };
          active.current = true;
          void callback.current(value, 'camera').finally(() => { active.current = false; });
        });
        stop = () => controls.stop();
        if (cancelled) close();
      } catch (failure) {
        if (!cancelled) {
          setError(failure instanceof Error ? failure.message + ' Enter the crate code below.' : 'Camera unavailable. Enter the crate code below.');
          setCamera(false);
        }
      }
    })();
    return () => { close(); document.removeEventListener('visibilitychange', onHidden); };
  }, [camera]);

  async function manual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!code.trim() || active.current) return;
    active.current = true;
    try { await onScan(code.trim(), 'manual'); setCode(''); } finally { active.current = false; }
  }

  return <div className="scanner">
    <div className={camera ? 'viewfinder live' : 'viewfinder'}>
      {camera ? <video ref={video} muted playsInline aria-label="QR camera preview" /> : <ScanLine size={46} aria-hidden />}
      {!camera && <span>Scan a crate label</span>}
      <button type="button" className={camera ? 'button secondary' : 'button primary'} disabled={unavailable}
        onClick={() => { setError(''); setCamera(value => !value); }}>
        {camera ? <Square size={18} /> : <Camera size={18} />} {camera ? 'Stop camera' : 'Start camera'}
      </button>
    </div>
    {error && <p className="notice warning" role="status">{error}</p>}
    <form className="scan-form" onSubmit={manual}>
      <label>Crate code<input value={code} onChange={event => setCode(event.target.value)} maxLength={100} placeholder="CT-DEMO-001" required /></label>
      <button className="button secondary" disabled={unavailable}>Enter code</button>
    </form>
  </div>;
}
