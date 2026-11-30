import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const main = readFileSync(new URL('../main.js', import.meta.url), 'utf8');

function uiNode(type, props, ...children) {
  // QuickJS h() only elides null, undefined and booleans; scalar children fail host validation.
  const nodes = children.flat(Infinity).filter(child => child != null && typeof child !== 'boolean');
  assert.ok(nodes.every(child => typeof child === 'object' && child.type), 'portable children must be nodes');
  return { type, props, children: nodes };
}
function uiProps(node, key) {
  if (node.props.key === key) return node.props;
  for (const child of node.children) {
    const found = uiProps(child, key);
    if (found) return found;
  }
}

function artworkTimers() {
  const callbacks = new Map();
  let id = 0;
  return {
    setTimeout(fn) { callbacks.set(++id, fn); return id; },
    clear(id) { callbacks.delete(id); },
    async next() {
      const entry = callbacks.entries().next().value;
      if (!entry) return false;
      callbacks.delete(entry[0]);
      await entry[1]();
      return true;
    },
  };
}

test('library opens on recommendations and keeps selections across following and account tabs', async () => {
  const views = new Map(), images = [];
  const timers = artworkTimers();
  const ctx = { locale: 'zh', refresh() {}, images: {
    load: async ({ url, circle, cornerRadius }) => {
      if (circle) throw new Error('unknown field `circle`');
      images.push(url);
      return 'flux-image:' + (cornerRadius === 12 ? 'rounded-' : '') + url.split('/').pop();
    },
    release: async () => {},
  } };
  const json = data => ({ status: 200, body: JSON.stringify({ code: 0, data }) });
  const flux = { settings: { cookies: 'SESSDATA=test' }, storage: {
    get: async key => key === 'bilibili.wbi.keys' ? JSON.stringify({ mixinKey: 'test', expiresAt: Date.now() + 60000 }) : null,
  },
    timers,
    ui: { h: uiNode, view: (id, def) => views.set(id, def) },
    fetch: async ({ url }) => {
      const { pathname, searchParams } = new URL(url);
      if (pathname.endsWith('/rcmd')) return json({ item: [{ bvid: 'BV1nfj86AEAo', title: 'Recommended video' }] });
      if (pathname.endsWith('/followings')) {
        assert.equal(searchParams.get('vmid'), '42');
        return json({ total: 21, list: searchParams.get('pn') === '2' ? [{ mid: 8, uname: 'Second creator' }] : [{ mid: 7, uname: 'Creator' }] });
      }
      if (pathname.endsWith('/arc/search')) {
        assert.equal(searchParams.get('mid'), '8');
        return json({ page: { count: 1 }, list: { vlist: [{ aid: 34, title: 'Creator upload' }] } });
      }
      if (pathname.endsWith('/nav')) return json({ isLogin: true, mid: 42, uname: 'Tester', face: '//i0.hdslb.com/avatar.jpg' });
      if (pathname.endsWith('/cursor')) return json({ list: [] });
      if (pathname.endsWith('/list-all')) return json({ list: [{ id: 1, title: 'One' }, { id: 2, title: 'Two' }] });
      if (pathname.endsWith('/resource/list')) {
        const id = searchParams.get('media_id');
        return json({ medias: [{ id, title: 'Folder ' + id, cover: 'http://i1.hdslb.com/cover.jpg', upper: { name: 'Author' } }] });
      }
      if (pathname.endsWith('/like/video')) return json([{ aid: 4, title: 'Liked video' }]);
      throw new Error('Unexpected URL: ' + url);
    },
  };
  vm.runInNewContext(main, { flux });
  const view = views.get('library'), state = await view.init(ctx);
  const event = (node, value) => view.event(state, { node, type: 'change', value }, ctx);
  const render = () => view.render(state, ctx);
  const press = node => view.event(state, { node, type: 'press' }, ctx);
  assert.deepEqual(Array.from(uiProps(render(), 'sources').items, item => item.value), ['home', 'following', 'history', 'favorites', 'likes']);
  assert.equal(uiProps(render(), 'media-title').text, 'Recommended video');
  await event('sources', 'following');
  assert.equal(uiProps(render(), 'creator-title').text, 'Creator');
  await press('more');
  assert.ok(uiProps(render(), 'uploads-8'));
  await press('uploads-8');
  assert.equal(uiProps(render(), 'media-title').text, 'Creator upload');
  assert.ok(uiProps(render(), 'toggle-' + encodeURIComponent('https://www.bilibili.com/video/av34?p=1')));
  await press('following-back');
  assert.equal(uiProps(render(), 'creator-title').text, 'Creator');
  assert.equal(uiProps(render(), 'account-uid').text, 'UID 42');
  assert.equal(uiProps(render(), 'account-name').text, 'Tester');
  await timers.next();
  assert.equal(uiProps(render(), 'avatar').src, 'flux-image:avatar.jpg');
  assert.equal(uiProps(render(), 'batch'), undefined);
  await event('sources', 'favorites');
  await event('folders', '2');
  assert.equal(uiProps(render(), 'media-title').text, 'Folder 2');
  assert.equal(uiProps(render(), 'media-details').text, 'Author');
  await timers.next();
  assert.equal(uiProps(render(), 'cover').src, 'flux-image:rounded-cover.jpg');
  assert.ok(images.includes('https://i1.hdslb.com/cover.jpg'));
  await event('toggle-' + encodeURIComponent('https://www.bilibili.com/video/av2?p=1'), true);
  await event('sources', 'likes');
  assert.equal(uiProps(render(), 'media-title').text, 'Liked video');
  assert.equal(uiProps(render(), 'outside-count').text, '另有 1 项不在此列表');
  assert.equal(uiProps(render(), 'enqueue-button').text, '加入待下载（1）');
  await view.event(state, { node: 'review', type: 'press' }, ctx);
  assert.equal(uiProps(render(), 'media-title').text, 'Folder 2');
  await view.event(state, { node: 'remove-' + encodeURIComponent('https://www.bilibili.com/video/av2?p=1'), type: 'press' }, ctx);
  assert.equal(uiProps(render(), 'batch'), undefined);
  assert.equal(uiProps(render(), 'media-title').text, 'Liked video');
});

