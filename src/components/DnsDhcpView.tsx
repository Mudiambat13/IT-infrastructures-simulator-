import React, { useState } from 'react';
import {
  Database,
  Globe,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { DhcpScope, DnsRecord, DnsRecordType, InfrastructureState } from '../types/infra';

interface DnsDhcpViewProps {
  state: InfrastructureState;
  onToggleDnsService: () => void;
  onToggleDhcpService: () => void;
  onAddDnsRecord: (rec: Omit<DnsRecord, 'id'>) => void;
  onDeleteDnsRecord: (id: string) => void;
  onUpdateDhcpScope: (id: string, patch: Partial<DhcpScope>) => void;
  onReleaseLease: (leaseId: string) => void;
}

export const DnsDhcpView: React.FC<DnsDhcpViewProps> = ({
  state,
  onToggleDnsService,
  onToggleDhcpService,
  onAddDnsRecord,
  onDeleteDnsRecord,
  onUpdateDhcpScope,
  onReleaseLease,
}) => {
  const [activeTab, setActiveTab] = useState<'dns' | 'dhcp'>('dns');
  const [queryName, setQueryName] = useState('erp.company.local');
  const [queryType, setQueryType] = useState<DnsRecordType>('A');
  const [queryOutput, setQueryOutput] = useState<string | null>(null);

  const [newZone, setNewZone] = useState('company.local');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<DnsRecordType>('A');
  const [newValue, setNewValue] = useState('');

  const dcOnline = state.servers.find((s) => s.id === 'srv-ad-01')?.serviceStatus === 'online';
  const dnsHealthy = state.services.dnsOperational && dcOnline;
  const dhcpHealthy = state.services.dhcpOperational && dcOnline;

  const runDnsLookup = () => {
    if (!dnsHealthy) {
      setQueryOutput(
        `;; connection timed out; no DNS servers could be reached at 10.10.10.10 (${!dcOnline ? 'DC01 offline' : 'DNS service stopped'})`
      );
      return;
    }

    const clean = queryName.trim().toLowerCase();
    const direct = state.dnsRecords.find(
      (r) => r.name.toLowerCase() === clean && r.type === queryType
    );
    if (direct) {
      setQueryOutput(
        `Server: 10.10.10.10 (dc01.company.local)\n${direct.name}  IN  ${direct.type}  ${direct.value}  (TTL ${direct.ttl}s)`
      );
      return;
    }

    // Follow CNAME if querying A
    const cname = state.dnsRecords.find(
      (r) => r.name.toLowerCase() === clean && r.type === 'CNAME'
    );
    if (cname && queryType === 'A') {
      const target = state.dnsRecords.find(
        (r) => r.name.toLowerCase() === cname.value.toLowerCase() && r.type === 'A'
      );
      setQueryOutput(
        `Server: 10.10.10.10\n${cname.name}  IN  CNAME  ${cname.value}\n${
          target ? `${target.name}  IN  A  ${target.value}` : ';; Target A record not found'
        }`
      );
      return;
    }

    setQueryOutput(`** server can't find ${clean} (${queryType}): NXDOMAIN`);
  };

  const handleAddRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newValue.trim()) return;
    onAddDnsRecord({
      zone: newZone,
      name: newName.trim(),
      type: newType,
      value: newValue.trim(),
      ttl: 300,
    });
    setNewName('');
    setNewValue('');
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center bg-slate-900 border border-slate-800 rounded-md p-1">
          <button
            type="button"
            onClick={() => setActiveTab('dns')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded ${
              activeTab === 'dns' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>DNS Zones & Resolution</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('dhcp')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded ${
              activeTab === 'dhcp' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>DHCP Scopes & Leases</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleDnsService}
            className={`px-3 py-1.5 rounded border text-xs font-medium ${
              state.services.dnsOperational
                ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
            }`}
          >
            {state.services.dnsOperational ? 'Simulate DNS Failure' : 'Restore DNS Service'}
          </button>
          <button
            type="button"
            onClick={onToggleDhcpService}
            className={`px-3 py-1.5 rounded border text-xs font-medium ${
              state.services.dhcpOperational
                ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
            }`}
          >
            {state.services.dhcpOperational ? 'Simulate DHCP Failure' : 'Restore DHCP Service'}
          </button>
        </div>
      </div>

      {activeTab === 'dns' && (
        <div className="space-y-5">
          {/* Interactive DNS Resolution Simulator */}
          <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-100">
                  DNS Resolution Simulator (nslookup / dig)
                </h2>
                <p className="text-xs text-slate-400">
                  Primary Resolver 10.10.10.10 · Status:{' '}
                  <span className={dnsHealthy ? 'text-emerald-400' : 'text-rose-400'}>
                    {dnsHealthy ? 'Operational' : 'Service Failed'}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={queryName}
                  onChange={(e) => setQueryName(e.target.value)}
                  placeholder="Enter FQDN (e.g. erp.company.local)"
                  className="w-full pl-9 pr-3 py-1.5 rounded bg-slate-900 border border-slate-700 font-mono text-xs text-slate-100"
                />
              </div>
              <select
                value={queryType}
                onChange={(e) => setQueryType(e.target.value as DnsRecordType)}
                className="px-3 py-1.5 rounded bg-slate-900 border border-slate-700 font-mono text-xs text-slate-100"
              >
                <option value="A">A</option>
                <option value="AAAA">AAAA</option>
                <option value="CNAME">CNAME</option>
                <option value="MX">MX</option>
              </select>
              <button
                type="button"
                onClick={runDnsLookup}
                className="px-4 py-1.5 rounded bg-sky-600 text-white hover:bg-sky-500 text-xs font-medium"
              >
                Resolve Query
              </button>
            </div>

            {queryOutput && (
              <pre className="p-3 rounded bg-[#0B1120] border border-slate-800 font-mono text-xs text-slate-200 whitespace-pre-wrap">
                {queryOutput}
              </pre>
            )}
          </div>

          {/* DNS Records Table & Add Form */}
          <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
            <form
              onSubmit={handleAddRecord}
              className="p-4 border-b border-slate-800 flex flex-wrap items-end gap-2 text-xs bg-slate-900/40"
            >
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Zone</label>
                <select
                  value={newZone}
                  onChange={(e) => setNewZone(e.target.value)}
                  className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 font-mono text-slate-100"
                >
                  <option value="company.local">company.local</option>
                  <option value="aurelia-industrial.com">aurelia-industrial.com</option>
                  <option value="ot.company.local">ot.company.local</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Record Name (FQDN)</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="bi.company.local"
                  className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 font-mono text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Type</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as DnsRecordType)}
                  className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 font-mono text-slate-100"
                >
                  <option value="A">A</option>
                  <option value="AAAA">AAAA</option>
                  <option value="CNAME">CNAME</option>
                  <option value="MX">MX</option>
                </select>
              </div>
              <div className="flex-1 min-w-[180px]">
                <label className="block text-[11px] text-slate-400 mb-1">Target Value / IP</label>
                <input
                  type="text"
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  placeholder="10.10.10.60"
                  className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 font-mono text-slate-100"
                />
              </div>
              <button
                type="submit"
                className="flex items-center gap-1 px-3 py-1.5 rounded bg-sky-600 text-white hover:bg-sky-500 font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Record</span>
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                    <th className="py-3 px-4 font-medium">Zone</th>
                    <th className="py-3 px-4 font-medium">Record FQDN</th>
                    <th className="py-3 px-4 font-medium">Type</th>
                    <th className="py-3 px-4 font-medium">Value</th>
                    <th className="py-3 px-4 font-medium">TTL</th>
                    <th className="py-3 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 font-mono">
                  {state.dnsRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-800/35">
                      <td className="py-2.5 px-4 text-slate-400">{rec.zone}</td>
                      <td className="py-2.5 px-4 text-slate-100">{rec.name}</td>
                      <td className="py-2.5 px-4 text-sky-300">{rec.type}</td>
                      <td className="py-2.5 px-4 text-slate-200">{rec.value}</td>
                      <td className="py-2.5 px-4 text-slate-400 tabular-nums">{rec.ttl}s</td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteDnsRecord(rec.id)}
                          className="p-1 rounded text-slate-400 hover:text-rose-300 hover:bg-rose-500/10"
                          title="Delete DNS record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'dhcp' && (
        <div className="space-y-5">
          <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-100">
                  DHCP IPv4 Scopes & Address Pools
                </h2>
                <p className="text-xs text-slate-400">
                  Global DHCP Engine:{' '}
                  <span className={dhcpHealthy ? 'text-emerald-400' : 'text-rose-400'}>
                    {dhcpHealthy ? 'Allocating Leases' : 'Service Offline'}
                  </span>
                </p>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-800 rounded-md">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                    <th className="py-3 px-4 font-medium">Scope Name</th>
                    <th className="py-3 px-4 font-medium">Pool Range</th>
                    <th className="py-3 px-4 font-medium">Gateway / DNS</th>
                    <th className="py-3 px-4 font-medium">Utilization</th>
                    <th className="py-3 px-4 font-medium text-right">Scope State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {state.dhcpScopes.map((sc) => {
                    const pct = Math.round((sc.activeLeases / sc.totalAddresses) * 100);
                    return (
                      <tr key={sc.id} className="hover:bg-slate-800/35">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-100">{sc.name}</div>
                          <div className="font-mono text-[11px] text-slate-400">
                            {sc.subnet} / {sc.mask}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-200 tabular-nums">
                          {sc.rangeStart} – {sc.rangeEnd}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-300 tabular-nums">
                          GW {sc.gateway} · DNS {sc.dnsServer}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-200">
                          {sc.activeLeases}/{sc.totalAddresses} ({pct}%)
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onUpdateDhcpScope(sc.id, { enabled: !sc.enabled })}
                            className={`px-2.5 py-1 rounded border text-xs font-medium ${
                              sc.enabled && dhcpHealthy
                                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                                : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                            }`}
                          >
                            {sc.enabled ? 'Enabled' : 'Disabled'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-800 text-xs font-semibold text-slate-200">
              Active DHCP Leases ({state.dhcpLeases.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400 font-sans">
                    <th className="py-2.5 px-4 font-medium">IP Address</th>
                    <th className="py-2.5 px-4 font-medium">Hostname</th>
                    <th className="py-2.5 px-4 font-medium">MAC Address</th>
                    <th className="py-2.5 px-4 font-medium">Lease Type</th>
                    <th className="py-2.5 px-4 font-medium">Expires</th>
                    <th className="py-2.5 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {state.dhcpLeases.map((ls) => (
                    <tr key={ls.id} className="hover:bg-slate-800/35">
                      <td className="py-2.5 px-4 text-slate-100 tabular-nums">{ls.ipAddress}</td>
                      <td className="py-2.5 px-4 text-slate-200">{ls.hostname}</td>
                      <td className="py-2.5 px-4 text-slate-400">{ls.macAddress}</td>
                      <td className="py-2.5 px-4 text-sky-300">{ls.state}</td>
                      <td className="py-2.5 px-4 text-slate-400 tabular-nums">{ls.expiresInMin}m</td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onReleaseLease(ls.id)}
                          className="px-2 py-1 rounded border border-slate-700 text-slate-300 hover:bg-slate-800 font-sans"
                        >
                          Release Lease
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
