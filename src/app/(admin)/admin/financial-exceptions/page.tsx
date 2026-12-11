"use client";

import * as React from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { Eye } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/data-table";
import { DataTableRowActions } from "@/components/data-table-row-actions";
import { StatusBadge } from "@/components/marketplace/status-badge";
import { Label } from "@/components/ui/label";
import { DetailCallout, DetailItem, DetailList, DetailSection, DetailSheet, DetailSheetBody, DetailSheetFooter, DetailSheetHeader } from "@/components/detail-sheet";
import { Textarea } from "@/components/ui/textarea";
import { DeleteDialog } from "@/components/alert-dialog";
import { humanizeOperation, shortReference } from "@/lib/admin-operations";
import { useAdminFinancialExceptions } from "@/hooks/use-admin-finance";
import type { ReconciliationFinding as Finding, RiskFlag as Flag } from "@/lib/admin-finance-client";

type Tab="reconciliation"|"risk";
const date=(v?:string)=>v?new Intl.DateTimeFormat("en-UG",{day:"numeric",month:"short",year:"numeric"}).format(new Date(v)):"—";
const Badge=({value}:{value:string})=><StatusBadge status={value}/>;

export default function FinancialExceptionsPage(){
 const [tab,setTab]=React.useState<Tab>("reconciliation"); const {findings,flags,loading,error,refresh:load,transition}=useAdminFinancialExceptions();const [selected,setSelected]=React.useState<Finding|Flag|null>(null);const [reason,setReason]=React.useState("");const [confirm,setConfirm]=React.useState<{action:string; item:Finding|Flag}|null>(null);const [saving,setSaving]=React.useState(false);
 const mutate=async(action:string,item:Finding|Flag)=>{setSaving(true);try{await transition(item,tab==="reconciliation"?"finding":"flag",action,reason);toast.success(action==="repair"?"Finding repaired using existing server logic.":"Exception updated.");setConfirm(null);setSelected(null);setReason("");}catch(e){toast.error(e instanceof Error?e.message:"Action could not be completed.");}finally{setSaving(false)}};
 const findingColumns=React.useMemo<ColumnDef<Finding>[]>(()=>[{accessorKey:"type",header:"Finding",cell:({row})=><button className="max-w-[260px] truncate text-left font-medium hover:text-primary" onClick={()=>setSelected(row.original)}>{humanizeOperation(row.original.type)}</button>},{accessorKey:"domain",header:"Domain",cell:({row})=>humanizeOperation(row.original.domain)},{accessorKey:"severity",header:"Severity",cell:({row})=><Badge value={row.original.severity}/>},{accessorKey:"entityId",header:"Reference",cell:({row})=><span className="font-mono text-xs text-muted-foreground" title={row.original.entityId}>{shortReference(row.original.entityId)}</span>},{accessorKey:"detectedAt",header:"Detected",cell:({row})=>date(row.original.detectedAt)},{id:"action",header:"",cell:({row})=><DataTableRowActions actions={[{id:"review",label:"Review finding",icon:Eye,onSelect:()=>setSelected(row.original)}]}/>}],[]);
 const flagColumns=React.useMemo<ColumnDef<Flag>[]>(()=>[{accessorKey:"category",header:"Category",cell:({row})=><button className="max-w-[260px] truncate text-left font-medium hover:text-primary" onClick={()=>setSelected(row.original)}>{humanizeOperation(row.original.category)}</button>},{accessorKey:"scope",header:"Scope",cell:({row})=>humanizeOperation(row.original.scope)},{accessorKey:"severity",header:"Severity",cell:({row})=><Badge value={row.original.severity}/>},{accessorKey:"reason",header:"Reason",cell:({row})=><span className="block max-w-[240px] truncate" title={row.original.reason}>{row.original.reason}</span>},{accessorKey:"createdAt",header:"Raised",cell:({row})=>date(row.original.createdAt)},{id:"action",header:"",cell:({row})=><DataTableRowActions actions={[{id:"review",label:"Review risk flag",icon:Eye,onSelect:()=>setSelected(row.original)}]}/>}],[]);
 const isFinding=tab==="reconciliation"; const current=selected as Finding|undefined;const repairable=!!current&&"type"in current&&["PAYMENT_COMPLETED_LEDGER_MISSING","EARNINGS_RELEASE_MISSING","EARNINGS_AVAILABLE_MISSING","REVERSAL_ADJUSTMENT_MISSING"].includes(current.type);
 return <><div className="space-y-6 p-4 md:p-6"><div><h1 className="text-2xl font-semibold tracking-tight">Financial exceptions</h1><p className="mt-1 text-sm text-muted-foreground">Review reconciliation findings and Admin-only risk flags. This workspace does not approve withdrawals or investigate payments.</p></div>{error?<div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm text-rose-700"><p>{error}</p><Button variant="outline" size="sm" className="mt-3" onClick={()=>void load()}>Try again</Button></div>:<DataTable columns={(isFinding?findingColumns:flagColumns) as ColumnDef<Finding | Flag>[]} data={(isFinding?findings:flags) as Array<Finding | Flag>} getRowId={(r)=>r.id} isLoading={loading} renderTabs={<div className="flex flex-wrap gap-2" role="tablist" aria-label="Financial exception types"><Button variant={isFinding?"default":"outline"} size="sm" className="rounded-lg" role="tab" aria-selected={isFinding} onClick={()=>setTab("reconciliation")}>Reconciliation <span className="ml-1 opacity-70">{findings.length}</span></Button><Button variant={!isFinding?"default":"outline"} size="sm" className="rounded-lg" role="tab" aria-selected={!isFinding} onClick={()=>setTab("risk")}>Risk flags <span className="ml-1 opacity-70">{flags.length}</span></Button></div>}/>}</div>
 <DetailSheet open={!!selected} onOpenChange={o=>!o&&setSelected(null)}>
  <DetailSheetHeader eyebrow={isFinding?"Reconciliation finding":"Risk flag"} title={selected?humanizeOperation(isFinding?(selected as Finding).type:(selected as Flag).category):""} description={selected?<span className="font-mono text-xs">{selected.id}</span>:undefined} badges={selected&&<><Badge value={selected.severity}/><Badge value={selected.status}/></>}/>
  {selected&&<DetailSheetBody>
   {isFinding?<>
    {repairable&&<DetailCallout tone="info" title="Automatic repair available">The server can repair this finding deterministically and will audit the result.</DetailCallout>}
    <DetailSection title="Affected record"><DetailList>
     <DetailItem label="Domain">{humanizeOperation((selected as Finding).domain)}</DetailItem>
     <DetailItem label="Entity">{humanizeOperation((selected as Finding).entityType)}</DetailItem>
     <DetailItem label="Reference" mono copyValue={(selected as Finding).entityId}>{shortReference((selected as Finding).entityId)}</DetailItem>
     <DetailItem label="Detected">{date((selected as Finding).detectedAt)}</DetailItem>
    </DetailList></DetailSection>
    {(selected as Finding).metadata!=null&&<details className="group rounded-xl border text-xs"><summary className="cursor-pointer px-4 py-3 font-medium text-muted-foreground hover:text-foreground">Technical metadata</summary><pre className="max-h-72 overflow-auto border-t bg-muted/40 px-4 py-3 whitespace-pre-wrap break-words">{JSON.stringify((selected as Finding).metadata,null,2)}</pre></details>}
   </>:<>
    <DetailSection title="Flag"><DetailList>
     <DetailItem label="Scope">{humanizeOperation((selected as Flag).scope)}</DetailItem>
     <DetailItem label="Raised">{date((selected as Flag).createdAt)}</DetailItem>
     {(selected as Flag).vendorId&&<DetailItem label="Vendor" mono copyValue={(selected as Flag).vendorId}>{shortReference((selected as Flag).vendorId)}</DetailItem>}
     {(selected as Flag).orderId&&<DetailItem label="Order" mono copyValue={(selected as Flag).orderId}>{shortReference((selected as Flag).orderId)}</DetailItem>}
     <DetailItem label="Reason" stacked>{(selected as Flag).reason}</DetailItem>
    </DetailList></DetailSection>
   </>}
   <DetailSection title="Resolution note" description={isFinding?"Required to resolve or ignore. Not needed for a repair.":"Required to resolve or dismiss."}>
    <Label htmlFor="exception-note" className="sr-only">Resolution note</Label>
    <Textarea id="exception-note" value={reason} onChange={e=>setReason(e.target.value)} placeholder="What did you check, and why is this the right outcome?"/>
   </DetailSection>
  </DetailSheetBody>}
  {selected&&<DetailSheetFooter>
   {isFinding?<>{repairable&&<Button variant="outline" onClick={()=>setConfirm({item:selected,action:"repair"})}>Run repair</Button>}<Button variant="outline" onClick={()=>setConfirm({item:selected,action:"IGNORED"})}>Ignore</Button><Button onClick={()=>setConfirm({item:selected,action:"RESOLVED"})}>Resolve</Button></>
   :<><Button variant="outline" onClick={()=>setConfirm({item:selected,action:"DISMISSED"})}>Dismiss</Button><Button onClick={()=>setConfirm({item:selected,action:"RESOLVED"})}>Resolve</Button></>}
  </DetailSheetFooter>}
 </DetailSheet>
 <DeleteDialog open={!!confirm} onOpenChange={o=>!o&&setConfirm(null)} title="Confirm financial operation" description={confirm?.action==="repair"?"Run the service’s deterministic repair for this finding? The server will audit the result.":"Record this authorized exception transition with the supplied note?"} itemType="action" variant="warning" isDeleting={saving} onConfirm={async()=>{if(confirm)await mutate(confirm.action,confirm.item)}}/>
 </>;
}