test('history and pagination publish selectable rows without waiting for artwork', async () => {
  const views = new Map(), requests = [], released = [];
  const timers = artworkTimers();
  const slow = Promise.withResolvers();
  const batchStarted = Promise.withResolvers();
  const ctx = { refresh() {}, images: {
    async load({ url }) {
      const name = url.split('/').pop();
      requests.push(name);
      if (name === 'avatar.jpg') batchStarted.resolve();
      if (name === '1.jpg') throw new Error('CDN unavailable');
      await slow.promise;
      return 'flux-image:' + name;
    },
    async release(src) { released.push(src); },
  } };
  const history = (id, coverId = id) => ({
    title: 'Video ' + id, cover: 'https://i0.hdslb.com/' + coverId + '.jpg',
    history: { business: 'archive', oid: id },
  });
  const json = data => ({ status: 200, body: JSON.stringify({ code: 0, data }) });
  vm.runInNewContext(main, { flux: {
    timers, settings: { cookies: 'SESSDATA=test' }, storage: { get: async () => null },
    ui: { h: uiNode, view: (id, def) => views.set(id, def) },
    async fetch({ url }) {
      const { pathname, searchParams } = new URL(url);
      if (pathname.endsWith('/rcmd')) return json({ item: [] });
      if (pathname.endsWith('/nav')) return json({ isLogin: true, mid: 42, face: '//i0.hdslb.com/avatar.jpg' });
      if (pathname.endsWith('/cursor')) {
        return searchParams.get('max') === '7'
          ? json({ list: [history(6), history(7, 6)] })
          : json({ cursor: { max: 7, view_at: 99 }, list: [1, 2, 3, 4, 5].map(id => history(id)) });
      }
      if (pathname.endsWith('/like/video')) return json([{ aid: 8, title: 'Liked video', cover: 'https://i0.hdslb.com/8.jpg' }]);
      throw new Error('Unexpected URL: ' + url);
    },
  } });
  const view = views.get('library'), state = await view.init(ctx);
  await view.event(state, { node: 'sources', type: 'change', value: 'history' }, ctx);
  const render = () => view.render(state, ctx);
  const rowNode = id => render().children.flatMap(node => node.children)
    .flatMap(node => node.children).find(node => node.props.key === 'media-' + encodeURIComponent('https://www.bilibili.com/video/av' + id + '?p=1'));
  const toggle = id => 'toggle-' + encodeURIComponent('https://www.bilibili.com/video/av' + id + '?p=1');
  assert.equal(uiProps(render(), 'media-title').text, 'Video 1');
  assert.ok(uiProps(render(), 'more'));
  assert.match(uiProps(render(), 'cover').src, /^data:image\/png;base64,/);
  await view.event(state, { node: 'more', type: 'press' }, ctx);
  assert.ok(rowNode(7));
  await view.event(state, { node: toggle(7), type: 'change', value: true }, ctx);
  assert.equal(uiProps(render(), toggle(7)).checked, true);
  assert.deepEqual(requests, []);

  const firstBatch = timers.next();
  await Promise.race([batchStarted.promise, firstBatch]);
  assert.deepEqual(requests, ['1.jpg', '2.jpg', '3.jpg', 'avatar.jpg']);
  slow.resolve();
  await firstBatch;
  assert.match(uiProps(rowNode(1), 'cover').src, /^data:image\/png;base64,/);
  assert.equal(uiProps(rowNode(2), 'cover').src, 'flux-image:2.jpg');
  await timers.next();
  assert.deepEqual(requests.slice(4), ['4.jpg', '5.jpg', '6.jpg']);

  await view.event(state, { node: 'refresh', type: 'press' }, ctx);
  await view.event(state, { node: 'sources', type: 'change', value: 'likes' }, ctx);
  assert.equal(uiProps(render(), 'media-title').text, 'Liked video');
  await timers.next();
  assert.equal(await timers.next(), false);
  assert.deepEqual(requests.slice(4), ['4.jpg', '5.jpg', '6.jpg', '8.jpg']);
  assert.deepEqual(released.sort(), ['2', '3', '4', '5', '6'].map(id => 'flux-image:' + id + '.jpg'));
  assert.equal(uiProps(render(), 'cover').src, 'flux-image:8.jpg');

  await view.event(state, { node: 'refresh', type: 'press' }, ctx);
  view.dispose(state);
  assert.equal(await timers.next(), false);
});

