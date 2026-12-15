import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'LightSec — Turn account stealers into dossiers',
    template: '%s · LightSec',
  },
  description:
    'LightSec is a honeytoken trap network for your accounts. Plant decoy sign-in traps, capture who came to steal your credentials, and get a full dossier on the stealer — IP, device, automation signals and behaviour.',
  applicationName: 'LightSec',
  keywords: ['honeypot', 'honeytoken', 'infostealer', 'account security', 'credential theft', 'threat intelligence'],
  openGraph: {
    title: 'LightSec — Turn account stealers into dossiers',
    description:
      'Plant decoy sign-in traps for your social accounts. Anyone who tries to steal your credentials gets fingerprinted and filed into a dossier instead.',
    type: 'website',
    siteName: 'LightSec',
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#05070c',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-ink-950 font-sans text-mist-100 antialiased">{children}</body>
    </html>
  );
}
