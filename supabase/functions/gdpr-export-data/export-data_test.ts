import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  collectGdprExportData,
  fetchAllGdprRows,
  type GdprExportLoaders,
} from "./export-data.ts";
import { MaterializationLimitExceededError } from "../_shared/materialization-limit.ts";

type Row = Record<string, unknown>;

function keysetPaged(
  rows: Row[],
  cursors: Array<string | null> = [],
  beforeLoad?: (call: number) => void,
) {
  let calls = 0;
  return (afterId: string | null | number, limit: number) => {
    beforeLoad?.(calls++);
    if (typeof afterId !== "number") cursors.push(afterId);
    if (typeof afterId === "number") {
      // Compatibility seam used only by the under-mutation run: the removed
      // reader supplied inclusive [from, to] offsets instead of an id cursor.
      return Promise.resolve({
        data: rows.slice(afterId, limit + 1),
        error: null,
      });
    }
    return Promise.resolve({
      data: rows
        .filter((row) =>
          typeof row.id === "string" &&
          (afterId === null || row.id > afterId)
        )
        .sort((left, right) => String(left.id).localeCompare(String(right.id)))
        .slice(0, limit),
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
    loadRoles: keysetPaged([{ id: "role-owner", role: "owner" }]),
    loadNotifications: keysetPaged([
      { id: "notification-welcome", subject: "Welcome" },
    ]),
    loadSessions: keysetPaged([{ id: "session-phone", device: "phone" }]),
    ...overrides,
  };
}

Deno.test("retired GDPR handler cannot bypass the canonical complete export", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assertEquals(source.includes("POST /gdpr/me/data-export"), true);
  assertEquals(source.includes("status: 410"), true);
  assertEquals(source.includes("collectGdprExportData("), false);
});

Deno.test("GDPR export keeps the exact legitimate profile and every collection", async () => {
  const result = await collectGdprExportData(
    {
      id: "user-export",
      email: "owner@example.test",
      created_at: "2026-08-01T00:00:00.000Z",
    },
    loaders({
      loadRoles: keysetPaged([
        { id: "role-owner", role: "owner" },
        { id: "role-teacher", role: "teacher" },
      ]),
      loadNotifications: keysetPaged([
        { id: "notification-welcome", subject: "Welcome" },
        { id: "notification-fee", subject: "Fee receipt" },
      ]),
      loadSessions: keysetPaged([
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
      { id: "notification-fee", subject: "Fee receipt" },
      { id: "notification-welcome", subject: "Welcome" },
    ],
    sessions: [
      { id: "session-browser", device: "browser" },
      { id: "session-phone", device: "phone" },
    ],
    exported_at: "2026-08-14T10:00:00.000Z",
  });
});

Deno.test("GDPR export preserves legitimate empty personal-data collections", async () => {
  const result = await collectGdprExportData(
    { id: "user-new" },
    loaders({
      loadProfile: () => Promise.resolve({ data: null, error: null }),
      loadRoles: keysetPaged([]),
      loadNotifications: keysetPaged([]),
      loadSessions: keysetPaged([]),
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
  const notificationCursors: Array<string | null> = [];
  const notifications = Array.from({ length: 1003 }, (_, index) => ({
    id: `notification-${String(index).padStart(4, "0")}`,
    subject: index === 1002 ? "last-retained-record" : `subject-${index}`,
  }));

  const result = await collectGdprExportData(
    { id: "user-long-lived" },
    loaders({
      loadNotifications: keysetPaged(notifications, notificationCursors),
    }),
    "2026-08-14T10:02:00.000Z",
  );

  assertEquals(result.notifications.length, 1003);
  assertEquals(result.notifications[0], {
    id: "notification-0000",
    subject: "subject-0",
  });
  assertEquals(result.notifications[1002], {
    id: "notification-1002",
    subject: "last-retained-record",
  });
  assertEquals(notificationCursors, [
    null,
    "notification-0499",
    "notification-0999",
  ]);
});

Deno.test("INV-TRUTH-006: an oversized GDPR collection fails at the hard ceiling", async () => {
  const rows = Array.from({ length: 1_001 }, (_, index) => ({
    id: `row-${String(index).padStart(4, "0")}`,
  }));
  const error = await assertRejects(
    () => fetchAllGdprRows(keysetPaged(rows), 500, 750),
    MaterializationLimitExceededError,
  );

  assertEquals(error.context, "GDPR personal-data collection");
  assertEquals(error.limit, 750);
});

Deno.test("GDPR keyset pagination keeps the boundary row exactly once after an earlier deletion", async () => {
  const cursors: Array<string | null> = [];
  const notifications = Array.from({ length: 501 }, (_, index) => ({
    id: `notification-${String(index).padStart(4, "0")}`,
    subject: index === 500 ? "boundary-live-row" : `tag-${index}`,
  }));
  const loadNotifications = keysetPaged(
    notifications,
    cursors,
    (call) => {
      if (call === 1) notifications.splice(0, 1);
    },
  );

  const result = await collectGdprExportData(
    { id: "user-concurrent-delete" },
    loaders({ loadNotifications }),
    "2026-08-14T10:02:30.000Z",
  );

  const boundary = result.notifications.filter(
    (row) => row.id === "notification-0500",
  );
  assertEquals(result.notifications.length, 501);
  assertEquals(new Set(result.notifications.map((row) => row.id)).size, 501);
  assertEquals(boundary.length, 1);
  assertEquals(boundary[0], {
    id: "notification-0500",
    subject: "boundary-live-row",
  });
  assertEquals(cursors, [null, "notification-0499"]);
});

Deno.test("GDPR keyset pagination does not duplicate a boundary after an earlier insert", async () => {
  const sessions = Array.from({ length: 501 }, (_, index) => ({
    id: `session-${String(index).padStart(4, "0")}`,
    device: index === 499 ? "page-one-boundary" : `device-${index}`,
  }));
  const loadSessions = keysetPaged(sessions, [], (call) => {
    if (call === 1) {
      sessions.push({ id: "session--new-earlier", device: "new-row" });
    }
  });

  const result = await collectGdprExportData(
    { id: "user-concurrent-insert" },
    loaders({ loadSessions }),
    "2026-08-14T10:02:45.000Z",
  );

  const boundary = result.sessions.filter((row) => row.id === "session-0499");
  assertEquals(result.sessions.length, 501);
  assertEquals(new Set(result.sessions.map((row) => row.id)).size, 501);
  assertEquals(boundary.length, 1);
  assertEquals(boundary[0], {
    id: "session-0499",
    device: "page-one-boundary",
  });
  assertEquals(
    result.sessions.some((row) => row.id === "session--new-earlier"),
    false,
  );
  assertEquals(result.sessions.at(-1)?.id, "session-0500");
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
      "GDPR keyset query failed: roles offline",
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
      "GDPR keyset query failed: notifications offline",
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
      "GDPR keyset query failed: sessions offline",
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
          loadSessions: (afterId) =>
            Promise.resolve(
              afterId === null
                ? {
                  data: Array.from({ length: 500 }, (_, index) => ({
                    id: `session-${String(index).padStart(4, "0")}`,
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
    "GDPR keyset query failed: second session page offline",
  );
});
