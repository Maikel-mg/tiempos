import { describe, it, expect } from 'vitest';
import { inferExceptionTipo, parseExceptionsCsv } from '../csv-exceptions';

describe('inferExceptionTipo', () => {
  it('sin horas es un festivo', () => {
    expect(inferExceptionTipo('2025-01-01', '2025-01-01', 0)).toBe('festivo');
  });

  it('un solo día con horas es una jornada especial', () => {
    expect(inferExceptionTipo('2025-04-16', '2025-04-16', 7)).toBe('especial');
  });

  it('varios días con horas es una jornada intensiva', () => {
    expect(inferExceptionTipo('2025-06-30', '2025-09-05', 7)).toBe('intensiva');
  });
});

describe('parseExceptionsCsv', () => {
  it('convierte las líneas en excepciones e infiere el tipo de cada una', () => {
    const csv = [
      '2025-01-01,2025-01-01,0,Año Nuevo',
      '2025-04-16,2025-04-16,7,Víspera Jueves Santo',
      '2025-06-30,2025-09-05,7,Jornada intensiva',
    ].join('\n');

    expect(parseExceptionsCsv(csv)).toEqual({
      ok: true,
      exceptions: [
        { start: '2025-01-01', end: '2025-01-01', dailyHours: 0, tipo: 'festivo', descripcion: 'Año Nuevo' },
        { start: '2025-04-16', end: '2025-04-16', dailyHours: 7, tipo: 'especial', descripcion: 'Víspera Jueves Santo' },
        { start: '2025-06-30', end: '2025-09-05', dailyHours: 7, tipo: 'intensiva', descripcion: 'Jornada intensiva' },
      ],
    });
  });

  it('respeta el tipo explícito de la quinta columna', () => {
    const result = parseExceptionsCsv('2025-07-01,2025-07-05,6,Extra,especial');

    expect(result.ok && result.exceptions).toEqual([
      { start: '2025-07-01', end: '2025-07-05', dailyHours: 6, tipo: 'especial', descripcion: 'Extra' },
    ]);
  });

  it('ignora líneas vacías y espacios sobrantes', () => {
    const csv = '\n  2025-01-01 , 2025-01-01 , 0 , Año Nuevo \n\n';

    expect(parseExceptionsCsv(csv)).toEqual({
      ok: true,
      exceptions: [
        { start: '2025-01-01', end: '2025-01-01', dailyHours: 0, tipo: 'festivo', descripcion: 'Año Nuevo' },
      ],
    });
  });

  it('una descripción vacía no se guarda', () => {
    const result = parseExceptionsCsv('2025-01-01,2025-01-01,0,');

    expect(result.ok && result.exceptions[0].descripcion).toBeUndefined();
  });

  it('identifica la línea y el motivo de una fecha inválida', () => {
    const csv = '2025-01-01,2025-01-01,0,Año Nuevo\n2025-02-30,2025-02-30,0,Imposible';

    expect(parseExceptionsCsv(csv)).toEqual({
      ok: false,
      linea: 2,
      motivo: 'la fecha de inicio «2025-02-30» no es válida (YYYY-MM-DD)',
    });
  });

  it('identifica la línea de un número de campos incorrecto', () => {
    expect(parseExceptionsCsv('2025-01-01,2025-01-01,0,Año Nuevo,festivo,extra')).toEqual({
      ok: false,
      linea: 1,
      motivo: 'se esperan 4 o 5 campos separados por coma',
    });
  });

  it('identifica la línea de un rango invertido', () => {
    expect(parseExceptionsCsv('2025-09-05,2025-06-30,7,Al revés')).toEqual({
      ok: false,
      linea: 1,
      motivo: 'el fin es anterior al inicio',
    });
  });

  it('identifica la línea de unas horas que no son un número', () => {
    expect(parseExceptionsCsv('2025-01-01,2025-01-01,siete,Festivo')).toEqual({
      ok: false,
      linea: 1,
      motivo: 'las horas «siete» deben ser un número entre 0 y 24',
    });
  });

  it('identifica la línea de un tipo desconocido', () => {
    expect(parseExceptionsCsv('2025-01-01,2025-01-01,0,Festivo,puente')).toEqual({
      ok: false,
      linea: 1,
      motivo: 'el tipo «puente» no es válido (festivo, intensiva o especial)',
    });
  });

  it('un festivo no puede tener horas', () => {
    expect(parseExceptionsCsv('2025-01-01,2025-01-01,8,Festivo con horas,festivo')).toEqual({
      ok: false,
      linea: 1,
      motivo: 'un festivo no puede tener horas',
    });
  });

  it('no devuelve ninguna excepción si una línea posterior falla', () => {
    const csv = '2025-01-01,2025-01-01,0,Año Nuevo\n2025-01-06,2025-01-06,0,Epifanía\nmal';

    const result = parseExceptionsCsv(csv);
    expect(result).toEqual({ ok: false, linea: 3, motivo: 'se esperan 4 o 5 campos separados por coma' });
  });

  it('rechaza un CSV sin líneas', () => {
    expect(parseExceptionsCsv('  \n\n')).toEqual({
      ok: false,
      linea: 0,
      motivo: 'el CSV no tiene líneas que importar',
    });
  });
});
