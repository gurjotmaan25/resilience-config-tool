'use client';

import { useState, useEffect, useRef } from 'react';

interface Prompt {
  id: string;
  name: string;
  description: string;
}

interface PromptIdInputProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  prompts?: Prompt[]; // Optional: if provided, skip loading
  isLoading?: boolean; // Optional: external loading state
}

export default function PromptIdInput({
  value,
  onChange,
  label,
  placeholder,
  prompts: externalPrompts,
  isLoading: externalLoading
}: PromptIdInputProps) {
  const [prompts, setPrompts] = useState<Prompt[]>(externalPrompts || []);
  const [filteredPrompts, setFilteredPrompts] = useState<Prompt[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showError, setShowError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Only load if not provided externally
  useEffect(() => {
    if (!externalPrompts) {
      loadPrompts();
    }
  }, [externalPrompts]);

  // Update prompts if provided externally
  useEffect(() => {
    if (externalPrompts) {
      setPrompts(externalPrompts);
    }
  }, [externalPrompts]);

  useEffect(() => {
    // Filter prompts based on input - but don't auto-open dropdown
    if (value && prompts.length > 0) {
      const searchTerm = value.toLowerCase();
      const filtered = prompts.filter(
        (p) =>
          p.id.toLowerCase().includes(searchTerm) ||
          p.name.toLowerCase().includes(searchTerm)
      );
      setFilteredPrompts(filtered);
      // Only update dropdown state if it's already open
      if (showDropdown && filtered.length === 0) {
        setShowDropdown(false);
      }
    } else {
      setFilteredPrompts(prompts);
      if (showDropdown) {
        setShowDropdown(false);
      }
    }
  }, [value, prompts]);

  // Click outside to close dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(target) &&
        inputRef.current &&
        !inputRef.current.contains(target)
      ) {
        setShowDropdown(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  async function loadPrompts() {
    setIsLoading(true);
    try {
      const password = sessionStorage.getItem('auth_password');
      const response = await fetch('/api/portkey/prompts', {
        headers: {
          Authorization: `Bearer ${password}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setPrompts(data.prompts || []);
      }
    } catch (error) {
      console.error('Failed to load prompts:', error);
    } finally {
      setIsLoading(false);
    }
  }

  function handleSelectPrompt(promptId: string) {
    onChange(promptId);
    setShowDropdown(false);
    setShowError(false); // Clear error when selecting
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const newValue = e.target.value;
    onChange(newValue);

    // Update filtered prompts while typing
    if (newValue && prompts.length > 0) {
      const searchTerm = newValue.toLowerCase();
      const filtered = prompts.filter(
        (p) =>
          p.id.toLowerCase().includes(searchTerm) ||
          p.name.toLowerCase().includes(searchTerm)
      );
      setFilteredPrompts(filtered);
      setShowDropdown(filtered.length > 0);

      // Only show error if:
      // 1. No exact match exists
      // 2. Has some content (not just "pp-")
      // 3. Dropdown is closed (no matches found)
      const exactMatch = prompts.some(p => p.id === newValue);
      const hasMatches = filtered.length > 0;
      setShowError(!exactMatch && newValue.length > 3 && !hasMatches);
    } else {
      setFilteredPrompts(prompts);
      setShowDropdown(prompts.length > 0);
      setShowError(false);
    }
  }

  function handleFocus() {
    // Open dropdown when input is focused and there are prompts to show
    if (prompts.length > 0) {
      if (value) {
        // If there's a value, filter and show
        const searchTerm = value.toLowerCase();
        const filtered = prompts.filter(
          (p) =>
            p.id.toLowerCase().includes(searchTerm) ||
            p.name.toLowerCase().includes(searchTerm)
        );
        setFilteredPrompts(filtered);
        setShowDropdown(filtered.length > 0);

        // Clear error when focusing (user is trying to fix it)
        if (filtered.length > 0) {
          setShowError(false);
        }
      } else {
        // No value, show all prompts
        setFilteredPrompts(prompts);
        setShowDropdown(true);
        setShowError(false);
      }
    }
  }

  return (
    <div className="relative">
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label}
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={handleInputChange}
          onFocus={handleFocus}
          onBlur={() => {
            // Only show error on blur if no matches found
            if (value && value.length > 3 && prompts.length > 0) {
              const exactMatch = prompts.some(p => p.id === value);
              const hasMatches = filteredPrompts.length > 0;
              setTimeout(() => setShowError(!exactMatch && !hasMatches), 200);
            }
          }}
          placeholder={placeholder || 'pp-'}
          disabled={isLoading}
          className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 disabled:bg-gray-100 disabled:cursor-not-allowed ${
            showError
              ? 'border-red-500 focus:ring-red-500'
              : 'border-gray-300 focus:ring-gushwork'
          }`}
        />
        {(isLoading || externalLoading) && (
          <div className="absolute right-3 top-2.5">
            <div className="w-5 h-5 border-2 border-gushwork border-t-transparent rounded-full animate-spin"></div>
          </div>
        )}
        {showError && !isLoading && (
          <div className="absolute right-3 top-2.5">
            <svg className="w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
          </div>
        )}
      </div>

      {/* Error message */}
      {showError && (
        <p className="mt-1 text-sm text-red-600">
          This prompt ID does not exist in Portkey
        </p>
      )}

      {/* Dropdown */}
      {showDropdown && filteredPrompts.length > 0 && (
        <div
          ref={dropdownRef}
          className="absolute z-10 w-full mt-1 bg-white border border-zinc-300 rounded-lg shadow-xl max-h-60 overflow-y-auto"
        >
          {filteredPrompts.map((prompt) => (
            <div
              key={prompt.id}
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelectPrompt(prompt.id);
              }}
              onTouchStart={(e) => {
                e.preventDefault();
                handleSelectPrompt(prompt.id);
              }}
              className="w-full px-4 py-3 text-left hover:bg-blue-50 border-b border-gray-100 last:border-b-0 transition-colors duration-150 cursor-pointer select-none"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm text-gray-900 truncate">
                    {prompt.id}
                  </div>
                  {prompt.name && (
                    <div className="text-xs text-gray-600 mt-0.5 truncate">
                      {prompt.name}
                    </div>
                  )}
                </div>
                <div className="shrink-0">
                  <span className="inline-block px-2 py-0.5 text-xs bg-blue-100 text-gushwork rounded font-medium">
                    Select
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* No results */}
      {showDropdown && value && filteredPrompts.length === 0 && prompts.length > 0 && (
        <div
          ref={dropdownRef}
          className="absolute z-10 w-full mt-1 bg-white border border-zinc-300 rounded-lg shadow-xl p-4"
        >
          <p className="text-sm text-gray-500 text-center">
            No prompts found matching "{value}"
          </p>
        </div>
      )}
    </div>
  );
}
