import { useState } from "react";

// ========================================
// Test Master Form Modal
// ========================================

export default function TestMasterFormModal({
    test,
    masters,
    onSave,
    onClose,
    busy,
    error
}) {

    // ========================================
    // Form State
    // ========================================

    const [form, setForm] = useState(() => ({
        testCode: test?.testCode ?? "",
        testName: test?.testName ?? "",
        shortName: test?.shortName ?? "",
        departmentId: test?.departmentId ?? "",
        categoryId: test?.categoryId ?? "",
        sampleTypeId: test?.sampleTypeId ?? "",
        price: test?.price ?? "",
        description: test?.description ?? "",
        turnaroundTime: test?.turnaroundTime ?? "",
        preparationInstructions: test?.preparationInstructions ?? "",
        displayOrder: test?.displayOrder ?? 0,
        isActive: test?.isActive ?? true
    }));

    const [validationError, setValidationError] = useState("");

    // ========================================
    // Handle Input Change
    // ========================================

    function handleChange(key, value) {

        setForm((previous) => ({
            ...previous,
            [key]: value
        }));

        setValidationError("");
    }

    // ========================================
    // Convert Nullable Number
    // ========================================

    function toNullableNumber(value) {

        if (value === "" || value == null) {
            return null;
        }

        return Number(value);
    }

    // ========================================
    // Convert Nullable String
    // ========================================

    function toNullableString(value) {

        return String(value ?? "").trim() || null;
    }

    // ========================================
    // Form Validation
    // ========================================

    function validateForm() {

        if (!form.testName.trim()) {
            return "Test name is required.";
        }

        // Active Test Validation

        if (form.isActive) {

            if (!form.testCode.trim()) {
                return "Test code is required.";
            }

            if (!form.departmentId) {
                return "Please select a department.";
            }

            if (!form.categoryId) {
                return "Please select a category.";
            }

            if (!form.sampleTypeId) {
                return "Please select a sample type.";
            }

            if (form.price === "") {
                return "Price is required.";
            }
        }

        // Price Validation

        if (
            form.price !== "" &&
            (
                !Number.isFinite(Number(form.price)) ||
                Number(form.price) < 0
            )
        ) {
            return "Please enter a valid price.";
        }

        return "";
    }

    // ========================================
    // Submit Form
    // ========================================

    async function handleSubmit(event) {

        event.preventDefault();

        if (busy) {
            return;
        }

        const validationMessage = validateForm();

        if (validationMessage) {

            setValidationError(validationMessage);

            return;
        }

        setValidationError("");

        // Prepare API Payload

        const payload = {

            testCode: toNullableString(form.testCode),

            testName: form.testName.trim(),

            shortName: toNullableString(form.shortName),

            departmentId: toNullableNumber(form.departmentId),

            categoryId: toNullableNumber(form.categoryId),

            sampleTypeId: toNullableNumber(form.sampleTypeId),

            price: toNullableNumber(form.price),

            description: toNullableString(form.description),

            turnaroundTime: toNullableString(form.turnaroundTime),

            preparationInstructions: toNullableString(
                form.preparationInstructions
            ),

            displayOrder: Number(form.displayOrder),

            isActive: form.isActive
        };

        await onSave(payload);
    }

    // ========================================
    // Modal UI
    // ========================================

    return (

        <div className="app-modal-overlay test-master-form">

            <section
                className="app-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="test-form-title"
            >

                {/* ==============================
                    Modal Header
                ============================== */}

                <header className="app-modal-header">

                    <div className="test-form-heading">
                        <h2 id="test-form-title">
                            {test ? "Edit Test" : "Add New Test"}
                        </h2>
                        <p>Manage laboratory and diagnostic test details</p>
                    </div>

                    <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={onClose}
                        disabled={busy}
                        aria-label="Close"
                        title="Close"
                    >
                        <IconClose />
                    </button>

                </header>

                {/* ==============================
                    Form
                ============================== */}

                <form onSubmit={handleSubmit}>

                    <div className="app-modal-body">

                        <fieldset
                            disabled={busy}
                            style={{
                                border: 0,
                                padding: 0,
                                margin: 0,
                                minWidth: 0
                            }}
                        >

                            <div className="app-form-grid">

                                <h3 className="test-form-section">Test Information</h3>

                                {/* ======================
                                    Test Code
                                ====================== */}

                                <label className="field">

                                    Test Code
                                    {form.isActive && " *"}

                                    <input
                                        type="text"
                                        placeholder="Enter test code"
                                        value={form.testCode}
                                        maxLength={50}
                                        required={form.isActive}
                                        onChange={(e) =>
                                            handleChange(
                                                "testCode",
                                                e.target.value
                                            )
                                        }
                                    />

                                </label>

                                {/* ======================
                                    Test Name
                                ====================== */}

                                <label className="field">

                                    Test Name *

                                    <input
                                        type="text"
                                        placeholder="Enter test name"
                                        value={form.testName}
                                        maxLength={200}
                                        required
                                        onChange={(e) =>
                                            handleChange(
                                                "testName",
                                                e.target.value
                                            )
                                        }
                                    />

                                </label>

                                {/* ======================
                                    Short Name
                                ====================== */}

                                <label className="field">

                                    Short Name

                                    <input
                                        type="text"
                                        placeholder="Enter short name"
                                        value={form.shortName}
                                        maxLength={100}
                                        onChange={(e) =>
                                            handleChange(
                                                "shortName",
                                                e.target.value
                                            )
                                        }
                                    />

                                </label>

                                {/* ======================
                                    Department
                                ====================== */}

                                <label className="field">

                                    Department
                                    {form.isActive && " *"}

                                    <select
                                        value={form.departmentId}
                                        required={form.isActive}
                                        onChange={(e) =>
                                            handleChange(
                                                "departmentId",
                                                e.target.value
                                            )
                                        }
                                    >

                                        <option value="">
                                            Select Department
                                        </option>

                                        {(masters?.departments ?? []).map(
                                            (department) => (

                                                <option
                                                    key={department.departmentId}
                                                    value={department.departmentId}
                                                >
                                                    {department.departmentName}
                                                </option>

                                            )
                                        )}

                                    </select>

                                </label>

                                {/* ======================
                                    Category
                                ====================== */}

                                <label className="field">

                                    Category
                                    {form.isActive && " *"}

                                    <select
                                        value={form.categoryId}
                                        required={form.isActive}
                                        onChange={(e) =>
                                            handleChange(
                                                "categoryId",
                                                e.target.value
                                            )
                                        }
                                    >

                                        <option value="">
                                            Select Category
                                        </option>

                                        {(masters?.categories ?? []).map(
                                            (category) => (

                                                <option
                                                    key={category.categoryId}
                                                    value={category.categoryId}
                                                >
                                                    {category.categoryName}
                                                </option>

                                            )
                                        )}

                                    </select>

                                </label>

                                {/* ======================
                                    Sample Type
                                ====================== */}

                                <label className="field">

                                    Sample Type
                                    {form.isActive && " *"}

                                    <select
                                        value={form.sampleTypeId}
                                        required={form.isActive}
                                        onChange={(e) =>
                                            handleChange(
                                                "sampleTypeId",
                                                e.target.value
                                            )
                                        }
                                    >

                                        <option value="">
                                            Select Sample Type
                                        </option>

                                        {(masters?.samples ?? []).map(
                                            (sample) => (

                                                <option
                                                    key={sample.sampleTypeId}
                                                    value={sample.sampleTypeId}
                                                >
                                                    {sample.sampleTypeName}
                                                </option>

                                            )
                                        )}

                                    </select>

                                </label>

                                <h3 className="test-form-section">Pricing & Processing</h3>

                                {/* ======================
                                    Price
                                ====================== */}

                                <label className="field">

                                    Price (₹)
                                    {form.isActive && " *"}

                                    <input
                                        type="number"
                                        placeholder="Enter test price"
                                        min="0"
                                        max="9999999999999999.99"
                                        step="0.01"
                                        required={form.isActive}
                                        value={form.price}
                                        onChange={(e) =>
                                            handleChange(
                                                "price",
                                                e.target.value
                                            )
                                        }
                                    />

                                </label>

                                {/* ======================
                                    Turnaround Time
                                ====================== */}

                                <label className="field">

                                    Turnaround Time

                                    <input
                                        type="text"
                                        placeholder="Example: 24 Hours"
                                        value={form.turnaroundTime}
                                        maxLength={100}
                                        onChange={(e) =>
                                            handleChange(
                                                "turnaroundTime",
                                                e.target.value
                                            )
                                        }
                                    />

                                </label>

                                <h3 className="test-form-section">Additional Information</h3>

                                {/* ======================
                                    Description
                                ====================== */}

                                <label className="field span-2">

                                    Description

                                    <textarea
                                        rows={3}
                                        placeholder="Enter test description"
                                        maxLength={1000}
                                        value={form.description}
                                        onChange={(e) =>
                                            handleChange(
                                                "description",
                                                e.target.value
                                            )
                                        }
                                    />

                                </label>

                                {/* ======================
                                    Preparation Instructions
                                ====================== */}

                                <label className="field span-2">

                                    Preparation Instructions

                                    <textarea
                                        rows={3}
                                        placeholder="Enter preparation instructions"
                                        maxLength={2000}
                                        value={form.preparationInstructions}
                                        onChange={(e) =>
                                            handleChange(
                                                "preparationInstructions",
                                                e.target.value
                                            )
                                        }
                                    />

                                </label>

                                {/* ======================
                                    Status Radio Buttons
                                ====================== */}

                                <div className="field span-2">

                                    <span id="test-status-label">
                                        Status *
                                    </span>

                                    <div
                                        className="radio-group"
                                        role="radiogroup"
                                        aria-labelledby="test-status-label"
                                    >

                                        {/* Active */}

                                        <label className="radio-option">

                                            <input
                                                type="radio"
                                                name="isActive"
                                                value="true"
                                                checked={form.isActive === true}
                                                onChange={() =>
                                                    handleChange(
                                                        "isActive",
                                                        true
                                                    )
                                                }
                                                disabled={busy}
                                            />

                                            <span>Active</span>

                                        </label>

                                        {/* Inactive */}

                                        <label className="radio-option">

                                            <input
                                                type="radio"
                                                name="isActive"
                                                value="false"
                                                checked={form.isActive === false}
                                                onChange={() =>
                                                    handleChange(
                                                        "isActive",
                                                        false
                                                    )
                                                }
                                                disabled={busy}
                                            />

                                            <span>Inactive</span>

                                        </label>

                                    </div>

                                </div>

                            </div>

                        </fieldset>

                        {/* ==============================
                            Validation / API Error
                        ============================== */}

                        {(validationError || error) && (

                            <div
                                className="app-error"
                                role="alert"
                            >
                                {validationError || error}
                            </div>

                        )}

                    </div>

                    {/* ==============================
                        Modal Footer
                    ============================== */}

                    <footer className="app-modal-footer">

                        {/* Cancel Button */}

                        <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={busy}
                            onClick={onClose}
                        >
                            Cancel
                        </button>

                        {/* Save / Update Button */}

                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={busy}
                        >

                            {busy
                                ? "Saving..."
                                : test
                                    ? "Update Test"
                                    : "Save Test"}

                        </button>

                    </footer>

                </form>

            </section>

        </div>
    );
}

// ========================================
// Close Icon
// ========================================

function IconClose() {

    return (

        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >

            <path d="M18 6L6 18" />

            <path d="M6 6L18 18" />

        </svg>
    );
}