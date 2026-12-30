/**
 * External community link publish form (FR-009, US-47.6). A link publishes
 * only with a responsible owner, a privacy notice, a moderation notice and an
 * exit path; the server gate has no bypass and answers 422
 * `ALUMNI.COMMUNITY.LINK_INCOMPLETE` with `details.missing`, which this form
 * lists. The provider name is a plain label: nothing here signs in to, shares
 * with or vouches for Facebook, LinkedIn, WhatsApp or any other provider.
 */

import * as React from 'react';
import { useMutation } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  publishCommunityLink,
  readAlumniCommunityError,
  type CommunityLink,
  type CommunityLinkMissingReason,
} from '@/lib/api/alumni-community';
import { COMMUNITY_MESSAGES, MISSING_LABELS, NO_ENDORSEMENT_TEXT, messageForCode, type CodedMessage } from './community-copy';
import { StatusNotice } from './community-ui';
import { TARGET_SX, useIntent } from './community-ui.helpers';

type Field = 'provider_label' | 'title' | 'url' | 'owner_principal_id' | 'privacy_notice_ref' | 'moderation_notice_ref' | 'exit_path';
type Values = Record<Field, string>;

const EMPTY: Values = {
  provider_label: '',
  title: '',
  url: '',
  owner_principal_id: '',
  privacy_notice_ref: '',
  moderation_notice_ref: '',
  exit_path: '',
};

const blank = (v: string) => v.trim().length === 0;

/** Same rules as the server gate (communityLinkMissing); the server stays authoritative. */
function localMissing(values: Values): CommunityLinkMissingReason[] {
  const missing: CommunityLinkMissingReason[] = [];
  if (blank(values.owner_principal_id)) missing.push('owner');
  if (blank(values.privacy_notice_ref)) missing.push('privacy_notice');
  if (blank(values.moderation_notice_ref)) missing.push('moderation_notice');
  if (blank(values.exit_path)) missing.push('exit_path');
  try {
    if (new URL(values.url.trim()).protocol !== 'https:') missing.push('url_not_https');
  } catch {
    missing.push('url_not_https');
  }
  return missing;
}

export function CommunityLinkForm({
  organizationId,
  currentUserId,
  onPublished,
}: {
  organizationId: string | null;
  currentUserId: string | null;
  onPublished: (link: CommunityLink) => void;
}) {
  const [values, setValues] = React.useState<Values>(EMPTY);
  const [missing, setMissing] = React.useState<CommunityLinkMissingReason[]>([]);
  const [notice, setNotice] = React.useState<CodedMessage | null>(null);
  const { intentId, renew } = useIntent();

  const set = (field: Field, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    renew();
    setNotice(null);
  };

  const mutation = useMutation({
    mutationFn: () =>
      publishCommunityLink(
        {
          organization_id: organizationId as string,
          provider_label: values.provider_label.trim(),
          title: values.title.trim(),
          url: values.url.trim(),
          owner_principal_id: values.owner_principal_id.trim(),
          privacy_notice_ref: values.privacy_notice_ref.trim(),
          moderation_notice_ref: values.moderation_notice_ref.trim(),
          exit_path: values.exit_path.trim(),
        },
        intentId,
      ),
    onSuccess: (link) => {
      onPublished(link);
      setValues(EMPTY);
      setMissing([]);
      setNotice({ tone: 'success', text: 'Published with its owner, notices and exit path.' });
      renew();
    },
    onError: (error) => {
      const parsed = readAlumniCommunityError(error);
      setMissing(parsed.code === 'ALUMNI.COMMUNITY.LINK_INCOMPLETE' ? parsed.missing : []);
      setNotice(messageForCode(parsed.code, COMMUNITY_MESSAGES));
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const local = localMissing(values);
    const textOk = values.provider_label.trim().length >= 1 && values.title.trim().length >= 3;
    if (local.length > 0 || !textOk) {
      setMissing(local);
      setNotice(local.length > 0
        ? COMMUNITY_MESSAGES['ALUMNI.COMMUNITY.LINK_INCOMPLETE']
        : { tone: 'error', text: 'Add a provider name and a title of at least 3 characters.' });
      return;
    }
    mutation.mutate();
  };

  const field = (name: Field, label: string, max: number, extra: { multiline?: boolean; helperText?: string } = {}) => (
    <TextField
      label={label}
      value={values[name]}
      required
      onChange={(e) => set(name, e.target.value)}
      multiline={extra.multiline}
      minRows={extra.multiline ? 2 : undefined}
      helperText={extra.helperText}
      error={missing.some((m) => fieldFor(m) === name)}
      slotProps={{ htmlInput: { maxLength: max }, input: { sx: TARGET_SX } }}
      fullWidth
    />
  );

  return (
    <Paper variant="outlined" sx={{ p: 2 }} component="section" aria-labelledby="community-link-form-heading">
      <Stack spacing={2} component="form" noValidate onSubmit={submit}>
        <Typography id="community-link-form-heading" variant="h6" component="h2">
          Publish an external community link
        </Typography>
        <Typography variant="body2" color="text.secondary">{NO_ENDORSEMENT_TEXT}</Typography>
        {!organizationId && (
          <StatusNotice message={{ tone: 'warning', text: 'Choose a school before publishing a community link.' }} />
        )}
        {field('provider_label', 'Provider name', 50, { helperText: 'A label only, for example the app the group uses' })}
        {field('title', 'Community name', 200)}
        {field('url', 'Link (https only)', 2048)}
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
          {field('owner_principal_id', 'Responsible owner (staff user id)', 64)}
          <Button
            variant="outlined"
            sx={{ ...TARGET_SX, whiteSpace: 'nowrap' }}
            disabled={!currentUserId}
            onClick={() => currentUserId && set('owner_principal_id', currentUserId)}
          >
            I am the owner
          </Button>
        </Box>
        {field('privacy_notice_ref', 'Privacy notice', 500, { multiline: true })}
        {field('moderation_notice_ref', 'Moderation notice', 500, { multiline: true })}
        {field('exit_path', 'Exit path (how members leave)', 1000, { multiline: true })}
        {missing.length > 0 && (
          <Box component="ul" data-testid="community-link-missing" sx={{ m: 0, pl: 3 }}>
            {missing.map((m) => <li key={m}><Typography variant="body2">{MISSING_LABELS[m]}</Typography></li>)}
          </Box>
        )}
        <StatusNotice message={notice} testId="community-link-status" />
        <Box>
          <Button type="submit" variant="contained" sx={TARGET_SX} disabled={!organizationId || mutation.isPending}>
            {mutation.isPending ? 'Publishing...' : 'Publish link'}
          </Button>
        </Box>
      </Stack>
    </Paper>
  );
}

function fieldFor(reason: CommunityLinkMissingReason): Field {
  switch (reason) {
    case 'owner': return 'owner_principal_id';
    case 'privacy_notice': return 'privacy_notice_ref';
    case 'moderation_notice': return 'moderation_notice_ref';
    case 'exit_path': return 'exit_path';
    case 'url_not_https': return 'url';
  }
}
