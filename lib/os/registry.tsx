import type { AppProps } from "./types";
import type { IconName } from "./icons";
import { ResumeApp } from "@/components/os/apps/ResumeApp";
import { ExperienceApp } from "@/components/os/apps/ExperienceApp";
import { ProjectsApp, ProjectApp } from "@/components/os/apps/ProjectsApp";
import { SysInfoApp } from "@/components/os/apps/SysInfoApp";
import { SkillsApp, EducationApp, ContactApp } from "@/components/os/apps/MiscApps";
import { XtermApp } from "@/components/os/apps/XtermApp";
import { TopApp } from "@/components/os/apps/TopApp";
import { GamesApp, GameApp } from "@/components/os/apps/GamesApp";
import { MusicApp } from "@/components/os/apps/MusicApp";
import { XclockApp } from "@/components/os/apps/XclockApp";
import { ShortcutsApp } from "@/components/os/apps/ShortcutsApp";
import { GitLogApp } from "@/components/os/apps/GitLogApp";

export interface AppDef {
  id: string;
  /** window title and menu entry */
  title: string;
  /** the object drawn on the desktop and in the menus */
  icon: IconName;
  w: number;
  h: number;
  /** on a phone it opens this high over the photo instead of filling the screen */
  card?: number;
  Component: (props: AppProps) => React.ReactNode;
  /** downloads instead of opening a window */
  download?: string;
  /** on the desktop, in this order */
  onDesktop?: boolean;
  /** in the applications menu */
  inMenu?: boolean;
}

export const APPS: AppDef[] = [
  {
    id: "xterm",
    title: "xterm",
    icon: "terminal",
    // as wide as the longest line of whoami and as high as whoami and ls
    w: 736,
    h: 522,
    card: 520,
    Component: XtermApp,
    onDesktop: true,
    inMenu: true,
  },
  {
    id: "resume",
    title: "Resume",
    icon: "document",
    w: 800,
    h: 700,
    Component: ResumeApp,
    onDesktop: true,
    inMenu: true,
  },
  {
    id: "resume-pdf",
    title: "Resume PDF",
    icon: "download",
    w: 0,
    h: 0,
    download: "/shlok_thakkar_resume.pdf",
    Component: () => null,
    onDesktop: true,
    inMenu: true,
  },
  {
    id: "projects",
    title: "Projects",
    icon: "folder",
    w: 780,
    h: 660,
    Component: ProjectsApp,
    onDesktop: true,
    inMenu: true,
  },
  {
    id: "experience",
    title: "Experience",
    icon: "log",
    w: 780,
    h: 660,
    Component: ExperienceApp,
    onDesktop: true,
    inMenu: true,
  },
  {
    id: "sysinfo",
    title: "About",
    icon: "monitor",
    // as high as its text
    w: 720,
    h: 396,
    Component: SysInfoApp,
    onDesktop: true,
    inMenu: true,
  },
  {
    id: "contact",
    title: "Contact",
    icon: "envelope",
    w: 620,
    h: 372,
    Component: ContactApp,
    onDesktop: true,
    inMenu: true,
  },
  {
    id: "games",
    title: "Games",
    icon: "invader",
    w: 760,
    h: 640,
    Component: GamesApp,
    onDesktop: true,
    inMenu: true,
  },
  {
    id: "audio",
    title: "Music",
    icon: "note",
    w: 640,
    h: 600,
    Component: MusicApp,
    inMenu: true,
  },
  {
    id: "top",
    title: "Activity",
    icon: "bars",
    // as high as its list
    w: 680,
    h: 632,
    Component: TopApp,
    inMenu: true,
  },
  {
    id: "skills",
    title: "Skills",
    icon: "braces",
    w: 760,
    h: 640,
    Component: SkillsApp,
    inMenu: true,
  },
  {
    id: "education",
    title: "Education",
    icon: "book",
    w: 680,
    h: 700,
    Component: EducationApp,
    inMenu: true,
  },
  {
    id: "xclock",
    title: "Clock",
    icon: "clock",
    w: 360,
    h: 460,
    Component: XclockApp,
    inMenu: true,
  },
  {
    id: "gitlog",
    title: "Latest commits",
    icon: "commit",
    w: 860,
    h: 640,
    Component: GitLogApp,
    inMenu: true,
  },
  {
    id: "shortcuts",
    title: "shortcuts",
    icon: "question",
    w: 600,
    h: 660,
    Component: ShortcutsApp,
    inMenu: true,
  },
  // Opened by a file manager, never directly
  {
    id: "project",
    title: "project",
    icon: "folder",
    w: 760,
    h: 640,
    Component: ProjectApp,
  },
  {
    id: "game",
    title: "game",
    icon: "invader",
    w: 560,
    h: 540,
    Component: GameApp,
  },
];

export const appById = (id: string) => APPS.find((a) => a.id === id);
export const DESKTOP_APPS = APPS.filter((a) => a.onDesktop);
export const MENU_APPS = APPS.filter((a) => a.inMenu);
