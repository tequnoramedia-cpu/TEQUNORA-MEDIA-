import {
  Archive,
  Bell,
  Briefcase,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  DatabaseBackup,
  Download,
  ExternalLink,
  Eye,
  FileAudio,
  FileImage,
  FileText,
  FileUp,
  Film,
  FolderCheck,
  FolderKanban,
  FolderPlus,
  Globe,
  LayoutDashboard,
  Lightbulb,
  Lock,
  LogOut,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Star,
  Trash2,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  PORTFOLIO_CATEGORIES,
  PORTFOLIO_ITEMS,
  PROJECT_EVIDENCE_VIDEOS,
  PROJECT_STATUSES,
  RECOMMENDATION_CATEGORIES,
  safeHttpUrl,
  SERVICE_CATALOGUE,
  SERVICE_HUBS,
  type DeliverableRecord,
  type GenuineRatingItem,
  type PortfolioCategory,
  type PortfolioItem,
  type ProjectStatus,
  type RatingSummary,
  type RecommendationItem,
  type RevisionRequestItem,
  type ServiceHub,
  type StoredFileMeta,
} from '../data/tequnoraData';
import { downloadAuthorizedFile, fetchAuthorizedPreviewUrl } from '../utils/authorizedFiles';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phoneNumber?: string;
  organization: string;
  role: 'client' | 'admin';
  status?: 'active' | 'suspended';
  createdAt: string;
}

export type WorkspaceTab =
  | 'overview'
  | 'projects'
  | 'results'
  | 'notifications'
  | 'reviews'
  | 'profile'
  | 'ratings'
  | 'recommendations'
  | 'clients'
  | 'security'
  | 'cms-services'
  | 'cms-portfolio';

interface EnquiryItem {
  id: string;
  referenceCode: string;
  clientName: string;
  clientEmail: string;
  phoneNumber?: string;
  organization: string;
  serviceRequested?: string;
  projectTitle?: string;
  projectDescription?: string;
  expectedBudget?: string;
  preferredCompletionDate?: string;
  additionalRequirements?: string;
  projectLink: string;
  objective: string;
  attachedFiles: string[];
  attachmentFiles?: StoredFileMeta[];
  deliverables?: DeliverableRecord[];
  revisions?: RevisionRequestItem[];
  requirements: string;
  serviceCategories: string[];
  liveUiModules: string[];
  status: ProjectStatus;
  priority: 'Standard' | 'Priority' | 'Enterprise';
  assignedTo?: string;
  progressNotes?: string;
  emailDispatchStatus?: 'sent' | 'not_configured' | 'failed';
  emailDispatchNote?: string;
  completedAt?: string;
  deliveredAt?: string;
  ratingId?: string;
  ratingRevisionAuthorized?: boolean;
  createdAt: string;
  updatedAt: string;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: 'project' | 'platform' | 'security' | 'delivery' | 'rating' | 'recommendation';
  read: boolean;
  createdAt: string;
}

interface ManagedClientRecord extends AuthUser {
  requestCount: number;
  deliveredCount: number;
}

interface SecurityOverviewData {
  securityLogs: Array<{
    id: string;
    eventType: string;
    severity: 'info' | 'warning' | 'error';
    actorEmail?: string;
    ipAddress?: string;
    detail: string;
    createdAt: string;
  }>;
  backups: Array<{
    id: string;
    filename: string;
    sizeBytes: number;
    reason: string;
    createdAt: string;
  }>;
  integrations: {
    smtpConfigured: boolean;
    adminPasscodeViaEnv: boolean;
    uploadInspection: string;
    externalAntivirusDaemon: string;
    totalStoredFiles: number;
    totalStorageBytes: number;
  };
}

interface WorkspacePortalProps {
  currentUser: AuthUser | null;
  authToken: string | null;
  initialTab?: WorkspaceTab;
  onAuthSuccess: (user: AuthUser, token: string) => void;
  onUserUpdated?: (user: AuthUser) => void;
  onLogout: () => void;
  onNewRequestClick: () => void;
  onBackToPlatform: () => void;
  serviceHubs: ServiceHub[];
  customPortfolio: PortfolioItem[];
  onCmsUpdated: () => void;
  onDataChanged?: () => void;
}

const TABLE_PAGE_SIZE = 10;

