import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  metadataBase: new URL('http://localhost:3000'),
  title: 'Gavrion | Gestión empresarial modular',
  description: 'Plataforma local y modular para facturación, cobros e inventario.',
  openGraph: {
    title: 'Gavrion | Gestión empresarial modular',
    description: 'Gestión modular para cada empresa.',
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Gavrion, gestión modular para cada empresa' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Gavrion | Gestión empresarial modular',
    description: 'Gestión modular para cada empresa.',
    images: ['/og.png'],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body className={`${geistSans.variable} ${geistMono.variable}`}>{children}</body></html>;
}
