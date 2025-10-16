-- Insert group plan pricing tiers with JSON format
INSERT INTO pricing_tiers (name, display_name, price_monthly, price_annual, max_students, features, currency, is_active, display_order)
VALUES 
  ('group_silver', 'Group Silver', 12000, 120000, 500, 
   '["Up to 500 students per school", "3-5 schools", "Centralized reporting", "Shared resources", "Priority support"]'::jsonb, 
   'KES', true, 10),
  ('group_gold', 'Group Gold', 28000, 280000, 2000,
   '["Up to 2,000 students per school", "6-10 schools", "Advanced analytics", "Custom integrations", "Dedicated support"]'::jsonb,
   'KES', true, 11),
  ('group_platinum', 'Group Platinum', 50000, 500000, NULL,
   '["Unlimited students", "10+ schools", "Full customization", "API access", "24/7 premium support"]'::jsonb,
   'KES', true, 12);