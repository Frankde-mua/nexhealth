import React,{useEffect,useRef} from 'react';
export function DocumentPreview({url,title,filename,close}:{url:string;title:string;filename:string;close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=ref.current;if(d&&!d.open)d.showModal();return()=>{if(d?.open)d.close()}},[]);
 return <dialog ref={ref} className="nh-document-preview" aria-label={title} onCancel={e=>{e.preventDefault();close()}}><div className="nh-document-header"><h2>{title}</h2><button type="button" onClick={close}>Close</button></div><iframe title={title} src={url}/><div className="nh-document-actions"><a href={url} target="_blank" rel="noopener noreferrer">Open PDF</a><a href={url} download={filename}>Download PDF</a></div></dialog>
}
