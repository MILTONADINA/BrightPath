import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';

// Type definitions
interface CalendarEvent {
  id: string;
  tenant_id: string;
  title: string;
  description?: string;
  location?: string;
  start_date: string;
  end_date: string;
  type?: string;
  attendees?: string[];
}

interface Term {
  name: string;
  startDate: string;
  endDate: string;
}

interface Holiday {
  name: string;
  startDate: string;
  endDate: string;
}

const app = express();
app.use(cors());
app.use(express.json());

// Supabase client
const supabase = createClient(
  process.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321',
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
);

// Create event
app.post('/calendar/events', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('calendar_events')
      .insert([{...req.body, start_date: req.body.startDate, end_date: req.body.endDate}])
      .select()
      .single();
    if (error) throw error;
    res.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
});

// Get events
app.get('/calendar/events', async (req, res) => {
  try {
    let query = supabase.from('calendar_events').select('*');
    if (req.query.tenantId) query = query.eq('tenant_id', req.query.tenantId as string);
    if (req.query.startDate) query = query.gte('start_date', req.query.startDate as string);
    if (req.query.endDate) query = query.lte('end_date', req.query.endDate as string);
    if (req.query.type) query = query.eq('type', req.query.type as string);
    const { data, error } = await query;
    if (error) throw error;
    res.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
});

// Get upcoming events
app.get('/calendar/events/upcoming', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('calendar_events')
      .select('*')
      .eq('tenant_id', req.query.tenantId as string)
      .gte('start_date', new Date().toISOString())
      .order('start_date', { ascending: true })
      .limit(parseInt(req.query.limit as string) || 10);
    if (error) throw error;
    res.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
});

// Update event
app.put('/calendar/events/:id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('calendar_events')
      .update(req.body)
      .eq('id', req.params.id)
      .select()
      .single();
    if (error) throw error;
    res.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
});

// Delete event
app.delete('/calendar/events/:id', async (req, res) => {
  try {
    const { error } = await supabase
      .from('calendar_events')
      .delete()
      .eq('id', req.params.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
});

// Export to iCal
app.get('/calendar/export/ical', async (req, res) => {
  try {
    const { data: events } = await supabase
      .from('calendar_events')
      .select('*')
      .eq('tenant_id', req.query.tenantId as string)
      .gte('start_date', req.query.startDate as string)
      .lte('end_date', req.query.endDate as string);

    let ical = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//BrightPath//Calendar//EN\r\n`;
    events?.forEach((event: CalendarEvent) => {
      ical += `BEGIN:VEVENT\r\n`;
      ical += `UID:${event.id}@brightpath\r\n`;
      ical += `DTSTART:${event.start_date.replace(/[-:]/g, '').split('.')[0]}Z\r\n`;
      ical += `DTEND:${event.end_date.replace(/[-:]/g, '').split('.')[0]}Z\r\n`;
      ical += `SUMMARY:${event.title}\r\n`;
      if (event.description) ical += `DESCRIPTION:${event.description}\r\n`;
      if (event.location) ical += `LOCATION:${event.location}\r\n`;
      ical += `END:VEVENT\r\n`;
    });
    ical += `END:VCALENDAR\r\n`;

    res.setHeader('Content-Type', 'text/calendar');
    res.setHeader('Content-Disposition', `attachment; filename="calendar.ics"`);
    res.send(ical);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
});

// Create academic year calendar
app.post('/calendar/academic-year', async (req, res) => {
  try {
    const { tenantId, terms, holidays } = req.body;
    const events = [
      ...terms.map((t: Term) => ({ tenant_id: tenantId, title: t.name, start_date: t.startDate, end_date: t.endDate, type: 'term' })),
      ...holidays.map((h: Holiday) => ({ tenant_id: tenantId, title: h.name, start_date: h.startDate, end_date: h.endDate, type: 'holiday' }))
    ];
    const { data, error } = await supabase.from('calendar_events').insert(events).select();
    if (error) throw error;
    res.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
});

// Check conflicts
app.post('/calendar/conflicts/check', async (req, res) => {
  try {
    const { tenantId, startDate, endDate, attendees } = req.body;
    const { data, error } = await supabase
      .from('calendar_events')
      .select('*')
      .eq('tenant_id', tenantId)
      .overlaps('attendees', attendees)
      .gte('end_date', startDate)
      .lte('start_date', endDate);
    if (error) throw error;
    res.json(data || []);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.warn(`🗓️  Calendar API ready at: http://localhost:${PORT}/calendar`);
});

export default app;
