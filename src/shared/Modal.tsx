import { useId, useLayoutEffect, useRef, type ReactNode } from "react";

export function Modal({ title, children, close, focusTitle = false }: {
  title: string;
  children: ReactNode;
  close: () => void;
  focusTitle?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    if (focusTitle) heading.current?.focus();
    return () => dialog.close();
  }, [focusTitle]);
  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={event => {
      event.preventDefault();
      close();
    }}>
      <h2 id={titleId} ref={heading} tabIndex={focusTitle ? -1 : undefined}>{title}</h2>
      {children}
    </dialog>
  );
}
