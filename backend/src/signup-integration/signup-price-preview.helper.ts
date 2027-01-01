import type { ApprovedPriceReader } from '../platform-pricing/approved-price.reader';
import type { PricingRegion } from '../platform-pricing/platform-pricing.types';
import type { SignupBffPriceDto } from './signup-person-bff.dto';

/** The approved price a confirmed person sees before their school exists
 * (P8-61). The same versions sign-up binds; minor units stay text. A failed
 * read is stated as such and never reads as "no price".
 */
export async function signupPricePreview(
  reader: Pick<ApprovedPriceReader, 'find'>,
): Promise<SignupBffPriceDto> {
  try {
    const found = await reader.find();
    if (found.status !== 'available') return { status: 'unpublished' };
    const { price_list, region_map, trial_terms } = found;
    const regions: NonNullable<SignupBffPriceDto['regions']> = {};
    for (const region of Object.keys(price_list.prices) as PricingRegion[]) {
      const { currency, period, unit_minor, minimum_minor } =
        price_list.prices[region];
      regions[region] = { currency, period, unit_minor, minimum_minor };
    }
    return {
      status: 'published',
      trial_days: trial_terms.terms.length_days,
      price_list_version_id: price_list.id,
      region_map_version_id: region_map.id,
      countries: region_map.countries,
      regions,
    };
  } catch {
    return { status: 'unreadable' };
  }
}
