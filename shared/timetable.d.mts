type Slot = { day: string; start: string; end: string };
export function normalizeCourseName(text: string): string;
export function slotsOverlap(a: Slot, b: Slot): boolean;
