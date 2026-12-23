<template>
    <div class="min-h-screen flex flex-col">
        <!-- Skip link -->
        <a
            href="#main-content"
            class="absolute -top-10 left-4 z-[60] bg-accent text-accent-fg px-4 py-2 rounded-lg text-sm font-medium transition-all focus:top-4"
        >
            Skip to main content
        </a>

        <!-- Top bar -->
        <header class="bg-panel shadow-xs border-b border-line">
            <!-- Below xl the header is two rows: identity with the actions
                 pinned right, then the sections (with the board's closed
                 toggle) on their own row. From xl everything fits on one. -->
            <div
                class="max-w-screen-2xl mx-auto px-4 py-2 sm:py-3 flex flex-wrap xl:flex-nowrap items-center gap-x-3 gap-y-1"
            >
                <div class="flex items-center gap-2.5 order-1 min-w-0">
                    <LogoBuild :trigger="logoTrigger" />
                    <h1
                        class="text-xl font-bold font-condensed tracking-wide text-ink"
                    >
                        Job Tracker
                    </h1>
                    <a
                        :href="`https://github.com/fergus/job-tracker/releases/tag/v${version}`"
                        target="_blank"
                        class="text-xs text-ink-3 hover:text-ink-2 hover:underline pointer-coarse:inline-flex pointer-coarse:items-center pointer-coarse:min-h-11 pointer-coarse:px-1.5 pointer-coarse:-mx-1.5"
                        >v{{ version }}</a
                    >
                    <FreshnessSlot
                        :display="freshnessDisplay"
                        :absolute="freshnessAbsolute"
                    />
                </div>
                <div
                    class="order-3 w-full flex items-center gap-3 xl:order-2 xl:w-auto xl:flex-1 xl:ml-4"
                >
                    <SectionNav :section="section" @set-section="setSection" />
                    <!-- Show/Hide Closed toggle -->
                    <button
                        v-show="section === 'applications' && closedCount > 0"
                        :aria-label="
                            showClosed
                                ? 'Hide closed applications'
                                : `Show ${closedCount} closed applications`
                        "
                        :aria-pressed="showClosed"
                        :disabled="dragActive"
                        @click="toggleShowClosed"
                        class="hidden sm:flex ml-auto items-center px-3 py-1.5 min-h-[44px] text-sm font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        :class="
                            showClosed
                                ? 'bg-panel border border-line text-ink shadow-xs'
                                : 'bg-sunken text-ink-3 hover:text-ink-2'
                        "
                    >
                        {{
                            showClosed ? "Hide closed" : `${closedCount} closed`
                        }}
                    </button>
                </div>
                <div
                    class="flex items-center gap-2 md:gap-3 order-2 ml-auto xl:order-3 xl:ml-0"
                >
                    <HeaderSearch
                        ref="headerSearch"
                        :applications="applications"
                        :contacts="contacts"
                        :peopleLoading="peopleLoading"
                        :peopleFailed="peopleFailed"
                        :panelOpen="showPanel || contactId !== null"
                        :disabled="dragActive"
                        @open-search="handleSearchOpen"
                        @select="openFromSearch"
                    />
                    <!-- A square + below md so the actions stay one tidy
                         cluster; the label keeps the same accessible name. -->
                    <button
                        @click="openPanel()"
                        class="bg-accent hover:bg-accent-hover text-accent-fg size-11 md:size-auto md:px-4 md:py-2 min-h-[44px] flex items-center justify-center rounded-lg text-sm font-medium transition-colors"
                    >
                        <svg
                            class="w-5 h-5 md:hidden"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-width="2.5"
                                d="M12 5v14M5 12h14"
                            />
                        </svg>
                        <span class="sr-only md:not-sr-only">+ Add Application</span>
                    </button>
                    <button
                        ref="settingsBtn"
                        @click="showSettings = true"
                        class="size-11 flex items-center justify-center rounded-lg text-ink-3 hover:bg-sunken transition-colors"
                        aria-label="Open settings"
                    >
                        <svg
                            class="w-5 h-5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="2"
                                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                            />
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="2"
                                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                            />
                        </svg>
                    </button>
                </div>
            </div>
        </header>

        <!-- Connection escalation bar (KTD7: outside the view so it survives
             view switches) -->
        <FreshnessBar
            :tier="freshnessTier"
            :display="freshnessDisplay"
            :absolute="freshnessAbsolute"
            @retry="retryLiveUpdates"
        />

        <!-- Tier announcements (KTD8): a summary only, so the ticking
             duration is never announced (R14). Terminal is assertive because
             it is the only tier the user must act on (R14a). -->
        <div class="sr-only" role="status" aria-live="polite">
            {{ politeAnnouncement }}
        </div>
        <div class="sr-only" role="alert">{{ assertiveAnnouncement }}</div>

        <!-- Main content -->
        <main id="main-content" class="flex-1 px-4 py-4">
            <Transition name="view" mode="out-in">
                <TodayView
                    v-if="section === 'today'"
                    key="today"
                    :items="todayItems"
                    :loaded="todayLoaded"
                    :readOnly="showAllUsers"
                    :showUser="showAllUsers"
                    :pendingKey="snoozingTodayKey"
                    @open="handleTodayOpen"
                    @snooze="handleTodaySnooze"
                />
                <KanbanBoard
                    v-else-if="section === 'applications' && view === 'kanban'"
                    key="kanban"
                    :applications="applications"
                    :showUser="showAllUsers"
                    :showClosed="showClosed"
                    :writeVersion="writeVersion"
                    @stage-change="handleStageChange"
                    @close-record="handleCloseRecord"
                    @select="openPanel"
                    @toggle-show-closed="toggleShowClosed"
                    @drag-active="dragActive = $event"
                    @set-view="view = $event"
                />
                <TimelineView
                    v-else-if="section === 'applications'"
                    key="timeline"
                    :applications="displayApplications"
                    :showClosed="showClosed"
                    :closedCount="closedCount"
                    @open-detail="openPanel"
                    @toggle-show-closed="toggleShowClosed"
                    @set-view="view = $event"
                />
                <PeopleView
                    v-else
                    key="people"
                    :contacts="contacts"
                    :readOnly="showAllUsers"
                    :pendingId="snoozingContactId"
                    @open-contact="openContact"
                    @snooze="handleSnooze"
                    @create="handleCreateContact"
                    @day-changed="refreshContacts"
                />
            </Transition>
        </main>

        <!-- Application panel -->
        <ApplicationPanel
            v-if="showPanel"
            ref="applicationPanelRef"
            :panelApp="panelApp"
            :totalApplications="pipelineCount"
            @close="closePanel"
            @saved="handlePanelSaved"
            @panel-app-updated="panelApp = $event"
            @open-contact="openContact"
        />
        <ContactPanel
            v-if="contactId"
            ref="contactPanelRef"
            :key="contactId"
            :contactId="contactId"
            :readOnly="showAllUsers"
            @close="contactId = null"
            @saved="handleContactSaved"
        />
        <SettingsPanel
            v-if="showSettings"
            :show="showSettings"
            :currentUser="currentUser"
            :showAllUsers="showAllUsers"
            @close="closeSettings"
            @set-show-all="setShowAll"
        />
        <ToastContainer />
    </div>
