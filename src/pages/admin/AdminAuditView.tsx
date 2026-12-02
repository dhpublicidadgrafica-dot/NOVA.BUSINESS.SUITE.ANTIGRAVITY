import React, { useState, useEffect } from 'react';
import { Activity, Search, RefreshCw, Shield, Filter, Database } from 'lucide-react';
import { AuditLog } from '@/src/types';
import { fetchAuditLogs } from '@/src/services/saasService';
import { LoadingState } from '@/src/components/common/LoadingState';
import { SuperAdminFirestoreAudit } from '@/src/pages/admin/SuperAdminFirestoreAudit';

export const AdminAuditView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterAction, setFilterAction] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'firestore' | 'events'>('firestore');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchAuditLogs(100);
      setLogs(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const actionTypes: string[] = Array.from(new Set(logs.map(l => l.action)));

  const filteredLogs = logs.filter(log => {
    const matchesSearch = 
      log.actorEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.resource.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.details.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesFilter = filterAction === 'all' || log.action === filterAction;
    return matchesSearch && matchesFilter;
  });

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingState message="Cargando bitácora de auditoría inmutable..." />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#1CD3FF] uppercase tracking-wider mb-1">
            <span>Seguridad & Trazabilidad</span>
            <span aria-hidden="true">·</span>
            <span>Consola de Auditoría Avanzada</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Auditoría y Bitácora de la Plataforma
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Diagnóstico de Firestore en vivo desde sesión autenticada y registro inmutable de eventos.
          </p>
        </div>

        {/* Tab switchers */}
        <div className="flex items-center p-1 rounded-2xl bg-[#07112B] border border-slate-800">
          <button
            onClick={() => setActiveTab('firestore')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'firestore'
                ? 'bg-linear-to-r from-[#186FFF] to-[#1CD3FF] text-white shadow-sm shadow-[#186FFF]/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Auditoría Firestore</span>
          </button>
          <button
            onClick={() => setActiveTab('events')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'events'
                ? 'bg-linear-to-r from-[#186FFF] to-[#1CD3FF] text-white shadow-sm shadow-[#186FFF]/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Bitácora de Eventos ({logs.length})</span>
          </button>
        </div>
      </div>

      {activeTab === 'firestore' ? (
        <SuperAdminFirestoreAudit />
      ) : (
        <>
          {/* Header controls for event log */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">
              {logs.length} eventos registrados
            </span>
            <button
              onClick={loadData}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Recargar bitácora"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>

      {/* Filters & Search */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2 flex items-center gap-3 bg-[#0A1D43]/60 p-3 rounded-2xl border border-slate-800">
          <Search className="w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por actor, acción, recurso o detalle..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-transparent text-sm text-white placeholder-slate-500 outline-none"
          />
        </div>

        <div className="flex items-center gap-2 bg-[#0A1D43]/60 px-3 py-2 rounded-2xl border border-slate-800">
          <Filter className="w-4 h-4 text-slate-400 shrink-0" />
          <select
            value={filterAction}
            onChange={(e) => setFilterAction(e.target.value)}
            className="w-full bg-transparent text-xs text-white outline-none cursor-pointer"
          >
            <option value="all" className="bg-[#07112B]">Todas las acciones</option>
            {actionTypes.map(act => (
              <option key={act} value={act} className="bg-[#07112B]">{act}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#0A1D43]/60 rounded-3xl border border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#07112B] border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Fecha y Hora</th>
                <th className="py-3.5 px-4">Actor</th>
                <th className="py-3.5 px-4">Acción</th>
                <th className="py-3.5 px-4">Recurso Afectado</th>
                <th className="py-3.5 px-4">Detalles Operativos</th>
                <th className="py-3.5 px-4 text-right">Resultado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No se registran eventos de auditoría con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('es-CO')}
                    </td>

                    <td className="py-3.5 px-4 font-semibold text-white whitespace-nowrap">
                      {log.actorEmail}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#186FFF]/20 text-[#1CD3FF] border border-[#186FFF]/30">
                        {log.action}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 font-medium text-slate-200 whitespace-nowrap">
                      {log.resource}
                    </td>

                    <td className="py-3.5 px-4 text-slate-400 max-w-sm truncate" title={log.details}>
                      {log.details}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <span className="text-[10px] font-bold text-emerald-400 uppercase">
                        {log.result}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )}
</div>
  );
};
