import { defineConfig } from 'fumadocs-mdx/config';
import { remarkAutolink } from './lib/remark-autolink';

export default defineConfig({
  mdxOptions: {
    remarkPlugins: [remarkAutolink],
  },
});