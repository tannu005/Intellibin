// ===== INTELLIBIN — MAIN JS =====

// Fade-in on scroll
const observer = new IntersectionObserver((entries) => {
  entries.forEach(el => {
    if (el.isIntersecting) { el.target.classList.add('visible'); }
  });
}, { threshold: 0.1 });
document.querySelectorAll('.feature-card, .metric-card, .tech-item, .flow-step, .step, .component-card')
  .forEach(el => { el.classList.add('fade-in'); observer.observe(el); });

// Hamburger menu
const hamburger = document.getElementById('hamburger');
if (hamburger) {
  hamburger.addEventListener('click', () => {
    const links = document.querySelector('.nav-links');
    if (links) {
      links.style.display = links.style.display === 'flex' ? 'none' : 'flex';
      links.style.flexDirection = 'column';
      links.style.position = 'absolute';
      links.style.top = '64px'; links.style.left = '0'; links.style.right = '0';
      links.style.background = 'var(--bg2)';
      links.style.padding = '1rem 2rem';
      links.style.borderBottom = '1px solid var(--border)';
    }
  });
}

// Hero bin fill animation
const heroFill = document.getElementById('heroFill');
const heroLid = document.getElementById('heroLid');
if (heroFill && heroLid) {
  const levels = [62, 45, 78, 55, 91, 38, 62];
  let idx = 0;
  setInterval(() => {
    idx = (idx + 1) % levels.length;
    const lvl = levels[idx];
    heroFill.style.height = lvl + '%';
    heroFill.querySelector('.fill-pct').textContent = lvl + '%';
    heroFill.style.background = lvl > 80
      ? 'linear-gradient(180deg,#ff4757,#cc3a46)'
      : lvl > 60
        ? 'linear-gradient(180deg,#ffd32a,#e6bb20)'
        : 'linear-gradient(180deg,#00e5a0,#00c484)';
    // Open lid when something is thrown in
    heroLid.classList.add('open');
    setTimeout(() => heroLid.classList.remove('open'), 1500);
  }, 3000);
}

// Active nav link
const currentPage = location.pathname.split('/').pop() || 'index.html';
document.querySelectorAll('.nav-links a').forEach(link => {
  const href = link.getAttribute('href');
  if (href === currentPage) link.classList.add('active');
  else link.classList.remove('active');
});
