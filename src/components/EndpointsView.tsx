import React, { useState } from 'react';
import {
  Laptop,
  Power,
  RefreshCw,
  Search,
  Wifi,
  Zap,
} from 'lucide-react';
import { InfrastructureState } from '../types/infra';
import { getStatusLabel, getStatusSurfaceClass } from '../utils/formatters';

interface EndpointsViewProps {
  state: InfrastructureState;
  onEndpointAction: (
    epId: string,
    action: 'toggle_connect' | 'renew_dhcp' | 'restart' | 'toggle_failure'
  ) => void;
  onChangeEndpointVlan: (epId: string, vlanId: number) => void;
}

export const EndpointsView: React.FC<EndpointsViewProps> = ({
  state,
  onEndpointAction,
  onChangeEndpointVlan,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [dhcpFeedback, setDhcpFeedback] = useState<string | null>(null);

  const types = Array.from(new Set(state.endpoints.map((e) => e.type)));

  const filtered = state.endpoints.filter((e) => {
    const q = search.trim().toLowerCase();
    const matchesQ =
      !q ||
      e.hostname.toLowerCase().includes(q) ||
      e.ipAddress.includes(q) ||
      e.macAddress.toLowerCase().includes(q);
    const matchesT = typeFilter === 'ALL' || e.type === typeFilter;
    return matchesQ && matchesT;
  });

  const handleDhcpRenew = (epId: string, hostname: string) => {
    const dcAlive =
      state.services.dhcpOperational &&
      state.servers.find((s) => s.id === 'srv-ad-01')?.serviceStatus === 'online';
    onEndpointAction(epId, 'renew_dhcp');
    if (dcAlive) {
      setDhcpFeedback(`DHCPACK: Renewed IPv4 lease for ${hostname}.`);
    } else {
      setDhcpFeedback(`DHCPDISCOVER timeout: ${hostname} could not reach DHCP server (DHCP/DC01 offline).`);
    }
  };

  return (
    <div className="p-6 space-y-5">
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter endpoints by hostname, IP, or MAC..."
            className="w-full pl-9 pr-3 py-1.5 rounded-md bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Filter by endpoint device type"
          className="px-3 py-1.5 rounded-md bg-slate-900 border border-slate-700 text-xs text-slate-200"
        >
          <option value="ALL">All Endpoint Types ({state.endpoints.length})</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {dhcpFeedback && (
        <div className="px-4 py-2.5 rounded-md bg-slate-900 border border-slate-700 text-xs font-mono text-sky-300 flex items-center justify-between">
          <span>{dhcpFeedback}</span>
          <button
            type="button"
            onClick={() => setDhcpFeedback(null)}
            className="text-slate-400 hover:text-slate-200 ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                <th className="py-3 px-4 font-medium">Workstation / Endpoint</th>
                <th className="py-3 px-4 font-medium">IP / MAC</th>
                <th className="py-3 px-4 font-medium">Switch & Port</th>
                <th className="py-3 px-4 font-medium">VLAN Assignment</th>
                <th className="py-3 px-4 font-medium">Activity</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Admin Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filtered.map((ep) => {
                const sw = state.networkDevices.find((d) => d.id === ep.connectedSwitchId);
                const site = state.sites.find((s) => s.id === ep.siteId);
                return (
                  <tr key={ep.id} className="hover:bg-slate-800/35">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <Laptop className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span className="font-mono font-semibold text-slate-100">
                          {ep.hostname}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {ep.type} · {ep.os} · {site?.shortName}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      <div className="text-slate-100">{ep.ipAddress}</div>
                      <div className="text-[11px] text-slate-400">{ep.macAddress}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300">
                      <div>{sw?.name}</div>
                      <div className="text-[11px] text-slate-400">Port {ep.portNumber}</div>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={ep.vlanId}
                        onChange={(e) => onChangeEndpointVlan(ep.id, Number(e.target.value))}
                        aria-label={`Change VLAN for ${ep.hostname}`}
                        className="px-2 py-1 rounded bg-slate-900 border border-slate-700 font-mono text-[11px] text-slate-100"
                      >
                        {state.vlans.map((v) => (
                          <option key={v.id} value={v.id}>
                            VLAN {v.id} ({v.name})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-200">
                      <div>{(ep.networkActivityKbps / 1000).toFixed(2)} Mbps</div>
                      <div className="text-[11px] text-slate-400">
                        DHCP: {ep.lastDhcpRenewal}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-medium ${getStatusSurfaceClass(
                          ep.connectionStatus
                        )}`}
                      >
                        {getStatusLabel(ep.connectionStatus)}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onEndpointAction(ep.id, 'toggle_connect')}
                          title={ep.adminConnected ? 'Disconnect device' : 'Connect device'}
                          className={`p-1.5 rounded border ${
                            ep.adminConnected
                              ? 'border-slate-700 text-slate-300 hover:bg-rose-500/15 hover:text-rose-300'
                              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDhcpRenew(ep.id, ep.hostname)}
                          title="Simulate DHCP renewal"
                          className="p-1.5 rounded border border-slate-700 text-slate-300 hover:bg-slate-800"
                        >
                          <Wifi className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEndpointAction(ep.id, 'restart')}
                          title="Restart workstation"
                          className="p-1.5 rounded border border-slate-700 text-slate-300 hover:bg-slate-800"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEndpointAction(ep.id, 'toggle_failure')}
                          title="Simulate NIC / link failure"
                          className={`p-1.5 rounded border ${
                            ep.nicFailure
                              ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                              : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <Zap className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
