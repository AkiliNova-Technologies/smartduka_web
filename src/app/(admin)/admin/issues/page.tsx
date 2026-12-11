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
import { DetailFootnote, DetailHero, DetailItem, DetailList, DetailSection, DetailSheet, DetailSheetBody, DetailSheetFooter, DetailSheetHeader } from "@/components/detail-sheet";
import { Textarea } from "@/components/ui/textarea";
import { DeleteDialog } from "@/components/alert-dialog";
import { shortReference } from "@/lib/admin-operations";
import { useAdminCustomerIssues } from "@/hooks/use-admin-finance";
import type { CustomerIssue, CustomerIssueKind } from "@/lib/admin-finance-client";

type Issue = CustomerIssue;
type Tab = CustomerIssueKind;
const date = (v?: string) => v ? new Intl.DateTimeFormat("en-UG", { day:"numeric", month:"short", year:"numeric" }).format(new Date(v)) : "—";
const money = (v: string|number|undefined, c?: string) => v == null ? "—" : new Intl.NumberFormat("en-UG", { style:"currency", currency:c || "UGX", maximumFractionDigits:2 }).format(Number(v));
const Badge = ({value}:{value:string}) => <StatusBadge status={value} />;

export default function AdminIssuesPage() {
  const [tab, setTab] = React.useState<Tab>("returns");
  const { records, loading, error, refresh: load, update } = useAdminCustomerIssues();
  const [selected, setSelected] = React.useState<Issue|null>(null); const [confirm, setConfirm] = React.useState<{item:Issue; action:string}|null>(null); const [reason,setReason]=React.useState(""); const [saving,setSaving]=React.useState(false);
  const mutate=async(item:Issue,action:string)=>{ setSaving(true); try { await update(tab,item.id,action,reason); toast.success("Customer issue updated."); setConfirm(null); setSelected(null); setReason(""); } catch(e){toast.error(e instanceof Error?e.message:"Action could not be completed.");} finally {setSaving(false);} };
  const columns=React.useMemo<ColumnDef<Issue>[]>(()=> [
    {accessorKey:"id",header:"Reference",cell:({row})=><button className="font-mono text-xs text-muted-foreground hover:text-foreground" onClick={()=>setSelected(row.original)} title={row.original.id}>{shortReference(row.original.id)}</button>},
    {accessorKey:"reason",header:"Reason",cell:({row})=><button className="max-w-[260px] truncate text-left font-medium hover:text-primary" onClick={()=>setSelected(row.original)}>{row.original.reason || "No reason supplied"}</button>},
    {accessorKey:"subOrderId",header:"Sub-order",cell:({row})=><span className="font-mono text-xs text-muted-foreground" title={row.original.subOrderId}>{shortReference(row.original.subOrderId)}</span>},
    {accessorKey:"amount",header:"Amount",cell:({row})=>tab==="refunds"?money(row.original.amount,row.original.currency): row.original.items?.reduce((n,x)=>n+x.quantity,0) ?? "—"},
    {accessorKey:"status",header:"Status",cell:({row})=><Badge value={row.original.status}/>},
    {accessorKey:"createdAt",header:"Opened",cell:({row})=>date(row.original.createdAt || row.original.openedAt)},
    {id:"action",header:"",cell:({row})=> <DataTableRowActions actions={[{id:"review",label:"Review issue",icon:Eye,onSelect:()=>setSelected(row.original)}]}/>},
  ],[tab]);
  const list=records[tab];
  const action = selected && (tab === "returns" && selected.status === "REQUESTED" ? {label:"Approve return",value:"approve"} : tab === "refunds" && selected.status === "REQUESTED" ? {label:"Approve refund",value:"approve"} : tab === "disputes" && selected.status === "OPEN" ? {label:"Start review",value:"UNDER_REVIEW"} : tab === "disputes" && selected.status === "UNDER_REVIEW" ? {label:"Resolve for vendor",value:"RESOLVED_VENDOR"} : null);
  return <><div className="space-y-6 p-4 md:p-6"><div><h1 className="text-2xl font-semibold tracking-tight">Customer issues</h1><p className="mt-1 text-sm text-muted-foreground">Review real return, refund, and dispute records. Financial processing remains server-controlled.</p></div>{error?<div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm text-rose-700"><p>{error}</p><Button variant="outline" size="sm" className="mt-3" onClick={()=>void load()}>Try again</Button></div>:<DataTable columns={columns} data={list} getRowId={(r)=>r.id} isLoading={loading} renderTabs={<div className="flex flex-wrap gap-2" role="tablist" aria-label="Customer issue types">{(["returns","refunds","disputes"] as Tab[]).map(key=><Button key={key} variant={tab===key?"default":"outline"} size="sm" className="rounded-lg capitalize" role="tab" aria-selected={tab===key} onClick={()=>setTab(key)}>{key} <span className="ml-1 opacity-70">{records[key].length}</span></Button>)}</div>}/>}</div>
  <DetailSheet open={!!selected} onOpenChange={(open)=>!open&&setSelected(null)}>
    <DetailSheetHeader eyebrow={tab === "returns" ? "Return request" : tab === "refunds" ? "Refund request" : "Dispute"} title={selected?.reason || "No reason supplied"} description={selected ? <span className="font-mono text-xs">{selected.id}</span> : undefined} badges={selected && <Badge value={selected.status}/>}/>
    {selected && <DetailSheetBody>
      {tab==="refunds" && <DetailHero label="Authoritative amount" value={money(selected.amount,selected.currency)} meta="Provider settlement is not triggered from this screen."/>}
      <DetailSection title="Details">
        <DetailList>
          <DetailItem label="Sub-order" mono copyValue={selected.subOrderId}>{shortReference(selected.subOrderId)}</DetailItem>
          {selected.orderId && <DetailItem label="Order" mono copyValue={selected.orderId}>{shortReference(selected.orderId)}</DetailItem>}
          <DetailItem label="Opened">{date(selected.createdAt || selected.openedAt)}</DetailItem>
          {tab==="returns" && <DetailItem label="Items">{String(selected.items?.reduce((n,x)=>n+x.quantity,0) ?? "—")}</DetailItem>}
          <DetailItem label="Customer's reason" stacked>{selected.reason}</DetailItem>
        </DetailList>
      </DetailSection>
      {tab==="refunds"&&selected.status==="REQUESTED"&&<DetailSection title="Rejection reason" description="Required only if you reject this refund. The customer can see it.">
        <Label htmlFor="refund-rejection-reason" className="sr-only">Rejection reason</Label>
        <Textarea id="refund-rejection-reason" value={reason} onChange={e=>setReason(e.target.value)} placeholder="Explain why the refund is rejected"/>
      </DetailSection>}
      <DetailFootnote>Only state transitions currently supported by the authorized service are available here.</DetailFootnote>
    </DetailSheetBody>}
    {selected && <DetailSheetFooter>
      {!action && !(tab==="refunds"&&selected.status==="REQUESTED") && <Button variant="outline" onClick={()=>setSelected(null)}>Close</Button>}
      {tab==="refunds"&&selected.status==="REQUESTED"&&<Button variant="outline" onClick={()=>setConfirm({item:selected,action:"reject"})}>Reject refund</Button>}
      {action&&<Button onClick={()=>setConfirm({item:selected,action:action.value})}>{action.label}</Button>}
    </DetailSheetFooter>}
  </DetailSheet>
  <DeleteDialog open={!!confirm} onOpenChange={(open)=>!open&&setConfirm(null)} title="Confirm operational action" description={confirm?.action==="approve"?"Approve this refund? Provider settlement is not triggered from this screen.":"Apply this authorized issue transition?"} itemType="action" variant="warning" isDeleting={saving} onConfirm={async()=>{if(confirm){if(confirm.action==="reject"&&!reason.trim()){toast.error("A rejection reason is required.");return;} await mutate(confirm.item,confirm.action);}}}/>
  </>;
}
