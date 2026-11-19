import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { testAi } from '../lib/ai';
import { useI18n, type I18nKey } from '../lib/i18n';
import { useStore } from '../store';
import { noFocusRing, radius, space, typeScale } from '../theme';
import type { AiConfig } from '../types';

// 主流 OpenAI 兼容服务商预设（选中后自动填充地址 + 模型，可再手改）
type AiProvider = {
  id: string;
  labelKey: I18nKey;
  baseUrl: string;
  model: string;
};

const AI_PROVIDERS: AiProvider[] = [
  {
    id: 'deepseek',
    labelKey: 'settings.aiProviderDeepseek',
    baseUrl: 'https://api.deepseek.com/v1/chat/completions',
    model: 'deepseek-chat',
  },
  {
    id: 'zhipu',
    labelKey: 'settings.aiProviderZhipu',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    model: 'glm-4-flash',
  },
  {
    id: 'moonshot',
    labelKey: 'settings.aiProviderMoonshot',
    baseUrl: 'https://api.moonshot.cn/v1/chat/completions',
    model: 'moonshot-v1-8k',
  },
  {
    id: 'siliconflow',
    labelKey: 'settings.aiProviderSiliconflow',
    baseUrl: 'https://api.siliconflow.cn/v1/chat/completions',
    model: 'Qwen/Qwen2.5-7B-Instruct',
  },
  {
    id: 'openai',
    labelKey: 'settings.aiProviderOpenai',
    baseUrl: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
  },
];

function detectProvider(baseUrl: string): string {
  const url = baseUrl.trim();
  return AI_PROVIDERS.find((p) => p.baseUrl === url)?.id ?? 'custom';
}

