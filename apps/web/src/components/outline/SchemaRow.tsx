import type { ReactNode } from 'react';
import { Copy, Trash2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { DragHandle, Sortable } from '../form/Sortable';
import { NavItem, RowActions } from './nav';

/** One schema in the outline. An orphan (nothing `$ref`s it) is drawn in the delete colour. Without
 *  `edit` it is a plain row; with it, it must sit inside the schemas' SortableList. */
export function SchemaRow({
  name,
  active,
  orphan,
  onOpen,
  mark,
  edit,
}: {
  name: string;
  active: boolean;
  orphan: boolean;
  onOpen: () => void;
  /** Trailing marker, e.g. unsaved. */
  mark?: ReactNode;
  edit?: { onDuplicate: () => void; onDelete: () => void };
}) {
  const label = (
    <span
      aria-label={`open-schema-${name}`}
      className={cn('flex-1 cursor-pointer truncate font-mono text-[13px]', orphan ? 'text-delete' : 'text-post')}
      onClick={onOpen}
    >
      {name}
    </span>
  );
  if (!edit)
    return (
      <NavItem active={active}>
        {label}
        {mark}
      </NavItem>
    );
  return (
    <Sortable id={name}>
      {({ setNodeRef, style, handleProps }) => (
        <NavItem active={active} dragRef={setNodeRef} dragStyle={style}>
          <DragHandle {...handleProps} />
          {label}
          {mark}
          <RowActions>
            <button aria-label="duplicate-schema" className="text-faint hover:text-text" onClick={edit.onDuplicate}>
              <Copy size={14} />
            </button>
            <button aria-label="delete-schema" className="text-faint hover:text-delete" onClick={edit.onDelete}>
              <Trash2 size={14} />
            </button>
          </RowActions>
        </NavItem>
      )}
    </Sortable>
  );
}