</template>

<script setup>
import {
    ref,
    shallowRef,
    computed,
    onMounted,
    onUnmounted,
    watch,
    nextTick,
} from "vue";
import {
    fetchMe,
    fetchApplications,
    fetchApplication,
    fetchContacts,
    fetchToday,
    createContact,
    updateContact,
    updateApplication,
} from "./api";
import { isTerminal, CLOSE_REASON_LABELS } from "./utils/timeline.js";
import { snapshotOf, restoreBody } from "./utils/recordState.js";
import { useToast } from "./composables/useToast";
import { storageGetBool, storageSet } from "./utils/storage.js";
import { getErrorMessage } from "./utils/error.js";
import { useLiveUpdates } from "./composables/useLiveUpdates.js";
import { useDayRollover } from "./composables/useDayRollover.js";
import {
    TIER_PENDING,
    TIER_LIVE,
    TIER_DEGRADED,
    TIER_STALE,
    TIER_TERMINAL,
    JUST_NOW_MS,
} from "./utils/freshness.js";
import {
    createRefetchQueue,
    requestRefetch,
    flushRefetch,
    hasContentChanged,
    shouldHoldJustNow,
} from "./utils/refetchQueue.js";
import LogoBuild from "./components/LogoBuild.vue";
import FreshnessSlot from "./components/FreshnessSlot.vue";
import FreshnessBar from "./components/FreshnessBar.vue";
import { defineAsyncComponent, h } from 'vue'
import SectionNav from "./components/SectionNav.vue";
import PeopleView from "./components/PeopleView.vue";
import TodayView from "./components/TodayView.vue";
import { todayItemKey } from "./utils/todayGroups.js";
import TimelineView from "./components/TimelineView.vue";
import ToastContainer from "./components/ToastContainer.vue";
import HeaderSearch from "./components/HeaderSearch.vue";

