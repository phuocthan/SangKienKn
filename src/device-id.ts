// Random per-browser id: lets teachers see one device used by several accounts.
export function browserDeviceId(): string | undefined {
  try {
    const key = "greenedu-device-id";
    let id = localStorage.getItem(key);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return undefined;
  }
}
