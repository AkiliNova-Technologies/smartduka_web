import { NextResponse } from "next/server";
import { isCronSecretAuthorized } from "@/lib/auth/cron-secret";
import { isExternalCleanupExecutionEnabled, TestDataStorageCleanupService } from "@/services/test-data-storage-cleanup";

export async function POST(request: Request) {
  if (!isCronSecretAuthorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isExternalCleanupExecutionEnabled()) {
    return NextResponse.json({ error: "Automated external cleanup is disabled." }, { status: 503 });
  }
  return NextResponse.json({ success: true, data: await TestDataStorageCleanupService.processPending() });
}
