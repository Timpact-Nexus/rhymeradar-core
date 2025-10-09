"use client";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { Search, Music, Hash, Lightbulb, X, ArrowRight, ChevronDown, Play, ExternalLink, Radar, BookOpen, Sparkles, Database, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { Progress } from "@/components/ui/progress";
import { debounce } from 'lodash';
import rhymeService from "@/services/rhymeService";
// import { fetchRhymeCluster } from "@/services/rhymeClusterService";
import { supabase } from "@/integrations/supabase/client";
interface SongResult {
  id: number;
  title: string;
  artist: string;
  album: string;
  year: number | null;
  thumbnail: string;
  geniusUrl: string;
  primaryArtistImageUrl: string;
}
const Index = () => {
  // Dictionary mode display limit
  const DICTIONARY_DISPLAY_LIMIT = 500;
  const [searchWord, setSearchWord] = useState("");
  const [searchResults, setSearchResults] = useState<{
    [key: string]: string[] | {
      words?: string[];
      syllables?: {
        [key: string]: string[];
      };
      description: string;
      totalCount?: number;
      displayedCount?: number;
      percentage?: number;
      isSemanticTarget?: boolean;
      targetWord?: string;
    };
  }>({});
  const [rhymeClusterData, setRhymeClusterData] = useState<{
    includes: string[] | null;
    optional: string[] | null;
    excludes: string[] | null;
    yield_tier: number | null;
    notes: string | null;
  } | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showCTAModal, setShowCTAModal] = useState(false);
  const [email, setEmail] = useState("");
  const [showFlexibleRhymes, setShowFlexibleRhymes] = useState(false);
  const [activeSuffix, setActiveSuffix] = useState<string>("");
  const [suffixGroup, setSuffixGroup] = useState<string>("");
  const [suffixGroupDescription, setSuffixGroupDescription] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'rhymes' | 'lyrics' | 'lab'>('rhymes');
  const [rhymePercentage, setRhymePercentage] = useState(25); // Default to 25% for performance
  const [searchMode, setSearchMode] = useState<'cluster-search' | 'semantic-radar' | 'dictionary' | 'wordbank'>('cluster-search');
  const [expandedSections, setExpandedSections] = useState<{[key: string]: boolean}>({});
  const [currentTransitionIndex, setCurrentTransitionIndex] = useState(0);
  const [gainText, setGainText] = useState("");
  const [charIndex, setCharIndex] = useState(0);
  const [phase, setPhase] = useState<'typing' | 'glowing' | 'transitioning'>('typing');

  // Song identification state
  const [songQuery, setSongQuery] = useState("");
  const [songResults, setSongResults] = useState<SongResult[]>([]);
  const [songLoading, setSongLoading] = useState(false);

  const [showRhymePalModal, setShowRhymePalModal] = useState(false);

  // Sweep slider state - Two-Window System
  const [sweepPosition, setSweepPosition] = useState(1);
  const [sweepPreview, setSweepPreview] = useState<{[key: number]: number}>({});
  const [targetRhymeGroupId, setTargetRhymeGroupId] = useState<string | null>(null);
  const [adjacentGroups, setAdjacentGroups] = useState<string[]>([]);

  // Other Matches disambiguation state

  const [otherMatches, setOtherMatches] = useState<Array<{word: string, rhyme_group_id: string, suffix_name: string}>>([]);
  const [showOtherMatches, setShowOtherMatches] = useState(false);

  // Sliding pill selector state
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const lastLogRef = useRef<string | null>(null);
  const [indicatorLeft, setIndicatorLeft] = useState(0);
  const [indicatorWidth, setIndicatorWidth] = useState(0);
  
  // Mini-pill selector state for Index Scan
  const [indexScanMode, setIndexScanMode] = useState<'suffix' | 'prefix'>('suffix');
  const modes = [{
    id: 'cluster-search' as const,
    label: 'RhymeRadar™',
    icon: Radar,
    placeholder: "Find rhymes that fit your flow",
    className: 'mode-pill-rhyme-radar',
    headerClassName: 'mode-header-rhyme-radar'
  }, {
    id: 'dictionary' as const,
    label: 'The Motherlode',
    icon: BookOpen,
    placeholder: "Access the world's largest phoneme database for comprehensive rhyme discovery.",
    className: 'mode-pill-motherlode',
    headerClassName: 'mode-header-motherlode'
  }];

  // Recalculate indicator position and width
  const recalcIndicator = useCallback(() => {
    const activeIndex = modes.findIndex(mode => mode.id === searchMode);
    if (activeIndex !== -1 && buttonRefs.current[activeIndex] && containerRef.current) {
      const activeButton = buttonRefs.current[activeIndex];
      const container = containerRef.current;
      const containerRect = container.getBoundingClientRect();
      const buttonRect = activeButton.getBoundingClientRect();
      setIndicatorLeft(buttonRect.left - containerRect.left);
      setIndicatorWidth(buttonRect.width);
    }
  }, [searchMode, modes]);


  // Update indicator on mount and search mode change
  useEffect(() => {
    // Use requestAnimationFrame to ensure DOM is ready
    requestAnimationFrame(() => {
      recalcIndicator();
    });
  }, [recalcIndicator]);

  // Update indicator on window resize
  useEffect(() => {
    const handleResize = () => recalcIndicator();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [recalcIndicator]);

  const transitions = [{
    pain: "blank verse trap",
    gain: "bursting into rap",
    description: "Break free from creative blocks with instant rhyme discovery"
  }, {
    pain: "tunnel vision",
    gain: "infinite precision",
    description: "Expand your creative horizons with multi-syllable matches"
  }, {
    pain: "blank page blues",
    gain: "the words you choose",
    description: "Transform empty pages into flowing verses"
  }, {
    pain: "creative cage",
    gain: "unleash your sage",
    description: "Release your inner wordsmith with perfect rhyme patterns"
  }, {
    pain: "lost for rhyme",
    gain: "the perfect line",
    description: "Find exactly the right words for your next masterpiece"
  }];

  // Toggle expand/collapse for result sections
  const toggleExpanded = (sectionKey: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [sectionKey]: !prev[sectionKey]
    }));
  };

  // Helper function to create flowing rhyme nodes with styled markers
  const createFlowingRhymeNodes = useCallback((syllables: { [key: string]: string[] }) => {
    const sortedEntries = Object.entries(syllables).sort(([a], [b]) => {
      // Sort by syllable count: 1, 2, 3, 4+
      const getOrder = (key: string) => {
        if (key === '1') return 1;
        if (key === '2') return 2;
        if (key === '3') return 3;
        if (key === '4+') return 4;
        return parseInt(key) || 999;
      };
      return getOrder(a) - getOrder(b);
    });

    const nodeParts: React.ReactNode[] = [];
    let isFirst = true;
    
    sortedEntries.forEach(([syllableCount, words]) => {
      if (!words || words.length === 0) return;
      
      // Add separator for non-first groups
      if (!isFirst) {
        nodeParts.push(<span key={`sep-${syllableCount}`}>, </span>);
      }
      
      // Add syllable marker (no marker for 1-syllable)
      if (syllableCount === '2') {
        nodeParts.push(
          <span key={`marker-${syllableCount}`} className="syllable-marker syllable-marker--2">
            ** 
          </span>
        );
      } else if (syllableCount === '3') {
        nodeParts.push(
          <span key={`marker-${syllableCount}`} className="syllable-marker syllable-marker--3">
            *** 
          </span>
        );
      } else if (syllableCount === '4+') {
        nodeParts.push(
          <span key={`marker-${syllableCount}`} className="syllable-marker syllable-marker--4">
            **** 
          </span>
        );
      }
      
      // Add words with gradient styling for first word (transition indicator)
      if (words.length > 0) {
        const [firstWord, ...restWords] = words;
        nodeParts.push(
          <span key={`words-${syllableCount}`}>
            <span className="syllable-marker font-bold">{firstWord}</span>
            {restWords.length > 0 && <span>, {restWords.join(', ')}</span>}
          </span>
        );
      }
      
      isFirst = false;
    });

    return <>{nodeParts}</>;
  }, []);

  const getSuffixFromWord = useCallback((word: string): string => {
    if (!word) return "";
    const cleanWord = word.toLowerCase().trim();
    console.log(`🔤 Processing word: "${cleanWord}"`);

    // Handle common rhyme patterns - more specific patterns first
    if (cleanWord.endsWith("art")) return "-art";
    if (cleanWord.endsWith("ight")) return "-ight";
    if (cleanWord.endsWith("aw") || cleanWord.endsWith("awe")) return "-aw";
    if (cleanWord.endsWith("ut")) return "-ut";
    if (cleanWord.endsWith("ove")) return "-ove";
    if (cleanWord.endsWith("ime")) return "-ime";
    if (cleanWord.endsWith("ay")) return "-ay";
    if (cleanWord.endsWith("ow")) return "-ow";
    if (cleanWord.endsWith("ee")) return "-ee";
    if (cleanWord.endsWith("ar")) return "-ar";
    if (cleanWord.endsWith("er")) return "-er";
    if (cleanWord.endsWith("ed")) return "-ed";
    if (cleanWord.endsWith("ing")) return "-ing";

    // Default: use last 2 characters as suffix fallback
    const fallback = `-${cleanWord.slice(-2)}`;
    console.log(`📝 Using fallback suffix: ${fallback}`);
    return fallback;
  }, []);

  // Function to detect if word exists in multiple rhyme clusters following rf_index hierarchy
  const detectOtherMatches = useCallback(async (word: string, currentRhymeGroupId?: string) => {
    if (!word || !word.trim()) return;
    
    console.log(`[OTHER-MATCHES] 🔍 Following rf_index hierarchy for: "${word}"`);
    
    try {
      // Step 1: Query rf_index for all word matches using prefix matching, ordered alphabetically (like book index)
      const { data: rfMatches } = await supabase
        .from('rf_index')
        .select('word, suffix')
        .ilike('word', `${word.trim()}%`)
        .order('word');

      if (!rfMatches || rfMatches.length <= 1) {
        console.log(`[OTHER-MATCHES] ❌ No alternatives in rf_index for: "${word}"`);
        setOtherMatches([]);
        return;
      }

      console.log(`[OTHER-MATCHES] 📖 rf_index hierarchy:`, rfMatches.map(m => `${m.word} (${m.suffix})`));

      // Step 2: Map rf_index entries to actual rhyme_group_ids via rhyme_words (collect ALL matches)
      const mappedMatches = [];
      for (const rfMatch of rfMatches) {
        // Find ALL rhyme_group_ids for this word (don't use .single())
        const { data: rhymeData } = await supabase
          .from('rhyme_words')
          .select('rhyme_group_id')
          .eq('word', rfMatch.word);

        if (rhymeData && rhymeData.length > 0) {
          // Add all unique rhyme_group_ids for this word
          rhymeData.forEach(row => {
            mappedMatches.push({
              word: rfMatch.word,
              rhyme_group_id: row.rhyme_group_id,
              rf_suffix: rfMatch.suffix
            });
          });
        }
      }

      console.log(`[OTHER-MATCHES] 🗺️ Mapped matches:`, mappedMatches);

      // Step 3: Dedupe by rhyme_group_id while preserving rf_index alphabetical order
      const uniqueMatches = mappedMatches.filter((match, index, self) => 
        index === self.findIndex(m => m.rhyme_group_id === match.rhyme_group_id)
      );

      // Exclude current primary rhyme group
      const alternatives = currentRhymeGroupId 
        ? uniqueMatches.filter(match => match.rhyme_group_id !== currentRhymeGroupId)
        : uniqueMatches.slice(1); // First unique match is primary, rest are alternatives

      console.log(`[OTHER-MATCHES] ✨ Final alternatives (excluding primary):`, alternatives);
      
      setOtherMatches(alternatives.map(match => ({
        word: match.word,
        rhyme_group_id: match.rhyme_group_id,
        suffix_name: match.rhyme_group_id // Show cluster ID for now
      })));

    } catch (error) {
      console.error(`[OTHER-MATCHES] Error detecting alternatives for "${word}":`, error);
      setOtherMatches([]);
    }
  }, []);

  // Function to handle selecting an alternative cluster with complete replacement
  const handleSelectAlternative = useCallback(async (rhymeGroupId: string, word: string) => {
    console.log(`[OTHER-MATCHES] 🎯 Loading alternative cluster: ${rhymeGroupId} for word: ${word}`);
    
    try {
      setIsLoading(true);
      setShowOtherMatches(false);
      
      // Reset slider to position 1
      setSweepPosition(1);
      
      // Fetch all words from the selected cluster
      const { data: clusterWords } = await supabase
        .from('rhyme_words')
        .select('word, syllable_count')
        .eq('rhyme_group_id', rhymeGroupId)
        .order('syllable_count')
        .order('word');
      
      if (clusterWords && clusterWords.length > 0) {
        // Group by syllable count
        const grouped = {};
        clusterWords.forEach(item => {
          const key = item.syllable_count > 4 ? '4+' : item.syllable_count.toString();
          if (!grouped[key]) grouped[key] = [];
          grouped[key].push(item.word);
        });
        
        // Get suffix info for description
        const { data: suffixInfo } = await supabase
          .from('rhyme_words')
          .select('suffix_group_id')
          .eq('rhyme_group_id', rhymeGroupId)
          .limit(1)
          .maybeSingle();
        
        let suffixName = rhymeGroupId;
        if (suffixInfo?.suffix_group_id) {
          const { data: suffixData } = await supabase
            .from('suffix_groups')
            .select('suffix_name')
            .eq('id', parseInt(suffixInfo.suffix_group_id) || 0)
            .maybeSingle();
          
          if (suffixData?.suffix_name) {
            suffixName = suffixData.suffix_name;
          }
        }
        
        // Replace Window 1 content entirely with the new cluster
        setSearchResults({
          [suffixName]: {
            syllables: grouped,
            description: `Target word locked in: "${word}" (${rhymeGroupId})`,
            totalCount: clusterWords.length,
            displayedCount: clusterWords.length,
            isSemanticTarget: true,
            targetWord: word
          }
        });
        
        // Update the target rhyme group id for future operations
        setTargetRhymeGroupId(rhymeGroupId);
        
        // Re-detect other matches for the newly selected cluster (exclude the current one)
        await detectOtherMatches(word, rhymeGroupId);
        
        console.log(`[OTHER-MATCHES] ✅ Replaced Window 1 with cluster ${rhymeGroupId} containing ${clusterWords.length} words`);
      }
    } catch (error) {
      console.error(`[OTHER-MATCHES] Error loading alternative cluster:`, error);
    } finally {
      setIsLoading(false);
    }
  }, [detectOtherMatches]);

  const clearRhymes = () => {
    setSearchResults({});
    setRhymeClusterData(null);
    setHasSearched(false);
    setOtherMatches([]);
    setShowOtherMatches(false);
  };


  // Dictionary mode search function with resilient lookup
  const getDictionaryRhymes = useCallback(async (word: string) => {
    if (!word) return;
    setIsLoading(true);
    console.log(`[DICTIONARY-SEARCH] 🎯 Frontend: Starting dictionary search for: ${word}`);
    try {
      // Try exact-match variants in order
      const variants = [{
        label: 'exact',
        value: word.toLowerCase()
      }, {
        label: 'hyphenated',
        value: word.toLowerCase().replace(/\s+/g, '-')
      }, {
        label: 'de-hyphenated',
        value: word.toLowerCase().replace(/-/g, ' ')
      }];
      console.log('[DICTIONARY-SEARCH] Variants to try:', variants.map(v => `${v.label}="${v.value}"`).join(' | '));
      let matchFound = false;
      let matchData = null as null | {
        word: string;
        rhymes: Record<string, string[]>;
      };
      let matchLabel = '';
      for (const variant of variants) {
        console.log(`[DICTIONARY-SEARCH] ▶️ Trying variant: ${variant.label} "${variant.value}"`);
        const {
          data,
          error
        } = await supabase.from('rhymes').select('word, rhymes').eq('word', variant.value).maybeSingle();
        if (error) {
          console.error(`[DICTIONARY-SEARCH] ⚠️ Error on variant ${variant.label}:`, error);
          throw error;
        }
        if (data && data.rhymes) {
          matchFound = true;
          matchData = data as any;
          matchLabel = variant.label;
          console.log(`[DICTIONARY-SEARCH] ✅ Matched ${variant.label} "${data.word}"`);
          break;
        } else {
          console.log(`[DICTIONARY-SEARCH] ⛔ No match for ${variant.label} "${variant.value}"`);
        }
      }
      if (matchFound && matchData) {
        // Extract all rhymes from different syllable groups
        const allRhymes: string[] = [];
        const rhymeData = matchData.rhymes as {
          [key: string]: string[];
        };
        Object.values(rhymeData).forEach(rhymeArray => {
          if (Array.isArray(rhymeArray)) {
            allRhymes.push(...rhymeArray);
          }
        });

        // Limit to 500 results and sort alphabetically
        const limitedRhymes = allRhymes.filter(rhyme => rhyme && rhyme.trim()).slice(0, DICTIONARY_DISPLAY_LIMIT).sort();
        console.log(`[DICTIONARY-SEARCH] ✅ Matched ${matchLabel} "${matchData.word}" — total rhymes: ${allRhymes.length}, displayed: ${limitedRhymes.length}`);
        setSearchResults({
          dictionary: {
            words: limitedRhymes,
            description: `Dictionary rhymes for "${word}" (found as "${matchData.word}")`,
            totalCount: allRhymes.length,
            displayedCount: limitedRhymes.length
          }
        });
      } else {
        // No exact match found, fetch suggestions
        const pattern = `%${word.toLowerCase().replace(/[-\s]+/g, '%')}%`;
        console.log(`[DICTIONARY-SEARCH] ❌ No exact CMU match for "${word}", fetching suggestions with ILIKE "${pattern}"`);
        const {
          data: suggestions,
          error: suggestionsError
        } = await supabase.from('rhymes').select('word').ilike('word', pattern).limit(20);
        if (suggestionsError) {
          throw suggestionsError;
        }
        const suggestionWords = suggestions?.map(s => s.word) || [];
        console.log(`[DICTIONARY-SEARCH] 🔎 Suggestions found: ${suggestionWords.length}`, suggestionWords);
        setSearchResults({
          dictionary: {
            words: suggestionWords,
            description: `No exact CMU entry found for "${word}". Suggestions:`,
            totalCount: suggestionWords.length,
            displayedCount: suggestionWords.length
          }
        });
      }
      setRhymeClusterData(null);
      setHasSearched(true);
    } catch (error) {
      console.error(`[DICTIONARY-SEARCH] ❌ Error searching for ${word}:`, error);
      setSearchResults({
        "error": ["Error fetching dictionary rhymes"]
      });
      setRhymeClusterData(null);
      setHasSearched(true);
    } finally {
      setIsLoading(false);
    }
  }, []);
  const getRhymes = useCallback(async (suffix: string, word: string) => {
    if (!word) return;

    // Choose search method based on mode
    console.log(`[SEARCH] Mode=${searchMode} | word="${word}" | suffix="${suffix}"`);
    if (searchMode === 'dictionary') {
      await getDictionaryRhymes(word);
    } else if (searchMode === 'semantic-radar') {
      // Semantic Radar mode - comprehensive cross-suffix search
      setIsLoading(true);
      console.log(`[SEMANTIC-RADAR] 🎯 Frontend: Starting comprehensive search for: ${word}`);
      try {
        const semanticResult = await rhymeService.getSemanticRadarRhymes(word);
        if (semanticResult && Object.keys(semanticResult).length > 0) {
          console.log(`[SEMANTIC-RADAR] ✅ Frontend: Got semantic radar results for ${word}`);
          setSearchResults(semanticResult);
          setRhymeClusterData(null);
          setHasSearched(true);
          return;
        }
        console.log(`[SEMANTIC-RADAR] ❌ Frontend: No results found for: ${word}`);
        setSearchResults({
          "error": ["No rhymes found"]
        });
        setRhymeClusterData(null);
        setHasSearched(true);
      } catch (error) {
        console.error(`[SEMANTIC-RADAR] ❌ Frontend: Error searching for ${word}:`, error);
        setSearchResults({
          "error": ["Error fetching rhymes"]
        });
        setRhymeClusterData(null);
        setHasSearched(true);
      } finally {
        setIsLoading(false);
      }
    } else if (searchMode === 'wordbank') {
      // WordBank mode - search rf_index table
      setIsLoading(true);
      console.log(`[WORDBANK] 🎯 Frontend: Starting wordbank search for: ${word}`);
      try {
        const {
          data: wordbankData,
          error: wordbankError
        } = await supabase.from('rf_index').select('word, suffix').ilike('word', `%${word}%`).order('word');
        if (wordbankError) {
          throw wordbankError;
        }
        if (wordbankData && wordbankData.length > 0) {
          console.log(`[WORDBANK] ✅ Frontend: Got ${wordbankData.length} wordbank results for ${word}`);

          // Group by suffix
          const groupedResults: any = {};
          wordbankData.forEach((item: any) => {
            const suffix = item.suffix || 'unknown';
            if (!groupedResults[suffix]) {
              groupedResults[suffix] = {
                syllables: {
                  '1': [] as string[]
                },
                description: `Suffix: ${suffix}`,
                totalCount: 0,
                displayedCount: 0
              };
            }
            groupedResults[suffix].syllables['1'].push(item.word);
            groupedResults[suffix].totalCount += 1;
            groupedResults[suffix].displayedCount += 1;
          });
          setSearchResults(groupedResults);
          setRhymeClusterData(null);
          setHasSearched(true);
          return;
        }
        console.log(`[WORDBANK] ❌ Frontend: No results found for: ${word}`);
        setSearchResults({
          "error": ["No matches found in wordbank"]
        });
        setRhymeClusterData(null);
        setHasSearched(true);
      } catch (error) {
        console.error(`[WORDBANK] ❌ Frontend: Error searching for ${word}:`, error);
        setSearchResults({
          "error": ["Error searching wordbank"]
        });
        setRhymeClusterData(null);
        setHasSearched(true);
      } finally {
        setIsLoading(false);
      }
    } else {
      // Cluster Search mode (default)
      setIsLoading(true);
      console.log(`[CLUSTER-SEARCH] 🎯 Frontend: Starting cluster search for: ${word}`);
      try {
        // Use smart semantic search that finds target word and shows neighborhood
        console.log(`[CLUSTER-SEARCH] Frontend: Calling getSmartRhymes for: ${word}`);
        const smartResult = await rhymeService.getSmartRhymes(word);
        if (smartResult && Object.keys(smartResult).length > 0) {
          console.log(`[CLUSTER-SEARCH] ✅ Frontend: Got smart search results for ${word}`);
          setSearchResults(smartResult);
          
          // Fetch target cluster and adjacent clusters for two-window system
          try {
            const { data: targetGroupData } = await supabase
              .from('rhyme_words')
              .select('rhyme_group_id')
              .ilike('word', word.trim())
              .limit(1)
              .maybeSingle();
            
            if (targetGroupData?.rhyme_group_id) {
              setTargetRhymeGroupId(targetGroupData.rhyme_group_id);
              console.log(`[TWO-WINDOW] Target cluster: ${targetGroupData.rhyme_group_id}`);
              
              // Detect other matches for disambiguation
              await detectOtherMatches(word, targetGroupData.rhyme_group_id);
              
              // Get all rhyme groups ordered lexically, find adjacent ones
              const { data: allGroups } = await supabase
                .from('rhyme_words')
                .select('rhyme_group_id')
                .gt('rhyme_group_id', targetGroupData.rhyme_group_id)
                .order('rhyme_group_id')
                .limit(5);
              
              if (allGroups) {
                const uniqueGroups = [...new Set(allGroups.map(row => row.rhyme_group_id))];
                setAdjacentGroups(uniqueGroups);
                console.log(`[TWO-WINDOW] Adjacent clusters: ${uniqueGroups.join(', ')}`);
              }
            }
          } catch (error) {
            console.error(`[TWO-WINDOW] Error fetching clusters for ${word}:`, error);
          }
          
          setRhymeClusterData(null);
          setHasSearched(true);
          return;
        }
        console.log(`[CLUSTER-SEARCH] ❌ Frontend: No results found for: ${word}`);
        setSearchResults({
          "error": ["No rhymes found"]
        });
        setRhymeClusterData(null);
        setHasSearched(true);
      } catch (error) {
        console.error(`[CLUSTER-SEARCH] ❌ Frontend: Error searching for ${word}:`, error);
        setSearchResults({
          "error": ["Error fetching rhymes"]
        });
        setRhymeClusterData(null);
        setHasSearched(true);
      } finally {
        setIsLoading(false);
      }
    }
  }, [searchMode, getDictionaryRhymes]);
  const debouncedFetch = useCallback(debounce(async (input: string) => {
    if (!input.trim()) {
      clearRhymes();
      setSongResults([]);
      setSongQuery("");
      setActiveSuffix("");
      return;
    }
    console.log(`[UNIFIED-SEARCH] 🔍 Debounced unified search triggered for: "${input}"`);

    // Set loading states and reset slider
    setIsLoading(true);
    setSongLoading(true);
    clearRhymes();
    setSweepPosition(1);
    try {
      // Execute both searches simultaneously
      const [_, songResults] = await Promise.all([getRhymes("", input), searchSongs(input)]);
      setSongResults(songResults || []);
      setSongQuery(input);
    } catch (error) {
      console.error("Unified debounced search error:", error);
    } finally {
      setSongLoading(false);
    }
  }, 800),
  // Slightly longer debounce for unified search
  [getRhymes]);
  useEffect(() => {
    const currentTransition = transitions[currentTransitionIndex];
    let timeoutId: NodeJS.Timeout;
    if (phase === 'typing') {
      if (charIndex < currentTransition.gain.length) {
        timeoutId = setTimeout(() => {
          setGainText(prev => prev + currentTransition.gain[charIndex]);
          setCharIndex(prev => prev + 1);
        }, 100);
      } else {
        setPhase('glowing');
      }
    } else if (phase === 'glowing') {
      timeoutId = setTimeout(() => {
        setPhase('transitioning');
      }, 1500);
    } else if (phase === 'transitioning') {
      timeoutId = setTimeout(() => {
        setCurrentTransitionIndex(prev => (prev + 1) % transitions.length);
        setGainText("");
        setCharIndex(0);
        setPhase('typing');
      }, 300);
    }
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [currentTransitionIndex, charIndex, phase, transitions]);


  // Auto re-search when switching modes if there's a current search word
  useEffect(() => {
    if (searchWord && hasSearched && !isLoading) {
      console.log(`[MODE-SWITCH] 🔄 Switching to ${searchMode} mode, re-searching: ${searchWord}`);
      getRhymes("", searchWord);
    }
  }, [searchMode, getRhymes]);
  const getLyricExamples = (word: string, rhymes: {
    [key: string]: string[];
  }) => {
    const allRhymes = Object.values(rhymes).flat();
    const examples = [`When I think of ${word}, my ${allRhymes[0] || 'heart'} takes flight`, `In the darkness of the ${word}, I see the ${allRhymes[1] || 'light'}`, `Your ${word} is like a ${allRhymes[2] || 'song'}, playing all night long`, `Every ${word} reminds me of the ${allRhymes[0] || 'way'} you make me feel`];
    return examples.slice(0, 3);
  };
  const handleSearch = async () => {
    if (!searchWord.trim()) return;
    console.log(`[UNIFIED-SEARCH] 🔍 Unified search triggered for: "${searchWord}"`);

    // Clear previous states and reset slider
    clearRhymes();
    setSongResults([]);
    setSongLoading(true);
    setIsLoading(true);
    setSweepPosition(1);
    try {
      // Execute both searches simultaneously
      const [rhymeResults, songResults] = await Promise.all([(async () => {
        await getRhymes("", searchWord);
      })(), searchSongs(searchWord)]);
      setSongResults(songResults || []);
      setSongQuery(searchWord);
    } catch (error) {
      console.error("Unified search error:", error);
    } finally {
      setSongLoading(false);
      setIsLoading(false);
    }
  };
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    console.log(`[INPUT] 📝 Input changed: "${value}"`);
    setSearchWord(value);

    // Clear song results when input changes
    if (!value.trim()) {
      setSongResults([]);
      setSongQuery("");
    }

    // Use debounced search for unified search
    debouncedFetch(value);
  };
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      console.log("[RF-QUERY] 🔍 Enter key pressed - triggering search");
      handleSearch();
    }
  };
  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    console.log("Email submitted:", email);
    setShowCTAModal(false);
    setEmail("");
  };

  // Song identification using Genius API via edge function  
  const searchSongs = async (query: string): Promise<SongResult[]> => {
    try {
      const {
        data,
        error
      } = await supabase.functions.invoke('genius-search', {
        body: {
          query
        }
      });
      if (error) {
        console.error('Genius search error:', error);
        return [];
      }
      return data?.results || [];
    } catch (error) {
      console.error("Genius API error:", error);
      return [];
    }
  };

  // Song identification function
  const handleSongSearch = async () => {
    if (!songQuery.trim()) return;
    console.log('🎵 Starting song search for:', songQuery);
    setSongLoading(true);
    try {
      const results = await searchSongs(songQuery);
      console.log('🎵 Song search results:', results);
      setSongResults(results);

      // Bridge to rhyme system - extract last word and find suffix
      await findRhymesForLastWord(songQuery);
    } catch (error) {
      console.error("Error searching songs:", error);
      setSongResults([]);
    } finally {
      setSongLoading(false);
    }
  };

  // Helper function to find rhymes for last word and auto-activate cluster neighborhood
  const findRhymesForLastWord = async (text: string) => {
    const words = text.trim().split(/\s+/);
    const lastWord = words[words.length - 1].replace(/[^\w]/g, '');
    if (!lastWord) return;
    try {
      console.log(`[CLUSTER-BRIDGE] Finding cluster neighborhood for word: ${lastWord}`);

      // Clear previous state and perform smart cluster search
      setActiveSuffix("");
      setSearchWord(lastWord);
      clearRhymes();
      setSweepPosition(1);
      await getRhymes("", lastWord);
      setHasSearched(true);
    } catch (error) {
      console.error(`[CLUSTER-BRIDGE] Error in findRhymesForLastWord:`, error);
      // Fallback to regular smart search
      setActiveSuffix("");
      setSearchWord(lastWord);
      clearRhymes();
      setSweepPosition(1);
      await getRhymes("", lastWord);
    }

  };

  // Consolidated display logging per search
  useEffect(() => {
    if (!hasSearched) return;
    const key = `${searchMode}:${searchWord}`;
    if (lastLogRef.current === key) return;
    if (rhymeClusterData) {
      console.log(`✅ Using curated cluster for suffix: ${activeSuffix}`);
    } else {
      console.log(`⚠️ No curated cluster found, using fallback rhymes for: ${searchWord}`);
    }
    lastLogRef.current = key;
  }, [hasSearched, rhymeClusterData, searchMode, searchWord, activeSuffix]);
  const hasResults = rhymeClusterData ? (rhymeClusterData.includes?.length || 0) > 0 || (rhymeClusterData.optional?.length || 0) > 0 : Object.values(searchResults).some(arr => {
    if (Array.isArray(arr)) return arr.length > 0;
    return arr && typeof arr === 'object' && ('words' in arr && arr.words && arr.words.length > 0 || 'syllables' in arr && arr.syllables && Object.values(arr.syllables).some(syllArr => syllArr.length > 0));
  });
  const hasError = Array.isArray(searchResults["error"]) && searchResults["error"]?.[0] === "Error fetching rhymes";
  return <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 font-['Inter',_'Helvetica_Neue',_sans-serif] text-white overflow-y-auto">
      <style dangerouslySetInnerHTML={{
      __html: `
          .flow-stanza-block {
            font-family: 'Inter', 'Helvetica Neue', sans-serif;
            font-size: 1.1rem;
            line-height: 1.75;
            letter-spacing: 0.01em;
            max-width: 70ch;
            margin: 1rem 0;
          }

          .rhyme-word {
            margin-right: 0.25em;
          }

          mark {
            background-color: rgba(59, 130, 246, 0.3);
            color: inherit;
            padding: 0.125em 0.25em;
            border-radius: 0.25rem;
          }

          /* RhymePal Avatar Gateway - Premium Refined Styling */
          .rhymepal-gateway-hero {
            transition: all 0.6s cubic-bezier(0.4, 0, 0.2, 1);
          }

          .rhymepal-gateway-hero > div:first-child {
            animation: avatarBreathing 4s ease-in-out infinite;
          }

          /* Square Avatar Premium Styling */
          .avatar-square {
            filter: drop-shadow(0 0 20px rgba(16, 185, 129, 0.4)) drop-shadow(0 0 40px rgba(16, 185, 129, 0.2));
            animation: hueShift 40s linear infinite, avatarBreathing 4s ease-in-out infinite;
            transition: transform 0.3s ease, filter 0.3s ease;
          }

          .avatar-square:hover {
            transform: scale(1.05);
            filter: drop-shadow(0 0 30px rgba(16, 185, 129, 0.6)) drop-shadow(0 0 60px rgba(16, 185, 129, 0.3));
          }

          @keyframes hueShift {
            0% { filter: drop-shadow(0 0 20px rgba(16, 185, 129, 0.4)) drop-shadow(0 0 40px rgba(16, 185, 129, 0.2)) hue-rotate(0deg); }
            25% { filter: drop-shadow(0 0 20px rgba(16, 185, 129, 0.4)) drop-shadow(0 0 40px rgba(16, 185, 129, 0.2)) hue-rotate(15deg); }
            50% { filter: drop-shadow(0 0 20px rgba(16, 185, 129, 0.4)) drop-shadow(0 0 40px rgba(16, 185, 129, 0.2)) hue-rotate(30deg); }
            75% { filter: drop-shadow(0 0 20px rgba(16, 185, 129, 0.4)) drop-shadow(0 0 40px rgba(16, 185, 129, 0.2)) hue-rotate(15deg); }
            100% { filter: drop-shadow(0 0 20px rgba(16, 185, 129, 0.4)) drop-shadow(0 0 40px rgba(16, 185, 129, 0.2)) hue-rotate(0deg); }
          }

          .rhymepal-gateway-hero:hover .avatar-square {
            animation-play-state: paused;
          }

          .rhymepal-gateway-hero:focus > div:first-child {
            transform: scale(1.03);
            filter: drop-shadow(0 0 25px rgba(16, 185, 129, 0.5)) drop-shadow(0 0 50px rgba(16, 185, 129, 0.25));
          }

          .rhymepal-gateway-hero:active > div:first-child {
            transform: scale(1.01);
            transition: all 0.1s ease;
          }

          @keyframes avatarBreathing {
            0%, 100% { 
              filter: drop-shadow(0 0 20px rgba(16, 185, 129, 0.4)) drop-shadow(0 0 40px rgba(16, 185, 129, 0.2));
            }
            50% { 
              filter: drop-shadow(0 0 30px rgba(16, 185, 129, 0.5)) drop-shadow(0 0 60px rgba(16, 185, 129, 0.25));
            }
          }

          @keyframes radar-sweep-refined {
            0% { 
              transform: rotate(0deg) scale(1);
              opacity: 0.3;
            }
            25% {
              opacity: 0.4;
            }
            50% {
              opacity: 0.5;
              transform: rotate(180deg) scale(1.02);
            }
            75% {
              opacity: 0.4;
            }
            100% { 
              transform: rotate(360deg) scale(1);
              opacity: 0.3;
            }
          }

          @keyframes radar-sweep-slower-refined {
            0% { 
              transform: rotate(0deg) scale(1);
              opacity: 0.2;
            }
            50% {
              opacity: 0.3;
              transform: rotate(180deg) scale(1.01);
            }
            100% { 
              transform: rotate(360deg) scale(1);
              opacity: 0.2;
            }
          }

          .animate-radar-sweep-slow {
            animation: radar-sweep-refined 12s linear infinite;
          }

          .animate-radar-sweep-slower {
            animation: radar-sweep-slower-refined 18s linear infinite reverse;
          }

          .bg-gradient-radial {
            background: radial-gradient(circle, var(--tw-gradient-stops));
          }

          /* Accessibility - Reduced Motion Support */
          @media (prefers-reduced-motion: reduce) {
            .rhymepal-gateway-hero > div:first-child {
              animation: none;
              filter: drop-shadow(0 0 20px rgba(16, 185, 129, 0.4)) drop-shadow(0 0 40px rgba(16, 185, 129, 0.2));
              box-shadow: 0 0 40px rgba(16, 185, 129, 0.3), 0 0 80px rgba(16, 185, 129, 0.15), inset 0 0 40px rgba(16, 185, 129, 0.08);
            }
            
            .animate-radar-sweep-slow,
            .animate-radar-sweep-slower {
              animation-duration: 0.01ms !important;
              animation-iteration-count: 1 !important;
            }
            
            .rhymepal-gateway-hero:hover > div:first-child {
              transition: all 0.3s ease;
            }
          }

          /* Focus accessibility */
          .rhymepal-gateway-hero:focus-visible {
            outline: none;
          }

          .rhymepal-gateway-hero:focus-visible .focus-ring {
            opacity: 1;
          }

          /* Subtle entrance animation */
          .rhymepal-gateway-hero {
            animation: gentleEntrance 1.2s ease-out;
          }

          @keyframes gentleEntrance {
            0% {
              opacity: 0;
              transform: translateY(20px) scale(0.95);
            }
            60% {
              opacity: 0.8;
              transform: translateY(-5px) scale(1.02);
            }
            100% {
              opacity: 1;
              transform: translateY(0) scale(1);
            }
          }

          @media (prefers-reduced-motion: reduce) {
            .rhymepal-gateway-hero {
              animation: fadeIn 0.5s ease-out;
            }
            
            @keyframes fadeIn {
              0% { opacity: 0; }
              100% { opacity: 1; }
            }
          }
        `
    }} />

      <nav className="bg-gradient-to-r from-slate-900/90 to-slate-800/90 backdrop-blur-lg border-b border-slate-700/50 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center">
              <span className="text-base md:text-2xl" style={{
              color: '#6366F1',
              filter: 'drop-shadow(0 0 10px rgba(99,102,241,0.8))',
              textShadow: '0 0 20px rgba(99,102,241,0.6), 0 0 40px rgba(99,102,241,0.4)'
            }}>♪♫♪</span>
            </div>
            <span className="text-xl font-semibold bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">RhymeRadar<span className="text-xs font-light opacity-70 align-super bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">™</span></span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-400">powered by RhymePal™</span>
          </div>
        </div>
      </nav>

      <section className="bg-gradient-to-b from-slate-900/50 to-slate-800/30 py-8 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-transparent to-transparent"></div>
        <div className="max-w-4xl mx-auto px-6 text-center relative z-10">
          <div className="flex items-center justify-center gap-3 mb-4">
            <span className="text-2xl" style={{
            color: '#6366F1',
            filter: 'drop-shadow(0 0 10px rgba(99,102,241,0.8))',
            textShadow: '0 0 20px rgba(99,102,241,0.6), 0 0 40px rgba(99,102,241,0.4)'
          }}>♪♫♪</span>
            <h1 className="text-3xl font-bold bg-gradient-to-br from-white via-gray-100 to-gray-300 bg-clip-text text-transparent">RhymeRadar<span className="text-xl font-light opacity-70 align-super bg-gradient-to-br from-white via-gray-100 to-gray-300 bg-clip-text text-transparent">™</span></h1>
          </div>
          <p className="text-lg text-gray-300 mb-6">The Ultimate Creative Hub for Next-Generation Rhyming Intelligence</p>
          
          {/* Mode Selection Pills - No sliding indicator */}
          <div className="mb-6 max-w-2xl mx-auto relative">
            <div className="flex justify-center mb-4">
              <div className="flex gap-2 bg-black/30 rounded-full p-2 backdrop-blur-sm border border-white/10">
                {/* Mode buttons - Self-contained gradients */}
                {modes.map((mode, index) => (
                  <button 
                    key={mode.id}
                    ref={el => { buttonRefs.current[index] = el; }} 
                    onClick={() => setSearchMode(mode.id)} 
                    className={`px-6 py-3 rounded-full transition-all duration-300 flex items-center gap-2 ${
                      searchMode === mode.id 
                        ? mode.className 
                        : 'bg-slate-800/40 text-gray-300 hover:text-white hover:bg-slate-700/60 border-0'
                    }`}
                  >
                    <mode.icon className="w-4 h-4" />
                    <span>{mode.label}</span>
                  </button>
                ))}
              </div>
            </div>

          </div>

          {/* Main Search Interface - Simplified */}
          <div className="mb-8 max-w-2xl mx-auto">
            <div className="relative w-full max-w-2xl mx-auto">
              <div className="relative flex items-center">
                <Input 
                  type="text" 
                  placeholder={modes.find(mode => mode.id === searchMode)?.placeholder || 'Enter any word...'}
                  value={searchWord} 
                  onChange={handleInputChange} 
                  onKeyPress={handleKeyPress} 
                  className="text-sm py-4 px-6 pr-14 rounded-full bg-white/95 backdrop-blur-sm text-slate-900 placeholder-slate-600 caret-slate-900 focus:ring-2 focus:ring-blue-500/20 border border-slate-300 w-full transition-all duration-300" 
                  disabled={isLoading} 
                />
                <Button 
                  onClick={() => {
                    console.log("[SEARCH] 🔍 Search button clicked");
                    handleSearch();
                  }} 
                  disabled={isLoading || !searchWord.trim()} 
                  className={`absolute right-2 top-1/2 -translate-y-1/2 ${
                    searchMode === 'cluster-search' ? 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700' :
                    'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700'
                  } text-white rounded-full w-10 h-10 p-0 flex items-center justify-center shadow-lg hover:shadow-xl transition-all duration-300`}
                >
                  {isLoading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Search className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          </div>
          
          {/* Large Animated Radar for RhymeRadar Mode */}
          {searchMode === 'cluster-search' && (
            <div className="mb-8 max-w-2xl mx-auto">
              <div className="flex flex-col items-center">
                <div className="relative w-64 h-64 mb-6">
                  {/* Radar sweep rings */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-48 h-48 rounded-full border border-blue-500/30 animate-radar-sweep-slow"></div>
                    <div className="absolute w-56 h-56 rounded-full border border-purple-500/20 animate-radar-sweep-slower"></div>
                    <div className="absolute w-64 h-64 rounded-full border border-blue-400/15"></div>
                  </div>
                  
                  {/* Main radar display */}
                  <div className="absolute inset-8 rounded-full border-4 cursor-pointer transition-all duration-300 radar-display" style={{
                    borderColor: '#6366f1',
                    background: 'radial-gradient(circle, rgba(99, 102, 241, 0.15) 0%, rgba(147, 51, 234, 0.1) 50%, transparent 100%)',
                    boxShadow: `
                      0 0 30px rgba(99, 102, 241, 0.5),
                      0 0 60px rgba(147, 51, 234, 0.3),
                      inset 0 0 30px rgba(99, 102, 241, 0.1)
                    `,
                    filter: 'drop-shadow(0 0 20px rgba(99, 102, 241, 0.4))',
                    animation: 'radarPulse 2s ease-in-out infinite'
                  }}>
                    {/* Radar sweep line */}
                    <div className="absolute top-1/2 left-1/2 w-20 h-0.5 bg-gradient-to-r from-transparent via-blue-400 to-purple-500 origin-left" style={{
                      transform: 'translate(-50%, -50%) rotate(0deg)',
                      animation: 'radarSweep 3s linear infinite',
                      filter: 'drop-shadow(0 0 8px rgba(99, 102, 241, 0.8))'
                    }} />
                    {/* Center dot */}
                    <div className="absolute top-1/2 left-1/2 w-3 h-3 bg-blue-400 rounded-full transform -translate-x-1/2 -translate-y-1/2" style={{
                      boxShadow: '0 0 12px rgba(99, 102, 241, 0.8)',
                      filter: 'drop-shadow(0 0 6px rgba(99, 102, 241, 1))'
                    }} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Large Animated Radar for The Motherlode Mode */}
          {searchMode === 'dictionary' && (
            <div className="mb-8 max-w-2xl mx-auto">
              <div className="flex flex-col items-center">
                <div className="relative w-64 h-64 mb-6">
                  {/* Amber radar sweep rings */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-48 h-48 rounded-full border border-amber-500/30 animate-radar-sweep-slow"></div>
                    <div className="absolute w-56 h-56 rounded-full border border-orange-500/20 animate-radar-sweep-slower"></div>
                    <div className="absolute w-64 h-64 rounded-full border border-amber-400/15"></div>
                  </div>
                  
                  {/* Main radar display */}
                  <div className="absolute inset-8 rounded-full border-4 cursor-pointer transition-all duration-300 radar-display" style={{
                    borderColor: '#f59e0b',
                    background: 'radial-gradient(circle, rgba(245, 158, 11, 0.15) 0%, rgba(251, 146, 60, 0.1) 50%, transparent 100%)',
                    boxShadow: `
                      0 0 30px rgba(245, 158, 11, 0.5),
                      0 0 60px rgba(251, 146, 60, 0.3),
                      inset 0 0 30px rgba(245, 158, 11, 0.1)
                    `,
                    filter: 'drop-shadow(0 0 20px rgba(245, 158, 11, 0.4))',
                    animation: 'radarPulseAmber 2s ease-in-out infinite'
                  }}>
                    {/* Radar sweep line */}
                    <div className="absolute top-1/2 left-1/2 w-20 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-orange-500 origin-left" style={{
                      transform: 'translate(-50%, -50%) rotate(0deg)',
                      animation: 'radarSweep 3s linear infinite',
                      filter: 'drop-shadow(0 0 8px rgba(245, 158, 11, 0.8))',
                      zIndex: 2
                    }} />
                    {/* Center dot */}
                    <div className="absolute top-1/2 left-1/2 w-3 h-3 bg-amber-400 rounded-full transform -translate-x-1/2 -translate-y-1/2" style={{
                      boxShadow: '0 0 12px rgba(245, 158, 11, 0.8)',
                      filter: 'drop-shadow(0 0 6px rgba(245, 158, 11, 1))',
                      zIndex: 10
                    }} />
                  </div>
                </div>
              </div>
            </div>
          )}

          
          {/* Mode Badge and Description - Below radar for RhymeRadar mode */}
          {searchMode === 'cluster-search' ? (
            <div className="max-w-2xl mx-auto mb-6">
              <div className="flex flex-col items-center text-center">
                <div className="mb-4">
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-blue-600/20 to-purple-600/20 border border-blue-500/40 text-blue-200">
                    <span className="font-medium">Mode: RhymeRadar™</span>
                  </div>
                </div>
                <p className="text-sm text-blue-100/70 leading-relaxed max-w-md">
                  Find rhymes that actually fit your bars. Smart clusters match your syllable count and flow pattern.
                </p>
              </div>
            </div>
          ) : (
            <div className="max-w-2xl mx-auto mt-6">
              <Card className="bg-slate-800/30 backdrop-blur-lg border-slate-700/40 shadow-lg">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                     <div className="p-2 rounded-lg border bg-gradient-to-br from-amber-500/20 to-orange-600/20 border-amber-500/30">
                       <BookOpen className="w-4 h-4 text-amber-400" />
                     </div>
                     <div className="flex-1">
                       <h3 className="mb-1 font-semibold text-amber-300">
                         The Motherlode
                       </h3>
                        <p className="text-sm text-gray-400 leading-relaxed">
                          Raw phonetic power for when you need every possible match. Perfect for rap, hip-hop, and professional songwriting.
                        </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
          
        </div>
      </section>


      {hasSearched && <section className="py-16">
          <div className="max-w-6xl mx-auto px-6">
            <div className="grid lg:grid-cols-2 gap-8">
              <Card className="bg-slate-800/50 backdrop-blur-lg border-slate-700/50 shadow-xl">
                <CardHeader>
                  {/* Mode-specific header and badges */}
                  {(() => {
                const modeMeta = {
                  'cluster-search': {
                    headerText: '',
                    gradientClass: 'mode-header-rhyme-radar',
                    badgeBg: 'bg-gradient-to-r from-blue-600/20 to-purple-600/20 border-blue-500/40',
                    badgeText: 'text-blue-200',
                    description: 'Tailored rhymes—expertly grouped for rhythm, style, and impact.',
                    descriptionAccent: 'border-l-blue-400 text-blue-100/70'
                  },
                  'semantic-radar': {
                    headerText: '',
                    gradientClass: 'mode-header-rhyme-radar',
                    badgeBg: 'bg-gradient-to-r from-blue-600/20 to-purple-600/20 border-blue-500/40',
                    badgeText: 'text-blue-200',
                    description: 'Find rhymes hiding inside other words. Search across all rhyme groups to unlock surprises and spark new ideas.',
                    descriptionAccent: 'border-l-blue-400 text-blue-100/70'
                  },
                  'wordbank': {
                    headerText: '',
                    gradientClass: 'mode-header-rhyme-radar',
                    badgeBg: 'bg-gradient-to-r from-blue-600/20 to-purple-600/20 border-blue-500/40',
                    badgeText: 'text-blue-200',
                    description: 'Find rhymes hiding inside other words. Search across all rhyme groups to unlock surprises and spark new ideas.',
                    descriptionAccent: 'border-l-blue-400 text-blue-100/70'
                  },
                  'dictionary': {
                    headerText: '',
                    gradientClass: 'mode-header-motherlode',
                    badgeBg: 'bg-gradient-to-r from-amber-500/20 to-orange-600/20 border-amber-500/40',
                    badgeText: 'text-amber-200',
                    description: 'The vast, raw source for every possible match... from the streets to the sonnets.',
                    descriptionAccent: 'border-l-amber-400 text-amber-100/70'
                  }
                };
                const currentMode = modeMeta[searchMode] || modeMeta['cluster-search'];
                return <div className="animate-fade-in">
                        {/* Search results header with mode-aware styling */}
                        <h2 className="text-2xl font-bold mb-6">
                          <span className={`${currentMode.gradientClass}`}>
                            {searchMode === 'cluster-search' ? `RhymeRadar™ Target word locked in: ${searchWord}` :
                             searchMode === 'dictionary' ? `The Motherlode` :
                             `Results`}
                          </span>
                        </h2>
                       </div>;
              })()}
                 </CardHeader>
                 {searchMode === 'cluster-search' && hasSearched && Object.keys(searchResults).length > 0 && (
                   <div className="px-6 pb-4">
                     <div className="bg-slate-900/40 rounded-lg p-4 border border-blue-500/20">
                       <div className="flex items-center justify-between mb-3">
                         <span className="text-sm font-medium text-blue-200">Sweep Width</span>
                         <span className="text-xs text-gray-400">Position {sweepPosition}</span>
                       </div>
                       <div className="relative">
                         <input
                           type="range"
                           min="1"
                           max="4"
                           step="1"
                           value={sweepPosition}
                           onChange={async (e) => {
                             const newPosition = parseInt(e.target.value);
                             setSweepPosition(newPosition);
                             
                             if (!searchWord) return;
                             
                             setIsLoading(true);
                             
                             try {
                               // Clear previous sweep results
                               const updatedResults = { ...searchResults };
                               Object.keys(updatedResults).forEach(key => {
                                 if (key.startsWith('sweep-')) {
                                   delete updatedResults[key];
                                 }
                               });
                               
                               // Position 1: Hide Window 2 (only show target cluster)
                               if (newPosition === 1) {
                                 setSearchResults(updatedResults);
                                 setIsLoading(false);
                                 return;
                               }
                               
                // Find searched word's cluster
                const { data: wordResult } = await supabase
                  .from('rhyme_words')
                  .select('rhyme_group_id')
                  .ilike('word', searchWord.trim())
                  .limit(1)
                  .maybeSingle();
                               
                               if (!wordResult?.rhyme_group_id) {
                                 setIsLoading(false);
                                 return;
                               }
                               
                               // Get next unique rhyme_group_ids (use large limit to ensure we get enough unique IDs)
                               const { data: nextGroups } = await supabase
                                 .from('rhyme_words')
                                 .select('rhyme_group_id')
                                 .gt('rhyme_group_id', wordResult.rhyme_group_id)
                                 .order('rhyme_group_id')
                                 .limit(1000);
                               
                               if (!nextGroups || nextGroups.length === 0) {
                                 setSearchResults(updatedResults);
                                 setIsLoading(false);
                                 return;
                               }
                               
                               // Get unique rhyme_group_ids and take first 3
                               const uniqueGroupIds = [...new Set(nextGroups.map(g => g.rhyme_group_id))].slice(0, 3);
                               
                               // Show cumulative clusters based on slider position
                               const clustersToShow = uniqueGroupIds.slice(0, newPosition - 1);
                               
                               if (clustersToShow.length > 0) {
                                 // Fetch all words from selected clusters
                                 const { data: expansionWords } = await supabase
                                   .from('rhyme_words')
                                   .select('word, syllable_count, rhyme_group_id')
                                   .in('rhyme_group_id', clustersToShow)
                                   .order('rhyme_group_id')
                                   .order('syllable_count')
                                   .order('word');
                                 
                                 if (expansionWords) {
                                   // Group by cluster for visual separation
                                   clustersToShow.forEach((groupId, index) => {
                                     const groupWords = expansionWords.filter(item => item.rhyme_group_id === groupId);
                                     const grouped = {};
                                     
                                     groupWords.forEach(item => {
                                       const key = item.syllable_count.toString();
                                       if (!grouped[key]) grouped[key] = [];
                                       grouped[key].push(item.word);
                                     });
                                     
                                     if (Object.keys(grouped).length > 0) {
                                       updatedResults[`sweep-${groupId}`] = {
                                         syllables: grouped,
                                         description: ""
                                       };
                                     }
                                   });
                                   
                                   setSearchResults(updatedResults);
                                 }
                               }
                             } catch (error) {
                               console.error('Error in slider change:', error);
                             } finally {
                               setIsLoading(false);
                             }
                           }}
                           className="sweep-slider w-full h-3 bg-transparent appearance-none cursor-pointer"
                           disabled={isLoading}
                         />
                          <div className="flex justify-between mt-2 text-xs text-gray-500">
                            <span>Narrow</span>
                            <span>Broad</span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-400 mt-2 px-2">
                            <span></span>
                            <span>Stem expansions</span>
                            <span>Poetic slants</span>
                            <span>Plural narratives</span>
                          </div>
                       </div>
                     </div>
                   </div>
                  )}
                  
                  {/* Other Matches - Disambiguation */}
                  {searchMode === 'cluster-search' && hasSearched && otherMatches.length > 0 && (
                    <div className="bg-slate-800/30 rounded-lg p-4 border border-slate-600/40 mb-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="w-2 h-2 bg-amber-400 rounded-full"></span>
                          <span className="text-sm text-gray-300">
                            Found in {otherMatches.length} other location{otherMatches.length > 1 ? 's' : ''}
                          </span>
                        </div>
                        <Popover open={showOtherMatches} onOpenChange={setShowOtherMatches}>
                          <PopoverTrigger asChild>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="text-amber-300 hover:text-amber-200 hover:bg-slate-700/50"
                            >
                              View alternatives
                              <ChevronDown className="w-4 h-4 ml-1" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-64 bg-slate-800 border-slate-600" align="end">
                            <div className="space-y-2">
                              <h4 className="font-medium text-gray-200 mb-3">Alternative clusters for "{searchWord}":</h4>
                              {otherMatches.map((match, index) => (
                                <button
                                  key={index}
                                  onClick={() => handleSelectAlternative(match.rhyme_group_id, match.word)}
                                  className="w-full text-left px-3 py-2 rounded-md text-sm text-gray-300 hover:bg-slate-700 hover:text-white transition-colors"
                                >
                                  {match.word} ({match.suffix_name})
                                </button>
                              ))}
                            </div>
                          </PopoverContent>
                        </Popover>
                      </div>
                    </div>
                  )}
                  
                  <CardContent className={`space-y-8 max-h-[70vh] overflow-y-auto ${
                  searchMode === 'cluster-search' ? 'mode-rhyme-radar' :
                  searchMode === 'dictionary' ? 'mode-motherlode' :
                  'mode-rhyme-radar'
                }`}>
{(() => {
  // Handle Dictionary Mode
  if (searchMode === 'dictionary' && searchResults?.dictionary && typeof searchResults.dictionary === 'object' && 'words' in searchResults.dictionary) {
    const { words, description, totalCount, displayedCount } = searchResults.dictionary;
    return (
      <div className="space-y-4">
        <div className="bg-slate-900/60 rounded-lg p-6">
          <div className="text-gray-200">{words?.join(' • ')}</div>
        </div>
      </div>
    );
  }

  // Handle RhymeRadar Mode - Two-Window System
  if (searchResults && typeof searchResults === 'object') {
    const entries = Object.entries(searchResults);
    
    // Separate target cluster (Window 1) from expansions (Window 2)
    const targetEntries = entries.filter(([key]) => !key.startsWith('sweep-'));
    const expansionEntries = entries.filter(([key]) => key.startsWith('sweep-')).sort(([a], [b]) => a.localeCompare(b));
    
    return (
      <div className="space-y-8">
        {/* Window 1: Target Cluster (Static) */}
        {targetEntries.length > 0 && (
          <div className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 rounded-lg p-4 border border-blue-500/20">
            <h2 className="text-lg font-semibold text-blue-200 mb-4 flex items-center gap-2">
              <span className="w-2 h-2 bg-blue-400 rounded-full"></span>
              Primary targets - pure rhymes locked on
            </h2>
            {targetEntries.map(([suffix, data]) => {
              if (!data || typeof data !== 'object' || !('syllables' in data)) return null;
              const flowingNodes = createFlowingRhymeNodes(data.syllables || {});
              return (
                <div key={suffix} className="bg-slate-900/40 rounded-lg p-4">
                  <h3 className="text-md font-medium text-blue-300 mb-2">{data.description}</h3>
                  <div className="text-gray-200">{flowingNodes}</div>
                </div>
              );
            })}
          </div>
        )}
        
        {/* Window 2: Lexical Evolution Expansion (Dynamic) */}
        {expansionEntries.length > 0 && (
          <div className="bg-gradient-to-r from-purple-500/10 to-pink-500/10 rounded-lg p-4 border border-purple-500/20">
            <h2 className="text-lg font-semibold text-purple-200 mb-4 flex items-center gap-2">
              <span className="w-2 h-2 bg-purple-400 rounded-full"></span>
              Extended Rhyme Radius
            </h2>
            <div className="space-y-4">
              {expansionEntries.map(([suffix, data]) => {
                if (!data || typeof data !== 'object' || !('syllables' in data)) return null;
                const flowingNodes = createFlowingRhymeNodes(data.syllables || {});
                return (
                  <div key={suffix} className="bg-slate-900/40 rounded-lg p-4 border-l-4 border-purple-400/40">
                    <h3 className="text-md font-medium text-purple-300 mb-2">{data.description}</h3>
                    <div className="text-gray-200">{flowingNodes}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Fallback
  return (
    <div className="text-center py-8">
      <p className="text-gray-400">No rhymes found</p>
    </div>
  );
})()}
                </CardContent>
              </Card>

              {/* Song Identification Tool */}
              <Card className="bg-slate-800/50 backdrop-blur-lg border-slate-700/50 shadow-xl">
                <CardHeader>
                  <CardTitle className="flex items-center gap-3 text-white text-2xl font-bold">
                    <Music className="w-6 h-6" style={{
                      color: '#6366F1',
                      filter: 'drop-shadow(0 0 8px rgba(99,102,241,0.6))',
                      textShadow: '0 0 12px rgba(99,102,241,0.4)'
                    }} />
                    Song Identification Tool
                  </CardTitle>
                  <p className="text-gray-400 text-sm">Identify songs from lyric fragments you remember</p>
                  <div className="flex gap-3 mt-4">
                    <Input type="text" placeholder="Enter lyric fragment..." value={songQuery} onChange={e => setSongQuery(e.target.value)} onKeyPress={e => e.key === 'Enter' && handleSongSearch()} className="flex-1 bg-slate-700/50 border-slate-600/50 text-white placeholder:text-gray-400 focus:border-blue-500/50 focus:ring-blue-500/20" disabled={songLoading} />
                    <Button onClick={handleSongSearch} disabled={songLoading || !songQuery.trim()} className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-medium px-6">
                      {songLoading ? "Searching..." : "Identify"}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 max-h-[70vh] overflow-y-auto">
                  {songResults.length === 0 && !songLoading && songQuery && <div className="text-center py-8">
                      <p className="text-gray-400">No songs found. Try different keywords.</p>
                    </div>}
                  
                  {songResults.map(song => <div key={song.id} className="bg-gray-800/30 rounded-lg p-4 border border-gray-700/30">
                      <div className="flex gap-4">
                        {song.thumbnail ? <img src={song.thumbnail} alt={`${song.title} cover`} className="w-16 h-16 rounded-lg object-cover border border-slate-600/30" /> : <div className="w-16 h-16 bg-gradient-to-br from-slate-700 to-slate-800 rounded-lg flex items-center justify-center border border-slate-600/30">
                            <Music className="w-8 h-8" style={{
                              color: '#6366F1',
                              filter: 'drop-shadow(0 0 8px rgba(99,102,241,0.6))',
                              textShadow: '0 0 12px rgba(99,102,241,0.4)'
                            }} />
                          </div>}
                        <div className="flex-1">
                          <div className="font-semibold text-white text-lg mb-1">
                            {song.title}
                          </div>
                          <div className="text-blue-300 font-medium mb-1">
                            {song.artist}
                          </div>
                          <div className="flex items-center gap-4 text-sm text-gray-400 mb-3">
                            {song.album && <span>{song.album}</span>}
                            {song.year && <span>{song.year}</span>}
                          </div>
                          
                          <div className="flex flex-wrap gap-2">
                            {song.geniusUrl && <a href={song.geniusUrl} target="_blank" rel="noopener noreferrer" className="group relative inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium
                                          bg-gradient-to-r from-navy-primary to-navy-secondary
                                          text-teal-primary-foreground 
                                          border border-teal-primary/40 
                                          rounded-lg
                                          shadow-[0_4px_20px_hsla(174,77%,56%,0.15)]
                                          transition-all duration-300 ease-out
                                          hover:border-teal-primary/80
                                          hover:shadow-[0_0_25px_hsla(174,77%,56%,0.4)]
                                          hover:from-navy-muted hover:to-navy-primary
                                          hover:scale-[1.02]
                                          active:scale-[0.98]" role="button" aria-label={`View ${song.title} by ${song.artist} on Genius`}>
                                <ExternalLink className="w-4 h-4 text-teal-primary transition-all duration-300 
                                                       group-hover:text-teal-glow 
                                                       group-hover:drop-shadow-[0_0_8px_hsla(174,77%,56%,0.6)]" />
                                <span className="text-teal-primary-foreground font-medium tracking-wide">
                                  View on Genius
                                </span>
                              </a>}
                          </div>
                        </div>
                      </div>
                    </div>)}
                </CardContent>
              </Card>

              
            </div>
          </div>
        </section>}

      {/* RhymePal™ Gateway - Full Width Bottom Section */}
      {hasSearched && <section className="py-16 bg-gradient-to-b from-slate-900/50 to-slate-800/30">
          <div className="max-w-6xl mx-auto px-6">
            <div className="flex flex-col lg:flex-row items-center justify-center gap-12">
              {/* Avatar - Larger focal point */}
              <div className="relative flex-shrink-0">
                {/* Enhanced radial gradient background */}
                <div className="absolute inset-0 bg-gradient-radial from-emerald-500/15 via-emerald-500/8 to-transparent blur-3xl scale-150"></div>
                
                {/* Enhanced synchronized radar sweep rings */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-48 h-48 rounded-full border border-emerald-500/20 animate-radar-sweep-slow"></div>
                  <div className="absolute w-56 h-56 rounded-full border border-emerald-500/12 animate-radar-sweep-slower"></div>
                  <div className="absolute w-64 h-64 rounded-full border border-emerald-500/8 animate-radar-sweep-slowest"></div>
                </div>
                
                {/* Main Avatar Gateway - Larger */}
                <div className="rhymepal-gateway-hero relative cursor-pointer group" onClick={() => setShowRhymePalModal(true)} onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setShowRhymePalModal(true);
              }
            }} tabIndex={0} role="button" aria-label="Enter RhymePal™">
                  {/* Square Avatar with Premium Glow Effects */}
                  <div className="rhymepal-avatar-wrapper relative flex justify-center items-center transition-all duration-600 ease-out z-10">
                    {/* Outer glow layers for depth */}
                    <div className="absolute -inset-8 bg-gradient-to-br from-emerald-400/15 to-teal-500/15 blur-2xl animate-pulse"></div>
                    <div className="absolute -inset-6 bg-gradient-to-br from-emerald-400/20 to-teal-500/20 blur-xl"></div>
                    
                    {/* Main square avatar container */}
                    <div className="avatar-square relative bg-gradient-to-br from-slate-800/20 to-slate-900/20 backdrop-blur-sm border border-emerald-400/30 shadow-2xl">
                      <img src="/lovable-uploads/70f4a84f-bafd-46fb-b69e-c5817e43b98b.png" alt="Enter RhymePal™" className="w-[280px] h-[280px] object-cover" style={{
                    objectPosition: '50% 40%'
                  }} />
                      
                      {/* Subtle inner border highlight */}
                      <div className="absolute inset-0 border-2 border-emerald-300/20 pointer-events-none"></div>
                      
                      {/* Enhanced hover overlay effect */}
                      <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 to-teal-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-600"></div>
                    </div>
                  </div>
                  
                  {/* Enhanced focus ring for accessibility */}
                  <div className="absolute inset-0 rounded-full ring-4 ring-emerald-500/50 ring-offset-8 ring-offset-slate-900 opacity-0 group-focus:opacity-100 transition-opacity duration-200"></div>
                </div>
              </div>
              
              {/* Gateway text - Refined hierarchy */}
              <div className="gateway-text text-center lg:text-left max-w-2xl">
                <h1 className="text-3xl lg:text-4xl font-semibold tracking-tight mb-3 text-[#f0f6f9]/[0.96]">
                  RhymePal<span className="text-2xl font-light opacity-70 align-super">™</span> — your AI creative partner
                </h1>
                <p className="text-base lg:text-lg text-muted-foreground leading-relaxed">
                  Ready to upgrade your RhymeRadar<span className="text-xs font-light opacity-70 align-super">™</span> experience? I'm here to help you write like a pro.
                </p>
              </div>
            </div>
          </div>
        </section>}

      {!hasSearched && <section className="py-24 bg-gradient-to-b from-slate-800/30 to-slate-900/50">
          <div className="max-w-6xl mx-auto px-6">
            <div className="text-center mb-20">
              <h2 className="text-4xl font-bold bg-gradient-to-br from-white via-gray-200 to-gray-400 bg-clip-text text-transparent mb-6">Built for songwriters</h2>
              <p className="text-xl text-gray-300 max-w-2xl mx-auto leading-relaxed">
                Streamline your creative process with smart rhyme discovery and lyric inspiration
              </p>
            </div>
            
            <div className="grid md:grid-cols-3 gap-8">
              <div className="text-center group">
                <div className="w-20 h-20 bg-gradient-to-br from-slate-700/60 to-slate-800/60 backdrop-blur-sm rounded-3xl flex items-center justify-center mx-auto mb-8 group-hover:scale-110 transition-all duration-300 shadow-xl border border-slate-600/30">
                  <Search className="w-10 h-10 text-blue-400" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-4">Smart Search</h3>
                <p className="text-gray-400 leading-relaxed">
                  Find perfect rhymes organized by syllable count for better song structure
                </p>
              </div>
              
              <div className="text-center group">
                <div className="w-20 h-20 bg-gradient-to-br from-slate-700/60 to-slate-800/60 backdrop-blur-sm rounded-3xl flex items-center justify-center mx-auto mb-8 group-hover:scale-110 transition-all duration-300 shadow-xl border border-slate-600/30">
                  <Lightbulb className="w-10 h-10 text-purple-400" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-4">Lyric Examples</h3>
                <p className="text-gray-400 leading-relaxed">
                  Get inspired with example lyrics using your rhymes to kickstart creativity
                </p>
              </div>
              
              <div className="text-center group">
                <div className="w-20 h-20 bg-gradient-to-br from-slate-700/60 to-slate-800/60 backdrop-blur-sm rounded-3xl flex items-center justify-center mx-auto mb-8 group-hover:scale-110 transition-all duration-300 shadow-xl border border-slate-600/30">
                  <Music className="w-10 h-10 text-green-400" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-4">Songwriter Friendly</h3>
                <p className="text-gray-400 leading-relaxed">
                  Mobile-first design with quick access to the tools you need
                </p>
              </div>
            </div>
          </div>
        </section>}

      <div className="fixed bottom-0 left-0 right-0 bg-gradient-to-r from-slate-900/95 to-slate-800/95 backdrop-blur-xl text-white p-6 shadow-2xl z-50 border-t border-slate-700/50">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-500/20 to-purple-600/20 backdrop-blur-sm rounded-2xl flex items-center justify-center border border-blue-500/30">
              <span style={{
              fontSize: '1.5rem',
              color: '#14B8A6'
            }}>♫</span>
            </div>
            <div>
              <p className="font-semibold text-lg bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">Unlock deeper lyric flow with RhymePal<span className="text-xs font-light opacity-70 align-super bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">™</span></p>
              <p className="text-sm text-gray-400">Advanced rhyme patterns, chord progressions, and more</p>
            </div>
          </div>
          <Dialog open={showCTAModal} onOpenChange={setShowCTAModal}>
            <DialogTrigger asChild>
              <Button className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-medium px-8 py-3 rounded-2xl flex items-center gap-3 shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 transition-all duration-300 hover:scale-105">
                Get early access
                <ArrowRight className="w-5 h-5" />
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-gradient-to-br from-slate-800/95 to-slate-900/95 backdrop-blur-xl rounded-3xl border border-slate-700/50 shadow-2xl max-w-md text-white">
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold bg-gradient-to-br from-white to-gray-300 bg-clip-text text-transparent text-center mb-3">
                  Get early access
                </DialogTitle>
                <p className="text-gray-300 text-center leading-relaxed">
                  Join the waitlist for LyricLab and be the first to unlock advanced songwriting tools.
                </p>
              </DialogHeader>
              <form onSubmit={handleEmailSubmit} className="space-y-6 mt-8">
                <Input type="email" placeholder="Enter your email" value={email} onChange={e => setEmail(e.target.value)} className="px-6 py-4 rounded-2xl border border-slate-600/50 bg-slate-800/50 backdrop-blur-lg focus:border-blue-500/50 focus:ring-2 focus:ring-blue-500/20 text-white placeholder:text-gray-400 transition-all duration-300" required />
                <Button type="submit" className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white py-4 rounded-2xl font-medium shadow-lg shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 transition-all duration-300">
                  Join waitlist
                </Button>
              </form>
              <p className="text-xs text-gray-500 text-center mt-6">
                We'll never spam you. Unsubscribe at any time.
              </p>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* RhymePal™ Gateway Modal */}
      <Dialog open={showRhymePalModal} onOpenChange={setShowRhymePalModal}>
        <DialogContent className="bg-gradient-to-br from-slate-800/95 to-slate-900/95 backdrop-blur-xl rounded-3xl border border-emerald-500/30 shadow-2xl max-w-lg text-white overflow-hidden">
          {/* Animated background */}
          <div className="absolute inset-0 opacity-20">
            <div className="absolute top-1/4 left-1/4 w-32 h-32 bg-emerald-500/20 rounded-full animate-pulse blur-xl"></div>
            <div className="absolute bottom-1/4 right-1/4 w-24 h-24 bg-teal-500/20 rounded-full animate-pulse blur-lg animation-delay-1000"></div>
          </div>
          
          <DialogHeader className="relative z-10">
            {/* Hero Avatar - Larger version */}
            <div className="flex justify-center mb-6">
              <div className="relative">
                {/* Expanding radar sweep */}
                <div className="absolute inset-0 rounded-full opacity-60">
                  <div className="w-24 h-24 rounded-full border-2 border-emerald-500/50 animate-radar-sweep"></div>
                </div>
                
                {/* Main avatar - larger */}
                <div className="w-20 h-20 rounded-full transition-all duration-300 ease-out relative z-10 bg-gradient-to-br from-purple-900/80 via-blue-900/60 to-teal-900/80 flex items-center justify-center overflow-hidden border-2 border-emerald-500/50" style={{
                backgroundImage: `url(/lovable-uploads/70f4a84f-bafd-46fb-b69e-c5817e43b98b.png)`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                filter: 'drop-shadow(0 0 20px #10b981)',
                animation: 'avatarPulse 3s linear infinite'
              }}>
                  {/* Fallback content */}
                  <div className="text-lg font-bold text-emerald-400">RP</div>
                </div>
              </div>
            </div>
            
            <DialogTitle className="text-3xl font-bold bg-gradient-to-br from-emerald-400 via-teal-300 to-emerald-500 bg-clip-text text-transparent text-center mb-4">
              Welcome to RhymePal<span className="text-2xl font-light opacity-70 align-super bg-gradient-to-br from-emerald-400 via-teal-300 to-emerald-500 bg-clip-text text-transparent">™</span>
            </DialogTitle>
            
            <div className="text-center space-y-4">
              <p className="text-lg text-gray-200 leading-relaxed">
                Your AI companion in the Creative Lab
              </p>
              <p className="text-gray-300 leading-relaxed">
                I detect lyrical resonance and guide songwriters through advanced rhyme patterns, 
                semantic connections, and creative breakthroughs.
              </p>
              
              {/* Features list */}
              <div className="bg-slate-900/60 rounded-lg p-4 border border-emerald-500/20 mt-6">
                <h3 className="text-emerald-400 font-semibold mb-3">What I can help you with:</h3>
                <ul className="text-sm text-gray-300 space-y-2 text-left">
                  <li className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></div>
                    Advanced multi-syllable rhyme discovery
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></div>
                    Semantic word relationships & themes
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></div>
                    Creative writing prompts & exercises
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></div>
                    Lyrical analysis & improvement suggestions
                  </li>
                </ul>
              </div>
            </div>
          </DialogHeader>
          
          <div className="flex gap-3 mt-8 relative z-10">
            <Button onClick={() => {
            setShowRhymePalModal(false);
            setActiveTab('lab');
          }} className="flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white py-3 rounded-xl font-medium shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all duration-300">
              Enter Creative Lab
            </Button>
            <Button onClick={() => setShowRhymePalModal(false)} variant="outline" className="px-6 py-3 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 rounded-xl transition-all duration-300">
              Maybe Later
            </Button>
          </div>
          
          <p className="text-xs text-gray-500 text-center mt-4 relative z-10">
            RhymePal<span className="text-xs font-light opacity-70 align-super">™</span> • Your Creative Laboratory Assistant
          </p>
        </DialogContent>
      </Dialog>

      <div className="h-32"></div>
    </div>;
};
export default Index;


