import { buildExamSeatingPlan } from './exams-seating-plan.helper';

describe('buildExamSeatingPlan', () => {
  it('moves candidates to the next room when declared capacity is below grid size', () => {
    const plan = buildExamSeatingPlan(
      'entry-1',
      'tenant-1',
      ['s1', 's2', 's3', 's4'],
      [
        { name: 'Small', capacity: 1, rows: 2, columns: 2 },
        { name: 'Large', capacity: 3, rows: 2, columns: 2 },
      ],
    );

    expect(plan.map((seat) => [seat.student_id, seat.room])).toEqual([
      ['s1', 'Small'],
      ['s2', 'Large'],
      ['s3', 'Large'],
      ['s4', 'Large'],
    ]);
    expect(plan.filter((seat) => seat.room === 'Small')).toHaveLength(1);
  });

  it('uses the physical grid when it is smaller than declared capacity', () => {
    const plan = buildExamSeatingPlan(
      'entry-1',
      'tenant-1',
      ['s1', 's2', 's3'],
      [{ name: 'Two seats', capacity: 100, rows: 1, columns: 2 }],
    );

    expect(plan).toHaveLength(2);
    expect(plan.map((seat) => seat.student_id)).toEqual(['s1', 's2']);
  });
});
