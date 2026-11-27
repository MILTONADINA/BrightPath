import { registerDecorator, type ValidationArguments } from 'class-validator';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  staffFieldsOutsideAllowlist,
  type StaffDtoKind,
} from '../staff-v1-data-class.helper';

/**
 * Feature 17 FR-017: class-level data-class guard for CreateStaffDto and
 * UpdateStaffDto.
 *
 * class-validator has no native class decorator, so this registers one
 * constraint on a synthetic, undocumented property that the constraint always
 * evaluates (it is never optional). The constraint inspects the WHOLE object
 * and fails when any present property lies outside the active profile's
 * staff-account allowlist. The global ValidationPipe turns the failure into a
 * 400 before the handler runs, so no write can start. The constraint key is the
 * registered error code; the message lists property names only, never values.
 *
 * The DTO properties stay declared (other code references them); they are
 * simply inadmissible while the profile excludes their data class.
 */
export const STAFF_V1_DATA_CLASS_PROPERTY = '__staffV1DataClass';

export function StaffV1DataClass(kind: StaffDtoKind): ClassDecorator {
  return (target) => {
    registerDecorator({
      name: ErrorCode.STAFF_DATA_CLASS_NOT_ADMITTED,
      target,
      propertyName: STAFF_V1_DATA_CLASS_PROPERTY,
      options: {
        message: (args: ValidationArguments) =>
          `Fields not collected under the active release profile: ${staffFieldsOutsideAllowlist(
            kind,
            args.object,
          ).join(', ')}`,
      },
      validator: {
        validate(_value: unknown, args: ValidationArguments): boolean {
          return staffFieldsOutsideAllowlist(kind, args.object).length === 0;
        },
      },
    });
  };
}
