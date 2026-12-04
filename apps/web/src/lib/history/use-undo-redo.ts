'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createHistoryStack, type HistoryStack } from './history-stack';

export interface UndoRedoOptions {
  /** Maximum number of undo entries to retain. */
  limit?: number;
  /** Quiet period before a burst of changes becomes one undo step. */
  settleMs?: number;
}

export interface UndoRedoControls {
  undo: () => void;
  redo: () => void;
  /** Forget the current document and start a fresh history (new/open project). */
  reset: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

/**
 * Snapshot-based undo/redo for a document made of several state slices.
 *
 * Continuous edits (dragging a wall, typing a height) keep resetting the settle
 * timer, so the whole gesture becomes a single history entry once it stops.
 * `isEqual` must compare the snapshot's fields by reference.
 */
export function useUndoRedo<T>(
  snapshot: T,
  restore: (snapshot: T) => void,
  isEqual: (a: T, b: T) => boolean,
  { limit = 50, settleMs = 400 }: UndoRedoOptions = {}
): UndoRedoControls {
  // Keep the latest comparator available to the long-lived stack so callers are
  // not required to memoize `isEqual`.
  const isEqualRef = useRef(isEqual);
  isEqualRef.current = isEqual;

  const stackRef = useRef<HistoryStack<T> | null>(null);
  if (stackRef.current === null) {
    stackRef.current = createHistoryStack(
      snapshot,
      (a, b) => isEqualRef.current(a, b),
      limit
    );
  }
  const stack = stackRef.current;

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restoring = useRef<T | null>(null);
  const resetPending = useRef(false);
  const [, forceRender] = useState(0);

  const rerender = useCallback(() => {
    forceRender((version) => version + 1);
  }, []);

  const clearTimer = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const restoreWithGuard = useCallback(
    (next: T) => {
      restoring.current = next;
      restore(next);
    },
    [restore]
  );

  /** Commit the current burst of changes as one undo entry. */
  const settle = useCallback(() => {
    clearTimer();
    if (stack.settle()) rerender();
  }, [clearTimer, stack, rerender]);

  // Watch document changes and record them once they settle.
  useEffect(() => {
    if (resetPending.current) {
      resetPending.current = false;
      clearTimer();
      stack.reset(snapshot);
      restoring.current = null;
      rerender();
      return;
    }

    // Skip the render caused by our own undo/redo restore.
    if (restoring.current) {
      if (isEqual(restoring.current, snapshot)) {
        restoring.current = null;
        return;
      }
      restoring.current = null;
    }

    if (!stack.noteChange(snapshot)) return;

    rerender();
    clearTimer();
    timer.current = setTimeout(settle, settleMs);
  }, [snapshot, isEqual, settle, clearTimer, settleMs, rerender, stack]);

  useEffect(() => clearTimer, [clearTimer]);

  const undo = useCallback(() => {
    clearTimer();
    const next = stack.undo();
    if (next === null) {
      // Nothing to restore, but a burst may still have been discarded.
      rerender();
      return;
    }
    restoreWithGuard(next);
    rerender();
  }, [clearTimer, stack, restoreWithGuard, rerender]);

  const redo = useCallback(() => {
    // Repeating redo while an edit is still unsettled just commits it.
    if (stack.pendingLatest) {
      settle();
      return;
    }

    const next = stack.redo();
    if (next === null) return;
    restoreWithGuard(next);
    rerender();
  }, [settle, stack, restoreWithGuard, rerender]);

  const reset = useCallback(() => {
    resetPending.current = true;
    clearTimer();
  }, [clearTimer]);

  return {
    undo,
    redo,
    reset,
    canUndo: stack.canUndo,
    canRedo: stack.canRedo,
  };
}
