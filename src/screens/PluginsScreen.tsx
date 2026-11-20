import React, { useState } from 'react';
import {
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
import { radius, space, typeScale } from '../theme';
import type { PluginKind } from '../types';

const KINDS: { key: PluginKind; label: string }[] = [
  { key: 'title_rewrite', label: '标题重写' },
  { key: 'hide_keyword', label: '关键词隐藏' },
];

/** 内置示例规则：别人不知道怎么配，点「用这个」一键添加 */
const DEMOS: { name: string; kind: PluginKind; from: string; to: string }[] = [
  { name: '去掉「独家」', kind: 'title_rewrite', from: '独家', to: '' },
  { name: '隐藏「广告」', kind: 'hide_keyword', from: '广告', to: '' },
];

export function PluginsScreen({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette, plugins, addPlugin, removePlugin, togglePlugin, showToast } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<PluginKind>('title_rewrite');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const submit = () => {
    if (!name.trim() || !from.trim()) {
      showToast(t('plugin.emptyInput'));
      return;
    }
    addPlugin({
      name: name.trim(),
      desc: kind === 'title_rewrite' ? t('plugin.descRewrite') : t('plugin.descHide'),
      kind,
      enabled: true,
      config: { from: from.trim(), to: to.trim() },
    });
    setAdding(false);
    setName('');
    setFrom('');
    setTo('');
  };

  if (!visible) return null;

  return (
    <View
      style={[
        styles.overlay,
        { backgroundColor: palette.bg, paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityLabel={t('common.back')}
            style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="arrow-back" size={22} color={palette.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: palette.text }]}>{t('plugin.title')}</Text>
        </View>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          accessibilityLabel={t('common.close')}
          style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="close" size={22} color={palette.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.md }}>
        <Pressable
          onPress={() => setAdding((v) => !v)}
          style={({ pressed }) => [
            styles.addBtn,
            { backgroundColor: palette.accent, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Ionicons name="add" size={16} color={palette.accentText} />
          <Text style={{ color: palette.accentText, fontWeight: '700', fontSize: 13.5 }}>
            {t('plugin.add')}
          </Text>
        </Pressable>

        {/* 示例插件：不知道怎么配就看这里 */}
        <View
          style={[styles.demoCard, { backgroundColor: palette.surface, borderColor: palette.border }]}
        >
          <View style={{ gap: 2 }}>
            <Text style={{ color: palette.text, fontSize: 13, fontWeight: '700' }}>
              {t('plugin.demoTitle')}
            </Text>
            <Text style={{ color: palette.textMuted, fontSize: 11.5, lineHeight: 16 }}>
              {t('plugin.demoDesc')}
            </Text>
          </View>
          {DEMOS.map((d) => {
            const added = plugins.some((p) => p.name === d.name && p.kind === d.kind);
            return (
              <View key={d.name} style={styles.demoRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: palette.text, fontSize: 12.5 }}>{d.name}</Text>
                  <Text style={{ color: palette.textMuted, fontSize: 10.5, lineHeight: 14 }}>
                    {d.kind === 'title_rewrite'
                      ? t('plugin.demoRewrite', { from: d.from })
                      : t('plugin.demoHide', { from: d.from })}
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    addPlugin({
                      name: d.name,
                      desc:
                        d.kind === 'title_rewrite'
                          ? t('plugin.descRewrite')
                          : t('plugin.descHide'),
                      kind: d.kind,
                      enabled: true,
                      config: { from: d.from, to: d.to },
                    });
                    showToast(t('plugin.demoAdded'));
                  }}
                  disabled={added}
                  style={({ pressed }) => [
                    styles.demoBtn,
                    {
                      borderColor: added ? palette.border : palette.accent,
                      opacity: added ? 0.5 : pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: added ? palette.textMuted : palette.accent,
                      fontSize: 11.5,
                      fontWeight: '600' as const,
                    }}
                  >
                    {added ? t('plugin.demoAdded') : t('plugin.demoUse')}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>

        {adding ? (
          <View style={[styles.form, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t('plugin.namePlaceholder')}
              placeholderTextColor={palette.textFaint}
              style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}
            />
            <View style={styles.kindRow}>
              {KINDS.map((k) => {
                const active = kind === k.key;
                return (
                  <Pressable
                    key={k.key}
                    onPress={() => setKind(k.key)}
                    style={[
                      styles.kindBtn,
                      { borderColor: active ? palette.accent : palette.border },
                      active && { backgroundColor: palette.accentSoft },
                    ]}
                  >
                    <Text style={{ color: active ? palette.accent : palette.textMuted, fontSize: 12.5, fontWeight: '600' }}>
                      {k.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={from}
              onChangeText={setFrom}
              placeholder={t('plugin.fromPlaceholder')}
              placeholderTextColor={palette.textFaint}
              style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}
            />
            {kind === 'title_rewrite' ? (
              <TextInput
                value={to}
                onChangeText={setTo}
                placeholder={t('plugin.toPlaceholder')}
                placeholderTextColor={palette.textFaint}
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}
              />
            ) : null}
            <Pressable
              onPress={submit}
              style={({ pressed }) => [
                styles.addBtn,
                { backgroundColor: palette.accent, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={{ color: palette.accentText, fontWeight: '700', fontSize: 13 }}>
                {t('plugin.save')}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {plugins.length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 13.5, lineHeight: 20, textAlign: 'center', marginTop: 32 }}>
            {t('plugin.empty')}
          </Text>
        ) : (
          plugins.map((p) => {
            const kindLabel = KINDS.find((k) => k.key === p.kind)?.label ?? p.kind;
            return (
              <View
                key={p.id}
                style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[styles.cardTitle, { color: palette.text }]}>{p.name}</Text>
                  <Text style={{ color: palette.textMuted, fontSize: 12 }}>{p.desc}</Text>
                  <View style={styles.kindRow}>
                    <View style={[styles.kindTag, { backgroundColor: palette.surfaceAlt }]}>
                      <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
                        {kindLabel}
                      </Text>
                    </View>
                    <Text style={{ color: palette.textFaint, fontSize: 11 }}>
                      {p.config.from}
                      {p.kind === 'title_rewrite' && p.config.to ? ` → ${p.config.to}` : ''}
                    </Text>
                  </View>
                </View>
                <Pressable
                  onPress={() => togglePlugin(p.id)}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: p.enabled }}
                  style={({ pressed }) => [
                    styles.toggle,
                    {
                      backgroundColor: p.enabled ? palette.accent : palette.border,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <View style={[styles.toggleKnob, p.enabled && styles.toggleKnobOn]} />
                </Pressable>
                <Pressable
                  onPress={() => removePlugin(p.id)}
                  accessibilityLabel={t('plugin.delete')}
                  hitSlop={8}
                  style={({ pressed }) => [styles.deleteBtn, { opacity: pressed ? 0.6 : 1 }]}
                >
                  <Ionicons name="trash-outline" size={16} color={palette.danger} />
                </Pressable>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
  },
  headerTitle: {
    fontSize: typeScale.title,
    fontWeight: '800',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  closeBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingVertical: 10,
    minWidth: 140,
    borderRadius: radius.pill,
  },
  demoCard: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: space.sm,
  },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  demoBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  form: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: space.sm,
  },
  input: {
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.md,
    fontSize: 13,
  },
  kindRow: {
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  kindBtn: {
    paddingHorizontal: space.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  kindTag: {
    paddingHorizontal: space.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  toggle: {
    width: 40,
    height: 24,
    borderRadius: 12,
    padding: 2,
  },
  toggleKnob: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff',
  },
  toggleKnobOn: {
    alignSelf: 'flex-end',
  },
  deleteBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
