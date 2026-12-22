import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { MDXComponents } from 'mdx/types';
import {Infobox} from "./infobox"
import { ImageZoom } from 'fumadocs-ui/components/image-zoom';
import { EntityHover } from './entityhover';
import { WikiHover } from './wikihover';

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    Infobox,
    EntityHover,
    WikiHover,
    img: (props) => <ImageZoom {...(props as any)} />,
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
