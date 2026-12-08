import React, { useId, useMemo } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { Decoration, EditorView } from "@codemirror/view";
import { cpp } from "@codemirror/lang-cpp";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import { ExecutionSource, SourceRange } from "./utils/executionSource";

export type SourceTab = "source" | "execution";

interface SourceEditorProps {
  source: string;
  onChange: (source: string) => void;
  execution: ExecutionSource | null;
  tab: SourceTab;
  onTabChange: (tab: SourceTab) => void;
  highlight: SourceRange | null;
}

const sourceExtensions = [
  cpp(),
  EditorView.contentAttributes.of({ "aria-label": "Source" }),
];
const executionExtensions = [
  cpp(),
  EditorView.contentAttributes.of({
    "aria-label": "Execution source",
    "aria-readonly": "true",
    tabindex: "0",
  }),
];

export default function SourceEditor({
  source,
  onChange,
  execution,
  tab,
  onTabChange,
  highlight,
}: SourceEditorProps) {
  const id = useId();
  const extensions = useMemo(
    () => [
      ...executionExtensions,
      EditorView.decorations.of(
        highlight
          ? Decoration.set([
              Decoration.mark({ class: "code-highlight" }).range(
                highlight.from,
                highlight.to,
              ),
            ])
          : Decoration.none,
      ),
    ],
    [highlight],
  );

  return (
    <>
      <Tabs
        value={tab}
        onChange={(_, value: SourceTab) => onTabChange(value)}
        aria-label="Source views"
      >
        <Tab
          label="Source"
          value="source"
          id={`${id}-source-tab`}
          aria-controls={`${id}-source`}
        />
        <Tab
          label="Execution source"
          value="execution"
          disabled={!execution}
          id={`${id}-execution-tab`}
          aria-controls={`${id}-execution`}
        />
      </Tabs>
      <div
        role="tabpanel"
        id={`${id}-source`}
        aria-labelledby={`${id}-source-tab`}
        hidden={tab !== "source"}
      >
        <CodeMirror
          value={source}
          height="500px"
          extensions={sourceExtensions}
          onChange={onChange}
        />
      </div>
      <div
        role="tabpanel"
        id={`${id}-execution`}
        aria-labelledby={`${id}-execution-tab`}
        hidden={tab !== "execution"}
      >
        {execution && (
          <>
            <p className="small text-secondary my-2">
              Text parsed for this run. Control positions refer to this view.
            </p>
            <CodeMirror
              key={execution.text}
              value={execution.text}
              height="500px"
              extensions={extensions}
              readOnly
              editable={false}
            />
          </>
        )}
      </div>
      {execution && source !== execution.original && (
        <p className="small text-secondary my-2" role="status">
          Source has changed. Run again to update the recorded execution.
        </p>
      )}
    </>
  );
}
