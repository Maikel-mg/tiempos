import { describe, test, expect } from 'vitest';
import { buildProjectsQuery, buildProjectsTreeQuery, buildProcessesQuery, buildMarcajesQuery, buildCreateProcessSQL, buildExecuteTimeEntriesSQL, type TimeEntry } from './sp-builder';

describe('sp-builder', () => {
  describe('buildProjectsQuery', () => {
    test('includes SET LANGUAGE Spanish and SET DATEFORMAT dmy', () => {
      const query = buildProjectsQuery({ fecha: '2024-01-15', usured: 'MG01' });
      expect(query).toContain('SET LANGUAGE Spanish');
      expect(query).toContain('SET DATEFORMAT dmy');
    });

    test('calls spNETProyectos_SeleccionProyectos with DD/MM/YYYY date', () => {
      const query = buildProjectsQuery({ fecha: '2024-01-15', usured: 'MG01' });
      expect(query).toContain('spNETProyectos_SeleccionProyectos');
      expect(query).toContain("@pFecha = '15/01/2024'");
    });

    test('escapes single quotes in usured', () => {
      const query = buildProjectsQuery({ usured: "O'Brien" });
      expect(query).toContain("@pUsured = 'O''Brien'");
    });

    test('defaults to MG01 when usured not provided', () => {
      const query = buildProjectsQuery({});
      expect(query).toContain("@pUsured = 'MG01'");
    });

    test('defaults modoProc to 1 when not provided', () => {
      const query = buildProjectsQuery({});
      expect(query).toContain('@pModoProc = 1');
    });
  });

  describe('buildProjectsTreeQuery', () => {
    test('includes SET LANGUAGE Spanish and SET DATEFORMAT dmy', () => {
      const query = buildProjectsTreeQuery({ fecha: '2024-01-15' });
      expect(query).toContain('SET LANGUAGE Spanish');
      expect(query).toContain('SET DATEFORMAT dmy');
    });

    test('calls spNETProyectos_TreeProyectos with YYYYMMDD date', () => {
      const query = buildProjectsTreeQuery({ fecha: '2024-01-15' });
      expect(query).toContain('spNETProyectos_TreeProyectos');
      expect(query).toContain("@pFecha = '20240115'");
    });

    test('parses DD/MM/YYYY as DD first', () => {
      const query = buildProjectsTreeQuery({ fecha: '15/01/2024' });
      expect(query).toContain("@pFecha = '20240115'");
    });

    test('uses NULL for missing optional params', () => {
      const query = buildProjectsTreeQuery({});
      expect(query).toContain('@pClientes = NULL');
      expect(query).toContain('@pProyectos = NULL');
    });

    test('escapes single quotes in codCli and proyecto', () => {
      const query = buildProjectsTreeQuery({ codCli: "O'Brien", proyecto: "it's" });
      expect(query).toContain("@pClientes = 'O''Brien'");
      expect(query).toContain("@pProyectos = 'it''s'");
    });
  });

  describe('buildProcessesQuery', () => {
    test('includes SET LANGUAGE Spanish and SET DATEFORMAT dmy', () => {
      const query = buildProcessesQuery({ usured: 'MG01' });
      expect(query).toContain('SET LANGUAGE Spanish');
      expect(query).toContain('SET DATEFORMAT dmy');
    });

    test('calls spNETTiempos_SEL_TraerProcesos', () => {
      const query = buildProcessesQuery({ usured: 'MG01' });
      expect(query).toContain('spNETTiempos_SEL_TraerProcesos');
      expect(query).toContain("@pUsured = 'MG01'");
    });

    test('escapes single quotes in usured', () => {
      const query = buildProcessesQuery({ usured: "O'Brien" });
      expect(query).toContain("@pUsured = 'O''Brien'");
    });

    test('trims whitespace from usured', () => {
      const query = buildProcessesQuery({ usured: '  MG01  ' });
      expect(query).toContain("@pUsured = 'MG01'");
    });

    test('omits @pWhere when no dates are given', () => {
      expect(buildProcessesQuery({ usured: 'MG01' })).not.toContain('@pWhere');
    });

    test('reads the view directly for a past month, without the closed-task filter', () => {
      const query = buildProcessesQuery({
        usured: 'MG01',
        startDate: '2026-11-01',
        endDate: '2026-11-30',
      });
      expect(query).toContain('FROM vwNETTiempos_DptoClteProyFaseProc');
      expect(query).toContain("CONVERT(date, FechaIniPrevista) BETWEEN '20261101' AND '20261130'");
      // El SP filtra FechaFinReal IS NULL: las tareas de meses pasados están cerradas.
      expect(query).not.toContain('FechaFinReal');
      expect(query).not.toContain('spNETTiempos_SEL_TraerProcesos');
      expect(query).toContain("UsuredTecnico = 'MG01'");
    });

    test('rejects a malformed date instead of building broken SQL', () => {
      expect(() =>
        buildProcessesQuery({ usured: 'MG01', startDate: '01/01/2026', endDate: '2026-01-31' }),
      ).toThrow();
    });
  });

  describe('buildMarcajesQuery', () => {
    test('includes SET LANGUAGE Spanish and SET DATEFORMAT dmy', () => {
      const query = buildMarcajesQuery({ fechaDesde: '2026-10-26', fechaHasta: '2026-11-03', usured: 'MG01' });
      expect(query).toContain('SET LANGUAGE Spanish');
      expect(query).toContain('SET DATEFORMAT dmy');
    });

    test('calls the marcajes SP with YYMMDD dates', () => {
      const query = buildMarcajesQuery({ fechaDesde: '2026-10-26', fechaHasta: '2026-11-03', usured: 'MG01' });
      expect(query).toContain('spControlHorario_VerUltimosMarcajesPersonal');
      expect(query).toContain("@pFechaDesde = '261026'");
      expect(query).toContain("@pFechaHasta = '261103'");
      expect(query).toContain("@pUsers = 'MG01'");
    });

    test('escapes single quotes in usured', () => {
      const query = buildMarcajesQuery({ fechaDesde: '2026-10-26', fechaHasta: '2026-11-03', usured: "O'Brien" });
      expect(query).toContain("@pUsers = 'O''Brien'");
    });

    test('rejects a date that is not YYYY-MM-DD', () => {
      expect(() => buildMarcajesQuery({ fechaDesde: "'--", fechaHasta: '2026-11-03', usured: 'MG01' })).toThrow();
    });
  });

  describe('buildCreateProcessSQL', () => {
    const dto = {
      nombre: 'Tarea',
      fechaInicio: '17/03/2026',
      fechaFin: '31/03/2026',
      fechaEstimacion: '01/04/2026',
      minutos: 60,
      usuario: 'BR00',
      fase: 'DES',
    };

    test('convierte DD/MM/YYYY a YYYYMMDD', () => {
      const sql = buildCreateProcessSQL(dto);
      expect(sql).toContain("@pFechaIniPrevista = '20260317'");
      expect(sql).toContain("@pFechaFinPrevista = '20260331'");
      expect(sql).toContain("@pFechaEstimacion = '20260401'");
    });

    // Tareas guardadas sin conexión por versiones viejas: fechas ISO con hora.
    test('convierte ISO con y sin hora a YYYYMMDD', () => {
      const sql = buildCreateProcessSQL({
        ...dto,
        fechaInicio: '2026-03-17T00:00:00.000Z',
        fechaFin: '2026-03-31',
        fechaEstimacion: '2026-04-01T09:30:00',
      });
      expect(sql).toContain("@pFechaIniPrevista = '20260317'");
      expect(sql).toContain("@pFechaFinPrevista = '20260331'");
      expect(sql).toContain("@pFechaEstimacion = '20260401'");
    });

    test('nunca emite una fecha que SQL Server no pueda convertir', () => {
      const sql = buildCreateProcessSQL({ ...dto, fechaInicio: 'sin fecha', fechaFin: '' });
      expect(sql).toContain("@pFechaIniPrevista = ''");
      expect(sql).toContain("@pFechaFinPrevista = ''");
      expect(sql).not.toContain('sin fecha');
    });

    // El bug real: el modal solo validaba el formato, no el calendario.
    test('descarta fechas que no existen (31/11) en vez de mandarlas al SP', () => {
      const sql = buildCreateProcessSQL({ ...dto, fechaFin: '31/11/2026' });
      expect(sql).toContain("@pFechaFinPrevista = ''");
      expect(sql).not.toContain('20261131');
    });
  });

  describe('buildExecuteTimeEntriesSQL', () => {
    const baseEntry: TimeEntry = {
      entryId: 'e1',
      Usured: 'BR00',
      Fecha: '20260317',
      HoraDesde: '09:00:00',
      HoraHasta: '11:30:00',
      Minutos: 150,
      Proceso: 1234,
      pTipoHora: 11,
      Comentario: 'Test entry',
    };

    test('includes SET LANGUAGE Spanish and SET DATEFORMAT dmy', () => {
      const sql = buildExecuteTimeEntriesSQL([baseEntry]);
      expect(sql).toContain('SET LANGUAGE Spanish');
      expect(sql).toContain('SET DATEFORMAT dmy');
    });

    test('calls spNETTiempos_Alta', () => {
      const sql = buildExecuteTimeEntriesSQL([baseEntry]);
      expect(sql).toContain('spNETTiempos_Alta');
    });

    test('uses YYYYMMDD format for Fecha', () => {
      const sql = buildExecuteTimeEntriesSQL([baseEntry]);
      expect(sql).toContain("@Fecha='20260317'");
    });

    test('includes all required parameters', () => {
      const sql = buildExecuteTimeEntriesSQL([baseEntry]);
      expect(sql).toContain("@Usured='BR00'");
      expect(sql).toContain("@HoraDesde='09:00:00'");
      expect(sql).toContain("@HoraHasta='11:30:00'");
      expect(sql).toContain('@Minutos=150');
      expect(sql).toContain('@Proceso=1234');
      expect(sql).toContain('@pTipoHora=11');
      expect(sql).toContain("@Comentario='Test entry'");
    });

    test('defaults pTipoHora to 11 when not provided', () => {
      const entry = { ...baseEntry, pTipoHora: undefined };
      const sql = buildExecuteTimeEntriesSQL([entry]);
      expect(sql).toContain('@pTipoHora=11');
    });

    test('escapes single quotes in Comentario', () => {
      const entry = { ...baseEntry, Comentario: "It's a test" };
      const sql = buildExecuteTimeEntriesSQL([entry]);
      expect(sql).toContain("@Comentario='It''s a test'");
    });

    test('escapes single quotes in Usured', () => {
      const entry = { ...baseEntry, Usured: "O'Brien" };
      const sql = buildExecuteTimeEntriesSQL([entry]);
      expect(sql).toContain("@Usured='O''Brien'");
    });

    test('generates multiple EXEC statements for multiple entries', () => {
      const entries = [
        baseEntry,
        { ...baseEntry, entryId: 'e2', Proceso: 5678, Minutos: 60 },
      ];
      const sql = buildExecuteTimeEntriesSQL(entries);
      const execCount = (sql.match(/EXEC spNETTiempos_Alta/g) || []).length;
      expect(execCount).toBe(2);
      expect(sql).toContain('@Proceso=1234');
      expect(sql).toContain('@Proceso=5678');
    });

    test('returns header-only SQL for empty entries', () => {
      const sql = buildExecuteTimeEntriesSQL([]);
      expect(sql).toContain('SET LANGUAGE Spanish');
      expect(sql).toContain('SET DATEFORMAT dmy');
      expect(sql).not.toContain('EXEC');
    });
  });
});
