import React, { useState } from 'react';
import AssignmentIcon from "@mui/icons-material/Assignment";
import { onActivate } from "@/lib/a11y/activate";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ChildCareIcon from "@mui/icons-material/ChildCare";
import SendIcon from "@mui/icons-material/Send";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { format } from 'date-fns';
import { formatDbDate } from '@/lib/db-calendar-date';
import {
  useEcdChildrenForReports,
  useTodaysReports,
  useDailyReportDay,
  useChildReport,
  useSaveDailyReport,
  useSendReportToParent,
  type DailyReportFormData,
} from '@/hooks/useDailyReports';
import Box from "@mui/material/Box";
import { ErrorState } from '@/components/shared/ErrorState';
const DailyReports: React.FC = () => {
  const { today: reportDay } = useDailyReportDay();
  const [selectedChild, setSelectedChild] = useState<string>('');
  const emptyForm: DailyReportFormData = {
    mood: '',
    highlights: '',
    areas_to_work_on: '',
    teacher_notes: '',
    meals_summary: '',
    nap_summary: '',
    bathroom_notes: ''
  };
  const [reportForm, setReportForm] = useState<DailyReportFormData>(emptyForm);

  const { data: children, error: childrenError, refetch: refetchChildren } = useEcdChildrenForReports();
  const { data: todaysReports, error: reportsError, refetch: refetchReports } = useTodaysReports(reportDay);
  const { data: existingReport, error: childReportError, refetch: refetchChildReport } = useChildReport(selectedChild || undefined, reportDay);
  const saveReportMutation = useSaveDailyReport(selectedChild, reportDay);
  const sendReportMutation = useSendReportToParent(selectedChild, reportDay);

  const moods = [
    { value: 'happy', label: '😊 Happy', tint: 'success.light' },
    { value: 'calm', label: '😌 Calm', tint: 'info.light' },
    { value: 'tired', label: '😴 Tired', tint: 'secondary.light' },
    { value: 'fussy', label: '😢 Fussy', tint: 'warning.light' },
    { value: 'sick', label: '🤒 Not Feeling Well', tint: 'error.light' }
  ];

  const reportStats = {
    total: children?.length || 0,
    completed: todaysReports?.length || 0,
    sent: todaysReports?.filter(r => r.sent_to_parent).length || 0
  };

  const handleSend = async () => {
    try {
      await saveReportMutation.mutateAsync(reportForm);
      await sendReportMutation.mutateAsync();
    } catch {
      /* mutation toasts surface the failure */
    }
  };
  const getReportStatus = (childId: string) => {
    const report = todaysReports?.find(r => r.student_id === childId);
    if (!report) return 'pending';
    if (report.sent_to_parent) return 'sent';
    return 'draft';
  };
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
      setReportForm(emptyForm);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existingReport, selectedChild]);
  // INV-TRUTH-001: failed report reads are unavailable, not zero completed/sent reports.
  if (childrenError || reportsError || childReportError) return <ErrorState error={childrenError || reportsError || childReportError} retry={() => { void refetchChildren(); void refetchReports(); if (selectedChild) void refetchChildReport(); }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
              <AssignmentIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
              Daily Reports
            </Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              {/* INV-TIME-001: this heading labels the same @db.Date report row. */}
              Create and send daily reports to parents • {formatDbDate(reportDay, 'EEEE, MMMM d, yyyy', '')}
            </Box>
          </div>
        </Box>

        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Children</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{reportStats.total}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Reports Created</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{reportStats.completed}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                {reportStats.total - reportStats.completed} pending
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sent to Parents</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{reportStats.sent}</Box>
            </CardContent>
          </Card>
        </Box>

        <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
          <Card>
            <CardHeader>
              <CardTitle>Children</CardTitle>
              <CardDescription>Select a child to create/edit report</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {children?.map(child => {
                  const status = getReportStatus(child.id);
                  return (
                    <Box
                      key={child.id}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        p: 1.5,
                        borderRadius: '8px',
                        cursor: 'pointer',
                        transition: 'background-color .2s',
                        ...(selectedChild === child.id
                          ? { bgcolor: 'primary.main', color: 'primary.contrastText' }
                          : { bgcolor: 'action.hover', '&:hover': { bgcolor: 'action.selected' } }),
                      }}
                      onClick={() => setSelectedChild(child.id)} role="button" tabIndex={0} onKeyDown={onActivate(() => { setSelectedChild(child.id) })}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <ChildCareIcon sx={{ height: 16, width: 16 }} />
                        <span>{child.first_name} {child.last_name}</span>
                      </Box>
                      <Badge variant={
                        status === 'sent' ? 'default' :
                        status === 'draft' ? 'secondary' : 'outline'
                      }>
                        {status === 'sent' ? '✓ Sent' :
                         status === 'draft' ? 'Draft' : 'Pending'}
                      </Badge>
                    </Box>
                  );
                })}
              </Box>
            </CardContent>
          </Card>

          <Card sx={{ gridColumn: { lg: 'span 2' } }}>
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
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div>
                    <Label>Overall Mood Today</Label>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>
                      {moods.map(mood => (
                        <Button
                          key={mood.value}
                          variant={reportForm.mood === mood.value ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setReportForm(prev => ({ ...prev, mood: mood.value }))}
                          sx={reportForm.mood === mood.value ? undefined : { bgcolor: mood.tint }}
                        >
                          {mood.label}
                        </Button>
                      ))}
                    </Box>
                  </div>

                  <div>
                    <Label>Today's Highlights</Label>
                    <Textarea
                      placeholder="What great things happened today? (e.g., learned to count to 5, made a new friend)"
                      value={reportForm.highlights}
                      onChange={(e) => setReportForm(prev => ({ ...prev, highlights: e.target.value }))}
                      sx={{ mt: 0.5 }}
                    />
                  </div>

                  <div>
                    <Label>Areas to Work On</Label>
                    <Textarea
                      placeholder="Any areas where the child could use extra support or practice"
                      value={reportForm.areas_to_work_on}
                      onChange={(e) => setReportForm(prev => ({ ...prev, areas_to_work_on: e.target.value }))}
                      sx={{ mt: 0.5 }}
                    />
                  </div>

                  {/* Bathroom Notes */}
                  <div>
                    <Label>Bathroom/Diaper Notes</Label>
                    <Textarea
                      placeholder="Toilet training progress, diaper changes, etc."
                      value={reportForm.bathroom_notes}
                      onChange={(e) => setReportForm(prev => ({ ...prev, bathroom_notes: e.target.value }))}
                      sx={{ mt: 0.5 }}
                    />
                  </div>

                  {/* Teacher Notes */}
                  <div>
                    <Label>Additional Notes for Parent</Label>
                    <Textarea
                      placeholder="Any other information the parent should know"
                      value={reportForm.teacher_notes}
                      onChange={(e) => setReportForm(prev => ({ ...prev, teacher_notes: e.target.value }))}
                      sx={{ mt: 0.5 }}
                    />
                  </div>

                  {/* Actions */}
                  <Box sx={{ display: 'flex', gap: 1, pt: 2 }}>
                    <Button
                      variant="outline"
                      onClick={() => saveReportMutation.mutate(reportForm)}
                      disabled={!reportForm.mood}
                    >
                      Save Draft
                    </Button>
                    <Button
                      onClick={() => { void handleSend(); }}
                      disabled={
                        !reportForm.mood ||
                        existingReport?.sent_to_parent ||
                        saveReportMutation.isPending ||
                        sendReportMutation.isPending
                      }
                    >
                      <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
                      Send to Parent
                    </Button>
                  </Box>

                  {existingReport?.sent_to_parent && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'green.600', bgcolor: 'green.50', p: 1.5, borderRadius: '8px' }}>
                      <CheckCircleIcon sx={{ height: 20, width: 20 }} />
                      <span>Sent{existingReport.sent_at ? ` on ${format(new Date(existingReport.sent_at), 'h:mm a')}` : ''}</span>
                    </Box>
                  )}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  Select a child from the list to create or edit their daily report
                </Box>
              )}
            </CardContent>
          </Card>
        </Box>
    </Box>
  );
};

export default DailyReports;
