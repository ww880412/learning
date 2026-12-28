// 构建和检查都按站内相对路径判断学习页，与展示状态无关。
import fs from 'node:fs';
import path from 'node:path';

export function relativePath(href) {
  const file = href?.trim().split(/[?#]/, 1)[0];
  if (!file || /^(?:[a-z][a-z\d+.-]*:|[\\/])/i.test(file)) return null;
  try { return decodeURIComponent(file); } catch { return null; }
}

export function lessonPath(href) {
  const file = relativePath(href);
  return file && /\.html$/i.test(file) && !/-close\.html$/i.test(file) ? file : null;
}

export function siteFile(root, file) {
  const abs = path.resolve(root, file);
  if (!abs.startsWith(root + path.sep) || !fs.statSync(abs, { throwIfNoEntry: false })?.isFile()) return null;
  return fs.realpathSync(abs).startsWith(root + path.sep) ? abs : null;
}
