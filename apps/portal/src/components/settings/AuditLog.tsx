import Box from "@mui/material/Box";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import FilterListIcon from "@mui/icons-material/FilterList";
import SearchIcon from "@mui/icons-material/Search";
import { Badge } from "@/components/ui/badge";
import { useActivities } from "@/hooks/useActivityFeed";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistanceToNow } from "date-fns";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useState } from "react";

export function AuditLog() {
  const [searchTerm, setSearchTerm] = useState("");
  const { data: activities, isLoading } = useActivities(100);

  const filteredActivities = activities?.filter(
    (activity) =>
      activity.metadata?.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      activity.profiles?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      activity.entity_type?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Audit Log</CardTitle>
        <CardDescription>Track all system activities and changes</CardDescription>
        <Box sx={{ display: 'flex', gap: 1, pt: 2 }}>
          <Box sx={{ position: 'relative', flex: 1 }}>
            <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
            <Input placeholder="Search activities..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} sx={{ pl: 5 }} />
          </Box>
          <Button variant="outline" size="icon" aria-label="Filter activities">
            <FilterListIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
          </Button>
        </Box>
      </CardHeader>
      <CardContent>
        <ScrollArea sx={{ height: '600px' }}>
          {isLoading ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <Skeleton key={`skeleton-${i}`} sx={{ height: 80, width: '100%' }} />
              ))}
            </Box>
          ) : filteredActivities?.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <Box component="p" sx={{ color: 'text.secondary' }}>No activities found</Box>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {filteredActivities?.map((activity) => (
                <Box key={activity.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, p: 2, border: 1, borderColor: 'divider', borderRadius: 2, '&:hover': { bgcolor: 'action.hover' }, transition: 'all 0.2s' }}>
                  <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box component="p" sx={{ fontWeight: 500 }}>{activity.profiles?.full_name || "System"}</Box>
                      <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>{activity.entity_type}</Badge>
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {activity.metadata?.description || activity.action}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {formatDistanceToNow(new Date(activity.created_at ?? new Date()), { addSuffix: true })}
                    </Box>
                  </Box>
                </Box>
              ))}
            </Box>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
