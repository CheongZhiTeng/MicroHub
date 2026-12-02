import { useState, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { Body, Button, Card, SectionTitle } from '../components/ui';
import { useLanguage } from '../locales/provider';
import { cachedResources, deleteCachedResource } from './resource-cache';
import { downloadResourceInBrowser } from './resources';

function subscribe(callback: () => void) {
  if (Platform.OS !== 'web') return () => {};
  window.addEventListener('offline', callback);
  window.addEventListener('online', callback);
  return () => {
    window.removeEventListener('offline', callback);
    window.removeEventListener('online', callback);
  };
}
function isOffline() {
  return (
    Platform.OS === 'web' &&
    typeof navigator !== 'undefined' &&
    navigator.onLine === false
  );
}
export function useResourcesOffline() {
  return useSyncExternalStore(subscribe, isOffline, () => false);
}
export function OfflineReading({ account }: { account?: string }) {
  const { t } = useLanguage();
  const [change, setChange] = useState(0);
  const items = cachedResources(account);
  return (
    <>
      <Card>
        <SectionTitle icon="book">{t('Offline reading')}</SectionTitle>
        <Body>
          {t(
            'Saved big-class materials are available in this tab until you sign out or close it.',
          )}
        </Body>
        {!items.length && <Body>{t('No materials saved in this tab.')}</Body>}
      </Card>
      {items.map((item) => (
        <Card key={item.id}>
          <SectionTitle icon="book">{item.title}</SectionTitle>
          {!!item.description && <Body>{item.description}</Body>}
          {item.file && (
            <Button
              title={t('Download file') + ' · ' + item.file.filename}
              onPress={() => downloadResourceInBrowser(item.file!)}
            />
          )}
          <Button
            title={t('Remove offline copy')}
            variant="ghost"
            onPress={() => {
              if (account) deleteCachedResource(account, item.id);
              setChange(change + 1);
            }}
          />
        </Card>
      ))}
    </>
  );
}
