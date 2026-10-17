import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import ChatIcon from "@mui/icons-material/Chat";
import InboxIcon from "@mui/icons-material/Inbox";
import PeopleIcon from "@mui/icons-material/People";
import SendIcon from "@mui/icons-material/Send";
import { fetchMessageStats } from "@/lib/api/communication";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { ErrorState } from "@/components/shared/ErrorState";

export default function MessageStats() {
  const { user } = useAuth();

  const { data: stats, isLoading, error, refetch } = useQuery({
    queryKey: ["message-stats", user?.id],
    queryFn: async () => {
      return fetchMessageStats();
    },
    enabled: !!user?.id,
  });

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Message statistics unavailable"
        message="We couldn't verify the message totals."
        retry={() => void refetch()}
      />
    );
  }

  if (isLoading) {
    return <Box role="status" aria-label="Loading message statistics" sx={{ minHeight: 120 }} />;
  }

  const statCards = [
    {
      title: "Total Messages",
      value: stats?.total || 0,
      icon: ChatIcon,
      color: "primary.main",
    },
    {
      title: "Sent",
      value: stats?.sent || 0,
      icon: SendIcon,
      color: "success.main",
    },
    {
      title: "Received",
      value: stats?.received || 0,
      icon: InboxIcon,
      color: "secondary.main",
    },
    {
      title: "Unread",
      value: stats?.unread || 0,
      icon: PeopleIcon,
      color: "warning.main",
    },
  ];

  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}>
      {statCards.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.title}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.title}</CardTitle>
              <Icon sx={{ height: 16, width: 16, color: stat.color }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</Box>
            </CardContent>
          </Card>
        );
      })}
    </Box>
  );
}
