import { type Project } from '@siteplan/domain';

export const CURRENT_SCHEMA_VERSION = 1;

export interface SerializedProjectFile {
  readonly schemaVersion: number;
  readonly app: 'SitePlan';
  readonly appVersion: string;
  readonly exportedAt: string;
  readonly project: Project;
}

export function isValidProjectStructure(data: unknown): data is Record<string, any> {
  return typeof data === 'object' && data !== null && 'schemaVersion' in data;
}
