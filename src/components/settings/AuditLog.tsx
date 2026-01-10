import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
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
      activity.metadata?.description
        ?.toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      activity.profiles?.full_name
        ?.toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      activity.entity_type?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Audit Log</CardTitle>
        <CardDescription>
          Track all system activities and changes
        </CardDescription>
        <div className="flex gap-2 pt-4">
          <div className="relative flex-1">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search activities..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button variant="outline" size="icon" aria-label="Filter activities">
            <FilterListIcon className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[600px]">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <Skeleton key={`skeleton-${i}`} className="h-20 w-full" />
              ))}
            </div>
          ) : filteredActivities?.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No activities found</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredActivities?.map((activity) => (
                <div
                  key={activity.id}
                  className="flex items-start gap-3 p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">
                        {activity.profiles?.full_name || "System"}
                      </p>
                      <Badge variant="outline" className="text-xs">
                        {activity.entity_type}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {activity.metadata?.description || activity.action}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDistanceToNow(
                        new Date(activity.created_at ?? new Date()),
                        {
                          addSuffix: true,
                        }
                      )}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
