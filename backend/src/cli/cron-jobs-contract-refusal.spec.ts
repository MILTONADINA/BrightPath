/** SEC-109 / INV-AUTHZ-156: registry construction fails closed on contract drift. */
it.each(['missing', 'wrong path'])(
  'refuses a %s scheduler contract before any job can run',
  (drift) => {
    jest.isolateModules(() => {
      const catalogue = jest.requireActual<
        typeof import('../release-authority/scheduled-control-plane.catalogue')
      >('../release-authority/scheduled-control-plane.catalogue');
      const jobs = catalogue.SCHEDULED_CONTROL_PLANE_JOBS;
      jest.doMock(
        '../release-authority/scheduled-control-plane.catalogue',
        () => ({
          ...catalogue,
          SCHEDULED_CONTROL_PLANE_JOBS:
            drift === 'missing'
              ? jobs.slice(1)
              : jobs.map((job, index) =>
                  index === 0
                    ? { ...job, path: '/api/v1/internal/not-drain' }
                    : job,
                ),
        }),
      );
      try {
        expect(() => jest.requireActual('./cron-jobs')).toThrow(
          'SCHEDULER_CONTRACT_MISSING:drain',
        );
      } finally {
        jest.dontMock('../release-authority/scheduled-control-plane.catalogue');
      }
    });
  },
);
