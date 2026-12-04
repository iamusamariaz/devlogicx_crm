import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data: file } = await supabase
    .from("files")
    .select("storage_path, mime_type, name")
    .eq("id", id)
    .maybeSingle();
  if (!file) return NextResponse.json({ error: "File not found" }, { status: 404 });

  const { data: signed, error } = await supabase.storage
    .from("crm-files")
    .createSignedUrl(file.storage_path, 60, {
      download: file.name,
    });
  if (error || !signed) return NextResponse.json({ error: "Could not generate download link" }, { status: 500 });

  return NextResponse.redirect(signed.signedUrl);
}
