import { Lightbulb } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ProposalConfigState } from '../hooks/useSettingsForms';

interface ProposalConfigSectionProps {
  proposalCfg: ProposalConfigState;
  onProposalChange: (value: ProposalConfigState) => void;
  onSave: () => void;
  onReset: () => void;
}

export function ProposalConfigSection({
  proposalCfg,
  onProposalChange,
  onSave,
  onReset,
}: ProposalConfigSectionProps) {
  return (
    <Card>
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
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-start md:gap-6">
          <div className="space-y-1">
            <Label htmlFor="proposal-threshold">Umbral de horas para propuestas</Label>
            <p className="text-sm text-muted-foreground">
              Las descripciones con más de N horas en tareas genéricas se propondrán como tareas
              nuevas
            </p>
          </div>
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
                onProposalChange({ thresholdHours: Math.min(100, Math.max(1, value)) });
              }
            }}
            className="w-full md:w-32"
          />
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
