import {useEffect,useRef,useState} from 'react';
import type {Model} from './model';
import type {MaterialResult} from './plastic';
import {LatestAnalysis} from './latest-analysis';
export {analysisKey} from './latest-analysis';
type Input={model:Model;factors:Record<string,number>};
type Reply={result?:MaterialResult;error?:string};
type State={key:string;data?:MaterialResult;error?:string};

export function useMaterialAnalysis(enabled:boolean,key:string,model:Model,factors:Record<string,number>) {
  const [state,setState]=useState<State>({key:''});
  const queue=useRef<LatestAnalysis<Input,Reply>|null>(null);
  const failure=useRef('');
  const latest=useRef(key);
  latest.current=key;

  useEffect(()=>{
    if (!enabled) return;
    let worker:Worker;
    failure.current='';
    function fail() {
      queue.current?.stop();
      queue.current=null;
      worker?.terminate();
      failure.current='Material analysis unavailable. Switch to Elastic and back to retry.';
      setState({key:latest.current,error:failure.current});
    }
    try {
      worker=new Worker(new URL('./material-worker.ts',import.meta.url),{type:'module'});
    } catch {
      fail();
      return;
    }
    const jobs=new LatestAnalysis<Input,Reply>(
      job=>{
        try { worker.postMessage(job); } catch { fail(); }
      },
      (key,value)=>{
        if(key===latest.current) setState({key,data:value.result,error:value.error});
      },
    );
    queue.current=jobs;
    worker.onmessage=e=>jobs.complete(e.data.key,e.data);
    worker.onerror=e=>{e.preventDefault();fail();};
    worker.onmessageerror=fail;
    return ()=>{
      jobs.stop();
      worker.onerror=worker.onmessageerror=worker.onmessage=null;
      worker.terminate();
      queue.current=null;
    };
  },[enabled]);

  useEffect(()=>{
    if (!enabled) return;
    if (failure.current) setState({key,error:failure.current});
    else queue.current?.submit(key,{model,factors});
  },[key,enabled]);
  return state;
}
