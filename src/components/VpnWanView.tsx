import React, { useState } from 'react';
import {
  Lock,
  Power,
  RefreshCw,
  Waypoints,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { InfrastructureState, SiteId, VpnTunnel } from '../types/infra';
import {
  formatBandwidth,
  formatUptime,
  getStatusLabel,
  getStatusSurfaceClass,
} from '../utils/formatters';

interface VpnWanViewProps {
  state: InfrastructureState;
  onVpnAction: (vpnId: string, action: 'establish' | 'disconnect' | 'restart' | 'fail') => void;
  onUpdateVpnParams: (
    vpnId: string,
    patch: Partial<Pick<VpnTunnel, 'encryption' | 'mtu' | 'bandwidthMbps'>>
  ) => void;
  onToggleSiteInternet: (siteId: SiteId) => void;
}

export const VpnWanView: React.FC<VpnWanViewProps> = ({
  state,
  onVpnAction,
  onUpdateVpnParams,
  onToggleSiteInternet,
}) => {
  const [editingVpnId, setEditingVpnId] = useState<string | null>(null);

  const chartData = state.vpns.map((v) => ({
    name: v.name.replace('IPSEC-HQ-TO-', '').replace('SSLVPN-HQ-', '').replace('CORP-VPN-', ''),
    throughput: v.throughputMbps,
    latency: v.latencyMs,
  }));

  return (
    <div className="p-6 space-y-6">
      {/* Geographical Sites WAN Circuits */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Multi-Site Enterprise WAN Circuits (10 Entités Afrique)
            </h2>
            <p className="text-xs text-slate-400">
              Simulate ISP circuit outages or inspect regional IP addressing schemes
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {state.sites.map((site) => (
            <div
              key={site.id}
              className="border border-slate-800 bg-slate-900/50 rounded-md p-3.5 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-slate-100">{site.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[11px] font-medium ${getStatusSurfaceClass(
                      site.wanStatus
                    )}`}
                  >
                    {getStatusLabel(site.wanStatus)}
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-1">{site.region}</div>
                <div className="mt-2 font-mono text-[11px] text-slate-300 tabular-nums space-y-0.5">
                  <div>LAN CIDR: {site.subnetCidr}</div>
                  <div>Public WAN: {site.publicWanIp}</div>
                  <div>Circuit: {site.ispProvider}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleSiteInternet(site.id)}
                className={`w-full py-1.5 rounded border text-xs font-medium transition-colors ${
                  site.internetUp
                    ? 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                    : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                }`}
              >
                {site.internetUp ? 'Simulate ISP Outage' : 'Restore ISP Circuit'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* VPN Tunnels Table */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Enterprise VPN Tunnels (IPsec / SSL / Remote Access / Corporate)
            </h2>
            <p className="text-xs text-slate-400">
              Disconnecting or failing a Site-to-Site VPN immediately isolates the remote location
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                <th className="py-3 px-4 font-medium">Tunnel & Type</th>
                <th className="py-3 px-4 font-medium">Endpoints & Public IPs</th>
                <th className="py-3 px-4 font-medium">Encryption</th>
                <th className="py-3 px-4 font-medium">Bandwidth / Throughput</th>
                <th className="py-3 px-4 font-medium">Latency / Loss</th>
                <th className="py-3 px-4 font-medium">Uptime</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Tunnel Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {state.vpns.map((vpn) => (
                <React.Fragment key={vpn.id}>
                  <tr className="hover:bg-slate-800/35">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <Waypoints className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span className="font-mono font-semibold text-slate-100">{vpn.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{vpn.type}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px]">
                      <div className="text-slate-200">
                        {vpn.localEndpoint} → {vpn.remoteEndpoint}
                      </div>
                      <div className="text-slate-400 mt-0.5">
                        {vpn.localPublicIp} → {vpn.remotePublicIp}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 text-slate-200 font-mono text-[11px]">
                        <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
                        <span>{vpn.encryption}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {vpn.ikeVersion} · MTU {vpn.mtu}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      <div className="text-slate-200">{formatBandwidth(vpn.throughputMbps)}</div>
                      <div className="text-[11px] text-slate-400">
                        Cap {formatBandwidth(vpn.bandwidthMbps)}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      <div className="text-slate-200">{vpn.latencyMs} ms</div>
                      <div className="text-[11px] text-slate-400">{vpn.packetLossPct}% loss</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300 tabular-nums">
                      {formatUptime(vpn.uptimeSeconds)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-medium ${getStatusSurfaceClass(
                          vpn.status
                        )}`}
                      >
                        {getStatusLabel(vpn.status)}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        {vpn.status === 'established' || vpn.status === 'degraded' ? (
                          <button
                            type="button"
                            onClick={() => onVpnAction(vpn.id, 'disconnect')}
                            className="px-2 py-1 rounded border border-slate-700 text-slate-300 hover:bg-slate-800 whitespace-nowrap"
                          >
                            Disconnect
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onVpnAction(vpn.id, 'establish')}
                            className="px-2 py-1 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
                          >
                            Establish
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onVpnAction(vpn.id, 'restart')}
                          title="Restart VPN tunnel"
                          className="p-1.5 rounded border border-slate-700 text-slate-300 hover:bg-slate-800"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onVpnAction(vpn.id, 'fail')}
                          title="Simulate tunnel failure"
                          className="p-1.5 rounded border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                        >
                          <Zap className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingVpnId(editingVpnId === vpn.id ? null : vpn.id)
                          }
                          title="Edit VPN parameters"
                          className="px-2 py-1 rounded border border-slate-700 text-slate-300 hover:bg-slate-800"
                        >
                          Params
                        </button>
                      </div>
                    </td>
                  </tr>

                  {editingVpnId === vpn.id && (
                    <tr className="bg-slate-900/90">
                      <td colSpan={8} className="p-4">
                        <div className="flex flex-wrap items-center gap-4 text-xs">
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">Cipher Suite</label>
                            <select
                              value={vpn.encryption}
                              onChange={(e) =>
                                onUpdateVpnParams(vpn.id, {
                                  encryption: e.target.value as VpnTunnel['encryption'],
                                })
                              }
                              className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono text-slate-100"
                            >
                              <option value="AES-256-GCM / SHA-384">AES-256-GCM / SHA-384</option>
                              <option value="ChaCha20-Poly1305">ChaCha20-Poly1305</option>
                              <option value="AES-128-CBC / SHA-256">AES-128-CBC / SHA-256</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">MTU (Bytes)</label>
                            <input
                              type="number"
                              value={vpn.mtu}
                              onChange={(e) =>
                                onUpdateVpnParams(vpn.id, { mtu: Number(e.target.value) || 1400 })
                              }
                              className="w-28 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono text-slate-100"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">Bandwidth Cap (Mbps)</label>
                            <input
                              type="number"
                              value={vpn.bandwidthMbps}
                              onChange={(e) =>
                                onUpdateVpnParams(vpn.id, {
                                  bandwidthMbps: Number(e.target.value) || 500,
                                })
                              }
                              className="w-32 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono text-slate-100"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setEditingVpnId(null)}
                            className="mt-4 px-3 py-1.5 rounded bg-sky-600 text-white font-medium"
                          >
                            Done
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* VPN Throughput Chart */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
        <h3 className="font-display text-sm font-semibold text-slate-100 mb-1">
          Tunnel Throughput Distribution (Mbps)
        </h3>
        <p className="text-xs text-slate-400 mb-4">
          Live encrypted tunnel traffic across regional IPsec, Corporate, SSL, and Remote Access VPNs
        </p>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
              <XAxis dataKey="name" stroke="#64748B" fontSize={11} />
              <YAxis stroke="#64748B" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0F172A',
                  borderColor: '#334155',
                  fontSize: '12px',
                  color: '#F1F5F9',
                }}
              />
              <Bar dataKey="throughput" name="Throughput (Mbps)" fill="#0EA5E9" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
