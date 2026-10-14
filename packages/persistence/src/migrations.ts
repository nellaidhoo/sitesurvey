import { CURRENT_SCHEMA_VERSION, type SerializedProjectFile } from './schema.js';
import { type Project } from '@siteplan/domain';

export type MigrationStep = (data: any) => any;

const MIGRATIONS: Record<number, MigrationStep> = {
  // Future schema migrations will be added here (e.g. 1 -> 2, 2 -> 3)
};

/**
 * Runs all needed migrations to bring project data up to CURRENT_SCHEMA_VERSION.
 */
export function migrateProjectData(raw: any): Project {
  let version = typeof raw?.schemaVersion === 'number' ? raw.schemaVersion : 1;
  let current = raw.project ? raw.project : raw;

  while (version < CURRENT_SCHEMA_VERSION) {
    const migration = MIGRATIONS[version];
    if (!migration) {
      throw new Error(`Missing migration step from schema version ${version} to ${version + 1}`);
    }
    current = migration(current);
    version++;
  }

  return current as Project;
}
