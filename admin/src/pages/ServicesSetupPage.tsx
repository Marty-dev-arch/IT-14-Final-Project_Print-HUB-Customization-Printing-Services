import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Check, ImagePlus, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { AdminModal } from '../components/AdminModal';
import { ALL_SERVICES } from '../../../src/data/services';
import { getServiceOrderFields } from '../../../src/data/serviceOrderFields';
import { ServiceArtwork } from '../../../src/components/ServiceArtwork';
import type { ServiceItem, ServiceOrderField, ServiceOrderFieldKind } from '../../../src/types/domain';
import { apiRequest, getCachedApiResponse, SERVICE_NAMES } from '../lib/api';
import { prepareImageUpload } from '../lib/imageUpload';
import { startVisiblePolling } from '../lib/visiblePolling';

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

type ServicesPayload = { overrides: ServiceItem[]; services?: ServiceItem[] };

function mergeServices({ overrides, services: currentServices = [] }: ServicesPayload): ServiceItem[] {
  const byId = new Map(overrides.map((service) => [service.id, service]));
  const currentById = new Map(currentServices.map((service) => [service.id, service]));
  return ALL_SERVICES
    .map((base) => {
      const override = byId.get(base.id);
      return prepareService({
        ...base,
        ...currentById.get(base.id),
        ...override,
        orderFormConfigured: Boolean(override && Object.prototype.hasOwnProperty.call(override, 'orderFields')),
      });
    })
    .filter((service) => !service.isDeleted);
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
    select: 'Choose an option', checkbox: 'Confirm this option', date: 'Date', artwork: 'Upload artwork',
  };
  return {
    key: `field_${Date.now().toString(36)}_${index}_${Math.random().toString(36).slice(2, 7)}`,
    label: labels[kind],
    kind,
    required: false,
    ...(kind === 'select' ? { options: ['Option 1', 'Option 2'] } : {}),
    ...(kind === 'artwork' ? { artworkAccept: 'images' as const, maxFileSizeMb: 5 } : {}),
  };
}

