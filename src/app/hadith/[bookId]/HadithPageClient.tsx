'use client';

import { useState, useEffect, useMemo, use, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Book, Search, Mic, ChevronLeft, Bookmark, Heart, Share2, 
  BookOpen, Star, Info, Clock, ArrowLeft, ArrowRight,
  Library, Sparkles, Quote, MapPin, Hash, Settings, CheckCircle, Type, ShieldCheck,
  Volume2, VolumeX, FileText
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { resolveDynamicParam, resolveApiUrl } from '@/lib/route-param';
import { HADITH_SECTIONS_FALLBACK } from '../hadith-data-hub';
import { RIYADUSSALIHIN_FALLBACK_HADITHS } from '../riyadussalihin-data';
import { ImanCardGenerator } from '@/components/iman-card-generator';
import { HadithMemorizer } from '@/components/hadith-memorizer';

const ALTERNATIVE_SOURCES: Record<string, string> = {
  'riyadussaliheen': 'https://raw.githubusercontent.com/AhmedBaset/hadith-json/main/db/by_book/other_books/riyad_assalihin.json',
  'malik': 'https://raw.githubusercontent.com/AhmedBaset/hadith-json/main/db/by_book/the_9_books/malik.json',
  'ahmad': 'https://raw.githubusercontent.com/Cyberista-007/Musnad-Ahmad-API/main/sections.json', 
  'darimi': 'https://raw.githubusercontent.com/AhmedBaset/hadith-json/main/db/by_book/the_9_books/darimi.json'
};

const INCOMPLETE_BOOKS = ['ahmad'];
const BOOK_CACHE: Record<string, any> = {};


function normalizeArabic(text: string): string {
  return text
    .replace(/[\u064B-\u065F]/g, "") // remove tashkeel
    .replace(/[أإآا]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .toLowerCase();
}


function highlightMatch(text: string, query: string): React.ReactNode {
  if (!query) return text;
  
  // Clean tashkeel for matching indices but preserve them for output!
  const normalizedText = normalizeArabic(text);
  const normalizedQuery = normalizeArabic(query);
  
  const index = normalizedText.indexOf(normalizedQuery);
  if (index === -1) return text;
  
  // We want to find the exact character range in the original text.
  // Since removing tashkeel shortens the text, we map indices.
  let originalStart = 0;
  let normalizedIdx = 0;
  
  while (normalizedIdx < index && originalStart < text.length) {
    const char = text[originalStart];
    // Check if char is tashkeel
    if (/[\u064B-\u065F]/.test(char)) {
      originalStart++;
    } else {
      originalStart++;
      normalizedIdx++;
    }
  }
  
  // Skip any leading diacritics
  while (originalStart < text.length && /[\u064B-\u065F]/.test(text[originalStart])) {
    originalStart++;
  }
  
  let originalEnd = originalStart;
  let queryMatchedLen = 0;
  while (queryMatchedLen < normalizedQuery.length && originalEnd < text.length) {
    const char = text[originalEnd];
    if (/[\u064B-\u065F]/.test(char)) {
      originalEnd++;
    } else {
      originalEnd++;
      queryMatchedLen++;
    }
  }
  
  const before = text.substring(0, originalStart);
  const match = text.substring(originalStart, originalEnd);
  const after = text.substring(originalEnd);
  
  return (
    <>
      {before}
      <span className="bg-amber-500/30 text-amber-300 px-1.5 py-0.5 rounded font-black border border-amber-500/20">{match}</span>
      {after}
    </>
  );
}

interface HadithGrade {
  grade: string;
  name: string;
}

interface Hadith {
  hadithnumber: number;
  text: string;
  grades: HadithGrade[];
  reference: {
    book: number;
    hadith: number;
  };
}

interface IndexData {
  [key: string]: string;
}

const GLOBAL_BOOKS_CONFIG: any = {
  'bukhari': { name: 'صحيح البخاري', subtitle: 'أصح الكتب بعد كتاب الله عز وجل', color: 'text-amber-400', bg: 'from-amber-600/20' },
  'muslim': { name: 'صحيح مسلم', subtitle: 'المسند الصحيح المختصر من السنن', color: 'text-emerald-400', bg: 'from-emerald-600/20' },
  'abudawud': { name: 'سنن أبي داود', subtitle: 'من أشهر السنن الأربعة المصنفة', color: 'text-blue-400', bg: 'from-blue-600/20' },
  'tirmidhi': { name: 'جامع الترمذي', subtitle: 'الجامع المختصر من السنن', color: 'text-rose-400', bg: 'from-rose-600/20' },
  'nasai': { name: 'سنن النسائي', subtitle: 'المجتبى من السنن الكبرى', color: 'text-violet-400', bg: 'from-violet-600/20' },
  'ibnmajah': { name: 'سنن ابن ماجه', subtitle: 'أحد الكتب الستة المعتبرة', color: 'text-orange-400', bg: 'from-orange-600/20' },
  'malik': { name: 'موطأ مالك', subtitle: 'أول المدوّنات الحديثية المرتبة', color: 'text-blue-300', bg: 'from-blue-500/20' },
  'ahmad': { name: 'مسند أحمد', subtitle: 'الديوان الأكبر لأحاديث النبي ﷺ', color: 'text-red-400', bg: 'from-red-600/20' },
  'darimi': { name: 'سنن الدارمي', subtitle: 'من أمهات السنن المعتبرة عند العلماء', color: 'text-lime-400', bg: 'from-lime-600/20' },
  'riyadussaliheen': { name: 'رياض الصالحين', subtitle: 'من كلام سيد المرسلين', color: 'text-cyan-400', bg: 'from-cyan-600/20' }
};

class GoogleTTSPlayer {
  private audioChunks: string[] = [];
  private currentChunkIndex = 0;
  private audio: HTMLAudioElement | null = null;
  private isPlaying = false;
  private speed = 1.0;
  private onEndCallback: () => void = () => {};
  private onErrorCallback: () => void = () => {};

  constructor(text: string, speed: number, onEnd: () => void, onError: () => void) {
    this.speed = speed;
    this.onEndCallback = onEnd;
    this.onErrorCallback = onError;
    this.audioChunks = this.splitTextIntoChunks(text, 150);
  }

  private splitTextIntoChunks(text: string, maxLength: number): string[] {
    const words = text.split(' ');
    const chunks: string[] = [];
    let currentChunk = '';

    for (const word of words) {
      if ((currentChunk + ' ' + word).trim().length > maxLength) {
        if (currentChunk) chunks.push(currentChunk.trim());
        currentChunk = word;
      } else {
        currentChunk = (currentChunk + ' ' + word).trim();
      }
    }
    if (currentChunk) chunks.push(currentChunk.trim());
    return chunks;
  }

  public play() {
    this.isPlaying = true;
    this.currentChunkIndex = 0;
    this.playNextChunk();
  }

  private playNextChunk() {
    if (!this.isPlaying) return;

    if (this.currentChunkIndex >= this.audioChunks.length) {
      this.isPlaying = false;
      this.onEndCallback();
      return;
    }

    const chunk = this.audioChunks[this.currentChunkIndex];
    const url = resolveApiUrl(`/api/tts?text=${encodeURIComponent(chunk)}`);
    
    if (this.audio) {
      this.audio.pause();
      this.audio.src = '';
    }

    this.audio = new Audio(url);
    this.audio.defaultPlaybackRate = this.speed;
    this.audio.playbackRate = this.speed;
    
    this.audio.onended = () => {
      this.currentChunkIndex++;
      this.playNextChunk();
    };

    this.audio.onerror = () => {
      this.isPlaying = false;
      this.onErrorCallback();
    };

    this.audio.play().catch(() => {
      this.isPlaying = false;
      this.onErrorCallback();
    });
  }

  public stop() {
    this.isPlaying = false;
    if (this.audio) {
      this.audio.pause();
      this.audio = null;
    }
  }
}

export default function HadithPageClient({ params }: { params: any }) {
  const unwrappedParams = use(params) as any;
  const rawBookId = resolveDynamicParam(unwrappedParams?.bookId, 1) || 'bukhari';
  const bookId = rawBookId.trim().toLowerCase();
  const config = GLOBAL_BOOKS_CONFIG[bookId] || GLOBAL_BOOKS_CONFIG['bukhari'];
  
  const initialSections = HADITH_SECTIONS_FALLBACK[bookId] || null;
  const [sections, setSections] = useState<IndexData | null>(initialSections);
  const [selectedSection, setSelectedSection] = useState<string | null>(null);
  const [hadiths, setHadiths] = useState<Hadith[]>([]);
  const [loading, setLoading] = useState(!initialSections);
  const [loadingHadiths, setLoadingHadiths] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isListening, setIsListening] = useState(false);
  const voiceRecognitionRef = useRef<any>(null);
  
  // Load Arabic voices and settings
  useEffect(() => {
    try {
      const savedVoice = localStorage.getItem('hadith_speech_voice');
      if (savedVoice) {
        setSelectedVoiceName(savedVoice);
      } else {
        setSelectedVoiceName('google-cloud-tts');
      }
      const savedStrip = localStorage.getItem('hadith_strip_tashkeel');
      if (savedStrip) setStripTashkeel(savedStrip === 'true');
    } catch (e) {}

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      const updateVoices = () => {
        const voices = window.speechSynthesis.getVoices();
        const ar = voices.filter(v => v.lang.toLowerCase().startsWith('ar'));
        setAvailableVoices(ar);
        
        const savedVoice = localStorage.getItem('hadith_speech_voice');
        if (!savedVoice && ar.length > 0) {
          setSelectedVoiceName(ar[0].name);
        }
      };
      
      updateVoices();
      window.speechSynthesis.addEventListener('voiceschanged', updateVoices);
      return () => {
        window.speechSynthesis.removeEventListener('voiceschanged', updateVoices);
      };
    }
  }, []);

  const [fontSize, setFontSize] = useState(25); 
  const [fontFamily, setFontFamily] = useState('font-serif');
  const [showSettings, setShowSettings] = useState(false);
  const [hideTashkeel, setHideTashkeel] = useState(false);
  
  const [favourites, setFavourites] = useState<Set<number>>(new Set());
  const [readChapters, setReadChapters] = useState<Set<string>>(new Set());
  const [playingHadithId, setPlayingHadithId] = useState<number | null>(null);
  
  const googleTTSRef = useRef<any>(null);
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>('');
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [stripTashkeel, setStripTashkeel] = useState<boolean>(false);

  // Cleanup Google Cloud TTS player on unmount
  useEffect(() => {
    return () => {
      if (googleTTSRef.current) {
        googleTTSRef.current.stop();
      }
    };
  }, []);
  const [hadithNotes, setHadithNotes] = useState<Record<string, { note: string; hadithText: string; bookName: string; sectionId: string }>>({});
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [noteInputValue, setNoteInputValue] = useState('');
  
  const { toast } = useToast();

  useEffect(() => {
    const savedFavs = localStorage.getItem(`fav_hadiths_${bookId}`);
    if (savedFavs) setFavourites(new Set(JSON.parse(savedFavs)));
    const savedSize = localStorage.getItem('hadith_font_size');
    if (savedSize) setFontSize(parseInt(savedSize));
    const savedFont = localStorage.getItem('hadith_font_family');
    if (savedFont) setFontFamily(savedFont);
    const savedHideTashkeel = localStorage.getItem('hadith_hide_tashkeel');
    if (savedHideTashkeel) setHideTashkeel(savedHideTashkeel === 'true');
    
    // Load read chapters
    try {
      const read = localStorage.getItem(`waqfah_read_chapters_${bookId}`);
      if (read) setReadChapters(new Set(JSON.parse(read)));
      else setReadChapters(new Set());
    } catch (e) {
      setReadChapters(new Set());
    }

    // Load global notes
    try {
      const storedNotes = localStorage.getItem('waqfah_hadith_notes');
      if (storedNotes) setHadithNotes(JSON.parse(storedNotes));
    } catch (e) {}
  }, [bookId]);

  // Clean up audio on unmount or navigation
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [selectedSection, bookId]);

  const searchParams = useSearchParams();
  const sectionParam = searchParams.get('section');
  const hadithParam = searchParams.get('hadith');

  useEffect(() => {
    if (sectionParam) setSelectedSection(sectionParam);
  }, [sectionParam]);

  useEffect(() => {
    if (hadithParam && !loadingHadiths && hadiths.length > 0) {
      const scrollTimer = setTimeout(() => {
        const element = document.getElementById(`hadith-${hadithParam}`);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 600);
      return () => clearTimeout(scrollTimer);
    }
  }, [hadithParam, loadingHadiths, hadiths]);

  const toggleFavorite = (h: Hadith) => {
    const id = h.hadithnumber;
    const next = new Set(favourites);
    let isAdded = false;
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
      isAdded = true;
    }
    setFavourites(next);
    localStorage.setItem(`fav_hadiths_${bookId}`, JSON.stringify(Array.from(next)));
    
    // Sync with global favorites list
    try {
      let globalFavs: any[] = [];
      const stored = localStorage.getItem('waqfah_hadith_favorites');
      if (stored) globalFavs = JSON.parse(stored);
      
      const idx = globalFavs.findIndex((f: any) => f.bookId === bookId && f.hadithnumber === id);
      if (idx > -1 && !isAdded) {
        globalFavs.splice(idx, 1);
      } else if (idx === -1 && isAdded) {
        globalFavs.push({
          bookId,
          bookName: config.name,
          hadithnumber: id,
          text: h.text,
          grade: h.grades?.[0]?.grade || 'صحيح',
          savedAt: Date.now()
        });
      }
      localStorage.setItem('waqfah_hadith_favorites', JSON.stringify(globalFavs));
    } catch (e) {}

    toast({ title: isAdded ? 'تمت الإضافة للمفضلة' : 'تمت الإزالة من المفضلة', duration: 1000 });
  };

  const toggleChapterRead = (sectionId: string) => {
    const next = new Set(readChapters);
    let isRead = false;
    if (next.has(sectionId)) {
      next.delete(sectionId);
    } else {
      next.add(sectionId);
      isRead = true;
    }
    setReadChapters(next);
    localStorage.setItem(`waqfah_read_chapters_${bookId}`, JSON.stringify(Array.from(next)));
    toast({ 
      title: isRead ? 'تم تحديد الباب كمقروء' : 'تم إلغاء تحديد الباب كمقروء',
      description: isRead ? 'تم تحديث مستوى إنجازك في هذا الكتاب' : undefined,
      duration: 2000 
    });
  };

  const togglePlayHadith = (h: Hadith) => {
    if (typeof window === 'undefined') return;

    if (googleTTSRef.current) {
      googleTTSRef.current.stop();
      googleTTSRef.current = null;
    }

    if (playingHadithId === h.hadithnumber) {
      window.speechSynthesis.cancel();
      setPlayingHadithId(null);
    } else {
      window.speechSynthesis.cancel();
      setPlayingHadithId(h.hadithnumber);
      
      let cleanText = h.text
        .replace(/ﷺ/g, 'صلى الله عليه وسلم')
        .replace(/ؓ/g, 'رضي الله عنه')
        .replace(/[()[\]{}«»''""]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
        
      if (stripTashkeel) {
        cleanText = cleanText.replace(/[\u064B-\u0652\u0670]/g, '');
      }

      if (selectedVoiceName === 'google-cloud-tts') {
        const player = new GoogleTTSPlayer(cleanText, 1.0, () => {
          setPlayingHadithId(null);
        }, () => {
          setPlayingHadithId(null);
        });
        googleTTSRef.current = player;
        player.play();
      } else {
        if (!window.speechSynthesis) {
          toast({ title: 'نظام القراءة الصوتية غير مدعوم في متصفحك حالياً.' });
          setPlayingHadithId(null);
          return;
        }
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = 'ar-SA';
        
        const voices = window.speechSynthesis.getVoices();
        const chosenVoice = voices.find(v => v.name === selectedVoiceName) || voices.find(v => v.lang.startsWith('ar')) || voices[0];
        if (chosenVoice) utterance.voice = chosenVoice;
        
        utterance.onend = () => setPlayingHadithId(null);
        utterance.onerror = () => setPlayingHadithId(null);
        
        window.speechSynthesis.speak(utterance);
      }
    }
  };

  const handleShare = async (h: Hadith) => {
    const textToShare = `${h.text}\n\n📚 المصدر: ${config.name}\n🔖 رقم الحديث: ${h.hadithnumber}\n\nتمت المشاركة من تطبيق "وقفة"`;
    try {
      if (navigator.share) await navigator.share({ title: config.name, text: textToShare });
      else { await navigator.clipboard.writeText(textToShare); toast({ title: 'تم نسخ نص الحديث مع التخريج' }); }
    } catch (err) {}
  };

  const saveNote = (hadithId: number, hadithText: string) => {
    const key = `${bookId}_${hadithId}`;
    const nextNotes = {
      ...hadithNotes,
      [key]: {
        note: noteInputValue,
        hadithText,
        bookName: config.name,
        sectionId: selectedSection || '1'
      }
    };
    if (!noteInputValue.trim()) {
      delete nextNotes[key];
    }
    setHadithNotes(nextNotes);
    localStorage.setItem('waqfah_hadith_notes', JSON.stringify(nextNotes));
    setEditingNoteId(null);
    toast({ title: noteInputValue.trim() ? 'تم حفظ تأملاتك حول الحديث الشريف' : 'تم حذف الملاحظة' });
  };

  useEffect(() => {
    async function fetchIndex() {
      if (!initialSections) setLoading(true);
      let success = false;
      if (ALTERNATIVE_SOURCES[bookId]) {
        try {
          const url = ALTERNATIVE_SOURCES[bookId];
          const res = await fetch(url, { cache: 'no-store' });
            if (res.ok) {
              const data = await res.json();
              BOOK_CACHE[bookId] = data; 
              if (data.chapters || data.sections) {
                const mappedSections: IndexData = {};
                const sourceData = data.chapters || data.sections;
                if (Array.isArray(sourceData)) {
                  sourceData.forEach((ch: any) => {
                    mappedSections[String(ch.id)] = ch.arabic || ch.name || "";
                  });
                } else {
                  Object.entries(sourceData).forEach(([id, val]: any) => {
                    if (typeof val === 'object') mappedSections[id] = val.name;
                    else mappedSections[id] = val;
                  });
                }
                setSections(mappedSections);
                success = true;
              }
            }
        } catch (err) {}
      }

      if (!success) {
        const editions = [`${bookId}`, `${bookId}1`, `${bookId}2`];
        const providers = [
          (edition: string) => `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-${edition}/sections.json`,
          (edition: string) => `https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/editions/ara-${edition}/sections.json`
        ];
        for (const provider of providers) {
          if (success) break;
          for (const edition of editions) {
            try {
              const url = provider(edition);
              const res = await fetch(url, { cache: 'no-store' });
              if (!res.ok) continue;
              const data = await res.json();
              if (data.sections) { setSections(data.sections); success = true; break; }
            } catch (error) {}
          }
        }
      }
      setLoading(false);
    }
    fetchIndex();
  }, [bookId]);

  useEffect(() => {
    if (selectedSection === null) return;
    const fetchHadiths = async () => {
      setLoadingHadiths(true);
      setHadiths([]);
      let success = false;
      if (ALTERNATIVE_SOURCES[bookId]) {
        try {
          let data = null;
          if (bookId === 'ahmad' && BOOK_CACHE[bookId]) {
             const indexData = BOOK_CACHE[bookId].sections;
             const sectionInfo = indexData[selectedSection];
             const filename = (typeof sectionInfo === 'object') ? sectionInfo.file : `${selectedSection}.json`;
             let chunkUrl = ALTERNATIVE_SOURCES[bookId].replace('sections.json', `sections/${filename}`);
             const res = await fetch(chunkUrl);
             if (res.ok) data = await res.json();
          } else {
             data = BOOK_CACHE[bookId];
             if (!data) {
               const res = await fetch(ALTERNATIVE_SOURCES[bookId], { cache: 'force-cache' });
               if (res.ok) data = await res.json();
             }
          }
          if (data && data.hadiths) {
            const filtered = data.hadiths.filter((h: any) => String(h.chapterId) === String(selectedSection));
            if (filtered.length > 0) {
              const mapped = filtered.map((h: any) => ({
                hadithnumber: h.idInBook || h.id,
                text: h.arabic,
                grades: h.grades || [{ name: 'المصدر', grade: 'نسخة رقمية' }],
                reference: { book: h.chapterId, hadith: h.idInBook || h.id }
              }));
              setHadiths(mapped);
              success = true;
            }
          }
        } catch (error) {}
      }

      if (!success) {
        const editions = [`${bookId}`, `${bookId}1`, `${bookId}2`];
        const providers = [
          (edition: string, section: string) => `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-${edition}/sections/${section}.json`,
          (edition: string) => `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-${edition}.json`,
          (edition: string) => `https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/editions/ara-${edition}.json`
        ];
        for (const provider of providers) {
          if (success) break;
          for (const edition of editions) {
            try {
              const url = provider(edition, selectedSection as string);
              const res = await fetch(url, { cache: 'no-store' });
              if (!res.ok) continue;
              const data = await res.json();
              if (data.hadiths) {
                if (!url.includes('/sections/')) {
                  const filtered = data.hadiths.filter((h: any) => 
                    String(h.reference?.book) === String(selectedSection) || 
                    String(h.book?.id) === String(selectedSection)
                  );
                  if (filtered.length > 0) { setHadiths(filtered); success = true; break; }
                } else { setHadiths(data.hadiths); success = true; break; }
              }
            } catch (error) {}
          }
        }
      }

      if (!success) {
        if (bookId === 'riyadussaliheen' && RIYADUSSALIHIN_FALLBACK_HADITHS[selectedSection]) {
           setHadiths(RIYADUSSALIHIN_FALLBACK_HADITHS[selectedSection]);
           success = true;
        }
      }
      setLoadingHadiths(false);
    }
    fetchHadiths();
  }, [selectedSection, bookId]);

  const filteredSections = useMemo(() => {
    if (!sections) return [];
    const normalizedQuery = normalizeArabic(searchQuery);
    const entries = Object.entries(sections).filter(([id, name]) => {
      const normalizedName = normalizeArabic(name);
      return normalizedName.includes(normalizedQuery) || id.includes(normalizedQuery);
    });
    if (entries.length > 0 && (entries[0][1] === "" || entries[0][1] === "introduction")) return entries.slice(1);
    return entries;
  }, [sections, searchQuery]);

    const filteredHadiths = useMemo(() => {
    if (!searchQuery || selectedSection === null) return hadiths;
    const query = normalizeArabic(searchQuery.trim());
    return hadiths.filter((h: any) => {
      const text = normalizeArabic(h.text || h.arabic || "");
      const number = String(h.hadithnumber || h.number || "");
      return text.includes(query) || number.includes(query);
    });
  }, [hadiths, searchQuery, selectedSection]);

  const totalChapters = sections ? Object.keys(sections).length : 0;
  const completedChaptersCount = readChapters.size;
  const progressPercent = totalChapters > 0 ? Math.round((completedChaptersCount / totalChapters) * 100) : 0;

  return (
    <div className="min-h-screen bg-background text-foreground pb-28 font-sans">
      <section className="container mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 pb-8">
        <div className="bento-spotlight rounded-[28px] p-6 sm:p-10 md:p-12 text-center space-y-6 text-white relative overflow-hidden">
          <div className="relative z-10 space-y-5 max-w-4xl mx-auto">
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bento-lime-pill inline-flex items-center gap-2 px-4 py-1.5 text-xs font-black">
              <Sparkles className="w-3.5 h-3.5" /> موسوعة السنة النبوية
            </motion.div>
            <motion.h1 initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="text-4xl sm:text-5xl md:text-6xl font-black font-headline tracking-tight text-white leading-tight">
              {config.name.split(' ')[0]} <span className="text-spotlight-accent">{config.name.split(' ').slice(1).join(' ')}</span>
            </motion.h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }} className="text-base md:text-lg text-white/80 font-medium">"{config.subtitle}"</motion.p>
            
            {totalChapters > 0 && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }} 
                animate={{ opacity: 1, y: 0 }} 
                transition={{ delay: 0.25 }}
                className="max-w-md mx-auto mt-4 bg-white/10 border border-white/15 backdrop-blur-md rounded-2xl p-4 flex items-center justify-between gap-4"
              >
                <div className="flex-1 text-right">
                  <div className="text-sm font-black text-white">تقدم القراءة في هذا الكتاب</div>
                  <div className="text-xs text-white/75 mt-1 tabular-nums">أكملت قراءة {completedChaptersCount} من أصل {totalChapters} باباً ({progressPercent}%)</div>
                </div>
                <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
                  <svg className="w-12 h-12 transform -rotate-90">
                    <circle cx="24" cy="24" r="20" className="stroke-white/20" strokeWidth="4" fill="transparent" />
                    <circle 
                      cx="24" 
                      cy="24" 
                      r="20" 
                      stroke="var(--spotlight-accent)"
                      className="transition-all duration-500" 
                      strokeWidth="4" 
                      fill="transparent" 
                      strokeDasharray={2 * Math.PI * 20}
                      strokeDashoffset={2 * Math.PI * 20 * (1 - progressPercent / 100)}
                    />
                  </svg>
                  <span className="absolute text-[10px] font-black text-white tabular-nums">{progressPercent}%</span>
                </div>
              </motion.div>
            )}

            {INCOMPLETE_BOOKS.includes(bookId) && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-200 text-xs font-bold">
                <Info className="w-4 h-4 text-amber-300" /> تنبيه: هذه النسخة الرقمية قد تكون غير مكتملة حالياً.
              </motion.div>
            )}
          </div>
        </div>

        {/* ─── PROMINENT HIGH-VISIBILITY SEARCH BAR ─── */}
        <div className="mt-5 bento-card p-3 sm:p-4 rounded-[24px] shadow-md">
          <div className="relative flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Search className="w-5 h-5" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                selectedSection
                  ? `ابحث داخل «${sections?.[selectedSection] || 'هذا الباب'}» أو برقم الحديث...`
                  : `ابحث في عناوين أبواب ${config.name}...`
              }
              className="w-full h-12 bg-transparent outline-none font-bold text-base sm:text-lg text-foreground placeholder:text-muted-foreground text-right"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-3.5 py-2 rounded-full bg-muted hover:bg-muted/80 text-xs font-bold text-muted-foreground hover:text-foreground transition-colors shrink-0"
              >
                مسح
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="container mx-auto max-w-7xl px-4 sm:px-6">
        <AnimatePresence mode="wait">
          {selectedSection === null ? (
            <div className="space-y-8">
               <div className="flex flex-wrap justify-center gap-2 mb-6">
                  {Object.entries(GLOBAL_BOOKS_CONFIG).map(([id, meta]: any) => (
                    <Link key={id} href={`/hadith/${id}`} className={cn("px-4 py-2 rounded-full border text-xs font-bold transition-all", bookId === id ? "bg-primary text-primary-foreground border-primary shadow-sm" : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/30")}>{meta.name}</Link>
                  ))}
               </div>
              <motion.div key="index" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {loading ? ( Array(12).fill(0).map((_, i) => <div key={i} className="h-36 rounded-[24px] bg-muted/50 animate-pulse border border-border" />) ) : (
                  filteredSections.map(([id, name]) => (
                    <motion.button key={id} whileHover={{ y: -3 }} whileTap={{ scale: 0.99 }} onClick={() => { setSelectedSection(id); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="bento-card group relative p-6 rounded-[24px] hover:border-primary/40 text-right transition-all flex flex-col justify-between min-h-[148px]">
                      <div className="flex justify-between items-start mb-3 w-full">
                         <span className={cn("w-9 h-9 rounded-xl bg-muted/60 flex items-center justify-center font-black text-xs border border-border tabular-nums", config.color)}>{id}</span>
                         <div className="flex items-center gap-2">
                           {readChapters.has(id) && (
                             <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                               <CheckCircle className="w-3 h-3" /> تم
                             </span>
                           )}
                           <BookOpen className="w-4 h-4 text-muted-foreground/40 group-hover:text-primary transition-colors" />
                         </div>
                      </div>
                      <h3 className="text-lg font-black text-foreground group-hover:text-primary transition-colors leading-relaxed">{name || "بدون عنوان"}</h3>
                      <div className="mt-3 flex justify-end w-full">
                        <span className="bento-arrow-btn w-8 h-8">
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </motion.button>
                  ))
                )}
              </motion.div>
            </div>
          ) : (
            <motion.div key="hadiths" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} className="space-y-8">
              <div className="bento-card flex flex-col md:flex-row md:items-center justify-between p-4 sm:p-5 rounded-[24px] gap-4">
                 <div className="flex items-center gap-3 min-w-0">
                   <button onClick={() => setSelectedSection(null)} className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-muted/60 hover:bg-muted border border-border text-foreground font-black text-xs sm:text-sm transition-colors shrink-0"><ArrowRight className="w-4 h-4" /> الفهرس</button>
                   <div className="min-w-0">
                     <div className="flex items-center gap-2">
                       <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-black tabular-nums shrink-0">باب {selectedSection}</span>
                       {!loadingHadiths && (
                         <span className="text-[11px] font-bold text-muted-foreground tabular-nums shrink-0">({filteredHadiths.length} حديث)</span>
                       )}
                     </div>
                     <h2 className="text-base sm:text-xl font-black text-foreground truncate mt-0.5">
                       {sections?.[selectedSection] || 'بدون عنوان'}
                     </h2>
                     <p className="text-[11px] font-bold text-muted-foreground truncate mt-0.5">
                       الحديث النبوي / {config.name} / {sections?.[selectedSection] || `باب ${selectedSection}`}
                     </p>
                   </div>
                 </div>
                 <div className="flex flex-wrap items-center gap-2 shrink-0">
                   <button
                     type="button"
                     onClick={() => {
                       const next = !hideTashkeel;
                       setHideTashkeel(next);
                       localStorage.setItem('hadith_hide_tashkeel', String(next));
                     }}
                     className={cn(
                       "flex items-center gap-1.5 px-4 py-2.5 rounded-full font-black text-xs sm:text-sm border transition-all",
                       hideTashkeel
                         ? "bg-primary text-primary-foreground border-primary shadow-sm"
                         : "bg-muted/50 border-border text-muted-foreground hover:text-foreground"
                     )}
                     title="إظهار أو إزالة التشكيل من نص الحديث"
                   >
                     <Type className="w-4 h-4" />
                     <span>{hideTashkeel ? 'بدون تشكيل' : 'إزالة التشكيل'}</span>
                   </button>
                   <button 
                     onClick={() => toggleChapterRead(selectedSection)} 
                     className={cn(
                       "flex items-center gap-2 px-4 py-2.5 rounded-full font-black text-xs sm:text-sm border transition-all",
                       readChapters.has(selectedSection) 
                         ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400" 
                         : "bg-muted/50 border-border text-muted-foreground hover:text-foreground"
                     )}
                   >
                     <CheckCircle className="w-4 h-4" />
                     {readChapters.has(selectedSection) ? 'مكتمل' : 'تحديد كمقروء'}
                   </button>
                   <button onClick={() => setShowSettings(!showSettings)} className={cn("p-2.5 rounded-full border transition-all", showSettings ? "bg-primary text-primary-foreground border-primary" : "bg-muted/50 text-muted-foreground border-border hover:text-foreground")} title="إعدادات القراءة"><Settings className="w-4 h-4" /></button>
                 </div>
              </div>
              <AnimatePresence>
                  {showSettings && (
                    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="bento-card p-6 sm:p-8 rounded-[26px] space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                         <div className="space-y-2">
                           <label className="text-xs font-black text-foreground block text-right tabular-nums">حجم خط الحديث: {fontSize}px</label>
                           <input
                             type="range"
                             min="18"
                             max="60"
                             value={fontSize}
                             onChange={(e) => {
                               const val = parseInt(e.target.value, 10);
                               setFontSize(val);
                               localStorage.setItem('hadith_font_size', String(val));
                             }}
                             className="w-full h-2 bg-muted rounded-lg accent-primary cursor-pointer"
                           />
                         </div>
                         <div className="space-y-2">
                           <label className="text-xs font-black text-foreground block text-right">نوع الخط العربي:</label>
                           <div className="flex flex-wrap gap-2 justify-end"> {['font-serif', 'font-sans', 'font-headline'].map(f => (
                             <button 
                               key={f} 
                               onClick={() => {
                                 setFontFamily(f);
                                 localStorage.setItem('hadith_font_family', f);
                               }} 
                               className={cn("px-4 py-2 rounded-full text-xs font-bold border transition-all", fontFamily === f ? "bg-primary text-primary-foreground border-primary" : "bg-muted/40 border-border text-muted-foreground hover:text-foreground")}
                             >
                               {f === 'font-headline' ? 'خط العناوين' : f === 'font-sans' ? 'خط بسيط' : 'خط كلاسيكي'}
                             </button>
                           ))}</div>
                         </div>
                      </div>

                      <div className="w-full h-px bg-border" />

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6" dir="rtl">
                         <div className="space-y-2 text-right">
                           <label className="text-xs font-black text-foreground block mb-2">القارئ الصوتي للحديث:</label>
                           <select
                             value={selectedVoiceName}
                             onChange={(e) => {
                               setSelectedVoiceName(e.target.value);
                               localStorage.setItem('hadith_speech_voice', e.target.value);
                             }}
                             className="w-full p-3.5 rounded-2xl bg-muted/40 border border-border text-xs text-foreground outline-none focus:border-primary transition-all font-bold font-sans"
                           >
                             <option value="google-cloud-tts">🎙️ قارئ جوجل السحابي (صوت احترافي)</option>
                             {availableVoices.map(v => (
                               <option key={v.name} value={v.name}>
                                 {v.name.toLowerCase().includes('natural') ? '🎙️ ' : '🤖 '}
                                 {v.name.replace('Microsoft', '').replace('Google', '').replace('Speech', '').trim()} 
                                 {v.localService ? ' (محلي - بدون تقطيع)' : ' (سحابي)'}
                               </option>
                             ))}
                           </select>
                         </div>
                         <div className="space-y-3 text-right flex flex-col justify-center">
                           <div className="flex items-center justify-between p-4 rounded-2xl bg-muted/40 border border-border">
                             <span className="text-xs font-black text-foreground">نطق الحديث بالتشكيل الكامل</span>
                             <button
                               onClick={() => {
                                 const next = !stripTashkeel;
                                 setStripTashkeel(next);
                                 localStorage.setItem('hadith_strip_tashkeel', String(next));
                               }}
                               className={cn(
                                 "w-12 h-6 rounded-full transition-all relative flex items-center px-1 border border-border",
                                 !stripTashkeel ? "bg-primary" : "bg-muted"
                               )}
                             >
                               <span className={cn(
                                 "w-4 h-4 rounded-full bg-white transition-all absolute shadow-sm",
                                 !stripTashkeel ? "right-1" : "left-1"
                               )} />
                             </button>
                           </div>
                           <p className="text-[11px] text-muted-foreground leading-relaxed">
                             * ملحوظة: الأصوات السحابية (التي تحتوي على علامة الميكروفون) تكون ممتازة ونبرتها طبيعية ولكنها قد تتقطع في النطق إذا كان الاتصال بالإنترنت ضعيفاً.
                           </p>
                         </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              <div className="flex flex-col gap-6">
                {loadingHadiths ? ( Array(3).fill(0).map((_, i) => <div key={i} className="h-56 rounded-[26px] bg-muted/50 animate-pulse border border-border" />) ) : (
                  filteredHadiths.map((h) => (
                    <motion.div 
                      key={h.hadithnumber} 
                      id={`hadith-${h.hadithnumber}`} 
                      initial={{ opacity: 0, y: 20 }} 
                      whileInView={{ opacity: 1, y: 0 }} 
                      viewport={{ once: true }} 
                      className={cn(
                        "bento-card p-6 sm:p-10 rounded-[28px] relative overflow-hidden transition-all duration-500",
                        hadithParam === String(h.hadithnumber)
                          ? "border-primary ring-2 ring-primary/25 shadow-md"
                          : "border-border"
                      )}
                    >
                      <div className="absolute top-8 left-8 text-primary/[0.05] pointer-events-none"><Quote className="w-36 h-36" /></div>
                      <div className="relative z-10 space-y-7">
                        <div className="flex flex-wrap justify-between items-center gap-3 bg-muted/40 p-4 rounded-2xl border border-border">
                           <div className="flex gap-3 items-center">
                              <span className="bento-lime-pill px-4 py-1 text-xs font-black tabular-nums">حديث رقم: {h.hadithnumber}</span>
                           </div>
                            <div className="flex flex-wrap gap-1.5">
                              <HadithMemorizer 
                                text={h.text}
                                reference={`${config.name} - حديث رقم: ${h.hadithnumber}`}
                              />
                              <ImanCardGenerator 
                                title={`حديث شريف - ${config.name}`}
                                content={h.text}
                                source={`${config.name} - حديث رقم: ${h.hadithnumber}`}
                                trigger={
                                  <Button variant="ghost" size="icon" className="w-9 h-9 rounded-full border border-border bg-background hover:bg-muted text-muted-foreground hover:text-primary" title="تحميل كبطاقة دعوية">
                                    <Sparkles className="w-4 h-4 text-primary" />
                                  </Button>
                                }
                              />
                             <Button 
                               onClick={() => togglePlayHadith(h)} 
                               variant="ghost" 
                               size="icon" 
                               className={cn(
                                 "w-9 h-9 rounded-full border transition-all",
                                 playingHadithId === h.hadithnumber ? "bg-primary/15 border-primary/30 text-primary" : "border-border bg-background hover:bg-muted text-muted-foreground hover:text-primary"
                               )}
                               title={playingHadithId === h.hadithnumber ? "إيقاف القراءة الصوتية" : "استماع للحديث"}
                             >
                               {playingHadithId === h.hadithnumber ? (
                                 <div className="flex gap-[2px] items-center justify-center h-4 w-4">
                                   <span className="w-[3px] h-3 bg-primary rounded-full animate-bounce [animation-delay:0.1s]" />
                                   <span className="w-[3px] h-4 bg-primary rounded-full animate-bounce [animation-delay:0.2s]" />
                                   <span className="w-[3px] h-2 bg-primary rounded-full animate-bounce [animation-delay:0.3s]" />
                                 </div>
                               ) : (
                                 <Volume2 className="w-4 h-4" />
                               )}
                             </Button>
                             <Button onClick={() => handleShare(h)} variant="ghost" size="icon" className="w-9 h-9 rounded-full border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground"><Share2 className="w-4 h-4" /></Button>
                             <Button onClick={() => toggleFavorite(h)} variant="ghost" size="icon" className={cn("w-9 h-9 rounded-full border", favourites.has(h.hadithnumber) ? "bg-rose-500/15 border-rose-500/30 text-rose-500" : "border-border bg-background hover:bg-muted text-muted-foreground hover:text-rose-500")}><Heart className={cn("w-4 h-4", favourites.has(h.hadithnumber) && "fill-current")} /></Button>
                              <Button 
                                onClick={() => {
                                  const key = `${bookId}_${h.hadithnumber}`;
                                  const existingNote = hadithNotes[key]?.note || '';
                                  setNoteInputValue(existingNote);
                                  setEditingNoteId(editingNoteId === h.hadithnumber ? null : h.hadithnumber);
                                }} 
                                variant="ghost" 
                                size="icon" 
                                className={cn(
                                  "w-9 h-9 rounded-full border transition-all relative",
                                  hadithNotes[`${bookId}_${h.hadithnumber}`] ? "bg-primary/15 border-primary/30 text-primary" : "border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground"
                                )}
                                title="تدوين ملاحظة وتأملات فقهية"
                              >
                                <FileText className="w-4 h-4" />
                                {hadithNotes[`${bookId}_${h.hadithnumber}`] && (
                                  <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-primary" />
                                )}
                              </Button>
                           </div>
                        </div>
                        <p style={{ fontSize: `${fontSize}px` }} className={cn("font-bold leading-[1.85] text-foreground text-right", fontFamily)}>
                          {highlightMatch(hideTashkeel ? h.text.replace(/[\u064B-\u065F\u0670]/g, '') : h.text, searchQuery)}
                        </p>
                         
                         <AnimatePresence>
                           {editingNoteId === h.hadithnumber && (
                             <motion.div
                               initial={{ opacity: 0, height: 0 }}
                               animate={{ opacity: 1, height: 'auto' }}
                               exit={{ opacity: 0, height: 0 }}
                               className="mt-4 p-5 rounded-2xl bg-muted/35 border border-border space-y-3.5 text-right overflow-hidden"
                             >
                               <div className="text-xs font-black text-primary">كتابة ملاحظة وتأملات حول الحديث الشريف:</div>
                               <textarea
                                 value={noteInputValue}
                                 onChange={(e) => setNoteInputValue(e.target.value)}
                                 placeholder="اكتب تأملاتك أو ملاحظاتك العلمية حول هذا الحديث الشريف..."
                                 rows={3}
                                 dir="rtl"
                                 className="w-full p-3.5 rounded-2xl bg-background border border-border focus:border-primary outline-none text-sm text-foreground font-medium placeholder:text-muted-foreground transition-all text-right"
                               />
                               <div className="flex justify-end gap-2">
                                 <Button
                                   onClick={() => setEditingNoteId(null)}
                                   variant="ghost"
                                   className="px-4 py-2 rounded-full text-xs font-bold text-muted-foreground hover:bg-muted"
                                 >
                                   إلغاء
                                 </Button>
                                 <Button
                                   onClick={() => saveNote(h.hadithnumber, h.text)}
                                   className="px-5 py-2 rounded-full text-xs font-black bg-primary text-primary-foreground hover:bg-primary/90"
                                 >
                                   حفظ الملاحظة
                                 </Button>
                               </div>
                             </motion.div>
                           )}
                         </AnimatePresence>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {selectedSection && !loadingHadiths && sections && (
           <motion.div initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 100, opacity: 0 }} className="bento-card fixed bottom-8 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-full shadow-2xl max-w-[95vw] md:max-w-none bg-card/95 backdrop-blur-xl">
              {(() => {
                const sectionIds = Object.keys(sections);
                const currentIndex = sectionIds.indexOf(selectedSection);
                const prevId = sectionIds[currentIndex - 1];
                const nextId = sectionIds[currentIndex + 1];
                return (
                  <>
                    <button onClick={() => { if (prevId) { setSelectedSection(prevId); window.scrollTo({ top: 0, behavior: 'smooth' }); } }} disabled={!prevId} className="h-10 px-4 rounded-full bg-muted/60 hover:bg-muted disabled:opacity-25 flex items-center gap-2 font-bold text-xs md:text-sm text-foreground"><ArrowRight className="w-4 h-4" /> السابق</button>
                    <div className="w-px bg-border h-8" />
                    <button 
                      onClick={() => toggleChapterRead(selectedSection)} 
                      className={cn(
                        "h-10 w-10 rounded-full flex items-center justify-center border transition-all",
                        readChapters.has(selectedSection) 
                          ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400" 
                          : "bg-muted/50 border-border text-muted-foreground hover:text-foreground"
                      )}
                      title={readChapters.has(selectedSection) ? 'مكتمل' : 'تحديد كمقروء'}
                    >
                      <CheckCircle className="w-5 h-5" />
                    </button>
                    <div className="w-px bg-border h-8" />
                    <button onClick={() => { if (nextId) { setSelectedSection(nextId); window.scrollTo({ top: 0, behavior: 'smooth' }); } }} disabled={!nextId} className="h-10 px-5 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-black flex items-center gap-2 disabled:opacity-25 text-xs md:text-sm">التالي <ArrowLeft className="w-4 h-4" /></button>
                  </>
                );
              })()}
           </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
