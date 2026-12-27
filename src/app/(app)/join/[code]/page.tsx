import { JoinScreen } from "@/features/groups";
import { inviteMetadata } from "@/shared/lib/site";

export const metadata = inviteMetadata;

export default async function Page({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return <JoinScreen code={(await params).code} />;
}
