/**
 * Convierte una hora de reloj `HH:MM` (o `HH:MM:SS`) a minutos desde
 * medianoche. Los segundos se ignoran.
 */
export function parseHHMM(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** Formatea minutos desde medianoche como `HH:MM`. */
export function formatHHMM(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export function formatDurationHMS(totalSeconds: number): string {
  const h = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
  const s = String(totalSeconds % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function formatDurationShort(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

/** Duración con signo explícito: `+1h 15m`, `−2h 30m` (también `+0m`). */
export function formatSignedDuration(totalSeconds: number): string {
  return `${totalSeconds < 0 ? '−' : '+'}${formatDurationShort(Math.abs(totalSeconds))}`;
}

/** Duración como `H:MM` con las horas sin rellenar (`8:15`). */
export function formatHM(totalSeconds: number): string {
  const abs = Math.abs(totalSeconds);
  const h = Math.floor(abs / 3600);
  const m = Math.floor((abs % 3600) / 60);
  return `${h}:${String(m).padStart(2, '0')}`;
}
