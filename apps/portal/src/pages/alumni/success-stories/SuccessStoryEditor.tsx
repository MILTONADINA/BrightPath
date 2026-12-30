// Feature 45 "Success stories" editor (FR-008, US-45.6).
// Route (wired by the integrator, see .git/p5-stage/portal-success-stories):
// /alumni/success-stories, optional ?subject=<alumni record id>.
//
// Steps: draft -> claim verification -> subject authority / lawful basis ->
// exact approved fields, audience and expiry -> preview and publish.
// Online-only: nothing is cached or queued (LB-18). There is no read endpoint,
// so the editor holds only rows the server returned in this session; leaving
// the page discards them (the records stay on the server).

import { useCallback, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, Stack, Step, StepButton, StepContent, Stepper, Typography } from '@mui/material';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import type {
  StoryClaimVerification,
  StoryDraft,
  StoryPublication,
  StorySubjectAuthority,
  StoryWithdrawal,
} from '@/lib/api/alumni-success-stories';
import { OfflineNotice } from '../mentorship/mentorship-ui';
import { TARGET_SX, useFocusReturn } from '../mentorship/mentorship-ui.helpers';
import StoryAuthorityStep from './StoryAuthorityStep';
import StoryClaimStep from './StoryClaimStep';
import StoryDraftStep from './StoryDraftStep';
import StoryPreviewPublish from './StoryPreviewPublish';
import StoryPublishSettings from './StoryPublishSettings';
import StoryWithdrawDialog from './StoryWithdrawDialog';
import { isDenied, STORY_ERROR_TEXT, type StoryError } from './story-errors';
import {
  EMPTY_EDITOR,
  EMPTY_SETTINGS,
  applyWithdrawal,
  authorityCurrent,
  claimCurrent,
  expiryIso,
  pruneFields,
  stateText,
  withDraft,
  type PublishSettings,
  type StoryEditorState,
} from './story-state';
import { NoMentorshipAuthorityNote, StoryErrorAlert } from './story-ui';

const STEP_LABELS = [
  'Draft',
  'Claim verification',
  'Subject authority or lawful basis',
  'Fields, audience and expiry',
  'Preview and publish',
] as const;

