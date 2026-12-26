// Grid tracks grow with the text. The centre has its own row even with nine words.
// The outer pairs move towards the poles, following the rim of the star chart.
export function placeWords(words) {
  const slots = [
    [3, 3, 19], [2, 2, 11], [4, 11, 20], [2, 11, 21], [4, 1, 11],
    [1, 4, 18], [5, 4, 18], [1, 12, 21], [5, 1, 10],
  ];
  if (words.length >= 8) slots[5] = [1, 5, 12];
  if (words.length >= 9) slots[6] = [5, 10, 17];

  return words.map(({ text, indices }, i) => {
    const [row, start, end] = slots[i];
    const count = indices.length;
    const weight = count / words[0].indices.length;
    // Estimate a comfortable starting size. CSS wraps actual glyphs and sets a floor.
    const units = Array.from(text).reduce((n, ch) => n + (ch.charCodeAt(0) < 128 ? .56 : 1), 0);
    const size = i === 0
      ? Math.max(4.4, Math.min(7.2, 30 / units))
      : Math.max(3.3, Math.min(3.9 + weight * 1.5, 34 / units));
    return { text, count, row, start, end, size };
  });
}
