import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import { Providers } from '@/app/providers';

import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'HiStock Admin',
    template: '%s | HiStock Admin',
  },
  description: 'The secure administration workspace for HiStock inventory and business operations.',
};

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f4f7f5',
};

type RootLayoutProps = Readonly<{
  children: ReactNode;
}>;

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
