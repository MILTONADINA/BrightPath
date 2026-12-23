import { registerDecorator, ValidationOptions } from 'class-validator';

/**
 * A URL that can carry a bearer capability: credentials before the host, a
 * query, a fragment, or a storage `sign` path. The rule is structural so that
 * it does not depend on knowing each provider's parameter names.
 */
export function isCapabilityUrl(value: string): boolean {
  if (/[?#]/.test(value)) return true;
  const rest = value.replace(/^([a-z][a-z0-9+.-]*:)?\/\//i, '');
  const [authority] = rest.split('/', 1);
  return authority.includes('@') || /\/object\/(upload\/)?sign\//i.test(rest);
}

/**
 * Refuses a signed or token-bearing URL in a field that is stored: such a URL
 * is a credential and is never persisted (feature 15 FR-007, feature 54
 * FR-003). Type and shape checks stay with the field's other validators.
 */
export function IsNotCapabilityUrl(options?: ValidationOptions) {
  return (object: object, propertyName: string): void => {
    registerDecorator({
      name: 'isNotCapabilityUrl',
      target: object.constructor,
      propertyName,
      options,
      validator: {
        validate: (value: unknown) =>
          typeof value !== 'string' || !isCapabilityUrl(value),
        defaultMessage: () =>
          'avatar_url must not be a signed or token-bearing URL',
      },
    });
  };
}
