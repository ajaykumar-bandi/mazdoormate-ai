import { LOCAL_WORKER_ID } from "../types/work";

const storageKey = "mazdoormate.activeWorker";
const accountWorkerPattern = /^account:[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function getActiveWorkerId(): string {
  try {
    const workerId = localStorage.getItem(storageKey);
    return workerId && accountWorkerPattern.test(workerId) ? workerId : LOCAL_WORKER_ID;
  } catch {
    return LOCAL_WORKER_ID;
  }
}

export function setActiveWorkerId(workerId: string): void {
  if (workerId !== LOCAL_WORKER_ID && !accountWorkerPattern.test(workerId)) {
    throw new TypeError("The active worker ID is invalid.");
  }
  localStorage.setItem(storageKey, workerId);
  window.dispatchEvent(new Event("mazdoormate:workspace"));
}
