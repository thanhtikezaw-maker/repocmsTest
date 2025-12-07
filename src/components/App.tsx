"use client";
import React, { useState } from "react";
import axios from "axios";

const DEFAULT_API_URL = "http://localhost:8090/api/about-us";
const DEFAULT_TOKEN =
  "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4NjZjNDM3Yi1kZmQxLTRiYjEtYTU5Ny1iM2YxZjNkYTc0NzAiLCJ1c2VySWQiOiI4NjZjNDM3Yi1kZmQxLTRiYjEtYTU5Ny1iM2YxZjNkYTc0NzAiLCJyb2xlSWQiOiIwM2JiZDliMi04YjdiLTRhNWUtOWRjNS01YjQ0NGI4MWI5MmEiLCJpYXQiOjE3NjUxMTMxNzEsImV4cCI6MTc2NTExNjE3MX0.HD7UpDN32oCgfydysOkvdQm4JT312VkBDLEHXMMf7n4";

const ABOUT_DESCRIPTION_LIMIT = 200;
const HIGHLIGHT_DESCRIPTION_LIMIT = 200;

type UploadValue = {
  url: string;
  preview: string;
  file: File | null;
};

type AboutInfo = {
  title: string;
  subtitle: string;
  description: string;
  photo: UploadValue;
};

type HighlightKey = "mission" | "vision" | "passion";

type HighlightSection = {
  key: HighlightKey;
  label: string;
  heading: string;
  description: string;
  icon: UploadValue;
};

type AboutResponse = {
  title?: string | null;
  subtitle?: string | null;
  description?: string | null;
  photoUrl?: string | null;
  missionHeading?: string | null;
  missionDescription?: string | null;
  missionIconUrl?: string | null;
  visionHeading?: string | null;
  visionDescription?: string | null;
  visionIconUrl?: string | null;
  passionHeading?: string | null;
  passionDescription?: string | null;
  passionIconUrl?: string | null;
};

type HighlightMeta = {
  key: HighlightKey;
  label: string;
  headingField: keyof AboutResponse;
  descriptionField: keyof AboutResponse;
  iconUrlField: keyof AboutResponse;
  iconFileField: string;
};

const previewUrl = (url?: string | null) => (url && url.trim().length ? url : "");

const normalizeAssetUrl = (url?: string | null) => {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  const [pathWithoutQuery] = trimmed.split("?");
  const tail = pathWithoutQuery.split("/").pop() || "";

  if (tail.includes("%3A")) {
    try {
      const decoded = decodeURIComponent(tail);
      if (decoded.startsWith("http")) {
        return decoded;
      }
    } catch {
      // fall back to the original
    }
  }

  return pathWithoutQuery;
};

const createUploadValue = (url?: string | null): UploadValue => ({
  url: normalizeAssetUrl(url),
  preview: previewUrl(url),
  file: null,
});

const createInitialAbout = (): AboutInfo => ({
  title: "",
  subtitle: "",
  description: "",
  photo: createUploadValue(),
});

const HIGHLIGHT_META: HighlightMeta[] = [
  {
    key: "mission",
    label: "Our Mission",
    headingField: "missionHeading",
    descriptionField: "missionDescription",
    iconUrlField: "missionIconUrl",
    iconFileField: "missionIcon",
  },
  {
    key: "vision",
    label: "Our Vision",
    headingField: "visionHeading",
    descriptionField: "visionDescription",
    iconUrlField: "visionIconUrl",
    iconFileField: "visionIcon",
  },
  {
    key: "passion",
    label: "Our Passion",
    headingField: "passionHeading",
    descriptionField: "passionDescription",
    iconUrlField: "passionIconUrl",
    iconFileField: "passionIcon",
  },
];

const createDefaultHighlights = (): HighlightSection[] =>
  HIGHLIGHT_META.map((meta) => ({
    key: meta.key,
    label: meta.label,
    heading: meta.label,
    description: "",
    icon: createUploadValue(),
  }));

