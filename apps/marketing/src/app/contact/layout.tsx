import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contact Us — BrightPath',
  description:
    'Get in touch with the BrightPath team. We help schools across Africa modernize their management systems.',
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
