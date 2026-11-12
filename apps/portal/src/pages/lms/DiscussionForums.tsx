/**
 * Discussion Forums (BPB-LMS-FORUM-MODEL, spec 68 D4).
 *
 * Lists the forums the backend returns for the caller (GET /lms/forums,
 * limit 100): active forums, plus drafts the caller authored or may review,
 * marked "Draft". Creating a forum always makes a draft on exactly one class;
 * activation (review, then publish) is offered only when the server reports
 * the capability. Online only in release 1.
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AddIcon from "@mui/icons-material/Add";
import { LmsOfflineBanner } from "@/components/lms-offline/LmsOfflineBanner";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { PageHeader } from "@/components/shared/PageHeader";
import { CreateForumDialog } from "@/components/lms/forum/CreateForumDialog";
import { ForumList } from "@/components/lms/forum/ForumList";
import { ForumTransitionDialog } from "@/components/lms/forum/ForumLifecycleActions";
import { OnlineOnlyNotice } from "@/components/lms/forum/ForumNotices";
import {
  FORUM_PAGE_LIMIT,
  useLmsForums,
  type ForumLifecycleAction,
  type LmsForumItem,
} from "@/hooks/queries/useLmsForumModel";

export default function DiscussionForums() {
  const navigate = useNavigate();
  const forums = useLmsForums(FORUM_PAGE_LIMIT);
  const [createOpen, setCreateOpen] = useState(false);
  const [pending, setPending] = useState<{ forum: LmsForumItem; action: ForumLifecycleAction } | null>(null);
  const [announcement, setAnnouncement] = useState("");

  return (
    <Box component="section" aria-label="Discussion forums" sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <LmsOfflineBanner />
      <PageHeader
        title="Discussion Forums"
        description="Class discussions. New forums stay private drafts until they are reviewed and published."
      />
      <OnlineOnlyNotice />
      <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateOpen(true)}>
          Create forum
        </Button>
      </Box>
      <Box role="status" aria-live="polite" data-testid="forum-live-region" sx={{ position: "absolute", left: -10000 }}>
        {announcement}
      </Box>
      <ForumList
        forums={forums.data?.items}
        isLoading={forums.isLoading}
        error={forums.error}
        onOpen={(forum) => {
          void navigate(`/lms/forums/${encodeURIComponent(forum.id)}`);
        }}
        onActivate={(forum, action) => setPending({ forum, action })}
      />
      <CreateForumDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      <ForumTransitionDialog
        forum={pending?.forum ?? null}
        action={pending?.action ?? null}
        onClose={() => setPending(null)}
        onDone={setAnnouncement}
      />
    </Box>
  );
}