const RichTextToolbar = () => (
  <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 px-3 py-2 text-sm text-gray-500">
    <button type="button" className="flex items-center gap-1 rounded border border-transparent px-2 py-1 font-semibold text-gray-800">
      Paragraph
      <span className="text-xs text-gray-400">▼</span>
    </button>
    <span className="h-4 w-px bg-gray-300" />
    {["B", "I", "U"].map((item) => (
      <button key={item} type="button" className="rounded px-2 py-1 font-semibold text-gray-500 hover:bg-gray-100">
        {item}
      </button>
    ))}
    <span className="h-4 w-px bg-gray-300" />
    {[
      { label: "•", sr: "Bulleted list" },
      { label: "1.", sr: "Numbered list" },
      { label: "≡", sr: "Align left" },
      { label: "≣", sr: "Align center" },
    ].map((action) => (
      <button key={action.label} type="button" className="rounded px-2 py-1 text-gray-500 hover:bg-gray-100" aria-label={action.sr}>
        {action.label}
      </button>
    ))}
  </div>
);

export default function AboutEditorPage() {
  const storedApi = typeof window !== "undefined" ? localStorage.getItem("apiUrl") : null;
  const storedToken = typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const [apiUrl, setApiUrl] = useState(storedApi || DEFAULT_API_URL);
  const [token, setToken] = useState(storedToken || DEFAULT_TOKEN);
  const [showToken, setShowToken] = useState(false);

  const [aboutInfo, setAboutInfo] = useState<AboutInfo>(() => createInitialAbout());
  const [highlightSections, setHighlightSections] = useState<HighlightSection[]>(() => createDefaultHighlights());

  const buildAuthHeader = () => {
    const trimmed = token.trim();
    return trimmed.startsWith("Bearer ") ? trimmed : `Bearer ${trimmed}`;
  };

  // Load existing copy so editors continue from saved content.
  const fetchData = async () => {
    try {
      const res = await axios.get(apiUrl, { headers: { Authorization: buildAuthHeader() } });
      const aboutPayload: AboutResponse = res.data?.data || {};

      setAboutInfo({
        title: aboutPayload.title || "",
        subtitle: aboutPayload.subtitle || "",
        description: aboutPayload.description || "",
        photo: createUploadValue(aboutPayload.photoUrl),
      });

      setHighlightSections(
        HIGHLIGHT_META.map((meta) => ({
          key: meta.key,
          label: meta.label,
          heading: (aboutPayload[meta.headingField] as string) || meta.label,
          description: (aboutPayload[meta.descriptionField] as string) || "",
          icon: createUploadValue(aboutPayload[meta.iconUrlField] as string | undefined),
        }))
      );
    } catch (error) {
      console.error("Failed to fetch about data:", error);
    }
  };

  const handleAboutText = (field: keyof AboutInfo, value: string) => {
    setAboutInfo((prev) => ({ ...prev, [field]: value }));
  };

  const handleAboutPhotoUrl = (value: string) => {
    setAboutInfo((prev) => ({
      ...prev,
      photo: {
        ...prev.photo,
        url: value,
      },
    }));
  };

  const handleAboutFile = (file: File | null) => {
    setAboutInfo((prev) => ({
      ...prev,
      photo: {
        url: file ? "" : prev.photo.url,
        preview: file ? URL.createObjectURL(file) : prev.photo.preview,
        file,
      },
    }));
  };

  const handleHighlightDescription = (index: number, value: string) => {
    setHighlightSections((prev) =>
      prev.map((section, idx) => (idx === index ? { ...section, description: value } : section))
    );
  };

  const handleHighlightHeading = (index: number, value: string) => {
    setHighlightSections((prev) =>
      prev.map((section, idx) => (idx === index ? { ...section, heading: value } : section))
    );
  };

  const handleHighlightIconUrl = (index: number, value: string) => {
    setHighlightSections((prev) =>
      prev.map((section, idx) =>
        idx === index
          ? {
              ...section,
              icon: {
                ...section.icon,
                url: value,
              },
            }
          : section
      )
    );
  };

  const handleHighlightFile = (index: number, file: File | null) => {
    setHighlightSections((prev) =>
      prev.map((section, idx) =>
        idx === index
          ? {
              ...section,
              icon: {
                url: file ? "" : section.icon.url,
                preview: file ? URL.createObjectURL(file) : section.icon.preview,
                file,
              },
            }
          : section
      )
    );
  };

  const resetForm = () => {
    setAboutInfo(createInitialAbout());
    setHighlightSections(createDefaultHighlights());
  };

  // Gather text + files and push everything back to the CMS.
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    try {
      const formData = new FormData();
      formData.append("title", aboutInfo.title);
      formData.append("subtitle", aboutInfo.subtitle);
      formData.append("description", aboutInfo.description);
      formData.append("photoUrl", aboutInfo.photo.url);

      if (aboutInfo.photo.file) {
        formData.append("photo", aboutInfo.photo.file);
      }

      highlightSections.forEach((section) => {
        const meta = HIGHLIGHT_META.find((item) => item.key === section.key);
        if (!meta) return;

        formData.append(meta.headingField, section.heading);
        formData.append(meta.descriptionField, section.description);
        formData.append(meta.iconUrlField, section.icon.url);

        if (section.icon.file) {
          formData.append(meta.iconFileField, section.icon.file);
        }
      });

      await axios.post(apiUrl, formData, {
        headers: {
          Authorization: buildAuthHeader(),
          "Content-Type": "multipart/form-data",
        },
      });

      await fetchData();
      alert("About content saved");
    } catch (error) {
      console.error("Failed to save about content:", error);
      alert("Saving failed");
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 p-6 max-w-6xl mx-auto">
        <button
          type="button"
          onClick={fetchData}
          className="mb-4 w-32 rounded-md border border-indigo-100 bg-white py-2 text-sm font-semibold text-indigo-600 shadow-sm hover:bg-indigo-50"
        >
          Fetch
        </button>

        <div>
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">API URL</label>
          <input
            type="text"
            value={apiUrl}
            onChange={(e) => {
              setApiUrl(e.target.value);
              localStorage.setItem("apiUrl", e.target.value);
            }}
            className="mt-1 w-full rounded-md border px-3 py-2 text-gray-900"
          />
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Bearer Token</label>
          <div className="relative">
            <input
              type={showToken ? "text" : "password"}
              value={token}
              onChange={(e) => {
                setToken(e.target.value);
                localStorage.setItem("token", e.target.value);
              }}
              className="mt-1 w-full rounded-md border px-3 py-2 pr-10 text-gray-900"
            />
            <button
              type="button"
              onClick={() => setShowToken(!showToken)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
            >
              {showToken ? "🙈" : "👁️"}
            </button>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="min-h-screen bg-gray-50 p-6">
        <div className="mx-auto max-w-6xl space-y-8">
          <section className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
            <div className="border-b border-indigo-100 pb-4">
              <h2 className="text-2xl font-semibold text-gray-900">About Us</h2>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6">
              <div>
                <label className="text-sm font-medium text-gray-700">Title</label>
                <input
                  type="text"
                  value={aboutInfo.title}
                  onChange={(e) => handleAboutText("title", e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700">Sub Title</label>
                <input
                  type="text"
                  value={aboutInfo.subtitle}
                  onChange={(e) => handleAboutText("subtitle", e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700">Description</label>
                  <span className="text-xs font-semibold text-indigo-600">
                    {aboutInfo.description.length}/{ABOUT_DESCRIPTION_LIMIT}
                  </span>
                </div>
                <div className="mt-1 rounded-2xl border border-gray-200">
                  <RichTextToolbar />
                  <textarea
                    maxLength={ABOUT_DESCRIPTION_LIMIT}
                    value={aboutInfo.description}
                    onChange={(e) => handleAboutText("description", e.target.value)}
                    placeholder="Write a description here..."
                    className="h-40 w-full resize-none rounded-b-2xl px-4 py-3 text-gray-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700">Upload Photo (PNG or JPG)</label>
                <input
                  type="text"
                  value={aboutInfo.photo.url}
                  onChange={(e) => handleAboutPhotoUrl(e.target.value)}
                  placeholder="https://cdn.obs.com/about/story.jpg"
                  className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                />
                <input
                  id="about-photo"
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  onChange={(e) => handleAboutFile(e.target.files?.[0] ?? null)}
                />
                <label htmlFor="about-photo" className="mt-2 flex h-64 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-300 text-center text-gray-500">
                  {aboutInfo.photo.preview ? (
                    <img src={aboutInfo.photo.preview} alt="About" className="h-full w-full rounded-2xl object-cover" />
                  ) : (
                    <>
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="h-12 w-12 text-indigo-500">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                      </svg>
                      <p className="mt-3 text-sm">
                        Drag and drop file or <span className="font-semibold text-indigo-600">Choose File</span> to Upload
                      </p>
                      <span className="mt-4 inline-flex rounded-lg border border-indigo-600 px-6 py-2 text-sm font-semibold text-indigo-600">Upload</span>
                    </>
                  )}
                </label>
                {aboutInfo.photo.preview && (
                  <p className="mt-2 text-xs text-gray-500">Click the preview to replace the photo.</p>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
            <div className="mb-6 flex items-center justify-between">
              <h3 className="text-xl font-semibold text-gray-900">Our Story Blocks</h3>
              <p className="text-sm text-gray-500">Mission, vision, and passion cards</p>
            </div>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              {highlightSections.map((section, index) => {
                const inputId = `${section.key}-icon`;
                return (
                  <div key={section.key} className="flex flex-col gap-4 rounded-2xl border border-gray-200 p-5">
                    <div className="flex items-center gap-4">
                      <div className="flex-1">
                        <label className="text-xs font-medium uppercase tracking-wide text-gray-500">Heading</label>
                        <input
                          type="text"
                          value={section.heading}
                          onChange={(e) => handleHighlightHeading(index, e.target.value)}
                          className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-900"
                        />
                      </div>
                      <span className="rounded-full border border-indigo-200 px-3 py-1 text-xs font-semibold text-indigo-600">
                        {section.description.length}/{HIGHLIGHT_DESCRIPTION_LIMIT}
                      </span>
                    </div>

                    <div className="rounded-2xl border border-gray-200">
                      <RichTextToolbar />
                      <textarea
                        maxLength={HIGHLIGHT_DESCRIPTION_LIMIT}
                        value={section.description}
                        onChange={(e) => handleHighlightDescription(index, e.target.value)}
                        placeholder="Write a description here..."
                        className="h-32 w-full resize-none rounded-b-2xl px-4 py-3 text-gray-900 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">Upload Icon (PNG or JPG)</label>
                      <input
                        type="text"
                        value={section.icon.url}
                        onChange={(e) => handleHighlightIconUrl(index, e.target.value)}
                        placeholder="https://cdn.obs.com/icons/icon.png"
                        className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                      />
                      <input
                        id={inputId}
                        type="file"
                        accept="image/png,image/jpeg"
                        className="hidden"
                        onChange={(e) => handleHighlightFile(index, e.target.files?.[0] ?? null)}
                      />
                      <label
                        htmlFor={inputId}
                        className="mt-2 flex h-40 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-300 text-center text-gray-500"
                      >
                        {section.icon.preview ? (
                          <img src={section.icon.preview} alt={`${section.heading} icon`} className="h-full w-full rounded-2xl object-cover" />
                        ) : (
                          <>
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="h-10 w-10 text-indigo-500">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M7.5 12l4.5 4.5m0 0L16.5 12m-4.5 4.5V3" />
                            </svg>
                            <p className="mt-3 text-sm">
                              Drag and drop file or <span className="font-semibold text-indigo-600">Choose File</span> to Upload
                            </p>
                            <span className="mt-4 inline-flex rounded-lg border border-indigo-600 px-6 py-2 text-sm font-semibold text-indigo-600">Upload</span>
                          </>
                        )}
                      </label>
                      {section.icon.preview && (
                        <p className="mt-2 text-xs text-gray-500">Click the preview to replace the icon.</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="flex justify-end gap-3 pb-10">
            <button
              type="button"
              onClick={resetForm}
              className="rounded-xl border border-gray-300 px-6 py-3 text-sm font-semibold text-gray-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-gradient-to-r from-indigo-500 to-indigo-700 px-8 py-3 text-sm font-semibold text-white shadow"
            >
              Save Page
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
