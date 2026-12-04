'use client';

import { ProgramClientPage } from '@/components/program-client-page';
import { useProgramData } from './program-context';

export default function ProgramPageClient() {
  const { program, lectures, series } = useProgramData();

  return (
    <ProgramClientPage
      program={program}
      lectures={lectures}
      series={series}
    />
  );
}
