"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";

const DEFAULT_API_URL = "http://localhost:8090/api/language-and-tools";
const DEFAULT_TOKEN =
  "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4NzA0YTQ4ZS04N2IwLTQzNGItYTY4MC1lOTI4YzVlZjdmNWIiLCJ1c2VySWQiOiI4NzA0YTQ4ZS04N2IwLTQzNGItYTY4MC1lOTI4YzVlZjdmNWIiLCJyb2xlSWQiOiJiNDBkOWYwZS0yNTc5LTRmZTgtOGNjMy03ZDE3ODczYTQ4NzgiLCJpYXQiOjE3NjUyMDQ3MTQsImV4cCI6MTc2NTIwNzcxNH0.hj0KRf6yTQuDM2fczWgKgg6OaN5377PrVeziPq5VrFE";

const DESCRIPTION_LIMIT = 200;
const IS_TEST_MODE = import.meta.env.MODE === "test";

type ApiIcon = {
  iconId?: string | null;
  iconUrl?: string | null;
};

type ExistingIcon = {
  id: string;
  url: string;
};

type PendingIcon = {
  id: string;
  preview: string;
  file: File;
};

type FeedbackState = { type: "success" | "error"; message: string } | null;

type FetchOptions = {
  quiet?: boolean;
};

const normalizeAssetUrl = (url?: string | null) => {
  if (!url) return "";
  return url.trim();
};

const getRandomId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const mapApiIcons = (items?: ApiIcon[]): ExistingIcon[] => {
  if (!Array.isArray(items)) return [];

  return items
    .filter((item) => item?.iconUrl)
    .map((item) => ({
      id: item?.iconId ? String(item.iconId) : getRandomId(),
      url: normalizeAssetUrl(item?.iconUrl),
    }));
};

const createPendingIcon = (file: File): PendingIcon => ({
  id: getRandomId(),
  preview: URL.createObjectURL(file),
  file,
});

