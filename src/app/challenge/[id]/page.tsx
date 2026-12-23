import { notFound } from "next/navigation";
import { getAllChallenges, getChallengeById } from "@/domain/challenge-registry";
import { ChallengeExperience } from "@/components/challenge-experience";

export function generateStaticParams() {
  return getAllChallenges().map((challenge) => ({ id: challenge.id }));
}

export default async function ChallengePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const challenge = getChallengeById(id);

  if (!challenge) {
    notFound();
  }

  return <ChallengeExperience challenge={challenge} />;
}
