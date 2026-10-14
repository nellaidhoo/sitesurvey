/**
 * Branded string identifiers prevent accidental mixing of IDs across entity types.
 */

declare const __brand: unique symbol;
export type Brand<T, B> = T & { readonly [__brand]: B };

export type ProjectId = Brand<string, 'ProjectId'>;
export type SiteId = Brand<string, 'SiteId'>;
export type BuildingId = Brand<string, 'BuildingId'>;
export type FloorId = Brand<string, 'FloorId'>;
export type RoomId = Brand<string, 'RoomId'>;
export type WallId = Brand<string, 'WallId'>;
export type OpeningId = Brand<string, 'OpeningId'>;
export type ColumnId = Brand<string, 'ColumnId'>;
export type ObstacleId = Brand<string, 'ObstacleId'>;
export type AnnotationId = Brand<string, 'AnnotationId'>;
export type LayerId = Brand<string, 'LayerId'>;
export type EntityId = Brand<string, 'EntityId'>;
export type SourceDrawingId = Brand<string, 'SourceDrawingId'>;
export type MaterialId = Brand<string, 'MaterialId'>;
export type ComponentId = Brand<string, 'ComponentId'>;

/** Helper to generate a unique branded ID */
export function createId<T extends Brand<string, any>>(prefix: string = 'id'): T {
  const randomPart = Math.random().toString(36).substring(2, 10);
  const timestamp = Date.now().toString(36);
  return `${prefix}_${timestamp}_${randomPart}` as T;
}

/** Explicit cast when deserializing valid strings */
export function asId<T extends Brand<string, any>>(id: string): T {
  return id as T;
}
