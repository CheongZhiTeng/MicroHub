import {
  completeSchoolEmail,
  isSchoolEmail,
  schoolEmailInput,
  studentId,
  validPassword,
} from '../src/lib/validation';
describe('school account validation', () => {
  test.each([
    'sa000001@foonyewsa.edu.my',
    'sa999999@foonyewsa.edu.my',
    'sa12345@foonyewsa.edu.my',
    'SCHOOL.Office+Club@FOONYEWSA.EDU.MY',
  ])('accepts %s', (email) => expect(isSchoolEmail(email)).toBe(true));
  test.each([
    'sa123456@foonyewsaXeduXmy',
    'sa123456@evil.edu.my',
    'office@foonyewsa.edu.my.example.com',
    'office@other@foonyewsa.edu.my',
    '@foonyewsa.edu.my',
    'office team@foonyewsa.edu.my',
    ' office@foonyewsa.edu.my',
    'office@foonyewsa.edu.my\n',
  ])('rejects %s', (email) => expect(isSchoolEmail(email)).toBe(false));
  test('preserves leading zeroes in student ID', () =>
    expect(studentId('sa000012@foonyewsa.edu.my')).toBe('000012'));
  test.each([
    'admin@example.com',
    'school.office@foonyewsa.edu.my',
    'sa12345@foonyewsa.edu.my',
  ])('does not invent a student ID for %s', (email) =>
    expect(studentId(email)).toBeNull(),
  );
  test.each(['abcdef12', 'A1234567', 'a1' + 'x'.repeat(126)])(
    'accepts valid password boundaries %s',
    (password) => expect(validPassword(password)).toBe(true),
  );
  test.each([
    '',
    'abc1234',
    'abcdefgh',
    '12345678',
    '中文中文1234',
    'a1' + 'x'.repeat(127),
  ])('rejects invalid password %s', (password) =>
    expect(validPassword(password)).toBe(false),
  );
});

test.each([
  ['staff.name', 'staff.name@foonyewsa.edu.my'],
  [' STAFF+CLUB@FOONYEWSA.EDU.MY ', 'staff+club@foonyewsa.edu.my'],
  ['000101', '000101@foonyewsa.edu.my'],
])(
  'completes a school login without duplicating the suffix',
  (input, expected) => {
    expect(completeSchoolEmail(schoolEmailInput(input))).toBe(expected);
  },
);
test.each(['', 'staff@outside.test', 'staff@@foonyewsa.edu.my'])(
  'keeps invalid school login input invalid',
  (input) =>
    expect(isSchoolEmail(completeSchoolEmail(schoolEmailInput(input)))).toBe(
      false,
    ),
);
