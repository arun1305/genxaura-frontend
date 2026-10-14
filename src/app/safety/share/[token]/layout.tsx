import type { Metadata } from 'next';

// Public page — never indexed, never leaks the share token via Referer.
export const metadata: Metadata = {
  title: 'GenXAura Safety Share',
  description: 'Live date-safety details shared with you by a GenXAura user.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
  referrer: 'no-referrer',
};

export default function SafetyShareLayout({ children }: { children: React.ReactNode }) {
  return children;
}