function getStatusTextClass(status: ProjectStatus): string {
  switch (status) {
    case 'Delivered':
    case 'Completed':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'Awaiting Client Feedback':
      return 'text-amber-600 dark:text-amber-400';
    case 'Revision in Progress':
      return 'text-rose-600 dark:text-rose-400';
    case 'Payment Pending':
      return 'text-orange-600 dark:text-orange-400';
    case 'In Progress':
      return 'text-blue-600 dark:text-blue-400';
    case 'Under Review':
      return 'text-indigo-600 dark:text-indigo-400';
    default:
      return 'text-slate-600 dark:text-slate-300';
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function DeliverableIcon({ type }: { type: DeliverableRecord['deliverableType'] }) {
  switch (type) {
    case 'video':
      return <Film className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />;
    case 'image':
      return <FileImage className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />;
    case 'audio':
      return <FileAudio className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />;
    case 'document':
      return <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />;
    case 'archive':
      return <Archive className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />;
    default:
      return <Globe className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />;
  }
}

export function WorkspacePortal({
  currentUser,
  authToken,
  initialTab = 'overview',
  onAuthSuccess,
  onUserUpdated,
  onLogout,
  onNewRequestClick,
  onBackToPlatform,
  serviceHubs,
  customPortfolio,
  onCmsUpdated,
  onDataChanged,
}: WorkspacePortalProps) {
  // Authentication state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [organization, setOrganization] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Admin Console Auth / First-Run Claim State
  const [adminStatus, setAdminStatus] = useState<{
    envConfigured: boolean;
    claimed: boolean;
    configured: boolean;
  } | null>(null);
  const [adminPasscode, setAdminPasscode] = useState('');
  const [adminConfirmPasscode, setAdminConfirmPasscode] = useState('');
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const [adminAuthLoading, setAdminAuthLoading] = useState(false);

  // Workspace tabs & core collections
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialTab);
  const [enquiries, setEnquiries] = useState<EnquiryItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [ratingsData, setRatingsData] = useState<{
    summary: RatingSummary;
    ratings: GenuineRatingItem[];
  }>({
    summary: {
      totalReviews: 0,
      averageOverall: 0,
      averageServiceQuality: 0,
      averageSatisfaction: 0,
      averageCommunication: 0,
      averageDeliveryTime: 0,
    },
    ratings: [],
  });
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [clientsList, setClientsList] = useState<ManagedClientRecord[]>([]);
  const [securityOverview, setSecurityOverview] = useState<SecurityOverviewData | null>(null);

  const [loadingData, setLoadingData] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Project table filter & detail state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ProjectStatus>('All');
  const [serviceFilter, setServiceFilter] = useState<string>('All');
  const [tablePage, setTablePage] = useState(1);
  const [selectedEnquiry, setSelectedEnquiry] = useState<EnquiryItem | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [assignedToDraft, setAssignedToDraft] = useState('');
  const [requestInfoMsg, setRequestInfoMsg] = useState('');

  // File upload for existing project
  const [extraFiles, setExtraFiles] = useState<File[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);

  // Admin deliverable upload state
  const [delTitle, setDelTitle] = useState('');
  const [delType, setDelType] =
    useState<DeliverableRecord['deliverableType']>('video');
  const [delVersion, setDelVersion] = useState('v1.0 Final');
  const [delInstructions, setDelInstructions] = useState('');
  const [delExternalUrl, setDelExternalUrl] = useState('');
  const [delTargetStatus, setDelTargetStatus] = useState<'Delivered' | 'Completed'>('Delivered');
  const [delFile, setDelFile] = useState<File | null>(null);
  const [uploadingDeliverable, setUploadingDeliverable] = useState(false);

  // Client revision request & admin reply state
  const [revisionProjectTarget, setRevisionProjectTarget] = useState<string | null>(null);
  const [revisionMsg, setRevisionMsg] = useState('');
  const [submittingRevision, setSubmittingRevision] = useState(false);
  const [revReplyDrafts, setRevReplyDrafts] = useState<Record<string, string>>({});

  // Genuine rating modal inside portal
  const [ratingTarget, setRatingTarget] = useState<EnquiryItem | null>(null);
  const [rOverall, setROverall] = useState(5);
  const [rQuality, setRQuality] = useState(5);
  const [rSatisfaction, setRSatisfaction] = useState(5);
  const [rCommunication, setRCommunication] = useState(5);
  const [rDelivery, setRDelivery] = useState(5);
  const [rFeedback, setRFeedback] = useState('');
  const [rImprove, setRImprove] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);

  // Admin rating & recommendation response drafts
  const [ratingReplyDrafts, setRatingReplyDrafts] = useState<Record<string, string>>({});
  const [recReplyDrafts, setRecReplyDrafts] = useState<Record<string, string>>({});
  const [recStatusDrafts, setRecStatusDrafts] = useState<
    Record<string, RecommendationItem['status']>
  >({});

  // Client Profile edit state
  const [profName, setProfName] = useState(currentUser?.name ?? '');
  const [profOrg, setProfOrg] = useState(currentUser?.organization ?? '');
  const [profPhone, setProfPhone] = useState(currentUser?.phoneNumber ?? '');
  const [profCurrPw, setProfCurrPw] = useState('');
  const [profNewPw, setProfNewPw] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Preview & download states
  const [downloadingFileId, setDownloadingFileId] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<{
    title: string;
    fileId: string;
    mimeType: string;
    url: string;
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Admin CMS Services & Portfolio states
  const [editingHubCode, setEditingHubCode] = useState<ServiceHub['code']>('A');
  const [hubTaglineDraft, setHubTaglineDraft] = useState('');
  const [hubDescDraft, setHubDescDraft] = useState('');
  const [cmsFeedback, setCmsFeedback] = useState<string | null>(null);
  const [cmsBusy, setCmsBusy] = useState(false);

  const [newPortTitle, setNewPortTitle] = useState('');
  const [newPortSeries, setNewPortSeries] = useState('TEQUNORA Production');
  const [newPortCategory, setNewPortCategory] = useState<PortfolioCategory>('Web development');
  const [newPortMediaType, setNewPortMediaType] = useState<'portal' | 'image' | 'youtube'>('portal');
  const [newPortSrc, setNewPortSrc] = useState('');
  const [newPortYoutubeId, setNewPortYoutubeId] = useState('');
  const [newPortExternalUrl, setNewPortExternalUrl] = useState('');
  const [newPortYear, setNewPortYear] = useState('2026');
  const [newPortSummary, setNewPortSummary] = useState('');
  const [pendingConfirmKey, setPendingConfirmKey] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (currentUser) {
      setProfName(currentUser.name);
      setProfOrg(currentUser.organization);
      setProfPhone(currentUser.phoneNumber || '');
    }
  }, [currentUser]);

  const buildHeaders = useCallback(
    (includeJson = false): Record<string, string> => {
      const headers: Record<string, string> = {
        'X-Requested-With': 'TEQUNORA-Web',
      };
      if (includeJson) headers['Content-Type'] = 'application/json';
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      return headers;
    },
    [authToken]
  );

  useEffect(() => {
    if (currentUser) return;
    fetch('/api/auth/admin-status', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setAdminStatus(data);
      })
      .catch(() => {});
  }, [currentUser]);

  const loadWorkspaceData = useCallback(async () => {
    if (!currentUser) return;
    setLoadingData(true);
    try {
      const headers = buildHeaders(false);
      const requests: Array<Promise<Response>> = [
        fetch('/api/enquiries?limit=100', { headers, credentials: 'include' }),
        fetch('/api/notifications', { headers, credentials: 'include' }),
        fetch('/api/ratings', { headers, credentials: 'include' }),
        fetch('/api/recommendations', { headers, credentials: 'include' }),
      ];
      if (currentUser.role === 'admin') {
        requests.push(fetch('/api/admin/clients', { headers, credentials: 'include' }));
        requests.push(fetch('/api/admin/security-overview', { headers, credentials: 'include' }));
      }

      const [enqRes, notifRes, ratRes, recRes, clientsRes, secRes] = await Promise.all(requests);

      if (enqRes.ok) {
        const enqData = await enqRes.json();
        const list = (enqData.enquiries || []) as EnquiryItem[];
        setEnquiries(list);
        setSelectedEnquiry((prev) => {
          if (prev) {
            const refreshed = list.find((item) => item.id === prev.id);
            if (refreshed) return refreshed;
          }
          return list[0] ?? null;
        });
      }
      if (notifRes.ok) {
        const notifData = await notifRes.json();
        setNotifications(notifData.notifications || []);
      }
      if (ratRes.ok) {
        const ratData = await ratRes.json();
        setRatingsData({
          summary: ratData.summary || {
            totalReviews: 0,
            averageOverall: 0,
            averageServiceQuality: 0,
            averageSatisfaction: 0,
            averageCommunication: 0,
            averageDeliveryTime: 0,
          },
          ratings: Array.isArray(ratData.ratings) ? ratData.ratings : [],
        });
      }
      if (recRes.ok) {
        const recData = await recRes.json();
        setRecommendations(Array.isArray(recData.recommendations) ? recData.recommendations : []);
      }
      if (clientsRes && clientsRes.ok) {
        const cData = await clientsRes.json();
        setClientsList(Array.isArray(cData.clients) ? cData.clients : []);
      }
      if (secRes && secRes.ok) {
        const sData = await secRes.json();
        setSecurityOverview(sData);
      }
    } finally {
      setLoadingData(false);
    }
  }, [currentUser, buildHeaders]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (selectedEnquiry) {
      setNotesDraft(selectedEnquiry.progressNotes || '');
      setAssignedToDraft(selectedEnquiry.assignedTo || 'TEQUNORA Production Team');
    }
  }, [selectedEnquiry]);

  useEffect(() => {
    const matched = serviceHubs.find((h) => h.code === editingHubCode);
    if (matched) {
      setHubTaglineDraft(matched.tagline);
      setHubDescDraft(matched.description);
    }
  }, [editingHubCode, serviceHubs]);

  const closePreviewModal = useCallback(() => {
    if (previewFile?.url) URL.revokeObjectURL(previewFile.url);
    setPreviewFile(null);
  }, [previewFile]);

  useEffect(() => {
    if (!previewFile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePreviewModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewFile, closePreviewModal]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedbackBanner({ type, text });
  };

  const handleDownloadFile = async (fileId: string, originalName: string) => {
    setDownloadingFileId(fileId);
    const res = await downloadAuthorizedFile(fileId, originalName, authToken);
    setDownloadingFileId(null);
    if (!res.ok) {
      showToast('error', res.error || 'Could not download file.');
    }
  };

  const handlePreviewFile = async (fileMeta: StoredFileMeta) => {
    setPreviewLoading(true);
    if (previewFile?.url) URL.revokeObjectURL(previewFile.url);
    const res = await fetchAuthorizedPreviewUrl(fileMeta.id, authToken);
    setPreviewLoading(false);
    if (!res.ok || !res.url) {
      showToast('error', res.error || 'Preview unavailable for this file.');
      return;
    }
    setPreviewFile({
      title: fileMeta.originalName,
      fileId: fileMeta.id,
      mimeType: res.mimeType || fileMeta.mimeType,
      url: res.url,
    });
  };

  // Authentication Handlers
  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const body =
        authMode === 'register'
          ? { name, email, organization, phoneNumber, password }
          : { email, password };
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'TEQUNORA-Web',
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed.');
      } else {
        onAuthSuccess(data.user, data.token);
      }
    } catch {
      setAuthError('Unable to reach authentication server.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleClientDemoSignIn = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/demo', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'TEQUNORA-Web',
        },
        body: JSON.stringify({ role: 'client' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Client preview sign-in unavailable.');
      } else {
        onAuthSuccess(data.user, data.token);
      }
    } catch {
      setAuthError('Network error signing into client preview workspace.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAdminAuthError(null);
    if (!adminStatus?.configured) {
      if (adminPasscode.trim().length < 8) {
        setAdminAuthError('Choose a passcode with at least 8 characters.');
        return;
      }
      if (adminPasscode !== adminConfirmPasscode) {
        setAdminAuthError('Passcodes do not match.');
        return;
      }
    }

    setAdminAuthLoading(true);
    try {
      const endpoint = adminStatus?.configured
        ? '/api/auth/admin-login'
        : '/api/auth/admin-claim';
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'TEQUNORA-Web',
        },
        body: JSON.stringify({ passcode: adminPasscode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminAuthError(data.error || 'Administrator authentication failed.');
      } else {
        setAdminPasscode('');
        setAdminConfirmPasscode('');
        onAuthSuccess(data.user, data.token);
      }
    } catch {
      setAdminAuthError('Unable to verify administrator credentials.');
    } finally {
      setAdminAuthLoading(false);
    }
  };

  // Enquiry & Upload Handlers
  const handleEnquiryPatch = async (
    id: string,
    payload: { status?: ProjectStatus; progressNotes?: string; assignedTo?: string }
  ) => {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/enquiries/${id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Could not update project.');
      } else {
        setEnquiries((prev) => prev.map((item) => (item.id === id ? data.enquiry : item)));
        if (selectedEnquiry?.id === id) setSelectedEnquiry(data.enquiry);
        showToast('success', `Updated ${data.enquiry.referenceCode} (${data.enquiry.status}).`);
        onDataChanged?.();
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRequestAdditionalInfo = async (e: FormEvent, enquiryId: string) => {
    e.preventDefault();
    if (requestInfoMsg.trim().length < 5) {
      showToast('error', 'Describe the additional information needed (minimum 5 characters).');
      return;
    }
    setUpdatingId(enquiryId);
    try {
      const res = await fetch(`/api/enquiries/${enquiryId}/request-info`, {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify({ message: requestInfoMsg.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Failed to request additional info.');
      } else {
        setRequestInfoMsg('');
        setEnquiries((prev) => prev.map((item) => (item.id === enquiryId ? data.enquiry : item)));
        if (selectedEnquiry?.id === enquiryId) setSelectedEnquiry(data.enquiry);
        showToast('success', 'Client notified that additional information is needed.');
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const handleUploadSupportingFiles = async (enquiryId: string) => {
    if (extraFiles.length === 0) {
      showToast('error', 'Select at least one file to upload.');
      return;
    }
    setUploadingFiles(true);
    try {
      const formData = new FormData();
      for (const f of extraFiles) formData.append('files', f);
      const res = await fetch(`/api/enquiries/${enquiryId}/files`, {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(false),
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'File upload failed.');
      } else {
        setExtraFiles([]);
        if (data.enquiry) {
          setEnquiries((prev) => prev.map((item) => (item.id === enquiryId ? data.enquiry : item)));
          if (selectedEnquiry?.id === enquiryId) setSelectedEnquiry(data.enquiry);
        }
        const warn =
          Array.isArray(data.rejected) && data.rejected.length > 0
            ? ` Rejected: ${data.rejected.join('; ')}`
            : '';
        showToast('success', `Uploaded ${data.uploaded?.length || 0} file(s) securely.${warn}`);
      }
    } finally {
      setUploadingFiles(false);
    }
  };

  // Deliverable Upload & Delete
  const handleUploadDeliverable = async (e: FormEvent, enquiryId: string) => {
    e.preventDefault();
    if (delTitle.trim().length < 2) {
      showToast('error', 'Enter a deliverable title (minimum 2 characters).');
      return;
    }
    if (!delFile && !delExternalUrl.trim()) {
      showToast('error', 'Choose a completed file to upload or enter a live project URL.');
      return;
    }
    setUploadingDeliverable(true);
    try {
      const formData = new FormData();
      formData.append('title', delTitle.trim());
      formData.append('deliverableType', delType);
      formData.append('versionLabel', delVersion.trim() || 'v1.0 Final');
      formData.append('deliveryInstructions', delInstructions.trim());
      formData.append('externalUrl', delExternalUrl.trim());
      formData.append('targetStatus', delTargetStatus);
      if (delFile) formData.append('file', delFile);

      const res = await fetch(`/api/admin/enquiries/${enquiryId}/deliverables`, {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(false),
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Deliverable upload failed.');
      } else {
        setDelTitle('');
        setDelInstructions('');
        setDelExternalUrl('');
        setDelFile(null);
        setEnquiries((prev) => prev.map((item) => (item.id === enquiryId ? data.enquiry : item)));
        if (selectedEnquiry?.id === enquiryId) setSelectedEnquiry(data.enquiry);
        showToast('success', `Deliverable "${data.deliverable.title}" uploaded and delivered.`);
        onDataChanged?.();
      }
    } finally {
      setUploadingDeliverable(false);
    }
  };

  const handleDeleteDeliverable = async (enquiryId: string, deliverableId: string) => {
    setPendingConfirmKey(null);
    const res = await fetch(`/api/admin/enquiries/${enquiryId}/deliverables/${deliverableId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: buildHeaders(false),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Could not remove deliverable.');
    } else {
      setEnquiries((prev) => prev.map((item) => (item.id === enquiryId ? data.enquiry : item)));
      if (selectedEnquiry?.id === enquiryId) setSelectedEnquiry(data.enquiry);
      showToast('success', 'Deliverable removed.');
      onDataChanged?.();
    }
  };

  // Revisions
  const handleSubmitRevision = async (enquiryId: string) => {
    if (revisionMsg.trim().length < 5) {
      showToast('error', 'Describe the revision needed (minimum 5 characters).');
      return;
    }
    setSubmittingRevision(true);
    try {
      const res = await fetch(`/api/enquiries/${enquiryId}/revisions`, {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify({ message: revisionMsg.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Could not submit revision request.');
      } else {
        setRevisionMsg('');
        setRevisionProjectTarget(null);
        setEnquiries((prev) => prev.map((item) => (item.id === enquiryId ? data.enquiry : item)));
        if (selectedEnquiry?.id === enquiryId) setSelectedEnquiry(data.enquiry);
        showToast('success', 'Revision request submitted. Status updated to Revision in Progress.');
        onDataChanged?.();
      }
    } finally {
      setSubmittingRevision(false);
    }
  };

  const handleUpdateRevision = async (
    enquiryId: string,
    revId: string,
    status: RevisionRequestItem['status']
  ) => {
    const adminReply = (revReplyDrafts[revId] || '').trim();
    const res = await fetch(`/api/enquiries/${enquiryId}/revisions/${revId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ status, adminReply }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Could not update revision.');
    } else {
      setEnquiries((prev) => prev.map((item) => (item.id === enquiryId ? data.enquiry : item)));
      if (selectedEnquiry?.id === enquiryId) setSelectedEnquiry(data.enquiry);
      showToast('success', `Revision marked ${status}.`);
    }
  };

  // Genuine Rating Submission & Admin Moderation
  const handleSubmitRating = async (e: FormEvent) => {
    e.preventDefault();
    if (!ratingTarget) return;
    if (rFeedback.trim().length < 10) {
      showToast('error', 'Please enter written feedback (minimum 10 characters).');
      return;
    }
    setSubmittingRating(true);
    try {
      const res = await fetch('/api/ratings', {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify({
          enquiryId: ratingTarget.id,
          overallRating: rOverall,
          serviceQualityRating: rQuality,
          satisfactionRating: rSatisfaction,
          communicationRating: rCommunication,
          deliveryTimeRating: rDelivery,
          feedback: rFeedback.trim(),
          improvementSuggestions: rImprove.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Could not submit rating.');
      } else {
        setRatingTarget(null);
        setRFeedback('');
        setRImprove('');
        showToast('success', 'Thank you! Your genuine rating has been recorded.');
        await loadWorkspaceData();
        onDataChanged?.();
      }
    } finally {
      setSubmittingRating(false);
    }
  };

  const handleAdminRespondToRating = async (ratingId: string) => {
    const text = (ratingReplyDrafts[ratingId] || '').trim();
    if (text.length < 3) {
      showToast('error', 'Write a response (minimum 3 characters).');
      return;
    }
    const res = await fetch(`/api/admin/ratings/${ratingId}/respond`, {
      method: 'PATCH',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ adminResponse: text }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Could not post response.');
    } else {
      showToast('success', 'Response posted to client review.');
      await loadWorkspaceData();
      onDataChanged?.();
    }
  };

  const handleAuthorizeRatingRevision = async (enquiryId: string) => {
    setPendingConfirmKey(null);
    const res = await fetch(`/api/admin/enquiries/${enquiryId}/authorize-rating-revision`, {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(false),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Could not authorize rating revision.');
    } else {
      setEnquiries((prev) => prev.map((item) => (item.id === enquiryId ? data.enquiry : item)));
      if (selectedEnquiry?.id === enquiryId) setSelectedEnquiry(data.enquiry);
      showToast('success', 'Authorized one-time rating revision for the client.');
    }
  };

  // Recommendations moderation
  const handleAdminUpdateRecommendation = async (recId: string) => {
    const status = recStatusDrafts[recId];
    const adminResponse = recReplyDrafts[recId];
    const res = await fetch(`/api/admin/recommendations/${recId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ status, adminResponse }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Could not update recommendation.');
    } else {
      showToast('success', 'Recommendation status & response saved.');
      await loadWorkspaceData();
      onDataChanged?.();
    }
  };

  // Client Accounts moderation
  const handleToggleClientStatus = async (client: ManagedClientRecord) => {
    setPendingConfirmKey(null);
    const nextStatus = client.status === 'suspended' ? 'active' : 'suspended';
    const res = await fetch(`/api/admin/clients/${client.id}/status`, {
      method: 'PATCH',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Could not update account status.');
    } else {
      showToast('success', `${client.email} marked ${nextStatus}.`);
      await loadWorkspaceData();
    }
  };

  // Manual Backup
  const handleCreateBackup = async () => {
    const res = await fetch('/api/admin/backups', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(false),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Could not create backup snapshot.');
    } else {
      showToast('success', `Backup snapshot created: ${data.backup.filename}`);
      await loadWorkspaceData();
    }
  };

  // Notifications
  const handleMarkNotificationRead = async (id: string) => {
    const res = await fetch(`/api/notifications/${id}/read`, {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(false),
    });
    if (res.ok) {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    }
  };

  const handleMarkAllRead = async () => {
    await fetch('/api/notifications/read-all', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(false),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  // Client Profile update
  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify({
          name: profName.trim(),
          organization: profOrg.trim(),
          phoneNumber: profPhone.trim(),
          ...(profNewPw ? { currentPassword: profCurrPw, newPassword: profNewPw } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Could not update profile.');
      } else {
        setProfCurrPw('');
        setProfNewPw('');
        onUserUpdated?.(data.user);
        showToast('success', 'Profile settings saved.');
      }
    } finally {
      setSavingProfile(false);
    }
  };

  // CMS Service & Portfolio Handlers
  const handleSaveServiceOverride = async (e: FormEvent) => {
    e.preventDefault();
    setCmsFeedback(null);
    setCmsBusy(true);
    try {
      const res = await fetch(`/api/cms/services/${editingHubCode}`, {
        method: 'PUT',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify({ tagline: hubTaglineDraft, description: hubDescDraft }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCmsFeedback(data.error || 'Failed to save service update.');
      } else {
        setCmsFeedback(`Division ${editingHubCode} updated live on platform.`);
        onCmsUpdated();
      }
    } finally {
      setCmsBusy(false);
    }
  };

  const handleResetServiceOverride = async () => {
    setPendingConfirmKey(null);
    setCmsFeedback(null);
    setCmsBusy(true);
    try {
      const res = await fetch(`/api/cms/services/${editingHubCode}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: buildHeaders(false),
      });
      if (res.ok) {
        setCmsFeedback(`Division ${editingHubCode} restored to default copy.`);
        onCmsUpdated();
      }
    } finally {
      setCmsBusy(false);
    }
  };

  const handleAddPortfolio = async (e: FormEvent) => {
    e.preventDefault();
    setCmsFeedback(null);
    setCmsBusy(true);
    try {
      const res = await fetch('/api/cms/portfolio', {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify({
          title: newPortTitle,
          series: newPortSeries,
          primaryCategory: newPortCategory,
          mediaType: newPortMediaType,
          src: newPortSrc,
          youtubeId: newPortYoutubeId,
          externalUrl: newPortExternalUrl,
          year: newPortYear,
          summary: newPortSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCmsFeedback(data.error || 'Could not add portfolio entry.');
      } else {
        setNewPortTitle('');
        setNewPortSrc('');
        setNewPortYoutubeId('');
        setNewPortExternalUrl('');
        setNewPortSummary('');
        setCmsFeedback('Portfolio project added and published live.');
        onCmsUpdated();
      }
    } finally {
      setCmsBusy(false);
    }
  };

  const handleDeletePortfolio = async (id: string) => {
    setPendingConfirmKey(null);
    setCmsFeedback(null);
    const res = await fetch(`/api/cms/portfolio/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: buildHeaders(false),
    });
    if (res.ok) {
      setCmsFeedback('Custom portfolio item removed.');
      onCmsUpdated();
    }
  };

  // Unauthenticated View
  if (!currentUser) {
    return (
      <section className="relative z-10 py-14 md:py-20">
        <div className="mx-auto max-w-[1080px] px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                TEQUNORA Account Access
              </p>
              <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Client &amp; Administrator Portal
              </h1>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Sign in or create a free client account to submit requests, upload source files, track all 8 project milestones, download completed results, and submit genuine reviews.
              </p>

              {/* Scoped Client Demo Preview */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-3">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Client Workspace Preview
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Preview the Client Dashboard &amp; Delivery Centre using sample client records only (private client files stay isolated):
                </p>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={handleClientDemoSignIn}
                  className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 transition-colors"
                >
                  <UserCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Open Client Preview</span>
                </button>
              </div>

              {/* Protected Administrator Console Access */}
              <div className="rounded-xl border border-amber-300/60 dark:border-amber-800/70 bg-white dark:bg-[#0D1322] p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-amber-500 shrink-0" />
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {adminStatus && !adminStatus.configured
                      ? 'First-Run Administrator Setup'
                      : 'Administrator Console Sign-In'}
                  </p>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {adminStatus && !adminStatus.configured
                    ? 'No administrator passcode is configured yet. Set the initial administrator passcode (minimum 8 characters) to unlock the Administrator Console.'
                    : 'Enter your administrator passcode (or ADMIN_PASSCODE secret) to manage requests, upload completed deliverables, moderate reviews & ideas, and view security logs.'}
                </p>

                {adminAuthError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-[11px] text-red-700 dark:text-red-300"
                  >
                    {adminAuthError}
                  </p>
                )}

                <form onSubmit={handleAdminSubmit} className="space-y-2.5">
                  <div>
                    <label htmlFor="admin-passcode-input" className="sr-only">
                      Administrator Passcode
                    </label>
                    <input
                      id="admin-passcode-input"
                      type="password"
                      required
                      minLength={adminStatus && !adminStatus.configured ? 8 : 1}
                      value={adminPasscode}
                      onChange={(e) => setAdminPasscode(e.target.value)}
                      placeholder={
                        adminStatus && !adminStatus.configured
                          ? 'Create admin passcode (min 8 chars)'
                          : 'Enter administrator passcode'
                      }
                      className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>

                  {adminStatus && !adminStatus.configured && (
                    <div>
                      <label htmlFor="admin-passcode-confirm" className="sr-only">
                        Confirm Administrator Passcode
                      </label>
                      <input
                        id="admin-passcode-confirm"
                        type="password"
                        required
                        minLength={8}
                        value={adminConfirmPasscode}
                        onChange={(e) => setAdminConfirmPasscode(e.target.value)}
                        placeholder="Confirm administrator passcode"
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={adminAuthLoading}
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60 transition-colors"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>
                      {adminAuthLoading
                        ? 'Verifying...'
                        : adminStatus && !adminStatus.configured
                          ? 'Claim & Open Admin Console'
                          : 'Unlock Admin Console'}
                    </span>
                  </button>
                </form>
              </div>
            </div>

            {/* Client Account Login & Registration */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 md:p-8">
              <div className="mb-6 flex items-center gap-2 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError(null);
                  }}
                  className={`flex-1 rounded-md py-2 text-xs font-semibold transition-colors ${
                    authMode === 'login'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Client Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError(null);
                  }}
                  className={`flex-1 rounded-md py-2 text-xs font-semibold transition-colors ${
                    authMode === 'register'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Create Free Account
                </button>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300"
                >
                  {authError}
                </div>
              )}

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {authMode === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Full Name *
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Amara Ochieng"
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Phone / WhatsApp (Optional)
                      </label>
                      <input
                        id="auth-phone"
                        type="tel"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="+2547..."
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="auth-org" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Organization / Studio (Optional)
                      </label>
                      <input
                        id="auth-org"
                        type="text"
                        value={organization}
                        onChange={(e) => setOrganization(e.target.value)}
                        placeholder="Organization or Creator Brand"
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Email Address *
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Password *
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={onBackToPlatform}
                    className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:underline"
                  >
                    Back to Platform
                  </button>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="min-h-[42px] rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {authLoading
                      ? 'Authenticating...'
                      : authMode === 'register'
                        ? 'Register Account'
                        : 'Sign In'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Derived data for Authenticated Workspace
  const filteredEnquiries = enquiries.filter((item) => {
    const matchesStatus = statusFilter === 'All' || item.status === statusFilter;
    const matchesService =
      serviceFilter === 'All' ||
      (item.serviceRequested || '').toLowerCase().includes(serviceFilter.toLowerCase());
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      item.referenceCode.toLowerCase().includes(q) ||
      item.clientName.toLowerCase().includes(q) ||
      item.organization.toLowerCase().includes(q) ||
      (item.projectTitle || '').toLowerCase().includes(q) ||
      item.objective.toLowerCase().includes(q);
    return matchesStatus && matchesService && matchesQuery;
  });

  const totalPages = Math.max(1, Math.ceil(filteredEnquiries.length / TABLE_PAGE_SIZE));
  const safePage = Math.min(tablePage, totalPages);
  const pagedEnquiries = filteredEnquiries.slice(
    (safePage - 1) * TABLE_PAGE_SIZE,
    safePage * TABLE_PAGE_SIZE
  );

  const unreadCount = notifications.filter((n) => !n.read).length;
  const completedOrDeliveredCount = enquiries.filter(
    (e) => e.status === 'Completed' || e.status === 'Delivered' || (e.deliverables?.length || 0) > 0
  ).length;
  const activeBuildCount = enquiries.filter(
    (e) =>
      e.status === 'Under Review' ||
      e.status === 'In Progress' ||
      e.status === 'Revision in Progress'
  ).length;

  const deliverableProjects = enquiries.filter(
    (e) =>
      (e.deliverables && e.deliverables.length > 0) ||
      e.status === 'Completed' ||
      e.status === 'Delivered' ||
      e.status === 'Awaiting Client Feedback' ||
      e.status === 'Revision in Progress'
  );

  const safeSelectedLink = safeHttpUrl(selectedEnquiry?.projectLink);

  const navBtnClass = (tab: WorkspaceTab) =>
    `flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
      activeTab === tab
        ? 'bg-blue-600 text-white'
        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900'
    }`;

  return (
    <section className="relative z-10 py-8 md:py-12">
      <div className="mx-auto max-w-[1280px] px-6">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Sidebar Navigation */}
          <aside className="lg:w-68 shrink-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  {currentUser.role === 'admin' ? 'Administrator Console' : 'Client Dashboard'}
                </p>
                <p className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white truncate">
                  {currentUser.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {currentUser.organization}
                </p>
              </div>

              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className={navBtnClass('overview')}
                >
                  <span className="flex items-center gap-2.5">
                    <LayoutDashboard className="h-4 w-4 shrink-0" />
                    <span>Overview</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('projects')}
                  className={navBtnClass('projects')}
                >
                  <span className="flex items-center gap-2.5">
                    <FolderKanban className="h-4 w-4 shrink-0" />
                    <span>{currentUser.role === 'admin' ? 'All Client Requests' : 'My Requests & Files'}</span>
                  </span>
                  <span className="font-mono tabular-nums text-[11px]">{enquiries.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('results')}
                  className={navBtnClass('results')}
                >
                  <span className="flex items-center gap-2.5">
                    <FolderCheck className="h-4 w-4 shrink-0" />
                    <span>Receive Results</span>
                  </span>
                  <span className="font-mono tabular-nums text-[11px]">
                    {deliverableProjects.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('notifications')}
                  className={navBtnClass('notifications')}
                >
                  <span className="flex items-center gap-2.5">
                    <Bell className="h-4 w-4 shrink-0" />
                    <span>Notifications</span>
                  </span>
                  {unreadCount > 0 && (
                    <span className="font-mono tabular-nums text-[11px]">{unreadCount}</span>
                  )}
                </button>

                {currentUser.role === 'client' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveTab('reviews')}
                      className={navBtnClass('reviews')}
                    >
                      <span className="flex items-center gap-2.5">
                        <Star className="h-4 w-4 shrink-0" />
                        <span>Rate &amp; Review</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('profile')}
                      className={navBtnClass('profile')}
                    >
                      <span className="flex items-center gap-2.5">
                        <UserCog className="h-4 w-4 shrink-0" />
                        <span>Profile &amp; Password</span>
                      </span>
                    </button>
                  </>
                )}

                {currentUser.role === 'admin' && (
                  <>
                    <div className="pt-3 pb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Operations &amp; Quality
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('ratings')}
                      className={navBtnClass('ratings')}
                    >
                      <span className="flex items-center gap-2.5">
                        <Star className="h-4 w-4 shrink-0" />
                        <span>Client Ratings</span>
                      </span>
                      <span className="font-mono tabular-nums text-[11px]">
                        {ratingsData.summary.totalReviews}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('recommendations')}
                      className={navBtnClass('recommendations')}
                    >
                      <span className="flex items-center gap-2.5">
                        <Lightbulb className="h-4 w-4 shrink-0" />
                        <span>Ideas &amp; Suggestions</span>
                      </span>
                      <span className="font-mono tabular-nums text-[11px]">
                        {recommendations.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('clients')}
                      className={navBtnClass('clients')}
                    >
                      <span className="flex items-center gap-2.5">
                        <Users className="h-4 w-4 shrink-0" />
                        <span>Client Accounts</span>
                      </span>
                      <span className="font-mono tabular-nums text-[11px]">
                        {clientsList.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('security')}
                      className={navBtnClass('security')}
                    >
                      <span className="flex items-center gap-2.5">
                        <ShieldAlert className="h-4 w-4 shrink-0" />
                        <span>Security &amp; Backups</span>
                      </span>
                    </button>

                    <div className="pt-3 pb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Content Management
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCmsFeedback(null);
                        setActiveTab('cms-services');
                      }}
                      className={navBtnClass('cms-services')}
                    >
                      <span className="flex items-center gap-2.5">
                        <Briefcase className="h-4 w-4 shrink-0" />
                        <span>Services Editor</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCmsFeedback(null);
                        setActiveTab('cms-portfolio');
                      }}
                      className={navBtnClass('cms-portfolio')}
                    >
                      <span className="flex items-center gap-2.5">
                        <FolderPlus className="h-4 w-4 shrink-0" />
                        <span>Portfolio Manager</span>
                      </span>
                      <span className="font-mono tabular-nums text-[11px]">
                        +{customPortfolio.length}
                      </span>
                    </button>
                  </>
                )}
              </nav>
            </div>

            <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
              <button
                type="button"
                onClick={onNewRequestClick}
                className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Service Request</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-red-400"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>

          {/* Main Workspace Viewport */}
          <div className="flex-1 min-w-0 space-y-6">
            {/* Contextual Workspace Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] px-6 py-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Workspace / {currentUser.role === 'admin' ? 'Administrator' : 'Client'} /{' '}
                  <span className="capitalize text-slate-900 dark:text-white font-medium">
                    {activeTab === 'results' ? 'My Completed Projects & Results' : activeTab}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={loadWorkspaceData}
                  disabled={loadingData}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={onBackToPlatform}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500"
                >
                  View Public Platform
                </button>
              </div>
            </div>

            {feedbackBanner && (
              <div
                role={feedbackBanner.type === 'error' ? 'alert' : 'status'}
                className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
                  feedbackBanner.type === 'error'
                    ? 'border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                    : 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-200'
                }`}
              >
                <span>{feedbackBanner.text}</span>
                <button
                  type="button"
                  onClick={() => setFeedbackBanner(null)}
                  aria-label="Dismiss notification"
                  className="p-1 opacity-75 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* KPI Metrics Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Tracked Requests</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
                  {enquiries.length}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Active Production</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                  {activeBuildCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Results &amp; Completed</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {completedOrDeliveredCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Unread Alerts</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                  {unreadCount}
                </p>
              </div>
            </div>

            {/* RESULTS DELIVERY CENTRE TAB */}
            {activeTab === 'results' ? (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                        MY COMPLETED PROJECTS / RECEIVE YOUR RESULTS
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Access finished deliverables uploaded by TEQUNORA MEDIA, preview work inline, download final files, request revisions, and rate completed services.
                      </p>
                    </div>
                  </div>

                  {deliverableProjects.length === 0 ? (
                    <div className="py-10 text-center space-y-3">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                        No completed results or preview deliverables have been posted yet.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('projects')}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        View All Active Requests
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {deliverableProjects.map((proj) => {
                        const isRatable =
                          (proj.status === 'Completed' || proj.status === 'Delivered') &&
                          (!proj.ratingId || proj.ratingRevisionAuthorized);
                        return (
                          <div
                            key={proj.id}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#060913] p-5 space-y-4"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                              <div>
                                <p className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                                  {proj.referenceCode} ·{' '}
                                  <span className={getStatusTextClass(proj.status)}>
                                    {proj.status}
                                  </span>
                                </p>
                                <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
                                  {proj.projectTitle || proj.objective}
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {proj.serviceRequested}
                                  {(proj.deliveredAt || proj.completedAt) &&
                                    ` · Completed ${new Date(
                                      proj.deliveredAt || proj.completedAt!
                                    ).toLocaleDateString()}`}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevisionProjectTarget((prev) =>
                                      prev === proj.id ? null : proj.id
                                    )
                                  }
                                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500"
                                >
                                  <MessageSquarePlus className="h-3.5 w-3.5" />
                                  <span>Request Revision</span>
                                </button>

                                {isRatable && currentUser.role === 'client' && (
                                  <button
                                    type="button"
                                    onClick={() => setRatingTarget(proj)}
                                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                                  >
                                    <Star className="h-3.5 w-3.5 fill-slate-950" />
                                    <span>
                                      {proj.ratingRevisionAuthorized
                                        ? 'Update Rating'
                                        : 'Rate This Service'}
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {proj.deliverables && proj.deliverables.length > 0 ? (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {proj.deliverables.map((del) => {
                                  const safeLink = safeHttpUrl(del.externalUrl);
                                  const canPreview =
                                    del.fileMeta &&
                                    (del.deliverableType === 'video' ||
                                      del.deliverableType === 'audio' ||
                                      del.deliverableType === 'image' ||
                                      del.fileMeta.mimeType === 'application/pdf');
                                  return (
                                    <div
                                      key={del.id}
                                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4 flex flex-col justify-between space-y-3"
                                    >
                                      <div className="space-y-1.5">
                                        <div className="flex items-start justify-between gap-2">
                                          <div className="flex items-center gap-2 min-w-0">
                                            <DeliverableIcon type={del.deliverableType} />
                                            <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                              {del.title}
                                            </p>
                                          </div>
                                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                                            {del.versionLabel}
                                          </span>
                                        </div>
                                        <p className="text-xs text-slate-600 dark:text-slate-300">
                                          {del.description}
                                        </p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                          <strong>Delivery Instructions: </strong>
                                          {del.deliveryInstructions}
                                        </p>
                                        {del.fileMeta && (
                                          <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                            File: {del.fileMeta.originalName} (
                                            {formatBytes(del.fileMeta.sizeBytes)})
                                          </p>
                                        )}
                                      </div>

                                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        {canPreview && del.fileMeta && (
                                          <button
                                            type="button"
                                            onClick={() => handlePreviewFile(del.fileMeta!)}
                                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500"
                                          >
                                            <Eye className="h-3.5 w-3.5" />
                                            <span>Preview</span>
                                          </button>
                                        )}
                                        {del.fileId && (
                                          <button
                                            type="button"
                                            disabled={downloadingFileId === del.fileId}
                                            onClick={() =>
                                              handleDownloadFile(
                                                del.fileId!,
                                                del.fileMeta?.originalName || `${del.title}.bin`
                                              )
                                            }
                                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                                          >
                                            <Download className="h-3.5 w-3.5" />
                                            <span>
                                              {downloadingFileId === del.fileId
                                                ? 'Downloading...'
                                                : 'Download Results'}
                                            </span>
                                          </button>
                                        )}
                                        {safeLink && (
                                          <a
                                            href={safeLink}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-blue-300 dark:border-blue-800 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:border-blue-500"
                                          >
                                            <ExternalLink className="h-3.5 w-3.5" />
                                            <span>Open Live Website</span>
                                          </a>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                Current status: {proj.status}. Deliverable files will appear here as soon as uploaded.
                              </p>
                            )}

                            {/* Inline Revision Composer */}
                            {revisionProjectTarget === proj.id && (
                              <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-white dark:bg-[#0D1322] p-4 space-y-3">
                                <label
                                  htmlFor={`rev-msg-${proj.id}`}
                                  className="block text-xs font-semibold text-slate-900 dark:text-white"
                                >
                                  Describe Requested Revisions for {proj.referenceCode}
                                </label>
                                <textarea
                                  id={`rev-msg-${proj.id}`}
                                  rows={3}
                                  value={revisionMsg}
                                  onChange={(e) => setRevisionMsg(e.target.value)}
                                  placeholder="Explain what edits, adjustments, or fixes you would like our team to apply..."
                                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={submittingRevision}
                                    onClick={() => handleSubmitRevision(proj.id)}
                                    className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                                  >
                                    {submittingRevision ? 'Submitting...' : 'Submit Revision Request'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setRevisionProjectTarget(null)}
                                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            )}

                            {proj.revisions && proj.revisions.length > 0 && (
                              <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                  Revision Log
                                </p>
                                {proj.revisions.map((rev) => (
                                  <div
                                    key={rev.id}
                                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-3 text-xs space-y-1"
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="font-semibold text-slate-900 dark:text-white">
                                        {rev.requestedByName}
                                      </span>
                                      <span className="font-mono text-[11px] text-amber-600 dark:text-amber-400">
                                        {rev.status}
                                      </span>
                                    </div>
                                    <p className="text-slate-600 dark:text-slate-300">{rev.message}</p>
                                    {rev.adminReply && (
                                      <p className="text-blue-700 dark:text-blue-300 pt-1">
                                        <strong>Team Reply: </strong>
                                        {rev.adminReply}
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : activeTab === 'reviews' && currentUser.role === 'client' ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    Rate Your Completed Projects
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    “How satisfied are you with the services provided by TEQUNORA MEDIA?” — Submit genuine feedback once a project reaches Completed or Delivered status.
                  </p>
                </div>

                {enquiries.filter((e) => e.status === 'Completed' || e.status === 'Delivered')
                  .length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    None of your projects are marked Completed or Delivered yet. Rating unlocks as soon as results are completed.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {enquiries
                      .filter((e) => e.status === 'Completed' || e.status === 'Delivered')
                      .map((proj) => {
                        const alreadyRated = Boolean(proj.ratingId) && !proj.ratingRevisionAuthorized;
                        return (
                          <div
                            key={proj.id}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-4 flex items-center justify-between gap-4"
                          >
                            <div className="min-w-0">
                              <p className="font-mono text-xs text-blue-600 dark:text-blue-400">
                                {proj.referenceCode} · {proj.status}
                              </p>
                              <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                                {proj.projectTitle}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={alreadyRated}
                              onClick={() => setRatingTarget(proj)}
                              className="rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-45 whitespace-nowrap shrink-0"
                            >
                              {alreadyRated
                                ? 'Already Rated'
                                : proj.ratingRevisionAuthorized
                                  ? 'Update Rating'
                                  : 'Rate Service'}
                            </button>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            ) : activeTab === 'profile' && currentUser.role === 'client' ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    Account Profile &amp; Security Settings
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Update your contact details or change your account password.
                  </p>
                </div>

                <form onSubmit={handleSaveProfile} className="space-y-4 max-w-xl">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="prof-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Full Name *
                      </label>
                      <input
                        id="prof-name"
                        type="text"
                        required
                        value={profName}
                        onChange={(e) => setProfName(e.target.value)}
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Phone / WhatsApp
                      </label>
                      <input
                        id="prof-phone"
                        type="tel"
                        value={profPhone}
                        onChange={(e) => setProfPhone(e.target.value)}
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="prof-org" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Organization / Studio
                    </label>
                    <input
                      id="prof-org"
                      type="text"
                      value={profOrg}
                      onChange={(e) => setProfOrg(e.target.value)}
                      className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div>
                      <label htmlFor="prof-curr-pw" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Current Password (if changing password)
                      </label>
                      <input
                        id="prof-curr-pw"
                        type="password"
                        value={profCurrPw}
                        onChange={(e) => setProfCurrPw(e.target.value)}
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-new-pw" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        New Password (min 6 chars)
                      </label>
                      <input
                        id="prof-new-pw"
                        type="password"
                        value={profNewPw}
                        onChange={(e) => setProfNewPw(e.target.value)}
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {savingProfile ? 'Saving Changes...' : 'Save Changes'}
                  </button>
                </form>
              </div>
            ) : activeTab === 'ratings' && currentUser.role === 'admin' ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      Genuine Client Ratings &amp; Satisfaction Manager
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Average Overall:{' '}
                      <strong className="font-mono">
                        {ratingsData.summary.totalReviews > 0
                          ? `${ratingsData.summary.averageOverall.toFixed(2)}/5`
                          : 'No ratings yet'}
                      </strong>{' '}
                      · Total Verified Reviews: {ratingsData.summary.totalReviews}
                    </p>
                  </div>
                </div>

                {ratingsData.ratings.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    No genuine client reviews have been submitted yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {ratingsData.ratings.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-4 space-y-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white">
                              {rev.referenceCode} — {rev.projectTitle} ({rev.overallRating}/5 Stars)
                            </p>
                            <p className="text-slate-500 dark:text-slate-400">
                              {rev.clientName} ({rev.organization}) · Quality {rev.serviceQualityRating}/5 · Satisfaction {rev.satisfactionRating}/5 · Comm {rev.communicationRating}/5 · Delivery {rev.deliveryTimeRating}/5
                            </p>
                          </div>
                          {pendingConfirmKey === `auth-rev-list-${rev.enquiryId}` ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleAuthorizeRatingRevision(rev.enquiryId)}
                                className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700"
                              >
                                Confirm Allow Revision
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingConfirmKey(null)}
                                className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingConfirmKey(`auth-rev-list-${rev.enquiryId}`)}
                              className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-amber-500"
                            >
                              Authorize Rating Revision
                            </button>
                          )}
                        </div>

                        <p className="text-slate-700 dark:text-slate-300">“{rev.feedback}”</p>
                        {rev.improvementSuggestions && (
                          <p className="text-slate-500 dark:text-slate-400">
                            Improvement note: {rev.improvementSuggestions}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-2 pt-1">
                          <input
                            type="text"
                            value={ratingReplyDrafts[rev.id] ?? rev.adminResponse ?? ''}
                            onChange={(e) =>
                              setRatingReplyDrafts((prev) => ({
                                ...prev,
                                [rev.id]: e.target.value,
                              }))
                            }
                            placeholder="Write official TEQUNORA response..."
                            className="flex-1 min-w-[220px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleAdminRespondToRating(rev.id)}
                            className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                          >
                            Post Response
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : activeTab === 'recommendations' && currentUser.role === 'admin' ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-5">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Client Ideas &amp; Recommendations Manager ({recommendations.length})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Review visitor &amp; client feature requests across {RECOMMENDATION_CATEGORIES.length} categories and publish official roadmap statuses.
                  </p>
                </div>

                {recommendations.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    No recommendations submitted yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {recommendations.map((rec) => (
                      <div
                        key={rec.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-4 space-y-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-blue-600 dark:text-blue-400">
                            {rec.category}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {rec.name} {rec.email ? `(${rec.email})` : ''} ·{' '}
                            {new Date(rec.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {rec.title}
                        </p>
                        <p className="text-slate-600 dark:text-slate-300">{rec.message}</p>

                        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 pt-2">
                          <select
                            aria-label={`Status for ${rec.title}`}
                            value={recStatusDrafts[rec.id] ?? rec.status}
                            onChange={(e) =>
                              setRecStatusDrafts((prev) => ({
                                ...prev,
                                [rec.id]: e.target.value as RecommendationItem['status'],
                              }))
                            }
                            className="md:col-span-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-2.5 py-1.5 text-xs"
                          >
                            {(
                              [
                                'New',
                                'Under Consideration',
                                'Planned',
                                'Implemented',
                                'Archived',
                              ] as const
                            ).map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={recReplyDrafts[rec.id] ?? rec.adminResponse ?? ''}
                            onChange={(e) =>
                              setRecReplyDrafts((prev) => ({
                                ...prev,
                                [rec.id]: e.target.value,
                              }))
                            }
                            placeholder="Official response to show publicly..."
                            className="md:col-span-7 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleAdminUpdateRecommendation(rec.id)}
                            className="md:col-span-2 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                          >
                            Save Reply
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : activeTab === 'clients' && currentUser.role === 'admin' ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Registered Client &amp; Workspace Accounts ({clientsList.length})
                </h2>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Account</th>
                        <th className="px-4 py-3 font-semibold">Organization &amp; Phone</th>
                        <th className="px-4 py-3 font-semibold">Role</th>
                        <th className="px-4 py-3 font-semibold">Requests / Delivered</th>
                        <th className="px-4 py-3 font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {clientsList.map((cl) => (
                        <tr key={cl.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900 dark:text-white">{cl.name}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{cl.email}</p>
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                            <p>{cl.organization}</p>
                            <p className="font-mono text-[11px]">{cl.phoneNumber || '—'}</p>
                          </td>
                          <td className="px-4 py-3 font-mono">
                            {cl.role} · {cl.status || 'active'}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums">
                            {cl.requestCount} / {cl.deliveredCount}
                          </td>
                          <td className="px-4 py-3">
                            {cl.role !== 'admin' ? (
                              cl.status === 'suspended' ? (
                                <button
                                  type="button"
                                  onClick={() => handleToggleClientStatus(cl)}
                                  className="rounded-lg border border-emerald-300 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                                >
                                  Reactivate
                                </button>
                              ) : pendingConfirmKey === `suspend-${cl.id}` ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleClientStatus(cl)}
                                    className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                                  >
                                    Confirm Suspend
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPendingConfirmKey(null)}
                                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setPendingConfirmKey(`suspend-${cl.id}`)}
                                  className="rounded-lg border border-red-300 px-3 py-1 text-[11px] font-semibold text-red-700 dark:text-red-300"
                                >
                                  Suspend
                                </button>
                              )
                            ) : (
                              <span className="text-slate-400">Protected</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : activeTab === 'security' && currentUser.role === 'admin' ? (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                        Security Controls, Malware Defense &amp; Backups
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Transparent status of upload inspection, private storage confinement, SMTP configuration, and rolling JSON store backups.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCreateBackup}
                      className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      <DatabaseBackup className="h-4 w-4" />
                      <span>Create Backup Snapshot Now</span>
                    </button>
                  </div>

                  {securityOverview && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-4 space-y-1.5">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          Active File &amp; Malware Protections
                        </p>
                        <p className="text-slate-600 dark:text-slate-300">
                          {securityOverview.integrations.uploadInspection}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          Stored Files: {securityOverview.integrations.totalStoredFiles} (
                          {formatBytes(securityOverview.integrations.totalStorageBytes)})
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] p-4 space-y-1.5">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          External Integrations Readiness
                        </p>
                        <p className="text-slate-600 dark:text-slate-300">
                          SMTP Email Relay:{' '}
                          {securityOverview.integrations.smtpConfigured
                            ? 'Configured & Active'
                            : 'Not configured (set SMTP_HOST/USER/PASS in Secrets)'}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          External Antivirus Daemon: {securityOverview.integrations.externalAntivirusDaemon}
                        </p>
                      </div>
                    </div>
                  )}

                  {securityOverview && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                          Recent Backup Snapshots ({securityOverview.backups.length})
                        </h3>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 max-h-64 overflow-y-auto">
                          {securityOverview.backups.map((b) => (
                            <div key={b.id} className="p-3 text-xs flex justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-mono font-semibold text-slate-900 dark:text-white truncate">
                                  {b.filename}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {b.reason}
                                </p>
                              </div>
                              <span className="font-mono text-[11px] text-slate-500 shrink-0 tabular-nums">
                                {formatBytes(b.sizeBytes)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                          Security &amp; Activity Audit Log
                        </h3>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 max-h-64 overflow-y-auto">
                          {securityOverview.securityLogs.map((log) => (
                            <div key={log.id} className="p-3 text-xs space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                                  {log.eventType}
                                </span>
                                <span className="font-mono text-[10px] text-slate-400">
                                  {new Date(log.createdAt).toLocaleString()}
                                </span>
                              </div>
                              <p className="text-slate-700 dark:text-slate-300">{log.detail}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : activeTab === 'cms-services' && currentUser.role === 'admin' ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-5">
                <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Service Division Content Editor (A–H)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Update service division taglines and descriptions published across the platform.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {SERVICE_HUBS.map((hub) => (
                    <button
                      key={hub.code}
                      type="button"
                      onClick={() => {
                        setCmsFeedback(null);
                        setEditingHubCode(hub.code);
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        editingHubCode === hub.code
                          ? 'bg-blue-600 text-white'
                          : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {hub.code}. {hub.title}
                    </button>
                  ))}
                </div>

                {cmsFeedback && (
                  <p className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/35 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                    {cmsFeedback}
                  </p>
                )}

                <form onSubmit={handleSaveServiceOverride} className="space-y-4">
                  <div>
                    <label htmlFor="cms-hub-tagline" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Division Tagline
                    </label>
                    <input
                      id="cms-hub-tagline"
                      type="text"
                      required
                      value={hubTaglineDraft}
                      onChange={(e) => setHubTaglineDraft(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="cms-hub-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Service Description
                    </label>
                    <textarea
                      id="cms-hub-desc"
                      rows={4}
                      required
                      value={hubDescDraft}
                      onChange={(e) => setHubDescDraft(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={cmsBusy}
                      className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      {cmsBusy ? 'Saving...' : 'Publish Service Update'}
                    </button>
                    {pendingConfirmKey === `reset-hub-${editingHubCode}` ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={cmsBusy}
                          onClick={handleResetServiceOverride}
                          className="rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                        >
                          Confirm Restore Default
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingConfirmKey(null)}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={cmsBusy}
                        onClick={() => setPendingConfirmKey(`reset-hub-${editingHubCode}`)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-amber-500"
                      >
                        Restore Default Copy
                      </button>
                    )}
                  </div>
                </form>
              </div>
            ) : activeTab === 'cms-portfolio' && currentUser.role === 'admin' ? (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-5">
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      Add Verified Portfolio Entry
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Publish new cleared photography, cinematography, software, or web showcase entries into the 9-category portfolio.
                    </p>
                  </div>

                  {cmsFeedback && (
                    <p className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/35 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                      {cmsFeedback}
                    </p>
                  )}

                  <form onSubmit={handleAddPortfolio} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="cms-port-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Project Title *
                        </label>
                        <input
                          id="cms-port-title"
                          type="text"
                          required
                          value={newPortTitle}
                          onChange={(e) => setNewPortTitle(e.target.value)}
                          placeholder="e.g. Nairobi Corporate Portrait Session"
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label htmlFor="cms-port-cat" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Portfolio Category *
                        </label>
                        <select
                          id="cms-port-cat"
                          value={newPortCategory}
                          onChange={(e) => setNewPortCategory(e.target.value as PortfolioCategory)}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                        >
                          {PORTFOLIO_CATEGORIES.filter((c) => c !== 'All Projects').map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label htmlFor="cms-port-type" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Media Type
                        </label>
                        <select
                          id="cms-port-type"
                          value={newPortMediaType}
                          onChange={(e) =>
                            setNewPortMediaType(e.target.value as 'portal' | 'image' | 'youtube')
                          }
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                        >
                          <option value="portal">Live Web / Software Portal</option>
                          <option value="image">Verified Image / Photography</option>
                          <option value="youtube">YouTube Production Video</option>
                        </select>
                      </div>

                      <div>
                        <label htmlFor="cms-port-series" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Series / Client Label
                        </label>
                        <input
                          id="cms-port-series"
                          type="text"
                          value={newPortSeries}
                          onChange={(e) => setNewPortSeries(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label htmlFor="cms-port-year" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Year
                        </label>
                        <input
                          id="cms-port-year"
                          type="text"
                          maxLength={4}
                          value={newPortYear}
                          onChange={(e) => setNewPortYear(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {newPortMediaType === 'youtube' ? (
                        <div>
                          <label htmlFor="cms-port-yt" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                            YouTube Video ID *
                          </label>
                          <input
                            id="cms-port-yt"
                            type="text"
                            required
                            value={newPortYoutubeId}
                            onChange={(e) => setNewPortYoutubeId(e.target.value)}
                            placeholder="e.g. 3C2N5W9Scjw"
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white font-mono"
                          />
                        </div>
                      ) : (
                        <div>
                          <label htmlFor="cms-port-src" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                            Preview Image URL or /assets/... path (Optional)
                          </label>
                          <input
                            id="cms-port-src"
                            type="text"
                            value={newPortSrc}
                            onChange={(e) => setNewPortSrc(e.target.value)}
                            placeholder="https://... or /assets/aistudio/..."
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                          />
                        </div>
                      )}

                      <div>
                        <label htmlFor="cms-port-url" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Live Project / External URL (Optional)
                        </label>
                        <input
                          id="cms-port-url"
                          type="url"
                          value={newPortExternalUrl}
                          onChange={(e) => setNewPortExternalUrl(e.target.value)}
                          placeholder="https://..."
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="cms-port-summary" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Project Summary *
                      </label>
                      <textarea
                        id="cms-port-summary"
                        rows={2}
                        required
                        value={newPortSummary}
                        onChange={(e) => setNewPortSummary(e.target.value)}
                        placeholder="Concise description of project deliverables and outcomes..."
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs text-slate-900 dark:text-white"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={cmsBusy}
                      className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      {cmsBusy ? 'Publishing...' : 'Publish Portfolio Project'}
                    </button>
                  </form>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Admin-Published Portfolio Additions ({customPortfolio.length})
                  </h3>
                  {customPortfolio.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No custom portfolio additions published yet. All {PORTFOLIO_ITEMS.length} baseline verified works remain active.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {customPortfolio.map((item) => (
                        <div key={item.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white truncate">
                              {item.title}
                            </p>
                            <p className="text-slate-500 dark:text-slate-400 truncate">
                              {item.primaryCategory} · {item.mediaType} · {item.year}
                            </p>
                          </div>
                          {pendingConfirmKey === `del-port-${item.id}` ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDeletePortfolio(item.id)}
                                className="rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700"
                              >
                                Confirm Remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingConfirmKey(null)}
                                className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-[11px] text-slate-600 dark:text-slate-300"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingConfirmKey(`del-port-${item.id}`)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900/60 px-2.5 py-1.5 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : activeTab === 'notifications' ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Notification Centre ({unreadCount} unread)
                  </h2>
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <CheckCheck className="h-4 w-4" />
                    <span>Mark all read</span>
                  </button>
                </div>

                {notifications.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    No notifications recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.map((n) => (
                      <div key={n.id} className="py-3.5 flex items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {n.title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                            {n.message}
                          </p>
                          <p className="mt-1 font-mono text-[10px] text-slate-400">
                            {new Date(n.createdAt).toLocaleString()}
                          </p>
                        </div>
                        {!n.read ? (
                          <button
                            type="button"
                            onClick={() => handleMarkNotificationRead(n.id)}
                            className="rounded-md border border-blue-200 dark:border-blue-800 px-2.5 py-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 whitespace-nowrap shrink-0"
                          >
                            Mark Read
                          </button>
                        ) : (
                          <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                            Read
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* OVERVIEW OR PROJECTS MANAGEMENT */
              <div className="space-y-6">
                {activeTab === 'overview' && (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        8 Official Project Lifecycle Statuses
                      </h2>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveTab('results')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          <FolderCheck className="h-3.5 w-3.5" />
                          <span>Open Completed Projects &amp; Results</span>
                        </button>
                        <button
                          type="button"
                          onClick={onNewRequestClick}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Submit Service Request</span>
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {PROJECT_STATUSES.map((st, idx) => (
                        <div
                          key={st}
                          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs"
                        >
                          <span className="font-mono text-blue-600 dark:text-blue-400 mr-1.5">
                            {idx + 1}.
                          </span>
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {st}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Filter & Search Bar */}
                <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="relative flex-1 min-w-[220px]">
                      <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setTablePage(1);
                        }}
                        placeholder="Search reference code, client, project title, or objective..."
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    <select
                      aria-label="Filter inquiries by service division"
                      value={serviceFilter}
                      onChange={(e) => {
                        setServiceFilter(e.target.value);
                        setTablePage(1);
                      }}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
                    >
                      <option value="All">All Service Divisions</option>
                      {SERVICE_HUBS.map((hub) => (
                        <option key={hub.code} value={hub.title}>
                          {hub.code}. {hub.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['All', ...PROJECT_STATUSES] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          setStatusFilter(st);
                          setTablePage(1);
                        }}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          statusFilter === st
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Enquiries Data Table */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322]">
                  {loadingData ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      Loading workspace records...
                    </div>
                  ) : filteredEnquiries.length === 0 ? (
                    <div className="p-10 text-center space-y-3">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                        No project requests match your current filter.
                      </p>
                      <button
                        type="button"
                        onClick={onNewRequestClick}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        Submit a Service Request
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] text-slate-500 dark:text-slate-400">
                            <tr>
                              <th className="px-4 py-3 font-semibold">Reference</th>
                              <th className="px-4 py-3 font-semibold">Client &amp; Organization</th>
                              <th className="px-4 py-3 font-semibold">Service &amp; Project</th>
                              <th className="px-4 py-3 font-semibold">Files / Results</th>
                              <th className="px-4 py-3 font-semibold">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {pagedEnquiries.map((item) => (
                              <tr
                                key={item.id}
                                onClick={() => setSelectedEnquiry(item)}
                                className={`cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-900/60 ${
                                  selectedEnquiry?.id === item.id
                                    ? 'bg-blue-50/50 dark:bg-blue-950/20'
                                    : ''
                                }`}
                              >
                                <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap tabular-nums">
                                  {item.referenceCode}
                                </td>
                                <td className="px-4 py-3">
                                  <p className="font-semibold text-slate-900 dark:text-white">
                                    {item.clientName}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {item.organization}
                                  </p>
                                </td>
                                <td className="px-4 py-3 max-w-xs">
                                  <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400 truncate">
                                    {item.serviceRequested || 'Custom'}
                                  </p>
                                  <p className="truncate font-medium text-slate-700 dark:text-slate-200">
                                    {item.projectTitle || item.objective}
                                  </p>
                                </td>
                                <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                                  {(item.attachmentFiles?.length || 0)} in ·{' '}
                                  {(item.deliverables?.length || 0)} out
                                </td>
                                <td
                                  className="px-4 py-3 whitespace-nowrap"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {currentUser.role === 'admin' ? (
                                    <select
                                      aria-label={`Update status for ${item.referenceCode}`}
                                      value={item.status}
                                      disabled={updatingId === item.id}
                                      onChange={(e) =>
                                        handleEnquiryPatch(item.id, {
                                          status: e.target.value as ProjectStatus,
                                        })
                                      }
                                      className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060913] px-2 py-1 text-xs font-semibold text-slate-900 dark:text-white"
                                    >
                                      {PROJECT_STATUSES.map((opt) => (
                                        <option key={opt} value={opt}>
                                          {opt}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <span className={`font-semibold ${getStatusTextClass(item.status)}`}>
                                      {item.status}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {totalPages > 1 && (
                        <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                          <span className="font-mono tabular-nums">
                            Page {safePage} of {totalPages} ({filteredEnquiries.length} inquiries)
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={safePage <= 1}
                              onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1 disabled:opacity-40"
                            >
                              <ChevronLeft className="h-3.5 w-3.5" />
                              <span>Prev</span>
                            </button>
                            <button
                              type="button"
                              disabled={safePage >= totalPages}
                              onClick={() => setTablePage((p) => Math.min(totalPages, p + 1))}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1 disabled:opacity-40"
                            >
                              <span>Next</span>
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Selected Enquiry Full Detail Panel */}
                {selectedEnquiry && (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-6">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                      <div>
                        <p className="text-xs font-mono text-blue-600 dark:text-blue-400">
                          {selectedEnquiry.referenceCode} ·{' '}
                          <span className={getStatusTextClass(selectedEnquiry.status)}>
                            {selectedEnquiry.status}
                          </span>
                        </p>
                        <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
                          {selectedEnquiry.projectTitle || selectedEnquiry.organization} —{' '}
                          {selectedEnquiry.clientName}
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {safeSelectedLink && (
                          <a
                            href={safeSelectedLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500"
                          >
                            <span>Reference URL</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Metadata Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#060913] p-4 text-xs">
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Service Requested</p>
                        <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                          {selectedEnquiry.serviceRequested || 'Custom Consultation'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Assigned Specialist</p>
                        <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                          {selectedEnquiry.assignedTo || 'TEQUNORA Production Team'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Target Completion</p>
                        <p className="mt-0.5 font-mono text-slate-900 dark:text-white tabular-nums">
                          {selectedEnquiry.preferredCompletionDate || 'Flexible'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Budget / Priority</p>
                        <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                          {selectedEnquiry.expectedBudget || 'Quote'} · {selectedEnquiry.priority}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white mb-1">
                          Project Description
                        </p>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                          {selectedEnquiry.projectDescription || selectedEnquiry.objective}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white mb-1">
                          Instructions &amp; Technical Requirements
                        </p>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                          {selectedEnquiry.additionalRequirements || selectedEnquiry.requirements}
                        </p>
                      </div>
                    </div>

                    {/* Client-Uploaded Materials & Upload Additional Files */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#060913] p-4 space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          Client-Submitted Files &amp; Supporting Materials (
                          {selectedEnquiry.attachmentFiles?.length || 0})
                        </p>
                      </div>

                      {selectedEnquiry.attachmentFiles &&
                      selectedEnquiry.attachmentFiles.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {selectedEnquiry.attachmentFiles.map((f) => (
                            <div
                              key={f.id}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-3"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900 dark:text-white truncate">
                                  {f.originalName}
                                </p>
                                <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                  {formatBytes(f.sizeBytes)} · {f.category}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {(f.category === 'image' ||
                                  f.category === 'video' ||
                                  f.category === 'audio' ||
                                  f.mimeType === 'application/pdf') && (
                                  <button
                                    type="button"
                                    onClick={() => handlePreviewFile(f)}
                                    className="rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold hover:border-blue-500"
                                  >
                                    Preview
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={downloadingFileId === f.id}
                                  onClick={() => handleDownloadFile(f.id, f.originalName)}
                                  className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                                >
                                  <Download className="h-3 w-3" />
                                  <span>Download</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-slate-500 dark:text-slate-400">
                          No uploaded binary files on this request yet.
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <label
                          htmlFor="portal-extra-files"
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-1.5 text-xs font-medium hover:border-blue-500"
                        >
                          <FileUp className="h-3.5 w-3.5" />
                          <span>
                            {extraFiles.length > 0
                              ? `${extraFiles.length} file(s) selected`
                              : 'Select Files to Add'}
                          </span>
                          <input
                            id="portal-extra-files"
                            type="file"
                            multiple
                            onChange={(e) => {
                              setExtraFiles(e.target.files ? Array.from(e.target.files) : []);
                            }}
                            className="sr-only"
                          />
                        </label>
                        {extraFiles.length > 0 && (
                          <button
                            type="button"
                            disabled={uploadingFiles}
                            onClick={() => handleUploadSupportingFiles(selectedEnquiry.id)}
                            className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                          >
                            {uploadingFiles ? 'Uploading...' : 'Upload Selected Files'}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Completed Results / Deliverables on Selected Enquiry */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#060913] p-4 space-y-3 text-xs">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        Deliverables &amp; Completed Results ({selectedEnquiry.deliverables?.length || 0})
                      </p>

                      {selectedEnquiry.deliverables && selectedEnquiry.deliverables.length > 0 ? (
                        <div className="space-y-2">
                          {selectedEnquiry.deliverables.map((del) => {
                            const safeLink = safeHttpUrl(del.externalUrl);
                            return (
                              <div
                                key={del.id}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-3"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-slate-900 dark:text-white">
                                    {del.title} ({del.versionLabel}) · {del.deliverableType}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {del.deliveryInstructions}
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  {del.fileMeta && (
                                    <button
                                      type="button"
                                      onClick={() => handlePreviewFile(del.fileMeta!)}
                                      className="rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold"
                                    >
                                      Preview
                                    </button>
                                  )}
                                  {del.fileId && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDownloadFile(
                                          del.fileId!,
                                          del.fileMeta?.originalName || `${del.title}.bin`
                                        )
                                      }
                                      className="rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
                                    >
                                      Download
                                    </button>
                                  )}
                                  {safeLink && (
                                    <a
                                      href={safeLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="rounded-md border border-blue-300 dark:border-blue-800 px-2.5 py-1 text-[11px] font-semibold text-blue-600 dark:text-blue-300"
                                    >
                                      Open URL
                                    </a>
                                  )}
                                  {currentUser.role === 'admin' &&
                                    (pendingConfirmKey === `del-deliv-${del.id}` ? (
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleDeleteDeliverable(selectedEnquiry.id, del.id)
                                          }
                                          className="rounded-md bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                                        >
                                          Confirm Delete
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setPendingConfirmKey(null)}
                                          className="rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setPendingConfirmKey(`del-deliv-${del.id}`)}
                                        className="rounded-md border border-red-200 dark:border-red-900/60 px-2.5 py-1 text-[11px] font-semibold text-red-600 dark:text-red-400"
                                      >
                                        Delete
                                      </button>
                                    ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-slate-500 dark:text-slate-400">
                          No deliverables uploaded for this request yet.
                        </p>
                      )}
                    </div>

                    {/* Progress Notes & Admin Controls */}
                    {currentUser.role === 'admin' ? (
                      <div className="space-y-5">
                        {/* Admin Assign Team & Progress Notes */}
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#060913] p-4 space-y-3 text-xs">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            Administrator Assignment &amp; Progress Notes
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label htmlFor="admin-assign-input" className="block text-[11px] text-slate-500 mb-1">
                                Assign Team Member / Lead
                              </label>
                              <input
                                id="admin-assign-input"
                                type="text"
                                value={assignedToDraft}
                                onChange={(e) => setAssignedToDraft(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label htmlFor="admin-status-select" className="block text-[11px] text-slate-500 mb-1">
                                Project Status (8 Stages)
                              </label>
                              <select
                                id="admin-status-select"
                                value={selectedEnquiry.status}
                                onChange={(e) =>
                                  handleEnquiryPatch(selectedEnquiry.id, {
                                    status: e.target.value as ProjectStatus,
                                  })
                                }
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-1.5 text-xs font-semibold"
                              >
                                {PROJECT_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <textarea
                            rows={2}
                            value={notesDraft}
                            onChange={(e) => setNotesDraft(e.target.value)}
                            placeholder="Record engineering/production progress notes visible to client..."
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-2 text-xs"
                          />

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={updatingId === selectedEnquiry.id}
                              onClick={() =>
                                handleEnquiryPatch(selectedEnquiry.id, {
                                  progressNotes: notesDraft,
                                  assignedTo: assignedToDraft,
                                })
                              }
                              className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                            >
                              Save Progress &amp; Assignment
                            </button>

                            {selectedEnquiry.ratingId &&
                              (pendingConfirmKey === `auth-rev-detail-${selectedEnquiry.id}` ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleAuthorizeRatingRevision(selectedEnquiry.id)
                                    }
                                    className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                                  >
                                    Confirm Authorize Revision
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPendingConfirmKey(null)}
                                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingConfirmKey(`auth-rev-detail-${selectedEnquiry.id}`)
                                  }
                                  className="rounded-lg border border-amber-300 dark:border-amber-800 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300"
                                >
                                  Authorize Client Rating Revision
                                </button>
                              ))}
                          </div>
                        </div>

                        {/* Admin Request Additional Info */}
                        <form
                          onSubmit={(e) => handleRequestAdditionalInfo(e, selectedEnquiry.id)}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#060913] p-4 space-y-2.5 text-xs"
                        >
                          <p className="font-semibold text-slate-900 dark:text-white">
                            Request Additional Information from Client
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <input
                              type="text"
                              value={requestInfoMsg}
                              onChange={(e) => setRequestInfoMsg(e.target.value)}
                              placeholder="e.g., Please upload high-res SVG logo or brand color codes..."
                              className="flex-1 min-w-[220px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-1.5 text-xs"
                            />
                            <button
                              type="submit"
                              className="rounded-lg bg-slate-900 dark:bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-white dark:text-slate-950"
                            >
                              Send Info Request
                            </button>
                          </div>
                        </form>

                        {/* Admin Upload Completed Deliverable */}
                        <form
                          onSubmit={(e) => handleUploadDeliverable(e, selectedEnquiry.id)}
                          className="rounded-xl border border-blue-200 dark:border-blue-900/70 bg-blue-50/30 dark:bg-blue-950/15 p-4 space-y-3 text-xs"
                        >
                          <p className="font-bold text-slate-900 dark:text-white">
                            Upload Completed Work / Deliver Results to Client
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <input
                              type="text"
                              required
                              value={delTitle}
                              onChange={(e) => setDelTitle(e.target.value)}
                              placeholder="Deliverable Title (e.g., Final Master Video)"
                              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-1.5 text-xs"
                            />
                            <select
                              aria-label="Deliverable type"
                              value={delType}
                              onChange={(e) =>
                                setDelType(e.target.value as DeliverableRecord['deliverableType'])
                              }
                              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-1.5 text-xs"
                            >
                              <option value="video">Video</option>
                              <option value="image">Image / Graphic Design</option>
                              <option value="document">Document / Report</option>
                              <option value="audio">Audio File</option>
                              <option value="website">Website / Live Portal</option>
                              <option value="archive">Project Files (ZIP)</option>
                            </select>
                            <input
                              type="text"
                              value={delVersion}
                              onChange={(e) => setDelVersion(e.target.value)}
                              placeholder="Version (e.g. v1.0 Final)"
                              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-1.5 text-xs"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                              type="url"
                              value={delExternalUrl}
                              onChange={(e) => setDelExternalUrl(e.target.value)}
                              placeholder="Live URL (optional if uploading a file)"
                              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-1.5 text-xs"
                            />
                            <select
                              aria-label="Target status upon upload"
                              value={delTargetStatus}
                              onChange={(e) =>
                                setDelTargetStatus(e.target.value as 'Delivered' | 'Completed')
                              }
                              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-1.5 text-xs"
                            >
                              <option value="Delivered">Mark Project Delivered</option>
                              <option value="Completed">Mark Project Completed</option>
                            </select>
                          </div>

                          <textarea
                            rows={2}
                            value={delInstructions}
                            onChange={(e) => setDelInstructions(e.target.value)}
                            placeholder="Delivery instructions for the client (playback notes, credentials, deployment steps)..."
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-1.5 text-xs"
                          />

                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <label
                              htmlFor="admin-deliverable-file"
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-1.5 text-xs font-medium"
                            >
                              <FileUp className="h-3.5 w-3.5" />
                              <span>{delFile ? delFile.name : 'Choose Deliverable File (Max 50 MB)'}</span>
                              <input
                                id="admin-deliverable-file"
                                type="file"
                                onChange={(e) => setDelFile(e.target.files?.[0] || null)}
                                className="sr-only"
                              />
                            </label>

                            <button
                              type="submit"
                              disabled={uploadingDeliverable}
                              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                            >
                              {uploadingDeliverable
                                ? 'Uploading Results...'
                                : 'Upload & Deliver Results'}
                            </button>
                          </div>
                        </form>

                        {/* Admin Revision Replies */}
                        {selectedEnquiry.revisions && selectedEnquiry.revisions.length > 0 && (
                          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#060913] p-4 space-y-3 text-xs">
                            <p className="font-semibold text-slate-900 dark:text-white">
                              Client Revision Requests ({selectedEnquiry.revisions.length})
                            </p>
                            {selectedEnquiry.revisions.map((rev) => (
                              <div
                                key={rev.id}
                                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-3 space-y-2"
                              >
                                <p className="font-semibold text-slate-900 dark:text-white">
                                  {rev.requestedByName} · {rev.status}
                                </p>
                                <p className="text-slate-600 dark:text-slate-300">{rev.message}</p>
                                <div className="flex flex-wrap gap-2">
                                  <input
                                    type="text"
                                    value={revReplyDrafts[rev.id] ?? rev.adminReply ?? ''}
                                    onChange={(e) =>
                                      setRevReplyDrafts((prev) => ({
                                        ...prev,
                                        [rev.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="Reply to client revision request..."
                                    className="flex-1 min-w-[200px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-2.5 py-1 text-xs"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateRevision(selectedEnquiry.id, rev.id, 'Resolved')
                                    }
                                    className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white"
                                  >
                                    Reply &amp; Resolve
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#060913] p-4 space-y-2 text-xs">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          Latest Progress &amp; Milestone Notes
                        </p>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                          {selectedEnquiry.progressNotes ||
                            'No milestone updates recorded yet. Our team will update progress here.'}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Inline File Preview Modal */}
      {(previewFile || previewLoading) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Authorized File Preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {previewFile?.title || 'Loading preview...'}
              </p>
              <button
                type="button"
                onClick={closePreviewModal}
                aria-label="Close preview"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-slate-950 p-4 flex items-center justify-center min-h-[260px] max-h-[75vh] overflow-auto">
              {previewLoading || !previewFile ? (
                <p className="text-xs text-slate-300">Loading authorized preview...</p>
              ) : previewFile.mimeType.startsWith('video/') ? (
                <video src={previewFile.url} controls className="max-h-[65vh] w-full rounded-lg" />
              ) : previewFile.mimeType.startsWith('audio/') ? (
                <audio src={previewFile.url} controls className="w-full max-w-md my-10" />
              ) : previewFile.mimeType.startsWith('image/') ? (
                <img
                  src={previewFile.url}
                  alt={previewFile.title}
                  className="max-h-[65vh] w-auto rounded-lg object-contain"
                />
              ) : (
                <iframe
                  title={previewFile.title}
                  src={previewFile.url}
                  className="h-[65vh] w-full rounded-lg bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Client Rating Modal inside Portal */}
      {ratingTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="portal-rating-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-6 py-4">
              <h3
                id="portal-rating-title"
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              >
                Rate Service: {ratingTarget.referenceCode}
              </h3>
              <button
                type="button"
                onClick={() => setRatingTarget(null)}
                aria-label="Close rating modal"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitRating} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto text-xs">
              <p className="font-semibold text-slate-900 dark:text-white">
                How satisfied are you with the services provided by TEQUNORA MEDIA?
              </p>

              {[
                { label: 'Overall Satisfaction', val: rOverall, set: setROverall },
                { label: 'Service Quality', val: rQuality, set: setRQuality },
                { label: 'Customer Satisfaction', val: rSatisfaction, set: setRSatisfaction },
                { label: 'Communication', val: rCommunication, set: setRCommunication },
                { label: 'Delivery Time', val: rDelivery, set: setRDelivery },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060913] px-3 py-2"
                >
                  <span className="font-medium text-slate-800 dark:text-slate-200">{row.label}</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => row.set(s)}
                        aria-label={`${s} stars for ${row.label}`}
                        className="p-0.5"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            s <= row.val
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300 dark:text-slate-700'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <div>
                <label htmlFor="portal-rat-fb" className="block font-medium mb-1">
                  Written Customer Feedback *
                </label>
                <textarea
                  id="portal-rat-fb"
                  rows={3}
                  required
                  value={rFeedback}
                  onChange={(e) => setRFeedback(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2"
                />
              </div>

              <div>
                <label htmlFor="portal-rat-imp" className="block font-medium mb-1">
                  Recommendations for Improvement (Optional)
                </label>
                <textarea
                  id="portal-rat-imp"
                  rows={2}
                  value={rImprove}
                  onChange={(e) => setRImprove(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060913] px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRatingTarget(null)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingRating}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{submittingRating ? 'Submitting...' : 'Submit Genuine Rating'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
