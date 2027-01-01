import {
  RETIRED_SCHOOL_CAPABILITIES,
  SCHOOL_CAPABILITIES,
} from '../role-grants/school-capability.catalogue';
import { SCHOOL_CAPABILITY_LABELS } from '../role-grants/school-capability.labels';

const named = (id: string) => ({ id, ...SCHOOL_CAPABILITY_LABELS[id] });

/** A historical label never makes an operation selectable again. */
export const DUTIES = Object.keys(SCHOOL_CAPABILITIES).map(named);
export const HISTORICAL_DUTIES = RETIRED_SCHOOL_CAPABILITIES.map(named);
