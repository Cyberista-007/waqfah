import type { Metadata } from 'next';
import { DailySanctuaryClient } from './DailySanctuaryClient';

export const metadata: Metadata = {
  title: 'زاد القلب اليومي | وقفة',
  description:
    'الوجبة الإيمانية اليومية: الورد القرآني والحديثي، الوصفة الإيمانية، عداد التسبيح، متابعة الأوراد، ودفتر التدبر اليومي.',
};

export default function DailySanctuaryPage() {
  return <DailySanctuaryClient />;
}
