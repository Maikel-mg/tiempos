import { describe, it, expect, vi, beforeEach } from 'vitest';
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TimeTrackingPage } from '../TimeTrackingPage';
import { useTimer } from '../../hooks/useTimer';
import { useTimeEntries } from '../../hooks/useTimeEntries';
import { detectCrossing } from '../../lib/timerCrossingDetector';
import type { TimeEntry } from '../../types';

Element.prototype.hasPointerCapture = vi.fn(() => false);

vi.mock('../../hooks/useTimer');
vi.mock('../../hooks/useTimeEntries');
vi.mock('../../lib/timerCrossingDetector');
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
  }),
  Toaster: () => null,
}));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
}

function setupTimerRunning(elapsed = 2557) {
  const now = new Date();
  const startTime = new Date(now.getTime() - elapsed * 1000);

  vi.mocked(useTimer).mockReturnValue({
    timerState: {
      isRunning: true,
      taskId: 42,
      taskName: 'Diseño API',
      startTime: startTime.toISOString(),
      elapsed,
      description: 'Revisión de endpoints',
    },
    isRunning: true,
    elapsed,
    start: vi.fn(),
    stop: vi.fn(),
    cancel: vi.fn(),
    updateStartTime: vi.fn(),
    updateDescription: vi.fn(),
    updateTask: vi.fn(),
  });

  vi.mocked(useTimeEntries).mockReturnValue({
    entries: [],
    loading: false,
    createEntry: vi.fn(),
    updateEntry: vi.fn(),
    deleteEntry: vi.fn(),
    splitEntry: vi.fn(),
    splitRunningTimer: vi.fn(),
    markSynced: vi.fn(),
    markUnsynced: vi.fn(),
    refresh: vi.fn(),
    getEntriesByDateRange: vi.fn(),
  });

  vi.mocked(detectCrossing).mockReturnValue({ crossed: false });
}

function setupTimerNotRunning(entries: TimeEntry[] = []) {
  vi.mocked(useTimer).mockReturnValue({
    timerState: null,
    isRunning: false,
    elapsed: 0,
    start: vi.fn(),
    stop: vi.fn(),
    cancel: vi.fn(),
    updateStartTime: vi.fn(),
    updateDescription: vi.fn(),
    updateTask: vi.fn(),
  });

  vi.mocked(useTimeEntries).mockReturnValue({
    entries,
    loading: false,
    createEntry: vi.fn(),
    updateEntry: vi.fn(),
    deleteEntry: vi.fn(),
    splitEntry: vi.fn(),
    splitRunningTimer: vi.fn(),
    markSynced: vi.fn(),
    markUnsynced: vi.fn(),
    refresh: vi.fn(),
    getEntriesByDateRange: vi.fn(),
  });

  vi.mocked(detectCrossing).mockReturnValue({ crossed: false });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('TimeTrackingPage — timer row in list', () => {
  it('shows TimerRow when timer is running and today is in the period', () => {
    setupTimerRunning(2557);
    renderWithProviders(<TimeTrackingPage />);

    // TimerRow should show the task name (appears in TimeTrackerBar AND TimerRow)
    const taskMatches = screen.getAllByText('Diseño API');
    expect(taskMatches.length).toBeGreaterThanOrEqual(2);
    // TimerRow should show "En curso" badge
    expect(screen.getByText('En curso')).toBeInTheDocument();
  });

  it('includes timer elapsed in period total', () => {
    setupTimerRunning(2557);
    renderWithProviders(<TimeTrackingPage />);

    // 2557 seconds = 00:42:37. It appears in TimeTrackerBar AND in period total.
    const matches = screen.getAllByText('00:42:37');
    expect(matches.length).toBeGreaterThanOrEqual(2);
  });

  it('does not show TimerRow when timer is not running', () => {
    setupTimerNotRunning();
    renderWithProviders(<TimeTrackingPage />);

    expect(screen.queryByText('Diseño API')).not.toBeInTheDocument();
    expect(screen.queryByText('En curso')).not.toBeInTheDocument();
  });

  it('shows task name in the page when timer is running', () => {
    setupTimerRunning(2557);
    renderWithProviders(<TimeTrackingPage />);

    // The task name appears in the TimeTrackerBar (disabled button) AND in the TimerRow
    const matches = screen.getAllByText('Diseño API');
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });
});
