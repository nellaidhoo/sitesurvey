import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import {
  type Project,
  createId,
  toMetres,
  asId,
  type ComponentInstance,
} from '@siteplan/domain';
import { DxfAdapter } from '@siteplan/cad-import';
import { serializeProject, deserializeProject } from '@siteplan/persistence';
import { distance } from '@siteplan/geometry';

describe('Project Persistence and Integrity', () => {
  const fixturesDir = path.resolve(__dirname, '../fixtures/drawings');
  const adapter = new DxfAdapter();

  it('preserves drawing dimensions and entities across serialize and deserialize', async () => {
    const filePath = path.join(fixturesDir, 'simple-10m-line.dxf');
    const originalDxf = fs.readFileSync(filePath, 'utf-8');

    const imported = await adapter.import(originalDxf, { filename: 'simple-10m-line.dxf' });

    const components: ComponentInstance[] = [
      {
        id: asId(createId('cmp')),
        definitionId: 'ubnt-u6-pro',
        floorId: asId('flr_main'),
        position: { x: 5.0, y: 3.5 },
        elevation: toMetres(2.7, 'm'),
        rotation: 0,
        label: 'AP-01',
        status: 'planned',
      },
      {
        id: asId(createId('cmp')),
        definitionId: 'axis-p3268-lv',
        floorId: asId('flr_main'),
        position: { x: 1.0, y: 8.0 },
        elevation: toMetres(3.5, 'm'),
        rotation: Math.PI / 4,
        label: 'CAM-01',
        status: 'planned',
      },
    ];

    const project: Project = {
      schemaVersion: 1,
      id: asId(createId('prj')),
      metadata: {
        name: 'Scale Preservation Test Project',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        defaultUnit: 'm',
      },
      sites: [
        {
          id: asId(createId('ste')),
          name: 'Main Site',
          buildings: [
            {
              id: asId(createId('bld')),
              name: 'Building A',
              floors: [
                {
                  id: asId(createId('flr')),
                  name: 'Ground Floor',
                  elevation: toMetres(0, 'm'),
                  height: toMetres(3.5, 'm'),
                  sourceDrawings: [
                    {
                      id: asId(createId('dwg')),
                      filename: 'simple-10m-line.dxf',
                      fileHash: imported.sourceRef,
                      originalUnits: imported.units,
                      scaleFactorToMetres: imported.scaleFactorToMetres,
                      extents: imported.extents,
                      layers: imported.layers,
                      entities: imported.entities,
                      warnings: imported.warnings,
                      importedAt: new Date().toISOString(),
                    },
                  ],
                  walls: [
                    {
                      id: asId(createId('wal')),
                      segment: {
                        p1: { x: 0, y: 0 },
                        p2: { x: 10, y: 0 },
                      },
                      thickness: toMetres(0.2, 'm'),
                      height: toMetres(3.0, 'm'),
                      provenance: 'cad_import',
                    },
                  ],
                  openings: [],
                  rooms: [],
                  components,
                },
              ],
            },
          ],
        },
      ],
    };

    // Serialize to JSON
    const jsonStr = serializeProject(project);

    // Reopen (deserialize)
    const reopened = deserializeProject(jsonStr);

    expect(reopened.id).toBe(project.id);
    expect(reopened.schemaVersion).toBe(1);

    const reopenedFloor = reopened.sites[0]?.buildings[0]?.floors[0]!;
    expect(reopenedFloor.walls.length).toBe(1);

    // Check components preserved
    expect(reopenedFloor.components).toBeDefined();
    expect(reopenedFloor.components?.length).toBe(2);

    const ap = reopenedFloor.components![0]!;
    expect(ap.definitionId).toBe('ubnt-u6-pro');
    expect(ap.label).toBe('AP-01');
    expect(ap.position.x).toBeCloseTo(5.0, 6);
    expect(ap.position.y).toBeCloseTo(3.5, 6);

    const cam = reopenedFloor.components![1]!;
    expect(cam.definitionId).toBe('axis-p3268-lv');
    expect(cam.label).toBe('CAM-01');
    expect(cam.rotation).toBeCloseTo(Math.PI / 4, 6);

    // Check wall dimension preserved
    const wallSeg = reopenedFloor.walls[0]!.segment;
    const wallLen = distance(wallSeg.p1, wallSeg.p2);
    expect(wallLen).toBeCloseTo(10.0, 6);

    // Check source drawing entity dimension preserved
    const drawing = reopenedFloor.sourceDrawings[0]!;
    const lineEntity = drawing.entities[0]!;
    if (lineEntity.geometry.type === 'LINE') {
      const lineLen = distance(lineEntity.geometry.p1, lineEntity.geometry.p2);
      expect(lineLen).toBeCloseTo(10.0, 6);
    }

    // Verify source hash matches original
    expect(drawing.fileHash).toBe(imported.sourceRef);

    // Verify source DXF file on disk remains completely unchanged
    const currentDiskDxf = fs.readFileSync(filePath, 'utf-8');
    expect(currentDiskDxf).toBe(originalDxf);
  });

  it('round-trips print sheet surveyor details', () => {
    const project: Project = {
      schemaVersion: 1,
      id: asId(createId('prj')),
      metadata: {
        name: 'Survey Sheet Details Project',
        createdAt: '2026-12-03T00:00:00.000Z',
        updatedAt: '2026-12-03T00:00:00.000Z',
        defaultUnit: 'm',
        sheet: {
          title: 'Ground floor wireless survey',
          notes: 'Verified against site measurements',
          surveyor: {
            name: 'Jane Doe',
            company: 'Acme Surveying',
            registration: 'SURV-1234',
            contact: 'jane@example.com',
          },
        },
      },
      sites: [],
    };

    const reopened = deserializeProject(serializeProject(project));

    expect(reopened.metadata.sheet?.title).toBe('Ground floor wireless survey');
    expect(reopened.metadata.sheet?.notes).toBe('Verified against site measurements');
    expect(reopened.metadata.sheet?.surveyor).toEqual({
      name: 'Jane Doe',
      company: 'Acme Surveying',
      registration: 'SURV-1234',
      contact: 'jane@example.com',
    });
  });
});
