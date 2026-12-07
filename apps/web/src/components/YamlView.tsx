import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import YAML from 'yaml';
import '../monaco-setup'; // configures Monaco on import; this view is where that cost belongs
import { EDITOR_FONT } from '../lib/editor-font';
import { useTheme } from '../theme';
import type { SpecFile } from '../hooks/useSpecFile';
import type { Selection } from '../lib/router';
import { scanKeyOffset } from '../lib/yaml-key-offset';
import { EditorPlaceholder } from './ui/editor-placeholder';

/* eslint-disable @typescript-eslint/no-explicit-any */

// The last parse, kept for text laid out by hand, which the line scan cannot read.
let parsed: { text: string; doc: YAML.Document.Parsed } | null = null;
function parseOnce(text: string): YAML.Document.Parsed {
  if (parsed?.text !== text) parsed = { text, doc: YAML.parseDocument(text) };
  return parsed.doc;
}

/** Character offset of the key an outline item stands for (`info`, an operation's method, a schema).
 *  A parse only when the text is not laid out the way a save writes it. */
function keyOffset(text: string, target: Selection): number | null {
  const scanned = scanKeyOffset(text, target);
  if (scanned !== null) return scanned;
  const keyIn = (map: any, wanted: string) => map?.items?.find((p: any) => String(p.key) === wanted);
  try {
    const doc = parseOnce(text);
    if (target.kind === 'info') return keyIn(doc.contents, 'info')?.key?.range?.[0] ?? null;
    if (target.kind === 'schema')
      return keyIn(doc.getIn(['components', 'schemas'], true), target.name)?.key?.range?.[0] ?? null;
    const path = keyIn(doc.get('paths', true), target.path);
    return (keyIn(path?.value, target.method) ?? path)?.key?.range?.[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * Raw YAML view — Monaco over the shared spec-file content (the escape hatch). On becoming `active`
 * it shows `selection`; the parent calls `reveal()` for picks made while it is. A hidden editor is
 * not moved: Monaco cannot lay out a hidden pane.
 *
 * Monaco is uncontrolled: a controlled `value` is reconciled in a passive effect, and a keystroke
 * that lands between commit and that effect gets overwritten (cursor to the end, text lost) — on a
 * large document, where renders are slow, that is every fast burst. Outside text arrives only via
 * `file.syncRev` (load / reset / restore / rebase / outline edits).
 */
export interface YamlViewHandle {
  /** Scroll to an item's key and put the cursor there. */
  reveal: (sel: Selection) => void;
}

export function YamlView({
  file,
  selection,
  active,
  ref,
}: {
  file: SpecFile;
  selection: Selection;
  active: boolean;
  ref?: Ref<YamlViewHandle>;
}) {
  const { theme } = useTheme();
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
  // Creating the editor blocks the main thread for as long as the model takes to build; the
  // overlay is what is on screen meanwhile, instead of an empty pane.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const ed = editorRef.current;
    const model = ed?.getModel();
    if (!ed || !model || model.getValue() === file.text) return;
    const pos = ed.getPosition();
    ed.executeEdits('', [{ range: model.getFullModelRange(), text: file.text }]);
    ed.pushUndoStop();
    if (pos) ed.setPosition(model.validatePosition(pos));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- content is read, never a trigger
  }, [file.syncRev]);

  const reveal = useCallback((sel: Selection) => {
    const ed = editorRef.current;
    const model = ed?.getModel();
    if (!ed || !model) return;
    const offset = keyOffset(model.getValue(), sel);
    if (offset == null) return;
    const pos = model.getPositionAt(offset);
    ed.revealLineInCenter(pos.lineNumber);
    ed.setPosition(pos);
    ed.focus();
  }, []);
  useImperativeHandle(ref, () => ({ reveal }), [reveal]);

  // Coming into view (the first open included) shows the selected item; picks made while in view
  // call reveal() themselves. The reveal waits for the text: entering this tab rewrites it from the
  // form's document (text mode, a new syncRev), and the text sync above runs before this effect, so
  // an offset taken from the text it replaces would land on the wrong line.
  const arriving = useRef(false);
  useEffect(() => {
    if (active) arriving.current = true;
  }, [active]);
  useEffect(() => {
    const model = editorRef.current?.getModel();
    if (!active || !arriving.current || !ready || file.mode !== 'text' || model?.getValue() !== file.text) return;
    arriving.current = false;
    reveal(selection);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on arrival only, once the text is in
  }, [active, ready, file.mode, file.syncRev]);

  return (
    <div className="relative h-full">
      <Editor
        height="100%"
        theme={`apione-${theme}`}
        language="yaml"
        defaultValue={file.text}
        onChange={(v) => file.setText(v ?? '')}
        onMount={(ed) => {
          editorRef.current = ed;
          setReady(true);
        }}
        loading={null}
        options={{
          minimap: { enabled: false },
          // Full-width punctuation in Chinese and Japanese text is "ambiguous" to Monaco, which
          // then flags nearly every description. Invisible characters are still flagged.
          unicodeHighlight: { ambiguousCharacters: false },
          fontSize: 13,
          tabSize: 2,
          fontFamily: EDITOR_FONT,
        }}
      />
      {(!ready || !file.loaded) && <EditorPlaceholder />}
    </div>
  );
}
