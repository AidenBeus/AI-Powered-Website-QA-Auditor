import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Website QA Auditor",
  description: "Automated website quality checks with evidence-based guidance.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
