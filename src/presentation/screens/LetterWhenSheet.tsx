import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  earliestLetterDay,
  latestLetterDay,
  letterOpeningDay,
  type LetterDelay,
} from '@/domain/entities/FutureLetter';
import type { Locale, Translate, TranslationKey } from '@/i18n';

import { AppText } from '../components/AppText';
import { Button, TapTarget } from '../components/Button';
import { Icon, ICON_SIZE } from '../components/Icon';
import { WayTile } from '../components/WayTile';
import { ModalSheet, SheetClose } from '../components/ModalSheet';
import { useLargeText } from '../hooks/useLargeText';
import type { LetterChoice } from '../hooks/useLetterFlow';
import { useTheme } from '../theme/ThemeProvider';
import { letterDay } from './letterWords';

const DELAYS: readonly { readonly delay: LetterDelay; readonly key: TranslationKey }[] = [
  { delay: 'month', key: 'letter.inMonth' },
  { delay: 'halfYear', key: 'letter.inHalfYear' },
  { delay: 'year', key: 'letter.inYear' },
];

const COLUMNS = 7;
/** Six rows of seven always hold a month, whichever weekday it starts on. */
const ROWS = 6;

type Picked = { readonly kind: 'delay'; readonly delay: LetterDelay } | { readonly kind: 'day'; readonly day: Date };

/**
 * When the letter opens (canvas board LetterWhen, 2026-12-15): a month, half
 * a year or a year from today, a year picked to start with, or a day of
 * one's own. "Record" then asks how, by voice or as text (board LetterHow:
 * the owner's word the same day, in place of a quiet "or as text" link
 * under the button), with a way back to the day.
 *
 * The drawing stops at the "Pick a day" row; the calendar behind it is the
 * period sheet's, turned to look forward, and is not drawn.
 */
export function LetterWhenSheet(props: {
  readonly open: boolean;
  readonly today: Date;
  readonly locale: Locale;
  readonly t: Translate;
  readonly onClose: () => void;
  readonly onStart: (choice: LetterChoice, by: 'voice' | 'text') => void;
}): React.JSX.Element {
  const { t, today, locale } = props;
  const [picked, setPicked] = useState<Picked>({ kind: 'delay', delay: 'year' });
  const [calendar, setCalendar] = useState(false);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (props.open) {
      setPicked({ kind: 'delay', delay: 'year' });
      setCalendar(false);
      setAsking(false);
    }
  }, [props.open]);

  const choice = choiceOf(picked, today);

  return (
    <ModalSheet open={props.open} closeLabel={t('common.close')} onClose={props.onClose}>
      {asking ? (
        <>
          {/* Back keeps the day picked; only the close starts over. */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginLeft: -11,
              marginTop: -10,
              marginBottom: 6,
            }}
          >
            <TapTarget
              accessibilityLabel={t('common.back')}
              onPress={() => {
                setAsking(false);
              }}
            >
              <Icon name="arrow-left" size={ICON_SIZE.action} color="ink" />
            </TapTarget>
            <SheetClose label={t('common.close')} onPress={props.onClose} />
          </View>
          <View style={{ gap: 6, marginBottom: 8 }}>
            <AppText variant="caption" color="inkSoft">
              {t('letter.title')}
            </AppText>
            <AppText variant="display">{t('letter.howTitle')}</AppText>
          </View>
          <HowToWrite
            t={t}
            opensOn={letterDay(choice.opensOn, locale)}
            onPick={(by) => {
              props.onStart(choice, by);
            }}
          />
        </>
      ) : (
        <>
          <WhenHead t={t} onClose={props.onClose} />
          <WhenToOpen
            t={t}
            today={today}
            locale={locale}
            picked={picked}
            calendar={calendar}
            action={t('letter.record')}
            onPick={setPicked}
            onCalendar={setCalendar}
            onAction={() => {
              setAsking(true);
            }}
          />
        </>
      )}
    </ModalSheet>
  );
}

/**
 * The same first question alone, for the next letter's page: how to write it
 * is asked there, so the sheet only gives the day back.
 */
