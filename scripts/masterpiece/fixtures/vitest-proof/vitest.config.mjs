export default {
  test: {
    globals: true,
    include: ['native.fixture.mjs'],
    environment: 'node',
    fileParallelism: false,
    maxWorkers: 1,
    includeTaskLocation: true,
  },
};
