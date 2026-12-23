import { User } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { WizardConfigState } from '../hooks/useSettingsForms';

interface WizardConfigSectionProps {
  wizardCfg: WizardConfigState;
  onWizardChange: (value: WizardConfigState) => void;
  onSave: () => void;
  onReset: () => void;
}

export function WizardConfigSection({
  wizardCfg,
  onWizardChange,
  onSave,
  onReset,
}: WizardConfigSectionProps) {
  return (
    <Card>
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
              onChange={(e) => onWizardChange({ ...wizardCfg, usuario: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wizard-tipoHora">Tipo de Hora</Label>
            <Input
              id="wizard-tipoHora"
              type="number"
              placeholder="11"
              value={wizardCfg.tipoHora}
              onChange={(e) => onWizardChange({ ...wizardCfg, tipoHora: e.target.value })}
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
