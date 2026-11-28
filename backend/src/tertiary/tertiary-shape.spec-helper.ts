import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { makeWorld, type TertiaryWorld } from './tertiary.spec-helper';

/**
 * The shared tertiary spec world whose Prisma honours `select` like the real
 * client, for the response-shape specs (INV-CONTRACT-023): a service that
 * spreads a selected row must be judged on the columns production returns.
 */
export function shapeWorld(): TertiaryWorld {
  const world = makeWorld();
  return { ...world, prisma: selectHonouringPrisma(world.prisma) };
}
