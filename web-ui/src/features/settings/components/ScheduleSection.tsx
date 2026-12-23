import { Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ScheduleConfigState } from '../hooks/useSettingsForms';

interface ScheduleSectionProps {
  scheduleCfg: ScheduleConfigState;
  onScheduleChange: (value: ScheduleConfigState) => void;
  onSave: () => void;
  onReset: () => void;
}

const DAYS = [
  { key: 'mon', label: 'Lun' },
  { key: 'tue', label: 'Mar' },
  { key: 'wed', label: 'Mié' },
  { key: 'thu', label: 'Jue' },
  { key: 'fri', label: 'Vie' },
  { key: 'sat', label: 'Sáb' },
  { key: 'sun', label: 'Dom' },
];

export function ScheduleSection({
  scheduleCfg,
  onScheduleChange,
  onSave,
  onReset,
}: ScheduleSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="w-5 h-5" />
          Horario Laboral
        </CardTitle>
        <CardDescription>
          Configura las horas diarias por día y las excepciones de horario (jornada intensiva,
          jornadas especiales, etc.).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-start md:gap-6">
          <div className="space-y-1">
            <h4 className="text-sm font-medium">Hora de entrada</h4>
            <p className="text-sm text-muted-foreground">
              Desde acá se cuenta el aviso de "no arrancaste el timer".
            </p>
          </div>
          <div className="w-32 space-y-1">
            <Label className="text-xs text-muted-foreground" htmlFor="schedule-start">
              Entrada
            </Label>
            <Input
              id="schedule-start"
              type="time"
              value={scheduleCfg.startTime}
              onChange={(e) => {
                // Vaciar el campo dejaría el aviso mudo sin explicación.
                if (e.target.value) {
                  onScheduleChange({ ...scheduleCfg, startTime: e.target.value });
                }
              }}
            />
          </div>
        </div>

        <div>
          <h4 className="text-sm font-medium mb-3">Horas por día (default)</h4>
          <div id="schedule-days" tabIndex={-1} className="grid grid-cols-4 sm:grid-cols-7 gap-2">
            {DAYS.map(({ key, label }) => (
              <div key={key} className="space-y-1">
                <Label htmlFor={`schedule-${key}`} className="text-xs text-muted-foreground">
                  {label}
                </Label>
                <Input
                  id={`schedule-${key}`}
                  type="number"
                  min={0}
                  max={24}
                  step={0.25}
                  value={scheduleCfg.defaultHours[key] ?? 0}
                  onChange={(e) => {
                    const value = parseFloat(e.target.value);
                    if (!isNaN(value)) {
                      onScheduleChange({
                        ...scheduleCfg,
                        defaultHours: {
                          ...scheduleCfg.defaultHours,
                          [key]: Math.min(24, Math.max(0, value)),
                        },
                      });
                    }
                  }}
                />
              </div>
            ))}
          </div>
        </div>

        <div id="schedule-exceptions" tabIndex={-1}>
          <h4 className="text-sm font-medium mb-3">Excepciones de horario</h4>
          <p className="text-sm text-muted-foreground">
            Los festivos, la jornada intensiva y las jornadas especiales se editan en el{' '}
            <Link
              id="schedule-calendar-link"
              to="/calendario-laboral"
              className="underline underline-offset-4 hover:text-foreground"
            >
              Calendario laboral
            </Link>
            , que es la única pantalla que los escribe.
          </p>
        </div>

        <div className="flex gap-2 pt-2">
          <Button variant="outline" onClick={onSave}>
            Guardar
          </Button>
          <Button variant="ghost" onClick={onReset}>
            Restablecer
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
