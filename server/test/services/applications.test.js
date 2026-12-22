"use strict";

process.env.DB_PATH = ":memory:";
process.env.RATE_LIMIT_API = "100000";
process.env.RATE_LIMIT_UPLOADS = "100000";

const { test, describe } = require("node:test");
const assert = require("node:assert/strict");

// Initialise DB schema
require("../../app");
const db = require("../../db");
const {
    ServiceError,
    createApplication,
    updateApplication,
    deleteApplication,
    getApplication,
    listApplications,
    getOwnApp,
    attachNotes,
} = require("../../services/applications");

const TEST_EMAIL = "svc-test@example.com";

// Clean up applications from earlier test files that share the in-memory DB
function cleanupApps() {
    db.prepare("DELETE FROM applications").run();
}

describe("services/applications", () => {
    describe("ServiceError", () => {
        test("stores status and message", () => {
            const err = new ServiceError(404, "Not found");
            assert.equal(err.status, 404);
            assert.equal(err.message, "Not found");
            assert.ok(err instanceof Error);
        });
    });

    describe("createApplication", () => {
        test("requires company_name and role_title", () => {
            assert.throws(
                () => createApplication(TEST_EMAIL, {}),
                (err) =>
                    err instanceof ServiceError &&
                    err.status === 400 &&
                    err.message.includes("company_name"),
            );
        });

        test("creates application with defaults", () => {
            const app = createApplication(TEST_EMAIL, {
                company_name: "Acme",
                role_title: "Engineer",
            });
            assert.equal(app.company_name, "Acme");
            assert.equal(app.role_title, "Engineer");
            assert.equal(app.stage, "interested");
            assert.equal(app.state, "open");
            assert.equal(app.record_type, "lead");
            assert.ok(app.created_at);
            assert.ok(app.interested_at);
        });

        test("rejects invalid URL", () => {
            assert.throws(
                () =>
                    createApplication(TEST_EMAIL, {
                        company_name: "Acme",
                        role_title: "Engineer",
                        job_posting_url: "not-a-url",
                    }),
                (err) =>
                    err instanceof ServiceError &&
                    err.status === 400 &&
                    err.message.includes("job_posting_url"),
            );
        });

        test("rejects negative salary", () => {
            assert.throws(
                () =>
                    createApplication(TEST_EMAIL, {
                        company_name: "Acme",
                        role_title: "Engineer",
                        salary_min: -1,
                    }),
                (err) =>
                    err instanceof ServiceError &&
                    err.status === 400 &&
                    err.message.includes("salary_min"),
            );
        });

        test("rejects salary_min > salary_max", () => {
            assert.throws(
                () =>
                    createApplication(TEST_EMAIL, {
                        company_name: "Acme",
                        role_title: "Engineer",
                        salary_min: 200,
                        salary_max: 100,
                    }),
                (err) =>
                    err instanceof ServiceError &&
                    err.status === 400 &&
                    err.message.includes("salary_min must not exceed"),
            );
        });

        test("sets applied_at when the stage is applied", () => {
            const app = createApplication(TEST_EMAIL, {
                company_name: "Acme",
                role_title: "Engineer",
                stage: "applied",
            });
            assert.equal(app.stage, "applied");
            assert.ok(app.applied_at);
        });

        test("treats empty salary string as null", () => {
            const app = createApplication(TEST_EMAIL, {
                company_name: "Acme",
                role_title: "Engineer",
                salary_min: "",
                salary_max: "",
            });
            assert.equal(app.salary_min, null);
            assert.equal(app.salary_max, null);
        });
    });

    describe("updateApplication", () => {
        test("updates specified fields", () => {
            const app = createApplication(TEST_EMAIL, {
                company_name: "Acme",
                role_title: "Engineer",
            });
            const updated = updateApplication(TEST_EMAIL, app.id, {
                company_name: "Acme Inc",
                job_location: "Remote",
            });
            assert.equal(updated.company_name, "Acme Inc");
            assert.equal(updated.job_location, "Remote");
            assert.equal(updated.role_title, "Engineer");
        });

        test("returns 404 for unknown app", () => {
            assert.throws(
                () =>
                    updateApplication(TEST_EMAIL, 999999, {
                        company_name: "X",
                    }),
                (err) => err instanceof ServiceError && err.status === 404,
            );
        });

        test("returns 400 when no fields provided", () => {
            const app = createApplication(TEST_EMAIL, {
                company_name: "Acme",
                role_title: "Engineer",
            });
            assert.throws(
                () => updateApplication(TEST_EMAIL, app.id, {}),
                (err) => err instanceof ServiceError && err.status === 400,
            );
        });

        test("rejects invalid URL in update", () => {
            const app = createApplication(TEST_EMAIL, {
                company_name: "Acme",
                role_title: "Engineer",
            });
            assert.throws(
                () =>
                    updateApplication(TEST_EMAIL, app.id, {
                        job_posting_url: "ftp://bad",
                    }),
                (err) =>
                    err instanceof ServiceError &&
                    err.status === 400 &&
                    err.message.includes("job_posting_url"),
            );
        });

        test("rejects salary_min > salary_max in update", () => {
            const app = createApplication(TEST_EMAIL, {
                company_name: "Acme",
                role_title: "Engineer",
                salary_min: 50,
                salary_max: 150,
            });
            assert.throws(
                () =>
                    updateApplication(TEST_EMAIL, app.id, {
                        salary_min: 200,
                    }),
                (err) =>
                    err instanceof ServiceError &&
                    err.status === 400 &&
                    err.message.includes("salary_min must not exceed"),
            );
        });
    });

    describe("stage and close writes", () => {
        test("a stage write sets that stage's date", () => {
            const app = createApplication(TEST_EMAIL, {
                company_name: "Acme",
                role_title: "Engineer",
            });
            const updated = updateApplication(TEST_EMAIL, app.id, {
                stage: "interview",
            });
            assert.equal(updated.stage, "interview");
            assert.ok(updated.interview_at);
        });

        test("rejects an invalid stage", () => {
            const app = createApplication(TEST_EMAIL, {
                company_name: "Acme",
                role_title: "Engineer",
            });
            assert.throws(
                () => updateApplication(TEST_EMAIL, app.id, { stage: "bogus" }),
                (err) => err instanceof ServiceError && err.status === 400,
            );
        });

        test("returns 404 for unknown app", () => {
            assert.throws(
                () => updateApplication(TEST_EMAIL, 999999, { stage: "applied" }),
                (err) => err instanceof ServiceError && err.status === 404,
            );
        });

        test("closing sets closed_at and the reason", () => {
            const app = createApplication(TEST_EMAIL, {
                company_name: "Acme",
                role_title: "Engineer",
            });
            const updated = updateApplication(TEST_EMAIL, app.id, {
                state: "closed",
                close_reason: "rejected",
            });
            assert.equal(updated.close_reason, "rejected");
            assert.ok(updated.closed_at);
        });

        test("the legacy status never comes back", () => {
            const app = createApplication(TEST_EMAIL, {
                company_name: "Acme",
                role_title: "Engineer",
            });
            assert.equal("status" in app, false);
            assert.equal(
                "status" in updateApplication(TEST_EMAIL, app.id, { stage: "applied" }),
                false,
            );
        });
    });

    describe("rejectLegacyStatus", () => {
        const { rejectLegacyStatus } = require("../../services/applications");

        test("throws a 400 naming the replacement fields when status is given", () => {
            assert.throws(
                () => rejectLegacyStatus({ status: "applied" }),
                (err) =>
                    err instanceof ServiceError &&
                    err.status === 400 &&
                    /stage, state, close_reason and record_type/.test(err.message),
            );
        });

        test("ignores absent, null and empty status", () => {
            rejectLegacyStatus({});
            rejectLegacyStatus({ status: undefined });
            rejectLegacyStatus({ status: null });
            rejectLegacyStatus({ status: "" });
            rejectLegacyStatus(undefined);
        });
    });

    describe("deleteApplication", () => {
        test("deletes existing application", () => {
            const app = createApplication(TEST_EMAIL, {
                company_name: "Acme",
                role_title: "Engineer",
            });
            const result = deleteApplication(TEST_EMAIL, app.id);
            assert.deepEqual(result, { success: true });
            assert.equal(getOwnApp(app.id, TEST_EMAIL), undefined);
        });

        test("returns 404 for unknown app", () => {
            assert.throws(
                () => deleteApplication(TEST_EMAIL, 999999),
                (err) => err instanceof ServiceError && err.status === 404,
            );
        });
    });

    describe("getApplication", () => {
        test("returns application with notes array", () => {
            const app = createApplication(TEST_EMAIL, {
                company_name: "Acme",
                role_title: "Engineer",
            });
            db.prepare(
                "INSERT INTO stage_notes (application_id, stage, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
            ).run(
                app.id,
                "interview",
                "Note",
                new Date().toISOString(),
                new Date().toISOString(),
            );

            const result = getApplication(TEST_EMAIL, app.id);
            assert.equal(result.id, app.id);
            assert.ok(Array.isArray(result.notes));
            assert.equal(result.notes.length, 1);
        });

        test("carries attachment_count, as list rows do", () => {
            const app = createApplication(TEST_EMAIL, {
                company_name: "Acme",
                role_title: "Engineer",
            });
            assert.equal(getApplication(TEST_EMAIL, app.id).attachment_count, 0);
            db.prepare(
                "INSERT INTO attachments (application_id, original_filename, stored_filename, file_size) VALUES (?, ?, ?, ?)",
            ).run(app.id, "cv.pdf", "stored-count.pdf", 1);
            assert.equal(getApplication(TEST_EMAIL, app.id).attachment_count, 1);
        });

        test("returns 404 for unknown app", () => {
            assert.throws(
                () => getApplication(TEST_EMAIL, 999999),
                (err) => err instanceof ServiceError && err.status === 404,
            );
        });

        test("admin can get any app", () => {
            const app = createApplication("other@example.com", {
                company_name: "Acme",
                role_title: "Engineer",
            });
            const result = getApplication(TEST_EMAIL, app.id, {
                isAdmin: true,
            });
            assert.equal(result.id, app.id);
        });
    });

    describe("listApplications", () => {
        test("lists apps scoped to user", () => {
            cleanupApps();
            createApplication(TEST_EMAIL, {
                company_name: "A",
                role_title: "E1",
            });
            createApplication("other@example.com", {
                company_name: "B",
                role_title: "E2",
            });
            const list = listApplications(TEST_EMAIL, {});
            assert.equal(list.length, 1);
            assert.equal(list[0].company_name, "A");
        });

        test("filters by record type", () => {
            cleanupApps();
            createApplication(TEST_EMAIL, {
                company_name: "A",
                role_title: "E1",
                stage: "interested",
            });
            createApplication(TEST_EMAIL, {
                company_name: "B",
                role_title: "E2",
                stage: "applied",
            });
            const list = listApplications(TEST_EMAIL, {
                record_type: "application",
            });
            assert.equal(list.length, 1);
            assert.equal(list[0].company_name, "B");
        });

        test("admin can list all apps", () => {
            cleanupApps();
            createApplication(TEST_EMAIL, {
                company_name: "A",
                role_title: "E1",
            });
            createApplication("other@example.com", {
                company_name: "B",
                role_title: "E2",
            });
            const list = listApplications(TEST_EMAIL, {
                all: "true",
                isAdmin: true,
            });
            assert.equal(list.length, 2);
        });

        test("returns empty array when no apps", () => {
            const list = listApplications("nobody@example.com", {});
            assert.deepEqual(list, []);
        });

        test("pagination returns {total, items} envelope", () => {
            cleanupApps();
            for (let i = 0; i < 5; i++) {
                createApplication(TEST_EMAIL, {
                    company_name: `Company${i}`,
                    role_title: "E",
                });
            }
            const result = listApplications(TEST_EMAIL, { limit: 2, offset: 0 });
            assert.ok(result && typeof result === "object" && !Array.isArray(result));
            assert.equal(result.total, 5);
            assert.equal(result.items.length, 2);
        });

        test("pagination offset works correctly", () => {
            cleanupApps();
            for (let i = 0; i < 5; i++) {
                createApplication(TEST_EMAIL, {
                    company_name: `Company${i}`,
                    role_title: "E",
                });
            }
            const page2 = listApplications(TEST_EMAIL, { limit: 2, offset: 2 });
            assert.equal(page2.total, 5);
            assert.equal(page2.items.length, 2);
            const last = listApplications(TEST_EMAIL, { limit: 2, offset: 4 });
            assert.equal(last.total, 5);
            assert.equal(last.items.length, 1);
        });

        test("company_name partial match filter", () => {
            cleanupApps();
            createApplication(TEST_EMAIL, {
                company_name: "Acme Corp",
                role_title: "E",
            });
            createApplication(TEST_EMAIL, {
                company_name: "Other Inc",
                role_title: "E",
            });
            const result = listApplications(TEST_EMAIL, { company_name: "Acme" });
            assert.equal(result.length, 1);
            assert.equal(result[0].company_name, "Acme Corp");
        });

        test("includeNotes=false skips notes attachment", () => {
            cleanupApps();
            createApplication(TEST_EMAIL, {
                company_name: "A",
                role_title: "E",
            });
            const result = listApplications(TEST_EMAIL, { includeNotes: false });
            assert.ok(!("notes" in result[0]));
        });

        test("pagination total respects filters", () => {
            cleanupApps();
            createApplication(TEST_EMAIL, {
                company_name: "A",
                role_title: "E",
                stage: "interested",
            });
            createApplication(TEST_EMAIL, {
                company_name: "B",
                role_title: "E",
                stage: "applied",
            });
            createApplication(TEST_EMAIL, {
                company_name: "C",
                role_title: "E",
                stage: "applied",
            });
            const result = listApplications(TEST_EMAIL, {
                record_type: "application",
                limit: 10,
                offset: 0,
            });
            assert.equal(result.total, 2);
            assert.equal(result.items.length, 2);
        });
    });

    describe("getOwnApp", () => {
        test("returns row when owned", () => {
            const app = createApplication(TEST_EMAIL, {
                company_name: "Acme",
                role_title: "Engineer",
            });
            const row = getOwnApp(app.id, TEST_EMAIL);
            assert.ok(row);
            assert.equal(row.id, app.id);
        });

        test("returns undefined when not owned", () => {
            const app = createApplication(TEST_EMAIL, {
                company_name: "Acme",
                role_title: "Engineer",
            });
            const row = getOwnApp(app.id, "other@example.com");
            assert.equal(row, undefined);
        });
    });

    describe("attachNotes", () => {
        test("attaches notes to applications", () => {
            const app1 = createApplication(TEST_EMAIL, {
                company_name: "A1",
                role_title: "E",
            });
            const app2 = createApplication(TEST_EMAIL, {
                company_name: "A2",
                role_title: "E",
            });
            db.prepare(
                "INSERT INTO stage_notes (application_id, stage, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
            ).run(
                app1.id,
                "interview",
                "N1",
                new Date().toISOString(),
                new Date().toISOString(),
            );

            const rows = db
                .prepare("SELECT * FROM applications WHERE user_email = ?")
                .all(TEST_EMAIL);
            const withNotes = attachNotes(rows);
            const r1 = withNotes.find((r) => r.id === app1.id);
            const r2 = withNotes.find((r) => r.id === app2.id);
            assert.equal(r1.notes.length, 1);
            assert.equal(r2.notes.length, 0);
        });

        test("returns empty array unchanged", () => {
            const result = attachNotes([]);
            assert.deepEqual(result, []);
        });
    });
});
