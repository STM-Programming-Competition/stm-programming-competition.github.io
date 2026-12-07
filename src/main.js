import { renderStandings } from './lib/standings.js';
import { initHero } from './lib/hero.js';
import { translations } from './content/locales.js';
import { siteConfig } from './config.js';
import { externalUrl, formatRoute, parseRoute } from './lib/router.js';

const site = document.querySelector('.website');
const $ = (selector) => site.querySelector(selector);
const $$ = (selector) => [...site.querySelectorAll(selector)];
const copyElements = [...document.querySelectorAll('[data-copy]')];
const dialog = $('#entry-dialog');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const storageKey = 'stm-website-language';
let returnFocus = null;
let rememberedTrack = 'a';
let previousRoute = null;

function readLanguage() {
  try {
    return localStorage.getItem(storageKey) === 'zh' ? 'zh' : 'en';
  } catch {
    return 'en';
  }
}

let route = parseRoute(window.location.hash, readLanguage());
const copy = () => translations[route.language];

function rememberLanguage() {
  try { localStorage.setItem(storageKey, route.language); } catch { /* Optional preference only. */ }
}

function animatePage(initial = false) {
  if (reducedMotion.matches || typeof site.animate !== 'function') return;
  const article = $(`[data-screen="${route.page}"]`);
  if (initial && route.page === 'home') {
    ['.hero h1', '.hero-description', '.competition-board', '.hero-actions', '.hero-art']
      .forEach((selector, index) => {
        $(selector).animate([
          { opacity: 0, transform: 'translateY(12px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ], { duration: 360, delay: index * 45, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
      });
  } else {
    article.animate([
      { opacity: 0.5, transform: 'translateY(6px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ], { duration: 180, easing: 'ease-out' });
  }
}

function render() {
  const text = copy();
  const htmlLanguage = route.language === 'zh' ? 'zh-CN' : 'en';
  document.documentElement.lang = htmlLanguage;
  site.lang = htmlLanguage;
  copyElements.forEach((element) => {
    const value = text[element.dataset.copy];
    // The two display headings explicitly allow line breaks; all other copy is plain text.
    if (['rulesTitle', 'aboutTitle'].includes(element.dataset.copy)) {
      element.replaceChildren(...value.split('<br>').flatMap((line, index) =>
        index ? [document.createElement('br'), document.createTextNode(line)] : [document.createTextNode(line)]));
    } else {
      element.textContent = value;
    }
  });
  $$('[data-screen]').forEach((article) => { article.hidden = article.dataset.screen !== route.page; });
  $$('[data-page]').forEach((link) => {
    const target = {
      language: route.language,
      page: link.dataset.page,
      track: link.dataset.track || rememberedTrack,
    };
    link.href = formatRoute(target);
    if (link.closest('.primary-nav') && target.page === route.page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  $$('[data-section]').forEach((link) => {
    link.href = formatRoute({ ...route, page: 'rules', section: link.dataset.section });
    if (route.page === 'rules' && link.dataset.section === (route.section || 'competition')) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  $$('[data-language]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.language === route.language)));
  $$('[data-select-track]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.selectTrack === rememberedTrack)));
  $('.selected-track').textContent = rememberedTrack === 'b' ? text.trackB : text.trackA;
  $('.selected-track-role').textContent = rememberedTrack === 'b' ? text.trackBRole : text.trackARole;
  $('.selected-track-description').textContent = rememberedTrack === 'b' ? text.trackBDescription : text.trackADescription;
  $$('[data-track-rule]').forEach((element) => {
    const key = element.dataset.trackRule;
    const trackKey = rememberedTrack === 'b' ? `vip${key[0].toUpperCase()}${key.slice(1)}` : key;
    element.textContent = text[trackKey];
  });
  $('.primary-nav').setAttribute('aria-label', text.mainNav);
  $('.language').setAttribute('aria-label', text.languageLabel);
  $('.language').dataset.locale = route.language;
  $('.event-brand').setAttribute('aria-label', text.homeLabel);
  $('.top-partners').setAttribute('aria-label', text.partnersLabel);
  for (const picker of $$('.track-picker')) {
    picker.setAttribute('aria-label', text.trackPickerLabel);
    picker.dataset.track = rememberedTrack;
  }
  if (route.page === 'results') renderStandings(rememberedTrack, text);
  $('.rules-navigation').setAttribute('aria-label', route.language === 'en' ? 'On this page' : '本页目录');
  $('.signal-art').setAttribute('aria-label', text.signalArtLabel);
  $('.activity-mark').alt = route.language === 'en' ? 'STM competition logo' : 'STM 活动标识';
  $$('.uestc-mark').forEach((image) => { image.alt = route.language === 'en' ? 'University of Electronic Science and Technology of China' : '电子科技大学'; });
  const pageTitle = text[`pageTitle${route.page[0].toUpperCase()}${route.page.slice(1)}`];
  document.title = `${text.tabEventName} | ${pageTitle}`;
  document.querySelector('meta[name="description"]').content = text.metaDescription;
  $('.screen-reader-status').textContent = text.openedPage + pageTitle;
  if (['upcoming', 'closed'].includes(siteConfig.registrationStatus)) {
    const label = siteConfig.registrationStatus === 'closed' ? text.registrationClosed : text.registrationNotOpen;
    $$('[data-register]').forEach((button) => { button.textContent = label; });
  }
}

function syncRoute({ initial = false } = {}) {
  const next = parseRoute(window.location.hash, route.language);
  if (next.page === 'rules' || next.page === 'results') rememberedTrack = next.track;
  route = next;
  rememberLanguage();
  render();
  $('.primary-nav').classList.remove('open');
  $('[data-menu]').setAttribute('aria-expanded', 'false');
  const pageChanged = previousRoute && previousRoute.page !== route.page;
  const sectionChanged = route.section && (initial || previousRoute?.section !== route.section || pageChanged);
  if (sectionChanged) {
    // Animate only in-page navigation. Fresh deep links and page changes position immediately.
    const behavior = !initial && !pageChanged && !reducedMotion.matches ? 'smooth' : 'instant';
    document.getElementById(route.section)?.scrollIntoView({ block: 'start', behavior });
  } else if (pageChanged) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    $('#main-content').focus({ preventScroll: true });
  }
  if (initial || pageChanged) animatePage(initial);
  previousRoute = { ...route };
}

function navigate(target) {
  const hash = formatRoute(target);
  if (window.location.hash === hash) {
    syncRoute();
    if (target.section) document.getElementById(target.section)?.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    else window.scrollTo({ top: 0, behavior: 'instant' });
  } else {
    window.location.hash = hash;
  }
}

function showEntry(kind, trigger) {
  const text = copy();
  const registration = kind === 'registration';
  const available = !registration || !['upcoming', 'closed'].includes(siteConfig.registrationStatus);
  const url = available ? externalUrl(siteConfig.links[kind === 'registration' ? 'registration' : 'pastProblems'], route.language) : null;
  if (url) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  returnFocus = trigger;
  $('.notice-title').textContent = registration ? text.registrationTitle : text.resourcesTitle;
  $('.notice-text').textContent = registration
    ? siteConfig.registrationStatus === 'closed' ? text.registrationClosed
      : siteConfig.registrationStatus === 'upcoming' ? text.registrationNotOpen : text.registrationPending
    : text.resourcesPending;
  dialog.showModal();
}

site.addEventListener('click', (event) => {
  const pageLink = event.target.closest('a[data-page], a[data-section]');
  if (pageLink && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0) {
    event.preventDefault();
    const target = parseRoute(new URL(pageLink.href).hash, route.language);
    navigate(target);
    return;
  }
  const language = event.target.closest('[data-language]');
  if (language) { navigate({ ...route, language: language.dataset.language, track: rememberedTrack }); return; }
  const track = event.target.closest('[data-select-track]');
  if (track) { navigate({ ...route, track: track.dataset.selectTrack }); return; }
  const menu = event.target.closest('[data-menu]');
  if (menu) {
    const open = $('.primary-nav').classList.toggle('open');
    menu.setAttribute('aria-expanded', String(open));
    return;
  }
  const registration = event.target.closest('[data-register]');
  if (registration) { showEntry('registration', registration); return; }
  const resource = event.target.closest('[data-resource]');
  if (resource) { window.location.href = `./past-problems.html?lang=${route.language}&track=${rememberedTrack === 'b' ? 'vip' : 'ip'}`; return; }
  if (event.target.closest('[data-close]')) dialog.close();
});

dialog.addEventListener('close', () => returnFocus?.focus({ preventScroll: true }));
site.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && $('.primary-nav').classList.contains('open')) {
    $('.primary-nav').classList.remove('open');
    $('[data-menu]').setAttribute('aria-expanded', 'false');
    $('[data-menu]').focus();
  }
});
document.querySelector('.skip-link').addEventListener('click', (event) => {
  event.preventDefault();
  $('#main-content').focus();
  $('#main-content').scrollIntoView({ block: 'start' });
});
window.addEventListener('hashchange', () => syncRoute());
if (!window.location.hash.startsWith('#/')) history.replaceState(null, '', formatRoute(route));
syncRoute({ initial: true });
initHero($('.signal-hero'));

// Language is a two-option selection, not an on/off switch.
$('.language').addEventListener('keydown', (event) => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const language = ['ArrowLeft', 'Home'].includes(event.key) ? 'zh' : 'en';
  navigate({ ...route, language, track: rememberedTrack });
  $(`[data-language="${language}"]`).focus();
});

// Mirror the language selector's keyboard controls while retaining hash navigation.
for (const picker of $$('.track-picker')) picker.addEventListener('keydown', (event) => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const track = ['ArrowLeft', 'Home'].includes(event.key) ? 'a' : 'b';
  navigate({ ...route, track });
  picker.querySelector(`[data-select-track="${track}"]`).focus();
});

/* ==========================================
   SECTION FOLDING
   ========================================== */

// Only target the main sections of each page.
// Do not change nested sections or FAQ details.
const sectionDefinitions = [
  {
    page: "home",
    selector: "section.hero",
    zh: "赛事总览",
    en: "Competition Overview"
  },
  {
    page: "home",
    selector: "section.tracks-section",
    zh: "比赛赛道",
    en: "Competition Tracks"
  },
  {
    page: "home",
    selector: "section.awards-section",
    zh: "奖项信息",
    en: "Awards"
  },
  {
    page: "rules",
    selector: "section#competition",
    zh: "比赛规则",
    en: "Competition Rules"
  },
  {
    page: "rules",
    selector: "section#faq",
    zh: "常见问题",
    en: "FAQ"
  },
  {
    page: "rules",
    selector: "section#past",
    zh: "往届赛题",
    en: "Past Problems"
  },
  {
    page: "about",
    selector: "section.story-section",
    zh: "赛事历程",
    en: "Our Story"
  },
  {
    page: "about",
    selector: "section.team-section",
    zh: "学术支持与组织团队",
    en: "Academic Support & Organising Team"
  },
  {
    page: "home",
    selector: "section.contact-section",
    zh: "联系我们",
    en: "Contact us"
  }
];

// Desktop stays an open prospectus; folding controls exist only on phones.
const mobileSections = window.matchMedia('(max-width: 680px)');
const faqDetails = $$('#faq details');
const mobileFaqState = new Map(faqDetails.map(details => [details, details.open]));
faqDetails.forEach(details => {
  details.addEventListener('toggle', () => {
    if (mobileSections.matches) mobileFaqState.set(details, details.open);
  });
  details.querySelector('summary').addEventListener('click', event => {
    if (!mobileSections.matches) event.preventDefault();
  });
});
const sectionFolds = sectionDefinitions.map((definition, index) => {
  const section = $(`[data-screen="${definition.page}"] > ${definition.selector}`);
  if (!section.id) section.id = `fold-section-${index}`;
  return { definition, section, expanded: true, button: null, animation: null };
});

function finishSectionAnimation(entry) {
  entry.animation?.cancel();
  entry.animation = null;
}

async function setSectionExpanded(entry, expand, animate = true) {
  finishSectionAnimation(entry);
  const { section, button } = entry;
  entry.expanded = expand;
  button?.setAttribute('aria-expanded', String(expand));
  if (button) button.querySelector('.section-fold-symbol').textContent = expand ? '−' : '+';

  if (!animate || reducedMotion.matches || typeof section.animate !== 'function') {
    section.hidden = !expand;
    return;
  }

  section.hidden = false;
  const open = { opacity: 1, clipPath: 'inset(0 0 0 0)' };
  const closed = { opacity: 0, clipPath: 'inset(0 0 100% 0)' };
  const animation = section.animate(expand ? [closed, open] : [open, closed], {
    duration: 300, easing: 'cubic-bezier(.2,.75,.2,1)', fill: 'forwards',
  });
  entry.animation = animation;
  try { await animation.finished; } catch { return; }
  if (entry.animation !== animation) return;
  section.hidden = !expand;
  finishSectionAnimation(entry);
}

function updateSectionFoldLabels() {
  sectionFolds.forEach(({ definition, button }) => {
    if (button) button.querySelector('.section-fold-title').textContent = definition[route.language];
  });
}

function syncSectionFolds() {
  faqDetails.forEach(details => {
    details.open = !mobileSections.matches || mobileFaqState.get(details);
    const summary = details.querySelector('summary');
    if (mobileSections.matches) summary.removeAttribute('tabindex');
    else summary.setAttribute('tabindex', '-1');
  });
  sectionFolds.forEach(entry => {
    const { section, definition } = entry;
    finishSectionAnimation(entry);
    if (!mobileSections.matches) {
      if (entry.button?.contains(document.activeElement)) {
        $('#main-content').focus({ preventScroll: true });
      }
      entry.button?.remove();
      entry.button = null;
      section.classList.remove('section-fold-target');
      section.hidden = false;
      return;
    }
    section.classList.add('section-fold-target');
    if (!entry.button) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'section-fold-toggle';
      button.setAttribute('aria-controls', section.id);
      const title = document.createElement('span');
      title.className = 'section-fold-title';
      title.textContent = definition[route.language];
      const symbol = document.createElement('span');
      symbol.className = 'section-fold-symbol';
      symbol.setAttribute('aria-hidden', 'true');
      button.append(title, symbol);
      button.addEventListener('click', () => setSectionExpanded(entry, !entry.expanded));
      section.before(button);
      entry.button = button;
    }
    setSectionExpanded(entry, entry.expanded, false);
  });
  if (route.page === 'rules' && route.section) openLinkedSection(route.section);
}

function openLinkedSection(sectionId) {
  const entry = sectionFolds.find(item => item.section.id === sectionId);
  if (!mobileSections.matches || !entry || (entry.expanded && !entry.animation)) return false;
  setSectionExpanded(entry, true, false);
  return true;
}

// Open the target before the site's normal navigation positions the viewport.
document.addEventListener('click', event => {
  const link = event.target.closest('a[data-section]');
  if (link) openLinkedSection(link.dataset.section);
}, true);

window.addEventListener('hashchange', () => {
  updateSectionFoldLabels();
  if (route.page === 'rules' && route.section && openLinkedSection(route.section)) {
    document.getElementById(route.section)?.scrollIntoView({
      behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'start',
    });
  }
});
mobileSections.addEventListener('change', syncSectionFolds);
syncSectionFolds();
