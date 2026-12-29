export const INITIAL_SETUP_WINDOW_MS = 10 * 60 * 1000;

export function canCreateInitialAdministrator(input: {
  startedAt: Date;
  now: Date;
  hasAdministrator: boolean;
}): boolean {
  return !input.hasAdministrator
    && input.now.getTime() < input.startedAt.getTime() + INITIAL_SETUP_WINDOW_MS;
}

export function getSetupSecondsRemaining(startedAt: Date, now: Date): number {
  return Math.max(0, Math.ceil((startedAt.getTime() + INITIAL_SETUP_WINDOW_MS - now.getTime()) / 1000));
}
