import { createClient } from "@supabase/supabase-js";

// Hardcoded configuration from .env and user request
const SUPABASE_URL = "https://goyccjlekcczyyjipcqx.supabase.co";
const SERVICE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdveWNjamxla2Njenl5amlwY3F4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDI4MDg2OSwiZXhwIjoyMDc5ODU2ODY5fQ.5r9huwx4_cAYUD_QowH5OdbsBOuVWyKC_gEQ3e2RBK4";

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

const TARGET_USERS = [
  "5feab2b8-310b-4d7f-82cd-c8a6a368440d",
  "b54377ff-4a50-4059-99ce-3669fd22dc1f",
];
const TENANT_ID = "987f4a91-0ae4-467e-bb63-e106139190f8"; // ORG TEST1
const ROLE = "owner";

async function fixUserRoles() {
  console.log(`Starting fix for tenant ${TENANT_ID}...`);

  for (const userId of TARGET_USERS) {
    console.log(`\nProcessing user ${userId}...`);

    // 1. Delete existing roles to avoid "unique constraint" confusion
    console.log("  Deleting existing roles...");
    const { error: deleteError } = await supabase
      .from("user_roles")
      .delete()
      .eq("user_id", userId);

    if (deleteError) {
      console.error("  Error deleting roles:", deleteError.message);
    }

    // 2. Insert new role
    console.log("  Inserting owner role...");
    const { error: insertError } = await supabase.from("user_roles").insert({
      user_id: userId,
      role: ROLE,
      tenant_id: TENANT_ID,
    });

    if (insertError) {
      console.error("  Error inserting role:", insertError.message);
    } else {
      console.log("  Success: Role inserted.");
    }

    // 3. Update Profile
    console.log("  Updating profile...");

    // First Ensure Profile Exists
    const { data: userData, error: userError } =
      await supabase.auth.admin.getUserById(userId);
    if (!userData?.user) {
      console.error("  User not found in Auth system!");
      continue;
    }

    const email = userData.user.email;
    const fullName = userData.user.user_metadata?.full_name || email;

    const { error: profileError } = await supabase.from("profiles").upsert({
      id: userId,
      tenant_id: TENANT_ID,
      school_id: null,
      full_name: fullName,
      email: email,
      updated_at: new Date().toISOString(),
    });

    if (profileError) {
      console.error("  Error updating profile:", profileError.message);
    } else {
      console.log("  Success: Profile updated.");
    }

    // 4. Verify Onboarding State exists
    console.log("  Checking onboarding state...");
    const { data: state, error: stateError } = await supabase
      .from("onboarding_state")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (state) {
      console.log("  Onboarding state found:", state.id);
      if (!state.completed_at) {
        console.log("  Marking onboarding complete...");
        await supabase
          .from("onboarding_state")
          .update({ completed_at: new Date().toISOString() })
          .eq("id", state.id);
      }
    } else {
      console.log("  No onboarding state found. Creating one...");
      await supabase.from("onboarding_state").insert({
        user_id: userId,
        tenant_id: TENANT_ID,
        persona: "school_admin",
        current_step: 9,
        total_steps: 9,
        completed_steps: ["step_1", "step_2", "step_3"],
        completed_at: new Date().toISOString(),
      });
    }
  }

  console.log("\nDone!");
}

fixUserRoles();
