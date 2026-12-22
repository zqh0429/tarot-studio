import { $, set } from '../../core/dom.js';
import { t } from '../../core/i18n.js';
import { put } from '../../core/storage.js';
import { checkURL, sourceURL, originLabel } from './catalog.js';
export function renderSettings() {
  if (sourceURL)
    $('source').href = sourceURL
      .replace('raw.githubusercontent.com', 'github.com')
      .replace('/main/', '/blob/main/');

  const labels = t().settings;
  set('config', labels.title);
  set('configText', labels.help);
  set('connect', labels.save);
  set('download', labels.download);
  set(
    'source',
    originLabel
      ? labels.count + (originLabel === 'backup' ? labels.backup : originLabel)
      : labels.loading,
  );
}
export function initSettings() {
  $('connect').onclick = () => {
    let u = $('remote')
      .value.trim()
      .replace(
        /^https:\/\/github.com\/([^/]+)\/([^/]+)\/blob\//,
        'https://raw.githubusercontent.com/$1/$2/',
      );
    if (u && !checkURL(u)) return set('cfgErr', t().settings.invalid);
    if (put('deckURL', u)) location.reload();
    else set('cfgErr', t().saveFail);
  };
}
