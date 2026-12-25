const COMMANDS = [
  { cmd: "projects",    desc: "List projects" },
  { cmd: "resume",      desc: "Print the resume" },
  { cmd: "experience",  desc: "Work history" },
  { cmd: "skills",      desc: "Technical skills" },
  { cmd: "education",   desc: "Degree and coursework" },
  { cmd: "contact",     desc: "Email, GitHub, LinkedIn" },
  { cmd: "whoami",      desc: "About me" },
  { cmd: "games",       desc: "List /usr/games" },
  { cmd: "play <game>", desc: "Start a game" },
  { cmd: "ls",          desc: "List files" },
  { cmd: "cat <file>",  desc: "Print a file" },
  { cmd: "man <cmd>",   desc: "Manual page for a command" },
  { cmd: "sysinfo",     desc: "School, GPA and languages" },
  { cmd: "top",         desc: "My jobs and projects, with dates" },
  { cmd: "audio",       desc: "Play music" },
  { cmd: "open github", desc: "Open GitHub profile" },
  { cmd: "clear",       desc: "Clear the screen" },
  { cmd: "sound <on|off>", desc: "Toggle keyboard sounds" },
  { cmd: "exit",        desc: "Close this terminal" },
];

export function HelpOutput() {
  return (
    <div className="space-y-1">
      {COMMANDS.map(({ cmd, desc }) => (
        <div key={cmd} className="flex flex-wrap items-baseline gap-x-4 text-ui">
          <span className="text-accent-ink font-bold w-[16ch] shrink-0">{cmd}</span>
          <span className="text-faint">{desc}</span>
        </div>
      ))}
    </div>
  );
}
