import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { StudentProgress } from "@/components/parents/StudentProgress";
import { AttendanceHistory } from "@/components/parents/AttendanceHistory";
import { FeeStatus } from "@/components/parents/FeeStatus";
import { CommunicationCenter } from "@/components/parents/CommunicationCenter";
import { StudentSelector } from "@/components/parents/StudentSelector";
import { AttendanceCalendar } from "@/components/attendance/AttendanceCalendar";
import { VerifyParentDialog } from "@/components/parents/VerifyParentDialog";
import { BookOpen, Calendar, CreditCard, MessageSquare, Shield } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";

const ParentPortal = () => {
  const { profile } = useAuth();
  const [selectedStudentId, setSelectedStudentId] = useState<string>();
  const [showVerifyDialog, setShowVerifyDialog] = useState(false);
  const [isVerified, setIsVerified] = useState(false);

  // Check verification status
  const { data: verification, refetch: refetchVerification } = useQuery({
    queryKey: ["parent-verification", profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("parent_verifications")
        .select(`
          id,
          parent_id,
          student_id,
          verification_method,
          verified_at,
          verified_ip,
          expires_at,
          created_at
        `)
        .eq("parent_id", profile?.id ?? "")
        .not("verified_at", "is", null)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.id,
  });

  useEffect(() => {
    if (verification?.verified_at) {
      setIsVerified(true);
    } else if (profile?.id && !isVerified) {
      setShowVerifyDialog(true);
    }
  }, [verification, profile, isVerified]);

  const handleVerified = () => {
    setIsVerified(true);
    refetchVerification();
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Parent Portal</h1>
          <p className="text-muted-foreground">
            Monitor your child's academic progress and school activities
          </p>
        </div>

        {/* Verification Gate */}
        {!isVerified && (
          <Alert>
            <Shield className="h-4 w-4" />
            <AlertDescription>
              For security, you need to verify your contact information before accessing student data.
            </AlertDescription>
          </Alert>
        )}

        <VerifyParentDialog
          open={showVerifyDialog}
          onOpenChange={setShowVerifyDialog}
          onVerified={handleVerified}
          studentId={selectedStudentId || ""}
        />

        {isVerified && (
          <>
            <StudentSelector
              selectedStudentId={selectedStudentId}
              onStudentChange={setSelectedStudentId}
            />

            {selectedStudentId ? (
              <Tabs defaultValue="progress" className="space-y-6">
                <TabsList>
                  <TabsTrigger value="progress">
                    <BookOpen className="h-4 w-4 mr-2" />
                    Academic Progress
                  </TabsTrigger>
                  <TabsTrigger value="attendance">
                    <Calendar className="h-4 w-4 mr-2" />
                    Attendance
                  </TabsTrigger>
                  <TabsTrigger value="fees">
                    <CreditCard className="h-4 w-4 mr-2" />
                    Fee Status
                  </TabsTrigger>
                  <TabsTrigger value="communication">
                    <MessageSquare className="h-4 w-4 mr-2" />
                    Messages
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="progress">
                  <StudentProgress studentId={selectedStudentId} />
                </TabsContent>

                <TabsContent value="attendance" className="space-y-4">
                  <AttendanceHistory studentId={selectedStudentId} />
                  <AttendanceCalendar studentId={selectedStudentId} />
                </TabsContent>

                <TabsContent value="fees">
                  <FeeStatus studentId={selectedStudentId} />
                </TabsContent>

                <TabsContent value="communication">
                  <CommunicationCenter studentId={selectedStudentId} />
                </TabsContent>
              </Tabs>
            ) : (
              <Card>
                <CardContent className="text-center py-12">
                  <p className="text-muted-foreground">
                    Please select a student to view their information
                  </p>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default ParentPortal;
