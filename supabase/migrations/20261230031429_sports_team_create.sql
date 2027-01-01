-- J095 (FR-024/FR-025, feature-03 addendum 2026-12-31): creating a sports
-- team. `season` is the team's competing season: a new nullable typed column,
-- distinct from the age `category`. `intent_id` is the idempotent intent of
-- the creating send: a repeated intent answers the team the earlier send
-- already created instead of making a second one, so the (tenant, intent)
-- pair is unique. Legacy teams keep NULL intent and stay reachable.
BEGIN;
ALTER TABLE "public"."sports_teams" ADD COLUMN "season" TEXT NULL;
ALTER TABLE "public"."sports_teams" ADD COLUMN "intent_id" TEXT NULL;
CREATE UNIQUE INDEX "sports_teams_tenant_id_intent_id_key"
  ON "public"."sports_teams" ("tenant_id", "intent_id");
COMMIT;