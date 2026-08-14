import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  collectGdprExportData,
  type GdprExportLoaders,
} from "./export-data.ts";

type Row = Record<string, unknown>;

function paged(
  rows: Row[],
  ranges: Array<[number, number]> = [],
) {
  return (from: number, to: number) => {
    ranges.push([from, to]);
    return Promise.resolve({
      data: rows.slice(from, to + 1),
      error: null,
    });
  };
}

function loaders(
  overrides: Partial<GdprExportLoaders> = {},
): GdprExportLoaders {
  return {
    loadProfile: () =>
      Promise.resolve({
        data: { id: "user-export", full_name: "Export Owner" },
        error: null,
      }),
    loadRoles: paged([{ id: "role-owner", role: "owner" }]),
    loadNotifications: paged([
      { id: "notification-welcome", subject: "Welcome" },
    ]),
    loadSessions: paged([{ id: "session-phone", device: "phone" }]),
    ...overrides,
  };
}

Deno.test("GDPR handler wires every collection through stable bounded pagination", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const ranges = source.match(/\.range\(from, to\)/g) ?? [];
  const stableOrders = source.match(
    /\.order\("id", \{ ascending: true \}\)/g,
  ) ?? [];

  assertEquals(source.includes("collectGdprExportData("), true);
  assertEquals(ranges.length, 3);
  assertEquals(stableOrders.length, 3);
  assertEquals(source.includes(".maybeSingle()"), true);
});

Deno.test("GDPR export keeps the exact legitimate profile and every collection", async () => {
  const result = await collectGdprExportData(
    {
      id: "user-export",
      email: "owner@example.test",
      created_at: "2026-08-01T00:00:00.000Z",
    },
    loaders({
      loadRoles: paged([
        { id: "role-owner", role: "owner" },
        { id: "role-teacher", role: "teacher" },
      ]),
      loadNotifications: paged([
        { id: "notification-welcome", subject: "Welcome" },
        { id: "notification-fee", subject: "Fee receipt" },
      ]),
      loadSessions: paged([
        { id: "session-phone", device: "phone" },
        { id: "session-browser", device: "browser" },
      ]),
    }),
    "2026-08-14T10:00:00.000Z",
  );

  assertEquals(result, {
    user: {
      id: "user-export",
      email: "owner@example.test",
      created_at: "2026-08-01T00:00:00.000Z",
    },
    profile: { id: "user-export", full_name: "Export Owner" },
    roles: [
      { id: "role-owner", role: "owner" },
      { id: "role-teacher", role: "teacher" },
    ],
    notifications: [
      { id: "notification-welcome", subject: "Welcome" },
      { id: "notification-fee", subject: "Fee receipt" },
    ],
    sessions: [
      { id: "session-phone", device: "phone" },
      { id: "session-browser", device: "browser" },
    ],
    exported_at: "2026-08-14T10:00:00.000Z",
  });
});

Deno.test("GDPR export preserves legitimate empty personal-data collections", async () => {
  const result = await collectGdprExportData(
    { id: "user-new" },
    loaders({
      loadProfile: () => Promise.resolve({ data: null, error: null }),
      loadRoles: paged([]),
      loadNotifications: paged([]),
      loadSessions: paged([]),
    }),
    "2026-08-14T10:01:00.000Z",
  );

  assertEquals(result.profile, null);
  assertEquals(result.roles, []);
  assertEquals(result.notifications, []);
  assertEquals(result.sessions, []);
  assertEquals(result.user, {
    id: "user-new",
    email: undefined,
    created_at: undefined,
  });
});

Deno.test("GDPR export includes tagged rows beyond the 1000-row server ceiling", async () => {
  const notificationRanges: Array<[number, number]> = [];
  const notifications = Array.from({ length: 1003 }, (_, index) => ({
    id: `notification-${index}`,
    subject: index === 1002 ? "last-retained-record" : `subject-${index}`,
  }));

  const result = await collectGdprExportData(
    { id: "user-long-lived" },
    loaders({
      loadNotifications: paged(notifications, notificationRanges),
    }),
    "2026-08-14T10:02:00.000Z",
  );

  assertEquals(result.notifications.length, 1003);
  assertEquals(result.notifications[0], {
    id: "notification-0",
    subject: "subject-0",
  });
  assertEquals(result.notifications[1002], {
    id: "notification-1002",
    subject: "last-retained-record",
  });
  assertEquals(notificationRanges, [[0, 499], [500, 999], [1000, 1499]]);
});

Deno.test("GDPR export fails instead of reporting success when any read resolves with an error", async () => {
  const cases: Array<[string, Partial<GdprExportLoaders>, string]> = [
    [
      "profile",
      {
        loadProfile: () =>
          Promise.resolve({
            data: null,
            error: { message: "profile offline" },
          }),
      },
      "GDPR profile query failed: profile offline",
    ],
    [
      "roles",
      {
        loadRoles: () =>
          Promise.resolve({ data: null, error: { message: "roles offline" } }),
      },
      "Paginated report query failed: roles offline",
    ],
    [
      "notifications",
      {
        loadNotifications: () =>
          Promise.resolve({
            data: null,
            error: { message: "notifications offline" },
          }),
      },
      "Paginated report query failed: notifications offline",
    ],
    [
      "sessions",
      {
        loadSessions: () =>
          Promise.resolve({
            data: null,
            error: { message: "sessions offline" },
          }),
      },
      "Paginated report query failed: sessions offline",
    ],
  ];

  assertEquals(cases.length, 4);
  for (const [section, override, message] of cases) {
    await assertRejects(
      () =>
        collectGdprExportData(
          { id: `user-${section}` },
          loaders(override),
          "2026-08-14T10:03:00.000Z",
        ),
      Error,
      message,
    );
  }
});

Deno.test("GDPR export fails on a later page rather than returning a partial list", async () => {
  await assertRejects(
    () =>
      collectGdprExportData(
        { id: "user-later-page" },
        loaders({
          loadSessions: (from) =>
            Promise.resolve(
              from === 0
                ? {
                  data: Array.from({ length: 500 }, (_, index) => ({
                    id: `session-${index}`,
                  })),
                  error: null,
                }
                : {
                  data: null,
                  error: { message: "second session page offline" },
                },
            ),
        }),
        "2026-08-14T10:04:00.000Z",
      ),
    Error,
    "Paginated report query failed: second session page offline",
  );
});
