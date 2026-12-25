(function () {
  "use strict";

  // About: rest of the text opens under the first 3 paragraphs.
  var aboutBtn = document.querySelector(".about-toggle");
  if (aboutBtn) {
    var aboutMore = document.getElementById(aboutBtn.getAttribute("aria-controls"));
    aboutMore.classList.add("is-collapsed");
    aboutBtn.hidden = false;
    aboutBtn.addEventListener("click", function () {
      var open = aboutBtn.getAttribute("aria-expanded") !== "true";
      aboutBtn.setAttribute("aria-expanded", open ? "true" : "false");
      aboutMore.classList.toggle("is-collapsed", !open);
      aboutBtn.querySelector(".about-toggle-text").textContent = open ? "Show less" : "Keep reading";
    });
  }

  // Phone-only note, hidden for the rest of the visit once closed.
  var note = document.querySelector(".mobile-note");
  if (note) {
    var off = false;
    try { off = sessionStorage.getItem("mc-note-off") === "1"; } catch (e) {}
    if (!off) note.hidden = false;
    note.querySelector("button").addEventListener("click", function () {
      note.hidden = true;
      try { sessionStorage.setItem("mc-note-off", "1"); } catch (e) {}
    });
  }

  // Header gets a hairline once the page scrolls.
  var head = document.querySelector(".site-head");
  if (head) {
    var onScroll = function () { head.classList.toggle("is-scrolled", window.scrollY > 8); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // Logo rows: one belt. The top row runs left, a logo leaving it comes back in on the
  // bottom row running right, then climbs back to the top. Each logo has a twin in the other
  // row. Each corner hides about one logo width, so a logo shows on the next row right as it
  // finishes leaving the last one.
  // Gaps (and if needed logo size) adjust to the window width.
  // Phones get a plain CSS scroll instead (style.css).
  var ticker = document.querySelector(".ticker");
  var rows = ticker ? ticker.querySelectorAll(".ticker-track") : [];
  if (rows.length === 2) {
    var wideMq = window.matchMedia("(min-width: 761px)");
    var calmMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    var logos = [].slice.call(ticker.querySelectorAll(".ticker-track li:not([aria-hidden])"));
    var twins = [].slice.call(ticker.querySelectorAll(".ticker-track li[aria-hidden]"));
    var original = [0, 1].map(function (r) { return [].slice.call(rows[r].children); });
    var belt = null, elapsed = 0, last = 0, raf = 0, inView = true;
    var SPEED = 50, MIN_GAP = 28, LOGO_H = 56;

    var place = function () {
      var b = belt, W = b.view, L = b.length, H = (L - 2 * W) / 2;
      var near = function (x) { return [x - L, x, x + L].reduce(function (a, v) { return Math.abs(v - W / 2) < Math.abs(a - W / 2) ? v : a; }); };
      logos.forEach(function (li, i) {
        var p = ((b.start[i] + elapsed * SPEED) % L + L) % L;
        var x1 = near(W - p), x2 = near(p - W - H);
        var half = b.width[i] / 2;
        b.top[i].style.transform = "translate(" + (x1 - half).toFixed(1) + "px,-50%)";
        b.bottom[i].style.transform = "translate(" + (x2 - half).toFixed(1) + "px,-50%)";
      });
    };
    var tick = function (now) {
      if (last) elapsed += Math.min(now - last, 100) / 1000;
      last = now;
      place();
      raf = requestAnimationFrame(tick);
    };
    var stop = function () { cancelAnimationFrame(raf); raf = 0; last = 0; };
    var go = function () { if (belt && inView && !raf) raf = requestAnimationFrame(tick); };

    var layoutBelt = function () {
      var on = wideMq.matches && !calmMq.matches && twins.length === logos.length;
      ticker.classList.toggle("is-belt", on);
      if (!on) {
        stop(); belt = null;
        ticker.style.removeProperty("--logo-h");
        [0, 1].forEach(function (r) {
          original[r].forEach(function (li) { li.style.transform = ""; rows[r].appendChild(li); });
        });
        return;
      }
      // top row holds every logo or its twin, bottom row the other one
      var top = [], bottom = [];
      logos.forEach(function (li, i) {
        var a = li, b = twins[i];
        if (li.parentNode === rows[1]) { a = twins[i]; b = li; }
        rows[0].appendChild(a); rows[1].appendChild(b);
        top.push(a); bottom.push(b);
      });
      var view = rows[0].parentNode.clientWidth;
      ticker.style.setProperty("--logo-h", LOGO_H + "px");
      var n = logos.length;
      var total = logos.reduce(function (a, li) { return a + li.offsetWidth; }, 0);
      // loop = both rows plus an average logo width hidden at each corner; shrink logos if gaps would get tight
      var room = (2 * view - n * MIN_GAP) / (1 - 2 / n);
      if (total > room) ticker.style.setProperty("--logo-h", Math.floor(LOGO_H * room / total) + "px");
      var width = logos.map(function (li) { return li.offsetWidth; });
      total = width.reduce(function (a, b) { return a + b; }, 0);
      var length = 2 * view + 2 * total / n;
      var gap = (length - total) / n;
      var start = [], c = view - 40 - width[0] / 2;
      width.forEach(function (w, i) {
        if (i) c -= width[i - 1] / 2 + gap + w / 2;
        start.push(c);
      });
      belt = { view: view, length: length, width: width, start: start, top: top, bottom: bottom };
      place();
      go();
    };

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) { inView = e[0].isIntersecting; inView ? go() : stop(); }).observe(ticker);
    }
    window.addEventListener("resize", layoutBelt);
    window.addEventListener("load", layoutBelt);
    layoutBelt();
  }

  // Video cards. Featured cards loop a few silent seconds on their own (only while on screen).
  // Clicking a card opens the video in a lightbox over a dimmed page; clicking outside it or Esc closes it.
  var quiet = window.matchMedia("(prefers-reduced-motion: reduce)").matches || (navigator.connection && navigator.connection.saveData);

  function loopVideo(el) { return el.querySelector("video.loop"); }
  function playLoop(el) {
    if (quiet || !el.dataset.loop || vbox) return;
    var v = loopVideo(el);
    if (!v) {
      v = document.createElement("video");
      v.className = "loop"; v.loop = true; v.playsInline = true; v.setAttribute("aria-hidden", "true");
      v.src = el.dataset.loop;
      el.insertBefore(v, el.querySelector(".play"));
    }
    v.muted = true;
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  }
  function pauseLoop(el) { var v = loopVideo(el); if (v) v.pause(); }

  // phones, portrait or landscape; Drive's player can get stuck there when it tries to autoplay (12-07)
  var phone = window.matchMedia("(max-width: 760px), (pointer: coarse) and (max-height: 500px)");
  function playerSrc(el) {
    if (el.dataset.drive) return "https://drive.google.com/file/d/" + el.dataset.drive + "/preview" + (phone.matches ? "" : "?autoplay=1");
    return "https://www.youtube-nocookie.com/embed/" + el.dataset.yt + "?autoplay=1&rel=0&playsinline=1&vq=hd1080";
  }

  var vbox = null, opener = null;
  function closePlayer() {
    if (!vbox) return;
    vbox.remove();
    vbox = null;
    document.documentElement.classList.remove("has-vbox");
    onScreen.forEach(playLoop);
    if (opener) opener.focus({ preventScroll: true });
    opener = null;
  }
  function openPlayer(el) {
    closePlayer();
    opener = el;
    vbox = document.createElement("div");
    vbox.className = "vbox" + (el.closest(".is-short") ? " is-tall" : "");
    vbox.setAttribute("role", "dialog");
    vbox.setAttribute("aria-modal", "true");
    vbox.setAttribute("aria-label", el.getAttribute("aria-label") || "Video");
    var frame = document.createElement("iframe");
    frame.src = playerSrc(el);
    frame.title = el.getAttribute("aria-label") || "Video";
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    var holder = document.createElement("div");
    holder.className = "vbox-frame";
    if (el.dataset.ratio) {  // 4:3 and square uploads open at their own shape, so no black bars
      var r = el.dataset.ratio.split("/");
      holder.style.aspectRatio = r[0] + " / " + r[1];
      holder.style.width = "min(100%, (100vh - 144px) * " + r[0] + " / " + r[1] + ")";
    }
    if (el.dataset.drive && phone.matches) {  // phones: Drive's embed stalls, so a button opens Drive in this tab and the notes stay in view (his idea 12-09)
      var go = document.createElement("a");
      go.className = "vbox-drive";
      go.href = "https://drive.google.com/file/d/" + el.dataset.drive + "/view";
      var thumb = el.querySelector("img:not(.fit-bg)");
      if (thumb) { thumb = thumb.cloneNode(); thumb.loading = "eager"; thumb.alt = ""; go.appendChild(thumb); }
      var msg = document.createElement("small");
      msg.textContent = "Videos can't play here on mobile.";
      var lab = document.createElement("span");
      lab.textContent = "▶ Watch in Drive";
      go.append(msg, lab);
      holder.appendChild(go);
    } else {
      holder.appendChild(frame);
    }
    var close = document.createElement("button");
    close.type = "button";
    close.className = "lb-btn lb-close";
    close.setAttribute("aria-label", "Close");
    close.innerHTML = "&times;";
    close.addEventListener("click", closePlayer);
    vbox.append(holder, close);
    if (el.dataset.note) {
      var note = document.createElement("p");
      note.className = "vbox-note";
      var tag = document.createElement("strong");
      tag.textContent = "AI disclaimer";
      var tile = el.querySelector(".ai-tag");  // same pixel badge as the card
      if (tile) note.append(tile.cloneNode(true));
      note.append(tag, " " + el.dataset.note);
      vbox.appendChild(note);
      vbox.classList.add("has-note");
    }
    if (el.dataset.drive && !phone.matches) {  // Drive picks a low quality on its own and we can't set it, his wording; phones get the "Not playing?" line instead
      var tip = document.createElement("p");
      tip.className = "vbox-note vbox-tip";
      tip.textContent = "For the best experience, set the quality to 1080p or the highest option in the player's settings.";
      vbox.appendChild(tip);
      vbox.classList.add("has-note");
    }
    if (el.dataset.own) {  // who owns it, under the quality tip
      var own = document.createElement("p");
      own.className = "vbox-note vbox-tip vbox-own";
      own.textContent = el.dataset.own;
      vbox.appendChild(own);
      vbox.classList.add("has-note");
    }
    var browse = document.querySelector(el.closest("#work") ? ".work-head .browse" : "#lightbox .browse");
    if (browse) {  // the "all work" buttons sit under the player: both on Home, only video on the Video page
      var more = browse.cloneNode(true);
      more.className = "browse vbox-browse";
      vbox.appendChild(more);
      vbox.classList.add("has-note");
    }
    vbox.addEventListener("click", function (e) { if (e.target === vbox) closePlayer(); });
    document.body.appendChild(vbox);
    document.documentElement.classList.add("has-vbox");
    if (browse && !el.closest("#work")) {  // Video page: long notes plus the button need room, so the player gives some up
      vbox.classList.add("is-fit");
      var w = holder.offsetWidth, h = holder.offsetHeight;
      var over = vbox.lastChild.getBoundingClientRect().bottom - holder.getBoundingClientRect().top + 48 - window.innerHeight;
      if (over > 0) holder.style.maxWidth = Math.max(w - over * w / h, Math.min(w, 220)) + "px";
    }
    loopCards.forEach(pauseLoop);
    (holder.firstChild || frame).focus();
  }

  if (window.MC_PREVIEW) {
    document.querySelectorAll(".media[data-yt], .media[data-drive]").forEach(function (a) { a.target = "_blank"; a.rel = "noopener"; });
  }
  document.addEventListener("click", function (e) {
    if (window.MC_PREVIEW) return;
    var el = e.target.closest(".media[data-yt], .media[data-drive]");
    if (!el) return;
    e.preventDefault();
    openPlayer(el);
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePlayer(); });


  // Loops run only while their card is on screen, so off-screen cards cost nothing.
  var onScreen = new Set();
  var loopCards = document.querySelectorAll(".media[data-loop]");
  if (!quiet && loopCards.length && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { onScreen.add(en.target); playLoop(en.target); }
        else { onScreen.delete(en.target); pauseLoop(en.target); }
      });
    }, { threshold: 0.25 });
    loopCards.forEach(function (el) { io.observe(el); });
  }
  // Graphics: looping pieces play only while on screen; reduced motion keeps the poster.
  var galleryLoops = document.querySelectorAll("video.gallery-loop");
  if (!quiet && galleryLoops.length && "IntersectionObserver" in window) {
    var gio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { var p = en.target.play(); if (p && p.catch) p.catch(function () {}); }
        else en.target.pause();
      });
    }, { threshold: 0.25 });
    galleryLoops.forEach(function (v) { gio.observe(v); });
  }

  // Home: the Featured work heading row gets a hairline once it's stuck under the header.
  var workHead = document.querySelector(".work-head");
  var grid = workHead && workHead.nextElementSibling;
  if (workHead && grid) {
    var ticking = false;
    var checkBrowse = function () {
      ticking = false;
      var r = grid.getBoundingClientRect(), vh = window.innerHeight;
      var hr = workHead.getBoundingClientRect();
      workHead.classList.toggle("is-stuck", hr.top <= parseFloat(getComputedStyle(workHead).top) + 1 && r.bottom > hr.bottom + 40);
      // and the Video/Graphics/3D nav links light up as a nudge while you're in it
      var poking = r.top < vh * 0.6 && r.bottom > vh * 0.4;
      if (head) head.classList.toggle("is-poking", poking);
      workHead.classList.toggle("is-poking", poking);
    };
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(checkBrowse); } }, { passive: true });
    window.addEventListener("resize", checkBrowse);
    checkBrowse();
  }

  // Pipeline: tentacles from the center to each arm card.
  var octo = document.getElementById("octo");
  if (octo) {
    var svg = octo.querySelector("svg.arms"), mind = octo.querySelector(".mind");
    var drawArms = function () {
      if (getComputedStyle(svg).display === "none") return;
      var box = octo.getBoundingClientRect(), m = mind.getBoundingClientRect();
      var cx = m.left + m.width / 2 - box.left, cy = m.top + m.height / 2 - box.top, r = m.width / 2;
      var out = "";
      octo.querySelectorAll(".arm").forEach(function (a, i) {
        var b = a.getBoundingClientRect();
        var above = b.bottom - box.top < cy;
        var tx = b.left + b.width / 2 - box.left, ty = (above ? b.bottom : b.top) - box.top;
        var ang = Math.atan2(ty - cy, tx - cx);
        var sx = cx + Math.cos(ang) * (r - 6), sy = cy + Math.sin(ang) * (r - 6);
        var bend = (i % 2 ? 1 : -1) * 28;
        var mx = (sx + tx) / 2 + bend, my = (sy + ty) / 2;
        out += '<path d="M' + sx.toFixed(1) + " " + sy.toFixed(1) + " Q" + mx.toFixed(1) + " " + my.toFixed(1) + " " + tx.toFixed(1) + " " + ty.toFixed(1) + '"/>' +
          '<circle cx="' + tx.toFixed(1) + '" cy="' + ty.toFixed(1) + '" r="4"/>';
      });
      svg.innerHTML = out;
    };
    window.addEventListener("load", drawArms);
    window.addEventListener("resize", drawArms);
    drawArms();
    var fold = octo.closest("details");
    if (fold) fold.addEventListener("toggle", drawArms);
  }

  // Long lists start collapsed.
  document.querySelectorAll("[data-collapse]").forEach(function (list) {
    var limit = parseInt(list.dataset.collapse, 10);
    var items = list.children;
    if (items.length <= limit + 2) return;
    for (var i = limit; i < items.length; i++) items[i].classList.add("extra");
    list.classList.add("is-collapsed");
    var wrap = document.createElement("div");
    wrap.className = "more";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn";
    var heading = list.closest("[data-group], .cat");
    var name = heading && heading.querySelector("h2, h3") ? heading.querySelector("h2, h3").textContent.toLowerCase() : "";
    btn.textContent = "Show all " + items.length + (name ? " " + name : "") + " ↓";
    btn.addEventListener("click", function () { list.classList.remove("is-collapsed"); wrap.remove(); });
    wrap.appendChild(btn);
    list.after(wrap);
  });

  // Filter chips. Each chip shows the items (or sections) tagged with its category.
  document.querySelectorAll("[data-filters]").forEach(function (group) {
    var scope = document.querySelector(group.dataset.filters);
    var chips = group.querySelectorAll(".chip");
    function apply(cat) {
      chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c.dataset.filter === cat)); });
      scope.querySelectorAll("[data-cat]").forEach(function (el) {
        var cats = el.dataset.cat.split(" ");
        el.hidden = cat === "all" ? el.dataset.cat === "featured" : cats.indexOf(cat) === -1;
      });
      scope.querySelectorAll(".is-collapsed").forEach(function (l) {
        if (cat !== "all") { l.classList.remove("is-collapsed"); var m = l.nextElementSibling; if (m && m.classList.contains("more")) m.remove(); }
      });
      scope.querySelectorAll("[data-group]").forEach(function (g) {
        g.hidden = !g.querySelector("li[data-cat]:not([hidden])");
      });
      closePlayer();
      var bar = group.closest(".chipbar");
      if (bar && scope.getBoundingClientRect().top < bar.offsetHeight) {
        var head = document.querySelector(".site-head");
        var offset = bar.offsetHeight + (head && getComputedStyle(head).position === "sticky" ? head.offsetHeight : 0);
        window.scrollTo({ top: Math.max(scope.getBoundingClientRect().top + window.scrollY - offset - 8, 0) });
      }
    }
    chips.forEach(function (c) {
      c.addEventListener("click", function () {
        apply(c.dataset.filter);
        if (group.dataset.hash !== undefined) history.replaceState(null, "", c.dataset.filter === "all" ? location.pathname : "#" + c.dataset.filter);
      });
    });
    var start = group.querySelector('.chip[aria-pressed="true"]');
    if (start && start.dataset.filter !== "all") apply(start.dataset.filter);
    if (group.dataset.hash !== undefined && location.hash) {
      var want = location.hash.slice(1);
      chips.forEach(function (c) { if (c.dataset.filter === want) apply(want); });
    }
  });

  // Jump chips: scroll to a section, and light up the chip for whichever section you're in.
  document.querySelectorAll("[data-jump]").forEach(function (group) {
    var scope = document.querySelector(group.dataset.jump);
    var bar = group.closest(".chipbar");
    var head = document.querySelector(".site-head");
    var chips = group.querySelectorAll(".chip");
    var secs = scope.querySelectorAll("section[data-cat]");
    function offset() {
      var stuck = function (el) { return el && getComputedStyle(el).position === "sticky" ? el.offsetHeight : 0; };  // the bar isn't sticky on phones
      return stuck(bar) + stuck(head) + 8;
    }
    function go(el, smooth) {
      window.scrollTo({ top: Math.max(el.getBoundingClientRect().top + window.scrollY - offset(), 0), behavior: smooth ? undefined : "instant" });
    }
    var current = null;
    function spy() {
      var line = offset() + 40, cat = secs[0] && secs[0].dataset.cat;
      secs.forEach(function (s) { if (s.getBoundingClientRect().top <= line) cat = s.dataset.cat; });
      if (cat === current) return;
      current = cat;
      chips.forEach(function (c) {
        var on = c.dataset.cat === cat;
        if (on) c.setAttribute("aria-current", "true"); else c.removeAttribute("aria-current");
        if (on && group.scrollWidth > group.clientWidth) group.scrollTo({ left: c.getBoundingClientRect().left - group.getBoundingClientRect().left + group.scrollLeft - group.clientWidth / 2 + c.offsetWidth / 2 });
      });
    }
    chips.forEach(function (c) {
      c.addEventListener("click", function (e) {
        var el = document.getElementById(c.getAttribute("href").slice(1));
        if (!el) return;
        e.preventDefault();
        go(el, true);
        history.replaceState(null, "", "#" + el.id);
      });
    });
    document.addEventListener("click", function (e) {  // "All ... work" in the lightbox: close it and go to the top of the list
      if (!e.target.closest('.vbox-browse a[href="' + group.dataset.jump + '"]')) return;
      e.preventDefault();
      closePlayer();
      if (box && box.open) box.close();
      go(scope, true);
      history.replaceState(null, "", group.dataset.jump);
    });
    var ticking = false;
    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { ticking = false; spy(); });
    }, { passive: true });
    var start = location.hash && document.getElementById(location.hash.slice(1));
    if (start && scope.contains(start)) go(start, false);
    spy();
  });

  // Lightbox for design images.
  var box = document.getElementById("lightbox");
  if (box && typeof box.showModal === "function") {
    var img = box.querySelector("img"), vid = box.querySelector("video"), cap = box.querySelector("figcaption"), own = box.querySelector(".lb-own"), list = [], idx = 0;
    function show(i) {
      idx = (i + list.length) % list.length;
      var a = list[idx], isVid = a.hasAttribute("data-video") && vid;
      img.hidden = !!isVid;
      if (vid) { vid.hidden = !isVid; vid.pause(); }
      if (isVid) {
        img.removeAttribute("src");
        vid.src = a.getAttribute("href");
        var p = vid.play(); if (p && p.catch) p.catch(function () {});
      } else {
        if (vid) vid.removeAttribute("src");
        img.src = a.getAttribute("href");
        img.alt = (a.querySelector("img") || {}).alt || "";
      }
      cap.textContent = a.hasAttribute("data-caption") ? a.dataset.caption : img.alt;  // Graphics pieces show no name, his ask
      cap.hidden = !cap.textContent;
      own.textContent = a.dataset.own || "";
      own.hidden = !a.dataset.own;
    }
    document.addEventListener("click", function (e) {
      var a = e.target.closest("a[data-lightbox]");
      if (!a) return;
      e.preventDefault();
      list = Array.prototype.filter.call(document.querySelectorAll("a[data-lightbox]"), function (x) { return x.offsetParent !== null; });
      show(list.indexOf(a));
      box.showModal();
    });
    box.querySelector(".lb-prev").addEventListener("click", function () { show(idx - 1); });
    box.querySelector(".lb-next").addEventListener("click", function () { show(idx + 1); });
    box.querySelector(".lb-close").addEventListener("click", function () { box.close(); });
    box.addEventListener("click", function (e) { if (e.target === box || e.target.tagName === "FIGURE") box.close(); });
    box.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") show(idx - 1);
      if (e.key === "ArrowRight") show(idx + 1);
    });
    box.addEventListener("close", function () { img.removeAttribute("src"); if (vid) { vid.pause(); vid.removeAttribute("src"); } });
    var startX = null;
    box.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) show(dx > 0 ? idx - 1 : idx + 1);
      startX = null;
    });
  }

  // Local time in the Philippines (UTC+8).
  var clocks = document.querySelectorAll("[data-clock]");
  if (clocks.length) {
    var tick = function () {
      var now = new Date();
      var ph = new Date(now.getTime() + (now.getTimezoneOffset() + 480) * 60000);
      var h = ph.getHours(), m = String(ph.getMinutes()).padStart(2, "0");
      var txt = ((h + 11) % 12 + 1) + ":" + m + (h < 12 ? " am" : " pm");
      clocks.forEach(function (c) { c.textContent = txt; });
    };
    tick();
    setInterval(tick, 30000);
  }

  // Copy email.
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var text = btn.dataset.copy, label = btn.textContent;
      function done(msg) { btn.textContent = msg; setTimeout(function () { btn.textContent = label; }, 1800); }
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { done("Copied"); }, function () { done(text); });
      else done(text);
    });
  });

  // Contact form: builds an email in the visitor's mail app.
  var form = document.getElementById("contact-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = form.querySelector(".form-error");
      var name = form.elements.name.value.trim(), msg = form.elements.message.value.trim();
      if (!name || !msg) { err.hidden = false; err.textContent = "Add your name and a short message first."; return; }
      err.hidden = true;
      var type = form.elements.type.value, from = form.elements.email.value.trim();
      var subject = "Project inquiry" + (type ? ": " + type : "") + " (" + name + ")";
      var body = msg + "\n\n" + name + (from ? "\n" + from : "");
      if (window.goatcounter && goatcounter.count) goatcounter.count({ path: "Email: contact form", title: "Email: contact form", event: true });  // name only, never the message
      location.href = "mailto:" + form.dataset.to + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    });
  }

  // paired cards share one centered label, but only while they sit on the same row
  var pairs = document.querySelectorAll(".works > li.is-paired");
  if (pairs.length) {
    var pairLabels = function () {
      pairs.forEach(function (li) {
        var n = li.nextElementSibling, m = li.querySelector(".work-meta");
        if (!n || !m) return;
        var a = li.getBoundingClientRect(), b = n.getBoundingClientRect();
        var on = a.width > 0 && b.width > 0 && Math.abs(a.top - b.top) < 2 && b.left > a.left;
        li.classList.toggle("pair-on", on);
        n.classList.toggle("pair-on", on);
        m.style.width = on ? (b.right - a.left) + "px" : "";
      });
    };
    if ("ResizeObserver" in window) {
      var ro = new ResizeObserver(pairLabels);
      pairs.forEach(function (li) { ro.observe(li); if (li.nextElementSibling) ro.observe(li.nextElementSibling); ro.observe(li.parentElement); });
    }
    window.addEventListener("resize", pairLabels);
    pairLabels();
  }

  // Home Featured cards link here as #play-<id>: open the list it's in, bring the card up, and play it.
  var want = /^#play-(.+)$/.exec(location.hash);
  if (want) {
    var target = document.querySelector('.media[data-yt="' + want[1].replace(/"/g, "") + '"]');
    if (target) {
      var list = target.closest(".is-collapsed");
      if (list) { list.classList.remove("is-collapsed"); var more = list.nextElementSibling; if (more && more.classList.contains("more")) more.remove(); }
      var sec = target.closest("section[id]");
      history.replaceState(null, "", location.pathname + location.search + (sec ? "#" + sec.id : ""));
      target.scrollIntoView({ block: "center" });
      if (window.MC_PREVIEW) target.focus({ preventScroll: true });
      else openPlayer(target);
    }
  }

})();
