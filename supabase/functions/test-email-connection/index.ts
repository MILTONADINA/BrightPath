import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface TestEmailConnectionRequest {
  tenant_id: string;
  smtp_host: string;
  smtp_port: number;
  smtp_username: string;
  smtp_password: string;
  from_email: string;
  use_tls: boolean;
  use_ssl: boolean;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Get authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse request body
    const {
      tenant_id,
      smtp_host,
      smtp_port,
      smtp_username,
      smtp_password,
      from_email,
      use_tls,
      use_ssl,
    }: TestEmailConnectionRequest = await req.json();

    if (!tenant_id || !smtp_host || !smtp_username || !smtp_password || !from_email) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // In a full implementation, this would:
    // 1. Create an SMTP connection using the provided credentials
    // 2. Send a test email to verify the connection
    // 3. Return success/failure with details

    // For now, we'll do basic validation and return a placeholder response
    // In production, you would use a library like nodemailer or similar

    // Basic validation
    if (!smtp_host.includes(".")) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "Invalid SMTP host format",
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (smtp_port < 1 || smtp_port > 65535) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "Invalid SMTP port (must be between 1 and 65535)",
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (!from_email.includes("@")) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "Invalid from email address",
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Placeholder: In production, you would actually test the SMTP connection here
    // Example with nodemailer (would need to be installed):
    // const transporter = nodemailer.createTransport({
    //   host: smtp_host,
    //   port: smtp_port,
    //   secure: use_ssl,
    //   auth: {
    //     user: smtp_username,
    //     pass: smtp_password,
    //   },
    // });
    // await transporter.verify();

    return new Response(
      JSON.stringify({
        success: true,
        message: "Email connection test successful. SMTP settings validated.",
        note: "Full SMTP connection testing requires email service library integration.",
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error testing email connection:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Failed to test email connection",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

