import { DECORATORS } from '@nestjs/swagger';
import {
  SecuritySettingsEnforcementDto,
  SecuritySettingsResponseDto,
  SecurityKeysSupplyChainPostureDto,
} from './security-settings-response.dto';

function propertyType(dto: { prototype: object }, field: string) {
  const meta = Reflect.getMetadata(
    DECORATORS.API_MODEL_PROPERTIES,
    dto.prototype,
    field,
  ) as { type?: () => unknown };
  return meta.type?.();
}

describe('security settings response dto', () => {
  it('resolves the nested swagger types', () => {
    expect(propertyType(SecuritySettingsEnforcementDto, 'supply_chain')).toBe(
      SecurityKeysSupplyChainPostureDto,
    );
    expect(propertyType(SecuritySettingsResponseDto, 'enforcement')).toBe(
      SecuritySettingsEnforcementDto,
    );
  });
});
