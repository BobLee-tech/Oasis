// src/components/garden/Writer.tsx
// ✍️ 写作页。原来长在花园（OasisGallery）里，现在单独一份：花园的「+ Seed」、文章页的 Edit、窗边桌上那支笔，打开的都是它。
//   · 新写的默认是草稿。发表只有一条路：看校样（garden/Proof.tsx，就是书里的样子）→ 点「发表」。
//   · 存没存上由 lib/outbox.ts 管，没寄到的有 garden/UnsentNotice.tsx 说一声。
//   · 图片：粘贴、拖入、选文件，见 lib/uploadImage.ts。
import React, { Suspense, lazy, useDeferredValue, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { makeExcerpt, type BlogPost, type Growth, type Planted, type PostStatus, type SeedInput } from '../../hooks/useGarden';
import { useCategories } from '../../hooks/useCategories';
import { CategoryIcon } from '../CategoryIcon';
import { ICON_NAMES } from '../../lib/categoryIcons';
import { Markdown, PROSE_CLASS } from '../Markdown';
import { CoverPicker } from './CoverPicker';
import { readingMinutes, extractToc } from '../../lib/reading';
import { countWords, emitMikuSignal } from '../../lib/mikuSignal';
import { emitRipple } from '../../lib/rippleSignal';
import { tagKey, buildTagCanonicalMap } from '../../lib/tags';
import { AURA_COLORS } from '../../lib/aura';
import { IMAGE_ACCEPT, isImage, uploadImage } from '../../lib/uploadImage';

const Proof = lazy(() => import('./Proof').then(m => ({ default: m.Proof })));

// 📝 默认写作模板：内置类型的温柔骨架，可被自定义模板覆盖；自定义分类默认无骨架
const DEFAULT_TEMPLATES: Record<string, string> = {
  thought: '',
  weekly: '## 本周做了什么\n\n- \n\n## 学到了什么\n\n- \n\n## 遇到的困难\n\n- \n\n## 下周计划\n\n- \n\n## 一点心情\n\n> ',
  note: '## 核心概念\n\n\n\n## 关键点\n\n- \n\n## 代码 / 示例\n\n```\n\n```\n\n## 我的理解\n\n\n\n## 延伸与疑问\n\n- ',
  growth: '## 此刻的我\n\n\n\n## 一个微小的进步\n\n\n\n## 想对未来的自己说\n\n> ',
  project: '## 目标与背景\n\n\n\n## 方案与取舍\n\n- \n\n## 踩过的坑\n\n- \n\n## 复盘与下一步\n\n- ',
};

// 🎨 自定义模板：持久在 localStorage，按类型覆盖默认骨架
const TEMPLATE_STORE_KEY = 'oasis_custom_templates';
const EDITOR_MODE_KEY = 'oasis_editor_mode';
const SPLIT_RATIO_KEY = 'oasis_split_ratio';
type EditorMode = 'write' | 'split' | 'preview';
const loadEditorMode = (): EditorMode => {
  try {
    const value = localStorage.getItem(EDITOR_MODE_KEY);
    return value === 'write' || value === 'split' || value === 'preview' ? value : 'write';
  } catch { return 'write'; }
};
const loadSplitRatio = () => {
  try {
    const value = Number(localStorage.getItem(SPLIT_RATIO_KEY));
    return Number.isFinite(value) && value >= 0.3 && value <= 0.7 ? value : 0.5;
  } catch { return 0.5; }
};
const loadCustomTemplates = (): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(TEMPLATE_STORE_KEY) || '{}'); } catch { return {}; }
};

// 💾 写作草稿：按文章分 key 落盘（新文章用 __new__），编辑 A 途中切去编辑 B 也不会互相覆盖；
//    误触关闭 / 刷新都不会丢字。
const DRAFT_STORE_KEY = 'oasis_editor_drafts';
interface EditorDraft {
  editingId: string | null;
  title: string; tags: string[]; content: string; color: string; type: string;
  series?: string;
  growth?: Growth; status?: PostStatus;
  slug?: string; excerpt?: string;
  savedAt: number;
}
const draftKeyOf = (editingId: string | null) => editingId ?? '__new__';
const readDraftStore = (): Record<string, EditorDraft> => {
  try { return JSON.parse(localStorage.getItem(DRAFT_STORE_KEY) || '{}'); } catch { return {}; }
};
const readDraft = (editingId: string | null): EditorDraft | null => {
  const d = readDraftStore()[draftKeyOf(editingId)];
  return d && typeof d.content === 'string' ? d : null;
};
const writeDraft = (draft: EditorDraft) => {
  try {
    const store = readDraftStore();
    store[draftKeyOf(draft.editingId)] = { ...draft, content: withoutSlots(draft.content) };
    localStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(store));
  } catch { /* 容量/隐私模式失败可忽略 */ }
};
const removeDraft = (editingId: string | null) => {
  try {
    const store = readDraftStore();
    delete store[draftKeyOf(editingId)];
    localStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(store));
  } catch { /* ignore */ }
};

/** 传图时先占的那一格 */
const withoutSlots = (text: string) => text.replace(/!\[图片正在上传 [a-z0-9]*\]\(\)\n?/g, '');
/** 收起以后，外面看得到的哪一篇变了：debut 头一回发表；gone 书里没有它（撤回成草稿，或只给拿到链接的人看） */
export interface Shown { id: string; debut?: boolean; gone?: boolean }
export interface WriterHandle {
  /** 新写一篇；上回没写完的会接着来 */
  fresh: (from?: { type?: string | null; series?: string | null }) => void;
  edit: (post: BlogPost) => void;
  /** 收起并落定，和点 ✕ 一样 */
  close: () => void;
}
interface WriterProps {
  isAdmin: boolean;
  /** 园丁看得到的全部文章，含草稿 */
  posts: BlogPost[];
  plantSeed: (input: SeedInput) => Planted;
  updateSeed: (id: string, input: SeedInput, opts?: { touch?: boolean; date?: number }) => Planted;
  uprootSeed: (id: string) => void;
  onDone?: (shown: Shown | null) => void;
  /** 摊开、收起 */
  onOpen?: (open: boolean) => void;
  /** 从星图带着题目过来的新稿，只有花园接 */
  orchard?: boolean;
  ref?: React.Ref<WriterHandle>;
}

