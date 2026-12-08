import { describe, it, expect, beforeEach } from 'vitest';
import { scheduleConfig } from '@/config/stores';
import { getDailyTarget, getDaySchedule } from '@/features/time-tracker/lib/schedule';
import { parseExceptionsCsv } from '../csv-exceptions';

/**
 * El calendario que entrega la empresa, tal cual se pega en la pantalla: los 17
 * festivos de 2025, la jornada intensiva del 30/06 al 05/09 y las dos vísperas.
 * Los festivos van después del tramo a propósito: quien gana se decide por la
 * longitud de la excepción, no por el orden de las líneas.
 */
const CALENDARIO_2025 = [
  '2025-06-30,2025-09-05,7,Jornada intensiva',
  '2025-04-16,2025-04-16,7,Víspera de Jueves Santo',
  '2025-04-30,2025-04-30,7,Víspera de la Fiesta del Trabajo',
  '2025-01-01,2025-01-01,0,Año Nuevo',
  '2025-01-06,2025-01-06,0,Epifanía del Señor',
  '2025-04-17,2025-04-17,0,Jueves Santo',
  '2025-04-18,2025-04-18,0,Viernes Santo',
  '2025-04-21,2025-04-21,0,Lunes de Pascua',
  '2025-05-01,2025-05-01,0,Fiesta del Trabajo',
  '2025-06-24,2025-06-24,0,San Juan',
  '2025-07-25,2025-07-25,0,Santiago Apóstol',
  '2025-08-15,2025-08-15,0,Asunción de la Virgen',
  '2025-08-20,2025-08-20,0,Aste Nagusia',
  '2025-10-12,2025-10-12,0,Fiesta Nacional',
  '2025-11-01,2025-11-01,0,Todos los Santos',
  '2025-12-06,2025-12-06,0,Día de la Constitución',
  '2025-12-08,2025-12-08,0,Inmaculada Concepción',
  '2025-12-24,2025-12-24,0,Nochebuena',
  '2025-12-25,2025-12-25,0,Navidad',
  '2025-12-31,2025-12-31,0,Nochevieja',
].join('\n');

describe('calendario de la empresa 2025', () => {
  beforeEach(() => {
    scheduleConfig.set({
      defaultHours: { mon: 8.25, tue: 8.25, wed: 8.25, thu: 8.25, fri: 7, sat: 0, sun: 0 },
      exceptions: [],
    });
  });

  const importar = () => {
    const parsed = parseExceptionsCsv(CALENDARIO_2025);
    if (!parsed.ok) throw new Error(`CSV inesperadamente inválido: línea ${parsed.linea} ${parsed.motivo}`);
    scheduleConfig.set({ exceptions: parsed.exceptions });
    return parsed.exceptions;
  };

  it('el CSV entra entero: 17 festivos, una intensiva y dos vísperas', () => {
    const exceptions = importar();

    expect(exceptions.filter((exception) => exception.tipo === 'festivo')).toHaveLength(17);
    expect(exceptions.filter((exception) => exception.tipo === 'intensiva')).toEqual([
      { start: '2025-06-30', end: '2025-09-05', dailyHours: 7, tipo: 'intensiva', descripcion: 'Jornada intensiva' },
    ]);
    expect(exceptions.filter((exception) => exception.tipo === 'especial')).toHaveLength(2);
  });

  it('deja los objetivos que pide el issue', () => {
    importar();

    expect(getDailyTarget('2025-01-01')).toBe(0); // Año Nuevo
    expect(getDailyTarget('2025-04-16')).toBe(7); // víspera, día especial
    expect(getDailyTarget('2025-07-16')).toBe(7); // dentro de la intensiva, no es festivo
    expect(getDailyTarget('2025-08-15')).toBe(0); // festivo dentro de la intensiva
    expect(getDailyTarget('2025-09-08')).toBe(8.25); // primer lunes tras la intensiva
    expect(getDailyTarget('2025-09-12')).toBe(7); // viernes de septiembre
    expect(getDailyTarget('2025-09-26')).toBe(7); // otro viernes de septiembre
  });

  it('la rejilla distingue el tipo y la descripción de cada día', () => {
    importar();

    expect(getDaySchedule('2025-08-15')).toEqual({
      hours: 0,
      exception: {
        start: '2025-08-15',
        end: '2025-08-15',
        dailyHours: 0,
        tipo: 'festivo',
        descripcion: 'Asunción de la Virgen',
      },
    });

    expect(getDaySchedule('2025-07-16')?.exception?.descripcion).toBe('Jornada intensiva');
    expect(getDaySchedule('2025-09-08').exception).toBeNull();
  });
});
