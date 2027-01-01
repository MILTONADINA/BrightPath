type Row = Record<string, unknown>;

/** The grant reads ask with operators the approver double does not model. */
const matches = (row: Row, where: Row = {}): boolean =>
  Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return (condition as Row[]).every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    const value = row[key] ?? null;
    if (condition === null || typeof condition !== 'object')
      return value === condition;
    return Object.entries(condition as Row).every(([name, bound]) => {
      const list = (value ?? []) as unknown[];
      if (name === 'in') return (bound as unknown[]).includes(value);
      if (name === 'gt')
        return value !== null && (value as Date) > (bound as Date);
      if (name === 'lte')
        return value !== null && (value as Date) <= (bound as Date);
      if (name === 'has') return list.includes(bound);
      if (name === 'hasSome')
        return (bound as unknown[]).some((item) => list.includes(item));
      if (name === 'isEmpty') return (list.length === 0) === bound;
      if (name === 'equals')
        return JSON.stringify(value) === JSON.stringify(bound);
      return matches(value as Row, { [name]: bound });
    });
  });

export const listed = (rows: Row[]) => {
  const read = ({ where, take }: { where?: Row; take?: number } = {}) =>
    rows
      .filter((row) => matches(row, where))
      .sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1))
      .slice(0, take);
  return {
    findMany: (args?: { where?: Row; take?: number }) =>
      Promise.resolve(read(args)),
    findFirst: (args?: { where?: Row }) =>
      Promise.resolve(read(args)[0] ?? null),
  };
};