export function LetterDaySheet(props: {
  readonly open: boolean;
  readonly chosen: LetterChoice;
  readonly today: Date;
  readonly locale: Locale;
  readonly t: Translate;
  readonly onClose: () => void;
  readonly onPick: (choice: LetterChoice) => void;
}): React.JSX.Element {
  const { t, today, chosen } = props;
  const [picked, setPicked] = useState<Picked>(() => pickedOf(chosen));
  const [calendar, setCalendar] = useState(false);

  useEffect(() => {
    if (props.open) {
      setPicked(pickedOf(chosen));
      setCalendar(false);
    }
    // The day the page shows, as the sheet opens; picking in it does not reach the page until "Done".
  }, [props.open]);

  return (
    <ModalSheet open={props.open} closeLabel={t('common.close')} onClose={props.onClose}>
      <WhenHead t={t} onClose={props.onClose} />
      <WhenToOpen
        t={t}
        today={today}
        locale={props.locale}
        picked={picked}
        calendar={calendar}
        action={t('letter.done')}
        onPick={setPicked}
        onCalendar={setCalendar}
        onAction={() => {
          props.onPick(choiceOf(picked, today));
        }}
      />
    </ModalSheet>
  );
}

function choiceOf(picked: Picked, today: Date): LetterChoice {
  return picked.kind === 'delay'
    ? { opensOn: letterOpeningDay(today, picked.delay), delay: picked.delay }
    : { opensOn: picked.day, delay: null };
}

function pickedOf(choice: LetterChoice): Picked {
  return choice.delay === null ? { kind: 'day', day: choice.opensOn } : { kind: 'delay', delay: choice.delay };
}

function WhenHead(props: { readonly t: Translate; readonly onClose: () => void }): React.JSX.Element {
  const { t } = props;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
      <View style={{ flexShrink: 1, gap: 6, paddingTop: 4 }}>
        <AppText variant="caption" color="inkSoft">
          {t('letter.title')}
        </AppText>
        <AppText variant="display">{t('letter.whenTitle')}</AppText>
      </View>
      <SheetClose label={t('common.close')} onPress={props.onClose} />
    </View>
  );
}

function WhenToOpen(props: {
  readonly t: Translate;
  readonly today: Date;
  readonly locale: Locale;
  readonly picked: Picked;
  readonly calendar: boolean;
  readonly onPick: (picked: Picked) => void;
  readonly onCalendar: (open: boolean) => void;
  /** What the button under the days says. */
  readonly action: string;
  readonly onAction: () => void;
}): React.JSX.Element {
  const { t, today, locale, picked, calendar } = props;
  const setPicked = props.onPick;
  const setCalendar = props.onCalendar;

  return (
    <>
      {calendar ? (
        <DayPicker
          t={t}
          today={today}
          chosen={picked.kind === 'day' ? picked.day : null}
          locale={locale}
          onPick={(day) => {
            setPicked({ kind: 'day', day });
            setCalendar(false);
          }}
        />
      ) : (
        <View accessibilityRole="radiogroup">
          {DELAYS.map((option) => {
            const on = picked.kind === 'delay' && picked.delay === option.delay;
            const day = letterOpeningDay(today, option.delay);

            return (
              <OptionRow
                key={option.delay}
                title={t(option.key)}
                detail={option.delay === 'year' ? letterDay(day, locale) : shortDay(day, locale)}
                on={on}
                onPress={() => {
                  setPicked({ kind: 'delay', delay: option.delay });
                }}
              />
            );
          })}
          <OptionRow
            title={t('letter.pickDay')}
            detail={picked.kind === 'day' ? letterDay(picked.day, locale) : '›'}
            on={picked.kind === 'day'}
            last
            onPress={() => {
              setCalendar(true);
            }}
          />
        </View>
      )}

      <AppText variant="secondary" color="inkSoft" style={{ marginTop: 16, marginBottom: 22 }}>
        {t('letter.whenNote')}
      </AppText>
      <Button label={props.action} onPress={props.onAction} />
    </>
  );
}

/** The second step: two tiles, side by side, stacked when the text is large. */
function HowToWrite(props: {
  readonly t: Translate;
  readonly opensOn: string;
  readonly onPick: (by: 'voice' | 'text') => void;
}): React.JSX.Element {
  const { t } = props;
  const large = useLargeText();

  return (
    <>
      <AppText variant="secondary" color="inkSoft" style={{ marginBottom: 22 }}>
        {t('letter.opensOn', { date: props.opensOn })}
      </AppText>
      <View style={{ flexDirection: large ? 'column' : 'row', gap: 12 }}>
        <WayTile
          icon="mic"
          solid
          label={t('letter.byVoice')}
          onPress={() => {
            props.onPick('voice');
          }}
        />
        <WayTile
          icon="edit-3"
          solid={false}
          label={t('letter.byText')}
          onPress={() => {
            props.onPick('text');
          }}
        />
      </View>
    </>
  );
}

