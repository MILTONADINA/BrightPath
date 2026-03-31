import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import HistoryIcon from "@mui/icons-material/History";
import VisibilityIcon from "@mui/icons-material/Visibility";
import WarningIcon from "@mui/icons-material/Warning";
import MailIcon from "@mui/icons-material/Mail";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import ChatBubbleIcon from "@mui/icons-material/ChatBubble";
import ChatIcon from "@mui/icons-material/Chat";
import CircularProgress from "@mui/material/CircularProgress";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import { format } from "date-fns";

interface SentMessage {
  id: string;
  subject?: string;
  created_at: string;
  channel?: string;
  status?: string;
  body?: string;
  sent_at?: string;
  metadata?: Record<string, unknown>;
  [key: string]: unknown;
}

interface Props {
  allSentMessages: SentMessage[];
  showSentMessages: boolean;
  setShowSentMessages: (v: boolean) => void;
  loading?: boolean;
}

function getStatusChip(status: string) {
  switch (status) {
    case "sent":
    case "delivered":
      return <Chip size="small" color="success" icon={<CheckCircleIcon />} label="Delivered" />;
    case "pending":
      return <Chip size="small" color="default" icon={<AccessTimeIcon />} label="Pending" />;
    case "failed":
      return <Chip size="small" color="error" icon={<WarningIcon />} label="Failed" />;
    case "read":
      return <Chip size="small" color="info" icon={<VisibilityIcon />} label="Read" />;
    default:
      return <Chip size="small" variant="outlined" label={status} />;
  }
}

function getChannelIcon(channel: string) {
  switch (channel) {
    case "email":
      return <MailIcon sx={{ height: 16, width: 16 }} />;
    case "sms":
      return <SmartphoneIcon sx={{ height: 16, width: 16 }} />;
    case "whatsapp":
      return <ChatBubbleIcon sx={{ height: 16, width: 16 }} />;
    default:
      return <ChatIcon sx={{ height: 16, width: 16 }} />;
  }
}

export function TeacherMessageHistory({ allSentMessages, showSentMessages, setShowSentMessages, loading }: Props) {
  return (
    <Card>
      <CardHeader
        title={
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <HistoryIcon sx={{ height: 20, width: 20 }} />
            <Typography variant="h6">Sent Messages</Typography>
          </Box>
        }
        subheader="Track delivery status of your messages"
        action={
          <Button variant="outlined" size="small" onClick={() => setShowSentMessages(!showSentMessages)}>
            {showSentMessages ? "Hide" : "Show"} History
          </Button>
        }
      />
      {showSentMessages && (
        <CardContent>
          {loading ? (
            <Box sx={{ textAlign: "center", py: 4 }}>
              <CircularProgress size={24} />
            </Box>
          ) : allSentMessages && allSentMessages.length > 0 ? (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              {allSentMessages.map((message) => (
                <Box
                  key={message.id}
                  sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 2, display: "flex", flexDirection: "column", gap: 1 }}
                >
                  <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                    <Box sx={{ flex: 1 }}>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
                        {getChannelIcon(message.channel ?? "other")}
                        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                          {message.subject || "No subject"}
                        </Typography>
                        {getStatusChip(message.status ?? "pending")}
                      </Box>
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}
                      >
                        {message.body}
                      </Typography>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 2, mt: 1, fontSize: "0.75rem", color: "text.secondary" }}>
                        <span>Sent: {format(new Date(message.created_at), "MMM d, yyyy h:mm a")}</span>
                        {message.sent_at && (
                          <span>Delivered: {format(new Date(message.sent_at), "MMM d, yyyy h:mm a")}</span>
                        )}
                        {message.metadata?.read_at && (
                          <span>Read: {format(new Date(message.metadata.read_at as string), "MMM d, yyyy h:mm a")}</span>
                        )}
                      </Box>
                    </Box>
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: "center", py: 4, color: "text.secondary" }}>
              <ChatIcon sx={{ height: 48, width: 48, mx: "auto", mb: 2, opacity: 0.5 }} />
              <Typography>No sent messages yet</Typography>
            </Box>
          )}
        </CardContent>
      )}
    </Card>
  );
}
