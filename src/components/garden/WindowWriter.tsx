// src/components/garden/WindowWriter.tsx
// 🖋️ 提笔：和花园里是同一个写作页，从车厢桌上的笔、#/write、` 键打开（App.tsx）。文章库也在这里才连，访客用不着。
import { useEffect, useRef } from 'react';
import { useGarden } from '../../hooks/useGarden';
import { Writer, type Shown, type WriterHandle } from './Writer';

interface WindowWriterProps {
  /** n 变一次就是又点了一次笔；id 是要改的那篇，没有就新写 */
  desk: { n: number; id?: string };
  onOpen: (open: boolean) => void;
  onDone: (shown: Shown | null) => void;
}

/** 第几次提笔已经应过了。放在外面：登出再登录时这里会重新挂上，别把上一回的又打开 */
let served = 0;

export const WindowWriter = ({ desk, onOpen, onDone }: WindowWriterProps) => {
  const { posts, plantSeed, updateSeed, uprootSeed } = useGarden();
  const writer = useRef<WriterHandle>(null);
  useEffect(() => {
    if (served === desk.n) return;
    const post = desk.id ? posts.find(p => p.id === desk.id) : undefined;
    if (desk.id && !post) return; // 文章还没到，到了再开
    served = desk.n;
    if (post) writer.current?.edit(post); else writer.current?.fresh();
  }, [desk, posts]);
  return <Writer ref={writer} isAdmin posts={posts} plantSeed={plantSeed} updateSeed={updateSeed} uprootSeed={uprootSeed} onOpen={onOpen} onDone={onDone} />;
};
