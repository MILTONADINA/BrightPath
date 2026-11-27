import { attachmentDisposition } from './context-encoders.helper';

describe('attachment disposition encoding', () => {
  it('percent-encodes reserved characters in the utf-8 filename', () => {
    const header = attachmentDisposition("ada's (file)");
    expect(header).toContain("filename*=UTF-8''ada%27s%20%28file%29");
  });
});