// Today is home, so the board and its drag library load after startup.
const loadBoard = () => import("./components/KanbanBoard.vue");
// A tab left open across a deploy asks for a chunk that is gone, so a failed
// load has to say so rather than leave a blank view.
const KanbanBoard = defineAsyncComponent({
    loader: loadBoard,
    errorComponent: () =>
        h(
            "p",
            { role: "alert", class: "p-6 text-sm text-ink-3" },
            "Could not load the board. Reload the page and try again.",
        ),
});

const SettingsPanel = defineAsyncComponent({
    loader: () => import("./components/SettingsPanel.vue"),
    onError(_err, _retry, fail) {
        showSettings.value = false;
        toast.error("Could not load Settings. Reload the page and try again.");
        fail();
    },
});

const ApplicationPanel = defineAsyncComponent(() =>
    import("./components/ApplicationPanel.vue")
);

const ContactPanel = defineAsyncComponent(() =>
    import("./components/ContactPanel.vue")
);

const toast = useToast();

const version = __APP_VERSION__;

const SHOW_CLOSED_KEY = "jobtracker_show_closed";



// Two tiers: the section is which view you are looking at, the view is which
// lens the Pipeline (applications) section is under. Today and People have no
// lens. Today is home: the app opens on what is owed.
const section = ref("today");
const view = ref("kanban");
const applications = ref([]);
const contacts = ref([]);
const todayItems = ref([]);
// Whether a Today load has ever succeeded. Until one has, an empty list means
// "not known yet", and the view must not say nothing is owed.
const todayLoaded = ref(false);
const panelApp = ref(null);
const showPanel = ref(false);
const currentUser = ref(null);
const showAllUsers = ref(false);
const showSettings = ref(false);
const contactId = ref(null);
const logoTrigger = ref(0);
const writeVersion = ref(0);
const dragActive = ref(false);
const settingsBtn = ref(null);
const headerSearch = ref(null);
const applicationPanelRef = ref(null);
const contactPanelRef = ref(null);
// People are only fetched when a view needs them. Search needs them from any
// view, so its first use loads them; until that lands the result list says
// people are loading rather than that nobody matches.
const peopleLoading = ref(false);
const peopleFailed = ref(false);

const showClosed = ref(storageGetBool(SHOW_CLOSED_KEY, true));

const displayApplications = computed(() => {
    if (showClosed.value) return applications.value;
    return applications.value.filter((a) => !isTerminal(a));
});

const closedCount = computed(() => {
    let count = 0;
    for (const a of applications.value) {
        if (isTerminal(a)) count++;
    }
    return count;
});

// Leads are roles identified but never applied to. They are still records, but
// counting them as pipeline is what made every conversion rate wrong.
const pipelineCount = computed(
    () => applications.value.filter((a) => a.record_type !== "lead").length,
);

function toggleShowClosed() {
    if (dragActive.value) return;
    showClosed.value = !showClosed.value;
    storageSet(SHOW_CLOSED_KEY, String(showClosed.value));
}

function closeSettings() {
    showSettings.value = false;
    nextTick(() => {
        settingsBtn.value?.focus();
    });
}

watch(showClosed, (visible) => {
    if (
        !visible &&
        panelApp.value &&
        isTerminal(panelApp.value)
    ) {
        showPanel.value = false;
    }
});

// One watcher owns the body-scroll style. The contact drawer can now be
// opened without an application panel behind it, and two watchers writing the
// same property would race: closing the panel while the drawer is still open
// would unlock the page underneath it.
watch(
    [showPanel, contactId],
    ([panel, contact]) => {
        const lock = (panel || contact !== null) && window.innerWidth < 768;
        document.body.style.overflow = lock ? "hidden" : "";
    },
);

