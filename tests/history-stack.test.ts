import { describe, expect, it } from 'vitest';
import { createHistoryStack } from '../apps/web/src/lib/history/history-stack';

interface Snapshot {
  label: string;
  walls: readonly string[];
}

const byReference = (a: Snapshot, b: Snapshot) => a === b;

const snap = (label: string, walls: string[] = []): Snapshot => ({ label, walls });

describe('history stack', () => {
  it('ignores snapshots that match the committed document', () => {
    const initial = snap('initial');
    const history = createHistoryStack(initial, byReference);

    expect(history.noteChange(initial)).toBe(false);
    expect(history.settle()).toBe(false);
    expect(history.canUndo).toBe(false);
    expect(history.canRedo).toBe(false);
  });

  it('undoes and redoes a settled edit', () => {
    const initial = snap('initial');
    const edited = snap('edited', ['a']);
    const history = createHistoryStack(initial, byReference);

    expect(history.noteChange(edited)).toBe(true);
    expect(history.pendingBase).toBe(initial);
    expect(history.pendingLatest).toBe(edited);
    expect(history.settle()).toBe(true);

    expect(history.undo()).toBe(initial);
    expect(history.committed).toBe(initial);
    expect(history.canUndo).toBe(false);
    expect(history.canRedo).toBe(true);

    expect(history.redo()).toBe(edited);
    expect(history.committed).toBe(edited);
    expect(history.canRedo).toBe(false);
  });

  it('coalesces a burst of changes into a single undo step', () => {
    const initial = snap('initial');
    const first = snap('first', ['a']);
    const second = snap('second', ['a', 'b']);
    const history = createHistoryStack(initial, byReference);

    history.noteChange(first);
    history.noteChange(second);
    expect(history.pendingBase).toBe(initial);
    expect(history.pendingLatest).toBe(second);

    expect(history.settle()).toBe(true);
    expect(history.undo()).toBe(initial);
    expect(history.redo()).toBe(second);
  });

  it('rolls back an unsettled burst without leaving an extra entry', () => {
    const initial = snap('initial');
    const first = snap('first', ['a']);
    const second = snap('second', ['a', 'b']);
    const history = createHistoryStack(initial, byReference);

    history.noteChange(first);
    history.noteChange(second);

    expect(history.undo()).toBe(initial);
    expect(history.committed).toBe(initial);
    expect(history.canUndo).toBe(false);

    expect(history.redo()).toBe(second);
    expect(history.committed).toBe(second);
  });

  it('discards the redo branch when a new edit starts', () => {
    const initial = snap('initial');
    const first = snap('first', ['a']);
    const alternate = snap('alternate', ['b']);
    const history = createHistoryStack(initial, byReference);

    history.noteChange(first);
    history.settle();
    expect(history.undo()).toBe(initial);
    expect(history.canRedo).toBe(true);

    history.noteChange(alternate);
    expect(history.canRedo).toBe(false);

    history.settle();
    expect(history.undo()).toBe(initial);
    expect(history.redo()).toBe(alternate);
  });

  it('caps retained entries at the configured limit', () => {
    const first = snap('first');
    const second = snap('second');
    const third = snap('third');
    const fourth = snap('fourth');
    const history = createHistoryStack(first, byReference, 2);

    history.noteChange(second);
    history.settle();
    history.noteChange(third);
    history.settle();
    history.noteChange(fourth);
    history.settle();

    expect(history.undo()).toBe(third);
    expect(history.undo()).toBe(second);
    expect(history.undo()).toBeNull();
  });

  it('starts a fresh history on reset', () => {
    const initial = snap('initial');
    const edited = snap('edited', ['a']);
    const reopened = snap('reopened', ['b', 'c']);
    const history = createHistoryStack(initial, byReference);

    history.noteChange(edited);
    history.settle();
    expect(history.canUndo).toBe(true);

    history.reset(reopened);

    expect(history.committed).toBe(reopened);
    expect(history.pendingBase).toBeNull();
    expect(history.pendingLatest).toBeNull();
    expect(history.canUndo).toBe(false);
    expect(history.canRedo).toBe(false);
    expect(history.undo()).toBeNull();
    expect(history.noteChange(reopened)).toBe(false);
  });
});
