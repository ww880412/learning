// node scripts/check-site-size.mjs —— 统计工作区文件字节数，不跟随软链接。
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_LIMIT_MB = 950;
const requested = Number(process.env.SITE_SIZE_LIMIT_MB || DEFAULT_LIMIT_MB);
if (!Number.isFinite(requested) || requested <= 0) {
  console.error('SITE_SIZE_LIMIT_MB 必须是正数');
  process.exit(1);
}
const limit = Math.min(requested, DEFAULT_LIMIT_MB);

function bytes(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git') continue; // 普通仓库是目录，worktree 中是文件
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) total += bytes(file);
    else if (entry.isFile()) total += fs.statSync(file).size;
  }
  return total;
}

const size = bytes(path.resolve(import.meta.dirname, '..')) / (1024 ** 2);
console.log(`工作区站点体积（不含 .git）：${size.toFixed(2)} MB，必须小于 ${limit} MB`);
if (size >= limit) {
  console.error('站点体积达到或超出预算');
  process.exitCode = 1;
}
