import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { ThemeProvider } from '@/components/theme-provider';
import { Toaster } from 'react-hot-toast';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Promptzy - AI-Powered Full-Stack Website Generator',
  description: 'Create complete MERN stack applications by chatting with AI. generate production-ready websites.',
  keywords: ['AI', 'LLM', 'MERN', 'code generation', 'full-stack', 'website builder'],
  authors: [{ name: 'Promptzy Team' }],
  creator: 'Promptzy',
  publisher: 'Promptzy',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: '/',
    title: 'Promptzy - AI-Powered Full-Stack Website Generator',
    description: 'Create complete MERN stack applications by chatting with AI. Generate production-ready websites.',
    siteName: 'Promptzy',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Promptzy - AI-Powered Full-Stack Website Generator',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Promptzy - AI-Powered Full-Stack Website Generator',
    description: 'Create complete MERN stack applications by chatting with AI. Generate production-ready websites.',
    images: ['/og-image.png'],
    creator: '@Promptzy',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    google: process.env.GOOGLE_VERIFICATION,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: 'hsl(var(--card))',
                color: 'hsl(var(--card-foreground))',
                border: '1px solid hsl(var(--border))',
              },
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
