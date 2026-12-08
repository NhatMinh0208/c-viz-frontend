import React, { useId, useState } from "react";
import CodeMirror, { EditorView } from "@uiw/react-codemirror";
import { cpp } from "@codemirror/lang-cpp";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import interpreter from "c-interpreter";
import { getErrorMessage } from "./utils/utils";

const previewExtensions = [
  cpp(),
  EditorView.contentAttributes.of({
    "aria-label": "Preprocessed source",
    "aria-readonly": "true",
    tabindex: "0",
  }),
];

type PreviewResult = { text: string } | { error: string };

export default function PreprocessorPreview({ source }: { source: string }) {
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<PreviewResult>({ text: "" });

  const showPreview = () => {
    try {
      const { text } = interpreter.preprocess(source);
      setResult({ text });
    } catch (error) {
      setResult({ error: getErrorMessage(error) });
    }
    setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-outline-dark"
        aria-haspopup="dialog"
        onClick={showPreview}
      >
        Preprocess
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        aria-labelledby={titleId}
        fullWidth
        maxWidth="lg"
      >
        <DialogTitle id={titleId}>Preprocessed source</DialogTitle>
        <DialogContent dividers>
          {"error" in result ? (
            <div role="alert" className="alert alert-danger mb-0">
              <strong>Preprocessing failed</strong>
              <pre className="mb-0 mt-2" style={{ whiteSpace: "pre-wrap" }}>
                {result.error}
              </pre>
            </div>
          ) : result.text.trim() === "" ? (
            <p role="status" className="text-body-secondary mb-0">
              Preprocessing produced no text.
            </p>
          ) : (
            <CodeMirror
              value={result.text}
              height="60vh"
              extensions={previewExtensions}
              readOnly
              editable={false}
              basicSetup={{
                highlightActiveLine: false,
                highlightActiveLineGutter: false,
              }}
            />
          )}
        </DialogContent>
        <DialogActions>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setOpen(false)}
          >
            Close
          </button>
        </DialogActions>
      </Dialog>
    </>
  );
}
