// 「窗边」演示页的入口：npm run dev 后打开 /docs/train.html。场景本身在 Seat.tsx，正式首页用的也是它
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../index.css';
import '../qushui2/qushui.css';
import '../gu/gu.css';
import { Site } from './Seat';

document.documentElement.classList.add('gu-on', 'qushui'); document.documentElement.dataset.gu = 'train';
createRoot(document.getElementById('root')!).render(<StrictMode><Site /></StrictMode>);
