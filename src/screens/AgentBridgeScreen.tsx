import React from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { capabilityJson } from '../lib/agentBridge';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';

export function AgentBridgeScreen({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette, showToast, feeds, articles, dailyReports, categories } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();

  const json = React.useMemo(
    () => capabilityJson({ feeds, articles, dailyReports, categories }),
    [feeds, articles, dailyReports, categories]
  );

  const share = async () => {
    try {
      await Share.share({ title: 'drift-agent-capabilities.json', message: json });
    } catch {
      showToast(t('agentBridge.shareFail'));
    }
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
          <Text style={[styles.headerTitle, { color: palette.text }]}>{t('agentBridge.title')}</Text>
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
        <Text style={{ color: palette.textMuted, fontSize: 13, lineHeight: 19 }}>
          {t('agentBridge.hint')}
        </Text>
        <Pressable
          onPress={share}
          style={({ pressed }) => [
            styles.shareBtn,
            { backgroundColor: palette.accent, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Ionicons name="share-outline" size={15} color={palette.accentText} />
          <Text style={{ color: palette.accentText, fontWeight: '700', fontSize: 13.5 }}>
            {t('agentBridge.share')}
          </Text>
        </Pressable>
        <View
          style={[
            styles.codeBox,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text selectable style={{ color: palette.text, fontSize: 12, fontFamily: 'monospace', lineHeight: 18 }}>
            {json}
          </Text>
        </View>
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
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingVertical: 11,
    minWidth: 160,
    borderRadius: radius.pill,
  },
  codeBox: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
  },
});
