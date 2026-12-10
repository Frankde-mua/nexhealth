import { BillingPatientLookup } from "./billing-patient-lookup";
import { DataTable } from "./data-table";
import { FamilyStatement } from "./family-statement";
import { patientLabel } from "./patients";
import { Loading } from "./loading";
import { MedicinePicker, Medicines } from "./medicines";
import { InvoiceLines } from "./invoice-lines";
import { DemoPayment } from "./regional";
import React, { useEffect, useState } from "react";
type Patient = import("./patients").Patient;
type Visit = {
  familyMemberId?: string;
  diagnoses?: { recordingId: string; code: string }[];
  scribes?: { id: string; draft: string }[];
  id: string;
  patientId: string;
  status: string;
  at: string;
};
type Item = {
  credits?: { id: string; amountCents: number; reason: string }[];
  refunds?: { id: string; amountCents: number; reason: string }[];
  prescriptionNumber?: string;
  patientName?: string;
  accountNumber?: string;
  memberCode?: string;
  familyMemberId?: string;
  lines?: {
    tariffCode: string;
    description: string;
    icdCode: string;
    quantity: number;
    amountCents: number;
  }[];
  id: string;
  currency?: string;
  patientId?: string;
  medication?: string;
  strength?: string;
  directions?: string;
  prescriber?: string;
  quantity?: number;
  batch?: string;
  expiry?: string;
  description?: string;
  amountCents?: number;
  paidCents?: number;
  status?: string;
};
type Movement = {
  batchId?: string;
  medicineCode?: string;
  batch?: string;
  previousBalance?: number;
  newBalance?: number;
  reference?: string;
  reason?: string;
  actor?: string;
  id: string;
  prescriptionId: string;
  quantity: number;
  kind: string;
  time: string;
};
type Data = {
  vatSettings?: { vatRate?: number; vatMode?: string; vatNumber?: string };
  currency?: string;
  stock_movements?: Movement[];
  prescriptions: Item[];
  invoices: Item[];
  inventory: Item[];
};
const balance = (x: Item) =>
  (x.amountCents || 0) -
  (x.paidCents || 0) -
  (x.credits || []).reduce((n, c) => n + c.amountCents, 0);