export default function SuccessStoryEditor() {
  const online = useOnlineStatus();
  const [params] = useSearchParams();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focus = useFocusReturn(headingRef);
  const [editor, setEditor] = useState<StoryEditorState>(EMPTY_EDITOR);
  const [settings, setSettings] = useState<PublishSettings>(EMPTY_SETTINGS);
  const [active, setActive] = useState(0);
  const [pageError, setPageError] = useState<StoryError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  // Remounting the steps after a conflict starts fresh intents from what the
  // server confirmed; there is no server read to reload from.
  const [generation, setGeneration] = useState(0);

  const onError = useCallback((e: StoryError) => {
    setNotice(null);
    setPageError(e);
  }, []);

  const heading = (
    <Typography ref={headingRef} tabIndex={-1} component="h1" variant="h4" sx={{ outline: 'none' }}>
      Success stories
    </Typography>
  );

  if (!online) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          {heading}
          <OfflineNotice what="Editing success stories" />
        </Stack>
      </Box>
    );
  }

  if (isDenied(pageError)) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          {heading}
          <Alert severity="info" role="status" data-testid="story-denied" data-error-kind={pageError?.kind}>
            {pageError ? STORY_ERROR_TEXT[pageError.kind] : ''}
          </Alert>
          <NoMentorshipAuthorityNote />
        </Stack>
      </Box>
    );
  }

  const done = [
    !!editor.draft,
    claimCurrent(editor),
    authorityCurrent(editor),
    !!settings.audience && settings.fields.length > 0 && !!expiryIso(settings.expiryDate),
    editor.state === 'PUBLISHED' && !!editor.publication && !editor.publication.withdrawn_at,
  ];
  const withdrawn = editor.state === 'WITHDRAWN';
  const locked = withdrawn || pageError?.kind === 'conflict';

  const saved = (draft: StoryDraft) => {
    setPageError(null);
    setEditor(withDraft(draft));
    setActive(1);
  };
  const verified = (claim: StoryClaimVerification) => {
    setPageError(null);
    setEditor((s) => ({ ...s, claim }));
    setActive(2);
  };
  const recorded = (authority: StorySubjectAuthority) => {
    setPageError(null);
    const next = { ...editor, authority };
    setEditor(next);
    setSettings((p) => pruneFields(p, next));
    setActive(3);
  };
  const published = (publication: StoryPublication) => {
    setPageError(null);
    setEditor((s) => ({ ...s, publication, state: 'PUBLISHED' }));
    setNotice('Story published. Only the approved fields are disclosed, to the chosen audience, until expiry.');
  };
  const withdrawnDone = (w: StoryWithdrawal) => {
    setWithdrawing(false);
    setPageError(null);
    setEditor((s) => applyWithdrawal(s, w, new Date()));
    setNotice(
      w.kind === 'CORRECTED'
        ? `Story taken down for correction. ${w.publications_closed} publication(s) closed. Verify the claims again before republishing.`
        : `Story withdrawn. ${w.publications_closed} publication(s) closed. No new disclosure; the record is kept.`,
    );
    if (w.kind === 'CORRECTED') setActive(1);
    focus.restore();
  };
  const closeWithdraw = () => {
    setWithdrawing(false);
    focus.restore();
  };
  const reload = () => {
    setPageError(null);
    setGeneration((g) => g + 1);
    headingRef.current?.focus();
  };
  const startOver = () => {
    setEditor(EMPTY_EDITOR);
    setSettings(EMPTY_SETTINGS);
    setPageError(null);
    setNotice(null);
    setActive(0);
    setGeneration((g) => g + 1);
    headingRef.current?.focus();
  };

  const body = (i: number) => {
    const common = { disabled: locked, onError };
    switch (i) {
      case 0:
        return (
          <StoryDraftStep
            {...common}
            draft={editor.draft}
            initialSubject={params.get('subject') ?? ''}
            onSaved={saved}
          />
        );
      case 1:
        return <StoryClaimStep {...common} editor={editor} onVerified={verified} />;
      case 2:
        return <StoryAuthorityStep {...common} editor={editor} onRecorded={recorded} />;
      case 3:
        return <StoryPublishSettings editor={editor} settings={settings} disabled={locked} onChange={setSettings} />;
      default:
        return <StoryPreviewPublish {...common} editor={editor} settings={settings} onPublished={published} />;
    }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Stack spacing={2}>
        {heading}
        <NoMentorshipAuthorityNote />
        <Typography role="status" data-testid="story-state">
          Status: {stateText(editor)}
        </Typography>
        {notice && (
          <Alert severity="success" role="status">
            {notice}
          </Alert>
        )}
        {pageError && (
          <Stack spacing={1}>
            {pageError.kind === 'not-found' && !editor.draft ? (
              <Alert severity="error" role="alert" data-error-kind="not-found">
                The alumni record was not found, or you are not allowed to write a story about it.
              </Alert>
            ) : (
              <StoryErrorAlert error={pageError} />
            )}
            {pageError.kind === 'conflict' && (
              <Button variant="outlined" onClick={reload} sx={{ ...TARGET_SX, alignSelf: 'flex-start' }}>
                Reload editor
              </Button>
            )}
            {pageError.kind === 'not-found' && (
              <Button variant="outlined" onClick={startOver} sx={{ ...TARGET_SX, alignSelf: 'flex-start' }}>
                Start a new story
              </Button>
            )}
          </Stack>
        )}
        <Stepper key={generation} nonLinear activeStep={active} orientation="vertical">
          {STEP_LABELS.map((label, i) => (
            <Step key={label} completed={done[i]} disabled={i > 0 && !editor.draft}>
              <StepButton
                onClick={() => setActive(i)}
                sx={TARGET_SX}
                optional={<Typography variant="caption">{done[i] ? 'Done' : 'Not done'}</Typography>}
              >
                {label}
              </StepButton>
              {/* Kept mounted so an unconfirmed (lost-response) intent survives step changes. */}
              <StepContent slotProps={{ transition: { unmountOnExit: false } }}>{body(i)}</StepContent>
            </Step>
          ))}
        </Stepper>
        {editor.draft && !withdrawn && (
          <Button
            variant="outlined"
            color="error"
            onClick={() => {
              focus.remember();
              setWithdrawing(true);
            }}
            disabled={pageError?.kind === 'conflict'}
            sx={{ ...TARGET_SX, alignSelf: 'flex-start' }}
          >
            Withdraw or correct
          </Button>
        )}
        {withdrawn && (
          <Button variant="outlined" onClick={startOver} sx={{ ...TARGET_SX, alignSelf: 'flex-start' }}>
            Start a new story
          </Button>
        )}
      </Stack>
      {withdrawing && editor.draft && (
        <StoryWithdrawDialog
          storyId={editor.draft.id}
          onClose={closeWithdraw}
          onDone={withdrawnDone}
          onError={(e) => {
            setWithdrawing(false);
            onError(e);
            focus.restore();
          }}
        />
      )}
    </Box>
  );
}
