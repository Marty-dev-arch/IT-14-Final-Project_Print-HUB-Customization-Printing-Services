import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Pencil, Search, Trash2, X } from 'lucide-react';
import { ALL_SERVICES } from '../../../src/data/services';
import { getServiceOrderFields } from '../../../src/data/serviceOrderFields';
import { ServiceArtwork } from '../../../src/components/ServiceArtwork';
import type { ServiceItem, ServiceOrderField, ServiceOrderFieldKind } from '../../../src/types/domain';
import { apiRequest, SERVICE_NAMES } from '../lib/api';

const CATEGORIES = [
  { id: 'print-paper', label: 'Print & Paper' },
  { id: 'keepsakes-gifts', label: 'Keepsakes & Gifts' },
  { id: 'engraving-signage', label: 'Engraving & Signage' },
  { id: 'physical-services', label: 'Physical Service' },
] as const;

function firstAmount(value: string): number | null {
  const match = /([\d,]+(?:\.\d{1,2})?)/.exec(value);
  if (!match) return null;
  const amount = Number(match[1]!.replace(/,/g, ''));
  return Number.isFinite(amount) ? amount : null;
}

function prepareService(service: ServiceItem): ServiceItem {
  return {
    ...service,
    basePricePhp: service.basePricePhp === undefined ? firstAmount(service.pricePhp) : service.basePricePhp,
    reservationFeeAmount:
      service.reservationFeeAmount === undefined
        ? firstAmount(service.reservationFeePhp)
        : service.reservationFeeAmount,
  };
}

const ORDER_FIELD_KINDS: Array<{ value: ServiceOrderFieldKind; label: string }> = [
  { value: 'text', label: 'Short text' },
  { value: 'textarea', label: 'Long text' },
  { value: 'number', label: 'Number' },
  { value: 'select', label: 'Dropdown' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'date', label: 'Date' },
  { value: 'artwork', label: 'Artwork upload' },
];

function newOrderField(kind: ServiceOrderFieldKind, index: number): ServiceOrderField {
  const labels: Record<ServiceOrderFieldKind, string> = {
    text: 'New text field', textarea: 'Additional details', number: 'Quantity or size',
    select: 'Choose an option', checkbox: 'Confirm this option', date: 'Preferred date', artwork: 'Upload artwork',
  };
  return {
    key: `field_${Date.now().toString(36)}_${index}_${Math.random().toString(36).slice(2, 7)}`,
    label: labels[kind],
    kind,
    required: false,
    ...(kind === 'select' ? { options: ['Option 1', 'Option 2'] } : {}),
  };
}