export const Writer: React.FC<WriterProps> = ({ isAdmin, posts, plantSeed, updateSeed, uprootSeed, onDone, onOpen, orchard, ref }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [proof, setProof] = useState(false);
  useEffect(() => { onOpen?.(isEditing); }, [isEditing, onOpen]);
  const [showDrafts, setShowDrafts] = useState(false);
  // 联想用的标签、合集，都从文章里来
  const allTags = useMemo(() => Array.from(new Set(buildTagCanonicalMap(posts.flatMap(p => p.tags)).values())).sort((a, b) => a.localeCompare(b)), [posts]);
  const seriesInfo = useMemo(() => {
    const map: Record<string, BlogPost[]> = {};
    posts.forEach(p => { if (p.series) (map[p.series] ??= []).push(p); });
    return map;
  }, [posts]);
  const allSeries = useMemo(() => Object.keys(seriesInfo).sort(), [seriesInfo]);
  // ✍️ 编辑器三档视图：纯写 / 左写右读分屏 / 纯预览
  const [editorMode, setEditorMode] = useState<EditorMode>(loadEditorMode);
  const [splitRatio, setSplitRatio] = useState(loadSplitRatio);
  const [isZen, setIsZen] = useState(false);
  const isPreviewMode = editorMode === 'preview';
  useEffect(() => {
    try { localStorage.setItem(EDITOR_MODE_KEY, editorMode); } catch { /* private mode */ }
  }, [editorMode]);

  // 🎐 给 Miku 递个信号：编辑器/阅读舱开关时她换一套语气——只在状态真正翻转时发一次，
  // 不用 useIsPresent 那条退场兜底也会跟着触发（isEditing/activePost 本身就会被它置空）
  useEffect(() => { emitMikuSignal({ type: isEditing ? 'editor-open' : 'editor-close' }); }, [isEditing]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editTagList, setEditTagList] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [editContent, setEditContent] = useState('');
  // 🎐 写作字数递给 Miku（停笔 1.5s 后发一次，不随每次按键刷）：500/1000/2000 字时她点头、偶尔说一句
  useEffect(() => {
    if (!isEditing) return;
    const timer = window.setTimeout(() => emitMikuSignal({ type: 'editor-progress', words: countWords(editContent) }), 1500);
    return () => window.clearTimeout(timer);
  }, [editContent, isEditing]);
  const [editColor, setEditColor] = useState('#39C5BB');
  const [editType, setEditType] = useState<string>('thought');
  // 📚 合集：可空的连载归属；发布栏上方的元信息抽屉里填写
  const [editSeries, setEditSeries] = useState('');
  // 🌱🌿🌳 生长度（自述性质）+ 📝 可见性（draft/unlisted/published）：同样收在元信息抽屉里
  const [editGrowth, setEditGrowth] = useState<Growth>('seedling');
  const [editStatus, setEditStatus] = useState<PostStatus>('draft');
  // 🔗 slug 留空则发布时自动从标题生成；✂️ 摘要留空则自动截断正文，两者都只是手动覆盖
  const [editSlug, setEditSlug] = useState('');
  const [editExcerpt, setEditExcerpt] = useState('');
  const [showMetaPanel, setShowMetaPanel] = useState(false);

  // 🏷️ 分类系统：内置 + 自定义，与知识星图共用一份数据
  const { categories, metaOf, addCategory, removeCategory } = useCategories();
  const [showCatForm, setShowCatForm] = useState(false);
  const [catLabel, setCatLabel] = useState('');
  const [catZh, setCatZh] = useState('');
  const [catColor, setCatColor] = useState(AURA_COLORS[4]);
  const [catIcon, setCatIcon] = useState(ICON_NAMES[5]);

  const handleCreateCategory = () => {
    if (!catLabel.trim() && !catZh.trim()) return;
    const cat = addCategory(catLabel || catZh, catZh || catLabel, catColor, catIcon);
    setEditType(cat.id);
    setShowCatForm(false); setCatLabel(''); setCatZh('');
  };

  // 🎨 模板系统：默认骨架 + 可自定义覆盖，切换类型绝不吞掉已写内容
  const [customTemplates, setCustomTemplates] = useState<Record<string, string>>(loadCustomTemplates);
  const [templateMsg, setTemplateMsg] = useState('');
  const templateMsgTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const getTemplate = (t: string) => customTemplates[t] ?? DEFAULT_TEMPLATES[t] ?? '';
  const flashTemplateMsg = (msg: string) => {
    setTemplateMsg(msg);
    if (templateMsgTimer.current) clearTimeout(templateMsgTimer.current);
    templateMsgTimer.current = setTimeout(() => setTemplateMsg(''), 2400);
  };
  const persistTemplates = (next: Record<string, string>) => {
    setCustomTemplates(next);
    localStorage.setItem(TEMPLATE_STORE_KEY, JSON.stringify(next));
  };

  // 切换类型：仅当内容为空或仍是未动过的模板时才替换，已写内容原样保留
  const handleTypeSwitch = (t: string) => {
    const pristine = !editContent.trim() || categories.some(c => editContent === getTemplate(c.id) && getTemplate(c.id));
    setEditType(t);
    if (!editingId && pristine && editContent !== getTemplate(t)) setEditContent(getTemplate(t));
  };

  // ✍️ Markdown 格式工具栏：选中文字 → 包裹语法；无选区 → 插入占位并选中
  const editorRef = useRef<HTMLTextAreaElement>(null);
  // 最小侵入式改文本：优先走原生 insertText（走真实 input 事件，保留浏览器撤销栈、
  // 不触发 React 整串替换 value 导致的滚动位置重置）；不支持时退回受控 state 写入 + 手动恢复滚动。
  const editText = (ta: HTMLTextAreaElement, selStart: number, selEnd: number, text: string) => {
    ta.setSelectionRange(selStart, selEnd);
    const ok = typeof document.execCommand === 'function' && document.execCommand('insertText', false, text);
    if (!ok) {
      const scrollTop = ta.scrollTop;
      setEditContent(ta.value.slice(0, selStart) + text + ta.value.slice(selEnd));
      requestAnimationFrame(() => { ta.scrollTop = scrollTop; });
    }
  };
  const applyFormat = (before: string, after: string = before, placeholder = '') => {
    const ta = editorRef.current;
    if (!ta) return;
    const { selectionStart: s, selectionEnd: e } = ta;
    const sel = ta.value.slice(s, e) || placeholder;
    ta.focus();
    editText(ta, s, e, before + sel + after);
    requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(s + before.length, s + before.length + sel.length); });
  };
  const applyLinePrefix = (prefix: string) => {
    const ta = editorRef.current;
    if (!ta) return;
    const { selectionStart: s } = ta;
    const lineStart = ta.value.lastIndexOf('\n', s - 1) + 1;
    ta.focus();
    editText(ta, lineStart, lineStart, prefix);
    requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(s + prefix.length, s + prefix.length); });
  };

  // 工具栏只存数据，点击时再调 applyFormat / applyLinePrefix（它们读 editorRef，不能在渲染期备好闭包）
  const FORMAT_TOOLS: { label: string; title: string; wrap?: [string, string, string]; prefix?: string; pick?: boolean }[] = [
    { label: 'B', title: '粗体 **text**', wrap: ['**', '**', 'bold'] },
    { label: 'i', title: '斜体 *text*', wrap: ['*', '*', 'italic'] },
    { label: 'S̶', title: '删除线 ~~text~~', wrap: ['~~', '~~', 'strike'] },
    { label: 'H', title: '标题 ## ', prefix: '## ' },
    { label: '❝', title: '引用 > ', prefix: '> ' },
    { label: '•', title: '列表 - ', prefix: '- ' },
    { label: '☑', title: '任务 - [ ] ', prefix: '- [ ] ' },
    { label: '</>', title: '行内代码 `code`', wrap: ['`', '`', 'code'] },
    { label: '{ }', title: '代码块 ```', wrap: ['\n```\n', '\n```\n', 'code'] },
    { label: '🔗', title: '链接 [text](url)', wrap: ['[', '](https://)', 'text'] },
    { label: '🖼', title: '插一张图（截图直接粘贴、图片直接拖进来也行）', pick: true },
    { label: '—', title: '分割线', prefix: '\n---\n' },
  ];

  // ⌨️ 编辑器键盘增强：Cmd/Ctrl+B/I/K 格式化、Tab 缩进、回车自动接续列表
  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = editorRef.current;
    if (!ta) return;
    if ((e.metaKey || e.ctrlKey) && !e.altKey) {
      const key = e.key.toLowerCase();
      if (key === 'enter') { e.preventDefault(); handlePublish(); return; }
      if (key === 'b') { e.preventDefault(); applyFormat('**', '**', 'bold'); return; }
      if (key === 'i') { e.preventDefault(); applyFormat('*', '*', 'italic'); return; }
      if (key === 'k') { e.preventDefault(); applyFormat('[', '](https://)', 'text'); return; }
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const { selectionStart: s, selectionEnd: end } = ta;
      if (s === end) {
        editText(ta, s, s, '  ');
        requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(s + 2, s + 2); });
        return;
      }
      // 有选区（可能跨多行）：整体缩进/反缩进，而非用两个空格吞掉选中内容
      const lineStart = ta.value.lastIndexOf('\n', s - 1) + 1;
      const block = ta.value.slice(lineStart, end);
      const lines = block.split('\n');
      const next = e.shiftKey
        ? lines.map(l => l.replace(/^ {1,2}/, '')).join('\n')
        : lines.map(l => '  ' + l).join('\n');
      editText(ta, lineStart, end, next);
      requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(lineStart, lineStart + next.length); });
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      const { selectionStart: s } = ta;
      const lineStart = ta.value.lastIndexOf('\n', s - 1) + 1;
      const line = ta.value.slice(lineStart, s);
      const m = /^(\s*)(?:([-*])\s\[[ x]\]\s|([-*])\s|(\d+)\.\s)(.*)$/.exec(line);
      if (!m) return;
      e.preventDefault();
      const [, indent, task, bullet, num, rest] = m;
      // 空列表项再回车 → 结束列表（清掉本行前缀）
      if (!rest.trim()) {
        editText(ta, lineStart, s, '');
        requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(lineStart, lineStart); });
        return;
      }
      const prefix = task ? `${indent}${task} [ ] ` : bullet ? `${indent}${bullet} ` : `${indent}${Number(num) + 1}. `;
      const insert = '\n' + prefix;
      editText(ta, s, s, insert);
      requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(s + insert.length, s + insert.length); });
    }
  };

  // 🏷️ 标签 chip 输入：回车/逗号成签，退格删最后一枚，下拉复用已有标签。
  //   归一化去重（大小写/全半角/空白）：新标签若与已有写法只是变体，直接复用已有写法，
  //   从源头掐断同义标签越长越多，星图才不会再长出两团一样的星云。
  const commitTag = (raw: string) => {
    const t = raw.trim().replace(/,+$/, '');
    if (!t) { setTagInput(''); return; }
    const k = tagKey(t);
    if (editTagList.some(existing => tagKey(existing) === k)) { setTagInput(''); return; }
    const canonical = allTags.find(existing => tagKey(existing) === k) ?? t;
    setEditTagList([...editTagList, canonical]);
    setTagInput('');
  };
  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && !e.nativeEvent.isComposing) { e.preventDefault(); commitTag(tagInput); }
    else if (e.key === 'Backspace' && !tagInput && editTagList.length) setEditTagList(editTagList.slice(0, -1));
  };

  // 💾 草稿自动保存：编辑中 800ms 防抖落盘；发布 / 主动丢弃时清除
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  const [draftMsg, setDraftMsg] = useState('');

  // 🍂 关闭编辑器（✕ / Esc / 切走视图）的落定通知：8 秒内可反悔。
  //   'update' 撤销 = 把关闭前的原文整篇回写；'new-draft' 撤销 = 把刚落定的草稿拔掉。
  const [undoNotice, setUndoNotice] = useState<
    | { kind: 'update'; postId: string; title: string; snapshot: BlogPost }
    | { kind: 'new-draft'; postId: string; title: string }
    | null
  >(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (undoTimerRef.current) clearTimeout(undoTimerRef.current); }, []);
  useEffect(() => {
    if (!isEditing) return;
    const timer = setTimeout(() => {
      if (!editContent.trim() && !editTitle.trim()) return;
      const draft: EditorDraft = { editingId, title: editTitle, tags: editTagList, content: editContent, color: editColor, type: editType, series: editSeries, growth: editGrowth, status: editStatus, slug: editSlug, excerpt: editExcerpt, savedAt: Date.now() };
      writeDraft(draft); setDraftSavedAt(draft.savedAt);
    }, 800);
    return () => clearTimeout(timer);
  }, [isEditing, editingId, editTitle, editTagList, editContent, editColor, editType, editSeries, editGrowth, editStatus, editSlug, editExcerpt]);
  const clearDraft = () => { removeDraft(editingId); setDraftSavedAt(null); setDraftMsg(''); };

  // 关页面、刷新的那一下，防抖还没到点的几个字也存上
  useEffect(() => {
    if (!isEditing) return;
    const f = () => { if (editContent.trim() || editTitle.trim()) writeDraft({ editingId, title: editTitle, tags: editTagList, content: withoutSlots(editContent), color: editColor, type: editType, series: editSeries, growth: editGrowth, status: editStatus, slug: editSlug, excerpt: editExcerpt, savedAt: Date.now() }); };
    window.addEventListener('pagehide', f);
    return () => window.removeEventListener('pagehide', f);
  }, [isEditing, editingId, editTitle, editTagList, editContent, editColor, editType, editSeries, editGrowth, editStatus, editSlug, editExcerpt]);

  // 🖼️ 粘贴 / 拖入 / 选文件：先在落笔处占一格，传好了换成真地址。没传上去就把那一格收走，图还留着，可以再试
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  // 图还在传就要收起：记着，等传完再收（next 是要换过去的那篇）；有一张没传上就停住，让人挑
  const [leaving, setLeaving] = useState<{ next?: BlogPost } | null>(null);
  const [imageFail, setImageFail] = useState<{ files: File[]; why: string } | null>(null);
  const [dropping, setDropping] = useState(false);
  const addImages = (files: File[]) => {
    const images = files.filter(isImage);
    const ta = editorRef.current;
    if (!images.length || !ta) return;
    setImageFail(null);
    images.forEach((file) => {
      const slot = `![图片正在上传 ${Math.random().toString(36).slice(2, 7)}]()`;
      const { selectionStart: s, selectionEnd: e, value } = ta;
      const lead = s > 0 && value[s - 1] !== '\n' ? '\n\n' : '';
      ta.focus(); editText(ta, s, e, `${lead}${slot}\n`);
      setUploading(n => n + 1);
      const at = ticket.current;
      // 传的时候可能已经收起、换了一篇：那就不往别的文章里塞
      const fill = (text: string) => { if (ticket.current === at) setEditContent(prev => prev.replace(slot, text)); };
      uploadImage(file).then(
        url => fill(`![](${url})`),
        (err: unknown) => { fill(''); if (ticket.current === at) setImageFail(prev => ({ files: [...(prev?.files ?? []), file], why: err instanceof Error ? err.message : '没传上去' })); },
      ).finally(() => {
        if (ticket.current !== at) return;
        setUploading(n => n - 1);
        setImageFail(f => (f && !f.files.length ? null : f)); // 「图还在传」说过了，传完就不留着
      });
    });
  };

  // 📑 写作大纲：从正文实时提取 h2/h3，点击滚动到对应位置（按字符占比近似定位）
  const editorToc = useMemo(() => extractToc(editContent), [editContent]);
  const jumpToHeading = (text: string) => {
    const ta = editorRef.current;
    if (!ta) return;
    const idx = editContent.search(new RegExp(`^#{2,3}\\s+.*${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'm'));
    if (idx < 0) return;
    ta.focus();
    ta.setSelectionRange(idx, idx);
    ta.scrollTop = Math.max(0, (idx / Math.max(1, editContent.length)) * ta.scrollHeight - 80);
  };

  // 🖼️ 预览渲染用延迟值：长文时不阻塞每次敲字的输入手感
  const previewContent = useDeferredValue(editContent);
  // 🔄 Split 模式：源码逻辑行 ↔ 预览块的双向锚定。代码块、图片和表格即使在两侧
  // 高度悬殊，也只会在相邻锚点之间局部插值，不再把误差一路累积到文末。
  const previewRef = useRef<HTMLDivElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const splitRef = useRef<HTMLDivElement>(null);
  const lineTopsRef = useRef<number[]>([0]);
  const scrollDriverRef = useRef<'src' | 'pv' | null>(null);
  const driverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cursorLineRef = useRef(1);
  const pendingCursorLineRef = useRef<number | null>(null);

  const claimScrollDriver = (driver: 'src' | 'pv') => {
    scrollDriverRef.current = driver;
    if (driverTimerRef.current) clearTimeout(driverTimerRef.current);
    driverTimerRef.current = setTimeout(() => { scrollDriverRef.current = null; }, 160);
  };
  useEffect(() => () => {
    if (driverTimerRef.current) clearTimeout(driverTimerRef.current);
  }, []);

  const positionBetween = (points: { line: number; y: number }[], line: number) => {
    if (points.length === 0) return 0;
    if (line <= points[0].line) return points[0].y;
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i], b = points[i + 1];
      if (line <= b.line) {
        const span = Math.max(1, b.line - a.line);
        return a.y + ((line - a.line) / span) * (b.y - a.y);
      }
    }
    return points[points.length - 1].y;
  };
  const lineBetween = (points: { line: number; y: number }[], y: number) => {
    if (points.length === 0) return 1;
    if (y <= points[0].y) return points[0].line;
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i], b = points[i + 1];
      if (y <= b.y) {
        const span = Math.max(1, b.y - a.y);
        return a.line + ((y - a.y) / span) * (b.line - a.line);
      }
    }
    return points[points.length - 1].line;
  };
  const sourcePoints = () => {
    const mirror = mirrorRef.current;
    const tops = lineTopsRef.current;
    const endLine = Math.max(2, editContent.split('\n').length + 1);
    return [
      ...tops.map((y, index) => ({ line: index + 1, y })),
      { line: endLine, y: mirror?.scrollHeight ?? editorRef.current?.scrollHeight ?? tops[tops.length - 1] ?? 0 },
    ];
  };
  const previewPoints = () => {
    const preview = previewRef.current;
    if (!preview) return [] as { line: number; y: number }[];
    const rect = preview.getBoundingClientRect();
    const points = Array.from(preview.querySelectorAll<HTMLElement>('[data-src-line]'))
      .map((node) => ({
        line: Number(node.dataset.srcLine),
        y: node.getBoundingClientRect().top - rect.top + preview.scrollTop,
      }))
      .filter((point) => Number.isFinite(point.line))
      .sort((a, b) => a.line - b.line);
    const endLine = Math.max(2, editContent.split('\n').length + 1);
    if (points.length === 0 || points[0].line > 1) points.unshift({ line: 1, y: 0 });
    points.push({ line: endLine, y: preview.scrollHeight });
    return points;
  };
  const syncFromSource = () => {
    const source = editorRef.current, preview = previewRef.current;
    if (!source || !preview) return;
    const line = lineBetween(sourcePoints(), source.scrollTop);
    preview.scrollTop = positionBetween(previewPoints(), line);
  };
  const syncFromPreview = () => {
    const source = editorRef.current, preview = previewRef.current;
    if (!source || !preview) return;
    const line = lineBetween(previewPoints(), preview.scrollTop);
    source.scrollTop = positionBetween(sourcePoints(), line);
  };
  const handleSourceScroll = () => {
    if (scrollDriverRef.current === 'pv') return;
    claimScrollDriver('src');
    syncFromSource();
  };
  const handlePreviewScroll = () => {
    if (scrollDriverRef.current === 'src') return;
    claimScrollDriver('pv');
    syncFromPreview();
  };

  // textarea 没有“第 N 行像素坐标”API：用同字体、同宽度的隐藏镜像逐行测量。
  // 内容变更防抖，尺寸变更则由 ResizeObserver 立即重测。
  useEffect(() => {
    if (editorMode !== 'split') return;
    const rebuild = () => {
      const mirror = mirrorRef.current;
      if (!mirror) return;
      lineTopsRef.current = Array.from(mirror.children).map((node) => (node as HTMLElement).offsetTop);
    };
    const normalizeRatio = () => {
      const width = splitRef.current?.clientWidth ?? 0;
      if (width <= 0) return;
      const minPane = Math.min(440, Math.max(0, (width - 30) / 2));
      const minRatio = (minPane + 15) / width;
      setSplitRatio((ratio) => {
        const next = Math.min(1 - minRatio, Math.max(minRatio, ratio));
        return Math.abs(next - ratio) > 0.001 ? next : ratio;
      });
    };
    const resize = () => { rebuild(); normalizeRatio(); };
    const timer = setTimeout(resize, 120);
    const observer = new ResizeObserver(resize);
    if (mirrorRef.current) observer.observe(mirrorRef.current);
    if (editorRef.current) observer.observe(editorRef.current);
    if (splitRef.current) observer.observe(splitRef.current);
    return () => { clearTimeout(timer); observer.disconnect(); };
  }, [editContent, editorMode]);

  const followCursorLine = () => {
    const source = editorRef.current;
    if (!source) return;
    const line = source.value.slice(0, source.selectionStart).split('\n').length;
    if (line === cursorLineRef.current) return;
    cursorLineRef.current = line;
    pendingCursorLineRef.current = line;
    requestAnimationFrame(() => {
      if (editorMode !== 'split' || scrollDriverRef.current === 'pv' || !previewRef.current) return;
      const pending = pendingCursorLineRef.current;
      if (pending == null) return;
      claimScrollDriver('src');
      previewRef.current.scrollTop = Math.max(0, positionBetween(previewPoints(), pending) - 24);
      pendingCursorLineRef.current = null;
    });
  };
  useEffect(() => {
    if (editorMode !== 'split' || pendingCursorLineRef.current == null || !previewRef.current) return;
    previewRef.current.scrollTop = Math.max(0, positionBetween(previewPoints(), pendingCursorLineRef.current) - 24);
    pendingCursorLineRef.current = null;
  // previewPoints 只读取本次渲染的 DOM/ref；加入函数依赖会令本 effect 每次渲染都重跑。
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewContent, editorMode]);

  const beginSplitResize = (event: React.PointerEvent<HTMLButtonElement>) => {
    const host = splitRef.current;
    if (!host) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const move = (moveEvent: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      const minPane = Math.min(440, Math.max(0, (rect.width - 30) / 2));
      const minRatio = (minPane + 15) / Math.max(1, rect.width);
      const ratio = Math.min(1 - minRatio, Math.max(minRatio, (moveEvent.clientX - rect.left) / rect.width));
      setSplitRatio(ratio);
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      setSplitRatio((ratio) => {
        try { localStorage.setItem(SPLIT_RATIO_KEY, String(ratio)); } catch { /* private mode */ }
        return ratio;
      });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop, { once: true });
    window.addEventListener('pointercancel', stop, { once: true });
  };
  const insertTemplate = () => {
    const tpl = getTemplate(editType);
    if (!tpl) return;
    setEditContent(prev => prev.trim() ? `${prev.replace(/\s+$/, '')}\n\n${tpl}` : tpl);
  };

  const saveAsTemplate = () => {
    if (!editContent.trim()) return;
    persistTemplates({ ...customTemplates, [editType]: editContent });
    flashTemplateMsg(`已存为「${metaOf(editType).zh}」模板 ✓`);
  };

  const resetTemplate = () => {
    const next = { ...customTemplates };
    delete next[editType];
    persistTemplates(next);
    flashTemplateMsg('已还原默认模板');
  };

  /** 换一篇就换一张票：上一篇没传完的图不会落进这一篇 */
  const ticket = useRef(0);
  const begin = () => { ticket.current += 1; setUploading(0); setLeaving(null); setProof(false); setImageFail(null); setShowDrafts(false); };

  // 恢复草稿到编辑器各字段
  const restoreDraft = (d: EditorDraft) => {
    setEditingId(d.editingId); setEditTitle(d.title); setEditTagList(d.tags ?? []);
    setEditContent(d.content); setEditColor(d.color); setEditType(d.type); setEditSeries(d.series ?? '');
    setEditGrowth(d.growth ?? 'seedling'); setEditStatus(d.status ?? 'draft');
    setEditSlug(d.slug ?? ''); setEditExcerpt(d.excerpt ?? '');
    setDraftSavedAt(d.savedAt); setDraftMsg('已恢复上次未发布的草稿');
  };

  const startEditingPost = (post: BlogPost) => {
    begin();
    const draft = readDraft(post.id);
    if (draft && draft.content !== post.content) {
      restoreDraft(draft);
    } else {
      setEditingId(post.id); setEditTitle(post.title); setEditTagList(post.tags); setEditColor(post.color); setEditContent(post.content); setEditType(post.type); setEditSeries(post.series ?? '');
      setEditGrowth(post.growth); setEditStatus(post.status);
      // ✂️ 只有手动写过的摘要才回填；等于自动截断结果时留空，让它继续跟随正文自动更新
      setEditSlug(post.slug ?? ''); setEditExcerpt(post.excerpt && post.excerpt !== makeExcerpt(post.content) ? post.excerpt : '');
      setDraftMsg('');
    }
    setTagInput(''); setIsZen(false); setShowMetaPanel(false); setIsEditing(true);
  };

  const startNewPost = (from: { type?: string | null; series?: string | null } = {}) => {
    begin();
    const draft = readDraft(null);
    if (draft && draft.content.trim() && !categories.some(c => draft.content === getTemplate(c.id))) {
      restoreDraft(draft);
    } else {
      const initialType = from.type ?? 'thought';
      setEditingId(null); setEditTitle(''); setEditTagList([]); setEditContent(getTemplate(initialType)); setEditColor('#39C5BB'); setEditType(initialType); setEditSeries(from.series ?? '');
      setEditGrowth('seedling'); setEditStatus('draft');
      setEditSlug(''); setEditExcerpt('');
      setDraftMsg('');
    }
    setTagInput(''); setIsZen(false); setShowMetaPanel(false); setIsEditing(true);
  };

  // 🔭 从星图的虚线星位进入时，直接展开一张预填标题的新稿。
  // 这是一次性 handoff：消费后删除，刷新页面不会反复打开编辑器。
  useEffect(() => {
    if (!isAdmin || !orchard) return;
    let title = '';
    try {
      title = sessionStorage.getItem('oasis_orchard_seed_title') ?? '';
      if (title) sessionStorage.removeItem('oasis_orchard_seed_title');
    } catch { /* private mode */ }
    if (!title) return;
    // 延后一帧，让懒加载的 Garden 先完成挂载，再展开 portal 写作器。
    const timer = window.setTimeout(() => {
      begin();
      setEditingId(null); setEditTitle(title); setEditTagList([]); setTagInput('');
      setEditContent(getTemplate('thought')); setEditColor('#39C5BB'); setEditType('thought'); setEditSeries('');
      setEditGrowth('seedling'); setEditStatus('draft'); setEditSlug(''); setEditExcerpt('');
      setDraftMsg('从星图的未种星位启程'); setIsZen(false); setShowMetaPanel(false); setIsEditing(true);
    }, 0);
    return () => window.clearTimeout(timer);
  // 只消费组件挂载时的一次性 handoff；getTemplate 的分类变化不应重复打开写作器。
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  /** 存住了才清掉写作页自己的那份；本机也存不下时留着它，多一份底 */
  const settle = (planted: Planted) => {
    if (planted.kept) clearDraft();
    return planted;
  };

  // 丢弃当前草稿，回到空白新篇
  const discardDraft = () => {
    clearDraft();
    setEditingId(null); setEditTitle(''); setEditTagList([]); setTagInput(''); setEditSeries('');
    setEditGrowth('seedling'); setEditStatus('draft');
    setEditSlug(''); setEditExcerpt('');
    setEditContent(getTemplate(editType)); setEditColor('#39C5BB');
  };

  // 🚪 关闭编辑器（✕ / Esc / 切走视图）：过去只是 setIsEditing(false)——草稿只落 localStorage，
  //   本体和云端毫无变化，"Update" 才会真的保存，点 ✕ 等于悄悄丢弃这次修改。现在按上下文自动落定：
  //   · 改既有文章、且相对原文有实质变化 → 直接保存（updateSeed），8 秒内可撤销（原文整篇回写）。
  //   · 新篇写了实质内容（超出空白模板）→ 落定成一枚 🌰 draft，进列表可见，
  //     不再是要点开同一入口才会从 localStorage 里悄悄冒出来的幽灵草稿。
  //   · 草稿永远还是草稿：抽屉里选了「公开」再关掉，也不算发表。发表只有一条路，看过校样再点「发表」。
  //   · 没动过 / 清空了 → 静默关闭，不留痕迹。
  //   「照料」判定单独算一次 diff 阈值（见 useGarden.updateSeed 的 touch 参数）：只有标题/类型/
  //   合集/标签变化，或正文变化超过 30 字符，才刷新 updatedAt——顺手改错别字不该让文章显得
  //   「刚被认真修订过」，冒出到侧栏「最近照料」里。
  const closeEditor = () => {
    if (!isEditing) return;
    setProof(false); setLeaving(null);
    const kept = withoutSlots(editContent); // 图没传完就收起：别把占位存进文章
    const tagArray = [...editTagList, ...(tagInput.trim() ? [tagInput.trim()] : [])];
    let shown: Shown | null = null;
    const trimmedTitle = editTitle.trim();
    const trimmedContent = kept.trim();

    if (editingId) {
      const original = posts.find(p => p.id === editingId);
      if (!trimmedContent) {
        // 清空了正文再关闭：不当成一次有效编辑，顺手清掉可能残留的旧草稿——
        // 否则下次打开这篇文章会被一份空草稿悄悄顶替（旧的已知坑）。
        clearDraft();
      } else if (original) {
        const titleChanged = trimmedTitle !== original.title.trim();
        const typeChanged = editType !== original.type;
        const seriesChanged = (editSeries.trim() || undefined) !== (original.series ?? undefined);
        const status: PostStatus = original.status === 'draft' ? 'draft' : editStatus;
        const statusChanged = status !== original.status;
        const growthChanged = editGrowth !== original.growth;
        const tagsChanged = tagArray.length !== original.tags.length || tagArray.some((t, i) => t !== original.tags[i]);
        const contentChanged = kept !== original.content;

        if (contentChanged || titleChanged || typeChanged || seriesChanged || statusChanged || growthChanged || tagsChanged) {
          const touch = titleChanged || typeChanged || seriesChanged || tagsChanged || Math.abs(kept.length - original.content.length) > 30;
          const input = { title: editTitle, tags: tagArray, color: editColor, content: kept, type: editType, series: editSeries, growth: editGrowth, status, slug: editSlug, excerpt: editExcerpt };
          settle(updateSeed(editingId, input, { touch }));
          shown = original.status !== 'draft' || status !== 'draft' ? { id: editingId, gone: status !== 'published' } : null;
          if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
          setUndoNotice({ kind: 'update', postId: editingId, title: original.title, snapshot: original });
          undoTimerRef.current = setTimeout(() => setUndoNotice(null), 8000);
        } else {
          clearDraft(); // 没有实质变化，顺手清掉可能残留的旧草稿副本
        }
      }
    } else {
      // 新篇：内容偏离全部分类的空白模板才算「写了东西」，与「重新打开时是否恢复草稿」的判定口径一致
      const isBlank = !trimmedContent || categories.some(c => kept === getTemplate(c.id));
      if (!isBlank) {
        const input = { title: editTitle, tags: tagArray, color: editColor, content: kept, type: editType, series: editSeries, growth: editGrowth, status: 'draft' as PostStatus, slug: editSlug, excerpt: editExcerpt };
        const { post: planted } = settle(plantSeed(input));
        if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
        setUndoNotice({ kind: 'new-draft', postId: planted.id, title: planted.title });
        undoTimerRef.current = setTimeout(() => setUndoNotice(null), 8000);
      }
    }
    setIsEditing(false);
    onDone?.(shown);
  };

  // ↺ 撤销：'update' 把关闭前的原文整篇回写（不再算一次照料）；'new-draft' 把刚落定的草稿拔掉
  const handleUndo = () => {
    if (!undoNotice) return;
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    if (undoNotice.kind === 'update') {
      const s = undoNotice.snapshot;
      updateSeed(s.id, { title: s.title, tags: s.tags, color: s.color, content: s.content, type: s.type, series: s.series, growth: s.growth, status: s.status, slug: s.slug, excerpt: s.excerpt }, { touch: false, date: s.createdAt });
      onDone?.(s.status === 'draft' ? null : { id: s.id, gone: s.status !== 'published' });
    } else {
      uprootSeed(undoNotice.postId);
    }
    setUndoNotice(null);
  };

  const original = editingId ? posts.find(p => p.id === editingId) : undefined;
  const live = !!original && original.status !== 'draft';

  // 右下角那个钮、⌘⏎：还没发表过的，先去看校样；已经发表的，直接存。
  const handlePublish = () => {
    if (!editContent.trim()) return;
    if (uploading) { setImageFail({ files: [], why: '图还在传，传好再发' }); return; }
    if (!live) { setShowMetaPanel(false); setProof(true); return; }
    commitPost(editStatus);
  };
  // origin 留空时，涟漪就近落在按钮惯常所在的右下角
  const commitPost = (status: PostStatus, origin?: { x: number; y: number }, date?: number) => {
    const tagArray = [...editTagList, ...(tagInput.trim() ? [tagInput.trim()] : [])];
    const input = { title: editTitle, tags: tagArray, color: editColor, content: editContent, type: editType, series: editSeries, growth: editGrowth, status, slug: editSlug, excerpt: editExcerpt };
    const { post } = settle(editingId ? updateSeed(editingId, input, { date }) : plantSeed(input));
    setProof(false); setIsEditing(false);
    onDone?.(status === 'draft' ? (live ? { id: post.id, gone: true } : null) : { id: post.id, debut: !live, gone: status !== 'published' });
    // 存草稿不值得庆祝，只有真正公开出去的才道贺
    if (status !== 'draft') {
      emitMikuSignal({ type: 'published', id: post.id, title: editTitle.trim() || undefined });
      emitRipple(origin ?? { x: window.innerWidth - 96, y: window.innerHeight - 64 });
    }
  };

  // 🌰 别的草稿：手上这篇先照关闭时那样存好，再换过去
  const drafts = useMemo(() => posts.filter(p => p.status === 'draft' && p.id !== editingId).sort((a, b) => b.updatedAt - a.updatedAt), [posts, editingId]);
  const go = (next?: BlogPost) => { closeEditor(); if (next) startEditingPost(next); };
  /** 人点的收起、存草稿、换一篇都走这里：图还在传就等它传完，不悄悄丢下 */
  const leave = (next?: BlogPost) => {
    if (!uploading) { go(next); return; }
    setShowDrafts(false); setShowMetaPanel(false); setLeaving({ next });
    if (editorMode === 'preview') setEditorMode('write'); // 没传上要再传时，得有落笔的地方
  };
  const goRef = useRef(go);
  useLayoutEffect(() => { goRef.current = go; });
  const stuck = !!imageFail?.files.length;
  useEffect(() => {
    if (!leaving || uploading || stuck) return;
    const t = setTimeout(() => goRef.current(leaving.next), 0); // 等真地址先写进正文
    return () => clearTimeout(t);
  }, [leaving, uploading, stuck]);
  // 这时要关掉整个网页，浏览器先问一句
  useEffect(() => {
    if (!isEditing || !uploading) return;
    const f = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, [isEditing, uploading]);

  // Esc 等同点 ✕（落定保存）；正看着校样就只收校样；输入法选字时的 Esc 不算
  const closeRef = useRef(() => {});
  useLayoutEffect(() => { closeRef.current = () => { if (proof) setProof(false); else leave(); }; });
  useEffect(() => {
    if (!isEditing) return;
    const f = (e: KeyboardEvent) => { if (e.key !== 'Escape' || e.isComposing || document.querySelector('[data-signin]')) return; e.stopPropagation(); closeRef.current(); };
    window.addEventListener('keydown', f, true);
    return () => window.removeEventListener('keydown', f, true);
  }, [isEditing]);
  useEffect(() => {
    if (!isEditing) return;
    const handleEditorViewKeys = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      if (e.key === '\\') {
        e.preventDefault();
        setIsZen(false);
        setEditorMode((mode) => mode === 'split' ? 'write' : 'split');
      } else if (e.key === '.') {
        e.preventDefault();
        if (!window.matchMedia('(min-width: 1024px)').matches) return;
        setIsZen((zen) => {
          if (!zen) setEditorMode('split');
          return !zen;
        });
      }
    };
    window.addEventListener('keydown', handleEditorViewKeys);
    return () => window.removeEventListener('keydown', handleEditorViewKeys);
  }, [isEditing]);

  useImperativeHandle(ref, () => ({ fresh: startNewPost, edit: startEditingPost, close: closeEditor }));

  return (
    <>
      {/* ✍️ 沉浸式全屏书房：portal 到 body 跳出视图层的 stacking context，写作接管整个视口 */}
      {createPortal(<AnimatePresence>
        {isEditing && (
          <motion.div key="editor-overlay" data-writer role="dialog" aria-modal="true" aria-label="写作" className="fixed inset-0 z-[210] flex flex-col bg-[#FAF8F3] dark:bg-[#0A0F1D] transition-colors duration-[1500ms] ease-in-out"
            initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30, filter: 'blur(8px)' }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
               {!isZen && <div className="shrink-0 w-full max-w-[1720px] mx-auto px-6 md:px-8 pt-4 flex items-center justify-between">
                 <div className="flex bg-slate-200/50 dark:bg-slate-800/50 rounded-lg p-1 backdrop-blur-sm shadow-inner transition-colors duration-[1500ms] ease-in-out">
                   {([['write', 'Write'], ['split', 'Split'], ['preview', 'Preview']] as const).map(([mode, label]) => (
                     <button key={mode} onClick={() => setEditorMode(mode)}
                       className={`px-5 py-1.5 text-[10px] tracking-[0.2em] uppercase font-mono rounded-md transition-all duration-300 ${mode === 'split' ? 'hidden lg:block' : ''} ${editorMode === mode ? 'bg-white dark:bg-slate-700 text-[#39C5BB] shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'}`}>{label}</button>
                   ))}
                 </div>
                 <div className="flex items-center gap-4">
                   {/* 💾 草稿提示：恢复通知 + 丢弃入口 */}
                   <AnimatePresence>
                     {draftMsg && (
                       <motion.span initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="font-mono text-[9px] tracking-wider text-[#39C5BB]">
                         {draftMsg} · <button onClick={discardDraft} className="underline decoration-dotted hover:text-[#FFB7C5] transition-colors">丢弃</button>
                       </motion.span>
                     )}
                   </AnimatePresence>
                   {/* 🌰 没写完的几篇：点一下接着写 */}
                   {drafts.length > 0 && <div className="relative">
                     <button onClick={() => setShowDrafts(v => !v)} aria-expanded={showDrafts} className={`font-serif text-sm transition-colors ${showDrafts ? 'text-[#39C5BB]' : 'text-slate-500 dark:text-slate-400 hover:text-[#39C5BB]'}`}>草稿 {drafts.length}</button>
                     {showDrafts && <ul className="absolute right-0 top-8 z-30 w-72 max-h-[50vh] overflow-y-auto no-scrollbar py-2 rounded-xl border border-slate-200/70 dark:border-white/10 bg-white/95 dark:bg-[#111827]/95 shadow-xl backdrop-blur-md">
                       {drafts.map(d => <li key={d.id}><button onClick={() => leave(d)} className="w-full px-4 py-2 flex items-baseline justify-between gap-3 text-left font-serif text-sm text-slate-600 dark:text-slate-300 hover:bg-[#39C5BB]/10"><span className="truncate">{d.title || '还没有题目'}</span><span className="shrink-0 text-xs text-slate-400">{new Date(d.updatedAt).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })}</span></button></li>)}
                     </ul>}
                   </div>}
                   <button onClick={() => { setEditorMode('split'); setIsZen(true); }} title="Zen · ⌘." className="hidden lg:block font-mono text-[9px] tracking-widest uppercase text-slate-400 hover:text-[#39C5BB] transition-colors">Zen</button>
                   <button onClick={() => leave()} aria-label="收起" title="收起（新写的存成草稿，改过的直接存好，8 秒内可撤销）" className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-5 h-5"><path d="M18 6L6 18M6 6l12 12"/></svg></button>
                 </div>
               </div>}
               
               {/* 写作主区：分屏放宽到 1720px，单栏仍保持舒适行长。 */}
               <div className={`flex-1 min-h-0 w-full mx-auto flex flex-col ${editorMode === 'split' ? 'max-w-[1720px] px-4 md:px-8' : 'max-w-6xl px-6 md:px-10'}`}>
               {!isZen && <input type="text" placeholder="Title..." value={editTitle} onChange={e => setEditTitle(e.target.value)}
                 onKeyDown={e => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); handlePublish(); } }}
                 className={`w-full shrink-0 bg-transparent font-serif text-slate-700 dark:text-slate-200 outline-none placeholder:text-slate-300 dark:placeholder:text-slate-700 transition-colors duration-[1500ms] ease-in-out ${editorMode === 'split' ? 'text-2xl pt-3 mb-3' : 'text-3xl md:text-5xl pt-6 md:pt-8 mb-6'}`} disabled={isPreviewMode} />}

               {isPreviewMode ? (
                 <div className="flex-1 w-full overflow-y-auto no-scrollbar mb-8 notranslate" translate="no">
                   {previewContent.trim() ? <Markdown>{previewContent}</Markdown> : <div className="text-slate-300 dark:text-slate-600 italic text-center mt-20">No content to preview...</div>}
                 </div>
               ) : (
                 <>
                   {/* 🎨 模板工具条：插入 / 存为自定义 / 还原默认，互不破坏已写内容 */}
                   {!isZen && <div className="relative flex items-center mb-2 min-h-6 font-mono text-[9px] tracking-[0.18em] uppercase">
                     <details className="group/template relative">
                       <summary className="list-none cursor-pointer text-slate-400 dark:text-slate-500 hover:text-[#39C5BB] transition-colors" title="模板操作">Template · · ·</summary>
                       <div className="absolute top-6 left-0 z-20 w-52 flex flex-col items-start gap-3 p-4 rounded-xl border border-slate-200/70 dark:border-white/10 bg-white/95 dark:bg-[#111827]/95 shadow-xl backdrop-blur-md">
                         {getTemplate(editType) && <button onClick={insertTemplate} className="hover:text-[#39C5BB] transition-colors">插入写作骨架</button>}
                         <button onClick={saveAsTemplate} disabled={!editContent.trim()} className="hover:text-[#39C5BB] transition-colors disabled:opacity-30">存为当前分类模板</button>
                         {customTemplates[editType] != null && <button onClick={resetTemplate} className="hover:text-[#FFB7C5] transition-colors">还原默认模板</button>}
                       </div>
                     </details>
                     <AnimatePresence>{templateMsg && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="ml-4 text-[#39C5BB] normal-case tracking-normal">{templateMsg}</motion.span>}</AnimatePresence>
                   </div>}
                   {/* ✍️ Markdown 格式工具栏：选中文字点按钮即插入对应语法 */}
                   {!isZen && <div className="flex flex-wrap items-center gap-1 mb-2 pb-2 border-b border-slate-200/60 dark:border-white/5">
                     {FORMAT_TOOLS.map(t => (
                       <button key={t.label} type="button" onMouseDown={e => e.preventDefault()} onClick={() => (t.pick ? fileRef.current?.click() : t.wrap ? applyFormat(...t.wrap) : applyLinePrefix(t.prefix ?? ''))} title={t.title}
                         className="min-w-[28px] h-6 px-2 flex items-center justify-center font-mono text-[11px] rounded-md text-slate-500 dark:text-slate-400 hover:bg-[#39C5BB]/10 hover:text-[#39C5BB] transition-colors">
                         {t.label}
                       </button>
                     ))}
                     <input ref={fileRef} type="file" accept={IMAGE_ACCEPT} multiple hidden onChange={e => { addImages([...(e.target.files ?? [])]); e.target.value = ''; }} />
                     <span role="status" className="ml-2 font-serif text-xs text-slate-500 dark:text-slate-400">
                       {imageFail ? <span className="text-[#c2506b]">{imageFail.why}{imageFail.files.length > 0 && <button type="button" onClick={() => addImages(imageFail.files)} className="ml-2 underline underline-offset-4">再传一次</button>}</span> : uploading ? `${uploading} 张图正在传` : ''}
                     </span>
                     <span className="ml-auto font-mono text-[9px] tracking-widest text-slate-300 dark:text-slate-600 uppercase">Markdown · GFM · 表格/代码/任务</span>
                   </div>}
                   {/* ✍️ 写作区：write 单栏（宽屏侧挂大纲）/ split 左写右读 */}
                   <div ref={splitRef} className="flex-1 flex min-h-0 mb-3">
                     <div className={`relative min-w-0 ${editorMode === 'split' ? 'oasis-split-source' : 'flex-1'}`} style={editorMode === 'split' ? { '--split-width': `${splitRatio * 100}%` } as React.CSSProperties : undefined}>
                       <div ref={mirrorRef} aria-hidden className="absolute inset-0 invisible pointer-events-none overflow-hidden whitespace-pre-wrap break-words font-serif text-lg leading-loose" style={{ tabSize: 8 }}>
                         {editContent.split('\n').map((line, index) => <div key={index} style={{ minHeight: '2em' }}>{line || '\u200b'}</div>)}
                       </div>
                       <textarea ref={editorRef} value={editContent}
                         onChange={e => { setEditContent(e.target.value); followCursorLine(); }}
                         onSelect={followCursorLine} onKeyUp={followCursorLine} onKeyDown={handleEditorKeyDown}
                         onPointerEnter={() => claimScrollDriver('src')} onScroll={editorMode === 'split' ? handleSourceScroll : undefined}
                         onPaste={e => { const files = [...e.clipboardData.files].filter(isImage); if (files.length && !e.clipboardData.getData('text/plain')) { e.preventDefault(); addImages(files); } }}
                         onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDropping(true); } }} onDragLeave={() => setDropping(false)}
                         onDrop={e => { setDropping(false); const files = [...e.dataTransfer.files]; if (files.length) { e.preventDefault(); addImages(files); } }}
                         placeholder="Let your thoughts flow..." style={{ tabSize: 8 }}
                         className={`w-full h-full min-w-0 bg-transparent font-serif text-lg leading-loose text-slate-600 dark:text-slate-300 outline-none resize-none placeholder:text-slate-300/50 dark:placeholder:text-slate-700 no-scrollbar transition-colors duration-[1500ms] ease-in-out ${dropping ? 'bg-[#39C5BB]/[0.07] rounded-xl' : ''}`} />
                     </div>
                     {editorMode === 'split' && (
                       <>
                         <button type="button" onPointerDown={beginSplitResize} className="hidden lg:block w-1.5 mx-3 shrink-0 cursor-col-resize rounded-full bg-slate-200/60 dark:bg-white/[0.06] hover:bg-[#39C5BB]/50 active:bg-[#39C5BB] transition-colors" aria-label="拖拽调整写作与预览宽度" />
                         <div ref={previewRef} onPointerEnter={() => claimScrollDriver('pv')} onScroll={handlePreviewScroll}
                           className="oasis-split-preview hidden lg:block min-w-0 overflow-y-auto no-scrollbar notranslate" style={{ '--split-width': `${(1 - splitRatio) * 100}%` } as React.CSSProperties} translate="no">
                           {previewContent.trim() ? <Markdown sourceLine className={`${PROSE_CLASS} prose-base !leading-[1.9] !tracking-normal max-w-[46em] mx-auto px-5`}>{previewContent}</Markdown> : <div className="text-slate-300 dark:text-slate-600 italic text-center mt-20">Preview...</div>}
                         </div>
                       </>
                     )}
                     {/* 📑 写作大纲：单栏写作时提取 h2/h3，点击跳到对应段落 */}
                     {editorMode === 'write' && editorToc.length > 1 && (
                       <nav className="hidden xl:flex flex-col gap-2 w-44 shrink-0 overflow-y-auto no-scrollbar py-1">
                         <span className="font-mono text-[9px] tracking-[0.25em] uppercase text-slate-300 dark:text-slate-600 mb-1 select-none">Outline</span>
                         {editorToc.map(item => (
                           <button key={item.id} onClick={() => jumpToHeading(item.text)}
                             className={`text-left font-serif text-xs leading-snug text-slate-400 dark:text-slate-500 hover:text-[#39C5BB] transition-colors truncate ${item.level === 3 ? 'pl-4' : ''}`}>{item.text}</button>
                         ))}
                       </nav>
                     )}
                   </div>
                 </>
               )}
               </div>

               {/* 🧾 底部元信息舱：分类 / 合集 / 标签 / 颜色收进抽屉，写作视野只留正文 */}
               {!isZen && <div className="shrink-0 w-full border-t border-slate-200/70 dark:border-white/10 bg-white/60 dark:bg-white/[0.03] backdrop-blur-md transition-colors duration-[1500ms]">
                 <AnimatePresence>
                   {showMetaPanel && (
                     <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
                       <div className="w-full max-w-6xl mx-auto px-6 md:px-10 pt-5 flex flex-col gap-5 max-h-[45dvh] overflow-y-auto no-scrollbar">
                         {/* 🌱 类型选择：内置 + 自定义分类，行末可即时新建 */}
                         <div className="flex flex-wrap items-center gap-2">
                           {categories.map(t => {
                             const active = editType === t.id;
                             return (
                               <button key={t.id} onClick={() => handleTypeSwitch(t.id)} title={t.zh}
                                 className={`group/cat relative flex items-center gap-2 font-mono text-[10px] tracking-[0.15em] uppercase px-4 py-2 rounded-full border transition-all duration-300 ${active ? 'text-white border-transparent' : 'text-slate-500 dark:text-slate-400 border-slate-300/50 dark:border-white/10 hover:border-slate-400 dark:hover:border-white/25'}`}
                                 style={active ? { backgroundColor: t.color, boxShadow: `0 4px 16px ${t.color}40` } : undefined}>
                                 <span className="w-3.5 h-3.5" style={{ color: active ? '#fff' : t.color }}><CategoryIcon name={t.icon} /></span>
                                 {t.label}<span className="opacity-60 normal-case tracking-normal">· {t.zh}</span>
                                 {/* 自定义分类可删除：悬停浮现小 ×，删除后旧文章自动回落默认样式 */}
                                 {!t.builtin && (
                                   <span role="button" title={`删除分类「${t.zh}」`}
                                     onClick={(e) => { e.stopPropagation(); if (window.confirm(`删除分类「${t.zh}」？已有文章会保留，仅失去分类样式。`)) { removeCategory(t.id); if (editType === t.id) setEditType('thought'); } }}
                                     className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-slate-400/90 dark:bg-slate-600 text-white text-[9px] leading-4 text-center opacity-100 md:opacity-0 md:group-hover/cat:opacity-100 transition-opacity hover:bg-red-400">×</span>
                                 )}
                               </button>
                             );
                           })}
                           <button onClick={() => setShowCatForm(v => !v)} title="新建分类"
                             className={`font-mono text-[10px] tracking-[0.15em] uppercase px-4 py-2 rounded-full border border-dashed transition-colors ${showCatForm ? 'text-[#39C5BB] border-[#39C5BB]/60' : 'text-slate-400 dark:text-slate-500 border-slate-300/60 dark:border-white/15 hover:text-[#39C5BB] hover:border-[#39C5BB]/50'}`}>+ New</button>
                         </div>

                         {/* 🆕 新建分类内联表单：名字 + 颜色 + 图标即刻生效 */}
                         <AnimatePresence>
                           {showCatForm && (
                             <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                               <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 rounded-2xl border border-slate-200/70 dark:border-white/10 bg-white/40 dark:bg-white/[0.03]">
                                 <input type="text" placeholder="English name" value={catLabel} onChange={e => setCatLabel(e.target.value)} className="w-32 bg-transparent border-b border-slate-300/60 dark:border-white/15 font-mono text-xs text-slate-600 dark:text-slate-300 outline-none pb-1 placeholder:text-slate-400/60" />
                                 <input type="text" placeholder="中文名" value={catZh} onChange={e => setCatZh(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleCreateCategory(); }} className="w-24 bg-transparent border-b border-slate-300/60 dark:border-white/15 font-serif text-sm text-slate-600 dark:text-slate-300 outline-none pb-1 placeholder:text-slate-400/60" />
                                 <div className="flex items-center gap-1.5">
                                   {AURA_COLORS.map(c => <div key={c} onClick={() => setCatColor(c)} className={`w-3.5 h-3.5 rounded-full cursor-pointer transition-transform ${catColor === c ? 'scale-125 ring-2 ring-offset-1 ring-current' : 'opacity-40 hover:opacity-100'}`} style={{ backgroundColor: c, color: c }} />)}
                                 </div>
                                 <div className="flex items-center gap-1">
                                   {ICON_NAMES.map(name => (
                                     <button key={name} onClick={() => setCatIcon(name)} title={name}
                                       className={`w-7 h-7 p-1.5 rounded-lg transition-colors ${catIcon === name ? 'text-white' : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'}`}
                                       style={catIcon === name ? { backgroundColor: catColor } : undefined}><CategoryIcon name={name} /></button>
                                   ))}
                                 </div>
                                 <button onClick={handleCreateCategory} disabled={!catLabel.trim() && !catZh.trim()} className="ml-auto font-mono text-[10px] tracking-widest uppercase px-5 py-2 rounded-full text-white transition-all disabled:opacity-30" style={{ backgroundColor: catColor }}>Create</button>
                               </div>
                             </motion.div>
                           )}
                         </AnimatePresence>

                         {/* 📚 合集：同主题连载归属，自动联想已有合集名；序号按发布时间推导 */}
                         <div className="flex items-center gap-3">
                           <span className="font-mono text-[9px] tracking-[0.25em] uppercase text-slate-400 dark:text-slate-500 select-none shrink-0 w-14">Series</span>
                           <input type="text" list="oasis-series-options" placeholder="合集名 · 可留空（如「悉尼生活」「React 深入」）" value={editSeries} onChange={e => setEditSeries(e.target.value)}
                             className="flex-1 max-w-md bg-transparent border-b border-slate-300/60 dark:border-white/15 font-serif text-sm text-slate-600 dark:text-slate-300 outline-none pb-1 placeholder:text-slate-400/50 dark:placeholder:text-slate-600 transition-colors" />
                           <datalist id="oasis-series-options">{allSeries.map(s => <option key={s} value={s} />)}</datalist>
                           {editSeries.trim() && seriesInfo[editSeries.trim()] && !editingId && (
                             <span className="font-mono text-[9px] tracking-wider text-[#39C5BB]/70 whitespace-nowrap">将成为第 {seriesInfo[editSeries.trim()].length + 1} 篇</span>
                           )}
                         </div>

                         {/* 🔗 短链：留空发布时自动从标题生成（中文标题直接保留汉字，不转拼音） */}
                         <div className="flex items-center gap-3">
                           <span className="font-mono text-[9px] tracking-[0.25em] uppercase text-slate-400 dark:text-slate-500 select-none shrink-0 w-14">Slug</span>
                           <span className="font-mono text-xs text-slate-300 dark:text-slate-600 select-none shrink-0">/p/</span>
                           <input type="text" placeholder="留空 · 自动从标题生成" value={editSlug} onChange={e => setEditSlug(e.target.value)}
                             className="flex-1 max-w-md bg-transparent border-b border-slate-300/60 dark:border-white/15 font-mono text-xs text-slate-600 dark:text-slate-300 outline-none pb-1 placeholder:text-slate-400/50 dark:placeholder:text-slate-600 transition-colors" />
                         </div>

                         {/* ✂️ 摘要：留空则用正文自动截断（下方 placeholder 即时预览会截成什么样） */}
                         <div className="flex items-start gap-3">
                           <span className="font-mono text-[9px] tracking-[0.25em] uppercase text-slate-400 dark:text-slate-500 select-none shrink-0 w-14 pt-1.5">Excerpt</span>
                           <textarea rows={2} placeholder={editContent.trim() ? makeExcerpt(editContent) : '留空 · 自动截断正文前 110 字'} value={editExcerpt} onChange={e => setEditExcerpt(e.target.value)}
                             className="flex-1 max-w-2xl bg-transparent border-b border-slate-300/60 dark:border-white/15 font-serif text-sm text-slate-600 dark:text-slate-300 outline-none pb-1 resize-none placeholder:text-slate-400/50 dark:placeholder:text-slate-600 transition-colors" />
                         </div>

                         {/* 🖼️ 封面：用哪张（自动 / 文中 / 本地 / 资源包 / 不用图）、框住哪里，见 garden/CoverPicker.tsx */}
                         <div className="flex items-start gap-3">
                           <span className="font-mono text-[9px] tracking-[0.25em] uppercase text-slate-400 dark:text-slate-500 select-none shrink-0 w-14 pt-1.5">Cover</span>
                           <div className="flex-1 min-w-0"><CoverPicker content={editContent} onChange={setEditContent} /></div>
                         </div>

                         {/* 🌱🌿🌳 生长度：自述性质，花园会长大 */}
                         <div className="flex items-center gap-3 flex-wrap">
                           <span className="font-mono text-[9px] tracking-[0.25em] uppercase text-slate-400 dark:text-slate-500 select-none shrink-0 w-14">Growth</span>
                           {([
                             { v: 'seedling' as Growth, label: '🌱 种子' },
                             { v: 'growing' as Growth, label: '🌿 生长中' },
                             { v: 'evergreen' as Growth, label: '🌳 常青' },
                           ]).map(({ v, label }) => (
                             <button key={v} onClick={() => setEditGrowth(v)}
                               className={`font-serif text-xs px-3 py-1.5 rounded-full border transition-colors duration-300 ${editGrowth === v ? 'text-[#39C5BB] border-[#39C5BB]/60 bg-[#39C5BB]/5' : 'text-slate-400 dark:text-slate-500 border-slate-300/50 dark:border-white/10 hover:border-slate-400 dark:hover:border-white/25'}`}>
                               {label}
                             </button>
                           ))}
                         </div>

                         {/* 📝 可见性（发表过的才在这里改；没发表的在校样那一步选）：published 所有人可见并列出 / unlisted 不进列表·归档·搜索·RSS·sitemap，但持有链接的人都能读到 / draft 仅自己登录可见 */}
                         {live && <div className="flex items-center gap-3 flex-wrap">
                           <span className="font-mono text-[9px] tracking-[0.25em] uppercase text-slate-400 dark:text-slate-500 select-none shrink-0 w-14">Visible</span>
                           {([
                             { v: 'published' as PostStatus, label: '公开可见', active: 'text-[#39C5BB] border-[#39C5BB]/60 bg-[#39C5BB]/5' },
                             { v: 'unlisted' as PostStatus, label: '🔗 仅链接可达', active: 'text-[#60A5FA] border-[#60A5FA]/60 bg-[#60A5FA]/5' },
                             { v: 'draft' as PostStatus, label: '🌰 先埋进土里', active: 'text-[#FFB7C5] border-[#FFB7C5]/50 bg-[#FFB7C5]/5' },
                           ]).map(({ v, label, active }) => (
                             <button key={v} onClick={() => setEditStatus(v)}
                               title={v === 'draft' ? '草稿：仅自己登录时可见，不进入公开列表' : v === 'unlisted' ? '不进主列表/归档/搜索/RSS/sitemap，但持有分享链接的人都能读到' : '所有人可见，进入主列表与站外索引'}
                               className={`font-mono text-[9px] tracking-[0.15em] uppercase px-3 py-1.5 rounded-full border transition-colors duration-300 ${editStatus === v ? active : 'text-slate-400 dark:text-slate-500 border-slate-300/50 dark:border-white/10 hover:border-slate-400 dark:hover:border-white/25'}`}>
                               {label}
                             </button>
                           ))}
                         </div>}

                         <div className="flex items-center space-x-6 pb-5">
                           {/* 🏷️ 标签 chip 输入：回车成签、点 × 摘除、下拉复用已有标签 */}
                           <div className="flex-1 relative flex flex-wrap items-center gap-2">
                             <span className="font-mono text-[9px] tracking-[0.25em] uppercase text-slate-400 dark:text-slate-500 select-none shrink-0 w-14">Tags</span>
                             {editTagList.map(tag => (
                               <span key={tag} className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest uppercase px-2.5 py-1 rounded-full bg-slate-500/[0.08] dark:bg-white/[0.08] text-slate-500 dark:text-slate-300">
                                 {tag}
                                 <button onClick={() => setEditTagList(editTagList.filter(t => t !== tag))} className="text-slate-400 hover:text-red-400 transition-colors">×</button>
                               </span>
                             ))}
                             <input type="text" placeholder={editTagList.length ? '' : '回车添加'} value={tagInput} onChange={e => setTagInput(e.target.value)} onKeyDown={handleTagKeyDown}
                               className="flex-1 min-w-[120px] bg-transparent font-mono text-xs tracking-widest text-slate-500 dark:text-slate-400 outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600 uppercase transition-colors" />
                             {/* 已有标签联想：贴近屏幕底部，向上弹出 */}
                             {tagInput.trim() && allTags.some(t => t.toLowerCase().includes(tagInput.trim().toLowerCase()) && !editTagList.some(e => tagKey(e) === tagKey(t))) && (
                               <div className="absolute bottom-full left-0 mb-2 z-30 flex flex-wrap gap-2 max-w-full p-3 rounded-xl bg-white/90 dark:bg-[#111827]/95 backdrop-blur-xl border border-slate-200/70 dark:border-white/10 shadow-lg">
                                 {allTags.filter(t => t.toLowerCase().includes(tagInput.trim().toLowerCase()) && !editTagList.some(e => tagKey(e) === tagKey(t))).slice(0, 8).map(t => (
                                   <button key={t} onClick={() => commitTag(t)} className="font-mono text-[10px] tracking-widest uppercase text-slate-500 dark:text-slate-400 hover:text-[#39C5BB] transition-colors">#{t}</button>
                                 ))}
                               </div>
                             )}
                           </div>
                           <div className="flex items-center space-x-2">
                             {AURA_COLORS.map(c => <div key={c} onClick={() => setEditColor(c)} className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${editColor === c ? 'scale-125' : 'opacity-40 hover:opacity-100'}`} style={{ backgroundColor: c, boxShadow: editColor === c ? `0 0 0 2px transparent, 0 0 0 4px ${c}` : 'none' }} />)}
                           </div>
                         </div>
                       </div>
                     </motion.div>
                   )}
                 </AnimatePresence>

                 {/* 发布栏：状态 · 元信息开关 · 发布 */}
                 <div className="w-full max-w-6xl mx-auto px-6 md:px-10 py-3.5 flex items-center gap-3 md:gap-5">
                   <div className="flex items-center gap-3 font-mono text-[9px] tracking-widest uppercase text-slate-300 dark:text-slate-600 select-none min-w-0">
                     <span className="hidden sm:inline">{editContent.length} chars</span>
                     <span>{readingMinutes(editContent)} min</span>
                     {draftSavedAt && <span className="text-[#39C5BB]/60 normal-case truncate">草稿已存 {new Date(draftSavedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</span>}
                   </div>
                   <span className="hidden lg:inline font-mono text-[9px] tracking-widest text-slate-300 dark:text-slate-600 normal-case select-none">⌘B 粗体 · ⌘I 斜体 · ⌘K 链接 · ⌘\ 分屏 · ⌘. Zen · {live ? '⌘⏎ 存好' : '⌘⏎ 看校样'}</span>
                   <button onClick={() => setShowMetaPanel(v => !v)}
                     className={`ml-auto flex items-center gap-2 font-mono text-[10px] tracking-[0.15em] uppercase px-4 py-2 rounded-full border transition-all duration-300 ${showMetaPanel ? 'text-[#39C5BB] border-[#39C5BB]/50 bg-[#39C5BB]/5' : 'text-slate-500 dark:text-slate-400 border-slate-300/50 dark:border-white/10 hover:border-slate-400 dark:hover:border-white/25'}`}>
                     <span className="w-3.5 h-3.5" style={{ color: metaOf(editType).color }}><CategoryIcon name={metaOf(editType).icon} /></span>
                     <span className="hidden sm:inline">{metaOf(editType).label}</span>
                     {editTagList.length > 0 && <span className="opacity-60 normal-case">#{editTagList.length}</span>}
                     {editSeries.trim() && <span className="opacity-60 normal-case max-w-[8rem] truncate">📚 {editSeries.trim()}</span>}
                     {live && editStatus === 'draft' && <span className="text-[#FFB7C5] normal-case">🌰 draft</span>}
                     {editStatus === 'unlisted' && <span className="text-[#60A5FA] normal-case">🔗 unlisted</span>}
                     <span className={`transition-transform duration-300 ${showMetaPanel ? 'rotate-180' : ''}`}>⌄</span>
                   </button>
                   {!live && <button onClick={() => leave()} disabled={!editContent.trim()} className="font-serif text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors disabled:opacity-30">先存草稿</button>}
                   <button onClick={handlePublish} disabled={!editContent.trim()} className="font-serif text-sm px-7 py-2.5 rounded-full text-white shadow-lg hover:shadow-xl transition-all duration-300 disabled:opacity-30" style={{ backgroundColor: !live ? editColor : editStatus === 'draft' ? '#94a3b8' : editStatus === 'unlisted' ? '#60A5FA' : editColor }}>{!live ? '看看校样' : editStatus === 'draft' ? '撤回成草稿' : '存好'}</button>
                 </div>
               </div>}
               {leaving && <div role="status" className="absolute bottom-24 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-2xl bg-[#2a1a10]/95 px-5 py-3 font-serif text-sm text-[#fff6e4] shadow-2xl">
                 <span>{uploading ? `还有 ${uploading} 张图在传，传完就收起。` : stuck ? `${imageFail?.why}，先没收起。` : '收好了。'}</span>
                 {!uploading && stuck && <button type="button" onClick={() => addImages(imageFail?.files ?? [])} className="min-h-9 rounded-full border border-[#fff6e4]/40 px-4 transition-colors hover:bg-white/10">再传一次</button>}
                 {(uploading > 0 || stuck) && <button type="button" onClick={() => go(leaving.next)} className="min-h-9 rounded-full px-3 text-[#fff6e4]/80 underline underline-offset-4 hover:text-[#fff6e4]">不要图，直接收起</button>}
               </div>}
               {proof && <Suspense fallback={null}><Proof title={editTitle} content={editContent} id={editingId} begun={original?.createdAt} posts={posts} color={editColor}
                 onBack={() => { setProof(false); requestAnimationFrame(() => editorRef.current?.focus()); }} onPublish={commitPost} /></Suspense>}
          </motion.div>
        )}
      </AnimatePresence>, document.body)}

      {/* 🍂 关闭编辑器的落定通知：8 秒内可撤销，portal 到 body 保证切视图时依然浮在最上层 */}
      {createPortal(
        <AnimatePresence>
          {undoNotice && (
            <motion.div
              key="undo-toast"
              initial={{ opacity: 0, y: 16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] right-4 md:right-8 z-[220] flex items-center gap-3 px-5 py-3 rounded-2xl bg-white/85 dark:bg-[#0E1424]/90 backdrop-blur-xl border border-white/60 dark:border-white/10 shadow-lg"
            >
              <span className="font-serif text-sm text-slate-600 dark:text-slate-200 max-w-[240px] truncate">
                {undoNotice.kind === 'update'
                  ? <>已收起 · <span className="italic">{undoNotice.title || 'Untitled'}</span> 的修改已保存</>
                  : <>🌰 已落为草稿 · <span className="italic">{undoNotice.title || 'Untitled'}</span></>}
              </span>
              <button onClick={handleUndo} className="shrink-0 font-mono text-[10px] tracking-widest uppercase text-[#39C5BB] hover:text-[#2da098] underline decoration-dotted transition-colors">撤销</button>
              <button onClick={() => { if (undoTimerRef.current) clearTimeout(undoTimerRef.current); setUndoNotice(null); }} aria-label="知道了" className="shrink-0 text-slate-300 dark:text-slate-600 hover:text-slate-400 dark:hover:text-slate-400 transition-colors text-xs">✕</button>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

    </>
  );
};
