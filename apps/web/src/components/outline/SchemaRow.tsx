import { Copy, Trash2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { DragHandle, Sortable } from '../form/Sortable';
import { NavItem, RowActions } from './nav';

/** One schema in the outline. Must sit inside the schemas' SortableList. An orphan (nothing
 *  `$ref`s it) is drawn in the delete colour. */
export function SchemaRow({
  name,
  active,
  orphan,
  onOpen,
  onDuplicate,
  onDelete,
}: {
  name: string;
  active: boolean;
  orphan: boolean;
  onOpen: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  return (
    <Sortable id={name}>
      {({ setNodeRef, style, handleProps }) => (
        <NavItem active={active} dragRef={setNodeRef} dragStyle={style}>
          <DragHandle {...handleProps} />
          <span
            aria-label={`open-schema-${name}`}
            className={cn('flex-1 cursor-pointer truncate font-mono text-[13px]', orphan ? 'text-delete' : 'text-post')}
            onClick={onOpen}
          >
            {name}
          </span>
          <RowActions>
            <button aria-label="duplicate-schema" className="text-faint hover:text-text" onClick={onDuplicate}>
              <Copy size={14} />
            </button>
            <button aria-label="delete-schema" className="text-faint hover:text-delete" onClick={onDelete}>
              <Trash2 size={14} />
            </button>
          </RowActions>
        </NavItem>
      )}
    </Sortable>
  );
}
