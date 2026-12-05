import React, { useState } from 'react';
import {
  Network,
  Plus,
  Power,
  Zap,
} from 'lucide-react';
import { InfrastructureState, RouteEntry, SwitchPort } from '../types/infra';
import {
  formatUptime,
  getStatusLabel,
  getStatusSurfaceClass,
} from '../utils/formatters';

interface NetworkEquipmentViewProps {
  state: InfrastructureState;
  onToggleDevicePower: (deviceId: string) => void;
  onToggleDeviceCongestion: (deviceId: string) => void;
  onToggleSwitchPort: (deviceId: string, portNumber: number) => void;
  onUpdatePortVlan: (deviceId: string, portNumber: number, vlanId: number) => void;
  onAddRoute: (deviceId: string, route: Omit<RouteEntry, 'id'>) => void;
}

export const NetworkEquipmentView: React.FC<NetworkEquipmentViewProps> = ({
  state,
  onToggleDevicePower,
  onToggleDeviceCongestion,
  onToggleSwitchPort,
  onUpdatePortVlan,
  onAddRoute,
}) => {
  const [selectedDevId, setSelectedDevId] = useState<string>(state.networkDevices[2]?.id ?? state.networkDevices[0].id);
  const [selectedPortNum, setSelectedPortNum] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'ports' | 'vlans' | 'routing'>('ports');
  const [newDest, setNewDest] = useState('10.70.0.0/16');
  const [newNextHop, setNewNextHop] = useState('172.31.0.22');
  const [newProtocol, setNewProtocol] = useState<'OSPF' | 'Static'>('OSPF');

  const selectedDev =
    state.networkDevices.find((d) => d.id === selectedDevId) ?? state.networkDevices[0];
  const selectedPort: SwitchPort | undefined =
    selectedDev.ports.find((p) => p.portNumber === selectedPortNum) ?? selectedDev.ports[0];

  const routersWithTables = state.networkDevices.filter(
    (d) => d.routingTable && d.routingTable.length > 0
  );

  return (
    <div className="p-6 space-y-6">
      {/* Sub-navigation */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center bg-slate-900 border border-slate-800 rounded-md p-1">
          <button
            type="button"
            onClick={() => setActiveTab('ports')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              activeTab === 'ports' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Switches, WAPs & Port Inspector
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('vlans')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              activeTab === 'vlans' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            VLANs & IPv4 Subnetting
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('routing')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              activeTab === 'routing' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Routing Tables (OSPF / Static)
          </button>
        </div>

        <div className="text-xs text-slate-400 font-mono">
          Protocols: VLAN · OSPF · STP · LACP · SNMP · NTP
        </div>
      </div>

      {activeTab === 'ports' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Device Inventory List */}
          <div className="xl:col-span-5 bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 text-xs font-semibold text-slate-200">
              Enterprise Network Equipment ({state.networkDevices.length})
            </div>
            <div className="divide-y divide-slate-800/80 max-h-[560px] overflow-y-auto">
              {state.networkDevices.map((dev) => {
                const site = state.sites.find((s) => s.id === dev.siteId);
                const isSelected = dev.id === selectedDev.id;
                return (
                  <div
                    key={dev.id}
                    onClick={() => {
                      setSelectedDevId(dev.id);
                      setSelectedPortNum(dev.ports[0]?.portNumber ?? 1);
                    }}
                    className={`px-4 py-3 cursor-pointer transition-colors flex items-center justify-between gap-3 ${
                      isSelected ? 'bg-sky-500/10' : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Network className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span className="font-mono text-xs font-semibold text-slate-100 truncate">
                          {dev.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                        {dev.type} · {site?.shortName} · <span className="font-mono">{dev.managementIp}</span>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded border text-[11px] font-medium shrink-0 ${getStatusSurfaceClass(
                        dev.status
                      )}`}
                    >
                      {getStatusLabel(dev.status)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Device & Switch Port Faceplate Inspector */}
          <div className="xl:col-span-7 space-y-4">
            <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-100">
                    {selectedDev.name}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {selectedDev.type} · {selectedDev.model} · Firmware {selectedDev.firmware}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleDevicePower(selectedDev.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-medium ${
                      selectedDev.powerOn
                        ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{selectedDev.powerOn ? 'Power Off' : 'Power On'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleDeviceCongestion(selectedDev.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-amber-500/30 bg-amber-500/10 text-amber-300 text-xs font-medium"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>{selectedDev.congested ? 'Clear Congestion' : 'Congest'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums bg-slate-900/60 border border-slate-800 rounded-md p-3">
                <div>
                  <div className="text-slate-400 text-[11px]">Mgmt IP</div>
                  <div className="text-slate-100 mt-0.5">{selectedDev.managementIp}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">MAC</div>
                  <div className="text-slate-100 mt-0.5">{selectedDev.macAddress}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">CPU / Mem</div>
                  <div className="text-slate-100 mt-0.5">
                    {selectedDev.cpuUsage}% / {selectedDev.memoryUsage}%
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Uptime</div>
                  <div className="text-slate-100 mt-0.5">{formatUptime(selectedDev.uptimeSeconds)}</div>
                </div>
              </div>

              {selectedDev.type === 'Wireless Access Point' && (
                <div className="text-xs bg-slate-900/60 border border-slate-800 rounded-md p-3 flex items-center justify-between">
                  <div>
                    <span className="text-slate-400">Broadcast SSID:</span>{' '}
                    <span className="font-mono text-slate-100">{selectedDev.ssid}</span>
                  </div>
                  <div className="font-mono text-sky-300 tabular-nums">
                    {selectedDev.status === 'online' ? selectedDev.connectedClients : 0} active wireless clients
                  </div>
                </div>
              )}

              {/* Visual Port Faceplate */}
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-medium text-slate-200">
                    Switch Port Matrix (Click port to inspect & configure)
                  </span>
                  <span className="text-slate-400 font-mono">
                    {selectedDev.ports.filter((p) => p.linkUp).length}/{selectedDev.ports.length} link up
                  </span>
                </div>
                <div className="grid grid-cols-6 sm:grid-cols-8 gap-2 bg-[#0B1120] border border-slate-800 rounded-md p-3">
                  {selectedDev.ports.map((port) => {
                    const isSel = port.portNumber === selectedPort?.portNumber;
                    const colorCls = !port.adminUp
                      ? 'border-rose-500/40 bg-rose-950/30 text-rose-300'
                      : port.linkUp
                      ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                      : 'border-slate-700 bg-slate-900 text-slate-400';

                    return (
                      <button
                        key={port.portNumber}
                        type="button"
                        onClick={() => setSelectedPortNum(port.portNumber)}
                        className={`p-2 rounded border text-center font-mono text-[11px] transition-all ${colorCls} ${
                          isSel ? 'ring-2 ring-sky-400' : ''
                        }`}
                      >
                        <div className="font-semibold">P{port.portNumber}</div>
                        <div className="text-[9px] opacity-80">
                          {port.mode === 'trunk' ? 'TRK' : `V${port.vlanId}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Individual Port Inspection Panel */}
              {selectedPort && (
                <div className="border border-slate-800 bg-slate-900/50 rounded-md p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <span className="font-mono font-semibold text-slate-100">
                        {selectedPort.label}
                      </span>
                      <span className="text-slate-400 ml-2">
                        · {selectedPort.connectedDeviceName ?? 'No connected host'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleSwitchPort(selectedDev.id, selectedPort.portNumber)}
                      className={`px-3 py-1 rounded border font-medium ${
                        selectedPort.adminUp
                          ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                          : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {selectedPort.adminUp ? 'Shutdown Port' : 'Enable Port (no shut)'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
                    <div>
                      <div className="text-slate-400 text-[11px]">Link / STP</div>
                      <div className="text-slate-100">
                        {selectedPort.linkUp ? 'UP' : 'DOWN'} / {selectedPort.stpState}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[11px]">Speed / Mode</div>
                      <div className="text-slate-100">
                        {selectedPort.speedGbps}G {selectedPort.duplex} · {selectedPort.mode}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[11px]">RX / TX</div>
                      <div className="text-slate-100">
                        {selectedPort.rxMbps} / {selectedPort.txMbps} Mbps
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[11px]">MAC / LACP</div>
                      <div className="text-slate-100 truncate">
                        {selectedPort.macLearned ?? 'None'} {selectedPort.lacpGroup ? `(${selectedPort.lacpGroup})` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <label className="text-slate-400">Assign Port VLAN:</label>
                    <select
                      value={selectedPort.vlanId}
                      onChange={(e) =>
                        onUpdatePortVlan(
                          selectedDev.id,
                          selectedPort.portNumber,
                          Number(e.target.value)
                        )
                      }
                      className="px-2.5 py-1 rounded bg-slate-950 border border-slate-700 font-mono text-xs text-slate-100"
                    >
                      {state.vlans.map((v) => (
                        <option key={v.id} value={v.id}>
                          VLAN {v.id} — {v.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'vlans' && (
        <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                <th className="py-3 px-4 font-medium">VLAN ID</th>
                <th className="py-3 px-4 font-medium">Name</th>
                <th className="py-3 px-4 font-medium">IPv4 Subnet</th>
                <th className="py-3 px-4 font-medium">Default Gateway</th>
                <th className="py-3 px-4 font-medium">Security Zone</th>
                <th className="py-3 px-4 font-medium">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {state.vlans.map((v) => (
                <tr key={v.id} className="hover:bg-slate-800/35">
                  <td className="py-3 px-4 font-mono font-semibold text-sky-300 tabular-nums">
                    VLAN {v.id}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-100">{v.name}</td>
                  <td className="py-3 px-4 font-mono text-slate-200 tabular-nums">{v.subnet}</td>
                  <td className="py-3 px-4 font-mono text-slate-300 tabular-nums">{v.gateway}</td>
                  <td className="py-3 px-4 text-slate-300">{v.zone}</td>
                  <td className="py-3 px-4 text-slate-400">{v.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'routing' && (
        <div className="space-y-4">
          {routersWithTables.map((rtr) => (
            <div key={rtr.id} className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    {rtr.name} — Routing Table
                  </h3>
                  <p className="text-xs text-slate-400 font-mono">
                    Mgmt IP {rtr.managementIp} · OSPF Area 0.0.0.0
                  </p>
                </div>
                <span className={`px-2 py-0.5 rounded border text-xs ${getStatusSurfaceClass(rtr.status)}`}>
                  {getStatusLabel(rtr.status)}
                </span>
              </div>

              <div className="overflow-x-auto border border-slate-800 rounded-md">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400 font-sans">
                      <th className="py-2.5 px-3 font-medium">Destination CIDR</th>
                      <th className="py-2.5 px-3 font-medium">Next Hop</th>
                      <th className="py-2.5 px-3 font-medium">Interface</th>
                      <th className="py-2.5 px-3 font-medium">Protocol</th>
                      <th className="py-2.5 px-3 font-medium">Metric</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {rtr.routingTable?.map((rt) => (
                      <tr key={rt.id} className="hover:bg-slate-800/30">
                        <td className="py-2 px-3 text-slate-100">{rt.destination}</td>
                        <td className="py-2 px-3 text-slate-300">{rt.nextHop}</td>
                        <td className="py-2 px-3 text-slate-300">{rt.interfaceName}</td>
                        <td className="py-2 px-3 text-sky-300">{rt.protocol}</td>
                        <td className="py-2 px-3 text-slate-400 tabular-nums">{rt.metric}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {rtr.id === 'dev-hq-rtr01' && (
                <div className="flex flex-wrap items-end gap-2 pt-1 text-xs">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Destination CIDR</label>
                    <input
                      type="text"
                      value={newDest}
                      onChange={(e) => setNewDest(e.target.value)}
                      className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 font-mono text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Next Hop IP</label>
                    <input
                      type="text"
                      value={newNextHop}
                      onChange={(e) => setNewNextHop(e.target.value)}
                      className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 font-mono text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Protocol</label>
                    <select
                      value={newProtocol}
                      onChange={(e) => setNewProtocol(e.target.value as 'OSPF' | 'Static')}
                      className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
                    >
                      <option value="OSPF">OSPF</option>
                      <option value="Static">Static</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onAddRoute(rtr.id, {
                        destination: newDest,
                        nextHop: newNextHop,
                        interfaceName: 'Tu109 (Custom)',
                        protocol: newProtocol,
                        metric: 35,
                        active: true,
                      })
                    }
                    className="flex items-center gap-1 px-3 py-1.5 rounded bg-sky-600 text-white hover:bg-sky-500 font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Route</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
