import {
  onSignOut, registeredCleanups, resetCleanupRegistry, runSignOutCleanup,
} from '../signOutCleanup';

describe('what sign-out forgets', () => {
  beforeEach(resetCleanupRegistry);

  it('runs every registered cleanup', async () => {
    const order: string[] = [];
    onSignOut('cache', () => { order.push('cache'); });
    onSignOut('field', () => { order.push('field'); });
    await runSignOutCleanup();
    expect(order).toEqual(['cache', 'field']);
  });

  it('awaits the ones that are asynchronous', async () => {
    let done = false;
    onSignOut('persisted cache', async () => {
      await Promise.resolve();
      done = true;
    });
    await runSignOutCleanup();
    expect(done).toBe(true);
  });

  it('does not let one failure strand the farmer data behind it', async () => {
    // The whole point is that nothing of theirs is left on a shared handset.
    // Stopping at the first throw would leave the rest in place.
    const reached: string[] = [];
    onSignOut('throws', () => { throw new Error('storage is full'); });
    onSignOut('after', () => { reached.push('after'); });

    const { failed } = await runSignOutCleanup();
    expect(reached).toEqual(['after']);
    expect(failed).toEqual(['throws']);
  });

  it('reports a rejected promise as failed too', async () => {
    onSignOut('rejects', async () => { throw new Error('no'); });
    const { failed } = await runSignOutCleanup();
    expect(failed).toEqual(['rejects']);
  });

  it('says nothing failed when nothing did', async () => {
    onSignOut('fine', () => {});
    expect(await runSignOutCleanup()).toEqual({ failed: [] });
  });

  it('registers a name once, so a reloaded module does not double it', () => {
    onSignOut('cache', () => {});
    onSignOut('cache', () => {});
    expect(registeredCleanups()).toEqual(['cache']);
  });
});
