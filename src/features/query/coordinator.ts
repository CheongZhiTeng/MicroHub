// Only authorized list metadata enters the completed cache. Files, private
// receipts and detail records can share a pending read, never a saved value.
export class QueryCoordinator {
  constructor(readonly authority = '') {}
  private pending = new Map<
    string,
    { controller: AbortController; promise: Promise<unknown>; readers: number }
  >();
  private cache = new Map<string, { time: number; value: unknown }>();
  private timer?: ReturnType<typeof setTimeout>;
  acquire<T>(
    key: string,
    load: (signal: AbortSignal) => Promise<T>,
    cacheable: boolean,
    force = false,
  ) {
    const saved = this.cache.get(key);
    if (
      !this.pending.has(key) &&
      !force &&
      cacheable &&
      saved &&
      Date.now() - saved.time < 30_000
    )
      return { promise: Promise.resolve(saved.value as T), release: () => {} };
    let job = this.pending.get(key);
    if (!job) {
      const controller = new AbortController();
      const promise = Promise.resolve()
        .then(() => {
          if (controller.signal.aborted) throw Error('Query cancelled');
          return load(controller.signal);
        })
        .then((value) => {
          if (controller.signal.aborted) throw Error('Query cancelled');
          if (cacheable) {
            this.cache.delete(key);
            this.cache.set(key, { time: Date.now(), value });
            if (this.cache.size > 40)
              this.cache.delete(this.cache.keys().next().value!);
            this.scheduleExpiry();
          }
          return value;
        })
        .finally(() => {
          if (this.pending.get(key)?.controller === controller)
            this.pending.delete(key);
        });
      job = { controller, promise, readers: 0 };
      this.pending.set(key, job);
    }
    job.readers++;
    const owned = job;
    let released = false;
    return {
      promise: owned.promise as Promise<T>,
      release: () => {
        if (released) return;
        released = true;
        if (--owned.readers === 0 && this.pending.get(key) === owned) {
          this.pending.delete(key);
          owned.controller.abort();
        }
      },
    };
  }
  private scheduleExpiry() {
    if (this.timer) clearTimeout(this.timer);
    const oldest = this.cache.values().next().value;
    if (!oldest) return;
    this.timer = setTimeout(
      () => {
        for (const [key, entry] of this.cache)
          if (Date.now() - entry.time >= 300_000) this.cache.delete(key);
        this.scheduleExpiry();
      },
      Math.max(1, oldest.time + 300_000 - Date.now()),
    );
  }
  clear(prefix = '') {
    for (const [key, entry] of this.pending)
      if (key.startsWith(prefix)) {
        this.pending.delete(key);
        entry.controller.abort();
      }
    this.forget(prefix);
  }
  forget(prefix: string) {
    for (const key of this.cache.keys())
      if (key.startsWith(prefix)) this.cache.delete(key);
    this.scheduleExpiry();
  }
}
