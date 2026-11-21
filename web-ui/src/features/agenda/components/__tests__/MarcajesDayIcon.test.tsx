import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MarcajesDayIcon } from '../MarcajesDayIcon';
import { cuadrarDia } from '../../lib/cuadre';
import type { TimeEntry } from '@/features/time-tracker/types';

const DAY = '2026-11-04';
const TODAY = '2026-11-05';

function entry(id: string, startTime: string, endTime: string): TimeEntry {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  return {
    id,
    taskId: 10,
    taskName: 'Clasificador',
    proceso: { proceso: 10, nombre: 'Clasificador' },
    date: DAY,
    startTime,
    endTime,
    duration: (eh * 60 + em - (sh * 60 + sm)) * 60,
    synced: false,
    createdAt: `${DAY}T00:00:00.000Z`,
    updatedAt: `${DAY}T00:00:00.000Z`,
  };
}

describe('MarcajesDayIcon — acceso a los marcajes desde la cabecera del día', () => {
  it('cuenta los Registros que se salen de su franja fichada', () => {
    const cuadre = cuadrarDia({
      day: DAY,
      today: TODAY,
      // Dos franjas: uno se queda corto al entrar y el otro se pasa al salir.
      times: ['06:35', '13:30', '15:15', '17:00'],
      entries: [entry('a', '07:00', '13:30'), entry('b', '15:15', '17:30')],
    });

    render(<MarcajesDayIcon day={DAY} cuadre={cuadre} open={false} onToggle={vi.fn()} />);

    const icon = screen.getByRole('button', { name: /2 Registros fuera de su franja fichada/ });
    expect(icon).toHaveTextContent('2');
  });

  it('un día que cuadra no lleva número y lo dice en su nombre accesible', () => {
    const cuadre = cuadrarDia({
      day: DAY,
      today: TODAY,
      times: ['06:35', '13:30'],
      entries: [entry('a', '06:35', '13:30')],
    });

    render(<MarcajesDayIcon day={DAY} cuadre={cuadre} open={false} onToggle={vi.fn()} />);

    expect(screen.getByRole('button', { name: /cuadra con marcajes/ })).toBeInTheDocument();
  });

  it('sin marcajes sigue disponible, para dar de alta uno manual', () => {
    render(<MarcajesDayIcon day={DAY} open={false} onToggle={vi.fn()} />);

    expect(screen.getByRole('button', { name: /sin marcajes/ })).toBeEnabled();
  });

  it('avisa del día con marcajes impares sin tener que abrirlo', () => {
    const cuadre = cuadrarDia({
      day: DAY,
      today: TODAY,
      times: ['06:35', '13:30', '15:15'],
      entries: [entry('a', '06:35', '13:30')],
    });

    render(<MarcajesDayIcon day={DAY} cuadre={cuadre} open={false} onToggle={vi.fn()} />);

    expect(screen.getByRole('button', { name: /sin marcajes válidos/ })).toBeInTheDocument();
  });

  it('avisa del día ignorado sin tener que abrirlo', () => {
    const cuadre = cuadrarDia({
      day: DAY,
      today: TODAY,
      times: ['06:35', '13:30'],
      ignored: true,
      entries: [entry('a', '06:35', '13:30')],
    });

    render(<MarcajesDayIcon day={DAY} cuadre={cuadre} open={false} onToggle={vi.fn()} />);

    expect(screen.getByRole('button', { name: /marcajes ignorados/ })).toBeInTheDocument();
  });

  it('avisa al pulsarlo y anuncia si está abierto', async () => {
    const onToggle = vi.fn();
    const { rerender } = render(<MarcajesDayIcon day={DAY} open={false} onToggle={onToggle} />);

    await userEvent.click(screen.getByRole('button', { name: /sin marcajes/ }));

    expect(onToggle).toHaveBeenCalledWith(DAY);

    rerender(<MarcajesDayIcon day={DAY} open onToggle={onToggle} />);
    expect(screen.getByRole('button', { name: /sin marcajes/ })).toHaveAttribute('aria-expanded', 'true');
  });
});
