import { QuestDetail } from "../../../components/QuestDetail";

export default async function QuestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <QuestDetail id={Number(id)} />;
}
