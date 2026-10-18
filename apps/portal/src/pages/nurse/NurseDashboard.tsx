import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import PeopleIcon from "@mui/icons-material/People";
import TimelineIcon from "@mui/icons-material/Timeline";
import WarningIcon from "@mui/icons-material/Warning";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { useMedicalRecordStatistics } from "@/hooks/useMedicalRecords";
import { useClinicVisits, useClinicVisitStatistics } from "@/hooks/useClinicVisits";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantToday } from "@/lib/date/tenant-day";

export default function NurseDashboard() {
    const navigate = useNavigate();
    // Use the existing hooks to fetch stats
    const { data: visits, error: visitsError, refetch: refetchVisits } = useClinicVisits();
    const tenantConfig = useTenantConfig();

    const today = tenantToday(tenantConfig.locale.timezone);
    const medicalStats = useMedicalRecordStatistics();
    const visitStats = useClinicVisitStatistics(today, today);

    const stats = {
        totalRecords: medicalStats.data?.totalRecords ?? 0,
        conditionsFlagged: medicalStats.data?.conditionsFlagged ?? 0,
        allergiesFlagged: medicalStats.data?.allergiesFlagged ?? 0,
        visitsToday: visitStats.data?.totalVisits ?? 0,
    };

    const readError = tenantConfig.error ?? medicalStats.error ?? visitStats.error ?? visitsError;
    // INV-TRUTH-001: failed clinical reads are not zero medical/allergy/visit
    // totals. INV-TRUTH-002: recent activity below is derived from real visits.
    if (readError) {
        return <ErrorState error={readError} title="Failed to load clinic dashboard"
            retry={() => void Promise.all([tenantConfig.refetch(), medicalStats.refetch(), visitStats.refetch(), refetchVisits()])} />;
    }

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <PageHeader
                title="School Clinic Dashboard"
                description="Overview of student health and clinic activities"
            />

            {/* Stats Grid */}
            <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                            Total Medical Records
                        </CardTitle>
                        <DescriptionIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.totalRecords}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                            Active student records
                        </Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                            Conditions Flagged
                        </CardTitle>
                        <TimelineIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.conditionsFlagged}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                            Students with reported conditions
                        </Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                            Allergy Alerts
                        </CardTitle>
                        <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.allergiesFlagged}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                            Severe allergies noted
                        </Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                            Visits Today
                        </CardTitle>
                        <PeopleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.visitsToday}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                            Clinic check-ins
                        </Box>
                    </CardContent>
                </Card>
            </Box>

            {/* Main Content Area */}
            <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
                {/* Quick Actions */}
                <Card>
                    <CardHeader>
                        <CardTitle>Quick Actions</CardTitle>
                    </CardHeader>
                    <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <Button
                            sx={{ width: '100%', justifyContent: 'flex-start' }}
                            variant="outline"
                            onClick={() => { void navigate("/nurse/visits"); /* void: router navigation does not reject unhandled */ }}
                        >
                            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                            Log Clinic Visit
                        </Button>
                        <Button
                            sx={{ width: '100%', justifyContent: 'flex-start' }}
                            variant="outline"
                            onClick={() => { void navigate("/nurse/records"); /* void: router navigation does not reject unhandled */ }}
                        >
                            <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
                            Manage Medical Records
                        </Button>
                        <Button
                            sx={{ width: '100%', justifyContent: 'flex-start' }}
                            variant="outline"
                            onClick={() => { void navigate("/calendar"); /* void: router navigation does not reject unhandled */ }}
                        >
                            <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
                            View Schedule
                        </Button>
                    </CardContent>
                </Card>

                {/* Recent Activity */}
                <Card>
                    <CardHeader>
                        <CardTitle>Recent Clinic Visits</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {visits && visits.length > 0 ? (
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                                {visits.slice(0, 5).map((visit) => (
                                    <Box key={visit.id} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                                        <Box component="span">{visit.complaint}</Box>
                                        <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>
                                            {visit.visit_date}
                                        </Box>
                                    </Box>
                                ))}
                            </Box>
                        ) : (
                            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                                <TimelineIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1.5, opacity: 0.2 }} />
                                <p>No recent visits recorded</p>
                            </Box>
                        )}
                    </CardContent>
                </Card>
            </Box>
        </Box>
    );
}
