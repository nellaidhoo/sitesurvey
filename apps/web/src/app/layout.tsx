import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SitePlan — Scale-Accurate Building Infrastructure CAD',
  description: 'Scale-accurate CAD viewer and survey planning for building infrastructure',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
        {children}
      </body>
    </html>
  );
}
