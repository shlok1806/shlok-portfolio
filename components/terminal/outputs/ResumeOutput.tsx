import { PROFILE } from "@/lib/content";
import { EducationOutput } from "./EducationOutput";
import { ExperienceOutput } from "./ExperienceOutput";
import { ProjectsOutput } from "./ProjectsOutput";
import { SkillsOutput } from "./SkillsOutput";
import { ContactLinks } from "@/components/ContactLinks";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <p className="border-b border-border pb-1 font-bold text-accent-ink">{title}</p>
      {children}
    </div>
  );
}

export function ResumeOutput() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-accent-ink text-head font-bold">{PROFILE.name}</p>
        <ContactLinks />
      </div>
      <Section title="Education"><EducationOutput /></Section>
      <Section title="Experience"><ExperienceOutput /></Section>
      <Section title="Projects"><ProjectsOutput /></Section>
      <Section title="Skills"><SkillsOutput /></Section>
    </div>
  );
}