async function loadApplications() {
    applications.value = await fetchApplications(showAllUsers.value);
}

// The contact list is server-ordered (KTD1), so it is always replaced whole
// rather than patched in place -- a spliced row cannot reposition itself.
//
// Six triggers can call this, so it carries the same discipline the
// applications refetch already has: a token so a slow earlier response cannot
// overwrite a newer one, and a scope check so a response for the wrong set of
// users is dropped rather than rendered. It reports success instead of
// swallowing the error, because a caller that just wrote something needs to
// tell "the write failed" from "the write landed but the list is stale".
let contactsLoadSeq = 0;

async function loadContacts() {
    const seq = ++contactsLoadSeq;
    const scope = showAllUsers.value;
    try {
        const next = await fetchContacts(scope);
        // A newer load, or a scope toggle mid-flight, owns the list now.
        if (seq !== contactsLoadSeq || scope !== showAllUsers.value) return true;
        contacts.value = next;
        return true;
    } catch {
        return false;
    }
}

// The refresh triggers with no write of their own behind them.
async function refreshContacts() {
    if (!(await loadContacts())) {
        toast.error("Error loading contacts — the list may be out of date");
    }
}

// Today is server-ordered too, so it is always replaced whole. It carries the
// same token and scope guard as the contact list, and a failed load keeps the
// list it had: an empty screen after an error would read as "nothing owed".
let todayLoadSeq = 0;
async function loadToday() {
    const seq = ++todayLoadSeq;
    const scope = showAllUsers.value;
    try {
        const next = await fetchToday(scope);
        if (seq !== todayLoadSeq || scope !== showAllUsers.value) return true;
        todayItems.value = next;
        todayLoaded.value = true;
        todayFailureShown = false;
        return true;
    } catch {
        return false;
    }
}

// A failed Today load is reported once per outage, however it was triggered:
// a save and the live update it causes both reload Today, and a burst of live
// updates fails the same way each time. The flag clears when a load succeeds.
let todayFailureShown = false;
async function refreshToday() {
    if (await loadToday()) return;
    if (todayFailureShown) return;
    todayFailureShown = true;
    toast.error("Error loading Today — the list may be out of date");
}

// A row opens the record or the person it is about. The application panel
// opens on the board's row when it has one, and upgrades to the full record.
function handleTodayOpen(item) {
    if (item.kind === "contact") {
        openContact(item.id);
        return;
    }
    openPanel(applications.value.find((a) => a.id === item.id) ?? { id: item.id });
}

// Snoozing moves the date and nothing else, through the same update endpoint
// each kind already uses, so it is never logged as contact or activity. The
// list is refetched rather than the row moved: order is the server's.
const snoozingTodayKey = ref(null);
async function handleTodaySnooze(item, date) {
    if (snoozingTodayKey.value !== null) return;
    snoozingTodayKey.value = todayItemKey(item);
    let written = false;
    try {
        if (item.kind === "contact") {
            await updateContact(item.id, { next_action_at: date });
        } else {
            await updateApplication(item.id, { next_action_at: date });
        }
        written = true;
    } catch (err) {
        toast.error("Failed to reschedule — " + getErrorMessage(err));
    } finally {
        snoozingTodayKey.value = null;
    }
    if (!written) return;
    if (!(await loadToday())) {
        toast.error("Rescheduled, but the list did not refresh — reload to see it in place");
    }
}

// R23. The contact list is not on the change event stream (KTD8), so its
// freshness comes from refetching at the moments the user could have missed
// something: arriving at the section, returning to the tab, and a stream
// reconnect that proves the client was disconnected.
const SECTION_LABELS = { today: "Today", applications: "Pipeline", people: "People" };
const sectionAnnouncement = ref("");

let announcementTimer = null;

function setSection(next) {
    if (section.value === next) return;
    section.value = next;
    // Cleared once read: the region is shared with the freshness tiers, so a
    // message left standing gets re-announced when a tier later clears.
    sectionAnnouncement.value = `${SECTION_LABELS[next]} section`;
    if (announcementTimer !== null) clearTimeout(announcementTimer);
    announcementTimer = setTimeout(() => {
        sectionAnnouncement.value = "";
        announcementTimer = null;
    }, 1000);
    if (next === "people") refreshContacts();
    if (next === "today") refreshToday();
}

