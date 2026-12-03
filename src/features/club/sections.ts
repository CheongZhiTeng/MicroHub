import { clubSections } from '../../navigation/routes';
export { clubSections };
export type ClubSection = (typeof clubSections)[number];

export function clubSection(value: unknown): ClubSection {
  return clubSections.find((section) => section === value) ?? 'overview';
}
