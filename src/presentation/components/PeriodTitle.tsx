import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { Locale, Translate } from '@/i18n';

import { AppText } from './AppText';
import type { EntryDays } from './entryDays';
import { PeriodSheet } from './PeriodSheet';
import { periodLabel, type Period } from './periodLabel';
import { useTheme } from '../theme/ThemeProvider';

/**
 * A counted screen's title with the period it counts beside it, a pill that
 * opens the period sheet: "Your emotions", and "Your topics" built after it
 * (owner's word, 2026-12-14).
 */
export function PeriodTitle(props: {
  readonly title: string;
  readonly period: Period;
  readonly locale: Locale;
  readonly today: Date;
  /** The first entry ever written. Nothing before it is worth offering. */
  readonly earliest: Date;
  /** The days with entries, which the calendar dots. */
  readonly entryDays: EntryDays;
  readonly t: Translate;
  readonly onPeriodChange: (period: Period) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const [picking, setPicking] = useState(false);
  const { t } = props;

  return (
    <>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 14,
          marginBottom: 6,
        }}
      >
        {/* Shrinks before the pill moves: the title may wrap, the margin may not. */}
        <AppText variant="display" style={{ flexShrink: 1 }}>
          {props.title}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('dict.rangeTitle')}
          onPress={() => {
            setPicking(true);
          }}
          style={{
            borderWidth: 1,
            borderColor: theme.palette.line,
            backgroundColor: theme.palette.paper,
            borderRadius: 999,
            height: 40,
            paddingHorizontal: 14,
            justifyContent: 'center',
          }}
        >
          <AppText variant="secondary">
            {periodLabel(props.period, props.locale, { earliest: props.earliest, today: props.today })}
          </AppText>
        </Pressable>
      </View>

      <PeriodSheet
        open={picking}
        period={props.period}
        today={props.today}
        earliest={props.earliest}
        entryDays={props.entryDays}
        locale={props.locale}
        t={t}
        onApply={(period) => {
          setPicking(false);
          props.onPeriodChange(period);
        }}
        onClose={() => {
          setPicking(false);
        }}
      />
    </>
  );
}
