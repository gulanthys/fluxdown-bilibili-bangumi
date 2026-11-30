// Account library browser. runtime.js supplies the authenticated API helpers.
var biliLibrarySources = ['home', 'following', 'history', 'favorites', 'likes'];
// Leave room under the host's 128-image quota for the avatar and the next request.
var biliLibraryCoverLimit = 100;
var biliLibraryArtworkBatchSize = 4;
var biliLibraryItemLimit = 400;
// Transparent 32×34 PNG: the Bilibili TV mark, independent of network access.
var biliLibraryLogo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAiCAYAAAA+stv/AAAA0ElEQVR42u2XwQ3EMAgE6WxLo6NrwQ1dD8nnIuURmwVjGUX34AfsJMZgRD5f2Wp/AMPh+FlUwI4nE7SAeMsAQBDiLo7ZGrhDKOGvtLijCNmkXliRxN8aOy7iS7IMLMAK8T6EIY6EZjPOuVjczv3QdLLFexBdACzs/WAAVg+gMIASPkwTcgPow3Wyko9AXABMQi9wCEADZ60ZAKWKcHRdEYifBrimXiMLlAaAczR7RjDViFgITPgfJYfR9nFc4kFS4kk2U2j+uOqb0fbd8P3r+Qn0tdS2sZm1AQAAAABJRU5ErkJggg==';
// Neutral rounded 96×54 PNG: matches the cover slot without stretching the logo.
var biliLibraryCoverPlaceholder = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAAA2CAYAAAA4T5zSAAAAv0lEQVR42u3csQrCMBSG0Szu2TvVJ72PbgiJVHAS9V/O8EGh2z1ps91WVe1SHx2jc3TXVzvXbPt15vvhtl4a1H861syfAIafQWj7t2MgmbrTH/4Kmgs3ezE3Q8gGAAAAgwAAQAAACAAAAQAgAAAEAIAAABAAAAIAQAAACAAAAQAgAAAEAIAAABAAAAIAQAAACAAAfQBgVUGuuarAso5cc1mHdTW55roaX0Ho9JeVZdHhv6ws21na98MLt94s7XsAAMUOTKTPpysAAAAASUVORK5CYII=';
var biliLibraryStrings = {
  en: {
    history: 'Watch history', favorites: 'Favorites', likes: 'Liked videos',
    home: 'Home', following: 'Following', noFollowing: 'No creators followed yet.',
    uploads: 'View uploads', backToFollowing: 'Back to following', moreFollowing: 'Load more creators',
    untitled: 'Untitled video', user: 'Bilibili user', unnamedFolder: 'Unnamed folder',
    needsLogin: 'Sign in to Bilibili or configure a cookie first.', invalidLogin: 'Your Bilibili session is no longer valid. Sign in again.',
    noResults: 'No downloadable videos.', loadError: 'Could not load content: {detail}',
    created: 'Tasks created: {count}.', failed: 'Failed: {count}. Only failed items will be retried.', deferred: 'Not attempted: {count}. These items are still selected.',
    uid: 'UID {uid}', accountRequired: 'Sign in to browse your account content.',
    folder: 'Folder',
    refresh: 'Refresh', more: 'Load more videos', reading: 'Loading from Bilibili…',
    limit: 'Showing the first {count} videos in this view.',
    enqueueing: 'Adding tasks…', enqueue: 'Add to queue ({count})',
    outside: '{count} outside this list', review: 'View selected', back: 'Back to browsing', remove: 'Remove',
    watched: 'Watched {time}', complete: 'Watched', part: 'Part {number}', episode: 'Episode',
    queued: 'In download queue',
  },
  zh: {
    history: '观看历史', favorites: '收藏夹', likes: '点赞视频',
    home: '主页', following: '我的关注', noFollowing: '还没有关注的 UP 主。',
    uploads: '查看投稿', backToFollowing: '返回关注列表', moreFollowing: '加载更多关注',
    untitled: '未命名视频', user: 'Bilibili 用户', unnamedFolder: '未命名收藏夹',
    needsLogin: '请先登录 Bilibili 或配置 Cookie。', invalidLogin: 'Bilibili 登录状态无效，请重新登录。',
    noResults: '没有可下载的视频。', loadError: '加载失败：{detail}',
    created: '已创建 {count} 个任务。', failed: '失败 {count} 个，仅重试失败项。', deferred: '另有 {count} 项未尝试，仍保留在选择中。',
    uid: 'UID {uid}', accountRequired: '登录后可浏览账户内容。',
    folder: '收藏夹',
    refresh: '刷新', more: '加载更多视频', reading: '正在读取 Bilibili…',
    limit: '此处最多显示前 {count} 条视频。',
    enqueueing: '加入中…', enqueue: '加入待下载（{count}）',
    outside: '另有 {count} 项不在此列表', review: '查看已选', back: '返回浏览', remove: '移除',
    watched: '已看 {time}', complete: '已看完', part: '第 {number} P', episode: '番剧',
    queued: '已加入待下载',
  },
};

