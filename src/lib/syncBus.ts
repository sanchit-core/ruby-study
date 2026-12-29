// Tiny event bus so the data layer (db.ts) can announce local changes without
// importing the sync engine (which imports db.ts — that would be circular).
type Listener = () => void;
const listeners = new Set<Listener>();

export function onLocalChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitLocalChange(): void {
  for (const listener of listeners) listener();
}
