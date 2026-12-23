import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import {
  dbConfig,
  wizardConfig,
  proposalConfig,
  scheduleConfig,
  remindersConfig,
} from '@/config/stores';
import { useTestDbConnection } from '@/features/db-connection';
import type { DbConfig } from '@/lib/types';
import type { SettingsSectionId } from '../lib/settings-sections';

export interface WizardConfigState {
  usuario: string;
  tipoHora: string;
  fase: string;
}

export interface ProposalConfigState {
  thresholdHours: number;
}

export interface ScheduleConfigState {
  defaultHours: Record<string, number>;
  startTime: string;
}

export interface ReminderConfigState {
  runningAlertEnabled: boolean;
  runningAlertMinutes: number;
  noTimerAlertEnabled: boolean;
  noTimerAlertMinutes: number;
}

export type TestDbConnectionResult = ReturnType<typeof useTestDbConnection>;

export const DEFAULT_SCHEDULE_HOURS: Record<string, number> = {
  mon: 8.25,
  tue: 8.25,
  wed: 8.25,
  thu: 8.25,
  fri: 7,
  sat: 0,
  sun: 0,
};

export const DEFAULT_SCHEDULE_START = '09:00';

export const DEFAULT_REMINDERS: ReminderConfigState = {
  runningAlertEnabled: true,
  runningAlertMinutes: 15,
  noTimerAlertEnabled: true,
  noTimerAlertMinutes: 30,
};

const readDb = (saved = dbConfig.get()): DbConfig => ({
  server: saved?.server ?? '',
  database: saved?.database ?? '',
  username: saved?.username ?? '',
  password: saved?.password ?? '',
});

const readWizard = (saved = wizardConfig.get()): WizardConfigState => ({
  usuario: saved?.usuario ?? '',
  tipoHora: saved?.tipoHora ?? '11',
  fase: saved?.fase ?? '',
});

const readProposal = (saved = proposalConfig.get()): ProposalConfigState => ({
  thresholdHours: saved?.thresholdHours ?? 8,
});

const readSchedule = (saved = scheduleConfig.get()): ScheduleConfigState => ({
  defaultHours: saved?.defaultHours ?? DEFAULT_SCHEDULE_HOURS,
  startTime: saved?.startTime ?? DEFAULT_SCHEDULE_START,
});

const readReminders = (saved = remindersConfig.get()): ReminderConfigState => ({
  runningAlertEnabled: saved?.runningAlertEnabled ?? DEFAULT_REMINDERS.runningAlertEnabled,
  runningAlertMinutes: saved?.runningAlertMinutes ?? DEFAULT_REMINDERS.runningAlertMinutes,
  noTimerAlertEnabled: saved?.noTimerAlertEnabled ?? DEFAULT_REMINDERS.noTimerAlertEnabled,
  noTimerAlertMinutes: saved?.noTimerAlertMinutes ?? DEFAULT_REMINDERS.noTimerAlertMinutes,
});

