import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/jost/400.css';
import '@fontsource/jost/500.css';
import '@fontsource/jost/600.css';
import '@/styles/globals.scss';

export const metadata: Metadata = {
  title: {
    default: 'Bispo Ballet · Além Paraíba',
    template: '%s · Bispo Ballet',
  },
  description:
    'Escola de ballet clássico em Além Paraíba, com turmas para crianças, jovens e adultos.',
  icons: { icon: '/brand/simbolo.png' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
