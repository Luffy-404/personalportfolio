import { technologies } from "../data/tech-stack";
import { ScrollReveal } from "./ScrollReveal";

export function TechStack() {
  return <section className="tech-stack" aria-labelledby="tech-stack-title">
    <div className="tech-atmosphere" aria-hidden="true" />
    <div className="tech-content">
      <ScrollReveal><p className="tech-kicker">Tools I Use to Build</p></ScrollReveal>
      <ScrollReveal variant="mask"><h2 id="tech-stack-title">Tech Stack</h2></ScrollReveal>
      <ScrollReveal delay={.08}><p className="tech-summary">I build modern, scalable web applications with clean architecture, thoughtful interfaces, and reliable backend systems.</p></ScrollReveal>
      <ScrollReveal variant="group" amount={.05}><div className="tech-constellation" role="list" aria-label="Technology stack">
        {technologies.map(({ name, group, icon: Icon, color }) => <div key={name} className={`tech-tile tech-${group.toLowerCase().replaceAll(" ", "-").replace("&", "and")}`} role="listitem"><Icon aria-hidden="true" style={{ color }} /><span>{name}</span></div>)}
      </div></ScrollReveal>
    </div>
  </section>;
}
