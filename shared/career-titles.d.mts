export type CareerTitleRecord = { id: string; name: string; aliases?: string[] };
export const CAREER_NORMALIZATION_VERSION: number;
export function normalizeCareerTitle(value: unknown): string;
export function findCatalogueCareer<T extends CareerTitleRecord>(title: unknown, careers?: T[]): T | null;
export function filterCareerSuggestions<T extends CareerTitleRecord>(title: unknown, careers?: T[]): T[];
