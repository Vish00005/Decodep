import React, { useEffect, useState } from 'react';
import { UserPlus, Users } from 'lucide-react';
import api from '../api/client';
import { useToast } from '../context/ToastContext';

const ROLES = ['Investigator', 'Custodian', 'Court Officer', 'Admin'];

export function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Investigator');
  const [submitting, setSubmitting] = useState(false);
  const { addToast } = useToast();

  useEffect(() => {
    api
      .get('/auth/users')
      .then((res) => setUsers(res.data.users))
      .catch((err) => addToast(err.response?.data?.error || 'Failed to load users.', 'error'))
      .finally(() => setLoading(false));
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/auth/users', { name, email, password, role });
      setUsers((prev) => [...prev, res.data.user]);
      setName('');
      setEmail('');
      setPassword('');
      addToast(`User ${res.data.user.name} created.`, 'success');
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to create user.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">User Management (Admin)</h2>
        <p className="text-sm text-slate-400">Manage role-based access accounts for the EvidenceChain vault.</p>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-[#111827] border border-[#F97316]/40 rounded-xl p-5 space-y-4"
      >
        <h3 className="font-semibold text-white flex items-center gap-2 text-sm">
          <UserPlus className="w-4 h-4 text-[#F97316]" /> Create New User
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            placeholder="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="bg-[#0B0F17] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#F97316]"
          />
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="bg-[#0B0F17] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#F97316]"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Password (min 6 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="bg-[#0B0F17] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#F97316]"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="bg-[#0B0F17] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#F97316]"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 rounded-lg bg-[#F97316] hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
        >
          {submitting ? 'Creating...' : 'Create User'}
        </button>
      </form>

      <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-2">
          <Users className="w-4 h-4 text-[#F97316]" />
          <h3 className="font-semibold text-white text-sm">Registered Vault Users ({users.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#0B0F17] text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-slate-400">
                    Loading users...
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u._id}>
                    <td className="px-4 py-3 font-medium text-white">{u.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-300">{u.email}</td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-[#F97316]/15 text-[#F97316] border border-[#F97316]/30">
                        {u.role}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
