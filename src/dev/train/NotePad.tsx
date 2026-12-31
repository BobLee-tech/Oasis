// 在页边写一句：一张小纸条，写完就落到这篇文末。用正式网站同一张留言表，长度限制也一样。
import { useState } from 'react';
export const NotePad = ({ onSend, onClose }: { onSend: (name: string, text: string, color: string) => Promise<void>; onClose: () => void }) => {
  const [text, setText] = useState(''), [name, setName] = useState(''), [state, setState] = useState<'' | 'busy' | 'bad'>('');
  const send = async () => { if (!text.trim() || !name.trim() || state === 'busy') return; setState('busy'); try { await onSend(name, text, '#39C5BB'); onClose(); } catch { setState('bad'); } };
  return <form className="note" onSubmit={(e) => { e.preventDefault(); void send(); }} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
    <textarea autoFocus rows={3} maxLength={150} value={text} onChange={(e) => setText(e.target.value)} placeholder="写在页边" aria-label="留言" />
    <div><input maxLength={20} value={name} onChange={(e) => setName(e.target.value)} placeholder="怎么称呼" aria-label="称呼" /><button type="button" onClick={onClose}>不写了</button><button type="submit" disabled={!text.trim() || !name.trim() || state === 'busy'}>{state === 'busy' ? '正在写' : '写上'}</button></div>
    {state === 'bad' && <p role="alert">没写上，网络断了一下，再按一次试试。</p>}
  </form>;
};
