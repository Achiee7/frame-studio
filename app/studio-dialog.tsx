import {useLayoutEffect, useRef} from 'react';
import type {ReactNode} from 'react';

type Props = {
  onClose:()=>void;
  label:string;
  children:ReactNode;
  notice?:ReactNode;
};

export default function StudioDialog({label,children,onClose,notice}:Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const dialog = ref.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} className="modal-backdrop" aria-label={label}
    onCancel={event=>{event.preventDefault();onClose();}}
    onClick={event=>{if(event.target===event.currentTarget) onClose();}}
    onKeyDown={event=>{
      if ((event.ctrlKey||event.metaKey) && event.key.toLowerCase()==='s') event.preventDefault();
      event.stopPropagation();
    }}>
    <section className="modal">{children}</section>
    {notice}
  </dialog>;
}
