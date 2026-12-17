/**
 * Persistent Storage Layer for ExportHub / Gigabull Admin
 * Combines IndexedDB (practically unlimited quota) with LocalStorage (instant synchronous load)
 * and automatic quota-exceeded mitigation to permanently prevent QuotaExceededError crashes.
 */

const DB_NAME = 'exporthub_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_data';

/**
 * Open or initialize IndexedDB instance
 */
function openDatabase() {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      resolve(null);
      return;
    }

    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = (e) => {
        console.warn('IndexedDB failed to open:', request.error || e);
        resolve(null);
      };
      request.onblocked = () => {
        console.warn('IndexedDB database open blocked');
        resolve(null);
      };
    } catch (err) {
      console.warn('IndexedDB initialization error:', err);
      resolve(null);
    }
  });
}

/**
 * Retrieve data from IndexedDB
 */
export async function idbGet(key) {
  try {
    const db = await openDatabase();
    if (!db) return null;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => resolve(null);
      } catch (err) {
        console.warn(`IndexedDB transaction error reading ${key}:`, err);
        resolve(null);
      }
    });
  } catch (err) {
    console.warn(`idbGet error for ${key}:`, err);
    return null;
  }
}

/**
 * Save data to IndexedDB
 */
export async function idbSet(key, value) {
  try {
    const db = await openDatabase();
    if (!db) return false;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(value, key);
        req.onsuccess = () => resolve(true);
        req.onerror = () => {
          console.warn(`IndexedDB error writing ${key}:`, req.error);
          resolve(false);
        };
      } catch (err) {
        console.warn(`IndexedDB transaction error writing ${key}:`, err);
        resolve(false);
      }
    });
  } catch (err) {
    console.warn(`idbSet error for ${key}:`, err);
    return false;
  }
}

/**
 * Remove data from IndexedDB
 */
export async function idbDelete(key) {
  try {
    const db = await openDatabase();
    if (!db) return false;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.delete(key);
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
      } catch (_err) {
        resolve(false);
      }
    });
  } catch (_err) {
    return false;
  }
}

/**
 * Safely saves data to localStorage.
 * If quota is exceeded, gracefully mitigates by stripping heavy base64 fields
 * or trimming cache items in localStorage without throwing unhandled exceptions.
 */
export function safeLocalStorageSet(key, value) {
  if (typeof window === 'undefined' || !window.localStorage) return false;

  const serialized = typeof value === 'string' ? value : JSON.stringify(value);

  try {
    localStorage.setItem(key, serialized);
    return true;
  } catch (e) {
    console.warn(`LocalStorage quota exceeded while saving "${key}". Triggering safe fallback...`, e);

    // Document mitigation: strip large base64 signatures in the localStorage copy
    if (key === 'exporthub_docs' && Array.isArray(value)) {
      try {
        const lightweightDocs = value.map(doc => {
          if (doc.signature && doc.signature.length > 5000) {
            return { ...doc, signature: '' }; // Full signature remains intact in React state & IndexedDB
          }
          return doc;
        });
        localStorage.setItem(key, JSON.stringify(lightweightDocs));
        return true;
      } catch (_err1) {
        try {
          // If still full, keep only the 10 most recent docs without signatures in localStorage cache
          const recent = value.slice(0, 10).map(d => ({ ...d, signature: '' }));
          localStorage.setItem(key, JSON.stringify(recent));
          return true;
        } catch (err2) {
          console.warn('LocalStorage completely filled. Full document state preserved in IndexedDB.', err2);
        }
      }
    }

    // Purchase mitigation: strip billAttachment data in localStorage copy
    if (key === 'exporthub_purchases' && Array.isArray(value)) {
      try {
        const lightweightPurchases = value.map(p => {
          if (p.billAttachment && p.billAttachment.data) {
            return {
              ...p,
              billAttachment: {
                name: p.billAttachment.name,
                type: p.billAttachment.type,
                size: p.billAttachment.size
              }
            };
          }
          return p;
        });
        localStorage.setItem(key, JSON.stringify(lightweightPurchases));
        return true;
      } catch (err) {
        console.warn('Could not store lightweight purchases in localStorage:', err);
      }
    }

    // Sellers mitigation: strip signatures and stamps in localStorage copy
    if (key === 'exporthub_sellers' && Array.isArray(value)) {
      try {
        const lightweightSellers = value.map(s => {
          return {
            ...s,
            signature: s.signature && s.signature.length > 5000 ? '' : s.signature,
            stamp: s.stamp && s.stamp.length > 5000 ? '' : s.stamp
          };
        });
        localStorage.setItem(key, JSON.stringify(lightweightSellers));
        return true;
      } catch (err) {
        console.warn('Could not store lightweight sellers in localStorage:', err);
      }
    }

    // If all else fails, avoid breaking the UI
    return false;
  }
}

