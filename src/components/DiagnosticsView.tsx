import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Database,
  Play,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import {
  DnsQueryResult,
  DiagnosticTraceResult,
  FirewallProbeResult,
  listDiagnosticNodes,
  runDnsQuery,
  runFirewallRuleEval,
  runNetworkDiagnostic,
} from '../engine/diagnosticsEngine';
import { InfrastructureState, SecurityZone } from '../types/infra';

interface DiagnosticsViewProps {
  state: InfrastructureState;
}

const PRESETS = [
  {
    label: 'Dakar PC → ERP Johannesburg',
    sourceId: 'ep-dakar-01',
    target: 'erp.company.local',
    mode: 'traceroute' as const,
  },
  {
    label: 'Kolwezi SCADA → Lubumbashi Historian',
    sourceId: 'ep-minea-01',
    target: 'ot-hist-01',
    mode: 'traceroute' as const,
  },
  {
    label: 'Casablanca HR → Primary AD (DC01)',
    sourceId: 'ep-admin-01',
    target: 'dc01.company.local',
    mode: 'ping' as const,
  },
  {
    label: 'Lagos NOC → Accra CMMS Server',
    sourceId: 'ep-lagos-01',
    target: 'srv-accra-01',
    mode: 'traceroute' as const,
  },
];

const SECURITY_ZONES: SecurityZone[] = [
  'Corporate LAN',
  'Server Network',
  'DMZ',
  'Industrial OT Network',
  'Guest Network',
  'Internet',
];

