import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";
import { withHmacAuth } from "../_shared/hmac-auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-webhook-signature, x-webhook-timestamp',
};

serve(withHmacAuth(async (req) => {
  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Get events that need reminders in the next 24-48 hours
    const now = new Date();
    const reminderWindow = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    const { data: events, error: eventsError } = await supabaseClient
      .from("calendar_events")
      .select("*")
      .eq("reminder_enabled", true)
      .gte("start_date", now.toISOString().split("T")[0])
      .lte("start_date", reminderWindow.toISOString().split("T")[0]);

    if (eventsError) {
      console.error("Error fetching events:", eventsError);
      throw eventsError;
    }

    console.log(`Found ${events?.length || 0} events to process for reminders`);

    let remindersSent = 0;
    let remindersFailed = 0;

    for (const event of events || []) {
      try {
        // Calculate when reminder should be sent
        const eventDate = new Date(event.start_date);
        const reminderTime = new Date(
          eventDate.getTime() - (event.reminder_hours_before || 24) * 60 * 60 * 1000
        );

        // Check if it's time to send the reminder
        if (now < reminderTime) {
          console.log(`Not yet time to send reminder for event ${event.id}`);
          continue;
        }

        // Get attendees for this event
        const { data: attendees, error: attendeesError } = await supabaseClient
          .rpc("get_event_attendees", { p_event_id: event.id });

        if (attendeesError) {
          console.error(`Error getting attendees for event ${event.id}:`, attendeesError);
          remindersFailed++;
          continue;
        }

        console.log(`Processing ${attendees?.length || 0} attendees for event ${event.id}`);

        // Send notifications to each attendee
        for (const attendee of attendees || []) {
          // Check if reminder already sent
          const { data: existingReminder } = await supabaseClient
            .from("calendar_event_reminders")
            .select("id")
            .eq("event_id", event.id)
            .eq("user_id", attendee.user_id)
            .eq("status", "sent")
            .maybeSingle();

          if (existingReminder) {
            console.log(`Reminder already sent to user ${attendee.user_id} for event ${event.id}`);
            continue;
          }

          // Create notification
          const meetingInfo = event.meeting_url
            ? `\n\nJoin meeting: ${event.meeting_url}`
            : "";

          const { error: notificationError } = await supabaseClient
            .from("notifications")
            .insert({
              tenant_id: event.tenant_id,
              recipient_id: attendee.user_id,
              subject: `Reminder: ${event.title}`,
              body: `${event.title} is scheduled for ${new Date(event.start_date).toLocaleDateString()}.${meetingInfo}\n\nDescription: ${event.description || "No description"}`,
              channel: "email",
              status: "pending",
            });

          // Record reminder status
          const reminderStatus = notificationError ? "failed" : "sent";
          await supabaseClient.from("calendar_event_reminders").insert({
            event_id: event.id,
            user_id: attendee.user_id,
            tenant_id: event.tenant_id,
            reminder_sent_at: notificationError ? null : new Date().toISOString(),
            status: reminderStatus,
          });

          if (notificationError) {
            console.error(`Failed to send notification to ${attendee.user_id}:`, notificationError);
            remindersFailed++;
          } else {
            remindersSent++;
          }
        }
      } catch (error) {
        console.error(`Error processing event ${event.id}:`, error);
        remindersFailed++;
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Processed ${events?.length || 0} events. Sent ${remindersSent} reminders, ${remindersFailed} failed.`,
        remindersSent,
        remindersFailed,
      }),
      {
        headers: { "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error in send-event-reminders function:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
}, 'HMAC_WEBHOOK_SECRET_EVENT_REMINDERS', corsHeaders));