// KTD3: the update endpoint, not the notes endpoint -- logging a note would
// advance last_contacted_at, and rescheduling a commitment is not contact.
// KTD4: the list is refetched rather than the row spliced, because ordering is
// the server's and a moved row cannot reposition itself. R24: nothing moves
// optimistically, and a row already in flight cannot be resubmitted.
const snoozingContactId = ref(null);

async function handleSnooze(id, date) {
    if (snoozingContactId.value !== null) return;
    snoozingContactId.value = id;
    let written = false;
    try {
        await updateContact(id, { next_action_at: date });
        written = true;
    } catch (err) {
        toast.error("Failed to reschedule — " + getErrorMessage(err));
    } finally {
        snoozingContactId.value = null;
    }
    if (!written) return;
    // The commitment moved. A failure from here is a stale list, not a failed
    // reschedule, and saying otherwise sends the user to redo a change that
    // already applied.
    if (!(await loadContacts())) {
        toast.error("Rescheduled, but the list did not refresh — reload to see it in place");
    }
}

// R16: a contact created here carries no application link -- that is the whole
// point of the affordance. Nothing scrolls to or highlights the new row; the
// next action it was given is what places it.
async function handleCreateContact(data, done) {
    try {
        await createContact(data);
    } catch (err) {
        toast.error("Failed to add person — " + getErrorMessage(err));
        done(false);
        return;
    }
    // The person exists now, so the form closes either way; only the list's
    // freshness is in question.
    if (!(await loadContacts())) {
        toast.error("Added, but the list did not refresh — reload to see them");
    }
    done(true);
}

function refreshOnFocus() {
    if (document.visibilityState !== "visible") return;
    if (section.value === "people") refreshContacts();
    if (section.value === "today") refreshToday();
}

// The board holds list rows, which carry no linked contacts -- only the detail
// endpoint attaches them. Open on the row so the panel appears at once, then
// upgrade to the full record so the People section is not falsely empty.
async function openPanel(app = null) {
    panelApp.value = app ?? {};
    showPanel.value = true;
    if (app?.id) await loadPanelDetail(app.id);
}

// Counts fetches of the open record, so a slow response cannot overwrite what a
// later one already put in the panel.
let panelFetchSeq = 0;

async function loadPanelDetail(id) {
    const seq = ++panelFetchSeq;
    try {
        const detail = await fetchApplication(id);
        if (panelApp.value?.id === id && seq === panelFetchSeq) {
            panelApp.value = detail;
        }
    } catch (err) {
        toast.error("Error loading application: " + getErrorMessage(err));
    }
}

function closePanel() {
    panelApp.value = null;
    showPanel.value = false;
    contactId.value = null;
}

// The contact drawer stacks over the application panel rather than replacing
// it, so closing it returns you to the record you came from.
function openContact(id) {
    contactId.value = id;
}

// Contacts are not on the live stream, so each search refreshes them in the
// background. Only a first load with nothing held shows loading or failure.
async function handleSearchOpen() {
    if (peopleLoading.value) return;
    const empty = contacts.value.length === 0;
    if (empty) {
        peopleLoading.value = true;
        peopleFailed.value = false;
    }
    const ok = await loadContacts();
    peopleLoading.value = false;
    if (ok) {
        peopleFailed.value = false;
    } else if (contacts.value.length === 0) {
        peopleFailed.value = true;
        toast.error("Error loading contacts -- people cannot be searched");
    }
}

// Open a search result over whatever view is showing. Nothing opens mid-drag.
// An open contact drawer is asked to close first so unsaved edits are never
// dropped silently. A different record in the application panel is closed
// through the panel's own path and reopened fresh, because switching it in
// place would carry a typed note or queued files over to the new record.
// Whatever the outcome, the search box then gets out of the way and hands
// focus back, so a pick that opened nothing leaves the user inside the panel
// they were in. A newly opened panel takes focus itself when it mounts.
// A second pick while one is still settling is ignored, so a typed note is
// never saved twice.
let searchPickInFlight = false;
async function openFromSearch(item) {
    if (dragActive.value || searchPickInFlight) return;
    searchPickInFlight = true;
    try {
        await openSearchResult(item);
    } finally {
        searchPickInFlight = false;
    }
    headerSearch.value?.dismiss({ restoreFocus: true });
}

