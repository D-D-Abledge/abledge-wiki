import { defineConfig } from 'fumadocs-mdx/config';
import { remark5eAutolink } from './lib/remark-5e-autolink';
import { remarkWikiAutolink } from './lib/remark-wiki-autolink';

export default defineConfig({
  mdxOptions: {
    remarkPlugins: [remark5eAutolink, remarkWikiAutolink],
  },
});