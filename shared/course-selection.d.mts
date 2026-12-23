type Programme = {
  id: string;
  requirements: { courseId: string; category: string }[];
};
type Catalogue = {
  programmes?: Programme[];
  courses?: { id: string; synthetic?: boolean; programmeIds?: string[] }[];
};

export function isCompulsory(category?: string): boolean;
export function electiveOrigins(catalog: Catalogue, id: string): Programme[];
export function selectableElective(catalog: Catalogue, id: string, programme: string): boolean;
export function allowedHistory(catalog: Catalogue, id: string, programme: string): boolean;
