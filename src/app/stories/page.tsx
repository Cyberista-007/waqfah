'use client';

import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence, useScroll } from 'framer-motion';
import { 
  BookOpen, Sparkles, Quote, ShieldCheck, Search, X, 
  ArrowLeft, LayoutGrid, Heart, Bookmark, Star, ChevronLeft,
  MapPin, Clock, Info, Copy, Share2, Play, Volume2, Eye,
  Palette, Sun, Moon, Coffee, MessageSquareHeart, CheckCircle, VolumeX
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { useReadingMode } from '@/components/reading-provider';
import { ReadingModeToggle } from '@/components/reading-mode-toggle';
import { Button } from '@/components/ui/button';
import { STORIES, STORY_CATEGORIES, Story } from './data';

export default function StoriesPage() {
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStory, setSelectedStory] = useState<Story | null>(null);
  const { isReadingMode, fontSize } = useReadingMode();
  const [readStoryIds, setReadStoryIds] = useState<string[]>([]);
  const [reflections, setReflections] = useState<{ [key: string]: string }>({});

  // Load user data from localStorage on mount
  useEffect(() => {
    try {
      const storedRead = localStorage.getItem('waqfah_read_stories');
      if (storedRead) {
        setReadStoryIds(JSON.parse(storedRead));
      }
      const storedReflections = localStorage.getItem('waqfah_story_reflections');
      if (storedReflections) {
        setReflections(JSON.parse(storedReflections));
      }
    } catch (e) {
      console.error("Failed to load user story progress:", e);
    }
  }, []);

  // Save reflections utility
  const saveReflection = (storyId: string, text: string) => {
    const updated = { ...reflections, [storyId]: text };
    setReflections(updated);
    try {
      localStorage.setItem('waqfah_story_reflections', JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to save reflection:", e);
    }
  };

  // Mark story as read/unread
  const toggleMarkAsRead = (storyId: string) => {
    const isAlreadyRead = readStoryIds.includes(storyId);
    const updated = isAlreadyRead 
      ? readStoryIds.filter(id => id !== storyId)
      : [...readStoryIds, storyId];
    
    setReadStoryIds(updated);
    try {
      localStorage.setItem('waqfah_read_stories', JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to save read progress:", e);
    }
  };

  const filteredStories = useMemo(() => {
    return STORIES.filter(story => {
      const matchesCategory = activeCategory === 'all' || story.category === activeCategory;
      const matchesSearch = story.title.includes(searchQuery) || 
                           story.content.includes(searchQuery) ||
                           story.lesson.includes(searchQuery);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, searchQuery]);

  return (
    <div className="min-h-screen bg-background text-foreground pb-20 overflow-hidden text-right" dir="rtl">
      {/* 🎬 Hero Section - Hidden in Reading Mode for Focus */}
      <AnimatePresence>
        {!isReadingMode && (
          <motion.section 
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            className="container max-w-6xl mx-auto px-4 pt-6 md:pt-10"
          >
            <div className="bento-spotlight rounded-[28px] p-7 md:p-10 text-center space-y-5 relative overflow-hidden">
              <div className="flex flex-wrap items-center gap-3 justify-center relative z-10">
                <div className="bento-lime-pill inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-black">
                  <Star className="w-3.5 h-3.5 fill-current" /> قصص جديدة بانتظارك
                </div>
                {readStoryIds.length > 0 && (
                  <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/15 text-white text-xs font-black">
                    <CheckCircle className="w-3.5 h-3.5 text-spotlight-accent" /> أتممت قراءة {readStoryIds.length} من {STORIES.length} قصص
                  </div>
                )}
              </div>
              <h1 className="text-4xl md:text-6xl font-black font-headline tracking-tight text-white relative z-10">
                قصصٌ <span className="text-spotlight-accent">وعِبَر</span>
              </h1>
              <p className="text-base md:text-lg text-white/80 font-medium w-full max-w-xl mx-auto leading-relaxed relative z-10">
                أبحر في حكايات السلف ونور النبوة لتجد الحكمة التي تنير روحك وتثبت قلبك.
              </p>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* 🎛️ Controls Section */}
      <div className={cn(
        "container relative z-20 transition-all duration-500 max-w-6xl mx-auto px-4",
        isReadingMode ? "pt-10" : "pt-6"
      )}>
        {/* Persistent Controls Header */}
        <motion.div 
          layout
          className={cn(
            "bento-card p-4 md:p-5 rounded-[24px] flex flex-col md:flex-row gap-4 items-center transition-all duration-500",
            isReadingMode ? "sticky top-8 z-[60] mb-12 border-primary/30 shadow-xl" : "mt-0"
          )}
        >
          {/* Search - Shrink in Reading Mode */}
          <div className={cn("relative flex-1 w-full transition-all", isReadingMode && "max-w-md")}>
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث في العنوان، العبرة، أو محتوى السيرة..."
              className="w-full h-12 pr-12 pl-4 rounded-full bg-muted/40 border border-border text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-bold text-sm"
            />
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto justify-end">
             <button 
               onClick={() => {
                 const random = STORIES[Math.floor(Math.random() * STORIES.length)];
                 setSelectedStory(random);
               }}
               className="bento-lime-pill h-12 px-5 rounded-full font-black text-xs sm:text-sm transition-all flex items-center gap-2 group"
             >
                <Sparkles className="w-4 h-4 group-hover:rotate-45 transition-transform" />
                <span>قصة عشوائية</span>
             </button>
             <div className="h-8 w-px bg-border hidden md:block" />
             <ReadingModeToggle />
          </div>
        </motion.div>

        {/* Daily Motivation Mosaic */}
        {!isReadingMode && searchQuery === '' && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 mt-6"
          >
             <div className="bento-pastel-mint p-6 md:p-8 rounded-[24px] border border-emerald-500/20 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-10 opacity-[0.06] group-hover:opacity-[0.1] transition-all pointer-events-none">
                   <Quote className="w-48 h-48 text-primary" />
                </div>
                <div className="relative z-10 flex flex-col md:flex-row items-center gap-6">
                   <div className="p-4 rounded-2xl bg-primary/15 border border-primary/20">
                      <MessageSquareHeart className="w-7 h-7 text-primary" />
                   </div>
                   <div className="flex-1 space-y-1.5 text-center md:text-right">
                      <h4 className="text-primary font-black text-xs uppercase tracking-[0.2em]">حكمة اليوم الإيمانية</h4>
                      <p className="text-lg md:text-2xl font-black font-headline text-foreground leading-relaxed">
                         "إن لم ترَ ثمار صبـرك اليـوم، فسيُنبتهـا الله فـي أجمـل فصـول عُـمـرك."
                      </p>
                   </div>
                </div>
             </div>
          </motion.div>
        )}

        {/* Categories */}
        {!isReadingMode && (
          <div className="flex flex-wrap justify-center gap-2.5 mt-6 mb-10">
            <button
              onClick={() => setActiveCategory('all')}
              className={cn(
                "px-5 py-2.5 rounded-full font-black text-xs transition-all duration-300 border",
                activeCategory === 'all' 
                  ? "bento-lime-pill border-transparent shadow-sm" 
                  : "bg-card text-muted-foreground border-border hover:bg-muted/60 hover:text-foreground"
              )}
            >
              الكل
            </button>
            {STORY_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={cn(
                  "px-5 py-2.5 rounded-full font-black text-xs transition-all duration-300 border flex items-center gap-2",
                  activeCategory === cat.id 
                    ? "bg-primary text-primary-foreground border-primary shadow-sm" 
                    : "bg-card text-muted-foreground border-border hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <cat.icon className="w-4 h-4" />
                {cat.label}
              </button>
            ))}
          </div>
        )}

        {/* 📚 Stories Grid */}
        <div className={cn(
          "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6",
          isReadingMode && "w-full mx-auto grid-cols-1 max-w-3xl"
        )}>
          <AnimatePresence mode="popLayout">
            {filteredStories.map((story, i) => {
              const isRead = readStoryIds.includes(story.id);
              const hasReflection = !!reflections[story.id];
              return (
                <StoryCard 
                  key={story.id} 
                  story={story} 
                  index={i} 
                  isRead={isRead}
                  hasReflection={hasReflection}
                  isReadingMode={isReadingMode}
                  fontSize={fontSize}
                  onClick={() => setSelectedStory(story)} 
                />
              );
            })}
          </AnimatePresence>
        </div>

        {filteredStories.length === 0 && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            className="bento-card rounded-[28px] text-center py-20 space-y-4 mt-6"
          >
            <div className="w-16 h-16 bg-muted border border-border rounded-full flex items-center justify-center mx-auto mb-3">
              <Search className="w-7 h-7 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-black text-foreground">لم نجد قصصاً تطابق خياراتك</h3>
            <p className="text-muted-foreground text-sm">حاول البحث بكلمات أخرى أو اختر تصنيفاً مختلفاً.</p>
            <Button onClick={() => {setSearchQuery(''); setActiveCategory('all')}} variant="outline" className="rounded-full px-6">إعادة تعيين</Button>
          </motion.div>
        )}
      </div>

      {/* 📖 Floating Reader Overlay */}
      <AnimatePresence>
        {selectedStory && (
          <StoryDetailModal 
            story={selectedStory} 
            isRead={readStoryIds.includes(selectedStory.id)}
            reflectionText={reflections[selectedStory.id] || ''}
            onToggleRead={() => toggleMarkAsRead(selectedStory.id)}
            onSaveReflection={(text) => saveReflection(selectedStory.id, text)}
            onClose={() => setSelectedStory(null)} 
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function StoryCard({ story, index, isRead, hasReflection, isReadingMode, fontSize, onClick }: { 
  story: Story, 
  index: number, 
  isRead: boolean,
  hasReflection: boolean,
  isReadingMode: boolean, 
  fontSize: number,
  onClick: () => void 
}) {
  const { toast } = useToast();

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(`${story.title}\n\n${story.content}\n\nالمصدر: ${story.reference}`);
    toast({ title: 'تم نسخ القصة مع المصدر بنجاح!' });
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ delay: index * 0.03, type: 'spring', stiffness: 100 }}
      whileHover={!isReadingMode ? { 
        y: -6,
        transition: { type: 'spring', stiffness: 300 }
      } : {}}
      className={cn(
        "bento-card group relative rounded-[24px] overflow-hidden cursor-pointer transition-all duration-300",
        isReadingMode ? "p-8" : "min-h-[380px] flex flex-col"
      )}
      onClick={onClick}
    >
      <div className={cn(
        "relative z-20 h-full flex flex-col p-6 md:p-7",
        isReadingMode && "p-0"
      )}>
        <div className="flex justify-between items-start gap-2 mb-5">
          <div className="flex flex-wrap gap-2">
            <div className={cn(
              "px-3 py-1 rounded-full border font-black text-[10px] tracking-wide",
              story.source === 'quran'
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                : "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20"
            )}>
              {story.source === 'quran' ? 'القرآن الكريم' : 'من السنة النبوية'}
            </div>
            {isRead && (
              <div className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-[10px] font-black flex items-center gap-1">
                <CheckCircle className="w-3 h-3" /> مقروءة
              </div>
            )}
            {hasReflection && (
              <div className="px-3 py-1 rounded-full bg-primary/10 border border-primary/25 text-primary text-[10px] font-black flex items-center gap-1" title="لديك خاطرة مكتوبة">
                <Bookmark className="w-3 h-3 fill-current" /> تأمل
              </div>
            )}
          </div>
          <div className="flex gap-1.5 shrink-0">
             <button 
               onClick={handleCopy}
               className="p-2 rounded-full bg-muted/60 hover:bg-primary/15 hover:text-primary transition-all border border-border text-muted-foreground"
               aria-label="نسخ القصة"
             >
                <Copy className="w-3.5 h-3.5" />
             </button>
          </div>
        </div>

        <h3 className={cn(
          "font-black tracking-tight leading-snug mb-3 transition-colors text-foreground",
          isReadingMode ? "text-3xl underline decoration-primary/30 underline-offset-8" : "text-xl group-hover:text-primary"
        )}>
          {story.title}
        </h3>

        <p className={cn(
          "text-muted-foreground leading-relaxed font-medium mb-5",
          isReadingMode ? "text-lg md:text-xl" : "text-sm line-clamp-3"
        )}>
          {story.summary}
        </p>

        {!isReadingMode && (
          <div className="flex flex-wrap gap-2 mb-5">
             {["حكمة وعبرة", story.category].map(tag => (
               <span key={tag} className="px-3 py-1 rounded-full bg-muted/50 border border-border text-muted-foreground text-[10px] font-bold">
                 # {tag}
               </span>
             ))}
          </div>
        )}

        <div className="mt-auto pt-4 border-t border-border/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-muted-foreground group-hover:text-foreground transition-colors min-w-0">
             <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
                <Info className="w-4 h-4" />
             </div>
             <span className="text-[11px] font-bold leading-none truncate">{story.reference}</span>
          </div>
          <div className="bento-lime-pill h-10 px-4 rounded-full flex items-center text-xs font-black shrink-0 shadow-sm">
            اقرأ السيرة
            <ChevronLeft className="w-3.5 h-3.5 mr-1 transition-transform group-hover:-translate-x-1" />
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function StoryDetailModal({ story, isRead, reflectionText, onToggleRead, onSaveReflection, onClose }: { 
  story: Story, 
  isRead: boolean,
  reflectionText: string,
  onToggleRead: () => void,
  onSaveReflection: (text: string) => void,
  onClose: () => void 
}) {
  const { isReadingMode, fontSize } = useReadingMode();
  const [readingTheme, setReadingTheme] = useState<'default' | 'antique' | 'deep'>('default');
  const { scrollYProgress } = useScroll();
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);
  
  // Audio Narrator states
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [speechUtterance, setSpeechUtterance] = useState<SpeechSynthesisUtterance | null>(null);

  // Initialize and clean up speech
  useEffect(() => {
    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleAudioToggle = () => {
    if (!window.speechSynthesis) {
      alert("سرد الصوت غير مدعوم في متصفحك الحالي.");
      return;
    }

    if (isPlayingAudio) {
      window.speechSynthesis.cancel();
      setIsPlayingAudio(false);
    } else {
      window.speechSynthesis.cancel(); // Stop any other speech
      const utterance = new SpeechSynthesisUtterance(story.content);
      utterance.lang = 'ar-SA';
      utterance.rate = 0.95;

      utterance.onstart = () => setIsPlayingAudio(true);
      utterance.onend = () => setIsPlayingAudio(false);
      utterance.onerror = () => setIsPlayingAudio(false);

      setSpeechUtterance(utterance);
      window.speechSynthesis.speak(utterance);
    }
  };

  const shareStory = () => {
    const shareText = `من قصص وعِبر وقفة: "${story.title}"\n\nالعبرة: "${story.lesson}"\n\nاقرأ المزيد على منصة وقفة المعرفية 🌿`;
    if (navigator.share) {
      navigator.share({
        title: story.title,
        text: shareText,
        url: window.location.href,
      }).catch(err => console.log(err));
    } else {
      navigator.clipboard.writeText(shareText);
      alert("تم نسخ نص القصة الجاهز للمشاركة بنجاح!");
    }
  };

  const isModalDark = readingTheme === 'deep';
  const isModalAntique = readingTheme === 'antique';

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={cn(
        "fixed inset-0 z-[100] flex items-center justify-center overflow-hidden transition-colors duration-500",
        isReadingMode ? (
          isModalDark ? "bg-[#0B261C]" :
          isModalAntique ? "bg-[#F6EFE2]" : "bg-background"
        ) : "bg-black/65 backdrop-blur-md p-4 md:p-8"
      )}
    >
      <motion.div 
        initial={{ scale: 0.98, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.98, opacity: 0, y: 20 }}
        className={cn(
          "w-full overflow-hidden flex flex-col shadow-2xl relative transition-all duration-500 border",
          isReadingMode ? "h-full w-full rounded-none border-none" : "w-full max-w-4xl max-h-[90vh] rounded-[28px]",
          isModalAntique
            ? "bg-[#FAF4E8] text-[#2C2217] border-amber-900/15"
            : isModalDark
              ? "bg-[#0B261C] text-white border-emerald-500/20"
              : "bg-card text-foreground border-border"
        )}
      >
        {/* Progress Bar */}
        <motion.div 
          className="absolute top-0 right-0 h-1 bg-primary z-50 origin-right"
          style={{ scaleX: scrollYProgress, width: '100%' }}
        />

        {/* Header Area */}
        <div className={cn(
          "relative z-10 px-6 py-7 md:px-12 border-b transition-all duration-300",
          isModalAntique ? "bg-[#F3E9D6]/70 border-amber-900/10" : isModalDark ? "bg-[#081D15]/70 border-white/10" : "bg-muted/30 border-border",
          isReadingMode ? "pt-20" : "pt-8"
        )}>
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-4">
              <button 
                onClick={onClose}
                className={cn(
                  "p-3 rounded-full border transition-all group",
                  isModalDark ? "bg-white/10 border-white/15 hover:bg-rose-500/20 hover:border-rose-400" : "bg-background border-border hover:bg-rose-500/10 hover:border-rose-500/40"
                )}
              >
                <X className={cn("w-5 h-5 group-hover:text-rose-500", isModalDark ? "text-white/80" : "text-muted-foreground")} />
              </button>
              <div className="flex flex-col">
                <span className={cn(
                  "text-[10px] font-black uppercase tracking-[0.2em] mb-0.5", 
                  story.source === 'quran' ? "text-emerald-500" : "text-sky-500"
                )}>
                  {story.source === 'quran' ? 'القرآن الكريم' : 'صحيح السنة النبوية'}
                </span>
                <div className={cn("flex items-center gap-2 text-xs font-bold", isModalDark ? "text-white/65" : "text-muted-foreground")}>
                   <span>{story.reference}</span>
                   <span className="w-1 h-1 bg-current rounded-full opacity-50" />
                   <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> ٥ دقائق قراءة</span>
                </div>
              </div>
            </div>

            <div className={cn(
              "flex items-center gap-2 p-1.5 rounded-full border w-full md:w-auto overflow-x-auto",
              isModalDark ? "bg-white/10 border-white/15" : "bg-background border-border"
            )}>
                <button 
                  onClick={() => setReadingTheme('default')}
                  className={cn("p-2 rounded-full transition-all", readingTheme === 'default' ? "bg-primary text-primary-foreground shadow-sm" : "hover:bg-muted text-muted-foreground")}
                  title="ثيم الموقع الافتراضي"
                >
                   <Sun className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => setReadingTheme('antique')}
                  className={cn("p-2 rounded-full transition-all", readingTheme === 'antique' ? "bg-amber-500 text-black shadow-sm" : "hover:bg-muted text-muted-foreground")}
                  title="وضع الورق الدافئ"
                >
                   <Coffee className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => setReadingTheme('deep')}
                  className={cn("p-2 rounded-full transition-all", readingTheme === 'deep' ? "bg-spotlight-accent text-spotlight-accent-fg shadow-sm" : "hover:bg-muted text-muted-foreground")}
                  title="الوضع الليلي الزمردي"
                >
                   <Moon className="w-4 h-4" />
                </button>
                <div className="w-px h-5 bg-border mx-1" />
                <ReadingModeToggle />
            </div>
          </div>

          <h2 className="text-2xl md:text-4xl font-black font-headline tracking-tight">
            {story.title}
          </h2>
        </div>

        {/* Content Area */}
        <div className={cn(
          "flex-1 overflow-y-auto custom-scrollbar relative z-10 transition-all duration-300",
          isReadingMode ? "px-6 md:px-24 py-14" : "px-6 md:px-12 py-8"
        )}>
          <div className="space-y-10">
             <div className="flex items-center gap-4 justify-center opacity-30">
                <div className="h-px w-16 bg-current" />
                <Star className="w-3.5 h-3.5 fill-current" />
                <div className="h-px w-16 bg-current" />
             </div>

             {/* Interactive Audio Player widget */}
             <div className={cn(
               "p-4 rounded-[20px] border flex items-center justify-between gap-4",
               isModalDark ? "bg-white/10 border-white/15" : isModalAntique ? "bg-amber-900/5 border-amber-900/15" : "bg-muted/40 border-border"
             )}>
               <div className="flex items-center gap-3">
                 <button 
                   onClick={handleAudioToggle}
                   className={cn(
                     "w-12 h-12 rounded-full flex items-center justify-center transition-all",
                     isPlayingAudio ? "bg-rose-500 text-white" : "bento-lime-pill hover:scale-105"
                   )}
                 >
                   {isPlayingAudio ? <VolumeX className="w-5 h-5" /> : <Play className="w-5 h-5 fill-current" />}
                 </button>
                 <div>
                   <h6 className="text-xs font-black">الاستماع السمعي الذكي</h6>
                   <p className={cn("text-[11px] font-bold", isModalDark ? "text-white/65" : "text-muted-foreground")}>انقر لتشغيل سرد القصة بالذكاء الاصطناعي</p>
                 </div>
               </div>

               {/* Waveform Equalizer */}
               {isPlayingAudio && (
                 <div className="flex items-end gap-1 h-6">
                   {[...Array(5)].map((_, i) => (
                     <motion.div
                       key={i}
                       className="w-1 bg-primary rounded-full"
                       animate={{ height: [6, 24, 6] }}
                       transition={{
                         duration: 0.8,
                         repeat: Infinity,
                         delay: i * 0.15,
                         ease: "easeInOut"
                       }}
                     />
                   ))}
                 </div>
               )}
             </div>

             {/* Content blocks with position marker highlight */}
             <div className="space-y-5">
               {story.content.split('\n\n').map((paragraph, index) => (
                 <p 
                   key={index}
                   onClick={() => setHighlightedIndex(index === highlightedIndex ? null : index)}
                   className={cn(
                     "leading-[2.2] tracking-wide transition-all duration-300 selection:bg-primary/25 font-medium cursor-pointer p-4 rounded-2xl border border-transparent",
                     highlightedIndex === index 
                       ? (isModalDark ? "bg-white/10 border-[color:color-mix(in_srgb,var(--spotlight-accent)_40%,transparent)] text-white" : "bg-primary/10 border-primary/25 text-foreground shadow-sm scale-[1.01]")
                       : (isModalDark ? "text-white/90 hover:bg-white/5" : isModalAntique ? "text-[#2C2217] hover:bg-amber-900/5" : "text-foreground/90 hover:bg-muted/40")
                   )} 
                   style={{ fontSize: `${fontSize + 3}px` }}
                 >
                   {paragraph}
                 </p>
               ))}
             </div>

             {/* Lesson Summary Callout */}
             <div className="bento-spotlight p-7 md:p-9 rounded-[28px] relative overflow-hidden">
                <div className="absolute top-0 left-0 p-8 opacity-10 pointer-events-none">
                   <Quote className="w-24 h-24 rotate-180 text-white" />
                </div>
                <div className="relative z-10 flex flex-col md:flex-row items-center gap-6">
                   <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center border border-white/15 shrink-0">
                      <Sparkles className="w-8 h-8 text-spotlight-accent" />
                   </div>
                   <div className="space-y-1.5 text-center md:text-right">
                      <h4 className="text-spotlight-accent text-xs font-black uppercase tracking-[0.2em]">جوهر العبرة والحكمة</h4>
                      <p className="text-lg md:text-2xl text-white font-black leading-relaxed">
                         "{story.lesson}"
                      </p>
                   </div>
                </div>
             </div>

             {/* Reflection Journal Section */}
             <div className={cn(
               "p-6 rounded-[24px] border space-y-4",
               isModalDark ? "bg-white/5 border-white/10" : isModalAntique ? "bg-amber-900/5 border-amber-900/15" : "bg-muted/30 border-border"
             )}>
                <div className="flex items-center gap-2">
                  <MessageSquareHeart className="w-5 h-5 text-primary" />
                  <h5 className="text-lg font-black">دفتر خواطري وتأملاتي (يحفظ تلقائياً)</h5>
                </div>
                <p className={cn("text-xs font-bold leading-relaxed", isModalDark ? "text-white/65" : "text-muted-foreground")}>
                  اكتب أفكارك حول القصة، وكيف ستنوي تطبيقها في حياتك اليومية لتكون علماً وعملاً:
                </p>
                <textarea
                  value={reflectionText}
                  onChange={(e) => onSaveReflection(e.target.value)}
                  placeholder="دوّن خواطرك الإيمانية هنا لتظل مرجعاً لك في المستقبل..."
                  rows={4}
                  className={cn(
                    "w-full p-4 rounded-2xl border text-sm outline-none focus:border-primary transition-all font-medium leading-relaxed",
                    isModalDark ? "bg-[#081D15] border-white/15 text-white placeholder:text-white/40" : "bg-background border-border text-foreground placeholder:text-muted-foreground"
                  )}
                />
                <p className={cn("text-[11px] font-bold text-left", isModalDark ? "text-white/60" : "text-muted-foreground")}>💾 يتم حفظ هذه الخاطرة في متصفحك بشكل آمن.</p>
             </div>

             {/* Reflection actions */}
             <div className="pt-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                   <button 
                     onClick={onToggleRead}
                     className={cn(
                       "h-14 rounded-full font-black text-sm flex items-center justify-center gap-2 border transition-all active:scale-95",
                       isRead 
                         ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/20"
                         : (isModalDark ? "bg-white/10 border-white/15 text-white hover:bg-white/15" : "bg-card border-border text-foreground hover:bg-muted/60")
                     )}
                   >
                     <CheckCircle className={cn("w-5 h-5", isRead && "fill-current")} />
                     {isRead ? "أتممت القراءة (اضغط لإلغاء التحديد)" : "تحديد كـ مقروءة ومكتملة"}
                   </button>
                   <button 
                     onClick={shareStory}
                     className="bento-lime-pill h-14 rounded-full font-black text-sm gap-2 transition-all shadow-sm active:scale-95 flex items-center justify-center"
                   >
                      <Share2 className="w-5 h-5" />
                      مشاركة العبرة والقصة
                   </button>
                </div>
             </div>
          </div>
          
          <div className="h-20" />
        </div>
      </motion.div>
    </motion.div>
  );
}
