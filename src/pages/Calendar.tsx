import { DashboardLayout } from "@/components/DashboardLayout";
import { EventCalendar } from "@/components/calendar/EventCalendar";

const Calendar = () => {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">School Calendar</h1>
          <p className="text-muted-foreground">
            Manage school events, holidays, and important dates
          </p>
        </div>

        <EventCalendar />
      </div>
    </DashboardLayout>
  );
};

export default Calendar;