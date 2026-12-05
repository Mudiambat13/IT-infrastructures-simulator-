import React, { useState } from 'react';
import {
  Edit3,
  Power,
  RefreshCw,
  Search,
  Server,
  Thermometer,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  InfrastructureState,
  ServerControlAction,
  ServerNode,
  ServerOS,
} from '../types/infra';
import {
  formatBandwidth,
  formatUptime,
  getStatusLabel,
  getStatusSurfaceClass,
} from '../utils/formatters';

interface DataCenterViewProps {
  state: InfrastructureState;
  onServerAction: (serverId: string, action: ServerControlAction) => void;
  onUpdateServerConfig: (
    serverId: string,
    patch: Partial<Pick<ServerNode, 'hostname' | 'ipAddress' | 'os' | 'vlanId'>>
  ) => void;
}

const OS_OPTIONS: ServerOS[] = [
  'Windows Server 2022',
  'Ubuntu Server 24.04 LTS',
  'Debian 12',
  'Red Hat Enterprise Linux 9',
];

export const DataCenterView: React.FC<DataCenterViewProps> = ({
  state,
  onServerAction,
  onUpdateServerConfig,
}) => {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [osFilter, setOsFilter] = useState<string>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{
    hostname: string;
    ipAddress: string;
    os: ServerOS;
    vlanId: number;
  } | null>(null);

  const roles = Array.from(new Set(state.servers.map((s) => s.role)));

  const filtered = state.servers.filter((s) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      s.hostname.toLowerCase().includes(q) ||
      s.ipAddress.includes(q) ||
      s.role.toLowerCase().includes(q);
    const matchesRole = roleFilter === 'ALL' || s.role === roleFilter;
    const matchesOs = osFilter === 'ALL' || s.os === osFilter;
    return matchesSearch && matchesRole && matchesOs;
  });

  const startEdit = (srv: ServerNode) => {
    setEditingId(srv.id);
    setEditForm({
      hostname: srv.hostname,
      ipAddress: srv.ipAddress,
      os: srv.os,
      vlanId: srv.vlanId,
    });
  };

  const saveEdit = () => {
    if (!editingId || !editForm) return;
    onUpdateServerConfig(editingId, editForm);
    setEditingId(null);
    setEditForm(null);
  };

  return (
    <div className="p-6 space-y-6">
      {/* Rack & Fleet Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {state.racks.slice(0, 4).map((rack) => {
          const site = state.sites.find((s) => s.id === rack.siteId);
          return (
            <div key={rack.id} className="bg-[#111827] border border-slate-800 rounded-lg p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-mono text-slate-200">{rack.name}</span>
                <span>{rack.totalUnits}U</span>
              </div>
              <div className="mt-1 text-xs text-slate-400 truncate">
                {site?.shortName} · {rack.room}
              </div>
              <div className="mt-2 font-mono text-xs text-slate-300 tabular-nums">
                {rack.powerDrawKw} kW · {rack.ambientTempC} °C
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by hostname, IP, or server role..."
            className="w-full pl-9 pr-3 py-1.5 rounded-md bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter by server role"
            className="px-3 py-1.5 rounded-md bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="ALL">All Equipment Roles</option>
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            value={osFilter}
            onChange={(e) => setOsFilter(e.target.value)}
            aria-label="Filter by operating system"
            className="px-3 py-1.5 rounded-md bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="ALL">All Operating Systems</option>
            {OS_OPTIONS.map((os) => (
              <option key={os} value={os}>
                {os}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Server Inventory Table */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                <th className="py-3 px-4 font-medium">Server & Role</th>
                <th className="py-3 px-4 font-medium">IP / OS</th>
                <th className="py-3 px-4 font-medium">CPU</th>
                <th className="py-3 px-4 font-medium">RAM</th>
                <th className="py-3 px-4 font-medium">Storage</th>
                <th className="py-3 px-4 font-medium">I/O & Temp</th>
                <th className="py-3 px-4 font-medium">Uptime</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filtered.map((srv) => {
                const site = state.sites.find((s) => s.id === srv.siteId);
                return (
                  <React.Fragment key={srv.id}>
                    <tr className="hover:bg-slate-800/35 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <Server className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          <span className="font-mono font-medium text-slate-100">
                            {srv.hostname}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {srv.role} · {site?.shortName} ({srv.rackUnit})
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono text-slate-200 tabular-nums">
                          {srv.ipAddress} <span className="text-slate-500">· VLAN {srv.vlanId}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{srv.os}</div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums">
                        <div className={srv.cpuUtilization >= 85 ? 'text-rose-400 font-semibold' : 'text-slate-200'}>
                          {srv.cpuUtilization}%
                        </div>
                        <div className="w-16 h-1.5 bg-slate-800 rounded mt-1 overflow-hidden">
                          <div
                            className={`h-full ${
                              srv.cpuUtilization >= 85 ? 'bg-rose-500' : 'bg-sky-500'
                            }`}
                            style={{ width: `${srv.cpuUtilization}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums">
                        <div className="text-slate-200">{srv.ramUtilization}%</div>
                        <div className="text-[11px] text-slate-500">{srv.ramTotalGb} GB</div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums">
                        <div className="text-slate-200">{srv.storageUtilization}%</div>
                        <div className="text-[11px] text-slate-500">{srv.storageTotalTb} TB</div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums">
                        <div className="text-slate-200">{formatBandwidth(srv.networkThroughputMbps)}</div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Thermometer className="w-3 h-3 text-slate-500" />
                          <span className={srv.temperatureC >= 65 ? 'text-amber-400' : ''}>
                            {srv.temperatureC} °C
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300 tabular-nums">
                        {formatUptime(srv.uptimeSeconds)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-medium whitespace-nowrap ${getStatusSurfaceClass(
                            srv.serviceStatus
                          )}`}
                        >
                          {getStatusLabel(srv.serviceStatus)}
                        </span>
                        {srv.scheduledMaintenance && (
                          <div className="mt-1 text-[10px] font-mono text-sky-300">
                            Scheduled Maint
                          </div>
                        )}
                        {srv.monitoringSuppressed && (
                          <div className="mt-0.5 text-[10px] font-mono text-sky-400">
                            Alerts Suppressed
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          {srv.powerState !== 'running' ? (
                            <button
                              type="button"
                              onClick={() => onServerAction(srv.id, 'start')}
                              title="Start server"
                              className="px-2 py-1 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
                            >
                              Start
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onServerAction(srv.id, 'stop')}
                              title="Stop / Shutdown server"
                              className="p-1.5 rounded border border-slate-700 text-slate-300 hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/30"
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onServerAction(srv.id, 'restart')}
                            title="Restart server"
                            className="p-1.5 rounded border border-slate-700 text-slate-300 hover:bg-slate-800"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onServerAction(srv.id, 'maintenance')}
                            title="Toggle manual maintenance mode"
                            className={`p-1.5 rounded border ${
                              srv.maintenanceMode || srv.scheduledMaintenance
                                ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                                : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            <Wrench className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onServerAction(srv.id, srv.overloaded ? 'recover' : 'overload')
                            }
                            title={srv.overloaded ? 'Clear overload' : 'Simulate CPU overload'}
                            className={`p-1.5 rounded border ${
                              srv.overloaded
                                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                                : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            <Zap className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(srv)}
                            title="Configure server"
                            className="p-1.5 rounded border border-slate-700 text-slate-300 hover:bg-slate-800"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {editingId === srv.id && editForm && (
                      <tr className="bg-slate-900/90">
                        <td colSpan={9} className="p-4">
                          <div className="flex flex-wrap items-end gap-3">
                            <div>
                              <label className="block text-[11px] text-slate-400 mb-1">Hostname</label>
                              <input
                                type="text"
                                value={editForm.hostname}
                                onChange={(e) =>
                                  setEditForm({ ...editForm, hostname: e.target.value })
                                }
                                className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono text-xs text-slate-100"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-slate-400 mb-1">IPv4 Address</label>
                              <input
                                type="text"
                                value={editForm.ipAddress}
                                onChange={(e) =>
                                  setEditForm({ ...editForm, ipAddress: e.target.value })
                                }
                                className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono text-xs text-slate-100"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-slate-400 mb-1">Operating System</label>
                              <select
                                value={editForm.os}
                                onChange={(e) =>
                                  setEditForm({ ...editForm, os: e.target.value as ServerOS })
                                }
                                className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-slate-100"
                              >
                                {OS_OPTIONS.map((o) => (
                                  <option key={o} value={o}>
                                    {o}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] text-slate-400 mb-1">VLAN ID</label>
                              <input
                                type="number"
                                value={editForm.vlanId}
                                onChange={(e) =>
                                  setEditForm({ ...editForm, vlanId: Number(e.target.value) || 10 })
                                }
                                className="w-24 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono text-xs text-slate-100"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={saveEdit}
                              className="px-3 py-1.5 rounded bg-sky-600 text-white hover:bg-sky-500 font-medium"
                            >
                              Save Config
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setEditForm(null);
                              }}
                              className="px-3 py-1.5 rounded border border-slate-700 text-slate-300 hover:bg-slate-800"
                            >
                              Cancel
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
