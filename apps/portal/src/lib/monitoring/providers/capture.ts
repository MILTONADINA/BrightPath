import type { ErrorContext } from "./types";

export function captureSentryError(error: Error, context?: ErrorContext) {
  const moduleName = `@${"sentry"}/react`;
  import(/* @vite-ignore */ moduleName).then((Sentry) => {
    if (context?.user) {
      Sentry.setUser(context.user);
    }
    if (context?.tags) {
      Sentry.setTags(context.tags);
    }
    if (context?.extra) {
      Sentry.setExtras(context.extra);
    }
    Sentry.captureException(error);
  }).catch((e) => { if (import.meta.env.DEV) console.warn('[Monitoring] Sentry capture failed:', e); });
}

export function captureLogRocketError(error: Error, context?: ErrorContext) {
  const moduleName = "logrocket";
  import(/* @vite-ignore */ moduleName).then((LogRocket) => {
    if (context?.user) {
      LogRocket.default.identify(context.user.id, {
        name: context.user.name,
        email: context.user.email,
      });
    }
    LogRocket.default.captureException(error, {
      tags: context?.tags,
      extra: context?.extra,
    });
  }).catch((e) => { if (import.meta.env.DEV) console.warn('[Monitoring] LogRocket capture failed:', e); });
}

export function captureDatadogError(error: Error, context?: ErrorContext) {
  const moduleName = `@${"datadog"}/browser-rum`;
  import(/* @vite-ignore */ moduleName).then(({ datadogRum }) => {
    if (context?.user) {
      datadogRum.setUser({
        id: context.user.id,
        name: context.user.name,
        email: context.user.email,
      });
    }
    datadogRum.addError(error, {
      ...context?.tags,
      ...context?.extra,
    });
  }).catch((e) => { if (import.meta.env.DEV) console.warn('[Monitoring] Datadog capture failed:', e); });
}

export function captureBugsnagError(error: Error, context?: ErrorContext) {
  const moduleName = `@${"bugsnag"}/js`;
  import(/* @vite-ignore */ moduleName).then((Bugsnag) => {
    if (context?.user) {
      Bugsnag.default.setUser(context.user.id, context.user.email, context.user.name);
    }
    Bugsnag.default.notify(error, (event: { addMetadata: (k: string, v: unknown) => void }) => {
      if (context?.tags) {
        event.addMetadata("tags", context.tags);
      }
      if (context?.extra) {
        event.addMetadata("extra", context.extra);
      }
    });
  }).catch((e) => { if (import.meta.env.DEV) console.warn('[Monitoring] Bugsnag capture failed:', e); });
}
