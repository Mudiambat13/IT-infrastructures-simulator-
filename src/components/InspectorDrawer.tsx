import React from 'react';
import {
  Power,
  RefreshCw,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  InfrastructureState,
  ServerControlAction,
  SiteId,
} from '../types/infra';
import {
  formatBandwidth,
  formatUptime,
  getStatusLabel,
  getStatusSurfaceClass,
} from '../utils/formatters';
import { InspectTarget } from './TopologyView';

interface InspectorDrawerProps {
  target: InspectTarget;
  state: InfrastructureState;
  onClose: () => void;
  onToggleDevicePower: (deviceId: string) => void;
  onToggleDeviceCongestion: (deviceId: string) => void;
  onToggleSwitchPort: (deviceId: string, portNumber: number) => void;
  onServerAction: (serverId: string, action: ServerControlAction) => void;
  onToggleLinkAdmin: (linkId: string) => void;
  onToggleLinkCongestion: (linkId: string) => void;
  onToggleSiteInternet: (siteId: SiteId) => void;
  onToggleEndpointConnect: (epId: string) => void;
  onDrillIntoSite: (siteId: SiteId) => void;
}

export const InspectorDrawer: React.FC<InspectorDrawerProps> = ({
  target,
  state,
  onClose,
  onToggleDevicePower,
  onToggleDeviceCongestion,
  onToggleSwitchPort,
  onServerAction,
  onToggleLinkAdmin,
  onToggleLinkCongestion,
  onToggleSiteInternet,
  onToggleEndpointConnect,
  onDrillIntoSite,
}) => {
  if (!target) return null;

  return (
    <div className="fixed inset-y-0 right-0 w-full max-w-md bg-[#111827] border-l border-slate-800 shadow-2xl z-50 flex flex-col">
      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold text-slate-100">
          Infrastructure Inspector
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800"
          aria-label="Close inspector"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
        {target.kind === 'device' && (() => {
          const dev = state.networkDevices.find((d) => d.id === target.id);
          if (!dev) return null;
          return (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-display text-base font-semibold text-slate-100">
                    {dev.name}
                  </span>
                  <span className={`px-2 py-0.5 rounded border font-medium ${getStatusSurfaceClass(dev.status)}`}>
                    {getStatusLabel(dev.status)}
                  </span>
                </div>
                <div className="text-slate-400">
                  {dev.type} · {dev.model} · Zone: {dev.zone}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-900/70 border border-slate-800 rounded-md p-3 font-mono tabular-nums">
                <div>
                  <div className="text-slate-400 text-[11px]">Management IP</div>
                  <div className="text-slate-100 mt-0.5">{dev.managementIp}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">MAC Address</div>
                  <div className="text-slate-100 mt-0.5">{dev.macAddress}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">CPU / Memory</div>
                  <div className="text-slate-100 mt-0.5">{dev.cpuUsage}% / {dev.memoryUsage}%</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Uptime</div>
                  <div className="text-slate-100 mt-0.5">{formatUptime(dev.uptimeSeconds)}</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onToggleDevicePower(dev.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded border font-medium ${
                    dev.powerOn
                      ? 'bg-rose-500/10 text-rose-300 border-rose-500/30 hover:bg-rose-500/20'
                      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{dev.powerOn ? 'Power Off / Fail Device' : 'Power On Device'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleDeviceCongestion(dev.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 font-medium"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{dev.congested ? 'Clear Congestion' : 'Simulate Congestion'}</span>
                </button>
              </div>

              <div>
                <div className="text-slate-300 font-medium mb-2">
                  Port Interfaces ({dev.ports.filter((p) => p.linkUp).length}/{dev.ports.length} up)
                </div>
                <div className="divide-y divide-slate-800 border border-slate-800 rounded-md">
                  {dev.ports.slice(0, 12).map((port) => (
                    <div key={port.portNumber} className="px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono text-slate-200 truncate">
                          {port.label} · VLAN {port.vlanId}
                        </div>
                        <div className="text-slate-400 truncate">
                          {port.connectedDeviceName ?? 'Unassigned'} · {port.speedGbps}G
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleSwitchPort(dev.id, port.portNumber)}
                        className={`px-2 py-1 rounded border font-mono text-[11px] shrink-0 ${
                          port.adminUp
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                            : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                        }`}
                      >
                        {port.adminUp ? 'Admin UP' : 'Shut'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          );
        })()}

        {target.kind === 'server' && (() => {
          const srv = state.servers.find((s) => s.id === target.id);
          if (!srv) return null;
          return (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-display text-base font-semibold text-slate-100">
                    {srv.hostname}
                  </span>
                  <span className={`px-2 py-0.5 rounded border font-medium ${getStatusSurfaceClass(srv.serviceStatus)}`}>
                    {getStatusLabel(srv.serviceStatus)}
                  </span>
                </div>
                <div className="text-slate-400">
                  {srv.role} · {srv.os}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-900/70 border border-slate-800 rounded-md p-3 font-mono tabular-nums">
                <div>
                  <div className="text-slate-400 text-[11px]">IPv4 Address</div>
                  <div className="text-slate-100 mt-0.5">{srv.ipAddress}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">CPU / RAM</div>
                  <div className="text-slate-100 mt-0.5">{srv.cpuUtilization}% / {srv.ramUtilization}%</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Disk / Temp</div>
                  <div className="text-slate-100 mt-0.5">{srv.storageUtilization}% / {srv.temperatureC}°C</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Throughput</div>
                  <div className="text-slate-100 mt-0.5">{formatBandwidth(srv.networkThroughputMbps)}</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onServerAction(srv.id, srv.powerState === 'running' ? 'stop' : 'start')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700"
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{srv.powerState === 'running' ? 'Stop Server' : 'Start Server'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onServerAction(srv.id, 'restart')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Restart</span>
                </button>
                <button
                  type="button"
                  onClick={() => onServerAction(srv.id, 'maintenance')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-sky-500/30 bg-sky-500/10 text-sky-300"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>{srv.maintenanceMode ? 'Exit Maintenance' : 'Maintenance Mode'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onServerAction(srv.id, srv.overloaded ? 'recover' : 'overload')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-amber-500/30 bg-amber-500/10 text-amber-300"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{srv.overloaded ? 'Normalize Load' : 'Simulate Overload'}</span>
                </button>
              </div>
            </>
          );
        })()}

        {target.kind === 'link' && (() => {
          const lnk = state.links.find((l) => l.id === target.id);
          if (!lnk) return null;
          return (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-display text-base font-semibold text-slate-100">
                    {lnk.name}
                  </span>
                  <span className={`px-2 py-0.5 rounded border font-medium ${getStatusSurfaceClass(lnk.status)}`}>
                    {getStatusLabel(lnk.status)}
                  </span>
                </div>
                <div className="text-slate-400">
                  {lnk.mediaType} · Capacity {formatBandwidth(lnk.bandwidthMbps)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-900/70 border border-slate-800 rounded-md p-3 font-mono tabular-nums">
                <div>
                  <div className="text-slate-400 text-[11px]">Utilization</div>
                  <div className="text-slate-100 mt-0.5">{lnk.utilizationPct}%</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Latency</div>
                  <div className="text-slate-100 mt-0.5">{lnk.latencyMs} ms</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Packet Loss</div>
                  <div className="text-slate-100 mt-0.5">{lnk.packetLossPct}%</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Link Type</div>
                  <div className="text-slate-100 mt-0.5">{lnk.isWan ? 'Inter-Site WAN' : 'Local Trunk'}</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onToggleLinkAdmin(lnk.id)}
                  className={`px-3 py-1.5 rounded border font-medium ${
                    lnk.adminUp
                      ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  }`}
                >
                  {lnk.adminUp ? 'Simulate Link Cut / Fail' : 'Restore Link'}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleLinkCongestion(lnk.id)}
                  className="px-3 py-1.5 rounded border border-amber-500/30 bg-amber-500/10 text-amber-300 font-medium"
                >
                  {lnk.congested ? 'Clear Congestion' : 'Inject Link Congestion'}
                </button>
              </div>
            </>
          );
        })()}

        {target.kind === 'site' && (() => {
          const site = state.sites.find((s) => s.id === target.id);
          if (!site) return null;
          return (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-display text-base font-semibold text-slate-100">
                    {site.name}
                  </span>
                  <span className={`px-2 py-0.5 rounded border font-medium ${getStatusSurfaceClass(site.wanStatus)}`}>
                    {getStatusLabel(site.wanStatus)}
                  </span>
                </div>
                <p className="text-slate-300">{site.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-900/70 border border-slate-800 rounded-md p-3 font-mono tabular-nums">
                <div>
                  <div className="text-slate-400 text-[11px]">Local IPv4 Subnet</div>
                  <div className="text-slate-100 mt-0.5">{site.subnetCidr}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Public WAN IP</div>
                  <div className="text-slate-100 mt-0.5">{site.publicWanIp}</div>
                </div>
                <div className="col-span-2">
                  <div className="text-slate-400 text-[11px]">Carrier / Circuit</div>
                  <div className="text-slate-100 mt-0.5">{site.ispProvider}</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDrillIntoSite(site.id);
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded bg-sky-600 text-white hover:bg-sky-500 font-medium"
                >
                  Open Site Topology
                </button>
                <button
                  type="button"
                  onClick={() => onToggleSiteInternet(site.id)}
                  className={`px-3 py-1.5 rounded border font-medium ${
                    site.internetUp
                      ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  }`}
                >
                  {site.internetUp ? 'Simulate ISP Outage' : 'Restore ISP Circuit'}
                </button>
              </div>
            </>
          );
        })()}

        {target.kind === 'endpoint' && (() => {
          const ep = state.endpoints.find((e) => e.id === target.id);
          if (!ep) return null;
          return (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-display text-base font-semibold text-slate-100">
                    {ep.hostname}
                  </span>
                  <span className={`px-2 py-0.5 rounded border font-medium ${getStatusSurfaceClass(ep.connectionStatus)}`}>
                    {getStatusLabel(ep.connectionStatus)}
                  </span>
                </div>
                <div className="text-slate-400">{ep.type} · {ep.os}</div>
              </div>
              <div className="grid grid-cols-2 gap-3 bg-slate-900/70 border border-slate-800 rounded-md p-3 font-mono tabular-nums">
                <div>
                  <div className="text-slate-400 text-[11px]">IPv4 Address</div>
                  <div className="text-slate-100 mt-0.5">{ep.ipAddress}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">VLAN</div>
                  <div className="text-slate-100 mt-0.5">VLAN {ep.vlanId}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">MAC Address</div>
                  <div className="text-slate-100 mt-0.5">{ep.macAddress}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Port</div>
                  <div className="text-slate-100 mt-0.5">Port {ep.portNumber}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleEndpointConnect(ep.id)}
                className="px-3 py-1.5 rounded border border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700 font-medium"
              >
                {ep.adminConnected ? 'Disconnect Endpoint' : 'Reconnect Endpoint'}
              </button>
            </>
          );
        })()}
      </div>
    </div>
  );
};
