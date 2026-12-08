import { describe, it, expect } from 'vitest';
import {
  especialException,
  festivoException,
  removeExceptionRange,
  rangeException,
  upsertDayException,
} from '../calendar-exceptions';

const intensiva = {
  start: '2025-06-30',
  end: '2025-09-05',
  dailyHours: 7,
  tipo: 'intensiva' as const,
  descripcion: 'Jornada intensiva',
};

describe('festivoException', () => {
  it('escribe un día suelto de 0 horas', () => {
    expect(festivoException('2025-01-01', 'Año Nuevo')).toEqual({
      start: '2025-01-01',
      end: '2025-01-01',
      dailyHours: 0,
      tipo: 'festivo',
      descripcion: 'Año Nuevo',
    });
  });
});

describe('especialException', () => {
  it('escribe un día suelto con sus horas', () => {
    expect(especialException('2025-04-16', 7, 'Víspera')).toEqual({
      start: '2025-04-16',
      end: '2025-04-16',
      dailyHours: 7,
      tipo: 'especial',
      descripcion: 'Víspera',
    });
  });
});

describe('rangeException', () => {
  it('infiere la jornada intensiva para un tramo de varios días', () => {
    expect(rangeException('2025-06-30', '2025-09-05', 7, 'Jornada intensiva')).toEqual(intensiva);
  });

  it('infiere festivo para un tramo de 0 horas y especial para un solo día', () => {
    expect(rangeException('2025-12-24', '2025-12-24', 0, 'Nochebuena')?.tipo).toBe('festivo');
    expect(rangeException('2025-04-30', '2025-04-30', 7, 'Víspera')?.tipo).toBe('especial');
  });

  it('devuelve null si el rango está invertido o las fechas no son válidas', () => {
    expect(rangeException('2025-09-05', '2025-06-30', 7, 'Al revés')).toBeNull();
    expect(rangeException('2025-02-30', '2025-03-01', 7, 'Imposible')).toBeNull();
  });
});

describe('upsertDayException', () => {
  it('añade la excepción del día sin tocar los tramos', () => {
    expect(upsertDayException([intensiva], festivoException('2025-08-15', 'Asunción'))).toEqual([
      intensiva,
      festivoException('2025-08-15', 'Asunción'),
    ]);
  });

  it('sustituye la excepción que ya había en ese día', () => {
    const festivo = festivoException('2025-04-16', 'Festivo');
    const especial = especialException('2025-04-16', 6, 'Víspera');

    expect(upsertDayException([intensiva, festivo], especial)).toEqual([intensiva, especial]);
  });

  it('no duplica un día que solo estaba cubierto por un tramo', () => {
    const resultado = upsertDayException([intensiva], especialException('2025-07-16', 6, 'Puente'));

    expect(resultado).toHaveLength(2);
    expect(resultado[1].start).toBe('2025-07-16');
  });
});

describe('removeExceptionRange', () => {
  it('quita el tramo indicado y deja el resto', () => {
    const festivo = festivoException('2025-08-15', 'Asunción');

    expect(removeExceptionRange([intensiva, festivo], '2025-06-30', '2025-09-05')).toEqual([festivo]);
  });

  it('no toca nada si el tramo no está', () => {
    expect(removeExceptionRange([intensiva], '2025-01-01', '2025-01-01')).toEqual([intensiva]);
  });
});
