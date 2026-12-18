// IndexedDB ベースの複数パターン永続化ヘルパー
// localStorage（約5MB上限）を圧迫せず、他ツールとの保存容量競合による起動不良を防止する

const DB_NAME = 'solid_garden_studio_db';
const DB_VERSION = 1;
const STORE_NAME = 'workspace';
const PATTERNS_RECORD_KEY = 'patterns_v1';
const DEFAULT_PRESET_RECORD_KEY = 'default_preset_v1';
const EXPORT_FILE_HANDLE_KEY = 'export_file_handle_v1';
const EXPORT_DIR_HANDLE_KEY = 'export_dir_handle_v1';

export interface StoredPatternWorkspace<T> {
  patterns: T[];
  activePatternId: string;
  updatedAt: number;
}

function openWorkspaceDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readFromStore<R>(key: string): Promise<R | null> {
  const db = await openWorkspaceDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as R | undefined) ?? null);
      req.onerror = () => resolve(null);
      tx.onabort = () => resolve(null);
    } catch {
      resolve(null);
    } finally {
      try {
        db.close();
      } catch {
        // ignore close errors
      }
    }
  });
}

async function writeToStore<V>(key: string, value: V): Promise<boolean> {
  const db = await openWorkspaceDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    } finally {
      try {
        db.close();
      } catch {
        // ignore close errors
      }
    }
  });
}

async function deleteFromStore(key: string): Promise<boolean> {
  const db = await openWorkspaceDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    } finally {
      try {
        db.close();
      } catch {
        // ignore close errors
      }
    }
  });
}

export async function loadPatternsFromIndexedDb<T>(): Promise<StoredPatternWorkspace<T> | null> {
  const data = await readFromStore<StoredPatternWorkspace<T>>(PATTERNS_RECORD_KEY);
  if (!data || !Array.isArray(data.patterns) || data.patterns.length === 0) {
    return null;
  }
  return data;
}

export async function savePatternsToIndexedDb<T>(
  patterns: T[],
  activePatternId: string
): Promise<boolean> {
  return writeToStore<StoredPatternWorkspace<T>>(PATTERNS_RECORD_KEY, {
    patterns,
    activePatternId,
    updatedAt: Date.now(),
  });
}

export async function loadDefaultPresetFromIndexedDb(): Promise<unknown | null> {
  return readFromStore<unknown>(DEFAULT_PRESET_RECORD_KEY);
}

export async function saveDefaultPresetToIndexedDb(payload: unknown): Promise<boolean> {
  return writeToStore<unknown>(DEFAULT_PRESET_RECORD_KEY, payload);
}

export interface SaveFilePickerOptionsLite {
  id?: string;
  suggestedName?: string;
  startIn?: FileSystemHandle | 'downloads' | 'documents' | 'desktop';
  types?: Array<{
    description?: string;
    accept: Record<string, string[]>;
  }>;
}

export interface DirectoryPickerOptionsLite {
  id?: string;
  mode?: 'read' | 'readwrite';
  startIn?: FileSystemHandle | 'downloads' | 'documents' | 'desktop';
}

type PermissionCapableHandle = FileSystemHandle & {
  queryPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<PermissionState>;
};

export function getShowSaveFilePicker():
  | ((options?: SaveFilePickerOptionsLite) => Promise<FileSystemFileHandle>)
  | null {
  if (typeof window === 'undefined') return null;
  const fn = (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker;
  return typeof fn === 'function'
    ? (fn.bind(window) as (options?: SaveFilePickerOptionsLite) => Promise<FileSystemFileHandle>)
    : null;
}

export function getShowDirectoryPicker():
  | ((options?: DirectoryPickerOptionsLite) => Promise<FileSystemDirectoryHandle>)
  | null {
  if (typeof window === 'undefined') return null;
  const fn = (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker;
  return typeof fn === 'function'
    ? (fn.bind(window) as (options?: DirectoryPickerOptionsLite) => Promise<FileSystemDirectoryHandle>)
    : null;
}

export async function ensureDirReadWritePermission(
  dirHandle: FileSystemDirectoryHandle
): Promise<boolean> {
  const handle = dirHandle as PermissionCapableHandle;
  try {
    if (typeof handle.queryPermission === 'function') {
      const state = await handle.queryPermission({ mode: 'readwrite' });
      if (state === 'granted') return true;
    }
    if (typeof handle.requestPermission === 'function') {
      const reqState = await handle.requestPermission({ mode: 'readwrite' });
      return reqState === 'granted';
    }
    return true;
  } catch {
    return false;
  }
}

export async function loadExportFileHandleFromIndexedDb(): Promise<FileSystemFileHandle | null> {
  const handle = await readFromStore<FileSystemFileHandle>(EXPORT_FILE_HANDLE_KEY);
  return handle ?? null;
}

export async function saveExportFileHandleToIndexedDb(
  handle: FileSystemFileHandle
): Promise<boolean> {
  return writeToStore<FileSystemFileHandle>(EXPORT_FILE_HANDLE_KEY, handle);
}

export async function loadExportDirHandleFromIndexedDb(): Promise<FileSystemDirectoryHandle | null> {
  const handle = await readFromStore<FileSystemDirectoryHandle>(EXPORT_DIR_HANDLE_KEY);
  return handle ?? null;
}

export async function saveExportDirHandleToIndexedDb(
  handle: FileSystemDirectoryHandle
): Promise<boolean> {
  return writeToStore<FileSystemDirectoryHandle>(EXPORT_DIR_HANDLE_KEY, handle);
}

export async function clearExportDirHandleFromIndexedDb(): Promise<boolean> {
  return deleteFromStore(EXPORT_DIR_HANDLE_KEY);
}

export function safeLocalStorageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeLocalStorageSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeLocalStorageRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}
