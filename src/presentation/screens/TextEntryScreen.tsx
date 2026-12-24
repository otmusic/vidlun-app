import { useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';

import type { Locale, Translate } from '@/i18n';

import { AppText } from '../components/AppText';
import { BackButton } from '../components/BackButton';
import { Button } from '../components/Button';
import { fullDayOf } from '../components/dayWord';
import { Icon, ICON_SIZE } from '../components/Icon';
import { Volume } from '../components/Volume';
import { useTheme } from '../theme/ThemeProvider';
import { Screen } from './Screen';

/** As drawn on the canvas board YesterdayTextMicC (2026-12-15). */
const MIC_SIZE = 56;

/** The fallback for a room where you cannot speak. Same path, same card. */
export function TextEntryScreen(props: {
  readonly t: Translate;
  readonly locale: Locale;
  /** The day the text is for when it is not today: a missed yesterday. */
  readonly about: Date | null;
  /** What the field opens with: a spoken reply's words, when saving them failed. */
  readonly initial?: string;
  readonly onSubmit: (text: string) => void;
  /**
   * Tells the same entry by voice instead; null while the microphone is
   * refused, and for today's text, which the person chose over the voice.
   */
  readonly onRecord: (() => void) | null;
  readonly onBack: () => void;
  /**
   * For a letter to one's future self, or a reply to one opened (2026-12-17):
   * the line over the title in place of the day, the title (its question),
   * and the button's word.
   */
  readonly heading?: { readonly kicker: string; readonly title: string; readonly send: string };
}): React.JSX.Element {
  const theme = useTheme();
  const [text, setText] = useState(props.initial ?? '');
  const empty = text.trim().length === 0;
  const onRecord = props.onRecord;

  return (
    <Screen>
      {/*
       * §7.3 puts the primary action in the thumb zone, which on a focused text
       * screen is exactly where the keyboard appears. Without this the send
       * button sits underneath it and the entry cannot be finished at all.
       */}
      <KeyboardAvoidingView
        style={{ flex: 1, gap: theme.spacing.sm }}
        behavior={Platform.select({ ios: 'padding', default: undefined })}
      >
        {/* The way out is the arrow, top left, not a "cancel" under the button (owner's word, 2026-10-01). */}
        <BackButton t={props.t} onPress={props.onBack} />
        {props.about === null && props.heading === undefined ? null : (
          <AppText variant="caption" color="inkSoft">
            {props.heading?.kicker ?? (props.about === null ? '' : fullDayOf(props.about, props.locale))}
          </AppText>
        )}
        <AppText variant="display">
          {props.heading?.title ?? props.t(props.about === null ? 'text.title' : 'text.titleYesterday')}
        </AppText>
        {/*
         * The field grows with the text only as far as the room left above
         * the button, then scrolls inside itself. Left to grow, a long entry
         * pushed the button down under the keyboard and it could not be sent
         * (owner's report, 2026-12-10).
         */}
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={props.t('text.placeholder')}
          placeholderTextColor={theme.palette.inkFaint}
          multiline
          autoFocus
          style={{
            ...theme.type.body,
            color: theme.palette.ink,
            backgroundColor: theme.palette.paper,
            borderRadius: theme.radii.card,
            borderWidth: 1,
            borderColor: theme.palette.line,
            padding: theme.spacing.md,
            marginTop: theme.spacing.md,
            minHeight: 120,
            flexShrink: 1,
            textAlignVertical: 'top',
          }}
        />
        {/*
         * A multiline field takes Return as a new line, so there is no way to
         * put the keyboard away from the keyboard itself. The empty space above
         * the buttons becomes that way out.
         */}
        <Pressable
          style={{ flex: 1 }}
          onPress={Keyboard.dismiss}
          accessible={false}
          importantForAccessibility="no"
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {/*
           * Only while nothing is typed: a tap that went to the recording
           * would leave the typed words behind, and once there are words the
           * person has chosen the text.
           */}
          {empty && onRecord !== null ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={props.t('text.recordInstead')}
              onPress={onRecord}
              style={({ pressed }) => ({
                width: MIC_SIZE,
                height: MIC_SIZE,
                borderRadius: MIC_SIZE / 2,
                backgroundColor: theme.palette.solid,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.9 : 1,
                ...(theme.isDark
                  ? {}
                  : {
                      shadowColor: theme.palette.solid,
                      shadowOpacity: 0.16,
                      shadowRadius: 8,
                      shadowOffset: { width: 0, height: 4 },
                    }),
              })}
            >
              <Volume radius="round" strength={theme.isDark ? 0.45 : 0.36} gloss={0.3} />
              <Icon name="mic" size={ICON_SIZE.glyph} color="onSolid" />
            </Pressable>
          ) : null}
          <Button
            label={props.heading?.send ?? props.t('text.send')}
            onPress={() => {
              props.onSubmit(text);
            }}
            disabled={empty}
            style={{ flex: 1 }}
          />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
