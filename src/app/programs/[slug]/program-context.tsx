'use client';

import React, { createContext, useContext } from 'react';
import type { Lecture, Program, Series } from '@/lib/types';

export interface ProgramDataContextValue {
  program: Program;
  lectures: Lecture[];
  series: Series[];
  contentCounts: {
    lectures: number;
    shorts: number;
    series: number;
  };
}

const ProgramDataContext = createContext<ProgramDataContextValue | null>(null);

export function ProgramDataProvider({
  value,
  children,
}: {
  value: ProgramDataContextValue;
  children: React.ReactNode;
}) {
  return <ProgramDataContext.Provider value={value}>{children}</ProgramDataContext.Provider>;
}

export function useProgramData(): ProgramDataContextValue {
  const ctx = useContext(ProgramDataContext);
  if (!ctx) {
    throw new Error('useProgramData must be used inside ProgramDataProvider');
  }
  return ctx;
}
