import {useEffect, useState} from 'react';
import {browserStore, draftWriter} from './local-storage';
import type {Draft} from './local-storage';
import type {Model} from './model';

export function recoverSession() {
  try {
    return {draft:browserStore.readDraft(), error:''};
  } catch (error) {
    return {draft:null, error:(error as Error).message};
  }
}

export function useRecoveryDraft(
  initial:{draft:Draft|null;error:string}, model:Model, title:string, projectId:string|null, dirty:boolean,
) {
  const [error,setError] = useState(initial.error);
  const [persist] = useState(()=>draftWriter(browserStore.writeDraft,initial.draft,initial.error));

  useEffect(()=>{
    const draft = {name:title.trim() || 'Untitled frame', model, projectId, dirty};
    const flush = ()=>setError(persist(draft));
    const timer = setTimeout(flush,250);
    function unload(event:BeforeUnloadEvent) {
      flush();
      if (dirty) {
        event.preventDefault();
        event.returnValue = '';
      }
    }
    window.addEventListener('beforeunload',unload);
    window.addEventListener('pagehide',flush);
    return ()=>{
      clearTimeout(timer);
      window.removeEventListener('beforeunload',unload);
      window.removeEventListener('pagehide',flush);
    };
  },[model,title,projectId,dirty,persist]);

  function markSaved(name:string, id:string) {
    const message = persist({name,model,projectId:id,dirty:false},true);
    setError(message);
    return message;
  }
  return {error,markSaved};
}
