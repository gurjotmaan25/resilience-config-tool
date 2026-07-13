'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import AuthGate from '@/components/AuthGate';
import ConfigList from '@/components/ConfigList';
import ConfigEditor from '@/components/ConfigEditor';
import DiffViewer from '@/components/DiffViewer';
import UserMenu from '@/components/UserMenu';

type View =
  | { type: 'list' }
  | { type: 'edit'; configName: string; isNew?: boolean }
  | { type: 'diff'; configName: string };

function HomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  const [env, setEnv] = useState<'dev' | 'prod'>('dev');
  const [view, setView] = useState<View>({ type: 'list' });

  // Sync view with URL params
  useEffect(() => {
    const viewParam = searchParams.get('view');
    const configName = searchParams.get('config');
    const isNew = searchParams.get('new') === 'true';
    const envParam = searchParams.get('env') as 'dev' | 'prod' | null;

    if (envParam) {
      setEnv(envParam);
    }

    if (viewParam === 'edit' && configName) {
      setView({ type: 'edit', configName, isNew });
    } else if (viewParam === 'diff' && configName) {
      setView({ type: 'diff', configName });
    } else {
      setView({ type: 'list' });
    }
  }, [searchParams]);

  function handleBack() {
    router.push('/');
  }

  function handleSave() {
    // Navigate back to list (SWR will auto-refresh)
    router.push('/');
  }

  function handleEnvChange(newEnv: 'dev' | 'prod') {
    setEnv(newEnv);
    router.push(`/?env=${newEnv}`);
  }

  return (
    <AuthGate>
      <div className="min-h-screen bg-gushwork-bg">
        <header className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => router.push('/')}
                  className="cursor-pointer"
                >
                  <img
                    src="/gushwork-logo.svg"
                    alt="Gushwork Logo"
                    className="h-8 sm:h-9 w-auto"
                  />
                </button>
                <div>
                  <h1 className="text-lg sm:text-xl font-semibold text-gray-900">
                    Resilience Config Manager
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-4 w-full sm:w-auto">
                {/* Environment Switcher */}
                {view.type === 'list' && (
                  <div className="flex gap-2 bg-white p-1 rounded-lg border border-zinc-200">
                    <button
                      onClick={() => handleEnvChange('dev')}
                      className={`px-5 py-2 rounded-md font-medium text-sm transition-all duration-200 cursor-pointer ${
                        env === 'dev'
                          ? 'bg-gushwork text-white shadow-md'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      Dev
                    </button>
                    <button
                      onClick={() => handleEnvChange('prod')}
                      className={`px-5 py-2 rounded-md font-medium text-sm transition-all duration-200 cursor-pointer ${
                        env === 'prod'
                          ? 'bg-gushwork text-white shadow-md'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      Prod
                    </button>
                  </div>
                )}

                {/* User Menu */}
                <UserMenu />
              </div>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {view.type === 'list' && (
            <ConfigList
              env={env}
              onEdit={(name) => router.push(`/?view=edit&config=${name}&env=${env}`)}
              onCompare={(name) => router.push(`/?view=diff&config=${name}&env=${env}`)}
              onDelete={() => {}}
              onCreate={(name) => router.push(`/?view=edit&config=${name}&env=${env}&new=true`)}
            />
          )}

          {view.type === 'edit' && (
            <ConfigEditor
              env={env}
              configName={view.configName}
              onBack={handleBack}
              onSave={handleSave}
              isNew={view.isNew}
            />
          )}

          {view.type === 'diff' && (
            <DiffViewer
              configName={view.configName}
              onBack={handleBack}
              onSave={handleSave}
            />
          )}
        </main>
      </div>
    </AuthGate>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gushwork-bg flex items-center justify-center"><div className="text-gray-600">Loading...</div></div>}>
      <HomeContent />
    </Suspense>
  );
}
