import { useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { MOOD_NAME_MAX } from '@/domain/entities/MoodColours';
import type { Translate } from '@/i18n';

import { useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';

/**
 * Less than a label grows: a field cannot shrink its words to its width, and
 * the app's longest name, "very low" in Ukrainian, has to stand whole beside
 * the pencil at the largest text size.
 */
const GROWS_TO = 1.2;

/**
 * A mood's name where it stands in its row, ready to be written over (owner's
 * pick of two drawings, 2026-12-28, canvas "Own mood colours", name variant
 * 1). Emptied, it shows what the app calls the mood, which is what an empty
 * name comes to.
 */
export function MoodNameField(props: {
  readonly value: string;
  /** What the app calls it. */
  readonly usual: string;
  readonly t: Translate;
  readonly onChange: (typed: string) => void;
  /** The keyboard has gone: what is written is the name. */
  readonly onDone: () => void;
}): React.JSX.Element {
  const theme = useTheme();
  const { t, value } = props;
  const field = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      accessible={false}
      onPress={() => {
        field.current?.focus();
      }}
      style={{
        flex: 1,
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 14,
        // The width stays, so the words do not move as the line darkens.
        borderWidth: 1.5,
        borderColor: focused ? theme.palette.ink : theme.palette.line,
        backgroundColor: theme.palette.canvas,
        paddingLeft: 12,
      }}
    >
      <TextInput
        ref={field}
        value={value}
        onChangeText={props.onChange}
        onFocus={() => {
          setFocused(true);
        }}
        onBlur={() => {
          setFocused(false);
          props.onDone();
        }}
        placeholder={props.usual}
        placeholderTextColor={theme.palette.inkFaint}
        accessibilityLabel={t('moodColours.name')}
        maxLength={MOOD_NAME_MAX}
        maxFontSizeMultiplier={GROWS_TO}
        returnKeyType="done"
        // Anyone's own word for a mood is right as it is typed.
        autoCorrect={false}
        spellCheck={false}
        clearButtonMode="never"
        selectionColor={theme.palette.accent}
        style={{
          // No line height: iOS sets a one-line field's words at the bottom of it, under the cursor's middle.
          fontFamily: theme.type.label.fontFamily,
          fontSize: 16,
          color: theme.palette.ink,
          flex: 1,
          paddingVertical: 10,
        }}
      />
      {focused && value.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('search.clear')}
          hitSlop={4}
          onPress={() => {
            props.onChange('');
          }}
          style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="x" size={16} color="inkSoft" />
        </Pressable>
      ) : (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ width: 40, alignItems: 'center' }}
        >
          {focused ? null : <Icon name="edit-3" size={16} color="inkFaint" />}
        </View>
      )}
    </Pressable>
  );
}
