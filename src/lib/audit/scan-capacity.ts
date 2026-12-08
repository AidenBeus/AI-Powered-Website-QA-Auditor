const MAX_CONCURRENT_SCANS = 2;
let activeScanCount = 0;

export class ScanCapacityError extends Error {
  constructor() {
    super("The scanner is currently at capacity.");
  }
}

export async function runWithScanCapacity<T>(task: () => Promise<T>): Promise<T> {
  if (activeScanCount >= MAX_CONCURRENT_SCANS) {
    throw new ScanCapacityError();
  }

  activeScanCount += 1;

  try {
    return await task();
  } finally {
    activeScanCount -= 1;
  }
}
