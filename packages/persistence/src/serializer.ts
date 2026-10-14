import { type Project } from '@siteplan/domain';
import { CURRENT_SCHEMA_VERSION, type SerializedProjectFile } from './schema.js';
import { migrateProjectData } from './migrations.js';

export function serializeProject(project: Project): string {
  const file: SerializedProjectFile = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    app: 'SitePlan',
    appVersion: '0.1.0',
    exportedAt: new Date().toISOString(),
    project,
  };

  return JSON.stringify(file, null, 2);
}

export function deserializeProject(jsonString: string): Project {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch (err: any) {
    throw new Error(`Failed to parse project JSON: ${err.message}`);
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Invalid project file: expected a JSON object');
  }

  const raw = parsed as Record<string, any>;

  // Check if it's wrapped in SerializedProjectFile or is a raw Project
  const projectObj = raw.project ?? raw;

  if (!projectObj.id || !projectObj.metadata) {
    throw new Error('Invalid project file: missing required project id or metadata');
  }

  return migrateProjectData(raw);
}
