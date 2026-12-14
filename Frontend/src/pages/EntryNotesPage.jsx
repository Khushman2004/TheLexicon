import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { libraryApi } from "../api.js";
import { MistakeAwareTextarea } from "../components/MistakeAwareField.jsx";
import { PageLoading } from "./WorkspaceComponents.jsx";

const BLOCK_TYPES = ["PARAGRAPH", "HEADING", "BULLET", "CHECKLIST", "QUOTE", "CALLOUT"];

export default function EntryNotesPage({ token, library }) {
  const { entryId } = useParams();
  const [entry, setEntry] = useState(null);
  const [blocks, setBlocks] = useState([]);
  const [revisions, setRevisions] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [templateName, setTemplateName] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [newBlockType, setNewBlockType] = useState("PARAGRAPH");
  const [pending, setPending] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    const [notes, availableTemplates] = await Promise.all([
      libraryApi.getStructuredNotes(token, library.id, entryId),
      libraryApi.listEntryTemplates(token),
    ]);
    setEntry(notes.entry);
    setBlocks(notes.blocks.length ? notes.blocks : notes.entry.content
      ? [{ type: "PARAGRAPH", content: notes.entry.content }]
      : [{ type: "PARAGRAPH", content: "" }]);
    setRevisions(notes.revisions);
    setTemplates(availableTemplates);
  }, [token, library.id, entryId]);

  useEffect(() => {
    let active = true;
    setPending(true);
    setError("");
    refresh()
      .catch((requestError) => active && setError(requestError.message))
      .finally(() => active && setPending(false));
    return () => { active = false; };
  }, [refresh]);

  async function saveNotes(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const notes = await libraryApi.saveStructuredNotes(token, library.id, entryId, blocks);
      setEntry(notes.entry);
      setBlocks(notes.blocks);
      setRevisions(notes.revisions);
      setMessage("Notes saved. A revision snapshot was created.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveTemplate() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const template = await libraryApi.createEntryTemplate(token, templateName, blocks);
      setTemplates((current) => [...current.filter((item) => item.id !== template.id), template]);
      setTemplateName("");
      setMessage("Template saved.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function updateBlock(index, updates) {
    setBlocks((current) => current.map((block, position) => (
      position === index ? { ...block, ...updates } : block
    )));
  }

  function moveBlock(index, direction) {
    setBlocks((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const reordered = [...current];
      [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
      return reordered;
    });
  }

  async function deleteTemplate() {
    if (!templateId) return;
    setBusy(true);
    setError("");
    try {
      await libraryApi.deleteEntryTemplate(token, templateId);
      setTemplates((current) => current.filter((template) => String(template.id) !== templateId));
      setTemplateId("");
      setMessage("Template removed.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  if (pending) return <div className="workspace page-workspace"><PageLoading /></div>;

  return (
    <div className="workspace page-workspace">
      <Link className="back-link" to={`/libraries/${library.id}`}><ArrowLeft size={14} /> Back to library</Link>
      {error && <div className="page-alert" role="alert">{error}</div>}
      {message && <div className="page-success" role="status">{message}</div>}
      <div className="notes-page-heading">
        <div>
          <p className="eyebrow">BLOCK NOTES</p>
          <h1>{entry?.title ?? "Entry notes"}</h1>
          <p>Arrange ideas into focused blocks. Your original entry content remains available in the notes.</p>
        </div>
        <button className="button button-primary" disabled={busy} onClick={saveNotes}><Save size={15} /> Save notes</button>
      </div>

      <div className="notes-template-tools">
        <label htmlFor="note-template">Templates</label>
        <select id="note-template" value={templateId} onChange={(event) => {
          const nextId = event.target.value;
          setTemplateId(nextId);
          const template = templates.find((item) => String(item.id) === nextId);
          if (template) setBlocks(template.blocks);
        }}>
          <option value="">Choose a template</option>
          {templates.map((template) => <option value={template.id} key={template.id}>{template.name}</option>)}
        </select>
        <button className="button button-secondary" disabled={!templateId || busy} onClick={deleteTemplate}><Trash2 size={14} /> Delete template</button>
        <input aria-label="New template name" maxLength="100" placeholder="Name this template" value={templateName} onChange={(event) => setTemplateName(event.target.value)} />
        <button className="button button-secondary" disabled={!templateName.trim() || busy} onClick={saveTemplate}>Save template</button>
      </div>

      <form className="notes-editor" onSubmit={saveNotes}>
        {blocks.map((block, index) => (
          <article className={`note-block note-block-${block.type.toLowerCase()}`} key={`${index}-${block.type}`}>
            <div className="note-block-toolbar">
              <select aria-label={`Block type ${index + 1}`} value={block.type} onChange={(event) => updateBlock(index, { type: event.target.value })}>
                {BLOCK_TYPES.map((type) => <option value={type} key={type}>{type.replace("_", " ").toLowerCase()}</option>)}
              </select>
              <div>
                <button type="button" className="entry-action" title="Move block up" disabled={index === 0} onClick={() => moveBlock(index, -1)}><ArrowUp size={14} /></button>
                <button type="button" className="entry-action" title="Move block down" disabled={index === blocks.length - 1} onClick={() => moveBlock(index, 1)}><ArrowDown size={14} /></button>
                <button type="button" className="entry-action entry-delete" title="Remove block" onClick={() => setBlocks((current) => current.filter((_, position) => position !== index))}><Trash2 size={14} /></button>
              </div>
            </div>
            <MistakeAwareTextarea
              className={`note-content-control note-content-${block.type.toLowerCase()}`}
              aria-label={`${block.type.toLowerCase()} content`}
              maxLength="10000"
              rows={block.type === "HEADING" ? 1 : 3}
              placeholder={block.type === "HEADING" ? "Section heading" : "Write a thought…"}
              value={block.content}
              onChange={(event) => updateBlock(index, { content: event.target.value })}
            />
          </article>
        ))}
        <div className="notes-add-block">
          <select aria-label="New block type" value={newBlockType} onChange={(event) => setNewBlockType(event.target.value)}>
            {BLOCK_TYPES.map((type) => <option value={type} key={type}>{type.replace("_", " ").toLowerCase()}</option>)}
          </select>
          <button type="button" className="button button-secondary" onClick={() => {
            setBlocks((current) => [...current, { type: newBlockType, content: "" }]);
          }}><Plus size={15} /> Add block</button>
        </div>
        <button className="button button-primary notes-save-bottom" disabled={busy}><Save size={15} /> Save notes</button>
      </form>

      <section className="revision-history">
        <h2>Revision history</h2>
        {revisions.length ? revisions.map((revision) => (
          <article key={revision.id}>
            <span>{new Date(revision.createdAt).toLocaleString()}</span>
            <small>Saved by you</small>
          </article>
        )) : <p>No saved revisions yet. Saving notes creates a snapshot you can review here.</p>}
      </section>
    </div>
  );
}
