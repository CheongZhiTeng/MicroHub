import { useLanguage } from '../src/locales/provider';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import {
  Screen,
  Card,
  Heading,
  Body,
  Button,
  Field,
  PasswordField,
  Badge,
  Notice,
  Loading,
  Toolbar,
  RowList,
  ListItem,
  NavigationRow,
} from '../src/components/ui';
import { ThemePicker } from '../src/components/theme-picker';
import { ConfirmDialog } from '../src/components/confirm-dialog';
export default function DesignSystem() {
  const { t } = useLanguage();
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(false);
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <Screen title={t('Component studio')} subtitle={t('Development preview')}>
      <ThemePicker />
      <Card>
        <Heading>{t('Actions & feedback')}</Heading>
        <Toolbar label={t('Actions & feedback')}>
          <Button title={t('Primary action')} onPress={() => setOpen(true)} />
          <Button
            title={t('Secondary action')}
            variant="secondary"
            onPress={() => setOpen(true)}
          />
          <Button
            title={t('Quiet action')}
            variant="ghost"
            onPress={() => setOpen(true)}
          />
          <Button title={t('Unavailable')} disabled onPress={() => {}} />
          <Button title={t('Saving')} busy onPress={() => {}} />
        </Toolbar>
        <Badge label={t('In review')} />
        <Notice tone="pending" text={t('In review')} />
        <Notice tone="success" text={t('Changes saved')} />
        <Notice tone="warning" text={t('Unsaved changes')} />
        <Notice text={t('Please check your input')} error />
        <Loading />
      </Card>
      <Card>
        <Field
          label={t('Name')}
          value={value}
          onChangeText={setValue}
          hint={t('Your name, class and school identity')}
          error={!value.trim() ? t('Please check your input') : undefined}
        />
        <PasswordField
          label={t('Password')}
          value={value}
          onChangeText={setValue}
          creating
        />
      </Card>
      <RowList>
        <ListItem>
          <NavigationRow
            icon="book"
            title={t('Learning resources')}
            subtitle={t(
              'Provide a descriptive title so students can find the resource when they search.',
            )}
            selected={selected}
            onPress={() => setSelected(!selected)}
          />
        </ListItem>
        <ListItem>
          <Body>
            {t(
              'Your school email establishes your identity. Membership is approved separately.',
            )}
          </Body>
        </ListItem>
      </RowList>
      <ConfirmDialog
        visible={open}
        title={t('Example confirmation')}
        message={t('This preview changes no account data.')}
        onCancel={() => setOpen(false)}
        onConfirm={() => setOpen(false)}
      />
    </Screen>
  );
}
