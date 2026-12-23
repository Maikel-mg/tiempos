import { AlarmClock } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { ReminderConfigState } from '../hooks/useSettingsForms';

interface RemindersSectionProps {
  reminderCfg: ReminderConfigState;
  onReminderChange: (value: ReminderConfigState) => void;
  onSave: () => void;
  onReset: () => void;
}

export function RemindersSection({
  reminderCfg,
  onReminderChange,
  onSave,
  onReset,
}: RemindersSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlarmClock className="w-5 h-5" />
          Recordatorios
        </CardTitle>
        <CardDescription>
          Dos avisos distintos: uno controla que el registro siga siendo cierto mientras el timer
          corre, y el otro reclama cuando no hay ningún timer corriendo.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4 rounded-lg border border-border/60 p-4">
          <div className="flex items-center gap-3">
            <Switch
              id="reminder-running-enabled"
              checked={reminderCfg.runningAlertEnabled}
              onCheckedChange={(checked) =>
                onReminderChange({ ...reminderCfg, runningAlertEnabled: checked })
              }
            />
            <Label htmlFor="reminder-running-enabled" className="cursor-pointer">
              Avisar mientras el timer sigue corriendo
            </Label>
          </div>
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-start md:gap-6">
            <div className="space-y-1">
              <Label htmlFor="reminder-running-minutes" className="text-sm">
                Cada cuántos minutos
              </Label>
              <p className="text-sm text-muted-foreground">
                Se repite cada vez que se cumple otro múltiplo de este valor.
              </p>
            </div>
            <Input
              id="reminder-running-minutes"
              type="number"
              min={1}
              max={480}
              value={reminderCfg.runningAlertMinutes}
              disabled={!reminderCfg.runningAlertEnabled}
              onChange={(e) => {
                const value = parseInt(e.target.value, 10);
                if (!isNaN(value)) {
                  onReminderChange({
                    ...reminderCfg,
                    runningAlertMinutes: Math.min(480, Math.max(1, value)),
                  });
                }
              }}
              className="w-32"
            />
          </div>
        </div>

        <div className="space-y-4 rounded-lg border border-border/60 p-4">
          <div className="flex items-center gap-3">
            <Switch
              id="reminder-no-timer-enabled"
              checked={reminderCfg.noTimerAlertEnabled}
              onCheckedChange={(checked) =>
                onReminderChange({ ...reminderCfg, noTimerAlertEnabled: checked })
              }
            />
            <Label htmlFor="reminder-no-timer-enabled" className="cursor-pointer">
              Avisar cuando no hay ningún timer corriendo
            </Label>
          </div>
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-start md:gap-6">
            <div className="space-y-1">
              <Label htmlFor="reminder-no-timer-minutes" className="text-sm">
                Minutos después de la hora de entrada
              </Label>
              <p className="text-sm text-muted-foreground">
                Sólo avisa en días laborables, y deja de hacerlo cuando ya registraste las horas del
                objetivo del día.
              </p>
            </div>
            <Input
              id="reminder-no-timer-minutes"
              type="number"
              min={1}
              max={480}
              value={reminderCfg.noTimerAlertMinutes}
              disabled={!reminderCfg.noTimerAlertEnabled}
              onChange={(e) => {
                const value = parseInt(e.target.value, 10);
                if (!isNaN(value)) {
                  onReminderChange({
                    ...reminderCfg,
                    noTimerAlertMinutes: Math.min(480, Math.max(1, value)),
                  });
                }
              }}
              className="w-32"
            />
          </div>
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
