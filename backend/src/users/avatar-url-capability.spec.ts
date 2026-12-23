import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { UpdateUserDto } from './dto/create-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

/*
 * A signed or token-bearing URL is a bearer credential: it is never accepted as
 * a stored avatar (feature 15 FR-007, feature 54 FR-003). Both writers of
 * profiles.avatar_url go through the real global pipe.
 */

const STORAGE = 'https://project.supabase.co/storage/v1';

const bearing: Array<[string, string]> = [
  ['a signed read URL', `${STORAGE}/object/sign/avatars/t/a.png?token=x.y.z`],
  [
    'a signed upload URL',
    `${STORAGE}/object/upload/sign/avatars/t/a.png?token=x`,
  ],
  ['a signed path with no query', `${STORAGE}/object/sign/avatars/t/a.png`],
  [
    'a presigned object-store URL',
    'https://bucket.example.com/a.png?X-Amz-Signature=abc&X-Amz-Expires=300',
  ],
  ['a fragment token', 'https://example.com/a.png#access_token=abc'],
  ['a URL with credentials', 'https://user:secret@example.com/a.png'],
  ['a schemeless URL with a token', 'example.com/a.png?token=abc'],
];

const plain: Array<[string, string]> = [
  ['a plain image URL', 'https://example.com/avatar.png'],
  ['a public storage object', `${STORAGE}/object/public/avatars/t/a.png`],
  ['an at sign in the path', 'https://example.com/photos/@jane/a.png'],
];

const writers = [
  ['PATCH /users/me/profile', UpdateProfileDto],
  ['PATCH /users/:id', UpdateUserDto],
] as const;

describe.each(writers)('%s avatar_url', (_route, metatype) => {
  const submit = (avatar_url: string) =>
    new BrightPathValidationPipe().transform(
      { avatar_url },
      { type: 'body', metatype },
    );

  it.each(bearing)('refuses %s', async (_name, url) => {
    await expect(submit(url)).rejects.toMatchObject({
      code: expect.stringMatching(/^VALIDATION/),
    });
  });

  it.each(plain)('accepts %s', async (_name, url) => {
    await expect(submit(url)).resolves.toMatchObject({ avatar_url: url });
  });
});
