import Quiz from "@/components/Quiz";

export default async function Home({ searchParams }: { searchParams: Promise<{ gift?: string }> }) {
  const { gift } = await searchParams;
  return <Quiz giftCode={gift?.slice(0, 20)} />;
}
