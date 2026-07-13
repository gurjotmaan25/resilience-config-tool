'use client';

import { useState, useEffect, useRef } from 'react';
import { ResilienceConfig } from '@/types/config';
import Toast from './Toast';
import ConfirmDialog from './ConfirmDialog';
import LoadingSpinner from './LoadingSpinner';

interface DiffViewerProps {
  configName: string;
  onBack: () => void;
  onSave: () => void;
}

export default function DiffViewer({ configName, onBack, onSave }: DiffViewerProps) {
  const [devConfig, setDevConfig] = useState<ResilienceConfig | null>(null);
  const [prodConfig, setProdConfig] = useState<ResilienceConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPromoting, setIsPromoting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [showPromoteConfirm, setShowPromoteConfirm] = useState(false);
  const hasFetchedRef = useRef<string | null>(null);

  useEffect(() => {
    // Prevent double-fetch in React Strict Mode (dev only)
    if (hasFetchedRef.current === configName) return;
    hasFetchedRef.current = configName;

    loadConfigs();
  }, [configName]);

  async function loadConfigs() {
    setIsLoading(true);
    try {
      const password = sessionStorage.getItem('auth_password');

      const [devRes, prodRes] = await Promise.all([
        fetch(`/api/configs/dev/${configName}`, {
          headers: { 'Authorization': `Bearer ${password}` },
        }),
        fetch(`/api/configs/prod/${configName}`, {
          headers: { 'Authorization': `Bearer ${password}` },
        }),
      ]);

      if (devRes.ok) {
        setDevConfig(await devRes.json());
      }

      if (prodRes.ok) {
        setProdConfig(await prodRes.json());
      }

      // Remove success toast - no need to notify on load
    } catch (err) {
      console.error(err);
      setToast({ message: 'Failed to load configs', type: 'error' });
    } finally {
      setIsLoading(false);
    }
  }

  function handlePromoteClick() {
    setShowPromoteConfirm(true);
  }

  async function handlePromoteConfirm() {
    setShowPromoteConfirm(false);
    if (!devConfig) return;

    setIsPromoting(true);

    try {
      const password = sessionStorage.getItem('auth_password');
      const response = await fetch(`/api/configs/prod/${configName}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${password}`,
        },
        body: JSON.stringify({
          config: devConfig,
          confirmProdWrite: true,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setToast({ message: `Failed to promote: ${data.error || 'Unknown error'}`, type: 'error' });
        return;
      }

      setToast({ message: `Config "${configName}" promoted to production!`, type: 'success' });
      setTimeout(() => onSave(), 1500);
    } catch (err) {
      console.error(err);
      setToast({ message: 'Failed to promote config', type: 'error' });
    } finally {
      setIsPromoting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <LoadingSpinner size="lg" />
        <p className="mt-4 text-gray-600">Loading configs for comparison...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">
          Compare: {configName}
        </h2>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Dev Config */}
        <div className="bg-white shadow-md rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-4 text-blue-600">Dev</h3>
          {devConfig ? (
            <pre className="text-sm overflow-auto max-h-[600px] bg-gray-50 p-4 rounded">
              {JSON.stringify(devConfig, null, 2)}
            </pre>
          ) : (
            <p className="text-gray-500">Config not found</p>
          )}
        </div>

        {/* Prod Config */}
        <div className="bg-white shadow-md rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-4 text-red-600">Prod</h3>
          {prodConfig ? (
            <pre className="text-sm overflow-auto max-h-[600px] bg-gray-50 p-4 rounded">
              {JSON.stringify(prodConfig, null, 2)}
            </pre>
          ) : (
            <p className="text-gray-500">Config not found</p>
          )}
        </div>
      </div>

      {/* Confirm Promote Dialog */}
      <ConfirmDialog
        isOpen={showPromoteConfirm}
        title="Promote to Production?"
        message="This will overwrite the current production config. Are you sure?"
        confirmText="Promote"
        cancelText="Cancel"
        confirmColor="red"
        onConfirm={handlePromoteConfirm}
        onCancel={() => setShowPromoteConfirm(false)}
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
