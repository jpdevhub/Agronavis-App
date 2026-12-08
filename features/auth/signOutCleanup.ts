/**
 * Everything that has to be forgotten when a farmer signs out.
 *
 * Agronavis is used on handsets that get passed around — a son's phone, a
 * shared one at a collection centre — so signing out has to mean the next
 * person sees nothing of the last. Sign-out was clearing the landing record,
 * the Sahayak thread and the notification tray, and leaving behind the query
 * cache (persisted for seven days, holding fields, scans, soil tests and
 * prices), the selected field, the offline queue and the model's
 * conversation.
 *
 * A registry rather than a list of imports in the store: the query client is
 * built in the root layout and the native model lives behind a platform
 * module, so importing them from the store would be a cycle in one case and
 * a native dependency in a plain state file in the other. Each piece
 * registers itself where it is already defined, and the store runs them
 * without knowing what they are.
 */

export type CleanupTask = {
  /** For the log line when one fails. */
  name: string;
  run: () => Promise<void> | void;
};

const tasks: CleanupTask[] = [];

/**
 * Registers something to forget on sign-out.
 *
 * Call it at module scope where the thing being forgotten is defined, so a
 * piece of state cannot exist without its cleanup.
 */
export function onSignOut(name: string, run: CleanupTask['run']): void {
  if (tasks.some((t) => t.name === name)) return; // hot reload re-runs modules
  tasks.push({ name, run });
}

/**
 * Runs every cleanup, and does not stop at the first failure.
 *
 * A task that throws must not leave the ones after it holding the previous
 * farmer's data — that is the whole point. The names that failed come back so
 * the caller can say what is still on the phone.
 */
export async function runSignOutCleanup(): Promise<{ failed: string[] }> {
  const failed: string[] = [];
  for (const task of tasks) {
    try {
      await task.run();
    } catch {
      failed.push(task.name);
    }
  }
  return { failed };
}

/** Test seam. */
export function registeredCleanups(): string[] {
  return tasks.map((t) => t.name);
}

/** Test seam. */
export function resetCleanupRegistry(): void {
  tasks.length = 0;
}
