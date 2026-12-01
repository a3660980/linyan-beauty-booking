import {useEffect,useRef,useState} from 'react';
import {ArrowRight,CalendarDays,MessageCircle} from 'lucide-react';
import {api} from '../api';
import {money,statusLabel,serviceEnd} from '../domain';
import {ChangeDecision} from './ReschedulePage';
import {DataError,DataLoading} from './DataState';
import type {Booking,SharedProps} from '../main';
const timeOf=(ms:number)=>new Date(ms+8*3600000).toISOString().slice(11,16);

export default function MyBookings(p:SharedProps){
 const [rows,setRows]=useState<Booking[]|null>(null),[loading,setLoading]=useState(!!p.user),[loadError,setLoadError]=useState(''),[actionError,setActionError]=useState(''),[busy,setBusy]=useState(false);
 const [cancelTarget,setCancelTarget]=useState<Booking|null>(null),[reason,setReason]=useState('');
 const controller=useRef<AbortController|null>(null);
 const cancelDialog=useRef<HTMLDialogElement>(null);
 async function load(){
  controller.current?.abort();
  if(!p.user){setRows(null);setLoading(false);return}
  setLoadError('');
  if(p.demo){setRows(p.demoBookings);setLoading(false);return}
  const request=new AbortController();controller.current=request;setLoading(true);
  try{const result=await api<{bookings:Booking[]}>('/bookings','GET',undefined,request.signal);if(!request.signal.aborted)setRows(result.bookings)}
  catch(e){if(!request.signal.aborted)setLoadError((e as Error).message)}
  finally{if(!request.signal.aborted)setLoading(false)}
 }
 useEffect(()=>{void load();return()=>controller.current?.abort()},[p.demo,p.demoBookings,p.user?.id]);
 useEffect(()=>{if(cancelTarget&&!cancelDialog.current?.open)cancelDialog.current?.showModal()},[cancelTarget]);
 async function cancel(b:Booking){
  if(busy)return;
  setBusy(true);setActionError('');
  try{
   if(p.demo)p.setDemoBookings(bs=>bs.map(x=>x.id===b.id?{...x,status:'cancelled'}:x));
   else await api(`/bookings/${b.id}/cancel`,'POST',{reason:reason.trim(),version:b.version});
   setRows(current=>current?.map(row=>row.id===b.id?{...row,status:'cancelled'}:row)??null);
   cancelDialog.current?.close();
   p.notify('已取消預約');await load();
  }catch(e){setActionError((e as Error).message)}finally{setBusy(false)}
 }
 return <main className="container page"><div className="page-title"><div className="eyebrow">MY RESERVATIONS</div><h1>我的預約</h1><p>查看申請進度與已確認的美好時光。</p></div>
  {!p.user?<div className="empty-state"><MessageCircle size={38}/><h2>登入後查看你的預約</h2><a className="button line-button" href="/api/auth/line?returnTo=my">使用 LINE 登入</a></div>:<>
   <div className="my-toolbar"><button className="text-link" disabled={loading||busy} onClick={()=>void load()}>{loading?'查詢中…':'重新整理'}</button></div>
   {rows===null?(loading?<DataLoading label="載入預約紀錄中…"/>:<DataError message={loadError||'暫時無法載入預約紀錄'} onRetry={()=>void load()}/>):<>
    {loadError&&<DataError compact message={loadError} onRetry={()=>void load()}/>}
    {loading&&<DataLoading compact label="更新預約紀錄中…"/>}
    {busy&&!loading&&<DataLoading compact label="取消預約中…"/>}
    <div className="my-list" aria-busy={loading||busy}>
     {rows.length?rows.map(b=><article className="reservation" key={b.id}><div className="reservation-date"><strong>{b.date.slice(8)}</strong><small>{b.date.slice(5,7)} 月</small></div><div className="reservation-info"><span className={'badge '+b.status}>{statusLabel[b.status]}</span><h3>{b.service_name}・{b.spec}</h3><p>{b.date}　{timeOf(b.start)}–{timeOf(serviceEnd(b))}　·　到店付款</p><small>預約編號：{b.id}</small>{b.group_code&&<small>同行預約識別碼：{b.group_code}</small>}</div><div className="reservation-actions"><strong>NT$ {money(b.price)}</strong>{['pending','confirmed'].includes(b.status)&&<button disabled={busy||loading} className="text-link" onClick={()=>{setReason('');setActionError('');setCancelTarget(b)}}>取消預約</button>}</div>{b.reschedule&&<ChangeDecision change={b.reschedule} onDone={async state=>{p.notify(state==='accepted'?'改期已成功':'已告知店家維持原時段');await load()}}/>}</article>):<div className="empty-state"><CalendarDays size={34}/><h3>還沒有預約紀錄</h3><a href={p.demo?'#demo-booking':'#booking'} className="button">開始預約 <ArrowRight size={16}/></a></div>}
    </div>
   </>}
  </>}
  <dialog className="cancel-dialog" ref={cancelDialog} aria-labelledby="cancel-title"
   onCancel={event=>{if(busy)event.preventDefault()}}
   onClose={()=>setCancelTarget(null)}>
   {cancelTarget&&<form onSubmit={event=>{event.preventDefault();void cancel(cancelTarget)}}>
    <h2 id="cancel-title">確定取消這筆預約？</h2>
    <p>{cancelTarget.service_name}・{cancelTarget.spec}<br/>{cancelTarget.date}　{timeOf(cancelTarget.start)}–{timeOf(serviceEnd(cancelTarget))}</p>
    <p>確認取消後，這個時段會釋出。</p>
    <label className="field">取消原因（選填）
     <textarea value={reason} onChange={event=>setReason(event.target.value)} maxLength={300} rows={3} disabled={busy} placeholder="簡單說明原因，讓店家知道" />
    </label>
    {actionError&&<div className="error-box" role="alert">{actionError}</div>}
    <div className="cancel-dialog-actions">
     <button type="button" className="button secondary" onClick={()=>cancelDialog.current?.close()} disabled={busy}>保留預約</button>
     <button type="submit" className="button" disabled={busy}>{busy?'取消預約中…':'確認取消預約'}</button>
    </div>
   </form>}
  </dialog>
 </main>;
}
