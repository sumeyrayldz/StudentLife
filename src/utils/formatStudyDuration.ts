export function formatStudyDuration(totalMinutes: number, isTurkish: boolean): string {
  const safeMinutes = Math.max(0, Math.floor(totalMinutes));
  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;

  if (isTurkish) return `${hours}s ${minutes}dk`;
  return `${hours}h ${minutes}m`;
}
