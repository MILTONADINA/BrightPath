/**
 * Feature 79 FR-007 - the one link component for URLs that are not compile-
 * time constants (provider dashboards, meeting links, profile URLs).
 *
 * - The href passes `checkSafeUrl` (http(s), mailto, same-origin `/path`
 *   only). A refused URL renders as plain text with no href, never as a link.
 * - `target="_blank"` always carries `rel="noopener noreferrer"`, whatever
 *   rel the caller passed, so the opened page gets no `window.opener`.
 * - No raw HTML injection: children render through React's text encoding.
 */
import type { ReactNode } from 'react';
import Link, { type LinkProps } from '@mui/material/Link';
import Box from '@mui/material/Box';
import { checkSafeUrl, relFor } from '@/lib/safe-url';

export interface SafeExternalLinkProps extends Omit<LinkProps, 'href' | 'rel'> {
  href: string | null | undefined;
  children: ReactNode;
  /** Defaults to a new tab for external URLs. */
  target?: '_blank' | '_self';
  rel?: string;
  /** Shown (as text) instead of the link when the URL is refused. */
  fallback?: ReactNode;
}

export function SafeExternalLink({
  href,
  children,
  target,
  rel,
  fallback,
  ...rest
}: SafeExternalLinkProps) {
  const decision = checkSafeUrl(href);
  if (!decision.ok) {
    return (
      <Box component="span" data-safe-url-refused={decision.reason}>
        {fallback ?? children}
      </Box>
    );
  }
  const effectiveTarget = target ?? (decision.external ? '_blank' : undefined);
  return (
    <Link
      {...rest}
      href={decision.href}
      target={effectiveTarget}
      rel={relFor(effectiveTarget, rel)}
    >
      {children}
    </Link>
  );
}

export default SafeExternalLink;
