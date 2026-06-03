-- Assign tenant_id to test user for dashboard testing
UPDATE public.profiles 
SET tenant_id = 'aa1d6abb-fc2f-433b-8768-2fdd567a064c'
WHERE id = '498f71d5-4b67-4791-84f3-8b353eb882ac';
