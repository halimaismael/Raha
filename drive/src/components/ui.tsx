import React from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator, TextInput, TextInputProps, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Image source={require('../../assets/logo-mark.png')} style={{ width: size * 1.6, height: size * 1.6 }} resizeMode="contain" />
      <View>
        <Text style={{ fontSize: size, fontWeight: '800', color: colors.ink, lineHeight: size * 1.1 }}>Raha <Text style={{ color: colors.primary }}>Drive</Text></Text>
      </View>
    </View>
  );
}

export function Button({ label, onPress, busy, disabled, variant = 'primary', icon }: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean; variant?: 'primary' | 'ghost' | 'danger'; icon?: any }) {
  const bg = variant === 'primary' ? colors.primary : variant === 'danger' ? colors.danger : 'transparent';
  return (
    <Pressable
      onPress={onPress}
      disabled={busy || disabled}
      style={[s.btn, { backgroundColor: bg }, variant === 'ghost' && { borderWidth: 1.5, borderColor: colors.primary }, (busy || disabled) && { opacity: 0.55 }]}
    >
      {busy ? <ActivityIndicator color={variant === 'ghost' ? colors.primary : '#fff'} /> : (
        <>
          <Text style={[s.btnText, variant === 'ghost' && { color: colors.primary }]}>{label}</Text>
          {icon && <Ionicons name={icon} size={18} color={variant === 'ghost' ? colors.primary : '#fff'} />}
        </>
      )}
    </Pressable>
  );
}

export function Field({ icon, label, ...props }: { icon: any; label: string } & TextInputProps) {
  return (
    <View style={s.field}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <TextInput style={s.input} placeholder={label} placeholderTextColor={colors.muted} {...props} />
    </View>
  );
}

export function Stepper({ step, total = 6 }: { step: number; total?: number }) {
  return (
    <View style={s.stepper}>
      {Array.from({ length: total }, (_, i) => i + 1).map((n) => (
        <View key={n} style={[s.dot, n === step && s.dotOn, n < step && s.dotDone]}>
          <Text style={[s.dotText, (n === step || n < step) && { color: '#fff' }]}>{n}</Text>
        </View>
      ))}
    </View>
  );
}

export function Header({ title, onBack, right }: { title?: string; onBack?: () => void; right?: React.ReactNode }) {
  return (
    <View style={s.header}>
      {onBack ? (
        <Pressable onPress={onBack} hitSlop={10} style={s.back}><Ionicons name="arrow-back" size={22} color={colors.ink} /></Pressable>
      ) : <View style={{ width: 40 }} />}
      <Text style={s.headerTitle} numberOfLines={1}>{title}</Text>
      <View style={{ minWidth: 40, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

const s = StyleSheet.create({
  btn: { minHeight: 54, borderRadius: radius.pill, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  btnText: { color: '#fff', fontSize: 16.5, fontWeight: '800' },
  field: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, height: 56, marginBottom: 12 },
  input: { flex: 1, fontSize: 16, color: colors.ink },
  stepper: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  dot: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  dotOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  dotDone: { backgroundColor: colors.success, borderColor: colors.success },
  dotText: { fontSize: 12.5, fontWeight: '800', color: colors.muted },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 52, paddingHorizontal: 16, paddingBottom: 8 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '800', color: colors.ink },
});
