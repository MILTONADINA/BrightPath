SELECT id FROM public.transport_handover_authorities WHERE tenant_id = $1::uuid AND organization_id = $2::uuid AND student_id = $3::uuid AND recipient_ref = $4 FOR SHARE
