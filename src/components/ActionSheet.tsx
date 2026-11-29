import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { useStore } from '../store';
import { radius, space, typeScale, noFocusRing } from '../theme';

export type SheetOption = {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  destructive?: boolean;
  current?: boolean;
  /** 置灰不可点（如分类已在首/末位时的上移/下移） */
  disabled?: boolean;
  onPress: () => void;
};

export type SheetState =
  | {
      type: 'prompt';
      title: string;
      placeholder?: string;
      initial?: string;
      submitLabel: string;
      /** 可选：新建分类时供用户选择的图标列表（Ionicons 名） */
      iconOptions?: string[];
      onSubmit: (text: string, icon?: string) => void;
    }
  | {
      type: 'options';
      title: string;
      subtitle?: string;
      options: SheetOption[];
    };

export function ActionSheet({
  sheet,
  onClose,
}: {
  sheet: SheetState | null;
  onClose: () => void;
}) {
  const { palette } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [selectedIcon, setSelectedIcon] = useState<string | null>(null);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- 打开时重置输入框为初始值 */
    if (sheet?.type === 'prompt') {
      setText(sheet.initial ?? '');
      setFocused(false);
      setSelectedIcon(null);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [sheet]);

  if (!sheet) return null;

  const close = () => onClose();

  const submitPrompt = () => {
    const value = text.trim();
    if (!value || sheet.type !== 'prompt') return;
    sheet.onSubmit(value, selectedIcon ?? undefined);
    close();
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <Pressable style={styles.overlay} onPress={close}>
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: palette.surface,
                paddingBottom: Math.max(insets.bottom, space.lg) + space.md,
              },
            ]}
            onPress={() => undefined}
          >
            <View style={[styles.handle, { backgroundColor: palette.border }]} />
            <Text style={[styles.title, { color: palette.text }]}>{sheet.title}</Text>
            {sheet.type === 'options' && sheet.subtitle ? (
              <Text style={[styles.subtitle, { color: palette.textMuted }]}>{sheet.subtitle}</Text>
            ) : null}

            {sheet.type === 'prompt' ? (
              <>
                <View
                  style={[
                    styles.inputWrap,
                    {
                      backgroundColor: palette.surface,
                      borderColor: focused ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <TextInput
                    value={text}
                    onChangeText={setText}
                    autoFocus
                    placeholder={sheet.placeholder}
                    placeholderTextColor={palette.textFaint}
                    returnKeyType="done"
                    onSubmitEditing={submitPrompt}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    style={[styles.input, { color: palette.text }, noFocusRing]}
                  />
                </View>
                {sheet.iconOptions && sheet.iconOptions.length > 0 ? (
                  <View style={styles.iconGrid}>
                    {sheet.iconOptions.map((iconName) => {
                      const selected = selectedIcon === iconName;
                      return (
                        <Pressable
                          key={iconName}
                          onPress={() => setSelectedIcon(selected ? null : iconName)}
                          accessibilityRole="button"
                          style={[
                            styles.iconOption,
                            {
                              backgroundColor: selected ? palette.accentSoft : palette.surfaceAlt,
                              borderColor: selected ? palette.accent : palette.border,
                            },
                          ]}
                        >
                          <Ionicons
                            name={iconName as keyof typeof Ionicons.glyphMap}
                            size={19}
                            color={selected ? palette.accent : palette.textMuted}
                          />
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </>
            ) : (
              <ScrollView style={styles.optionList} bounces={false}>
                {sheet.options.map((option, index) => (
                  <View key={`${option.label}-${index}`}>
                    {index > 0 ? (
                      <View style={[styles.divider, { backgroundColor: palette.border }]} />
                    ) : null}
                    <Pressable
                      onPress={() => {
                        if (option.disabled) return;
                        // 先关闭当前 sheet，再执行选项动作。
                        // 关键：若 onPress 内部再 setSheet（如「新建分类」→ prompt），
                        // 顺序必须是 close 在前，否则同一次事件里 React 批处理会把
                        // setSheet(prompt) 与 setSheet(null) 合并，后者覆盖前者导致新弹层不弹出。
                        close();
                        option.onPress();
                      }}
                      style={({ pressed }) => [
                        styles.option,
                        { opacity: option.disabled ? 0.4 : pressed ? 0.7 : 1 },
                      ]}
                    >
                      {option.icon ? (
                        <Ionicons
                          name={option.icon}
                          size={17}
                          color={option.destructive ? palette.danger : palette.textMuted}
                        />
                      ) : null}
                      <Text
                        style={[
                          styles.optionLabel,
                          {
                            color: option.destructive
                              ? palette.danger
                              : option.current
                                ? palette.accent
                                : palette.text,
                          },
                        ]}
                      >
                        {option.label}
                      </Text>
                      {option.current ? (
                        <Ionicons name="checkmark" size={16} color={palette.accent} />
                      ) : null}
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            )}

            {sheet.type === 'prompt' ? (
              <View style={styles.footer}>
                <Pressable onPress={close} hitSlop={8} style={styles.cancel}>
                  <Text style={{ color: palette.textMuted, fontSize: 14, fontWeight: '600' }}>
                    {t('common.cancel')}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={submitPrompt}
                  style={({ pressed }) => [
                    styles.submit,
                    { backgroundColor: palette.accent, opacity: pressed ? 0.8 : 1 },
                  ]}
                >
                  <Text style={{ color: palette.accentText, fontSize: 14.5, fontWeight: '700' }}>
                    {sheet.submitLabel}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    gap: space.md,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: space.xs,
  },
  title: {
    fontSize: typeScale.headline + 2,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: -space.sm,
  },
  inputWrap: {
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  input: {
    height: 44,
    fontSize: 14,
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  iconOption: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionList: {
    maxHeight: 320,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 13,
    paddingHorizontal: 2,
  },
  optionLabel: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: space.md,
    marginTop: space.xs,
  },
  submit: {
    height: 44,
    borderRadius: radius.pill,
    paddingHorizontal: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancel: {
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: space.md,
  },
});
