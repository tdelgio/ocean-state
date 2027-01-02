export function observationAgeMinutes(
  source: { observedAt?: string; fetchedAt?: string; freshnessMinutes?: number },
  now = Date.now(),
) {
  const timestamp = source.observedAt ?? source.fetchedAt;
  if (timestamp) {
    const age = Math.round((now - new Date(timestamp).getTime()) / 60000);
    if (Number.isFinite(age)) return Math.max(0, age);
  }
  if (source.freshnessMinutes !== undefined) return Math.max(0, source.freshnessMinutes);
  return null;
}

export function formatObservationAge(ageMinutes: number | null) {
  if (ageMinutes === null) return null;
  if (ageMinutes < 60) return `${ageMinutes} min`;
  const hours = Math.round(ageMinutes / 60);
  if (hours < 48) return `${hours} hr`;
  return `${Math.round(hours / 24)} d`;
}
