import { RequestMethod, type INestApplication } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ModulesContainer } from '@nestjs/core';
import { Router } from 'express';
import {
  machineRouteClass,
  rememberMachineRequest,
} from './machine-route.helper';

/** Classify from the mounted controller metadata before a parser can reject.
 * This router grants no authority and invokes no handler. Nest still executes
 * its complete global and route guard chains afterwards.
 */
export function machineRouteIntake(app: INestApplication): Router {
  const router = Router();
  const modules: ModulesContainer | undefined = app.get?.(ModulesContainer);
  if (!modules) return router;
  for (const module of modules.values()) {
    for (const { metatype: controller } of module.controllers.values()) {
      if (!controller) continue;
      for (const name of Object.getOwnPropertyNames(controller.prototype)) {
        const handler: unknown = Object.getOwnPropertyDescriptor(
          controller.prototype,
          name,
        )?.value;
        if (typeof handler !== 'function') continue;
        const kind = machineRouteClass(controller, handler);
        const method: unknown = Reflect.getMetadata(METHOD_METADATA, handler);
        if (!kind || typeof method !== 'number') continue;
        const prefix: unknown = Reflect.getMetadata(PATH_METADATA, controller);
        const suffix: unknown = Reflect.getMetadata(PATH_METADATA, handler);
        const prefixes: unknown[] = Array.isArray(prefix) ? prefix : [prefix];
        const suffixes: unknown[] = Array.isArray(suffix) ? suffix : [suffix];
        for (const start of prefixes)
          for (const end of suffixes) {
            if (typeof start !== 'string' || typeof end !== 'string') continue;
            const path =
              '/' +
              ['api/v1', start, end]
                .map((part) => part.replace(/^\/+|\/+$/g, ''))
                .filter(Boolean)
                .join('/');
            router.all(path, (req, _res, next) => {
              if (
                req.method === RequestMethod[method] ||
                Number(method) === Number(RequestMethod.ALL)
              )
                rememberMachineRequest(req, kind);
              next();
            });
          }
      }
    }
  }
  return router;
}
