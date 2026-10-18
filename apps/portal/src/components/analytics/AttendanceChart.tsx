import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import { fetchAttendanceChartData } from '@/lib/api/analytics';
import { ErrorState } from '@/components/shared/ErrorState';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';

const COLORS = ['hsl(var(--primary))', 'hsl(var(--destructive))', 'hsl(var(--warning))'];

export default function AttendanceChart() {
  const { data: attendanceData, error, refetch } = useQuery({
    queryKey: ['attendance-chart'],
    queryFn: async () => {
      const data = await fetchAttendanceChartData();
      return data as Array<{ name: string; value: number }>;
    },
  });

  if (error) {
    return <ErrorState error={error} title="Attendance data unavailable" retry={() => void refetch()} />;
  }

  if (!attendanceData || attendanceData.length === 0) {
    return (
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '300px',
          color: 'text.secondary',
        }}
      >
        No attendance data available
      </Box>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie
          data={attendanceData}
          cx="50%"
          cy="50%"
          labelLine={false}
          label={({ name, percent }) => `${name}: ${((percent ?? 0) * 100).toFixed(0)}%`}
          outerRadius={80}
          fill="#8884d8"
          dataKey="value"
        >
          {attendanceData.map((_entry, index) => (
            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
}
