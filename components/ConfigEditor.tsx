'use client';

import { useState, useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';
import { ResilienceConfig, PromptConfig } from '@/types/config';
import { validateConfig } from '@/lib/validation';
import Toast from './Toast';
import LoadingSpinner from './LoadingSpinner';
import PromptIdInput from './PromptIdInput';

interface ConfigEditorProps {
  env: string;
  configName: string;
  onBack: () => void;
  onSave: () => void;
  isNew?: boolean;
}

export default function ConfigEditor({ env, configName, onBack, onSave, isNew = false }: ConfigEditorProps) {
  const [config, setConfig] = useState<ResilienceConfig | null>(null);
  const [jsonValue, setJsonValue] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [displayErrors, setDisplayErrors] = useState<string[]>([]); // Errors to display in UI
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [validPromptIds, setValidPromptIds] = useState<string[]>([]);
  const [allPrompts, setAllPrompts] = useState<any[]>([]); // Store full prompt objects for passing to children
  const [promptsLoading, setPromptsLoading] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false); // Track user interaction
  const [validationTimeout, setValidationTimeout] = useState<NodeJS.Timeout | null>(null);
  const hasFetchedRef = useRef<string | null>(null);

  useEffect(() => {
    // Prevent double-fetch in React Strict Mode (dev only)
    const cacheKey = `${env}-${configName}-${isNew}`;
    if (hasFetchedRef.current === cacheKey) return;
    hasFetchedRef.current = cacheKey;

    loadValidPrompts();
    if (isNew) {
      loadNewConfig();
    } else {
      loadConfig();
    }
  }, [env, configName, isNew]);

  // Re-validate when validPromptIds changes (only if user has interacted)
  useEffect(() => {
    if (config && validPromptIds.length > 0 && hasInteracted) {
      const validationErrors = validateConfig(config);
      const promptErrors = validatePromptIds(config);
      const allErrors = [
        ...validationErrors.map(e => `${e.field}: ${e.message}`),
        ...promptErrors
      ];
      setErrors(allErrors);

      // Show errors after a delay
      if (validationTimeout) {
        clearTimeout(validationTimeout);
      }
      const timeout = setTimeout(() => {
        setDisplayErrors(allErrors);
      }, 1000);
      setValidationTimeout(timeout);
    }
  }, [validPromptIds, hasInteracted]);

  async function loadValidPrompts() {
    setPromptsLoading(true);
    try {
      const response = await fetch('/api/portkey/prompts');

      if (response.ok) {
        const data = await response.json();
        const prompts = data.prompts || [];
        const ids = prompts.map((p: any) => p.id);
        setValidPromptIds(ids);
        setAllPrompts(prompts); // Store full prompts for passing to children
      }
    } catch (error) {
      console.error('Failed to load valid prompts:', error);
    } finally {
      setPromptsLoading(false);
    }
  }

  function validatePromptIds(cfg: ResilienceConfig): string[] {
    const promptErrors: string[] = [];

    // Only validate if we have loaded the valid prompts list
    if (validPromptIds.length === 0) {
      return promptErrors; // Don't validate yet, prompts still loading
    }

    // Check primary prompt - ALWAYS strict validation for Save button
    if (cfg.primary?.prompt_id) {
      const pid = cfg.primary.prompt_id.trim();

      if (pid === 'pp-' || pid === '' || pid.length < 4) {
        promptErrors.push(`Primary: Please select a valid prompt ID`);
      } else if (!validPromptIds.includes(pid)) {
        promptErrors.push(`Primary: "${pid}" not found. Please select from the dropdown.`);
      }
    }

    // Check fallback prompts - ALWAYS strict
    cfg.fallbacks?.forEach((fallback, index) => {
      if (fallback.prompt_id) {
        const pid = fallback.prompt_id.trim();

        if (pid === 'pp-' || pid === '' || pid.length < 4) {
          promptErrors.push(`Fallback ${index + 1}: Please select a valid prompt ID`);
        } else if (!validPromptIds.includes(pid)) {
          promptErrors.push(`Fallback ${index + 1}: "${pid}" not found. Please select from the dropdown.`);
        }
      }
    });

    return promptErrors;
  }

  function loadNewConfig() {
    // Create default config template
    const defaultConfig: ResilienceConfig = {
      primary: {
        prompt_id: 'pp-',
        retry_count: 0,
        structured_output: false,
      },
      fallbacks: [
        {
          prompt_id: 'pp-',
          retry_count: 0,
          structured_output: false,
        },
      ],
      check_refusal: false,
    };

    setConfig(defaultConfig);
    setJsonValue(JSON.stringify(defaultConfig, null, 2));
    setIsLoading(false);

    // Don't show validation errors on initial load
    setErrors([]);
    setHasInteracted(false);
  }

  async function loadConfig() {
    setIsLoading(true);
    try {
      const password = sessionStorage.getItem('auth_password');
      const response = await fetch(`/api/configs/${env}/${configName}`, {
        headers: {
          'Authorization': `Bearer ${password}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to load config');
      }

      const data = await response.json();
      setConfig(data);
      setJsonValue(JSON.stringify(data, null, 2));
      // Remove success toast - no need to notify on successful load
    } catch (err) {
      console.error(err);
      setToast({ message: 'Failed to load config', type: 'error' });
      setTimeout(() => onBack(), 2000);
    } finally {
      setIsLoading(false);
    }
  }

  function handleFormChange(updates: Partial<ResilienceConfig>) {
    if (!config) return;

    setHasInteracted(true); // Mark as interacted

    const newConfig = { ...config, ...updates };
    setConfig(newConfig);
    setJsonValue(JSON.stringify(newConfig, null, 2));

    // Validate in background (for Save button state)
    const validationErrors = validateConfig(newConfig);
    const promptErrors = validatePromptIds(newConfig);
    const allErrors = [
      ...validationErrors.map(e => `${e.field}: ${e.message}`),
      ...promptErrors
    ];
    setErrors(allErrors);

    // Clear existing timeout
    if (validationTimeout) {
      clearTimeout(validationTimeout);
    }

    // Don't show errors immediately while typing - wait 1 second after user stops
    const timeout = setTimeout(() => {
      setDisplayErrors(allErrors);
    }, 1000);
    setValidationTimeout(timeout);
  }

  function handleJsonChange(value: string | undefined) {
    if (!value) return;

    setHasInteracted(true); // Mark as interacted
    setJsonValue(value);

    try {
      const parsed = JSON.parse(value);
      setConfig(parsed);

      // Validate structure and prompts
      const validationErrors = validateConfig(parsed);
      const promptErrors = validatePromptIds(parsed);
      const allErrors = [
        ...validationErrors.map(e => `${e.field}: ${e.message}`),
        ...promptErrors
      ];
      setErrors(allErrors);

      // Clear existing timeout
      if (validationTimeout) {
        clearTimeout(validationTimeout);
      }

      // Don't show errors immediately while typing - wait 1 second
      const timeout = setTimeout(() => {
        setDisplayErrors(allErrors);
      }, 1000);
      setValidationTimeout(timeout);
    } catch (err) {
      const jsonError = ['Invalid JSON'];
      setErrors(jsonError);
      setDisplayErrors(jsonError); // Show JSON errors immediately
    }
  }

  async function handleSave() {
    if (!config) return;

    // Validate structure
    const validationErrors = validateConfig(config);
    const promptErrors = validatePromptIds(config);
    const allErrors = [
      ...validationErrors.map(e => `${e.field}: ${e.message}`),
      ...promptErrors
    ];

    if (allErrors.length > 0) {
      setErrors(allErrors);
      setDisplayErrors(allErrors); // Force show errors when trying to save
      setToast({ message: 'Please fix validation errors before saving', type: 'error' });
      return;
    }

    if (env === 'prod') {
      setShowConfirmDialog(true);
      return;
    }

    await saveConfig(false);
  }

  async function saveConfig(confirmProdWrite: boolean) {
    setIsSaving(true);
    try {
      const password = sessionStorage.getItem('auth_password');
      const response = await fetch(`/api/configs/${env}/${configName}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${password}`,
        },
        body: JSON.stringify({
          config,
          confirmProdWrite,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setErrors(data.errors || [data.error || 'Failed to save']);
        setToast({ message: 'Failed to save config', type: 'error' });
        return;
      }

      // Remove success toast - just navigate back
      setShowConfirmDialog(false);
      onSave();
    } catch (err) {
      console.error(err);
      setToast({ message: 'Failed to save config', type: 'error' });
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading || !config) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <LoadingSpinner size="lg" />
        <p className="mt-4 text-gray-600">
          {isNew ? 'Creating new config...' : 'Loading config...'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">
          {configName} <span className="text-gray-500">({env})</span>
        </h2>
        <button
          onClick={handleSave}
          disabled={errors.length > 0 || isSaving}
          className="px-6 py-2 bg-linear-to-r from-gushwork to-gushwork-dark text-white rounded-lg font-medium hover:shadow-xl transition-all duration-200 disabled:from-gray-300 disabled:to-gray-300 disabled:cursor-not-allowed disabled:shadow-none flex items-center gap-2 shadow-lg cursor-pointer"
        >
          {isSaving && <LoadingSpinner size="sm" />}
          {isSaving ? 'Saving...' : 'Save'}
        </button>
      </div>

      {hasInteracted && displayErrors.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <h3 className="text-red-800 font-medium mb-2">Validation Errors:</h3>
          <ul className="list-disc list-inside text-red-700 text-sm">
            {displayErrors.map((error, i) => (
              <li key={i}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Form Section */}
      <div className="bg-white shadow-md rounded-lg p-6 space-y-6">
        <h3 className="text-lg font-semibold">Form Editor</h3>

        {/* Primary Config */}
        <div className="space-y-4">
          <h4 className="font-medium text-gray-700">Primary Config</h4>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <PromptIdInput
                label="Prompt ID"
                value={config.primary.prompt_id}
                onChange={(value) => handleFormChange({
                  primary: { ...config.primary, prompt_id: value }
                })}
                placeholder="pp-"
                prompts={allPrompts}
                isLoading={promptsLoading}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Retry Count
              </label>
              <input
                type="number"
                min="0"
                value={config.primary.retry_count === 0 ? '' : (config.primary.retry_count || '')}
                placeholder="0"
                onChange={(e) => {
                  const value = e.target.value === '' ? 0 : parseInt(e.target.value, 10);
                  handleFormChange({
                    primary: { ...config.primary, retry_count: isNaN(value) ? 0 : value }
                  });
                }}
                onBlur={(e) => {
                  // Ensure value is at least 0 on blur
                  if (e.target.value === '' || config.primary.retry_count === undefined) {
                    handleFormChange({
                      primary: { ...config.primary, retry_count: 0 }
                    });
                  }
                }}
                className="w-full px-3 py-2 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-gushwork focus:border-gushwork shadow-sm"
              />
            </div>
            <div className="flex items-end">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={config.primary.structured_output || false}
                  onChange={(e) => handleFormChange({
                    primary: { ...config.primary, structured_output: e.target.checked }
                  })}
                  className="mr-2"
                />
                <span className="text-sm font-medium text-gray-700">Structured Output</span>
              </label>
            </div>
          </div>
        </div>

        {/* Fallbacks */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-gray-700">Fallbacks</h4>
            <button
              onClick={() => handleFormChange({
                fallbacks: [...config.fallbacks, { prompt_id: 'pp-', retry_count: 0, structured_output: false }]
              })}
              className="px-4 py-2 bg-linear-to-r from-gushwork to-gushwork-dark text-white text-sm rounded-lg font-medium hover:shadow-lg transition-all duration-200 shadow-md cursor-pointer"
            >
              + Add Fallback
            </button>
          </div>

          {config.fallbacks.map((fallback, index) => (
            <div key={index} className="border border-gray-200 rounded-md p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-600">Fallback {index + 1}</span>
                <button
                  onClick={() => {
                    const newFallbacks = config.fallbacks.filter((_, i) => i !== index);
                    handleFormChange({ fallbacks: newFallbacks });
                  }}
                  disabled={config.fallbacks.length === 1}
                  className="text-red-600 hover:text-red-800 text-sm font-medium cursor-pointer disabled:text-gray-400 disabled:cursor-not-allowed disabled:hover:text-gray-400"
                  title={config.fallbacks.length === 1 ? "At least one fallback is required" : "Remove this fallback"}
                >
                  Remove
                </button>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <PromptIdInput
                    label="Prompt ID"
                    value={fallback.prompt_id}
                    onChange={(value) => {
                      const newFallbacks = [...config.fallbacks];
                      newFallbacks[index] = { ...fallback, prompt_id: value };
                      handleFormChange({ fallbacks: newFallbacks });
                    }}
                    placeholder="pp-"
                    prompts={allPrompts}
                    isLoading={promptsLoading}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Retry Count
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={fallback.retry_count === 0 ? '' : (fallback.retry_count || '')}
                    placeholder="0"
                    onChange={(e) => {
                      const value = e.target.value === '' ? 0 : parseInt(e.target.value, 10);
                      const newFallbacks = [...config.fallbacks];
                      newFallbacks[index] = { ...fallback, retry_count: isNaN(value) ? 0 : value };
                      handleFormChange({ fallbacks: newFallbacks });
                    }}
                    onBlur={(e) => {
                      // Ensure value is at least 0 on blur
                      if (e.target.value === '' || fallback.retry_count === undefined) {
                        const newFallbacks = [...config.fallbacks];
                        newFallbacks[index] = { ...fallback, retry_count: 0 };
                        handleFormChange({ fallbacks: newFallbacks });
                      }
                    }}
                    className="w-full px-3 py-2 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-gushwork focus:border-gushwork shadow-sm"
                  />
                </div>
                <div className="flex items-end">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={fallback.structured_output || false}
                      onChange={(e) => {
                        const newFallbacks = [...config.fallbacks];
                        newFallbacks[index] = { ...fallback, structured_output: e.target.checked };
                        handleFormChange({ fallbacks: newFallbacks });
                      }}
                      className="mr-2"
                    />
                    <span className="text-sm font-medium text-gray-700">Structured Output</span>
                  </label>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Check Refusal */}
        <div>
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={config.check_refusal}
              onChange={(e) => handleFormChange({ check_refusal: e.target.checked })}
              className="mr-2"
            />
            <span className="text-sm font-medium text-gray-700">Check Refusal</span>
          </label>
        </div>
      </div>

      {/* JSON Editor */}
      <div className="bg-white shadow-md rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">JSON Editor</h3>
        <div className="border border-gray-300 rounded-md overflow-hidden">
          <Editor
            height="400px"
            defaultLanguage="json"
            value={jsonValue}
            onChange={handleJsonChange}
            options={{
              minimap: { enabled: false },
              fontSize: 14,
              selectOnLineNumbers: true,
              automaticLayout: true,
              wordWrap: 'on',
              quickSuggestions: false,
              selectionHighlight: true,
              occurrencesHighlight: 'off',
            }}
          />
        </div>
      </div>

      {/* Prod Confirm Dialog */}
      {showConfirmDialog && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0, 0, 0, 0.4)' }}>
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h3 className="text-lg font-bold text-gray-900 mb-4">
              Confirm Production Write
            </h3>
            <p className="text-gray-700 mb-6">
              You are about to modify a production config. This will affect live LLM behavior.
              Are you sure you want to continue?
            </p>
            <div className="flex gap-4 justify-end">
              <button
                onClick={() => setShowConfirmDialog(false)}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
                disabled={isSaving}
              >
                Cancel
              </button>
              <button
                onClick={() => saveConfig(true)}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 flex items-center gap-2"
                disabled={isSaving}
              >
                {isSaving && <LoadingSpinner size="sm" />}
                {isSaving ? 'Saving...' : 'Confirm Write'}
              </button>
            </div>
          </div>
        </div>
      )}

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
