export function createDockMotion(dock, page) {
  const mobile = matchMedia('(max-width: 760px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let index;
  let pageMotion;

  const cancelPageMotion = () => pageMotion?.cancel();
  reduced.addEventListener('change', cancelPageMotion);
  mobile.addEventListener('change', cancelPageMotion);

  return nextIndex => {
    if (index === nextIndex) return;
    const changing = index !== undefined;
    index = nextIndex;

    if (changing) dock.setAttribute('data-dock-motion', '');
    dock.style.setProperty('--dock-index', index);

    cancelPageMotion();
    if (changing && mobile.matches && !reduced.matches) {
      pageMotion = page.animate?.([{ opacity: .76 }, { opacity: 1 }], {
        duration: 230, easing: 'ease-out'
      });
    }
  };
}
