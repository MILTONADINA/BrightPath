import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { PDFDocument, rgb, StandardFonts } from "https://esm.sh/pdf-lib@1.17.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface UserGuide {
  schoolName: string;
  schoolLogo?: string;
  sections: {
    title: string;
    content: string[];
  }[];
}

const GUIDE_SECTIONS = [
  {
    title: "Getting Started",
    content: [
      "Welcome to School Hub! This guide will help you navigate the system.",
      "Your dashboard provides quick access to all key features.",
      "Use the sidebar menu to access different modules.",
      "Your role determines which features you can access.",
    ],
  },
  {
    title: "Student Management",
    content: [
      "Add students via Students > Add Student",
      "Upload bulk students using Excel import",
      "Track student profiles, guardians, and medical info",
      "Enroll students in classes and academic years",
    ],
  },
  {
    title: "Timetable & Scheduling",
    content: [
      "Create timetable slots in Timetable > Manage Slots",
      "Use Auto-Generate for automatic conflict-free timetables",
      "Assign teachers to subjects per class",
      "Export timetables to Excel or CSV",
    ],
  },
  {
    title: "Grades & Exams",
    content: [
      "Create assessments per class and term",
      "Teachers submit grades for their subjects",
      "HODs and Exam Officers verify grades",
      "Generate report cards and analytics",
    ],
  },
  {
    title: "Fee Management",
    content: [
      "Set up fee profiles per class/term",
      "Generate invoices automatically",
      "Track payments via multiple methods",
      "M-Pesa integration for mobile payments",
    ],
  },
  {
    title: "Attendance Tracking",
    content: [
      "Mark attendance per class or lesson",
      "View attendance reports and trends",
      "Set grace periods for late arrivals",
      "Export attendance records",
    ],
  },
  {
    title: "Communication",
    content: [
      "Send messages to students, parents, or staff",
      "Bulk SMS and email capabilities",
      "Schedule messages for future delivery",
      "Track message delivery status",
    ],
  },
  {
    title: "Analytics & Reports",
    content: [
      "View performance trends by class and subject",
      "Generate custom reports",
      "Export data to Excel for analysis",
      "Principal dashboard shows school-wide KPIs",
    ],
  },
];

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: req.headers.get("Authorization")! },
        },
      }
    );

    // Get authenticated user
    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();

    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log("[generate-user-guide] User authenticated:", user.id);

    // Get user's school information
    const { data: profile, error: profileError } = await supabaseClient
      .from("profiles")
      .select("*, schools(id, name, logo_url)")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      console.error("[generate-user-guide] Profile fetch error:", profileError);
      return new Response(JSON.stringify({ error: "Profile not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const schoolName = profile.schools?.name || "Your School";
    console.log("[generate-user-guide] Generating guide for:", schoolName);

    // Create PDF
    const pdfDoc = await PDFDocument.create();
    const timesRomanFont = await pdfDoc.embedFont(StandardFonts.TimesRoman);
    const timesRomanBoldFont = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
    const courierFont = await pdfDoc.embedFont(StandardFonts.Courier);

    // Add cover page
    let page = pdfDoc.addPage([595, 842]); // A4 size
    const { width, height } = page.getSize();

    // Title
    page.drawText("School Hub", {
      x: 50,
      y: height - 100,
      size: 36,
      font: timesRomanBoldFont,
      color: rgb(0.2, 0.4, 0.8),
    });

    page.drawText("User Guide", {
      x: 50,
      y: height - 140,
      size: 28,
      font: timesRomanFont,
      color: rgb(0.3, 0.3, 0.3),
    });

    // School name with branding
    page.drawText(schoolName, {
      x: 50,
      y: height - 200,
      size: 20,
      font: timesRomanBoldFont,
      color: rgb(0, 0, 0),
    });

    // Date generated
    const today = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    page.drawText(`Generated: ${today}`, {
      x: 50,
      y: height - 240,
      size: 12,
      font: courierFont,
      color: rgb(0.5, 0.5, 0.5),
    });

    // Add content pages
    for (const section of GUIDE_SECTIONS) {
      page = pdfDoc.addPage([595, 842]);
      let yPosition = height - 80;

      // Section title
      page.drawText(section.title, {
        x: 50,
        y: yPosition,
        size: 20,
        font: timesRomanBoldFont,
        color: rgb(0.2, 0.4, 0.8),
      });

      yPosition -= 40;

      // Section content
      for (const line of section.content) {
        // Wrap text if needed
        const words = line.split(" ");
        let currentLine = "";
        const maxWidth = width - 100;

        for (const word of words) {
          const testLine = currentLine + (currentLine ? " " : "") + word;
          const textWidth = timesRomanFont.widthOfTextAtSize(testLine, 12);

          if (textWidth > maxWidth && currentLine) {
            page.drawText(`• ${currentLine}`, {
              x: 70,
              y: yPosition,
              size: 12,
              font: timesRomanFont,
              color: rgb(0, 0, 0),
            });
            yPosition -= 20;
            currentLine = word;
          } else {
            currentLine = testLine;
          }
        }

        if (currentLine) {
          page.drawText(`• ${currentLine}`, {
            x: 70,
            y: yPosition,
            size: 12,
            font: timesRomanFont,
            color: rgb(0, 0, 0),
          });
          yPosition -= 20;
        }

        yPosition -= 10;

        // Add new page if running out of space
        if (yPosition < 100) {
          page = pdfDoc.addPage([595, 842]);
          yPosition = height - 80;
        }
      }
    }

    // Add footer to last page
    page.drawText("For support, contact your school administrator", {
      x: 50,
      y: 50,
      size: 10,
      font: courierFont,
      color: rgb(0.5, 0.5, 0.5),
    });

    // Generate PDF bytes
    const pdfBytes = await pdfDoc.save();

    console.log("[generate-user-guide] PDF generated successfully, size:", pdfBytes.length);

    const ab = new ArrayBuffer(pdfBytes.byteLength);
    new Uint8Array(ab).set(pdfBytes);
    return new Response(ab, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${schoolName.replace(/[^a-zA-Z0-9]/g, "_")}_User_Guide.pdf"`,
      },
    });
  } catch (error) {
    console.error("[generate-user-guide] Error:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to generate PDF",
        details: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
