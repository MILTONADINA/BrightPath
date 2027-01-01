-- Feature 21 P3-34. Contact aliases are private case data. Keep both the
-- original and later spellings, never the original value in a delivery log.
BEGIN;
ALTER TABLE public.guardian_link_cases ADD COLUMN person_aliases text[] NOT NULL DEFAULT '{}';

CREATE FUNCTION public.bp_guardian_address(value text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT SET search_path = pg_catalog AS $$
  SELECT CASE WHEN strpos(value,'@')>0 THEN 'mail:' || lower(btrim(value))
    ELSE 'tel:' || nullif(right(regexp_replace(value,'[^0-9]','','g'),9),'') END
$$;

CREATE FUNCTION public.bp_guardian_aliases(t uuid, guardian uuid, principal uuid)
RETURNS text[] LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  WITH accounts AS (
    SELECT principal AS id UNION SELECT user_id FROM public.guardians WHERE tenant_id=t AND id=guardian
  ), records AS (
    SELECT * FROM public.guardians WHERE tenant_id=t AND (id=guardian OR user_id IN (SELECT id FROM accounts))
  ), addresses AS (
    SELECT unnest(ARRAY[email,phone_primary,phone_secondary]::text[]) AS v FROM records
    UNION ALL SELECT unnest(ARRAY[email,phone]::text[]) FROM public.users WHERE tenant_id=t AND id IN (SELECT id FROM accounts)
    UNION ALL SELECT unnest(ARRAY[email,phone]::text[]) FROM public.profiles WHERE tenant_id=t AND id IN (SELECT id FROM accounts)
  ) SELECT array_remove(ARRAY(
    SELECT 'account:' || id::text FROM accounts UNION SELECT 'guardian:' || id::text FROM records
    UNION SELECT public.bp_guardian_address(v) FROM addresses), NULL)
$$;

-- NULL learner is an ambiguous school delivery, not permission to send.
CREATE FUNCTION public.bp_guardian_barred(t uuid, learner uuid, guardian uuid, principal uuid, addresses text[] DEFAULT '{}')
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT 1 FROM public.guardian_link_cases c
    WHERE c.tenant_id=t AND (learner IS NULL OR c.learner_id=learner) AND c.state IN ('held','ended')
      AND (c.person_aliases || public.bp_guardian_aliases(t,c.party_id,c.user_id)) &&
        (public.bp_guardian_aliases(t,guardian,principal) || ARRAY(SELECT public.bp_guardian_address(a) FROM unnest(addresses) a)))
$$;

CREATE FUNCTION public.bp_guardian_capture() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.state IN ('held','ended') THEN
    NEW.person_aliases := ARRAY(SELECT DISTINCT unnest(NEW.person_aliases ||
      public.bp_guardian_aliases(NEW.tenant_id,NEW.party_id,NEW.user_id)));
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guardian_capture BEFORE INSERT OR UPDATE OF state,person_aliases ON public.guardian_link_cases
  FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_capture();

