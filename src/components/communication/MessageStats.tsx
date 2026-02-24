import { useQuery } from "@tanstack/react-query";
import ChatIcon from "@mui/icons-material/Chat";
import InboxIcon from "@mui/icons-material/Inbox";
import PeopleIcon from "@mui/icons-material/People";
import SendIcon from "@mui/icons-material/Send";
import { fetchMessageStats } from "@/lib/api/communication";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";

export default function MessageStats() {
  const { user } = useAuth();

  const { data: stats } = useQuery({
    queryKey: ["message-stats", user?.id],
    queryFn: async () => {
      return fetchMessageStats();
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
      icon: InboxIcon,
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
