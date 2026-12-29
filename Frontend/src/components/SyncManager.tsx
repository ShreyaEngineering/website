import { useEffect } from 'react'
import { syncReceipts } from '../services/receiptSync'
export default function SyncManager(){useEffect(()=>{const run=()=>void syncReceipts();window.addEventListener('online',run);run();const id=window.setInterval(run,30000);return()=>{window.removeEventListener('online',run);clearInterval(id)}},[]);return null}
