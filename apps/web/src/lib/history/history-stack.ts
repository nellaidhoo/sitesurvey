/**
 * Framework-agnostic undo/redo stack.
 *
 * Edits arrive as immutable snapshots. A burst of snapshots (dragging a wall,
 * typing a dimension) is buffered as a single pending entry and committed with
 * `settle`, so the whole gesture undoes at once. Snapshots must be compared by
 * reference via `isEqual`, which lets callers keep full document state without
 * deep-copying it.
 */
export interface HistoryStack<T> {
  /** Last snapshot that was committed to history. */
  readonly committed: T;
  /** Snapshot the current (unsettled) burst started from, if any. */
  readonly pendingBase: T | null;
  /** Latest snapshot of the current (unsettled) burst, if any. */
  readonly pendingLatest: T | null;
  readonly canUndo: boolean;
  readonly canRedo: boolean;

  /**
   * Record an observed document snapshot.
   * @returns true when the snapshot differs from the committed state.
   */
  noteChange(snapshot: T): boolean;

  /**
   * Commit the in-progress burst as a single undo entry.
   * @returns true when an entry was pushed.
   */
  settle(): boolean;

  /**
   * Roll back the current burst or the last committed entry.
   * @returns the snapshot to restore, or null when there is nothing to undo.
   */
  undo(): T | null;

  /**
   * Move forward to the next undone snapshot.
   * @returns the snapshot to restore, or null when there is nothing to redo.
   */
  redo(): T | null;

  /** Forget all history and treat `snapshot` as the starting document. */
  reset(snapshot: T): void;
}

export function createHistoryStack<T>(
  initial: T,
  isEqual: (a: T, b: T) => boolean,
  limit = 50
): HistoryStack<T> {
  const past: T[] = [];
  const future: T[] = [];
  let committed = initial;
  let pendingBase: T | null = null;
  let pendingLatest: T | null = null;

  const pushPast = (entry: T) => {
    past.push(entry);
    if (past.length > limit) past.shift();
  };

  const pushFuture = (entry: T) => {
    future.push(entry);
    if (future.length > limit) future.shift();
  };

  const settle = (): boolean => {
    const base = pendingBase;
    const latest = pendingLatest;
    pendingBase = null;
    pendingLatest = null;
    if (!base || !latest || isEqual(base, latest)) return false;
    pushPast(base);
    // Committing a burst discards any redo branch created before it.
    future.length = 0;
    committed = latest;
    return true;
  };

  return {
    get committed() {
      return committed;
    },
    get pendingBase() {
      return pendingBase;
    },
    get pendingLatest() {
      return pendingLatest;
    },
    get canUndo() {
      return past.length > 0 || pendingBase !== null;
    },
    get canRedo() {
      return future.length > 0;
    },

    noteChange(snapshot) {
      if (isEqual(committed, snapshot)) return false;

      if (!pendingBase) {
        pendingBase = committed;
        // A new edit starts a new branch.
        future.length = 0;
      }
      pendingLatest = snapshot;
      return true;
    },

    settle,

    undo() {
      // Undo during a burst rolls back the entire gesture.
      if (pendingBase && pendingLatest) {
        const base = pendingBase;
        const latest = pendingLatest;
        pendingBase = null;
        pendingLatest = null;
        if (!isEqual(base, latest)) {
          pushFuture(latest);
          committed = base;
          return base;
        }
        return null;
      }

      if (past.length === 0) return null;
      const previous = past.pop()!;
      pushFuture(committed);
      committed = previous;
      return previous;
    },

    redo() {
      if (future.length === 0) return null;
      const next = future.pop()!;
      pushPast(committed);
      committed = next;
      return next;
    },

    reset(snapshot) {
      past.length = 0;
      future.length = 0;
      committed = snapshot;
      pendingBase = null;
      pendingLatest = null;
    },
  };
}
