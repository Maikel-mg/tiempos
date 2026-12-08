/**
 * CSV del Calendario laboral. Una línea por Excepción de horario:
 * `inicio,fin,horas,descripcion[,tipo]`. Si falta el tipo se infiere: 0 h →
 * festivo, un solo día → especial, varios días → intensiva (ADR 0003).
 *
 * El lote es atómico: hay un único resultado, así que una línea inválida no deja
 * ninguna excepción a medio guardar.
 */

import type { ScheduleExceptionTipo } from '@/config/stores';
import type { ScheduleException } from '@/features/time-tracker/types';
import { isDateKey } from './year-grid';

export type CsvExceptionsResult =
  | { ok: true; exceptions: ScheduleException[] }
  | { ok: false; linea: number; motivo: string };

const TIPOS: ScheduleExceptionTipo[] = ['festivo', 'intensiva', 'especial'];

export function inferExceptionTipo(start: string, end: string, dailyHours: number): ScheduleExceptionTipo {
  if (dailyHours === 0) return 'festivo';
  return start === end ? 'especial' : 'intensiva';
}

function parseLine(
  line: string,
  linea: number,
): { ok: true; exception: ScheduleException } | { ok: false; linea: number; motivo: string } {
  const campos = line.split(',').map((campo) => campo.trim());
  if (campos.length < 4 || campos.length > 5) {
    return { ok: false, linea, motivo: 'se esperan 4 o 5 campos separados por coma' };
  }

  const [start, end, horasTexto, descripcion, tipoTexto] = campos;

  if (!isDateKey(start)) {
    return { ok: false, linea, motivo: `la fecha de inicio «${start}» no es válida (YYYY-MM-DD)` };
  }
  if (!isDateKey(end)) {
    return { ok: false, linea, motivo: `la fecha de fin «${end}» no es válida (YYYY-MM-DD)` };
  }
  if (end < start) {
    return { ok: false, linea, motivo: 'el fin es anterior al inicio' };
  }

  const dailyHours = Number(horasTexto);
  if (horasTexto === '' || !Number.isFinite(dailyHours) || dailyHours < 0 || dailyHours > 24) {
    return { ok: false, linea, motivo: `las horas «${horasTexto}» deben ser un número entre 0 y 24` };
  }

  if (tipoTexto && !TIPOS.includes(tipoTexto as ScheduleExceptionTipo)) {
    return { ok: false, linea, motivo: `el tipo «${tipoTexto}» no es válido (festivo, intensiva o especial)` };
  }
  const tipo = (tipoTexto as ScheduleExceptionTipo | undefined) ?? inferExceptionTipo(start, end, dailyHours);
  if (tipo === 'festivo' && dailyHours !== 0) {
    return { ok: false, linea, motivo: 'un festivo no puede tener horas' };
  }

  return {
    ok: true,
    exception: { start, end, dailyHours, tipo, descripcion: descripcion || undefined },
  };
}

export function parseExceptionsCsv(text: string): CsvExceptionsResult {
  const exceptions: ScheduleException[] = [];
  const lines = text.split(/\r?\n/);

  for (let index = 0; index < lines.length; index++) {
    if (!lines[index].trim()) continue;
    const parsed = parseLine(lines[index], index + 1);
    if (!parsed.ok) return parsed;
    exceptions.push(parsed.exception);
  }

  if (exceptions.length === 0) {
    return { ok: false, linea: 0, motivo: 'el CSV no tiene líneas que importar' };
  }
  return { ok: true, exceptions };
}
