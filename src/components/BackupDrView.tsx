import React from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  HardDrive,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { InfrastructureState } from '../types/infra';

interface BackupDrViewProps {
  state: InfrastructureState;
  onBackupAction: (
    jobId: string,
    action: 'sync' | 'ransomware' | 'restore' | 'toggle_immutable'
  ) => void;
  onDrFailover: (planId: string) => void;
}

export const BackupDrView: React.FC<BackupDrViewProps> = ({
  state,
  onBackupAction,
  onDrFailover,
}) => {
  const siteMap = new Map(state.sites.map((s) => [s.id, s]));
  const serverMap = new Map(state.servers.map((s) => [s.id, s]));

  const healthyJobs = state.backupJobs.filter((j) => j.status === 'Healthy').length;
  const compromisedJobs = state.backupJobs.filter((j) => j.compromised).length;
  const avgRpoLag =
    state.backupJobs.length > 0
      ? (
          state.backupJobs.reduce((acc, j) => acc + j.currentRpoLagMin, 0) /
          state.backupJobs.length
        ).toFixed(1)
      : '0.0';
  const failedOverCount = state.drPlans.filter((p) => p.activeSite === 'dr').length;

  return (
    <div className="p-6 space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Replication Jobs Healthy</span>
            <HardDrive className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {healthyJobs}/{state.backupJobs.length}
            </span>
            <span className="font-mono text-xs text-slate-400">SAN / Veeam Vaults</span>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Mean RPO Replication Lag</span>
            <RefreshCw className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {avgRpoLag} min
            </span>
            <span className="font-mono text-xs text-slate-400">Target &lt; 30 min</span>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active DR Site Failovers</span>
            <ArrowLeftRight className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {failedOverCount}/{state.drPlans.length}
            </span>
            <span className="font-mono text-xs text-slate-400">JNB ↔ Lagos / Accra / Dakar</span>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Integrity / Ransomware Alerts</span>
            <ShieldAlert
              className={`w-4 h-4 ${
                compromisedJobs > 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span
              className={`font-mono text-2xl font-semibold tabular-nums ${
                compromisedJobs > 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {compromisedJobs}
            </span>
            <span className="font-mono text-xs text-slate-400">
              {compromisedJobs > 0 ? 'Restore Required' : 'Snapshots Verified'}
            </span>
          </div>
        </div>
      </div>

      {/* Inter-Site Backup & SAN Replication Jobs */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800">
          <h2 className="font-display text-sm font-semibold text-slate-100">
            Inter-Site Backup & SAN/NAS Replication Vaults
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Live replication status across Johannesburg, Lagos Offsite Vault, Lubumbashi, and Dakar. WAN or backup server outages degrade RPO automatically.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                <th className="py-3 px-4 font-medium">Replication Job</th>
                <th className="py-3 px-4 font-medium">Source → Target Host</th>
                <th className="py-3 px-4 font-medium">Size</th>
                <th className="py-3 px-4 font-medium">RPO Lag / Target</th>
                <th className="py-3 px-4 font-medium">Immutability</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {state.backupJobs.map((job) => {
                const srcSrv = serverMap.get(job.sourceServerId);
                const dstSrv = serverMap.get(job.targetServerId);
                const srcSite = siteMap.get(job.sourceSiteId);
                const dstSite = siteMap.get(job.targetSiteId);
                return (
                  <tr key={job.id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-100">{job.name}</div>
                      <div className="text-[11px] text-slate-400">{job.workload}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300">
                      <div>
                        {srcSrv?.hostname} ({srcSite?.shortName.split(' (')[0]})
                      </div>
                      <div className="text-[11px] text-slate-400">
                        → {dstSrv?.hostname} ({dstSite?.shortName.split(' (')[0]})
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-200">
                      {job.snapshotSizeTb} TB
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      <span
                        className={
                          job.currentRpoLagMin > job.rpoTargetMin
                            ? 'text-amber-400'
                            : 'text-slate-200'
                        }
                      >
                        {job.currentRpoLagMin}m
                      </span>
                      <span className="text-slate-500"> / {job.rpoTargetMin}m</span>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onBackupAction(job.id, 'toggle_immutable')}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium whitespace-nowrap ${
                          job.immutableLock
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                            : 'border-slate-700 bg-slate-900 text-slate-400'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        <span>{job.immutableLock ? 'WORM Locked' : 'Unlocked'}</span>
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium ${
                          job.status === 'Healthy'
                            ? 'text-emerald-400'
                            : job.status === 'Lagging'
                            ? 'text-amber-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {job.status === 'Healthy' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                        <span>{job.status}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onBackupAction(job.id, 'sync')}
                          className="px-2.5 py-1 rounded border border-sky-500/30 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20 text-[11px] font-medium whitespace-nowrap"
                        >
                          Sync Now
                        </button>
                        {job.compromised ? (
                          <button
                            type="button"
                            onClick={() => onBackupAction(job.id, 'restore')}
                            className="px-2.5 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-500 text-[11px] font-medium whitespace-nowrap"
                          >
                            Restore Snapshot
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onBackupAction(job.id, 'ransomware')}
                            className="px-2.5 py-1 rounded border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 text-[11px] font-medium whitespace-nowrap"
                          >
                            Simulate Ransomware
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Disaster Recovery Site Failover Orchestration */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800">
          <h2 className="font-display text-sm font-semibold text-slate-100">
            Disaster Recovery (PRA) Site Failover Orchestration
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Switch critical enterprise workloads between Johannesburg Primary DC and standby African hubs (Lagos, Accra, Dakar)
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-800">
          {state.drPlans.map((plan) => {
            const pSite = siteMap.get(plan.primarySiteId);
            const dSite = siteMap.get(plan.drSiteId);
            const pSrv = serverMap.get(plan.primaryServerId);
            const dSrv = serverMap.get(plan.drServerId);
            const isFailedOver = plan.activeSite === 'dr';

            return (
              <div key={plan.id} className="p-5 flex flex-col justify-between gap-4 text-xs">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-slate-100">
                      {plan.workloadName}
                    </h3>
                    <span
                      className={`font-mono text-[11px] font-medium shrink-0 ${
                        plan.status === 'Standby Ready'
                          ? 'text-emerald-400'
                          : plan.status === 'Failed Over'
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {plan.status}
                    </span>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-slate-800 font-mono tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Primary Host:</span>
                      <span className={!isFailedOver ? 'text-sky-400 font-semibold' : 'text-slate-300'}>
                        {pSrv?.hostname} ({pSite?.shortName.split(' (')[0]})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">DR Standby:</span>
                      <span className={isFailedOver ? 'text-amber-400 font-semibold' : 'text-slate-300'}>
                        {dSrv?.hostname} ({dSite?.shortName.split(' (')[0]})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Target RTO:</span>
                      <span className="text-slate-200">{plan.rtoMin} min</span>
                    </div>
                    {plan.lastFailoverTime && (
                      <div className="flex justify-between">
                        <span className="text-slate-400">Last Switch:</span>
                        <span className="text-slate-300">{plan.lastFailoverTime} UTC</span>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDrFailover(plan.id)}
                  className={`w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md font-medium transition-colors whitespace-nowrap ${
                    isFailedOver
                      ? 'bg-sky-600 hover:bg-sky-500 text-white'
                      : 'border border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                  }`}
                >
                  {isFailedOver ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Failback to Primary DC</span>
                    </>
                  ) : (
                    <>
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>Trigger DR Failover</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