async function downloadInvoice(id: string) {
  const r = await fetch(`/api/invoice-pdf?id=${encodeURIComponent(id)}&copy=1`);
  if (!r.ok) throw Error("PDF unavailable");
  const url = URL.createObjectURL(await r.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = `invoice-${id}.pdf`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function Operations({
  page,
  patients,
  consultations,
  pharmacy = false,
}: {
  pharmacy?: boolean;
  page: string;
  patients: Patient[];
  consultations: Visit[];
}) {
  const [record, setRecord] = useState("");
  const [preview, setPreview] = useState<{ id: string; url: string } | null>(
    null,
  );
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url);
    },
    [preview],
  );
  const showPreview = async (id: string, copy = false) => {
    const r = await fetch(
      `/api/invoice-pdf?id=${encodeURIComponent(id)}${copy ? "&copy=1" : ""}`,
    );
    if (!r.ok) throw Error("PDF unavailable");
    const blob = await r.blob();
    if (blob.type !== "application/pdf") throw Error("Invalid PDF response");
    setPreview({ id, url: URL.createObjectURL(blob) });
  };
  const [data, setData] = useState<Data>({
      prescriptions: [],
      invoices: [],
      inventory: [],
    }),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [pid, setPid] = useState(""),
    [member, setMember] = useState(""),
    [draft, setDraft] = useState<any>(null),
    [visit, setVisit] = useState(""),
    [procedures, setProcedures] = useState(""),
    [modal, M] = useState(""),
    [revision, R] = useState(0);
  const call = async (a?: object) => {
    const r = await fetch(
      "/api/operations",
      a
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(a),
          }
        : undefined,
    );
    const j = await r.json();
    if (!r.ok) throw Error(j.error);
    setData(j);
    return j;
  };
  useEffect(() => {
    call()
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);
  const run = async (a: object) => {
    setBusy(true);
    setError("");
    try {
      const j = await call(a);
      if (j.savedInvoiceId) {
        try {
          await showPreview(j.savedInvoiceId);
        } catch (e) {
          setError(
            "Invoice saved. PDF preview failed; use Preview PDF or Download PDF below.",
          );
        }
      }
      return true;
    } catch (e) {
      setError(String(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const submit = (e: React.FormEvent<HTMLFormElement>, type: string) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    void run({
      ...f,
      type,
      patientId: pid,
      quantity: Number(f.quantity),
      amountCents: Math.round(Number(f.amount) * 100),
      delta: Number(f.delta),
      attested: f.attested === "on",
    });
  };
  const field = (name: string, label: string, type = "text") => (
    <label key={name}>
      {label}
      <input
        name={name}
        type={type}
        required
        step={type === "number" ? "any" : undefined}
      />
    </label>
  );
  const patient = (
    <label>
      Patient
      <select
        value={pid}
        onChange={(e) => {
          setPid(e.target.value);
          setRecord("");
          setMember("");
          setDraft(null);
          setVisit("");
        }}
        required
      >
        <option value="">Select patient</option>
        {patients
          .filter((p) => !p.archived)
          .map((p) => (
            <option key={p.id} value={p.id}>
              {patientLabel(p)}
            </option>
          ))}
      </select>
    </label>
  );
  const name = (id?: string) => patientLabel(patients.find((p) => p.id === id));
  const money = (n = 0, currency = "ZAR") =>
    `${currency} ${(n / 100).toFixed(2)}`;
  if (loading)
    return (
      <section className="panel">
        <Loading label={`Loading ${page.toLowerCase()}…`} />
      </section>
    );
  return (
    <>
      <section
        className={page === "Inventory" ? "panel inventory-panel" : "panel"}
      >
        <h2>
          {page === "Inventory"
            ? pharmacy
              ? "Pharmacy Inventory"
              : "Inventory Management"
            : page}
        </h2>
        {busy && <Loading label="Processing…" />}
        {error && <p role="alert">{error}</p>}
        {page === "Prescriptions" ? (
          <>
            <p>
              Internal draft only. Review is not a legally signed prescription.
            </p>
            <form
              className="form"
              onSubmit={(e) => submit(e, "ops.prescription")}
            >
              {patient}
              <label>
                Person receiving treatment
                <select
                  name="familyMemberId"
                  value={member}
                  onChange={(e) => {
                    setMember(e.target.value);
                    setVisit("");
                  }}
                >
                  <option value="">Main patient</option>
                  {(patients.find((p) => p.id === pid)?.guardians || []).map(
                    (g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label>
                Consultation
                <select key={pid + "-" + member} name="consultationId" required>
                  <option value="">Select consultation</option>
                  {consultations
                    .filter(
                      (c) =>
                        c.patientId === pid &&
                        (c.familyMemberId || "") === member &&
                        ["in-progress", "completed"].includes(c.status),
                    )
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.at} ·{" "}
                        {c.familyMemberId
                          ? patients
                              .find((p) => p.id === c.patientId)
                              ?.guardians.find((g) => g.id === c.familyMemberId)
                              ?.name
                          : name(c.patientId)}
                      </option>
                    ))}
                </select>
              </label>
              <MedicinePicker />
              {field("directions", "Clinician-entered directions")}
              {field("quantity", "Quantity", "number")}
              {field("prescriber", "Prescriber name")}
              <button disabled={busy}>Save draft</button>
            </form>
            <DataTable
              headers={[
                "Reference",
                "Patient",
                "Medication",
                "Quantity",
                "Status",
              ]}
              rows={data.prescriptions.map((x) => ({
                id: x.id,
                cells: [
                  x.prescriptionNumber || x.id,
                  x.patientName || name(x.patientId),
                  `${x.medication} ${x.strength}`,
                  x.quantity,
                  x.status,
                ],
              }))}
              onOpen={setRecord}
            />
            {data.prescriptions
              .filter((x) => x.id === record)
              .map((x) => (
                <article className="request" key={x.id}>
                  <h3>
                    {x.patientName || name(x.patientId)} · {x.medication}{" "}
                    {x.strength}
                  </h3>
                  <p>
                    {x.prescriptionNumber || x.id} · {x.accountNumber || ""}/
                    {x.memberCode || "00"}
                  </p>
                  <p>
                    {x.directions} · {x.quantity} · {x.status}
                  </p>
                  {x.status === "draft" && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void run({
                          type: "ops.review",
                          id: x.id,
                          attested: true,
                          allergyReviewed:
                            new FormData(e.currentTarget).get(
                              "allergyReviewed",
                            ) === "on",
                        });
                      }}
                    >
                      <label>
                        <input
                          type="checkbox"
                          name="allergyReviewed"
                          required
                        />{" "}
                        I checked the selected patient's allergy record and
                        medication suitability
                      </label>
                      <label>
                        <input type="checkbox" required /> Licensed clinician
                        review attested
                      </label>
                      <button disabled={busy}>Record review</button>
                    </form>
                  )}
                  {x.status === "reviewed" && (
                    <>
                      <form
                        className="form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const f = new FormData(e.currentTarget);
                          void run({
                            type: "ops.issueStock",
                            id: x.id,
                            batchId: f.get("batchId"),
                            quantity: Number(f.get("quantity")),
                            attested: true,
                          });
                        }}
                      >
                        <label>
                          Matching stock batch
                          <select name="batchId" required>
                            <option value="">Select batch</option>
                            {data.inventory
                              .filter(
                                (b) =>
                                  b.medication?.trim().toLowerCase() ===
                                    x.medication?.trim().toLowerCase() &&
                                  b.strength?.trim().toLowerCase() ===
                                    x.strength?.trim().toLowerCase(),
                              )
                              .map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.batch} · {b.quantity} units
                                </option>
                              ))}
                          </select>
                        </label>
                        {field(
                          "quantity",
                          "Actual quantity handed over",
                          "number",
                        )}
                        <label>
                          <input type="checkbox" required /> Actual lawful
                          handover verified
                        </label>
                        <button disabled={busy}>Record stock handover</button>
                      </form>
                      <form
                        className="form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const f = new FormData(e.currentTarget);
                          void run({
                            type: "ops.requestStock",
                            id: x.id,
                            kind: f.get("kind"),
                            quantity: Number(f.get("quantity")),
                            location: f.get("location"),
                            urgency: f.get("urgency"),
                            attested: true,
                          });
                        }}
                      >
                        <label>
                          Supply route
                          <select name="kind">
                            <option value="donation">Donation</option>
                            <option value="purchase">Purchase</option>
                          </select>
                        </label>
                        {field("quantity", "Requested quantity", "number")}
                        {field(
                          "location",
                          "Collection area (no patient details)",
                        )}
                        <label>
                          Urgency
                          <select name="urgency">
                            <option>Routine</option>
                            <option>Urgent</option>
                            <option>Critical</option>
                          </select>
                        </label>
                        <label>
                          <input type="checkbox" required /> Authorized
                          medication request
                        </label>
                        <button disabled={busy}>Create linked request</button>
                      </form>
                      {data.stock_movements
                        ?.filter((m) => m.prescriptionId === x.id)
                        .map((m) => (
                          <p key={m.id}>
                            {m.kind} · {m.quantity} units · {m.time}
                          </p>
                        ))}
                    </>
                  )}
                  {x.status !== "cancelled" && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void run({
                          type: "ops.cancel",
                          id: x.id,
                          reason: new FormData(e.currentTarget).get("reason"),
                        });
                      }}
                    >
                      {field("reason", "Cancellation reason")}
                      <button disabled={busy}>Cancel draft / review</button>
                    </form>
                  )}
                </article>
              ))}
          </>
        ) : page === "Billing" ? (
          <>
            <BillingPatientLookup
              patients={patients}
              patientId={pid}
              memberId={member}
              onSelect={(p, m) => {
                setPid(p);
                setMember(m);
                setRecord("");
                setDraft(null);
                setVisit("");
              }}
            />
            <div key="billing-family-statement" hidden={!pid}>
              <FamilyStatement patientId={pid} />
            </div>
            <label>
              Person receiving treatment
              <select
                value={member}
                onChange={(e) => {
                  setMember(e.target.value);
                  setRecord("");
                  setDraft(null);
                  setVisit("");
                }}
              >
                <option value="">Main patient (00)</option>
                {patients
                  .find((p) => p.id === pid)
                  ?.guardians.filter((g) => !g.archived)
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} {g.profile?.surname} · {g.memberCode}
                    </option>
                  ))}
              </select>
            </label>
            {
              <details className="request consultation-billing">
                <summary>Prepare invoice from approved consultation</summary>
                <div className="consultation-billing-body">
                  <label>
                    Approved consultation
                    <select
                      value={visit}
                      onChange={(e) => {
                        setVisit(e.target.value);
                        setDraft(null);
                      }}
                    >
                      <option value="">Select consultation</option>
                      {consultations
                        .filter(
                          (c) =>
                            c.patientId === pid &&
                            (c.familyMemberId || "") === member &&
                            c.diagnoses?.length &&
                            ["in-progress", "completed"].includes(c.status),
                        )
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {new Date(c.at).toLocaleString()}
                          </option>
                        ))}
                    </select>
                  </label>
                  <details>
                    <summary>Source clinical draft</summary>
                    <p style={{ whiteSpace: "pre-wrap" }}>
                      {
                        consultations
                          .find((c) => c.id === visit)
                          ?.scribes?.find(
                            (r) =>
                              r.id ===
                              consultations
                                .find((c) => c.id === visit)
                                ?.diagnoses?.at(-1)?.recordingId,
                          )?.draft
                      }
                    </p>
                  </details>
                  <label>
                    Confirmed performed procedures
                    <textarea
                      rows={2}
                      value={procedures}
                      onChange={(e) => setProcedures(e.target.value)}
                      placeholder="Confirmed performed procedures, one per line"
                    />
                  </label>
                  <div className="consultation-billing-actions">
                    <button
                      type="button"
                      disabled={!visit || !procedures.trim() || busy}
                      onClick={async () => {
                        if (
                          !confirm(
                            "Confirm these procedures were performed and are billable?",
                          )
                        )
                          return;
                        setBusy(true);
                        setError("");
                        try {
                          const r = await fetch("/api/billing-draft", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              id: visit,
                              patientId: pid,
                              familyMemberId: member || null,
                              procedures: procedures
                                .split("\n")
                                .filter((x) => x.trim()),
                              attested: true,
                            }),
                          });
                          const j = await r.json();
                          if (!r.ok) throw Error(j.error);
                          setDraft({ ...j, key: crypto.randomUUID() });
                        } catch (e) {
                          setError(String(e));
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Prepare draft invoice
                    </button>
                  </div>
                  {draft && (
                    <p>
                      Review all lines. Unmatched procedures require tariff
                      selection.
                    </p>
                  )}
                </div>
              </details>
            }
            <InvoiceLines
              key={draft?.key || pid + member}
              patientId={pid}
              busy={busy}
              save={async (a) => {
                const ok = await run({ ...a, familyMemberId: member || null });
                if (ok) {
                  setDraft(null);
                  setVisit("");
                  setProcedures("");
                }
                return ok;
              }}
              currency={data.currency}
              vatSettings={data.vatSettings}
              initial={draft?.lines}
              consultationId={draft?.consultationId}
            />
            {pid && (
              <div className="request">
                <h3>Account balances</h3>
                {[
                  {
                    id: "",
                    name: patients.find((p) => p.id === pid)?.name,
                    memberCode: "00",
                  },
                  ...(patients.find((p) => p.id === pid)?.guardians || []),
                ].map((g) => (
                  <div key={g.id}>
                    {g.name} / {g.memberCode}:{" "}
                    {Object.entries(
                      data.invoices
                        .filter(
                          (x) =>
                            x.patientId === pid &&
                            (x.familyMemberId || "") === g.id,
                        )
                        .reduce<Record<string, number>>((tot, x) => {
                          const c = x.currency || "ZAR";
                          tot[c] = (tot[c] || 0) + balance(x);
                          return tot;
                        }, {}),
                    )
                      .map(([c, n]) => money(n, c))
                      .join(" · ") || "0.00"}
                  </div>
                ))}
              </div>
            )}
            <h3>Previous transactions</h3>
            {!pid && <p>Select a patient to view previous transactions.</p>}
            <DataTable
              headers={[
                "Reference",
                "Patient",
                "Description",
                "Total",
                "Balance",
                "Status",
              ]}
              key={pid + ":" + member}
              rows={data.invoices
                .filter(
                  (x) =>
                    !!pid &&
                    x.patientId === pid &&
                    (x.familyMemberId || "") === member,
                )
                .map((x) => ({
                  id: x.id,
                  cells: [
                    x.id,
                    x.patientName || name(x.patientId),
                    x.description,
                    money(x.amountCents, x.currency),
                    money(balance(x), x.currency),
                    x.status,
                  ],
                }))}
              openId={record}
              onOpen={(id) => setRecord((old) => (old === id ? "" : id))}
            />
            {data.invoices
              .filter(
                (x) =>
                  !!pid &&
                  x.patientId === pid &&
                  (x.familyMemberId || "") === member &&
                  x.id === record,
              )
              .map((x) => (
                <article className="request" key={x.id}>
                  <button
                    type="button"
                    aria-label="Close invoice details"
                    onClick={() => setRecord("")}
                  >
                    × Close
                  </button>
                  <h3>
                    {x.patientName || name(x.patientId)} · {x.accountNumber} /{" "}
                    {x.memberCode || "00"} · {x.description}
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      showPreview(x.id, true).catch((e) => setError(String(e)))
                    }
                  >
                    Preview PDF
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadInvoice(x.id).catch((e) => setError(String(e)))
                    }
                  >
                    Download PDF
                  </button>
                  <div>
                    {x.lines?.map((l, i) => (
                      <p key={i}>
                        {l.tariffCode} · {l.description} · {l.icdCode} ·{" "}
                        {l.quantity} × · {money(l.amountCents, x.currency)}
                      </p>
                    ))}
                  </div>
                  <p>
                    {money(x.amountCents, x.currency)} · Paid{" "}
                    {money(x.paidCents, x.currency)} · {x.status}
                  </p>
                  <p>Balance: {money(balance(x), x.currency)}</p>
                  {[...(x.credits || []), ...(x.refunds || [])].map((c) => (
                    <p key={c.id}>
                      {c.id} · {money(c.amountCents, x.currency)} · {c.reason}
                    </p>
                  ))}
                  {(["credit", "refund"] as const)
                    .filter((k) =>
                      k === "credit"
                        ? (x.amountCents || 0) >
                          (x.credits || []).reduce(
                            (n, c) => n + c.amountCents,
                            0,
                          )
                        : balance(x) < 0,
                    )
                    .map((k) => (
                      <details key={k}>
                        <summary>
                          {k === "credit"
                            ? "Issue credit note"
                            : "Record completed refund"}
                        </summary>
                        <form
                          className="form"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const f = new FormData(e.currentTarget);
                            void run({
                              type: "ops." + k,
                              id: x.id,
                              amountCents: Math.round(
                                Number(f.get("amount")) * 100,
                              ),
                              reference: f.get("reference"),
                              reason: f.get("reason"),
                              attested: true,
                            });
                          }}
                        >
                          {field("amount", "Amount", "number")}
                          {field("reference", "Reference")}
                          {field("reason", "Reason")}
                          <label>
                            <input type="checkbox" required />{" "}
                            {k === "credit"
                              ? "Authorised credit"
                              : "Actual refund already paid"}
                          </label>
                          <button disabled={busy}>Save {k}</button>
                        </form>
                      </details>
                    ))}
                  {x.status === "open" && (
                    <DemoPayment
                      invoiceId={x.id}
                      balance={balance(x)}
                      currency={x.currency || "ZAR"}
                    />
                  )}{" "}
                  {x.status === "open" && (
                    <form
                      className="form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        void run({
                          type: "ops.payment",
                          id: x.id,
                          amountCents: Math.round(
                            Number(f.get("amount")) * 100,
                          ),
                          reference: f.get("reference"),
                        });
                      }}
                    >
                      {field(
                        "amount",
                        "Received amount " + (x.currency || "ZAR"),
                        "number",
                      )}
                      {field("reference", "Payment reference")}
                      <button disabled={busy}>Record payment</button>
                    </form>
                  )}
                </article>
              ))}
          </>
        ) : (
          <>
            <p>Receive medicines and manage registered stock batches.</p>
            <div className="inventory-summary">
              <div>
                <small>Registered batches</small>
                <strong>{data.inventory.length}</strong>
              </div>
              <div>
                <small>Medicines in stock</small>
                <strong>
                  {
                    new Set(
                      data.inventory
                        .filter(
                          (x) =>
                            (x.quantity || 0) > 0 &&
                            !!x.expiry &&
                            x.expiry > new Date().toISOString().slice(0, 10),
                        )
                        .map((x) => x.medication + "|" + x.strength),
                    ).size
                  }
                </strong>
              </div>
            </div>
            <div className="form">
              <button onClick={() => M("receive")}>Receive stock</button>
              <button onClick={() => M("new")}>New medicine</button>
              <button onClick={() => M("issue")}>Issue stock</button>
              <button onClick={() => M("adjust")}>Stock adjustment</button>
              <button onClick={() => M("history")}>Stock history</button>
            </div>
            {modal && (
              <div className="agent-overlay">
                <section
                  className="panel agent-dialog"
                  role="dialog"
                  aria-modal="true"
                >
                  <h3>
                    {modal === "receive"
                      ? "Receive stock"
                      : modal === "new"
                        ? "New medicine"
                        : modal === "issue"
                          ? "Issue stock"
                          : modal === "adjust"
                            ? "Stock adjustment"
                            : "Stock history"}
                  </h3>
                  {error && <p role="alert">{error}</p>}
                  {modal === "receive" ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const f = Object.fromEntries(
                          new FormData(e.currentTarget),
                        );
                        if (
                          await run({
                            ...f,
                            type: "ops.stock",
                            quantity: Number(f.quantity),
                            attested: true,
                          })
                        ) {
                          M("");
                          R((v) => v + 1);
                        }
                      }}
                    >
                      <MedicinePicker />
                      {field("batch", "Batch")}
                      {field("expiry", "Expiry", "date")}
                      {field("quantity", "Quantity", "number")}
                      {field("supplier", "Supplier")}
                      {field("reference", "Delivery reference")}
                      <label>
                        <input type="checkbox" required /> Physical receipt
                        verified
                      </label>
                      <button disabled={busy}>Confirm receipt</button>
                    </form>
                  ) : modal === "new" ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const f = Object.fromEntries(
                          new FormData(e.currentTarget),
                        );
                        setBusy(true);
                        setError("");
                        try {
                          const r = await fetch("/api/medicines", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify(f),
                          });
                          const j = await r.json();
                          if (!r.ok) throw Error(j.error);
                          R((v) => v + 1);
                          M("");
                        } catch (e) {
                          setError(String(e));
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {field("english", "English description")}
                      {["nappi", "packsize", "strength", "fee"].map((k) => (
                        <label key={k}>
                          {k === "nappi" ? "NAPPI Code" : k}
                          <input name={k} />
                        </label>
                      ))}
                      <button disabled={busy}>Save medicine</button>
                    </form>
                  ) : modal === "issue" || modal === "adjust" ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        if (
                          await run({
                            type:
                              modal === "issue"
                                ? "ops.issueInventory"
                                : "ops.adjust",
                            id: f.get("id"),
                            quantity: Number(f.get("quantity")),
                            delta: Number(f.get("quantity")),
                            reference: f.get("reference"),
                            reason: f.get("reference"),
                            attested: true,
                          })
                        ) {
                          M("");
                          R((v) => v + 1);
                        }
                      }}
                    >
                      <label>
                        Stock batch
                        <select name="id" required>
                          <option value="">Select batch</option>
                          {data.inventory.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.medication} · {b.batch} · {b.quantity} units ·{" "}
                              {b.expiry}
                            </option>
                          ))}
                        </select>
                      </label>
                      {field(
                        "quantity",
                        modal === "issue"
                          ? "Quantity issued"
                          : "Quantity change (+/-)",
                        "number",
                      )}
                      {field(
                        "reference",
                        modal === "issue"
                          ? "Authorised issue reference"
                          : "Adjustment reason",
                      )}
                      <label>
                        <input type="checkbox" required /> Confirm actual stock
                        movement
                      </label>
                      <button disabled={busy}>Confirm</button>
                    </form>
                  ) : (
                    <div className="medicine-scroll">
                      <table className="medicine-table">
                        <thead>
                          <tr>
                            {[
                              "Date",
                              "Medicine / batch",
                              "Movement",
                              "Quantity",
                              "Previous batch balance",
                              "New batch balance",
                              "Reference",
                              "Actor",
                            ].map((h) => (
                              <th key={h}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {data.stock_movements
                            ?.slice()
                            .reverse()
                            .map((m) => (
                              <tr key={m.id}>
                                <td>{m.time}</td>
                                <td>
                                  {m.medicineCode ||
                                    data.inventory.find(
                                      (b) => b.id === m.batchId,
                                    )?.medication}{" "}
                                  /{" "}
                                  {m.batch ||
                                    data.inventory.find(
                                      (b) => b.id === m.batchId,
                                    )?.batch}
                                </td>
                                <td>{m.kind}</td>
                                <td>{m.quantity}</td>
                                <td>{m.previousBalance ?? "Not recorded"}</td>
                                <td>{m.newBalance ?? "Not recorded"}</td>
                                <td>{m.reference || m.reason || "—"}</td>
                                <td>{m.actor}</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {busy && <Loading label="Processing…" />}
                  <button type="button" disabled={busy} onClick={() => M("")}>
                    Close
                  </button>
                </section>
              </div>
            )}
          </>
        )}
      </section>
      {preview && (
        <div
          role="presentation"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10000,
            background: "#0008",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Invoice preview"
            style={{
              background: "white",
              color: "#163343",
              width: "min(100%,1000px)",
              height: "90vh",
              display: "flex",
              flexDirection: "column",
              padding: 16,
              borderRadius: 12,
              gap: 12,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <h2>Invoice preview</h2>
              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label="Close invoice preview"
              >
                × Close
              </button>
            </div>
            <iframe
              title="Invoice PDF"
              src={preview.url}
              style={{ width: "100%", flex: 1, border: "1px solid #ddd" }}
            />
            <div
              style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}
            >
              <button type="button" onClick={() => setPreview(null)}>
                Close
              </button>
              <a href={preview.url} download={`invoice-${preview.id}.pdf`}>
                Download PDF
              </a>
            </div>
          </section>
        </div>
      )}
      {page === "Inventory" && (
        <Medicines
          pharmacy={pharmacy}
          revision={
            revision +
            ":" +
            data.inventory.map((x) => x.id + ":" + x.quantity).join("|")
          }
        />
      )}
    </>
  );
}
