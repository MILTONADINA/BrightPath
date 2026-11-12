/**
 * Forum Detail (BPB-LMS-FORUM-MODEL, spec 68 D4).
 *
 * Resolves the forum from the caller's own forum list (GET /lms/forums: the
 * spec defines no single-forum read), so a forum the caller may not see
 * renders the same neutral state as one that does not exist. In an active
 * forum the caller can start a topic; a topic opens by id (?topic=...) because
 * the spec defines no topic listing yet (open question O-68-TOPIC-LIST).
 * Lifecycle actions appear only when the server reports the capability.
 */
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { ForumLifecycleActions } from "@/components/lms/forum/ForumLifecycleActions";
import { STATE_LABEL } from "@/components/lms/forum/ForumList";
import { ForumDenied, OnlineOnlyNotice } from "@/components/lms/forum/ForumNotices";
import { TopicComposer } from "@/components/lms/forum/TopicComposer";
import { TopicThread } from "@/components/lms/forum/TopicThread";
import { FORUM_PAGE_LIMIT, useLmsForums } from "@/hooks/queries/useLmsForumModel";
import { LmsOfflineBanner } from "@/components/lms-offline/LmsOfflineBanner";

export default function ForumDetail() {
  const { forumId } = useParams<{ forumId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const topicId = searchParams.get("topic");
  const forums = useLmsForums(FORUM_PAGE_LIMIT);
  const [announcement, setAnnouncement] = useState("");
  const backToForums = () => {
    void navigate("/lms/forums");
  };
  const forum = forums.data?.items.find((f) => f.id === forumId);

  const back = (
    <Box>
      <Button size="small" startIcon={<ArrowBackIcon />} onClick={backToForums}>
        Back to forums
      </Button>
    </Box>
  );

  if (forums.isLoading) {
    return (
      <Box aria-busy="true" aria-label="Loading forum" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <Skeleton variant="text" width="40%" height={48} />
        <Skeleton variant="rounded" height={160} />
      </Box>
    );
  }
  if (forums.error) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {back}
        <LmsOfflineBanner />
        <Alert severity="error" role="alert">
          This forum could not be loaded. Check your connection and try again.
        </Alert>
      </Box>
    );
  }
  if (!forumId || !forum) return <ForumDenied onBack={backToForums} />;

  const active = forum.lifecycle_state === "active";
  const preActive = forum.lifecycle_state === "draft" || forum.lifecycle_state === "reviewed";

  return (
    <Box component="section" aria-label="Forum" sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      {back}
      <LmsOfflineBanner />
      <Box role="status" aria-live="polite" data-testid="forum-detail-live-region" sx={{ position: "absolute", left: -10000 }}>
        {announcement}
      </Box>
      <PageHeader title={forum.title} description={forum.description ?? undefined} />
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
        {preActive && <Chip size="small" color="warning" label="Draft" />}
        {!active && !preActive && <Chip size="small" label={STATE_LABEL[forum.lifecycle_state] ?? "Unavailable"} />}
        <ForumLifecycleActions forum={forum} onDone={setAnnouncement} />
      </Box>
      <OnlineOnlyNotice />
      {!active ? (
        <Alert severity="info">
          {preActive
            ? "This forum is a draft. Topics can be started after it is reviewed and published."
            : "This forum is not open for discussion."}
        </Alert>
      ) : topicId ? (
        <TopicThread topicId={topicId} onBack={backToForums} />
      ) : (
        <TopicComposer
          forumId={forum.id}
          onCreated={(id) => setSearchParams({ topic: id })}
        />
      )}
    </Box>
  );
}
