import {
  ClinicalCreateEncounterDocs,
  ClinicalListEncountersDocs,
  ClinicalListMedicationOrdersDocs,
} from './clinical.helper';

describe('clinical swagger composites', () => {
  it('builds the three operation decorators', () => {
    expect(ClinicalCreateEncounterDocs()).toEqual(expect.any(Function));
    expect(ClinicalListEncountersDocs()).toEqual(expect.any(Function));
    expect(ClinicalListMedicationOrdersDocs()).toEqual(expect.any(Function));
  });
});
