import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface WelcomeEmailRequest {
  email: string;
  firstName: string;
  lastName: string;
  schoolName: string;
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email, firstName, lastName, schoolName }: WelcomeEmailRequest = await req.json();

    // Send email using fetch to Resend API
    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get("RESEND_API_KEY")}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'SchoolHub <onboarding@resend.dev>',
        to: [email],
        subject: 'Welcome to SchoolHub - Email Verified!',
        html: `
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>Welcome to SchoolHub</title>
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif; background-color: #f3f4f6; margin: 0; padding: 20px;">
              <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);">
                <!-- Header -->
                <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 20px; text-align: center;">
                  <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: bold;">
                    Welcome to SchoolHub! 🎓
                  </h1>
                </div>
                
                <!-- Content -->
                <div style="padding: 40px 30px;">
                  <h2 style="color: #1f2937; margin: 0 0 20px 0; font-size: 24px;">
                    Hello ${firstName} ${lastName}!
                  </h2>
                  
                  <p style="color: #4b5563; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
                    Thank you for creating an account with SchoolHub for <strong>${schoolName}</strong>. 
                    Your email has been successfully verified!
                  </p>
                  
                  <div style="background-color: #f9fafb; border-left: 4px solid #667eea; padding: 16px; margin: 30px 0;">
                    <p style="color: #374151; margin: 0; font-size: 15px;">
                      <strong>✓ Email Verified</strong><br>
                      Your institutional email <strong>${email}</strong> has been confirmed.
                    </p>
                  </div>
                  
                  <p style="color: #4b5563; font-size: 16px; line-height: 1.6; margin: 20px 0;">
                    You can now access all the features of SchoolHub:
                  </p>
                  
                  <ul style="color: #4b5563; font-size: 15px; line-height: 1.8; margin: 20px 0; padding-left: 20px;">
                    <li>Manage student records and grades</li>
                    <li>Track attendance and fees</li>
                    <li>Communicate with staff, students, and parents</li>
                    <li>Generate reports and analytics</li>
                    <li>And much more...</li>
                  </ul>
                  
                  <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin: 30px 0 0 0; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                    If you didn't create this account, please contact your IT administrator immediately.
                  </p>
                </div>
                
                <!-- Footer -->
                <div style="background-color: #f9fafb; padding: 20px; text-align: center; border-top: 1px solid #e5e7eb;">
                  <p style="color: #9ca3af; font-size: 13px; margin: 0;">
                    © ${new Date().getFullYear()} SchoolHub. All rights reserved.
                  </p>
                </div>
              </div>
            </body>
          </html>
        `,
      }),
    });

    if (!emailResponse.ok) {
      const errorData = await emailResponse.text();
      throw new Error(`Resend API error: ${emailResponse.statusText} - ${errorData}`);
    }

    const emailData = await emailResponse.json();
    console.log("Welcome email sent successfully:", emailData);

    return new Response(JSON.stringify({ success: true, data: emailData }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error in send-welcome-email function:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
