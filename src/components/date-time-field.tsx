import { Platform, View } from 'react-native';
import { useId } from 'react';
import { useLanguage } from '../locales/provider';
import { useTheme } from '../theme/provider';
import { Field } from './ui';

export function DateTimeField({
  label,
  value,
  onChangeText,
  error,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string;
}) {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const id = useId();
  const pickerValue = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value)
    ? value.replace(' ', 'T')
    : '';
  return (
    <View style={{ gap: theme.space.sm }}>
      <Field
        label={label}
        value={value}
        onChangeText={onChangeText}
        hint="YYYY-MM-DD HH:mm"
        autoCapitalize="none"
        error={error}
      />
      {Platform.OS === 'web' && (
        <label
          htmlFor={id}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            color: theme.color.text,
            fontSize: theme.type.label,
          }}
        >
          {t('Choose date and time') + ' · ' + label}
          <input
            id={id}
            type="datetime-local"
            value={pickerValue}
            onChange={(event) =>
              onChangeText(event.currentTarget.value.replace('T', ' '))
            }
            style={{
              minHeight: theme.target.minimum,
              maxWidth: '100%',
              backgroundColor: theme.color.surface,
              borderColor: theme.color.borderControl,
              borderRadius: theme.componentRadii.control,
              color: theme.color.text,
              fontFamily: theme.font,
            }}
          />
        </label>
      )}
    </View>
  );
}
