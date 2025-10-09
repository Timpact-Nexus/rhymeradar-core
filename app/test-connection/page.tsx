'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCircle, XCircle, AlertCircle, RefreshCw } from 'lucide-react';

type Status = 'pending' | 'success' | 'error';

interface TableResult<T = unknown> {
  status: Status;
  count: number;
  sample: T | null;
  error: string | null;
}

interface ResultsState {
  rhyme_words: TableResult<any[]>;
  rf_index: TableResult<any[]>;
  suffix_groups: TableResult<any[]>;
  rhymes: TableResult<any[]>;
  user_profiles: TableResult<any[]>;
}

const initialState: ResultsState = {
  rhyme_words: { status: 'pending', count: 0, sample: null, error: null },
  rf_index: { status: 'pending', count: 0, sample: null, error: null },
  suffix_groups: { status: 'pending', count: 0, sample: null, error: null },
  rhymes: { status: 'pending', count: 0, sample: null, error: null },
  user_profiles: { status: 'pending', count: 0, sample: null, error: null },
};

const SupabaseValidator: React.FC = () => {
  const [testResults, setTestResults] = useState<ResultsState>(initialState);
  const [isRunning, setIsRunning] = useState(false);

  const runTests = async () => {
    setIsRunning(true);

    // start from a fresh object to avoid stale mutation
    const results: ResultsState = structuredClone
      ? structuredClone(initialState)
      : JSON.parse(JSON.stringify(initialState));

    try {
      console.log('[VALIDATOR] Testing rhyme_words table...');
      const { data, error, count } = await supabase
        .from('rhyme_words')
        .select('word, rhyme_group_id, syllable_count, suffix_group_id', { count: 'exact' })
        .limit(3);

      if (error) throw error;

      results.rhyme_words = {
        status: 'success',
        count: count ?? 0,
        sample: data ?? null,
        error: null,
      };
      console.log('[VALIDATOR] ✅ rhyme_words:', count, 'rows');
    } catch (error: any) {
      results.rhyme_words = {
        status: 'error',
        count: 0,
        sample: null,
        error: error?.message ?? 'Unknown error',
      };
      console.error('[VALIDATOR] ❌ rhyme_words error:', error);
    }

    try {
      console.log('[VALIDATOR] Testing rf_index table...');
      const { data, error, count } = await supabase
        .from('rf_index')
        .select('word, suffix', { count: 'exact' })
        .limit(3);

      if (error) throw error;

      results.rf_index = {
        status: 'success',
        count: count ?? 0,
        sample: data ?? null,
        error: null,
      };
      console.log('[VALIDATOR] ✅ rf_index:', count, 'rows');
    } catch (error: any) {
      results.rf_index = {
        status: 'error',
        count: 0,
        sample: null,
        error: error?.message ?? 'Unknown error',
      };
      console.error('[VALIDATOR] ❌ rf_index error:', error);
    }

    try {
      console.log('[VALIDATOR] Testing suffix_groups table...');
      const { data, error, count } = await supabase
        .from('suffix_groups')
        .select('id, suffix_name, description', { count: 'exact' })
        .order('id');

      if (error) throw error;

      results.suffix_groups = {
        status: 'success',
        count: count ?? 0,
        sample: (data ?? []).slice(0, 3),
        error: null,
      };
      console.log('[VALIDATOR] ✅ suffix_groups:', count, 'rows');
    } catch (error: any) {
      results.suffix_groups = {
        status: 'error',
        count: 0,
        sample: null,
        error: error?.message ?? 'Unknown error',
      };
      console.error('[VALIDATOR] ❌ suffix_groups error:', error);
    }

    try {
      console.log('[VALIDATOR] Testing rhymes table...');
      const { data, error, count } = await supabase
        .from('rhymes')
        .select('word, rhymes', { count: 'exact' })
        .limit(3);

      if (error) throw error;

      results.rhymes = {
        status: 'success',
        count: count ?? 0,
        sample: data ?? null,
        error: null,
      };
      console.log('[VALIDATOR] ✅ rhymes:', count, 'rows');
    } catch (error: any) {
      results.rhymes = {
        status: 'error',
        count: 0,
        sample: null,
        error: error?.message ?? 'Unknown error',
      };
      console.error('[VALIDATOR] ❌ rhymes error:', error);
    }

    try {
      console.log('[VALIDATOR] Testing user_profiles table...');
      const { data, error, count } = await supabase
        .from('user_profiles')
        .select('id, tier', { count: 'exact' })
        .limit(3);

      if (error) throw error;

      results.user_profiles = {
        status: 'success',
        count: count ?? 0,
        sample: data ?? null,
        error: null,
      };
      console.log('[VALIDATOR] ✅ user_profiles:', count, 'rows');
    } catch (error: any) {
      results.user_profiles = {
        status: 'error',
        count: 0,
        sample: null,
        error: error?.message ?? 'Unknown error',
      };
      console.error('[VALIDATOR] ❌ user_profiles error:', error);
    }

    setTestResults(results);
    setIsRunning(false);
  };

  useEffect(() => {
    // fire and forget on mount
    void runTests();
  }, []);

  const getStatusIcon = (status: Status) => {
    if (status === 'success') return <CheckCircle className="h-5 w-5 text-green-500" />;
    if (status === 'error') return <XCircle className="h-5 w-5 text-red-500" />;
    return <AlertCircle className="h-5 w-5 animate-pulse text-yellow-500" />;
  };

  const allTestsPassed = Object.values(testResults).every((r) => r.status === 'success');

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-8">
      <div className="mx-auto max-w-4xl">
        <Card className="mb-6 border-slate-700/50 bg-slate-800/50 backdrop-blur-lg shadow-xl">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-3 text-2xl font-bold text-white">
                <span className="text-3xl">🔍</span>
                Supabase Connection Validator
              </CardTitle>
              <Button
                onClick={runTests}
                disabled={isRunning}
                className="bg-gradient-to-r from-blue-600 to-purple-600 text-white hover:from-blue-700 hover:to-purple-700"
              >
                {isRunning ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Testing...
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Re-run Tests
                  </>
                )}
              </Button>
            </div>
            <p className="mt-2 text-gray-400">Step 2: Verify all 5 Supabase tables are accessible</p>
          </CardHeader>
          <CardContent>
            {allTestsPassed && !isRunning && (
              <div className="mb-6 rounded-lg border border-green-500/50 bg-green-900/30 p-4">
                <p className="flex items-center gap-2 font-semibold text-green-300">
                  <CheckCircle className="h-5 w-5" />
                  🎉 All tests passed! Your Supabase connection is perfect. Ready to proceed to Step 3!
                </p>
              </div>
            )}

            <div className="space-y-4">
              {Object.entries(testResults).map(([tableName, result]) => (
                <Card key={tableName} className="border-slate-700/50 bg-slate-900/60">
                  <CardContent className="p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {getStatusIcon(result.status)}
                        <div>
                          <h3 className="text-lg font-semibold text-white">{tableName}</h3>
                          <p className="text-sm text-gray-400">
                            {result.status === 'success' && `${(result.count ?? 0).toLocaleString()} rows found`}
                            {result.status === 'error' && 'Connection failed'}
                            {result.status === 'pending' && 'Testing...'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {result.status === 'success' && result.sample && (
                      <div className="mt-3 rounded border border-slate-600/30 bg-slate-800/50 p-3">
                        <p className="mb-2 text-xs text-gray-400">Sample data (first 3 rows):</p>
                        <pre className="overflow-x-auto text-xs text-green-300">
                          {JSON.stringify(result.sample, null, 2)}
                        </pre>
                      </div>
                    )}

                    {result.status === 'error' && (
                      <div className="mt-3 rounded border border-red-500/50 bg-red-900/30 p-3">
                        <p className="text-sm text-red-300">
                          <strong>Error:</strong> {result.error}
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="mt-6 rounded-lg border border-blue-500/30 bg-blue-900/20 p-4">
              <h4 className="mb-2 font-semibold text-blue-300">📋 Database Schema Summary:</h4>
              <ul className="space-y-1 text-sm text-gray-300">
                <li>• <strong>rhyme_words</strong>: Collins taxonomy (RhymeRadar mode)</li>
                <li>• <strong>rf_index</strong>: Target word → rhyme_group_id lookup</li>
                <li>• <strong>suffix_groups</strong>: 21 suffix buttons for SoundMatch grid</li>
                <li>• <strong>rhymes</strong>: CMUdict phonetic data (Motherlode mode)</li>
                <li>• <strong>user_profiles</strong>: Authentication &amp; tier management</li>
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-700/50 bg-slate-800/50 backdrop-blur-lg shadow-xl">
          <CardContent className="p-6">
            <h4 className="mb-3 text-lg font-semibold text-white">✅ Next Steps:</h4>
            <ol className="list-inside list-decimal space-y-2 text-gray-300">
              <li>Review test results above</li>
              <li>
                If all tests pass, create new branch:{' '}
                <code className="rounded bg-slate-900/80 px-2 py-1 text-blue-300">unified-interface-v1</code>
              </li>
              <li>Begin Phase 2: Quick Wins (Steps 5–9)</li>
            </ol>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default SupabaseValidator;