/**
 * Saves documents across both IndexedDB (primary reliable store) and LocalStorage (fast cache)
 */
export async function saveDocuments(docs) {
  // Always persist full documents in IndexedDB
  await idbSet('exporthub_docs', docs);

  // Sync with safe localStorage
  safeLocalStorageSet('exporthub_docs', docs);
}

/**
 * Self-healing routine run on startup:
 * Reclaims localStorage space if previous sessions stored oversized base64 data,
 * migrating full copies into IndexedDB.
 */
export async function healLocalStorage() {
  if (typeof window === 'undefined' || !window.localStorage) return;

  try {
    // 1. Check exporthub_docs
    const rawDocs = localStorage.getItem('exporthub_docs');
    if (rawDocs) {
      try {
        const docs = JSON.parse(rawDocs);
        if (Array.isArray(docs)) {
          // Backup full documents into IndexedDB
          const existingIdb = await idbGet('exporthub_docs');
          if (!existingIdb || existingIdb.length <= docs.length) {
            await idbSet('exporthub_docs', docs);
          }

          // Check if any document has an oversized base64 string (> 20KB) in localStorage
          const hasHeavyImage = docs.some(d => d.signature && d.signature.length > 20000);
          if (hasHeavyImage) {
            console.info('Reclaiming localStorage quota: sanitizing oversized signature strings...');
            const cleaned = docs.map(d => {
              if (d.signature && d.signature.length > 20000) {
                return { ...d, signature: '' };
              }
              return d;
            });
            localStorage.setItem('exporthub_docs', JSON.stringify(cleaned));
          }
        }
      } catch (err) {
        console.warn('Error parsing docs during healLocalStorage:', err);
      }
    }

    // 2. Check exporthub_purchases
    const rawPurchases = localStorage.getItem('exporthub_purchases');
    if (rawPurchases) {
      try {
        const purchases = JSON.parse(rawPurchases);
        if (Array.isArray(purchases)) {
          await idbSet('exporthub_purchases', purchases);
          const hasHeavyAttachment = purchases.some(p => p.billAttachment && p.billAttachment.data && p.billAttachment.data.length > 50000);
          if (hasHeavyAttachment) {
            const cleaned = purchases.map(p => {
              if (p.billAttachment && p.billAttachment.data && p.billAttachment.data.length > 50000) {
                return {
                  ...p,
                  billAttachment: {
                    name: p.billAttachment.name,
                    type: p.billAttachment.type,
                    size: p.billAttachment.size
                  }
                };
              }
              return p;
            });
            localStorage.setItem('exporthub_purchases', JSON.stringify(cleaned));
          }
        }
      } catch (e) {
        console.warn('Error healing purchases:', e);
      }
    }

    // 3. Check exporthub_sellers
    const rawSellers = localStorage.getItem('exporthub_sellers');
    if (rawSellers) {
      try {
        const sellers = JSON.parse(rawSellers);
        if (Array.isArray(sellers)) {
          await idbSet('exporthub_sellers', sellers);
          const hasHeavySeller = sellers.some(s => (s.signature && s.signature.length > 30000) || (s.stamp && s.stamp.length > 30000));
          if (hasHeavySeller) {
            const cleaned = sellers.map(s => ({
              ...s,
              signature: s.signature && s.signature.length > 30000 ? '' : s.signature,
              stamp: s.stamp && s.stamp.length > 30000 ? '' : s.stamp
            }));
            localStorage.setItem('exporthub_sellers', JSON.stringify(cleaned));
          }
        }
      } catch (e) {
        console.warn('Error healing sellers:', e);
      }
    }
  } catch (err) {
    console.warn('healLocalStorage encountered error:', err);
  }
}
