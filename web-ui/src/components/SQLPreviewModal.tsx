import { useState, useEffect, useCallback } from 'react';
import { Copy, Play, Loader2, Check, AlertCircle, Calendar, Clock, Flag, Edit2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { formatISOToSQLDate, isValidDDMMYYYY } from '@/lib/sql-utils';
import { SinFasesSelector } from './SinFasesSelector';
import { apiClient } from '@/lib/api/client';
import type { Project } from '@/features/projects/types';
import type { CreateProcessDTO } from '@/features/process-management/types';
import { dbConfig } from '@/config/stores';
import { estimateHoursForRange } from '@/features/time-tracker/lib/schedule';

export interface SQLPreviewModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    taskData?: any;
    config: {
        usuario: string;
        fase: string;
    } | null;
    fases?: Array<{ id: string; label: string }>;
    selectedProject?: Project | null;
    /**
     * Alta sin proyecto ni fase: se eligen contra la BD real cuando se crea la tarea
     * más adelante. Sin conexión esas listas no existen, así que no se piden.
     */
    sinFase?: boolean;
    /**
     * Fase ya conocida (duplicar una tarea existente): se muestra en solo lectura y
     * se puede cambiar con el selector de proyecto y fase.
     */
    lockedFase?: { id: string; label: string } | null;
    title?: string;
    onExecute?: (dto: CreateProcessDTO) => void;
    isExecuting?: boolean;
    executeResult?: any;
}

/** Normaliza dd/mm/aaaa o ISO a dd/mm/aaaa, que es lo que espera el DTO. */
function toDDMM(dateStr: string | undefined | null): string {
    if (!dateStr) return '';
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(dateStr)) return dateStr;
    return formatISOToSQLDate(dateStr);
}

/** dd/mm/aaaa -> aaaa-mm-dd, el valor que consume el input nativo de fecha. */
function toISO(dateStr: string | undefined | null): string {
    const ddmm = toDDMM(dateStr);
    return /^\d{2}\/\d{2}\/\d{4}$/.test(ddmm)
        ? `${ddmm.slice(6)}-${ddmm.slice(3, 5)}-${ddmm.slice(0, 2)}`
        : '';
}

/** Minutos propuestos para un rango, según el calendario laboral configurado. */
function estimateMinutes(fechaInicio: string, fechaFin: string): number {
    return Math.round(estimateHoursForRange(toISO(fechaInicio), toISO(fechaFin)) * 60);
}

function buildDTOFromTask(task: any, config: { usuario: string; fase: string } | null): CreateProcessDTO {
    return {
        nombre: task.nombre || '',
        fechaInicio: task.fechaInicio || '',
        fechaFin: task.fechaFin || '',
        fechaEstimacion: task.fechaEstimacion || '',
        minutos: task.minutos || 0,
        usuario: task.usuario || config?.usuario || '',
        fase: task.fase || config?.fase || '',
    };
}

