/**
 * Platform admin: versioned commercial offer catalogue (feature 36 FR-008,
 * BP-SAAS-CATALOG-001). Lists offers keyset-paged (100 per page, "Load
 * more"), drafts new versions and approves drafts by a second operator. Each
 * row states its approval and validity in text, not by colour alone.
 */
import { useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import { tenantLifecyclePath } from '@/pages/platform/tenantLifecycleLinks';
import { backendApi } from '@/lib/backend-api';
import { OFFLINE_COPY, isDenied } from '../lifecycle-screen-shared';
import OfferApprovalDialog from './OfferApprovalDialog';
import OfferCreateDialog from './OfferCreateDialog';
import {
  DENIED_COPY,
  OFFER_STATUS_LABEL,
  formatInstant,
  offerStatus,
  platformRefusalMessage,
  useOnline,
  type CommercialOffer,
  type OfferPage,
} from './platform-lifecycle-shared';

const PAGE_SIZE = 100;
const QUERY_KEY = ['platform', 'commercial-offers', 'pages'];
const VISUALLY_HIDDEN = {
  position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap',
} as const;

interface CommercialOffersPageProps {
  /** Shown inside Tenant Provisioning: a section heading and the activation link. */
  embedded?: boolean;
  /** A tenant a server answer named; each new object opens a draft addressed to it. */
  draftFor?: { tenantId: string };
}

export default function CommercialOffersPage({ embedded = false, draftFor }: CommercialOffersPageProps) {
  const online = useOnline();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    if (draftFor) setCreating(true);
  }, [draftFor]);
  const [approving, setApproving] = useState<CommercialOffer | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeRef = useRef<HTMLDivElement>(null);

  // Focus moves to the outcome when the triggering row button no longer exists.
  useEffect(() => {
    if (notice) noticeRef.current?.focus();
  }, [notice]);

  const offers = useInfiniteQuery({
    queryKey: QUERY_KEY,
    retry: false,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const params: Record<string, string | number> = { limit: PAGE_SIZE };
      if (pageParam) params.cursor = pageParam;
      const response = await backendApi.get<OfferPage>('/platform/commercial-offers', { params });
      return response.data;
    },
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });

  const refresh = (message: string) => {
    setNotice(message);
    void queryClient.invalidateQueries({ queryKey: ['platform', 'commercial-offers'] });
  };

  const rows = offers.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Box sx={{ p: embedded ? 0 : 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <Typography variant={embedded ? 'h6' : 'h4'} component={embedded ? 'h2' : 'h1'}>Commercial offers</Typography>
        <Button variant="contained" onClick={() => setCreating(true)} disabled={!online}>
          Draft an offer
        </Button>
      </Box>
      <Typography variant="body2">
        Only an approved, current offer addressed to a tenant can become its subscription terms.
        Drafts and expired offers are never shown to tenants.
      </Typography>
      {!online && <Alert severity="warning" role="status">{OFFLINE_COPY}</Alert>}
      {notice && (
        <Alert severity="success" role="status" ref={noticeRef} tabIndex={-1} onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {offers.isLoading ? (
        <Skeleton variant="rounded" height={240} aria-label="Loading offers" />
      ) : offers.isError ? (
        <Alert severity={isDenied(offers.error) ? 'info' : 'error'}>
          {isDenied(offers.error) ? DENIED_COPY : platformRefusalMessage(offers.error)}
        </Alert>
      ) : rows.length === 0 ? (
        <Alert severity="info" role="status">No offers have been drafted yet.</Alert>
      ) : (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small" aria-label="Commercial offers">
              <TableHead>
                <TableRow>
                  <TableCell scope="col">Offer</TableCell>
                  <TableCell scope="col">Plan</TableCell>
                  <TableCell scope="col">Tenant</TableCell>
                  <TableCell scope="col">Price</TableCell>
                  <TableCell scope="col">Valid</TableCell>
                  <TableCell scope="col">Status</TableCell>
                  <TableCell scope="col"><Box component="span" sx={VISUALLY_HIDDEN}>Actions</Box></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((offer) => {
                  const status = offerStatus(offer);
                  return (
                    <TableRow key={offer.id}>
                      <TableCell>{offer.offer_key} v{offer.version}</TableCell>
                      <TableCell>{offer.plan_code}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace' }}>{offer.eligible_tenant_id}</TableCell>
                      <TableCell>
                        {offer.price_amount === null ? 'Unpriced' : `${offer.currency} ${offer.price_amount} / ${offer.billing_period}`}
                      </TableCell>
                      <TableCell>
                        {formatInstant(offer.valid_from)} – {formatInstant(offer.valid_to)}
                      </TableCell>
                      <TableCell>
                        {OFFER_STATUS_LABEL[status]}
                        {offer.approved_at ? ` (approved ${formatInstant(offer.approved_at)})` : ''}
                      </TableCell>
                      <TableCell>
                        {embedded && status === 'approved' && (
                          <Button size="small" component={RouterLink} to={tenantLifecyclePath(offer.eligible_tenant_id)} sx={{ minHeight: 48 }}>
                            Activate for this tenant
                          </Button>
                        )}
                        {offer.state === 'draft' && (
                          <Button size="small" variant="outlined" disabled={!online} onClick={() => setApproving(offer)}>
                            Review and approve
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
          {offers.hasNextPage && (
            <Box sx={{ p: 2, display: 'flex', justifyContent: 'center' }}>
              <Button onClick={() => void offers.fetchNextPage()} disabled={offers.isFetchingNextPage}>
                {offers.isFetchingNextPage ? 'Loading…' : 'Load more'}
              </Button>
            </Box>
          )}
        </Paper>
      )}
      {offers.isFetchNextPageError && (
        <Alert severity="error">{platformRefusalMessage(offers.error)}</Alert>
      )}
      <OfferCreateDialog
        open={creating}
        tenantId={draftFor?.tenantId}
        onClose={() => setCreating(false)}
        onDone={(offer) => {
          setCreating(false);
          refresh(`Draft ${offer.offer_key} v${offer.version} saved. A different operator must approve it.`);
        }}
      />
      <OfferApprovalDialog
        open={approving !== null}
        offer={approving}
        onClose={() => setApproving(null)}
        onDone={(offer) => {
          setApproving(null);
          refresh(`Offer ${offer.offer_key} v${offer.version} approved.`);
        }}
      />
    </Box>
  );
}