async function openSearchResult(item) {
    if (contactId.value !== null) {
        if (item.kind === "person" && item.id === contactId.value) return;
        if (contactPanelRef.value && !contactPanelRef.value.confirmClose()) return;
    }

    if (item.kind === "person") {
        contactId.value = item.id;
        return;
    }

    contactId.value = null;
    if (showPanel.value && panelApp.value?.id === item.id) return;
    if (showPanel.value) {
        // The prompt for unsaved edits lives in the panel, so the search box
        // has to be out of its way before the panel is asked.
        headerSearch.value?.dismiss({ restoreFocus: true });
        if (applicationPanelRef.value && !(await applicationPanelRef.value.prepareSwitch())) {
            return;
        }
        showPanel.value = false;
        await nextTick();
    }
    openPanel(item.record);
}

// Ctrl+K (Cmd+K on macOS) reaches search from any view. Settings is a task of
// its own rather than a view, so the shortcut stays out of its way.
function handleGlobalKeydown(event) {
    if (event.key.toLowerCase() !== "k") return;
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    if (showSettings.value) return;
    event.preventDefault();
    headerSearch.value?.open();
}

// A card on the phone links back here as /?contact=<id>. Open that person once
// and drop the parameter, so a refresh does not reopen it.
function openContactFromLink() {
    const url = new URL(window.location.href);
    const raw = url.searchParams.get("contact");
    if (raw === null) return;
    url.searchParams.delete("contact");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    const id = Number(raw);
    if (Number.isInteger(id) && id > 0) openContact(id);
}

// The drawer is reachable from two places now. Saving from the application
// panel has to refresh that record; saving from People has no record behind it
// and must refresh the contact list instead.
async function handleContactSaved() {
    if (showPanel.value) {
        await handlePanelSaved();
        return;
    }
    await loadContacts();
    if (section.value === "today") await refreshToday();
}

async function handlePanelSaved() {
    // A save can move, add or clear a commitment, and Today is ordered by the
    // server, so it refetches rather than patching a row.
    if (section.value === "today") await refreshToday();
    if (panelApp.value?.id) {
        const exists = applications.value.some(
            (a) => a.id === panelApp.value.id,
        );
        if (exists) {
            await refreshApplication(panelApp.value.id);
        } else {
            applications.value = [...applications.value, panelApp.value];
        }
    }
}

async function refreshApplication(id) {
    const seq = panelApp.value?.id === id ? ++panelFetchSeq : null;
    try {
        const updated = await fetchApplication(id);
        const idx = applications.value.findIndex((a) => a.id === id);
        if (idx !== -1) {
            applications.value = [
                ...applications.value.slice(0, idx),
                updated,
                ...applications.value.slice(idx + 1),
            ];
        } else {
            applications.value = [...applications.value, updated];
        }
        if (panelApp.value?.id === id && seq === panelFetchSeq) {
            panelApp.value = updated;
        }
    } catch (err) {
        if (err.response?.status === 404) {
            applications.value = applications.value.filter((a) => a.id !== id);
            if (panelApp.value?.id === id) {
                panelApp.value = null;
            }
        } else {
            toast.error(
                "Error refreshing application: " +
                    getErrorMessage(err),
            );
        }
    }
}

function undoAction(id, snapshot) {
    return async () => {
        try {
            await updateApplication(id, restoreBody(snapshot));
        } catch (undoErr) {
            toast.error(
                "Undo failed — " +
                    (undoErr.response?.data?.error || undoErr.message),
            );
            await loadApplications();
            return;
        }
        logoTrigger.value++;
        await refreshApplication(id);
    };
}

// Close a record with the reason the user picked.
async function handleCloseRecord(id, closeReason) {
    const before = snapshotOf(applications.value.find((x) => x.id === id));
    try {
        await updateApplication(id, {
            state: "closed",
            close_reason: closeReason,
        });
    } catch (err) {
        toast.error(
            "Failed to close record — " +
                (err.response?.data?.error || err.message),
        );
        await loadApplications();
        writeVersion.value++;
        return;
    }
    logoTrigger.value++;
    await refreshApplication(id);
    writeVersion.value++;
    const label = CLOSE_REASON_LABELS[closeReason] || closeReason;
    toast.success(
        `Closed — ${label}`,
        before
            ? { actionLabel: "Undo", action: undoAction(id, before) }
            : undefined,
    );
}

