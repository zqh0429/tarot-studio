import { $ } from '../../core/dom.js';
import { tr } from '../../core/i18n.js';

// Lightweight synchronous facade so the 63 KB astrology & ephemeris module
// stays off the critical startup path until a profile exists or the user interacts.
let cosmos = null;
let loading = null;
let initArgs = null;

function hasSavedProfile() {
  try {
    return Boolean(localStorage.getItem('arcana.birth.v1'));
  } catch {
    return false;
  }
}

async function ensureCosmos() {
  if (loading) return loading;
  loading = import('./cosmos.js')
    .then(async (m) => {
      cosmos = m.Cosmos;
      if (initArgs) await cosmos.init(initArgs);
      return cosmos;
    })
    .catch((error) => {
      loading = null;
      cosmos = null;
      throw error;
    });
  return loading;
}

function renderInvitePlaceholder() {
  const box = $('jointTools');
  if (!box || cosmos) return;
  box.innerHTML = `<button type="button" class="ghost">☽ ${tr('添加星盘，开启联读|Add your chart')} ↗</button>`;
  box.firstChild.onclick = () => {
    initArgs?.navigate('profile', 'birth');
    ensureCosmos().then((c) => {
      if (document.body.dataset.view === 'profile') c.openFromTarot();
    }).catch(() => {}); // The profile view displays the loading error.
  };
}

export const CosmosBridge = {
  init(args) {
    initArgs = args;
    if (hasSavedProfile()) {
      return ensureCosmos();
    }
    renderInvitePlaceholder();
    return Promise.resolve(null);
  },
  ensure: ensureCosmos,
  render() {
    if (cosmos) cosmos.render();
    else renderInvitePlaceholder();
  },
  tools() {
    if (cosmos) cosmos.tools();
    else renderInvitePlaceholder();
  },
  start() {
    cosmos?.start();
  },
  capture() {
    cosmos?.capture();
  },
  reset() {
    cosmos?.reset();
  },
  reference() {
    if (cosmos) cosmos.reference();
    else ensureCosmos().then((c) => c.reference()).catch(() => {});
  },
  spotlight(r) {
    return cosmos ? cosmos.spotlight(r) : '';
  },
  reflection(r) {
    return cosmos ? cosmos.reflection(r) : '';
  },
  hasChart() {
    return Boolean(cosmos?.hasChart?.());
  },
  attachToReading(enable) {
    return cosmos ? cosmos.attachToReading(enable) : Promise.resolve(false);
  },
};
