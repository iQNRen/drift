import {
  encodeBase64,
  normalizeBaseUrl,
  normalizePath,
  joinUrl,
  parseBackup,
  DEFAULT_WEBDAV,
} from '../src/lib/webdav-core.ts';

function assert(cond, message) {
  if (!cond) {
    console.error(`FAIL: ${message}`);
    process.exitCode = 1;
  } else {
    console.log(`ok - ${message}`);
  }
}

assert(encodeBase64('user:pass') === 'dXNlcjpwYXNz', 'Basic Auth 编码');
assert(encodeBase64('密码') === Buffer.from('密码', 'utf8').toString('base64'), 'UTF-8 中文编码');
assert(encodeBase64('') === '', '空字符串编码');

assert(
  normalizeBaseUrl('dav.jianguoyun.com/dav') === 'https://dav.jianguoyun.com/dav/',
  '裸域名补协议和尾斜杠'
);
assert(
  normalizeBaseUrl('https://dav.example.com/dav///') === 'https://dav.example.com/dav/',
  '清理重复尾斜杠'
);
assert(normalizeBaseUrl('   ') === '', '空地址返回空字符串');

assert(normalizePath('/drift/backup.json') === 'drift/backup.json', '去掉路径前导斜杠');
assert(normalizePath('') === DEFAULT_WEBDAV.path, '空路径回退默认值');

assert(
  joinUrl('https://dav.example.com/dav/', 'drift/backup.json') ===
    'https://dav.example.com/dav/drift/backup.json',
  '拼接备份 URL'
);
assert(
  joinUrl('https://dav.example.com/dav', '我的 备份/backup.json').includes('%E6%88%91'),
  '路径中的中文会被编码'
);

const payload = {
  version: 1,
  app: 'drift',
  exportedAt: 1700000000000,
  feeds: [{ id: 'f1', title: 'A', url: 'https://a.com/feed' }],
  articles: [{ id: 'a1', feedId: 'f1', title: 'T' }],
  themeMode: 'dark',
  readerFont: 'large',
};
const parsed = parseBackup(JSON.stringify(payload));
assert(parsed.feeds.length === 1 && parsed.articles.length === 1, '解析合法备份');
assert(parsed.themeMode === 'dark' && parsed.readerFont === 'large', '保留外观与字号');

const fallback = parseBackup(
  JSON.stringify({ ...payload, themeMode: 'weird', readerFont: 'weird' })
);
assert(fallback.themeMode === 'system', '非法主题回退 system');
assert(fallback.readerFont === 'normal', '非法字号回退 normal');

let failed = false;
try {
  parseBackup('{broken');
} catch {
  failed = true;
}
assert(failed, '非法 JSON 抛出错误');

failed = false;
try {
  parseBackup(JSON.stringify({ version: 2, feeds: [], articles: [] }));
} catch {
  failed = true;
}
assert(failed, '不兼容版本抛出错误');

console.log(process.exitCode ? 'WebDAV 逻辑测试未通过' : 'WebDAV 逻辑测试全部通过');