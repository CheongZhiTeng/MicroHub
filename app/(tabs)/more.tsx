import { AccountLinks } from '../../src/components/account-links';
import { CompatibilityIndex } from '../../src/components/workspace-index';
import { useLanguage } from '../../src/locales/provider';
import { Card, Screen } from '../../src/components/ui';
import { Access } from '../../src/features/access';

export default function More() {
  const { t } = useLanguage();
  return (
    <Screen title={t('All Tools')}>
      <Access route="more">
        {(identity) =>
          process.env.EXPO_PUBLIC_WORKSPACE_INDEX_V2 === '1' ? (
            <Card>
              <AccountLinks identity={identity} />
            </Card>
          ) : (
            <CompatibilityIndex identity={identity} />
          )
        }
      </Access>
    </Screen>
  );
}
