import React, { createContext, useContext } from 'react';
import * as RN from 'react-native';

export const DarkMode = createContext(false);
type Role = 'surface' | 'ink' | 'border';

function nightColor(value: unknown, role: Role) {
  if (typeof value !== 'string' || !/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(value)) return value;
  const hex = value.length === 4 ? value.slice(1).split('').map(c => c + c).join('') : value.slice(1);
  const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
  const low = Math.min(r, g, b);
  const high = Math.max(r, g, b);
  const isGreen = g > r * 1.12 && g > b * 1.08;
  if (isGreen) return role === 'surface' ? '#3A2114' : '#F97316';
  if (role === 'border') return low > 140 ? '#454545' : value;
  if (role === 'surface') {
    if (low > 155) return '#121212';
    return value;
  }
  if (low > 180) return value;
  if (high - low < 66) return high < 95 ? '#FFFFFF' : '#BDBDBD';
  return 'rgb(' + [r, g, b].map(n => Math.round(150 + n * 0.4)).join(',') + ')';
}

export function useIconColor(color: string) {
  return useContext(DarkMode) ? nightColor(color, 'ink') as string : color;
}

function themedStyle<T extends RN.ViewStyle>(style: RN.StyleProp<T>, dark: boolean): RN.StyleProp<T> {
  if (!dark || !style) return style;
  const flat = RN.StyleSheet.flatten(style);
  if (!flat) return style;
  const overrides: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(flat)) {
    const role = key === 'backgroundColor' ? 'surface' : key === 'color' ? 'ink' : /^border.*Color$/.test(key) ? 'border' : null;
    if (role) {
      const color = nightColor(value, role);
      if (color !== value) overrides[key] = color;
    }
  }
  return [style, overrides as T];
}

export function View(props: RN.ViewProps) {
  return <RN.View {...props} style={themedStyle(props.style, useContext(DarkMode))} />;
}
export function Text(props: RN.TextProps) {
  const dark = useContext(DarkMode);
  const flatStyle = RN.StyleSheet.flatten(props.style);
  const isMedigoCareTitle = flatStyle?.fontSize === 22 && flatStyle?.fontWeight === '900' && flatStyle?.letterSpacing === -0.4;
  return <RN.Text {...props} style={[dark && { color: '#FFFFFF' }, themedStyle(props.style, dark), dark && isMedigoCareTitle && { color: '#FFFFFF' }]} />;
}
export function TextInput(props: RN.TextInputProps) {
  const dark = useContext(DarkMode);
  return <RN.TextInput {...props} keyboardAppearance={dark ? 'dark' : props.keyboardAppearance} placeholderTextColor={dark ? '#AAAAAA' : props.placeholderTextColor} style={[dark && {color: '#FFFFFF'}, themedStyle(props.style, dark)]} />;
}
export function Pressable({style, ...props}: RN.PressableProps) {
  const dark = useContext(DarkMode);
  return <RN.Pressable {...props} style={typeof style === 'function' ? state => themedStyle(style(state), dark) : themedStyle(style, dark)} />;
}
export function ScrollView(props: RN.ScrollViewProps) {
  const dark = useContext(DarkMode);
  return <RN.ScrollView {...props} style={themedStyle(props.style, dark)} contentContainerStyle={themedStyle(props.contentContainerStyle, dark)} />;
}
export function AnimatedView(props: React.ComponentProps<typeof RN.Animated.View>) {
  const dark = useContext(DarkMode);
  return <RN.Animated.View {...props} style={themedStyle(props.style as RN.StyleProp<RN.ViewStyle>, dark)} />;
}
export function StatusBar(props: RN.StatusBarProps) {
  return <RN.StatusBar {...props} barStyle={useContext(DarkMode) ? 'light-content' : props.barStyle} />;
}
