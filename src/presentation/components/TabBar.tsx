import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Circle, Path, Svg } from 'react-native-svg';

import type { Translate, TranslationKey } from '@/i18n';

import { useColumnSides } from '../hooks/useColumn';
import { useTheme } from '../theme/ThemeProvider';
import { NewDot } from './NewDot';
import { Volume } from './Volume';

/**
 * No search tab since 2026-10-13: the journal filters by emotion instead
 * (owner's word). The statistics got a tab of their own on 2026-12-16
 * (owner's word), after the journal.
 */
export type Tab = 'home' | 'journal' | 'stats' | 'me';

export const TABS: readonly Tab[] = ['home', 'journal', 'stats', 'me'];

/**
 * The room a screen leaves under its content for the bar floating over it,
 * so the last card scrolls clear of it.
 */
export const TAB_BAR_ROOM = 118;

const HEIGHT = 66;

/** 26 from the edge in the drawing, on a 34pt home indicator; the same 8pt below it here. */
function bottomFor(inset: number): number {
  return Math.max(12, inset - 8);
}

/** How far up from the screen's edge the bar reaches, for a button that stands right above it. */
export function useTabBarTop(): number {
  return bottomFor(useSafeAreaInsets().bottom) + HEIGHT;
}

const LABELS: Record<Tab, TranslationKey> = {
  home: 'tab.home',
  journal: 'tab.journal',
  stats: 'tab.stats',
  me: 'tab.me',
};

/**
 * A bar that floats over the content rather than sitting under it, so the
 * journal keeps running behind it and nothing has a hard bottom edge. Screens
 * beneath leave room for it in their own bottom padding.
 *
 * The selected tab is a filled disc, not a coloured glyph: the accent means
 * Vidlun is speaking, and which page you are on is not Vidlun speaking.
 *
 * A tab with something new on it carries a red dot (owner's word,
 * 2026-12-23), and none while it is the open one: the page itself shows what
 * is new there.
 */
export function TabBar(props: {
  readonly active: Tab;
  /** The tabs with something new on them. */
  readonly marked: readonly Tab[];
  readonly t: Translate;
  readonly onSelect: (tab: Tab) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const column = useColumnSides();

  return (
    <View
      style={{
        position: 'absolute',
        // 14 from the edge in the drawing; iPhone Duo keeps one side for the
        // status bar, and a wide window keeps the bar in the content's column.
        left: 14 + column.left,
        right: 14 + column.right,
        bottom: bottomFor(insets.bottom),
        height: HEIGHT,
        borderRadius: theme.radii.pill,
        backgroundColor: theme.palette.bar,
        borderWidth: 1,
        borderColor: theme.palette.line,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
      }}
    >
      {TABS.map((tab) => {
        const selected = tab === props.active;
        const marked = !selected && props.marked.includes(tab);
        const label = props.t(LABELS[tab]);

        return (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={marked ? props.t('tab.withNews', { tab: label }) : label}
            onPress={() => {
              props.onSelect(tab);
            }}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
          >
            <View
              style={{
                width: 46,
                height: 46,
                borderRadius: 23,
                backgroundColor: selected ? theme.palette.solid : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {selected ? <Volume radius="round" strength={theme.isDark ? 0.45 : 0.36} gloss={0.3} /> : null}
              <TabGlyph
                tab={tab}
                color={selected ? theme.palette.onSolid : theme.palette.inkSoft}
              />
              {marked ? <NewDot style={{ position: 'absolute', top: 8, right: 8 }} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const STROKE = 2.1;

function TabGlyph(props: { readonly tab: Tab; readonly color: string }): React.JSX.Element {
  const line = {
    fill: 'none',
    stroke: props.color,
    strokeWidth: STROKE,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;

  return (
    <Svg width={23} height={23} viewBox="0 0 24 24">
      {props.tab === 'home' ? (
        <>
          <Path d="M3 11.4 12 4l9 7.4" {...line} />
          <Path d="M5.6 10.6V20h12.8v-9.4" {...line} />
        </>
      ) : null}
      {props.tab === 'journal' ? (
        <>
          <Path d="M6 3.6h10.5a1.9 1.9 0 0 1 1.9 1.9V20.4H7.9A1.9 1.9 0 0 1 6 18.5V3.6Z" {...line} />
          <Path d="M9.6 8.4h5.4M9.6 12.4h5.4" {...line} />
        </>
      ) : null}
      {/* Three bars, as the mood chart draws its days. */}
      {props.tab === 'stats' ? <Path d="M5.6 20v-6.4M12 20V4.6M18.4 20v-10" {...line} /> : null}
      {props.tab === 'me' ? (
        <>
          <Circle cx={12} cy={8.4} r={3.8} fill="none" stroke={props.color} strokeWidth={STROKE} />
          <Path d="M4.8 20c1.6-4 4.3-5.6 7.2-5.6s5.6 1.6 7.2 5.6" {...line} />
        </>
      ) : null}
    </Svg>
  );
}
