import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArticleCard } from '../components/ArticleCard';
import { EmptyState } from '../components/EmptyState';
import { PullToRefreshIndicator, usePullToRefresh } from '../components/PullToRefresh';
import { ScreenHeader } from '../components/ScreenHeader';
import { SwipeableRow } from '../components/SwipeableRow';
import { Tip } from '../components/Tip';
import { relativeTime } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { useTabBarHide } from '../lib/useTabBarHide';
import { useStore } from '../store';
import { radius, space } from '../theme';
import type { Article, Note, TrashItem } from '../types';

type SavedTab = 'starred' | 'notes' | 'trash';

export function SavedScreen({
  onOpenArticle,
  onGoTimeline,
  onTabBarVisibility,
}: {
  onOpenArticle: (id: string) => void;
  onGoTimeline: () => void;
  onTabBarVisibility?: (hidden: boolean) => void;
}) {
  const {
    articles,
    feeds,
    notes,
    categories,
    palette,
    toggleRead,
    trash,
    moveArticleToTrash,
    removeNoteToTrash,
    clearTrash,
    toggleArchiveArticle,
    toggleArchiveNote,
    noteCategories,
    setNoteCategory,
    addNoteCategory,
    removeNoteCategory,
    showToast,
    refreshing,
    refreshAll,
  } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<SavedTab>('starred');
  const [view, setView] = useState<'all' | 'archived'>('all');
  const [catFilter, setCatFilter] = useState<string | null>(null);
  const [catPickerNoteId, setCatPickerNoteId] = useState<string | null>(null);
  const [newCatName, setNewCatName] = useState('');
  const [newCatOpen, setNewCatOpen] = useState(false);
  const webPull = usePullToRefresh(refreshAll, refreshing);
  const handleTabBarHide = useTabBarHide(onTabBarVisibility);

  const savedAll = useMemo(
    () => articles.filter((a) => a.starred).sort((a, b) => b.publishedAt - a.publishedAt),
    [articles]
  );
  const feedById = useMemo(() => new Map(feeds.map((f) => [f.id, f])), [feeds]);
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const noteCatById = useMemo(
    () => new Map(noteCategories.map((c) => [c.id, c.name])),
    [noteCategories]
  );

  const savedArchived = savedAll.filter((a) => a.archived);
  const savedActive = savedAll.filter((a) => !a.archived);
  const savedBase = view === 'archived' ? savedArchived : savedActive;
  const saved = catFilter
    ? savedBase.filter((a) => feedById.get(a.feedId)?.categoryId === catFilter)
    : savedBase;

  const notesAll = useMemo(() => [...notes].sort((a, b) => b.createdAt - a.createdAt), [notes]);
  const notesArchived = notesAll.filter((n) => n.archived);
  const notesActive = notesAll.filter((n) => !n.archived);
  const notesBase = view === 'archived' ? notesArchived : notesActive;
  const notesFiltered = catFilter ? notesBase.filter((n) => n.categoryId === catFilter) : notesBase;

  // 收藏的来源分类（复用订阅源分类）
  const starCats = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of savedAll) {
      const f = feedById.get(a.feedId);
      if (f?.categoryId) {
        const name = catById.get(f.categoryId);
        if (name) m.set(f.categoryId, name);
      }
    }
    return [...m.entries()].map(([id, name]) => ({ id, name }));
  }, [savedAll, feedById, catById]);

  const switchTab = (key: SavedTab) => {
    setTab(key);
    setView('all');
    setCatFilter(null);
  };

  const subtitle =
    tab === 'trash'
      ? t('saved.subtitleTrash', { n: trash.length })
      : view === 'archived'
        ? tab === 'notes'
          ? t('saved.archivedNotes', { n: notesArchived.length })
          : t('saved.archivedArticles', { n: savedArchived.length })
        : tab === 'notes'
          ? t('saved.subtitleNotes', { n: notesActive.length })
          : savedActive.length > 0
            ? t('saved.subtitleArticles', { n: savedActive.length })
            : t('saved.subtitleEmpty');

  const data = tab === 'trash' ? trash : tab === 'notes' ? notesFiltered : saved;

  const archivedCount = tab === 'notes' ? notesArchived.length : savedArchived.length;

  const createNoteCategory = () => {
    const name = newCatName.trim();
    if (!name) return;
    addNoteCategory(name);
    setNewCatName('');
    setNewCatOpen(false);
    showToast(t('saved.categoryCreated'));
  };

  const confirmClearTrash = () => {
    Alert.alert(
      t('saved.clearTrashConfirmTitle'),
      t('saved.clearTrashConfirm', { n: trash.length }),
      [
        { text: t('saved.clearTrashCancel'), style: 'cancel' },
        {
          text: t('saved.clearTrash'),
          style: 'destructive',
          onPress: () => {
            clearTrash();
            showToast(t('saved.clearTrashOk'));
          },
        },
      ]
    );
  };

  return (
    <>
    <FlatList<Article | Note | TrashItem>
      data={data}
      keyExtractor={(item) => item.id}
      {...webPull.scrollProps}
      onScroll={(event) => {
        webPull.scrollProps.onScroll(event);
        handleTabBarHide(event);
      }}
      scrollEventThrottle={24}
      contentContainerStyle={{
        paddingTop: insets.top + space.xs,
        paddingBottom: 86 + insets.bottom,
      }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refreshAll}
          tintColor={palette.accent}
          colors={[palette.accent]}
          progressBackgroundColor={palette.surface}
        />
      }
      ListHeaderComponent={
        <View>
          <PullToRefreshIndicator pull={webPull.pull} refreshing={refreshing} />
          <ScreenHeader
            eyebrow={t('saved.eyebrow')}
            title={t('saved.title')}
            subtitle={subtitle}
            right={
              <View style={styles.headerRightRow}>
                {tab !== 'trash' ? (
                  <Tip label={t('saved.viewArchived')}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: view === 'archived' }}
                      accessibilityLabel={t('saved.viewArchived')}
                      onPress={() => setView(view === 'archived' ? 'all' : 'archived')}
                      style={({ pressed }) => [
                        styles.headerArchiveBtn,
                        { opacity: pressed ? 0.6 : 1 },
                      ]}
                    >
                      <Ionicons
                        name={view === 'archived' ? 'archive' : 'archive-outline'}
                        size={16}
                        color={view === 'archived' ? palette.accent : palette.textMuted}
                      />
                      {archivedCount > 0 ? (
                        <Text
                          style={[
                            styles.headerArchiveText,
                            {
                              color: view === 'archived' ? palette.accent : palette.textMuted,
                            },
                          ]}
                        >
                          {archivedCount}
                        </Text>
                      ) : null}
                    </Pressable>
                  </Tip>
                ) : null}
                {tab === 'trash' && trash.length > 0 ? (
                  <Tip label={t('saved.clearTrash')}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('saved.clearTrash')}
                      onPress={confirmClearTrash}
                      style={({ pressed }) => [styles.headerClearBtn, { opacity: pressed ? 0.6 : 1 }]}
                    >
                      <Ionicons name="trash-bin-outline" size={15} color={palette.danger} />
                      <Text style={[styles.headerClearText, { color: palette.danger }]}>
                        {t('saved.clearTrash')}
                      </Text>
                    </Pressable>
                  </Tip>
                ) : null}
              </View>
            }
          />
          <View style={[styles.segRow, { backgroundColor: palette.surfaceAlt }]}>
            {(
              [
                ['starred', `${t('saved.tabStarred')} ${saved.length}`],
                ['notes', `${t('saved.tabNotes')} ${notes.length}`],
                ['trash', `${t('saved.tabTrash')} ${trash.length}`],
              ] as [SavedTab, string][]
            ).map(([key, label]) => {
              const active = tab === key;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => switchTab(key)}
                  style={[
                    styles.segItem,
                    active && {
                      backgroundColor: palette.surface,
                      shadowColor: '#000000',
                      shadowOpacity: 0.08,
                      shadowRadius: 5,
                      shadowOffset: { width: 0, height: 1 },
                      elevation: 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? palette.text : palette.textMuted,
                      fontSize: 12.5,
                      fontWeight: active ? '700' : '500',
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {tab === 'starred' && starCats.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.catRow}
              style={{ marginTop: space.md }}
            >
              <CatChip
                label={t('saved.viewAll')}
                active={catFilter === null}
                onPress={() => setCatFilter(null)}
              />
              {starCats.map((c) => (
                <CatChip
                  key={c.id}
                  label={c.name}
                  active={catFilter === c.id}
                  onPress={() => setCatFilter(catFilter === c.id ? null : c.id)}
                />
              ))}
            </ScrollView>
          ) : null}
          {tab === 'notes' ? (
            <View style={{ marginTop: space.md }}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.catRow}
              >
                <CatChip
                  label={t('saved.viewAll')}
                  active={catFilter === null}
                  onPress={() => setCatFilter(null)}
                />
                {noteCategories.map((c) => (
                  <CatChip
                    key={c.id}
                    label={c.name}
                    active={catFilter === c.id}
                    onPress={() => setCatFilter(catFilter === c.id ? null : c.id)}
                  />
                ))}
                <CatChip
                  label={`+ ${t('saved.newCategory')}`}
                  active={newCatOpen}
                  onPress={() => setNewCatOpen(true)}
                />
              </ScrollView>
              {newCatOpen ? (
                <View style={styles.newCatRow}>
                  <TextInput
                    value={newCatName}
                    onChangeText={setNewCatName}
                    placeholder={t('saved.categoryPlaceholder')}
                    placeholderTextColor={palette.textFaint}
                    style={[
                      styles.newCatInput,
                      { backgroundColor: palette.surfaceAlt, color: palette.text },
                    ]}
                  />
                  <Pressable
                    style={[styles.newCatAdd, { backgroundColor: palette.accent }]}
                    onPress={createNoteCategory}
                  >
                    <Text style={{ color: palette.surface, fontSize: 12, fontWeight: '700' }}>
                      {t('saved.newCategory')}
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : null}
          <View style={{ height: space.md }} />
        </View>
      }
      renderItem={({ item }) => {
        if (tab === 'trash') {
          return <TrashRow item={item as TrashItem} />;
        }
        if ('text' in item) {
          const note = item as Note;
          const noteCat = note.categoryId ? noteCatById.get(note.categoryId) : undefined;
          return (
            <View style={[styles.noteCard, { backgroundColor: palette.surface }]}>
              <Text style={{ color: palette.text, fontSize: 13.5, lineHeight: 21 }}>
                {note.text}
              </Text>
              <View style={styles.noteMeta}>
                <Text
                  numberOfLines={1}
                  style={{ color: palette.textFaint, fontSize: 10.5, flex: 1 }}
                >
                  《{note.articleTitle}》 · {note.feedTitle}
                  {noteCat ? ` · ${noteCat}` : ''} · {relativeTime(note.createdAt)}
                </Text>
                <Pressable
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t('saved.setCategory')}
                  onPress={() => setCatPickerNoteId(note.id)}
                >
                  <Ionicons
                    name="pricetag-outline"
                    size={15}
                    color={note.categoryId ? palette.accent : palette.textFaint}
                  />
                </Pressable>
                <Pressable
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={note.archived ? t('saved.unarchive') : t('saved.archive')}
                  onPress={() => toggleArchiveNote(note.id)}
                >
                  <Ionicons
                    name={note.archived ? 'archive' : 'archive-outline'}
                    size={15}
                    color={palette.textFaint}
                  />
                </Pressable>
                <Pressable
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t('article.noteDelete')}
                  onPress={() => {
                    removeNoteToTrash(note.id);
                    showToast(t('saved.trashMoved'));
                  }}
                >
                  <Ionicons name="trash-outline" size={15} color={palette.textFaint} />
                </Pressable>
              </View>
            </View>
          );
        }
        const article = item as Article;
        return (
          <View style={styles.cardWrap}>
            <SwipeableRow
              actions={[
                {
                  key: 'read',
                  icon: article.read ? 'mail-outline' : 'checkmark',
                  label: article.read ? t('timeline.markUnread') : t('timeline.markRead'),
                  color: palette.accent,
                  onPress: () => toggleRead(article.id),
                },
                {
                  key: 'unstar',
                  icon: 'trash-outline',
                  label: t('saved.purge'),
                  color: palette.danger,
                  onPress: () => {
                    moveArticleToTrash(article.id);
                    showToast(t('saved.trashMoved'));
                  },
                },
                {
                  key: 'archive',
                  icon: article.archived ? 'archive' : 'archive-outline',
                  label: article.archived ? t('saved.unarchive') : t('saved.archive'),
                  color: palette.accent,
                  onPress: () => toggleArchiveArticle(article.id),
                },
              ]}
            >
              <ArticleCard
                article={article}
                feed={feedById.get(article.feedId)}
                onPress={() => onOpenArticle(article.id)}
                onToggleStar={() => {
                  moveArticleToTrash(article.id);
                  showToast(t('saved.trashMoved'));
                }}
              />
            </SwipeableRow>
          </View>
        );
      }}
      ItemSeparatorComponent={() => <View style={{ height: space.sm + 2 }} />}
      ListEmptyComponent={
        tab === 'trash' ? (
          <EmptyState
            glyph="🗑"
            title={t('saved.trashEmpty')}
            description={t('saved.trashEmptyDesc')}
          />
        ) : view === 'archived' ? (
          <EmptyState
            glyph="📦"
            title={t('saved.emptyArchived')}
            description={t('saved.emptyArchivedDesc')}
          />
        ) : tab === 'notes' ? (
          <EmptyState
            glyph="✎"
            title={t('saved.emptyNotes')}
            description={t('saved.emptyNotesDesc')}
          />
        ) : (
          <EmptyState
            glyph="★"
            title={t('saved.emptyStarred')}
            description={t('saved.emptyStarredDesc')}
            actionLabel={t('saved.goTimeline')}
            onAction={onGoTimeline}
          />
        )
      }
    />
      {catPickerNoteId ? (
        <Modal transparent animationType="fade" onRequestClose={() => setCatPickerNoteId(null)}>
          <Pressable style={styles.pickerOverlay} onPress={() => setCatPickerNoteId(null)}>
            <Pressable
              style={[styles.pickerSheet, { backgroundColor: palette.surface }]}
              onPress={() => undefined}
            >
              <Text style={[styles.pickerTitle, { color: palette.text }]}>
                {t('saved.setCategory')}
              </Text>
              <Pressable
                style={[styles.pickerOption, { backgroundColor: palette.surfaceAlt }]}
                onPress={() => {
                  setNoteCategory(catPickerNoteId, null);
                  setCatPickerNoteId(null);
                }}
              >
                <Ionicons name="close-circle-outline" size={15} color={palette.textFaint} />
                <Text style={[styles.pickerOptionText, { color: palette.text }]}>
                  {t('saved.noCategory')}
                </Text>
              </Pressable>
              {noteCategories.map((c) => (
                <View
                  key={c.id}
                  style={[styles.pickerOption, { backgroundColor: palette.surfaceAlt }]}
                >
                  <Pressable
                    style={styles.pickerOptionMain}
                    onPress={() => {
                      setNoteCategory(catPickerNoteId, c.id);
                      setCatPickerNoteId(null);
                    }}
                  >
                    <Ionicons name="pricetag-outline" size={15} color={palette.accent} />
                    <Text style={[styles.pickerOptionText, { color: palette.text }]}>{c.name}</Text>
                  </Pressable>
                  <Pressable
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={t('saved.categoryDelete')}
                    onPress={() => {
                      Alert.alert(
                        t('saved.categoryDelete'),
                        c.name,
                        [
                          { text: t('saved.clearTrashCancel'), style: 'cancel' },
                          {
                            text: t('saved.categoryDelete'),
                            style: 'destructive',
                            onPress: () => {
                              removeNoteCategory(c.id);
                              if (catFilter === c.id) setCatFilter(null);
                            },
                          },
                        ]
                      );
                    }}
                  >
                    <Ionicons name="trash-outline" size={15} color={palette.danger} />
                  </Pressable>
                </View>
              ))}
              <View style={styles.pickerNewRow}>
                <TextInput
                  value={newCatName}
                  onChangeText={setNewCatName}
                  placeholder={t('saved.categoryPlaceholder')}
                  placeholderTextColor={palette.textFaint}
                  style={[
                    styles.pickerNewInput,
                    { backgroundColor: palette.surfaceAlt, color: palette.text },
                  ]}
                />
                <Pressable
                  style={[styles.pickerNewBtn, { backgroundColor: palette.accent }]}
                  onPress={() => {
                    const id = addNoteCategory(newCatName);
                    if (id && catPickerNoteId) {
                      setNoteCategory(catPickerNoteId, id);
                      showToast(t('saved.categoryCreated'));
                    }
                    setNewCatName('');
                    setCatPickerNoteId(null);
                  }}
                >
                  <Text style={{ color: palette.surface, fontSize: 12, fontWeight: '700' }}>
                    {t('saved.newCategory')}
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </>
  );
}

/** 分类 chip：可选中筛选 */
function CatChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const { palette } = useStore();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.catChip,
        {
          backgroundColor: active ? palette.accentSoft : palette.surface,
          borderColor: active ? palette.accent : palette.border,
        },
      ]}
    >
      <Text
        style={{
          color: active ? palette.accent : palette.textMuted,
          fontSize: 12,
          fontWeight: active ? '700' : '500',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** 回收站单行：类型标识 + 内容 + 恢复/彻底删除 */
function TrashRow({ item }: { item: TrashItem }) {
  const { palette, restoreTrash, purgeTrash, showToast } = useStore();
  const { t } = useI18n();
  const isArticle = item.kind === 'article';
  const title = isArticle ? item.article?.title ?? '' : item.note?.text ?? '';
  const meta = isArticle
    ? item.article?.summary || t('saved.trashKindArticle')
    : `${t('saved.trashKindNote')} · ${item.note?.articleTitle ?? ''}`;

  return (
    <View style={[styles.trashCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={{ flex: 1, gap: 3 }}>
        <View style={styles.trashTitleRow}>
          <Ionicons
            name={isArticle ? 'star-outline' : 'create-outline'}
            size={13}
            color={palette.accent}
          />
          <Text numberOfLines={2} style={[styles.trashTitle, { color: palette.text }]}>
            {title}
          </Text>
        </View>
        <Text numberOfLines={1} style={{ color: palette.textMuted, fontSize: 11.5 }}>
          {meta}
        </Text>
        <Text style={{ color: palette.textFaint, fontSize: 10.5 }}>
          {relativeTime(item.deletedAt)}
        </Text>
      </View>
      <View style={styles.trashActions}>
        <Pressable
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('saved.restore')}
          onPress={() => {
            restoreTrash(item.id);
            showToast(t('saved.restoreOk'));
          }}
          style={({ pressed }) => [
            styles.trashBtn,
            { borderColor: palette.border, opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Ionicons name="refresh-outline" size={15} color={palette.accent} />
        </Pressable>
        <Pressable
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('saved.purge')}
          onPress={() => {
            purgeTrash(item.id);
            showToast(t('saved.purgeOk'));
          }}
          style={({ pressed }) => [
            styles.trashBtn,
            { borderColor: palette.border, opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Ionicons name="trash-outline" size={15} color={palette.danger} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardWrap: {
    paddingHorizontal: space.xl,
  },
  noteCard: {
    marginHorizontal: space.xl,
    padding: space.lg,
    borderRadius: radius.lg,
    gap: space.md,
  },
  noteMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  segRow: {
    flexDirection: 'row',
    marginHorizontal: space.xl,
    marginTop: space.md,
    padding: 3,
    borderRadius: radius.pill,
    gap: 4,
  },
  segItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  trashCard: {
    marginHorizontal: space.xl,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  trashTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  trashTitle: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '600',
    flex: 1,
  },
  trashActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  trashBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  headerRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  headerArchiveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  headerArchiveText: {
    fontSize: 12,
    fontWeight: '700',
  },
  headerClearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  headerClearText: {
    fontSize: 12,
    fontWeight: '600',
  },
  catRow: {
    paddingHorizontal: space.xl,
    gap: 8,
    alignItems: 'center',
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  newCatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: space.xl,
    marginTop: space.sm,
  },
  newCatInput: {
    flex: 1,
    height: 36,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    fontSize: 12.5,
  },
  newCatAdd: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  pickerSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: space.lg,
    gap: space.sm,
  },
  pickerTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: space.xs,
  },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.md,
  },
  pickerOptionMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pickerOptionText: {
    fontSize: 13,
  },
  pickerNewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: space.xs,
  },
  pickerNewInput: {
    flex: 1,
    height: 36,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    fontSize: 12.5,
  },
  pickerNewBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