export function ServicesSetupPage() {
  const [services, setServices] = useState<ServiceItem[]>(ALL_SERVICES.map(prepareService));
  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void apiRequest<{ overrides: ServiceItem[] }>('/api/admin/services')
      .then(({ overrides }) => {
        if (!active) return;
        const byId = new Map(overrides.map((service) => [service.id, service]));
        setServices(ALL_SERVICES
          .map((base) => prepareService({ ...base, ...byId.get(base.id) }))
          .filter((service) => !service.isDeleted));
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load service settings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const visibleServices = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return services;
    return services.filter((service) =>
      `${service.serviceName} ${service.categoryLabel} ${service.description}`.toLowerCase().includes(query),
    );
  }, [search, services]);

  async function saveService(event: FormEvent) {
    event.preventDefault();
    if (!editing || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    const payload = prepareService(editing);
    try {
      const result = await apiRequest<{ service: ServiceItem }>(`/api/admin/services/${encodeURIComponent(payload.id)}`, {
        method: 'PATCH',
        body: payload,
      });
      const updated = prepareService(result.service);
      setServices((current) => current.map((service) => service.id === updated.id ? updated : service));
      SERVICE_NAMES[updated.id] = updated.serviceName;
      setEditing(null);
      setNotice(`${updated.serviceName} settings saved. Customer pages will show the update after refresh.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save service settings.');
    } finally {
      setSaving(false);
    }
  }

  function updateEditing<K extends keyof ServiceItem>(key: K, value: ServiceItem[K]) {
    setEditing((current) => current ? { ...current, [key]: value } : current);
  }

  function updateOrderField(index: number, patch: Partial<ServiceOrderField>) {
    setEditing((current) => current ? {
      ...current,
      orderFields: (current.orderFields ?? []).map((field, fieldIndex) => fieldIndex === index ? { ...field, ...patch } : field),
    } : current);
  }

  function addOrderField(kind: ServiceOrderFieldKind) {
    setEditing((current) => current ? {
      ...current,
      orderFields: [...(current.orderFields ?? []), newOrderField(kind, current.orderFields?.length ?? 0)],
    } : current);
  }

  function moveOrderField(index: number, direction: -1 | 1) {
    setEditing((current) => {
      if (!current) return current;
      const fields = [...(current.orderFields ?? [])];
      const target = index + direction;
      if (target < 0 || target >= fields.length) return current;
      [fields[index], fields[target]] = [fields[target]!, fields[index]!];
      return { ...current, orderFields: fields };
    });
  }

  function removeOrderField(index: number) {
    setEditing((current) => current ? {
      ...current,
      orderFields: (current.orderFields ?? []).filter((_, fieldIndex) => fieldIndex !== index),
    } : current);
  }

  return (
    <div className="w-full space-y-6 pb-4">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#667982]">Owner controls</p>
          <h1 className="mt-1 text-[32px] font-bold tracking-tight text-[#151515]">Services Setup</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#667982]">Manage service details, pricing, reservation fees, and availability shown to customers.</p>
        </div>
        <div className="rounded-2xl border border-[#DCE8ED] bg-[#FFFFFF]/85 px-4 py-3 text-sm text-[#667982]">
          <span className="font-semibold text-[#151515]">{services.length}</span> services · <span className="font-semibold text-[#28785D]">{services.filter((service) => service.isActive).length}</span> active
        </div>
      </section>

      {error && !editing && (
        <div role="alert" className="rounded-2xl border border-[#F2C5B9] bg-[#FFF0EA] px-4 py-3 text-sm text-[#A63A27]">{error}</div>
      )}
      {notice && <div role="status" className="rounded-2xl border border-[#CBE2D1] bg-[#EFF7F0] px-4 py-3 text-sm text-[#286047]">{notice}</div>}

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#858585]" aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search services..."
          aria-label="Search services"
          className="h-11 w-full rounded-full border border-[#DCE8ED] bg-[#FFFFFF] pl-10 pr-4 text-sm text-[#151515] placeholder:text-[#858585] focus:border-[#0799bf]"
        />
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-[#667982]">Loading services...</p>
      ) : visibleServices.length === 0 ? (
        <div className="rounded-[24px] border border-[#DCE8ED] bg-[#FFFFFF]/85 p-8 text-center text-sm text-[#667982]">No services match that search.</div>
      ) : (
        <section aria-label="Service catalog" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {visibleServices.map((service) => (
            <article key={service.id} className="relative rounded-[22px] border border-[#DCE8ED] bg-[#FFFFFF]/90 p-5 shadow-[0_4px_18px_rgba(75,56,35,0.04)]">
              <div className="relative mb-4 aspect-[4/3] overflow-hidden rounded-[16px] border border-black/5 bg-white">
                {service.imageSrc ? (
                  <img
                    src={service.imageSrc}
                    alt={service.serviceName}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-4" style={{ backgroundColor: service.pastelHex }}>
                    <ServiceArtwork serviceId={service.id} pastelHex={service.pastelHex} className="max-h-full max-w-[230px]" />
                  </div>
                )}
              </div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-bold text-[#151515]">{service.serviceName}</h2>
                  <p className="mt-0.5 text-xs text-[#667982]">{service.categoryLabel}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${service.isActive ? 'bg-[#E7F2E8] text-[#286047]' : 'bg-[#F2EDE6] text-[#796E63]'}`}>
                  {service.isActive ? 'Active' : 'Hidden'}
                </span>
              </div>
              <p className="mt-4 line-clamp-2 min-h-10 text-sm leading-relaxed text-[#536F79]">{service.description}</p>
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#DCE8ED] pt-3">
                <div className="min-w-0 flex-1 basis-[calc(50%-0.5rem)] sm:basis-auto">
                  <p className="text-[11px] uppercase tracking-wide text-[#858585]">Price</p>
                  <p className="truncate text-sm font-semibold text-[#152127]">{service.pricePhp}</p>
                </div>
                <div className="min-w-0 flex-1 basis-[calc(50%-0.5rem)] text-right sm:basis-auto">
                  <p className="text-[11px] uppercase tracking-wide text-[#858585]">Reservation</p>
                  <p className="truncate text-sm font-medium text-[#536F79]">{service.reservationFeePhp}</p>
                </div>
                <button
                  type="button"
                  onClick={() => { setError(null); setNotice(null); setEditing({ ...prepareService(service), orderFields: getServiceOrderFields(service) }); }}
                  className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full border border-[#BFEAF4] bg-[#E4F8FC] px-4 py-2 text-xs font-semibold text-[#087fa1] transition-colors hover:bg-[#D3F3F9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0799bf] sm:ml-auto sm:w-auto"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit service
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {editing && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/35 p-4 backdrop-blur-[1px]" role="dialog" aria-modal="true" aria-labelledby="service-editor-title" onClick={() => setEditing(null)}>
          <form onSubmit={(event) => void saveService(event)} onClick={(event) => event.stopPropagation()} className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-[24px] border border-[#DCE8ED] bg-[#FFFFFF] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#DCE8ED] px-5 py-4 sm:px-7">
              <div>
                <h2 id="service-editor-title" className="text-xl font-bold text-[#151515]">Edit service</h2>
                <p className="mt-1 text-sm text-[#667982]">Update the customer-facing information and pricing.</p>
              </div>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close service editor" className="rounded-xl p-2 text-[#667982] hover:bg-[#F5FAFC]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-7">
              {error && <div role="alert" className="rounded-xl border border-[#F2C5B9] bg-[#FFF0EA] px-3 py-2 text-sm text-[#A63A27]">{error}</div>}
              <label className="flex items-center justify-between gap-4 rounded-2xl border border-[#DCE8ED] bg-white px-4 py-3">
                <span><span className="block text-sm font-semibold text-[#151515]">Show this service to customers</span><span className="mt-0.5 block text-xs text-[#667982]">Hidden services stay in this setup list.</span></span>
                <input type="checkbox" checked={editing.isActive} onChange={(event) => updateEditing('isActive', event.target.checked)} className="h-5 w-5 accent-[#28785D]" />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Service name"><input required minLength={2} maxLength={100} value={editing.serviceName} onChange={(event) => updateEditing('serviceName', event.target.value)} className={inputClass} /></Field>
                <Field label="Category">
                  <select value={editing.category} onChange={(event) => updateEditing('category', event.target.value as ServiceItem['category'])} className={inputClass}>
                    {CATEGORIES.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
                  </select>
                </Field>
                <Field label="Category label"><input required maxLength={80} value={editing.categoryLabel} onChange={(event) => updateEditing('categoryLabel', event.target.value)} className={inputClass} /></Field>
                <Field label="Customer-facing price"><input maxLength={120} placeholder="e.g. ₱120 per mug or Price on request" value={editing.pricePhp} onChange={(event) => updateEditing('pricePhp', event.target.value)} className={inputClass} /></Field>
                <Field label="Base price (PHP)"><input type="number" min="0" max="1000000" step="0.01" value={editing.basePricePhp ?? ''} onChange={(event) => updateEditing('basePricePhp', event.target.value === '' ? null : Number(event.target.value))} className={inputClass} /></Field>
                <Field label="Size or options"><input maxLength={160} value={editing.sizeNote ?? ''} onChange={(event) => updateEditing('sizeNote', event.target.value)} className={inputClass} /></Field>
                <Field label="Description" className="sm:col-span-2"><textarea rows={3} maxLength={1000} value={editing.description} onChange={(event) => updateEditing('description', event.target.value)} className={inputClass} /></Field>
                <Field label="Inquiry guidance" className="sm:col-span-2"><textarea rows={2} maxLength={500} value={editing.inquiryGuidance} onChange={(event) => updateEditing('inquiryGuidance', event.target.value)} className={inputClass} /></Field>
                <Field label="Image path"><input maxLength={500} placeholder="/services/example.jpg" value={editing.imageSrc ?? ''} onChange={(event) => updateEditing('imageSrc', event.target.value)} className={inputClass} /></Field>
                <Field label="Accent"><select value={editing.accent} onChange={(event) => updateEditing('accent', event.target.value as ServiceItem['accent'])} className={inputClass}><option value="cyan">Cyan</option><option value="magenta">Magenta</option><option value="yellow">Yellow</option></select></Field>
                <Field label="Card color">
                  <div className="flex h-11 items-center gap-3 rounded-xl border border-[#DCE8ED] bg-white px-3">
                    <input type="color" value={editing.pastelHex} onChange={(event) => updateEditing('pastelHex', event.target.value.toUpperCase())} className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0" />
                    <span className="text-sm font-medium uppercase text-[#536F79]">{editing.pastelHex}</span>
                  </div>
                </Field>
              </div>

              <details className="rounded-2xl border border-[#DCE8ED] bg-white px-4 py-3">
                <summary className="cursor-pointer text-sm font-semibold text-[#536F79] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0799bf]">
                  Optional reservation fee settings
                </summary>
                <p className="mt-2 text-xs leading-5 text-[#667982]">
                  These values are used by inquiry chat when customers ask to add a reservation fee.
                </p>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <Field label="Reservation fee text"><input maxLength={120} placeholder="e.g. ₱150 reservation" value={editing.reservationFeePhp} onChange={(event) => updateEditing('reservationFeePhp', event.target.value)} className={inputClass} /></Field>
                  <Field label="Reservation amount (PHP)"><input type="number" min="0" max="1000000" step="0.01" value={editing.reservationFeeAmount ?? ''} onChange={(event) => updateEditing('reservationFeeAmount', event.target.value === '' ? null : Number(event.target.value))} className={inputClass} /></Field>
                </div>
              </details>

              <section className="space-y-4 rounded-2xl border border-[#DCE8ED] bg-white p-4 sm:p-5" aria-labelledby="order-fields-heading">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 id="order-fields-heading" className="text-base font-bold text-[#151515]">Customer order form</h3>
                    <p className="mt-1 max-w-xl text-sm leading-5 text-[#667982]">Choose the questions customers see when they request this service. Existing service questions are preloaded.</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#F5F1EA] px-3 py-1 text-xs font-semibold text-[#667982]">{(editing.orderFields ?? []).length} / 20 fields</span>
                </div>

                <div className="flex flex-wrap gap-2" aria-label="Add a form field">
                  {ORDER_FIELD_KINDS.map((kind) => (
                    <button key={kind.value} type="button" disabled={(editing.orderFields ?? []).length >= 20} onClick={() => addOrderField(kind.value)} className="min-h-10 rounded-full border border-[#BFEAF4] bg-[#F0FBFD] px-3.5 text-xs font-semibold text-[#087fa1] transition-colors hover:bg-[#E4F8FC] disabled:cursor-not-allowed disabled:opacity-50">
                      + {kind.label}
                    </button>
                  ))}
                </div>

                {(editing.orderFields ?? []).length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#DCE8ED] px-4 py-5 text-sm text-[#667982]">No custom questions. Customers will see the standard shared request fields.</p>
                ) : (
                  <ol className="space-y-3">
                    {(editing.orderFields ?? []).map((field, index, fields) => (
                      <li key={field.key} className="min-w-0 rounded-xl border border-[#DCE8ED] bg-[#FFFFFF] p-3.5 sm:p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#E4F8FC] text-xs font-bold text-[#087fa1]">{index + 1}</span>
                            <p className="truncate text-sm font-semibold text-[#151515]">{field.label || 'Untitled field'}</p>
                          </div>
                          <div className="flex items-center gap-1">
                            <button type="button" aria-label={`Move ${field.label} up`} disabled={index === 0} onClick={() => moveOrderField(index, -1)} className="min-h-10 rounded-lg border border-[#DCE8ED] px-3 text-xs font-medium text-[#536F79] hover:bg-white disabled:opacity-40">↑</button>
                            <button type="button" aria-label={`Move ${field.label} down`} disabled={index === fields.length - 1} onClick={() => moveOrderField(index, 1)} className="min-h-10 rounded-lg border border-[#DCE8ED] px-3 text-xs font-medium text-[#536F79] hover:bg-white disabled:opacity-40">↓</button>
                            <button type="button" aria-label={`Remove ${field.label}`} onClick={() => removeOrderField(index)} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#F1D0C7] px-3 text-xs font-semibold text-[#A43A2B] hover:bg-[#FFF2EF]"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove</button>
                          </div>
                        </div>
                        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                          <Field label="Field label"><input required maxLength={80} value={field.label} onChange={(event) => updateOrderField(index, { label: event.target.value })} className={inputClass} /></Field>
                          <Field label="Field type"><select value={field.kind} onChange={(event) => {
                            const kind = event.target.value as ServiceOrderFieldKind;
                            updateOrderField(index, { kind, options: kind === 'select' ? (field.options?.length ? field.options : ['Option 1', 'Option 2']) : undefined, defaultValue: kind === 'select' && field.options?.includes(field.defaultValue ?? '') ? field.defaultValue : undefined });
                          }} className={inputClass}>{ORDER_FIELD_KINDS.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}</select></Field>
                          {field.kind !== 'checkbox' && field.kind !== 'artwork' && field.kind !== 'date' && <Field label="Placeholder"><input maxLength={160} value={field.placeholder ?? ''} onChange={(event) => updateOrderField(index, { placeholder: event.target.value })} className={inputClass} /></Field>}
                          <Field label="Help text"><input maxLength={240} value={field.helperText ?? ''} onChange={(event) => updateOrderField(index, { helperText: event.target.value })} className={inputClass} /></Field>
                          {field.kind === 'select' && <Field label="Dropdown choices (one per line)" className="sm:col-span-2"><textarea required rows={3} maxLength={1600} value={(field.options ?? []).join('\n')} onChange={(event) => {
                            const options = event.target.value.split('\n').map((option) => option.trim()).filter(Boolean).slice(0, 20);
                            updateOrderField(index, { options, defaultValue: options.includes(field.defaultValue ?? '') ? field.defaultValue : undefined });
                          }} className={`${inputClass} h-auto min-h-20 py-2.5`} /></Field>}
                          <label className="flex min-h-11 items-center gap-2.5 rounded-xl border border-[#DCE8ED] bg-white px-3.5 text-sm font-medium text-[#536F79]">
                            <input type="checkbox" checked={Boolean(field.required)} onChange={(event) => updateOrderField(index, { required: event.target.checked })} className="h-4 w-4 accent-[#0799bf]" /> Required
                          </label>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE8ED] px-5 py-4 sm:px-7">
              <p className="text-xs text-[#667982]">The base price is used for automatic inquiry estimates.</p>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setEditing(null)} className="rounded-full border border-[#DCE8ED] bg-white px-4 py-2.5 text-sm font-medium text-[#536F79] hover:bg-[#F5FAFC]">Cancel</button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-[#087fa1] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#076d89] disabled:opacity-60">
                  <Check className="h-4 w-4" aria-hidden="true" />{saving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </div>
          </form>
        </div>,
        document.body,
      )}

    </div>
  );
}

const inputClass = 'mt-1.5 h-11 w-full rounded-xl border border-[#DCE8ED] bg-white px-3.5 text-sm text-[#151515] focus:border-[#0799bf]';

function Field({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  return <label className={className}><span className="block text-xs font-semibold text-[#536F79]">{label}</span>{children}</label>;
}
