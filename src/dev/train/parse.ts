import type { Root } from 'mdast';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
const pipe = unified().use(remarkParse).use(remarkGfm).use(remarkBreaks).use(remarkMath); export const parse = (md: string) => pipe.runSync(pipe.parse(md)) as Root;
