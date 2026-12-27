const openOnce = new Set<string>();

export function requestAutoStart(id: string) {
  openOnce.add(id);
}

export function consumeAutoStart(id: string) {
  return openOnce.delete(id);
}
