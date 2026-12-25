import { tr } from '../../core/i18n.js';
import { questions, spreadTitle } from './catalog.js';

export async function poster(room, qr) {
  const image = new Image();
  image.src = qr;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 840;
  canvas.height = 1200;
  const c = canvas.getContext('2d'), css = getComputedStyle(document.body);
  c.fillStyle = css.getPropertyValue('--bg') || '#211726';
  c.fillRect(0,0,840,1200);
  c.fillStyle = c.strokeStyle = css.getPropertyValue('--gold') || '#e8be92';
  c.strokeRect(28,28,784,1144);
  c.textAlign = 'center';
  c.font = '32px serif';
  c.fillText('A R C A N A   ·   D U E T',420,122);
  c.font = '54px serif';
  c.fillText(tr('双人合盘|Paired tarot'),420,230);
  c.font = '38px serif';
  let y = 350, line = '';
  const text = room.question.text ?? tr(questions[room.question][2]);
  for (const part of text) {
    if (c.measureText(line + part).width > 640) {
      if (y >= 458) { line += '…'; break; }
      c.fillText(line,420,y); line = ''; y += 54;
    }
    line += part;
  }
  c.fillText(line,420,y);
  c.font = '30px serif';
  c.fillText('✦  ' + tr(spreadTitle(room.plan)) + '  ✦',420,550);
  c.imageSmoothingEnabled = false;
  c.drawImage(image,220,615,400,400);
  c.fillText(tr('扫码抽牌，一起揭晓|Scan to draw and reveal together'),420,1100);
  return canvas.toDataURL('image/png');
}
