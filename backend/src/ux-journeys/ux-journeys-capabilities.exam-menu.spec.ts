/** Feature 87: the private exam arrangement entry needs a second factor. */
import { UxJourneysCapabilitiesService } from './ux-journeys-capabilities.service';

const EXAM = 'tertiary.exam_accommodation.list';

const service = new UxJourneysCapabilitiesService(
  {
    current: () =>
      Promise.resolve({
        releaseState: 'ADMITTED',
        published: [{ operationId: EXAM, surfaces: ['portal'] }],
      }),
  } as never,
  { grantedOperations: () => Promise.resolve(new Set([EXAM])) } as never,
);

describe('FR-009a the exam arrangement menu entry', () => {
  it.each([
    [{ elevated: true }, [EXAM]],
    [{}, []],
  ])('is shown only to a session with a second factor (%j)', async (v, ids) => {
    const shown = await service.project(
      't',
      'u',
      { surface: 'portal' },
      null,
      v,
    );
    expect(shown.items.map((item) => item.operation_id)).toEqual(ids);
  });
});
