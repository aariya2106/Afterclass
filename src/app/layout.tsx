import type { Metadata } from "next";
import { Merriweather, Geist } from "next/font/google";
import "./globals.css";
import { StudyTimerProvider } from "@/components/study-timer-provider";
import FloatingTimerWidget from "@/components/floating-timer-widget";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const merriweather = Merriweather({
  subsets: ["latin"],
  weight: ["300", "400", "700", "900"],
  variable: "--font-merriweather",
  display: "swap",
});

export const metadata: Metadata = {
  title: "AfterClass",
  description: "AfterClass application",
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('afterclass.theme');
    var theme = saved === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("font-sans", geist.variable)}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={merriweather.className}>
        <StudyTimerProvider>
          {children}
          <FloatingTimerWidget />
        </StudyTimerProvider>
      </body>
    </html>
  );
}
