export const STORAGE_SLOT_COUNT = 21;

export function storageTokenKey(slot: number): string {
  if (!Number.isInteger(slot) || slot < 1 || slot > STORAGE_SLOT_COUNT) {
    throw new Error("Invalid storage slot");
  }
  return slot === 1 ? "UPLOADTHING_TOKEN" : "UPLOADTHING_TOKEN_" + String(slot).padStart(2, "0");
}

/** A legacy asset has no persisted app ID and can only use original slot 01. */
export function assertStorageOwnership(slot: number, storedAppId: string | null, configuredAppId: string): void {
  storageTokenKey(slot);
  if (!configuredAppId || (storedAppId === null ? slot !== 1 : storedAppId !== configuredAppId)) {
    throw new Error("Storage app identity mismatch");
  }
}
