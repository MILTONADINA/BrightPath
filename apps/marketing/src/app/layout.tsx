import type { Metadata } from 'next';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v15-appRouter';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { theme } from '@/theme';

export const metadata: Metadata = {
  title: 'BrightPath — School Management for Africa',
  description: 'Multi-tenant school management platform built for African education. Manage students, staff, grades, fees, and more across pre-primary through university.',
  keywords: ['school management', 'Africa', 'education', 'SaaS', 'school ERP', 'Kenya', 'Nigeria', 'South Africa'],
  openGraph: {
    title: 'BrightPath — School Management for Africa',
    description: 'Comprehensive school management platform for African educational institutions.',
    type: 'website',
    images: [{ url: 'https://bright-path-ten.vercel.app/og-image.png', width: 1200, height: 630 }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppRouterCacheProvider>
          <ThemeProvider theme={theme}>
            <CssBaseline />
            {children}
          </ThemeProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
