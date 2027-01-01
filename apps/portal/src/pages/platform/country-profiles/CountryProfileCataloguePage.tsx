import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, List, ListItem, ListItemText, Typography } from '@mui/material';
import { classifyApiFailure, failureMessage, failureReasons } from '@/features/country-profiles/api-errors';
import {
  type ProfileSummary,
  type ProfileVersion,
  contentOf,
  listProfiles,
  publishProfile,
  readProfile,
} from './api';
import { EvidenceRecords } from './EvidenceRecords';
import { EMPTY_FORM, toContent } from './form';
import { ProposalForm } from './ProposalForm';
import { type EvidenceRecord, draftRecord, listRecords, verifyRecord } from './recordsApi';
import { VersionReview } from './VersionReview';

const messageOf = (error: unknown) =>
  [failureMessage(classifyApiFailure(error)), ...failureReasons(error)].join(' ');

/** Feature 11: the platform's country profiles, proposed by one, published by another. */
export default function CountryProfileCataloguePage() {
  const [rows, setRows] = useState<ProfileSummary[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [open, setOpen] = useState<ProfileVersion | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [records, setRecords] = useState<EvidenceRecord[]>([]);
  const [moreRecords, setMoreRecords] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (work: () => Promise<void>) => {
    setBusy(true);
    setFailure(null);
    try {
      await work();
      return true;
    } catch (error) {
      setFailure(messageOf(error));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const load = useCallback(async (after?: string) => {
    const page = await listProfiles(after);
    setRows((held) => (after ? [...held, ...page.items] : page.items));
    setNext(page.next_cursor);
  }, []);

  const loadRecords = useCallback(async (after?: string) => {
    const page = await listRecords(after);
    setRecords((held) => (after ? [...held, ...page.items] : page.items));
    setMoreRecords(page.next_cursor);
  }, []);

  useEffect(() => {
    void run(() => load());
    void run(() => loadRecords());
  }, [run, load, loadRecords]);

  const publish = (code: string, status: ProfileSummary['status'], content: ReturnType<typeof toContent>) =>
    run(async () => {
      await publishProfile(code, status, content);
      setOpen(null);
      await load();
    });

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Typography variant="h4" component="h1" sx={{ mb: 2 }}>
        Country profiles
      </Typography>
      {failure && <Alert severity="error" role="alert" sx={{ mb: 2 }}>{failure}</Alert>}

      <EvidenceRecords
        records={records}
        more={moreRecords !== null}
        busy={busy}
        onMore={() => { void run(() => loadRecords(moreRecords ?? undefined)); }}
        onDraft={(record) => run(async () => { await draftRecord(record); await loadRecords(); })}
        onVerify={(record) => {
          void run(async () => {
            await verifyRecord(record);
            await loadRecords();
            // The open proposal's missing list changes with the verification.
            if (open) setOpen(await readProfile(open));
          });
        }}
      />

      <List aria-label="Country profile versions" sx={{ maxWidth: 720 }}>
        {rows.map((row) => (
          <ListItem
            key={`${row.country_code}-${row.version}`}
            disableGutters
            secondaryAction={
              <Button onClick={() => { void run(async () => setOpen(await readProfile(row))); }}>
                Open {row.country_code} v{row.version}
              </Button>
            }
          >
            <ListItemText primary={`${row.country_code} version ${row.version}`} secondary={row.status} />
          </ListItem>
        ))}
      </List>
      {!busy && rows.length === 0 && <Typography sx={{ mb: 2 }}>No country profile yet.</Typography>}
      {next && <Button onClick={() => { void run(() => load(next)); }} disabled={busy}>Load more</Button>}

      {open && (
        <VersionReview
          profile={open}
          busy={busy}
          onPublish={() => { void publish(open.country_code, 'EVIDENCED', contentOf(open)); }}
          onRetire={() => { void publish(open.country_code, 'RETIRED', contentOf(open)); }}
        />
      )}
      <ProposalForm
        form={form}
        busy={busy}
        records={records}
        onChange={setForm}
        onSave={() => { void publish(form.code, 'PROPOSAL', toContent(form)); }}
      />
    </Box>
  );
}
