import { assignedVehicleFilters } from './transport-assigned-vehicle-page.helper';

describe('assignedVehicleFilters', () => {
  it('adds the assigned ids and keeps every caller filter and the paging', () => {
    expect(
      assignedVehicleFilters(['v-2', 'v-1'], {
        status: 'active',
        serviceDue: true,
        page: 2,
        limit: 25,
      }),
    ).toEqual({
      status: 'active',
      serviceDue: true,
      page: 2,
      limit: 25,
      ids: ['v-2', 'v-1'],
    });
  });

  it('keeps an empty assignment set as an empty id list, not as no restriction', () => {
    expect(assignedVehicleFilters([], {}).ids).toEqual([]);
  });

  it('does not let a caller-supplied ids filter widen the assigned set', () => {
    expect(assignedVehicleFilters(['v-1'], { ids: ['v-9'] }).ids).toEqual([
      'v-1',
    ]);
  });
});