export function SQLPreviewModal({ 
    open, 
    onOpenChange, 
    taskData,
    config,
    fases,
    title = 'Vista Previa SQL',
    onExecute,
    isExecuting = false,
    executeResult = null,
    selectedProject,
    sinFase,
    lockedFase,
}: SQLPreviewModalProps) {
    const [copied, setCopied] = useState(false);
    const [pickFase, setPickFase] = useState(false);
    const [editedTask, setEditedTask] = useState<any>(null);
    const [previewSql, setPreviewSql] = useState<string>('');
    const [isLoadingPreview, setIsLoadingPreview] = useState(false);

    // Initialize edited task when modal opens or taskData changes
    useEffect(() => {
        if (open) {
            setPickFase(false);
            const propuesta = (task: any) =>
                task.minutos > 0
                    ? task
                    : { ...task, minutos: estimateMinutes(task.fechaInicio, task.fechaFin) };

            if (taskData) {
                setEditedTask(propuesta({
                    nombre: taskData.name || taskData.nombre,
                    fechaInicio: toDDMM(taskData.fechaInicio),
                    fechaFin: toDDMM(taskData.fechaFin),
                    fechaEstimacion: toDDMM(taskData.fechaEstimacion),
                    minutos: taskData.totalMinutes || taskData.minutos || 0,
                    usuario: config?.usuario || '',
                    fase: lockedFase?.id ?? (fases ? config?.fase || '' : '')  // No pre-fill fase in sin-fases mode
                }));
            } else {
                // Initialize with defaults when taskData is null/undefined
                const today = new Date();
                const formatDate = (date: Date): string => {
                    const day = date.getDate().toString().padStart(2, '0');
                    const month = (date.getMonth() + 1).toString().padStart(2, '0');
                    const year = date.getFullYear();
                    return `${day}/${month}/${year}`;
                };
                const nextWeek = new Date(today);
                nextWeek.setDate(today.getDate() + 7);
                setEditedTask(propuesta({
                    nombre: '',
                    fechaInicio: formatDate(today),
                    fechaFin: formatDate(nextWeek),
                    fechaEstimacion: formatDate(today),
                    minutos: 0,
                    usuario: config?.usuario || '',
                    fase: lockedFase?.id ?? (fases ? config?.fase || '' : '')  // No pre-fill fase in sin-fases mode
                }));
            }
        }
    }, [open, taskData, config, fases, lockedFase]);

    // Fetch preview SQL from backend when editedTask changes
    const fetchPreview = useCallback(async () => {
        if (!editedTask || sinFase || !editedTask.fase?.trim()) {
            setPreviewSql(
                sinFase ? '-- El proyecto y la fase se eligen al crear la tarea en la base de datos.' : ''
            );
            return;
        }

        const dto = buildDTOFromTask(editedTask, config);
        const configStore = dbConfig.get();
        if (!configStore) {
            setPreviewSql('-- Configura la conexión a la base de datos para ver la vista previa.');
            return;
        }

        setIsLoadingPreview(true);
        try {
            const result = await apiClient.post<{ sql: string }>('/preview-process-sql', {
                server: configStore.server,
                database: configStore.database,
                username: configStore.username,
                password: configStore.password || '',
                dto,
            });
            if (result.success && result.data?.sql) {
                setPreviewSql(result.data.sql);
            } else {
                setPreviewSql('-- Error al generar la vista previa.');
            }
        } catch {
            setPreviewSql('-- Error al conectar con el backend para la vista previa.');
        } finally {
            setIsLoadingPreview(false);
        }
    }, [editedTask, config, sinFase]);

    useEffect(() => {
        if (open) {
            fetchPreview();
        }
    }, [open, fetchPreview]);

    const handleCopy = async () => {
        await navigator.clipboard.writeText(previewSql);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleParamChange = (field: string, value: string | number) => {
        setEditedTask((prev: any) => ({
            ...prev,
            [field]: value
        }));
    };

    // El input nativo devuelve aaaa-mm-dd; se guarda como dd/mm/aaaa. Si las horas
    // siguen a 0 se proponen desde el calendario laboral configurado.
    const handleDateChange = (field: 'fechaInicio' | 'fechaFin' | 'fechaEstimacion', isoDate: string) => {
        setEditedTask((prev: any) => {
            const next = { ...prev, [field]: toDDMM(isoDate) };
            return next.minutos > 0
                ? next
                : { ...next, minutos: estimateMinutes(next.fechaInicio, next.fechaFin) };
        });
    };

    const handleMinutesChange = (hours: string) => {
        const val = hours === '' ? 0 : parseFloat(hours);
        const mins = Math.round(val * 60);
        handleParamChange('minutos', mins);
    };

    const isDateValid = (dateStr: string | undefined | null) => isValidDDMMYYYY(dateStr);

    const isValid = editedTask && 
                    isDateValid(editedTask.fechaInicio) && 
                    isDateValid(editedTask.fechaFin) && 
                    isDateValid(editedTask.fechaEstimacion) &&
                    !isNaN(editedTask.minutos) &&
                    (sinFase ? !!editedTask?.nombre?.trim() : !!editedTask?.fase?.trim());

    const currentHours = editedTask ? (editedTask.minutos / 60) : 0;

    const handleExecute = () => {
        if (!onExecute || !editedTask) return;
        const dto = buildDTOFromTask(editedTask, config);
        onExecute(sinFase ? { ...dto, fase: '' } : dto);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                </DialogHeader>
                
                <div className="flex-1 overflow-hidden flex flex-col gap-4">
                    {/* Row 1: Proyecto + Fase */}
                    <div className="p-4 bg-muted/30 rounded-lg border" data-testid="row-proyecto-fase">
                        {sinFase ? (
                            <p className="text-sm text-muted-foreground">
                                El proyecto y la fase se eligen al crear la tarea en la base de datos.
                            </p>
                        ) : lockedFase && !pickFase ? (
                            <div className="flex items-center gap-2" data-testid="locked-fase">
                                <div className="flex-1 bg-muted/50 border rounded-md p-2 text-sm">
                                    {lockedFase.label}
                                </div>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setPickFase(true)}
                                    disabled={isExecuting}
                                >
                                    Cambiar
                                </Button>
                            </div>
                        ) : !fases ? (
                            <SinFasesSelector
                                config={config}
                                onTaskChange={(updates) => {
                                    console.log(`TCL ~ SQLPreviewModal ~ updates:`, updates)
                                    Object.entries(updates).forEach(([key, value]) => {
                                        handleParamChange(key, value);
                                    });
                                }}
                                disabled={isExecuting}
                            />
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label className="flex items-center gap-2">
                                        <Edit2 className="w-4 h-4" />
                                        Proyecto
                                    </Label>
                                    {selectedProject ? (
                                        <div
                                            className="bg-muted/50 border rounded-md p-2 text-sm"
                                            data-testid="project-info-display"
                                        >
                                            {selectedProject.NomCliente} / {selectedProject.NomProy} ({selectedProject.Proyecto})
                                        </div>
                                    ) : (
                                        <Input
                                            value={editedTask?.usuario || ''}
                                            onChange={(e) => handleParamChange('proyecto', e.target.value)}
                                            placeholder="Código de proyecto sin espacios"
                                            className="w-full"
                                        />
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <Label className="flex items-center gap-2">
                                        <Flag className="w-4 h-4" />
                                        Fase <span className="text-destructive">*</span>
                                    </Label>
                                    {fases && fases.length > 0 ? (
                                        <Select 
                                            value={editedTask?.fase || ''} 
                                            onValueChange={(value: string) => handleParamChange('fase', value)}
                                        >
                                            <SelectTrigger aria-invalid={!editedTask?.fase?.trim()}>
                                                <SelectValue placeholder="Selecciona una fase" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {fases.map((fase: { id: string; label: string }) => (
                                                    <SelectItem key={fase.id} value={fase.id}>
                                                        {fase.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    ) : (
                                        <Input 
                                            value={editedTask?.fase || ''}
                                            onChange={(e) => handleParamChange('fase', e.target.value)}
                                            placeholder="Código de fase"
                                            aria-invalid={!editedTask?.fase?.trim()}
                                        />
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Row 2: Nombre de la tarea */}
                    <div className="p-4 bg-muted/30 rounded-lg border" data-testid="row-nombre">
                        <div className="space-y-2">
                            <Label className="flex items-center gap-2">
                                <Edit2 className="w-4 h-4" />
                                Nombre de la tarea
                            </Label>
                            <Input
                                value={editedTask?.nombre || ''}
                                onChange={(e) => handleParamChange('nombre', e.target.value)}
                                placeholder="Descripción de la tarea"
                                className="w-full"
                            />
                        </div>
                    </div>

                    {/* Row 3: Fecha inicio + Fecha fin + Fecha estimación */}
                    <div className="p-4 bg-muted/30 rounded-lg border" data-testid="row-fechas">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="fecha-inicio" className="flex items-center gap-2">
                                    <Calendar className={`w-4 h-4 ${!isDateValid(editedTask?.fechaInicio) ? 'text-destructive' : ''}`} />
                                    Fecha Inicio
                                </Label>
                                <Input 
                                    id="fecha-inicio"
                                    type="date"
                                    value={toISO(editedTask?.fechaInicio)} 
                                    onChange={(e) => handleDateChange('fechaInicio', e.target.value)}
                                    className={!isDateValid(editedTask?.fechaInicio) ? 'border-destructive' : ''}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="fecha-fin" className="flex items-center gap-2">
                                    <Calendar className={`w-4 h-4 ${!isDateValid(editedTask?.fechaFin) ? 'text-destructive' : ''}`} />
                                    Fecha Fin
                                </Label>
                                <Input 
                                    id="fecha-fin"
                                    type="date"
                                    value={toISO(editedTask?.fechaFin)} 
                                    onChange={(e) => handleDateChange('fechaFin', e.target.value)}
                                    className={!isDateValid(editedTask?.fechaFin) ? 'border-destructive' : ''}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="fecha-estimacion" className="flex items-center gap-2">
                                    <Calendar className={`w-4 h-4 ${!isDateValid(editedTask?.fechaEstimacion) ? 'text-destructive' : ''}`} />
                                    Fecha Estimación
                                </Label>
                                <Input 
                                    id="fecha-estimacion"
                                    type="date"
                                    value={toISO(editedTask?.fechaEstimacion)} 
                                    onChange={(e) => handleDateChange('fechaEstimacion', e.target.value)}
                                    className={!isDateValid(editedTask?.fechaEstimacion) ? 'border-destructive' : ''}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Row 4: Horas estimadas */}
                    <div className="p-4 bg-muted/30 rounded-lg border" data-testid="row-horas">
                        <div className="space-y-2">
                            <Label className="flex items-center gap-2">
                                <Clock className="w-4 h-4" />
                                Horas Estimadas
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="ml-auto"
                                    data-testid="recalcular-horas"
                                    disabled={!isDateValid(editedTask?.fechaInicio) || !isDateValid(editedTask?.fechaFin)}
                                    onClick={() =>
                                        handleParamChange('minutos', estimateMinutes(editedTask.fechaInicio, editedTask.fechaFin))
                                    }
                                >
                                    Calcular desde fechas
                                </Button>
                            </Label>
                            <div className="flex items-center gap-2">
                                <Input 
                                    type="number"
                                    step="0.25"
                                    value={currentHours} 
                                    onChange={(e) => handleMinutesChange(e.target.value)}
                                    className="w-full"
                                />
                                <span className="text-sm text-muted-foreground whitespace-nowrap">
                                    ({editedTask?.minutos || 0} min)
                                </span>
                            </div>
                        </div>
                    </div>

                    {executeResult && (
                        <Alert variant={executeResult.success ? 'default' : 'destructive'}>
                            {executeResult.success ? (
                                <Check className="w-4 h-4" />
                            ) : (
                                <AlertCircle className="w-4 h-4" />
                            )}
                            <AlertTitle>
                                {executeResult.success ? 'Ejecución exitosa' : 'Error'}
                            </AlertTitle>
                            <AlertDescription>
                                {executeResult.message}
                                {executeResult.totalRowsAffected !== undefined && (
                                    <p className="mt-1">Filas afectadas: {executeResult.totalRowsAffected}</p>
                                )}
                            </AlertDescription>
                        </Alert>
                    )}

                    <ScrollArea className="flex-1 border rounded-lg bg-slate-950">
                        <pre className="p-4 text-sm font-mono whitespace-pre-wrap text-slate-300" data-testid="sql-preview">
                            {isLoadingPreview ? 'Cargando vista previa...' : previewSql}
                        </pre>
                    </ScrollArea>

                    <div className="flex gap-2 justify-end pt-2">
                        <Button variant="outline" onClick={handleCopy} disabled={isLoadingPreview || !previewSql}>
                            {copied ? (
                                <>
                                    <Check className="w-4 h-4 mr-2" />
                                    Copiado
                                </>
                            ) : (
                                <>
                                    <Copy className="w-4 h-4 mr-2" />
                                    Copiar SQL
                                </>
                            )}
                        </Button>
                        {onExecute && (
                            <Button 
                                onClick={handleExecute}
                                disabled={isExecuting || !isValid || isLoadingPreview}
                            >
                                {isExecuting ? (
                                    <>
                                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                        Ejecutando...
                                    </>
                                ) : (
                                    <>
                                        <Play className="w-4 h-4 mr-2" />
                                        Ejecutar en BD
                                    </>
                                )}
                            </Button>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
