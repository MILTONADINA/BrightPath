import { useState } from "react";

import InboxIcon from "@mui/icons-material/Inbox";
import SearchIcon from "@mui/icons-material/Search";
import SendIcon from "@mui/icons-material/Send";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import MessagesTable from "@/components/communication/MessagesTable";
import ComposeMessageDialog from "@/components/communication/ComposeMessageDialog";
import MessageStats from "@/components/communication/MessageStats";
import Box from "@mui/material/Box";

export default function MessagingCenter() {
  const [searchQuery, setSearchQuery] = useState("");

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Messaging & Communication</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Send messages, announcements, and communicate with students and staff
          </Box>
        </div>
        <ComposeMessageDialog />
      </Box>

      <MessageStats />

      <Tabs defaultValue="inbox" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList>
          <TabsTrigger value="inbox" sx={{ gap: 1 }}>
            <InboxIcon sx={{ height: 16, width: 16 }} />
            Inbox
          </TabsTrigger>
          <TabsTrigger value="sent" sx={{ gap: 1 }}>
            <SendIcon sx={{ height: 16, width: 16 }} />
            Sent
          </TabsTrigger>
        </TabsList>

        <Card>
          <CardHeader>
            <CardTitle>Search Messages</CardTitle>
            <Box sx={{ position: 'relative' }}>
              <SearchIcon className="top-1/2 transform -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search by subject, sender, or recipient..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ pl: 5 }}
              />
            </Box>
          </CardHeader>
          <CardContent>
            <TabsContent value="inbox" sx={{ mt: 0 }}>
              <MessagesTable searchQuery={searchQuery} messageType="inbox" />
            </TabsContent>
            <TabsContent value="sent" sx={{ mt: 0 }}>
              <MessagesTable searchQuery={searchQuery} messageType="sent" />
            </TabsContent>
          </CardContent>
        </Card>
      </Tabs>
    </Box>
  );
}
