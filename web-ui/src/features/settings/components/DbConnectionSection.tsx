import {
  Server,
  Database,
  User,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle,
  XCircle,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import type { DbConfig } from '@/lib/types';
import type { TestDbConnectionResult } from '../hooks/useSettingsForms';

interface DbConnectionSectionProps {
  config: DbConfig;
  onConfigChange: (config: DbConfig) => void;
  showPassword: boolean;
  onToggleShowPassword: () => void;
  testMutation: TestDbConnectionResult;
  onTest: () => void;
  onSave: () => void;
  onReset: () => void;
}

export function DbConnectionSection({
  config,
  onConfigChange,
  showPassword,
  onToggleShowPassword,
  testMutation,
  onTest,
  onSave,
  onReset,
}: DbConnectionSectionProps) {
  return (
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
                onChange={(e) => onConfigChange({ ...config, server: e.target.value })}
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
                onChange={(e) => onConfigChange({ ...config, database: e.target.value })}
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
                onChange={(e) => onConfigChange({ ...config, username: e.target.value })}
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
                onChange={(e) => onConfigChange({ ...config, password: e.target.value })}
                className="pl-10 pr-10"
              />
              <button
                type="button"
                onClick={onToggleShowPassword}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          <Button
            id="db-test-button"
            variant="outline"
            onClick={onTest}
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
          <Button variant="outline" onClick={onSave}>
            Guardar
          </Button>
          <Button variant="ghost" onClick={onReset}>
            Restablecer
          </Button>
        </div>

        {testMutation.isSuccess && (
          <Alert variant="default">
            <CheckCircle className="w-4 h-4" />
            <AlertTitle>Conexión exitosa</AlertTitle>
            <AlertDescription>{testMutation.data?.message}</AlertDescription>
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
  );
}
