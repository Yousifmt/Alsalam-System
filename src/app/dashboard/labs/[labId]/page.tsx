import { redirect } from "next/navigation";

/** Labs now open on their own page: /lab/[labId]. */
export default async function OldLabRoute({ params }: { params: Promise<{ labId: string }> }) {
  const { labId } = await params;
  redirect(`/lab/${labId}`);
}
