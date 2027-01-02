// 旧卡沿用首条原帖的地址，保证收藏链接不变。
export function cardAnchor(card) {
  return card.id ?? 'post-' + card.sources[0].url.split('/').pop();
}