CREATE FUNCTION public.bp_guardian_contact_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE g uuid; u uuid; learner uuid;
BEGIN
  IF TG_TABLE_NAME='guardians' THEN g:=NEW.id; u:=NEW.user_id; ELSE u:=NEW.id; END IF;
  FOR learner IN
    SELECT DISTINCT s.id FROM public.students s WHERE s.tenant_id=NEW.tenant_id AND (
      EXISTS (SELECT 1 FROM public.guardian_link_cases c WHERE c.tenant_id=s.tenant_id AND c.learner_id=s.id
        AND c.state IN ('held','ended') AND (c.party_id=g OR c.user_id=u OR ('account:'||u::text)=ANY(c.person_aliases)))
      OR EXISTS (SELECT 1 FROM public.student_guardians l JOIN public.guardians a ON a.tenant_id=l.tenant_id AND a.id=l.guardian_id
        WHERE l.tenant_id=s.tenant_id AND l.student_id=s.id AND (a.id=g OR a.user_id=u))
      OR EXISTS (SELECT 1 FROM public.parent_student_links l WHERE l.tenant_id=s.tenant_id AND l.student_id=s.id AND l.parent_id=u)
    ) ORDER BY s.id
  LOOP
    PERFORM 1 FROM public.students WHERE tenant_id=NEW.tenant_id AND id=learner FOR UPDATE;
    UPDATE public.guardian_link_cases c SET person_aliases=c.person_aliases || public.bp_guardian_aliases(c.tenant_id,g,u)
      WHERE c.tenant_id=NEW.tenant_id AND c.learner_id=learner AND c.state IN ('held','ended')
        AND (c.party_id=g OR c.user_id=u OR ('account:'||u::text)=ANY(c.person_aliases));
    IF EXISTS (SELECT 1 FROM public.student_guardians l JOIN public.guardians a ON a.tenant_id=l.tenant_id AND a.id=l.guardian_id
      WHERE l.tenant_id=NEW.tenant_id AND l.student_id=learner AND public.bp_guardian_barred(l.tenant_id,learner,a.id,a.user_id))
      OR EXISTS (SELECT 1 FROM public.parent_student_links l WHERE l.tenant_id=NEW.tenant_id AND l.student_id=learner
        AND public.bp_guardian_barred(l.tenant_id,learner,NULL,l.parent_id)) THEN
      RAISE EXCEPTION 'GUARDIAN_LINK_HELD' USING ERRCODE='23514';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guardian_contact_change AFTER UPDATE OF email,phone_primary,phone_secondary,user_id ON public.guardians
  FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_contact_change();
CREATE TRIGGER guardian_contact_change AFTER UPDATE OF email,phone ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_contact_change();
CREATE TRIGGER guardian_contact_change AFTER UPDATE OF email,phone ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_contact_change();

CREATE FUNCTION public.bp_guardian_person_fence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE r jsonb:=to_jsonb(NEW); learner uuid; g uuid; u uuid;
BEGIN
  learner:=coalesce(r->>'learner_id',r->>'student_id')::uuid;
  IF TG_TABLE_NAME='learner_relationships' AND (r->>'state' NOT IN ('active','narrowed') OR r->>'purpose' NOT IN ('guardian','pickup')) THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME='boarding_recipient_authorizations' AND r->>'status'<>'active' THEN RETURN NEW; END IF;
  g:=coalesce(r->>'guardian_id',r->>'party_id')::uuid;
  u:=coalesce(r->>'parent_id',r->>'recipient_user_id')::uuid;
  IF r->>'party_type'='principal' THEN u:=g; END IF;
  IF r->>'recipient_ref' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN g:=(r->>'recipient_ref')::uuid; u:=g; END IF;
  PERFORM 1 FROM public.students WHERE tenant_id=NEW.tenant_id AND id=learner FOR UPDATE;
  IF public.bp_guardian_barred(NEW.tenant_id,learner,g,u) THEN
    RAISE EXCEPTION 'GUARDIAN_LINK_HELD' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guardian_person_fence BEFORE INSERT OR UPDATE ON public.student_guardians FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_person_fence();
CREATE TRIGGER guardian_person_fence BEFORE INSERT OR UPDATE ON public.parent_student_links FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_person_fence();
CREATE TRIGGER guardian_person_fence BEFORE INSERT OR UPDATE ON public.learner_relationships FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_person_fence();
CREATE TRIGGER guardian_person_fence BEFORE INSERT OR UPDATE ON public.boarding_recipient_authorizations FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_person_fence();
CREATE TRIGGER guardian_person_fence BEFORE INSERT OR UPDATE OF student_id,recipient_ref ON public.transport_handover_authorities FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_person_fence();
REVOKE ALL ON FUNCTION public.bp_guardian_contact_change(), public.bp_guardian_capture(), public.bp_guardian_person_fence(),
  public.bp_guardian_address(text), public.bp_guardian_aliases(uuid,uuid,uuid), public.bp_guardian_barred(uuid,uuid,uuid,uuid,text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bp_guardian_address(text), public.bp_guardian_aliases(uuid,uuid,uuid),
  public.bp_guardian_barred(uuid,uuid,uuid,uuid,text[]) TO service_role;
COMMIT;
