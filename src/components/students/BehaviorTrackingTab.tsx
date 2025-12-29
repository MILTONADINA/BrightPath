import { useState } from "react";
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
import { Plus, TrendingUp, AlertTriangle, CheckCircle, Award, Loader2 } from "lucide-react";
import { CreateBehaviorRecordDialog } from "./BehaviorRecordDialog";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";

interface BehaviorRecord {
  id: string;
  student: string;
  admissionNumber: string;
  type: string;
  category: string;
  description: string;
  points: number;
  recordedBy: string;
  date: string;
}

export function BehaviorTrackingTab() {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const { user } = useAuth();
  const tenantId = user?.user_metadata?.tenant_id;

  // Fetch real behavior data from Supabase
  const { data, isLoading, error } = useQuery({
    queryKey: ["behavior-tracking", tenantId],
    queryFn: async () => {
      // Fetch behavior records with student info
      const { data: records, error: fetchError } = await supabase
        .from("behavior_records")
        .select(`
          id,
          type,
          category,
          description,
          points,
          created_at,
          students (
            first_name,
            last_name,
            admission_number
          ),
          users (
            first_name,
            last_name
          )
        `)
        .order("created_at", { ascending: false })
        .limit(10);

      if (fetchError) throw fetchError;

      // Build summary
      const allRecords = records || [];
      const positiveCount = allRecords.filter(r => r.type === "positive").length;
      const negativeCount = allRecords.filter(r => r.type === "negative").length;
      const neutralCount = allRecords.filter(r => r.type === "neutral").length;
      const totalPoints = allRecords.reduce((sum, r) => sum + (Number(r.points) || 0), 0);
      const avgScore = allRecords.length > 0 ? Math.round((totalPoints / allRecords.length) * 10) / 10 : 0;

      // Map to display format
      const recentRecords: BehaviorRecord[] = allRecords.map(r => ({
        id: r.id,
        student: r.students ? `${(r.students as {first_name: string}).first_name} ${(r.students as {last_name: string}).last_name}` : "Unknown",
        admissionNumber: (r.students as {admission_number: string})?.admission_number || "N/A",
        type: r.type || "neutral",
        category: r.category || "General",
        description: r.description || "",
        points: Number(r.points) || 0,
        recordedBy: r.users ? `${(r.users as {first_name: string}).first_name} ${(r.users as {last_name: string}).last_name}` : "Staff",
        date: r.created_at ? format(new Date(r.created_at), "yyyy-MM-dd") : "N/A",
      }));

      return {
        summary: {
          totalRecords: allRecords.length,
          positiveCount,
          negativeCount,
          neutralCount,
          averageScore: avgScore,
        },
        recentRecords,
      };
    },
    enabled: true,
  });

  const behaviorSummary = data?.summary || { totalRecords: 0, positiveCount: 0, negativeCount: 0, neutralCount: 0, averageScore: 0 };
  const recentRecords = data?.recentRecords || [];

  const getTypeColor = (type: string) => {
    switch (type) {
      case "positive":
        return "default";
      case "negative":
        return "destructive";
      case "neutral":
        return "secondary";
      default:
        return "outline";
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "positive":
        return <CheckCircle className="h-4 w-4 text-success" />;
      case "negative":
        return <AlertTriangle className="h-4 w-4 text-destructive" />;
      case "neutral":
        return <Award className="h-4 w-4 text-muted-foreground" />;
      default:
        return null;
    }
  };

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
          <Plus className="h-5 w-5 sm:h-4 sm:w-4 mr-2" />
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
              <TrendingUp className="h-8 w-8 sm:h-10 sm:w-10 text-primary" />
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
              <CheckCircle className="h-8 w-8 sm:h-10 sm:w-10 text-success" />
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
              <AlertTriangle className="h-8 w-8 sm:h-10 sm:w-10 text-destructive" />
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
              <Award className="h-8 w-8 sm:h-10 sm:w-10 text-muted-foreground" />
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
              <TrendingUp className="h-8 w-8 sm:h-10 sm:w-10 text-primary" />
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
              {recentRecords.map((record) => (
                <TableRow key={record.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{record.student}</p>
                      <p className="text-sm text-muted-foreground">
                        {record.admissionNumber}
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
                        record.points > 0 ? "text-success" : "text-destructive"
                      }`}
                    >
                      {record.points > 0 ? "+" : ""}
                      {record.points}
                    </span>
                  </TableCell>
                  <TableCell>{record.recordedBy}</TableCell>
                  <TableCell>{record.date}</TableCell>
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
