import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import PeopleIcon from "@mui/icons-material/People";
import TimelineIcon from "@mui/icons-material/Timeline";
import WarningIcon from "@mui/icons-material/Warning";
import { PageHeader } from "@/components/shared/PageHeader";
import { useMedicalRecords } from "@/hooks/use-medical-records";
import { useClinicVisits } from "@/hooks/useClinicVisits";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

export default function NurseDashboard() {
    const navigate = useNavigate();
    // Use the existing hooks to fetch stats
    const { data: records, isLoading: recordsLoading } = useMedicalRecords();
    const { data: visits, isLoading: visitsLoading } = useClinicVisits();

    const today = new Date().toISOString().split('T')[0];
    const visitsTodayCount = visits?.filter(v =>
        v.visit_date === today || v.created_at.startsWith(today)
    ).length || 0;

    const stats = {
        totalRecords: records?.length || 0,
        conditionsFlagged: records?.filter(r => r.medical_conditions).length || 0,
        allergiesFlagged: records?.filter(r => r.known_allergies).length || 0,
        visitsToday: visitsTodayCount,
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="School Clinic Dashboard"
                description="Overview of student health and clinic activities"
            />

            {/* Stats Grid */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Total Medical Records
                        </CardTitle>
                        <DescriptionIcon className="h-4 w-4 text-primary" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.totalRecords}</div>
                        <p className="text-xs text-muted-foreground mt-1">
                            Active student records
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Conditions Flagged
                        </CardTitle>
                        <TimelineIcon className="h-4 w-4 text-warning" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.conditionsFlagged}</div>
                        <p className="text-xs text-muted-foreground mt-1">
                            Students with reported conditions
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Allergy Alerts
                        </CardTitle>
                        <WarningIcon className="h-4 w-4 text-destructive" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.allergiesFlagged}</div>
                        <p className="text-xs text-muted-foreground mt-1">
                            Severe allergies noted
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Visits Today
                        </CardTitle>
                        <PeopleIcon className="h-4 w-4 text-success" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.visitsToday}</div>
                        <p className="text-xs text-muted-foreground mt-1">
                            Clinic check-ins
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Main Content Area */}
            <div className="grid gap-6 md:grid-cols-2">
                {/* Quick Actions */}
                <Card>
                    <CardHeader>
                        <CardTitle>Quick Actions</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <Button
                            className="w-full justify-start"
                            variant="outline"
                            onClick={() => navigate("/nurse/clinic-visits")}
                        >
                            <AddIcon className="mr-2 h-4 w-4" />
                            Log Clinic Visit
                        </Button>
                        <Button
                            className="w-full justify-start"
                            variant="outline"
                            onClick={() => navigate("/nurse/medical-records")}
                        >
                            <DescriptionIcon className="mr-2 h-4 w-4" />
                            Manage Medical Records
                        </Button>
                        <Button
                            className="w-full justify-start"
                            variant="outline"
                            onClick={() => navigate("/nurse/calendar")}
                        >
                            <CalendarTodayIcon className="mr-2 h-4 w-4" />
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
                        <div className="text-center py-8 text-muted-foreground">
                            <TimelineIcon className="h-12 w-12 mx-auto mb-3 opacity-20" />
                            <p>No recent visits booked</p>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
