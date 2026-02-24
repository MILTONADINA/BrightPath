-- Assign school_admin role to test user
INSERT INTO public.user_roles (user_id, role, tenant_id, school_id)
VALUES ('498f71d5-4b67-4791-84f3-8b353eb882ac', 'school_admin', 'aa1d6abb-fc2f-433b-8768-2fdd567a064c', null)
ON CONFLICT DO NOTHING;
