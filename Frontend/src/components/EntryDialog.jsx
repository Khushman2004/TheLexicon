import { useEffect, useRef, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { ENTRY_TYPES } from "../catalog.js";
import { libraryApi } from "../api.js";
import { COLLECTION_TEMPLATES } from "../templates/collectionTemplates.js";
import { MistakeAwareInput, MistakeAwareTextarea } from "./MistakeAwareField.jsx";

export default function EntryDialog({
  initialCategory,
  initialEntry,
  parentEntry,
  allowedCategories,
  onClose,
  onSave,
  token,
  collectionModel,
  enableNoteTemplates = false,
  saveLabel = "Save to my library",
}) {
  const [category, setCategory] = useState(initialEntry?.category ?? initialCategory);
  const [title, setTitle] = useState(initialEntry?.title ?? "");
  const [content, setContent] = useState(initialEntry?.content ?? "");
  const [url, setUrl] = useState(initialEntry?.url ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [templates, setTemplates] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templatesError, setTemplatesError] = useState("");
  const titleRef = useRef(null);
  const selectableCategories = allowedCategories
    ? ENTRY_TYPES.filter((item) => allowedCategories.includes(item.id))
    : ENTRY_TYPES;
  const activeCategory = ENTRY_TYPES.find((item) => item.id === category) ?? selectableCategories[0] ?? ENTRY_TYPES[0];
  const Icon = activeCategory.icon;
  const builtInTemplates = (COLLECTION_TEMPLATES[collectionModel] ?? [])
    .filter((template) => !templates.some((saved) => saved.name === template.name))
    .map((template) => ({ ...template, id: `builtin:${template.name}` }));
  const selectableTemplates = [...builtInTemplates, ...templates];
  const selectedTemplate = selectableTemplates.find((template) => String(template.id) === selectedTemplateId);

  useEffect(() => titleRef.current?.focus(), []);

  useEffect(() => {
    if (!enableNoteTemplates || initialEntry) return undefined;
    let active = true;
    setTemplatesLoading(true);
    setTemplatesError("");
    libraryApi.listEntryTemplates(token)
      .then((availableTemplates) => active && setTemplates(availableTemplates))
      .catch((requestError) => active && setTemplatesError(requestError.message))
      .finally(() => active && setTemplatesLoading(false));
    return () => { active = false; };
  }, [enableNoteTemplates, Boolean(initialEntry), token]);

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const details = {
      title: title.trim(),
      content: content.trim() || null,
      url: url.trim() || null,
    };
    if (!initialEntry && parentEntry) details.parentEntryId = parentEntry.id;
    try {
      await onSave(category, details, selectedTemplate?.blocks);
      onClose();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog-card entry-dialog" role="dialog" aria-modal="true" aria-labelledby="entry-dialog-title">
        <button className="icon-button dialog-close" onClick={onClose} aria-label="Close dialog">
          <X size={18} />
        </button>
        <div className={`dialog-type-icon type-${activeCategory.color}`}><Icon size={20} /></div>
        <div className="dialog-stamp">{initialEntry ? "A SMALL EDIT" : "ADD TO YOUR COLLECTION"}</div>
        <h2 id="entry-dialog-title">{initialEntry ? "Tend to a detail." : `Save a ${activeCategory.label.toLowerCase()}.`}</h2>
        <p>
          {parentEntry
            ? `Tucked inside “${parentEntry.title}”.`
            : "Capture the detail before it slips away."}
        </p>
        <form onSubmit={handleSubmit}>
          {!initialEntry && (
            <label>
              This is a
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                {selectableCategories.map((item) => (
                  <option value={item.id} key={item.id}>{item.label}</option>
                ))}
              </select>
            </label>
          )}
          {enableNoteTemplates && !initialEntry && (
            <label>
              Starter notes <span className="optional-label">OPTIONAL</span>
              <select
                value={selectedTemplateId}
                onChange={(event) => setSelectedTemplateId(event.target.value)}
              >
                <option value="">{templatesLoading ? "Loading templates…" : "Start without a template"}</option>
                {builtInTemplates.length > 0 && (
                  <optgroup label="Starter templates for this collection">
                    {builtInTemplates.map((template) => (
                      <option value={template.id} key={template.id}>{template.name}</option>
                    ))}
                  </optgroup>
                )}
                {templates.length > 0 && (
                  <optgroup label="Your saved templates">
                    {templates.map((template) => (
                      <option value={template.id} key={template.id}>{template.name}</option>
                    ))}
                  </optgroup>
                )}
              </select>
              {templatesError
                ? <span className="template-help template-error">Couldn’t load your saved templates: {templatesError}</span>
                : selectedTemplate
                  ? <span className="template-help">These note blocks will be added to the new entry.</span>
                  : templatesLoading
                    ? <span className="template-help">Loading your saved templates…</span>
                  : !templatesLoading && selectableTemplates.length === 0
                    ? <span className="template-help">Add starter templates from a collection, or create one in an entry’s notes.</span>
                    : null}
            </label>
          )}
          <label>
            {category === "word" ? "The word" : category === "book" ? "Book title" : "Title"}
            <MistakeAwareInput
              ref={titleRef}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={category === "word" ? "e.g. petrichor" : "Give it a name"}
              maxLength={255}
              required
            />
          </label>
          <label>
            {category === "word" ? "Meaning or note" : "A note to remember"}
            <MistakeAwareTextarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder={category === "word" ? "What does it mean? Where did you find it?" : "A definition, a thought, a few lines…"}
              maxLength={10000}
              rows={4}
            />
          </label>
          <label>
            A link <span className="optional-label">OPTIONAL</span>
            <input
              type="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://"
              maxLength={2048}
            />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary dialog-submit" disabled={busy}>
            {busy ? "Saving…" : initialEntry ? "Save changes" : saveLabel}
            {!busy && <ArrowRight size={16} />}
          </button>
        </form>
      </section>
    </div>
  );
}
