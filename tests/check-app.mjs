// taskpane.html의 실제 스크립트를 꺼내 문법, 텍스트 처리, 번역 API를 검사한다.
// 실행: NODE_USE_ENV_PROXY=1 node tests/check-app.mjs [--offline]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('taskpane.html', root), 'utf8');
assert.equal(readFileSync(new URL('index.html', root), 'utf8'), html, 'index.html과 taskpane.html이 다름');

const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const sandbox = { exports: {} };
new Function('module', code)(sandbox);      // 문법 오류가 있으면 여기서 예외
const app = sandbox.exports;
console.log('OK  스크립트 문법, index.html 동일');

assert.equal(app.detectDirection('안녕하세요 Outlook 회의입니다'), 'ko-en');
assert.equal(app.detectDirection('Hello team, see 회의'), 'en-ko');
assert.deepEqual(app.splitParagraphs('가나\r\n\r\n\r\n다라\r\n마바'), ['가나', '다라\n마바']);
assert.deepEqual(app.splitSentences('Dr. Lee is here. Version 3.5 works! 좋아요.'),
  ['Dr. Lee is here.', 'Version 3.5 works!', '좋아요.']);
for (const mark of ['-----Original Message-----', '보낸 사람: 팀', 'From: Team', '-- ']) {
  assert.equal(app.cutQuoted('본문\n' + mark + '\n이전 내용').trim(), '본문', mark);
}
const long = '회의 일정을 공유드립니다. '.repeat(300) + '가'.repeat(3000);
const chunks = app.chunkParagraph(long, 1200);
assert.ok(chunks.every((chunk) => chunk.length <= 1200));
assert.equal(chunks.join('').replace(/\s/g, ''), long.replace(/\s/g, ''));
assert.throws(() => app.parseMyMemory({ responseStatus: '429', responseData: { translatedText: 'x' } }));
assert.throws(() => app.parseMyMemory({ responseStatus: 200, responseData: { translatedText: 'MYMEMORY WARNING: LIMIT' } }));
console.log('OK  감지, 문단/문장 분리, 인용 제외, 긴 글 분할, 오류 판별');

if (!process.argv.includes('--offline')) {
  const cases = [
    ['ko-en', '회의 일정을 공유드립니다. 금요일까지 확인 부탁드립니다.', /[A-Za-z]/],
    ['en-ko', 'Thank you for joining today. Please review the draft by Friday.', /[가-힣]/],
  ];
  for (const [direction, text, expected] of cases) {
    const pairs = await app.viaGoogle(text, direction);
    console.log('Google', direction, JSON.stringify(pairs, null, 1));
    assert.ok(pairs.length >= 2 && pairs.every((pair) => expected.test(pair.target)));
  }
  console.log('OK  Google ko→en, en→ko 문장 쌍');
  try {
    console.log('MyMemory', JSON.stringify(await app.viaMyMemory(cases[1][1], 'en-ko')));
    console.log('OK  MyMemory 대체 번역');
  } catch (error) {
    console.log('경고 MyMemory 실패 (일일 한도일 수 있음):', error.message);
  }
}
