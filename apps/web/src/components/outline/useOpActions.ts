import { useTranslation } from 'react-i18next';
import { insertAfterKey } from '../form/reorder';
import { OP_ID_KEY } from '../form/constants';
import { useConfirm } from '../ConfirmProvider';
import { cloneNode } from '../../lib/clone';
import type { Op } from '../../lib/outline-rows';
import type { Selection } from '../../lib/router';

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** What the outline does to operations: add a placeholder, duplicate, delete. Each opens or clears
 *  the selection to match. */
export function useOpActions({
  liveOps,
  selection,
  onSelect,
  updateDoc,
}: {
  liveOps: Op[];
  selection: Selection;
  onSelect: (s: Selection) => void;
  updateDoc: (mutate: (d: Doc) => void) => void;
}) {
  const { t } = useTranslation();
  const confirm = useConfirm();

  const duplicate = (p: string, m: string) => {
    let np = `${p}-copy`;
    // Insert the copy right after the original path (not at the end of the group). The unique-name
    // check runs inside the mutator: the shared `doc` trails the editor by the debounce, and a
    // name checked against it could collide with a path typed in the last 200ms.
    updateDoc((d) => {
      let i = 2;
      while (d.paths?.[np]) np = `${p}-copy-${i++}`;
      const copy = cloneNode(d.paths[p][m]);
      // A copy is a new operation. Carrying the original's id would point both at one set of
      // mocks and one stage until the next save broke the tie for them.
      delete copy[OP_ID_KEY];
      d.paths = insertAfterKey(d.paths, p, np, { [m]: copy });
    });
    onSelect({ kind: 'op', method: m, path: np });
  };
  const remove = async (p: string, m: string) => {
    const summary = liveOps.find((o) => o.p === p && o.m === m)?.summary;
    const msg = summary
      ? t('confirmDeleteOpNamed', { name: summary, m: m.toUpperCase(), p })
      : t('confirmDeleteOp', { m: m.toUpperCase(), p });
    if (!(await confirm({ message: msg, confirmLabel: t('delete'), danger: true }))) return;
    updateDoc((d) => {
      delete d.paths[p][m];
      if (Object.keys(d.paths[p]).length === 0) delete d.paths[p];
    });
    if (selection.kind === 'op' && selection.path === p && selection.method === m) onSelect({ kind: 'info' });
  };
  // Like adding a schema: create a placeholder GET operation and open it — method, path and
  // tag are all editable in the detail on the right (no dialog).
  const add = () => {
    let path = '/new-endpoint';
    // Unique-name check inside the mutator, against the fresh doc — see duplicate.
    updateDoc((d) => {
      let i = 2;
      d.paths ??= {};
      while (d.paths[path]) path = `/new-endpoint-${i++}`;
      d.paths[path] = { get: { responses: { '200': { description: 'OK' } } } };
    });
    onSelect({ kind: 'op', method: 'get', path });
  };

  return { add, duplicate, remove };
}
