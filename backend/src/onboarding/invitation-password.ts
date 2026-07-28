import { randomInt } from 'crypto';

const LOWERCASE = 'abcdefghijkmnpqrstuvwxyz';
const UPPERCASE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const SPECIALS = '!@#$%^&*';
const ALL_CHARACTERS = LOWERCASE + UPPERCASE + DIGITS + SPECIALS;

function pick(characters: string): string {
  return characters[randomInt(characters.length)];
}

/**
 * Generate a temporary password that always satisfies the backend password
 * policy. Each draw and the shuffle use Node's CSPRNG so an invitation created
 * without a client-supplied password never falls back to a predictable secret.
 */
export function generateInvitationPassword(length = 18): string {
  const characters = [
    pick(LOWERCASE),
    pick(UPPERCASE),
    pick(DIGITS),
    pick(SPECIALS),
  ];

  while (characters.length < length) characters.push(pick(ALL_CHARACTERS));

  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index + 1);
    [characters[index], characters[swapIndex]] = [
      characters[swapIndex],
      characters[index],
    ];
  }

  return characters.join('');
}
