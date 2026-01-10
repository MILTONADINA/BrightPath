import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CreateBehaviorRecordDialog } from "./BehaviorRecordDialog";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export function BehaviorTrackingTab() {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const { profile } = useAuth();

  const { data: records = [], isLoading } = useQuery({
    queryKey: ["behavior-records", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("behavior_records")
        .select(`
          id,
          type,
          category,
          description,
          points,
          incident_date,
          created_at,
          student:students (
            first_name,
            last_name,
            admission_number
          ),
          reporter:staff (
            first_name,
            last_name
          )
        `)
        .eq("tenant_id", profile?.tenant_id)
        .order("incident_date", { ascending: false })
        .limit(50);

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id
  });


interface IBehaviorRecord {
  id: string;
  type: "positive" | "negative" | "neutral";
  category: string;
  description: string;
  points: number;
  incident_date: string;
  created_at: string;
  student: {
    first_name: string;
    last_name: string;
    admission_number: string;
  };
  reporter: {
    first_name: string;
    last_name: string;
  };
}

      const behaviorSummary = {
        totalRecords: records.length,
        positiveCount: records.filter((r: { type: string }) => r.type === "positive").length,
        negativeCount: records.filter((r: { type: string }) => r.type === "negative").length,
        neutralCount: records.filter((r: { type: string }) => r.type === "neutral").length,
        averageScore: records.length > 0
          ? Number((records.reduce((sum: number, r: { points: number }) => sum + (r.points || 0), 0) / records.length).toFixed(1))
          : 0,
      };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "positive": return "default";
      case "negative": return "destructive";
      case "neutral": return "secondary";
      default: return "outline";
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "positive": return <CheckCircleIcon className="h-4 w-4 text-success" />;
      case "negative": return <WarningIcon className="h-4 w-4 text-destructive" />;
      case "neutral": return <EmojiEventsIcon className="h-4 w-4 text-muted-foreground" />;
      default: return null;
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center">Loading behavior records...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold">Behavior Tracking</h2>
          <p className="text-base sm:text-base text-muted-foreground">
            Monitor and record student behavior and conduct
          </p>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)} className="min-h-[44px] sm:min-h-[40px]">
          <AddIcon className="h-5 w-5 sm:h-4 sm:w-4 mr-2" />
          Record Behavior
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:gap-4 md:grid-cols-5">
        <Card>
          <CardContent className="pt-6 sm:pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm sm:text-sm text-muted-foreground">Total Records</p>
                <p className="text-2xl sm:text-3xl font-bold mt-1">{behaviorSummary.totalRecords}</p>
              </div>
              <TrendingUpIcon className="h-8 w-8 sm:h-10 sm:w-10 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6 sm:pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm sm:text-sm text-muted-foreground">Positive</p>
                <p className="text-2xl sm:text-3xl font-bold text-success mt-1">
                  {behaviorSummary.positiveCount}
                </p>
              </div>
              <CheckCircleIcon className="h-8 w-8 sm:h-10 sm:w-10 text-success" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6 sm:pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm sm:text-sm text-muted-foreground">Negative</p>
                <p className="text-2xl sm:text-3xl font-bold text-destructive mt-1">
                  {behaviorSummary.negativeCount}
                </p>
              </div>
              <WarningIcon className="h-8 w-8 sm:h-10 sm:w-10 text-destructive" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6 sm:pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm sm:text-sm text-muted-foreground">Neutral</p>
                <p className="text-2xl sm:text-3xl font-bold mt-1">{behaviorSummary.neutralCount}</p>
              </div>
              <EmojiEventsIcon className="h-8 w-8 sm:h-10 sm:w-10 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6 sm:pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm sm:text-sm text-muted-foreground">Avg Score</p>
                <p className="text-2xl sm:text-3xl font-bold text-primary mt-1">
                  {behaviorSummary.averageScore}
                </p>
              </div>
              <TrendingUpIcon className="h-8 w-8 sm:h-10 sm:w-10 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Records */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl sm:text-2xl">Recent Behavior Records</CardTitle>
          <CardDescription className="text-sm sm:text-sm">Latest recorded student behavior incidents</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Points</TableHead>
                <TableHead>Recorded By</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.map((record: IBehaviorRecord) => (
                <TableRow key={record.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">
                        {record.student?.first_name} {record.student?.last_name}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {record.student?.admission_number}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getTypeIcon(record.type)}
                      <Badge variant={getTypeColor(record.type)}>{record.type}</Badge>
                    </div>
                  </TableCell>
                  <TableCell>{record.category}</TableCell>
                  <TableCell className="max-w-xs">
                    <p className="truncate">{record.description}</p>
                  </TableCell>
                  <TableCell>
                    <span
                      className={`font-bold ${
                        record.points > 0 ? "text-success" : record.points < 0 ? "text-destructive" : ""
                      }`}
                    >
                      {record.points > 0 ? "+" : ""}
                      {record.points}
                    </span>
                  </TableCell>
                  <TableCell>{record.reporter?.first_name} {record.reporter?.last_name}</TableCell>
                  <TableCell>{new Date(record.incident_date).toLocaleDateString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <CreateBehaviorRecordDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
    </div>
  );
}
