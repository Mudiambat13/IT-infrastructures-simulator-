import React, { useState } from 'react';
import {
  Plus,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  FirewallRule,
  InfrastructureState,
  SecurityEvent,
  SecurityZone,
} from '../types/infra';
import { getStatusLabel, getStatusSurfaceClass } from '../utils/formatters';

interface FirewallSecurityViewProps {
  state: InfrastructureState;
  onToggleFirewallRule: (ruleId: string) => void;
  onFlipFirewallRuleAction: (ruleId: string) => void;
  onAddFirewallRule: (rule: Omit<FirewallRule, 'id' | 'hitCount'>) => void;
  onToggleNatRule: (natId: string) => void;
  onTriggerSecurityEvent: (category: SecurityEvent['category']) => void;
  onToggleFirewallOutage: (fwId: string) => void;
}

const SECURITY_ZONES: SecurityZone[] = [
  'Internet',
  'DMZ',
  'Corporate LAN',
  'Server Network',
  'Industrial OT Network',
  'Guest Network',
];

export const FirewallSecurityView: React.FC<FirewallSecurityViewProps> = ({
  state,
  onToggleFirewallRule,
  onFlipFirewallRuleAction,
  onAddFirewallRule,
  onToggleNatRule,
  onTriggerSecurityEvent,
  onToggleFirewallOutage,
}) => {
  const [ruleName, setRuleName] = useState('');
  const [srcZone, setSrcZone] = useState<SecurityZone>('Corporate LAN');
  const [dstZone, setDstZone] = useState<SecurityZone>('Server Network');
  const [proto, setProto] = useState<'TCP' | 'UDP' | 'ICMP' | 'ANY'>('TCP');
  const [port, setPort] = useState('443');
  const [action, setAction] = useState<'ALLOW' | 'DENY'>('ALLOW');

  const firewalls = state.networkDevices.filter((d) => d.type === 'Firewall');

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim()) return;
    onAddFirewallRule({
      priority: (state.firewallRules.length + 1) * 10,
      name: ruleName.trim(),
      sourceZone: srcZone,
      destinationZone: dstZone,
      protocol: proto,
      port: port.trim() || 'ANY',
      action,
      enabled: true,
    });
    setRuleName('');
  };

  return (
    <div className="p-6 space-y-6">
      {/* Firewall Appliances & Outage Simulation */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {firewalls.map((fw) => (
          <div
            key={fw.id}
            className="bg-[#111827] border border-slate-800 rounded-lg p-5 flex items-center justify-between gap-4"
          >
            <div>
              <div className="flex items-center gap-2">
                {fw.powerOn ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                )}
                <span className="font-mono font-semibold text-sm text-slate-100">{fw.name}</span>
                <span
                  className={`px-2 py-0.5 rounded border text-[11px] font-medium ${getStatusSurfaceClass(
                    fw.status
                  )}`}
                >
                  {getStatusLabel(fw.status)}
                </span>
              </div>
              <div className="text-xs text-slate-400 mt-1 font-mono">
                {fw.model} · Mgmt {fw.managementIp} · Zone: {fw.zone}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggleFirewallOutage(fw.id)}
              className={`px-3 py-1.5 rounded border text-xs font-medium shrink-0 ${
                fw.powerOn
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                  : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
              }`}
            >
              {fw.powerOn ? 'Simulate Firewall Outage' : 'Restore Firewall'}
            </button>
          </div>
        ))}
      </div>

      {/* Security Event Simulator */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Simulated Security Events & Log Injection
            </h2>
            <p className="text-xs text-slate-400">
              Test firewall rule enforcement, intrusion blocking, and SOC alerting
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {(
            [
              'Unauthorized Connection',
              'Blocked Traffic',
              'Failed Authentication',
              'Expired Certificate',
              'Abnormal Traffic',
            ] as const
          ).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => onTriggerSecurityEvent(cat)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 font-medium"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{cat}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Access Control Policies */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-slate-100">
            Access Control Rules (6 Security Zones)
          </h2>
          <span className="text-xs text-slate-400">
            Note: Rule fw-4 enforces zero direct Internet access to Industrial OT Network
          </span>
        </div>

        <form
          onSubmit={handleAddRule}
          className="p-4 border-b border-slate-800 bg-slate-900/40 flex flex-wrap items-end gap-2 text-xs"
        >
          <div className="flex-1 min-w-[160px]">
            <label className="block text-[11px] text-slate-400 mb-1">Rule Name</label>
            <input
              type="text"
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="Allow BI Sync to Reporting"
              className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Source Zone</label>
            <select
              value={srcZone}
              onChange={(e) => setSrcZone(e.target.value as SecurityZone)}
              className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
            >
              {SECURITY_ZONES.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Destination Zone</label>
            <select
              value={dstZone}
              onChange={(e) => setDstZone(e.target.value as SecurityZone)}
              className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
            >
              {SECURITY_ZONES.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Proto / Port</label>
            <div className="flex gap-1">
              <select
                value={proto}
                onChange={(e) => setProto(e.target.value as FirewallRule['protocol'])}
                className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 font-mono text-slate-100"
              >
                <option value="TCP">TCP</option>
                <option value="UDP">UDP</option>
                <option value="ICMP">ICMP</option>
                <option value="ANY">ANY</option>
              </select>
              <input
                type="text"
                value={port}
                onChange={(e) => setPort(e.target.value)}
                className="w-20 px-2 py-1.5 rounded bg-slate-900 border border-slate-700 font-mono text-slate-100"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Action</label>
            <select
              value={action}
              onChange={(e) => setAction(e.target.value as 'ALLOW' | 'DENY')}
              className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 font-mono text-slate-100"
            >
              <option value="ALLOW">ALLOW</option>
              <option value="DENY">DENY</option>
            </select>
          </div>
          <button
            type="submit"
            className="flex items-center gap-1 px-3 py-1.5 rounded bg-sky-600 text-white hover:bg-sky-500 font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Policy</span>
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                <th className="py-3 px-4 font-medium">Priority / Rule</th>
                <th className="py-3 px-4 font-medium">Source Zone</th>
                <th className="py-3 px-4 font-medium">Destination Zone</th>
                <th className="py-3 px-4 font-medium">Service</th>
                <th className="py-3 px-4 font-medium">Action</th>
                <th className="py-3 px-4 font-medium">Hit Count</th>
                <th className="py-3 px-4 font-medium text-right">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {state.firewallRules.map((rule) => (
                <tr key={rule.id} className="hover:bg-slate-800/35">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-100">
                      <span className="font-mono text-slate-400 mr-2">#{rule.priority}</span>
                      {rule.name}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-300">{rule.sourceZone}</td>
                  <td className="py-3 px-4 text-slate-300">{rule.destinationZone}</td>
                  <td className="py-3 px-4 font-mono text-slate-200">
                    {rule.protocol}/{rule.port}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onFlipFirewallRuleAction(rule.id)}
                      className={`px-2 py-0.5 rounded border font-mono text-[11px] font-semibold ${
                        rule.action === 'ALLOW'
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                      }`}
                    >
                      {rule.action}
                    </button>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-300 tabular-nums">
                    {rule.hitCount.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onToggleFirewallRule(rule.id)}
                      className={`px-2.5 py-1 rounded border text-[11px] font-medium ${
                        rule.enabled
                          ? 'border-sky-500/30 bg-sky-500/10 text-sky-300'
                          : 'border-slate-700 text-slate-400'
                      }`}
                    >
                      {rule.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* NAT Rules & Connection Logs */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 text-xs font-semibold text-slate-200">
            NAT Translation Rules
          </div>
          <div className="divide-y divide-slate-800/80 text-xs">
            {state.natRules.map((nat) => (
              <div key={nat.id} className="px-4 py-3 flex items-center justify-between gap-2">
                <div>
                  <div className="font-medium text-slate-100">
                    <span className="font-mono text-sky-300 mr-1.5">{nat.type}</span>
                    {nat.name}
                  </div>
                  <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                    {nat.originalIp} → {nat.translatedIp} ({nat.interfaceName})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleNatRule(nat.id)}
                  className={`px-2 py-1 rounded border text-[11px] ${
                    nat.enabled
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  {nat.enabled ? 'Active' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-7 bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 text-xs font-semibold text-slate-200">
            Firewall Connection & Security Event Logs
          </div>
          <div className="divide-y divide-slate-800/80 max-h-72 overflow-y-auto text-xs">
            {state.securityEvents.map((ev) => (
              <div key={ev.id} className="px-4 py-3 flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
                    <span>{ev.timestamp}</span>
                    <span>·</span>
                    <span className="text-slate-200 font-semibold">{ev.category}</span>
                    <span>·</span>
                    <span>{ev.zonePath}</span>
                  </div>
                  <p className="text-slate-200 mt-1">{ev.message}</p>
                  <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                    Src {ev.sourceIp} → Dst {ev.destinationIp}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded border font-mono text-[11px] shrink-0 ${
                    ev.actionTaken === 'BLOCKED'
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  {ev.actionTaken}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
