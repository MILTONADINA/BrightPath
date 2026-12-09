import { SetMetadata, type ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { CronSecretGuard } from './guards/cron-secret.guard';
import { ServiceRoleBearerGuard } from './guards/service-role-bearer.guard';
import { AuthHookSecretGuard } from '../auth/auth-hook-secret.guard';

export type MachineRouteClass =
  'cron' | 'service-role' | 'auth-hook' | 'provider' | 'provider-ack';
const PROVIDER_RECEIVER_KEY = 'bp:provider-receiver';

/** A closed receiver class, not a public/session-authentication exemption. */
export const ProviderReceiver = (
  mode: 'provider' | 'provider-ack' = 'provider',
) => SetMetadata(PROVIDER_RECEIVER_KEY, mode);

function declaredGuards(target: object): unknown[] {
  const declared: unknown = Reflect.getMetadata(GUARDS_METADATA, target);
  return Array.isArray(declared) ? (declared as unknown[]) : [];
}

/** Guard metadata is the catalogue for bearer machines; receivers opt in explicitly. */
export function machineRouteClass(
  controller: object,
  handler: object,
): MachineRouteClass | null {
  const guards: unknown[] = [
    ...declaredGuards(controller),
    ...declaredGuards(handler),
  ];
  const classes: MachineRouteClass[] = [];
  if (guards.includes(CronSecretGuard)) classes.push('cron');
  if (guards.includes(ServiceRoleBearerGuard)) classes.push('service-role');
  if (guards.includes(AuthHookSecretGuard)) classes.push('auth-hook');
  const receiver: unknown =
    Reflect.getMetadata(PROVIDER_RECEIVER_KEY, handler) ??
    Reflect.getMetadata(PROVIDER_RECEIVER_KEY, controller);
  if (receiver === 'provider' || receiver === 'provider-ack')
    classes.push(receiver);
  // Conflicting authentication classes are a wiring error, never a fallback.
  if (classes.length > 1)
    throw new Error('Conflicting machine authentication classes');
  return classes[0] ?? null;
}

const requests = new WeakMap<object, MachineRouteClass>();
export function rememberMachineRequest(
  request: object,
  kind: MachineRouteClass,
): void {
  requests.set(request, kind);
}
export function classifyMachineRequest(
  context: ExecutionContext,
): MachineRouteClass | null {
  const kind = machineRouteClass(context.getClass(), context.getHandler());
  if (kind)
    rememberMachineRequest(context.switchToHttp().getRequest<object>(), kind);
  return kind;
}
export function requestMachineClass(request: object): MachineRouteClass | null {
  return requests.get(request) ?? null;
}
