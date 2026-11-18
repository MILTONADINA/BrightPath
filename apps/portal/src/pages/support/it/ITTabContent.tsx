/**
 * Ticket list panel (spec Screen Requirements: ticket list and dialog).
 *
 * Cursor-paged from `GET /it-support/tickets?after=&limit=`; the server
 * returns only requester-own or ICT-scoped tickets. Each row is a keyboard
 * reachable button with a full accessible name; status and priority are text.
 *
 * The former Network and Security tabs were honest empty placeholders with no
 * backing data; they are not part of feature 20 and are no longer rendered.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import Typography from '@mui/material/Typography';
import { useIctTickets } from '@/hooks/useITSupport';
import type { IctTicket } from '@/components/ict-support/ict-types';
import {
  ICT_CATEGORY_LABEL, ICT_PRIORITY_LABEL, ICT_STATUS_LABEL, labelOf, shortRef, useIctDateFormatter,
} from '@/components/ict-support/ict-format';
import { IctLoadMore, IctQueryState } from '@/components/ict-support/IctViewStates';
import { TicketDetailDrawer } from '@/components/ict-support/TicketDetailDrawer';
import { getPriorityBadge, getStatusBadge } from './ITTabContent.helpers';

function TicketRow({ ticket, onOpen }: { ticket: IctTicket; onOpen: (id: string) => void }) {
  const fmt = useIctDateFormatter();
  const name = `${ticket.title}. Status: ${labelOf(ICT_STATUS_LABEL, ticket.status)}. ${labelOf(ICT_PRIORITY_LABEL, ticket.priority)}.`;
  return (
    <ListItemButton
      onClick={() => onOpen(ticket.id)}
      aria-label={`Open ticket: ${name}`}
      sx={{ minHeight: 48, border: 1, borderColor: 'divider', borderRadius: 1, mb: 1, alignItems: 'flex-start', flexDirection: 'column' }}
    >
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography component="span" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{ticket.title}</Typography>
        {getStatusBadge(ticket.status)}
        {getPriorityBadge(ticket.priority)}
      </Box>
      <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>
        {labelOf(ICT_CATEGORY_LABEL, ticket.category)} · Reference {shortRef(ticket.id)} · Opened {fmt(ticket.created_at)}
      </Typography>
    </ListItemButton>
  );
}

export function TicketsPanel() {
  const query = useIctTickets();
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <Box component="section" aria-labelledby="ict-tickets-heading">
      <Typography id="ict-tickets-heading" component="h2" variant="h6" sx={{ mb: 2 }}>Support tickets</Typography>
      <IctQueryState
        query={query}
        label="tickets"
        isEmpty={query.rows.length === 0}
        emptyTitle="No open tickets"
        emptyMessage="Tickets you raise, or that you look after, appear here."
      >
        <List aria-label="Support tickets" disablePadding>
          {query.rows.map((t) => <TicketRow key={t.id} ticket={t} onOpen={setOpenId} />)}
        </List>
        <IctLoadMore
          hasNextPage={query.hasNextPage}
          isFetchingNextPage={query.isFetchingNextPage}
          fetchNextPage={query.fetchNextPage}
          label="tickets"
        />
      </IctQueryState>
      <TicketDetailDrawer ticketId={openId} onClose={() => setOpenId(null)} />
    </Box>
  );
}