export function ServicesSetupPage() {
  const [services, setServices] = useState<ServiceItem[]>(() => {
    const cached = getCachedApiResponse<ServicesPayload>('/api/admin/services');
    return cached ? mergeServices(cached) : [];
  });
  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(() => !getCachedApiResponse('/api/admin/services'));
  const [saving, setSaving] = useState(false);
  const [processingImage, setProcessingImage] = useState(false);
  const [processingTemplateId, setProcessingTemplateId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadServices = useCallback(async (silent = false) => {
    const cached = getCachedApiResponse<ServicesPayload>('/api/admin/services');
    if (!silent && cached) {
      setServices(mergeServices(cached));
      setLoading(false);
    } else if (!silent) setLoading(true);
    try {
      const payload = await apiRequest<ServicesPayload>('/api/admin/services');
      setServices(mergeServices(payload));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load service settings.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadServices();
    const stopPolling = startVisiblePolling(() => loadServices(true), 30_000);
    return stopPolling;
  }, [loadServices]);

  const visibleServices = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return services;
    return services.filter((service) =>
      `${service.serviceName} ${service.categoryLabel} ${service.description}`.toLowerCase().includes(query),
    );
  }, [search, services]);

  async function saveService(event: FormEvent) {
    event.preventDefault();
    if (!editing || saving || processingImage || processingTemplateId) return;
    if (editing.id === 'a4-calendar') {
      const templates = editing.calendarTemplates ?? [];
      const names = templates.map((template) => template.name.trim().toLowerCase());
      if (templates.length > 10) {
        setError('A calendar can have up to 10 templates. Remove one before adding another.');
        return;
      }
      if (templates.some((template) => !template.name.trim() || !template.imageSrc.trim())) {
        setError('Add a name and preview image to each calendar template before saving.');
        return;
      }
      if (new Set(names).size !== names.length) {
        setError('Each calendar template needs a different name.');
        return;
      }
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    const payload = prepareService({
      ...editing,
      ...(editing.id === 'a4-calendar' ? { orderFields: (editing.orderFields ?? []).filter((field) => field.key !== 'calendarTemplate') } : {}),
      orderFormConfigured: true,
    });
    try {
      const result = await apiRequest<{ service: ServiceItem }>(`/api/admin/services/${encodeURIComponent(payload.id)}`, {
        method: 'PATCH',
        body: payload,
      });
      const updated = prepareService(result.service);
      setServices((current) => current.map((service) => service.id === updated.id ? updated : service));
      SERVICE_NAMES[updated.id] = updated.serviceName;
      setEditing(null);
      setNotice(`${updated.serviceName} settings saved. Customer request forms will update automatically.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save service settings.');
    } finally {
      setSaving(false);
    }
  }

  function updateEditing<K extends keyof ServiceItem>(key: K, value: ServiceItem[K]) {
    setEditing((current) => current ? { ...current, [key]: value } : current);
  }

  async function selectServiceImage(file: File | undefined) {
    if (!file) return;
    setError(null);
    setProcessingImage(true);
    try {
      const imageSrc = await prepareImageUpload(file);
      updateEditing('imageSrc', imageSrc);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to prepare this image. Choose another image and try again.');
    } finally {
      setProcessingImage(false);
    }
  }

  function addCalendarTemplate() {
    setError(null);
    const id = `calendar-${globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`}`;
    setEditing((current) => current ? {
      ...current,
      calendarTemplates: [...(current.calendarTemplates ?? []), {
        id,
        name: `Calendar design ${(current.calendarTemplates?.length ?? 0) + 1}`,
        imageSrc: '',
        isActive: true,
      }],
    } : current);
  }

  function updateCalendarTemplate(templateId: string, patch: { name?: string; isActive?: boolean; imageSrc?: string }) {
    setEditing((current) => current ? {
      ...current,
      calendarTemplates: (current.calendarTemplates ?? []).map((template) => template.id === templateId ? { ...template, ...patch } : template),
    } : current);
  }

  function removeCalendarTemplate(templateId: string) {
    setEditing((current) => current ? {
      ...current,
      calendarTemplates: (current.calendarTemplates ?? []).filter((template) => template.id !== templateId),
    } : current);
  }

  async function selectCalendarTemplateImage(templateId: string, file: File | undefined) {
    if (!file) return;
    setError(null);
    setProcessingTemplateId(templateId);
    try {
      const imageSrc = await prepareImageUpload(file);
      updateCalendarTemplate(templateId, { imageSrc });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to prepare this template image. Choose another image and try again.');
    } finally {
      setProcessingTemplateId(null);
    }
  }

  function updateOrderField(index: number, patch: Partial<ServiceOrderField>) {
    setEditing((current) => {
      if (!current) return current;
      const currentFields = current.orderFields ?? [];
      const editedField = currentFields[index];
      const nextFields = currentFields.map((field, fieldIndex) => {
        if (fieldIndex === index) return { ...field, ...patch };
        const condition = field.condition;
        if (!condition || condition.fieldKey !== editedField?.key) return field;
        const parentKind = patch.kind ?? editedField.kind;
        if (parentKind !== 'select' && parentKind !== 'checkbox') return { ...field, condition: undefined };
        if (parentKind === 'checkbox' && condition.value !== 'true' && condition.value !== 'false') {
          return { ...field, condition: { ...condition, value: 'true' } };
        }
        const parentOptions = patch.options ?? editedField.options;
        if (parentKind === 'select' && parentOptions && !parentOptions.includes(condition.value)) {
          return parentOptions.length ? { ...field, condition: { ...condition, value: parentOptions[0]! } } : { ...field, condition: undefined };
        }
        return field;
      });
      return { ...current, orderFields: nextFields };
    });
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
      const moving = fields[index]!;
      const other = fields[target]!;
      if (direction < 0 && moving.condition?.fieldKey === other.key) return current;
      if (direction > 0 && other.condition?.fieldKey === moving.key) return current;
      [fields[index], fields[target]] = [fields[target]!, fields[index]!];
      return { ...current, orderFields: fields };
    });
  }

  function removeOrderField(index: number) {
    setEditing((current) => {
      if (!current) return current;
      const removedKey = current.orderFields?.[index]?.key;
      const removedArtwork = current.orderFields?.[index]?.kind === 'artwork';
      return {
        ...current,
        orderFields: (current.orderFields ?? [])
          .filter((_, fieldIndex) => fieldIndex !== index)
          .map((field) => ({
            ...field,
            ...(field.condition?.fieldKey === removedKey ? { condition: undefined } : {}),
            ...(removedArtwork ? { requiredWithoutArtwork: undefined } : {}),
          })),
      };
    });
  }

  return (
    <div className="w-full space-y-6 pb-4">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-2xl text-sm text-[#667982]">Manage service details, pricing, reservation fees, and availability shown to customers.</p>
        <div className="rounded-2xl border border-[#DCE8ED] bg-[#FFFFFF]/85 px-4 py-2.5 text-sm text-[#667982]">
          <span className="font-semibold text-[#151515]">{services.length}</span> services · <span className="font-semibold text-[#28785D]">{services.filter((service) => service.isActive).length}</span> active
        </div>
      </section>

      {error && !editing && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F2C5B9] bg-[#FFF0EA] px-4 py-3 text-sm text-[#A63A27]">
          <span>{services.length ? `Refresh failed: ${error}. Showing the last loaded services.` : error}</span>
          <button type="button" onClick={() => void loadServices(false)} className="min-h-10 rounded-xl border border-[#E7B4A9] bg-white px-3 font-semibold">Retry</button>
        </div>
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
      ) : error && services.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#667982]">Service settings could not be loaded. Use Retry above.</p>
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
                  <p className="text-xs text-[#858585]">Price</p>
                  <p className="truncate text-sm font-semibold text-[#152127]">{service.pricePhp}</p>
                </div>
                <div className="min-w-0 flex-1 basis-[calc(50%-0.5rem)] text-right sm:basis-auto">
                  <p className="text-xs text-[#858585]">Reservation</p>
                  <p className="truncate text-sm font-medium text-[#536F79]">{service.reservationFeePhp}</p>
                </div>
                <button
                  type="button"
                  onClick={() => { setError(null); setNotice(null); setEditing({ ...prepareService(service), orderFields: (service.orderFormConfigured ? [...(service.orderFields ?? [])] : getServiceOrderFields(service)).filter((field) => field.key !== 'calendarTemplate'), orderFormConfigured: true }); }}
                  className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full border border-[#BFEAF4] bg-[#E4F8FC] px-4 py-2 text-xs font-semibold text-[#087fa1] transition-colors hover:bg-[#D3F3F9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0799bf] sm:ml-auto sm:w-auto"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit service
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {editing && (
        <AdminModal ariaLabelledBy="service-editor-title" onBackdropClick={() => setEditing(null)}>
          <form onSubmit={(event) => void saveService(event)} className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-[24px] border border-[#DCE8ED] bg-[#FFFFFF] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#DCE8ED] px-5 py-4 sm:px-7">
              <div>
                <h2 id="service-editor-title" className="text-xl font-bold text-[#151515]">Edit {editing.serviceName}</h2>
                <p className="mt-1 text-sm text-[#667982]">{editing.categoryLabel} · Update customer information, pricing, and the request form for this service.</p>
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
                <div className="sm:col-span-2">
                  <span className="block text-xs font-semibold text-[#536F79]">Service image</span>
                  <div className="mt-1.5 grid gap-3 rounded-2xl border border-[#DCE8ED] bg-[#F8FBFC] p-3 sm:grid-cols-[minmax(0,1fr)_minmax(13rem,0.8fr)] sm:items-center sm:p-4">
                    <div className="aspect-[16/9] max-h-64 overflow-hidden rounded-xl border border-[#DCE8ED] bg-white">
                      {editing.imageSrc ? (
                        <img src={editing.imageSrc} alt={`${editing.serviceName} image preview`} className="h-full w-full object-contain" />
                      ) : (
                        <div className="flex h-full items-center justify-center p-4" style={{ backgroundColor: editing.pastelHex }}>
                          <ServiceArtwork serviceId={editing.id} pastelHex={editing.pastelHex} className="max-h-full max-w-[180px]" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 space-y-2.5">
                      <label htmlFor="service-image-upload" className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#BFEAF4] bg-white px-4 py-2.5 text-sm font-semibold text-[#087fa1] transition-colors hover:bg-[#F0FBFD] sm:w-auto ${processingImage ? 'pointer-events-none opacity-60' : ''}`}>
                        <ImagePlus className="h-4 w-4" aria-hidden="true" />
                        {processingImage ? 'Preparing image…' : editing.imageSrc ? 'Replace image' : 'Upload image'}
                        <input
                          id="service-image-upload"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          disabled={processingImage}
                          onChange={(event) => {
                            const file = event.currentTarget.files?.[0];
                            event.currentTarget.value = '';
                            void selectServiceImage(file);
                          }}
                        />
                      </label>
                      <p className="text-xs leading-5 text-[#667982]">JPG, PNG, or WebP · up to 8 MB. The image is optimized before it is saved.</p>
                      {processingImage && <p className="text-xs font-medium text-[#087fa1]" role="status">Preparing image preview…</p>}
                    </div>
                  </div>
                  <div className="mt-3">
                    <Field label="Image URL or path (optional)"><input disabled={processingImage} maxLength={500} placeholder="/services/example.jpg or https://…" value={editing.imageSrc?.startsWith('data:image/') ? '' : editing.imageSrc ?? ''} onChange={(event) => updateEditing('imageSrc', event.target.value)} className={inputClass} /></Field>
                    {editing.imageSrc?.startsWith('data:image/') && <p className="mt-1 text-[11px] text-[#667982]">An uploaded image is selected. Paste a URL or path here to use it instead.</p>}
                  </div>
                </div>
                {editing.id === 'a4-calendar' && (
                  <section className="space-y-4 rounded-2xl border border-[#DCE8ED] bg-white p-4 sm:col-span-2 sm:p-5" aria-labelledby="calendar-templates-title">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 id="calendar-templates-title" className="text-base font-bold text-[#151515]">Calendar templates</h3>
                        <p className="mt-1 text-sm leading-5 text-[#667982]">Active templates appear as image cards in the customer order form. JPG, PNG, and WebP images are optimized before saving.</p>
                      </div>
                      <button type="button" disabled={(editing.calendarTemplates?.length ?? 0) >= 10 || Boolean(processingTemplateId)} onClick={addCalendarTemplate} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[#BFEAF4] bg-[#F0FBFD] px-4 text-sm font-semibold text-[#087fa1] hover:bg-[#E4F8FC] disabled:cursor-not-allowed disabled:opacity-50">
                        <Plus className="h-4 w-4" aria-hidden="true" /> Add template
                      </button>
                    </div>
                    {(editing.calendarTemplates ?? []).length === 0 ? (
                      <p className="rounded-xl border border-dashed border-[#DCE8ED] px-4 py-5 text-sm text-[#667982]">No templates yet. Add a template to let customers choose a calendar design.</p>
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {(editing.calendarTemplates ?? []).map((template, index) => (
                          <article key={template.id} className="min-w-0 rounded-xl border border-[#DCE8ED] bg-[#F8FBFC] p-3">
                            <div className="flex items-start gap-3">
                              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#DCE8ED] bg-white">
                                {template.imageSrc ? <img src={template.imageSrc} alt={`${template.name || 'Calendar template'} preview`} className="h-full w-full object-contain" /> : <ImagePlus className="h-7 w-7 text-[#9aadb5]" aria-hidden="true" />}
                              </div>
                              <div className="min-w-0 flex-1 space-y-2">
                                <Field label="Template name"><input required maxLength={80} value={template.name} onChange={(event) => updateCalendarTemplate(template.id, { name: event.target.value })} className={inputClass} /></Field>
                                <label className="inline-flex min-h-9 items-center gap-2 text-xs font-medium text-[#536F79]">
                                  <input type="checkbox" checked={template.isActive} onChange={(event) => updateCalendarTemplate(template.id, { isActive: event.target.checked })} className="h-4 w-4 accent-[#28785D]" /> Available to customers
                                </label>
                              </div>
                            </div>
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <label htmlFor={`calendar-template-image-${template.id}`} className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#BFEAF4] bg-white px-3 text-xs font-semibold text-[#087fa1] hover:bg-[#F0FBFD] ${processingTemplateId === template.id ? 'pointer-events-none opacity-60' : ''}`}>
                                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                                {processingTemplateId === template.id ? 'Preparing…' : template.imageSrc ? 'Replace image' : 'Upload image'}
                                <input id={`calendar-template-image-${template.id}`} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={Boolean(processingTemplateId)} onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void selectCalendarTemplateImage(template.id, file); }} />
                              </label>
                              <button type="button" onClick={() => removeCalendarTemplate(template.id)} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[#F1D0C7] bg-white px-3 text-xs font-semibold text-[#A43A2B] hover:bg-[#FFF2EF]"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove</button>
                              <span className="text-[11px] text-[#667982]">Template {index + 1}</span>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-[#667982]">Up to 10 templates. Each needs a unique name and an image (up to 8 MB before optimization).</p>
                  </section>
                )}
                <Field label="Accent"><select value={editing.accent} onChange={(event) => updateEditing('accent', event.target.value as ServiceItem['accent'])} className={inputClass}><option value="cyan">Cyan</option><option value="magenta">Magenta</option><option value="yellow">Yellow</option></select></Field>
                <Field label="Card color">
                  <div className="flex h-11 items-center gap-3 rounded-xl border border-[#DCE8ED] bg-white px-3">
                    <input type="color" value={editing.pastelHex} onChange={(event) => updateEditing('pastelHex', event.target.value.toUpperCase())} className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0" />
                    <span className="text-sm font-medium text-[#536F79]">{editing.pastelHex}</span>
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
                    <p className="mt-1 max-w-xl text-sm leading-5 text-[#667982]">These fields directly control the Service Request Details customers see for <strong>{editing.serviceName}</strong>. Saved answers on earlier requests are preserved.</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#F5F1EA] px-3 py-1 text-xs font-semibold text-[#667982]">{(editing.orderFields ?? []).length} / 20 fields</span>
                </div>

                <div className="flex flex-wrap gap-2" aria-label="Add a form field">
                  {ORDER_FIELD_KINDS.map((kind) => (
                    <button key={kind.value} type="button" disabled={(editing.orderFields ?? []).length >= 20 || (kind.value === 'artwork' && Boolean(editing.orderFields?.some((field) => field.kind === 'artwork')))} onClick={() => addOrderField(kind.value)} className="min-h-10 rounded-full border border-[#BFEAF4] bg-[#F0FBFD] px-3.5 text-xs font-semibold text-[#087fa1] transition-colors hover:bg-[#E4F8FC] disabled:cursor-not-allowed disabled:opacity-50">
                      + {kind.label}
                    </button>
                  ))}
                </div>

                {(editing.orderFields ?? []).length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#DCE8ED] px-4 py-5 text-sm text-[#667982]">No service-specific fields are configured. Shared customer, delivery, and message fields remain available.</p>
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
                            const keepValidation = (kind === 'number' && ['whole-number', 'positive-whole-number'].includes(field.validation ?? ''))
                              || (kind === 'text' && field.validation === 'calendar-year')
                              || (kind === 'date' && field.validation === 'today-or-future');
                            updateOrderField(index, { kind, options: kind === 'select' ? (field.options?.length ? field.options : ['Option 1', 'Option 2']) : undefined, defaultValue: kind === 'select' && field.options?.includes(field.defaultValue ?? '') ? field.defaultValue : undefined, validation: keepValidation ? field.validation : undefined, min: kind === 'number' ? field.min : undefined, max: kind === 'number' ? field.max : undefined, maxLength: ['text', 'textarea'].includes(kind) ? field.maxLength : undefined, artworkAccept: kind === 'artwork' ? field.artworkAccept ?? 'images' : undefined, maxFileSizeMb: kind === 'artwork' ? field.maxFileSizeMb ?? 5 : undefined });
                          }} className={inputClass}>{ORDER_FIELD_KINDS.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}</select></Field>
                          {field.kind !== 'checkbox' && field.kind !== 'artwork' && field.kind !== 'date' && <Field label="Placeholder"><input maxLength={160} value={field.placeholder ?? ''} onChange={(event) => updateOrderField(index, { placeholder: event.target.value })} className={inputClass} /></Field>}
                          <Field label="Help text"><input maxLength={240} value={field.helperText ?? ''} onChange={(event) => updateOrderField(index, { helperText: event.target.value })} className={inputClass} /></Field>
                          {field.kind === 'select' && <Field label="Dropdown choices (one per line)" className="sm:col-span-2"><textarea required rows={3} maxLength={1600} value={(field.options ?? []).join('\n')} onChange={(event) => {
                            const options = event.target.value.split('\n').map((option) => option.trim()).filter(Boolean).slice(0, 20);
                            updateOrderField(index, { options, defaultValue: options.includes(field.defaultValue ?? '') ? field.defaultValue : undefined });
                          }} className={`${inputClass} h-auto min-h-20 py-2.5`} /></Field>}
                          {field.kind === 'select' && <Field label="Default choice"><select value={field.defaultValue ?? ''} onChange={(event) => updateOrderField(index, { defaultValue: event.target.value || undefined })} className={inputClass}><option value="">No default</option>{(field.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}</select></Field>}
                          {['text', 'textarea', 'number', 'date'].includes(field.kind) && <Field label="Default value"><input type={field.kind === 'date' ? 'date' : field.kind === 'number' ? 'number' : 'text'} maxLength={field.kind === 'number' || field.kind === 'date' ? undefined : field.maxLength ?? 500} min={field.kind === 'number' ? field.min : undefined} max={field.kind === 'number' ? field.max : undefined} value={field.defaultValue ?? ''} onChange={(event) => updateOrderField(index, { defaultValue: event.target.value || undefined })} className={inputClass} /></Field>}
                          {field.kind === 'checkbox' && <label className="flex min-h-11 items-center gap-2.5 rounded-xl border border-[#DCE8ED] bg-white px-3.5 text-sm font-medium text-[#536F79]"><input type="checkbox" checked={field.defaultValue === 'true'} onChange={(event) => updateOrderField(index, { defaultValue: event.target.checked ? 'true' : 'false' })} className="h-4 w-4 accent-[#0799bf]" />Checked by default</label>}
                          {field.kind === 'number' && <><Field label="Minimum value"><input type="number" value={field.min ?? ''} onChange={(event) => updateOrderField(index, { min: event.target.value === '' ? undefined : Number(event.target.value) })} className={inputClass} /></Field><Field label="Maximum value"><input type="number" value={field.max ?? ''} onChange={(event) => updateOrderField(index, { max: event.target.value === '' ? undefined : Number(event.target.value) })} className={inputClass} /></Field></>}
                          {['text', 'textarea'].includes(field.kind) && <Field label="Maximum characters"><input type="number" min={1} max={500} value={field.maxLength ?? ''} onChange={(event) => updateOrderField(index, { maxLength: event.target.value === '' ? undefined : Math.min(500, Math.max(1, Number(event.target.value))) })} className={inputClass} /></Field>}
                          {(field.kind === 'number' || field.kind === 'text' || field.kind === 'date') && <Field label="Validation rule"><select value={field.validation ?? ''} onChange={(event) => updateOrderField(index, { validation: (event.target.value || undefined) as ServiceOrderField['validation'] })} className={inputClass}><option value="">Standard validation</option>{field.kind === 'number' && <><option value="whole-number">Whole number</option><option value="positive-whole-number">Whole number greater than zero</option></>}{field.kind === 'text' && <option value="calendar-year">Four-digit year</option>}{field.kind === 'date' && <option value="today-or-future">Today or a future date</option>}</select></Field>}
                          {field.kind === 'artwork' && <><Field label="Accepted files"><select value={field.artworkAccept ?? 'images'} onChange={(event) => updateOrderField(index, { artworkAccept: event.target.value as ServiceOrderField['artworkAccept'] })} className={inputClass}><option value="images">Images only</option><option value="documents-and-images">Documents and images</option></select></Field><Field label="Maximum file size (MB)"><input type="number" min={1} max={5} step={1} value={field.maxFileSizeMb ?? 5} onChange={(event) => updateOrderField(index, { maxFileSizeMb: Math.max(1, Math.min(5, Math.round(Number(event.target.value) || 1))) })} className={inputClass} /><span className="mt-1 block text-[11px] text-[#667982]">1–5 MB per upload.</span></Field></>}
                          {index > 0 && fields.slice(0, index).some((parent) => (parent.kind === 'select' || parent.kind === 'checkbox') && !parent.condition) && <>
                            <Field label="Show condition"><select value={field.condition?.fieldKey ?? ''} onChange={(event) => {
                              const parent = fields.slice(0, index).find((candidate) => candidate.key === event.target.value);
                              const conditionValue = parent?.kind === 'checkbox' ? 'true' : parent?.options?.[0] ?? '';
                              updateOrderField(index, { condition: parent ? { fieldKey: parent.key, value: conditionValue } : undefined });
                            }} className={inputClass}><option value="">Always show</option>{fields.slice(0, index).filter((parent) => (parent.kind === 'select' || parent.kind === 'checkbox') && !parent.condition).map((parent) => <option key={parent.key} value={parent.key}>{parent.label}</option>)}</select></Field>
                            {field.condition && <><Field label="When answer is"><select value={field.condition.value} onChange={(event) => updateOrderField(index, { condition: { ...field.condition!, value: event.target.value } })} className={inputClass}>{(fields.find((parent) => parent.key === field.condition?.fieldKey)?.kind === 'checkbox' ? ['true', 'false'] : fields.find((parent) => parent.key === field.condition?.fieldKey)?.options ?? []).map((option) => <option key={option} value={option}>{option === 'true' ? 'Checked' : option === 'false' ? 'Not checked' : option}</option>)}</select></Field><label className="flex min-h-11 items-center gap-2.5 rounded-xl border border-[#DCE8ED] bg-white px-3.5 text-sm font-medium text-[#536F79]"><input type="checkbox" checked={Boolean(field.condition.requiredWhenMatched)} onChange={(event) => updateOrderField(index, { condition: { ...field.condition!, requiredWhenMatched: event.target.checked || undefined } })} className="h-4 w-4 accent-[#0799bf]" />Required when shown</label></>}
                          </>}
                          <label className="flex min-h-11 items-center gap-2.5 rounded-xl border border-[#DCE8ED] bg-white px-3.5 text-sm font-medium text-[#536F79]">
                            <input type="checkbox" checked={Boolean(field.required)} onChange={(event) => updateOrderField(index, { required: event.target.checked })} className="h-4 w-4 accent-[#0799bf]" /> Required
                          </label>
                          {field.kind !== 'artwork' && fields.some((candidate) => candidate.kind === 'artwork') && <label className="flex min-h-11 items-center gap-2.5 rounded-xl border border-[#DCE8ED] bg-white px-3.5 text-sm font-medium text-[#536F79]"><input type="checkbox" checked={Boolean(field.requiredWithoutArtwork)} onChange={(event) => updateOrderField(index, { requiredWithoutArtwork: event.target.checked || undefined })} className="h-4 w-4 accent-[#0799bf]" />Required only when no artwork is uploaded</label>}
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
                <button type="submit" disabled={saving || processingImage || Boolean(processingTemplateId)} className="inline-flex items-center gap-2 rounded-full bg-[#087fa1] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#076d89] disabled:opacity-60">
                  <Check className="h-4 w-4" aria-hidden="true" />{saving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </div>
          </form>
        </AdminModal>
      )}

    </div>
  );
}

const inputClass = 'mt-1.5 h-11 w-full rounded-xl border border-[#DCE8ED] bg-white px-3.5 text-sm text-[#151515] focus:border-[#0799bf]';

function Field({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  return <label className={className}><span className="block text-xs font-semibold text-[#536F79]">{label}</span>{children}</label>;
}
