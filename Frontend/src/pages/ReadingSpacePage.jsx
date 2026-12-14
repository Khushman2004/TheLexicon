import { useEffect, useState } from "react";
import { ArrowRight, BookOpen } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { libraryApi } from "../api.js";
import { MistakeAwareTextarea } from "../components/MistakeAwareField.jsx";
import { PageLoading, PageTitle, sectionDescription } from "./WorkspaceComponents.jsx";

export default function ReadingSpacePage({ token, library }) {
  const { spaceId } = useParams();
  const navigate = useNavigate();
  const [space, setSpace] = useState(null);
  const [sections, setSections] = useState([]);
  const [progress, setProgress] = useState(null);
  const [savingProgress, setSavingProgress] = useState(false);
  const [progressMessage, setProgressMessage] = useState("");
  const [pending, setPending] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setPending(true);
    setError("");
    async function loadReadingSpace() {
      try {
        const [spaces, sections, progress] = await Promise.all([
          libraryApi.listReadingSpaces(token, library.id),
          libraryApi.listEntries(token, library.id, "all", spaceId),
          libraryApi.getReadingProgress(token, library.id, spaceId),
        ]);
        if (!active) return;
        setSpace(spaces.find((item) => String(item.id) === spaceId) ?? null);
        setSections(sections);
        setProgress(progress);
      } catch (requestError) {
        if (active) setError(requestError.message);
      } finally {
        if (active) setPending(false);
      }
    }
    loadReadingSpace();
    return () => { active = false; };
  }, [token, library.id, spaceId]);

  async function saveProgress(event) {
    event.preventDefault();
    setSavingProgress(true);
    setProgressMessage("");
    setError("");
    try {
      const saved = await libraryApi.updateReadingProgress(token, library.id, spaceId, {
        status: progress.status,
        progressPercent: Number(progress.progressPercent),
        rating: progress.rating === "" || progress.rating === null ? null : Number(progress.rating),
        review: progress.review ?? "",
      });
      setProgress(saved);
      setProgressMessage("Reading progress saved.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingProgress(false);
    }
  }

  return (
    <div className="workspace page-workspace">
      <Link className="back-link" to={`/libraries/${library.id}/reading-spaces`}>← All reading spaces</Link>
      {error && <div className="page-alert" role="alert">{error}</div>}
      <PageTitle eyebrow="READING SPACE" title={space?.title ?? "Reading space"} description={space?.content || "Open a subsection to add the notes for this reading space."} />
      {space?.url && <a className="reading-source-link" href={space.url} target="_blank" rel="noreferrer">Open source ↗</a>}
      {progress && (
        <form className="reading-tracker" onSubmit={saveProgress}>
          <div className="reading-tracker-heading">
            <div><p className="eyebrow">YOUR READING JOURNEY</p><h2>Progress & reflection</h2></div>
            <button className="button button-primary" disabled={savingProgress}>{savingProgress ? "Saving…" : "Save progress"}</button>
          </div>
          <div className="reading-tracker-fields">
            <label>Status
              <select value={progress.status} onChange={(event) => setProgress({ ...progress, status: event.target.value, progressPercent: event.target.value === "COMPLETED" ? 100 : progress.progressPercent })}>
                <option value="TO_READ">Want to read</option>
                <option value="READING">Reading</option>
                <option value="COMPLETED">Completed</option>
                <option value="ON_HOLD">On hold</option>
                <option value="DROPPED">Dropped</option>
              </select>
            </label>
            <label>Progress (%)
              <input type="number" min="0" max="100" value={progress.progressPercent} onChange={(event) => setProgress({ ...progress, progressPercent: event.target.value === "" ? "" : Number(event.target.value) })} />
            </label>
            <label>Rating
              <select value={progress.rating ?? ""} onChange={(event) => setProgress({ ...progress, rating: event.target.value === "" ? null : Number(event.target.value) })}>
                <option value="">Not rated</option>
                {[1, 2, 3, 4, 5].map((rating) => <option value={rating} key={rating}>{rating} / 5</option>)}
              </select>
            </label>
          </div>
          <label className="reading-review-label">Review or reflection
            <MistakeAwareTextarea maxLength="4000" rows="3" value={progress.review ?? ""} onChange={(event) => setProgress({ ...progress, review: event.target.value })} />
          </label>
          {progressMessage && <span className="reading-save-message" role="status">{progressMessage}</span>}
        </form>
      )}
      {pending ? <PageLoading /> : <div className="model-card-grid section-card-grid">
        {sections.map((section) => (
          <button
            className="model-card section-card"
            key={section.id}
            onClick={() => navigate(`/libraries/${library.id}/reading-spaces/${spaceId}/sections/${section.id}`)}
          >
            <span className="model-card-icon"><BookOpen size={22} /></span>
            <strong>{section.title}</strong>
            <span className="model-card-description">{sectionDescription(section.entryType)}</span>
            <span className="model-card-link">Open section <ArrowRight size={14} /></span>
          </button>
        ))}
      </div>}
    </div>
  );
}