export default function LanguageToolsEditor() {
  const storedApi = typeof window !== "undefined" ? localStorage.getItem("apiUrl") : null;
  const storedToken = typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const [apiUrl, setApiUrl] = useState(storedApi || DEFAULT_API_URL);
  const [token, setToken] = useState(storedToken || DEFAULT_TOKEN);
  const [showToken, setShowToken] = useState(false);

  const [title, setTitle] = useState("Language We Use");
  const [description, setDescription] = useState(
    "Thousands of programming languages - often classified as imperative, functional, logic, or object-oriented - have been developed for a wide variety of uses."
  );
  const [isPublished, setIsPublished] = useState(true);
  const [existingIcons, setExistingIcons] = useState<ExistingIcon[]>([]);
  const [pendingIcon, setPendingIcon] = useState<PendingIcon | null>(null);
  const [deletedIconIds, deleteIconsByIds] = useState<string[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const statusMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!statusMenuOpen) return;

    const handleClick = (event: MouseEvent) => {
      if (!statusMenuRef.current) return;
      if (!statusMenuRef.current.contains(event.target as Node)) {
        setStatusMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [statusMenuOpen]);

  const clearPendingIcon = useCallback(() => {
    setPendingIcon((prev) => {
      if (prev?.preview) {
        URL.revokeObjectURL(prev.preview);
      }
      return null;
    });
  }, []);

  const buildAuthHeader = () => {
    const trimmed = token.trim();
    return trimmed.startsWith("Bearer ") ? trimmed : `Bearer ${trimmed}`;
  };

  const fetchData = useCallback(
    async ({ quiet }: FetchOptions = {}) => {
      const trimmedToken = token.trim();
      if (!trimmedToken) {
        if (!quiet) {
          setFeedback({ type: "error", message: "Add a bearer token to fetch content." });
        }
        return;
      }

      setIsLoading(true);
      if (!quiet) {
        setFeedback(null);
      }

      try {
        const res = await axios.get(apiUrl, {
          headers: { Authorization: buildAuthHeader() },
        });

        const payload = res.data?.data || res.data || {};
        setTitle(payload.title || "Language We Use");
        setDescription(payload.description || "");
        setIsPublished(Boolean(payload.isPublished));
        setExistingIcons(mapApiIcons(payload.icons));
        clearPendingIcon();
        deleteIconsByIds([]);

        if (!quiet) {
          setFeedback({ type: "success", message: "Content loaded" });
        }
      } catch (error) {
        console.error("Failed to load language data", error);
        setFeedback({ type: "error", message: "Failed to fetch content" });
      } finally {
        setIsLoading(false);
      }
    },
    [apiUrl, token, clearPendingIcon]
  );

  useEffect(() => {
    if (typeof window === "undefined" || IS_TEST_MODE) return;
    if (!token.trim()) return;
    fetchData({ quiet: true }).catch(() => {
      /* handled inside */
    });
  }, [fetchData, token]);

  const handleIconUpload = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;

    setPendingIcon((prev) => {
      if (prev?.preview) {
        URL.revokeObjectURL(prev.preview);
      }
      return createPendingIcon(file);
    });
  };

  const deleteExistingIcon = (id: string) => {
    setExistingIcons((prev) => prev.filter((icon) => icon.id !== id));
    deleteIconsByIds((prev) => {
      if (prev.includes(id)) return prev;
      return [...prev, id];
    });
  };

  const resetForm = () => {
    setTitle("Language We Use");
    setDescription(
      "Thousands of programming languages - often classified as imperative, functional, logic, or object-oriented - have been developed for a wide variety of uses."
    );
    setIsPublished(true);
    setExistingIcons([]);
    clearPendingIcon();
    deleteIconsByIds([]);
    setFeedback(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(null);
    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("title", title);
      formData.append("description", description);
      formData.append("isPublished", String(isPublished));

      deletedIconIds.forEach((id) => {
        formData.append("deleteIconsByIds[]", id);
      });
      if (pendingIcon) {
        formData.append("icons", pendingIcon.file);
      }

      await axios.post(apiUrl, formData, {
        headers: {
          Authorization: buildAuthHeader(),
          "Content-Type": "multipart/form-data",
        },
      });

      setFeedback({ type: "success", message: "Language content saved" });
      clearPendingIcon();
      await fetchData({ quiet: true });
    } catch (error) {
      console.error("Failed to save language data", error);
      setFeedback({ type: "error", message: "Unable to save content" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const statusLabel = isPublished ? "Published" : "Draft";

  return (
    <div className="min-h-screen bg-gradient-to-bl from-slate-100 via-white to-slate-50 pb-20">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <label htmlFor="api-url" className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              API URL
            </label>
            <input
              id="api-url"
              type="text"
              value={apiUrl}
              placeholder="http://localhost:8090/api/language-and-tools"
              onChange={(event) => {
                const value = event.target.value;
                setApiUrl(value);
                if (typeof window !== "undefined") {
                  localStorage.setItem("apiUrl", value);
                }
              }}
              className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-2 text-sm"
            />
            <p className="mt-2 text-xs text-gray-500">Update this if your CMS runs on a different host or path.</p>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <label htmlFor="api-token" className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Bearer Token
            </label>
            <div className="relative mt-2">
              <input
                id="api-token"
                type={showToken ? "text" : "password"}
                value={token}
                placeholder="Paste your JWT here"
                onChange={(event) => {
                  const value = event.target.value;
                  setToken(value);
                  if (typeof window !== "undefined") {
                    localStorage.setItem("token", value);
                  }
                }}
                className="w-full rounded-xl border border-gray-200 px-4 py-2 pr-12 text-sm"
              />
              <button type="button" onClick={() => setShowToken((prev) => !prev)} className="absolute inset-y-0 right-3 flex items-center text-lg">
                {showToken ? "🙈" : "👁️"}
              </button>
            </div>
            <p className="mt-2 text-xs text-gray-500">Make sure this token has permission to fetch and save Language & Tools.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          <section className="rounded-3xl border border-indigo-100 bg-white shadow-xl shadow-indigo-100/40">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-100 px-8 pb-6 pt-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-indigo-400">Language Library</p>
                <h1 className="mt-2 text-3xl font-semibold text-gray-900">{title || "Language We Use"}</h1>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => fetchData()}
                  disabled={isLoading}
                  className="rounded-full border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-600 transition hover:border-indigo-200 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLoading ? "Loading..." : "Fetch Latest"}
                </button>

                <div className="flex gap-1 rounded-full border border-gray-200 p-1">
                  {[
                    { label: "Night", icon: "🌙" },
                    { label: "Day", icon: "☀️" },
                  ].map((item) => (
                    <button key={item.label} type="button" className="rounded-full px-3 py-1 text-lg">
                      <span aria-hidden>{item.icon}</span>
                      <span className="sr-only">{item.label} mode</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3 rounded-full border border-gray-100 bg-gray-50 px-4 py-2">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">Mr. Brown</p>
                    <p className="text-xs text-gray-500">Admin</p>
                  </div>
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">MB</div>
                </div>

                <div className="relative" ref={statusMenuRef}>
                  <button
                    type="button"
                    onClick={() => setStatusMenuOpen((prev) => !prev)}
                    className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold ${isPublished ? "border-green-200 bg-green-50 text-green-700" : "border-amber-200 bg-amber-50 text-amber-700"
                      }`}
                  >
                    {statusLabel}
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="h-4 w-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
                    </svg>
                  </button>
                  {statusMenuOpen && (
                    <div className="absolute right-0 z-20 mt-2 w-40 rounded-2xl border border-gray-100 bg-white shadow-xl">
                      {[
                        { label: "Published", value: true },
                        { label: "Draft", value: false },
                      ].map((option) => (
                        <button
                          key={option.label}
                          type="button"
                          onClick={() => {
                            setIsPublished(option.value);
                            setStatusMenuOpen(false);
                          }}
                          className="block w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50"
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-8 px-8 py-8">
              {feedback && (
                <div
                  className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${feedback.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-rose-200 bg-rose-50 text-rose-700"
                    }`}
                >
                  {feedback.message}
                </div>
              )}

              <div className="grid gap-6">
                <div>
                  <label htmlFor="language-title" className="text-sm font-semibold text-gray-700">
                    Title
                  </label>
                  <input
                    id="language-title"
                    type="text"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-gray-200 px-4 py-3 text-gray-900 shadow-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="language-description" className="text-sm font-semibold text-gray-700">
                      Description
                    </label>
                    <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-600">
                      {description.length}/{DESCRIPTION_LIMIT}
                    </span>
                  </div>
                  <textarea
                    id="language-description"
                    maxLength={DESCRIPTION_LIMIT}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    className="mt-2 h-32 w-full resize-none rounded-3xl border border-gray-200 bg-gray-50 px-4 py-3 text-gray-900 shadow-inner focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="icon-upload" className="text-sm font-semibold text-gray-700">
                  Contract (PNG or JPG)
                </label>
                <div className="mt-3 rounded-3xl border-2 border-dashed border-gray-200 bg-gray-50 p-6 text-center text-gray-500">
                  <input
                    id="icon-upload"
                    type="file"
                    accept="image/png,image/jpeg"
                    className="hidden"
                    onChange={(event) => {
                      handleIconUpload(event.target.files);
                      event.target.value = "";
                    }}
                  />
                  {pendingIcon ? (
                    <div className="flex flex-col items-center gap-4">
                      <img src={pendingIcon.preview} alt="Pending icon preview" className="h-32 w-32 rounded-2xl object-contain" />
                      <div className="flex flex-wrap items-center justify-center gap-3 text-sm font-semibold">
                        <label htmlFor="icon-upload" className="cursor-pointer rounded-xl border border-indigo-500 px-4 py-2 text-indigo-600">
                          Replace
                        </label>
                        <button type="button" onClick={clearPendingIcon} className="rounded-xl border border-transparent px-4 py-2 text-rose-600">
                          Remove
                        </button>
                      </div>
                      <p className="text-xs font-semibold text-indigo-600">1 new icon ready to be saved.</p>
                    </div>
                  ) : (
                    <label htmlFor="icon-upload" className="flex cursor-pointer flex-col items-center gap-3">
                      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-3xl text-indigo-500 shadow">
                        <span aria-hidden>📄</span>
                      </div>
                      <p className="text-sm">
                        Drag and drop file or <span className="font-semibold text-indigo-600">Choose File</span> to Upload
                      </p>
                      <span className="inline-flex rounded-xl border border-indigo-500 px-6 py-2 text-sm font-semibold text-indigo-600">Upload</span>
                    </label>
                  )}
                </div>
              </div>

              <div>
                <div className="mb-4">
                  <h2 className="text-lg font-semibold text-gray-900">Language Icons</h2>
                  <p className="text-sm text-gray-500">Uploaded icons appear below. Delete any card to remove it before saving.</p>
                </div>

                {existingIcons.length === 0 && !pendingIcon ? (
                  <p className="rounded-2xl border border-dashed border-gray-200 bg-white px-6 py-10 text-center text-sm text-gray-500">
                    No icons yet. Upload PNG or JPG assets using the field above.
                  </p>
                ) : (
                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {existingIcons.map((icon) => (
                      <div key={icon.id} className="relative rounded-3xl border border-gray-200 bg-gray-50 p-5 text-center shadow-sm">
                        <button
                          type="button"
                          onClick={() => deleteExistingIcon(icon.id)}
                          className="absolute left-4 top-4 rounded-full bg-white p-2 text-rose-600 shadow-sm"
                          aria-label="Delete icon"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.6} stroke="currentColor" className="h-4 w-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                          </svg>
                        </button>
                        {icon.url ? (
                          <img src={icon.url} alt="Language icon" className="mx-auto h-20 w-20 object-contain" />
                        ) : (
                          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-white text-3xl text-gray-400">🧱</div>
                        )}
                      </div>
                    ))}

                  </div>
                )}

                {deletedIconIds.length > 0 && (
                  <p className="mt-4 text-xs font-semibold text-rose-500">
                    {deletedIconIds.length} icon{deletedIconIds.length === 1 ? "" : "s"} will be removed when you save.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-4 border-t border-gray-100 px-8 py-6">
              <button
                type="button"
                onClick={resetForm}
                className="rounded-2xl border border-gray-300 px-6 py-3 text-sm font-semibold text-gray-600 hover:text-gray-900"
              >
                Reset
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-2xl bg-gradient-to-r from-indigo-500 to-indigo-600 px-8 py-3 text-sm font-semibold text-white shadow disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </section>
        </form>
      </div>
    </div>
  );
}
