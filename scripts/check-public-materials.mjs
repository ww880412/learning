// node scripts/check-public-materials.mjs —— 公开目录不能带学习页制作材料。
import { execFileSync } from 'node:child_process';

const paths = ['lesson.html', 'coverage.json', 'terms.txt'].map(name => ':(glob)**/' + name);
paths.push(':(exclude,glob)**/_private/**');

function check(label, ...options) {
  const files = execFileSync('git', ['ls-files', '-z', ...options, '--', ...paths], {
    cwd: import.meta.dirname + '/..', encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'],
  });
  for (const file of files.split('\0')) {
    if (!file) continue;
    console.error(`发现公开目录制作材料（${label}）：${file}`);
    process.exitCode = 1;
  }
}

// 分开查索引和工作区。未跟踪的制作材料还没进入 Git，但也要在构建后拦住，避免下次发布时误加。
check('Git 已跟踪', '--cached');
check('工作区未跟踪', '--others', '--exclude=_private/', '--exclude=node_modules/');
if (!process.exitCode) console.log('ok（公开目录无制作材料）');
