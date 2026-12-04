import { View } from 'react-native';
import { Body, Button, Card, Heading } from '../../components/ui';
import { useLanguage } from '../../locales/provider';
import { actions, type Group, type Person } from './api';

export function GroupPeopleActions({
  group,
  candidates,
  matches,
  person,
  label,
  choose,
  propose,
}: {
  group: Group;
  candidates: Person[];
  matches: (person: Person) => boolean;
  person: Person | undefined;
  label: (person: Person) => string;
  choose: (person: Person) => void;
  propose: (action: string, recipient?: Person, replace?: Person) => void;
}) {
  const { t } = useLanguage();
  return (
    <Card>
      <Heading>{t('Unassigned members')}</Heading>
      <Body>
        {t('Search by either name or student ID above, then choose a person.')}
      </Body>
      {candidates
        .filter(
          (p) =>
            matches(p) &&
            p.id !== group.teacher_id &&
            p.group_id !== group.id &&
            !p.group_id &&
            !p.teacher,
        )
        .slice(0, 30)
        .map((p) => (
          <Button
            key={p.id}
            variant="secondary"
            title={label(p)}
            onPress={() => choose(p)}
          />
        ))}
      {person && (
        <View style={{ gap: 10 }}>
          <Heading>{label(person)}</Heading>
          {person.eligible &&
            !person.group_id &&
            (!person.teacher || !person.teach_access) && (
              <Button
                title={t('Appoint Teach')}
                onPress={() =>
                  propose(
                    person.teach_access ? 'teacher' : 'appoint_teach',
                    person,
                  )
                }
              />
            )}
          {person.eligible &&
            !person.teacher &&
            !person.teach_access &&
            !person.group_id && (
              <Button
                title={t('Assign student')}
                onPress={() => propose('assign', person)}
              />
            )}
          {person.group_id === group.id && (
            <>
              {person.eligible && !person.leader && (
                <>
                  {group.roster.filter((p) => p.leader).length < 2 && (
                    <Button
                      title={t('Appoint leader')}
                      onPress={() => propose('promote', person)}
                    />
                  )}
                  {group.roster
                    .filter((p) => p.leader)
                    .map((p) => (
                      <Button
                        key={p.id}
                        title={t('Replace leader') + ' · ' + label(p)}
                        variant="secondary"
                        onPress={() => propose('promote', person, p)}
                      />
                    ))}
                </>
              )}
              {person.leader && (
                <Button
                  title={t('Remove leader role')}
                  onPress={() => propose('demote', person)}
                />
              )}
              <Button
                title={t('Remove from group')}
                variant="secondary"
                onPress={() => propose('remove', person)}
              />
            </>
          )}
        </View>
      )}
    </Card>
  );
}

export function GroupHistory({ group }: { group: Group }) {
  const { t, dueLabel } = useLanguage();
  if (!group.changes.length) return null;
  return (
    <Card>
      <Heading>{t('Recent group changes')}</Heading>
      {group.changes.map((c) => (
        <Body key={c.id}>
          {t(actions[c.action] ?? c.action)} · {c.actor}
          {c.subject ? ' → ' + c.subject : ''} · {dueLabel(c.happened_at)}
        </Body>
      ))}
    </Card>
  );
}
