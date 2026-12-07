import { ArrowRight, Feather, FileText, Settings2 } from "lucide-react";

export function WorkspaceEntryCard({
  entry,
  category,
  onOpen,
  onNotes,
  onEdit,
  onDelete,
  deleting = false,
  attribution,
}) {
  const Icon = category.icon;
  const isReadingSpace = ["BOOK", "PAPER", "ARTICLE"].includes(entry.entryType);
  return (
    <article
      className={`entry-card ${isReadingSpace ? "entry-container" : ""}`}
      onClick={isReadingSpace ? onOpen : undefined}
    >
      <div className="entry-card-top">
        <span className={`entry-type type-${category.color}`}>
          <Icon size={14} />
          {category.label}
        </span>
        <div className="entry-actions">
          {onNotes && (
            <button
              className="entry-action"
              onClick={(event) => {
                event.stopPropagation();
                onNotes();
              }}
              aria-label={`Open notes for ${entry.title}`}
              title="Structured notes"
            >
              <FileText size={15} />
            </button>
          )}
          {onEdit && (
            <button
              className="entry-action"
              onClick={(event) => {
                event.stopPropagation();
                onEdit();
              }}
              aria-label={`Edit ${entry.title}`}
              title="Edit"
            >
              <Settings2 size={15} />
            </button>
          )}
          {onDelete && (
            <button
              className="entry-action entry-delete"
              disabled={deleting}
              onClick={(event) => {
                event.stopPropagation();
                if (window.confirm(`Remove “${entry.title}”?`)) onDelete();
              }}
              aria-label={deleting ? `Removing ${entry.title}` : `Delete ${entry.title}`}
              title={deleting ? "Removing…" : "Delete"}
            >
              {deleting ? "…" : "×"}
            </button>
          )}
        </div>
      </div>
      <h3>{entry.title}</h3>
      {entry.content ? (
        <p className="entry-excerpt">{entry.content}</p>
      ) : (
        <p className="entry-excerpt entry-placeholder">
          A little space for your notes.
        </p>
      )}
      {attribution && <small className="entry-attribution">{attribution}</small>}
      <div className="entry-card-bottom">
        {entry.url ? (
          <a
            href={entry.url}
            target="_blank"
            rel="noreferrer"
            onClick={(event) => event.stopPropagation()}
          >
            OPEN SOURCE <ArrowRight size={12} />
          </a>
        ) : (
          <span>{isReadingSpace ? "OPEN READING SPACE" : "JUST ADDED"}</span>
        )}
        {isReadingSpace && (
          <ArrowRight className="entry-open-chevron" size={17} />
        )}
      </div>
    </article>
  );
}

export function PageTitle({ eyebrow, title, description }) {
  return (
    <div className="page-title-block">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
  );
}

export function PageLoading() {
  return (
    <div className="page-loading">
      <span className="loading-spinner" /> Loading your page…
    </div>
  );
}

export function EmptyPage({ title, description }) {
  return (
    <div className="empty-shelf page-empty">
      <div className="empty-shelf-icon">
        <Feather size={24} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}

export function sectionDescription(type) {
  if (type === "WORDS_SECTION")
    return "Words and their meanings from this reading.";
  if (type === "PHRASES_SECTION") return "Phrases and idioms you want to keep.";
  return "Your theories and custom interpretations.";
}
