import React from 'react';
import DarkModeIcon from "@mui/icons-material/DarkMode";
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import Box from "@mui/material/Box";
import type { NapFormData } from '@/hooks/useMealsNaps';
import type { NapLog } from '@/lib/api/preprimary';

// nap_start/nap_end are @db.Time(6) values Prisma serializes as full ISO
// datetimes (e.g. "1970-01-01T14:30:00.000Z"); extract the wall-clock HH:mm
// without going through Date() to avoid a timezone shift.
function fmtTime(t?: string): string {
  if (!t) return '';
  const m = t.match(/\d{2}:\d{2}/);
  return m ? m[0] : t;
}

const napQualities = [
  { value: 'deep_sleep', label: 'Deep Sleep', color: 'bg-green-100' },
  { value: 'light_sleep', label: 'Light Sleep', color: 'bg-blue-100' },
  { value: 'restless', label: 'Restless', color: 'bg-yellow-100' },
  { value: 'refused', label: 'Refused to Sleep', color: 'bg-red-100' },
  { value: 'woke_crying', label: 'Woke Crying', color: 'bg-orange-100' },
];

interface NapLogSectionProps {
  napLogs?: NapLog[];
  napForm: NapFormData;
  setNapForm: React.Dispatch<React.SetStateAction<NapFormData>>;
  onLogNap: () => void;
  isLoggingNap?: boolean;
}

export function NapLogSection({ napLogs, napForm, setNapForm, onLogNap, isLoggingNap }: NapLogSectionProps) {
  return (
    <>
      {/* Today's Naps */}
      <Card>
        <CardHeader>
          <CardTitle>Today's Naps</CardTitle>
        </CardHeader>
        <CardContent>
          {napLogs?.length ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {napLogs.map((nap) => (
                <Box key={nap.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, bgcolor: 'purple.50', borderRadius: '8px' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <DarkModeIcon sx={{ height: 20, width: 20, color: 'secondary.main' }} />
                    <div>
                      <Box component="p" sx={{ fontWeight: 500 }}>
                        {fmtTime(nap.nap_start)} - {nap.nap_end ? fmtTime(nap.nap_end) : 'ongoing'}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {nap.nap_start ? 'Recorded' : 'In progress'}
                      </Box>
                    </div>
                  </Box>
                  <Badge>
                    {napQualities.find(q => q.value === nap.quality)?.label || nap.quality}
                  </Badge>
                </Box>
              ))}
            </Box>
          ) : (
            <Box component="p" sx={{ textAlign: 'center', color: 'text.secondary', py: 2 }}>No naps logged today</Box>
          )}
        </CardContent>
      </Card>

      {/* Log New Nap */}
      <Card>
        <CardHeader>
          <CardTitle>Log Nap</CardTitle>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <div>
              <Label>Start Time</Label>
              <Input
                type="time"
                value={napForm.nap_start}
                onChange={(e) => setNapForm(prev => ({ ...prev, nap_start: e.target.value }))}
              />
            </div>
            <div>
              <Label>End Time (optional)</Label>
              <Input
                type="time"
                value={napForm.nap_end}
                onChange={(e) => setNapForm(prev => ({ ...prev, nap_end: e.target.value }))}
              />
            </div>
          </Box>
          <div>
            <Label>Sleep Quality</Label>
            <Select
              value={napForm.quality}
              onValueChange={(v) => setNapForm(prev => ({ ...prev, quality: v }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="How did they sleep?" />
              </SelectTrigger>
              <SelectContent>
                {napQualities.map(quality => (
                  <SelectItem key={quality.value} value={quality.value}>
                    {quality.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Notes (optional)</Label>
            <Textarea
              placeholder="Any observations?"
              value={napForm.notes}
              onChange={(e) => setNapForm(prev => ({ ...prev, notes: e.target.value }))}
            />
          </div>
          <Button
            onClick={onLogNap}
            disabled={!napForm.nap_start || isLoggingNap}
          >
            Log Nap
          </Button>
        </CardContent>
      </Card>
    </>
  );
}
