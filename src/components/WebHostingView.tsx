import React from 'react';
import {
  Activity,
  AlertTriangle,
  Database,
  Globe,
  Lock,
  Power,
  RefreshCw,
  Rocket,
  ShieldAlert,
} from 'lucide-react';
import { InfrastructureState } from '../types/infra';
import { getStatusLabel, getStatusSurfaceClass } from '../utils/formatters';

interface WebHostingViewProps {
  state: InfrastructureState;
  onWebAction: (
    appId: string,
    action: 'deploy' | 'restart_server' | 'toggle_downtime' | 'expire_ssl' | 'renew_ssl' | 'toggle_traffic' | 'toggle_db_fail'
  ) => void;
}

export const WebHostingView: React.FC<WebHostingViewProps> = ({ state, onWebAction }) => {
  return (
    <div className="p-6 space-y-5">
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-100">
            Enterprise Web & Application Hosting (Nginx · Apache · IIS)
          </h2>
          <p className="text-slate-400 mt-0.5">
            Applications respond dynamically to host server status, database health, perimeter firewall, and DNS availability
          </p>
        </div>
        <div className="font-mono text-slate-300 tabular-nums">
          Total RPS: {state.webApps.reduce((a, w) => a + w.requestRateRps, 0).toLocaleString()} req/s
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {state.webApps.map((app) => {
          const hostServer = state.servers.find((s) => s.id === app.serverId);
          return (
            <div
              key={app.id}
              className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-sky-400 shrink-0" />
                    <h3 className="font-display text-sm font-semibold text-slate-100 truncate">
                      {app.name}
                    </h3>
                  </div>
                  <div className="mt-1 font-mono text-xs text-slate-400 truncate">
                    https://{app.domain} · {app.engine} · v{app.deployVersion}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded border text-xs font-medium shrink-0 ${getStatusSurfaceClass(
                    app.status
                  )}`}
                >
                  {getStatusLabel(app.status)}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-900/60 border border-slate-800 rounded-md p-3 font-mono text-xs tabular-nums">
                <div>
                  <div className="text-slate-400 text-[11px]">Host / IP</div>
                  <div className="text-slate-100 truncate">{hostServer?.hostname}</div>
                  <div className="text-slate-400 text-[10px]">{app.ipAddress}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Traffic</div>
                  <div className="text-slate-100">{app.requestRateRps} req/s</div>
                  <div className="text-slate-400 text-[10px]">{app.responseTimeMs} ms avg</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">SLA / Errors</div>
                  <div className="text-slate-100">{app.availabilityPct}%</div>
                  <div className={app.httpErrorRatePct > 2 ? 'text-rose-400 text-[10px]' : 'text-slate-400 text-[10px]'}>
                    {app.httpErrorRatePct}% HTTP err
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">TLS / SSL</div>
                  <div
                    className={`flex items-center gap-1 ${
                      app.sslStatus === 'Expired'
                        ? 'text-rose-400'
                        : app.sslStatus === 'Expiring Soon'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>{app.sslStatus}</span>
                  </div>
                  <div className="text-slate-400 text-[10px]">{app.sslDaysRemaining}d left</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => onWebAction(app.id, 'deploy')}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded border border-sky-500/30 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20"
                >
                  <Rocket className="w-3.5 h-3.5" />
                  <span>Deploy Release</span>
                </button>
                <button
                  type="button"
                  onClick={() => onWebAction(app.id, 'restart_server')}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-700 text-slate-200 hover:bg-slate-800"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Restart Server</span>
                </button>
                <button
                  type="button"
                  onClick={() => onWebAction(app.id, 'toggle_downtime')}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded border ${
                    app.adminStopped
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{app.adminStopped ? 'Restore Site' : 'Simulate Downtime'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onWebAction(app.id, app.sslStatus === 'Expired' ? 'renew_ssl' : 'expire_ssl')
                  }
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded border border-amber-500/30 bg-amber-500/10 text-amber-300"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>{app.sslStatus === 'Expired' ? 'Renew SSL' : 'Expire SSL'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onWebAction(app.id, 'toggle_traffic')}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded border ${
                    app.highTrafficSpike
                      ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>{app.highTrafficSpike ? 'Normalize Traffic' : 'High Traffic'}</span>
                </button>
                {app.dbServerId && (
                  <button
                    type="button"
                    onClick={() => onWebAction(app.id, 'toggle_db_fail')}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded border ${
                      app.dbConnectionFailed
                        ? 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                        : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {app.dbConnectionFailed ? (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    ) : (
                      <Database className="w-3.5 h-3.5" />
                    )}
                    <span>{app.dbConnectionFailed ? 'Fix DB Link' : 'Fail DB Conn'}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
