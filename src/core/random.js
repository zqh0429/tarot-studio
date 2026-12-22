function rand(n) {
  if (globalThis.crypto?.getRandomValues) {
    const a = new Uint32Array(1),
      limit = Math.floor(4294967296 / n) * n;
    do {
      crypto.getRandomValues(a);
    } while (a[0] >= limit);
    return a[0] % n;
  }
  return Math.floor(Math.random() * n);
}
export { rand };
