import { useEffect, useRef, useState } from 'react';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';

/** A receipt commits only the generation sent, never edits authored during its await. */
export function useVersionedCollectionEditor<Form, Resource>(
  initialResource: Resource | null,
  initialForm: (resource: Resource | null) => Form,
  onSaved: (saved: Resource) => void,
  onSavedWithNewerInput?: (saved: Resource) => void,
  sameScope?: (form: Form, saved: Resource) => boolean
) {
  const [resource, setResource] = useState(initialResource);
  const [form, setForm] = useState(() => initialForm(initialResource));
  const [baseline, setBaseline] = useState(form);
  const formRef = useRef(form);
  const generation = useRef(0);
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useUnsavedInputGuard(JSON.stringify(form) !== JSON.stringify(baseline), JSON.stringify(form));

  const change = <K extends keyof Form>(field: K, value: Form[K]) => {
    generation.current += 1;
    formRef.current = { ...formRef.current, [field]: value };
    setForm(formRef.current);
  };
  const persist = async (execute: () => Promise<Resource | null>) => {
    if (running.current) return;
    running.current = true;
    const sentGeneration = generation.current;
    const sentForm = form;
    let saved: Resource | null;
    try {
      saved = await execute();
    } finally {
      running.current = false;
    }
    if (!saved || !mounted.current) return;
    setBaseline(sentForm);
    // Changed immutable create scope remains a new draft, not an update that
    // would silently omit the newer scope fields.
    setResource(sameScope && !sameScope(formRef.current, saved) ? null : saved);
    if (generation.current !== sentGeneration) onSavedWithNewerInput?.(saved);
    else onSaved(saved);
  };
  return { form, resource, change, persist };
}