// Move an open record to a stage, or reopen a closed one at it.
async function handleStageChange(id, stage) {
    const before = snapshotOf(applications.value.find((x) => x.id === id));
    try {
        await updateApplication(id, { stage, state: "open" });
    } catch (err) {
        toast.error(
            "Failed to update stage — " +
                (err.response?.data?.error || err.message),
        );
        await loadApplications();
        writeVersion.value++;
        return;
    }
    logoTrigger.value++;
    await refreshApplication(id);
    writeVersion.value++;
    if (before) {
        const label = stage.charAt(0).toUpperCase() + stage.slice(1);
        toast.success(
            before.state === "closed"
                ? `Reopened at ${label}`
                : `Moved to ${label}`,
            { actionLabel: "Undo", action: undoAction(id, before) },
        );
    }
}

function setShowAll(val) {
    if (showAllUsers.value === val) return;
    showAllUsers.value = val;
    loadApplications();
    if (section.value === "people") refreshContacts();
    if (section.value === "today") refreshToday();
    connectLiveUpdates();
}

const liveUpdates = shallowRef(null);

const freshnessTier = computed(
    () => liveUpdates.value?.tier.value ?? TIER_PENDING,
);
// R11: a reconnect refetch that shifted the board holds the just-now state so
// the shift has a stated cause. The freshness machine only marks updates for
// events it saw itself, so the hold is owned here and expires on KTD5's
// JUST_NOW_MS.
const justNowHold = ref(false);
let justNowTimer = null;

// Handle for the day-rollover detector started in onMounted, stopped there.
let dayRollover = null;

function holdJustNow() {
    justNowHold.value = true;
    if (justNowTimer !== null) clearTimeout(justNowTimer);
    justNowTimer = setTimeout(() => {
        justNowHold.value = false;
        justNowTimer = null;
    }, JUST_NOW_MS);
}

const freshnessDisplay = computed(() => {
    if (justNowHold.value && freshnessTier.value === TIER_LIVE) {
        return "SYNCED JUST NOW";
    }
    return liveUpdates.value?.display.value ?? "";
});
const freshnessAbsolute = computed(
    () => liveUpdates.value?.absolute.value ?? "",
);

// R26 shares this region rather than adding a second one. A connection the
// user has to act on outranks a destination they just chose themselves, so the
// freshness tiers win while they are showing.
const politeAnnouncement = computed(() => {
    if (freshnessTier.value === TIER_DEGRADED) {
        return "Live updates are delayed.";
    }
    if (freshnessTier.value === TIER_STALE) {
        return "Live updates are not being received.";
    }
    return sectionAnnouncement.value;
});

const assertiveAnnouncement = computed(() =>
    freshnessTier.value === TIER_TERMINAL
        ? "Live updates have stopped. Reload the page to resume."
        : "",
);

// R9: the stream has no replay, so anything missed while disconnected is only
// recovered by refetching the whole list. R10: that refetch must never land
// under an active drag, so it is gated by the queue both when requested and
// again when the fetch resolves -- a drag can start while it is in flight.
let refetchQueue = createRefetchQueue();
let refetchInFlight = false;
let sawDegraded = false;

watch(freshnessTier, (tier) => {
    if (
        tier === TIER_DEGRADED ||
        tier === TIER_STALE ||
        tier === TIER_TERMINAL
    ) {
        sawDegraded = true;
    }
});

// A bulk refetch replaces the whole list, so an open detail panel has to be
// reconciled too -- otherwise a recovered edit or delete leaves the modal
// showing stale data and still offering actions against it. The per-event
// path already does this; the recovery path has to match it.
function syncOpenPanel(list) {
    const openId = panelApp.value?.id;
    if (!openId) return;

    const fresh = list.find((a) => a.id === openId);
    if (fresh) {
        // List rows carry no linked contacts. Keep the ones showing until the
        // full record arrives, or the People section empties.
        panelApp.value = { ...fresh, contacts: panelApp.value.contacts };
        loadPanelDetail(openId);
        return;
    }
    panelApp.value = null;
    showPanel.value = false;
}

