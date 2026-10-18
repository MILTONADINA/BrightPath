/**
 * Teacher Communication Flow — Orchestrator
 */
import Box from "@mui/material/Box";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { QuotaWarningBanner } from "@/components/quota/QuotaWarningBanner";
import { useTeacherMessagesLogic } from "./hooks/useTeacherMessagesLogic";
import { TeacherMessageComposer } from "./TeacherMessageComposer";
import { TeacherMessageHistory } from "./TeacherMessageHistory";

export default function TeacherMessages() {
  const logic = useTeacherMessagesLogic();

  if (logic.isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}><LoadingSpinner /></Box>;
  }

  // INV-TRUTH-001: a failed sent-message read is not an empty history; keep
  // the composer/history view hidden until the real mailbox can be retried.
  if (logic.messagesError) return <ErrorState error={logic.messagesError} retry={() => { void logic.refetchMessages(); }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Send Messages" description="Communicate with parents and guardians" />
      {logic.channel === "email" && <QuotaWarningBanner featureKey="email_messages" label="Email Messages" unit=" messages" />}
      {logic.channel === "sms" && <QuotaWarningBanner featureKey="sms_messages" label="SMS Messages" unit=" messages" />}
      {logic.channel === "whatsapp" && <QuotaWarningBanner featureKey="whatsapp_messages" label="WhatsApp Messages" unit=" messages" />}
      <TeacherMessageComposer {...logic} />
      <TeacherMessageHistory allSentMessages={logic.allSentMessages} showSentMessages={logic.showSentMessages} setShowSentMessages={logic.setShowSentMessages} />
    </Box>
  );
}
