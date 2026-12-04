import { Button, Card } from '../../../components/ui';
import { useLanguage } from '../../../locales/provider';
import { FetchState } from '../../homework/controls';

import { clubLabel, usePanel } from './data';
export function Overview({ open }: { open: (key: string) => void }) {
  const { t } = useLanguage(),
    q = usePanel<Record<string, number>>('overview');
  if (!q.data) return <FetchState error={q.error} retry={q.refresh} />;
  return (
    <Card>
      {Object.entries(q.data).map(([k, n]) => (
        <Button
          key={k}
          title={t(clubLabel(k)) + ' · ' + n}
          variant="secondary"
          onPress={() => open(k)}
        />
      ))}
    </Card>
  );
}
