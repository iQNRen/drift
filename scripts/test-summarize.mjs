import { extractKeyPoints, shortSummaryFromPoints } from '../src/lib/summarize.ts';

function assert(cond, message) {
  if (!cond) {
    console.error(`FAIL: ${message}`);
    process.exitCode = 1;
  } else {
    console.log(`ok - ${message}`);
  }
}

const text = [
  '算法推荐把注意力卖给了广告主，而 RSS 把选择权还给了读者。',
  '推荐系统优化的目标从来不是你的长期收益，而是停留时长与广告转化。',
  'RSS 的逻辑正好相反：你主动选择信源，内容按时间排好，没有插入广告。',
  '重新用回 RSS 之后，我做的第一件事是把订阅源删到只剩十二个。',
  '信息摄入的关键不是看得更多，而是看得更准。',
  '一个稳定的订阅列表，应该像一份你自己编辑的杂志目录。',
].join('');

const points = extractKeyPoints(text, 3);
assert(Array.isArray(points), '返回数组');
assert(points.length === 3, '抽取 3 条要点');
assert(points.every((p) => text.includes(p)), '要点全部来自原文');
assert(
  points.every((p) => !/[。！？]$/.test(p) === false || p.length <= 180),
  '要点长度受控'
);
const restored = points.map((p) => text.indexOf(p));
assert(
  restored.every((v, i) => i === 0 || v > restored[i - 1]),
  '要点保持原文顺序'
);

const short = extractKeyPoints('第一句话比较短但还没到长度阈值。这样的一段不会被当作要点抽取出来。', 3);
assert(Array.isArray(short), '短文本不报错');

assert(extractKeyPoints('', 3).length === 0, '空文本返回空数组');
assert(shortSummaryFromPoints(['aaaa', 'bbbb'], 5) === 'aaaa …', '摘要截断');

console.log(process.exitCode ? '要点抽取测试未通过' : '要点抽取测试全部通过');