export const DiagnosticsView: React.FC<DiagnosticsViewProps> = ({ state }) => {
  const nodes = useMemo(() => listDiagnosticNodes(state), [state]);

  const [activeTool, setActiveTool] = useState<'trace' | 'dns' | 'firewall'>('trace');
  const [traceMode, setTraceMode] = useState<'ping' | 'traceroute'>('traceroute');
  const [sourceNodeId, setSourceNodeId] = useState<string>('ep-dakar-01');
  const [targetQuery, setTargetQuery] = useState<string>('erp.company.local');
  const [traceResult, setTraceResult] = useState<DiagnosticTraceResult | null>(() =>
    runNetworkDiagnostic(state, 'ep-dakar-01', 'erp.company.local', 'traceroute')
  );

  // DNS tool state
  const [dnsQuery, setDnsQuery] = useState<string>('erp.company.local');
  const [dnsType, setDnsType] = useState<'A' | 'AAAA' | 'CNAME' | 'MX' | 'ANY'>('A');
  const [dnsResult, setDnsResult] = useState<DnsQueryResult | null>(null);

  // Firewall probe state
  const [fwSrcZone, setFwSrcZone] = useState<SecurityZone>('Corporate LAN');
  const [fwDstZone, setFwDstZone] = useState<SecurityZone>('Industrial OT Network');
  const [fwProto, setFwProto] = useState<'TCP' | 'UDP' | 'ICMP'>('TCP');
  const [fwPort, setFwPort] = useState<string>('443');
  const [fwResult, setFwResult] = useState<FirewallProbeResult | null>(null);

  const handleRunTrace = (
    srcId = sourceNodeId,
    tgt = targetQuery,
    mode = traceMode
  ) => {
    setTraceResult(runNetworkDiagnostic(state, srcId, tgt, mode));
  };

  const handleRunDns = () => {
    setDnsResult(runDnsQuery(state, dnsQuery, dnsType));
  };

  const handleRunFirewallProbe = () => {
    setFwResult(runFirewallRuleEval(state, fwSrcZone, fwDstZone, fwProto, fwPort));
  };

  return (
    <div className="p-6 space-y-6">
      {/* Tool Switcher & Quick Presets */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Live Network Diagnostics & Path Inspector
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Execute real-time ICMP ping, hop-by-hop traceroute, DNS resolution, and firewall zone checks against live topology state
            </p>
          </div>

          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-md p-0.5 text-xs">
            {(
              [
                { id: 'trace', label: 'Ping / Traceroute' },
                { id: 'dns', label: 'DNS Lookup' },
                { id: 'firewall', label: 'Firewall Probe' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTool(t.id)}
                className={`px-3 py-1.5 rounded font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTool === t.id
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {activeTool === 'trace' && (
          <div className="space-y-4 pt-2 border-t border-slate-800">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-4">
                <label className="block text-xs text-slate-400 mb-1.5">
                  Source Host / Entity
                </label>
                <select
                  value={sourceNodeId}
                  onChange={(e) => setSourceNodeId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-100 font-mono"
                >
                  {nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      [{n.siteName.split(' (')[0]}] {n.label} ({n.ipAddress})
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-4">
                <label className="block text-xs text-slate-400 mb-1.5">
                  Target Host, IP, or FQDN
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={targetQuery}
                    onChange={(e) => setTargetQuery(e.target.value)}
                    placeholder="e.g. erp.company.local or 10.20.10.15"
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-100 font-mono"
                  />
                  <select
                    aria-label="Pick target asset"
                    value=""
                    onChange={(e) => {
                      if (e.target.value) setTargetQuery(e.target.value);
                    }}
                    className="w-36 bg-slate-900 border border-slate-700 rounded-md px-2 py-2 text-xs text-slate-300"
                  >
                    <option value="">Select host...</option>
                    {nodes.map((n) => (
                      <option key={n.id} value={n.fqdn ?? n.ipAddress}>
                        {n.label} ({n.ipAddress})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs text-slate-400 mb-1.5">Mode</label>
                <div className="flex bg-slate-900 border border-slate-700 rounded-md p-0.5 text-xs">
                  {(['ping', 'traceroute'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTraceMode(m)}
                      className={`flex-1 py-1.5 rounded font-medium capitalize ${
                        traceMode === m
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-2">
                <button
                  type="button"
                  onClick={() => handleRunTrace()}
                  className="w-full flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Execute</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className="text-slate-400">Quick Probes:</span>
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setSourceNodeId(p.sourceId);
                    setTargetQuery(p.target);
                    setTraceMode(p.mode);
                    handleRunTrace(p.sourceId, p.target, p.mode);
                  }}
                  className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-slate-100 transition-colors whitespace-nowrap"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTool === 'dns' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end pt-2 border-t border-slate-800">
            <div className="md:col-span-6">
              <label className="block text-xs text-slate-400 mb-1.5">
                FQDN Hostname
              </label>
              <input
                type="text"
                value={dnsQuery}
                onChange={(e) => setDnsQuery(e.target.value)}
                placeholder="e.g. erp.company.local, docs.company.local"
                className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-100 font-mono"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs text-slate-400 mb-1.5">Record Type</label>
              <select
                value={dnsType}
                onChange={(e) =>
                  setDnsType(e.target.value as 'A' | 'AAAA' | 'CNAME' | 'MX' | 'ANY')
                }
                className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-100 font-mono"
              >
                <option value="A">A (IPv4)</option>
                <option value="AAAA">AAAA (IPv6)</option>
                <option value="CNAME">CNAME (Alias)</option>
                <option value="MX">MX (Mail)</option>
                <option value="ANY">ANY</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <button
                type="button"
                onClick={handleRunDns}
                className="w-full flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium whitespace-nowrap"
              >
                <Database className="w-3.5 h-3.5" />
                <span>Query DNS</span>
              </button>
            </div>
          </div>
        )}

        {activeTool === 'firewall' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end pt-2 border-t border-slate-800">
            <div className="md:col-span-3">
              <label className="block text-xs text-slate-400 mb-1.5">Source Zone</label>
              <select
                value={fwSrcZone}
                onChange={(e) => setFwSrcZone(e.target.value as SecurityZone)}
                className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-100"
              >
                {SECURITY_ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs text-slate-400 mb-1.5">
                Destination Zone
              </label>
              <select
                value={fwDstZone}
                onChange={(e) => setFwDstZone(e.target.value as SecurityZone)}
                className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-100"
              >
                {SECURITY_ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-slate-400 mb-1.5">Protocol</label>
              <select
                value={fwProto}
                onChange={(e) => setFwProto(e.target.value as 'TCP' | 'UDP' | 'ICMP')}
                className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-100 font-mono"
              >
                <option value="TCP">TCP</option>
                <option value="UDP">UDP</option>
                <option value="ICMP">ICMP</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-slate-400 mb-1.5">Port</label>
              <input
                type="text"
                value={fwPort}
                onChange={(e) => setFwPort(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-100 font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="button"
                onClick={handleRunFirewallProbe}
                className="w-full flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Evaluate Policy</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Results Area */}
      {activeTool === 'trace' && traceResult && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Hop-by-Hop Breakdown */}
          <div className="xl:col-span-7 bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                {traceResult.reachable ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-400" />
                )}
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    {traceResult.reachable ? 'Path Reachable' : 'Path Interrupted'} ·{' '}
                    <span className="font-mono text-slate-300">
                      {traceResult.source.label} → {traceResult.targetLabel}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {traceResult.failureReason ?? traceResult.firewallVerdict}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-slate-300">
                <span>RTT: {traceResult.rttAvgMs} ms</span>
                <span>Loss: {traceResult.packetLossPct}%</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                    <th className="py-2.5 px-4 font-medium">Hop</th>
                    <th className="py-2.5 px-4 font-medium">Device / Node</th>
                    <th className="py-2.5 px-4 font-medium">IP Address</th>
                    <th className="py-2.5 px-4 font-medium">Site</th>
                    <th className="py-2.5 px-4 font-medium">Transport</th>
                    <th className="py-2.5 px-4 font-medium text-right">Cum. RTT</th>
                    <th className="py-2.5 px-4 font-medium">State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {traceResult.hops.map((h) => (
                    <tr key={`${h.hop}-${h.deviceId}`} className="hover:bg-slate-800/30">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-400">
                        {h.hop}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-100">{h.name}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-300">
                        {h.ipAddress}
                      </td>
                      <td className="py-2.5 px-4 text-slate-300">{h.siteName}</td>
                      <td className="py-2.5 px-4 text-slate-400">{h.mediaType}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-200">
                        {h.status === 'unreachable' ? '—' : `${h.rttMs} ms`}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`text-xs font-medium ${
                            h.status === 'ok'
                              ? 'text-emerald-400'
                              : h.status === 'degraded'
                              ? 'text-amber-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {h.status === 'ok'
                            ? 'Forwarding'
                            : h.status === 'degraded'
                            ? 'Congested'
                            : h.status === 'blocked'
                            ? 'FW Denied'
                            : 'Timeout'}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {traceResult.hops.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        {traceResult.failureReason ?? 'No forwarding hops completed.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Monospace CLI Transcript */}
          <div className="xl:col-span-5 bg-[#0B1120] border border-slate-800 rounded-lg overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-800 bg-[#111827] flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-slate-200 font-medium">
                <Terminal className="w-4 h-4 text-sky-400" />
                <span>Diagnostic Console Output</span>
              </div>
              <span className="font-mono text-slate-400">
                {traceResult.source.zone} → {traceResult.resolvedIp}
              </span>
            </div>
            <pre className="p-4 text-xs font-mono text-slate-200 leading-relaxed overflow-x-auto flex-1 whitespace-pre-wrap">
              {traceResult.cliTranscript.join('\n')}
            </pre>
            <div className="px-4 py-2.5 border-t border-slate-800 bg-[#111827] text-xs text-slate-400 flex items-center justify-between">
              <span>Firewall Policy: {traceResult.firewallVerdict}</span>
              <Activity className="w-3.5 h-3.5 text-slate-500" />
            </div>
          </div>
        </div>
      )}

      {activeTool === 'dns' && (
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4">
          {dnsResult ? (
            <>
              <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                <div className="font-medium text-slate-100">
                  Resolver: <span className="font-mono text-sky-400">{dnsResult.serverUsed}</span>
                </div>
                <div className="font-mono text-slate-400 tabular-nums">
                  {dnsResult.dnsOperational
                    ? `Query time: ${dnsResult.latencyMs} ms`
                    : 'Resolver Unreachable'}
                </div>
              </div>
              {dnsResult.error ? (
                <div className="p-3 rounded border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
                  {dnsResult.error}
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 px-3 font-medium">Name</th>
                      <th className="py-2 px-3 font-medium">Type</th>
                      <th className="py-2 px-3 font-medium">Zone</th>
                      <th className="py-2 px-3 font-medium">Resolved Value</th>
                      <th className="py-2 px-3 font-medium text-right">TTL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 font-mono">
                    {dnsResult.answers.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2 px-3 text-slate-100">{a.name}</td>
                        <td className="py-2 px-3 text-sky-400">{a.type}</td>
                        <td className="py-2 px-3 text-slate-400">{a.zone}</td>
                        <td className="py-2 px-3 text-emerald-400">{a.value}</td>
                        <td className="py-2 px-3 text-right text-slate-300 tabular-nums">
                          {a.ttl}s
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-400">
              Enter an internal or public FQDN (for example <span className="font-mono text-slate-200">erp.company.local</span>) and click Query DNS.
            </p>
          )}
        </div>
      )}

      {activeTool === 'firewall' && (
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          {fwResult ? (
            <div className="space-y-3 text-xs">
              <div className="flex items-center gap-2">
                {fwResult.action === 'ALLOW' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-400" />
                )}
                <span className="font-semibold text-slate-100">
                  Policy Decision: {fwResult.action}
                </span>
              </div>
              <p className="text-slate-300">{fwResult.reason}</p>
              {fwResult.matchedRule && (
                <div className="font-mono text-slate-400 pt-2 border-t border-slate-800">
                  Rule #{fwResult.matchedRule.priority} · {fwResult.matchedRule.sourceZone} →{' '}
                  {fwResult.matchedRule.destinationZone} · {fwResult.matchedRule.protocol}/
                  {fwResult.matchedRule.port}
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Select source and destination security zones, protocol, and port to test live firewall ACL enforcement.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
