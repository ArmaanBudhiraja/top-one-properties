'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Loader2,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import {
  AREA_UNITS,
  AreaUnit,
  AvailabilityStatus,
  DynamicFieldType,
  ListingType,
  PublicationStatus,
} from '@top-one/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  AdminDynamicFieldDef,
  AdminPropertyRecord,
  assignPropertyDynamicFields,
  createAdminDynamicField,
  createAdminProperty,
  deleteAdminPropertyMedia,
  listAdminDynamicFields,
  reorderAdminPropertyMedia,
  setAdminPrimaryMedia,
  updateAdminMediaMetadata,
  updateAdminProperty,
  updateAdminPropertyAvailability,
  publishAdminProperty,
  unpublishAdminProperty,
  archiveAdminProperty,
  uploadAdminPropertyMedia,
} from '@/lib/api/admin';
import { ApiClientError } from '@/lib/api/client';
import {
  fetchPropertyCategories,
  PublicPropertyCategory,
  PublicPropertyMedia,
  resolveMediaUrl,
} from '@/lib/api/properties';

interface PropertyFormProps {
  mode: 'create' | 'edit';
  initialProperty?: AdminPropertyRecord | null;
}

export function PropertyForm({ mode, initialProperty }: PropertyFormProps) {
  const router = useRouter();
  const [categories, setCategories] = useState<PublicPropertyCategory[]>([]);
  const [dynamicFields, setDynamicFields] = useState<AdminDynamicFieldDef[]>([]);

  // Core Form State
  const [title, setTitle] = useState(initialProperty?.title || '');
  const [description, setDescription] = useState(
    initialProperty?.description || '',
  );
  const [categoryId, setCategoryId] = useState(
    initialProperty?.category.id || '',
  );
  const [listingType, setListingType] = useState<ListingType>(
    initialProperty?.listingType || ListingType.SALE,
  );
  const [price, setPrice] = useState(
    initialProperty?.price !== null && initialProperty?.price !== undefined
      ? String(initialProperty.price)
      : '',
  );
  const [priceNegotiable, setPriceNegotiable] = useState(
    initialProperty?.priceNegotiable ?? false,
  );
  const [showPrice, setShowPrice] = useState(
    initialProperty?.showPrice ?? true,
  );
  const [areaValue, setAreaValue] = useState(
    initialProperty ? String(initialProperty.areaValue) : '',
  );
  const [areaUnit, setAreaUnit] = useState<AreaUnit>(
    initialProperty?.areaUnit || AreaUnit.SQ_YD,
  );
  const [locality, setLocality] = useState(initialProperty?.locality || '');
  const [city, setCity] = useState(initialProperty?.city || 'Ambala City');
  const [stateName, setStateName] = useState(
    initialProperty?.state || 'Haryana',
  );
  const [country, setCountry] = useState(initialProperty?.country || 'India');
  const [approximateAreaLabel, setApproximateAreaLabel] = useState(
    initialProperty?.approximateAreaLabel || '',
  );
  const [addressLine, setAddressLine] = useState(
    initialProperty?.addressLine || '',
  );
  const [latitude, setLatitude] = useState(
    initialProperty?.latitude !== null &&
      initialProperty?.latitude !== undefined
      ? String(initialProperty.latitude)
      : '',
  );
  const [longitude, setLongitude] = useState(
    initialProperty?.longitude !== null &&
      initialProperty?.longitude !== undefined
      ? String(initialProperty.longitude)
      : '',
  );
  const [showExactLocation, setShowExactLocation] = useState(
    initialProperty?.showExactLocation ?? true,
  );
  const [featuresText, setFeaturesText] = useState(
    initialProperty?.features.join(', ') || '',
  );
  const [availabilityStatus, setAvailabilityStatus] =
    useState<AvailabilityStatus>(
      initialProperty?.availabilityStatus || AvailabilityStatus.AVAILABLE,
    );
  const [publicationStatus, setPublicationStatus] =
    useState<PublicationStatus>(
      initialProperty?.publicationStatus || PublicationStatus.DRAFT,
    );
  const [isFeatured, setIsFeatured] = useState(
    initialProperty?.isFeatured ?? false,
  );
  const [seoTitle, setSeoTitle] = useState(initialProperty?.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(
    initialProperty?.seoDescription || '',
  );
  const [contactPhone, setContactPhone] = useState(
    initialProperty?.contactPhone || '',
  );
  const [contactEmail, setContactEmail] = useState(
    initialProperty?.contactEmail || '',
  );

  // Dynamic Attribute Values keyed by fieldDefinitionId
  const [fieldValues, setFieldValues] = useState<Record<string, unknown>>(() => {
    const initial: Record<string, unknown> = {};
    if (initialProperty?.attributes) {
      for (const attr of initialProperty.attributes) {
        initial[attr.fieldDefinitionId] = attr.value;
      }
    }
    return initial;
  });

  // Media Manager State
  const [media, setMedia] = useState<PublicPropertyMedia[]>(
    initialProperty?.media || [],
  );
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [uploadStatusMsg, setUploadStatusMsg] = useState<string | null>(null);
  const [altEdits, setAltEdits] = useState<Record<string, string>>({});

  // Custom Dynamic Field Modal
  const [fieldModalOpen, setFieldModalOpen] = useState(false);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<DynamicFieldType>(
    DynamicFieldType.TEXT,
  );
  const [newFieldUnit, setNewFieldUnit] = useState('');
  const [newFieldOptions, setNewFieldOptions] = useState('');
  const [creatingField, setCreatingField] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadMetadata = useCallback(async () => {
    try {
      const [cats, defs] = await Promise.all([
        fetchPropertyCategories(),
        listAdminDynamicFields(),
      ]);
      setCategories(cats);
      setDynamicFields(defs);
      if (!categoryId && cats.length > 0) {
        setCategoryId(cats[0].id);
      }
    } catch {
      // Handled gracefully
    }
  }, [categoryId]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  const applicableDynamicFields = dynamicFields.filter((def) => {
    if (!def.isActive) return false;
    const catIds = [
      ...(def.categoryId ? [def.categoryId] : []),
      ...(def.applicableCategories?.map((c) => c.categoryId) || []),
    ];
    if (catIds.length === 0) return true;
    return categoryId ? catIds.includes(categoryId) : true;
  });

  async function uploadFilesForProperty(propertyId: string, files: File[]) {
    setUploadingFiles(true);
    setUploadStatusMsg(null);
    let uploadedCount = 0;
    try {
      for (let i = 0; i < files.length; i += 1) {
        const f = files[i];
        setUploadStatusMsg(
          `Uploading image ${i + 1} of ${files.length}: ${f.name}...`,
        );
        const created = await uploadAdminPropertyMedia(
          propertyId,
          f,
          `${title || 'Property'} photograph`,
          media.length === 0 && i === 0,
        );
        setMedia((prev) => [...prev, created]);
        uploadedCount += 1;
      }
      setUploadStatusMsg(
        `Uploaded ${uploadedCount} image${uploadedCount === 1 ? '' : 's'} successfully.`,
      );
      setQueuedFiles([]);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Image upload failed. Ensure JPEG, PNG, or WEBP under 5 MB.',
      );
    } finally {
      setUploadingFiles(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!categoryId) {
      setError('Please select a property category.');
      return;
    }

    const parsedArea = Number(areaValue);
    if (!Number.isFinite(parsedArea) || parsedArea <= 0) {
      setError('Area must be greater than zero.');
      return;
    }

    const features = featuresText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const commonPayload: Record<string, unknown> = {
      title: title.trim(),
      description: description.trim(),
      categoryId,
      listingType,
      price: price.trim() === '' ? null : Number(price),
      priceNegotiable,
      showPrice,
      locality: locality.trim(),
      city: city.trim() || 'Ambala City',
      state: stateName.trim() || 'Haryana',
      country: country.trim() || 'India',
      approximateAreaLabel: approximateAreaLabel.trim() || undefined,
      addressLine: addressLine.trim() || undefined,
      latitude: latitude.trim() === '' ? null : Number(latitude),
      longitude: longitude.trim() === '' ? null : Number(longitude),
      showExactLocation,
      areaValue: parsedArea,
      areaUnit,
      features,
      isFeatured,
      seoTitle: seoTitle.trim() || null,
      seoDescription: seoDescription.trim() || null,
      contactPhone: contactPhone.trim() || null,
      contactEmail: contactEmail.trim() || null,
    };

    const dynamicAssignments = applicableDynamicFields
      .map((def) => ({
        fieldDefinitionId: def.id,
        value: fieldValues[def.id],
      }))
      .filter(
        (entry) =>
          entry.value !== undefined &&
          entry.value !== null &&
          entry.value !== '',
      );

    setSaving(true);
    try {
      let targetId = initialProperty?.id;

      if (mode === 'create') {
        const created = await createAdminProperty({
          ...commonPayload,
          availabilityStatus,
          publicationStatus,
        });
        targetId = created.id;

        if (dynamicAssignments.length > 0) {
          await assignPropertyDynamicFields(targetId, dynamicAssignments);
        }

        if (queuedFiles.length > 0) {
          await uploadFilesForProperty(targetId, queuedFiles);
        }

        router.push(`/admin/properties/${targetId}/edit?created=1`);
        return;
      }

      if (!targetId || !initialProperty) return;

      await updateAdminProperty(targetId, commonPayload);

      if (availabilityStatus !== initialProperty.availabilityStatus) {
        await updateAdminPropertyAvailability(targetId, availabilityStatus);
      }

      if (publicationStatus !== initialProperty.publicationStatus) {
        if (publicationStatus === PublicationStatus.PUBLISHED) {
          await publishAdminProperty(targetId);
        } else if (publicationStatus === PublicationStatus.DRAFT) {
          await unpublishAdminProperty(targetId);
        } else if (publicationStatus === PublicationStatus.ARCHIVED) {
          await archiveAdminProperty(targetId);
        }
      }

      if (dynamicAssignments.length > 0) {
        await assignPropertyDynamicFields(targetId, dynamicAssignments);
      }

      setSuccessMsg('Property changes saved successfully.');
      router.refresh();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to save property listing.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSetPrimary(mediaId: string) {
    if (!initialProperty) return;
    try {
      await setAdminPrimaryMedia(initialProperty.id, mediaId);
      setMedia((prev) =>
        prev.map((m) => ({ ...m, isPrimary: m.id === mediaId })),
      );
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to set cover image.',
      );
    }
  }

  async function handleMoveMedia(index: number, direction: -1 | 1) {
    if (!initialProperty) return;
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= media.length) return;
    const reordered = [...media];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIndex, 0, moved);
    setMedia(reordered);

    try {
      const updated = await reorderAdminPropertyMedia(
        initialProperty.id,
        reordered.map((m) => m.id),
      );
      setMedia(updated);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to reorder property images.',
      );
    }
  }

  async function handleSaveAltText(mediaId: string) {
    if (!initialProperty) return;
    const altText = altEdits[mediaId];
    if (altText === undefined) return;
    try {
      const updated = await updateAdminMediaMetadata(
        initialProperty.id,
        mediaId,
        { altText },
      );
      setMedia((prev) =>
        prev.map((m) =>
          m.id === mediaId ? { ...m, altText: updated.altText } : m,
        ),
      );
      setUploadStatusMsg('Image alt text updated.');
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to save image alt text.',
      );
    }
  }

  async function handleDeleteMedia(mediaId: string) {
    if (!initialProperty) return;
    try {
      await deleteAdminPropertyMedia(initialProperty.id, mediaId);
      setMedia((prev) => prev.filter((m) => m.id !== mediaId));
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to delete image.',
      );
    }
  }

  async function handleCreateDynamicField(e: React.FormEvent) {
    e.preventDefault();
    if (!newFieldLabel.trim()) return;
    setCreatingField(true);
    try {
      const key = newFieldLabel
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      const created = await createAdminDynamicField({
        name: newFieldLabel.trim(),
        label: newFieldLabel.trim(),
        key: key || `field_${Date.now()}`,
        fieldType: newFieldType,
        unit: newFieldUnit.trim() || undefined,
        options:
          newFieldType === DynamicFieldType.SELECT ||
          newFieldType === DynamicFieldType.DROPDOWN ||
          newFieldType === DynamicFieldType.MULTI_SELECT
            ? newFieldOptions
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            : undefined,
        categoryIds: categoryId ? [categoryId] : undefined,
        showOnPublic: true,
      });
      setDynamicFields((prev) => [...prev, created]);
      setNewFieldLabel('');
      setNewFieldUnit('');
      setNewFieldOptions('');
      setFieldModalOpen(false);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to create custom field.',
      );
    } finally {
      setCreatingField(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-6">
        {error ? (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        ) : null}

        {successMsg ? (
          <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        ) : null}

        {/* Core Listing Information */}
        <Card>
          <CardHeader className="border-b border-neutral-100 pb-4">
            <CardTitle className="font-serif text-2xl">
              Listing Fundamentals
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-6">
            <FormField id="prop-title" label="Property Title" required>
              <Input
                id="prop-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Luxury 4 BHK Corner Kothi in Sector 7, Ambala City"
                minLength={4}
                maxLength={160}
                required
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-3">
              <FormField id="prop-category" label="Property Category" required>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger id="prop-category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField id="prop-listing-type" label="Transaction Type" required>
                <Select
                  value={listingType}
                  onValueChange={(v) => setListingType(v as ListingType)}
                >
                  <SelectTrigger id="prop-listing-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ListingType.SALE}>For Sale</SelectItem>
                    <SelectItem value={ListingType.RENT}>For Rent</SelectItem>
                    <SelectItem value={ListingType.LEASE}>For Lease</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              <FormField id="prop-availability" label="Availability Status" required>
                <Select
                  value={availabilityStatus}
                  onValueChange={(v) =>
                    setAvailabilityStatus(v as AvailabilityStatus)
                  }
                >
                  <SelectTrigger id="prop-availability">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(AvailabilityStatus).map((st) => (
                      <SelectItem key={st} value={st}>
                        {st.replace(/_/g, ' ')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            <FormField id="prop-description" label="Detailed Description" required>
              <Textarea
                id="prop-description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe architecture, facing, nearby landmarks, documentation clarity, and key advantages..."
                minLength={10}
                maxLength={5000}
                required
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-3">
              <FormField id="prop-area-value" label="Area Size" required>
                <Input
                  id="prop-area-value"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={areaValue}
                  onChange={(e) => setAreaValue(e.target.value)}
                  required
                />
              </FormField>

              <FormField id="prop-area-unit" label="Measurement Unit" required>
                <Select
                  value={areaUnit}
                  onValueChange={(v) => setAreaUnit(v as AreaUnit)}
                >
                  <SelectTrigger id="prop-area-unit">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(AreaUnit).map((u) => (
                      <SelectItem key={u} value={u}>
                        {AREA_UNITS[u].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField id="prop-publication" label="Publication Status" required>
                <Select
                  value={publicationStatus}
                  onValueChange={(v) =>
                    setPublicationStatus(v as PublicationStatus)
                  }
                >
                  <SelectTrigger id="prop-publication">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={PublicationStatus.DRAFT}>
                      Draft (Private)
                    </SelectItem>
                    <SelectItem value={PublicationStatus.PUBLISHED}>
                      Published (Live)
                    </SelectItem>
                    <SelectItem value={PublicationStatus.ARCHIVED}>
                      Archived
                    </SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="prop-price"
                label="Asking Price / Monthly Rent (INR)"
                hint="Leave blank if price is undisclosed."
              >
                <Input
                  id="prop-price"
                  type="number"
                  min="0"
                  step="1"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="e.g., 18500000"
                />
              </FormField>

              <FormField
                id="prop-features"
                label="Amenities & Highlights (comma-separated)"
              >
                <Input
                  id="prop-features"
                  value={featuresText}
                  onChange={(e) => setFeaturesText(e.target.value)}
                  placeholder="Modular Kitchen, Park Facing, Car Parking, 24x7 Water"
                />
              </FormField>
            </div>

            <div className="flex flex-wrap gap-6 pt-2 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={showPrice}
                  onChange={(e) => setShowPrice(e.target.checked)}
                  className="h-4 w-4 accent-brand-gold"
                />
                <span>Display price publicly</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={priceNegotiable}
                  onChange={(e) => setPriceNegotiable(e.target.checked)}
                  className="h-4 w-4 accent-brand-gold"
                />
                <span>Price negotiable</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="h-4 w-4 accent-brand-gold"
                />
                <span>Feature on Homepage</span>
              </label>
            </div>
          </CardContent>
        </Card>

        {/* Location & Privacy */}
        <Card>
          <CardHeader className="border-b border-neutral-100 pb-4">
            <CardTitle className="font-serif text-2xl">
              Location & Privacy Controls
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField id="prop-locality" label="Locality / Sector" required>
                <Input
                  id="prop-locality"
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="e.g., Sector 7 / Model Town"
                  required
                />
              </FormField>
              <FormField id="prop-city" label="City">
                <Input
                  id="prop-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </FormField>
              <FormField id="prop-state" label="State">
                <Input
                  id="prop-state"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="prop-approx-label"
                label="Approximate Public Area Label"
                hint="Shown instead of street address when exact location is hidden."
              >
                <Input
                  id="prop-approx-label"
                  value={approximateAreaLabel}
                  onChange={(e) => setApproximateAreaLabel(e.target.value)}
                  placeholder="e.g., Sector 7 Residential Belt, Ambala City"
                />
              </FormField>
              <FormField id="prop-address" label="Exact Address Line">
                <Input
                  id="prop-address"
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  placeholder="House/Plot number and street"
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <FormField id="prop-lat" label="Latitude (optional)">
                <Input
                  id="prop-lat"
                  type="number"
                  step="any"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                />
              </FormField>
              <FormField id="prop-lng" label="Longitude (optional)">
                <Input
                  id="prop-lng"
                  type="number"
                  step="any"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                />
              </FormField>
              <FormField id="prop-country" label="Country">
                <Input
                  id="prop-country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                />
              </FormField>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showExactLocation}
                onChange={(e) => setShowExactLocation(e.target.checked)}
                className="h-4 w-4 accent-brand-gold"
              />
              <span>Expose exact street address & map pin publicly</span>
            </label>
          </CardContent>
        </Card>

        {/* Dynamic Category Attributes */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b border-neutral-100 pb-4">
            <CardTitle className="font-serif text-2xl">
              Category Specifications & Custom Fields
            </CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFieldModalOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Custom Field
            </Button>
          </CardHeader>
          <CardContent className="p-6">
            {applicableDynamicFields.length === 0 ? (
              <p className="text-sm text-neutral-500">
                No custom fields configured for this category yet. Click
                &ldquo;Add Custom Field&rdquo; to define one without altering the
                database.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {applicableDynamicFields.map((def) => {
                  const val = fieldValues[def.id];
                  const label = def.unit ? `${def.label} (${def.unit})` : def.label;
                  const inputId = `dyn-${def.id}`;

                  if (def.fieldType === DynamicFieldType.BOOLEAN) {
                    return (
                      <label
                        key={def.id}
                        htmlFor={inputId}
                        className="flex items-center gap-2 rounded-md border border-neutral-200 px-3.5 py-2.5 text-sm"
                      >
                        <input
                          id={inputId}
                          type="checkbox"
                          checked={Boolean(val)}
                          onChange={(e) =>
                            setFieldValues((prev) => ({
                              ...prev,
                              [def.id]: e.target.checked,
                            }))
                          }
                          className="h-4 w-4 accent-brand-gold"
                        />
                        <span>{label}</span>
                      </label>
                    );
                  }

                  if (
                    (def.fieldType === DynamicFieldType.SELECT ||
                      def.fieldType === DynamicFieldType.DROPDOWN) &&
                    Array.isArray(def.options)
                  ) {
                    return (
                      <FormField key={def.id} id={inputId} label={label}>
                        <Select
                          value={val ? String(val) : ''}
                          onValueChange={(next) =>
                            setFieldValues((prev) => ({
                              ...prev,
                              [def.id]: next,
                            }))
                          }
                        >
                          <SelectTrigger id={inputId}>
                            <SelectValue placeholder="Select..." />
                          </SelectTrigger>
                          <SelectContent>
                            {def.options.map((opt) => (
                              <SelectItem key={opt} value={opt}>
                                {opt}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormField>
                    );
                  }

                  return (
                    <FormField key={def.id} id={inputId} label={label}>
                      <Input
                        id={inputId}
                        type={
                          def.fieldType === DynamicFieldType.NUMBER ||
                          def.fieldType === DynamicFieldType.DECIMAL
                            ? 'number'
                            : def.fieldType === DynamicFieldType.DATE
                              ? 'date'
                              : 'text'
                        }
                        step={
                          def.fieldType === DynamicFieldType.DECIMAL
                            ? '0.01'
                            : undefined
                        }
                        value={val !== undefined && val !== null ? String(val) : ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setFieldValues((prev) => ({
                            ...prev,
                            [def.id]:
                              def.fieldType === DynamicFieldType.NUMBER ||
                              def.fieldType === DynamicFieldType.DECIMAL
                                ? raw === ''
                                  ? ''
                                  : Number(raw)
                                : raw,
                          }));
                        }}
                      />
                    </FormField>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Contact Overrides & SEO Metadata */}
        <Card>
          <CardHeader className="border-b border-neutral-100 pb-4">
            <CardTitle className="font-serif text-2xl">
              Listing Contact & SEO Metadata
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 p-6 sm:grid-cols-2">
            <FormField id="prop-contact-phone" label="Listing Contact Phone (optional)">
              <Input
                id="prop-contact-phone"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="Defaults to 9812039136"
              />
            </FormField>
            <FormField id="prop-contact-email" label="Listing Contact Email (optional)">
              <Input
                id="prop-contact-email"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="Defaults to office email"
              />
            </FormField>
            <FormField id="prop-seo-title" label="Custom SEO Title">
              <Input
                id="prop-seo-title"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                maxLength={160}
              />
            </FormField>
            <FormField id="prop-seo-desc" label="Custom SEO Description">
              <Input
                id="prop-seo-desc"
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                maxLength={320}
              />
            </FormField>
          </CardContent>
        </Card>

        {/* Queue Media on Create */}
        {mode === 'create' ? (
          <Card>
            <CardHeader className="border-b border-neutral-100 pb-4">
              <CardTitle className="font-serif text-2xl">
                Property Photographs (Optional at Creation)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) =>
                  setQueuedFiles(Array.from(e.target.files || []))
                }
              />
              {queuedFiles.length > 0 ? (
                <p className="mt-2 text-xs text-neutral-600">
                  {queuedFiles.length} image(s) queued to upload automatically
                  when you save this listing.
                </p>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" asChild>
            <Link href="/admin/properties">Back to Properties</Link>
          </Button>
          <div className="flex flex-wrap gap-3">
            {initialProperty?.publicationStatus === PublicationStatus.PUBLISHED ? (
              <Button variant="outline" asChild>
                <Link
                  href={`/properties/${initialProperty.slug}`}
                  target="_blank"
                >
                  <ExternalLink className="h-4 w-4" />
                  Preview Live Page
                </Link>
              </Button>
            ) : null}
            <Button type="submit" variant="gold" disabled={saving || uploadingFiles}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {mode === 'create' ? 'Create Property Listing' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </form>

      {/* Live Media Manager (Edit mode) */}
      {mode === 'edit' && initialProperty ? (
        <Card>
          <CardHeader className="flex flex-col justify-between gap-3 border-b border-neutral-100 pb-4 sm:flex-row sm:items-center">
            <div>
              <CardTitle className="font-serif text-2xl">
                Property Media Manager ({media.length})
              </CardTitle>
              <p className="mt-1 text-xs text-neutral-500">
                Upload verified JPEG, PNG, or WEBP photos (up to 5 MB each), set
                cover image, reorder display sequence, and edit alt text.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-brand-gold px-4 py-2 text-xs font-semibold text-brand-black transition-colors hover:bg-brand-champagne">
              <ImagePlus className="h-4 w-4" />
              <span>{uploadingFiles ? 'Uploading...' : 'Upload Images'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={uploadingFiles}
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  if (files.length > 0) {
                    void uploadFilesForProperty(initialProperty.id, files);
                  }
                  e.target.value = '';
                }}
              />
            </label>
          </CardHeader>
          <CardContent className="p-6">
            {uploadStatusMsg ? (
              <div className="mb-4 rounded-md border border-brand-gold/40 bg-brand-gold/10 px-4 py-2.5 text-xs text-brand-black">
                {uploadStatusMsg}
              </div>
            ) : null}

            {media.length === 0 ? (
              <p className="text-sm text-neutral-500">
                No photographs uploaded yet. Use &ldquo;Upload Images&rdquo;
                above to add listing photos.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {media.map((item, idx) => (
                  <div
                    key={item.id}
                    className="overflow-hidden rounded-lg border border-neutral-200 bg-white"
                  >
                    <div className="relative aspect-[4/3] w-full bg-neutral-100">
                      <Image
                        src={resolveMediaUrl(item.url)}
                        alt={item.altText || title}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover"
                      />
                      {item.isPrimary ? (
                        <Badge
                          variant="gold"
                          className="absolute left-2.5 top-2.5"
                        >
                          Primary Cover
                        </Badge>
                      ) : null}
                    </div>
                    <div className="space-y-3 p-3.5">
                      <div className="flex gap-1.5">
                        <Input
                          value={altEdits[item.id] ?? item.altText ?? ''}
                          onChange={(e) =>
                            setAltEdits((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          placeholder="Image alt text"
                          className="h-8 text-xs"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleSaveAltText(item.id)}
                          className="h-8 px-2.5 text-xs"
                        >
                          Save
                        </Button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={idx === 0}
                            onClick={() => handleMoveMedia(idx, -1)}
                            aria-label="Move image earlier"
                            className="h-8 w-8 border border-neutral-200 p-0"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={idx === media.length - 1}
                            onClick={() => handleMoveMedia(idx, 1)}
                            aria-label="Move image later"
                            className="h-8 w-8 border border-neutral-200 p-0"
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </div>

                        <div className="flex gap-1.5">
                          {!item.isPrimary ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleSetPrimary(item.id)}
                              className="h-8 text-xs"
                            >
                              <Star className="h-3 w-3 text-brand-gold" />
                              Primary
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteMedia(item.id)}
                            aria-label="Delete image"
                            className="h-8 border border-red-200 px-2 text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Add Custom Dynamic Field Dialog */}
      <Dialog open={fieldModalOpen} onOpenChange={setFieldModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Custom Property Field</DialogTitle>
            <DialogDescription>
              Adds a reusable specification field for the selected category
              without modifying database columns.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateDynamicField} className="space-y-4">
            <FormField id="new-dyn-label" label="Field Label" required>
              <Input
                id="new-dyn-label"
                value={newFieldLabel}
                onChange={(e) => setNewFieldLabel(e.target.value)}
                placeholder="e.g., Facing Direction, Carpet Area, Balcony Count"
                required
              />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="new-dyn-type" label="Field Type" required>
                <Select
                  value={newFieldType}
                  onValueChange={(v) => setNewFieldType(v as DynamicFieldType)}
                >
                  <SelectTrigger id="new-dyn-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(DynamicFieldType).map((ft) => (
                      <SelectItem key={ft} value={ft}>
                        {ft}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField id="new-dyn-unit" label="Unit (optional)">
                <Input
                  id="new-dyn-unit"
                  value={newFieldUnit}
                  onChange={(e) => setNewFieldUnit(e.target.value)}
                  placeholder="e.g., ft, floors"
                />
              </FormField>
            </div>
            {(newFieldType === DynamicFieldType.SELECT ||
              newFieldType === DynamicFieldType.DROPDOWN ||
              newFieldType === DynamicFieldType.MULTI_SELECT) ? (
              <FormField
                id="new-dyn-options"
                label="Dropdown Options (comma-separated)"
              >
                <Input
                  id="new-dyn-options"
                  value={newFieldOptions}
                  onChange={(e) => setNewFieldOptions(e.target.value)}
                  placeholder="North, East, North-East, South"
                />
              </FormField>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setFieldModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="gold" disabled={creatingField}>
                {creatingField ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                Create Field
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
