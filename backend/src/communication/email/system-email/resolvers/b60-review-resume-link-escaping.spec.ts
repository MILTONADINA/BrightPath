import {
  signupResumeLinkContent,
  signupResumeLinkUrl,
} from './signup-resume-link.template';

// INV-SEC-117 explicitly covers server-built/configured URL strings, not
// only currently user-controlled text. This is a latent renderer defect;
// it does not assert that today's URL builder admits hostile caller input.
describe('B60-R5 signup-resume email escapes every interpolated string', () => {
  it('B60-R5: the resume URL must not break out of the href attribute', () => {
    const hostileUrl =
      'https://portal.example/resume-signup?t=fixture"><img src=x onerror=synthetic()>';
    const { html } = signupResumeLinkContent('Synthetic User', hostileUrl);
    expect(html).not.toContain('"><img src=x');
    expect(html).toContain('&quot;&gt;&lt;img src=x');
  });

  it('B60-R5 control: the existing name interpolation is escaped', () => {
    const { html } = signupResumeLinkContent(
      '<b>Synthetic User</b>',
      'https://portal.example/resume-signup',
    );
    expect(html).toContain('&lt;b&gt;Synthetic User&lt;/b&gt;');
    expect(html).not.toContain('<b>Synthetic User</b>');
  });

  it('B60-R5 control: the URL builder encodes current token/email parameters', () => {
    const url = signupResumeLinkUrl(
      'https://portal.example/resume-signup',
      '"><img src=x>',
      'synthetic@example.test',
    );
    expect(url).not.toContain('"><img');
    expect(url).toContain('%22%3E%3Cimg');
  });
});
