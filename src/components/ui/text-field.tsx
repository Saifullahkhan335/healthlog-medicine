import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useScheme, useTheme } from '@/hooks/use-theme';
import { useTextScale } from '@/lib/settings';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  hint?: string;
  multiline?: boolean;
};

export function TextField({ label, hint, multiline, onFocus, onBlur, ...rest }: TextFieldProps) {
  const theme = useTheme();
  const scheme = useScheme();
  const scale = useTextScale();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      <ThemedText type="overline" themeColor="textSecondary" style={styles.label}>
        {label}
      </ThemedText>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.textTertiary}
        selectionColor={theme.tint}
        multiline={multiline}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          styles.input,
          multiline && styles.multiline,
          {
            fontSize: 17 * scale,
            color: theme.text,
            backgroundColor: theme.card,
            borderColor: focused ? theme.tint : 'transparent',
            boxShadow: scheme === 'light' ? '0 1px 2px rgba(0, 0, 0, 0.03), 0 4px 14px rgba(0, 0, 0, 0.04)' : undefined,
          },
        ]}
        {...rest}
      />
      {hint ? (
        <ThemedText type="footnote" themeColor="textSecondary" style={styles.label}>
          {hint}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.oneHalf },
  label: { paddingHorizontal: Spacing.three },
  input: {
    minHeight: 52,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.twoHalf,
  },
  multiline: { minHeight: 104, textAlignVertical: 'top' },
});
