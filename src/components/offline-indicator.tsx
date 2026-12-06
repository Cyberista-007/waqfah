'use client';

import { useState, useEffect } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsOffline(!navigator.onLine);

      const handleOnline = () => setIsOffline(false);
      const handleOffline = () => setIsOffline(true);

      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);

      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }
  }, []);

  if (!isOffline) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-destructive text-destructive-foreground px-6 py-2 rounded-full shadow-2xl flex items-center gap-3 font-semibold text-sm backdrop-blur-md animate-in fade-in slide-in-from-top-4 duration-200">
      <WifiOff className="w-4 h-4 animate-pulse" />
      <span>أنت الآن تتصفح بدون إنترنت (وضع عدم الاتصال).</span>
    </div>
  );
}
