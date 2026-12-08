const origin = 'http://localhost:3100';
const api = 'http://127.0.0.1:3101/api/v1';
const accounts = new Map([
  ['warehouse', 'warehouse@example.test'], ['supervisor', 'supervisor@example.test'],
  ['receiver', 'shop-receiver@example.test'], ['auditor', 'auditor@example.test'],
]);

export async function POST(request: Request) {
  const password = process.env.CRATETRACK_DEMO_PASSWORD;
  if (process.env.CRATETRACK_GUIDED_DEMO !== '1' || process.env.CRATETRACK_ORIGIN !== origin || !password) {
    return Response.json({ message: 'Start the isolated demo with npm run demo.' }, { status: 404 });
  }
  if (request.headers.get('origin') !== origin) {
    return Response.json({ message: 'Use the local demo at localhost:3100.' }, { status: 403 });
  }
  const input = await request.json().catch(() => null);
  const email = typeof input?.role === 'string' ? accounts.get(input.role) : undefined;
  if (!email) return Response.json({ message: 'Choose an available fictional role.' }, { status: 400 });
  const options = { cache: 'no-store', signal: AbortSignal.timeout(8000) } as const;
  try {
    const status = await fetch(api + '/health', options);
    if (!status.ok || (await status.json()).guidedDemo !== true) throw new Error('Guided demo API unavailable');
    const cookie = request.headers.get('cookie')?.split(/;\s*/).find(pair => /^cratetrack_guided_local=[a-f\d]{64}$/.test(pair));
    const login = await fetch(api + '/auth/login', { ...options, method: 'POST', headers: {
      origin, 'content-type': 'application/json', ...(cookie ? { cookie } : {}),
    }, body: JSON.stringify({ email, password }) });
    const session = login.headers.get('set-cookie');
    if (!login.ok || !session?.startsWith('cratetrack_guided_local=')) {
      return Response.json({ message: login.status === 429 ? 'Wait a minute before switching demo roles again.' : 'The fictional account is unavailable.' },
        { status: login.status === 429 ? 429 : 502 });
    }
    return Response.json({ signedIn: true }, { headers: { 'set-cookie': session, 'cache-control': 'no-store' } });
  } catch {
    return Response.json({ message: 'The isolated CrateTrack demo service is unavailable.' }, { status: 503 });
  }
}
