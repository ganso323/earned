// Chooses day or night colors. The colors themselves are in styles.css.

const phoneIsDark = matchMedia('(prefers-color-scheme: dark)');
let choice = 'auto';

// 'auto' follows the phone's own light or dark setting.
export function applyTheme(newChoice = choice) {
  choice = newChoice;
  const isNight = choice === 'night' || (choice === 'auto' && phoneIsDark.matches);
  document.documentElement.dataset.theme = isNight ? 'night' : 'day';
  // Colors the strip behind the phone's clock and battery.
  const page = getComputedStyle(document.documentElement).getPropertyValue('--page').trim();
  document.querySelector('meta[name="theme-color"]').content = page;
}

phoneIsDark.addEventListener('change', () => applyTheme());
