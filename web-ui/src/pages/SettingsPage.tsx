import { useState, useEffect } from 'react';
import {
  Settings,
  Server,
  Database,
  User,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle,
  XCircle,
  Lightbulb,
  Clock,
  Bell,
  AlarmClock,
  Plus,
  Trash2,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { toast } from 'sonner';
import { dbConfig, wizardConfig, proposalConfig, scheduleConfig, remindersConfig } from '@/config/stores';
import type { StoredScheduleException } from '@/config/stores';
import { useNotificationPermission } from '@/hooks/useNotificationPermission';
import CopiasSection from '@/features/backup/CopiasSection';
import { showReminderNotification } from '@/lib/notifications';
import { useTestDbConnection } from '@/features/db-connection';
import { ImportEntriesCard } from '@/features/time-tracker/components/ImportEntriesCard';
import type { DbConfig } from '@/lib/types';

interface WizardConfig {
  usuario: string;
  tipoHora: string;
  fase: string;
}

interface ProposalConfig {
  thresholdHours: number;
}

interface ScheduleConfigState {
  defaultHours: Record<string, number>;
  startTime: string;
  exceptions: StoredScheduleException[];
}

interface ReminderConfigState {
  runningAlertEnabled: boolean;
  runningAlertMinutes: number;
  noTimerAlertEnabled: boolean;
  noTimerAlertMinutes: number;
}

const DEFAULT_SCHEDULE_HOURS: Record<string, number> = {
  mon: 8.25,
  tue: 8.25,
  wed: 8.25,
  thu: 8.25,
  fri: 7,
  sat: 0,
  sun: 0,
};

const DEFAULT_SCHEDULE_START = '09:00';

const DEFAULT_REMINDERS: ReminderConfigState = {
  runningAlertEnabled: true,
  runningAlertMinutes: 15,
  noTimerAlertEnabled: true,
  noTimerAlertMinutes: 30,
};

export function SettingsPage() {
  const [config, setConfig] = useState<DbConfig>({
    server: '',
    database: '',
    username: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [wizardCfg, setWizardCfg] = useState<WizardConfig>({
    usuario: '',
    tipoHora: '11',
    fase: '',
  });
  const [proposalCfg, setProposalCfg] = useState<ProposalConfig>({
    thresholdHours: 8,
  });
  const [scheduleCfg, setScheduleCfg] = useState<ScheduleConfigState>({
    defaultHours: DEFAULT_SCHEDULE_HOURS,
    startTime: DEFAULT_SCHEDULE_START,
    exceptions: [],
  });
  const [reminderCfg, setReminderCfg] = useState<ReminderConfigState>(DEFAULT_REMINDERS);

  const testMutation = useTestDbConnection();
  const notifications = useNotificationPermission();

  useEffect(() => {
    const saved = dbConfig.get();
    setConfig({
      server: saved?.server ?? '',
      database: saved?.database ?? '',
      username: saved?.username ?? '',
      password: saved?.password ?? '',
    });

    const savedWizard = wizardConfig.get();
    if (savedWizard) {
      setWizardCfg({
        usuario: savedWizard.usuario ?? '',
        tipoHora: savedWizard.tipoHora ?? '11',
        fase: savedWizard.fase ?? '',
      });
    }

    const savedProposal = proposalConfig.get();
    if (savedProposal) {
      setProposalCfg({
        thresholdHours: savedProposal.thresholdHours ?? 8,
      });
    }

    const savedSchedule = scheduleConfig.get();
    if (savedSchedule) {
      setScheduleCfg({
        defaultHours: savedSchedule.defaultHours ?? DEFAULT_SCHEDULE_HOURS,
        startTime: savedSchedule.startTime ?? DEFAULT_SCHEDULE_START,
        exceptions: savedSchedule.exceptions ?? [],
      });
    }

    const savedReminders = remindersConfig.get();
    if (savedReminders) {
      setReminderCfg({
        runningAlertEnabled:
          savedReminders.runningAlertEnabled ?? DEFAULT_REMINDERS.runningAlertEnabled,
        runningAlertMinutes:
          savedReminders.runningAlertMinutes ?? DEFAULT_REMINDERS.runningAlertMinutes,
        noTimerAlertEnabled:
          savedReminders.noTimerAlertEnabled ?? DEFAULT_REMINDERS.noTimerAlertEnabled,
        noTimerAlertMinutes:
          savedReminders.noTimerAlertMinutes ?? DEFAULT_REMINDERS.noTimerAlertMinutes,
      });
    }
  }, []);

  const handleSave = () => {
    dbConfig.set({
      server: config.server,
      database: config.database,
      username: config.username,
      password: config.password || '',
    });
    toast.success('Configuración guardada', {
      description: 'Los datos de conexión se han guardado correctamente.',
    });
  };

  const handleReset = () => {
    const saved = dbConfig.get();
    setConfig({
      server: saved?.server ?? '',
      database: saved?.database ?? '',
      username: saved?.username ?? '',
      password: saved?.password ?? '',
    });
    toast.info('Restablecido', {
      description: 'Se han restablecido los valores guardados.',
    });
  };

  const handleWizardSave = () => {
    wizardConfig.set({
      usuario: wizardCfg.usuario,
      tipoHora: wizardCfg.tipoHora,
    });
    toast.success('Preferencias guardadas', {
      description: 'Los datos de importación se han guardado correctamente.',
    });
  };

  const handleWizardReset = () => {
    const saved = wizardConfig.get();
    setWizardCfg({
      usuario: saved?.usuario ?? '',
      tipoHora: saved?.tipoHora ?? '11',
      fase: saved?.fase ?? '',
    });
    toast.info('Restablecido', {
      description: 'Se han restablecido las preferencias de importación.',
    });
  };

  const handleProposalSave = () => {
    proposalConfig.set({
      thresholdHours: proposalCfg.thresholdHours,
    });
    toast.success('Umbral guardado', {
      description: 'El umbral de horas para propuestas se ha guardado correctamente.',
    });
  };

  const handleProposalReset = () => {
    const saved = proposalConfig.get();
    setProposalCfg({
      thresholdHours: saved?.thresholdHours ?? 8,
    });
    toast.info('Restablecido', {
      description: 'Se ha restablecido el umbral de horas para propuestas.',
    });
  };

  const handleScheduleSave = () => {
    scheduleConfig.set({
      defaultHours: scheduleCfg.defaultHours,
      startTime: scheduleCfg.startTime,
      exceptions: scheduleCfg.exceptions,
    });
    toast.success('Horario guardado', {
      description: 'La configuración de horario laboral se ha guardado correctamente.',
    });
  };

  const handleScheduleReset = () => {
    const saved = scheduleConfig.get();
    setScheduleCfg({
      defaultHours: saved?.defaultHours ?? DEFAULT_SCHEDULE_HOURS,
      startTime: saved?.startTime ?? DEFAULT_SCHEDULE_START,
      exceptions: saved?.exceptions ?? [],
    });
    toast.info('Restablecido', {
      description: 'Se ha restablecido el horario laboral.',
    });
  };

  const handleRemindersSave = () => {
    remindersConfig.set({
      runningAlertEnabled: reminderCfg.runningAlertEnabled,
      runningAlertMinutes: reminderCfg.runningAlertMinutes,
      noTimerAlertEnabled: reminderCfg.noTimerAlertEnabled,
      noTimerAlertMinutes: reminderCfg.noTimerAlertMinutes,
    });
    toast.success('Recordatorios guardados', {
      description: 'Los avisos del timer se han guardado correctamente.',
    });
  };

  const handleRemindersReset = () => {
    const saved = remindersConfig.get();
    setReminderCfg({
      runningAlertEnabled:
        saved?.runningAlertEnabled ?? DEFAULT_REMINDERS.runningAlertEnabled,
      runningAlertMinutes:
        saved?.runningAlertMinutes ?? DEFAULT_REMINDERS.runningAlertMinutes,
      noTimerAlertEnabled: saved?.noTimerAlertEnabled ?? DEFAULT_REMINDERS.noTimerAlertEnabled,
      noTimerAlertMinutes: saved?.noTimerAlertMinutes ?? DEFAULT_REMINDERS.noTimerAlertMinutes,
    });
    toast.info('Restablecido', {
      description: 'Se han restablecido los recordatorios.',
    });
  };

  const handleNotificationsEnable = () => {
    void notifications.request();
  };

  const handleNotificationsTest = async () => {
    const shown = await showReminderNotification({
      title: 'Prueba de recordatorio',
      body: 'Si ves esto, los avisos del timer van a llegar aunque la app esté de fondo.',
      tag: 'timer-test',
    });

    if (shown) {
      toast.success('Notificación enviada', {
        description: 'Debería aparecerte ahora, aunque esta pestaña esté de fondo.',
      });
      return;
    }

    toast.error('No se pudo enviar', {
      description: 'Revisá el permiso de notificaciones de este sitio.',
    });
  };

  const notificationsStatus = (() => {
    switch (notifications.support) {
      case 'granted':
        return { label: 'Concedidas', hint: 'Los recordatorios llegan aunque la app esté de fondo.' };
      case 'denied':
        return {
          label: 'Bloqueadas',
          hint: 'Desbloquealas desde el candado de la barra de direcciones y recargá la página.',
        };
      case 'default':
        return {
          label: 'Sin pedir',
          hint: 'Con la app de fondo un toast no se ve: hace falta el permiso para que el aviso te llegue.',
        };
      default:
        return { label: 'No soportadas', hint: 'Este navegador no expone la API de notificaciones.' };
    }
  })();

  const addException = () => {
    setScheduleCfg({
      ...scheduleCfg,
      exceptions: [
        ...scheduleCfg.exceptions,
        { start: '', end: '', dailyHours: 7 },
      ],
    });
  };

  const removeException = (index: number) => {
    setScheduleCfg({
      ...scheduleCfg,
      exceptions: scheduleCfg.exceptions.filter((_, i) => i !== index),
    });
  };

  const updateException = (index: number, field: keyof StoredScheduleException, value: string | number) => {
    const updated = [...scheduleCfg.exceptions];
    updated[index] = { ...updated[index], [field]: value };
    setScheduleCfg({ ...scheduleCfg, exceptions: updated });
  };

  const handleTest = async () => {
    if (!config.server || !config.database || !config.username) {
      toast.error('Faltan campos', {
        description: 'Por favor completa servidor, base de datos y usuario.',
      });
      return;
    }

    try {
      const result = await testMutation.mutateAsync({
        server: config.server,
        database: config.database,
        username: config.username,
        password: config.password || '',
      });
      toast.success('Conexión exitosa', {
        description: result.message,
      });
    } catch (error: any) {
      toast.error('Error de conexión', {
        description: error.message || 'No se pudo conectar a la base de datos.',
      });
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold mb-6 flex items-center gap-2">
          <Settings className="w-6 h-6" />
          Configuración
        </h1>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="w-5 h-5" />
              Conexión a Base de Datos
            </CardTitle>
            <CardDescription>
              Configura los parámetros de conexión a SQL Server para ejecutar consultas directas.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="server">Servidor</Label>
                <div className="relative">
                  <Server className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="server"
                    placeholder="localhost\SQLEXPRESS"
                    value={config.server}
                    onChange={(e) => setConfig({ ...config, server: e.target.value })}
                    className="pl-10"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="database">Base de Datos</Label>
                <div className="relative">
                  <Database className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="database"
                    placeholder="TiemposDB"
                    value={config.database}
                    onChange={(e) => setConfig({ ...config, database: e.target.value })}
                    className="pl-10"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="username">Usuario</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="username"
                    placeholder="sa"
                    value={config.username}
                    onChange={(e) => setConfig({ ...config, username: e.target.value })}
                    className="pl-10"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Contraseña</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={config.password}
                    onChange={(e) => setConfig({ ...config, password: e.target.value })}
                    className="pl-10 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                onClick={handleTest}
                disabled={testMutation.isPending}
              >
                {testMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Probando...
                  </>
                ) : (
                  'Probar Conexión'
                )}
              </Button>
              <Button variant="outline" onClick={handleSave}>
                Guardar
              </Button>
              <Button variant="ghost" onClick={handleReset}>
                Restablecer
              </Button>
            </div>

              {testMutation.isSuccess && (
                <Alert variant="default">
                  <CheckCircle className="w-4 h-4" />
                  <AlertTitle>Conexión exitosa</AlertTitle>
                  <AlertDescription>
                    {testMutation.data?.message}
                  </AlertDescription>
                </Alert>
              )}

              {testMutation.isError && (
                <Alert variant="destructive">
                  <XCircle className="w-4 h-4" />
                  <AlertTitle>Error de conexión</AlertTitle>
                  <AlertDescription>
                    {(testMutation.error as Error)?.message || 'Error desconocido'}
                  </AlertDescription>
                </Alert>
              )}
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5" />
              Preferencias de Importación
            </CardTitle>
            <CardDescription>
              Configura los datos que se aplican al generar SQL de tiempos.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="wizard-usuario">Usuario</Label>
                <Input
                  id="wizard-usuario"
                  placeholder="MG01"
                  value={wizardCfg.usuario}
                  onChange={(e) => setWizardCfg({ ...wizardCfg, usuario: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="wizard-tipoHora">Tipo de Hora</Label>
                <Input
                  id="wizard-tipoHora"
                  type="number"
                  placeholder="11"
                  value={wizardCfg.tipoHora}
                  onChange={(e) => setWizardCfg({ ...wizardCfg, tipoHora: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="wizard-fase">Fase</Label>
                <Input
                  id="wizard-fase"
                  value={wizardCfg.fase || '—'}
                  readOnly
                  disabled
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={handleWizardSave}>
                Guardar
              </Button>
              <Button variant="ghost" onClick={handleWizardReset}>
                Restablecer
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="w-5 h-5" />
              Detección de Propuestas
            </CardTitle>
            <CardDescription>
              Configura el umbral para detectar tareas nuevas en entradas genéricas.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="proposal-threshold">Umbral de horas para propuestas</Label>
              <Input
                id="proposal-threshold"
                type="number"
                min={1}
                max={100}
                placeholder="8"
                value={proposalCfg.thresholdHours}
                onChange={(e) => {
                  const value = parseInt(e.target.value, 10);
                  if (!isNaN(value)) {
                    setProposalCfg({ thresholdHours: Math.min(100, Math.max(1, value)) });
                  }
                }}
              />
              <p className="text-sm text-muted-foreground">
                Las descripciones con más de N horas en tareas genéricas se propondrán como tareas nuevas
              </p>
            </div>

            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={handleProposalSave}>
                Guardar
              </Button>
              <Button variant="ghost" onClick={handleProposalReset}>
                Restablecer
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Horario Laboral
            </CardTitle>
            <CardDescription>
              Configura las horas diarias por día y las excepciones de horario (jornada intensiva, vacaciones, etc.).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <h4 className="text-sm font-medium mb-3">Hora de entrada</h4>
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
                      setScheduleCfg({ ...scheduleCfg, startTime: e.target.value });
                    }
                  }}
                />
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                Desde acá se cuenta el aviso de "no arrancaste el timer".
              </p>
            </div>

            <div>
              <h4 className="text-sm font-medium mb-3">Horas por día (default)</h4>
              <div className="grid grid-cols-7 gap-2">
                {[
                  { key: 'mon', label: 'Lun' },
                  { key: 'tue', label: 'Mar' },
                  { key: 'wed', label: 'Mié' },
                  { key: 'thu', label: 'Jue' },
                  { key: 'fri', label: 'Vie' },
                  { key: 'sat', label: 'Sáb' },
                  { key: 'sun', label: 'Dom' },
                ].map(({ key, label }) => (
                  <div key={key} className="space-y-1">
                    <Label className="text-xs text-muted-foreground">{label}</Label>
                    <Input
                      type="number"
                      min={0}
                      max={24}
                      step={0.25}
                      value={scheduleCfg.defaultHours[key] ?? 0}
                      onChange={(e) => {
                        const value = parseFloat(e.target.value);
                        if (!isNaN(value)) {
                          setScheduleCfg({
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

            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-medium">Excepciones de horario</h4>
                <Button variant="outline" size="sm" onClick={addException}>
                  <Plus className="w-4 h-4 mr-1" />
                  Agregar
                </Button>
              </div>
              {scheduleCfg.exceptions.length === 0 ? (
                <p className="text-sm text-muted-foreground">No hay excepciones configuradas.</p>
              ) : (
                <div className="space-y-3">
                  {scheduleCfg.exceptions.map((exception, index) => (
                    <div key={index} className="flex items-end gap-2">
                      <div className="space-y-1 flex-1">
                        <Label className="text-xs text-muted-foreground">Desde</Label>
                        <Input
                          type="date"
                          value={exception.start}
                          onChange={(e) => updateException(index, 'start', e.target.value)}
                        />
                      </div>
                      <div className="space-y-1 flex-1">
                        <Label className="text-xs text-muted-foreground">Hasta</Label>
                        <Input
                          type="date"
                          value={exception.end}
                          onChange={(e) => updateException(index, 'end', e.target.value)}
                        />
                      </div>
                      <div className="space-y-1 w-24">
                        <Label className="text-xs text-muted-foreground">Horas/día</Label>
                        <Input
                          type="number"
                          min={0}
                          max={24}
                          step={0.25}
                          value={exception.dailyHours}
                          onChange={(e) => {
                            const value = parseFloat(e.target.value);
                            if (!isNaN(value)) {
                              updateException(index, 'dailyHours', Math.min(24, Math.max(0, value)));
                            }
                          }}
                        />
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => removeException(index)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={handleScheduleSave}>
                Guardar
              </Button>
              <Button variant="ghost" onClick={handleScheduleReset}>
                Restablecer
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlarmClock className="w-5 h-5" />
              Recordatorios
            </CardTitle>
            <CardDescription>
              Dos avisos distintos: uno controla que el registro siga siendo cierto
              mientras el timer corre, y el otro reclama cuando no hay ningún timer
              corriendo.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Switch
                  id="reminder-running-enabled"
                  checked={reminderCfg.runningAlertEnabled}
                  onCheckedChange={(checked) =>
                    setReminderCfg({ ...reminderCfg, runningAlertEnabled: checked })
                  }
                />
                <Label htmlFor="reminder-running-enabled" className="cursor-pointer">
                  Avisar mientras el timer sigue corriendo
                </Label>
              </div>
              <div className="space-y-2 pl-11">
                <Label htmlFor="reminder-running-minutes" className="text-sm">
                  Cada cuántos minutos
                </Label>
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
                      setReminderCfg({
                        ...reminderCfg,
                        runningAlertMinutes: Math.min(480, Math.max(1, value)),
                      });
                    }
                  }}
                  className="w-32"
                />
                <p className="text-sm text-muted-foreground">
                  Se repite cada vez que se cumple otro múltiplo de este valor.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Switch
                  id="reminder-no-timer-enabled"
                  checked={reminderCfg.noTimerAlertEnabled}
                  onCheckedChange={(checked) =>
                    setReminderCfg({ ...reminderCfg, noTimerAlertEnabled: checked })
                  }
                />
                <Label htmlFor="reminder-no-timer-enabled" className="cursor-pointer">
                  Avisar cuando no hay ningún timer corriendo
                </Label>
              </div>
              <div className="space-y-2 pl-11">
                <Label htmlFor="reminder-no-timer-minutes" className="text-sm">
                  Minutos después de la hora de entrada
                </Label>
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
                      setReminderCfg({
                        ...reminderCfg,
                        noTimerAlertMinutes: Math.min(480, Math.max(1, value)),
                      });
                    }
                  }}
                  className="w-32"
                />
                <p className="text-sm text-muted-foreground">
                  Sólo avisa en días laborables, y deja de hacerlo cuando ya
                  registraste las horas del objetivo del día.
                </p>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={handleRemindersSave}>
                Guardar
              </Button>
              <Button variant="ghost" onClick={handleRemindersReset}>
                Restablecer
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="mt-6">
          <ImportEntriesCard />
        </div>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="w-5 h-5" />
              Notificaciones
            </CardTitle>
            <CardDescription>
              Con la app de fondo un aviso dentro de la página no se ve. Para que
              el recordatorio te llegue igual hace falta el permiso del navegador.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Estado:</span>
              <span className="text-sm font-medium">{notificationsStatus.label}</span>
            </div>
            <p className="text-sm text-muted-foreground">{notificationsStatus.hint}</p>

            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                onClick={handleNotificationsEnable}
                disabled={
                  notifications.support === 'granted' ||
                  notifications.support === 'unsupported'
                }
              >
                Activar notificaciones
              </Button>
              <Button
                variant="ghost"
                onClick={() => void handleNotificationsTest()}
                disabled={notifications.support !== 'granted'}
              >
                Enviar de prueba
              </Button>
            </div>
          </CardContent>
        </Card>

        <CopiasSection />
      </div>
    </div>
  );
}
