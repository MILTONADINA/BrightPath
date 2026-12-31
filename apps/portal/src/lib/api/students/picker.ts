/** Feature 31 FR-048: the learner picker's keyset read, GET /students/picker. */
import { backendApi } from '../backendApi';

export interface PickerLearner {
  id: string;
  first_name: string;
  last_name: string;
  admission_number: string;
}
export interface LearnerPickerPage {
  items: PickerLearner[];
  next_cursor: string | null;
}

export async function fetchLearnerPickerPage(search: string, cursor: string | null): Promise<LearnerPickerPage> {
  const response = await backendApi.get<LearnerPickerPage>('/students/picker', {
    params: { limit: 50, ...(search ? { search } : {}), ...(cursor ? { cursor } : {}) },
  });
  return response.data;
}
