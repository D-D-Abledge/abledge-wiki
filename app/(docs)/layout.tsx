import { RootProvider } from 'fumadocs-ui/provider/next';
import "../../styles/globals.css"
import { source } from '@/lib/source';
import { DocsLayout } from '@/components/ai/layout';
import { baseOptions } from '@/lib/layout.shared';

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <RootProvider>
      <DocsLayout tree={source.getPageTree()} {...baseOptions()}>
        {children}
      </DocsLayout>
    </RootProvider>
  );
}
