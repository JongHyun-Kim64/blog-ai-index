/* Editorial discovery and reading tools. Public catalog only; no AI requests. */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.SemiconductorEditorial = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";
  var BASE = "https://semicon-circuit.tistory.com";
  var LABELS = {
    "반도체 시사": "AI · 반도체", "Verilog & 디지털 설계": "RTL · FPGA",
    "전자회로 & 아날로그": "아날로그", "임베디드 SW & MCU": "임베디드",
    "Full Custom IC 설계": "Full Custom", "Physical Design": "Physical Design", "ARM & RTOS": "ARM · RTOS",
    "SoC & Peripheral 설계": "SoC", "취업준비": "취업준비"
  };
  function text(value) { return String(value || "").replace(/[\u200b-\u200d\ufeff]/g, "").replace(/\s+/g, " ").trim(); }
  function normalize(value) { return text(value).normalize("NFKC").toLowerCase(); }
  function publicPosts(catalog) {
    var seen = new Set();
    return ((catalog && catalog.posts) || []).filter(function (p) {
      if (!p || !Number.isInteger(p.id) || p.id < 1 || !text(p.title) || p.url !== BASE + "/" + p.id || seen.has(p.id)) return false;
      seen.add(p.id); return true;
    });
  }
  function topic(post) {
    try { return decodeURIComponent(post.categoryPath || "").replace(/^\/category\//, "").split("/")[0] || post.category || "기타"; }
    catch (e) { return post.category || "기타"; }
  }
  function selectPosts(posts, category, query, order) {
    var terms = normalize(query).split(/\s+/).filter(Boolean);
    return posts.filter(function (p) {
      if (category && topic(p) !== category) return false;
      var haystack = normalize(p.title + " " + p.category + " " + (p.tags || []).join(" ") + " " + (p.excerpt || ""));
      return terms.every(function (t) { return haystack.indexOf(t) >= 0; });
    }).sort(function (a, b) {
      if (order === "title") return a.title.localeCompare(b.title, "ko") || b.id - a.id;
      return String(b.date || "").localeCompare(String(a.date || "")) || b.id - a.id;
    });
  }
  function featuredPosts(catalogPosts) {
    // Editorial picks across three topics, not a traffic ranking.
    // Only include entries that are still present in the public catalog.
    var posts = publicPosts({ posts: catalogPosts }), byId = {};
    posts.forEach(function (p) { byId[p.id] = p; });
    return [98, 101, 80].map(function (id) { return byId[id]; }).filter(Boolean);
  }
  function latestPosts(catalog) { return selectPosts(publicPosts(catalog), "", "", "latest").slice(0, 5); }
  function slideIndex(index, count) { return count > 0 ? ((index % count) + count) % count : 0; }
  function progressRatio(top, height, scroll, viewport) {
    var distance = Math.max(1, height - viewport);
    return Math.max(0, Math.min(1, (scroll - top) / distance));
  }
  function create(doc, tag, cls, value) {
    var e = doc.createElement(tag); if (cls) e.className = cls;
    if (value !== undefined) e.textContent = value; return e;
  }
  function emit(name, values) {
    if (typeof window.gtag === "function") window.gtag("event", name, values);
  }
  function articleLink(doc, post, cls, label, placement) {
    var a = create(doc, "a", cls, label); a.href = post.url;
    a.addEventListener("click", function () { emit("internal_article_click", { placement: placement, from_post: "home", to_post: String(post.id) }); });
    return a;
  }
  function categoryUrl(value) {
    try {
      var url = new URL(value, BASE);
      if (url.origin !== BASE || !/^\/category(?:\/|$)/.test(url.pathname)) return "";
      return url.origin + url.pathname;
    } catch (e) { return ""; }
  }
  function path(value) { try { return decodeURIComponent(new URL(value, BASE).pathname).replace(/\/$/, ""); } catch (e) { return ""; } }
  function categoryNames(posts, nativeLinks) {
    var names = posts.map(topic);
    (nativeLinks || []).forEach(function (value) {
      var href = categoryUrl(value);
      if (!href) return;
      var name = path(href).replace(/^\/category(?:\/|$)/, "").split("/")[0];
      if (name) names.push(name);
    });
    return Array.from(new Set(names.filter(Boolean))).sort(function (a, b) {
      var keys = Object.keys(LABELS), ai = keys.indexOf(a), bi = keys.indexOf(b);
      return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi) || a.localeCompare(b, "ko");
    });
  }
  function contextNav(doc, label, href) {
    var nav = create(doc, "nav", "sd-context"); nav.setAttribute("aria-label", "현재 위치");
    var home = create(doc, "a", "", "Home"); home.href = "/"; nav.appendChild(home);
    nav.appendChild(create(doc, "span", "sd-separator", "/"));
    var item = create(doc, href ? "a" : "span", "", label);
    if (href) item.href = href; else item.setAttribute("aria-current", "page");
    nav.appendChild(item); return nav;
  }
  function archiveLayout(doc, posts) {
    var area = doc.querySelector(".area_category"), title = area && area.querySelector(".title_section");
    if (!/^tt-body-(category|search|tag|archive)$/.test(doc.body.id) || !title || area.classList.contains("sd-archive-page")) return;
    var context = contextNav(doc, "Archive"); area.insertBefore(context, title);
    var topics = create(doc, "nav", "sd-topic-links"); topics.setAttribute("aria-label", "다른 주제 탐색");
    var all = create(doc, "a", "", "전체"); all.href = "/category";
    if (path(location.href) === "/category") all.setAttribute("aria-current", "page"); topics.appendChild(all);
    doc.querySelectorAll(".header_category .category_list > li > a").forEach(function (source) {
      var href = categoryUrl(source.href); if (!href) return;
      var name = path(href).replace(/^\/category\//, "").split("/")[0];
      var a = create(doc, "a", "", LABELS[name] || name); a.href = href; a.title = name;
      if (path(location.href) === path(href) || path(location.href).indexOf(path(href) + "/") === 0) a.setAttribute("aria-current", "page");
      topics.appendChild(a);
    });
    if (topics.children.length === 1) {
      Array.from(new Set(posts.map(topic))).sort(function (a, b) { return Object.keys(LABELS).indexOf(a) - Object.keys(LABELS).indexOf(b); }).forEach(function (name) {
        var href = categoryUrl("/category/" + encodeURIComponent(name)); if (!href) return;
        var a = create(doc, "a", "", LABELS[name] || name); a.href = href; a.title = name;
        if (path(location.href) === path(href) || path(location.href).indexOf(path(href) + "/") === 0) a.setAttribute("aria-current", "page");
        topics.appendChild(a);
      });
    }
    title.insertAdjacentElement("afterend", topics);
    var searchLink = create(doc, "a", "sd-archive-search", "전체 글 검색 ↗"); searchLink.href = "/#sd-explore"; topics.appendChild(searchLink);
    var byId = {}; posts.forEach(function (p) { byId[p.id] = p; });
    area.querySelectorAll(".list_category .link_category").forEach(function (a) {
      var match = path(a.href).match(/^\/(\d+)$/), p = match && byId[Number(match[1])];
      if (!p) return; // Keep newly published or uncatalogued native entries intact.
      var desc = a.querySelector(".summary");
      if (desc && text(p.excerpt)) desc.textContent = text(p.excerpt);
      var info = a.querySelector(".info"); if (info) info.appendChild(create(doc, "span", "sd-list-read", "글 읽기 ↗"));
    });
    area.classList.add("sd-archive-page"); doc.documentElement.classList.add("sd-editorial", "sd-archive-active");
  }
  function syncHeaderHeight(doc, view) {
    var siteHeader = doc.querySelector(".box_header"), previous;
    if (!siteHeader) return;
    function measure() {
      var height = Math.max(0, siteHeader.getBoundingClientRect().height);
      if (!Number.isFinite(height) || height === previous) return;
      previous = height;
      doc.documentElement.style.setProperty("--sd-header-height", height + "px");
    }
    measure();
    // The native skin shrinks its header on scroll. Observe the actual size,
    // including transitions and late font/layout changes, not just window resize.
    if (typeof view.ResizeObserver === "function") {
      var observer = new view.ResizeObserver(measure);
      observer.observe(siteHeader);
    } else {
      var queued = false;
      function queue() {
        if (queued) return;
        queued = true;
        view.requestAnimationFrame(function () { queued = false; measure(); });
      }
      view.addEventListener("scroll", queue, { passive: true });
      view.addEventListener("resize", queue, { passive: true });
      siteHeader.addEventListener("transitionend", queue);
    }
  }
  function articleLayout(doc, current) {
    var header = doc.querySelector(".article_header .info_text");
    if (!header || header.querySelector(".sd-context")) return;
    var href = categoryUrl(current.categoryPath);
    header.insertBefore(contextNav(doc, current.category || "Article", href), header.firstChild);
    doc.documentElement.classList.add("sd-editorial", "sd-article-active");
    syncHeaderHeight(doc, window);
  }
  function pictureFromHome(doc, id) {
    var anchors = doc.querySelectorAll(".area_cover a[href]");
    for (var i = 0; i < anchors.length; i++) {
      var a = anchors[i], url;
      try { url = new URL(a.href); } catch (e) { continue; }
      if (url.pathname !== "/" + id) continue;
      var thumbnail = a.querySelector(".item-thumbnail, .thumnail, img");
      if (!thumbnail) continue;
      var match = (thumbnail.style.backgroundImage || "").match(/url\(["']?(.*?)["']?\)/);
      var src = thumbnail.tagName === "IMG" ? thumbnail.getAttribute("src") : match && match[1];
      try { if (src && new URL(src).protocol === "https:") return src; } catch (e) {}
    }
    return "";
  }
  function buildLatest(doc, posts) {
    if (!posts.length) return null;
    var section = create(doc, "section", "sd-latest"), view = doc.defaultView;
    section.setAttribute("aria-label", "최신 글"); section.setAttribute("aria-roledescription", "캐러셀");
    var track = create(doc, "div", "sd-latest-track"); track.id = "sd-latest-track";
    var slides = [], links = [], pages = [], active = 0;
    posts.forEach(function (post, index) {
      var slide = create(doc, "div", "sd-latest-slide");
      slide.setAttribute("role", "group"); slide.setAttribute("aria-roledescription", "슬라이드");
      slide.setAttribute("aria-label", (index + 1) + " / " + posts.length);
      var hero = articleLink(doc, post, "sd-lead", undefined, "home_lead");
      var info = create(doc, "div", "sd-lead-info");
      info.appendChild(create(doc, "p", "sd-eyebrow", "LATEST  /  " + (LABELS[topic(post)] || topic(post))));
      info.appendChild(create(doc, index === 0 ? "h1" : "h2", "", post.title));
      info.appendChild(create(doc, "p", "sd-lead-desc", text(post.excerpt)));
      info.appendChild(create(doc, "p", "sd-meta", text(post.date).replace(/-/g, ".")));
      info.appendChild(create(doc, "span", "sd-read", "글 읽기 ↗")); hero.appendChild(info);
      var image = pictureFromHome(doc, post.id);
      if (image) {
        var visual = create(doc, "div", "sd-lead-visual"), img = create(doc, "img");
        img.src = image; img.alt = ""; img.width = 800; img.height = 500;
        img.decoding = "async"; img.loading = index === 0 ? "eager" : "lazy";
        if (index === 0) img.setAttribute("fetchpriority", "high");
        img.addEventListener("error", function () { visual.hidden = true; hero.classList.add("sd-lead-text-only"); });
        visual.appendChild(img); hero.appendChild(visual);
      } else hero.classList.add("sd-lead-text-only");
      slide.appendChild(hero); track.appendChild(slide); slides.push(slide); links.push(hero);
    });
    section.appendChild(track);
    var controls = create(doc, "div", "sd-latest-controls");
    controls.setAttribute("role", "group"); controls.setAttribute("aria-label", "최신 글 넘기기"); controls.hidden = posts.length < 2;
    function button(label, cls, value) {
      var b = create(doc, "button", cls, value); b.type = "button";
      b.setAttribute("aria-label", label); b.setAttribute("aria-controls", track.id); return b;
    }
    var previous = button("이전 최신 글", "sd-latest-arrow", "←"); controls.appendChild(previous);
    var positions = create(doc, "div", "sd-latest-pages");
    posts.forEach(function (post, index) {
      var b = button((index + 1) + "번째 최신 글: " + post.title, "sd-latest-page");
      b.addEventListener("click", function () { go(index); }); pages.push(b); positions.appendChild(b);
    }); controls.appendChild(positions);
    var counter = create(doc, "span", "sd-latest-count"); counter.setAttribute("aria-hidden", "true"); controls.appendChild(counter);
    var next = button("다음 최신 글", "sd-latest-arrow", "→"); controls.appendChild(next); section.appendChild(controls);
    var status = create(doc, "span", "sd-latest-status"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    status.setAttribute("aria-atomic", "true"); section.appendChild(status);
    function update(index, announce) {
      active = slideIndex(index, posts.length);
      slides.forEach(function (slide, i) {
        slide.inert = i !== active; slide.setAttribute("aria-hidden", String(i !== active));
        links[i].tabIndex = i === active ? 0 : -1;
        if (i === active) pages[i].setAttribute("aria-current", "true"); else pages[i].removeAttribute("aria-current");
      });
      counter.textContent = String(active + 1).padStart(2, "0") + " / " + String(posts.length).padStart(2, "0");
      if (announce && posts[active]) status.textContent = (active + 1) + " / " + posts.length + ": " + posts[active].title;
    }
    function go(index, instant) {
      var target = slideIndex(index, posts.length), focusLink = slides[active] && slides[active].contains(doc.activeElement);
      var reduce = view.matchMedia && view.matchMedia("(prefers-reduced-motion: reduce)").matches;
      update(target, !instant);
      if (focusLink && links[target]) links[target].focus({ preventScroll: true });
      track.scrollTo({ left: target * track.clientWidth, behavior: instant || reduce ? "auto" : "smooth" });
    }
    previous.addEventListener("click", function () { go(active - 1); });
    next.addEventListener("click", function () { go(active + 1); });
    section.addEventListener("keydown", function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      var target = e.key === "ArrowLeft" ? active - 1 : e.key === "ArrowRight" ? active + 1 : e.key === "Home" ? 0 : e.key === "End" ? posts.length - 1 : null;
      if (target !== null) { e.preventDefault(); go(target); }
    });
    var scrollTimer;
    track.addEventListener("scroll", function () {
      view.clearTimeout(scrollTimer);
      scrollTimer = view.setTimeout(function () {
        var index = Math.max(0, Math.min(posts.length - 1, Math.round(track.scrollLeft / Math.max(1, track.clientWidth))));
        if (index !== active) update(index, true);
      }, 120);
    }, { passive: true });
    // Scroll snapping handles touch/trackpad gestures; no autoplay or extra library.
    if (view.ResizeObserver) {
      var width = 0;
      new view.ResizeObserver(function () {
        if (track.clientWidth && track.clientWidth !== width) { width = track.clientWidth; go(active, true); }
      }).observe(track);
    } else view.addEventListener("resize", function () { go(active, true); });
    update(0, false); return section;
  }
  function buildHome(doc, catalog) {
    var cover = doc.querySelector(".area_cover"), posts = publicPosts(catalog);
    if (doc.body.id !== "tt-body-index" || location.pathname !== "/" || new URLSearchParams(location.search).has("page") || doc.documentElement.classList.contains("sd-home-fallback") || !cover ||
        !cover.querySelector(".type_featured") || !posts.length || doc.querySelector(".sd-home")) return;
    var root = create(doc, "div", "sd-home");
    root.appendChild(buildLatest(doc, latestPosts(catalog)));
    var start = create(doc, "section", "sd-start"); start.setAttribute("aria-label", "주제별 대표 글");
    var startLabel = create(doc, "div", "sd-start-label");
    startLabel.appendChild(create(doc, "h2", "", "FEATURED"));
    startLabel.appendChild(create(doc, "p", "", "주제별 대표 글"));
    start.appendChild(startLabel);
    featuredPosts(posts).forEach(function (post, index) {
      var a = articleLink(doc, post, "sd-start-link", undefined, "home_featured");
      a.appendChild(create(doc, "span", "sd-index", String(index + 1).padStart(2, "0")));
      var body = create(doc, "span"); body.appendChild(create(doc, "strong", "", LABELS[topic(post)] || topic(post)));
      body.appendChild(create(doc, "small", "", post.title)); a.appendChild(body);
      a.appendChild(create(doc, "span", "sd-arrow", "↗")); start.appendChild(a);
    });
    root.appendChild(start);
    var archive = create(doc, "section", "sd-archive"); archive.id = "sd-explore";
    var heading = create(doc, "div", "sd-section-head");
    heading.appendChild(create(doc, "h2", "", "Explore"));
    var archiveLink = create(doc, "a", "sd-subtle-link", "전체 아카이브 ↗"); archiveLink.href = "/category";
    heading.appendChild(archiveLink); archive.appendChild(heading);
    var form = create(doc, "form", "sd-search"); form.setAttribute("role", "search");
    var label = create(doc, "label", "sd-search-label", "글 검색"); label.htmlFor = "sd-search-input";
    var input = create(doc, "input"); input.id = "sd-search-input"; input.type = "search";
    input.placeholder = "예: HBM, UART, Scan Chain"; input.autocomplete = "off";
    var sortLabel = create(doc, "label", "sd-sort-label", "정렬"); sortLabel.htmlFor = "sd-sort";
    var sort = create(doc, "select"); sort.id = "sd-sort";
    [["latest", "최신순"], ["title", "제목순"]].forEach(function (item) {
      var o = create(doc, "option", "", item[1]); o.value = item[0]; sort.appendChild(o);
    });
    form.appendChild(label); form.appendChild(input); form.appendChild(sortLabel); form.appendChild(sort);
    archive.appendChild(form);
    var filters = create(doc, "div", "sd-filters"); filters.setAttribute("role", "group"); filters.setAttribute("aria-label", "글 주제");
    // Include newly created native categories before their first public post is catalogued.
    var categories = categoryNames(posts, Array.from(doc.querySelectorAll(".header_category .category_list > li > a")).map(function (a) { return a.href; }));
    var selected = "", limit = 6, controls = [];
    [""].concat(categories).forEach(function (cat) {
      var button = create(doc, "button", "", cat ? LABELS[cat] || cat : "전체");
      button.type = "button"; button.setAttribute("aria-pressed", String(!cat));
      button.addEventListener("click", function () {
        selected = cat; limit = 6;
        controls.forEach(function (c) { c.button.setAttribute("aria-pressed", String(c.category === selected)); });
        update();
      });
      controls.push({ button: button, category: cat }); filters.appendChild(button);
    });
    archive.appendChild(filters);
    var status = create(doc, "p", "sd-result-count"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    archive.appendChild(status);
    var grid = create(doc, "div", "sd-post-grid"); archive.appendChild(grid);
    var more = create(doc, "button", "sd-more", "글 더 보기"); more.type = "button"; archive.appendChild(more);
    var empty = create(doc, "div", "sd-empty");
    var emptyMessage = create(doc, "p"); empty.appendChild(emptyMessage);
    var topicArchive = create(doc, "a", "sd-subtle-link", "카테고리에서 확인 ↗"); empty.appendChild(topicArchive);
    var reset = create(doc, "button", "sd-more", "검색 초기화"); reset.type = "button"; empty.appendChild(reset); archive.appendChild(empty);
    function update() {
      var results = selectPosts(posts, selected, input.value, sort.value), visible = results.slice(0, limit);
      grid.replaceChildren();
      visible.forEach(function (p) {
        var a = articleLink(doc, p, "sd-post", undefined, "home_archive");
        a.appendChild(create(doc, "span", "sd-post-topic", LABELS[topic(p)] || topic(p)));
        a.appendChild(create(doc, "h3", "", p.title));
        a.appendChild(create(doc, "p", "sd-post-desc", text(p.excerpt)));
        var meta = create(doc, "div", "sd-card-meta");
        meta.appendChild(create(doc, "span", "", text(p.date).replace(/-/g, ".")));
        meta.appendChild(create(doc, "span", "", "↗")); a.appendChild(meta); grid.appendChild(a);
      });
      status.textContent = (selected ? LABELS[selected] || selected : "전체") + " · " + results.length + "편" + (results.length ? " / " + visible.length + "편 표시" : "");
      more.hidden = results.length <= limit; empty.hidden = results.length !== 0;
      emptyMessage.textContent = selected && !text(input.value) ? "이 주제의 공개 글은 아직 목록에 없습니다." : "일치하는 글이 없습니다. 다른 키워드나 주제를 선택해 주세요.";
      topicArchive.hidden = !selected;
      if (selected) topicArchive.href = categoryUrl("/category/" + encodeURIComponent(selected));
    }
    var searchTimer;
    input.addEventListener("input", function () { clearTimeout(searchTimer); searchTimer = setTimeout(function () { limit = 6; update(); }, 120); });
    form.addEventListener("submit", function (e) { e.preventDefault(); clearTimeout(searchTimer); limit = 6; update(); });
    sort.addEventListener("change", function () { limit = 6; update(); });
    more.addEventListener("click", function () { limit += 6; update(); });
    reset.addEventListener("click", function () {
      input.value = ""; selected = ""; limit = 6; sort.value = "latest";
      controls.forEach(function (c) { c.button.setAttribute("aria-pressed", String(!c.category)); }); update(); input.focus();
    });
    update(); root.appendChild(archive);
    var footer = create(doc, "aside", "sd-follow");
    footer.appendChild(create(doc, "p", "", "새 글은 RSS로 받아볼 수 있습니다."));
    var rss = create(doc, "a", "", "RSS 피드 ↗"); rss.href = "/rss"; footer.appendChild(rss); root.appendChild(footer);
    // Keep the server-rendered homepage intact as a fallback. Reveal only after a complete build.
    cover.insertBefore(root, cover.firstChild); doc.documentElement.classList.add("sd-home-active", "sd-editorial");
    doc.documentElement.classList.remove("sd-home-loading");
    try {
      var slider = cover.querySelector(".slide_zone.slick-initialized");
      if (slider && window.jQuery && window.jQuery.fn.slick) window.jQuery(slider).slick("slickPause");
    } catch (e) {}
  }
  function readingTools(doc, current) {
    var body = doc.querySelector(".tt_article_useless_p_margin, .contents_style");
    if (!body || doc.body.id !== "tt-body-page" || doc.querySelector(".sd-reader-tools")) return;
    var canonical = doc.querySelector('link[rel="canonical"]'), url = canonical && canonical.href;
    if (!/^https:\/\/semicon-circuit\.tistory\.com\/\d+$/.test(url || "")) return;
    var first = Array.from(body.children).find(function (e) { return !e.matches("script,style,.aiblog-box,.tech-breadcrumb,.tech-post-meta") && (text(e.textContent) || e.querySelector("img,video,iframe")); });
    if (!first) return;
    if (!first.id) first.id = "sd-article-start";
    var tools = create(doc, "div", "sd-reader-tools");
    var jump = create(doc, "a", "", "본문 바로 읽기 ↓"); jump.href = "#" + first.id; tools.appendChild(jump);
    var category = current && categoryUrl(current.categoryPath);
    if (category) { var back = create(doc, "a", "sd-back-to-topic", "주제 목록"); back.href = category; tools.appendChild(back); }
    var tocButton = create(doc, "button", "", "목차"); tocButton.type = "button";
    tocButton.addEventListener("click", function () {
      var toc = doc.querySelector(".toc-container"); if (!toc) return;
      var detail = toc.querySelector("details"); if (detail) detail.open = true;
      toc.scrollIntoView({ block: "start", behavior: "auto" });
      var firstLink = toc.querySelector("a"); if (firstLink) firstLink.focus({ preventScroll: true });
    });
    if (doc.querySelector(".toc-container")) tools.appendChild(tocButton);
    var next = doc.querySelector(".reading-next");
    if (next) {
      if (!next.id) next.id = "sd-read-next";
      var nextLink = create(doc, "a", "sd-next-jump", "이어서 읽기 ↓"); nextLink.href = "#" + next.id; tools.appendChild(nextLink);
    }
    var copy = create(doc, "button", "", "링크 복사"); copy.type = "button"; tools.appendChild(copy);
    var status = create(doc, "span", "sd-copy-status"); status.setAttribute("role", "status"); tools.appendChild(status);
    copy.addEventListener("click", function () {
      if (!navigator.clipboard || !navigator.clipboard.writeText) { status.textContent = "주소창의 링크를 복사해 주세요."; return; }
      navigator.clipboard.writeText(url).then(function () {
        status.textContent = "링크를 복사했습니다.";
      }).catch(function () { status.textContent = "주소창의 링크를 복사해 주세요."; });
    });
    body.parentNode.insertBefore(tools, body.parentNode.firstChild);
    var seriesCurrent = doc.querySelector(".reading-path .reading-current");
    if (seriesCurrent) {
      var item = seriesCurrent.closest("li"), neighbors = [[item.previousElementSibling, "이전 단계"], [item.nextElementSibling, "다음 단계"]];
      var steps = create(doc, "nav", "sd-step-links"); steps.setAttribute("aria-label", "시리즈 앞뒤 글");
      neighbors.forEach(function (entry) {
        var original = entry[0] && entry[0].querySelector("a[href]"); if (!original) return;
        var a = create(doc, "a"); a.href = original.href;
        a.appendChild(create(doc, "span", "", entry[1])); a.appendChild(create(doc, "strong", "", original.title || original.textContent)); steps.appendChild(a);
      });
      if (steps.children.length) body.insertAdjacentElement("beforebegin", steps);
    }
    function compactToc() {
      var toc = doc.querySelector(".toc-container"), list = toc && toc.querySelector(".toc-list");
      if (toc && list && !toc.querySelector("details")) {
        var details = create(doc, "details", "sd-toc"), label = create(doc, "summary", "", "목차 · " + list.querySelectorAll("a").length + "개 섹션");
        details.appendChild(label); details.appendChild(list); toc.replaceChildren(details); toc.classList.add("sd-compact-toc");
      }
    }
    compactToc(); [400, 1500, 3500].forEach(function (delay) { setTimeout(compactToc, delay); });
    var bar = create(doc, "progress", "sd-reading-progress"); bar.max = 100; bar.value = 0; bar.setAttribute("aria-label", "본문 스크롤 진행률"); doc.body.appendChild(bar);
    var queued = false, lastValue = -1;
    function updateProgress() {
      queued = false;
      var r = body.getBoundingClientRect(), value = Math.round(progressRatio(r.top + window.scrollY, r.height, window.scrollY, window.innerHeight) * 100);
      if (value !== lastValue) { bar.value = value; lastValue = value; }
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(updateProgress); } }
    window.addEventListener("scroll", queue, { passive: true }); window.addEventListener("resize", queue);
    updateProgress();
  }
  function start(doc, catalog) {
    var toggle = doc.querySelector(".box_header .btn_theme");
    if (toggle && !toggle.hasAttribute("data-sd-toggle")) {
      toggle.setAttribute("data-sd-toggle", "true"); toggle.setAttribute("aria-label", "다크/라이트 모드 전환");
      function syncToggle() { toggle.setAttribute("aria-pressed", String(doc.documentElement.getAttribute("data-theme") === "dark")); }
      syncToggle(); new MutationObserver(syncToggle).observe(doc.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    }
    try { buildHome(doc, catalog); } catch (e) { console.warn("[editorial] Home fallback retained", e); }
    var canonical = doc.querySelector('link[rel="canonical"]'), posts = publicPosts(catalog);
    try { archiveLayout(doc, posts); } catch (e) { console.warn("[editorial] Native archive retained", e); }
    var current = posts.find(function (p) { return canonical && p.url === canonical.href; });
    if (current) { articleLayout(doc, current); readingTools(doc, current); }
    // Every reading tool that will appear is in place now: drop any slot the
    // stylesheet still reserves, or all of them when this page is not catalogued.
    var rootClasses = doc.documentElement.classList;
    if (rootClasses.contains("sd-article-active")) rootClasses.add(current ? "sd-zone-settled" : "sd-zone-off");
  }
  return { start: start, publicPosts: publicPosts, selectPosts: selectPosts, featuredPosts: featuredPosts, latestPosts: latestPosts, slideIndex: slideIndex, buildLatest: buildLatest, topic: topic, categoryUrl: categoryUrl, categoryNames: categoryNames, progressRatio: progressRatio, syncHeaderHeight: syncHeaderHeight };
});
