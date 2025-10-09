import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';

interface SuffixNavigationProps {
  activeSuffix: string;
  onSuffixClick: (suffix: string) => void;
}

const SuffixNavigation = ({ activeSuffix, onSuffixClick }: SuffixNavigationProps) => {
  const [suffixGroups, setSuffixGroups] = useState<Array<{
    id: number;
    suffix_name: string;
    description: string;
  }>>([]);

  useEffect(() => {
    const loadSuffixGroups = async () => {
      console.log('[SUFFIX-GRID] Loading suffix groups from database...');
      const { data, error } = await supabase
        .from('suffix_groups')
        .select('id, suffix_name, description')
        .order('id');

      if (error) {
        console.error('[SUFFIX-GRID] Error loading suffix groups:', error);
        return;
      }

      if (data) {
        console.log('[SUFFIX-GRID] Loaded suffix groups:', data.length);
        setSuffixGroups(data);
      }
    };

    loadSuffixGroups();
  }, []);

  return (
    <div className="w-full max-w-4xl mx-auto mb-8">
      <TooltipProvider>
        <div className="grid grid-cols-7 gap-2 md:gap-3">
          {suffixGroups.map((group) => {
            const isActive = activeSuffix === `-${group.suffix_name}-`;
            
            return (
              <Tooltip key={group.id}>
                <TooltipTrigger asChild>
                  <Button
                    onClick={() => onSuffixClick(`-${group.suffix_name}-`)}
                    className={`
                      px-3 py-2 rounded-lg font-medium text-sm transition-all duration-300
                      ${isActive 
                        ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg shadow-blue-500/50' 
                        : 'bg-slate-700/50 text-gray-300 hover:bg-slate-600/50 hover:text-white'
                      }
                    `}
                  >
                    {group.suffix_name}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="bg-slate-800 border-slate-700">
                  <p className="text-sm text-gray-200">{group.description}</p>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </TooltipProvider>
    </div>
  );
};

export default SuffixNavigation;