import React, { useState } from 'react';
import AssignmentIcon from "@mui/icons-material/Assignment";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ChildCareIcon from "@mui/icons-material/ChildCare";
import SendIcon from "@mui/icons-material/Send";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { format } from 'date-fns';
import { ErrorState } from "@/components/shared/ErrorState";
import {
  useEcdChildrenForReports,
  useTodaysReports,
  useChildReport,
  useSaveDailyReport,
  useSendReportToParent,
  type DailyReportFormData,
} from '@/hooks/useDailyReports';
import { useTranslation } from "react-i18next";

const DailyReports: React.FC = () => {
  const [selectedChild, setSelectedChild] = useState<string>('');
  const [reportForm, setReportForm] = useState<DailyReportFormData>({
    mood: '',
    highlights: '',
    areas_to_work_on: '',
    teacher_notes: '',
    meals_summary: '',
    nap_summary: '',
    bathroom_notes: ''
  });

  // Use hooks instead of inline queries
  const { data: children } = useEcdChildrenForReports();
  const { data: todaysReports } = useTodaysReports();
  const { data: existingReport } = useChildReport(selectedChild || undefined);
  const saveReportMutation = useSaveDailyReport(selectedChild);
  const sendReportMutation = useSendReportToParent(selectedChild);

  const moods = [
    { value: 'happy', label: '😊 Happy', color: 'bg-green-100' },
    { value: 'calm', label: '😌 Calm', color: 'bg-blue-100' },
    { value: 'tired', label: '😴 Tired', color: 'bg-purple-100' },
    { value: 'fussy', label: '😢 Fussy', color: 'bg-yellow-100' },
    { value: 'sick', label: '🤒 Not Feeling Well', color: 'bg-red-100' }
  ];

  // Calculate report stats
  const reportStats = {
    total: children?.length || 0,
    completed: todaysReports?.length || 0,
    sent: todaysReports?.filter(r => r.sent_to_parent).length || 0
  };

  const getReportStatus = (childId: string) => {
    const report = todaysReports?.find(r => r.student_id === childId);
    if (!report) return 'pending';
    if (report.sent_to_parent) return 'sent';
    return 'draft';
  };

  // Load existing report into form when child selected
  React.useEffect(() => {
    if (existingReport) {
      setReportForm({
        mood: existingReport.mood || '',
        highlights: existingReport.highlights || '',
        areas_to_work_on: existingReport.areas_to_work_on || '',
        teacher_notes: existingReport.teacher_notes || '',
        meals_summary: '',
        nap_summary: '',
        bathroom_notes: existingReport.bathroom_notes || ''
      });
    } else {
      setReportForm({
        mood: '',
        highlights: '',
        areas_to_work_on: '',
        teacher_notes: '',
        meals_summary: '',
        nap_summary: '',
        bathroom_notes: ''
      });
    }
  }, [existingReport, selectedChild]);

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <AssignmentIcon className="h-8 w-8 text-blue-500" />
              Daily Reports
            </h1>
            <p className="text-muted-foreground">
              Create and send daily reports to parents • {format(new Date(), 'EEEE, MMMM d, yyyy')}
            </p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Children</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{reportStats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Reports Created</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{reportStats.completed}</div>
              <p className="text-xs text-muted-foreground">
                {reportStats.total - reportStats.completed} pending
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Sent to Parents</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{reportStats.sent}</div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Child List */}
          <Card>
            <CardHeader>
              <CardTitle>Children</CardTitle>
              <CardDescription>Select a child to create/edit report</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {children?.map(child => {
                  const status = getReportStatus(child.id);
                  return (
                    <div
                      key={child.id}
                      className={`flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors ${
                        selectedChild === child.id 
                          ? 'bg-primary text-primary-foreground' 
                          : 'bg-gray-50 hover:bg-gray-100'
                      }`}
                      onClick={() => setSelectedChild(child.id)}
                    >
                      <div className="flex items-center gap-2">
                        <ChildCareIcon className="h-4 w-4" />
                        <span>{child.first_name} {child.last_name}</span>
                      </div>
                      <Badge variant={
                        status === 'sent' ? 'default' :
                        status === 'draft' ? 'secondary' : 'outline'
                      }>
                        {status === 'sent' ? '✓ Sent' :
                         status === 'draft' ? 'Draft' : 'Pending'}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Report Form */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>
                {selectedChild 
                  ? `Report for ${children?.find(c => c.id === selectedChild)?.first_name || 'Child'}`
                  : 'Daily Report'
                }
              </CardTitle>
              <CardDescription>
                {existingReport?.sent_to_parent 
                  ? 'This report has been sent to the parent'
                  : 'Fill in the details about the child\'s day'
                }
              </CardDescription>
            </CardHeader>
            <CardContent>
              {selectedChild ? (
                <div className="space-y-4">
                  {/* Mood */}
                  <div>
                    <Label>Overall Mood Today</Label>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {moods.map(mood => (
                        <Button
                          key={mood.value}
                          variant={reportForm.mood === mood.value ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setReportForm(prev => ({ ...prev, mood: mood.value }))}
                          className={reportForm.mood === mood.value ? '' : mood.color}
                        >
                          {mood.label}
                        </Button>
                      ))}
                    </div>
                  </div>

                  {/* Highlights */}
                  <div>
                    <Label>Today's Highlights</Label>
                    <Textarea
                      placeholder="What great things happened today? (e.g., learned to count to 5, made a new friend)"
                      value={reportForm.highlights}
                      onChange={(e) => setReportForm(prev => ({ ...prev, highlights: e.target.value }))}
                      className="mt-1"
                    />
                  </div>

                  {/* Areas to Work On */}
                  <div>
                    <Label>Areas to Work On</Label>
                    <Textarea
                      placeholder="Any areas where the child could use extra support or practice"
                      value={reportForm.areas_to_work_on}
                      onChange={(e) => setReportForm(prev => ({ ...prev, areas_to_work_on: e.target.value }))}
                      className="mt-1"
                    />
                  </div>

                  {/* Bathroom Notes */}
                  <div>
                    <Label>Bathroom/Diaper Notes</Label>
                    <Textarea
                      placeholder="Toilet training progress, diaper changes, etc."
                      value={reportForm.bathroom_notes}
                      onChange={(e) => setReportForm(prev => ({ ...prev, bathroom_notes: e.target.value }))}
                      className="mt-1"
                    />
                  </div>

                  {/* Teacher Notes */}
                  <div>
                    <Label>Additional Notes for Parent</Label>
                    <Textarea
                      placeholder="Any other information the parent should know"
                      value={reportForm.teacher_notes}
                      onChange={(e) => setReportForm(prev => ({ ...prev, teacher_notes: e.target.value }))}
                      className="mt-1"
                    />
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 pt-4">
                    <Button 
                      variant="outline"
                      onClick={() => saveReportMutation.mutate(reportForm)}
                      disabled={!reportForm.mood}
                    >
                      Save Draft
                    </Button>
                    <Button 
                      onClick={() => {
                        saveReportMutation.mutate(reportForm);
                        sendReportMutation.mutate();
                      }}
                      disabled={!reportForm.mood || existingReport?.sent_to_parent}
                    >
                      <SendIcon className="mr-2 h-4 w-4" />
                      Send to Parent
                    </Button>
                  </div>

                  {existingReport?.sent_to_parent && (
                    <div className="flex items-center gap-2 text-green-600 bg-green-50 p-3 rounded-lg">
                      <CheckCircleIcon className="h-5 w-5" />
                      <span>Sent on {format(new Date(existingReport.sent_at), 'h:mm a')}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  Select a child from the list to create or edit their daily report
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
};

export default DailyReports;
