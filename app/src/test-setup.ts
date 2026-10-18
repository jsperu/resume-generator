// Node ≥ 26 pose un getter globalThis.localStorage qui renvoie undefined (webstorage
// sans --localstorage-file) AVANT que vitest ne copie les globales de jsdom : vitest
// ne remplace pas une clé déjà définie, donc le localStorage de jsdom est perdu et
// les tests du store échouent en cascade (localStorage.clear() → Pinia jamais actif).
// Repli : un Storage en mémoire, suffisant pour la suite de tests.
class MemoryStorage implements Storage {
  private data = new Map<string, string>()

  get length(): number {
    return this.data.size
  }

  clear(): void {
    this.data.clear()
  }

  getItem(key: string): string | null {
    return this.data.has(key) ? this.data.get(key)! : null
  }

  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null
  }

  removeItem(key: string): void {
    this.data.delete(key)
  }

  setItem(key: string, value: string): void {
    this.data.set(key, String(value))
  }
}

if (!globalThis.localStorage) {
  Object.defineProperty(globalThis, 'localStorage', {
    value: new MemoryStorage(),
    configurable: true,
  })
}
