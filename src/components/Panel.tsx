import { useEffect, useRef, type ReactNode } from 'react';

export function Panel({ title, close, children, wide = false }: {
  title: string; close: () => void; children: ReactNode; wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className={wide ? 'panel wide' : 'panel'} aria-label={title}
      onCancel={e => { e.preventDefault(); close(); }}>
      <div className="panel-head">
        <h2>{title}</h2>
        <button className="btn ghost" onClick={close} aria-label="关闭">✕</button>
      </div>
      {children}
    </dialog>
  );
}
