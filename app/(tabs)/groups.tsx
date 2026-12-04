import { router } from 'expo-router';
import { Access } from '../../src/features/access';
import { GroupWorkspace } from '../../src/features/groups/workspace';
import { Button, Notice, Screen } from '../../src/components/ui';
import { useLanguage } from '../../src/locales/provider';
import { returnToSource, useRouteParams } from '../../src/navigation/history';
import { routeHref } from '../../src/navigation/routes';

const classic = process.env.EXPO_PUBLIC_GROUPS_V2 === '1';

export default function Groups() {
  const { t } = useLanguage();
  const { view, scope, from } = useRouteParams('groups');
  const managing = !classic && view === 'manage';
  const returningToGroup =
    !classic && !managing && from === 'manage' && !!scope;
  return (
    <Screen
      layout={managing ? 'administration' : 'detail'}
      size="workspace"
      title={t(managing ? 'Group maintenance' : 'My group')}
    >
      <Access route="groups">
        {(identity) =>
          managing && identity.role !== 'super_admin' ? (
            <Notice error text={t('Full administrator required.')} />
          ) : (
            <>
              <GroupWorkspace
                key={identity.profile.id + (managing ? ':manage' : '')}
                user={identity.profile.id}
                root={identity.role === 'super_admin'}
                scope={scope}
                managing={managing}
                classic={classic}
              />
              {returningToGroup && (
                <Button
                  title={t(
                    identity.role === 'super_admin'
                      ? 'Back to group maintenance'
                      : 'Back to home',
                  )}
                  variant="secondary"
                  onPress={() => {
                    if (identity.role === 'super_admin')
                      router.replace(
                        routeHref('groups', { view: 'manage', scope }),
                      );
                    else returnToSource('groups');
                  }}
                />
              )}
            </>
          )
        }
      </Access>
      {!returningToGroup && (
        <Button
          title={t(managing ? 'Back' : 'Back to home')}
          variant="secondary"
          onPress={() =>
            returnToSource('groups', managing ? '/management' : '/community')
          }
        />
      )}
    </Screen>
  );
}
