import { readRecoveryLink } from '../src/lib/recovery-link';

const token = 'recovery_example_token';
const base = 'https://example.test/MicroHub/recover/';

test.each(['?', '#'])(
  'reads a recovery token from %s and clears the visible URL',
  (part) => {
    expect(
      readRecoveryLink(base + part + 'type=recovery&token_hash=' + token),
    ).toEqual({
      token,
      location: '/MicroHub/recover/',
    });
  },
);

test.each([
  '#error_code=otp_expired&error_description=Expired',
  '#access_token=untrusted&refresh_token=untrusted&type=recovery',
  '?type=signup&token_hash=' + token,
  '?type=recovery&token_hash=' + token + '&token_hash=' + token,
])('rejects and clears %s', (params) => {
  expect(readRecoveryLink(base + params)).toEqual({
    token: null,
    location: '/MicroHub/recover/',
  });
});
