import {
  friendlyAuthError,
  safeRedirectPath,
  SERVICE_UNAVAILABLE_MESSAGE,
  NETWORK_MESSAGE,
} from '../auth-errors';

describe('friendlyAuthError', () => {
  it('maps invalid credentials to plain wording', () => {
    expect(friendlyAuthError({ message: 'Invalid login credentials', status: 400 })).toMatch(
      /do not match/
    );
  });
  it('maps 5xx and 402 to the unavailable message, whatever the body says', () => {
    expect(friendlyAuthError({ message: '<html>Bad gateway</html>', status: 502 })).toBe(
      SERVICE_UNAVAILABLE_MESSAGE
    );
    expect(friendlyAuthError({ message: 'Payment required', status: 402 })).toBe(
      SERVICE_UNAVAILABLE_MESSAGE
    );
    expect(SERVICE_UNAVAILABLE_MESSAGE).toBe(
      'KB Stylish is temporarily unavailable, please try again shortly.'
    );
  });
  it('maps network failures', () => {
    expect(friendlyAuthError(new TypeError('Failed to fetch'))).toBe(NETWORK_MESSAGE);
    expect(friendlyAuthError({ name: 'AuthRetryableFetchError', message: 'x', status: 0 })).toBe(
      NETWORK_MESSAGE
    );
  });
  it('never returns an empty string', () => {
    expect(friendlyAuthError(null)).not.toBe('');
    expect(friendlyAuthError({})).not.toBe('');
  });
});

describe('safeRedirectPath', () => {
  it.each([
    ['/checkout', '/checkout'],
    ['/shop?category=hair#top', '/shop?category=hair#top'],
    ['/', '/'],
  ])('allows %s', (input, out) => expect(safeRedirectPath(input)).toBe(out));

  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '\\\\evil.example',
    'javascript:alert(1)',
    'evil.example',
    '/ok\nhttps://evil',
    '',
  ])('rejects %j', (input) => expect(safeRedirectPath(input)).toBe('/'));

  it('rejects null/undefined and honours a custom fallback', () => {
    expect(safeRedirectPath(null)).toBe('/');
    expect(safeRedirectPath(undefined, '/home')).toBe('/home');
  });
});
