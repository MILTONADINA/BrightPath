import { METHOD_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import {
  CLINICAL_EFFECT_CARDINALITY_KEY,
  ZERO_OR_ONE,
} from './clinical-effect.contract';
import { ClinicalBillingController } from '../clinical-billing/clinical-billing.controller';
import { ClinicalEmergencyController } from '../clinical-emergency/clinical-emergency.controller';
import { ClinicalEncountersController } from '../clinical-encounters/clinical-encounters.controller';
import { ClinicalMedicationAdministrationController } from '../clinical-medication/clinical-medication-administrations.controller';
import { ClinicalMedicationOrderController } from '../clinical-medication/clinical-medication-orders.controller';
import { ClinicalReferralController } from '../clinical-referrals/clinical-referral.controller';
import { ClinicalScreeningController } from '../clinical-screening/clinical-screening.controller';
import { ClinicVisitsController } from '../clinic-visits/clinic-visits.controller';
import { ClinicalController } from '../clinic-visits/clinical.controller';

const MUTATING = [
  RequestMethod.POST,
  RequestMethod.PUT,
  RequestMethod.PATCH,
  RequestMethod.DELETE,
];

const CONTROLLERS: Array<new (...args: never[]) => object> = [
  ClinicalBillingController,
  ClinicalEmergencyController,
  ClinicalEncountersController,
  ClinicalMedicationAdministrationController,
  ClinicalMedicationOrderController,
  ClinicalReferralController,
  ClinicalScreeningController,
  ClinicVisitsController,
  ClinicalController,
];

function mutatingHandlers(controller: { prototype: object }): Array<{
  name: string;
  handler: object;
}> {
  return Object.getOwnPropertyNames(controller.prototype)
    .filter((name) => name !== 'constructor')
    .map((name) => ({
      name,
      handler: (controller.prototype as Record<string, object>)[name],
    }))
    .filter(({ handler }) =>
      MUTATING.includes(Reflect.getMetadata(METHOD_METADATA, handler)),
    );
}

describe('FR-011 every mutating clinical route declares its effect cardinality', () => {
  it('FR-011 each clinical controller exposes at least one mutating route, so the scan is not vacuous', () => {
    expect(Array.from(CONTROLLERS).length).toBeGreaterThan(0);
    for (const controller of CONTROLLERS) {
      expect(
        mutatingHandlers(controller as { prototype: object }).length,
      ).toBeGreaterThan(0);
    }
  });

  it('FR-011 every mutating clinical handler is declared ZERO_OR_ONE, none is left undeclared', () => {
    const undeclared: string[] = [];
    for (const controller of CONTROLLERS) {
      for (const { name, handler } of mutatingHandlers(
        controller as { prototype: object },
      )) {
        const declared = Reflect.getMetadata(
          CLINICAL_EFFECT_CARDINALITY_KEY,
          handler,
        );
        if (declared !== ZERO_OR_ONE) {
          undeclared.push(`${controller.name}.${name}`);
        }
      }
    }
    expect(undeclared).toEqual([]);
  });
});
