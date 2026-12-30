export function canCreateInitialAdministrator(input: {
  hasAdministrator: boolean;
}): boolean {
  return !input.hasAdministrator;
}