function biliLibraryError(key) {
  return Object.assign(new Error(key), { biliKey: key });
}

function biliLibraryErrorMessage(error, fallback) {
  return error && error.biliKey
    ? { key: error.biliKey }
    : { key: fallback, params: { detail: String(error && error.message || error) } };
}

function biliLibraryQuery(values) {
  return Object.keys(values).map(function (key) {
    return encodeURIComponent(key) + '=' + encodeURIComponent(String(values[key]));
  }).join('&');
}

function biliLibraryText(value) {
  return String(value == null ? '' : value);
}

function biliLibraryDuration(value) {
  if (typeof value === 'string' && /^\d{1,4}:\d{2}(?::\d{2})?$/.test(value)) return value;
  var seconds = Math.floor(Number(value));
  if (!Number.isSafeInteger(seconds) || seconds <= 0) return '';
  var hh = Math.floor(seconds / 3600);
  var mm = Math.floor(seconds / 60) % 60;
  return (hh ? hh + ':' : '') + String(mm).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}

function biliLibraryDate(value) {
  var seconds = Number(value);
  if (!Number.isSafeInteger(seconds) || seconds <= 0) return '';
  var date = new Date(seconds * 1000);
  if (isNaN(date.getTime())) return '';
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}

function biliLibraryImageOptions(url, width, height) {
  var source = String(url || '').replace(/^\/\//, 'https://').replace(/^http:\/\//i, 'https://');
  return /^https:\/\/i[0-3]\.hdslb\.com\//i.test(source) ? { url: source, maxWidth: width, maxHeight: height } : null;
}

async function biliLibraryImage(ctx, url, width, height, circle) {
  var options = biliLibraryImageOptions(url, width, height);
  if (!options) return '';
  try {
    var shape = circle ? { circle: true } : { cornerRadius: 12 };
    try {
      return await ctx.images.load(Object.assign(shape, options));
    } catch (error) {
      if (!/unknown field [`'"](?:circle|cornerRadius)\b/.test(String(error))) return '';
    }
    return await ctx.images.load(options);
  } catch (error) {
    // Artwork is optional; don't block browsing when a CDN image is unavailable.
    return '';
  }
}

function biliLibraryCancelArtwork(state) {
  if (state.artworkTimer === null) return;
  flux.timers.clear(state.artworkTimer);
  state.artworkTimer = null;
}

function biliLibraryScheduleArtwork(state, pending) {
  // Give quick tab switches a chance to cancel artwork before it reaches the host queue.
  // Once started, yield between batches without adding a fixed delay.
  state.artworkTimer = flux.timers.setTimeout(async function () {
    state.artworkTimer = null;
    await biliLibraryArtworkBatch(state, pending);
  }, pending || state.ctx.images.loadInBackground ? 0 : 400);
}

async function biliLibraryArtworkBatch(state, pending) {
  if (state.artworkActive) return;
  var loadAvatar = !pending && state.avatarUrl && !state.avatar;
  if (!pending) {
    var recent = new Set(state.items.slice(-biliLibraryCoverLimit).map(function (item) { return item.cover; }));
    recent.delete('');
    var expired = new Set();
    var retained = new Set([state.avatar]);
    state.covers.forEach(function (src, url) {
      if (recent.has(url)) retained.add(src);
      else {
        state.covers.delete(url);
        expired.add(src);
      }
    });
    await Promise.allSettled(Array.from(expired).filter(function (src) { return !retained.has(src); })
      .map(function (src) { return state.ctx.images.release(src); }));
    pending = Array.from(recent).filter(function (url) { return !state.covers.has(url); });
  }
  var batch = pending.splice(0, biliLibraryArtworkBatchSize - (loadAvatar ? 1 : 0));
  if (state.ctx.images.loadInBackground) {
    return biliLibraryStartBackgroundArtwork(state, pending, batch, loadAvatar);
  }
  var jobs = batch.map(async function (url) {
    var src = await biliLibraryImage(state.ctx, url, 192, 108);
    if (src) state.covers.set(url, src);
    return src;
  });
  if (loadAvatar) {
    jobs.push(biliLibraryImage(state.ctx, state.avatarUrl, 72, 72, true).then(function (src) {
      return state.avatar = src;
    }));
  }
  if ((await Promise.all(jobs)).some(Boolean)) state.ctx.refresh();
  if (pending.length) biliLibraryScheduleArtwork(state, pending);
}

function biliLibraryStartBackgroundArtwork(state, pending, batch, loadAvatar) {
  var ctx = state.ctx;
  var items = state.items;
  var remaining = batch.length + (loadAvatar ? 1 : 0);
  if (!remaining) return;
  state.artworkActive = true;
  var unused = new Set();

  async function received(url, circle, src) {
    if (src) {
      if (circle) state.avatar = src;
      else if (state.items === items) state.covers.set(url, src);
      else unused.add(src);
      if (circle || state.items === items) ctx.refresh();
    }
    if (--remaining) return;
    if (unused.size) {
      state.covers.forEach(function (ref) { unused.delete(ref); });
      unused.delete(state.avatar);
      await Promise.allSettled(Array.from(unused, function (ref) { return ctx.images.release(ref); }));
    }
    state.artworkActive = false;
    if (state.artworkTimer !== null) return;
    if (state.items !== items) {
      if (state.items.length || state.covers.size) biliLibraryScheduleArtwork(state);
    } else if (pending.length) {
      biliLibraryScheduleArtwork(state, pending);
    }
  }

  function start(url, circle) {
    var options = biliLibraryImageOptions(url, circle ? 72 : 192, circle ? 72 : 108);
    if (options) {
      try {
        ctx.images.loadInBackground(Object.assign(options, circle ? { circle: true } : { cornerRadius: 12 }),
          function (src) { return received(url, circle, src); });
        return;
      } catch (error) {
        // The host may reject an image when its background queue is full.
      }
    }
    return received(url, circle, null);
  }

  // A rejected submission can complete synchronously; account for every job.
  var rejected = batch.map(function (url) { return start(url, false); });
  if (loadAvatar) rejected.push(start(state.avatarUrl, true));
  return Promise.all(rejected);
}

function biliLibraryNormalizeVideo(raw, fallback) {
  var row = raw || {};
  var bvid = String(row.bvid || row.bv_id || '');
  var aid = row.aid || row.id || (row.business === 'archive' ? row.oid : '') || '';
  var epid = row.epid || row.ep_id || (row.business === 'pgc' ? row.oid : '') || '';
  var url = '';
  try {
    if (epid) url = normalizeBiliInput('ep' + epid);
    else if (bvid) url = normalizeBiliInput(bvid);
    else if (aid) url = normalizeBiliInput('av' + aid);
  } catch (error) {}
  if (!url) return null;
  var page = Number(row.page);
  if (/\/video\//.test(url)) url += '?p=' + (Number.isSafeInteger(page) && page > 0 ? page : 1);
  return {
    url: url,
    title: biliLibraryText(row.title || row.name || fallback),
    owner: biliLibraryText((row.owner && row.owner.name) || (row.upper && row.upper.name) || row.author || ''),
    cover: biliLibraryText(row.cover || row.pic || row.cover_url || (row.covers || [])[0]),
    duration: biliLibraryDuration(row.duration || row.length),
    date: biliLibraryDate(row.view_at || row.fav_time || row.pubdate || row.created || row.ctime),
    progress: row.progress === -1 ? -1 : biliLibraryDuration(row.progress),
    part: biliLibraryText(row.show_title || row.part),
    page: page > 1 && Number.isSafeInteger(page) ? page : 0,
    episode: !!epid,
  };
}

async function biliLibraryGetUser(state) {
  var cookie = await effectiveCookie(state.ctx);
  if (!cookie) throw biliLibraryError('needsLogin');
  var nav = await apiGet('/x/web-interface/nav', state.ctx, cookie);
  if (!nav || !nav.isLogin || !(nav.mid || nav.id)) throw biliLibraryError('invalidLogin');
  state.cookie = cookie;
  state.uid = String(nav.mid || nav.id);
  state.accountName = biliLibraryText(nav.uname);
  state.avatarUrl = biliLibraryText(nav.face);
}

async function biliLibraryFolders(state) {
  var data = await apiGet('/x/v3/fav/folder/created/list-all?up_mid=' + encodeURIComponent(state.uid), state.ctx, state.cookie);
  var rows = data && (data.list || data.folders) || [];
  state.folders = rows.map(function (item) {
    return { id: String(item.id || item.media_id || ''), title: biliLibraryText(item.title) };
  }).filter(function (item) { return item.id; });
  if (!state.folderId || !state.folders.some(function (item) { return item.id === state.folderId; })) {
    state.folderId = state.folders.length ? state.folders[0].id : '';
  }
}

async function biliLibraryFetch(state) {
  var data, rows = [];
  if (state.source === 'home') {
    data = await apiGet('/x/web-interface/index/top/feed/rcmd?' + biliLibraryQuery({
      fresh_type: 3, ps: 20, fresh_idx: state.page, fresh_idx_1h: state.page,
    }), state.ctx, state.cookie);
    rows = data && data.item || [];
    state.hasNext = rows.length >= 20;
    rows = rows.filter(function (entry) { return /^BV[0-9a-z]+$/i.test(String(entry.bvid || '')); })
      .map(function (entry) { return biliLibraryNormalizeVideo(entry, entry.title); });
  } else if (state.source === 'following') {
    if (state.creator) {
      data = await apiGetWbi('/x/space/wbi/arc/search', {
        mid: state.creator.mid, ps: 20, pn: state.page, order: 'pubdate', platform: 'web', web_location: '1550101',
      }, state.ctx, state.cookie);
      rows = data && data.list && data.list.vlist || [];
      var count = data && data.page && data.page.count;
      state.hasNext = rows.length > 0 && (count == null ? rows.length >= 20 : state.page * 20 < Number(count));
      rows = rows.map(function (entry) { return biliLibraryNormalizeVideo(entry, entry.title); });
    } else {
      data = await apiGet('/x/relation/followings?' + biliLibraryQuery({ vmid: state.uid, pn: state.page, ps: 20 }),
        state.ctx, state.cookie);
      rows = data && data.list || [];
      state.hasNext = rows.length > 0 && (data.total == null ? rows.length >= 20 : state.page * 20 < Number(data.total));
      rows = rows.filter(function (entry) { return /^[1-9]\d*$/.test(String(entry.mid)); }).map(function (entry) {
        return { url: 'https://space.bilibili.com/' + entry.mid, mid: String(entry.mid),
          title: biliLibraryText(entry.uname), cover: biliLibraryText(entry.face) };
      });
    }
  } else if (state.source === 'history') {
    var cursor = state.nextCursor || { max: 0, view_at: 0, business: '' };
    var path = '/x/web-interface/history/cursor?' + biliLibraryQuery({ type: 'archive', ps: 20, max: cursor.max, view_at: cursor.view_at, business: cursor.business || '' });
    data = await apiGet(path, state.ctx, state.cookie);
    rows = data && data.list || [];
    state.nextCursor = data && data.cursor || null;
    state.hasNext = !!(rows.length && state.nextCursor && (state.nextCursor.max || state.nextCursor.view_at) &&
      (state.nextCursor.max !== cursor.max || state.nextCursor.view_at !== cursor.view_at ||
        (state.nextCursor.business || '') !== (cursor.business || '')));
    rows = rows.map(function (entry) {
      var hist = entry.history || {};
      if (hist.business !== 'archive' && hist.business !== 'pgc') return null;
      var arc = entry.arc || {};
      return biliLibraryNormalizeVideo(Object.assign({}, arc, hist, {
        bvid: hist.bvid || arc.bvid,
        aid: hist.oid || arc.aid,
        ep_id: hist.business === 'pgc' ? hist.oid : '',
        title: entry.title || arc.title,
        owner: arc.owner || entry.owner || { name: entry.author_name },
        cover: entry.cover || (entry.covers || [])[0] || arc.pic,
        duration: entry.duration || arc.duration,
        view_at: entry.view_at,
        progress: entry.progress,
        show_title: entry.show_title || entry.long_title,
      }));
    });
  } else if (state.source === 'favorites') {
    if (!state.folderId) return [];
    data = await apiGet('/x/v3/fav/resource/list?' + biliLibraryQuery({ media_id: state.folderId, pn: state.page, ps: 20, keyword: '', order: 'mtime', type: 0, tid: 0 }), state.ctx, state.cookie);
    rows = data && data.medias || [];
    state.hasNext = !!(data && data.has_more);
    rows = rows.map(function (entry) { return biliLibraryNormalizeVideo(entry, entry.title); });
  } else if (state.source === 'likes') {
    data = await apiGet('/x/space/like/video?' + biliLibraryQuery({ vmid: state.uid, pn: state.page, ps: 20 }), state.ctx, state.cookie);
    rows = Array.isArray(data) ? data : (data.list || data.vlist || data.items || []);
    if (!Array.isArray(rows)) rows = [];
    state.hasNext = rows.length >= 20;
    rows = rows.map(function (entry) { return biliLibraryNormalizeVideo(entry, entry.title); });
  }
  var seen = new Set();
  return rows.filter(function(item) {
    if (!item || seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
}

async function biliLibraryLoad(state, reset, keepFilters) {
  if (state.busy) return;
  biliLibraryCancelArtwork(state);
  if (reset) {
    state.page = 1;
    state.listRevision++;
    state.nextCursor = null;
    state.items = [];
    state.hasNext = false;
  }
  state.busy = true;
  state.error = null;
  state.empty = false;
  state.ctx.refresh();
  try {
    if (state.source === 'home') {
      if (!state.uid) state.cookie = await effectiveCookie(state.ctx);
    } else if (!state.uid) {
      await biliLibraryGetUser(state);
    }
    if (reset && !keepFilters && state.source === 'favorites') await biliLibraryFolders(state);
    var items = await biliLibraryFetch(state);
    if (!reset && state.items.length) {
      var seen = new Set(state.items.map(function (item) { return item.url; }));
      items = state.items.concat(items.filter(function (item) { return !seen.has(item.url); }));
    }
    state.items = items.slice(0, biliLibraryItemLimit);
    state.empty = !state.items.length;
    return true;
  } catch (error) {
    state.error = biliLibraryErrorMessage(error, 'loadError');
  } finally {
    state.busy = false;
    state.ctx.refresh();
    if (state.ctx.images && (state.items.length || state.covers.size || (state.avatarUrl && !state.avatar))) {
      biliLibraryScheduleArtwork(state);
    }
  }
}

async function biliLibrarySwitchSource(state, source) {
  biliLibraryCancelArtwork(state);
  if (!state.error) {
    state.pages.set(state.source, {
      page: state.page, nextCursor: state.nextCursor, hasNext: state.hasNext,
      items: state.items, empty: state.empty, creator: state.creator,
    });
  }
  state.source = source;
  var saved = state.pages.get(source);
  if (!saved) {
    state.creator = null;
    await biliLibraryLoad(state, true);
    return;
  }
  state.pages.delete(source);
  Object.assign(state, saved);
  state.listRevision++;
  state.error = null;
  if (state.ctx.images && (state.items.length || state.covers.size)) biliLibraryScheduleArtwork(state);
}

function biliLibraryState(ctx) {
  return {
    ctx: ctx, source: 'home', busy: false, error: null, empty: false, accountName: '', uid: '', cookie: '', avatar: '',
    avatarUrl: '', artworkTimer: null, artworkActive: false,
    page: 1, hasNext: false, listRevision: 0, nextCursor: null,
    folders: [], folderId: '', items: [], covers: new Map(), selected: {}, queued: {},
    creator: null,
    pages: new Map(),
    enqueueBusy: false, enqueueResult: null, enqueueError: '', reviewing: false,
  };
}

async function biliLibraryMore(state) {
  if (state.busy || !state.hasNext || state.items.length >= biliLibraryItemLimit) return;
  state.page++;
  if (!(await biliLibraryLoad(state, false))) {
    state.page--;
    state.ctx.refresh();
  }
}

function biliLibrarySelect(state, url, checked) {
  if (state.enqueueBusy || state.queued[url]) return;
  if (!checked) delete state.selected[url];
  else {
    var item = state.items.find(function (item) { return item.url === url; });
    if (item && !item.mid) state.selected[url] = item;
  }
  if (!Object.keys(state.selected).length) state.reviewing = false;
}

async function biliLibraryEnqueue(state) {
  if (state.enqueueBusy) return;
  var pending = Object.keys(state.selected).filter(function (url) { return !state.queued[url]; });
  if (!pending.length) return;
  var deferred = Math.max(0, pending.length - 20);
  pending = pending.slice(0, 20);
  state.enqueueBusy = true;
  state.enqueueResult = null;
  state.enqueueError = '';
  state.ctx.refresh();
  var created = 0, failures = [];
  for (var i = 0; i < pending.length; i++) {
    var url = pending[i];
    try {
      await flux.tasks.create({ request: { url: url, startPaused: true } });
      state.queued[url] = true;
      delete state.selected[url];
      created++;
    } catch (error) {
      failures.push((state.selected[url].title || url) + ': ' + String(error && error.message || error));
    }
    state.ctx.refresh();
  }
  state.enqueueBusy = false;
  state.enqueueResult = { created: created, failed: failures.length, deferred: deferred };
  state.enqueueError = failures.join('\n');
  if (!Object.keys(state.selected).length) state.reviewing = false;
  state.ctx.refresh();
}


function biliLibraryRender(state, ctx) {
  var locale = ctx && ctx.locale;
  function t(key, params) { return biliText(locale, biliLibraryStrings, key, params); }
  var h = flux.ui.h;
  var selected = Object.keys(state.selected);
  var outside = selected.length - state.items.filter(function (item) { return state.selected[item.url]; }).length;
  var actions = selected.length > 0 && h('stack', { key: 'batch', direction: 'row', gap: 'xs', align: 'center', wrap: true },
    outside > 0 && h('badge', { key: 'outside-count', text: t('outside', { count: outside }), tone: 'muted' }),
    h('button', { key: 'review', text: t(state.reviewing ? 'back' : 'review'), variant: 'ghost' }),
    h('button', { key: 'enqueue-button', text: state.enqueueBusy ? t('enqueueing') : t('enqueue', { count: selected.length }),
      variant: 'primary', disabled: state.enqueueBusy }));
  var filters = [];
  if (state.source === 'following' && state.creator) {
    filters.push(h('button', { key: 'following-back', text: t('backToFollowing'), disabled: state.busy }),
      h('text', { key: 'creator-name', text: state.creator.title || t('uid', { uid: state.creator.mid }) }));
  }
  if (state.source === 'favorites' && state.folders.length) {
    filters.push(h('text', { key: 'folder-label', text: t('folder'), tone: 'muted' }),
      h('select', { key: 'folders', value: state.folderId, options: state.folders.map(function (folder) {
        return { value: folder.id, label: folder.title || t('unnamedFolder') };
      }), disabled: state.busy }));
  }
  var refresh = h('button', { key: 'refresh', text: t('refresh'), variant: 'ghost', disabled: state.busy });
  var rows = (state.reviewing ? selected.map(function (url) { return state.selected[url]; }) : state.items).map(function (item) {
    var key = encodeURIComponent(item.url);
    var cover = state.covers.get(item.cover);
    if (item.mid) {
      return h('stack', { key: 'creator-' + item.mid, direction: 'row', gap: 'md', align: 'center', padding: 'xs' },
        h('image', { key: 'creator-face', src: cover || biliLibraryLogo, width: 40, height: 40 }),
        h('text', { key: 'creator-title', text: item.title || t('uid', { uid: item.mid }), weight: 'semibold' }),
        h('button', { key: 'uploads-' + item.mid, text: t('uploads'), disabled: state.busy }));
    }
    var queued = !!state.queued[item.url];
    var part = item.part || (item.page ? t('part', { number: item.page }) : item.episode ? t('episode') : '');
    var watched = item.progress === -1 ? t('complete') : item.progress ? t('watched', { time: item.progress }) : '';
    var secondary = [item.owner, part === item.title ? '' : part, watched].filter(Boolean).join(' · ');
    return h('stack', { key: 'media-' + key, direction: 'row', gap: 'md', align: 'center', padding: 'xs' },
      !state.reviewing && h('checkbox', { key: 'toggle-' + key, checked: !!state.selected[item.url], disabled: queued || state.enqueueBusy }),
      h('image', { key: 'cover', src: cover || biliLibraryCoverPlaceholder, width: 96, height: 54 }),
      h('stack', { grow: true, gap: 'xs' },
        h('text', { key: 'media-title', text: item.title || t('untitled'), weight: 'semibold', truncate: true }),
        secondary ? h('text', { key: 'media-details', text: secondary, tone: 'muted', size: 'sm', truncate: true }) : null),
      (item.duration || item.date) ? h('stack', { key: 'media-meta', gap: 'xs', align: 'end' },
        item.duration ? h('text', { key: 'media-duration', text: item.duration, weight: 'medium' }) : null,
        item.date ? h('text', { key: 'media-date', text: item.date, tone: 'muted', size: 'xs' }) : null) : null,
      state.reviewing && h('button', { key: 'remove-' + key, text: t('remove'), variant: 'ghost', disabled: state.enqueueBusy }),
      queued && h('badge', { key: 'queued', text: t('queued'), tone: 'success' }));
  });
  var result = state.enqueueResult;
  var parts = result ? [t('created', { count: result.created })] : [];
  if (result && result.failed) parts.push(t('failed', { count: result.failed }));
  if (result && result.deferred) parts.push(t('deferred', { count: result.deferred }));
  return h('stack', { key: 'library', gap: 'sm', padding: 'md', grow: true },
    h('stack', { key: 'header', direction: 'row', justify: 'between', align: 'center', wrap: true, padding: 'xs' },
      h('stack', { direction: 'row', align: 'center' },
        h('image', { key: 'logo', src: biliLibraryLogo, width: 32, height: 34 }),
        h('heading', { key: 'title', text: 'Bilibili', level: 1 })),
      state.uid ? h('stack', { key: 'account', direction: 'row', align: 'center' },
        state.avatar ? h('image', { key: 'avatar', src: state.avatar, width: 36, height: 36 }) : null,
        h('stack', { gap: 'none' },
          h('text', { key: 'account-name', text: state.accountName || t('user'), weight: 'semibold' }),
          h('text', { key: 'account-uid', text: t('uid', { uid: state.uid }), tone: 'muted', size: 'xs' })))
        : h('text', { key: 'account-required', text: t('accountRequired'), tone: 'muted' })),
    h('stack', { key: 'navigation', direction: 'row', align: 'center', justify: 'between', wrap: true },
      state.reviewing ? h('heading', { key: 'review-title', text: t('review'), level: 2 }) :
        h('tabs', { key: 'sources', value: state.source, items: biliLibrarySources.map(function (source) {
          return { value: source, label: t(source) };
        }) }),
      h('stack', { direction: 'row', align: 'center', wrap: true },
        !state.reviewing && refresh, actions)),
    !state.reviewing && filters.length > 0 && h('stack', { key: 'filters', direction: 'row', wrap: true, align: 'center' }, filters),
    result && h('text', { key: 'enqueue-result', text: parts.join(biliLocale(locale) === 'zh' ? '' : ' '), tone: result.failed ? 'warning' : 'success' }),
    state.enqueueError ? h('callout', { key: 'enqueue-error', text: state.enqueueError, tone: 'danger' }) : null,
    h('divider', { key: 'list-top' }),
    h('scroll', { key: state.reviewing ? 'review-rows' : 'browse-' + state.listRevision },
      rows.length > 0 && h('stack', { key: 'rows', gap: 'sm' }, rows),
      !state.reviewing && state.error && h('callout', { key: 'error', text: t(state.error.key, state.error.params), tone: 'danger' }),
      !state.reviewing && state.empty && !state.busy && h('empty', { key: 'message',
        title: t(state.source === 'following' && !state.creator ? 'noFollowing' : 'noResults') }),
      !state.reviewing && (state.busy || state.hasNext) && h('stack', { key: 'list-end', align: 'center', padding: 'md' },
        state.busy ? h('spinner', { key: 'loading', label: t('reading') })
          : state.items.length < biliLibraryItemLimit ? h('button', { key: 'more',
            text: t(state.source === 'following' && !state.creator ? 'moreFollowing' : 'more') })
          : h('text', { key: 'list-limit', text: t('limit', { count: biliLibraryItemLimit }), tone: 'muted' }))));
}

flux.ui.view('library', {
  async init(ctx) {
    var state = biliLibraryState(ctx);
    await biliLibraryLoad(state, true);
    return state;
  },
  render(state, ctx) { return biliLibraryRender(state, ctx); },
  dispose: biliLibraryCancelArtwork,
  async event(state, ev, ctx) {
    var node = String(ev.node || '').split('/').pop();
    if (state.busy) return;
    if (node === 'sources' && ev.type === 'change') {
      if (biliLibrarySources.indexOf(ev.value) >= 0 && ev.value !== state.source) {
        state.ctx = ctx;
        await biliLibrarySwitchSource(state, ev.value);
      }
      return;
    }
    if (node === 'refresh' && ev.type === 'press') {
      state.ctx = ctx;
      await biliLibraryLoad(state, true);
      return;
    }
    if (state.source === 'following' && ev.type === 'press' &&
        (node === 'following-back' || node.indexOf('uploads-') === 0)) {
      if (node === 'following-back') {
        if (!state.creator) return;
        state.creator = null;
      } else {
        if (state.creator) return;
        var creator = state.items.find(function (item) { return item.mid === node.slice(8); });
        if (!creator) return;
        state.creator = creator;
      }
      state.ctx = ctx;
      await biliLibraryLoad(state, true);
      return;
    }
    if (node === 'more' && ev.type === 'press') {
      state.ctx = ctx; await biliLibraryMore(state); return;
    }
    if (node === 'folders' && ev.type === 'change') {
      state.folderId = String(ev.value || ''); state.ctx = ctx; await biliLibraryLoad(state, true, true); return;
    }
    if (node === 'enqueue-button' && ev.type === 'press') { state.ctx = ctx; await biliLibraryEnqueue(state); return; }
    if (node === 'review' && ev.type === 'press') {
      state.reviewing = !state.reviewing;
      ctx.refresh();
      return;
    }
    var toggle = node.indexOf('toggle-') === 0 && ev.type === 'change';
    var remove = node.indexOf('remove-') === 0 && ev.type === 'press';
    if (toggle || remove) {
      var url;
      try { url = decodeURIComponent(node.slice(7)); } catch (error) { return; }
      biliLibrarySelect(state, url, toggle && ev.value === true);
      ctx.refresh();
    }
  },
});
