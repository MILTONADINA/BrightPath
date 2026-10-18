import { registerDecorator, ValidationOptions } from 'class-validator';

export interface JsonBounds {
  maxBytes: number;
  maxDepth: number;
  maxKeys: number;
}

/** True when `value` is a plain JSON object within the size/depth/key bounds. */
export function isBoundedJsonObject(
  value: unknown,
  bounds: JsonBounds,
): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  let keys = 0;
  const walk = (node: unknown, depth: number): boolean => {
    if (depth > bounds.maxDepth) return false;
    if (typeof node !== 'object' || node === null) return true;
    const children = Array.isArray(node) ? node : Object.values(node);
    keys += children.length;
    if (keys > bounds.maxKeys) return false;
    return children.every((child) => walk(child, depth + 1));
  };
  if (!walk(value, 1)) return false;
  return Buffer.byteLength(JSON.stringify(value), 'utf8') <= bounds.maxBytes;
}

/** Plain JSON object bounded by serialized bytes, nesting depth and node count. */
export function IsBoundedJsonObject(
  bounds: JsonBounds,
  options?: ValidationOptions,
) {
  return (target: object, propertyName: string) => {
    registerDecorator({
      name: 'isBoundedJsonObject',
      target: target.constructor,
      propertyName,
      constraints: [bounds],
      options: {
        message: `${propertyName} must be a JSON object of at most ${bounds.maxBytes} bytes, depth ${bounds.maxDepth} and ${bounds.maxKeys} entries`,
        ...options,
      },
      validator: {
        validate: (value: unknown) => isBoundedJsonObject(value, bounds),
      },
    });
  };
}
