/**
 * Utilidades de prueba. TODOS los datos de este directorio son FICTICIOS y solo
 * sirven para verificar el código; nunca se cargan en la aplicación.
 */
/** jsdom no implementa Blob.text(); se lee con FileReader. */
export function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsText(blob);
  });
}

export class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  /** Si es true, setItem lanza como si el almacenamiento estuviera lleno. */
  failWrites = false;
  /** Prefijos de clave cuya escritura debe fallar. */
  failKeys = new Set<string>();

  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(k: string) {
    return this.map.has(k) ? this.map.get(k)! : null;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  setItem(k: string, v: string) {
    if (this.failWrites || [...this.failKeys].some((p) => k.startsWith(p))) {
      throw new DOMException('QuotaExceededError', 'QuotaExceededError');
    }
    this.map.set(k, String(v));
  }
  keys() {
    return [...this.map.keys()];
  }
}
