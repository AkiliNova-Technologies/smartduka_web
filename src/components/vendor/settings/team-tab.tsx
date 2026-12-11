"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useVendorEntitlement } from "@/hooks/use-vendor-entitlement";
import { ResourceUsage } from "@/components/vendor/resource-usage";
import { useVendorTeam } from "@/hooks/use-vendor-team";
import type { VendorTeamMutation } from "@/lib/vendor-team-client";

const roles = ["ADMIN", "MANAGER", "STAFF", "ACCOUNTANT"];


export function TeamTab() {
  const access = useVendorEntitlement();
  const { members, staff, loadError, saving, mutate: applyChange } = useVendorTeam();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("MANAGER");
  const [mutationError, setMutationError] = useState("");
  const error = mutationError || loadError || "";
  const mutate = async (input: VendorTeamMutation) => {
    setMutationError("");
    const failure = await applyChange(input);
    if (failure) return setMutationError(failure);
    setEmail("");
  };
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Shop team</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Owners can delegate day-to-day operations to existing Mezora users.
          Ownership and payouts remain protected.
        </p>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <section className="rounded-2xl border bg-card p-5">
        <h3 className="font-medium">Add team member</h3>
        {access.entitlement && <div className="mt-3"><ResourceUsage compact resource="STAFF_ACCOUNTS" entitlement={access.entitlement} /></div>}
        {staff && <p className="mt-1 text-sm text-muted-foreground">{staff.used} of {staff.limit} staff seats used{staff.state === "TRIAL" ? " · Free trial" : ""}</p>}
        {staff?.state === "LIMITED" && <p className="mt-3 text-sm text-muted-foreground">Subscription required. Existing team members remain active, but adding new members requires an active plan. <Link className="text-primary underline" href="/vendor/subscription">View plans</Link></p>}
        {staff && !staff.canAdd && staff.state !== "LIMITED" && <p className="mt-3 text-sm text-muted-foreground">You&apos;ve reached your current staff limit. <Link className="text-primary underline" href="/vendor/subscription">View plans</Link></p>}
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_10rem_auto]">
          <Input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="member@example.com"
            className="h-10 rounded-full border bg-background px-3 text-sm"
          />
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger aria-label="Role" className="min-h-10 w-full rounded-full text-sm pl-4">
              <SelectValue placeholder="Select role" />
            </SelectTrigger>
            <SelectContent className="p-2">
              {roles.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            disabled={saving || !email || staff?.canAdd === false}
            onClick={() => void mutate({ email, role })}
            className="rounded-full px-4 h-10">
            {staff?.canAdd === false ? "Staff limit reached" : "Add member"}
          </Button>
        </div>
      </section>
      <section className="overflow-hidden rounded-2xl border bg-card">
        <div className="border-b p-4">
          <h3 className="font-medium">Current team</h3>
        </div>
        {members.length ? (
          members.map((member) => (
            <div
              key={member.id}
              className="flex flex-wrap items-center gap-3 border-b p-4 last:border-0">
              <div className="min-w-48 flex-1">
                <p className="font-medium">{member.name}</p>
                <p className="text-xs text-muted-foreground">
                  {member.email}
                  {member.phone
                    ? " · " + member.phone
                    : " · No phone number"} · {member.status}
                </p>
              </div>
              {member.vendorRole === "OWNER" ? (
                <span className="text-sm font-medium">Owner</span>
              ) : (
                <>
                  <select
                    value={member.vendorRole}
                    onChange={(event) =>
                      void mutate({
                        action: "change-role",
                        memberId: member.id,
                        role: event.target.value,
                      })
                    }
                    className="h-9 rounded-md border bg-background px-2 text-sm">
                    {roles.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={saving}
                    onClick={() =>
                      void mutate({ action: "remove", memberId: member.id })
                    }>
                    Remove
                  </Button>
                </>
              )}
            </div>
          ))
        ) : (
          <p className="p-8 text-center text-sm text-muted-foreground">
            No team members yet.
          </p>
        )}
      </section>
    </div>
  );
}
