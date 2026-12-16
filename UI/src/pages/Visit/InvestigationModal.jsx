import { useEffect, useMemo, useState } from "react";

import { getTests } from "../../api/testMasterApi"; // adjust to the file that exports getTests
import { getErrorMessage } from "../../utils/getErrorMessage";

/* ---------------- Helpers ---------------- */

const pick = (o, ...keys) => {
  for (const k of keys) {
    if (o?.[k] !== undefined && o?.[k] !== null) return o[k];
  }
  return "";
};

const toArray = (data) => (Array.isArray(data) ? data : data?.items || []);

// API row -> { id, name, code, category, price, active }
// Add your own field names here if the API uses different ones.
export function normalizeTest(t) {
  const active = pick(t, "isActive", "IsActive");
  const category = String(
    pick(
      t,
      "categoryName",
      "CategoryName",
      "testCategory",
      "TestCategory",
      "category",
      "Category"
    )
  ).trim();

  return {
    id: pick(t, "testId", "TestId", "testMasterId", "TestMasterId", "id", "Id"),
    name: pick(t, "testName", "TestName", "name", "Name"),
    code: pick(t, "testCode", "TestCode", "code", "Code"),
    category: category || "Others",
    price: Number(pick(t, "price", "Price", "amount", "Amount", "rate", "Rate")) || 0,
    // treat a missing flag as active
    active:
      active === "" ? true : active === true || active === 1 || active === "true",
  };
}

export const formatPrice = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/* ---------------- Investigation popup ---------------- */

