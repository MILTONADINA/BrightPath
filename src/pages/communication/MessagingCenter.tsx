import { useState } from "react";
import ChatIcon from "@mui/icons-material/Chat";
import SearchIcon from "@mui/icons-material/Search";
import SendIcon from "@mui/icons-material/Send";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import MessagesTable from "@/components/communication/MessagesTable";
import ComposeMessageDialog from "@/components/communication/ComposeMessageDialog";
import MessageStats from "@/components/communication/MessageStats";

export default function MessagingCenter() {
  const [searchQuery, setSearchQuery] = useState("");

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Messaging & Communication</h1>
          <p className="text-muted-foreground">
            Send messages, announcements, and communicate with students and staff
          </p>
        </div>
        <ComposeMessageDialog />
      </div>

      <MessageStats />

      <Tabs defaultValue="inbox" className="space-y-4">
        <TabsList>
          <TabsTrigger value="inbox" className="gap-2">
            <Inbox className="h-4 w-4" />
            Inbox
          </TabsTrigger>
          <TabsTrigger value="sent" className="gap-2">
            <SendIcon className="h-4 w-4" />
            Sent
          </TabsTrigger>
        </TabsList>

        <Card>
          <CardHeader>
            <CardTitle>Search Messages</CardTitle>
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by subject, sender, or recipient..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardHeader>
          <CardContent>
            <TabsContent value="inbox" className="mt-0">
              <MessagesTable searchQuery={searchQuery} messageType="inbox" />
            </TabsContent>
            <TabsContent value="sent" className="mt-0">
              <MessagesTable searchQuery={searchQuery} messageType="sent" />
            </TabsContent>
          </CardContent>
        </Card>
      </Tabs>
    </div>
  );
}
