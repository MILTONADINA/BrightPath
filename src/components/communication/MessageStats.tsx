import { useQuery } from "@tanstack/react-query";
import ChatIcon from "@mui/icons-material/Chat";
import PeopleIcon from "@mui/icons-material/People";
import SendIcon from "@mui/icons-material/Send";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";

export default function MessageStats() {
  const { user } = useAuth();

  const { data: stats } = useQuery({
    queryKey: ["message-stats", user?.id],
    queryFn: async () => {
      const { data: sentMessages } = await supabase
        .from("messages")
        .select("id")
        .eq("sender_id", user?.id || "");

      const { data: receivedMessages } = await supabase
        .from("messages")
        .select("id, recipient_ids")
        .filter("recipient_ids", "cs", `{${user?.id}}`);

      const { data: unreadMessages } = await supabase
        .from("messages")
        .select("id, recipient_ids, read")
        .filter("recipient_ids", "cs", `{${user?.id}}`)
        .eq("read", false);

      return {
        sent: sentMessages?.length || 0,
        received: receivedMessages?.length || 0,
        unread: unreadMessages?.length || 0,
        total: (sentMessages?.length || 0) + (receivedMessages?.length || 0),
      };
    },
    enabled: !!user?.id,
  });

  const statCards = [
    {
      title: "Total Messages",
      value: stats?.total || 0,
      icon: ChatIcon,
      color: "text-blue-500",
    },
    {
      title: "Sent",
      value: stats?.sent || 0,
      icon: SendIcon,
      color: "text-green-500",
    },
    {
      title: "Received",
      value: stats?.received || 0,
      icon: Inbox,
      color: "text-purple-500",
    },
    {
      title: "Unread",
      value: stats?.unread || 0,
      icon: PeopleIcon,
      color: "text-orange-500",
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {statCards.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
              <Icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
