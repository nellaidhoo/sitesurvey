import { type Metre, toMetres } from './units.js';

export interface WallMaterial {
  readonly id: string;
  readonly name: string;
  readonly attenuation24GhzDb: number; // RF absorption at 2.4 GHz in dB
  readonly attenuation5GhzDb: number;  // RF absorption at 5 GHz in dB
  readonly blocksLight: boolean;       // CCTV vision occlusion (true = opaque, false = transparent e.g. glass)
  readonly color: string;              // Rendering hex color
  readonly defaultThicknessMetres: Metre; // Typical wall thickness in metres
  readonly description: string;
}

export const WALL_MATERIALS: Record<string, WallMaterial> = {
  drywall: {
    id: 'drywall',
    name: 'Drywall / Plasterboard',
    attenuation24GhzDb: 3.0,
    attenuation5GhzDb: 4.0,
    blocksLight: true,
    color: '#94A3B8', // Slate 400
    defaultThicknessMetres: toMetres(0.10, 'm'),
    description: 'Interior hollow stud or drywall partition (light absorption).',
  },
  concrete: {
    id: 'concrete',
    name: 'Solid Concrete',
    attenuation24GhzDb: 12.0,
    attenuation5GhzDb: 18.0,
    blocksLight: true,
    color: '#64748B', // Slate 500
    defaultThicknessMetres: toMetres(0.20, 'm'),
    description: 'Poured structural concrete or bearing wall (heavy RF absorption).',
  },
  brick: {
    id: 'brick',
    name: 'Brick / Masonry',
    attenuation24GhzDb: 10.0,
    attenuation5GhzDb: 14.0,
    blocksLight: true,
    color: '#B45309', // Amber 700
    defaultThicknessMetres: toMetres(0.15, 'm'),
    description: 'Red brick or exterior masonry wall (medium-heavy RF absorption).',
  },
  glass: {
    id: 'glass',
    name: 'Glass Window (Clear)',
    attenuation24GhzDb: 2.0,
    attenuation5GhzDb: 3.0,
    blocksLight: false, // Transparent to CCTV cameras!
    color: '#38BDF8', // Sky 400
    defaultThicknessMetres: toMetres(0.02, 'm'),
    description: 'Single or double glazed clear window (transparent to CCTV cameras).',
  },
  metal: {
    id: 'metal',
    name: 'Metal / Steel Door',
    attenuation24GhzDb: 26.0,
    attenuation5GhzDb: 32.0,
    blocksLight: true,
    color: '#CBD5E1', // Slate 300
    defaultThicknessMetres: toMetres(0.05, 'm'),
    description: 'Steel doors, elevator cores, or sheet metal siding (complete RF/optical block).',
  },
  wood: {
    id: 'wood',
    name: 'Wood / Timber',
    attenuation24GhzDb: 4.0,
    attenuation5GhzDb: 6.0,
    blocksLight: true,
    color: '#D97706', // Amber 600
    defaultThicknessMetres: toMetres(0.08, 'm'),
    description: 'Solid wood door or timber stud partition.',
  },
  cinder_block: {
    id: 'cinder_block',
    name: 'Cinder Block (CMU)',
    attenuation24GhzDb: 8.0,
    attenuation5GhzDb: 12.0,
    blocksLight: true,
    color: '#475569', // Slate 600
    defaultThicknessMetres: toMetres(0.20, 'm'),
    description: 'Concrete masonry unit / hollow cinder block wall.',
  },
};

export const DEFAULT_WALL_MATERIAL = WALL_MATERIALS.drywall!;

export function getWallMaterial(id?: string): WallMaterial {
  if (!id) return DEFAULT_WALL_MATERIAL;
  return WALL_MATERIALS[id.toLowerCase()] || DEFAULT_WALL_MATERIAL;
}

export function listWallMaterials(): WallMaterial[] {
  return Object.values(WALL_MATERIALS);
}
