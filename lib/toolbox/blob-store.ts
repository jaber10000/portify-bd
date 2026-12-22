/** Keeps files (vault documents, PDF books) in this browser's IndexedDB. They never leave the device. */
const DB = "portify-tb-files", STORE = "files";
function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    if (typeof indexedDB === "undefined") return rej(new Error("This browser cannot store files."));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error ?? new Error("Could not open file storage."));
  });
}
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((res, rej) => {
    const tx = db.transaction(STORE, mode), req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); res(req.result); }; tx.onerror = tx.onabort = () => { db.close(); rej(tx.error ?? new Error("Could not save the file. The device may be out of space.")); };
  });
}
const k = (user: string, id: string) => `${user}:${id}`;
export const putFile = (user: string, id: string, blob: Blob) => run("readwrite", s => s.put(blob, k(user, id)));
export const getFile = (user: string, id: string) => run<Blob | undefined>("readonly", s => s.get(k(user, id)));
export const delFile = (user: string, id: string) => run("readwrite", s => s.delete(k(user, id)));
export async function hasFile(user: string, id: string) { try { return (await getFile(user, id)) instanceof Blob; } catch { return false; } }

/** Reads a ZIP made by zipStore (no compression). Used to restore a vault backup. */
export async function readStoreZip(buf: ArrayBuffer): Promise<{ name: string; data: Uint8Array }[]> {
  const v = new DataView(buf), u = new Uint8Array(buf), out: { name: string; data: Uint8Array }[] = []; let p = 0;
  while (p + 30 <= u.length && v.getUint32(p, true) === 0x04034b50) {
    const method = v.getUint16(p + 8, true), size = v.getUint32(p + 18, true), nl = v.getUint16(p + 26, true), el = v.getUint16(p + 28, true);
    if (method !== 0) throw new Error("This ZIP was not made by the vault backup.");
    const name = new TextDecoder().decode(u.subarray(p + 30, p + 30 + nl)), start = p + 30 + nl + el;
    out.push({ name, data: u.slice(start, start + size) }); p = start + size;
  }
  return out;
}
