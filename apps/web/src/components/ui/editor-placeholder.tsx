import { PaneSkeleton } from './skeleton';

/** What an editor pane shows while Monaco is on its way: the chunk, then the model. Absolutely
 * positioned — the parent is `relative`. */
export function EditorPlaceholder() {
  return <PaneSkeleton className="absolute inset-0 bg-bg" />;
}
