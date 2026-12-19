/**
 * Client-side error reporter — sends JS errors to Iris Dashboard.
 * Drop in /public/ of each venture + add <script src="/error-reporter.js"></script> before app.js.
 *
 * Config: set data-endpoint on the script tag, or defaults to https://dash.irisdigital.tech/api/logs/client
 */
(function () {
  'use strict';

  var script = document.currentScript;
  var endpoint = (script && script.getAttribute('data-endpoint')) ||
    'https://dash.irisdigital.tech/api/logs/client';

  var sent = {};
  var MAX_PER_TYPE = 10;
  var counts = { error: 0, rejection: 0, csp: 0, resource: 0 };

  // Allowlist : on ne reporte qu'une erreur dont l'origine est démontrablement la nôtre.
  // Le stack est la source de vérité quand il existe — il liste les vraies frames d'exécution.
  // Le filename peut être trompeusement l'URL du document hôte quand une extension exécute
  // eval() dans le contexte page (signature injFunc / <anonymous>) : on ne s'y fie qu'en
  // l'absence de stack. Pas de blacklist par pattern, règle structurelle unique.
  function isFromOurOrigin(filename, stack) {
    var origin = location.origin;
    if (stack) return stack.indexOf(origin) !== -1;
    if (filename) return filename.indexOf(origin) === 0;
    return false;
  }

  function describeReason(reason) {
    if (reason == null) return 'Unknown rejection';
    if (typeof reason === 'string') return reason;
    if (reason.message) return reason.message;
    try { return JSON.stringify(reason); } catch (e) { return String(reason); }
  }

  function send(type, payload) {
    if (counts[type] >= MAX_PER_TYPE) return;

    var key = type + '|' + payload.m + '|' + (payload.s || '') + '|' + (payload.l || '');
    if (sent[key]) return;
    sent[key] = true;
    counts[type]++;

    payload.t = type;
    payload.h = location.hostname;
    payload.p = location.pathname;

    try {
      navigator.sendBeacon(
        endpoint,
        new Blob([JSON.stringify(payload)], { type: 'text/plain' })
      );
    } catch (e) { /* silent */ }
  }

  window.addEventListener('error', function (e) {
    var filename = e.filename || '';
    var stack = (e.error && e.error.stack) || '';
    var message = e.message || '';

    // Cross-origin masqué par le navigateur (CORS) : message générique "Script error.", inutile.
    if (message === 'Script error.') return;
    if (!isFromOurOrigin(filename, stack)) return;

    send('error', {
      m: (message || 'Unknown error').slice(0, 512),
      s: filename || null,
      l: e.lineno || null,
      c: e.colno || null,
      k: stack ? stack.slice(0, 1024) : null
    });
  });

  // Échec de chargement d'une ressource : l'event est dispatché sur l'élément et ne bouillonne
  // pas — seule la phase capture au niveau window le voit, d'où ce second listener. Sans lui un
  // <script src> bloqué (bloqueur de contenu, proxy, réseau) est muet : on ne recevait que le
  // « X is not defined » en aval, indistinguable d'un global capturé par une extension (#3861).
  // Script et stylesheet seulement : leur échec casse la page. Une <img> manquante est
  // cosmétique et le dashboard loge tout client en level 'high' — ce serait du bruit.
  var RESOURCE_URL_ATTR = { SCRIPT: 'src', LINK: 'href' };

  // Un <link> n'est pas toujours une feuille de style. Le préchargement d'une police
  // (rel=preload as=font) échoue sur chaque page chez un visiteur qui bloque les polices web
  // (mode Isolement d'Apple, bloqueur de polices) : la page s'affiche avec la police de
  // secours, rien n'est cassé (#5139 à #5144, 18/12/2026). On ne garde que la feuille de style
  // et le préchargement d'un script ou d'une feuille de style : un rel=preload as=style que
  // onload bascule en stylesheet n'a aucune autre balise pour signaler son échec.
  function linkBreaksPage(el) {
    var rel = ' ' + String(el.getAttribute('rel') || '').toLowerCase().replace(/\s+/g, ' ') + ' ';
    if (rel.indexOf(' stylesheet ') !== -1 || rel.indexOf(' modulepreload ') !== -1) return true;
    if (rel.indexOf(' preload ') === -1) return false;
    var as = String(el.getAttribute('as') || '').toLowerCase();
    return as === 'script' || as === 'style';
  }

  window.addEventListener('error', function (e) {
    var el = e.target;
    // Les erreurs JS ciblent window : déjà traitées par le listener ci-dessus.
    if (!el || el === window || !el.tagName) return;

    var attr = RESOURCE_URL_ATTR[el.tagName];
    if (!attr) return;
    if (el.tagName === 'LINK' && !linkBreaksPage(el)) return;

    // Même règle d'origine que le reste : une ressource tierce qui échoue n'est pas notre bug.
    var url = el[attr] || '';
    if (url.indexOf(location.origin) !== 0) return;

    send('resource', {
      m: ('Failed to load ' + el.tagName.toLowerCase() + ': ' + url.slice(location.origin.length)).slice(0, 512),
      s: url,
      l: null,
      c: null,
      k: null
    });
  }, true);

  window.addEventListener('unhandledrejection', function (e) {
    var reason = e.reason;
    var stack = (reason && reason.stack) || '';

    if (!isFromOurOrigin(null, stack)) return;

    send('rejection', {
      m: describeReason(reason).slice(0, 512),
      s: null,
      l: null,
      c: null,
      k: stack ? stack.slice(0, 1024) : null
    });
  });

  document.addEventListener('securitypolicyviolation', function (e) {
    var sourceFile = e.sourceFile || '';

    // Filtre par origine : violation reportée uniquement si sourceFile pointe vers notre
    // origin. Couvre les ressources/iframes cross-origin et les extensions dont le code
    // porte un sourceFile vide ou chrome-extension://. NE filtre PAS l'injection d'un
    // <style>/<script> inline directement dans le DOM (sourceFile = URL du document, sans
    // n° de ligne) : ce cas est écarté en aval côté dashboard (client-log-filter.js →
    // isThirdPartyInjection), pour éviter un re-déploiement de toutes les ventures.
    if (!isFromOurOrigin(sourceFile, '')) return;

    send('csp', {
      m: ('CSP ' + (e.violatedDirective || '?') + ' blocked ' + (e.blockedURI || 'inline')).slice(0, 512),
      s: sourceFile || null,
      l: e.lineNumber || null,
      c: e.columnNumber || null,
      k: e.sample ? e.sample.slice(0, 200) : null
    });
  });
})();

/**
 * Polyfill NodeList.prototype.forEach — moteurs anciens (vieux navigateurs, bots
 * d'indexation) ou querySelectorAll() ne renvoie pas un NodeList iterable via
 * .forEach(). Loge ici car error-reporter.js est charge en premier sur toutes les
 * pages, avant les scripts applicatifs : garantit l'API sans fichier supplementaire.
 */
(function () {
  'use strict';
  if (window.NodeList && NodeList.prototype && !NodeList.prototype.forEach) {
    NodeList.prototype.forEach = Array.prototype.forEach;
  }
})();
