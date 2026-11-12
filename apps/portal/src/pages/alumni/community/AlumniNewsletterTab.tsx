/**
 * Newsletter tab (FR-005, US-47.3): composer and approver side by side as two
 * separate actions. Drafts saved in this session are handed to the approver.
 */

import * as React from 'react';
import Box from '@mui/material/Box';
import { useAuth } from '@/contexts/AuthContext';
import { NewsletterApprover } from './NewsletterApprover';
import { NewsletterComposer, type ComposedDraft } from './NewsletterComposer';

export function AlumniNewsletterTab() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId() ?? null;
  const [drafts, setDrafts] = React.useState<ComposedDraft[]>([]);

  const upsert = React.useCallback((draft: ComposedDraft) => {
    setDrafts((list) => {
      const index = list.findIndex((d) => d.id === draft.id);
      if (index < 0) return [draft, ...list].slice(0, 50);
      const next = [...list];
      next[index] = { ...next[index], ...draft, title: next[index].title };
      return next;
    });
  }, []);

  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: '3fr 2fr' } }}>
      <NewsletterComposer organizationId={organizationId} onComposed={upsert} />
      <NewsletterApprover drafts={drafts} onApproved={upsert} />
    </Box>
  );
}
