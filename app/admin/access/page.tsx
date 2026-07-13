'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import Toast from '@/components/Toast';
import ConfirmDialog from '@/components/ConfirmDialog';
import UserMenu from '@/components/UserMenu';

interface AccessConfig {
  admins: string[];
  developers: string[];
  viewers: string[];
  allowedDomain: string;
}

export default function AccessManagement() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [config, setConfig] = useState<AccessConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [newEmail, setNewEmail] = useState('');
  const [selectedRole, setSelectedRole] = useState<'admin' | 'developer' | 'viewer'>('developer');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [updatingEmail, setUpdatingEmail] = useState<string | null>(null);
  const [removingEmail, setRemovingEmail] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<{ show: boolean; email: string; role: string }>({ show: false, email: '', role: '' });
  const hasFetchedRef = useRef(false);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/');
    } else if (status === 'authenticated') {
      if (session?.user?.role !== 'admin') {
        router.push('/');
      } else {
        // Prevent double-fetch in React Strict Mode (dev only)
        if (hasFetchedRef.current) return;
        hasFetchedRef.current = true;

        loadAccessConfig();
      }
    }
  }, [status, session, router]);

  async function loadAccessConfig(showLoader = true) {
    if (showLoader) setIsLoading(true);
    try {
      const response = await fetch('/api/admin/access');
      if (response.ok) {
        const data = await response.json();
        setConfig(data);
      }
    } catch (error) {
      console.error('Failed to load access config:', error);
    } finally {
      if (showLoader) setIsLoading(false);
    }
  }

  async function addUser() {
    if (!newEmail.trim()) {
      setToast({ message: 'Please enter an email address', type: 'error' });
      return;
    }

    setIsAdding(true);
    try {
      const response = await fetch('/api/admin/access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add',
          email: newEmail.trim(),
          role: selectedRole,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setToast({ message: `${newEmail} added as ${selectedRole}.`, type: 'success' });
        setNewEmail('');
        // Reload without showing full-page loader (keep button loading)
        await loadAccessConfig(false);
      } else {
        setToast({ message: data.error || 'Failed to add user', type: 'error' });
      }
    } catch (error) {
      console.error('Failed to add user:', error);
      setToast({ message: 'Failed to add user', type: 'error' });
    } finally {
      setIsAdding(false);
    }
  }

  function handleRemoveClick(email: string, role: string) {
    setConfirmRemove({ show: true, email, role });
  }

  async function handleRoleChange(email: string, oldRole: string, newRole: string) {
    if (oldRole === newRole) return;

    setUpdatingEmail(email);
    try {
      const response = await fetch('/api/admin/access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add',
          email,
          role: newRole,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setToast({ message: `${email} updated to ${newRole}`, type: 'success' });
        await loadAccessConfig(false);
      } else {
        setToast({ message: data.error || 'Failed to update role', type: 'error' });
      }
    } catch (error) {
      console.error('Failed to update role:', error);
      setToast({ message: 'Failed to update role', type: 'error' });
    } finally {
      setUpdatingEmail(null);
    }
  }

  async function handleRemoveConfirm() {
    const { email, role } = confirmRemove;
    setConfirmRemove({ show: false, email: '', role: '' });
    setRemovingEmail(email);

    try {
      const response = await fetch('/api/admin/access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'remove',
          email,
          role,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setToast({ message: `${email} removed from ${role}s`, type: 'success' });
        // Reload without showing full-page loader (keep remove button loading)
        await loadAccessConfig(false);
      } else {
        setToast({ message: data.error || 'Failed to remove user', type: 'error' });
      }
    } catch (error) {
      console.error('Failed to remove user:', error);
      setToast({ message: 'Failed to remove user', type: 'error' });
    } finally {
      setRemovingEmail(null);
    }
  }

  if (status === 'loading' || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gushwork-bg">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-gushwork border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!config) return null;

  return (
    <div className="min-h-screen bg-gushwork-bg">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => router.push('/')}
                className="cursor-pointer hover:opacity-80"
              >
                <img src="/gushwork-logo.svg" alt="Gushwork" className="h-8 sm:h-9 w-auto" />
              </button>
              <div>
                <h1 className="text-lg sm:text-xl font-semibold text-gray-900">Access Management</h1>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <UserMenu />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Allowed Domain */}
        <div className="bg-white shadow-md rounded-lg p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Allowed Domain</h2>
          <div className="flex items-center gap-2">
            <span className="px-4 py-2 bg-zinc-100 text-zinc-800 rounded-lg font-mono border border-zinc-300">
              @{config.allowedDomain}
            </span>
            <p className="text-sm text-gray-600">
              All emails from this domain get Developer access by default
            </p>
          </div>
        </div>

        {/* Add User */}
        <div className="bg-white shadow-md rounded-lg p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Add User</h2>
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
            <input
              type="email"
              placeholder="email@gushwork.ai"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="flex-1 px-4 py-2 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-gushwork focus:border-gushwork shadow-sm w-full"
            />
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as any)}
              className="px-4 py-2 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-gushwork focus:border-gushwork shadow-sm w-full sm:w-auto"
            >
              <option value="admin">Admin</option>
              <option value="developer">Developer</option>
              <option value="viewer">Viewer</option>
            </select>
            <button
              onClick={addUser}
              disabled={isAdding}
              className="px-6 py-2 bg-linear-to-r from-gushwork to-gushwork-dark text-white rounded-lg font-medium hover:shadow-xl transition-all duration-200 shadow-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 w-full sm:w-auto whitespace-nowrap"
            >
              {isAdding && (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              )}
              {isAdding ? 'Adding...' : 'Add User'}
            </button>
          </div>
        </div>

        {/* All Users Table */}
        <div className="bg-white shadow-md rounded-lg overflow-hidden border border-zinc-200">
          <div className="p-6 border-b border-zinc-200">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">All Users</h2>
              <div className="flex items-center gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 bg-gushwork rounded-full"></span>
                  <span className="text-gray-600">Admin ({config.admins.length})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 bg-zinc-700 rounded-full"></span>
                  <span className="text-gray-600">Developer ({config.developers.length})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 bg-zinc-500 rounded-full"></span>
                  <span className="text-gray-600">Viewer ({config.viewers.length})</span>
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-linear-to-r from-zinc-50 to-zinc-100">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-bold text-zinc-700 uppercase tracking-wider">
                    Email
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-bold text-zinc-700 uppercase tracking-wider">
                    Role
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-bold text-zinc-700 uppercase tracking-wider">
                    Permissions
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-bold text-zinc-700 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {[...config.admins.map(e => ({ email: e, role: 'admin' as const })),
                  ...config.developers.map(e => ({ email: e, role: 'developer' as const })),
                  ...config.viewers.map(e => ({ email: e, role: 'viewer' as const }))
                ].map(({ email, role }) => (
                  <tr key={email} className="hover:bg-blue-50 transition-colors duration-150">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {email}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {updatingEmail === email ? (
                        <div className="flex items-center gap-2 text-sm text-gray-500">
                          <div className="w-4 h-4 border-2 border-gushwork border-t-transparent rounded-full animate-spin"></div>
                          Updating...
                        </div>
                      ) : (
                        <select
                          value={role}
                          onChange={(e) => handleRoleChange(email, role, e.target.value as 'admin' | 'developer' | 'viewer')}
                          className="px-3 py-1.5 bg-white border border-zinc-300 rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-gushwork focus:border-gushwork cursor-pointer"
                        >
                          <option value="admin">Admin</option>
                          <option value="developer">Developer</option>
                          <option value="viewer">Viewer</option>
                        </select>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {role === 'admin' && 'Can edit dev & prod, delete configs'}
                      {role === 'developer' && 'Can edit dev, view prod'}
                      {role === 'viewer' && 'Read-only access'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {removingEmail === email ? (
                        <div className="flex items-center gap-2 text-sm text-gray-500">
                          <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
                          Removing...
                        </div>
                      ) : (
                        <button
                          onClick={() => handleRemoveClick(email, role)}
                          className="px-3 py-1.5 bg-white border border-red-600 text-red-600 text-sm rounded-lg font-medium hover:bg-red-600 hover:text-white shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {config.admins.length === 0 && config.developers.length === 0 && config.viewers.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-gray-500">
                      No users yet. Add a user above to get started.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </main>

      {/* Confirm Remove Dialog */}
      <ConfirmDialog
        isOpen={confirmRemove.show}
        title="Remove User?"
        message={`Are you sure you want to remove ${confirmRemove.email} from ${confirmRemove.role}s? They will lose access immediately.`}
        confirmText="Remove"
        cancelText="Cancel"
        confirmColor="red"
        onConfirm={handleRemoveConfirm}
        onCancel={() => setConfirmRemove({ show: false, email: '', role: '' })}
      />

      {/* Toast Notification */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