export default function InvestigationModal({
  initial = [],
  initialCategory = null, // open straight on this category (used by the row edit icon)
  onClose,
  onSave,
}) {
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(initialCategory); // null = category grid

  // id -> test (kept as a Map so selections survive category changes)
  const [selected, setSelected] = useState(
    () => new Map(initial.map((t) => [String(t.id), t]))
  );

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await getTests();
        if (cancelled) return;
        setTests(
          toArray(res.data)
            .map(normalizeTest)
            .filter((t) => t.id !== "" && t.name)
        );
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const activeTests = useMemo(() => tests.filter((t) => t.active), [tests]);

  // [{ name, count }] sorted by name
  const categories = useMemo(() => {
    const counts = new Map();
    activeTests.forEach((t) =>
      counts.set(t.category, (counts.get(t.category) || 0) + 1)
    );
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [activeTests]);

  const q = query.trim().toLowerCase();
  const searching = q !== "";

  // Tests shown in the table: a category, or search results across all categories
  const visibleTests = useMemo(() => {
    if (!category && !searching) return [];
    return activeTests
      .filter((t) => !category || t.category === category)
      .filter(
        (t) =>
          !searching ||
          String(t.name).toLowerCase().includes(q) ||
          String(t.code).toLowerCase().includes(q)
      )
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  }, [activeTests, category, searching, q]);

  const showTable = Boolean(category) || searching;

  const toggle = (test) =>
    setSelected((prev) => {
      const next = new Map(prev);
      const key = String(test.id);
      if (next.has(key)) next.delete(key);
      else next.set(key, test);
      return next;
    });

  const allVisibleChecked =
    visibleTests.length > 0 &&
    visibleTests.every((t) => selected.has(String(t.id)));

  const toggleAllVisible = () =>
    setSelected((prev) => {
      const next = new Map(prev);
      if (allVisibleChecked) {
        visibleTests.forEach((t) => next.delete(String(t.id)));
      } else {
        visibleTests.forEach((t) => next.set(String(t.id), t));
      }
      return next;
    });

  const selectedList = [...selected.values()];
  const total = selectedList.reduce((sum, t) => sum + t.price, 0);

  const tableTitle = category
    ? `${category} Tests`
    : `Search results for “${query.trim()}”`;

  return (
    <div className="app-modal-overlay" onClick={onClose}>
      <div
        className="app-modal inv-modal"
        style={{ width: "min(780px, 94vw)", maxWidth: "94vw" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="inv-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="app-modal-header">
          <div className="vr-modal-title">
            <div>
              <h2 id="inv-title">Select Investigations</h2>
              <p className="inv-sub">
                Choose the laboratory and imaging tests to order
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="app-modal-body inv-body">
          {loading ? (
            <div className="vr-placeholder">Loading tests…</div>
          ) : error ? (
            <div className="error-text">{error}</div>
          ) : (
            <>
              <div className="inv-stats">
                <div className="inv-stat is-total">
                  <strong>{tests.length}</strong>
                  <span>Total tests</span>
                </div>
                <div className="inv-stat is-active">
                  <strong>{activeTests.length}</strong>
                  <span>Active tests</span>
                </div>
              </div>

              <input
                type="search"
                className="inv-search"
                placeholder={
                  category
                    ? `Filter ${category.toLowerCase()} tests…`
                    : "Search test name or code…"
                }
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search tests"
              />

              {/* Category cards */}
              {!category && (
                <>
                  <div className="inv-section-title">Test categories</div>
                  {categories.length === 0 ? (
                    <div className="vr-placeholder">No tests available.</div>
                  ) : (
                    <div className="inv-cats">
                      {categories.map((c) => {
                        const picked = selectedList.filter(
                          (t) => t.category === c.name
                        ).length;
                        return (
                          <button
                            type="button"
                            key={c.name}
                            className="inv-cat"
                            onClick={() => {
                              setCategory(c.name);
                              setQuery("");
                            }}
                          >
                            <strong>{c.name}</strong>
                            <small>
                              {c.count} {c.count === 1 ? "test" : "tests"}
                            </small>
                            {picked > 0 && (
                              <span className="inv-cat-picked">
                                {picked} selected
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {/* Test table (a category, or search results) */}
              {showTable && (
                <div className="inv-list">
                  <div className="inv-list-head">
                    <div className="inv-list-title">
                      {category && (
                        <button
                          type="button"
                          className="inv-back"
                          onClick={() => {
                            setCategory(null);
                            setQuery("");
                          }}
                        >
                          ← All categories
                        </button>
                      )}
                      <strong>{tableTitle}</strong>
                    </div>
                    <span className="inv-count">
                      {visibleTests.length}{" "}
                      {visibleTests.length === 1 ? "test" : "tests"}
                    </span>
                  </div>

                  {visibleTests.length === 0 ? (
                    <div className="vr-placeholder">No tests found.</div>
                  ) : (
                    <div className="consult-table-wrap inv-table-wrap">
                      <table className="consult-med-table inv-table">
                        <thead>
                          <tr>
                            <th style={{ width: 36 }}>
                              <input
                                type="checkbox"
                                checked={allVisibleChecked}
                                onChange={toggleAllVisible}
                                aria-label="Select all shown tests"
                              />
                            </th>
                            <th>Test name</th>
                            {!category && <th>Category</th>}
                            <th>Code</th>
                            <th style={{ textAlign: "right" }}>Price</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleTests.map((t) => {
                            const checked = selected.has(String(t.id));
                            return (
                              <tr
                                key={t.id}
                                className={checked ? "is-selected" : ""}
                                onClick={() => toggle(t)}
                                style={{ cursor: "pointer" }}
                              >
                                <td onClick={(e) => e.stopPropagation()}>
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggle(t)}
                                    aria-label={`Select ${t.name}`}
                                  />
                                </td>
                                <td>{t.name}</td>
                                {!category && <td>{t.category}</td>}
                                <td>{t.code || "—"}</td>
                                <td style={{ textAlign: "right" }}>
                                  {formatPrice(t.price)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <div className="app-modal-footer inv-footer">
          <span className="inv-summary">
            {selectedList.length} selected
            {selectedList.length > 0 && ` · ${formatPrice(total)}`}
          </span>
          <div className="inv-footer-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onSave(selectedList)}
            >
              {selectedList.length > 0
                ? `Add ${selectedList.length} ${
                    selectedList.length === 1 ? "test" : "tests"
                  }`
                : "Save"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}