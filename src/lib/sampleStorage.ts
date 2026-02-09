// ============================================
// IndexedDB Sample Storage
// ============================================

const SAMPLES_DB_NAME = "agntic-samples";
const SAMPLES_STORE_NAME = "samples";
const SAMPLES_DB_VERSION = 1;

interface StoredSample {
    id: string;
    projectId: string;
    classId: string;
    imageBase64: string;
    sampleId?: string;
}

function openSamplesDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(SAMPLES_DB_NAME, SAMPLES_DB_VERSION);

        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);

        request.onupgradeneeded = (event) => {
            const db = (event.target as IDBOpenDBRequest).result;
            if (!db.objectStoreNames.contains(SAMPLES_STORE_NAME)) {
                const store = db.createObjectStore(SAMPLES_STORE_NAME, { keyPath: "id" });
                store.createIndex("projectId", "projectId", { unique: false });
                store.createIndex("classId", "classId", { unique: false });
                store.createIndex("projectClass", ["projectId", "classId"], { unique: false });
            }
        };
    });
}

/**
 * Save all samples for a project to IndexedDB
 */
export async function saveSamplesToLocal(
    projectId: string,
    classes: Array<{ id: string; name: string; samples: Array<{ id: string; imageBase64: string }> }>
): Promise<void> {
    const db = await openSamplesDB();
    const tx = db.transaction(SAMPLES_STORE_NAME, "readwrite");
    const store = tx.objectStore(SAMPLES_STORE_NAME);

    // Clear existing samples for this project first
    const projectIndex = store.index("projectId");
    const existingKeys: IDBValidKey[] = [];

    await new Promise<void>((resolve, reject) => {
        const cursor = projectIndex.openKeyCursor(IDBKeyRange.only(projectId));
        cursor.onsuccess = () => {
            const result = cursor.result;
            if (result) {
                existingKeys.push(result.primaryKey);
                result.continue();
            } else {
                resolve();
            }
        };
        cursor.onerror = () => reject(cursor.error);
    });

    // Delete existing samples
    for (const key of existingKeys) {
        store.delete(key);
    }

    // Save all new samples
    for (const cls of classes) {
        for (const sample of cls.samples) {
            if (sample.imageBase64 && !sample.imageBase64.startsWith("COORD_")) {
                store.put({
                    id: `${projectId}_${cls.id}_${sample.id}`,
                    projectId,
                    classId: cls.id,
                    sampleId: sample.id,
                    imageBase64: sample.imageBase64
                });
            }
        }
    }

    await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => {
            db.close();
            resolve();
        };
        tx.onerror = () => reject(tx.error);
    });
}

/**
 * Load samples for a project from IndexedDB
 */
export async function loadSamplesFromLocal(
    projectId: string
): Promise<Map<string, Array<{ id: string; imageBase64: string }>>> {
    const db = await openSamplesDB();
    const tx = db.transaction(SAMPLES_STORE_NAME, "readonly");
    const store = tx.objectStore(SAMPLES_STORE_NAME);
    const projectIndex = store.index("projectId");

    const samples = new Map<string, Array<{ id: string; imageBase64: string }>>();

    await new Promise<void>((resolve, reject) => {
        const request = projectIndex.getAll(IDBKeyRange.only(projectId));
        request.onsuccess = () => {
            const results = request.result as StoredSample[];
            for (const sample of results) {
                if (!samples.has(sample.classId)) {
                    samples.set(sample.classId, []);
                }
                samples.get(sample.classId)!.push({
                    id: sample.sampleId || sample.id.split("_").pop()!,
                    imageBase64: sample.imageBase64
                });
            }
            resolve();
        };
        request.onerror = () => reject(request.error);
    });

    db.close();
    return samples;
}

/**
 * Delete all samples for a project from IndexedDB
 */
export async function deleteSamplesFromLocal(projectId: string): Promise<void> {
    const db = await openSamplesDB();
    const tx = db.transaction(SAMPLES_STORE_NAME, "readwrite");
    const store = tx.objectStore(SAMPLES_STORE_NAME);
    const projectIndex = store.index("projectId");

    const keysToDelete: IDBValidKey[] = [];

    await new Promise<void>((resolve, reject) => {
        const cursor = projectIndex.openKeyCursor(IDBKeyRange.only(projectId));
        cursor.onsuccess = () => {
            const result = cursor.result;
            if (result) {
                keysToDelete.push(result.primaryKey);
                result.continue();
            } else {
                resolve();
            }
        };
        cursor.onerror = () => reject(cursor.error);
    });

    for (const key of keysToDelete) {
        store.delete(key);
    }

    await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => {
            db.close();
            resolve();
        };
        tx.onerror = () => reject(tx.error);
    });
}

/**
 * Delete samples for a specific class from IndexedDB
 */
export async function deleteClassSamplesFromLocal(projectId: string, classId: string): Promise<void> {
    const db = await openSamplesDB();
    const tx = db.transaction(SAMPLES_STORE_NAME, "readwrite");
    const store = tx.objectStore(SAMPLES_STORE_NAME);
    const compoundIndex = store.index("projectClass");

    const keysToDelete: IDBValidKey[] = [];

    await new Promise<void>((resolve, reject) => {
        const cursor = compoundIndex.openKeyCursor(IDBKeyRange.only([projectId, classId]));
        cursor.onsuccess = () => {
            const result = cursor.result;
            if (result) {
                keysToDelete.push(result.primaryKey);
                result.continue();
            } else {
                resolve();
            }
        };
        cursor.onerror = () => reject(cursor.error);
    });

    for (const key of keysToDelete) {
        store.delete(key);
    }

    await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => {
            db.close();
            resolve();
        };
        tx.onerror = () => reject(tx.error);
    });
}