export function AiSettingsScreen({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette, aiConfig, setAiConfig, showToast } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<AiConfig>(aiConfig);
  const [provider, setProvider] = useState<string>(() => detectProvider(aiConfig.baseUrl));
  const [testing, setTesting] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);

  // 每次打开时用最新配置重置草稿
  useEffect(() => {
    if (!visible) return;
    setDraft(aiConfig);
    setProvider(detectProvider(aiConfig.baseUrl));
    setFocused(null);
  }, [visible, aiConfig]);

  const saveAi = (next: AiConfig) => {
    const clean: AiConfig = {
      baseUrl: next.baseUrl.trim(),
      apiKey: next.apiKey.trim(),
      model: next.model.trim(),
    };
    setDraft(clean);
    setAiConfig(clean);
    return clean;
  };

  const changeBaseUrl = (value: string) => {
    setDraft((prev) => ({ ...prev, baseUrl: value }));
    setProvider(detectProvider(value));
  };

  const pickProvider = (p: AiProvider) => {
    setProvider(p.id);
    setDraft((prev) => ({ ...prev, baseUrl: p.baseUrl, model: p.model }));
  };

  const pickCustom = () => {
    setProvider('custom');
    // 自定义：保留现有字段，不覆盖
  };

  const runTest = async () => {
    if (testing) return;
    if (!draft.baseUrl.trim()) {
      showToast(t('settings.aiNeedUrl'));
      return;
    }
    setTesting(true);
    const config = saveAi(draft);
    try {
      const reply = await testAi(config);
      showToast(`${t('settings.aiTestOk')} · ${reply}`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : t('settings.aiTestFail'));
    } finally {
      setTesting(false);
    }
  };

  const useFree = () => {
    saveAi({ baseUrl: '', apiKey: '', model: '' });
    showToast(t('settings.aiFreeBack'));
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <View style={[styles.page, { backgroundColor: palette.bg }]}>
          <View
            style={[
              styles.header,
              { paddingTop: insets.top + space.sm, borderBottomColor: palette.border },
            ]}
          >
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Ionicons name="chevron-back" size={22} color={palette.text} />
            </Pressable>
            <Text style={[styles.headerTitle, { color: palette.text }]}>
              {t('settings.groupAi')}
            </Text>
            <View style={styles.headerSpacer} />
          </View>

          <ScrollView
            contentContainerStyle={{
              paddingHorizontal: space.xl,
              paddingBottom: insets.bottom + space.xl,
              gap: space.md,
            }}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.intro}>
              <Ionicons name="server-outline" size={15} color={palette.accent} />
              <Text style={[styles.introText, { color: palette.textMuted }]}>
                {t('settings.aiIntro')}
              </Text>
            </View>

            {/* 服务商预设 */}
            <View style={{ gap: space.sm }}>
              <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>
                {t('settings.aiProvider')}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chips}
                keyboardShouldPersistTaps="handled"
              >
                {AI_PROVIDERS.map((p) => {
                  const active = provider === p.id;
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => pickProvider(p)}
                      style={({ pressed }) => [
                        styles.chip,
                        {
                          backgroundColor: active ? palette.accent : palette.surface,
                          borderColor: active ? palette.accent : palette.border,
                          opacity: pressed ? 0.7 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? palette.accentText : palette.text,
                          fontSize: 12.5,
                          fontWeight: '600',
                        }}
                      >
                        {t(p.labelKey)}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={pickCustom}
                  style={({ pressed }) => [
                    styles.chip,
                    {
                      backgroundColor: provider === 'custom' ? palette.accent : palette.surface,
                      borderColor: provider === 'custom' ? palette.accent : palette.border,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: provider === 'custom' ? palette.accentText : palette.text,
                      fontSize: 12.5,
                      fontWeight: '600',
                    }}
                  >
                    {t('settings.aiProviderCustom')}
                  </Text>
                </Pressable>
              </ScrollView>
            </View>

            {/* 接口地址 */}
            <View style={styles.fieldWrap}>
              <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                {t('settings.aiBaseUrl')}
              </Text>
              <View
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: palette.surface,
                    borderColor: focused === 'baseUrl' ? palette.accent : palette.border,
                  },
                ]}
              >
                <TextInput
                  value={draft.baseUrl}
                  onChangeText={changeBaseUrl}
                  placeholder={t('settings.aiBaseUrlPlaceholder')}
                  placeholderTextColor={palette.textFaint}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  onFocus={() => setFocused('baseUrl')}
                  onBlur={() => setFocused(null)}
                  onEndEditing={() => saveAi(draft)}
                  style={[styles.input, noFocusRing, { color: palette.text }]}
                />
              </View>
            </View>

            {/* API Key */}
            <View style={styles.fieldWrap}>
              <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                {t('settings.aiApiKey')}
              </Text>
              <View
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: palette.surface,
                    borderColor: focused === 'apiKey' ? palette.accent : palette.border,
                  },
                ]}
              >
                <TextInput
                  value={draft.apiKey}
                  onChangeText={(value) => setDraft((prev) => ({ ...prev, apiKey: value }))}
                  placeholder={t('settings.aiApiKeyPlaceholder')}
                  placeholderTextColor={palette.textFaint}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  onFocus={() => setFocused('apiKey')}
                  onBlur={() => setFocused(null)}
                  onEndEditing={() => saveAi(draft)}
                  style={[styles.input, noFocusRing, { color: palette.text }]}
                />
              </View>
            </View>

            {/* 模型 */}
            <View style={styles.fieldWrap}>
              <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                {t('settings.aiModel')}
              </Text>
              <View
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: palette.surface,
                    borderColor: focused === 'model' ? palette.accent : palette.border,
                  },
                ]}
              >
                <TextInput
                  value={draft.model}
                  onChangeText={(value) => setDraft((prev) => ({ ...prev, model: value }))}
                  placeholder={t('settings.aiModelPlaceholder')}
                  placeholderTextColor={palette.textFaint}
                  autoCapitalize="none"
                  autoCorrect={false}
                  onFocus={() => setFocused('model')}
                  onBlur={() => setFocused(null)}
                  onEndEditing={() => saveAi(draft)}
                  style={[styles.input, noFocusRing, { color: palette.text }]}
                />
              </View>
            </View>

            {/* 操作 */}
            <View style={styles.actions}>
              <Pressable
                onPress={runTest}
                disabled={testing}
                style={({ pressed }) => [
                  styles.testButton,
                  { backgroundColor: palette.accent, opacity: pressed ? 0.8 : 1 },
                ]}
              >
                {testing ? (
                  <ActivityIndicator size="small" color={palette.accentText} />
                ) : (
                  <Ionicons name="flash-outline" size={13} color={palette.accentText} />
                )}
                <Text style={{ color: palette.accentText, fontSize: 12, fontWeight: '700' }}>
                  {testing ? t('settings.aiTesting') : t('settings.aiTest')}
                </Text>
              </Pressable>
              <Pressable
                onPress={useFree}
                style={({ pressed }) => [
                  styles.freeButton,
                  { borderColor: palette.border, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                  {t('settings.aiUseFree')}
                </Text>
              </Pressable>
            </View>

            {aiConfig.baseUrl ? (
              <Text style={[styles.current, { color: palette.textFaint }]}>
                {t('settings.aiCurrent')}
                {aiConfig.model || t('settings.aiCurrentFree')} · {aiConfig.baseUrl}
              </Text>
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.md,
    paddingBottom: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: typeScale.headline,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  headerSpacer: { width: 36 },
  intro: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingTop: space.sm,
  },
  introText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  chips: {
    gap: space.sm,
    paddingRight: space.lg,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  fieldWrap: {
    gap: 5,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    height: 44,
    fontSize: 13.5,
    padding: 0,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: space.sm,
    paddingTop: space.xs,
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
  },
  freeButton: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  current: {
    fontSize: 11,
    lineHeight: 15,
  },
});
