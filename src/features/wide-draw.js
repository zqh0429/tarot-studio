// Let the media query decide when to show this hint without interrupting navigation.
export function suggestRotation(en) {
  document.getElementById('tiltAdvice').textContent =
    en ? 'Turn sideways for a wider fan' : '横屏可展开更宽的牌扇';
}
