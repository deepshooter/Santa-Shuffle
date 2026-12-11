import { useId, useLayoutEffect, useRef, type ReactNode } from "react";

export function Modal({ title, children, close }: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={event => {
      event.preventDefault();
      close();
    }}>
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  );
}
