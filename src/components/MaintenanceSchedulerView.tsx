import React, { useState } from 'react';
import {
  BellOff,
  CalendarClock,
  Clock,
  Play,
  Plus,
  Server,
  Square,
  Trash2,
  Wrench,
} from 'lucide-react';
import { InfrastructureState, MaintenanceWindow } from '../types/infra';
import { getStatusLabel, getStatusSurfaceClass } from '../utils/formatters';

interface MaintenanceSchedulerViewProps {
  state: InfrastructureState;
  onAddWindow: (
    win: Omit<MaintenanceWindow, 'id' | 'status' | 'forceActive' | 'lastTriggeredClock'>
  ) => void;
  onToggleWindowEnabled: (windowId: string) => void;
  onToggleWindowForceActive: (windowId: string) => void;
  onDeleteWindow: (windowId: string) => void;
}

function addMinutesToHhMm(iso: string, deltaMin: number): string {
  const dt = new Date(new Date(iso).getTime() + deltaMin * 60_000);
  return dt.toISOString().slice(11, 16);
}

export const MaintenanceSchedulerView: React.FC<MaintenanceSchedulerViewProps> = ({
  state,
  onAddWindow,
  onToggleWindowEnabled,
  onToggleWindowForceActive,
  onDeleteWindow,
}) => {
  const currentHhMm = state.simClockIso.slice(11, 16);
  const siteMap = new Map(state.sites.map((s) => [s.id, s]));
  const serverMap = new Map(state.servers.map((s) => [s.id, s]));
  const backupMap = new Map(state.backupJobs.map((b) => [b.id, b]));

  const [name, setName] = useState('Regional Server Patch Window');
  const [taskType, setTaskType] = useState<'Server Patching' | 'Backup Job'>('Server Patching');
  const [startTimeUtc, setStartTimeUtc] = useState(() => addMinutesToHhMm(state.simClockIso, 5));
  const [durationMin, setDurationMin] = useState<number>(20);
  const [recurrence, setRecurrence] = useState<'Daily' | 'Weekly' | 'One-Time'>('Weekly');
  const [suppressMonitoring, setSuppressMonitoring] = useState(true);
  const [selectedServerIds, setSelectedServerIds] = useState<string[]>(['srv-app-01']);
  const [selectedBackupIds, setSelectedBackupIds] = useState<string[]>(['bkp-san-nas']);
  const [formError, setFormError] = useState<string | null>(null);

  const activeWindows = state.maintenanceWindows.filter((w) => w.status === 'Active');
  const maintServers = state.servers.filter(
    (s) => s.serviceStatus === 'maintenance' || s.scheduledMaintenance || s.maintenanceMode
  );
  const suppressedServers = state.servers.filter((s) => s.monitoringSuppressed);

  const toggleServerSelection = (srvId: string) => {
    setSelectedServerIds((prev) =>
      prev.includes(srvId) ? prev.filter((id) => id !== srvId) : [...prev, srvId]
    );
  };

  const toggleBackupSelection = (bkpId: string) => {
    setSelectedBackupIds((prev) =>
      prev.includes(bkpId) ? prev.filter((id) => id !== bkpId) : [...prev, bkpId]
    );
  };

  const applyPreset = (
    presetLabel: string,
    type: 'Server Patching' | 'Backup Job',
    start: string,
    dur: number,
    rec: 'Daily' | 'Weekly' | 'One-Time'
  ) => {
    setName(presetLabel);
    setTaskType(type);
    setStartTimeUtc(start);
    setDurationMin(dur);
    setRecurrence(rec);
    setSuppressMonitoring(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Please provide a schedule window name.');
      return;
    }
    if (selectedServerIds.length === 0) {
      setFormError('Select at least one target server node.');
      return;
    }
    setFormError(null);
    onAddWindow({
      name: name.trim(),
      taskType,
      startTimeUtc,
      durationMin,
      recurrence,
      targetServerIds: selectedServerIds,
      targetBackupJobIds: taskType === 'Backup Job' ? selectedBackupIds : [],
      suppressMonitoring,
      enabled: true,
    });
  };

  return (
    <div className="p-6 space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Maintenance Windows</span>
            <CalendarClock className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {activeWindows.length}/{state.maintenanceWindows.length}
            </span>
            <span className="font-mono text-xs text-slate-400">Patch &amp; Backup</span>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Nodes in Maintenance Mode</span>
            <Wrench className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {maintServers.length}
            </span>
            <span className="font-mono text-xs text-slate-400">Automated + Manual</span>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Monitoring Suppressed</span>
            <BellOff
              className={`w-4 h-4 ${
                suppressedServers.length > 0 ? 'text-sky-400' : 'text-slate-500'
              }`}
            />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {suppressedServers.length}
            </span>
            <span className="font-mono text-xs text-slate-400">Alerts Muted</span>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Simulation Clock (UTC)</span>
            <Clock className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {currentHhMm}
            </span>
            <span className="font-mono text-xs text-slate-400">Auto-Triggers Jobs</span>
          </div>
        </div>
      </div>

      {/* Create Pre-Set Maintenance Interval */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Schedule Maintenance &amp; Backup Interval
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Define pre-set time windows that automatically place target servers into maintenance mode and suppress NOC monitoring alerts
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap text-xs">
            <span className="text-slate-400">Presets:</span>
            <button
              type="button"
              onClick={() =>
                applyPreset(
                  'Immediate Patching Window',
                  'Server Patching',
                  currentHhMm,
                  15,
                  'One-Time'
                )
              }
              className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 whitespace-nowrap"
            >
              Start Now (15m Patch)
            </button>
            <button
              type="button"
              onClick={() =>
                applyPreset(
                  'Upcoming +5m Patch Test',
                  'Server Patching',
                  addMinutesToHhMm(state.simClockIso, 5),
                  20,
                  'One-Time'
                )
              }
              className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 whitespace-nowrap"
            >
              +5m Test (20m)
            </button>
            <button
              type="button"
              onClick={() =>
                applyPreset(
                  'Nightly SAN & Offsite Backup',
                  'Backup Job',
                  '23:30',
                  45,
                  'Daily'
                )
              }
              className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 whitespace-nowrap"
            >
              Nightly Backup (23:30)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-slate-800">
          <div className="md:col-span-4">
            <label className="block text-xs text-slate-400 mb-1.5">Window Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-100"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs text-slate-400 mb-1.5">Task Type</label>
            <select
              value={taskType}
              onChange={(e) =>
                setTaskType(e.target.value as 'Server Patching' | 'Backup Job')
              }
              className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-100"
            >
              <option value="Server Patching">Server Patching</option>
              <option value="Backup Job">Backup Job</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs text-slate-400 mb-1.5">Start (UTC)</label>
            <input
              type="time"
              value={startTimeUtc}
              onChange={(e) => setStartTimeUtc(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-100 font-mono"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs text-slate-400 mb-1.5">Duration</label>
            <select
              value={durationMin}
              onChange={(e) => setDurationMin(Number(e.target.value))}
              className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-100 font-mono"
            >
              <option value={15}>15 min</option>
              <option value={20}>20 min</option>
              <option value={30}>30 min</option>
              <option value={45}>45 min</option>
              <option value={60}>60 min</option>
              <option value={120}>120 min</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs text-slate-400 mb-1.5">Recurrence</label>
            <select
              value={recurrence}
              onChange={(e) =>
                setRecurrence(e.target.value as 'Daily' | 'Weekly' | 'One-Time')
              }
              className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-100"
            >
              <option value="Daily">Daily</option>
              <option value="Weekly">Weekly</option>
              <option value="One-Time">One-Time</option>
            </select>
          </div>
        </div>

        {/* Target Nodes Picker */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">
              Affected Server Nodes ({selectedServerIds.length} selected)
            </span>
            <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={suppressMonitoring}
                onChange={(e) => setSuppressMonitoring(e.target.checked)}
                className="rounded border-slate-600 bg-slate-900 text-sky-500"
              />
              <span>Suppress NOC monitoring alerts during window</span>
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 max-h-40 overflow-y-auto p-2 bg-slate-900/60 border border-slate-800 rounded-md">
            {state.servers.map((srv) => {
              const checked = selectedServerIds.includes(srv.id);
              const site = siteMap.get(srv.siteId);
              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => toggleServerSelection(srv.id)}
                  className={`text-left px-2.5 py-1.5 rounded border text-[11px] transition-colors ${
                    checked
                      ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                      : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <div className="font-mono font-medium truncate">{srv.hostname}</div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {site?.shortName.split(' (')[0]} · {srv.role}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {taskType === 'Backup Job' && (
          <div className="space-y-2">
            <div className="text-xs text-slate-400">
              Associated Backup Jobs ({selectedBackupIds.length} selected)
            </div>
            <div className="flex flex-wrap gap-2">
              {state.backupJobs.map((job) => {
                const checked = selectedBackupIds.includes(job.id);
                return (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => toggleBackupSelection(job.id)}
                    className={`px-3 py-1.5 rounded border text-xs font-mono transition-colors whitespace-nowrap ${
                      checked
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {job.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {formError && (
          <div className="text-xs text-rose-400">{formError}</div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            className="flex items-center gap-1.5 px-4 py-2 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Maintenance Window</span>
          </button>
        </div>
      </form>

      {/* Maintenance Windows Schedule Table */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800">
          <h2 className="font-display text-sm font-semibold text-slate-100">
            Configured Patching &amp; Backup Maintenance Windows
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Windows activate automatically when the simulation clock enters the scheduled interval, or can be manually triggered immediately
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                <th className="py-3 px-4 font-medium">Window Name</th>
                <th className="py-3 px-4 font-medium">Type</th>
                <th className="py-3 px-4 font-medium">Interval (UTC)</th>
                <th className="py-3 px-4 font-medium">Target Nodes &amp; Jobs</th>
                <th className="py-3 px-4 font-medium">Monitoring</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {state.maintenanceWindows.map((win) => (
                <tr key={win.id} className="hover:bg-slate-800/30">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-100">{win.name}</div>
                    {win.lastTriggeredClock && (
                      <div className="text-[11px] font-mono text-slate-400">
                        Last active: {win.lastTriggeredClock} UTC
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                    {win.taskType}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-200 whitespace-nowrap">
                    <div>
                      {win.startTimeUtc} ({win.durationMin}m)
                    </div>
                    <div className="text-[11px] text-slate-400">{win.recurrence}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-300">
                    <div>
                      {win.targetServerIds
                        .map((id) => serverMap.get(id)?.hostname ?? id)
                        .join(', ')}
                    </div>
                    {win.targetBackupJobIds.length > 0 && (
                      <div className="text-[11px] text-emerald-400">
                        Jobs:{' '}
                        {win.targetBackupJobIds
                          .map((id) => backupMap.get(id)?.name ?? id)
                          .join(', ')}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={
                        win.suppressMonitoring
                          ? 'text-sky-400 font-medium'
                          : 'text-slate-400'
                      }
                    >
                      {win.suppressMonitoring ? 'Alerts Suppressed' : 'Alerts Active'}
                    </span>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`font-medium ${
                        win.status === 'Active'
                          ? 'text-amber-400'
                          : win.status === 'Scheduled'
                          ? 'text-emerald-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {win.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleWindowForceActive(win.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium whitespace-nowrap ${
                          win.forceActive
                            ? 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                            : 'border-sky-500/30 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20'
                        }`}
                      >
                        {win.forceActive ? (
                          <>
                            <Square className="w-3 h-3" />
                            <span>End Window</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3" />
                            <span>Run Now</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleWindowEnabled(win.id)}
                        className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 text-[11px] font-medium whitespace-nowrap"
                      >
                        {win.enabled ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteWindow(win.id)}
                        title="Delete window"
                        className="p-1.5 rounded border border-slate-800 text-slate-400 hover:text-rose-400 hover:border-rose-500/30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {state.maintenanceWindows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No maintenance windows configured. Use the scheduler above to define one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Currently Affected Nodes & Monitoring Suppression Matrix */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Nodes Under Active Maintenance &amp; Monitoring Suppression
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Real-time status of servers placed in maintenance mode by active scheduler intervals or manual controls
            </p>
          </div>
          <Server className="w-4 h-4 text-slate-400" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                <th className="py-2.5 px-4 font-medium">Hostname</th>
                <th className="py-2.5 px-4 font-medium">Site</th>
                <th className="py-2.5 px-4 font-medium">IP Address</th>
                <th className="py-2.5 px-4 font-medium">Trigger Source</th>
                <th className="py-2.5 px-4 font-medium">Operational State</th>
                <th className="py-2.5 px-4 font-medium">NOC Monitoring</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {maintServers.map((srv) => (
                <tr key={srv.id} className="hover:bg-slate-800/30">
                  <td className="py-2.5 px-4 font-mono font-medium text-slate-100">
                    {srv.hostname}
                  </td>
                  <td className="py-2.5 px-4 text-slate-300">
                    {siteMap.get(srv.siteId)?.shortName ?? srv.siteId}
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-slate-300">
                    {srv.ipAddress}
                  </td>
                  <td className="py-2.5 px-4 text-slate-300">
                    {srv.scheduledMaintenance ? 'Scheduled Interval' : 'Manual Operator'}
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-medium ${getStatusSurfaceClass(
                        srv.serviceStatus
                      )}`}
                    >
                      {getStatusLabel(srv.serviceStatus)}
                    </span>
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className={
                        srv.monitoringSuppressed
                          ? 'text-sky-400 font-medium'
                          : 'text-slate-400'
                      }
                    >
                      {srv.monitoringSuppressed ? 'Suppressed (Alerts Muted)' : 'Active'}
                    </span>
                  </td>
                </tr>
              ))}
              {maintServers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    No servers are currently in maintenance mode. Click &quot;Run Now&quot; on any window above or advance the simulation clock to test.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
