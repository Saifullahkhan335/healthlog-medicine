/**
 * The app's icon vocabulary. Each semantic name maps to the native glyph for
 * the platform — an SF Symbol on iOS, a Material Symbol on Android — plus a
 * hand-drawn SVG used on web, so every platform gets one coherent family.
 */

import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

import type { SvgIconName } from '@/lib/icon-paths';

type IconDef = { sf: SFSymbol; md: AndroidSymbol; svg: SvgIconName };

export const ICONS = {
  // Measures
  heart: { sf: 'heart.fill', md: 'favorite', svg: 'heart' },
  droplet: { sf: 'drop.fill', md: 'water_drop', svg: 'droplet' },
  scale: { sf: 'scalemass.fill', md: 'monitor_weight', svg: 'scale' },
  pulse: { sf: 'waveform.path.ecg', md: 'ecg_heart', svg: 'pulse' },
  thermometer: { sf: 'thermometer.medium', md: 'thermostat', svg: 'thermometer' },
  lungs: { sf: 'lungs.fill', md: 'pulmonology', svg: 'lungs' },

  // Features
  pill: { sf: 'pills.fill', md: 'pill', svg: 'pill' },
  chart: { sf: 'chart.line.uptrend.xyaxis', md: 'monitoring', svg: 'chart' },
  bell: { sf: 'bell.fill', md: 'notifications', svg: 'bell' },
  document: { sf: 'doc.text.fill', md: 'description', svg: 'document' },
  book: { sf: 'book.fill', md: 'menu_book', svg: 'book' },
  clipboard: { sf: 'list.clipboard.fill', md: 'assignment', svg: 'clipboard' },
  stethoscope: { sf: 'stethoscope', md: 'stethoscope', svg: 'clipboard' },
  person: { sf: 'person.crop.circle.fill', md: 'account_circle', svg: 'person' },
  gear: { sf: 'gearshape.fill', md: 'settings', svg: 'sliders' },
  sliders: { sf: 'slider.horizontal.3', md: 'tune', svg: 'sliders' },
  sun: { sf: 'sun.max.fill', md: 'wb_sunny', svg: 'sun' },
  grid: { sf: 'square.grid.2x2.fill', md: 'apps', svg: 'grid' },
  questions: { sf: 'questionmark.bubble.fill', md: 'contact_support', svg: 'note' },

  // Actions
  plus: { sf: 'plus', md: 'add', svg: 'plus' },
  minus: { sf: 'minus', md: 'remove', svg: 'minus' },
  check: { sf: 'checkmark', md: 'check', svg: 'check' },
  checkCircle: { sf: 'checkmark.circle.fill', md: 'check_circle', svg: 'check' },
  close: { sf: 'xmark', md: 'close', svg: 'close' },
  skip: { sf: 'xmark', md: 'close', svg: 'close' },
  chevron: { sf: 'chevron.right', md: 'chevron_right', svg: 'chevron' },
  share: { sf: 'square.and.arrow.up', md: 'ios_share', svg: 'share' },
  trash: { sf: 'trash.fill', md: 'delete', svg: 'trash' },
  note: { sf: 'square.and.pencil', md: 'edit_note', svg: 'note' },
  printer: { sf: 'printer.fill', md: 'print', svg: 'document' },
  table: { sf: 'tablecells.fill', md: 'table', svg: 'chart' },
  backup: { sf: 'tray.and.arrow.down.fill', md: 'save', svg: 'document' },
  restore: { sf: 'arrow.counterclockwise', md: 'restore', svg: 'clock' },

  // Status & misc
  lock: { sf: 'lock.fill', md: 'lock', svg: 'lock' },
  faceid: { sf: 'faceid', md: 'fingerprint', svg: 'lock' },
  shield: { sf: 'checkmark.shield.fill', md: 'verified_user', svg: 'shield' },
  hand: { sf: 'hand.raised.fill', md: 'front_hand', svg: 'shield' },
  textSize: { sf: 'textformat.size', md: 'format_size', svg: 'note' },
  calendar: { sf: 'calendar', md: 'calendar_today', svg: 'calendar' },
  clock: { sf: 'clock.fill', md: 'schedule', svg: 'clock' },
  alert: { sf: 'exclamationmark.triangle.fill', md: 'warning', svg: 'alert' },
  info: { sf: 'info.circle', md: 'info', svg: 'info' },
  sparkle: { sf: 'sparkles', md: 'auto_awesome', svg: 'sparkle' },
  flame: { sf: 'flame.fill', md: 'local_fire_department', svg: 'flame' },
  star: { sf: 'star.fill', md: 'star', svg: 'sparkle' },
  trendUp: { sf: 'arrow.up.right', md: 'trending_up', svg: 'chart' },
  trendDown: { sf: 'arrow.down.right', md: 'trending_down', svg: 'chart' },
  trendFlat: { sf: 'arrow.right', md: 'trending_flat', svg: 'chart' },
  arrowUp: { sf: 'arrow.up', md: 'arrow_upward', svg: 'plus' },
  arrowDown: { sf: 'arrow.down', md: 'arrow_downward', svg: 'minus' },

  // Symptoms
  brain: { sf: 'brain.head.profile', md: 'psychology', svg: 'alert' },
  tornado: { sf: 'tornado', md: 'cyclone', svg: 'alert' },
  battery: { sf: 'battery.25percent', md: 'battery_2_bar', svg: 'moon' },
  sick: { sf: 'face.dashed.fill', md: 'sick', svg: 'alert' },
  bolt: { sf: 'bolt.heart.fill', md: 'monitor_heart', svg: 'pulse' },
  bandage: { sf: 'bandage.fill', md: 'healing', svg: 'alert' },
  eye: { sf: 'eye.fill', md: 'visibility', svg: 'info' },
  fingers: { sf: 'hand.raised.fingers.spread.fill', md: 'back_hand', svg: 'alert' },
  storm: { sf: 'cloud.bolt.rain.fill', md: 'thunderstorm', svg: 'alert' },
  smile: { sf: 'face.smiling.inverse', md: 'mood', svg: 'sparkle' },
  bed: { sf: 'bed.double.fill', md: 'bed', svg: 'moon' },
  food: { sf: 'fork.knife', md: 'restaurant', svg: 'food' },
  moon: { sf: 'moon.zzz.fill', md: 'bedtime', svg: 'moon' },
} as const satisfies Record<string, IconDef>;

export type IconName = keyof typeof ICONS;
