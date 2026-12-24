import { View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';

/** One bar a step, filled up to this one: the entry card's three steps, a letter's wishes. */
export function StepBars(props: {
  /** One-based. */
  readonly step: number;
  readonly total: number;
  /** What the bars say aloud: "Step 2 of 3". */
  readonly label: string;
}): React.JSX.Element {
  const theme = useTheme();

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={props.label}
      style={{ flexDirection: 'row', gap: 6 }}
    >
      {Array.from({ length: props.total }, (_, at) => (
        <View
          key={at}
          style={{
            flex: 1,
            height: 3,
            borderRadius: 2,
            backgroundColor: at < props.step ? theme.palette.ink : theme.palette.line,
          }}
        />
      ))}
    </View>
  );
}
