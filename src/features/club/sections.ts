export const clubSections = [
  'overview',
  'members',
  'invites',
  'positions',
  'club',
  'audit',
] as const;
export type ClubSection = (typeof clubSections)[number];

export function clubSection(value: unknown): ClubSection {
  return clubSections.find((section) => section === value) ?? 'overview';
}
