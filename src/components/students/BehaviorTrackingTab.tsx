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

export function BehaviorTrackingTab() {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  // Mock data
  const behaviorSummary = {
    totalRecords: 156,
    positiveCount: 98,
    negativeCount: 42,
    neutralCount: 16,
    averageScore: 7.2,
  };

  const recentRecords = [
    {
      id: "1",
      student: "John Kamau",
      admissionNumber: "2024/001",
      type: "positive",
      category: "Academic Excellence",
      description: "Scored highest in Mathematics test",
      points: 10,
      recordedBy: "Mr. Ochieng",
      date: "2024-01-15",
    },
    {
      id: "2",
      student: "Sarah Wanjiku",
      admissionNumber: "2024/002",
      type: "negative",
      category: "Discipline",
      description: "Late to class three times this week",
      points: -5,
      recordedBy: "Ms. Muthoni",
      date: "2024-01-14",
    },
    {
      id: "3",
      student: "David Otieno",
      admissionNumber: "2024/003",
      type: "positive",
      category: "Leadership",
      description: "Organized successful charity drive",
      points: 15,
      recordedBy: "Mrs. Achieng",
      date: "2024-01-13",
    },
  ];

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
        return <CheckCircleIcon className="h-4 w-4 text-success" />;
      case "negative":
        return <WarningIcon className="h-4 w-4 text-destructive" />;
      case "neutral":
        return <EmojiEventsIcon className="h-4 w-4 text-muted-foreground" />;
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
