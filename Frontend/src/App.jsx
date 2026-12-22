import { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  Home,
  BookMarked,
  Bell,
  Check,
  Compass,
  Users,
  ChevronDown,
  ChevronRight,
  Feather,
  LogOut,
  MessageCircle,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  PenLine,
  UserRound,
  Sparkles,
  X,
} from "lucide-react";
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { ApiError, authApi, libraryApi, networkApi } from "./api.js";
import { MODEL_PAGES } from "./catalog.js";
import { MistakeContext } from "./ai/MistakeContext.jsx";
import AuthPage from "./components/AuthPage.jsx";
import EntryDialog from "./components/EntryDialog.jsx";
import LibraryDialog from "./components/LibraryDialog.jsx";
import LibrariesPage, { HomePage } from "./pages/LibrariesPage.jsx";
import LibraryHomePage from "./pages/LibraryHomePage.jsx";
import ModelPage from "./pages/ModelPage.jsx";
import ReadingSpacePage from "./pages/ReadingSpacePage.jsx";
import ReadingSpaceSectionPage from "./pages/ReadingSpaceSectionPage.jsx";
import PublicLibrariesPage from "./pages/PublicLibrariesPage.jsx";
import PublicLibraryPage from "./pages/PublicLibraryPage.jsx";
import NetworkPage from "./pages/NetworkPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import SavedLibrariesPage from "./pages/SavedLibrariesPage.jsx";
import LibraryInvitePage from "./pages/LibraryInvitePage.jsx";
import ChatPage from "./pages/ChatPage.jsx";
import ConnectionsPage from "./pages/ConnectionsPage.jsx";
import NotificationsPage from "./pages/NotificationsPage.jsx";
import CommunityPage from "./pages/CommunityPage.jsx";
import LearningPage from "./pages/LearningPage.jsx";
import PublishingPage from "./pages/PublishingPage.jsx";
import PracticePage from "./pages/PracticePage.jsx";
import EntryNotesPage from "./pages/EntryNotesPage.jsx";
import WelcomePage from "./pages/WelcomePage.jsx";

const TOKEN_KEY = "the-lexicon-token";
const SIDEBAR_COLLAPSED_KEY = "the-lexicon-sidebar-collapsed";

export default function App() {
  return (
    <BrowserRouter>
      <AppSession />
    </BrowserRouter>
  );
}