test('a background cover finishing after a tab switch cannot update the new list', async () => {
  const timers = artworkTimers();
  const pending = new Map(), released = [];
  const ctx = { refresh() {}, images: {
    loadInBackground({ url }, callback) { pending.set(url, callback); },
    async release(src) { released.push(src); },
  } };
  let view;
  const oldCover = 'https://i0.hdslb.com/home.jpg';
  const newCover = 'https://i0.hdslb.com/history.jpg';
  vm.runInNewContext(main, { flux: {
    timers, settings: { cookies: 'SESSDATA=test' }, storage: { get: async () => null },
    ui: { h: uiNode, view(id, def) { if (id === 'library') view = def; } },
    async fetch({ url }) {
      let data;
      if (url.includes('/rcmd')) data = { item: [{ bvid: 'BV1nfj86AEAo', title: 'Home video', pic: oldCover }] };
      else if (url.includes('/nav')) data = { isLogin: true, mid: 42 };
      else if (url.includes('/history/cursor')) data = { list: [
        { title: 'History video', cover: newCover, history: { business: 'archive', oid: 42 } },
      ] };
      else throw new Error(url);
      return { status: 200, body: JSON.stringify({ code: 0, data }) };
    },
  } });
  const state = await view.init(ctx);
  const render = () => view.render(state, ctx);
  await timers.next();
  assert.ok(pending.has(oldCover));
  await view.event(state, { node: 'sources', type: 'change', value: 'history' }, ctx);
  assert.equal(uiProps(render(), 'media-title').text, 'History video');
  const placeholder = uiProps(render(), 'cover');
  const png = Buffer.from(placeholder.src.split(',')[1], 'base64');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [96, 54]);
  await pending.get(oldCover)('flux-image:old');
  assert.deepEqual(released, ['flux-image:old']);
  assert.equal(uiProps(render(), 'cover').src, placeholder.src);
  await timers.next();
  await pending.get(newCover)('flux-image:new');
  const loaded = uiProps(render(), 'cover');
  assert.equal(loaded.src, 'flux-image:new');
  assert.deepEqual([loaded.width, loaded.height], [placeholder.width, placeholder.height]);
  view.dispose(state);
});