function OptionRow(props: {
  readonly title: string;
  readonly detail: string;
  readonly on: boolean;
  readonly last?: boolean;
  readonly onPress: () => void;
}): React.JSX.Element {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: props.on }}
      accessibilityLabel={props.detail === '›' ? props.title : `${props.title}, ${props.detail}`}
      onPress={props.onPress}
      style={{
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: theme.palette.line,
        borderBottomWidth: props.last === true ? 1 : 0,
        borderBottomColor: theme.palette.line,
      }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          borderWidth: 1.5,
          borderColor: props.on ? theme.palette.ink : theme.palette.line,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {props.on ? <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: theme.palette.ink }} /> : null}
      </View>
      <AppText variant="body" style={{ flex: 1, fontSize: 16 }}>
        {props.title}
      </AppText>
      <AppText variant="secondary" color="inkFaint">
        {props.detail}
      </AppText>
    </Pressable>
  );
}

/** A month at a time, from tomorrow on: a letter never opens on the day it is written. */
function DayPicker(props: {
  readonly t: Translate;
  readonly today: Date;
  readonly chosen: Date | null;
  readonly locale: Locale;
  readonly onPick: (day: Date) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const earliest = earliestLetterDay(props.today);
  const latest = latestLetterDay(props.today);
  const [month, setMonth] = useState(() => {
    const from = props.chosen ?? earliest;

    return new Date(from.getFullYear(), from.getMonth(), 1);
  });
  const lead = (month.getDay() + 6) % COLUMNS;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const monday = new Date(month.getFullYear(), month.getMonth(), 1 - lead);
  const first = new Date(earliest.getFullYear(), earliest.getMonth(), 1);
  const last = new Date(latest.getFullYear(), latest.getMonth(), 1);

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <Step
          label={props.t('letter.previousMonth')}
          glyph="‹"
          enabled={month > first}
          onPress={() => {
            setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1));
          }}
        />
        <AppText variant="body">{month.toLocaleDateString(props.locale, { month: 'long', year: 'numeric' })}</AppText>
        <Step
          label={props.t('letter.nextMonth')}
          glyph="›"
          enabled={month < last}
          onPress={() => {
            setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1));
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', marginBottom: 6 }}>
        {Array.from({ length: COLUMNS }, (_unused, at) => (
          <AppText key={at} variant="caption" color="inkFaint" style={{ flex: 1, textAlign: 'center' }}>
            {new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + at).toLocaleDateString(props.locale, {
              weekday: 'narrow',
            })}
          </AppText>
        ))}
      </View>
      {Array.from({ length: ROWS }, (_week, row) => (
        <View key={row} style={{ flexDirection: 'row' }}>
          {Array.from({ length: COLUMNS }, (_unused, column) => {
            const at = row * COLUMNS + column;
            const dayOfMonth = at - lead + 1;

            if (dayOfMonth < 1 || dayOfMonth > days) {
              return <View key={at} style={{ flex: 1, aspectRatio: 1, padding: 1.5 }} />;
            }

            const day = new Date(month.getFullYear(), month.getMonth(), dayOfMonth);
            const outside = day < earliest || day > latest;
            const chosen = props.chosen !== null && props.chosen.getTime() === day.getTime();

            return (
              <View key={at} style={{ flex: 1, aspectRatio: 1, padding: 1.5 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={day.toLocaleDateString(props.locale, { day: 'numeric', month: 'long', year: 'numeric' })}
                  accessibilityState={{ disabled: outside, selected: chosen }}
                  disabled={outside}
                  onPress={() => {
                    props.onPick(day);
                  }}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: chosen ? 999 : 8,
                    backgroundColor: chosen ? theme.palette.solid : 'transparent',
                    opacity: outside ? 0.55 : 1,
                  }}
                >
                  <AppText
                    variant="body"
                    style={{
                      color: chosen ? theme.palette.onSolid : outside ? theme.palette.inkFaint : theme.palette.ink,
                    }}
                  >
                    {String(dayOfMonth)}
                  </AppText>
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Step(props: {
  readonly label: string;
  readonly glyph: string;
  readonly enabled: boolean;
  readonly onPress: () => void;
}): React.JSX.Element {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: !props.enabled }}
      disabled={!props.enabled}
      onPress={props.onPress}
      hitSlop={8}
      style={{
        width: 32,
        height: 32,
        borderRadius: 32,
        borderWidth: 1,
        borderColor: theme.palette.line,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <AppText variant="secondary" color={props.enabled ? 'ink' : 'inkFaint'}>
        {props.glyph}
      </AppText>
    </Pressable>
  );
}

/** "January 15": a day within the year needs no year after it. */
function shortDay(day: Date, locale: Locale): string {
  return day.toLocaleDateString(locale, { day: 'numeric', month: 'long' });
}
