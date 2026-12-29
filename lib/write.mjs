import fs from 'node:fs';
import path from 'node:path';

// 只暂存内容有变化的文件，全部校验和渲染成功后再统一落盘。
export function createWriter(ROOT) {
  const pending = new Map();
  let skipped = 0;

  function stage(file, content) {
    const dest = path.join(ROOT, file);
    const bytes = Buffer.from(content);
    if (fs.existsSync(dest) && fs.readFileSync(dest).equals(bytes)) {
      skipped++;
      return;
    }
    pending.set(dest, bytes);
  }

  function flush(digests) {
    const digestDir = path.join(ROOT, 'data', 'digest');
    const keep = new Set(digests.map(x => x.date + '.json'));
    fs.mkdirSync(digestDir, { recursive: true });
    for (const file of fs.readdirSync(digestDir)) {
      if (/^\d{4}-\d\d-\d\d\.json$/.test(file) && !keep.has(file)) {
        fs.rmSync(path.join(digestDir, file));
      }
    }

    for (const [dest, bytes] of pending) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, bytes);
    }
    console.log(`写入 ${pending.size} 个，跳过 ${skipped} 个（内容未变）`);
  }

  return { stage, flush };
}