export function useSettingsForms() {
  const [config, setConfig] = useState<DbConfig>({
    server: '',
    database: '',
    username: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [wizardCfg, setWizardCfg] = useState<WizardConfigState>({
    usuario: '',
    tipoHora: '11',
    fase: '',
  });
  const [proposalCfg, setProposalCfg] = useState<ProposalConfigState>({ thresholdHours: 8 });
  const [scheduleCfg, setScheduleCfg] = useState<ScheduleConfigState>({
    defaultHours: DEFAULT_SCHEDULE_HOURS,
    startTime: DEFAULT_SCHEDULE_START,
  });
  const [reminderCfg, setReminderCfg] = useState<ReminderConfigState>(DEFAULT_REMINDERS);
  const [loaded, setLoaded] = useState(false);
  // Fuerza un render tras guardar: los stores no notifican y el estado sucio
  // se recalcula contra el valor guardado.
  const [, setSaveCount] = useState(0);
  const markSaved = () => setSaveCount((count) => count + 1);

  const testMutation = useTestDbConnection();

  useEffect(() => {
    setConfig(readDb());
    setWizardCfg(readWizard());
    setProposalCfg(readProposal());
    setScheduleCfg(readSchedule());
    setReminderCfg(readReminders());
    setLoaded(true);
  }, []);

  const handleSave = () => {
    dbConfig.set({
      server: config.server,
      database: config.database,
      username: config.username,
      password: config.password || '',
    });
    markSaved();
    toast.success('Configuración guardada', {
      description: 'Los datos de conexión se han guardado correctamente.',
    });
  };

  const handleReset = () => {
    setConfig(readDb());
    toast.info('Restablecido', {
      description: 'Se han restablecido los valores guardados.',
    });
  };

  const handleWizardSave = () => {
    wizardConfig.set({ usuario: wizardCfg.usuario, tipoHora: wizardCfg.tipoHora });
    markSaved();
    toast.success('Preferencias guardadas', {
      description: 'Los datos de importación se han guardado correctamente.',
    });
  };

  const handleWizardReset = () => {
    setWizardCfg(readWizard());
    toast.info('Restablecido', {
      description: 'Se han restablecido las preferencias de importación.',
    });
  };

  const handleProposalSave = () => {
    proposalConfig.set({ thresholdHours: proposalCfg.thresholdHours });
    markSaved();
    toast.success('Umbral guardado', {
      description: 'El umbral de horas para propuestas se ha guardado correctamente.',
    });
  };

  const handleProposalReset = () => {
    setProposalCfg(readProposal());
    toast.info('Restablecido', {
      description: 'Se ha restablecido el umbral de horas para propuestas.',
    });
  };

  const handleScheduleSave = () => {
    // Las excepciones no se escriben desde aquí: son del Calendario laboral.
    scheduleConfig.set({
      defaultHours: scheduleCfg.defaultHours,
      startTime: scheduleCfg.startTime,
    });
    markSaved();
    toast.success('Horario guardado', {
      description: 'La configuración de horario laboral se ha guardado correctamente.',
    });
  };

  const handleScheduleReset = () => {
    setScheduleCfg(readSchedule());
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
    markSaved();
    toast.success('Recordatorios guardados', {
      description: 'Los avisos del timer se han guardado correctamente.',
    });
  };

  const handleRemindersReset = () => {
    setReminderCfg(readReminders());
    toast.info('Restablecido', {
      description: 'Se han restablecido los recordatorios.',
    });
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

  const dirtyBySection: Partial<Record<SettingsSectionId, boolean>> = {};
  if (loaded) {
    const savedDb = readDb();
    dirtyBySection.conexion =
      config.server !== savedDb.server ||
      config.database !== savedDb.database ||
      config.username !== savedDb.username ||
      (config.password ?? '') !== savedDb.password;

    const savedWizard = readWizard();
    dirtyBySection.preferencias =
      wizardCfg.usuario !== savedWizard.usuario ||
      wizardCfg.tipoHora !== savedWizard.tipoHora;

    const savedProposal = readProposal();
    dirtyBySection.propuestas =
      proposalCfg.thresholdHours !== savedProposal.thresholdHours;

    const savedSchedule = readSchedule();
    dirtyBySection.horario =
      scheduleCfg.startTime !== savedSchedule.startTime ||
      Object.keys(DEFAULT_SCHEDULE_HOURS).some(
        (key) =>
          (scheduleCfg.defaultHours[key] ?? 0) !== (savedSchedule.defaultHours[key] ?? 0),
      );

    const savedReminders = readReminders();
    dirtyBySection.recordatorios =
      reminderCfg.runningAlertEnabled !== savedReminders.runningAlertEnabled ||
      reminderCfg.runningAlertMinutes !== savedReminders.runningAlertMinutes ||
      reminderCfg.noTimerAlertEnabled !== savedReminders.noTimerAlertEnabled ||
      reminderCfg.noTimerAlertMinutes !== savedReminders.noTimerAlertMinutes;
  }

  const isDirtyFor = (sectionId: SettingsSectionId): boolean =>
    Boolean(dirtyBySection[sectionId]);

  /** Descarta el borrador de una sección de guardado explícito sin toast. */
  const discardDraft = (sectionId: SettingsSectionId): void => {
    switch (sectionId) {
      case 'conexion':
        setConfig(readDb());
        break;
      case 'preferencias':
        setWizardCfg(readWizard());
        break;
      case 'propuestas':
        setProposalCfg(readProposal());
        break;
      case 'horario':
        setScheduleCfg(readSchedule());
        break;
      case 'recordatorios':
        setReminderCfg(readReminders());
        break;
      default:
        break;
    }
  };

  return {
    config,
    setConfig,
    showPassword,
    setShowPassword,
    wizardCfg,
    setWizardCfg,
    proposalCfg,
    setProposalCfg,
    scheduleCfg,
    setScheduleCfg,
    reminderCfg,
    setReminderCfg,
    testMutation,
    handleSave,
    handleReset,
    handleWizardSave,
    handleWizardReset,
    handleProposalSave,
    handleProposalReset,
    handleScheduleSave,
    handleScheduleReset,
    handleRemindersSave,
    handleRemindersReset,
    handleTest,
    isDirtyFor,
    discardDraft,
  };
}
