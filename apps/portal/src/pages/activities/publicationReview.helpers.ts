import { useEffect, useRef, useState } from 'react';
import { hasErrorCode } from './activitiesApi';
import type { ReviewFactsLoader, PublicationReviewFacts, PublishBlock } from './publicationReview';

/**
 * Reads the review facts once, when the screen opens (feature 03 Screen
 * Requirements: "read at open time"). A later change is caught by the
 * server's commit-time re-read, not by polling here. Remount the screen
 * (for example with a React key) to review a different object.
 */
export function useReviewFacts(loader: ReviewFactsLoader | undefined) {
  const loaderRef = useRef(loader);
  const [facts, setFacts] = useState<PublicationReviewFacts | null>(null);
  const [status, setStatus] = useState<'unavailable' | 'loading' | 'ready' | 'error'>(
    loader ? 'loading' : 'unavailable',
  );
  useEffect(() => {
    const read = loaderRef.current;
    if (!read) return undefined;
    let live = true;
    read()
      .then((value) => {
        if (!live) return;
        setFacts(value);
        setStatus('ready');
      })
      .catch(() => {
        if (live) setStatus('error');
      });
    return () => {
      live = false;
    };
  }, []);
  return { facts, status };
}

export function publishBlockFor(error: unknown): PublishBlock {
  if (hasErrorCode(error, 'CONSENT_REVOKED')) return 'CONSENT_CHANGED';
  if (hasErrorCode(error, 'AUDIENCE_WIDENED')) return 'AUDIENCE_WIDENED';
  if (hasErrorCode(error, 'SCAN_UNUSABLE')) return 'SCAN_UNUSABLE';
  return null;
}
