import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contact Us — BrightPath',
  description: 'Get in touch with BrightPath. Questions about school management software for Africa? We would love to hear from you.',
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
