/** Every jest double reachable on a Prisma mock, with its dotted path. */
function prismaDoubles(value: object, path = ''): [string, jest.Mock][] {
  const entries: [string, unknown][] = Object.entries(value);
  return entries.flatMap(([key, v]): [string, jest.Mock][] => {
    if (jest.isMockFunction(v)) return [[`${path}${key}`, v]];
    return v && typeof v === 'object' && !path.includes('.')
      ? prismaDoubles(v, `${path}${key}.`)
      : [];
  });
}

/** Nothing was read or written: no delegate, raw call or transaction ran. */
export function expectNoPrismaCall(prisma: object): void {
  const doubles = prismaDoubles(prisma);
  // An empty list would make the assertion below unable to fail.
  expect(doubles.length).toBeGreaterThan(0);
  expect(
    doubles
      .filter(([, double]) => double.mock.calls.length > 0)
      .map(([name]) => name),
  ).toEqual([]);
}
