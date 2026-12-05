import { useTheme } from '../theme/provider';
import { useLanguage } from '../locales/provider';
import { useEffect, useId, useRef } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  View,
} from 'react-native';
import { Reveal } from './motion';
import { Button, Card, Heading, Body } from './ui';
export function ConfirmDialog({
  visible,
  title,
  message,
  onCancel,
  onConfirm,
  busy = false,
  children,
  confirmTitle,
  cancelTitle,
  danger = true,
  disabled = false,
}: {
  visible: boolean;
  title: string;
  message?: string;
  children?: React.ReactNode;
  confirmTitle?: string;
  cancelTitle?: string;
  danger?: boolean;
  disabled?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  busy?: boolean;
}) {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const titleId = useId();
  const trigger = useRef<HTMLElement | null>(null);
  const root = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (!visible) {
      const remember = (event: Event) => {
        if (event.target instanceof HTMLElement) trigger.current = event.target;
      };
      document.addEventListener('focusin', remember);
      document.addEventListener('pointerdown', remember);
      return () => {
        document.removeEventListener('focusin', remember);
        document.removeEventListener('pointerdown', remember);
      };
    }
    const container = () => root.current as unknown as HTMLElement | null;
    const controls = () =>
      Array.from(
        container()?.querySelectorAll<HTMLElement>(
          'button, input, textarea, select, a[href], [role][tabindex="0"]',
        ) ?? [],
      ).filter(
        (item) =>
          !item.matches(':disabled,[aria-disabled="true"]') &&
          item.tabIndex >= 0 &&
          item.getClientRects().length > 0,
      );
    let restore: HTMLElement | null = null;
    const timer = requestAnimationFrame(() => {
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        active !== document.body &&
        !container()?.contains(active)
      )
        restore = active;
      const cancel = container()?.querySelector<HTMLElement>(
        '[data-testid="dialog-cancel"] button, [data-testid="dialog-cancel"] [role="button"]',
      );
      if (!cancel?.matches(':disabled,[aria-disabled="true"]')) cancel?.focus();
      else controls()[0]?.focus();
    });
    const handle = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = controls();
      if (!items.length) return;
      const index = items.indexOf(document.activeElement as HTMLElement);
      const next =
        index < 0
          ? event.shiftKey
            ? items.length - 1
            : 0
          : (index + (event.shiftKey ? -1 : 1) + items.length) % items.length;
      event.preventDefault();
      event.stopPropagation();
      items[next]?.focus();
    };
    document.addEventListener('keydown', handle, true);
    return () => {
      cancelAnimationFrame(timer);
      document.removeEventListener('keydown', handle, true);
      const previous =
        restore ??
        trigger.current?.closest<HTMLElement>(
          'button,[role="button"],a[href],input',
        );
      requestAnimationFrame(() => {
        if (previous?.isConnected) previous.focus();
      });
    };
  }, [visible]);
  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={() => {
        if (!busy) onCancel();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          backgroundColor: theme.color.overlay,
          justifyContent: 'center',
          alignItems: 'center',
          padding: 16,
        }}
      >
        <View
          ref={root}
          accessibilityViewIsModal
          role="alertdialog"
          aria-labelledby={titleId}
          aria-modal
          style={{ width: '100%', maxWidth: 420, maxHeight: '100%' }}
        >
          <ScrollView keyboardShouldPersistTaps="handled">
            <Reveal key={visible ? 'open' : 'closed'}>
              <Card
                style={{
                  backgroundColor: theme.color.surfaceRaised,
                  borderRadius: theme.componentRadii.dialog,
                }}
              >
                <View nativeID={titleId}>
                  <Heading>{title}</Heading>
                </View>
                {message && <Body>{message}</Body>}
                {children}
                <View testID="dialog-cancel">
                  <Button
                    title={cancelTitle ?? t('Cancel')}
                    variant="ghost"
                    busy={busy}
                    onPress={onCancel}
                  />
                </View>
                <Button
                  title={confirmTitle ?? t('Confirm')}
                  disabled={disabled}
                  variant={danger ? 'danger' : 'primary'}
                  busy={busy}
                  onPress={onConfirm}
                />
              </Card>
            </Reveal>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
