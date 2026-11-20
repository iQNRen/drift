/**
 * 轻量富文本渲染：把 AI 返回的文本按内容类型优化展示。
 * 支持：
 *  - ```lang ... ``` 代码块（含 JSON）→ 等宽字体 + 深色卡片
 *  - Markdown 图片 ![alt](url) 与裸图片 URL 行 → 渲染图片
 *  - 行内 **加粗**、`行内代码`、[链接](url)
 * 不引入重依赖（完整 Markdown 库过重），按需解析常见语法。
 */
import React from 'react';
import { Image, Linking, StyleSheet, Text, View } from 'react-native';
import { useStore } from '../store';
import { radius } from '../theme';

const CODE_BLOCK = /```(\w*)[ \t]*\n?([\s\S]*?)```/g;
const MD_IMG = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)\s*$/;
const BARE_IMG = /^https?:\/\/\S+\.(?:png|jpe?g|gif|webp)(?:\?.*)?$/i;
const INLINE = /(\*\*[^*]+\*\*|`[^`\n]+`|\[[^\]]+\]\([^)]+\))/;

export function RichText({
  text,
  textColor,
  mutedColor,
  accentColor,
}: {
  text: string;
  textColor: string;
  mutedColor: string;
  accentColor: string;
}) {
  const { palette } = useStore();

  const blocks = splitBlocks(text);

  return (
    <View style={styles.wrap}>
      {blocks.map((block, index) => {
        if (block.type === 'code') {
          return (
            <View
              key={index}
              style={[
                styles.codeBlock,
                { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
              ]}
            >
              {block.lang ? (
                <Text style={[styles.codeLang, { color: mutedColor }]}>{block.lang}</Text>
              ) : null}
              <Text style={[styles.codeText, { color: textColor }]} selectable>
                {block.code.replace(/\n$/, '')}
              </Text>
            </View>
          );
        }

        // 普通段落：逐行渲染，图片行单独出图，其余走行内解析
        const lines = block.text.split('\n');
        const rendered: React.ReactNode[] = [];
        lines.forEach((line, lineIndex) => {
          const trimmed = line.trim();
          const md = trimmed.match(MD_IMG);
          const bare = BARE_IMG.test(trimmed);
          if (md) {
            rendered.push(
              <Image
                key={`img${lineIndex}`}
                source={{ uri: md[2] }}
                style={styles.image}
                resizeMode="cover"
              />
            );
          } else if (bare) {
            rendered.push(
              <Image
                key={`img${lineIndex}`}
                source={{ uri: trimmed }}
                style={styles.image}
                resizeMode="cover"
              />
            );
          } else if (trimmed) {
            rendered.push(
              <Text
                key={`t${lineIndex}`}
                style={[styles.para, { color: textColor }]}
                selectable
              >
                {inlineNodes(line, mutedColor, accentColor)}
              </Text>
            );
          } else {
            rendered.push(<View key={`sp${lineIndex}`} style={{ height: 4 }} />);
          }
        });
        return <View key={index}>{rendered}</View>;
      })}
    </View>
  );
}

function splitBlocks(
  text: string
): ({ type: 'code'; lang: string; code: string } | { type: 'text'; text: string })[] {
  const blocks: ({ type: 'code'; lang: string; code: string } | { type: 'text'; text: string })[] =
    [];
  let last = 0;
  let match: RegExpExecArray | null;
  CODE_BLOCK.lastIndex = 0;
  while ((match = CODE_BLOCK.exec(text))) {
    if (match.index > last) blocks.push({ type: 'text', text: text.slice(last, match.index) });
    blocks.push({ type: 'code', lang: match[1] || '', code: match[2] });
    last = CODE_BLOCK.lastIndex;
  }
  if (last < text.length) blocks.push({ type: 'text', text: text.slice(last) });
  return blocks;
}

function inlineNodes(
  text: string,
  mutedColor: string,
  accentColor: string
): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  INLINE.lastIndex = 0;
  while ((match = INLINE.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    if (token.startsWith('**')) {
      nodes.push(<Text key={nodes.length} style={{ fontWeight: '700' }}>{token.slice(2, -2)}</Text>);
    } else if (token.startsWith('`')) {
      nodes.push(
        <Text key={nodes.length} style={[styles.inlineCode, { color: mutedColor }]}>
          {token.slice(1, -1)}
        </Text>
      );
    } else {
      const link = token.match(/\[([^\]]+)\]\(([^)]+)\)/);
      if (link) {
        nodes.push(
          <Text
            key={nodes.length}
            style={{ color: accentColor, fontWeight: '600' }}
            onPress={() => Linking.openURL(link[2]).catch(() => undefined)}
          >
            {link[1]}
          </Text>
        );
      } else {
        nodes.push(token);
      }
    }
    last = INLINE.lastIndex;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  para: {
    fontSize: 13,
    lineHeight: 20,
    flexShrink: 1,
    ...({ wordBreak: 'break-word' } as any),
  },
  codeBlock: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 3,
  },
  codeLang: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  codeText: {
    fontFamily: 'monospace',
    fontSize: 11.5,
    lineHeight: 17,
  },
  inlineCode: {
    fontFamily: 'monospace',
    fontSize: 12,
    backgroundColor: 'rgba(127,127,127,0.14)',
    paddingHorizontal: 3,
    borderRadius: 4,
  },
  image: {
    width: '100%',
    height: 168,
    borderRadius: radius.md,
    marginVertical: 2,
  },
});
