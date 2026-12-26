import {useEffect,useRef,type ReactNode} from 'react';

export default function ConfirmDialog({title,message,confirmLabel,destructive,busy,onConfirm,onCancel,children}:{
  title:string;message:string;confirmLabel:string;destructive?:boolean;busy?:boolean;onConfirm:()=>void;onCancel:()=>void;children?:ReactNode;
}){
  const dialog=useRef<HTMLDialogElement>(null),cancel=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    const element=dialog.current;
    const opener=document.activeElement as HTMLElement|null;
    element?.showModal();cancel.current?.focus();
    return()=>{element?.close();if(opener?.isConnected&&opener.getClientRects().length)opener.focus();};
  },[]);
  return <dialog ref={dialog} className="confirmation-dialog panel" aria-labelledby="confirmation-title" aria-describedby="confirmation-message" onCancel={event=>{event.preventDefault();onCancel();}} onKeyDown={event=>{
    if(event.key!=='Tab')return;
    const buttons=Array.from(dialog.current?.querySelectorAll<HTMLElement>('input:checked,button:not(:disabled)')??[]);
    const first=buttons[0],last=buttons[buttons.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  }}>
    <div className="panel-heading"><h2 id="confirmation-title">{title}</h2></div>
    <p id="confirmation-message">{message}</p>
    {children}
    <div className="actions"><button ref={cancel} type="button" className="button button-secondary" onClick={onCancel}>Cancel</button><button type="button" className={`button ${destructive ? 'button-danger-solid' : 'button-primary'}`} disabled={busy} onClick={onConfirm}>{confirmLabel}</button></div>
  </dialog>;
}
