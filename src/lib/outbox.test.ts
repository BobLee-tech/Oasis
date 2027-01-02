import { describe, expect, it } from 'vitest';
import type { BlogPost } from '../hooks/useGarden';
import { createOutbox, type Delivery, type Parcel } from './outbox';

const post = (id: string, o: Partial<BlogPost> = {}): BlogPost => ({ id, title: id, excerpt: '', date: '', createdAt: 1, updatedAt: 1, growth: 'seedling', status: 'published', type: 'thought', tags: [], color: '', content: '字', ...o });
const memory = (full = false) => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { if (full) throw new Error('quota'); m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; };
const make = (reply: (p: Parcel, again: boolean) => Delivery | Promise<Delivery>, store = memory(), clock = { t: 0 }) => {
  const got: Parcel[] = []; let n = 0;
  return { got, store, clock, box: createOutbox({ store, now: () => clock.t, newId: () => `copy${n++}`, deliver: async (p, again) => { const r = await reply(p, again); if (r === 'ok') got.push(p); return r; } }) };
};

describe('待寄的文章', () => {
  it('寄到了才拿走', async () => {
    const { box, got } = make(() => 'ok');
    const { kept, sent } = box.hold(post('a'), null);
    expect(kept).toBe(true); expect(box.state().waiting).toHaveLength(1);
    expect(await sent).toBe(true); expect(got).toHaveLength(1); expect(box.state().waiting).toHaveLength(0);
  });
  it('没寄到就留着，盖在同步回来的旧列表上，重开页面也还在，之后能再寄', async () => {
    const store = memory(); const bad = make(() => { throw new Error('断网'); }, store);
    expect(await bad.box.hold(post('a', { content: '新' }), 1).sent).toBe(false);
    expect(bad.box.state().trouble).toBe('net');
    expect(bad.box.overlay([post('a', { content: '旧' }), post('b')]).find(p => p.id === 'a')?.content).toBe('新');
    const next = make(() => 'ok', store); expect(next.box.overlay([])).toHaveLength(1);
    expect(await next.box.flush()).toBe(true); expect(next.got[0].post.content).toBe('新');
  });
  it('寄的途中又改了，最后寄到的是新的一版', async () => {
    let go = () => {}; const gate = new Promise<void>(k => { go = k; }); let first = true;
    const { box, got } = make(async (): Promise<Delivery> => { if (first) { first = false; await gate; } return 'ok'; });
    const a = box.hold(post('a', { content: '一' }), null).sent; await Promise.resolve(); const b = box.hold(post('a', { content: '二' }), null).sent;
    go(); await Promise.all([a, b]); expect(got[got.length - 1].post.content).toBe('二'); expect(box.state().waiting).toHaveLength(0);
  });
  it('库里有别处更新的一版：不盖，另存成草稿', async () => {
    const { box, got } = make((p, again) => (again && p.post.id === 'a' ? 'newer' : 'ok'), memory());
    const store = memory(); const bad = make(() => { throw new Error('x'); }, store); await bad.box.hold(post('a', { slug: 's' }), 1).sent;
    const late = make((p, again) => (again && p.post.id === 'a' ? 'newer' : 'ok'), store); await late.box.flush();
    expect(late.got.map(p => [p.post.id, p.post.status, p.post.slug])).toEqual([['copy0', 'draft', undefined]]);
    expect(box.state().waiting).toHaveLength(0); expect(got).toHaveLength(0);
  });
  it('寄到以后，晚回来的旧列表不会把它抹掉；过一阵就以库里为准', async () => {
    const { box, clock } = make(() => 'ok'); await box.hold(post('a'), null).sent;
    expect(box.overlay([])).toHaveLength(1); clock.t = 30000; expect(box.overlay([])).toHaveLength(0);
  });
  it('撤销掉的不会再冒出来', async () => {
    const { box } = make(() => 'ok'); await box.hold(post('a'), null).sent; await box.drop('a');
    expect(box.overlay([post('a'), post('b')]).map(p => p.id)).toEqual(['b']);
  });
  it('本机存不下也不丢，只是说一声没存住', async () => {
    const { box } = make(() => { throw new Error('x'); }, memory(true)); const r = box.hold(post('a'), null);
    expect(r.kept).toBe(false); await r.sent; expect(box.overlay([])).toHaveLength(1);
  });
});
