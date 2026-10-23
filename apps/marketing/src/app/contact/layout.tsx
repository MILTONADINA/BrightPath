import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contact Us — BrightPath',
  description:
    'Talk to the BrightPath team about early access for your school.',
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