function AppSession() {
  const navigate = useNavigate();
  const location = useLocation();
  const locationRef = useRef(location);
  locationRef.current = location;
  const libraryMenuRef = useRef(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [authPending, setAuthPending] = useState(true);
  const [onboardingBusy, setOnboardingBusy] = useState(false);
  const [libraries, setLibraries] = useState([]);
  const [loadingLibraries, setLoadingLibraries] = useState(false);
  const [pageError, setPageError] = useState("");
  const [dialog, setDialog] = useState(null);
  const [toast, setToast] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true",
  );
  const [libraryMenuOpen, setLibraryMenuOpen] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [mistakeLibraryContext, setMistakeLibraryContext] = useState({ entries: [], libraryName: "" });
  const libraryId = location.pathname.match(/^\/libraries\/(\d+)/)?.[1] ?? null;
  const activeLibrary = libraries.find((library) => String(library.id) === libraryId) ?? null;

  const clearSession = useCallback((returnToCurrentRoute = true) => {
    const currentLocation = locationRef.current;
    const currentPath = `${currentLocation.pathname}${currentLocation.search}`;
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setLibraries([]);
    setMistakeLibraryContext({ entries: [], libraryName: "" });
    setPageError("");
    setDialog(null);
    navigate("/login", {
      replace: true,
      state: returnToCurrentRoute && currentPath !== "/login" ? { from: currentPath } : null,
    });
  }, [navigate]);

  useEffect(() => {
    if (!token) {
      setAuthPending(false);
      return undefined;
    }

    let active = true;
    authApi.me(token)
      .then(({ user: currentUser }) => active && setUser(currentUser))
      .catch((error) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) clearSession();
        else setPageError(error.message);
      })
      .finally(() => active && setAuthPending(false));

    return () => { active = false; };
  }, [token, clearSession]);

  useEffect(() => {
    if (!token || !user) return undefined;
    let active = true;
    setLoadingLibraries(true);
    libraryApi.list(token)
      .then(({ libraries: result }) => {
        if (!active) return;
        setLibraries(result);
        setPageError("");
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) clearSession();
        else setPageError(error.message);
      })
      .finally(() => active && setLoadingLibraries(false));
    return () => { active = false; };
  }, [token, user, clearSession]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!token) {
      setUnreadNotifications(0);
      return undefined;
    }

    let active = true;
    const refreshUnreadCount = async () => {
      try {
        const result = await networkApi.getNotifications(token);
        if (active) setUnreadNotifications(result.unreadCount);
      } catch (error) {
        if (active) console.error("Could not refresh notification count:", error);
      }
    };

    refreshUnreadCount();
    const interval = window.setInterval(refreshUnreadCount, 30000);
    window.addEventListener("focus", refreshUnreadCount);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshUnreadCount);
    };
  }, [token, location.pathname]);

  useEffect(() => {
    setLibraryMenuOpen(false);
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!libraryMenuOpen) return undefined;
    function handlePointerDown(event) {
      if (libraryMenuRef.current && !libraryMenuRef.current.contains(event.target)) {
        setLibraryMenuOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") setLibraryMenuOpen(false);
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [libraryMenuOpen]);

  async function handleAuthenticate(mode, details) {
    const result = mode === "register"
      ? await authApi.register(details)
      : await authApi.login(details);
    localStorage.setItem(TOKEN_KEY, result.token);
    setToken(result.token);
    setUser(result.user);
    setPageError("");
    const returnPath = location.state?.from
      || (location.pathname !== "/" && location.pathname !== "/login"
        ? `${location.pathname}${location.search}`
        : "/home");
    navigate(mode === "register" ? "/welcome" : returnPath, {
      replace: true,
      state: mode === "register" ? { next: returnPath } : null,
    });
  }

  async function handleCompleteOnboarding(plan) {
    setPageError("");
    setOnboardingBusy(true);
    try {
      if (plan) localStorage.setItem("lexicon.plan." + user.id, JSON.stringify(plan));
      const result = user.onboardingCompletedAt ? user : await authApi.completeOnboarding(token);
      setUser((current) => ({ ...current, onboardingCompletedAt: result.onboardingCompletedAt }));
      navigate(location.state?.next || "/home", { replace: true });
    } catch (error) {
      setPageError(error.message);
    } finally {
      setOnboardingBusy(false);
    }
  }

  async function handleLogout() {
    try {
      await authApi.logout(token);
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) setToast(error.message);
    } finally {
      clearSession(false);
    }
  }

  async function handleCreateLibrary(name) {
    const { library } = await libraryApi.create(token, name);
    setLibraries((current) => [...current, library]);
    setDialog(null);
    navigate(`/libraries/${library.id}`);
    setToast(`“${library.name}” is ready for new discoveries.`);
  }

  async function handleRenameLibrary(name) {
    if (!activeLibrary) return;
    const { library } = await libraryApi.rename(token, activeLibrary.id, name);
    setLibraries((current) => current.map((item) => item.id === library.id ? library : item));
    setDialog(null);
    setToast("Library name updated.");
  }

  async function handleUpdateLibraryVisibility(isPublic) {
    if (!activeLibrary) return;
    const { library } = await libraryApi.updateLibrary(token, activeLibrary.id, { isPublic });
    setLibraries((current) => current.map((item) => item.id === library.id ? library : item));
    setToast(isPublic ? "Library shared with signed-in readers." : "Library made private.");
  }

  async function handleUpdateModelVisibility(modelKey, isPublic) {
    if (!activeLibrary) throw new Error("Choose a library before changing model visibility.");
    const model = await libraryApi.updateModelVisibility(token, activeLibrary.id, modelKey, isPublic);
    setToast(isPublic ? "Model shared with signed-in readers." : "Model made private.");
    return model;
  }

  async function handleSaveEntry(entryCategory, body, noteTemplateBlocks) {
    if (!activeLibrary) throw new Error("Choose a library before saving an entry.");
    if (dialog?.entry) {
      await libraryApi.updateEntry(token, activeLibrary.id, entryCategory, dialog.entry.id, body);
      setToast("Your changes have been saved.");
    } else {
      const { entry } = await libraryApi.createEntry(token, activeLibrary.id, entryCategory, body);
      if (noteTemplateBlocks?.length) {
        const blocks = [
          ...(body.content ? [{ type: "PARAGRAPH", content: body.content }] : []),
          ...noteTemplateBlocks,
        ];
        try {
          await libraryApi.saveStructuredNotes(token, activeLibrary.id, entry.id, blocks);
        } catch (notesError) {
          setToast(`${entryCategory.replace("-", " ")} added, but its starter notes could not be saved: ${notesError.message}`);
          setDialog(null);
          setRefreshKey((current) => current + 1);
          return;
        }
      }
      setToast(`${entryCategory.replace("-", " ")} added${noteTemplateBlocks?.length ? " with starter notes" : ""}.`);
    }
    setDialog(null);
    setRefreshKey((current) => current + 1);
  }

  async function handleDeleteEntry(entry) {
    if (!activeLibrary) return;
    try {
      await libraryApi.deleteEntry(token, activeLibrary.id, entry.category, entry.id);
      setToast("Entry removed from your library.");
      setRefreshKey((current) => current + 1);
    } catch (error) {
      setToast(error.message);
    }
  }

  if (authPending) {
    return <div className="loading-screen"><div className="loading-mark"><Feather size={22} /></div><span>Opening your little corner…</span></div>;
  }
  if (!token || !user) return <AuthPage onAuthenticate={handleAuthenticate} />;

  const firstName = user.fullName?.trim().split(/\s+/)[0] || user.username;
  const currentSectionLabel = activeLibrary?.name ?? (
    location.pathname === "/home" ? "Today" : location.pathname === "/welcome" ? "Study plan" :
    location.pathname.startsWith("/community") ? "Community"
      : location.pathname.startsWith("/discover") ? "Discover"
        : location.pathname === "/saved" ? "Saved shelves"
          : location.pathname.startsWith("/notifications") ? "Notifications"
            : location.pathname.startsWith("/messages") ? "Messages"
              : location.pathname === "/network" ? "People & libraries"
                : location.pathname.startsWith("/profile") ? "Your profile"
                  : location.pathname.startsWith("/learning") ? "Flashcards"
                    : location.pathname.startsWith("/practice") ? "AI Tutor"
                      : location.pathname.startsWith("/publish") ? "Publishing"
                : "Your libraries"
  );

  function toggleSidebarCollapsed() {
    setSidebarCollapsed((current) => {
      const next = !current;
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      return next;
    });
  }

  return (
    <MistakeContext.Provider value={{
      ...mistakeLibraryContext,
      setLibraryContext: (entries, libraryName) => setMistakeLibraryContext({ entries, libraryName }),
    }}>
    <div className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      {mobileNavOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-mark"><Feather size={19} /></div>
          <div><span>Lexicon</span></div>
          <button
            className="icon-button sidebar-collapse-button"
            onClick={toggleSidebarCollapsed}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <PanelLeftClose size={17} />
          </button>
          <button className="icon-button mobile-close" onClick={() => setMobileNavOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>

        <nav className="sidebar-section social-nav primary-links" aria-label="Main">
          {[
            ["/home", "Home", Home, ["/home", "/welcome"]],
            ["/libraries", "Library", Archive, ["/libraries", "/saved"]],
            ["/practice", "AI Tutor", Sparkles, ["/practice", "/learning"]],
            ["/discover", "Explore", Compass, ["/discover", "/network", "/community", "/publish", "/connections", "/profiles"]],
            ["/profile", "Profile", UserRound, ["/profile"]],
          ].map(([path, label, Icon, routes]) => {
            const selected = routes.some(route => location.pathname === route || location.pathname.startsWith(route + "/"));
            return <Link key={path} className={selected ? "category-nav-item selected" : "category-nav-item"}
              aria-current={selected ? "location" : undefined} to={path} onClick={() => setMobileNavOpen(false)}>
              <Icon size={18}/>{label}
            </Link>;
          })}
        </nav>

        {activeLibrary && (
          <div className="sidebar-section model-sidebar-section">
            <span className="sidebar-label">LIBRARY SECTIONS</span>
            <nav className="category-nav" aria-label="Library collections">
              {MODEL_PAGES.map((model) => {
                const Icon = model.icon;
                return (
                  <Link
                    className={`category-nav-item ${location.pathname.includes(`/libraries/${activeLibrary.id}/${model.id}`) ? "selected" : ""}`}
                    key={model.id}
                    to={`/libraries/${activeLibrary.id}/${model.id}`}
                    onClick={() => setMobileNavOpen(false)}
                  >
                    <Icon size={16} strokeWidth={1.8} />
                    <span>{model.label}</span>
                    <ChevronRight className="nav-chevron" size={14} />
                  </Link>
                );
              })}
            </nav>
          </div>
        )}

        <div className="sidebar-user">
          <div className="avatar">{(firstName[0] ?? "L").toUpperCase()}</div>
          <div className="user-copy"><strong>{firstName}</strong></div>
          <button className="sign-out-button" onClick={handleLogout}><LogOut size={15} /> Sign out</button>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button sidebar-toggle-button"
              onClick={toggleSidebarCollapsed}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
            <button className="icon-button mobile-menu" onClick={() => setMobileNavOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
            <div className="breadcrumb">
              <Link to="/home">Home</Link><ChevronRight size={13} />
              <strong>{currentSectionLabel}</strong>
            </div>
          </div>

          <nav className="topbar-nav" aria-label="Primary sections">
            <Link className="topbar-nav-item" to="/messages" title="Messages" aria-label="Messages"><MessageCircle size={18}/></Link>
            <div className="topbar-dropdown" ref={libraryMenuRef}>
              <button
                type="button"
                className={`topbar-nav-item topbar-dropdown-trigger ${location.pathname.startsWith("/libraries") || libraryMenuOpen ? "selected" : ""}`}
                aria-expanded={libraryMenuOpen}
                aria-haspopup="menu"
                onClick={() => setLibraryMenuOpen((current) => !current)}
              >
                <BookMarked size={15} />
                <span className="topbar-library-label">{activeLibrary ? activeLibrary.name : "Libraries"}</span>
                <ChevronDown size={13} className={`topbar-chevron ${libraryMenuOpen ? "open" : ""}`} />
              </button>
              {libraryMenuOpen && (
                <div className="topbar-dropdown-menu" role="menu">
                  <Link
                    className={`topbar-dropdown-item ${location.pathname === "/libraries" ? "selected" : ""}`}
                    to="/libraries"
                    role="menuitem"
                    onClick={() => setLibraryMenuOpen(false)}
                  >
                    <BookMarked size={14} />
                    <span>All libraries</span>
                  </Link>
                  <div className="topbar-dropdown-divider" />
                  <div className="topbar-dropdown-list">
                    {libraries.map((library, index) => (
                      <Link
                        className={`topbar-dropdown-item ${activeLibrary?.id === library.id ? "selected" : ""}`}
                        key={library.id}
                        to={`/libraries/${library.id}`}
                        role="menuitem"
                        onClick={() => setLibraryMenuOpen(false)}
                      >
                        <span className={`library-bookmark bookmark-${index % 4}`}><BookMarked size={14} /></span>
                        <span className="topbar-dropdown-name">{library.name}</span>
                        {activeLibrary?.id === library.id && <span className="nav-active-dot" />}
                      </Link>
                    ))}
                    {!loadingLibraries && libraries.length === 0 && (
                      <div className="topbar-dropdown-empty">No libraries yet.</div>
                    )}
                  </div>
                  <div className="topbar-dropdown-divider" />
                  <button
                    type="button"
                    className="topbar-dropdown-item topbar-dropdown-action"
                    role="menuitem"
                    onClick={() => {
                      setLibraryMenuOpen(false);
                      setDialog({ type: "library" });
                    }}
                  >
                    <Plus size={14} />
                    <span>New library</span>
                  </button>
                </div>
              )}
            </div>



            <Link
              className={`topbar-nav-item topbar-notification-item ${location.pathname.startsWith("/notifications") ? "selected" : ""}`}
              to="/notifications"
              aria-label="Notifications"
              title="Notifications"
            >
              <Bell size={15} />
              <span className="topbar-nav-label">Notifications</span>
              {unreadNotifications > 0 && (
                <span className="notification-badge topbar-notification-badge">
                  {unreadNotifications > 99 ? "99+" : unreadNotifications}
                </span>
              )}
            </Link>
          </nav>

          <div className="topbar-right">
            <Link className="topbar-avatar" to="/profile" aria-label="Your profile">{(firstName[0] ?? "L").toUpperCase()}</Link>
          </div>
        </header>

        {pageError && (
          <div className="page-alert" role="alert">
            <span>{pageError}</span>
            <button onClick={() => setRefreshKey((current) => current + 1)}>Try again</button>
          </div>
        )}

        {["/discover", "/network", "/community", "/publish"].some(path => location.pathname.startsWith(path)) &&
          <nav className="journey-links" aria-label="Explore">
            {[[Compass, "/discover", "Libraries"], [Users, "/network", "People"], [MessageCircle, "/community", "Communities"], [PenLine, "/publish", "Publishing"]].map(([Icon, path, title]) =>
              <Link key={path} to={path} aria-current={location.pathname.startsWith(path) ? "page" : undefined}><Icon size={16}/>{title}</Link>)}
          </nav>}
        {["/practice", "/learning"].includes(location.pathname) &&
          <nav className="journey-links" aria-label="Learn">
            <Link to="/practice" aria-current={location.pathname === "/practice" ? "page" : undefined}>Practice</Link>
            <Link to="/learning" aria-current={location.pathname === "/learning" ? "page" : undefined}>Flashcards</Link>
          </nav>}
        <Routes>
          <Route path="/home" element={<HomePage key={user.id} userId={user.id} firstName={firstName} token={token}
            libraries={libraries} loading={loadingLibraries} onLibraryCreated={library => setLibraries(current => [...current, library])}/>} />
          <Route path="/libraries" element={<LibrariesPage libraries={libraries} loading={loadingLibraries} onCreate={() => setDialog({ type: "library" })} />} />
          <Route path="/welcome" element={<WelcomePage userId={user.id} onComplete={handleCompleteOnboarding} busy={onboardingBusy} />} />
          <Route path="/community" element={<CommunityPage token={token} currentUser={user} />} />
          <Route path="/community/:communityId" element={<CommunityPage token={token} currentUser={user} />} />
          <Route path="/network" element={<NetworkPage token={token} />} />
          <Route path="/notifications" element={<NotificationsPage token={token} onUnreadCountChange={setUnreadNotifications} />} />
          <Route path="/saved" element={<SavedLibrariesPage token={token} />} />
          <Route path="/profile" element={<ProfilePage token={token} currentUserId={user.id} onProfileUpdated={(profile) => setUser((current) => ({ ...current, ...profile }))} />} />
          <Route path="/learning" element={<LearningPage token={token} />} />
          <Route path="/practice" element={<PracticePage key={location.search} userId={user.id} token={token} />} />
          <Route path="/publish" element={<PublishingPage token={token} />} />
          <Route path="/profiles/:userId" element={<ProfilePage token={token} currentUserId={user.id} onProfileUpdated={(profile) => setUser((current) => ({ ...current, ...profile }))} />} />
          <Route path="/connections/:userId/:direction" element={<ConnectionsPage token={token} currentUserId={user.id} />} />
          <Route path="/share/:shareToken" element={<LibraryInvitePage token={token} />} />
          <Route path="/messages/new/:recipientId" element={<ChatPage token={token} currentUserId={user.id} />} />
          <Route path="/messages/:conversationId?" element={<ChatPage token={token} currentUserId={user.id} />} />
          <Route path="/discover" element={<PublicLibrariesPage token={token} />} />
          <Route path="/discover/:libraryId/:modelKey?" element={<PublicLibraryPage token={token} />} />
          <Route path="/shared/:libraryId/:modelKey?" element={<PublicLibraryPage token={token} accessType="shared" />} />
          <Route path="/libraries/:libraryId" element={activeLibrary ? (
            <LibraryHomePage
              token={token}
              library={activeLibrary}
              onRename={() => setDialog({ type: "rename-library", name: activeLibrary.name })}
              onUpdateLibraryVisibility={handleUpdateLibraryVisibility}
              onUpdateModelVisibility={handleUpdateModelVisibility}
            />
          ) : <PageLoading loading={loadingLibraries} />} />
          <Route
            path="/libraries/:libraryId/:modelId/:typeRoute?"
            element={activeLibrary ? (
              <ModelPage
                token={token}
                library={activeLibrary}
                refreshKey={refreshKey}
                onAdd={(category, allowedCategories, modelId) => setDialog({ type: "entry", category, allowedCategories, modelId })}
                onEdit={(entry) => setDialog({ type: "entry", category: entry.category, entry })}
                onDelete={handleDeleteEntry}
              />
            ) : <PageLoading loading={loadingLibraries} />}
          />
          <Route
            path="/libraries/:libraryId/reading-spaces/:spaceId/sections/:sectionId"
            element={activeLibrary ? (
              <ReadingSpaceSectionPage
                token={token}
                library={activeLibrary}
                refreshKey={refreshKey}
                onAdd={(category, parentEntry, allowedCategories) => setDialog({
                  type: "entry",
                  category,
                  parentEntry,
                  allowedCategories,
                  modelId: "reading-spaces",
                })}
                onEdit={(entry) => setDialog({ type: "entry", category: entry.category, entry })}
                onDelete={handleDeleteEntry}
              />
            ) : <PageLoading loading={loadingLibraries} />}
          />
          <Route
            path="/libraries/:libraryId/entries/:entryId/notes"
            element={activeLibrary ? <EntryNotesPage token={token} library={activeLibrary} /> : <PageLoading loading={loadingLibraries} />}
          />
          <Route
            path="/libraries/:libraryId/reading-spaces/:spaceId/details"
            element={activeLibrary ? <ReadingSpacePage token={token} library={activeLibrary} /> : <PageLoading loading={loadingLibraries} />}
          />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
      </main>

      {dialog?.type === "library" && (
        <LibraryDialog onClose={() => setDialog(null)} onSave={handleCreateLibrary} />
      )}
      {dialog?.type === "rename-library" && activeLibrary && (
        <LibraryDialog initialName={dialog.name} intent="rename" onClose={() => setDialog(null)} onSave={handleRenameLibrary} />
      )}
      {dialog?.type === "entry" && activeLibrary && (
        <EntryDialog
          key={`${dialog.entry?.id ?? "new"}-${dialog.category}`}
          initialCategory={dialog.category ?? "word"}
          initialEntry={dialog.entry}
          parentEntry={dialog.parentEntry ?? null}
          allowedCategories={dialog.allowedCategories}
          token={token}
          collectionModel={dialog.modelId}
          enableNoteTemplates
          onClose={() => setDialog(null)}
          onSave={handleSaveEntry}
        />
      )}
      {toast && <div className="toast-message" role="status"><Check size={16} />{toast}</div>}
    </div>
    </MistakeContext.Provider>
  );
}

function PageLoading({ loading }) {
  return <div className="page-loading">{loading ? "Opening your library…" : "This library is not available."}</div>;
}