test('loading more appends history with playback details and preserves selection through a failed batch', async () => {
  const library = {};
  const seen = [];
  let historyRequests = 0;
  let failure = true;
  const ctx = { refresh() {} };
  const flux = { settings: { cookies: 'SESSDATA=test' },
    storage: { get: async () => null, set: async () => {} },
    ui: { h: uiNode, view: (id, def) => { library[id] = def; } },
    fetch: async ({ url }) => {
      const json = data => ({ status: 200, body: JSON.stringify({ code: 0, data }) });
      if (url.includes('/rcmd')) return json({ item: [] });
      if (url.includes('/nav')) return json({ isLogin: true, mid: 42, uname: 'Tester' });
      const second = url.includes('max=7');
      assert.ok(url.includes('/history/cursor'), url);
      historyRequests++;
      const item = (page, progress) => ({
        title: 'History entry', author_name: 'Creator', duration: 378, progress,
        view_at: new Date(2025, 0, 2, 12).getTime() / 1000,
        history: { business: 'archive', bvid: 'BV1nfj86AEAo', page },
      });
      return json({ cursor: { max: second ? 0 : 7, view_at: second ? 0 : 99 }, list: second
        ? [item(1, 125), item(2, -1)] : [item(1, 125)] });
    },
    tasks: { create: async ({ request }) => {
      seen.push(request.url);
      assert.equal(request.startPaused, true);
      if (request.url.endsWith('?p=2') && failure) throw new Error('queue busy');
    } },
  };
  vm.runInNewContext(main, { flux });
  const view = library.library;
  const state = await view.init(ctx);
  await view.event(state, { node: 'sources', type: 'change', value: 'history' }, ctx);
  const press = name => view.event(state, { node: 'root/' + name, type: 'press' }, ctx);
  const first = 'https://www.bilibili.com/video/BV1nfj86AEAo?p=1';
  const second = first.replace('p=1', 'p=2');
  const choose = url => view.event(state, { node: 'root/toggle-' + encodeURIComponent(url), type: 'change', value: true }, ctx);
  const render = () => view.render(state, { locale: 'en' });
  assert.equal(uiProps(render(), 'media-duration').text, '06:18');
  assert.equal(uiProps(render(), 'media-date').text, '2025-01-02');
  assert.equal(uiProps(render(), 'media-details').text, 'Creator · Watched 02:05');
  await choose(first);
  await press('more');
  await view.event(state, { node: 'sources', type: 'change', value: 'home' }, ctx);
  await view.event(state, { node: 'sources', type: 'change', value: 'history' }, ctx);
  assert.equal(historyRequests, 2);
  const tree = render();
  assert.equal(uiProps(tree, 'more'), undefined);
  assert.equal(tree.children.find(node => node.type === 'scroll').children[0].children.length, 2);
  assert.equal(uiProps(tree, 'toggle-' + encodeURIComponent(first)).checked, true);
  await choose(second);
  assert.equal(uiProps(render(), 'enqueue-button').text, 'Add to queue (2)');
  await press('enqueue-button');
  const en = view.render(state, { locale: 'en' });
  const zh = view.render(state, { locale: 'zh-Hans' });
  assert.match(uiProps(en, 'enqueue-error').text, /queue busy/);
  assert.match(uiProps(en, 'enqueue-result').text, /Tasks created: 1\. Failed: 1/);
  assert.match(uiProps(zh, 'enqueue-result').text, /已创建 1 个任务。失败 1 个/);
  assert.equal(uiProps(zh, 'enqueue-button').text, '加入待下载（1）');
  failure = false;
  await press('enqueue-button');
  assert.deepEqual(seen, [first, second, second]);
});
