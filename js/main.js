function main() {
  // --- Slide menu panel ---
  var menuBtn = document.getElementById('menuBtn');
  var menuPanel = document.getElementById('menuPanel');
  var menuClose = document.getElementById('menuClose');
  var menuScrim = document.getElementById('menuScrim');

  function openMenu() {
    menuPanel.classList.add('is-open');
    menuScrim.classList.add('is-open');
    menuBtn.setAttribute('aria-expanded', 'true');
    // .nav__mark (the name) and .project-hero__title (project/category
    // pages' docking title) both sit above the menu panel in z-index on
    // purpose — the docking title needs to slide over the nav as it
    // lands, and the name needs to stay above the scrim — but that also
    // means they visibly bled through the (semi-transparent) panel while
    // it's open. Slid off with the panel instead, opposite direction from
    // how it slides in, so it reads as being pushed off-screen by it;
    // reversing the class brings both back the same way. Pure CSS
    // (body.is-menu-open in style.css) so it can't fight the docking
    // title's own scroll-driven transform, which is set directly on the
    // title element itself, not this wrapper.
    document.body.classList.add('is-menu-open');
  }
  function closeMenu() {
    menuPanel.classList.remove('is-open');
    menuScrim.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('is-menu-open');
  }

  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      if (menuPanel.classList.contains('is-open')) closeMenu(); else openMenu();
    });
  }
  if (menuClose) menuClose.addEventListener('click', closeMenu);
  if (menuScrim) menuScrim.addEventListener('click', closeMenu);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeMenu();
  });
  if (menuPanel) {
    menuPanel.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', closeMenu);
    });
  }

  // --- Language toggle (DE/EN) ---
  var langButtons = document.querySelectorAll('[data-set-lang]');
  var langToggleTrack = document.querySelector('.lang-toggle');
  // Anton (the headline font) sets ä/ö/ü's diaeresis dots very close to
  // cap-height — at the deliberately tight, sub-1em line-heights used for
  // big titles, those dots can crowd into or clip against the line above
  // once a title wraps to 2+ lines. Rather than loosening every title's
  // spacing (losing the tight look titles without umlauts are tuned for),
  // only the titles that actually contain one get the extra room, and
  // only for whichever language is currently showing — re-run on every
  // applyLang() call, which already covers every point a title's text can
  // change (initial load, language toggle, dynamically discovered project
  // tiles).
  var UMLAUT_TITLE_SELECTOR = '.display, .tile__title, .project-hero__title, .stack__title, .page-hero__title';
  var UMLAUT_RE = /[äöüÄÖÜ]/;
  function updateUmlautSpacing(lang) {
    document.querySelectorAll(UMLAUT_TITLE_SELECTOR).forEach(function (el) {
      var langSpan = el.querySelector('[data-lang="' + lang + '"]');
      var text = langSpan ? langSpan.textContent : el.textContent;
      el.classList.toggle('has-umlaut', UMLAUT_RE.test(text));
    });
  }

  // The inline bootstrap script in <head> (see any page's own source)
  // already sets document.title once, synchronously, before first paint,
  // reading the same data-title-de/en pair off the <title> element itself
  // -- avoids a flash of the German tab title on a stored 'en' visit. This
  // just keeps it in sync on every later toggle; storing both languages as
  // attributes (rather than reading the element's own current text back)
  // is what lets it flip back and forth indefinitely without ever losing
  // the original German title once document.title has overwritten it once.
  var titleEl = document.querySelector('title[data-title-de]');
  function applyLang(lang) {
    document.documentElement.setAttribute('data-lang', lang);
    document.documentElement.setAttribute('lang', lang);
    langButtons.forEach(function (btn) {
      btn.setAttribute('data-active', String(btn.getAttribute('data-set-lang') === lang));
    });
    if (langToggleTrack) langToggleTrack.classList.toggle('lang-toggle--en', lang === 'en');
    if (titleEl) {
      var t = titleEl.getAttribute('data-title-' + lang) || titleEl.getAttribute('data-title-de');
      if (t) document.title = t;
    }
    // Placeholder text can't use the [data-lang] dual-span/CSS-toggle
    // trick everything else on the site uses -- it's an attribute, not
    // element content -- so it's kept in data-placeholder-de/-en instead
    // and copied into the real placeholder attribute here, same as the
    // title above.
    document.querySelectorAll('[data-placeholder-de]').forEach(function (el) {
      var p = el.getAttribute('data-placeholder-' + lang) || el.getAttribute('data-placeholder-de');
      if (p) el.setAttribute('placeholder', p);
    });
    updateUmlautSpacing(lang);
  }
  // Both buttons together fill the entire track (see .lang-toggle button
  // in style.css), so whichever one a click actually lands on shouldn't
  // matter -- always flip to the opposite of the current language rather
  // than setting this button's own data-set-lang value, otherwise a click
  // on the half the thumb already sits over (i.e. the already-active
  // language) was a silent no-op and the control only ever seemed to
  // respond on its other half.
  langButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var lang = document.documentElement.getAttribute('lang') === 'de' ? 'en' : 'de';
      localStorage.setItem('lang', lang);
      applyLang(lang);
    });
  });
  applyLang(document.documentElement.getAttribute('data-lang') || 'de');

  // --- Footer year ---
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // --- Deterministic, gap-free 2-column tile placement. ---
  // CSS grid-auto-flow:dense can't be trusted here: with several
  // row-spanning "tall" tiles in the mix it can strand an empty cell
  // anywhere in the grid, not just at the end. So instead of letting the
  // browser auto-place tiles, we compute each tile's column/row ourselves
  // with a simple shortest-column-first (masonry) rule, which by
  // construction never leaves a hole — the shorter column always receives
  // the next tile, so any gap is always filled a step later. A full-width
  // tile realigns both columns to the same row. Only a single row can ever
  // remain short at the very end, which we close explicitly.
  function layoutTilesGapFree(tiles, opts) {
    opts = opts || {};
    if (!tiles.length) return;
    // Below the 2-column breakpoint the grid is a single full-width
    // column (see the matching media query in style.css, also covering a
    // phone in landscape — often wider than 760px, but still meant to get
    // the single-column mobile layout, not the desktop grid) — setting an
    // explicit grid-column here would make the browser create a 2nd
    // implicit column regardless, breaking that. So there just clear any
    // leftover placement and leave tiles to the normal single-column
    // flow; there's no 2-column gap to prevent there anyway.
    var twoCol = !window.matchMedia('(max-width: 760px), (max-height: 600px) and (orientation: landscape)').matches;
    if (!twoCol) {
      tiles.forEach(function (tile) {
        tile.classList.remove('tile--tall', 'tile--full');
        tile.style.gridColumn = '';
        tile.style.gridRow = '';
      });
      return;
    }
    var colTop = [1, 1];
    var placed = [];

    // Bring the shorter column level with the taller one by stretching its
    // last (single-column) tile down — used both before a full-width tile
    // jumps in and once more at the very end, so no column is ever left
    // with an abandoned cell behind a tile that already moved past it.
    function markSpan(tile, span) {
      tile.classList.remove('tile--tall', 'tile--portrait');
      if (span === 2) tile.classList.add('tile--tall');
      else if (span >= 3) tile.classList.add('tile--portrait');
    }

    function closeGap() {
      while (colTop[0] !== colTop[1]) {
        var shortCol = colTop[0] < colTop[1] ? 0 : 1;
        var bottomTile = null;
        for (var j = placed.length - 1; j >= 0; j--) {
          if (placed[j].col === shortCol && placed[j].colSpan === 1) { bottomTile = placed[j]; break; }
        }
        if (!bottomTile) break;
        bottomTile.rowSpan += 1;
        bottomTile.tile.style.gridRow = bottomTile.row + ' / span ' + bottomTile.rowSpan;
        markSpan(bottomTile.tile, bottomTile.rowSpan);
        colTop[shortCol] += 1;
      }
    }

    tiles.forEach(function (tile, i) {
      var forceFull = opts.preserveFull && tile.classList.contains('tile--full');
      // A tile can arrive with an explicit row-span request (1/2/3) via
      // data-row-span — set from the photo's own orientation (landscape/
      // square/portrait) so the tile's shape actually matches what's
      // inside it, instead of every tile getting a random shape. Falls
      // back to the old random/preserve behaviour when no orientation
      // info is available (e.g. the hand-authored homepage grid).
      var requestedSpan = tile.getAttribute('data-row-span');
      var forceTall = opts.preserveTall && tile.classList.contains('tile--tall');
      tile.classList.remove('tile--tall', 'tile--portrait', 'tile--full');
      tile.style.gridColumn = '';
      tile.style.gridRow = '';
      var isLast = i === tiles.length - 1;

      if (forceFull) {
        closeGap();
        var row = colTop[0];
        tile.style.gridColumn = '1 / span 2';
        tile.style.gridRow = row + ' / span 1';
        tile.classList.add('tile--full');
        colTop[0] = colTop[1] = row + 1;
        placed.push({ tile: tile, col: 0, colSpan: 2, row: row, rowSpan: 1 });
        return;
      }

      var col = colTop[0] <= colTop[1] ? 0 : 1;
      var span;
      if (requestedSpan) {
        span = Math.max(1, Math.min(3, parseInt(requestedSpan, 10) || 1));
      } else {
        var tall = forceTall || (opts.randomTall && !isLast && Math.random() < 0.32);
        span = tall ? 2 : 1;
      }
      var row = colTop[col];
      tile.style.gridColumn = (col + 1) + ' / span 1';
      tile.style.gridRow = row + ' / span ' + span;
      markSpan(tile, span);
      placed.push({ tile: tile, col: col, colSpan: 1, row: row, rowSpan: span });
      colTop[col] += span;
    });

    closeGap();
  }

  // Category-listing pages (e.g. Möbel & Beleuchtung): order stays as
  // written in the HTML; which tiles render tall is randomized, but an
  // authored full-width tile (e.g. a closing banner) stays full-width.
  document.querySelectorAll('.tile-grid--projects:not([data-fixed-layout])').forEach(function (grid) {
    var tiles = Array.prototype.slice.call(grid.querySelectorAll(':scope > .tile'));
    if (tiles.length < 3) return;
    layoutTilesGapFree(tiles, { randomTall: true, preserveFull: true });
  });

  // Homepage category grid: sizes are hand-picked in the HTML, not
  // randomized — but still run through the same gap-free placement so a
  // future edit (adding/removing a category) can never leave a hole.
  document.querySelectorAll('#categories > .tile-grid').forEach(function (grid) {
    var tiles = Array.prototype.slice.call(grid.querySelectorAll(':scope > .tile'));
    layoutTilesGapFree(tiles, { preserveTall: true, preserveFull: true });
  });

  // --- Photo formats: try these extensions in order for any photo slot,
  // so it doesn't matter whether a file was exported as .jpg, .png, etc. ---
  // Tiered: try the extensions people actually export in (lowercase
  // jpg/png/webp) first, and only escalate to the uncommon-casing
  // fallbacks if none of those exist. Tried within a tier at once instead
  // of one after another — a fully sequential chain means a .png file
  // pays for a failed jpg round-trip first — but NOT all 8 at once either:
  // with up to 24 numbered gallery slots each firing a full set, that was
  // 192 simultaneous image requests fighting over the browser's ~6
  // concurrent-connections-per-host limit, which is what actually caused
  // the multi-second placeholder flash (not the probing logic itself).
  // Two small tiers keep the common case (tier 1 hits) fast while capping
  // how many requests pile up when a slot genuinely has nothing in it.
  var PHOTO_EXTS_PRIMARY = ['jpg', 'png', 'webp'];
  var PHOTO_EXTS_FALLBACK = ['JPG', 'jpeg', 'JPEG', 'PNG', 'WEBP'];
  function probeExtSet(baseNoExt, exts) {
    return new Promise(function (resolve) {
      var remaining = exts.length;
      var settled = false;
      exts.forEach(function (ext) {
        var url = baseNoExt + '.' + ext;
        var img = new Image();
        img.onload = function () {
          if (!settled) { settled = true; resolve(url); }
        };
        img.onerror = function () {
          remaining -= 1;
          if (remaining === 0 && !settled) { settled = true; resolve(null); }
        };
        img.src = url;
      });
    });
  }
  function probePhoto(baseNoExt) {
    return probeExtSet(baseNoExt, PHOTO_EXTS_PRIMARY).then(function (url) {
      return url || probeExtSet(baseNoExt, PHOTO_EXTS_FALLBACK);
    });
  }

  // --- Project photo galleries: fully dynamic. Probes numbered files
  // (1, 2, ...) up to a sane cap and builds one tile per photo that
  // actually exists — add or remove a numbered file and the grid
  // grows/shrinks with it, no HTML edit needed. Gaps are just skipped.
  var MAX_GALLERY_PHOTOS = 24;
  // Small sequential batches instead of firing all 24 slots (× up to 8
  // extension guesses each) at once — that was up to ~190 simultaneous
  // image requests for a single gallery, which is what actually caused
  // the multi-second placeholder flash (browsers only run a handful of
  // requests at once per origin; the rest just queue). Stopping once a
  // batch comes back with several consecutive misses in a row also means
  // a typical 5-10 photo gallery finishes after 2-3 small batches instead
  // of always scanning the full range — still tolerant of the occasional
  // gap (a single missing number within a batch doesn't stop the scan),
  // just no longer willing to keep checking indefinitely once photos have
  // clearly run out.
  var GALLERY_BATCH_SIZE = 4;
  var GALLERY_MAX_CONSECUTIVE_MISSES = 4;
  // startIndex lets a caller skip past a photo already claimed elsewhere
  // (photo 1 is the project's hero — see .project-hero-panel below — so
  // the gallery itself only ever needs to scan from photo 2 on).
  function probeGallerySequence(base, startIndex, maxSlots) {
    var results = [];
    var consecutiveMisses = 0;
    var nextIndex = startIndex;
    function nextBatch() {
      if (nextIndex > maxSlots || consecutiveMisses >= GALLERY_MAX_CONSECUTIVE_MISSES) {
        return Promise.resolve(results);
      }
      var batch = [];
      for (var i = 0; i < GALLERY_BATCH_SIZE && nextIndex <= maxSlots; i++, nextIndex++) {
        batch.push(nextIndex);
      }
      return Promise.all(batch.map(function (idx) {
        return probePhoto(base + idx).then(function (url) { return { idx: idx, url: url }; });
      })).then(function (batchResults) {
        batchResults.sort(function (a, b) { return a.idx - b.idx; });
        batchResults.forEach(function (r) {
          results[r.idx] = r.url;
          consecutiveMisses = r.url ? 0 : consecutiveMisses + 1;
        });
        return nextBatch();
      });
    }
    return nextBatch();
  }

  // --- Project photo gallery (photos 2+ — photo 1 is the static hero
  // slot resolved by resolveStaticPhotos below, like any other single
  // photo). Same orientation-aware masonry placement as the category tile
  // grids: each tile's shape (landscape/square/portrait) is read from its
  // own photo before anything renders, instead of a fixed alternating
  // pattern that ignores what's actually in the picture. ---
  var galleryGrids = document.querySelectorAll('.tile-grid--projects[data-fixed-layout]');
  galleryGrids.forEach(function (grid) {
    var base = grid.getAttribute('data-photo-path') || '';
    probeGallerySequence(base, 2, MAX_GALLERY_PHOTOS).then(function (results) {
      var found = [];
      results.forEach(function (url) { if (url) found.push(url); });
      if (!found.length) return; // nothing beyond the hero photo — leave the grid empty
      return Promise.all(found.map(function (url) {
        return getOrientationSpan(url).then(function (span) { return { url: url, span: span }; });
      }));
    }).then(function (resolved) {
      if (!resolved || !resolved.length) return;
      // A single leftover landscape photo spans full width — cropping it
      // to a 2:1 strip via object-fit: cover still shows essentially the
      // whole frame. A square/portrait photo forced into that same wide
      // strip would instead lose most of its height to the crop, so it
      // keeps its own upright shape in one column and leaves the other
      // column blank rather than mangling the photo to fill it.
      if (resolved.length === 1) {
        var only = resolved[0];
        var soleClass = only.span === 1 ? 'tile--full' : (only.span === 2 ? 'tile--tall' : 'tile--portrait');
        grid.innerHTML = '<div class="tile ' + soleClass + '"><div class="tile__media"><img src="' + only.url + '" alt=""></div></div>';
        return;
      }
      var html = resolved.map(function (r) {
        return '<div class="tile" data-row-span="' + r.span + '"><div class="tile__media"><img src="' + r.url + '" alt=""></div></div>';
      }).join('');
      grid.innerHTML = html;
      var tiles = Array.prototype.slice.call(grid.querySelectorAll(':scope > .tile'));
      layoutTilesGapFree(tiles, { preserveFull: true });
    });
  });

  // A single top-level mobil/ folder mirrors every fixed photo slot's own
  // path (mobil/hero.jpg for hero.jpg, mobil/kategorien/mobility/cover.jpg
  // for kategorien/mobility/cover.jpg, and so on) — one place to drop a
  // narrower, purpose-cropped version of a background photo for phones,
  // instead of the same landscape crop everywhere getting cropped further
  // at random by object-fit on a portrait screen. Resolving against
  // location.href (rather than string-prefixing "mobil/" onto the raw
  // attribute) is what makes one flat mirror folder work regardless of how
  // deeply nested the current page's own data-photo path is -- the browser
  // does the same "how many ../ does this page need" math a hand-written
  // prefix would otherwise have to duplicate per page depth. Entirely
  // optional: nothing at the mobil/ path just falls straight through to
  // the normal photo, same as any other missing file on this site.
  // Same query as the mobile layout everywhere else on the site (see the
  // .stack__content/.hero-glass-card media query in style.css) -- must
  // stay in sync with it, not just check width, or a phone in landscape
  // (often wider than 760px, but still switched into the mobile CSS
  // layout via the height/orientation half of this query) ends up in a
  // mismatched state: CSS renders the mobile glass card/shared-photo
  // layout while this only ever probes the desktop photo path underneath
  // it, which for pages that only ever got a mobile photo uploaded (no
  // desktop equivalent exists) resolves to nothing at all -- a plain
  // white background where the mobile photo should be, reported by the
  // owner as "rotate the phone and the photo disappears".
  var MOBILE_PHOTO_MQ = window.matchMedia('(max-width: 760px), (max-height: 600px) and (orientation: landscape)');
  function probePhotoMobileAware(base) {
    if (!MOBILE_PHOTO_MQ.matches) return probePhoto(base);
    var mobileBase = '/mobil' + new URL(base, location.href).pathname;
    return probePhoto(mobileBase).then(function (url) { return url || probePhoto(base); });
  }

  // --- Fixed single photo slots (hero, category covers, listing thumbnails):
  // same format tolerance, applied to a static <img data-photo="path/without/extension">.
  // An optional data-photo-fallback is tried if the primary path has no
  // file — e.g. a project tile prefers its own cover.jpg but falls back to
  // photo 1 automatically when no cover has been added yet.
  function resolveStaticPhotos(root) {
    (root || document).querySelectorAll('img[data-photo]').forEach(function (img) {
      var primary = img.getAttribute('data-photo');
      var fallback = img.getAttribute('data-photo-fallback');
      probePhotoMobileAware(primary).then(function (url) {
        if (url || !fallback) return url;
        return probePhotoMobileAware(fallback);
      }).then(function (url) {
        var ph = img.previousElementSibling;
        if (url) {
          img.src = url;
          if (ph && ph.classList.contains('ph')) ph.style.display = 'none';
        } else {
          img.style.display = 'none';
          // Most .ph placeholders are meant to stay visible on failure --
          // a "photo still needs uploading" hint aimed at the site owner,
          // for a slot that's always expected to have one eventually.
          // data-photo-optional marks the opposite case (Impressum/
          // Datenschutz's mobile background, for instance): no photo is
          // a perfectly normal, possibly permanent state there, not a
          // gap to flag, so the placeholder hides too and the page just
          // shows its own plain background underneath.
          if (ph && ph.classList.contains('ph') && img.hasAttribute('data-photo-optional')) {
            ph.style.display = 'none';
          }
        }
        img.dispatchEvent(new CustomEvent('photoresolved', { detail: { found: !!url } }));
      });
    });
  }
  resolveStaticPhotos();

  // --- Homepage hero carousel --- slide 1 is the static brand hero
  // (untouched, data-photo="hero"), slides 2-5 are fixed showcase
  // projects. Auto-advances, pauses on hover/touch, keyboard- and
  // swipe-operable, crossfades instead of sliding in from the right
  // under prefers-reduced-motion.
  (function () {
    var root = document.getElementById('heroCarousel');
    if (!root) return;
    var slides = Array.prototype.slice.call(root.querySelectorAll(':scope > .hero-carousel__slide'));
    var dots = Array.prototype.slice.call(root.querySelectorAll('.hero-carousel__dot'));
    if (slides.length < 2) return;
    var current = 0;
    var AUTOPLAY_MS = 10000;
    var TRANSITION_MS = 700;
    var timer = null;
    var reduceMotionMq = window.matchMedia('(prefers-reduced-motion: reduce)');

    function setSlideA11y(slide, active) {
      slide.classList.toggle('is-active', active);
      if (active) {
        slide.removeAttribute('aria-hidden');
      } else {
        slide.setAttribute('aria-hidden', 'true');
      }
      slide.querySelectorAll('a, button').forEach(function (el) {
        if (active) el.removeAttribute('tabindex');
        else el.setAttribute('tabindex', '-1');
      });
    }

    function setDot(index) {
      dots.forEach(function (dot, i) {
        var isCurrent = i === index;
        dot.classList.toggle('is-active', isCurrent);
        dot.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
      });
    }

    function goTo(index, direction) {
      if (index === current) return;
      var prevSlide = slides[current];
      var nextSlide = slides[index];
      // A direct dot-jump doesn't say which way it's "going" -- picked here
      // by whichever way round the slide list is shorter, same as a reader
      // would expect (jumping from slide 1 to slide 4 feels like going
      // forward, not three steps back).
      if (!direction) {
        var forwardDist = (index - current + slides.length) % slides.length;
        var backwardDist = (current - index + slides.length) % slides.length;
        direction = forwardDist <= backwardDist ? 'next' : 'prev';
      }

      if (reduceMotionMq.matches) {
        setSlideA11y(prevSlide, false);
        setSlideA11y(nextSlide, true);
      } else {
        nextSlide.classList.add('is-entering');
        nextSlide.classList.toggle('is-entering--reverse', direction === 'prev');
        nextSlide.removeAttribute('aria-hidden');
        nextSlide.querySelectorAll('a, button').forEach(function (el) { el.removeAttribute('tabindex'); });
        // Same double-rAF pattern as attachPhotoReveal()'s reveal() below —
        // a single rAF (or the previous void-offsetWidth reflow trick) isn't
        // reliable here either: the browser can still coalesce the
        // translateX(100%) starting paint and the transition-triggering
        // class change into one frame and skip the animation entirely.
        // Two rAFs guarantee the starting position actually paints first.
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            nextSlide.classList.add('is-entered');
          });
        });
        window.setTimeout(function () {
          setSlideA11y(prevSlide, false);
          nextSlide.classList.remove('is-entering', 'is-entering--reverse', 'is-entered');
          setSlideA11y(nextSlide, true);
        }, TRANSITION_MS);
      }
      setDot(index);
      current = index;
    }

    function next() { goTo((current + 1) % slides.length, 'next'); }
    function prev() { goTo((current - 1 + slides.length) % slides.length, 'prev'); }

    function startAutoplay() {
      stopAutoplay();
      timer = window.setInterval(next, AUTOPLAY_MS);
    }
    function stopAutoplay() {
      if (timer) { window.clearInterval(timer); timer = null; }
    }

    dots.forEach(function (dot, i) {
      dot.addEventListener('click', function () { goTo(i); startAutoplay(); });
    });

    root.addEventListener('mouseenter', stopAutoplay);
    root.addEventListener('mouseleave', startAutoplay);
    root.addEventListener('focusin', stopAutoplay);
    root.addEventListener('focusout', startAutoplay);

    root.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); next(); startAutoplay(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); startAutoplay(); }
    });

    var touchStartX = null;
    root.addEventListener('touchstart', function (e) {
      touchStartX = e.touches[0].clientX;
      stopAutoplay();
    }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (touchStartX !== null) {
        var deltaX = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(deltaX) > 40) {
          if (deltaX < 0) next(); else prev();
        }
        touchStartX = null;
      }
      startAutoplay();
    });

    var prevBtn = root.querySelector('[data-carousel-prev]');
    var nextBtn = root.querySelector('[data-carousel-next]');
    if (prevBtn) prevBtn.addEventListener('click', function () { prev(); startAutoplay(); });
    if (nextBtn) nextBtn.addEventListener('click', function () { next(); startAutoplay(); });

    // Trackpad two-finger swipe / Magic Mouse horizontal swipe both fire as
    // wheel events with deltaX. A lock blocks re-firing on every one of the
    // many wheel events a single physical swipe produces, and preventDefault
    // stops the browser's own horizontal-scroll/back-forward gesture from
    // also triggering.
    var wheelLocked = false;
    root.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 30) return;
      e.preventDefault();
      if (wheelLocked) return;
      wheelLocked = true;
      if (e.deltaX > 0) next(); else prev();
      startAutoplay();
      window.setTimeout(function () { wheelLocked = false; }, 600);
    }, { passive: false });

    startAutoplay();
  })();

  // --- Mobile: nav text colour follows whether this page's own hero
  // photo actually loaded --- Service/About/Awards/Contact/Impressum/
  // Datenschutz can each optionally show a background photo behind their
  // floating mobile nav; white nav text reads fine over a photo but
  // disappears against the plain page background when there isn't one,
  // so .nav--solid-mobile (dark text, already mobile-only via its own
  // media query -- see style.css) is toggled on/off to match instead of
  // being hardcoded per page. Only the first matching hero image on the
  // page is watched -- .stack__page-bg listed first specifically so
  // About/Awards watches its one *visible* shared mobile photo, not the
  // two hidden per-panel desktop photos further down the same page (which
  // used to be picked instead, purely because they came first in document
  // order -- nav colour, and the glass cards' own white-text switch below,
  // both silently tracked the wrong, invisible photo until this was
  // added). Deliberately simple over exact otherwise -- nav colour has
  // never changed on scroll anywhere else on this site either.
  (function () {
    var heroImg = document.querySelector('.stack__page-bg img[data-photo], .stack__bg img[data-photo], .page-hero__bg img[data-photo]');
    var nav = document.querySelector('.nav');
    if (!heroImg) return;
    // Impressum/Datenschutz: their plain .page-hero also swaps its
    // title/lede to white and switches on the scrim once a photo actually
    // resolves (see .page-hero--bg-active in style.css) -- Service's
    // always-on-photo .page-hero--photo doesn't need this, it's white by
    // default already.
    var heroSection = heroImg.closest('.page-hero:not(.page-hero--photo)');
    // About/Awards: the shared glass-card text defaults to dark (safe
    // against the plain .ph placeholder before any photo exists) and only
    // switches to white once this confirms a photo actually resolved --
    // see .stack__group--bg-active in style.css.
    var stackGroup = heroImg.closest('.stack__group');
    heroImg.addEventListener('photoresolved', function (e) {
      if (nav) nav.classList.toggle('nav--solid-mobile', !e.detail.found);
      if (heroSection) heroSection.classList.toggle('page-hero--bg-active', e.detail.found);
      if (stackGroup) stackGroup.classList.toggle('stack__group--bg-active', e.detail.found);
    });
  })();

  // --- Hero-photo blur-in reveal --- see the matching comment in
  // style.css above the .is-revealed rules for why this exists (the
  // sitewide page-fade-in on body is a fixed timer, not synced to when
  // this page's own big photo actually finishes loading) and why it
  // targets each photo's *container*, not the <img> itself (every one of
  // these sits under an always-visible .stack__scrim that would
  // otherwise mask the blur). photoresolved firing found:true only means
  // the src has just been *assigned*, not that the browser has actually
  // downloaded/decoded it yet -- reveal on the image's own load event
  // (or immediately if it's already cached and .complete), so the
  // blur-to-sharp transition always lines up with the photo actually
  // appearing, whether that's instant or delayed. A named function (not
  // an inline IIFE) because category pages' own project tiles need the
  // exact same treatment but don't exist yet at this point in main() --
  // they're injected later by buildCategoryTiles once its GitHub API
  // discovery call resolves, which is called again there against just
  // that freshly-built grid.
  var HERO_PHOTO_REVEAL_SELECTOR =
    '.page-hero__bg img[data-photo], .stack__bg img[data-photo], .stack__page-bg img[data-photo], .project-hero-panel .tile__media img[data-photo], .tile-grid--projects:not([data-fixed-layout]) .tile__media img[data-photo]';
  function attachPhotoReveal(root) {
    (root || document).querySelectorAll(HERO_PHOTO_REVEAL_SELECTOR).forEach(function (img) {
      // The img's own direct parent is always the container .is-revealed
      // is defined on in style.css (.page-hero__bg/.stack__bg/
      // .stack__page-bg/.tile__media) -- every one of these markup
      // patterns puts the photo as a direct child, never nested deeper.
      var target = img.parentElement;
      // A photo that's already sitting in the browser's own HTTP cache
      // (visited this project's tile before, revisited the page, etc.)
      // makes img.complete true the instant photoresolved fires --
      // .is-revealed then gets added in the very same tick as the
      // opacity:0/blur "before" state, before the browser has painted
      // that state even once. With nothing to actually transition *from*
      // yet, it just skips straight to the end state -- the photo pops
      // in with no visible blur at all, intermittently (only on a warm
      // cache), which read as "the blur only sometimes works". A double
      // rAF guarantees at least one real paint of the blurred state
      // happens first, so the transition always has something to
      // animate from, cached or not.
      function reveal() {
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            target.classList.add('is-revealed');
          });
        });
      }
      img.addEventListener('photoresolved', function (e) {
        if (!e.detail.found) { reveal(); return; }
        if (img.complete) reveal();
        else img.addEventListener('load', reveal, { once: true });
      }, { once: true });
    });
  }
  attachPhotoReveal();

  // --- Footer picks up the colour its own page's background photo ends
  // on --- rather than the page cutting straight back to plain white the
  // moment the photo's section stops. Only makes sense for a page whose
  // photo actually sits directly above the footer with nothing else (no
  // separate long content area) in between -- true for Service/Contact/
  // Impressum/Datenschutz's one photo, and for About/Awards' shared
  // mobile photo, but on About/Awards' *desktop* two-photo layout, only
  // Awards' (the very last panel before the footer) is relevant --
  // About's own photo further up has nothing to do with what the footer
  // sits against. Impressum/Datenschutz's full-page photo already ends
  // wherever the legal text does, same idea either way: whatever's
  // directly above the footer, not necessarily "this page's photo" in
  // general.
  (function () {
    var footer = document.querySelector('footer');
    if (!footer) return;
    var img = null;
    var stackGroup = document.querySelector('.stack__group');
    if (stackGroup) {
      if (window.matchMedia('(max-width: 760px), (max-height: 600px) and (orientation: landscape)').matches) {
        img = stackGroup.querySelector(':scope > .stack__page-bg img[data-photo]');
      } else {
        var panels = stackGroup.querySelectorAll(':scope > .stack__panel');
        var lastPanel = panels[panels.length - 1];
        img = lastPanel ? lastPanel.querySelector('.stack__bg img[data-photo]') : null;
      }
    } else {
      img = document.querySelector('.page-hero__bg img[data-photo]');
    }
    if (!img) return;
    function sample() {
      if (!img.naturalWidth) return;
      try {
        var w = 32, h = 4;
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        // Just the bottom few percent -- the one sliver actually
        // touching the footer, not an average of the whole photo (which
        // could easily be a completely different tone further up).
        var sourceY = img.naturalHeight * 0.94;
        var sourceH = img.naturalHeight * 0.06;
        ctx.drawImage(img, 0, sourceY, img.naturalWidth, sourceH, 0, 0, w, h);
        var data = ctx.getImageData(0, 0, w, h).data;
        var r = 0, g = 0, b = 0;
        for (var i = 0; i < data.length; i += 4) {
          r += data[i]; g += data[i + 1]; b += data[i + 2];
        }
        var n = data.length / 4;
        r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n);
        footer.style.backgroundColor = 'rgb(' + r + ',' + g + ',' + b + ')';
        var lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        footer.classList.add('footer--tinted');
        footer.classList.toggle('footer--tinted-dark', lum <= 165);
      } catch (e) {
        // getImageData can throw on a tainted canvas -- leave the footer
        // as plain white rather than guessing.
      }
    }
    if (img.complete && img.naturalWidth) sample();
    else img.addEventListener('load', sample);
    // Photo turned out missing (404) -- back to the plain white footer
    // rather than staying tinted from a stale/previous page's photo.
    img.addEventListener('photoresolved', function (e) {
      if (!e.detail.found) {
        footer.style.backgroundColor = '';
        footer.classList.remove('footer--tinted', 'footer--tinted-dark');
      }
    });
  })();

  // --- Auto text contrast on hero photos (Service/About/Awards/Contact) ---
  // These sections all assume a dark background photo and set their text
  // white -- true for every photo the site ships with today, but not
  // guaranteed for whatever gets uploaded later (a bright, high-key shot
  // would wash white text out). Once each hero photo has actually loaded,
  // sample its own average brightness and add/remove .contrast-dark on
  // the enclosing panel accordingly -- style.css then swaps that panel's
  // whole text/border palette over to the site's normal dark-on-light
  // set (see its own comment, right by .contrast-dark) rather than this
  // touching any colour directly.
  function applyBgContrast(img, threshold) {
    var panel = img.closest('.stack__panel, .page-hero--photo, .page-hero:not(.page-hero--photo), .stack__group');
    if (!panel) return;
    function sample() {
      if (!img.naturalWidth) return;
      try {
        var w = 24, h = 24;
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        // Only the upper half -- the scrim gradient already darkens the
        // bottom of the photo more than the top (see .stack__scrim), and
        // the title/lede that actually need to read clearly sit up there,
        // not down where the photo alone might be much darker anyway.
        var sourceH = img.naturalHeight * 0.5;
        ctx.drawImage(img, 0, 0, img.naturalWidth, sourceH, 0, 0, w, h);
        var data = ctx.getImageData(0, 0, w, h).data;
        var total = 0;
        for (var i = 0; i < data.length; i += 4) {
          total += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        }
        panel.classList.toggle('contrast-dark', total / (data.length / 4) > threshold);
      } catch (e) {
        // getImageData can throw on a tainted canvas -- leave the default
        // (white-text) styling in place rather than guessing.
      }
    }
    // img.complete is true for a src-less <img> too (per spec) -- these
    // start out that way, since resolveStaticPhotos() above assigns their
    // real src asynchronously. Checking naturalWidth as well is what
    // actually distinguishes "genuinely already loaded" from "complete,
    // but nothing's there yet" -- the latter still needs the listener, or
    // this would silently never run once the real photo does arrive.
    if (img.complete && img.naturalWidth) sample();
    else img.addEventListener('load', sample);
  }
  document.querySelectorAll('.stack__bg img[data-photo], .page-hero__bg img[data-photo]').forEach(function (img) {
    applyBgContrast(img, 165);
  });
  // About/Awards' shared mobile photo sits *behind* a translucent white
  // glass card (a 0.16 -> 0.03 diagonal gradient, see .stack__content)
  // rather than directly under the text -- the tint adds brightness to
  // whatever shows through it, so the same raw-photo cutoff used above
  // (165, calibrated for an untinted photo) would flip to dark text later
  // than the card actually needs it to. Calculated off the gradient's
  // *lowest* point (0.03, not the 0.16 average) since that's the least
  // forgiving corner text can still land in -- the top-heavier end only
  // gets safer from there, never less. (165 - 0.03*255) / 0.97 ≈ 162 is
  // that same 165 effective-brightness line solved backwards through the
  // tint's own math -- everything else about the sampling is shared with
  // applyBgContrast above.
  var stackPageBgImg = document.querySelector('.stack__page-bg img[data-photo]');
  if (stackPageBgImg) applyBgContrast(stackPageBgImg, 162);

  // --- Favicon: "SB" by default, swapped automatically for logo2.* if
  // that file exists (kept separate from logo.* so the nav mark and the
  // favicon can be different crops/versions of a logo). ---
  var faviconLink = document.getElementById('faviconLink');
  if (faviconLink) {
    var faviconFallback = faviconLink.getAttribute('data-favicon-fallback');
    if (faviconFallback) {
      probePhoto(faviconFallback).then(function (url) {
        if (url) faviconLink.href = url;
      });
    }
  }

  // --- Discover project folders automatically instead of hardcoding a
  // tile per project. A project folder is named "{slug}-{country}-{year}"
  // (e.g. "scandinavian-tech-nightstand-de-2025") — renaming or adding a
  // folder on GitHub/GitHub Desktop is enough, no code edit needed. The
  // display title defaults to a title-cased version of the slug, or can
  // be overridden by dropping a plain-text title.txt in the folder (useful
  // for capitalisation/ampersands a folder name can't represent, e.g.
  // "HiFi" or "&"). Cached in localStorage for a few minutes to go easy
  // on GitHub's unauthenticated API rate limit.
  var GH_REPO = 'SoerenBl/test1';
  var GH_BRANCH = 'main';
  var DISCOVER_CACHE_MS = 5 * 60 * 1000;
  var FOLDER_RE = /^(.+)-([a-z]{2})-(\d{4})$/;

  function titleCaseSlug(slug) {
    return slug.split('-').map(function (w) {
      return w.charAt(0).toUpperCase() + w.slice(1);
    }).join(' ');
  }

  // title.txt is two lines -- German title, then English title (written
  // automatically by scripts/update-project-content.js from content.txt,
  // never hand-edited) -- so a project whose name genuinely differs per
  // language (e.g. "Schwebender Multiplex Nachttisch" / "Floating Plywood
  // Nightstand") shows the right one on the category tile too, not just on
  // its own detail page. A second line missing falls back to the first,
  // covering the (also auto-written) case where both languages share one
  // name.
  function fetchTitleOverride(category, slug) {
    var url = 'https://raw.githubusercontent.com/' + GH_REPO + '/' + GH_BRANCH + '/' + category + '/' + slug + '/title.txt';
    return fetch(url).then(function (res) {
      return res.ok ? res.text() : null;
    }).then(function (text) {
      if (!text) return null;
      var lines = text.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
      if (!lines.length) return null;
      return { de: lines[0], en: lines[1] || lines[0] };
    }).catch(function () { return null; });
  }

  function discoverCategoryProjects(category) {
    var cacheKey = 'discover:' + category;
    try {
      var cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
      if (cached && (Date.now() - cached.at) < DISCOVER_CACHE_MS) {
        return Promise.resolve(cached.projects);
      }
    } catch (e) { /* ignore bad cache */ }

    var apiUrl = 'https://api.github.com/repos/' + GH_REPO + '/contents/' + category + '?ref=' + GH_BRANCH;
    return fetch(apiUrl).then(function (res) {
      if (!res.ok) throw new Error('GitHub API ' + res.status);
      return res.json();
    }).then(function (entries) {
      var folders = entries.filter(function (e) { return e.type === 'dir' && FOLDER_RE.test(e.name); });
      return Promise.all(folders.map(function (e) {
        var m = e.name.match(FOLDER_RE);
        var slug = m[1], country = m[2].toUpperCase(), year = m[3];
        return fetchTitleOverride(category, e.name).then(function (customTitle) {
          var fallback = titleCaseSlug(slug);
          return {
            slug: e.name,
            titleDe: (customTitle && customTitle.de) || fallback,
            titleEn: (customTitle && customTitle.en) || fallback,
            country: country,
            year: year
          };
        });
      }));
    }).then(function (projects) {
      projects.sort(function (a, b) { return b.year - a.year || a.titleDe.localeCompare(b.titleDe); });
      try { localStorage.setItem(cacheKey, JSON.stringify({ at: Date.now(), projects: projects })); } catch (e) { /* storage full/disabled */ }
      return projects;
    });
  }

  // Loads a resolved photo URL a second time purely to read its pixel
  // dimensions (free — the browser already has it cached from the probe
  // that found it) and maps the aspect ratio to a row-span: 1 (landscape,
  // wide) / 2 (square) / 3 (portrait, upright). Used so a tile's shape
  // actually matches the photo inside it instead of being random.
  function getOrientationSpan(url) {
    return new Promise(function (resolve) {
      if (!url) { resolve(1); return; }
      var img = new Image();
      img.onload = function () {
        var ratio = img.naturalWidth / (img.naturalHeight || 1);
        resolve(ratio < 0.85 ? 3 : (ratio > 1.15 ? 1 : 2));
      };
      img.onerror = function () { resolve(1); };
      img.src = url;
    });
  }

  function buildCategoryTiles(grid, projects) {
    if (!projects.length) {
      grid.classList.add('tile-grid--single');
      grid.innerHTML =
        '<div class="tile tile--full"><div class="tile__media"><div class="ph">' +
        '<span data-lang="de">Projekte folgen in Kürze</span><span data-lang="en">Projects coming soon</span>' +
        '</div></div></div>';
      applyLang(document.documentElement.getAttribute('data-lang') || 'de');
      return;
    }
    // Cover photo (with the usual photo-1 fallback) is resolved — and its
    // orientation read — before any tile markup is built, so the tile
    // grid renders once with the right shapes already in place instead of
    // rendering square/random and reflowing after the fact.
    Promise.all(projects.map(function (p) {
      return probePhoto(p.slug + '/cover').then(function (url) {
        return url || probePhoto(p.slug + '/1');
      }).then(function (url) {
        return getOrientationSpan(url).then(function (span) {
          return { p: p, span: span };
        });
      });
    })).then(function (resolved) {
      var html = resolved.map(function (r) {
        var p = r.p;
        return '<a class="tile" href="' + p.slug + '/" data-row-span="' + r.span + '">' +
          '<div class="tile__media">' +
          '<div class="ph"><span data-lang="de">Projektfoto - ' + p.titleDe + '</span><span data-lang="en">Project photo - ' + p.titleEn + '</span></div>' +
          '<img data-photo="' + p.slug + '/cover" data-photo-fallback="' + p.slug + '/1" alt="">' +
          '<div class="tile__caption">' +
          '<h3 class="tile__title display"><span data-lang="de">' + p.titleDe + '</span><span data-lang="en">' + p.titleEn + '</span></h3>' +
          '<span class="tile__meta">' + p.country + ' · ' + p.year + '</span>' +
          '</div></div></a>';
      }).join('');
      grid.innerHTML = html;
      applyLang(document.documentElement.getAttribute('data-lang') || 'de');

      var tiles = Array.prototype.slice.call(grid.querySelectorAll(':scope > .tile'));
      grid.classList.toggle('tile-grid--single', tiles.length === 1);
      grid.classList.toggle('tile-grid--duo', tiles.length === 2);
      if (tiles.length >= 3) {
        layoutTilesGapFree(tiles, { preserveFull: true });
      }
      resolveStaticPhotos(grid);
      attachPhotoReveal(grid);
    });
  }

  document.querySelectorAll('[data-discover-category]').forEach(function (grid) {
    var category = grid.getAttribute('data-discover-category');
    discoverCategoryProjects(category).then(function (projects) {
      buildCategoryTiles(grid, projects);
    }).catch(function () {
      buildCategoryTiles(grid, []);
    });
  });

  // Project tiles on a category page (not the fixed-layout photo gallery
  // inside a project's own detail page): touch has no real hover, so
  // without help a tap goes straight to the project with no preview at
  // all. First tap on a tile now only shows the same title/country/year
  // preview a mouse hover already gives on desktop (see the CSS focus
  // rules above) instead of navigating; a second tap on that same,
  // already-previewed tile follows the link. Skipped entirely on
  // hover-capable pointers (real mice) — there, hover already previews
  // and a single click can go straight through, same as before.
  (function () {
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    document.querySelectorAll('.tile-grid--projects:not([data-fixed-layout])').forEach(function (grid) {
      grid.addEventListener('click', function (e) {
        var tile = e.target.closest('.tile');
        if (!tile || !grid.contains(tile)) return;
        if (tile.classList.contains('is-tap-focused')) return; // second tap: follow the link
        e.preventDefault();
        var prev = grid.querySelector('.tile.is-tap-focused');
        if (prev) prev.classList.remove('is-tap-focused');
        tile.classList.add('is-tap-focused');
      });
    });
    document.addEventListener('click', function (e) {
      document.querySelectorAll('.tile-grid--projects .tile.is-tap-focused').forEach(function (tile) {
        if (tile.contains(e.target)) return;
        tile.classList.remove('is-tap-focused');
      });
    }, true);
  })();

  // --- Homepage category tiles: "N Projekte" is read from the same
  // discovery data instead of being typed in twice (and going stale the
  // moment a project is added or removed). ---
  document.querySelectorAll('[data-project-count]').forEach(function (el) {
    var category = el.getAttribute('data-project-count');
    discoverCategoryProjects(category).then(function (projects) {
      var n = projects.length;
      el.innerHTML =
        '<span data-lang="de">' + n + ' Projekt' + (n === 1 ? '' : 'e') + '</span>' +
        '<span data-lang="en">' + n + ' project' + (n === 1 ? '' : 's') + '</span>';
      applyLang(document.documentElement.getAttribute('data-lang') || 'de');
    }).catch(function () { /* leave blank rather than show a wrong number */ });
  });

  // --- Project photo lightbox: click to enlarge, click again to zoom + follow mouse ---
  if (galleryGrids.length) {
    var lightbox = document.createElement('div');
    lightbox.className = 'lightbox';
    lightbox.innerHTML =
      '<div class="lightbox__backdrop"></div>' +
      '<div class="lightbox__stage">' +
        '<button class="lightbox__close" aria-label="Schließen"></button>' +
        '<div class="lightbox__media"></div>' +
      '</div>';
    document.body.appendChild(lightbox);

    var lbBackdrop = lightbox.querySelector('.lightbox__backdrop');
    var lbStage = lightbox.querySelector('.lightbox__stage');
    var lbMedia = lightbox.querySelector('.lightbox__media');
    var lbClose = lightbox.querySelector('.lightbox__close');
    var lbZoomed = false;

    function openLightbox(media) {
      lbMedia.innerHTML = '';
      // Clone just the <img> itself, not the surrounding .tile__media —
      // that wrapper's grid-tile CSS (absolute position, 100%/100%,
      // object-fit: cover) would otherwise still apply here too (classes
      // aren't scoped to their original container) and force every photo
      // to stretch/crop into a fixed box instead of showing at its own
      // real aspect ratio.
      var img = media.querySelector('img');
      if (img) {
        var clone = img.cloneNode(true);
        clone.className = '';
        clone.removeAttribute('style');
        lbMedia.appendChild(clone);
      }
      lightbox.classList.add('is-open');
      document.body.classList.add('lightbox-open');
    }
    function closeLightbox() {
      lightbox.classList.remove('is-open');
      lbStage.classList.remove('is-zoomed');
      lbZoomed = false;
      document.body.classList.remove('lightbox-open');
    }
    function setZoomOrigin(e) {
      var rect = lbStage.getBoundingClientRect();
      var x = ((e.clientX - rect.left) / rect.width) * 100;
      var y = ((e.clientY - rect.top) / rect.height) * 100;
      lbMedia.style.transformOrigin = x + '% ' + y + '%';
    }

    // Delegated: gallery tiles are inserted asynchronously once the photo
    // probes above resolve, so listeners must be bound on the (present at
    // load time) grid container rather than on the tiles themselves.
    galleryGrids.forEach(function (grid) {
      grid.addEventListener('click', function (e) {
        var media = e.target.closest('.tile__media');
        if (media && media.querySelector('img')) openLightbox(media);
      });
    });
    // Hero panel's photo (project 1) isn't part of a gallery grid, but
    // should still open in the same lightbox as the rest — its <img> is
    // static in the HTML (not inserted async like the gallery tiles), so
    // no delegation needed here.
    var heroPanelMedia = document.querySelector('.project-hero-panel .tile__media');
    if (heroPanelMedia) {
      heroPanelMedia.addEventListener('click', function () {
        if (heroPanelMedia.querySelector('img')) openLightbox(heroPanelMedia);
      });
    }
    lbBackdrop.addEventListener('click', closeLightbox);
    lbClose.addEventListener('click', closeLightbox);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeLightbox();
    });
    lbStage.addEventListener('click', function (e) {
      e.stopPropagation();
      if (e.target === lbClose) return;
      lbZoomed = !lbZoomed;
      if (lbZoomed) setZoomOrigin(e);
      lbStage.classList.toggle('is-zoomed', lbZoomed);
    });
    lbStage.addEventListener('mousemove', function (e) {
      if (lbZoomed) setZoomOrigin(e);
    });
    lbStage.addEventListener('mouseleave', function () {
      if (!lbZoomed) return;
      lbZoomed = false;
      lbStage.classList.remove('is-zoomed');
    });
  }

  // --- Editorial Design: interactive PDF page-flip viewer. Runs only on a
  // project page inside /editorial/. PDF filenames are arbitrary (not a
  // fixed numbered pattern like the photos), so finding one needs a real
  // folder listing rather than the relative-probe trick used elsewhere —
  // one GitHub API call against that project's own folder. If a .pdf turns
  // up, pdf.js renders every page to an image and StPageFlip (vendored,
  // js/vendor/pageflip) turns those into a realistic paper mockup — cover
  // alone, spreads in the middle, back cover alone, its own aspect ratio
  // taken straight from the PDF's real page size. StPageFlip's own click/
  // drag handling is switched off (useMouseEvents:false); page-turning is
  // driven entirely by our own margin click-zones, arrows and swipe
  // handling so the book itself only ever responds to a click as "zoom in
  // on this page" — the two interactions can never fire off the same click. */
  (function () {
    var heroSection = document.querySelector('section.project-hero');
    if (!heroSection || !document.querySelector('.project-hero-panel')) return;
    var pathParts = location.pathname.split('/').filter(Boolean);
    if (pathParts.length && pathParts[pathParts.length - 1].indexOf('.html') !== -1) pathParts.pop();
    var pdfSlug = pathParts[pathParts.length - 1];
    // The category name check only ever needs the immediate parent segment
    // ("editorial"), but the API path needs everything before the slug --
    // kept separate so this still resolves correctly regardless of how many
    // directory levels a category folder sits under (e.g. "editorial" today,
    // "kategorien/editorial" after the category folders moved under one
    // parent).
    var pdfCategoryName = pathParts[pathParts.length - 2];
    var pdfCategoryPath = pathParts.slice(0, -1).join('/');
    if (pdfCategoryName !== 'editorial' || !pdfSlug) return;

    // Repeated real-device reports of the PDF viewer just not showing up,
    // with no way for the person hitting it to open devtools and read the
    // console.error() this used to be the only record of. Renders the
    // actual failure reason directly on the page instead, so a plain
    // screenshot carries enough to diagnose it -- remove once this class
    // of report stops recurring.
    function showPdfError(msg) {
      var box = document.createElement('div');
      box.style.cssText = 'margin:24px auto;max-width:640px;padding:14px 18px;border:1px solid #c33;background:#fff0f0;color:#900;font:13px/1.5 -apple-system,sans-serif;border-radius:6px;';
      box.textContent = 'PDF-Viewer-Fehler (bitte Screenshot senden): ' + msg;
      heroSection.insertAdjacentElement('afterend', box);
    }

    // Unlike discoverCategoryProjects (used on category pages), this
    // fetch had no cache at all — every single visit to this project
    // page, including repeat visits by the same person within the same
    // session, spent one of GitHub's 60-per-hour unauthenticated API
    // calls (that quota is per visitor IP, not shared site-wide, but a
    // single person reloading/re-checking a page repeatedly can still
    // burn through their own quota fast). Cached the same way and for
    // the same window as discoverCategoryProjects, including the
    // (far more common) "this project has no PDF" case, so it's not
    // just re-fetched and discarded on every load either.
    var pdfCacheKey = 'pdfcheck:' + pdfCategoryPath + '/' + pdfSlug;
    var cachedPdfUrl;
    try {
      var cachedPdf = JSON.parse(localStorage.getItem(pdfCacheKey) || 'null');
      if (cachedPdf && (Date.now() - cachedPdf.at) < DISCOVER_CACHE_MS) cachedPdfUrl = cachedPdf.url;
    } catch (e) { /* ignore bad cache */ }

    function setupViewerFromUrl(url) {
      if (!url) return;
      return Promise.all([loadPdfJs(), loadPageFlip()]).then(function (libs) {
        initPdfViewer(libs[0], libs[1], url);
      });
    }

    if (cachedPdfUrl !== undefined) {
      setupViewerFromUrl(cachedPdfUrl);
    } else {
      var apiUrl = 'https://api.github.com/repos/' + GH_REPO + '/contents/' + pdfCategoryPath + '/' + encodeURIComponent(pdfSlug) + '?ref=' + GH_BRANCH;
      fetch(apiUrl).then(function (res) {
        // A 404 here is the normal, expected case for every project that
        // simply has no PDF (most of them) — cached as null right away
        // rather than thrown into the catch below, which only sees a
        // plain Error with no res.status left on it by that point and so
        // could never write the cache entry this whole path exists for.
        if (res.status === 404) return null;
        if (!res.ok) throw new Error('GitHub API ' + res.status);
        return res.json();
      }).then(function (entries) {
        var pdfEntry = entries && entries.filter(function (e) { return e.type === 'file' && /\.pdf$/i.test(e.name); })[0];
        var url = pdfEntry ? pdfEntry.download_url : null;
        try { localStorage.setItem(pdfCacheKey, JSON.stringify({ at: Date.now(), url: url })); } catch (e) { /* storage full/disabled */ }
        return setupViewerFromUrl(url);
      }).catch(function (err) {
        // Genuine failures past a 404 (network errors, the vendored
        // libraries failing to load, etc.) — not cached, so the next
        // visit gets a fresh attempt instead of being stuck on a
        // transient failure for the rest of the cache window.
        console.error('PDF viewer setup failed:', err);
        showPdfError(String((err && err.message) || err));
      });
    }

    // Both libraries are vendored locally (js/vendor/) rather than pulled
    // from a CDN — no runtime dependency on a third-party host. Resolved as
    // absolute URLs from main.js's own <script> tag so they work the same
    // regardless of how many folders deep the current page sits (project
    // pages are two levels under the site root).
    function vendorBase(sub) {
      var mainScript = document.querySelector('script[src*="js/main.js"]');
      return mainScript ? new URL('vendor/' + sub + '/', mainScript.src).href : 'js/vendor/' + sub + '/';
    }
    var pdfJsPromise = null;
    function loadPdfJs() {
      if (pdfJsPromise) return pdfJsPromise;
      var base = vendorBase('pdfjs');
      pdfJsPromise = import(base + 'pdf.min.mjs').then(function (pdfjsLib) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs';
        return pdfjsLib;
      });
      return pdfJsPromise;
    }
    var pageFlipPromise = null;
    function loadPageFlip() {
      if (pageFlipPromise) return pageFlipPromise;
      pageFlipPromise = new Promise(function (resolve, reject) {
        if (window.St && window.St.PageFlip) { resolve(window.St.PageFlip); return; }
        var script = document.createElement('script');
        script.src = vendorBase('pageflip') + 'page-flip.browser.js';
        script.onload = function () { resolve(window.St.PageFlip); };
        script.onerror = reject;
        document.head.appendChild(script);
      });
      return pageFlipPromise;
    }

    function initPdfViewer(pdfjsLib, PageFlip, url) {
      // Guards against ever ending up with two stacked 100dvh sections —
      // each 100vh tall, each showing one small centered page with huge
      // empty space above/below it, and pushing everything after it
      // (including the footer) far down the page. Shouldn't normally be
      // possible (this only runs once per successful fetch), but iOS
      // Safari's aggressive back/forward cache can occasionally leave a
      // page's script state resumed in ways that re-trigger setup code;
      // cheap enough to guard against unconditionally.
      if (document.querySelector('.pdfv-section')) return;
      var section = document.createElement('section');
      section.className = 'section--flush pdfv-section';
      section.innerHTML =
        '<div class="pdfv">' +
          '<h2 class="pdfv__heading">' +
            '<span data-lang="de">Wirf einen Blick hinein!</span>' +
            '<span data-lang="en">Take a look!</span>' +
          '</h2>' +
          '<div class="pdfv__stage is-loading">' +
            '<div class="pdfv__zone pdfv__zone--prev" data-disabled="true"></div>' +
            '<div class="pdfv__zone pdfv__zone--next" data-disabled="true"></div>' +
            '<div class="pdfv__loader" aria-hidden="true"></div>' +
            '<div class="pdfv__book-wrap"><div class="pdfv__book-shift"><div class="pdfv__book"></div></div></div>' +
            '<div class="pdfv__arrow pdfv__arrow--prev"></div>' +
            '<div class="pdfv__arrow pdfv__arrow--next"></div>' +
          '</div>' +
          '<div class="pdfv__count"></div>' +
        '</div>';
      heroSection.insertAdjacentElement('afterend', section);

      var stageEl = section.querySelector('.pdfv__stage');
      var loaderEl = section.querySelector('.pdfv__loader');
      var zonePrev = section.querySelector('.pdfv__zone--prev');
      var zoneNext = section.querySelector('.pdfv__zone--next');
      var bookWrap = section.querySelector('.pdfv__book-wrap');
      var bookShift = section.querySelector('.pdfv__book-shift');
      var bookEl = section.querySelector('.pdfv__book');
      var arrowPrev = section.querySelector('.pdfv__arrow--prev');
      var arrowNext = section.querySelector('.pdfv__arrow--next');
      var countEl = section.querySelector('.pdfv__count');

      // StPageFlip sizes its internal canvas's drawing buffer 1:1 with its
      // CSS pixel size (no devicePixelRatio awareness of its own — the
      // library reads getComputedStyle(canvas).width straight into
      // canvas.width), so on any retina/high-DPI screen it was rendering
      // at half resolution or worse. Fix: give .pdfv__book itself a CSS
      // size dpr times larger than it should visually occupy (so its
      // canvas buffer actually has that many pixels), then scale it back
      // down by 1/dpr so it still displays at the right size — the
      // standard high-DPI canvas trick, just via a wrapping transform
      // since this library gives no direct hook into its canvas sizing.
      // Capped at 2 rather than the full devicePixelRatio (3 on most
      // current iPhones) — every dimension below is multiplied by dpr, so
      // going from 2 to 3 nearly doubles total canvas/image memory for a
      // barely-perceptible sharpness gain on a page-flip mockup, which on
      // a memory-constrained phone rendering every page at once (see
      // renderPageToImage below) risked silently exhausting memory and
      // tripping the catch-all below — the whole section just never
      // appearing, with nothing in the console to explain why.
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      bookEl.style.transformOrigin = 'top left';
      bookEl.style.transform = 'scale(' + (1 / dpr) + ')';

      var pageFlip = null, numPages = 0, isZoomed = false, currentShift = 0;
      // The initial loadFromImages() call is padded with placeholder
      // images out to the real page count (see the comment where it's
      // built) so StPageFlip's page count — and with it, which half of
      // the canvas it draws a lone cover/back-cover into — never changes
      // once the real pages load in behind it. That means pageFlip's own
      // getPageCount()/getCurrentPageIndex() can no longer tell updateUi()
      // whether forward navigation would actually land on real content or
      // a still-blank placeholder — this flag is what does instead.
      var allPagesLoaded = false;
      function applyBookTransform() {
        bookShift.style.transform = 'translateX(' + currentShift + '%) scale(' + (isZoomed ? 2.1 : 1) + ')';
      }

      var pdfDoc = null;
      pdfjsLib.getDocument(url).promise.then(function (doc) {
        numPages = doc.numPages;
        pdfDoc = doc;
        // Only the cover (page 1) is rendered before the viewer appears —
        // rendering all of them up front (the previous approach) meant a
        // 24-page booklet stayed completely invisible until every single
        // page had been decoded, rasterised to a canvas and re-encoded as
        // a JPEG, which on a phone's CPU was slow enough to read as "does
        // this even work". The rest load in the background right below,
        // via StPageFlip's own updateFromImages once they're ready. A
        // page's pixel size is read from the PDF's own first page, so the
        // mockup's proportions always match the uploaded format instead
        // of a fixed ratio.
        return doc.getPage(1).then(function (firstPage) {
          var baseViewport = firstPage.getViewport({ scale: 1 });
          var pageAspect = baseViewport.width / baseViewport.height;
          return renderPageToImage(doc, 1).then(function (firstImage) {
            // StPageFlip positions a lone cover into a *different* half
            // of its canvas depending on whether it knows about 1 page
            // or the full collection — confirmed directly by sampling
            // canvas pixels: with only the cover loaded, it drew into the
            // half our fixed shift clips OUT of view; once the real
            // 24-page set replaced it, it redrew into the correct half.
            // Our own shift/clip math has no way to know which mode the
            // library is in, so instead of starting the book with a
            // *different* page count than it'll end up with (1, then 24),
            // it starts at the real count from this very first call —
            // padded with cheap 1x1 placeholders for the pages still
            // rendering — so that positioning decision never needs to
            // change out from under us at all.
            var blank = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
            var images = [firstImage];
            for (var p = 1; p < doc.numPages; p++) images.push(blank);
            return { images: images, pageAspect: pageAspect };
          });
        });
      }).then(function (result) {
        sizeBook(result.pageAspect);
        // StPageFlip loads its cover through its own, separate Image
        // object (new Image(); img.src = dataUrl; draws once img.onload
        // fires) — a first attempt at this waited on a *different* Image
        // object of our own with the identical data: URL, betting that
        // the browser would reuse the already-decoded bitmap for it. On
        // at least one real device that bet was wrong: StPageFlip's own
        // image still had to decode independently, taking its own real
        // time, so the spinner still vanished well before anything was
        // actually drawn (StPageFlip has its own tiny built-in "not
        // loaded yet" placeholder — a plain white box with a grey border
        // — which is what was showing, easy to read as "just blank").
        // Removed that guess entirely: this instead patches window.Image
        // for the single synchronous instant it takes PageFlip's
        // constructor below to create its Page objects (every Page does
        // so synchronously, right in its own constructor — and now that
        // loadFromImages() gets the real page count from the very first
        // call, padded with placeholders, that's not just 1 Image object
        // anymore but the full 24, all constructed in this same tick), and
        // listens directly on the *cover's own* object's real load/error
        // event — the exact same signal StPageFlip itself waits on
        // internally, filtered to the one image whose src actually
        // matches the real cover (targetSrc) so a placeholder's near-
        // instant decode can't resolve this early and undo the whole
        // point of waiting.
        function watchLibraryImageLoad(targetSrc, timeoutMs) {
          return new Promise(function (resolve) {
            var settled = false;
            function settle() { if (!settled) { settled = true; resolve(); } }
            function onLoadOrError() { if (this.src === targetSrc) settle(); }
            var OrigImage = window.Image;
            window.Image = function () {
              var img = new OrigImage();
              img.addEventListener('load', onLoadOrError);
              img.addEventListener('error', onLoadOrError);
              return img;
            };
            window.Image.prototype = OrigImage.prototype;
            setTimeout(function () { window.Image = OrigImage; }, 0);
            setTimeout(settle, timeoutMs);
          });
        }
        // The image's load event firing doesn't mean StPageFlip has
        // actually drawn it yet — that still happens on its own next
        // render pass. Diagnosed directly: right as the spinner was
        // removed on imageReady alone, the canvas sampled as completely
        // untouched (not even StPageFlip's own placeholder), painting
        // only becoming visible ~1-1.5s later under a throttled CPU —
        // which is exactly what a "the cover disappears, then reappears
        // by itself a few seconds later" report looks like from the
        // outside. A few animation frames of margin after the image
        // loads is enough to let that render pass actually happen first.
        function nextFrames(n) {
          return new Promise(function (resolve) {
            function tick() { if (--n <= 0) resolve(); else requestAnimationFrame(tick); }
            requestAnimationFrame(tick);
          });
        }
        var imageReady = watchLibraryImageLoad(result.images[0], 15000).then(function () { return nextFrames(4); });
        pageFlip = new PageFlip(bookEl, {
          width: Math.round(800 * dpr),
          height: Math.round((800 / result.pageAspect) * dpr),
          size: 'stretch',
          // Bounds are in the same (dpr-inflated) CSS-pixel space as
          // .pdfv__book's own size now, since the library reads its block
          // size straight off the DOM — see the dpr comment above. Kept
          // small on purpose (was 260) — with usePortrait:false below this
          // no longer feeds the library's own single/spread decision, it's
          // only a floor against a literally-zero box, and a small value
          // avoids it fighting our own width via a "min-width" CSS rule
          // the library sets on .pdfv__book itself (double this value,
          // since usePortrait:false makes it use its "2x" multiplier).
          minWidth: Math.round(50 * dpr),
          maxWidth: Math.round(900 * dpr),
          minHeight: Math.round(50 * dpr),
          maxHeight: Math.round(1200 * dpr),
          autoSize: false,
          showCover: true,
          useMouseEvents: false,
          drawShadow: true,
          maxShadowOpacity: 0.5,
          flippingTime: 700,
          mobileScrollSupport: true,
          // StPageFlip decides for itself whether to show a single page or
          // a spread, based purely on .pdfv__book's own rendered width
          // (single-page mode below 2x its minWidth) — completely separate
          // from, and blind to, our own isSingle logic in updateUi() below
          // (which is driven by which PAGE is current: only the literal
          // cover/back-cover should ever be single). On a landscape phone
          // .pdfv__book's own width regularly fell under that internal
          // threshold, so the library silently rendered interior pages as
          // a single page too — visually, one page of what should've been
          // a spread, with the other half just blank. usePortrait:false
          // turns that whole internal decision off, leaving our own
          // isSingle as the one and only authority on single vs. spread.
          usePortrait: false
        });
        pageFlip.loadFromImages(result.images);
        pageFlip.on('flip', updateUi);
        pageFlip.on('init', updateUi);
        updateUi();
        // Rendering the rest of the pages doesn't depend on the cover
        // having been shown first — kicked off right away, in parallel
        // with imageReady above, instead of only starting once the
        // spinner comes down. The spinner now waits on *both* before
        // revealing anything, so forward navigation works the instant
        // the visitor actually sees the book, instead of being briefly
        // locked while the rest loads in behind it (a fast reveal is
        // worth less than one that's actually ready to use — this was a
        // deliberate call after the first version worked but couldn't be
        // flipped through immediately).
        // updateFromImages() below doesn't just hand StPageFlip our
        // already-rendered data URLs to display — it throws away its
        // current internal Page objects and builds brand new ones (see
        // the vendored source: class n's load() does `new Image; e.src=t`
        // for every entry, cover included) that each stay in the
        // library's own "not loaded yet" placeholder state until *their*
        // load event fires. Watching our own renderPageToImage() finish
        // (as this used to) only confirms we've produced the JPEGs — it
        // says nothing about whether the library has actually finished
        // loading them into its own fresh Image objects. Without waiting
        // for that too, allPagesLoaded could flip true (and the spinner
        // disappear) while flipping to page 2 still showed the library's
        // own built-in loading spinner for a moment: "the cover's there,
        // but you still have to wait before you can actually turn the
        // page". Same watch-window.Image trick as watchLibraryImageLoad
        // above, just collecting every image constructed in the tick
        // instead of filtering to one.
        function watchAllLibraryImagesLoad(timeoutMs) {
          return new Promise(function (resolve) {
            var remaining = 0, anyCreated = false, settled = false;
            function settle() { if (!settled) { settled = true; resolve(); } }
            function onOne() { if (--remaining <= 0) settle(); }
            var OrigImage = window.Image;
            window.Image = function () {
              var img = new OrigImage();
              anyCreated = true;
              remaining++;
              img.addEventListener('load', onOne);
              img.addEventListener('error', onOne);
              return img;
            };
            window.Image.prototype = OrigImage.prototype;
            setTimeout(function () {
              window.Image = OrigImage;
              if (!anyCreated) settle();
            }, 0);
            setTimeout(settle, timeoutMs);
          });
        }
        var pages = [];
        for (var i = 2; i <= numPages; i++) pages.push(i);
        var allImagesReady = pages.length
          ? Promise.all(pages.map(function (n) { return renderPageToImage(pdfDoc, n); })).then(function (restImages) {
              var libraryImagesReady = watchAllLibraryImagesLoad(15000);
              pageFlip.updateFromImages([result.images[0]].concat(restImages));
              return libraryImagesReady.then(function () { return nextFrames(4); });
            }).then(function () {
              allPagesLoaded = true;
              updateUi();
            }).catch(function (err) {
              console.error('PDF viewer: failed to load remaining pages:', err);
              allPagesLoaded = true; // don't leave navigation permanently blocked over this
              updateUi();
            })
          : Promise.resolve().then(function () {
              allPagesLoaded = true; // a genuine 1-page PDF -- nothing else to load
              updateUi();
            });
        // sizeBook() reads the section's own rendered width plus
        // visualViewport.height (see its own comment on why) — both can
        // still be mid-settle at this exact point on a real device under
        // a slow/variable connection, giving a real but tiny/degenerate
        // frameW instead of an error. The resettle listeners further down
        // do eventually catch and fix that, but only *after* the spinner
        // is already gone — which is exactly what got reported: the cover
        // renders as a thin cropped sliver for a second or two, then
        // "fixes itself" once the page reflows again in the background.
        // A single "is it bigger than some fixed number" check (the
        // first version of this) turned out not to be enough — a layout
        // still mid-reflow can clear a fixed floor with a value that's
        // still wrong, revealing early with the same bug just less
        // severe. This instead waits for two consecutive reads, spaced
        // apart, to land on essentially the same width — actual
        // confirmation the layout has stopped moving, not just that a
        // number crossed some line — before ever revealing anything.
        function waitForStableSize() {
          return new Promise(function (resolve) {
            var attempts = 0, lastW = -1, stableCount = 0;
            function check() {
              sizeBook(result.pageAspect);
              attempts++;
              if (frameW > 100 && Math.abs(frameW - lastW) < 2) stableCount++;
              else stableCount = 0;
              lastW = frameW;
              if (stableCount >= 2 || attempts >= 30) { resolve(); return; }
              setTimeout(check, 120);
            }
            check();
          });
        }
        return Promise.all([imageReady, allImagesReady]).then(function () {
          return waitForStableSize();
        }).then(function () {
          // Only remove the spinner once StPageFlip's own cover image has
          // actually loaded (see watchLibraryImageLoad above), every
          // other page has too, and the book's own container has settled
          // to a stable size — not before all three.
          if (loaderEl) loaderEl.remove();
          // bookWrap's width and bookShift's transform (the -50% shift
          // that keeps a lone cover centred — see updateUi() below) were
          // both already set while still hidden behind the spinner, and
          // both carry a CSS transition meant for genuine page turns —
          // not for this first reveal. Some engines can still replay a
          // transition on an element becoming visible for the first time
          // even though no new value is ever written by us here, which
          // would show up as exactly what got reported: the cover
          // visibly sliding off to one side right as the spinner
          // disappears. Forcing both off, flushing with a reflow, then
          // restoring them removes any such queued/replayed animation
          // before this element is ever actually seen.
          bookWrap.style.transition = 'none';
          bookShift.style.transition = 'none';
          void bookShift.offsetHeight;
          bookWrap.style.transition = '';
          bookShift.style.transition = '';
          stageEl.classList.remove('is-loading');
          var resettle = function () { sizeBook(result.pageAspect); updateUi(); };
          // allImagesReady above has already resolved by the time this
          // runs — every real page is loaded and allPagesLoaded is
          // already true, so forward navigation (gated on that flag —
          // see turn()) works immediately, not just once the spinner is
          // long gone.
          // .pdfv__stage now hugs the book's own size (see the CSS comment
          // on .pdfv__stage) instead of claiming a fixed chunk of the
          // viewport, so it can no longer double as "the available area"
          // for sizeBook to measure — that's circular (the book's size
          // would depend on a box whose own size depends on the book).
          // sizeBook uses visualViewport.height / window.innerHeight for
          // that instead (see its own comment). visualViewport's own
          // 'resize' event is the most reliable signal there is for
          // mobile Safari's collapsing address bar specifically — it's
          // what dvh itself is defined against — so that's the primary
          // trigger; window 'resize' covers real resizes/rotations on
          // everything else.
          window.addEventListener('resize', resettle);
          if (window.visualViewport) window.visualViewport.addEventListener('resize', resettle);
          // Real-device reports (book renders tiny on first paint, but
          // full size again as soon as the visitor navigates a page or
          // rotates) showed even that isn't fully reliable by itself on
          // iOS Safari — belt and braces: force one fresh re-measure
          // shortly after load regardless of whether anything reports
          // having changed, plus on the interactions most likely to
          // coincide with the browser settling the real viewport.
          ['scroll', 'orientationchange', 'touchend', 'pageshow'].forEach(function (evt) {
            window.addEventListener(evt, function once() {
              window.removeEventListener(evt, once);
              resettle();
            }, { passive: true });
          });
          setTimeout(resettle, 400);
          setTimeout(resettle, 1200);
          // Opt-in on-screen debug readout (?debug=1 in the URL) — no
          // WebKit/real-device testing is available in the environment
          // this was built in, so this turns the visitor's own phone into
          // the test rig: append ?debug=1 to a project URL with a PDF,
          // scroll to the viewer, and screenshot the numbers in both
          // orientations. Safe to leave in — invisible unless that query
          // param is present.
          if (/[?&]debug=1(&|$)/.test(location.search)) {
            var dbg = document.createElement('div');
            dbg.style.cssText = 'position:fixed;top:0;left:0;z-index:99999;background:rgba(0,0,0,0.85);' +
              'color:#7CFC7C;font:11px/1.5 monospace;padding:8px 10px;max-width:100vw;white-space:pre;pointer-events:none;';
            document.body.appendChild(dbg);
            var renderDbg = function () {
              var sRect = section.getBoundingClientRect();
              var wRect = bookWrap.getBoundingClientRect();
              var vv = window.visualViewport;
              dbg.textContent =
                'PDFV DEBUG\n' +
                'window.innerWidth/Height: ' + window.innerWidth + ' / ' + window.innerHeight + '\n' +
                'visualViewport w/h: ' + (vv ? Math.round(vv.width) + ' / ' + Math.round(vv.height) : 'n/a') + '\n' +
                'section rect w/h: ' + Math.round(sRect.width) + ' / ' + Math.round(sRect.height) + '\n' +
                'bookWrap rect w/h: ' + Math.round(wRect.width) + ' / ' + Math.round(wRect.height) + '\n' +
                'frameW/frameH: ' + Math.round(frameW) + ' / ' + Math.round(frameH) + '\n' +
                'devicePixelRatio raw/capped: ' + (window.devicePixelRatio || 1) + ' / ' + dpr + '\n' +
                'orientation: ' + (pageFlip ? pageFlip.getOrientation() : 'n/a') + '\n' +
                'scrollY: ' + Math.round(window.scrollY) + '\n' +
                'docScrollHeight: ' + document.documentElement.scrollHeight;
            };
            renderDbg();
            if (window.ResizeObserver) new ResizeObserver(renderDbg).observe(section);
            window.addEventListener('resize', renderDbg);
            window.addEventListener('scroll', renderDbg, { passive: true });
            if (window.visualViewport) window.visualViewport.addEventListener('resize', renderDbg);
            setInterval(renderDbg, 500);
          }
        });
      }).catch(function (err) {
        console.error('PDF viewer failed to initialize:', err);
        showPdfError(String((err && err.message) || err) + ' | ' + String((err && err.stack) || ''));
        section.remove();
      }); // unreadable PDF, or the render pipeline ran out of memory — don't leave a broken tile

      function renderPageToImage(doc, n) {
        return doc.getPage(n).then(function (page) {
          var baseViewport = page.getViewport({ scale: 1 });
          // The book itself never displays wider than ~900px (maxWidth
          // above) even on desktop, so 1400 (2800 actual px at dpr 2) was
          // rendering roughly 3x more pixels than the page ever shows —
          // most of the per-page cost (decode + canvas paint + JPEG
          // encode) for no visible sharpness gain. 1000 (2000px at dpr 2)
          // still comfortably covers it with margin.
          var targetWidth = 1000 * dpr;
          var viewport = page.getViewport({ scale: targetWidth / baseViewport.width });
          var canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          return page.render({ canvasContext: canvas.getContext('2d'), viewport: viewport }).promise.then(function () {
            return canvas.toDataURL('image/jpeg', 0.88);
          });
        });
      }

      // .pdfv__book (StPageFlip's own mount) always stays sized for a full
      // two-page spread — that's what its internal page-pairing math
      // needs — regardless of whether a single page or a spread is
      // currently showing. frameW/frameH are kept around so updateUi can
      // size the *visible* window onto it (.pdfv__book-wrap) separately.
      var frameW = 0, frameH = 0;
      function sizeBook(pageAspect) {
        // Width comes from the section's own rendered box — safe to
        // measure directly, width isn't affected by mobile Safari's
        // address bar. Height can't be measured the same way anymore:
        // .pdfv-section and .pdfv__stage both now hug their own content
        // (see their CSS) rather than claiming a fixed slice of the
        // screen, so there's no longer an independent box to read a
        // height off of — the book's size would depend on a box whose own
        // size depends on the book. visualViewport.height is the
        // intentional stand-in: it's the one API purpose-built to track
        // exactly what dvh tracks (the collapsing address bar), so it's
        // right at least as often as reading a dvh-sized box would've
        // been, and its own 'resize' event plus the interaction-based
        // resettle listeners below correct anything it gets wrong at the
        // moment this first runs.
        var rect = section.getBoundingClientRect();
        var vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
        var maxW = rect.width * 0.86, maxH = vh * 0.72;
        frameW = Math.min(maxW, maxH * 2 * pageAspect);
        frameH = frameW / (2 * pageAspect);
        // bookShift is sized in real (on-screen) CSS pixels — everything
        // else (.pdfv__book-wrap clipping, the shift/zoom transform) keys
        // off this, same as before. .pdfv__book itself is dpr times
        // bigger and scaled back down (see the dpr comment above), so it
        // always displays at exactly this size too, just at full
        // resolution underneath.
        bookShift.style.width = frameW + 'px';
        bookShift.style.height = frameH + 'px';
        bookEl.style.width = (frameW * dpr) + 'px';
        bookEl.style.height = (frameH * dpr) + 'px';
      }

      function updateUi() {
        var current = pageFlip.getCurrentPageIndex();
        var last = pageFlip.getPageCount() - 1;
        // current >= last would normally be the only thing gating
        // "next", but pageFlip's own getPageCount() reflects the padded
        // (placeholder-filled) total from the very first load — not how
        // many pages actually have real content yet — so it alone can't
        // tell a genuine last page apart from a still-blank placeholder.
        var nextDisabled = current >= last || !allPagesLoaded;
        zonePrev.setAttribute('data-disabled', current <= 0 ? 'true' : 'false');
        zoneNext.setAttribute('data-disabled', nextDisabled ? 'true' : 'false');
        arrowPrev.style.display = current <= 0 ? 'none' : '';
        arrowNext.style.display = nextDisabled ? 'none' : '';
        var orientation = pageFlip.getOrientation();
        var label;
        if (orientation === 'landscape' && current > 0 && current < last) {
          // Two pages are on screen together in a spread — figure out
          // which pair from the current (left-hand, even) page index.
          var left = current % 2 === 1 ? current : current - 1;
          label = (left + 1) + '–' + (left + 2);
        } else {
          label = String(current + 1);
        }
        countEl.textContent = label + ' / ' + numPages;

        // A single page (cover or back cover) always renders into one
        // specific half of the fixed spread-width frame — the cover into
        // the right half, the back cover into the left half (StPageFlip's
        // own convention: a lone recto page, then a lone verso page).
        // Shrinking the visible window to that one half — instead of just
        // repositioning the full frame — hides the empty other half
        // completely rather than leaving it sitting there unused; shifting
        // .pdfv__book by the same amount brings the occupied half inside
        // that window. The window shrinking is itself what keeps it
        // centered (flex parent), no separate centering math needed.
        var isSingle = current === 0 || (current === last && current !== 0);
        bookWrap.style.width = (isSingle ? frameW / 2 : frameW) + 'px';
        bookWrap.style.height = frameH + 'px';
        currentShift = current === 0 ? -50 : 0;
        applyBookTransform();
      }

      function turn(dir) {
        if (!pageFlip || isZoomed) return;
        // data-disabled on the zones/arrows is purely visual (cursor,
        // arrow visibility) — nothing about a click, wheel swipe or touch
        // swipe reaching this function actually checked it, so the real
        // gate against navigating forward into a still-blank placeholder
        // page (see allPagesLoaded above) has to live here instead.
        if (dir > 0 && !allPagesLoaded) return;
        if (dir > 0) pageFlip.flipNext(); else pageFlip.flipPrev();
      }
      zonePrev.addEventListener('click', function () { turn(-1); });
      zoneNext.addEventListener('click', function () { turn(1); });

      function setZoomOrigin(e) {
        // Origin is computed against .pdfv__book-wrap (the visible,
        // clipped window), not .pdfv__book-shift itself — that keeps its
        // full spread-width box even on a single page, so using its own
        // rect would measure against width that's half off-screen. The
        // zoom scale itself lives on .pdfv__book-shift (see
        // applyBookTransform), so that's what the origin has to be set on.
        var rect = bookWrap.getBoundingClientRect();
        bookShift.style.transformOrigin =
          (((e.clientX - rect.left) / rect.width) * 100) + '% ' + (((e.clientY - rect.top) / rect.height) * 100) + '%';
      }
      bookEl.addEventListener('click', function (e) {
        e.stopPropagation();
        isZoomed = !isZoomed;
        if (isZoomed) setZoomOrigin(e);
        bookShift.classList.toggle('is-zoomed', isZoomed);
        applyBookTransform();
      });
      bookEl.addEventListener('mousemove', function (e) { if (isZoomed) setZoomOrigin(e); });
      bookEl.addEventListener('mouseleave', function () {
        if (!isZoomed) return;
        isZoomed = false;
        bookShift.classList.remove('is-zoomed');
        applyBookTransform();
      });

      // Trackpad / Magic Mouse horizontal swipe — one clear horizontal
      // gesture turns to the next/previous view, then a short cooldown
      // ignores the rest of that same swipe instead of rifling through
      // several spreads at once.
      var wheelCooldown = false;
      section.addEventListener('wheel', function (e) {
        if (Math.abs(e.deltaX) < 24 || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
        e.preventDefault();
        if (wheelCooldown) return;
        wheelCooldown = true;
        turn(e.deltaX > 0 ? 1 : -1);
        setTimeout(function () { wheelCooldown = false; }, 700);
      }, { passive: false });

      var touchStartX = null;
      section.addEventListener('touchstart', function (e) { touchStartX = e.touches[0].clientX; }, { passive: true });
      section.addEventListener('touchend', function (e) {
        if (touchStartX == null) return;
        var dx = e.changedTouches[0].clientX - touchStartX;
        touchStartX = null;
        if (Math.abs(dx) > 50) turn(dx < 0 ? 1 : -1);
      }, { passive: true });
    }
  })();

  // --- Category cover photos: fade in + rise slightly once about half of
  // their tile has scrolled into view, then hold at that position — not
  // a one-off reveal, it un-reveals again once the tile leaves the
  // viewport (isIntersecting false), so scrolling away and back replays
  // the same fade+rise each time, rather than only ever once per page
  // load. Homepage only (#categories) — the hero tile plays no part in
  // this, it isn't inside #categories at all. ---
  if ('IntersectionObserver' in window) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var obj = entry.target.querySelector('.tile__object');
        if (obj) obj.classList.toggle('is-revealed', entry.isIntersecting);
      });
    }, { threshold: 0.5 });
    document.querySelectorAll('#categories .tile__media').forEach(function (el) {
      revealObserver.observe(el);
    });
  } else {
    document.querySelectorAll('.tile__object').forEach(function (el) {
      el.classList.add('is-revealed');
    });
  }

  // --- Mobile: no hover, so the category tile nearest the screen's
  // vertical centre gets the category colour instead (desktop keeps the
  // existing :hover rule in style.css unchanged). Re-evaluated on every
  // scroll/resize; .tile--cta (the service tile) has no category colour
  // of its own and is left out. ---
  (function () {
    var catTiles = Array.prototype.slice.call(document.querySelectorAll('#categories .tile:not(.tile--cta)'));
    if (!catTiles.length) return;
    var mobileQuery = window.matchMedia('(max-width: 760px), (max-height: 600px) and (orientation: landscape)');
    var ticking = false;
    function updateFocusedTile() {
      ticking = false;
      if (!mobileQuery.matches) {
        catTiles.forEach(function (t) { t.classList.remove('is-focused'); });
        return;
      }
      var centerY = window.innerHeight / 2;
      var nearest = null, nearestDist = Infinity;
      catTiles.forEach(function (t) {
        var r = t.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) return;
        var dist = Math.abs((r.top + r.height / 2) - centerY);
        if (dist < nearestDist) { nearestDist = dist; nearest = t; }
      });
      catTiles.forEach(function (t) { t.classList.toggle('is-focused', t === nearest); });
    }
    function requestUpdate() {
      if (!ticking) { window.requestAnimationFrame(updateFocusedTile); ticking = true; }
    }
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
    requestUpdate();
  })();

  // --- Service tile's chair blueprint: draws itself once, the first time
  // it scrolls into view (unlike the photo fade above, it doesn't replay
  // on every re-entry — a several-second multi-stage draw-in is a once-off
  // flourish, not something that should re-run every time you scroll past
  // it again). ---
  var sketchEl = document.querySelector('.tile__sketch');
  if (sketchEl) {
    if ('IntersectionObserver' in window) {
      var sketchObserver = new IntersectionObserver(function (entries, obs) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            sketchEl.classList.add('is-drawn');
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.4 });
      sketchObserver.observe(sketchEl);
    } else {
      sketchEl.classList.add('is-drawn');
    }
  }

  // --- Mobile: nav bar slides away on scroll-down, back on scroll-up ---
  (function () {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var nav = document.querySelector('.nav');
    if (!nav) return;
    var lastY = window.scrollY;
    var navTicking = false;
    // Was reacting to the raw, single-frame y-vs-previous-y delta -- on a
    // real touch/trackpad gesture that's never perfectly monotonic (hand
    // tremor, momentum deceleration, elastic overshoot all cause tiny
    // reversals mid-gesture), so the slide-out kept re-triggering and
    // reversing several times within one scroll, reading as "dragged along
    // with the finger" rather than a clean, committed animation. The CSS
    // transition itself (see .nav.is-hidden, style.css) was always a fixed
    // 0.3s animation, not finger-coupled -- what needed fixing was this
    // trigger logic re-firing on every one of those micro-reversals. Fix:
    // only commit to hide/show once scroll has moved NAV_HIDE_TOLERANCE px
    // in one direction since the last commit (not since the last frame),
    // so a small, deliberate scroll still triggers it quickly, but the
    // in-between wobble that used to flip it back and forth no longer
    // does -- lastY only advances on an actual commit, not every frame.
    var NAV_HIDE_TOLERANCE = 12;
    function updateNavVisibility() {
      // Width-only wasn't enough: a phone in landscape is often wider
      // than 760px (reported: the nav then never hid on scroll there) --
      // also treated as mobile once the screen is short, regardless of
      // width, since that's what actually distinguishes a rotated phone
      // from a real desktop window.
      var isMobile = window.matchMedia('(max-width: 760px), (max-height: 600px) and (orientation: landscape)').matches;
      var menuOpen = menuPanel && menuPanel.classList.contains('is-open');
      var y = window.scrollY;
      if (!isMobile || menuOpen || y <= 80) {
        nav.classList.remove('is-hidden');
        lastY = y;
        navTicking = false;
        return;
      }
      var delta = y - lastY;
      if (delta > NAV_HIDE_TOLERANCE) {
        nav.classList.add('is-hidden');
        lastY = y;
      } else if (delta < -NAV_HIDE_TOLERANCE) {
        nav.classList.remove('is-hidden');
        lastY = y;
      }
      // Within tolerance: leave lastY untouched so the next frame's delta
      // keeps accumulating from the same baseline instead of resetting.
      navTicking = false;
    }
    window.addEventListener('scroll', function () {
      if (!navTicking) {
        window.requestAnimationFrame(updateNavVisibility);
        navTicking = true;
      }
    }, { passive: true });
  })();

  // --- Scroll parallax: tile captions, hero zoom ---
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var parallaxEls = document.querySelectorAll('.tile__caption');
  var heroContent = document.querySelector('.hero-tile__content');
  var heroTile = document.querySelector('.hero-tile');
  // About/Awards/Service/Contact glass cards (mobile only -- desktop's
  // two full-screen About/Awards panels have no floating card to move,
  // each *is* the whole screen, and Service/Contact simply don't show a
  // card at all on desktop). Same "how far through the viewport is this
  // element" math as the tile captions above, just on the cards directly
  // instead of a caption relative to its tile -- a handful of elements
  // total here, so no need for the IntersectionObserver-tracked active
  // set that's worth it for a category page's couple dozen captions.
  var stackCards = document.querySelectorAll('.stack__panel .stack__content, .hero-glass-card');
  var stackCardMq = window.matchMedia('(max-width: 760px), (max-height: 600px) and (orientation: landscape)');

  // --- Stack pages (About/Awards) ---
  // The "stop exactly at each panel, never overshoot into the footer"
  // behaviour used to be hand-rolled here: a wheel listener computing
  // pixel boundaries and animating window.scrollTo toward them. Reported
  // repeatedly to still overshoot into the footer regardless, most
  // recently on Safari with trackpad input -- almost certainly because a
  // trackpad's momentum curve is decided by the OS/browser the instant
  // the gesture starts, so a JS preventDefault() several frames later can
  // lose that race. That's now done with plain CSS scroll-snap instead
  // (.stack becomes its own scroll container on desktop, see style.css) --
  // the browser itself is what decides where momentum lands, so there's
  // no race left to lose. All that's left here is wiring the two visible
  // arrow buttons to scroll between panels; scrollIntoView finds .stack
  // as the nearest scrollable ancestor on desktop (where it's the
  // container) and falls back to the page's own scroll on mobile (where
  // .stack is plain flow again) with no branching needed either way.
  (function () {
    var stackEl = document.querySelector('.stack');
    if (!stackEl) return;
    // Not :scope > -- panels live one level deeper, under .stack__group,
    // not as direct children of .stack itself. Depth-agnostic here on
    // purpose so this keeps working regardless of what wraps them.
    var panels = stackEl.querySelectorAll('.stack__panel');
    if (panels.length < 2) return;
    var scrollCueBtn = document.getElementById('scrollCueBtn');
    if (scrollCueBtn) {
      scrollCueBtn.addEventListener('click', function () {
        panels[1].scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    var scrollCueBtnUp = document.getElementById('scrollCueBtnUp');
    if (scrollCueBtnUp) {
      scrollCueBtnUp.addEventListener('click', function () {
        panels[0].scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  })();

  // mandatory scroll-snap-type (see .stack in style.css) is what
  // guarantees every panel-to-panel transition above always lands
  // cleanly on a full panel, never skipped past, never left mid-scroll
  // on a seam -- but it does that by always completing the *entire*
  // remaining distance to the nearest snap point, which past the last
  // panel means any scroll input at all auto-completes the rest of the
  // way into the footer, read as the footer scrolling itself in rather
  // than being scrolled to. Only toggling to a softer snap (see
  // .stack--softened-end in style.css) once scrollTop has actually
  // reached the last panel keeps that crisp landing everywhere above it
  // untouched, while letting the tail end past it move proportionally
  // with the actual scroll input instead. A plain scroll listener
  // toggling one class -- not driving scrollTo()/preventDefault() by
  // hand -- so there's no reintroducing the overshoot race that CSS
  // scroll-snap replaced in the first place (see the comment above).
  (function () {
    var stackEl = document.querySelector('.stack');
    if (!stackEl) return;
    var panels = stackEl.querySelectorAll('.stack__panel');
    if (!panels.length) return;
    var lastPanel = panels[panels.length - 1];
    var desktopMq = window.matchMedia('(min-width: 761px)');
    var scheduled = false;
    function update() {
      scheduled = false;
      if (!desktopMq.matches) { stackEl.classList.remove('stack--softened-end'); return; }
      if (stackEl.scrollTop >= lastPanel.offsetTop) {
        stackEl.classList.add('stack--softened-end');
      } else {
        stackEl.classList.remove('stack--softened-end');
      }
    }
    stackEl.addEventListener('scroll', function () {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(update);
    }, { passive: true });
    update();
  })();

  // Awards list is fetched and rendered from about-content.txt at runtime
  // instead of being hand-written here -- add a new "- Jahr | Text" (or
  // "- Jahr | Text | Link") line to that file and push, and it shows up on
  // the next page load with no HTML/script change needed. An entry with a
  // link gets wrapped in one automatically, plus the three pulsing arrow
  // chevrons at the end of its text; without one it's a plain row. The
  // rows already in the HTML are the last-known-good fallback -- shown
  // as-is if the fetch fails or the file's shape changes unexpectedly, so
  // a network hiccup never means an empty Awards section.
  (function () {
    var timelineEl = document.getElementById('awardsTimeline');
    if (!timelineEl) return;

    function escapeHtml(value) {
      return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }

    // Pulls just the "AwardsListe:" block out of one language section
    // (everything from the "--- DEUTSCH ---" / "--- ENGLISH ---" marker up
    // to the next one, or end of file) -- consecutive "- " lines starting
    // right after the "AwardsListe:" line, stopping at the first line that
    // isn't one (blank line or next field, either way the list is done).
    function parseAwardsListe(fullText, sectionMarker) {
      var sectionStart = fullText.indexOf(sectionMarker);
      if (sectionStart === -1) return null;
      var section = fullText.slice(sectionStart + sectionMarker.length);
      var nextSection = section.indexOf('\n--- ');
      if (nextSection !== -1) section = section.slice(0, nextSection);
      var listStart = section.indexOf('AwardsListe:');
      if (listStart === -1) return null;
      var lines = section.slice(listStart + 'AwardsListe:'.length).split('\n');
      var entries = [];
      var started = false;
      for (var i = 0; i < lines.length; i++) {
        var m = lines[i].match(/^\s*-\s*(.+)$/);
        if (m) {
          started = true;
          var parts = m[1].split('|').map(function (s) { return s.trim(); });
          entries.push({ jahr: parts[0] || '', text: parts[1] || '', url: parts[2] || null });
          continue;
        }
        // The very first line right after "AwardsListe:" is always the
        // empty string from that line's own trailing newline -- skip past
        // it before any "- " entry has been seen; once inside the list,
        // any non-"- " line (blank or otherwise) really does mean it's over.
        if (!started && lines[i].trim() === '') continue;
        break;
      }
      return entries;
    }

    function renderRow(jahr, de, en, url) {
      var jahrHtml = escapeHtml(jahr);
      if (!url) {
        return '<div class="timeline__row"><time>' + jahrHtml + '</time>'
          + '<span data-lang="de">' + escapeHtml(de) + '</span><span data-lang="en">' + escapeHtml(en) + '</span></div>';
      }
      var arrows = '<span class="award-arrows" aria-hidden="true"><span></span><span></span><span></span></span>';
      var hrefHtml = escapeHtml(url);
      return '<div class="timeline__row">'
        + '<a href="' + hrefHtml + '" target="_blank" rel="noopener" style="display:contents;color:inherit;text-decoration:none;">'
        + '<time>' + jahrHtml + '</time>'
        + '<span data-lang="de">' + escapeHtml(de) + arrows + '</span><span data-lang="en">' + escapeHtml(en) + arrows + '</span>'
        + '</a></div>';
    }

    fetch('about-content.txt').then(function (res) {
      return res.ok ? res.text() : null;
    }).then(function (text) {
      if (!text) return;
      var de = parseAwardsListe(text, '--- DEUTSCH ---');
      var en = parseAwardsListe(text, '--- ENGLISH ---');
      if (!de || !en || !de.length || de.length !== en.length) return;
      var html = de.map(function (d, i) {
        return renderRow(d.jahr, d.text, en[i].text, d.url || en[i].url || null);
      }).join('');
      timelineEl.innerHTML = html;
      updateUmlautSpacing(document.documentElement.getAttribute('data-lang') || 'de');
    }).catch(function () { /* fetch failed -- keep the static fallback rows */ });
  })();

  var projectHero = document.querySelector('.project-hero__overlay');
  var projectHeroSection = projectHero ? projectHero.closest('.project-hero') : null;
  // The docked title stays position:fixed for the *entire* rest of the
  // scroll range by design (a persistent page label, not just a docking
  // animation) — fine as long as whatever comes after the hero has
  // enough distance to never reach the same on-screen band the title
  // occupies. That held as long as the hero (and, on editorial projects,
  // the old full-viewport PDF-viewer section) was tall enough on its
  // own; once the PDF viewer was shrunk to hug its own content, "Über
  // das Projekt" could end up scrolling into view directly underneath —
  // and unlike a normal in-flow element, a position:fixed one has no
  // way to be pushed out of the way by layout, so it just sat on top of
  // the heading. getContentAfterHero() + the check in updateParallax
  // below fade the title out once that actually happens, instead of
  // assuming there's always going to be enough distance.
  function getContentAfterHero() {
    var el = projectHeroSection && projectHeroSection.nextElementSibling;
    while (el && el.classList.contains('pdfv-section')) el = el.nextElementSibling;
    return el;
  }
  // Editorial projects insert a .pdfv-section between the hero and the
  // real "About" section (see initPdfViewer) — its own heading
  // ("Wirf einen Blick hinein!") is a second, independent thing the
  // docked title can end up sitting on top of, well before scrolling as
  // far as the About section. Checked as a separate candidate rather
  // than folded into getContentAfterHero(), since which one is actually
  // on screen (if either) depends on how far scrolled.
  function getOverlapSections() {
    var sections = [];
    var pdfSection = document.querySelector('.pdfv-section');
    if (pdfSection) sections.push(pdfSection);
    var afterHero = getContentAfterHero();
    if (afterHero) sections.push(afterHero);
    return sections;
  }
  var projectHeroNav = document.querySelector('.nav__mark');
  // Distance over which the big overlay title docks into the nav bar — a
  // fixed value (not tied to the title's own height) so the motion feels
  // the same regardless of how long the title text is. Was shortened from
  // 200 to 120 at one point specifically so scrolling back up from deep in
  // the page wouldn't grow the title back until nearly at the very top
  // (see is-docked-static below) -- raised partway back up per a later
  // request for the initial dock-in (and, on category pages, the new
  // intro text's fade-out) to read less abrupt. Trade-off is the same
  // scroll-up threshold widening back out a bit with it, since both
  // directions share this one value -- 180 splits the difference rather
  // than reverting to the full 200.
  var PROJECT_DOCK_RANGE = 180;
  // Mobile only (see the dockMq branch in updateParallax below) -- there's
  // no docking there, but the title/intro still get a small extra upward
  // drift on top of their normal document-flow scroll movement, so they
  // read as exiting the top of the screen a bit faster than the rest of
  // the page instead of moving at exactly the same rate as everything
  // else. 0.22 means "22% faster than the page" -- kept deliberately
  // subtle per request ("leicht").
  var MOBILE_HERO_PARALLAX = 0.22;
  var projectHeroNatural = null;
  var projectHeroDock = null;
  var projectHeroTitleEl = projectHero ? projectHero.querySelector('.project-hero__title') : null;
  // Category pages only (see .project-hero__intro in style.css) -- null on
  // every project detail page, which the code below already treats as
  // "nothing to do" everywhere it's checked.
  var projectHeroIntroEl = projectHero ? projectHero.querySelector('.project-hero__intro') : null;
  var projectHeroIntroNatural = null;
  // Once fully docked, the title is switched to position:fixed at the
  // exact on-screen spot the live transform would otherwise keep
  // recomputing every frame to hold it at — mathematically identical
  // (verified below), but static, so it stops touching the DOM for
  // the entire rest of the scroll range instead of updating (and
  // fighting the compositor's own smooth native scroll) on every frame.
  // That per-frame churn while "parked" was the remaining source of the
  // reported jitter even after the docking math itself was correct.
  var projectHeroDockedStatic = null;
  function measureProjectHero() {
    if (!projectHero || !projectHeroTitleEl) return;
    var prevTransform = projectHeroTitleEl.style.transform;
    projectHeroTitleEl.style.position = '';
    projectHeroTitleEl.style.top = '';
    projectHeroTitleEl.style.left = '';
    projectHeroTitleEl.style.transform = 'none';
    projectHeroDockedStatic = null;
    // Measured on the title element itself, not the padded wrapper around
    // it — the wrapper's padding-top is what pushes the big title down
    // from the very top of the section, but transforming the wrapper
    // would scale that padding too, leaving the title's rendered position
    // offset from the docked target by (padding * scale) instead of
    // landing exactly on it. Transforming the title directly sidesteps
    // that entirely: its own top-left is the only thing that has to line
    // up with the docked target.
    var rect = projectHeroTitleEl.getBoundingClientRect();
    projectHeroNatural = {
      // Stored as document-relative (rect.top is viewport-relative at the
      // current scroll position) so it stays valid no matter when/where
      // we're scrolled to when this runs. left doesn't need the same
      // scrollY correction — horizontal scroll position never changes.
      top: rect.top + window.scrollY,
      left: rect.left,
      height: rect.height
    };
    projectHeroTitleEl.style.transform = prevTransform;
    // Same idea as the title measurement above, kept separate rather than
    // folded into one loop since the two elements need different stored
    // fields (the title also tracks fontSize/height for the dock-target
    // math, the intro doesn't need either).
    if (projectHeroIntroEl) {
      var prevIntroTransform = projectHeroIntroEl.style.transform;
      var prevIntroOpacity = projectHeroIntroEl.style.opacity;
      projectHeroIntroEl.style.transform = 'none';
      projectHeroIntroEl.style.opacity = '';
      var introRect = projectHeroIntroEl.getBoundingClientRect();
      projectHeroIntroNatural = { top: introRect.top + window.scrollY, left: introRect.left };
      projectHeroIntroEl.style.transform = prevIntroTransform;
      projectHeroIntroEl.style.opacity = prevIntroOpacity;
    }
    // Docked target is measured once here (and again on resize) rather
    // than every scroll frame — .nav__mark only actually moves on resize
    // (this whole dock system is desktop-only, where the nav itself never
    // hides), so re-reading its rect on every single scroll tick was pure
    // wasted layout work.
    if (projectHeroNav) {
      var navRect = projectHeroNav.getBoundingClientRect();
      // The logo's own *rendered* height, not nav__mark's text font-size
      // (1.5rem, carried over from when the mark was still plain text --
      // it wraps an <img> now and that value has nothing left to do with
      // its actual on-screen size, which is what threw off the docked
      // title's scale here: "logo and title size/arrangement mixed up").
      // Scaling the docked title to match the logo's real height directly
      // is what keeps the two in proportion regardless of how the logo
      // image itself is later resized in CSS.
      var navLogoImg = projectHeroNav.querySelector('img');
      var navLogoH = navLogoImg ? navLogoImg.getBoundingClientRect().height : 44;
      // Docked title's line-height targets slightly *larger* than the
      // logo, not equal to it -- a title that's merely the same size as
      // a small wordmark reads as an afterthought; a touch bigger reads
      // as the actual page label the logo sits beside.
      var targetHeightPx = navLogoH * 1.2;
      var minScale = Math.min(1, targetHeightPx / projectHeroNatural.height);
      // Desktop docks to the right of the nav name instead of the title's
      // own natural left gutter, which would otherwise land both at the
      // same x position and read as overlapping/smashed-together text.
      // Mobile can't do the same thing — .nav__mark wraps to two shorter
      // lines there and the lang toggle/menu button sit much closer in,
      // so the same fixed offset runs straight into them — so instead it
      // docks in the clear band directly below the whole nav row (not
      // beside the name at all), using --nav-h as the row's real height
      // rather than nav__mark's own (shorter) box. That clear separation
      // is what actually matters: nav's own show/hide is driven by scroll
      // direction while the title's dock/undock is driven by scroll
      // position, so they can briefly disagree (e.g. a small scroll-up
      // deep in the page re-shows nav immediately but doesn't undock the
      // title) — docking beside the name meant that disagreement showed
      // up as the title sitting right on top of it.
      var isDesktop = window.matchMedia('(min-width: 761px)').matches;
      var navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 92;
      // Both vertically centred on the same line -- the logo's own
      // vertical centre, which (being flex-centred inside .nav__inner
      // alongside the language toggle and menu button) is also theirs.
      // Centring the docked title against that shared line, rather than
      // the previous top-edge-flush alignment, is what actually reads as
      // "logo and title sit on one line together" instead of offset from
      // each other.
      var navMidY = navRect.top + navRect.height / 2;
      var dockedTitleH = projectHeroNatural.height * minScale;
      projectHeroDock = {
        top: isDesktop ? (navMidY - dockedTitleH / 2) : navH + 12,
        left: isDesktop ? navRect.right + 24 : projectHeroNatural.left,
        scale: minScale
      };
    }
  }
  if (projectHero) {
    measureProjectHero();
    // Mobile browsers fire 'resize' while their address bar collapses/
    // expands during an ordinary scroll (most reliably scrolling back up,
    // when it re-expands) — that only changes window.innerHeight, never
    // innerWidth. Re-measuring on every one of those mid-scroll re-reads
    // the title's own rect and momentarily strips its transform (see
    // measureProjectHero above), fighting the same frame's scroll-driven
    // transform update and reading as the docked title jittering. An
    // actual orientation change or real viewport resize always changes
    // the width too, so gating on that keeps the genuine cases covered.
    var lastInnerWidth = window.innerWidth;
    window.addEventListener('resize', function () {
      if (window.innerWidth === lastInnerWidth) return;
      lastInnerWidth = window.innerWidth;
      measureProjectHero();
    });
    // Exposed for js/project.js (the /404.html fallback template): its
    // title starts empty and is filled in slightly after this script
    // already ran, so it needs to trigger a re-measurement once the real
    // title text (and therefore the element's real size) is in place.
    window.__remeasureProjectHero = measureProjectHero;
    // Anton (the title/intro font) loads via font-display:swap (see
    // css/style.css) -- text first renders in the fallback stack, then
    // reflows once the real woff2 finishes fetching, at whatever moment
    // that happens to land relative to this script's own (async) run.
    // Measuring before that swap records the fallback font's (wider/
    // narrower) box as "natural", so the whole dock animation -- title
    // and intro both -- animates toward/from a stale reference point:
    // reported as the docked block drifting sideways instead of
    // straight up, direction varying run to run with the network race.
    // document.fonts.ready resolves once every @font-face actually used
    // on the page has finished loading (or immediately, if it already
    // has by this point) -- re-measuring then always captures the
    // final, post-swap layout regardless of which happened first.
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measureProjectHero);
    }
  }

  // Only tile captions actually near the viewport are tracked here — on a
  // category page with a couple dozen tiles, reading getBoundingClientRect
  // for every single one of them on every scroll frame (most of them
  // nowhere near the screen) was slow enough to overrun the frame budget
  // during scroll, and since the docking title's own transform update
  // below runs in this same rAF callback, that slowdown showed up as the
  // title stuttering/jittering while scrolling, not just the captions.
  var activeParallaxEls = [];
  if (parallaxEls.length) {
    if ('IntersectionObserver' in window) {
      var parallaxObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var idx = activeParallaxEls.indexOf(entry.target);
          if (entry.isIntersecting) {
            if (idx === -1) activeParallaxEls.push(entry.target);
          } else if (idx !== -1) {
            activeParallaxEls.splice(idx, 1);
          }
        });
      }, { rootMargin: '50% 0px 50% 0px' });
      parallaxEls.forEach(function (el) { parallaxObserver.observe(el); });
    } else {
      activeParallaxEls = Array.prototype.slice.call(parallaxEls);
    }
  }

  // Project/category titles keep the grow-and-dock-into-the-nav animation
  // on desktop only -- on mobile the title just sits at its natural size
  // and position (no JS-driven transform at all), scrolling itself out of
  // view via ordinary document flow same as any other content, at the
  // user's request to drop the movement effect there specifically. It
  // used to also be explicitly tied to the nav's own show/hide via a
  // mirrored CSS class -- removed (see the mobile rule in style.css, and
  // its own comment) once that turned out to be redundant with the title
  // already being gone from view by then anyway, and the likely source of
  // a reported real-device scroll glitch.
  var projectHeroDockMq = window.matchMedia('(max-width: 760px)');

  if (!reduceMotion && (parallaxEls.length || heroContent || projectHero || stackCards.length)) {
    // A persistent rAF loop, not 'scroll'-event-triggered — on mobile,
    // 'scroll' events during momentum/inertial scrolling can fire less
    // often than the browser actually paints, so a handler gated on them
    // recalculates late and the JS-driven transform visibly steps/lags
    // behind the rest of the page, which scrolls smoothly via the
    // compositor regardless. Reading scrollY fresh on every rendered
    // frame instead keeps this in lockstep with native scrolling — this
    // was the real source of the docking title "jittering", worse on
    // scroll-up because that's usually the faster momentum phase.
    function updateParallax() {
      var vh = window.innerHeight;
      activeParallaxEls.forEach(function (el) {
        var rect = el.parentElement.getBoundingClientRect();
        var center = rect.top + rect.height / 2;
        var offset = (center - vh / 2) / vh; // -0.5 .. 0.5 roughly
        var px = Math.max(-16, Math.min(16, offset * 26));
        el.style.transform = 'translateY(' + px.toFixed(1) + 'px)';
      });
      if (stackCards.length) {
        if (stackCardMq.matches) {
          stackCards.forEach(function (card) {
            var rect = card.getBoundingClientRect();
            var center = rect.top + rect.height / 2;
            var offset = (center - vh / 2) / vh; // -0.5 .. 0.5 roughly
            var px = Math.max(-20, Math.min(20, offset * 26));
            card.style.transform = 'translateY(' + px.toFixed(1) + 'px)';
          });
        } else {
          // Desktop: no card to move (see the var's own comment) -- clears
          // any transform left over from a resize down from mobile rather
          // than leaving the card stuck at its last mobile offset.
          stackCards.forEach(function (card) { card.style.transform = ''; });
        }
      }
      if (heroContent && heroTile) {
        var heroHeight = heroTile.offsetHeight || vh;
        var progress = Math.max(0, Math.min(1, window.scrollY / heroHeight));
        var scale = 1 - progress * 0.14;
        heroContent.style.transform = 'scale(' + scale.toFixed(3) + ')';
      }
      if (projectHero && projectHeroNatural && projectHeroDock && !projectHeroDockMq.matches) {
        if (window.scrollY >= PROJECT_DOCK_RANGE) {
          // Fully docked and staying that way for the entire rest of the
          // scroll range below — park it as position:fixed at exactly
          // where the live transform (dockProgress === 1 case, below)
          // would otherwise keep landing it every single frame: dock.top/
          // left directly, scale(dock.scale), no translateY/scrollY term
          // needed at all since position:fixed already tracks the
          // viewport on its own. Written once per docked "session"
          // (guarded on the flag), not every frame.
          if (projectHeroDockedStatic !== true) {
            projectHeroTitleEl.style.position = 'fixed';
            projectHeroTitleEl.style.top = projectHeroDock.top.toFixed(1) + 'px';
            projectHeroTitleEl.style.left = projectHeroDock.left.toFixed(1) + 'px';
            projectHeroTitleEl.style.transform = 'scale(' + projectHeroDock.scale.toFixed(3) + ')';
            // Category pages only (see .project-hero__intro) -- by
            // dockProgress === 1 it's already faded to opacity 0 in the
            // live branch below, this just parks it there for the same
            // reason the title gets parked as position:fixed above (no
            // per-frame work needed once it can't move any further).
            if (projectHeroIntroEl) projectHeroIntroEl.style.opacity = '0';
            projectHeroDockedStatic = true;
          }
          // The one thing a parked position:fixed title can't do on its
          // own is get out of the way of content scrolling up underneath
          // it, so this checks for it directly every frame while docked
          // — a couple of read-only getBoundingClientRect() calls per
          // section, cheap next to the per-element work already
          // happening above in this same function. Sections are resolved
          // lazily (not cached at setup), since the PDF viewer section
          // one of them lives in isn't in the DOM yet until its own
          // async fetch resolves.
          //
          // Checked against a section's *content* range (its own top
          // edge plus its own padding-top, through to its bottom), not
          // just its first heading — an earlier version only checked the
          // first heading (e.g. "Über das Projekt") and un-faded the
          // title again as soon as that heading scrolled past, even
          // though later content in the very same section (a Kategorie/
          // Land/Jahr list, further paragraphs) could still be sitting
          // right under it. Skipping the section's own padding-top
          // specifically (rather than using its raw top edge) is what
          // avoids the *opposite* mistake: without that, the title would
          // fade the moment that top padding — empty space, no visible
          // text — alone reached the dock zone, well before anything
          // real did. And against the title's own current rendered box,
          // not a re-derived estimate from natural size × dock scale
          // (which doesn't hold for every title — a longer one can wrap
          // to a different number of lines at the docked size than at
          // full size); opacity doesn't affect layout, so reading it
          // directly stays accurate even while already faded out.
          var titleRect = projectHeroTitleEl.getBoundingClientRect();
          var dockBottom = titleRect.bottom + 8;
          var overlapping = getOverlapSections().some(function (sec) {
            var rect = sec.getBoundingClientRect();
            var contentTop = rect.top + (parseFloat(getComputedStyle(sec).paddingTop) || 0);
            return contentTop < dockBottom && rect.bottom > titleRect.top;
          });
          projectHeroTitleEl.style.opacity = overlapping ? '0' : '';
          projectHeroTitleEl.style.pointerEvents = overlapping ? 'none' : '';
        } else {
          projectHeroTitleEl.style.opacity = '';
          projectHeroTitleEl.style.pointerEvents = '';
          if (projectHeroDockedStatic !== false) {
            projectHeroTitleEl.style.position = '';
            projectHeroTitleEl.style.top = '';
            projectHeroTitleEl.style.left = '';
            projectHeroDockedStatic = false;
          }
          var dockProgress = Math.max(0, Math.min(1, window.scrollY / PROJECT_DOCK_RANGE));
          // Kept position:static (normal flow) the whole time this branch
          // runs — this transform both slides/shrinks it toward the
          // docked spot AND cancels the element's own natural scroll-away
          // drift as it approaches fully docked (translateY grows 1:1
          // with scrollY), which is what makes the handoff to the fixed
          // branch above seamless at dockProgress === 1. translateX has
          // no such drift to cancel (the page never scrolls horizontally)
          // — it just slides left→right toward the docked spot, same as
          // translateY does top→bottom.
          var translateX = dockProgress * (projectHeroDock.left - projectHeroNatural.left);
          var translateY = dockProgress * (projectHeroDock.top - projectHeroNatural.top) + window.scrollY;
          var scale = 1 - dockProgress * (1 - projectHeroDock.scale);
          projectHeroTitleEl.style.transform = 'translate(' + translateX.toFixed(1) + 'px, ' + translateY.toFixed(1) + 'px) scale(' + scale.toFixed(3) + ')';
          // Category pages only -- mirrors the exact same formula shape as
          // the title's own transform just above (same dockProgress/scale,
          // its own natural top/left), so it reads as "riding along with"
          // the title rather than a second, independent motion. Docked
          // target's top sits just under where the title will land once
          // fully docked (natural title height scaled down the same
          // amount) -- doesn't need to be exact since opacity has already
          // reached 0 by the time it would matter. Opacity fades in exact
          // lockstep with dockProgress, so it's fully gone the instant the
          // title finishes docking, never before or after.
          if (projectHeroIntroEl && projectHeroIntroNatural) {
            var introTargetTop = projectHeroDock.top + projectHeroNatural.height * projectHeroDock.scale + 6;
            var introTranslateX = dockProgress * (projectHeroDock.left - projectHeroIntroNatural.left);
            var introTranslateY = dockProgress * (introTargetTop - projectHeroIntroNatural.top) + window.scrollY;
            projectHeroIntroEl.style.transform = 'translate(' + introTranslateX.toFixed(1) + 'px, ' + introTranslateY.toFixed(1) + 'px) scale(' + scale.toFixed(3) + ')';
            projectHeroIntroEl.style.opacity = String(1 - dockProgress);
          }
        }
      } else if (projectHero && projectHeroTitleEl && projectHeroDockMq.matches) {
        // Mobile: no docking (desktop-only, see the branch above). The
        // title/intro already move with the page for free just by being
        // normal document flow inside .project-hero -- this only adds a
        // small extra upward drift on top of that, so they read as exiting
        // the top of the screen a bit faster than everything else instead
        // of at the exact same rate. Also clears any position:fixed/top/
        // left/opacity a previous desktop-docked state may have left
        // behind (e.g. resizing down from a docked desktop window) --
        // this branch is otherwise the only thing touching these elements
        // once the media query flips, so a leftover fixed position would
        // never get cleared on its own.
        if (projectHeroDockedStatic !== false) {
          projectHeroTitleEl.style.position = '';
          projectHeroTitleEl.style.top = '';
          projectHeroTitleEl.style.left = '';
          projectHeroTitleEl.style.opacity = '';
          projectHeroTitleEl.style.pointerEvents = '';
          projectHeroDockedStatic = false;
        }
        var mobileParallaxY = (-window.scrollY * MOBILE_HERO_PARALLAX).toFixed(1) + 'px';
        projectHeroTitleEl.style.transform = 'translateY(' + mobileParallaxY + ')';
        if (projectHeroIntroEl) {
          projectHeroIntroEl.style.opacity = '';
          projectHeroIntroEl.style.transform = 'translateY(' + mobileParallaxY + ')';
        }
      }
      window.requestAnimationFrame(updateParallax);
    }
    updateParallax();
  }

  // --- Contact form: submit via fetch to api/contact.js instead of the
  // browser's own mailto: handling, which just hands off to whatever mail
  // client is installed (or nothing, especially on mobile) instead of
  // actually sending anything. action/method/enctype stay in the HTML as
  // a fallback for the rare case JS fails to load. ---
  var contactForm = document.getElementById('contactForm');
  if (contactForm) {
    contactForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var submitBtn = contactForm.querySelector('button[type="submit"]');
      var payload = {
        name: contactForm.name.value,
        email: contactForm.email.value,
        subject: contactForm.subject.value,
        message: contactForm.message.value,
        company: contactForm.company.value,
        // Drives which language the confirmation mail sent back to the
        // visitor is written in -- same toggle already showing/hiding
        // every data-lang span sitewide, no separate detection needed.
        lang: document.documentElement.getAttribute('data-lang') || 'de',
      };
      contactForm.classList.remove('form--success', 'form--error');
      contactForm.classList.add('form--sending');
      submitBtn.disabled = true;
      fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (json) {
            if (!(r.ok && json.ok)) console.error('Contact form error:', json);
            return r.ok && json.ok;
          });
        })
        .then(function (ok) {
          contactForm.classList.remove('form--sending');
          if (ok) {
            contactForm.classList.add('form--success');
            contactForm.reset();
          } else {
            contactForm.classList.add('form--error');
            submitBtn.disabled = false;
          }
        })
        .catch(function (err) {
          console.error('Contact form request failed:', err);
          contactForm.classList.remove('form--sending');
          contactForm.classList.add('form--error');
          submitBtn.disabled = false;
        });
    });
  }

  // --- Hintergrund-Muster (Impressum/Datenschutz): Drift2 + Mattglas ---
  // Aus dem Farbpalette-Artefakt übernommen -- siehe die großen Kommentare
  // bei .site-pattern-bg in style.css für die Loop-/Permutations-Logik.
  (function () {
    var mounts = document.querySelectorAll('[data-pattern-tracks]');
    if (!mounts.length) return;

    var LAYOUT = [
      { x: 0, y: 0, w: 23.02, h: 15.51, t: 'c', r: 0 },
      { x: 25.66, y: 0, w: 23.02, h: 15.51, t: 'c', r: 0 },
      { x: 88.49, y: 0, w: 11.51, h: 15.51, t: 'h', r: 90 },
      { x: 51.32, y: 7.75, w: 23.02, h: 7.75, t: 'h', r: 180 },
      { x: 0.28, y: 16.9, w: 11.51, h: 15.51, t: 'h', r: 270 },
      { x: 11.79, y: 16.9, w: 11.51, h: 15.51, t: 'h', r: 90 },
      { x: 25.66, y: 16.9, w: 11.51, h: 15.51, t: 'h', r: 270 },
      { x: 51.32, y: 16.9, w: 23.02, h: 15.51, t: 'c', r: 0 },
      { x: 76.98, y: 16.9, w: 23.02, h: 15.51, t: 'c', r: 0 },
      { x: 0, y: 33.8, w: 23.02, h: 15.51, t: 'c', r: 0 },
      { x: 25.66, y: 33.8, w: 23.02, h: 15.51, t: 'c', r: 0 },
      { x: 51.32, y: 33.8, w: 23.02, h: 15.51, t: 'c', r: 0 },
      { x: 76.98, y: 33.8, w: 23.02, h: 7.75, t: 'h', r: 0 },
      { x: 76.98, y: 41.55, w: 23.02, h: 7.75, t: 'h', r: 180 },
      { x: 51.32, y: 50.69, w: 11.51, h: 15.51, t: 'h', r: 270 },
      { x: 0, y: 50.7, w: 23.02, h: 15.51, t: 'c', r: 0 },
      { x: 76.98, y: 50.7, w: 23.02, h: 15.51, t: 'c', r: 0 },
      { x: 25.66, y: 58.45, w: 23.02, h: 7.75, t: 'h', r: 180 },
      { x: 11.51, y: 67.59, w: 11.51, h: 15.51, t: 'h', r: 90 },
      { x: 25.66, y: 67.59, w: 23.02, h: 15.51, t: 'c', r: 0 },
      { x: 51.32, y: 67.59, w: 23.02, h: 15.51, t: 'c', r: 0 },
      { x: 76.98, y: 67.59, w: 23.02, h: 7.75, t: 'h', r: 0 },
      { x: 51.32, y: 84.49, w: 23.02, h: 15.51, t: 'c', r: 0 },
      { x: 76.98, y: 84.49, w: 23.02, h: 15.51, t: 'a', r: 0 }
    ];
    var CIRCLE_SVG = '<svg viewBox="0 0 100 100" fill="currentColor"><circle cx="50" cy="50" r="50"/></svg>';
    var DOME_SVG = '<svg viewBox="0 0 100 50" fill="currentColor"><path d="M0,50 A50,50 0 0 1 100,50 Z"/></svg>';
    var BULGE_SVG = '<svg viewBox="0 0 50 100" fill="currentColor"><path d="M50,0 A50,50 0 0 0 50,100 Z"/></svg>';
    var COL_DEFS = [
      { start: 0, width: 23.02 },
      { start: 25.66, width: 23.02 },
      { start: 51.32, width: 23.02 },
      { start: 76.98, width: 23.02 }
    ];
    function shapeSvg(entry) {
      if (entry.t === 'c' || entry.t === 'a') return CIRCLE_SVG;
      return entry.w < entry.h ? BULGE_SVG : DOME_SVG;
    }
    function shapeRot(entry) {
      if (entry.t === 'c' || entry.t === 'a') return 0;
      if (entry.w < entry.h) return entry.r === 90 ? 0 : 180;
      return entry.r;
    }
    var COLUMN_CONTENT = COL_DEFS.map(function (col) {
      return LAYOUT.filter(function (e) { return (e.x + e.w / 2) > col.start && (e.x + e.w / 2) < col.start + col.width; })
        .map(function (e) {
          return { localX: (e.x - col.start) / col.width * 100, localW: e.w / col.width * 100, y: e.y, h: e.h, entry: e };
        });
    });
    // The poster's own aspect ratio -- one "lap" through a column's content
    // (0-100% in x/y/w/h) always corresponds to this many px of height per
    // px of column width, wherever that column actually renders. Needed
    // because these pages span their *entire*, very different-per-language
    // height (a GDPR privacy page in German is much longer than in
    // English), not one fixed card -- so, unlike the original artefact's
    // fixed-aspect-ratio preview box, there's no single container height
    // percentages can resolve against. Each column's content is instead
    // tiled in *pixels*, repeating as many times (laps) as the page is
    // tall, which also sidesteps the 200%-tall-track percentage trap
    // (item.y/item.h used to resolve against the track's own doubled
    // height, rendering every circle 2x too tall -- confirmed via
    // getBoundingClientRect) by never using percentage sizing for height
    // at all once tiling.
    var POSTER_RATIO = 2834.65 / 1984.25;
    var POSTER_COL_UNITS = COL_DEFS[0].width; // 23.02 -- every source column's own real width, regardless of how wide it ends up rendered on screen
    // Back to exactly the poster's own 4 columns, at their own real
    // positions/widths (COL_DEFS, gutters included) -- no re-tiling into
    // extra, narrower on-screen slots. That earlier attempt at "smaller
    // circles" multiplied both the column count *and*, since each lap
    // still has to cover the full page height, the number of vertically
    // stacked repeats -- far more total shapes on screen than the
    // original design ever had, reading as cluttered rather than calm.
    // Matching the real poster's own 4 columns 1:1 (srcIdx === slot, no
    // shuffle) keeps it exactly as designed.
    // Narrow (mobile) viewports show fewer shapes *per* column -- every
    // other entry, always keeping any accent one regardless of which slot
    // that lands on -- closer to the artefact's own mockup, which never
    // looked this densely packed vertically on a narrow card either.
    var NARROW_PX = 600;
    function thinForNarrow(items) {
      return items.filter(function (item, i) {
        return i % 2 === 0 || item.entry.t === 'a' || item.entry.bonusAccent;
      });
    }
    // Wide (desktop) viewports instead repeat the poster's own 4-column
    // order as a tiled block (same technique as the column-order fix
    // earlier, just now *multiple* blocks side by side) -- a handful of
    // columns at ~330px each rendered as a few huge circles; repeating
    // the same real sequence at a calmer, smaller target width gives a
    // proper grid (more columns *and* more rows, since a smaller column
    // also means a smaller unitPx, i.e. more laps fit per screen) without
    // reintroducing the jumbled look independent-per-slot randomising had.
    var DESKTOP_WIDE_PX = 900;
    var TARGET_COL_PX = 165;
    function buildCols(containerW) {
      if (containerW >= DESKTOP_WIDE_PX) {
        var numBlocks = Math.max(1, Math.round(containerW / (TARGET_COL_PX * 4)));
        var blockWidthPct = 100 / numBlocks;
        // COL_DEFS' own consecutive columns are each this far apart (same
        // gap all 3 times: 25.66 - 23.02 = 2.64, confirmed below). Treating
        // the block's natural span as 100+GUTTER (not 100) leaves exactly
        // one more such gutter trailing after the last column, so the next
        // repeated block's first column picks up at the same spacing
        // instead of sitting flush against the previous block's last one.
        var GUTTER = COL_DEFS[1].start - (COL_DEFS[0].start + COL_DEFS[0].width);
        var UNIT_SPAN = 100 + GUTTER;
        var cols = [];
        // Scale COL_DEFS' own start/width (gutters included) down into
        // each block rather than dividing the block evenly into 4 -- an
        // even split had zero gap between columns at all (each ~100% width
        // internally), circles almost touching. COL_DEFS already has the
        // real poster's own gutter built in (column 1 starts at 25.66, not
        // 23.02 where column 0 ends) -- carrying that same proportion into
        // every repeated block keeps the real gap, just scaled to the
        // block's own width, consistent on both sides of every column.
        for (var b = 0; b < numBlocks; b++) {
          COL_DEFS.forEach(function (col, k) {
            cols.push({
              start: b * blockWidthPct + (col.start / UNIT_SPAN) * blockWidthPct,
              width: (col.width / UNIT_SPAN) * blockWidthPct,
              srcIdx: k
            });
          });
        }
        return cols;
      }
      return COL_DEFS.map(function (col, i) { return { start: col.start, width: col.width, srcIdx: i }; });
    }
    // A fixed duration (not px/sec) -- the artefact's own Drift2 used a
    // flat random range regardless of how wide a column rendered, and a
    // fixed *duration* is what actually reads as equally calm at any
    // size: a wide desktop column and a narrow mobile one each complete
    // one lap in the same time, so the motion feels the same pace on
    // both, even though the wide one physically moves more px/sec. Tying
    // it to a constant px/sec instead (an earlier attempt) made whichever
    // column happened to be *narrower* -- mobile -- finish its lap sooner
    // at the same px/sec, reading as faster there specifically. Doubled
    // from the artefact's own 48-84s per the "half speed" request, doubled
    // again (mobile only) per "still too fast on mobile", then doubled
    // again here (desktop too, so both base values) per "halve desktop
    // too" -- 4x the artefact's original on desktop, 8x on mobile.
    var MIN_DUR_S = 192;
    var MAX_DUR_S = 336;
    var DOT_BLEED_PX = 1.5;
    // continueFrom (footer mounts only): the immediately preceding
    // hero/stack mount's own spec {cols, perCol, heightPx}. CSS animations
    // are a deterministic function of elapsed time since page load, so
    // reusing the exact same per-column {srcIdx, dur, delay} keeps the
    // footer's loop permanently in phase with the section above it instead
    // of running as its own independently-randomised (and visibly
    // disconnected) loop; offsetting every dot's top by heightSoFar%unitPx
    // continues the tiling exactly where that section's own infinite
    // pattern conceptually left off, so the seam at the hero/footer
    // boundary disappears.
    // About/News: the pattern is a single mount shared across every panel
    // of the .stack (and, where the footer lives inside that same .stack,
    // the footer too) instead of one separate mount per panel -- .stack is
    // its own independent scroll container (desktop: fixed 100vh,
    // overflow-y:auto), so a plain inset:0 here would only ever span one
    // viewport-height of it, not the full scrollable content underneath.
    // container itself (the .drift2-tracks div main.js builds into) can't
    // just be given an explicit height instead -- its immediate parent,
    // .site-pattern-bg, still clips to its own box via overflow:hidden
    // regardless of what height the grandchild claims, so the explicit
    // height has to go on *that* element.
    function stackBgHost(container) {
      var bg = container.parentElement;
      if (bg && bg.classList.contains('site-pattern-bg') && bg.parentElement && bg.parentElement.classList.contains('stack')) {
        return bg;
      }
      return null;
    }
    // .stack's own scrollHeight still counts stackBg's *own* forced height
    // towards its total (confirmed: toggling German then back to English
    // left .stack.scrollHeight stuck at German's taller value -- shrinking
    // it back down is impossible if the one thing being measured is also
    // the one thing whose own size was last written here). Collapsing it
    // to 0 immediately before reading, then restoring whatever height the
    // caller sets right after, breaks that circularity -- the read always
    // reflects .stack's *other* children (the panels/footer) only, never
    // its own previous measurement.
    function naturalStackHeight(stackBg) {
      var prev = stackBg.style.height;
      stackBg.style.height = '0px';
      var h = stackBg.parentElement.scrollHeight;
      stackBg.style.height = prev;
      return h;
    }
    function liveHeightFor(el) {
      var stackBg = stackBgHost(el);
      return stackBg ? naturalStackHeight(stackBg) : el.clientHeight;
    }
    function buildColumnTracker(container, continueFrom) {
      container.innerHTML = '';
      var stackBg = stackBgHost(container);
      var wrapH = stackBg ? naturalStackHeight(stackBg) : container.clientHeight;
      var containerW = container.clientWidth;
      if (!wrapH || !containerW) return null;
      if (stackBg) stackBg.style.height = wrapH + 'px';
      var narrow = containerW < NARROW_PX;
      var durMultiplier = narrow ? 2 : 1;
      var cols = continueFrom ? continueFrom.cols : buildCols(containerW);
      var perCol = [];
      var minCoverage = Infinity;
      cols.forEach(function (col, slot) {
        var srcIdx = col.srcIdx;
        var wrap = document.createElement('div');
        wrap.className = 'col-track-wrap';
        wrap.style.left = col.start + '%';
        wrap.style.width = col.width + '%';
        var colWidthPx = containerW * (col.width / 100);
        // px for one full 0-100 lap of y/h, at this column's actual width.
        var unitPx = (colWidthPx / POSTER_COL_UNITS * 100) * POSTER_RATIO;
        // One extra lap of slack when continuing a phase offset: shifting
        // every copy up by phaseOffsetPx (always < unitPx) trims that much
        // off the bottom of the already-tiled region, so the existing
        // "+1 lap" buffer alone might not be enough.
        var laps = Math.max(2, Math.ceil(wrapH / unitPx) + (continueFrom ? 2 : 1));
        minCoverage = Math.min(minCoverage, laps * 2 * unitPx);
        var track = document.createElement('div');
        track.className = 'col-track ' + (slot % 2 === 0 ? 'dir-up' : 'dir-down');
        track.style.height = (laps * 2 * unitPx) + 'px';
        var prevCol = continueFrom && continueFrom.perCol[slot];
        var dur = prevCol ? prevCol.dur : (MIN_DUR_S + Math.random() * (MAX_DUR_S - MIN_DUR_S)) * durMultiplier;
        track.style.setProperty('--tdur', dur.toFixed(1) + 's');
        // A negative delay starts the animation partway through its own
        // loop instead of at frame zero -- without it, repeated desktop
        // blocks showing the *same* source column (srcIdx cycles 0-3 per
        // block) all began the identical animation at the identical
        // moment on page load, reading as an obvious copy running in
        // lockstep rather than an independent column.
        var delay = prevCol ? prevCol.delay : -(Math.random() * dur);
        track.style.animationDelay = delay.toFixed(1) + 's';
        perCol.push({ dur: dur, delay: delay });
        var phaseOffsetPx = continueFrom ? (continueFrom.heightPx % unitPx) : 0;
        var content = narrow ? thinForNarrow(COLUMN_CONTENT[srcIdx]) : COLUMN_CONTENT[srcIdx];
        for (var copy = 0; copy < laps * 2; copy++) {
          (function (copy) {
            content.forEach(function (item) {
              var d = document.createElement('div');
              d.className = 'dot' + (item.entry.t === 'a' || item.entry.bonusAccent ? ' is-accent' : '');
              d.style.left = item.localX + '%';
              // +/- DOT_BLEED_PX: two shapes meant to sit flush against
              // each other (e.g. a dome-up directly under a dome-down) are
              // each computed from their own y/h independently -- summing
              // one's top+height doesn't always land on the exact same
              // float as the other's top (binary floating point, e.g.
              // 33.8/100 + 7.75/100 !== 41.55/100), which the browser can
              // then round to adjacent shapes landing a device-pixel apart
              // -- a hairline gap, worst right at a flat half-circle edge.
              // A small symmetric bleed guarantees a touch of overlap
              // instead, regardless of that rounding.
              d.style.top = (copy * unitPx + (item.y / 100) * unitPx - DOT_BLEED_PX - phaseOffsetPx) + 'px';
              d.style.width = item.localW + '%';
              d.style.height = ((item.h / 100) * unitPx + DOT_BLEED_PX * 2) + 'px';
              d.innerHTML = '<span style="display:block;width:100%;height:100%;transform:rotate(' + shapeRot(item.entry) + 'deg)">' + shapeSvg(item.entry) + '</span>';
              track.appendChild(d);
            });
          })(copy);
        }
        wrap.appendChild(track);
        container.appendChild(wrap);
      });
      return { cols: cols, perCol: perCol, heightPx: wrapH, containerW: containerW, coveragePx: minCoverage };
    }
    // Per-mount build state, so a resize/rebuild pass can tell whether a
    // given mount actually needs rebuilding at all.
    var mountSpecs = new Map();
    function isFooterMount(el) { return !!el.closest('footer'); }
    function needsRebuild(el) {
      var prev = mountSpecs.get(el);
      if (!prev) return true;
      var w = el.clientWidth, h = liveHeightFor(el);
      if (Math.abs(prev.containerW - w) > 1) return true;
      // Height only *grew* beyond what's already tiled -- a shrink (e.g.
      // switching back to the shorter-language copy) leaves the existing,
      // already-animating DOM alone rather than resetting it, which is
      // exactly what stops a language toggle from visibly restarting the
      // whole pattern.
      if (h > prev.coveragePx) return true;
      return false;
    }
    // A grown .stack can leave its mount's own box too short to show it,
    // independently of whether the tracks themselves need rebuilding --
    // confirmed: toggling to German (longer copy) grew .stack.scrollHeight
    // by 100+px, needsRebuild correctly saw enough already-built buffer to
    // not bother rebuilding the tracks, but the mount's own forced height
    // (see buildColumnTracker's stackBg branch) still only reached the
    // *old*, shorter scrollHeight -- overflow:hidden on .site-pattern-bg
    // then clipped the pattern right there, a plain white gap for the
    // rest of the now-taller page. Cheap and non-destructive (just a CSS
    // height, not touching any of the already-animating dots), so this
    // runs unconditionally every pass rather than only on a full rebuild.
    function syncStackBgHeight(el) {
      var stackBg = stackBgHost(el);
      if (stackBg) stackBg.style.height = naturalStackHeight(stackBg) + 'px';
    }
    // Processes mounts in DOM order (hero/stack sections before the footer
    // that follows them), only rebuilding a mount when it actually needs
    // it -- except a footer mount, which is also force-rebuilt whenever the
    // section feeding it was just rebuilt, so the two never fall out of
    // the shared phase that keeps them looking like one continuous loop.
    function processMounts() {
      var lastMainSpec = null;
      var lastMainRebuilt = false;
      mounts.forEach(function (el) {
        syncStackBgHeight(el);
        var isFooter = isFooterMount(el);
        var must = isFooter ? (lastMainRebuilt || needsRebuild(el)) : needsRebuild(el);
        if (must) {
          var spec = buildColumnTracker(el, isFooter ? lastMainSpec : null);
          if (spec) mountSpecs.set(el, spec);
          else mountSpecs.delete(el);
          if (!isFooter) lastMainRebuilt = true;
        } else if (!isFooter) {
          lastMainRebuilt = false;
        }
        if (!isFooter) lastMainSpec = mountSpecs.get(el) || lastMainSpec;
      });
    }
    processMounts();
    // Re-tile whenever the page's actual height changes -- window resize,
    // but also a language toggle on these text-heavy pages (German legal
    // copy runs noticeably longer than English), which changes page height
    // without ever firing a resize event. processMounts() itself decides,
    // per mount, whether that change actually requires a rebuild.
    if ('ResizeObserver' in window) {
      var roScheduled = false;
      var ro = new ResizeObserver(function () {
        if (roScheduled) return;
        roScheduled = true;
        requestAnimationFrame(function () { roScheduled = false; processMounts(); });
      });
      mounts.forEach(function (el) {
        var stackBg = stackBgHost(el);
        if (stackBg) {
          // .stack itself is the wrong thing to watch here -- on desktop
          // it has a *fixed* 100vh height (its own box never changes size
          // even though its scrollable content does), so a ResizeObserver
          // on .stack never fires when a language toggle makes the text
          // longer (confirmed: .stack.scrollHeight grew 1287 -> 1390px on
          // toggling to German, but the mount's own forced height stayed
          // at the old 1287 -- nothing ever told it to re-measure). Each
          // .stack__panel, by contrast, uses min-height (not a fixed
          // height), so its own box genuinely does grow with its content
          // -- observing those instead gives ResizeObserver something
          // that actually changes size to fire on.
          stackBg.parentElement.querySelectorAll('.stack__panel').forEach(function (panel) { ro.observe(panel); });
          return;
        }
        var section = el.closest('.page-hero') || el.closest('footer') || el.parentElement;
        if (section) ro.observe(section);
      });
    }
  })();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', main);
} else {
  main();
}
