import { registerDecorator, ValidationOptions } from 'class-validator';
import {
  reservedTenantSettingsKeys,
  reservedTenantSettingsMessage,
} from '../../organization/tenant-settings-reserved-keys.helper';

/**
 * SEC-F6: refuse free-form tenant settings that name a platform-interpreted
 * top-level key (see RESERVED_TENANT_SETTINGS_KEYS). Those keys are written
 * only by their own validated, authorized endpoints.
 */
export function NoReservedTenantSettingsKey(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (object: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'noReservedTenantSettingsKey',
      target: object.constructor,
      propertyName: String(propertyName),
      options: validationOptions,
      validator: {
        validate: (value: unknown) =>
          reservedTenantSettingsKeys(value).length === 0,
        defaultMessage: (args) =>
          reservedTenantSettingsMessage(
            reservedTenantSettingsKeys(args?.value),
          ),
      },
    });
  };
}
