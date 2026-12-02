import { Body, Button, Card, Field, Notice } from '../../components/ui';
import { useLanguage } from '../../locales/provider';
import { useHomeworkAction } from '../homework/api';
import type { ReactNode } from 'react';

export function ActionMessage({
  action,
}: {
  action: ReturnType<typeof useHomeworkAction>;
}) {
  const { t } = useLanguage();
  return action.error ? (
    <Notice error text={t(action.error)} />
  ) : action.message ? (
    <Notice tone="success" text={t(action.message)} />
  ) : null;
}
export function EmptyTool({ children }: { children: ReactNode }) {
  return (
    <Card>
      <Body>{children}</Body>
    </Card>
  );
}
export function Deadline({
  value,
  change,
  disabled,
}: {
  value: string;
  change: (next: string) => void;
  disabled: boolean;
}) {
  const { t } = useLanguage();
  return (
    <Field
      label={t('Deadline (Malaysia time)')}
      value={value}
      onChangeText={change}
      editable={!disabled}
      maxLength={16}
      placeholder="YYYY-MM-DD HH:mm"
    />
  );
}
export function ToolRefresh({ refresh }: { refresh: () => void }) {
  const { t } = useLanguage();
  return <Button title={t('Refresh')} variant="ghost" onPress={refresh} />;
}