async function runRefetch() {
    refetchInFlight = true;
    try {
        const scope = showAllUsers.value;
        const next = await fetchApplications(scope);

        // Toggling scope mid-flight means this response is for the wrong set
        // of users. setShowAll already issued its own load, so drop this one
        // rather than letting the older request win the race.
        if (scope !== showAllUsers.value) return;

        // A drag can begin while the fetch is in flight. Re-gate directly
        // rather than through requestRefetch, which returns a fresh queue and
        // would discard a reconnect that queued behind this fetch.
        if (dragActive.value) {
            refetchQueue = { pending: true };
            return;
        }

        const changed = hasContentChanged(applications.value, next);
        applications.value = next;
        syncOpenPanel(next);
        if (shouldHoldJustNow(sawDegraded, changed)) holdJustNow();
        sawDegraded = false;
    } catch (err) {
        toast.error(
            "Error refreshing applications: " + getErrorMessage(err),
        );
    } finally {
        refetchInFlight = false;
        // A reconnect that arrived mid-flight was queued rather than started,
        // so release it now. Without this the second reconnect would be
        // dropped; without the queue it would race the first and could land
        // out of order, overwriting fresher data with staler.
        if (!dragActive.value) flushQueuedRefetch();
    }
}

function flushQueuedRefetch() {
    const gate = flushRefetch(refetchQueue);
    refetchQueue = gate.state;
    if (gate.apply) runRefetch();
}

function requestReconnectRefetch() {
    const gate = requestRefetch(
        refetchQueue,
        dragActive.value || refetchInFlight,
    );
    refetchQueue = gate.state;
    if (gate.apply) runRefetch();
    // Contacts and Today have no drag gesture to land under, so they refetch
    // straight away rather than going through the applications queue. The
    // day-rollover detector routes through here too, which is what moves Today
    // across midnight.
    if (section.value === "people") refreshContacts();
    if (section.value === "today") refreshToday();
}

watch(dragActive, (active) => {
    if (active || refetchInFlight) return;
    flushQueuedRefetch();
});

function connectLiveUpdates() {
    liveUpdates.value?.stop();
    liveUpdates.value = useLiveUpdates({
        all: showAllUsers.value,
        onChange: handleRemoteChange,
        onReconnect: requestReconnectRefetch,
    });
}

function retryLiveUpdates() {
    liveUpdates.value?.reconnect();
}

function handleRemoteChange(evt) {
    // Any application change can move a commitment on Today. Contacts are not
    // on the stream; Today picks theirs up on focus or reconnect.
    if (section.value === "today") refreshToday();
    if (evt.type === "deleted") {
        applications.value = applications.value.filter((a) => a.id !== evt.id);
        if (panelApp.value?.id === evt.id) {
            panelApp.value = null;
            showPanel.value = false;
        }
        return;
    }
    refreshApplication(evt.id);
}

onMounted(async () => {
    document.addEventListener("visibilitychange", refreshOnFocus);
    document.addEventListener("keydown", handleGlobalKeydown);
    currentUser.value = await fetchMe();
    openContactFromLink();
    loadApplications();
    // Today is the default section, so it never passes through setSection.
    refreshToday();
    connectLiveUpdates();
    // Follow-up state is classified server-side against today, so a board
    // left open past midnight is showing yesterday's classification. Refetch
    // through the reconnect path so it waits out a drag, drops a response for
    // a stale scope, and reconciles an open panel.
    dayRollover = useDayRollover(requestReconnectRefetch);
    // Fetched ahead of need so opening Pipeline does not wait on it. A failure
    // here is harmless: opening the board tries again.
    loadBoard().catch(() => {});
});

onUnmounted(() => {
    document.removeEventListener("visibilitychange", refreshOnFocus);
    document.removeEventListener("keydown", handleGlobalKeydown);
    if (announcementTimer !== null) clearTimeout(announcementTimer);
    liveUpdates.value?.stop();
    dayRollover?.stop();
    if (justNowTimer !== null) {
        clearTimeout(justNowTimer);
        justNowTimer = null;
    }
});
</script>
