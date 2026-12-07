'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useFirebaseApp } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { ToastAction } from '@/components/ui/toast';
import {
  isPushSubscriptionActive,
  subscribeForegroundMessages,
} from '@/lib/push-notifications';

export function ForegroundPushListener() {
  const firebaseApp = useFirebaseApp();
  const { toast } = useToast();
  const router = useRouter();

  useEffect(() => {
    if (!firebaseApp || !isPushSubscriptionActive()) return;

    let unsubscribe = () => {};
    let cancelled = false;

    subscribeForegroundMessages(firebaseApp, (payload) => {
      if (cancelled) return;
      toast({
        title: payload.title,
        description: payload.body,
        action: (
          <ToastAction
            altText="مشاهدة الحلقة"
            onClick={() => router.push(payload.href || '/lectures')}
          >
            مشاهدة
          </ToastAction>
        ),
      });
    }).then((unsub) => {
      if (cancelled) {
        unsub();
      } else {
        unsubscribe = unsub;
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [firebaseApp, toast, router]);

  return null;
}
