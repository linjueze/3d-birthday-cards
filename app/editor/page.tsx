import type { Metadata } from "next";
import { Suspense } from "react";
import Editor from "@/components/Editor";

export const metadata: Metadata = { title: "制作贺卡" };

export default function EditorPage() {
  return (
    <Suspense fallback={
      <main className="editor-loading" role="status">
        <span className="studio-spinner" aria-hidden="true" /> 正在打开贺卡工作台…
      </main>
    }>
      <Editor />
    </Suspense>
  );
}
