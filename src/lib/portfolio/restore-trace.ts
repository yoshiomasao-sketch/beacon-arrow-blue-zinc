const KEY = "portfolio-restore-trace";
const MAX_STEPS = 16;

export type RestoreTraceStep = {
  stage: string;
  at: string;
  received: number | null;
  total: number | null;
  written: number | null;
};

export type RestoreTrace = {
  steps: RestoreTraceStep[];
};

function storage(): Storage | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

function finite(value: number | null): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function readRestoreTrace(): RestoreTrace | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RestoreTrace>;
    if (!parsed || !Array.isArray(parsed.steps)) return null;
    const steps = parsed.steps.flatMap((step) => {
      if (!step || typeof step.stage !== "string" || typeof step.at !== "string") return [];
      return [{ stage: step.stage, at: step.at, received: finite(step.received), total: finite(step.total), written: finite(step.written ?? null) }];
    });
    return steps.length > 0 ? { steps } : null;
  } catch {
    return null;
  }
}

/** Records a stage change. Same stage twice in a row is ignored. Never stores names or file contents. */
export function writeRestoreTrace(stage: string, received: number | null, total: number | null, written: number | null = null): void {
  const store = storage();
  if (!store || !stage) return;
  const current = readRestoreTrace();
  const steps = current?.steps ?? [];
  if (steps.at(-1)?.stage === stage) return;
  const next: RestoreTrace = {
    steps: [...steps, { stage, at: new Date().toISOString(), received: finite(received), total: finite(total), written: finite(written) }].slice(-MAX_STEPS),
  };
  try {
    store.setItem(KEY, JSON.stringify(next));
  } catch {
    /* a full store must not stop the restore */
  }
}

export function clearRestoreTrace(): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
