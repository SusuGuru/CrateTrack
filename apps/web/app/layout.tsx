import type { Metadata, Viewport } from 'next';
import './style.css';

export const metadata: Metadata = {
  title: 'CrateTrack | FarmMate',
  description: 'Crate and shipment management. Local demo data only.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'CrateTrack' },
};
export const viewport: Viewport = { themeColor: '#173e2c', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
