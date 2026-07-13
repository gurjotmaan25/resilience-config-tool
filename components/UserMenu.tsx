'use client';

import { signOut, useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useState, useRef, useEffect } from 'react';

export default function UserMenu() {
  const { data: session } = useSession();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!session?.user) return null;

  const userEmail = session.user.email || '';
  const userRole = session.user.role || 'viewer';
  const initials = userEmail
    .split('@')[0]
    .split('.')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const roleColors = {
    admin: 'bg-gushwork text-white',
    developer: 'bg-zinc-700 text-white',
    viewer: 'bg-zinc-500 text-white',
  };

  const roleLabels = {
    admin: 'Admin',
    developer: 'Developer',
    viewer: 'Viewer',
  };

  return (
    <div className="relative" ref={menuRef}>
      {/* User Avatar Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-zinc-100 transition-colors duration-200 cursor-pointer"
      >
        <div className="w-8 h-8 rounded-full bg-gushwork text-white flex items-center justify-center text-sm font-semibold">
          {initials}
        </div>
        <svg
          className={`w-4 h-4 text-gray-600 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-xl border border-zinc-200 py-2 z-50">
          {/* User Info */}
          <div className="px-4 py-3 border-b border-zinc-200">
            <p className="text-sm font-medium text-gray-900 truncate">{userEmail}</p>
            <div className="mt-2">
              <span className={`inline-block px-2 py-1 rounded-md text-xs font-medium ${roleColors[userRole as keyof typeof roleColors]}`}>
                {roleLabels[userRole as keyof typeof roleLabels]}
              </span>
            </div>
          </div>

          {/* Access Management (Admin Only) */}
          {userRole === 'admin' && (
            <>
              <button
                onClick={() => {
                  router.push('/admin/access');
                  setIsOpen(false);
                }}
                className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-zinc-50 transition-colors duration-150 flex items-center gap-3 cursor-pointer"
              >
                <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
                <span>Access Management</span>
              </button>
              <div className="border-t border-zinc-200 my-1"></div>
            </>
          )}

          {/* Logout */}
          <button
            onClick={() => {
              signOut({ callbackUrl: '/' });
              setIsOpen(false);
            }}
            className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors duration-150 flex items-center gap-3 cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span>Logout</span>
          </button>
        </div>
      )}
    </div>
  );
}
