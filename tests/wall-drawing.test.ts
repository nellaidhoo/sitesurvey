import { describe, expect, it } from 'vitest';
import {
  constrainToRightAngle,
  endpointAtDistance,
  wallDirection,
} from '../apps/web/src/lib/cad/wall-drawing';

describe('wall drawing helpers', () => {
  it('constrains a mostly horizontal segment to the horizontal axis', () => {
    const end = constrainToRightAngle({ x: 2, y: 3 }, { x: 7, y: 4 });
    expect(end).toEqual({ x: 7, y: 3 });
  });

  it('constrains a mostly vertical segment to the vertical axis', () => {
    const end = constrainToRightAngle({ x: 2, y: 3 }, { x: 3, y: 10 });
    expect(end).toEqual({ x: 2, y: 10 });
  });

  it('breaks an exact 45 degree tie towards the horizontal axis', () => {
    const end = constrainToRightAngle({ x: 0, y: 0 }, { x: 5, y: 5 });
    expect(end).toEqual({ x: 5, y: 0 });
  });

  it('falls back to +X when the two points are the same', () => {
    expect(wallDirection({ x: 1, y: 1 }, { x: 1, y: 1 })).toEqual({ x: 1, y: 0 });
  });

  it('places a typed length along the current direction', () => {
    const end = endpointAtDistance({ x: 0, y: 0 }, { x: 0, y: 9 }, 4);
    expect(end.x).toBeCloseTo(0, 10);
    expect(end.y).toBeCloseTo(4, 10);
  });

  it('places a typed length on a diagonal direction', () => {
    const end = endpointAtDistance({ x: 1, y: 1 }, { x: 4, y: 5 }, 10);
    expect(end.x).toBeCloseTo(7, 10);
    expect(end.y).toBeCloseTo(9, 10);
  });

  it('combines right-angle constraint with a typed length', () => {
    const start = { x: 0, y: 0 };
    const constrained = constrainToRightAngle(start, { x: 6, y: 2 });
    const end = endpointAtDistance(start, constrained, 3);
    expect(end).toEqual({ x: 3, y: 0 });
  });
});
