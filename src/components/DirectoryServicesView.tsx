import React, { useState } from 'react';
import {
  CheckCircle2,
  FolderTree,
  KeyRound,
  Lock,
  ShieldCheck,
  Unlock,
  XCircle,
} from 'lucide-react';
import { InfrastructureState, OuName, PasswordPolicy } from '../types/infra';

interface DirectoryServicesViewProps {
  state: InfrastructureState;
  onToggleAdService: () => void;
  onToggleUserLock: (userId: string) => void;
  onToggleUserEnabled: (userId: string) => void;
  onUpdatePasswordPolicy: (policy: PasswordPolicy) => void;
  onLogAuthFailureEvent: (username: string, reason: string) => void;
}

const ALL_OUS: OuName[] = [
  'Administration',
  'Finance',
  'Human Resources',
  'IT Department',
  'Production',
  'Maintenance',
  'Control Room',
];

export const DirectoryServicesView: React.FC<DirectoryServicesViewProps> = ({
  state,
  onToggleAdService,
  onToggleUserLock,
  onToggleUserEnabled,
  onUpdatePasswordPolicy,
  onLogAuthFailureEvent,
}) => {
  const [selectedOu, setSelectedOu] = useState<OuName | 'ALL'>('ALL');
  const [activeTab, setActiveTab] = useState<'users' | 'groups' | 'computers' | 'policy'>('users');
  const [authUser, setAuthUser] = useState('j.mudiambat');
  const [authPassLen, setAuthPassLen] = useState(16);
  const [authResult, setAuthResult] = useState<{ ok: boolean; detail: string } | null>(null);

  const primaryDc = state.servers.find((s) => s.id === 'srv-ad-01');
  const dcHealthy =
    state.services.adDomainOperational && primaryDc?.serviceStatus === 'online';

  const filteredUsers =
    selectedOu === 'ALL'
      ? state.adUsers
      : state.adUsers.filter((u) => u.ou === selectedOu);
  const filteredGroups =
    selectedOu === 'ALL'
      ? state.adGroups
      : state.adGroups.filter((g) => g.ou === selectedOu);
  const filteredComputers =
    selectedOu === 'ALL'
      ? state.adComputers
      : state.adComputers.filter((c) => c.ou === selectedOu);

  const runAuthTest = () => {
    const user = state.adUsers.find((u) => u.username === authUser);
    if (!dcHealthy) {
      const msg = 'Kerberos KDC unreachable (DC-AD-PRIMARY-01 offline or AD service stopped).';
      setAuthResult({ ok: false, detail: msg });
      onLogAuthFailureEvent(authUser, msg);
      return;
    }
    if (!user) {
      setAuthResult({ ok: false, detail: `Account ${authUser}@company.local not found.` });
      return;
    }
    if (!user.enabled) {
      const msg = `Account ${user.username} is disabled in OU=${user.ou}.`;
      setAuthResult({ ok: false, detail: msg });
      onLogAuthFailureEvent(user.username, msg);
      return;
    }
    if (user.lockedOut) {
      const msg = `Account ${user.username} is locked out per policy (${state.passwordPolicy.lockoutThreshold} bad attempts).`;
      setAuthResult({ ok: false, detail: msg });
      onLogAuthFailureEvent(user.username, msg);
      return;
    }
    if (authPassLen < state.passwordPolicy.minLength) {
      const msg = `Password length (${authPassLen}) violates minimum policy (${state.passwordPolicy.minLength} chars).`;
      setAuthResult({ ok: false, detail: msg });
      onLogAuthFailureEvent(user.username, msg);
      return;
    }
    setAuthResult({
      ok: true,
      detail: `Kerberos TGT issued for ${user.displayName} (${user.accessLevel}) · Groups: ${user.groups.join(', ')}`,
    });
  };

  return (
    <div className="p-6 space-y-6">
      {/* Domain Controller Banner */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-sky-400" />
            <h2 className="font-display text-base font-semibold text-slate-100">
              Active Directory Domain: company.local
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 font-mono">
            Primary DC: {primaryDc?.hostname} ({primaryDc?.ipAddress}) · Status:{' '}
            <span className={dcHealthy ? 'text-emerald-400' : 'text-rose-400'}>
              {dcHealthy ? 'Replicating & Authenticating' : 'Unavailable'}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleAdService}
          className={`px-3 py-1.5 rounded border text-xs font-medium ${
            state.services.adDomainOperational
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
              : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
          }`}
        >
          {state.services.adDomainOperational
            ? 'Simulate AD Service Outage'
            : 'Restore AD Service'}
        </button>
      </div>

      {/* Main Split: OU Tree + Tabs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* OU Tree */}
        <div className="lg:col-span-3 bg-[#111827] border border-slate-800 rounded-lg p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 pb-2 border-b border-slate-800">
            <FolderTree className="w-4 h-4 text-sky-400" />
            <span>Organizational Units (company.local)</span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedOu('ALL')}
            className={`w-full text-left px-2.5 py-1.5 rounded text-xs transition-colors ${
              selectedOu === 'ALL'
                ? 'bg-sky-500/15 text-sky-300 font-medium'
                : 'text-slate-300 hover:bg-slate-800/60'
            }`}
          >
            All Organizational Units ({state.adUsers.length} users)
          </button>
          {ALL_OUS.map((ou) => {
            const count = state.adUsers.filter((u) => u.ou === ou).length;
            return (
              <button
                key={ou}
                type="button"
                onClick={() => setSelectedOu(ou)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs transition-colors ${
                  selectedOu === ou
                    ? 'bg-sky-500/15 text-sky-300 font-medium'
                    : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <span className="truncate">{ou}</span>
                <span className="font-mono text-[11px] text-slate-400">{count}</span>
              </button>
            );
          })}

          {/* Interactive Authentication Simulator */}
          <div className="pt-4 mt-4 border-t border-slate-800 space-y-2.5 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-slate-200">
              <KeyRound className="w-3.5 h-3.5 text-sky-400" />
              <span>Authentication Simulator</span>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Account</label>
              <select
                value={authUser}
                onChange={(e) => setAuthUser(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 font-mono text-slate-100"
              >
                {state.adUsers.map((u) => (
                  <option key={u.id} value={u.username}>
                    {u.username}@company.local
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Password Length (Policy Min: {state.passwordPolicy.minLength})
              </label>
              <input
                type="number"
                min={4}
                max={32}
                value={authPassLen}
                onChange={(e) => setAuthPassLen(Number(e.target.value) || 8)}
                className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 font-mono text-slate-100"
              />
            </div>
            <button
              type="button"
              onClick={runAuthTest}
              className="w-full py-1.5 rounded bg-sky-600 text-white hover:bg-sky-500 font-medium"
            >
              Test Kerberos Logon
            </button>
            {authResult && (
              <div
                className={`p-2.5 rounded border text-[11px] flex items-start gap-2 ${
                  authResult.ok
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                {authResult.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                )}
                <span>{authResult.detail}</span>
              </div>
            )}
          </div>
        </div>

        {/* Directory Content Panel */}
        <div className="lg:col-span-9 bg-[#111827] border border-slate-800 rounded-lg overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center gap-2 flex-wrap">
            {(['users', 'groups', 'computers', 'policy'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 rounded text-xs font-medium capitalize transition-colors ${
                  activeTab === tab
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {tab === 'policy' ? 'Password Policy' : tab}
              </button>
            ))}
          </div>

          {activeTab === 'users' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                    <th className="py-3 px-4 font-medium">User & UPN</th>
                    <th className="py-3 px-4 font-medium">Organizational Unit</th>
                    <th className="py-3 px-4 font-medium">Security Groups</th>
                    <th className="py-3 px-4 font-medium">Access Level</th>
                    <th className="py-3 px-4 font-medium">Account State</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-800/35">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-100">{u.displayName}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {u.username}@company.local · {u.title}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-300">{u.ou}</td>
                      <td className="py-3 px-4 text-slate-400">{u.groups.join(' · ')}</td>
                      <td className="py-3 px-4 font-mono text-sky-300">{u.accessLevel}</td>
                      <td className="py-3 px-4 font-mono text-[11px]">
                        {!u.enabled ? (
                          <span className="text-rose-400">Disabled</span>
                        ) : u.lockedOut ? (
                          <span className="text-amber-400">Locked Out</span>
                        ) : (
                          <span className="text-emerald-400">Active · MFA On</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onToggleUserLock(u.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-700 text-slate-300 hover:bg-slate-800"
                          >
                            {u.lockedOut ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                            <span>{u.lockedOut ? 'Unlock' : 'Lock'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleUserEnabled(u.id)}
                            className="px-2 py-1 rounded border border-slate-700 text-slate-300 hover:bg-slate-800"
                          >
                            {u.enabled ? 'Disable' : 'Enable'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'groups' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                    <th className="py-3 px-4 font-medium">Group Name</th>
                    <th className="py-3 px-4 font-medium">OU</th>
                    <th className="py-3 px-4 font-medium">Scope</th>
                    <th className="py-3 px-4 font-medium">Members</th>
                    <th className="py-3 px-4 font-medium">Assigned Access Permissions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredGroups.map((g) => (
                    <tr key={g.id} className="hover:bg-slate-800/35">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-100">{g.name}</td>
                      <td className="py-3 px-4 text-slate-300">{g.ou}</td>
                      <td className="py-3 px-4 text-slate-400">{g.scope}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-200">{g.memberCount}</td>
                      <td className="py-3 px-4 text-slate-300">{g.permissions.join(' · ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'computers' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                    <th className="py-3 px-4 font-medium">Computer Object</th>
                    <th className="py-3 px-4 font-medium">OU</th>
                    <th className="py-3 px-4 font-medium">Operating System</th>
                    <th className="py-3 px-4 font-medium">Last Check-In</th>
                    <th className="py-3 px-4 font-medium">Domain Trust</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredComputers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-800/35">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-100">{c.name}</td>
                      <td className="py-3 px-4 text-slate-300">{c.ou}</td>
                      <td className="py-3 px-4 text-slate-300">{c.os}</td>
                      <td className="py-3 px-4 font-mono text-slate-400 tabular-nums">{c.lastCheckIn}</td>
                      <td className="py-3 px-4 font-mono text-emerald-400">
                        {c.trusted ? 'Trusted Kerberos' : 'Untrusted'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'policy' && (
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Minimum Password Length (chars)</label>
                <input
                  type="number"
                  min={6}
                  max={32}
                  value={state.passwordPolicy.minLength}
                  onChange={(e) =>
                    onUpdatePasswordPolicy({
                      ...state.passwordPolicy,
                      minLength: Number(e.target.value) || 8,
                    })
                  }
                  className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 font-mono text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Maximum Password Age (days)</label>
                <input
                  type="number"
                  min={15}
                  max={365}
                  value={state.passwordPolicy.maxAgeDays}
                  onChange={(e) =>
                    onUpdatePasswordPolicy({
                      ...state.passwordPolicy,
                      maxAgeDays: Number(e.target.value) || 90,
                    })
                  }
                  className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 font-mono text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Account Lockout Threshold (attempts)</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={state.passwordPolicy.lockoutThreshold}
                  onChange={(e) =>
                    onUpdatePasswordPolicy({
                      ...state.passwordPolicy,
                      lockoutThreshold: Number(e.target.value) || 5,
                    })
                  }
                  className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 font-mono text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Password History Enforced (count)</label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={state.passwordPolicy.historyCount}
                  onChange={(e) =>
                    onUpdatePasswordPolicy({
                      ...state.passwordPolicy,
                      historyCount: Number(e.target.value) || 12,
                    })
                  }
                  className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 font-mono text-slate-100"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
