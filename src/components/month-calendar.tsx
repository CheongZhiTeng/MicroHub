import { Choices } from '../features/homework/controls';
import { EventAttendanceButton } from '../features/attendance/event-button';
import { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { client } from '../lib/supabase';
import { router } from 'expo-router';
import { eventsInRange, type ClassEvent } from '../features/class-scope';
import { useFocusedQuery } from '../features/focused-query';
import { useLanguage } from '../locales/provider';
import { useTheme } from '../theme/provider';
import { Icon } from './icon';
import {
  Body,
  Button,
  Card,
  Heading,
  Notice,
  SectionTitle,
  NavigationRow,
} from './ui';

type Deadline = {
  id: string;
  title: string;
  due_at: string;
  group_name: string | null;
};
const dayMs = 86_400_000;
const offset = 8 * 3_600_000;
function malaysianToday() {
  return new Date(Date.now() + offset).toISOString().slice(0, 10);
}
function CalendarEventBlock({ event }: { event: ClassEvent }) {
  const { t, dayLabel, timeLabel, dueLabel } = useLanguage();
  const { theme, dark } = useTheme();
  const { color } = theme;
  const background = event.cancelled
    ? color.errorSurface
    : dark
      ? color.selected
      : color.primaryDark;
  const ink = event.cancelled || dark ? color.text : color.onPrimary;
  const accent = event.cancelled
    ? color.error
    : dark
      ? color.primary
      : color.selected;
  const timeRange =
    dayLabel(event.starts_at) === dayLabel(event.ends_at)
      ? timeLabel(event.starts_at) + ' – ' + timeLabel(event.ends_at) + ' MYT'
      : dueLabel(event.starts_at) + ' – ' + dueLabel(event.ends_at);
  return (
    <View
      style={[
        styles.eventBlock,
        {
          backgroundColor: background,
          borderLeftColor: accent,
          borderRadius: theme.radii.control,
          padding: theme.space.md,
        },
      ]}
    >
      <Text
        style={{
          color: accent,
          fontSize: theme.type.label,
          fontFamily: theme.font,
          fontWeight: '700',
        }}
      >
        {event.group_name ?? t('Big class')}
        {event.cancelled ? ' · ' + t('Cancelled') : ''}
      </Text>
      <Text
        accessibilityRole="header"
        style={{
          color: ink,
          fontSize: theme.type.heading,
          fontFamily: theme.font,
          fontWeight: '700',
        }}
      >
        {event.title}
      </Text>
      <View style={styles.eventDetail}>
        <Icon name="clock" size={18} color={accent} />
        <Text
          style={[styles.detailText, { color: ink, fontFamily: theme.font }]}
        >
          {timeRange}
        </Text>
      </View>
      {!!event.location && (
        <View style={styles.eventDetail}>
          <Icon name="pin" size={18} color={accent} />
          <Text
            style={[styles.detailText, { color: ink, fontFamily: theme.font }]}
          >
            {event.location}
          </Text>
        </View>
      )}
      {!!event.description && (
        <Text
          style={{
            color: ink,
            fontSize: theme.type.body,
            fontFamily: theme.font,
            lineHeight: 23,
          }}
        >
          {event.description}
        </Text>
      )}
      <EventAttendanceButton event={event} />
    </View>
  );
}
export function MonthCalendar({
  scope,
  standalone = false,
  activeDay,
  activeView,
  selectDay,
  selectView,
}: {
  scope: string;
  standalone?: boolean;
  activeDay?: string;
  activeView?: string;
  selectDay?: (value: string) => void;
  selectView?: (value: string) => void;
}) {
  const { t, language, dueLabel } = useLanguage();
  const { theme } = useTheme();
  const [today, setToday] = useState(malaysianToday);
  useEffect(() => {
    const tick = setInterval(() => setToday(malaysianToday()), 60000);
    return () => clearInterval(tick);
  }, []);
  const [localDay, setLocalDay] = useState(today);
  const [focusedDay, setFocusedDay] = useState<string>();
  const selected = activeDay ?? localDay;
  const setSelected = selectDay ?? setLocalDay;
  const view = standalone ? (activeView ?? 'month') : 'month';
  const day = new Date(selected + 'T00:00:00Z');
  const monthStart = (delta: number) =>
    Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + delta, 1);
  const selectedMs = day.getTime();
  const weekStart = selectedMs - ((day.getUTCDay() + 6) % 7) * dayMs;
  const start =
    view === 'month' ? monthStart(0) : view === 'week' ? weekStart : selectedMs;
  const end =
    view === 'month'
      ? monthStart(1)
      : start + (view === 'week' ? 7 : 1) * dayMs;
  const after = new Date(start - offset).toISOString();
  const before = new Date(end - offset).toISOString();
  const deadlines = useFocusedQuery(
    useCallback(
      async (signal: AbortSignal) => {
        const query = client().rpc('daily_due', {
          p_scope: scope,
          p_after: after,
          p_before: before,
        });
        const { data, error } = await (process.env
          .EXPO_PUBLIC_CALENDAR_REQUESTS_V2 === '1'
          ? query
          : query.abortSignal(signal));
        if (error?.code === 'PGRST202') return null;
        if (error) throw error;
        return (data ?? []) as Deadline[];
      },
      [scope, after, before],
    ),
  );
  const dueOn = (ms: number) =>
    (deadlines.data ?? []).filter((item) => {
      const when = Date.parse(item.due_at);
      return when >= ms - offset && when < ms + dayMs - offset;
    });
  const result = useFocusedQuery(
    useCallback(
      (signal: AbortSignal) =>
        eventsInRange(
          scope,
          after,
          before,
          process.env.EXPO_PUBLIC_CALENDAR_REQUESTS_V2 === '1'
            ? undefined
            : signal,
        ),
      [scope, after, before],
    ),
  );
  const locale = language === 'zh' ? 'zh-CN' : 'en-GB';
  const stamp = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const onDay = (ms: number) =>
    (result.data ?? []).filter(
      (e) =>
        Date.parse(e.starts_at) < ms + dayMs - offset &&
        Date.parse(e.ends_at) > ms - offset,
    );
  const first = start - ((new Date(start).getUTCDay() + 6) % 7) * dayMs;
  const weeks = Math.ceil((end - first) / (7 * dayMs));
  const entries = onDay(day.getTime());
  const assignments = dueOn(day.getTime());
  return (
    <Card>
      <SectionTitle icon="calendar">{t('Club calendar')}</SectionTitle>
      {standalone && (
        <Choices
          items={[
            ['month', t('Month')],
            ['week', t('Week')],
            ['agenda', t('Agenda')],
          ]}
          value={view}
          onChange={(value) => selectView?.(value)}
        />
      )}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Button
          title="‹"
          accessibilityLabel={t(
            view === 'month'
              ? 'Previous month'
              : view === 'week'
                ? 'Previous week'
                : 'Previous day',
          )}
          variant="ghost"
          onPress={() =>
            setSelected(
              stamp(
                view === 'month'
                  ? monthStart(-1)
                  : selectedMs - (view === 'week' ? 7 : 1) * dayMs,
              ),
            )
          }
        />
        <Body>
          {day.toLocaleDateString(locale, {
            year: 'numeric',
            month: 'long',
            timeZone: 'UTC',
          })}
        </Body>
        <Button
          title="›"
          accessibilityLabel={t(
            view === 'month'
              ? 'Next month'
              : view === 'week'
                ? 'Next week'
                : 'Next day',
          )}
          variant="ghost"
          onPress={() =>
            setSelected(
              stamp(
                view === 'month'
                  ? end
                  : selectedMs + (view === 'week' ? 7 : 1) * dayMs,
              ),
            )
          }
        />
      </View>
      {view !== 'agenda' && (
        <>
          <View style={{ flexDirection: 'row' }}>
            {Array.from({ length: 7 }, (_, i) => (
              <Text
                key={i}
                style={{
                  flex: 1,
                  textAlign: 'center',
                  color: theme.color.muted,
                }}
              >
                {new Date(first + i * dayMs).toLocaleDateString(locale, {
                  weekday: 'short',
                  timeZone: 'UTC',
                })}
              </Text>
            ))}
          </View>
          {Array.from({ length: weeks }, (_, week) => (
            <View key={week} style={{ flexDirection: 'row' }}>
              {Array.from({ length: 7 }, (_, i) => {
                const ms = first + (7 * week + i) * dayMs,
                  key = stamp(ms),
                  active = key === selected,
                  marked = onDay(ms).some((e) => !e.cancelled),
                  due = dueOn(ms).length > 0;
                if (ms < start || ms >= end)
                  return <View key={key} style={{ flex: 1 }} />;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={[
                      key,
                      marked && t('Has events'),
                      due && t('Homework due'),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    onPress={() => setSelected(key)}
                    onFocus={() => setFocusedDay(key)}
                    onBlur={() => setFocusedDay(undefined)}
                    style={{
                      flex: 1,
                      minHeight: 44,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 10,
                      backgroundColor: active
                        ? theme.color.selected
                        : 'transparent',
                      borderWidth: focusedDay === key ? 2 : 1,
                      borderColor:
                        focusedDay === key || key === today
                          ? theme.color.primary
                          : 'transparent',
                    }}
                  >
                    <Text
                      style={{
                        color: theme.color.text,
                        fontWeight: active ? '700' : '400',
                      }}
                    >
                      {new Date(ms).getUTCDate()}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 3, height: 4 }}>
                      {marked && (
                        <View
                          style={[
                            styles.dot,
                            { backgroundColor: theme.color.primary },
                          ]}
                        />
                      )}
                      {due && (
                        <View
                          style={[
                            styles.dot,
                            { backgroundColor: theme.color.violet },
                          ]}
                        />
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </>
      )}
      <Heading>
        {day.toLocaleDateString(locale, {
          weekday: 'long',
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        })}
      </Heading>
      {result.error ? (
        <>
          <Notice error text={result.error} />
          <Button title={t('Retry')} onPress={result.refresh} />
        </>
      ) : !result.data ? (
        <Body>{t('Loading events…')}</Body>
      ) : (
        entries.map((event) => (
          <View key={event.id}>
            <CalendarEventBlock event={event} />
            {standalone && (
              <NavigationRow
                icon="calendar"
                title={t('Open event')}
                href={{
                  pathname: '/events',
                  params: { id: event.id, scope, day: selected },
                }}
              />
            )}
          </View>
        ))
      )}
      {deadlines.error ? (
        <>
          <Notice error text={deadlines.error} />
          <Button title={t('Retry')} onPress={() => void deadlines.refresh()} />
        </>
      ) : deadlines.data === null ? (
        <Body>{t('Homework dates need a database update.')}</Body>
      ) : deadlines.data === undefined ? (
        <Body>{t('Loading homework…')}</Body>
      ) : (
        assignments.map((item) => (
          <NavigationRow
            key={item.id}
            icon="homework"
            title={item.title}
            subtitle={[
              t('Homework due'),
              item.group_name ?? t('Big class'),
              dueLabel(item.due_at),
            ].join(' · ')}
            onPress={() =>
              router.push({
                pathname: '/assignment',
                params: { id: item.id, mode: 'mine' },
              })
            }
          />
        ))
      )}
      {result.data &&
        deadlines.data &&
        !entries.length &&
        !assignments.length && (
          <Body>{t('Nothing scheduled on this day.')}</Body>
        )}
      <Button
        title={t('Your club calendar')}
        variant="ghost"
        onPress={() => router.push('/events')}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  eventBlock: { borderLeftWidth: 4, gap: 7 },
  eventDetail: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  detailText: { flex: 1, minWidth: 0, fontSize: 15, lineHeight: 21 },
  dot: { height: 4, width: 4, borderRadius: 2 },
});
