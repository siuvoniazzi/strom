
const DB_NAME = 'SolarAppDB';
const DB_VERSION = 1;
const STORE_NAME = 'files';

export const initDB = () => {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = (event) => {
            console.error("Database error: ", event.target.error);
            reject("Error opening database");
        };

        request.onsuccess = (event) => {
            resolve(event.target.result);
        };

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            // Create an objectStore to hold information about our files.
            // We're going to use "id" as our key path because it's guaranteed to be unique.
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
            }
        };
    });
};

export const saveFileToDB = async (fileData) => {
    // fileData should be { name: string, data: parsedObject, timestamp: number }
    const db = await initDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], "readwrite");
        const store = transaction.objectStore(STORE_NAME);
        const request = store.add(fileData);

        request.onsuccess = () => {
            resolve(request.result); // Returns the new ID
        };
        request.onerror = (e) => {
            reject(e.target.error);
        };
    });
};

export const getAllFilesFromDB = async () => {
    const db = await initDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], "readonly");
        const store = transaction.objectStore(STORE_NAME);
        const request = store.getAll();

        request.onsuccess = () => {
            resolve(request.result);
        };
        request.onerror = (e) => {
            reject(e.target.error);
        };
    });
};

export const deleteFileFromDB = async (id) => {
    const db = await initDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], "readwrite");
        const store = transaction.objectStore(STORE_NAME);
        const request = store.delete(id);

        request.onsuccess = () => {
            resolve();
        };
        request.onerror = (e) => {
            reject(e.target.error);
        };
    });
};
