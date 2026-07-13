'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import useSWR from 'swr';
import { ConfigMetadata } from '@/types/config';
import { canEditDev, canEditProd, canDelete, canCreate, UserRole } from '@/lib/rbac';
import Toast from './Toast';
import LoadingSpinner from './LoadingSpinner';
import ConfirmDialog from './ConfirmDialog';

interface ConfigListProps {
  env: 'dev' | 'prod';
  onEdit: (name: string) => void;
  onCompare: (name: string) => void;
  onDelete: (name: string) => void;
  onCreate: (name: string) => void;
}

// Fetcher function for SWR
const fetcher = async (url: string) => {
  const res = await fetch(url);

  // If the API returns an error, throw it so SWR can handle it
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || 'Failed to fetch');
  }

  return res.json();
};

export default function ConfigList({ env, onEdit, onCompare, onDelete, onCreate }: ConfigListProps) {
  const { data: session } = useSession();
  const userRole = (session?.user?.role as UserRole) || 'viewer';

  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newConfigName, setNewConfigName] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [deletingConfig, setDeletingConfig] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ show: boolean; configName: string }>({ show: false, configName: '' });

  // Check permissions based on role and environment
  const canEdit = env === 'dev' ? canEditDev(userRole) : canEditProd(userRole);
  const canDeleteConfig = canDelete(userRole);
  const canCreateConfig = canCreate(userRole);

  // Use SWR for data fetching with caching
  const { data, error, isLoading, mutate } = useSWR(
    `/api/configs/list?env=${env}`,
    fetcher,
    {
      revalidateOnFocus: false, // Don't refetch on window focus
      revalidateOnReconnect: true, // Refetch on reconnect
      dedupingInterval: 5000, // Dedupe requests within 5 seconds
    }
  );

  const configs = data?.configs || [];

  const filteredConfigs = configs.filter((config: ConfigMetadata) =>
    config.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  function handleDeleteClick(name: string) {
    setConfirmDelete({ show: true, configName: name });
  }

  async function handleDeleteConfirm() {
    const name = confirmDelete.configName;
    setConfirmDelete({ show: false, configName: '' });
    setDeletingConfig(name);

    try {
      const response = await fetch(`/api/configs/${env}/${name}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete config');
      }

      setToast({ message: `Config "${name}" deleted successfully`, type: 'success' });

      // Refresh cache with SWR
      mutate();
    } catch (err) {
      setToast({ message: `Failed to delete config "${name}"`, type: 'error' });
      console.error(err);
    } finally {
      setDeletingConfig(null);
    }
  }

  function handleCreateClick() {
    setNewConfigName('');
    setShowCreateDialog(true);
  }

  function handleCreateSubmit() {
    if (!newConfigName.trim()) {
      setToast({ message: 'Config name is required', type: 'error' });
      return;
    }

    // Check if config already exists
    if (configs.some((c: ConfigMetadata) => c.name === newConfigName)) {
      setToast({ message: 'Config with this name already exists', type: 'error' });
      return;
    }

    setShowCreateDialog(false);
    onCreate(newConfigName);
  }

  function formatDate(date?: Date) {
    if (!date) return 'N/A';
    const d = new Date(date);
    return d.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  if (error) {
    return (
      <div className="text-center py-8">
        <p className="text-red-600 mb-2 font-semibold">Failed to load configs</p>
        <p className="text-sm text-gray-600 mb-4">{error.message || 'Unknown error'}</p>
        <button
          onClick={() => mutate()}
          className="px-4 py-2 bg-linear-to-r from-gushwork to-gushwork-dark text-white rounded-lg font-medium hover:shadow-xl transition-all duration-200 shadow-md cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <LoadingSpinner size="lg" />
        <p className="mt-4 text-gray-600">Loading configs...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4">
        <input
          type="text"
          placeholder="Search configs..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1 px-4 py-2.5 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-gushwork focus:border-gushwork shadow-sm w-full"
        />
        <div className="flex gap-3 sm:gap-4">
          {canCreateConfig && (
            <button
              onClick={handleCreateClick}
              className="flex-1 sm:flex-none px-4 py-2 bg-linear-to-r from-gushwork to-gushwork-dark text-white rounded-lg font-medium hover:shadow-xl transition-all duration-200 shadow-lg cursor-pointer whitespace-nowrap"
            >
              Create New
            </button>
          )}
          <button
            onClick={() => mutate()}
            className="flex-1 sm:flex-none px-4 py-2 bg-linear-to-r from-zinc-600 to-zinc-700 text-white rounded-lg font-medium hover:from-zinc-700 hover:to-zinc-800 shadow-lg hover:shadow-xl transition-all duration-200 cursor-pointer whitespace-nowrap"
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="bg-white shadow-lg rounded-lg overflow-hidden border border-zinc-200 overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-linear-to-r from-zinc-50 to-zinc-100">
            <tr>
              <th className="px-6 py-4 text-left text-xs font-bold text-zinc-700 uppercase tracking-wider">
                Config Name
              </th>
              <th className="px-6 py-4 text-left text-xs font-bold text-zinc-700 uppercase tracking-wider">
                Last Modified
              </th>
              <th className="px-6 py-4 text-left text-xs font-bold text-zinc-700 uppercase tracking-wider">
                Size
              </th>
              <th className="px-6 py-4 text-left text-xs font-bold text-zinc-700 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredConfigs.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-6 py-4 text-center text-gray-500">
                  No configs found
                </td>
              </tr>
            ) : (
              filteredConfigs.map((config: ConfigMetadata) => (
                <tr key={config.name} className="hover:bg-blue-50 transition-colors duration-150">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-zinc-900">
                    {config.name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-zinc-600">
                    {formatDate(config.lastModified)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-zinc-600">
                    {config.size ? `${(config.size / 1024).toFixed(1)} KB` : 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    <div className="flex gap-2 items-center">
                      {deletingConfig === config.name ? (
                        <LoadingSpinner size="sm" />
                      ) : (
                        <>
                          {canEdit && (
                            <button
                              onClick={() => onEdit(config.name)}
                              className="px-3 py-1.5 bg-linear-to-r from-gushwork to-gushwork-dark text-white text-sm rounded-lg font-medium hover:shadow-lg transition-all duration-200 shadow-md cursor-pointer"
                            >
                              Edit
                            </button>
                          )}
                          <button
                            onClick={() => onCompare(config.name)}
                            className="px-3 py-1.5 bg-linear-to-r from-zinc-600 to-zinc-700 text-white text-sm rounded-lg font-medium hover:from-zinc-700 hover:to-zinc-800 shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer"
                          >
                            Compare
                          </button>
                          {canDeleteConfig && (
                            <button
                              onClick={() => handleDeleteClick(config.name)}
                              className="px-3 py-1.5 bg-white border border-red-600 text-red-600 text-sm rounded-lg font-medium hover:bg-red-600 hover:text-white shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer"
                            >
                              Delete
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create Config Dialog */}
      {showCreateDialog && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0, 0, 0, 0.4)' }}>
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h3 className="text-lg font-bold text-gray-900 mb-4">
              Create New Config
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Enter a name for the new config. It will be created in <span className="font-semibold">{env}</span> environment.
            </p>
            <input
              type="text"
              placeholder="ConfigName (e.g., CreateServicePage)"
              value={newConfigName}
              onChange={(e) => setNewConfigName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateSubmit()}
              className="w-full px-3 py-2 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-gushwork focus:border-gushwork shadow-sm mb-6"
              autoFocus
            />
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowCreateDialog(false)}
                className="px-6 py-2.5 bg-white border border-zinc-300 text-zinc-700 rounded-lg font-medium hover:bg-zinc-50 transition-all duration-200 shadow-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateSubmit}
                className="px-6 py-2.5 bg-linear-to-r from-gushwork to-gushwork-dark text-white rounded-lg font-medium hover:shadow-xl transition-all duration-200 shadow-lg cursor-pointer"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmDelete.show}
        title="Delete Config?"
        message={`Are you sure you want to delete "${confirmDelete.configName}"? This will cause runtime failures if the config is in use.`}
        confirmText="Delete"
        cancelText="Cancel"
        confirmColor="red"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setConfirmDelete({ show: false, configName: '' })}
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
