(function () {
  'use strict';

  var STORAGE_KEY = 'aircalc_equipment_records';
  var DEV_SAMPLE_KEY = 'aircalc_show_sample_equipment';
  var selectedCompareIds = [];
  var viewMode = 'cards';
  var cataloguePage = 1;
  var catalogueFilterKey = '';
  var cataloguePageSize = 12;
  var moduleScript=typeof document!=='undefined'?document.currentScript:null;
  var evidenceUrl=moduleScript && moduleScript.src?new URL('../data/equipment-source-evidence.js',moduleScript.src).href:'./data/equipment-source-evidence.js';
  var importSummary = null;
  var catalogueSyncTimer = null;
  var catalogueSourceFileMeta = null;

  function G(id) { return document.getElementById(id); }
  function lang() { return (window.lang || document.documentElement.lang || 'ar') === 'en' ? 'en' : 'ar'; }
  function isAr() { return lang() === 'ar'; }
  function t(ar, en) { return isAr() ? ar : en; }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escAttr(s) {
    return esc(s).replace(/'/g, '&#39;');
  }

  function schema() {
    return window.AirCalcEquipmentSchema || null;
  }

  function manufacturers() {
    return (window.AirCalcEquipmentManufacturers || []).slice();
  }

  function readStoredRecords() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function writeStoredRecords(records) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.isArray(records) ? records : []));
      return true;
    } catch (_err) {
      return false;
    }
  }

  function writeCatalogueSyncStatus(status) {
    try {
      localStorage.setItem('aircalc_equipment_catalogue_sync_status', JSON.stringify(Object.assign({
        updatedAt: new Date().toISOString()
      }, status || {})));
    } catch (_err) {}
  }

  function getCatalogueSyncStatus() {
    try {
      var parsed = JSON.parse(localStorage.getItem('aircalc_equipment_catalogue_sync_status') || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_err) {
      return {};
    }
  }

  function showSampleData() {
    try {
      return localStorage.getItem(DEV_SAMPLE_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  function allRecords() {
    var S = schema();
    var importer = window.AirCalcEquipmentImport || null;
    var records = importer && typeof importer.readExistingRecords === 'function'
      ? importer.readExistingRecords()
      : readStoredRecords();
    records = records.concat(window.AirCalcRealEquipmentRecords || []);
    if (showSampleData()) {
      records = records.concat(window.AirCalcSampleEquipmentRecords || []);
    }
    if (S) records = records.map(S.normalizeEquipmentRecord);
    return records;
  }

  function fmtNum(value, suffix) {
    if (value === '' || value == null || !isFinite(Number(value))) {
      return '<span class="equip-muted">' + t('لا توجد تفاصيل', 'No details available') + '</span>';
    }
    return Number(value).toLocaleString('en-US') + (suffix ? ' ' + suffix : '');
  }

  function fmtText(value) {
    if(value==null || value==='' || value==='unknown')return esc(t('لا توجد تفاصيل','No details available'));
    var S = schema();
    return esc(S ? S.displayValue(value, lang()) : (value || t('غير متوفر', 'Not provided')));
  }

  function normalizeWorkflowStatus(status) {
    var C = window.AirCalcEquipmentCatalogue;
    if (C && typeof C.normalizeRecordStatus === 'function') return C.normalizeRecordStatus(status);
    status = String(status || 'imported').toLowerCase();
    if (status === 'draft') return 'imported';
    if (status === 'pending') return 'pending_review';
    return status;
  }

  function statusLabel(status) {
    status = normalizeWorkflowStatus(status);
    if (status === 'imported') return isAr() ? '\u0645\u0633\u062a\u0648\u0631\u062f' : 'Imported';
    if (status === 'pending_review') return isAr() ? '\u0628\u0627\u0646\u062a\u0638\u0627\u0631 \u0627\u0644\u0645\u0631\u0627\u062c\u0639\u0629' : 'Pending review';
    if (status === 'published') return isAr() ? '\u0645\u0646\u0634\u0648\u0631' : 'Published';
    if (status === 'archived') return isAr() ? '\u0645\u0624\u0631\u0634\u0641' : 'Archived';
    var map = {
      verified: [ 'موثق', 'Verified' ],
      pending: [ 'بانتظار المراجعة', 'Pending review' ],
      draft: [ 'مسودة', 'Draft' ],
      sample: [ 'Sample - غير للاختيار', 'Sample - not for selection' ],
      rejected: [ 'مرفوض', 'Rejected' ]
    };
    var hit = map[String(status || '').toLowerCase()] || [ 'غير معروف', 'Unknown' ];
    return isAr() ? hit[0] : hit[1];
  }

  function statusClass(status) {
    status = normalizeWorkflowStatus(status);
    if (status === 'published') return 'ok';
    if (status === 'verified') return 'ok';
    if (status === 'sample' || status === 'rejected') return 'danger';
    if (status === 'draft' || status === 'imported' || status === 'pending' || status === 'pending_review') return 'warn';
    return 'neutral';
  }

  function importMetaValue(id) {
    return String((G(id) || {}).value || '').trim();
  }

  function currentImportContextInfo() {
    var C = window.AirCalcEquipmentCatalogue;
    var input = {
      manufacturerId: importMetaValue('equip-import-manufacturer-id'),
      manufacturerName: importMetaValue('equip-import-manufacturer-name'),
      catalogueYear: importMetaValue('equip-import-catalogue-year'),
      catalogueRevision: importMetaValue('equip-import-catalogue-revision'),
      sourceDocumentName: importMetaValue('equip-import-source-document') || (catalogueSourceFileMeta && catalogueSourceFileMeta.name) || '',
      sourceReference: importMetaValue('equip-import-source-reference'),
      sourceUrl: importMetaValue('equip-import-source-url'),
      sourceHash: (catalogueSourceFileMeta && catalogueSourceFileMeta.sha256) || ''
    };
    var hasAny = Object.keys(input).some(function (key) { return String(input[key] || '').trim() !== ''; });
    if (!hasAny) return { context: null, warnings: [] };

    var required = [
      ['manufacturerId', 'Manufacturer ID'],
      ['manufacturerName', 'Manufacturer name'],
      ['catalogueRevision', 'Catalogue revision'],
      ['sourceDocumentName', 'Source document']
    ];
    var warnings = required.filter(function (pair) {
      return !String(input[pair[0]] || '').trim();
    }).map(function (pair) {
      return pair[1] + ' is required for a real manufacturer catalogue import.';
    });
    var context = C && typeof C.createImportContext === 'function' ? C.createImportContext(input) : null;
    return { context: context, warnings: warnings, input: input };
  }

  function hexFromBuffer(buffer) {
    return Array.prototype.map.call(new Uint8Array(buffer), function (byte) {
      return byte.toString(16).padStart(2, '0');
    }).join('');
  }

  async function handleSourceFile(file) {
    catalogueSourceFileMeta = null;
    var status = G('equip-import-source-file-status');
    if (!file) {
      if (status) status.textContent = '';
      return { ok: false, reason: 'no_source_file' };
    }
    var meta = {
      name: file.name || '',
      size: file.size || 0,
      type: file.type || '',
      sha256: '',
      hashedAt: new Date().toISOString()
    };
    var sourceName = G('equip-import-source-document');
    if (sourceName && !String(sourceName.value || '').trim()) sourceName.value = meta.name;
    if (status) status.textContent = t('جاري حساب بصمة ملف المصدر...', 'Calculating source file fingerprint...');
    try {
      if (!window.crypto || !window.crypto.subtle || typeof file.arrayBuffer !== 'function') {
        throw new Error('crypto_subtle_unavailable');
      }
      var digest = await window.crypto.subtle.digest('SHA-256', await file.arrayBuffer());
      meta.sha256 = hexFromBuffer(digest);
      catalogueSourceFileMeta = meta;
      if (status) status.textContent = t('تم ربط ملف المصدر وحساب SHA-256.', 'Source file linked with SHA-256 fingerprint.');
      return { ok: true, meta: meta };
    } catch (err) {
      meta.hashWarning = (err && err.message) || 'source_hash_unavailable';
      catalogueSourceFileMeta = meta;
      if (status) status.textContent = t('تم ربط اسم الملف، لكن لم يتم حساب SHA-256 في هذا المتصفح.', 'Source file name linked, but SHA-256 could not be calculated in this browser.');
      return { ok: true, meta: meta, warning: meta.hashWarning };
    }
  }

  function typeLabel(type) {
    var map = {
      split: [ 'سبليت جداري', 'Wall split' ],
      ducted: [ 'سبليت مخفي', 'Ducted split' ],
      package: [ 'باكج', 'Package unit' ],
      ahu: [ 'وحدة مناولة هواء', 'AHU' ],
      fcu: [ 'فان كويل FCU', 'Fan coil FCU' ],
      vrf: [ 'VRF', 'VRF' ],
      chiller: [ 'تشيلر', 'Chiller' ]
      ,cassette: ['كاسيت سقفي','Ceiling cassette'],window:['مكيف شباك','Window AC'],floor:['دولابي قائم','Floor standing']
    };
    var hit = map[String(type || '').toLowerCase()] || [ type || '-', type || '-' ];
    return isAr() ? hit[0] : hit[1];
  }

  function currentFilters() {
    return {
      query: String((G('equip-search') || {}).value || '').trim().toLowerCase(),
      manufacturerId: String((G('equip-filter-manufacturer') || {}).value || 'all'),
      equipmentType: String((G('equip-filter-type') || {}).value || 'all'),
      minCapacity: Number((G('equip-filter-capacity-min') || {}).value || 0) || 0,
      minCfm: Number((G('equip-filter-cfm-min') || {}).value || 0) || 0,
      minEsp: Number((G('equip-filter-esp-min') || {}).value || 0) || 0,
      voltagePhase: String((G('equip-filter-electrical') || {}).value || 'all'),
      verificationStatus: String((G('equip-filter-status') || {}).value || 'all'),
      conflictOnly: String((G('equip-filter-status') || {}).value || 'all') === 'cloud_conflict'
    };
  }

  function matches(record, filters) {
    var brandAliases={zamil:'الزامل زامل',carrier:'كاريير كارير',daikin:'دايكن دايكن',gree:'قري جري',midea:'ميديا',haier:'هاير',samsung:'سامسونج',lg:'ال جي',york:'يورك',trane:'ترين',skm:'اس كي ام'};
    var typeAliases={split:'سبليت جداري wall mounted split',cassette:'كاسيت سقفي ceiling cassette',ducted:'سبليت مخفي ducted split',package:'باكج باكيج روف توب rooftop package',ahu:'مناولة هواء air handling unit',fcu:'فان كويل fan coil',vrf:'تدفق مبرد متغير vrf vrv',chiller:'تشيلر مبرد ماء chiller',floor:'دولابي قائم floor standing',window:'شباك window'};
    var haystack = [
      record.manufacturerName,
      record.brand,
      record.series,
      record.exactModelNumber,
      record.indoorModelNumber,
      record.outdoorModelNumber
      ,record.equipmentType,typeLabel(record.equipmentType),record.coolingCapacityBtuH,brandAliases[record.manufacturerId] || '',typeAliases[record.equipmentType] || ''
    ].join(' ').toLowerCase();
    if (filters.query && !filters.query.split(/\s+/).every(function(word){return haystack.indexOf(word)>=0;})) return false;
    if (filters.manufacturerId !== 'all' && record.manufacturerId !== filters.manufacturerId) return false;
    if (filters.equipmentType !== 'all' && record.equipmentType !== filters.equipmentType) return false;
    if (filters.minCapacity && Number(record.coolingCapacityBtuH || 0) < filters.minCapacity) return false;
    if (filters.minCfm && Number(record.airflowNominalCfm || 0) < filters.minCfm) return false;
    if (filters.minEsp && Number(record.availableEspPa || 0) < filters.minEsp) return false;
    if (filters.voltagePhase !== 'all') {
      var parts = filters.voltagePhase.split('-');
      if (Number(record.voltage || 0) !== Number(parts[0]) || Number(record.phase || 0) !== Number(parts[1])) return false;
    }
    if (filters.conflictOnly && !record.cloudConflict) return false;
    if (filters.conflictOnly) return true;
    if (filters.verificationStatus !== 'all' && !statusMatchesFilter(record.verificationStatus, filters.verificationStatus)) return false;
    return true;
  }

  function statusMatchesFilter(status, filter) {
    status = String(status || '').toLowerCase();
    filter = String(filter || '').toLowerCase();
    if (status === filter) return true;
    return normalizeWorkflowStatus(status) === normalizeWorkflowStatus(filter);
  }

  function filteredRecords() {
    var filters = currentFilters();
    return allRecords().filter(function (record) { return matches(record, filters); });
  }

  function enrichManufacturerCounts() {
    var records = allRecords();
    return manufacturers().map(function (m) {
      var own = records.filter(function (r) { return r.manufacturerId === m.id; });
      var verified = own.filter(function (r) { var s = normalizeWorkflowStatus(r.verificationStatus); return s === 'verified' || s === 'published'; }).length;
      var pending = own.filter(function (r) { var s = normalizeWorkflowStatus(r.verificationStatus); return s === 'pending_review' || s === 'imported'; }).length;
      var sample = own.filter(function (r) { return r.sampleData; }).length;
      var updated = own.reduce(function (latest, r) {
        return String(r.updatedAt || '') > latest ? String(r.updatedAt || '') : latest;
      }, m.updatedAt || '');
      var availability = verified ? 'verified_available' : (pending ? 'pending_review' : (sample ? 'sample_only' : 'none'));
      return Object.assign({}, m, {
        verifiedModelCount: verified,
        pendingModelCount: pending,
        sampleModelCount: sample,
        lastUpdated: updated || '',
        dataAvailabilityStatus: availability
      });
    });
  }

  function readCatalogueVersions() {
    var C = window.AirCalcEquipmentCatalogue;
    return C && typeof C.readVersions === 'function' ? C.readVersions() : [];
  }

  function readCatalogueStoreForCloud() {
    var C = window.AirCalcEquipmentCatalogue;
    return {
      catalogues: C && typeof C.readCatalogues === 'function' ? C.readCatalogues() : [],
      versions: C && typeof C.readVersions === 'function' ? C.readVersions() : [],
      records: allRecords().filter(function (record) { return record && !record.sampleData; })
    };
  }

  function cloudRecordFingerprint(record) {
    var S = schema();
    var normalized = S ? S.normalizeEquipmentRecord(record) : (record || {});
    var copy = Object.assign({}, normalized);
    delete copy.updatedAt;
    delete copy.cloudConflict;
    delete copy.cloudConflictAt;
    delete copy.cloudConflictRecord;
    return JSON.stringify(copy);
  }

  function mergeCloudEquipmentRecords(records) {
    var S = schema();
    var local = readStoredRecords().map(function (record) {
      return S ? S.normalizeEquipmentRecord(record) : record;
    });
    var byId = {};
    local.forEach(function (record, idx) {
      if (record && record.id) byId[record.id] = idx;
    });
    var imported = 0;
    var conflicts = 0;
    (records || []).forEach(function (record) {
      var normalized = S ? S.normalizeEquipmentRecord(record) : record;
      if (!normalized || !normalized.id || normalized.sampleData) return;
      if (byId[normalized.id] == null) {
        local.push(normalized);
        byId[normalized.id] = local.length - 1;
        imported += 1;
        return;
      }
      var existing = local[byId[normalized.id]];
      if (cloudRecordFingerprint(existing) !== cloudRecordFingerprint(normalized)) {
        local[byId[normalized.id]] = Object.assign({}, existing, {
          cloudConflict: true,
          cloudConflictAt: new Date().toISOString(),
          cloudConflictRecord: normalized
        });
        conflicts += 1;
      }
    });
    writeStoredRecords(local);
    return { imported: imported, conflicts: conflicts };
  }

  async function importCloudCatalogue(options) {
    options = options || {};
    if (!window.AppAuth || typeof window.AppAuth.loadEquipmentCatalogueFromCloud !== 'function') {
      writeCatalogueSyncStatus({ state: 'local_only', reason: 'cloud_unavailable' });
      return { ok: false, reason: 'cloud_unavailable' };
    }
    var result = await window.AppAuth.loadEquipmentCatalogueFromCloud({ silent: options.silent !== false });
    if (!result || !result.ok) {
      writeCatalogueSyncStatus({ state: 'sync_failed', reason: (result && result.reason) || 'cloud_import_failed' });
      renderRecords();
      if (!options.silent && window.toast) window.toast(t('\u0644\u0645 \u064a\u0643\u062a\u0645\u0644 \u0627\u0633\u062a\u064a\u0631\u0627\u062f \u0627\u0644\u0643\u062a\u0627\u0644\u0648\u062c \u0645\u0646 \u0627\u0644\u0633\u062d\u0627\u0628\u0629', 'Cloud catalogue import did not complete'));
      return result || { ok: false };
    }
    var C = window.AirCalcEquipmentCatalogue;
    var metaMerge = C && typeof C.mergeCloudStore === 'function'
      ? C.mergeCloudStore(result)
      : { importedCatalogues: 0, importedVersions: 0 };
    var recordMerge = mergeCloudEquipmentRecords(result.records || []);
    writeCatalogueSyncStatus({
      state: 'synced',
      importedCatalogues: metaMerge.importedCatalogues || 0,
      importedVersions: metaMerge.importedVersions || 0,
      importedRecords: recordMerge.imported,
      conflicts: recordMerge.conflicts
    });
    renderRecords();
    if (!options.silent && window.toast) {
      window.toast(t('\u062a\u0645 \u0627\u0633\u062a\u064a\u0631\u0627\u062f \u0633\u062c\u0644\u0627\u062a: ', 'Imported records: ') + recordMerge.imported);
    }
    return Object.assign({ ok: true }, metaMerge, recordMerge);
  }

  async function syncCatalogueToCloud(options) {
    options = options || {};
    if (!window.AppAuth || typeof window.AppAuth.saveEquipmentCatalogueToCloud !== 'function') {
      writeCatalogueSyncStatus({ state: 'local_only', reason: 'cloud_unavailable' });
      return { ok: false, reason: 'cloud_unavailable' };
    }
    var store = readCatalogueStoreForCloud();
    var result = await window.AppAuth.saveEquipmentCatalogueToCloud(store, { silent: options.silent !== false });
    if (result && result.ok) {
      writeCatalogueSyncStatus({
        state: 'synced',
        ownerId: result.ownerId || '',
        catalogues: result.catalogues || 0,
        versions: result.versions || 0,
        records: result.records || 0
      });
      if (!options.silent && window.toast) window.toast(t('\u062a\u0645\u062a \u0645\u0632\u0627\u0645\u0646\u0629 \u0627\u0644\u0643\u062a\u0627\u0644\u0648\u062c', 'Catalogue synced'));
    } else {
      writeCatalogueSyncStatus({ state: 'sync_failed', reason: (result && result.reason) || 'unknown' });
      if (!options.silent && window.toast) window.toast(t('\u0644\u0645 \u062a\u062a\u0645 \u0645\u0632\u0627\u0645\u0646\u0629 \u0627\u0644\u0643\u062a\u0627\u0644\u0648\u062c', 'Catalogue sync did not complete'));
    }
    return result;
  }

  function scheduleCatalogueCloudSync() {
    clearTimeout(catalogueSyncTimer);
    catalogueSyncTimer = setTimeout(function () {
      syncCatalogueToCloud({ silent: true });
    }, 1200);
  }

  function versionDisplayLabel(version) {
    if (!version) return '';
    return [
      version.manufacturerId || version.catalogueId || '',
      version.versionLabel || version.id || '',
      version.year || ''
    ].filter(Boolean).join(' · ');
  }

  function versionOptions(records) {
    var byId = {};
    readCatalogueVersions().forEach(function (version) {
      if (!version.id) return;
      byId[version.id] = Object.assign({}, version, { recordCount: Number(version.recordCount || 0) });
    });
    (records || []).forEach(function (record) {
      if (!record || record.sampleData) return;
      var id = record.catalogueVersionId || record.catalogueRevision || '';
      if (!id) return;
      if (!byId[id]) {
        byId[id] = {
          id: id,
          catalogueId: record.catalogueId || '',
          manufacturerId: record.manufacturerId || '',
          year: record.catalogueYear || null,
          versionLabel: record.catalogueVersionLabel || record.catalogueRevision || id,
          recordCount: 0
        };
      }
      byId[id].recordCount = Number(byId[id].recordCount || 0) + 1;
    });
    return Object.keys(byId).map(function (id) { return byId[id]; }).sort(function (a, b) {
      return versionDisplayLabel(a).localeCompare(versionDisplayLabel(b));
    });
  }

  function renderFilterOptions() {
    var manSel = G('equip-filter-manufacturer');
    if (manSel && !manSel.dataset.boundOptions) {
      manSel.innerHTML = '<option value="all">' + t('كل الشركات', 'All manufacturers') + '</option>' +
        manufacturers().map(function (m) {
          return '<option value="' + esc(m.id) + '">' + esc(m.name) + '</option>';
        }).join('');
      manSel.dataset.boundOptions = '1';
    }
  }

  function renderRegistry() {
    var host = G('equip-manufacturer-registry');
    if (!host) return;
    var rows = enrichManufacturerCounts();
    host.innerHTML = rows.map(function (m) {
      return '<div class="equip-manufacturer-row">' +
        '<div>' + (window.AirCalcManufacturerLogo?window.AirCalcManufacturerLogo(m.name):'') + '<strong>' + esc(m.name) + '</strong><span>' + esc(m.id) + '</span></div>' +
        '<div>' + Number(m.verifiedModelCount || 0).toLocaleString() + '</div>' +
        '<div>' + Number(m.pendingModelCount || 0).toLocaleString() + '</div>' +
        '<div>' + (m.lastUpdated ? esc(String(m.lastUpdated).slice(0, 10)) : t('لا يوجد', 'None')) + '</div>' +
        '<div><span class="equip-status ' + statusClass(m.dataAvailabilityStatus === 'verified_available' ? 'verified' : (m.dataAvailabilityStatus === 'sample_only' ? 'sample' : 'pending')) + '">' + esc(availabilityLabel(m.dataAvailabilityStatus)) + '</span></div>' +
      '</div>';
    }).join('');
  }

  function availabilityLabel(status) {
    var map = {
      none: [ 'لا توجد بيانات', 'No data' ],
      sample_only: [ 'عينات اختبار فقط', 'Sample only' ],
      pending_review: [ 'بانتظار المراجعة', 'Pending review' ],
      verified_available: [ 'بيانات موثقة', 'Verified data' ]
    };
    var hit = map[status] || map.none;
    return isAr() ? hit[0] : hit[1];
  }

  function renderStats(records) {
    var host = G('equip-stats');
    if (!host) return;
    var verified = records.filter(function (r) { var s = normalizeWorkflowStatus(r.verificationStatus); return s === 'verified' || s === 'published'; }).length;
    var families = records.filter(isFamilyRecord).length;
    host.innerHTML =
      statCard(t('إجمالي السجلات المعروضة', 'Displayed records'), records.length) +
      statCard(t('موديلات فعلية', 'Exact model records'), records.length-families) +
      statCard(t('عائلات / اختيار حسب المشروع', 'Families / project selection'), families) +
      statCard(t('بيانات موثقة', 'Verified records'), verified);
  }

  function statCard(label, value) {
    return '<div class="equip-stat"><span>' + esc(label) + '</span><strong>' + Number(value || 0).toLocaleString() + '</strong></div>';
  }

  function csvCell(value) {
    var textValue = value == null ? '' : String(value);
    return '"' + textValue.replace(/"/g, '""') + '"';
  }

  function buildRejectedRowsCsv(summary) {
    var rows = ((summary && summary.results) || []).filter(function (row) { return !row.ok; });
    var headers = [
      'lineNumber',
      'errors',
      'duplicateType',
      'manufacturerId',
      'manufacturerName',
      'exactModelNumber',
      'equipmentType',
      'marketRegion',
      'catalogueRevision',
      'coolingCapacityBtuH',
      'airflowNominalCfm',
      'availableEspPa'
    ];
    var csv = [headers.join(',')];
    rows.forEach(function (row) {
      var record = row.record || {};
      var raw = row.raw || {};
      csv.push(headers.map(function (field) {
        if (field === 'lineNumber') return csvCell(row.lineNumber);
        if (field === 'errors') return csvCell((row.errors || []).join(' | '));
        if (field === 'duplicateType') return csvCell(row.duplicateType || '');
        return csvCell(record[field] != null && record[field] !== '' ? record[field] : raw[field]);
      }).join(','));
    });
    return csv.join('\n');
  }

  function recordActions(record) {
    var checked = selectedCompareIds.indexOf(record.id) >= 0 ? ' checked' : '';
    var selectDisabled = record.sampleData ? ' disabled title="' + esc(t('\u0639\u064a\u0646\u0627\u062a \u0627\u0644\u0627\u062e\u062a\u0628\u0627\u0631 \u0644\u0627 \u064a\u0645\u0643\u0646 \u0627\u062e\u062a\u064a\u0627\u0631\u0647\u0627 \u0644\u0644\u0645\u0634\u0631\u0648\u0639', 'Sample records cannot be selected for projects')) + '"' : '';
    var workflowButtons = '';
    var conflictButtons = '';
    if(isFamilyRecord(record)) selectDisabled=' disabled';
    return '<div class="equip-actions">' +
      '<button class="equip-action-details" type="button" onclick="AppEquipmentDatabase.openDetails(\'' + esc(record.id) + '\')">' + t('\u0627\u0644\u062a\u0641\u0627\u0635\u064a\u0644', 'Details') + '</button>' +
      '<button class="equip-action-select" type="button"' + selectDisabled + ' onclick="AppEquipmentDatabase.selectForProject(\'' + esc(record.id) + '\')">' + t('\u0627\u062e\u062a\u064a\u0627\u0631 \u0644\u0644\u0645\u0634\u0631\u0648\u0639', 'Use for project') + '</button>' +
      workflowButtons +
      conflictButtons +
      '<label class="equip-compare-toggle"><input type="checkbox"' + checked + ' onchange="AppEquipmentDatabase.toggleCompare(\'' + esc(record.id) + '\', this.checked)"> ' + t('\u0642\u0627\u0631\u0646', 'Compare') + '</label>' +
    '</div>';
  }

  function recordConflictButtons(record) {
    if (!record || !record.cloudConflict || !record.cloudConflictRecord) return '';
    return '<button class="equip-conflict-keep" type="button" onclick="AppEquipmentDatabase.resolveCloudConflict(\'' + esc(record.id) + '\',\'keep_local\')">' + t('\u0627\u0639\u062a\u0645\u0627\u062f \u0627\u0644\u0645\u062d\u0644\u064a', 'Keep Local') + '</button>' +
      '<button class="equip-conflict-cloud" type="button" onclick="AppEquipmentDatabase.resolveCloudConflict(\'' + esc(record.id) + '\',\'use_cloud\')">' + t('\u0627\u0633\u062a\u062e\u062f\u0627\u0645 \u0627\u0644\u0633\u062d\u0627\u0628\u0629', 'Use Cloud') + '</button>';
  }

  function conflictPreviewFields() {
    return [
      ['coolingCapacityBtuH', 'BTU/h'],
      ['coolingCapacityTR', 'TR'],
      ['coolingCapacityKw', 'kW'],
      ['airflowNominalCfm', 'CFM'],
      ['availableEspPa', 'ESP Pa'],
      ['availableEspInWg', 'ESP in.wg'],
      ['equipmentType', t('\u0646\u0648\u0639 \u0627\u0644\u0648\u062d\u062f\u0629', 'Equipment type')],
      ['verificationStatus', t('\u062d\u0627\u0644\u0629 \u0627\u0644\u062a\u062d\u0642\u0642', 'Verification')],
      ['sourceDocumentName', t('\u0627\u0644\u0645\u0635\u062f\u0631', 'Source')],
      ['sourceReference', t('\u0645\u0631\u062c\u0639 \u0627\u0644\u0645\u0635\u062f\u0631', 'Source reference')],
      ['reviewerNote', t('\u0645\u0644\u0627\u062d\u0638\u0629 \u0627\u0644\u0645\u0631\u0627\u062c\u0639', 'Reviewer note')]
    ];
  }

  function buildConflictDiff(record) {
    if (!record || !record.cloudConflictRecord) return [];
    var cloud = record.cloudConflictRecord || {};
    return conflictPreviewFields().map(function (item) {
      var field = item[0];
      var localValue = record[field];
      var cloudValue = cloud[field];
      return {
        field: field,
        label: item[1],
        local: localValue,
        cloud: cloudValue,
        changed: compareFieldValue(localValue) !== compareFieldValue(cloudValue)
      };
    }).filter(function (row) { return row.changed; });
  }

  function renderConflictPreview(record) {
    if (!record || !record.cloudConflict || !record.cloudConflictRecord) return '';
    var diffs = buildConflictDiff(record);
    return '<div class="equip-conflict-preview">' +
      '<div class="equip-conflict-preview-head"><strong>' + t('\u0645\u0639\u0627\u064a\u0646\u0629 \u062a\u0639\u0627\u0631\u0636 \u0627\u0644\u0633\u062d\u0627\u0628\u0629', 'Cloud Conflict Preview') + '</strong><span>' + t('\u0631\u0627\u062c\u0639 \u0627\u0644\u0641\u0631\u0648\u0642 \u0642\u0628\u0644 \u0627\u0639\u062a\u0645\u0627\u062f \u0623\u064a \u0646\u0633\u062e\u0629.', 'Review differences before accepting either copy.') + '</span></div>' +
      (diffs.length ? '<div class="equip-conflict-diff-table"><table><thead><tr><th>' + t('\u0627\u0644\u062d\u0642\u0644', 'Field') + '</th><th>' + t('\u0627\u0644\u0645\u062d\u0644\u064a', 'Local') + '</th><th>' + t('\u0627\u0644\u0633\u062d\u0627\u0628\u0629', 'Cloud') + '</th></tr></thead><tbody>' +
        diffs.map(function (diff) {
          return '<tr><td>' + esc(diff.label) + '</td><td>' + fmtText(diff.local) + '</td><td>' + fmtText(diff.cloud) + '</td></tr>';
        }).join('') +
      '</tbody></table></div>' : '<div class="equip-import-ok">' + t('\u0644\u0627 \u062a\u0648\u062c\u062f \u0641\u0631\u0648\u0642 \u0641\u064a \u0627\u0644\u062d\u0642\u0648\u0644 \u0627\u0644\u0645\u0647\u0645\u0629.', 'No differences in tracked fields.') + '</div>') +
      '<div class="equip-conflict-preview-actions">' + recordConflictButtons(record) + '</div>' +
    '</div>';
  }

  function conflictRecords(records) {
    return (records || []).filter(function (record) {
      return !!(record && record.cloudConflict && record.cloudConflictRecord && !record.sampleData);
    });
  }

  function setConflictFilter() {
    var status = G('equip-filter-status');
    if (status) status.value = 'cloud_conflict';
    renderRecords();
  }

  function renderConflictReview(records) {
    var host = G('equip-conflict-review');
    if (!host) return;
    var conflicts = conflictRecords(records);
    if (!conflicts.length) {
      host.innerHTML = '<div class="equip-review-empty">' + t('\u0644\u0627 \u062a\u0648\u062c\u062f \u062a\u0639\u0627\u0631\u0636\u0627\u062a \u0643\u062a\u0627\u0644\u0648\u062c \u062d\u0627\u0644\u064a\u064b\u0627.', 'No catalogue conflicts currently need review.') + '</div>';
      return;
    }
    host.innerHTML =
      '<div class="equip-review-stats">' +
        statCard(t('\u062a\u0639\u0627\u0631\u0636\u0627\u062a', 'Conflicts'), conflicts.length) +
        statCard(t('\u062a\u062d\u062a\u0627\u062c \u0642\u0631\u0627\u0631', 'Need decision'), conflicts.length) +
        statCard(t('\u0622\u0645\u0646 \u0644\u0644\u0645\u062d\u0644\u064a', 'Safe local'), conflicts.length) +
        statCard(t('\u0639\u064a\u0646\u0627\u062a', 'Samples'), 0) +
      '</div>' +
      '<div class="equip-review-toolbar">' +
        '<button type="button" onclick="AppEquipmentDatabase.setConflictFilter()">' + t('\u0639\u0631\u0636 \u0627\u0644\u0645\u062a\u0639\u0627\u0631\u0636 \u0641\u0642\u0637', 'Show conflicts only') + '</button>' +
        '<button type="button" onclick="AppEquipmentDatabase.resolveConflictBatchKeepLocal()">' + t('\u0627\u0639\u062a\u0645\u0627\u062f \u0627\u0644\u0645\u062d\u0644\u064a \u0644\u0644\u0643\u0644', 'Keep local for all') + '</button>' +
      '</div>' +
      '<div class="equip-review-list">' +
        conflicts.slice(0, 12).map(renderConflictReviewRow).join('') +
        (conflicts.length > 12 ? '<div class="equip-review-more">' + t('\u062a\u0648\u062c\u062f \u062a\u0639\u0627\u0631\u0636\u0627\u062a \u0625\u0636\u0627\u0641\u064a\u0629 \u0641\u064a \u0627\u0644\u062c\u062f\u0648\u0644.', 'Additional conflicts are available in the table.') + '</div>' : '') +
      '</div>';
  }

  function renderConflictReviewRow(record) {
    var diffs = buildConflictDiff(record);
    var firstDiff = diffs[0];
    var diffText = firstDiff
      ? esc(firstDiff.label) + ': ' + fmtText(firstDiff.local) + ' -> ' + fmtText(firstDiff.cloud)
      : t('\u062a\u0639\u0627\u0631\u0636 \u0628\u062f\u0648\u0646 \u0641\u0631\u0648\u0642 \u0645\u062a\u062a\u0628\u0639\u0629', 'Conflict without tracked field differences');
    return '<div class="equip-review-row equip-conflict-review-row">' +
      '<div><strong>' + fmtText(record.manufacturerName) + ' · ' + fmtText(record.exactModelNumber) + '</strong><span>' + diffText + '</span></div>' +
      '<span class="equip-status warn">' + t('\u062a\u0639\u0627\u0631\u0636', 'Conflict') + '</span>' +
      '<button type="button" onclick="AppEquipmentDatabase.openDetails(\'' + esc(record.id) + '\')">' + t('\u0645\u0639\u0627\u064a\u0646\u0629', 'Preview') + '</button>' +
      recordConflictButtons(record) +
    '</div>';
  }

  function recordWorkflowButtons(record) {
    if (!record || record.sampleData) return '';
    var status = normalizeWorkflowStatus(record.verificationStatus);
    if (status === 'imported') {
      return '<button type="button" onclick="AppEquipmentDatabase.updateRecordStatus(\'' + esc(record.id) + '\',\'pending_review\')">' + t('\u0625\u0631\u0633\u0627\u0644 \u0644\u0644\u0645\u0631\u0627\u062c\u0639\u0629', 'Send to review') + '</button>';
    }
    if (status === 'pending_review') {
      return '<button type="button" onclick="AppEquipmentDatabase.updateRecordStatus(\'' + esc(record.id) + '\',\'verified\')">' + t('\u062a\u0648\u062b\u064a\u0642', 'Verify') + '</button>';
    }
    if (status === 'verified') {
      return '<button type="button" onclick="AppEquipmentDatabase.updateRecordStatus(\'' + esc(record.id) + '\',\'published\')">' + t('\u0646\u0634\u0631', 'Publish') + '</button>';
    }
    if (status !== 'archived') {
      return '<button type="button" onclick="AppEquipmentDatabase.updateRecordStatus(\'' + esc(record.id) + '\',\'archived\')">' + t('\u0623\u0631\u0634\u0641\u0629', 'Archive') + '</button>';
    }
    return '';
  }
  function renderTable(records) {
    if (!records.length) {
      return '<div class="equip-empty">' + t('لا توجد نتائج مطابقة. جرّب تغيير البحث أو الفلاتر.', 'No matching records. Try a different search or filter.') + '</div>';
    }
    return '<div class="equip-table-wrap"><table class="equip-table"><thead><tr>' +
      '<th>' + t('الشركة', 'Manufacturer') + '</th>' +
      '<th>' + t('الموديل', 'Model') + '</th>' +
      '<th>' + t('النوع', 'Type') + '</th>' +
      '<th>BTU/h</th>' +
      '<th>CFM</th>' +
      '<th>ESP</th>' +
      '<th>' + t('الكهرباء', 'Electrical') + '</th>' +
      '<th>' + t('التحقق', 'Status') + '</th>' +
      '<th>' + t('إجراءات', 'Actions') + '</th>' +
      '</tr></thead><tbody>' +
      records.map(function (r) {
        return '<tr>' +
          '<td>' + (window.AirCalcManufacturerLogo?window.AirCalcManufacturerLogo(r.manufacturerName):'') + fmtText(r.manufacturerName) + '</td>' +
          '<td><strong>' + fmtText(r.exactModelNumber) + '</strong><span class="equip-muted">' + fmtText(r.series) + '</span>'+(!(Number(r.coolingCapacityBtuH)>0)?'<span class="equip-status warn">'+t('عائلة منتجات؛ يلزم اختيار موديل وسعة','Product family; model and capacity required')+'</span>':'')+'</td>' +
          '<td>' + esc(typeLabel(r.equipmentType)) + '</td>' +
          '<td>' + fmtNum(r.coolingCapacityBtuH, '') + '</td>' +
          '<td>' + fmtNum(r.airflowNominalCfm, '') + '</td>' +
          '<td>' + fmtNum(r.availableEspPa, 'Pa') + '</td>' +
          '<td>' + fmtNum(r.voltage, 'V') + ' / ' + fmtNum(r.phase, 'Ph') + '</td>' +
'<td><span class="equip-status ' + statusClass(r.verificationStatus) + '">' + esc(isFamilyRecord(r)?t('عائلة منتجات','Product family'):statusLabel(r.verificationStatus)) + '</span>' + (r.cloudConflict ? '<span class="equip-status warn">Cloud conflict</span>' : '') + '</td>' +
          '<td>' + recordActions(r) + '</td>' +
        '</tr>';
      }).join('') +
      '</tbody></table></div>';
  }

  function renderCards(records) {
    if (!records.length) return renderTable(records);
    return '<div class="equip-card-grid">' + records.map(function (r) {
      return '<div class="equip-model-card">' +
        '<div class="equip-model-visual"><img src="'+imageForType(r.equipmentType)+'" alt="" width="160" height="90" loading="lazy" decoding="async"><span>'+esc(t('صورة توضيحية للنوع','Type illustration'))+'</span></div>'+
        '<div class="equip-model-head"><div>' + (window.AirCalcManufacturerLogo?window.AirCalcManufacturerLogo(r.manufacturerName):'') + '<strong>' + fmtText(r.exactModelNumber) + '</strong><span>' + fmtText(r.manufacturerName) + '</span></div><span class="equip-status ' + statusClass(r.verificationStatus) + '">' + esc(isFamilyRecord(r)?t('عائلة منتجات','Product family'):statusLabel(r.verificationStatus)) + '</span></div>' +
        (isFamilyRecord(r)?'<p class="equip-family-note">'+t('عائلة منتجات / اختيار حسب المشروع، وليست موديلًا نهائيًا.','Product family / project selection, not a final model.')+'</p>':'')+
        (r.cloudConflict ? '<div class="equip-sample-banner equip-conflict-banner">Cloud conflict - review before replacing local record</div>' : '') +
        (r.cloudConflict ? renderConflictPreview(r) : '') +
        '<div class="equip-model-specs">' +
          '<div><span>BTU/h</span><strong>' + fmtNum(r.coolingCapacityBtuH, '') + '</strong></div>' +
          '<div><span>'+(r.equipmentType==='chiller'?t('قدرة التبريد kW','Cooling kW'):'CFM')+'</span><strong>' + fmtNum(r.equipmentType==='chiller'?r.coolingCapacityKw:r.airflowNominalCfm, '') + '</strong></div>' +
          '<div><span>'+(r.equipmentType==='chiller'?t('وسيط التبريد','Refrigerant'):'ESP')+'</span><strong>' + (r.equipmentType==='chiller'?fmtText(r.refrigerant):fmtNum(r.availableEspPa, 'Pa')) + '</strong></div>' +
          '<div><span>' + t('النوع', 'Type') + '</span><strong>' + esc(typeLabel(r.equipmentType)) + '</strong></div>' +
        '</div>' +
        recordActions(r) +
        (r.sampleData ? '<div class="equip-sample-banner">SAMPLE DATA - NOT FOR ENGINEERING SELECTION</div>' : '') +
      '</div>';
    }).join('') + '</div>';
  }

  function renderCompare(records) {
    var host = G('equip-compare');
    if (!host) return;
    var chosen = selectedCompareIds.map(function (id) {
      return records.filter(function (r) { return r.id === id; })[0] || allRecords().filter(function (r) { return r.id === id; })[0];
    }).filter(Boolean).slice(0, 4);
    if (chosen.length < 2) {
      host.innerHTML = '<div class="equip-compare-empty">' + t('اختر 2 إلى 4 موديلات للمقارنة.', 'Select 2 to 4 models to compare.') + '</div>';
      return;
    }
    var fields = [
      ['coolingCapacityBtuH', 'BTU/h'],
      ['airflowNominalCfm', 'CFM'],
      ['availableEspPa', 'ESP Pa'],
      ['voltage', 'Voltage'],
      ['phase', 'Phase'],
      ['eer', 'EER'],
      ['seer', 'SEER'],
      ['verificationStatus', t('حالة التحقق', 'Verification')]
    ];
    host.innerHTML = '<div class="equip-compare-table"><table><thead><tr><th>' + t('البند', 'Item') + '</th>' +
      chosen.map(function (r) { return '<th>' + fmtText(r.manufacturerName) + '<br><strong>' + fmtText(r.exactModelNumber) + '</strong></th>'; }).join('') +
      '</tr></thead><tbody>' +
      fields.map(function (f) {
        return '<tr><td>' + esc(f[1]) + '</td>' + chosen.map(function (r) {
          return '<td>' + (f[0] === 'verificationStatus' ? esc(statusLabel(r[f[0]])) : fmtText(r[f[0]])) + '</td>';
        }).join('') + '</tr>';
      }).join('') +
      '</tbody></table></div>';
  }

  function renderTypeCoverage(records) {
    var groups={};
    records.forEach(function(r){
      if(r.sampleData)return;
      var type=r.equipmentType;
      if(!groups[type])groups[type]=new Set();
      groups[type].add(r.manufacturerName || r.brand);
    });
    return '<section class="equip-type-coverage"><h3>'+t('الشركات حسب نوع الوحدة','Manufacturers by equipment type')+'</h3><p>'+t('تغطية قاعدة البيانات، وليست تأكيد توفر محلي. عائلات المنتجات دون سعة لا تدخل في مطابقة التسعير.','Database coverage, not confirmation of local availability. Families without capacity are excluded from pricing matches.')+'</p><div class="equip-table-wrap"><table class="equip-table"><thead><tr><th>'+t('نوع الوحدة','Equipment type')+'</th><th>'+t('الشركات','Manufacturers')+'</th></tr></thead><tbody>'+Object.keys(groups).sort().map(function(type){return '<tr><th>'+esc(typeLabel(type))+'</th><td>'+Array.from(groups[type]).sort().map(esc).join(' · ')+'</td></tr>';}).join('')+'</tbody></table></div></section>';
  }
  var typeDescriptions={
    split:['وحدة جدارية داخلية متصلة بوحدة خارجية؛ لتكييف الغرف بشكل مستقل.','Wall-mounted indoor unit connected to an outdoor unit for individual rooms.'],
    cassette:['تثبت داخل السقف المستعار وتوزع الهواء من واجهتها داخل الغرفة.','Recessed ceiling unit distributing air directly into the room.'],
    ducted:['وحدة مخفية توزع الهواء عبر الدكت؛ يلزم التحقق من الضغط المتاح.','Concealed unit supplying air through ducts; available static pressure must be checked.'],
    package:['وحدة مجمعة خارجية للتبريد وتوزيع الهواء عبر مجاري الهواء.','Outdoor packaged cooling unit delivering conditioned air through ductwork.'],
    chiller:['يبرد الماء لتغذية وحدات مناولة الهواء أو الفان كويل، وليس الهواء مباشرة.','Chills water for air handlers or fan coils rather than supplying room air directly.'],
    ahu:['وحدة لمعالجة وتوزيع الهواء؛ يعتمد أداؤها على الملف والمروحة والفلاتر المختارة.','Air treatment and distribution assembly with selected coils, fans and filters.'],
    fcu:['وحدة ملف ومروحة لتكييف المناطق؛ تحتاج مصدر مياه مبردة في النظام المائي.','Zone fan-coil terminal requiring a chilled-water source in hydronic systems.'],
    vrf:['نظام تدفق مبرد متغير يربط عدة وحدات داخلية بوحدات خارجية مشتركة.','Variable refrigerant flow system connecting multiple indoor units to shared outdoor units.'],
    window:['وحدة مدمجة تثبت في فتحة جدار أو نافذة وتخدم الحيز مباشرة.','Self-contained unit fitted in a wall or window opening.'],
    floor:['وحدة داخلية قائمة لتوزيع الهواء مباشرة في القاعات والمساحات المفتوحة.','Floor-standing indoor unit distributing air directly into halls and open areas.']
  };
  function isFamilyRecord(record){
    var evidence=(window.AirCalcEquipmentSourceEvidence || {})[record.id];
    return (evidence && evidence.recordKind==='product_family') || /FAMILY|\[family\]|MODULAR-[RP]-SIZE|FWH-AT\/AF-/i.test(record.exactModelNumber || '') || /^(Zamil -|ZamilAC -|Cooline PRO|Zamil Cooline)/.test(record.exactModelNumber || '');
  }
  function imageForType(type){return './assets/equipment-types/'+type+'.'+(type==='floor'?'webp':type==='window'?'jpg':'png');}
  function recordDescription(record){
    return (typeDescriptions[record.equipmentType] || ['لا توجد تفاصيل','No details available'])[isAr()?0:1];
  }
  function organizeCatalogueTools(){
    if(!document.querySelector)return;
    var shell=document.querySelector('#p-equipment .equipment-db-shell');if(!shell)return;
    var management=G('equip-data-management');
    if(!management){
      management=document.createElement('details');management.id='equip-data-management';
      var summary=document.createElement('summary');management.appendChild(summary);shell.appendChild(management);
      Array.from(shell.querySelectorAll(':scope > .equipment-section')).forEach(function(section){
        if(!section.querySelector('#equip-results') && !section.querySelector('#equip-compare'))management.appendChild(section);
      });
      var actions=document.createElement('div');actions.className='equipment-db-actions';
      ['equip-sample-toggle','equip-cloud-sync-btn','equip-cloud-import-btn','equip-catalogue-sync-status'].forEach(function(id){var node=G(id);if(node)actions.appendChild(node);});
      management.insertBefore(actions,management.children[1] || null);
    }
    var resultHost=G('equip-results'), resultTitle=G('equip-results-title');
    if(resultHost && resultTitle && !G('equip-results-toolbar')){
      var toolbar=document.createElement('div');toolbar.id='equip-results-toolbar';
      toolbar.className='equip-results-toolbar';
      resultHost.parentNode.insertBefore(toolbar,resultTitle);
      toolbar.appendChild(resultTitle);
      var view=document.createElement('div');view.className='equip-view-switch';view.setAttribute('role','group');view.id='equip-view-switch';
      ['equip-view-table','equip-view-cards'].forEach(function(id){var button=G(id);if(button)view.appendChild(button);});
      toolbar.appendChild(view);
    }
    var viewGroup=G('equip-view-switch');
    if(viewGroup)viewGroup.setAttribute('aria-label',t('طريقة عرض النتائج','Results view'));
    var reset=G('equip-clear-filters');
    if(!reset && resultHost){
      reset=document.createElement('button');reset.id='equip-clear-filters';reset.type='button';reset.className='equip-clear-filters';
      reset.onclick=function(){
        ['equip-search','equip-filter-capacity-min','equip-filter-cfm-min','equip-filter-esp-min'].forEach(function(id){var field=G(id);if(field)field.value='';});
        ['equip-filter-manufacturer','equip-filter-type','equip-filter-electrical','equip-filter-status'].forEach(function(id){var field=G(id);if(field)field.value='all';});
        renderRecords();var search=G('equip-search');if(search)search.focus();
      };
      var tools=G('equip-results-toolbar');if(tools)tools.insertBefore(reset,viewGroup);
    }
    if(reset){var f=currentFilters();reset.textContent=t('مسح الفلاتر','Clear filters');reset.hidden=!(f.query || f.equipmentType!=='all' || f.manufacturerId!=='all' || f.minCapacity || f.minCfm || f.minEsp || f.voltagePhase!=='all' || f.verificationStatus!=='all');}
    management.firstElementChild.textContent=t('إدارة بيانات الكتالوج','Catalogue data management');
    var compare=G('equip-compare');
    if(compare && compare.parentNode){compare.parentNode.hidden=selectedCompareIds.length===0;compare.parentNode.classList.add('equip-comparison-section');}
  }
  function renderTypeBrowser(){
    if(!document.querySelector)return;
    var filterGrid=document.querySelector('#p-equipment .equipment-filter-grid');
    if(filterGrid && !G('equip-search-bar')){
      var searchField=G('equip-search').parentNode;
      searchField.id='equip-search-bar';
      filterGrid.parentNode.insertBefore(searchField,filterGrid);
      var advanced=document.createElement('details');advanced.id='equip-advanced-filters';
      var summary=document.createElement('summary');summary.textContent=t('تصفية متقدمة','Advanced filters');
      advanced.appendChild(summary);filterGrid.parentNode.insertBefore(advanced,filterGrid);advanced.appendChild(filterGrid);
    }
    var advancedSummary=document.querySelector('#equip-advanced-filters > summary');
    if(advancedSummary)advancedSummary.textContent=t('تصفية متقدمة','Advanced filters');
    var host=G('equip-type-browser');
    if(!host){
      var filters=document.querySelector('#p-equipment .equipment-filter-grid');
      if(!filters)return;
      host=document.createElement('nav');host.id='equip-type-browser';host.setAttribute('aria-label',t('أنواع وحدات التكييف','Equipment categories'));
      var shell=document.querySelector('#p-equipment .equipment-db-shell');
      shell.insertBefore(host,G('equip-advanced-filters') || filters);
    }
    var records=allRecords(),selected=currentFilters().equipmentType;
    var counts={};records.forEach(function(r){counts[r.equipmentType]=(counts[r.equipmentType]||0)+1;});
    host.setAttribute('aria-label',t('أنواع وحدات التكييف','Equipment categories'));
    var focusedType=document.activeElement && host.contains(document.activeElement) ? document.activeElement.dataset.type : '';
    host.innerHTML='<h3 class="equip-category-heading">'+t('أنواع الوحدات','Equipment types')+'</h3><button type="button" class="equip-all-types" data-type="all" aria-pressed="'+(selected==='all')+'">'+t('جميع الوحدات','All equipment')+' <b>'+records.length+'</b></button><div class="equip-type-grid">'+Object.keys(typeDescriptions).map(function(type){
      var ext=type==='window'?'jpg':type==='floor'?'webp':'png';
      return '<button type="button" data-type="'+type+'" aria-pressed="'+(selected===type)+'"><img src="./assets/equipment-types/'+type+'.'+ext+'" alt="" width="80" height="48"><span><strong>'+esc(typeLabel(type))+'</strong></span><b>'+Number(counts[type]||0)+'</b></button>';
    }).join('')+'</div>';
    host.querySelectorAll('[data-type]').forEach(function(button){button.onclick=function(){var field=G('equip-filter-type');if(field)field.value=button.dataset.type;renderRecords();};if(focusedType===button.dataset.type)button.focus({preventScroll:true});});
    var select=G('equip-filter-type');
    if(select){select.innerHTML='<option value="all">'+t('جميع الأنواع','All types')+'</option>'+Object.keys(typeDescriptions).map(function(type){return '<option value="'+type+'"'+(selected===type?' selected':'')+'>'+esc(typeLabel(type))+'</option>';}).join('');}
    var description=document.createElement('p');description.className='equip-category-description';
    description.textContent=selected==='all'?t('اختر نوعًا لتضييق نتائج البحث.','Choose a type to narrow the results.'):(typeDescriptions[selected] || ['', ''])[isAr()?0:1];
    host.appendChild(description);
  }
  function renderGroupedRecords(records){
    if(!records.length)return renderTable(records);
    return Object.keys(typeDescriptions).map(function(type){
      var own=records.filter(function(r){return r.equipmentType===type;});if(!own.length)return '';
      return '<section class="equip-results-group"><header><h3>'+esc(typeLabel(type))+' <span>'+own.length+'</span></h3><p>'+esc(typeDescriptions[type][isAr()?0:1])+'</p></header>'+(viewMode==='cards'?renderCards(own):renderTable(own))+'</section>';
    }).join('');
  }
  function renderRecords() {
    renderFilterOptions();
    var records = filteredRecords();
    var filterKey=JSON.stringify(currentFilters());
    if(filterKey!==catalogueFilterKey){cataloguePage=1;catalogueFilterKey=filterKey;}
    var pageCount=Math.max(1,Math.ceil(records.length/cataloguePageSize));
    cataloguePage=Math.min(cataloguePage,pageCount);
    renderStats(records);
    var host = G('equip-results');
    if (host) host.innerHTML = '<p class="equip-result-count" role="status">'+records.length+' '+t('نتيجة مطابقة','matching records')+(records.length?' · '+((cataloguePage-1)*cataloguePageSize+1)+'–'+Math.min(cataloguePage*cataloguePageSize,records.length):'')+'</p>'+renderGroupedRecords(records.slice((cataloguePage-1)*cataloguePageSize,cataloguePage*cataloguePageSize))+
      '<nav class="equip-pagination" aria-label="'+t('صفحات النتائج','Result pages')+'"><button type="button" '+(cataloguePage===1?'disabled':'')+' onclick="AppEquipmentDatabase.changePage(-1)">'+t('السابق','Previous')+'</button><span>'+cataloguePage+' / '+pageCount+'</span><button type="button" '+(cataloguePage===pageCount?'disabled':'')+' onclick="AppEquipmentDatabase.changePage(1)">'+t('التالي','Next')+'</button></nav>';
    renderTypeBrowser();
    renderReviewQueue(allRecords());
    renderConflictReview(allRecords());
    renderVersionComparison();
    renderCompare(records);
    renderRegistry();
    renderCatalogueSyncStatus();
    updateLabels();
    organizeCatalogueTools();
    ['cards','table'].forEach(function(mode){var button=G('equip-view-'+mode);if(button&&button.classList){button.classList.toggle('on',mode===viewMode);button.setAttribute('aria-pressed',String(mode===viewMode));}});
  }
  function changePage(delta){cataloguePage=Math.max(1,cataloguePage+delta);renderRecords();var host=G('equip-results');if(host&&host.scrollIntoView)host.scrollIntoView({behavior:'auto',block:'start'});}

  function renderCatalogueSyncStatus() {
    var host = G('equip-catalogue-sync-status');
    if (!host) return;
    var status = getCatalogueSyncStatus();
    var state = status.state || 'local_only';
    var label = state === 'synced'
      ? t('\u0645\u062a\u0632\u0627\u0645\u0646', 'Synced')
      : (state === 'sync_failed' ? t('\u0641\u0634\u0644\u062a \u0627\u0644\u0645\u0632\u0627\u0645\u0646\u0629', 'Sync failed') : t('\u0645\u062d\u0644\u064a \u0641\u0642\u0637', 'Local only'));
    var cls = state === 'synced' ? 'ok' : (state === 'sync_failed' ? 'danger' : 'warn');
    var details = [];
    if (status.importedRecords) details.push(t('\u0645\u0633\u062a\u0648\u0631\u062f: ', 'Imported: ') + status.importedRecords);
    if (status.conflicts) details.push(t('\u062a\u0639\u0627\u0631\u0636\u0627\u062a: ', 'Conflicts: ') + status.conflicts);
    host.innerHTML = '<span class="equip-status ' + cls + '">' + esc(label) + '</span>' +
      (details.length ? '<small>' + esc(details.join(' · ')) + '</small>' : '') +
      (status.updatedAt ? '<small>' + esc(String(status.updatedAt).slice(0, 19).replace('T', ' ')) + '</small>' : '');
  }

  function compareRecordKey(record) {
    return [
      record.manufacturerId,
      record.exactModelNumber,
      record.marketRegion
    ].map(function (value) { return String(value || '').trim().toLowerCase(); }).join('|');
  }

  function compareFieldValue(value) {
    return value == null ? '' : String(value);
  }

  function compareCatalogueVersions(versionA, versionB, records) {
    var fields = [
      'coolingCapacityBtuH',
      'airflowNominalCfm',
      'availableEspPa',
      'equipmentType',
      'verificationStatus'
    ];
    var a = {};
    var b = {};
    (records || allRecords()).forEach(function (record) {
      if (!record || record.sampleData) return;
      var versionId = record.catalogueVersionId || record.catalogueRevision || '';
      var key = compareRecordKey(record);
      if (!key.trim()) return;
      if (versionId === versionA) a[key] = record;
      if (versionId === versionB) b[key] = record;
    });
    var keys = {};
    Object.keys(a).forEach(function (key) { keys[key] = true; });
    Object.keys(b).forEach(function (key) { keys[key] = true; });
    var result = { added: [], removed: [], changed: [], unchanged: [] };
    Object.keys(keys).sort().forEach(function (key) {
      var left = a[key];
      var right = b[key];
      if (!left && right) {
        result.added.push({ key: key, record: right });
        return;
      }
      if (left && !right) {
        result.removed.push({ key: key, record: left });
        return;
      }
      var diffs = fields.filter(function (field) {
        return compareFieldValue(left[field]) !== compareFieldValue(right[field]);
      }).map(function (field) {
        return { field: field, from: left[field], to: right[field] };
      });
      if (diffs.length) result.changed.push({ key: key, from: left, to: right, diffs: diffs });
      else result.unchanged.push({ key: key, record: right });
    });
    return result;
  }

  function renderVersionComparison() {
    var host = G('equip-version-compare');
    if (!host) return;
    var records = allRecords();
    var options = versionOptions(records);
    if (options.length < 2) {
      host.innerHTML = '<div class="equip-review-empty">' + t('\u0623\u0636\u0641 \u0625\u0635\u062f\u0627\u0631\u064a\u0646 \u0645\u0646 \u0627\u0644\u0643\u062a\u0627\u0644\u0648\u062c \u0644\u062a\u0641\u0639\u064a\u0644 \u0627\u0644\u0645\u0642\u0627\u0631\u0646\u0629.', 'Add two catalogue versions to enable comparison.') + '</div>';
      return;
    }
    var aEl = G('equip-compare-version-a');
    var bEl = G('equip-compare-version-b');
    var aId = aEl && aEl.value ? aEl.value : options[0].id;
    var bId = bEl && bEl.value ? bEl.value : (options[1] || options[0]).id;
    if (aId === bId && options.length > 1) bId = options.filter(function (item) { return item.id !== aId; })[0].id;
    var comparison = compareCatalogueVersions(aId, bId, records);
    function selectHtml(id, selected) {
      return '<select id="' + id + '" onchange="AppEquipmentDatabase.renderVersionComparison()">' +
        options.map(function (version) {
          var count = Number(version.recordCount || 0);
          return '<option value="' + escAttr(version.id) + '"' + (version.id === selected ? ' selected' : '') + '>' + esc(versionDisplayLabel(version)) + ' (' + count + ')</option>';
        }).join('') +
      '</select>';
    }
    host.innerHTML =
      '<div class="equip-version-controls">' +
        '<label><span>' + t('\u0627\u0644\u0625\u0635\u062f\u0627\u0631 \u0627\u0644\u0623\u0648\u0644', 'Base version') + '</span>' + selectHtml('equip-compare-version-a', aId) + '</label>' +
        '<label><span>' + t('\u0627\u0644\u0625\u0635\u062f\u0627\u0631 \u0627\u0644\u062b\u0627\u0646\u064a', 'Compare version') + '</span>' + selectHtml('equip-compare-version-b', bId) + '</label>' +
      '</div>' +
      '<div class="equip-version-stats">' +
        statCard(t('\u0645\u0636\u0627\u0641', 'Added'), comparison.added.length) +
        statCard(t('\u0645\u062d\u0630\u0648\u0641', 'Removed'), comparison.removed.length) +
        statCard(t('\u0645\u062a\u063a\u064a\u0631', 'Changed'), comparison.changed.length) +
        statCard(t('\u0628\u0644\u0627 \u062a\u063a\u064a\u064a\u0631', 'Unchanged'), comparison.unchanged.length) +
      '</div>' +
      renderVersionChanges(comparison);
  }

  function renderVersionChanges(comparison) {
    var rows = comparison.changed.slice(0, 12);
    if (!rows.length && !comparison.added.length && !comparison.removed.length) {
      return '<div class="equip-import-ok">' + t('\u0644\u0627 \u062a\u0648\u062c\u062f \u0641\u0631\u0648\u0642 \u0641\u064a \u0627\u0644\u062d\u0642\u0648\u0644 \u0627\u0644\u0645\u0647\u0645\u0629.', 'No differences in tracked engineering fields.') + '</div>';
    }
    return '<div class="equip-version-diff">' +
      rows.map(function (row) {
        return '<div class="equip-version-diff-row">' +
          '<strong>' + fmtText(row.to.manufacturerName) + ' · ' + fmtText(row.to.exactModelNumber) + '</strong>' +
          '<span>' + row.diffs.map(function (diff) {
            return esc(diff.field) + ': ' + fmtText(diff.from) + ' -> ' + fmtText(diff.to);
          }).join(' | ') + '</span>' +
        '</div>';
      }).join('') +
      (comparison.added.length ? '<div class="equip-version-diff-row ok"><strong>' + t('\u0645\u0648\u062f\u064a\u0644\u0627\u062a \u0645\u0636\u0627\u0641\u0629', 'Added models') + '</strong><span>' + comparison.added.slice(0, 8).map(function (row) { return fmtText(row.record.exactModelNumber); }).join(' | ') + '</span></div>' : '') +
      (comparison.removed.length ? '<div class="equip-version-diff-row danger"><strong>' + t('\u0645\u0648\u062f\u064a\u0644\u0627\u062a \u0645\u062d\u0630\u0648\u0641\u0629', 'Removed models') + '</strong><span>' + comparison.removed.slice(0, 8).map(function (row) { return fmtText(row.record.exactModelNumber); }).join(' | ') + '</span></div>' : '') +
    '</div>';
  }

  function reviewQueueRecords(records) {
    return (records || []).filter(function (record) {
      if (!record || record.sampleData) return false;
      var status = normalizeWorkflowStatus(record.verificationStatus);
      return status === 'imported' || status === 'pending_review' || status === 'verified' || status === 'published';
    });
  }

  function nextWorkflowAction(record) {
    var status = normalizeWorkflowStatus(record && record.verificationStatus);
    if (status === 'imported') return { status: 'pending_review', labelAr: '\u0625\u0631\u0633\u0627\u0644 \u0644\u0644\u0645\u0631\u0627\u062c\u0639\u0629', labelEn: 'Send to review' };
    if (status === 'pending_review') return { status: 'verified', labelAr: '\u062a\u0648\u062b\u064a\u0642', labelEn: 'Verify' };
    if (status === 'verified') return { status: 'published', labelAr: '\u0646\u0634\u0631', labelEn: 'Publish' };
    if (status === 'published') return { status: 'archived', labelAr: '\u0623\u0631\u0634\u0641\u0629', labelEn: 'Archive' };
    return null;
  }

  function recordQuality(record) {
    var C = window.AirCalcEquipmentCatalogue;
    return C && typeof C.evaluateRecordQuality === 'function'
      ? C.evaluateRecordQuality(record)
      : { ok: true, findings: [] };
  }

  function renderReviewQueue(records) {
    var host = G('equip-review-queue');
    if (!host) return;
    var queue = reviewQueueRecords(records);
    var imported = queue.filter(function (r) { return normalizeWorkflowStatus(r.verificationStatus) === 'imported'; }).length;
    var pending = queue.filter(function (r) { return normalizeWorkflowStatus(r.verificationStatus) === 'pending_review'; }).length;
    var verified = queue.filter(function (r) { return normalizeWorkflowStatus(r.verificationStatus) === 'verified'; }).length;
    var published = queue.filter(function (r) { return normalizeWorkflowStatus(r.verificationStatus) === 'published'; }).length;
    if (!queue.length) {
      host.innerHTML = '<div class="equip-review-empty">' + t('\u0644\u0627 \u062a\u0648\u062c\u062f \u0633\u062c\u0644\u0627\u062a \u062a\u062d\u062a\u0627\u062c \u0645\u0631\u0627\u062c\u0639\u0629 \u062d\u0627\u0644\u064a\u064b\u0627.', 'No records currently need catalogue review.') + '</div>';
      return;
    }
    host.innerHTML =
      '<div class="equip-review-stats">' +
        statCard(t('\u0645\u0633\u062a\u0648\u0631\u062f', 'Imported'), imported) +
        statCard(t('\u0642\u064a\u062f \u0627\u0644\u0645\u0631\u0627\u062c\u0639\u0629', 'Pending review'), pending) +
        statCard(t('\u0645\u0648\u062b\u0642', 'Verified'), verified) +
        statCard(t('\u0645\u0646\u0634\u0648\u0631', 'Published'), published) +
      '</div>' +
      '<div class="equip-review-toolbar">' +
        '<button type="button" onclick="AppEquipmentDatabase.advanceReviewBatch(\'imported\')">' + t('\u0625\u0631\u0633\u0627\u0644 \u0643\u0644 \u0627\u0644\u0645\u0633\u062a\u0648\u0631\u062f \u0644\u0644\u0645\u0631\u0627\u062c\u0639\u0629', 'Send all imported to review') + '</button>' +
        '<button type="button" onclick="AppEquipmentDatabase.advanceReviewBatch(\'pending_review\')">' + t('\u062a\u0648\u062b\u064a\u0642 \u0643\u0644 \u0642\u064a\u062f \u0627\u0644\u0645\u0631\u0627\u062c\u0639\u0629', 'Verify all pending') + '</button>' +
      '</div>' +
      '<div class="equip-review-list">' +
        queue.slice(0, 10).map(renderReviewRow).join('') +
        (queue.length > 10 ? '<div class="equip-review-more">' + t('\u062a\u0648\u062c\u062f \u0633\u062c\u0644\u0627\u062a \u0625\u0636\u0627\u0641\u064a\u0629 \u0641\u064a \u0627\u0644\u062c\u062f\u0648\u0644.', 'Additional records are available in the table.') + '</div>' : '') +
      '</div>';
  }

  function renderReviewRow(record) {
    var action = nextWorkflowAction(record);
    var status = normalizeWorkflowStatus(record.verificationStatus);
    var quality = recordQuality(record);
    var blockers = (quality.findings || []).filter(function (finding) { return finding.severity === 'blocker'; });
    return '<div class="equip-review-row">' +
      '<div><strong>' + fmtText(record.manufacturerName) + ' · ' + fmtText(record.exactModelNumber) + '</strong><span>' + fmtText(record.sourceDocumentName || record.catalogueVersionLabel || record.catalogueRevision) + '</span></div>' +
      '<span class="equip-status ' + statusClass(status) + '">' + esc(statusLabel(status)) + '</span>' +
      (blockers.length ? '<span class="equip-status danger">' + t('\u0646\u0642\u0635 \u0628\u064a\u0627\u0646\u0627\u062a', 'Data gaps') + '</span>' : '<span class="equip-status ok">' + t('\u062c\u0627\u0647\u0632', 'Ready') + '</span>') +
      '<input class="equip-review-note" type="text" value="' + escAttr(record.reviewerNote || '') + '" placeholder="' + escAttr(t('\u0645\u0644\u0627\u062d\u0638\u0629 \u0627\u0644\u0645\u0631\u0627\u062c\u0639', 'Reviewer note')) + '" onchange="AppEquipmentDatabase.updateRecordReviewNote(\'' + escAttr(record.id) + '\', this.value)">' +
      (action ? '<button type="button" onclick="AppEquipmentDatabase.updateRecordStatus(\'' + esc(record.id) + '\',\'' + esc(action.status) + '\')">' + esc(isAr() ? action.labelAr : action.labelEn) + '</button>' : '') +
      (blockers.length ? '<small class="equip-review-quality">' + esc(blockers.map(function (finding) { return finding.field; }).join(' | ')) + '</small>' : '') +
    '</div>';
  }

  function advanceReviewBatch(currentStatus) {
    var queue = reviewQueueRecords(allRecords()).filter(function (record) {
      return normalizeWorkflowStatus(record.verificationStatus) === normalizeWorkflowStatus(currentStatus);
    });
    var changed = 0;
    queue.forEach(function (record) {
      var action = nextWorkflowAction(record);
      if (!action) return;
      var result = updateRecordStatus(record.id, action.status, { silent: true });
      if (result && result.ok) changed += 1;
    });
    renderRecords();
    if (window.toast) window.toast(t('\u062a\u0645 \u062a\u062d\u062f\u064a\u062b \u0633\u062c\u0644\u0627\u062a: ', 'Updated records: ') + changed);
    return { ok: true, updated: changed };
  }

  function renderImportSummary(summary) {
    var host = G('equip-import-summary');
    if (!host) return;
    if (!summary) {
      host.innerHTML = '<div class="equip-import-empty">' + t('ارفع ملف CSV لمعاينة السجلات قبل الاستيراد.', 'Upload a CSV file to preview records before import.') + '</div>';
      return;
    }
    var invalidRows = (summary.results || []).filter(function (r) { return !r.ok; });
    var catalogueWarnings = summary.catalogueWarnings || [];
    var context = summary.importContext || null;
    var sourceBlock = (context || catalogueWarnings.length) ? '<div class="equip-import-source-card ' + (catalogueWarnings.length ? 'warn' : 'ok') + '">' +
      '<strong>' + t('بيانات اعتماد الكتالوج', 'Catalogue provenance') + '</strong>' +
      (context ? '<span>' + esc((context.catalogue && context.catalogue.manufacturerName) || '') + ' · ' + esc((context.version && context.version.versionLabel) || '') + ' · ' + esc((context.version && context.version.sourceDocumentName) || '') + '</span>' : '') +
      (context && context.version && context.version.sourceHash ? '<code>SHA-256: ' + esc(context.version.sourceHash.slice(0, 16)) + '...</code>' : '') +
      (catalogueWarnings.length ? '<ul>' + catalogueWarnings.map(function (warning) { return '<li>' + esc(warning) + '</li>'; }).join('') + '</ul>' : '<span>' + t('سيتم ربط السجلات بإصدار كتالوج قابل للتدقيق قبل المراجعة.', 'Rows will be linked to an auditable catalogue version before review.') + '</span>') +
    '</div>' : '';
    host.innerHTML =
      '<div class="equip-import-stats">' +
        statCard(t('إجمالي الصفوف', 'Total rows'), summary.totalRows) +
        statCard(t('صالحة للاستيراد', 'Valid rows'), summary.validRows) +
        statCard(t('أخطاء', 'Errors'), summary.invalidRows) +
        statCard(t('تكرارات', 'Duplicates'), summary.duplicateRows) +
      '</div>' + sourceBlock +
      (invalidRows.length ? '<div class="equip-import-errors">' +
        invalidRows.slice(0, 12).map(function (row) {
          return '<div><strong>Line ' + row.lineNumber + '</strong><span>' + esc((row.errors || []).join(' | ')) + '</span></div>';
        }).join('') +
        (invalidRows.length > 12 ? '<div><strong>...</strong><span>' + t('توجد أخطاء إضافية', 'Additional errors exist') + '</span></div>' : '') +
      '</div><div class="equip-import-tools"><button type="button" onclick="AppEquipmentDatabase.downloadRejectedRows()">' + t('\u062a\u0635\u062f\u064a\u0631 \u0627\u0644\u0635\u0641\u0648\u0641 \u0627\u0644\u0645\u0631\u0641\u0648\u0636\u0629 CSV', 'Export rejected rows CSV') + '</button></div>' : '<div class="equip-import-ok">' + t('كل الصفوف المعروضة صالحة. سيتم حفظها كمسودة draft.', 'All previewed rows are valid. They will be saved as draft records.') + '</div>') +
      '<div class="equip-import-preview">' + renderImportPreview((summary.results || []).slice(0, 8)) + '</div>';
  }

  function renderImportPreview(rows) {
    if (!rows.length) return '';
    return '<table><thead><tr><th>Line</th><th>Manufacturer</th><th>Model</th><th>BTU/h</th><th>CFM</th><th>Status</th></tr></thead><tbody>' +
      rows.map(function (row) {
        var r = row.record || {};
        return '<tr>' +
          '<td>' + row.lineNumber + '</td>' +
          '<td>' + fmtText(r.manufacturerName) + '</td>' +
          '<td>' + fmtText(r.exactModelNumber) + '</td>' +
          '<td>' + fmtNum(r.coolingCapacityBtuH, '') + '</td>' +
          '<td>' + fmtNum(r.airflowNominalCfm, '') + '</td>' +
          '<td><span class="equip-status ' + (row.ok ? 'ok' : 'danger') + '">' + (row.ok ? 'draft' : 'error') + '</span></td>' +
        '</tr>';
      }).join('') +
      '</tbody></table>';
  }

  function handleImportFile(file) {
    var importer = window.AirCalcEquipmentImport;
    if (!importer || !file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = importer.parseCsv(reader.result || '');
      if (!parsed.ok) {
        importSummary = { totalRows: 0, validRows: 0, invalidRows: 1, duplicateRows: 0, results: [{ lineNumber: 0, ok: false, errors: parsed.errors || [] }], validRecords: [] };
      } else {
        var contextInfo = currentImportContextInfo();
        importSummary = importer.validateRows(parsed.rows, importer.readExistingRecords(), contextInfo.context);
        importSummary.catalogueWarnings = contextInfo.warnings || [];
      }
      renderImportSummary(importSummary);
    };
    reader.readAsText(file);
  }

  function importValidRows() {
    var importer = window.AirCalcEquipmentImport;
    if (!importer || !importSummary) return;
    if ((importSummary.catalogueWarnings || []).length) {
      if (window.toast) window.toast(t('أكمل بيانات مصدر الكتالوج قبل الاستيراد.', 'Complete catalogue source metadata before importing.'));
      renderImportSummary(importSummary);
      return { ok: false, reason: 'catalogue_metadata_incomplete' };
    }
    var result = importer.importValidRecords(importSummary);
    importSummary = null;
    renderImportSummary(null);
    renderRecords();
    scheduleCatalogueCloudSync();
    if (window.toast) window.toast(t('تم استيراد السجلات الصحيحة كمسودة: ', 'Imported valid draft records: ') + result.imported);
  }

  function downloadTemplate() {
    var importer = window.AirCalcEquipmentImport;
    var csv = importer ? importer.buildTemplateCsv() : '';
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'EQUIPMENT_IMPORT_TEMPLATE.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function downloadRejectedRows() {
    if (!importSummary) return { ok: false, reason: 'no import summary' };
    var rejected = (importSummary.results || []).filter(function (row) { return !row.ok; });
    if (!rejected.length) return { ok: false, reason: 'no rejected rows' };
    var csv = buildRejectedRowsCsv(importSummary);
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'AIR_CALC_REJECTED_EQUIPMENT_ROWS.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return { ok: true, rows: rejected.length };
  }

  function toggleCompare(id, checked) {
    if (checked && selectedCompareIds.indexOf(id) < 0) {
      if (selectedCompareIds.length >= 4) {
        if (window.toast) window.toast(t('يمكن مقارنة 4 موديلات كحد أقصى', 'You can compare up to 4 models'));
        renderRecords();
        return;
      }
      selectedCompareIds.push(id);
    } else if (!checked) {
      selectedCompareIds = selectedCompareIds.filter(function (item) { return item !== id; });
    }
    renderRecords();
  }

  // Field-level check against Daikin's official RT Series flyer, p. 2, on 2026-12-29.
  // Do not change the stored engineering ratings or workflow approval state.
  var rtCatalogueCheck = {
    source: 'https://www.daikin.co.nz/pages/rooftop-package-unit-rt-series',
    pdf: 'https://cdn.shopify.com/s/files/1/0598/3777/5929/files/10122025_-_Rooftop_-_UAYN-AFY1A.pdf?v=1765399037',
    date: '2026-12-29',
    models: {
      UAYN350AFY1A: [37.2, 1950],
      UAYN400AFY1A: [40.8, 2200],
      UAYN470AFY1A: [45.8, 2595],
      UAYN530AFY1A: [53.4, 2750],
      UAYN640AFY1A: [66.1, 3610]
    }
  };
  function renderCatalogueCheck(record, evidence) {
    var model = record.exactModelNumber;
    var checked = Object.prototype.hasOwnProperty.call(rtCatalogueCheck.models, model) &&
      record.id === 'real-daikin-' + String(model).toLowerCase() &&
      record.sourceReference === rtCatalogueCheck.source && !record.sampleData;
    var source = String(record.sourceReference || '');
    var link = checked ? rtCatalogueCheck.pdf : source;
    var hasLink = /^https:\/\//i.test(link);
    var label = checked || /\.pdf(?:[?#]|$)/i.test(link)
      ? t('فتح الكتالوج (PDF)', 'Open catalogue (PDF)')
      : t('فتح المصدر الرسمي', 'Open source');
    var check = '';
    if(checked){
      var values = rtCatalogueCheck.models[model];
      var capacityOK = Math.abs(Number(record.coolingCapacityKw) - values[0]) < .01 &&
        Math.abs(Number(record.coolingCapacityBtuH) - Math.round(values[0] * 3412.142)) <= 1;
      var airflowOK = Math.abs(Number(record.airflowNominalCfm) - Math.round(values[1] * 2.11888)) <= 1;
      check = '<p class="equip-source-status">'+t('آخر تحقق: ', 'Last checked: ') + rtCatalogueCheck.date + '</p>' +
        '<p class="equip-source-status">'+t('سعة التبريد: ', 'Cooling capacity: ') +
        (capacityOK?t('مطابقة','Matched'):t('تحتاج مراجعة','Review needed')) + ' · ' +
        t('تدفق الهواء: ','Airflow: ') + (airflowOK?t('مطابق','Matched'):t('يحتاج مراجعة','Review needed')) + '</p>' +
        '<p class="equip-source-status">'+t('التحقق يخص هذين الحقلين فقط؛ يلزم تأكيد ملاءمة السوق السعودي وتردد الكهرباء وظروف الأداء.','Only these two fields were checked; confirm Saudi-market suitability, frequency and rating conditions.')+'</p>';
    }else{
      check = '<p class="equip-source-status">'+esc(evidence.retrievedAt?t('آخر محاولة لجلب المصدر: ','Last source retrieval attempt: ')+String(evidence.retrievedAt).slice(0,10):t('لا يوجد تاريخ تحقق حديث.','No recent verification date.'))+'</p>';
    }
    return '<section class="equip-details-section equip-catalogue-check"><h3>'+t('المصدر والتحقق','Source and verification')+'</h3>'+
      (hasLink?'<p><a href="'+escAttr(link)+'" target="_blank" rel="noopener noreferrer">'+label+'</a></p>':'<p>'+t('لا يوجد رابط موثق للكتالوج.','No documented catalogue link.')+(source?' · '+esc(source):'')+'</p>')+check+'</section>';
  }

  function openDetails(id) {
    var record = allRecords().filter(function (r) { return r.id === id; })[0];
    var modal = G('equip-detail-modal');
    var body = G('equip-detail-body');
    if (!record || !modal || !body) return;
    var sourceEvidence=(window.AirCalcEquipmentSourceEvidence || {})[record.id] || {};
    var groups=[
      [t('تعريف الجهاز','Equipment identity'),[
        ['manufacturerName','الشركة','Manufacturer'],['series','السلسلة','Series'],['exactModelNumber','الموديل','Model'],['indoorModelNumber','موديل الوحدة الداخلية','Indoor model'],['outdoorModelNumber','موديل الوحدة الخارجية','Outdoor model']]],
      [t('الأداء والهواء','Capacity and airflow'),[
        ['coolingCapacityBtuH','سعة التبريد','Cooling capacity','BTU/h'],['coolingCapacityKw','سعة التبريد','Cooling capacity','kW'],['coolingCapacityTR','طن التبريد','Cooling tons','TR'],['sensibleCapacityBtuH','السعة المحسوسة','Sensible capacity','BTU/h'],['airflowNominalCfm','تدفق الهواء الاسمي','Nominal airflow','CFM'],['availableEspPa','الضغط الاستاتيكي المتاح','Available static pressure','Pa']]],
      [t('الكهرباء والكفاءة','Electrical and efficiency'),[
        ['voltage','الجهد الاسمي؛ راجع نطاق المصدر','Nominal voltage; check source range','V'],['phase','عدد الفازات','Phase'],['frequencyHz','التردد','Frequency','Hz'],['inputPowerKw','القدرة الكهربائية','Input power','kW'],['runningCurrentA','تيار التشغيل','Running current','A'],['eer','نسبة كفاءة الطاقة','EER'],['seer','الكفاءة الموسمية','SEER'],['cop','معامل الأداء','COP'],['iplv','كفاءة الحمل الجزئي؛ راجع وحدات المصدر','IPLV; check source units'],['refrigerant','وسيط التبريد','Refrigerant'],['compressorType','نوع الضاغط','Compressor type']]],
      [t('الأبعاد والتركيب','Dimensions and installation'),[
        ['dimensions','الأبعاد (العرض × الارتفاع × العمق)','Dimensions (W × H × D)','dimensions'],['weightKg','الوزن المنشور؛ راجع صافي/تشغيلي بالمصدر','Published weight; check net/operating basis','kg'],['soundLevelDb','مستوى الضوضاء؛ راجع ظروف القياس','Noise level; check measurement conditions','dB(A)'],['minOutdoorTemperatureC','أقل حرارة تشغيل خارجية','Minimum outdoor operating temperature','C'],['maxOutdoorTemperatureC','أعلى حرارة تشغيل خارجية','Maximum outdoor operating temperature','C']]],
      [t('المصدر وملاحظات الاختيار','Source and selection notes'),[
        ['sourceDocumentName','مرجع البيانات','Source document'],['catalogueVersionLabel','إصدار الكتالوج','Catalogue version'],['notes','ملاحظات المصدر وظروف الأداء','Source notes and rating conditions']]]
    ];
    body.innerHTML =
      '<div class="equip-detail-head">' +
        '<div><strong>' + fmtText(record.exactModelNumber) + '</strong><span>' + fmtText(record.manufacturerName) + ' · ' + esc(typeLabel(record.equipmentType)) + '</span></div>' +
        '<span class="equip-status ' + statusClass(record.verificationStatus) + '">' + esc(isFamilyRecord(record)?t('عائلة منتجات','Product family'):statusLabel(record.verificationStatus)) + '</span>' +
      '</div>' +
      (record.sampleData ? '<div class="equip-sample-banner">SAMPLE DATA - NOT FOR ENGINEERING SELECTION</div>' : '') +
      renderConflictPreview(record) +
      '<div class="equip-detail-intro"><img src="'+imageForType(record.equipmentType)+'" alt="" width="180" height="100"><div><p>'+esc(recordDescription(record))+'</p><p>'+esc(isFamilyRecord(record)?t('عائلة منتجات؛ يلزم تحديد موديل وأداء حسب المشروع.','Product family; select a model and performance for the project.'):t('المواصفات أدناه وفق مصدر السجل؛ البيانات غير المنشورة لا تفترض قيمًا.','Specifications below follow the cited source; unpublished values are not inferred.'))+'</p></div></div>'+
      renderCatalogueCheck(record, sourceEvidence) +
      groups.map(function(group){return '<section class="equip-details-section"><h3>'+esc(group[0])+'</h3><div class="equip-detail-grid">'+group[1].map(function(field){
        var value=record[field[0]],present=value!=null&&value!==''&&value!=='unknown';
        var display=field[3]?fmtNum(value,field[3]):fmtText(value);
        if(field[3]==='dimensions')display=value&&value.widthMm&&value.heightMm&&value.depthMm?'<bdi>'+value.widthMm+' × '+value.heightMm+' × '+value.depthMm+' mm</bdi>':fmtText(null);
        if(record.equipmentType==='chiller' && /^(airflow|availableEsp)/.test(field[0]))display=t('لا ينطبق على هواء الإمداد؛ الوحدة تبرد الماء','Not applicable to supply air; this unit chills water');
        return '<div class="equip-detail-row"><span>'+esc(field[isAr()?1:2])+'</span><strong'+(!present?' class="equip-muted"':'')+'>'+display+'</strong></div>';
      }).join('')+'</div></section>';}).join('')+
      '<section class="equip-details-section"><h3>'+t('تفاصيل إضافية من المصدر','Additional source specifications')+'</h3>'+
      (sourceEvidence.specifications && sourceEvidence.specifications.length?'<dl class="equip-source-specs">'+sourceEvidence.specifications.map(function(spec){return '<div><dt>'+esc(isAr()?spec.ar:spec.en)+'</dt><dd>'+esc(spec.value)+'</dd></div>';}).join('')+'</dl>':'<p>'+t('لا توجد تفاصيل إضافية متاحة في المصدر الذي أمكن الوصول إليه.','No additional details available from the accessible source.')+'</p>')+
      '<p class="equip-source-status">'+esc(sourceEvidence.retrievedAt?t('آخر محاولة للتحقق من المصدر: ','Last source check: ')+sourceEvidence.retrievedAt.slice(0,10):t('لا يوجد سجل جلب حديث للمصدر.','No recent source retrieval record.'))+' · '+esc(sourceEvidence.sourceStatus==='retrieved'?t('تم الوصول للمصدر','Source retrieved'):t('تعذر جلب المصدر حاليًا؛ لا يعني ذلك أن المعدة غير صالحة','Source currently unavailable; this does not establish equipment failure'))+'</p>'+
      (sourceEvidence.blocks && sourceEvidence.blocks.length?'<details class="equip-source-evidence"><summary>'+t('النص والجداول الأصلية (بلغة المصدر؛ قد تشمل موديلات أخرى)','Original source text and tables (may include other models)')+'</summary>'+sourceEvidence.blocks.map(function(block){return '<h4>'+esc(block.label)+'</h4><pre dir="auto">'+esc(block.text)+'</pre>';}).join('')+'</details>':'')+'</section>';
    modal.classList.add('on');
    if(modal.setAttribute){modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label',record.exactModelNumber);}
    var box=modal.querySelector && modal.querySelector('.equip-detail-box');if(box)box.scrollTop=0;
  }

  function closeDetails() {
    var modal = G('equip-detail-modal');
    if (modal) modal.classList.remove('on');
  }

  function updateRecordReviewNote(id, note) {
    var records = readStoredRecords();
    var found = false;
    var S = schema();
    var now = new Date().toISOString();
    var nextRecords = records.map(function (record) {
      var normalized = S ? S.normalizeEquipmentRecord(record) : record;
      if (normalized.id !== id) return record;
      found = true;
      return Object.assign({}, normalized, {
        reviewerNote: String(note || '').trim(),
        reviewerNoteUpdatedAt: now,
        updatedAt: now
      });
    });
    if (!found) return { ok: false, reason: 'record not found' };
    writeStoredRecords(nextRecords);
    renderRecords();
    scheduleCatalogueCloudSync();
    return { ok: true };
  }

  function updateRecordStatus(id, nextStatus, options) {
    options = options || {};
    var records = readStoredRecords();
    var found = false;
    var result = null;
    var C = window.AirCalcEquipmentCatalogue;
    var S = schema();
    var nextRecords = records.map(function (record) {
      var normalized = S ? S.normalizeEquipmentRecord(record) : record;
      if (normalized.id !== id) return record;
      found = true;
      if (normalized.sampleData) {
        result = { ok: false, reason: 'Sample data cannot enter the verification workflow.' };
        return record;
      }
      result = C && typeof C.transitionRecord === 'function'
        ? C.transitionRecord(normalized, nextStatus, { by: 'local_user' })
        : { ok: true, record: Object.assign({}, normalized, { verificationStatus: nextStatus, updatedAt: new Date().toISOString() }) };
      return result.ok ? result.record : record;
    });
    if (!found) {
      if (!options.silent && window.toast) window.toast(t('\u0644\u0645 \u064a\u062a\u0645 \u0627\u0644\u0639\u062b\u0648\u0631 \u0639\u0644\u0649 \u0627\u0644\u0633\u062c\u0644', 'Record was not found'));
      return { ok: false, reason: 'record not found' };
    }
    if (!result || !result.ok) {
      if (!options.silent && window.toast) {
        var findingText = result && result.findings && result.findings.length
          ? ': ' + result.findings.map(function (finding) { return finding.field; }).join(', ')
          : '';
        window.toast(t('\u0644\u0627 \u064a\u0645\u0643\u0646 \u062a\u063a\u064a\u064a\u0631 \u062d\u0627\u0644\u0629 \u0647\u0630\u0627 \u0627\u0644\u0633\u062c\u0644', 'This record status cannot be changed') + findingText);
      }
      return result || { ok: false };
    }
    writeStoredRecords(nextRecords);
    if (!options.silent) renderRecords();
    scheduleCatalogueCloudSync();
    if (!options.silent && window.toast) window.toast(t('\u062a\u0645 \u062a\u062d\u062f\u064a\u062b \u062d\u0627\u0644\u0629 \u0627\u0644\u0633\u062c\u0644', 'Record status updated'));
    return result;
  }

  function resolveCloudConflict(id, action, options) {
    options = options || {};
    action = action === 'use_cloud' ? 'use_cloud' : 'keep_local';
    var records = readStoredRecords();
    var S = schema();
    var now = new Date().toISOString();
    var found = false;
    var resolved = null;
    var nextRecords = records.map(function (record) {
      var normalized = S ? S.normalizeEquipmentRecord(record) : record;
      if (normalized.id !== id) return record;
      found = true;
      if (!normalized.cloudConflict || !normalized.cloudConflictRecord) {
        resolved = { ok: false, reason: 'no_conflict' };
        return record;
      }
      var history = Array.isArray(normalized.workflowHistory) ? normalized.workflowHistory.slice() : [];
      history.push({
        from: 'cloud_conflict',
        to: action,
        at: now,
        by: 'local_user',
        note: action === 'use_cloud' ? 'Resolved catalogue conflict using cloud record.' : 'Resolved catalogue conflict keeping local record.'
      });
      var base = action === 'use_cloud'
        ? Object.assign({}, normalized.cloudConflictRecord, {
            id: normalized.id,
            workflowHistory: history,
            updatedAt: now
          })
        : Object.assign({}, normalized, {
            workflowHistory: history,
            updatedAt: now
          });
      delete base.cloudConflict;
      delete base.cloudConflictAt;
      delete base.cloudConflictRecord;
      resolved = { ok: true, action: action, record: base };
      return base;
    });
    if (!found) return { ok: false, reason: 'record_not_found' };
    if (!resolved || !resolved.ok) return resolved || { ok: false };
    writeStoredRecords(nextRecords);
    if (!options.silent) renderRecords();
    if (!options.silent) scheduleCatalogueCloudSync();
    if (!options.silent && window.toast) window.toast(action === 'use_cloud'
      ? t('\u062a\u0645 \u0627\u0639\u062a\u0645\u0627\u062f \u0646\u0633\u062e\u0629 \u0627\u0644\u0633\u062d\u0627\u0628\u0629', 'Cloud record applied')
      : t('\u062a\u0645 \u0627\u0639\u062a\u0645\u0627\u062f \u0627\u0644\u0646\u0633\u062e\u0629 \u0627\u0644\u0645\u062d\u0644\u064a\u0629', 'Local record kept'));
    return resolved;
  }

  function resolveConflictBatchKeepLocal() {
    var conflicts = conflictRecords(allRecords());
    var updated = 0;
    conflicts.forEach(function (record) {
      var result = resolveCloudConflict(record.id, 'keep_local', { silent: true });
      if (result && result.ok) updated += 1;
    });
    renderRecords();
    scheduleCatalogueCloudSync();
    if (window.toast) window.toast(t('\u062a\u0645 \u0627\u0639\u062a\u0645\u0627\u062f \u0627\u0644\u0645\u062d\u0644\u064a \u0644\u0633\u062c\u0644\u0627\u062a: ', 'Kept local records: ') + updated);
    return { ok: true, updated: updated };
  }

  function selectForProject(id, selectionOption) {
    var record = allRecords().filter(function (r) { return r.id === id; })[0];
    if (!record) return;
    if(isFamilyRecord(record)){
      if(window.toast)window.toast(t('هذه عائلة منتجات؛ حدد موديلًا فعليًا قبل الاختيار للمشروع.','This is a product family; select an exact model before using it for a project.'));
      return;
    }
    if (record.sampleData) {
      if (window.toast) window.toast(t('لا يمكن اختيار Sample Data للمشروع', 'Sample data cannot be selected for a project'));
      return;
    }
    if (typeof window.bindCatalogueEquipmentToActiveProject === 'function' && window.bindCatalogueEquipmentToActiveProject(record, selectionOption)) return;
    try {
      var catalogueRef = window.AirCalcEquipmentCatalogue && typeof window.AirCalcEquipmentCatalogue.snapshotVersionRef === 'function'
        ? window.AirCalcEquipmentCatalogue.snapshotVersionRef(record)
        : null;
      localStorage.setItem('aircalc_last_selected_equipment_snapshot', JSON.stringify({
        selectedAt: new Date().toISOString(),
        source: 'equipment_database_mvp',
        record: record,
        catalogueVersion: catalogueRef,
        selectionOption: selectionOption || null
      }));
    } catch (e) {}
    if (typeof window.setQuoteMode === 'function') window.setQuoteMode('proj');
    if (typeof window.setProjWorkflowType === 'function') window.setProjWorkflowType(record.equipmentType || 'package');
    if (typeof window.setProjWorkflowCapacity === 'function' && record.coolingCapacityBtuH) {
      window.setProjWorkflowCapacity(record.coolingCapacityBtuH);
    }
    if (selectionOption && selectionOption.quantity && typeof window.setProjQtyManual === 'function') {
      window.setProjQtyManual(selectionOption.quantity);
    }
    if (window.toast) {
      window.toast(t('تم تطبيق الوحدة على إعدادات المشروع وحفظ snapshot مبدئي', 'Unit applied to project settings and preliminary snapshot saved'));
    }
  }

  function setView(mode) {
    viewMode = mode === 'cards' ? 'cards' : 'table';
    var tableBtn = G('equip-view-table');
    var cardBtn = G('equip-view-cards');
    if (tableBtn) tableBtn.classList.toggle('on', viewMode === 'table');
    if (cardBtn) cardBtn.classList.toggle('on', viewMode === 'cards');
    renderRecords();
  }

  function toggleSampleData() {
    var next = !showSampleData();
    try { localStorage.setItem(DEV_SAMPLE_KEY, next ? '1' : '0'); } catch (e) {}
    renderRecords();
  }

  function updateLabels() {
    var labels = {
      'desktop-nav-equipment': [ 'قاعدة الوحدات', 'Equipment DB' ],
      'nl-equipment': [ 'الوحدات', 'Equipment' ],
      'equip-title': [ 'قاعدة بيانات الوحدات', 'Equipment Database' ],
      'equip-subtitle': [ 'سجل منظم لموديلات التكييف. البيانات التجريبية لا تدخل الاختيار الهندسي.', 'Structured HVAC unit catalogue. Sample data is excluded from engineering selection.' ],
      'equip-search-label': [ 'البحث في الكتالوج', 'Search catalogue' ],
      'equip-view-table': [ 'جدول', 'Table' ],
      'equip-view-cards': [ 'بطاقات', 'Cards' ],
      'equip-manufacturer-label': [ 'الشركة', 'Manufacturer' ],
      'equip-type-label': [ 'نوع الوحدة', 'Equipment type' ],
      'equip-capacity-label': [ 'أقل سعة BTU/h', 'Min capacity BTU/h' ],
      'equip-cfm-label': [ 'أقل CFM', 'Min CFM' ],
      'equip-esp-label': [ 'أقل ESP Pa', 'Min ESP Pa' ],
      'equip-electrical-label': [ 'الكهرباء', 'Electrical' ],
      'equip-status-label': [ 'حالة التحقق', 'Verification' ],
      'equip-registry-title': [ 'Manufacturer Registry', 'Manufacturer Registry' ],
      'equip-review-title': [ 'مراجعة الكتالوج', 'Catalogue Review Queue' ],
      'equip-conflict-review-title': [ 'مراجعة تعارضات الكتالوج', 'Catalogue Conflict Review' ],
      'equip-version-compare-title': [ 'مقارنة إصدارات الكتالوج', 'Catalogue Version Comparison' ],
      'equip-results-title': [ 'موديلات الوحدات', 'Equipment Models' ],
      'equip-compare-title': [ 'المقارنة', 'Comparison' ],
      'equip-import-meta-title': [ 'توثيق مصدر الكتالوج', 'Catalogue provenance' ],
      'equip-import-manufacturer-id-label': [ 'معرف الشركة', 'Manufacturer ID' ],
      'equip-import-manufacturer-name-label': [ 'اسم الشركة', 'Manufacturer name' ],
      'equip-import-catalogue-year-label': [ 'سنة الكتالوج', 'Catalogue year' ],
      'equip-import-catalogue-revision-label': [ 'إصدار الكتالوج', 'Catalogue revision' ],
      'equip-import-source-document-label': [ 'مستند المصدر', 'Source document' ],
      'equip-import-source-reference-label': [ 'مرجع المصدر', 'Source reference' ],
      'equip-import-source-url-label': [ 'رابط المصدر', 'Source URL' ],
      'equip-import-source-file-label': [ 'ملف المصدر', 'Source file' ]
    };
    Object.keys(labels).forEach(function (id) {
      var el = G(id);
      if (el) el.textContent = isAr() ? labels[id][0] : labels[id][1];
    });
    var search = G('equip-search');
    if (search) search.placeholder = t('ابحث باسم الشركة أو رقم الموديل', 'Search by manufacturer or model number');
    [['equip-search-label','equip-search'],['equip-manufacturer-label','equip-filter-manufacturer'],['equip-type-label','equip-filter-type'],['equip-capacity-label','equip-filter-capacity-min'],['equip-cfm-label','equip-filter-cfm-min'],['equip-esp-label','equip-filter-esp-min'],['equip-electrical-label','equip-filter-electrical'],['equip-status-label','equip-filter-status']].forEach(function(pair){var label=G(pair[0]);if(label)label.htmlFor=pair[1];});
    var sampleBtn = G('equip-sample-toggle');
    if (sampleBtn) {
      sampleBtn.textContent = showSampleData() ? t('إخفاء Sample Data', 'Hide Sample Data') : t('إظهار Sample Data للاختبار', 'Show Sample Data for testing');
      sampleBtn.classList.toggle('on', showSampleData());
    }
    var importBtn = G('equip-import-btn');
    if (importBtn) importBtn.textContent = t('استيراد السجلات الصحيحة كمسودة', 'Import valid rows as draft');
    var templateBtn = G('equip-template-btn');
    if (templateBtn) templateBtn.textContent = t('تحميل نموذج CSV', 'Download CSV template');
    var importTitle = G('equip-import-title');
    if (importTitle) importTitle.textContent = t('استيراد CSV', 'CSV Import');
    var importSub = G('equip-import-subtitle');
    if (importSub) importSub.textContent = t('المعاينة والتحقق وكشف التكرار تتم قبل الحفظ. لا يتم اعتماد أي موديل تلقائيًا.', 'Preview, validation, and duplicate detection run before saving. No model is verified automatically.');
    var importMetaSub = G('equip-import-meta-subtitle');
    if (importMetaSub) importMetaSub.textContent = t('استخدم هذه الحقول عند استيراد كتالوج شركة حقيقي حتى يمكن تتبع كل موديل قبل المراجعة الهندسية.', 'Use these fields for real manufacturer catalogues so every model can be traced before engineering review.');
    var cloudSyncBtn = G('equip-cloud-sync-btn');
    if (cloudSyncBtn) cloudSyncBtn.textContent = t('\u0645\u0632\u0627\u0645\u0646\u0629 \u0627\u0644\u0643\u062a\u0627\u0644\u0648\u062c', 'Sync Catalogue');
    var cloudImportBtn = G('equip-cloud-import-btn');
    if (cloudImportBtn) cloudImportBtn.textContent = t('\u0627\u0633\u062a\u064a\u0631\u0627\u062f \u0645\u0646 \u0627\u0644\u0633\u062d\u0627\u0628\u0629', 'Import from Cloud');
  }

  function bind() {
    ['equip-search','equip-filter-manufacturer','equip-filter-type','equip-filter-capacity-min','equip-filter-cfm-min','equip-filter-esp-min','equip-filter-electrical','equip-filter-status'].forEach(function (id) {
      var el = G(id);
      if (el && !el.dataset.equipBound) {
        el.addEventListener('input', renderRecords);
        el.addEventListener('change', renderRecords);
        el.dataset.equipBound = '1';
      }
    });
    var file = G('equip-import-file');
    if (file && !file.dataset.equipBound) {
      file.addEventListener('change', function () {
        handleImportFile(file.files && file.files[0]);
      });
      file.dataset.equipBound = '1';
    }
    var sourceFile = G('equip-import-source-file');
    if (sourceFile && !sourceFile.dataset.equipBound) {
      sourceFile.addEventListener('change', function () {
        handleSourceFile(sourceFile.files && sourceFile.files[0]);
      });
      sourceFile.dataset.equipBound = '1';
    }
  }

  function init() {
    if(!window.AirCalcEquipmentSourceEvidence && document.createElement){
      var evidence=document.createElement('script');evidence.src=evidenceUrl;
      evidence.onload=function(){renderRecords();};
      (document.head || document.body).appendChild(evidence);
    }
    bind();
    renderRecords();
    renderImportSummary(null);
    setTimeout(function () {
      if (typeof window.goPanel === 'function' && !window.goPanel._equipmentPatched) {
        var original = window.goPanel;
        window.goPanel = function (name) {
          original(name);
          if (name === 'equipment') renderRecords();
        };
        window.goPanel._equipmentPatched = true;
      }
      if (typeof window.applyLang === 'function' && !window.applyLang._equipmentPatched) {
        var originalApplyLang = window.applyLang;
        window.applyLang = function () {
          var result = originalApplyLang.apply(this, arguments);
          renderRecords();
          return result;
        };
        window.applyLang._equipmentPatched = true;
      }
    }, 0);
  }

  window.AppEquipmentDatabase = {
    render: renderRecords,
    changePage: changePage,
    setView: setView,
    toggleSampleData: toggleSampleData,
    toggleCompare: toggleCompare,
    openDetails: openDetails,
    closeDetails: closeDetails,
    updateRecordStatus: updateRecordStatus,
    updateRecordReviewNote: updateRecordReviewNote,
    resolveCloudConflict: resolveCloudConflict,
    resolveConflictBatchKeepLocal: resolveConflictBatchKeepLocal,
    setConflictFilter: setConflictFilter,
    advanceReviewBatch: advanceReviewBatch,
    selectForProject: selectForProject,
    handleSourceFile: handleSourceFile,
    handleImportFile: handleImportFile,
    importValidRows: importValidRows,
    currentImportContextInfo: currentImportContextInfo,
    downloadTemplate: downloadTemplate,
    downloadRejectedRows: downloadRejectedRows,
    buildRejectedRowsCsv: buildRejectedRowsCsv,
    compareCatalogueVersions: compareCatalogueVersions,
    renderVersionComparison: renderVersionComparison,
    syncCatalogueToCloud: syncCatalogueToCloud,
    importCloudCatalogue: importCloudCatalogue,
    mergeCloudEquipmentRecords: mergeCloudEquipmentRecords,
    allRecords: allRecords,
    filteredRecords: filteredRecords,
    manufacturers: enrichManufacturerCounts
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
