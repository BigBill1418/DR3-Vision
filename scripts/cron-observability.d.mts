// Types for scripts/cron-observability.mjs (ADR-0146), so the vitest suite typechecks.
export interface CronEventCtx {
  job: string;
  release: string;
  environment: string;
  dropped?: number;
}
export type CronFailureKind = 'fire-failed' | 'fatal' | 'uncaught';
export interface CronFrame {
  function: string;
  filename: string;
  lineno: number;
  colno: number;
  in_app: boolean;
}
export interface CronEvent {
  event_id: string;
  level: 'warning' | 'error';
  release: string;
  environment: string;
  tags: Record<string, string>;
  fingerprint: string[];
  exception: { values: [{ type: string; value: string; stacktrace: { frames: CronFrame[] } }] };
  [key: string]: unknown;
}
export function cronJobName(argv1?: string, env?: Record<string, string | undefined>): string;
export function parseHeartbeats(raw?: string): Map<string, string>;
export function framesFromStack(stack?: string): CronFrame[];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function buildCronEvent(
  err: unknown,
  kind: CronFailureKind,
  ctx: CronEventCtx,
  scrub: ((e: any) => any) | null,
): CronEvent;
export function reportCronFailure(err: unknown, kind?: CronFailureKind): Promise<boolean>;
export function reportCronSuccess(): Promise<boolean>;
export const __test: { ctx: CronEventCtx };
