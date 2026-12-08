import { GuidedDemo } from './guide';

export const dynamic = 'force-dynamic';

export default function DemoPage() {
  if (process.env.CRATETRACK_GUIDED_DEMO === '1' && process.env.CRATETRACK_ORIGIN === 'http://localhost:3100') return <GuidedDemo />;
  return <main className="login-shell"><section className="login-card">
    <h1>CrateTrack Demo</h1>
    <p>Walk through ten fictional crates using an isolated local copy of CrateTrack.</p>
    <a className="button primary" href="http://localhost:3100/demo">Open CrateTrack Demo</a>
    <p className="subtle">If the demo is stopped, run <code>npm.cmd run demo</code> from the project folder.</p>
  </section></main>;
}
