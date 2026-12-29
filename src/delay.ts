/** Wake on cancellation even if another listener stops propagation on the caller's signal. */
async function delay(milliseconds: number, signal?: AbortSignal | null): Promise<void> {
  const cancellation = signal && AbortSignal.any([signal]);
  cancellation?.throwIfAborted();
  const elapsed = Promise.withResolvers<undefined>();
  const timer = globalThis.setTimeout(elapsed.resolve, milliseconds, undefined);
  const cancel = (): void => {
    elapsed.reject(cancellation?.reason);
  };
  cancellation?.addEventListener('abort', cancel, { once: true });
  try {
    await elapsed.promise;
  } finally {
    globalThis.clearTimeout(timer);
    cancellation?.removeEventListener('abort', cancel);
  }
}

export { delay };
