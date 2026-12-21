import { auth } from "@clerk/nextjs/server";
import { getWordById } from "@/server/notion/queries";
import { EditCardForm } from "../../_components/EditCardForm";

export default async function EditCard({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await auth.protect();

  const { id } = await params;
  const word = await getWordById(id);

  return <EditCardForm wordData={word} />;
}
