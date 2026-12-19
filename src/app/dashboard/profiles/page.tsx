'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiService, ApiUser } from '@/services/api';
import { ReasonChip } from '@/components/ReasonChip';
import { REPORT_REASONS } from '@/config/reportReasons';

interface ProfileData {
  id: string;
  creationDate: string;
  createdAt: string | null;
  name: string;
  username: string;
  email: string;
  age: number | null;
  live: string;
  answers: number;
  male: number | null;
  female: number | null;
  restrictionType: string;
  restrictionReason?: string;
  restrictionReasonDetail?: string;
  isDummy: boolean;
  requireApproval: boolean;
}

export default function ProfilesPage() {
  const router = useRouter();
  const [profiles, setProfiles] = useState<ProfileData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [accountTypeFilter, setAccountTypeFilter] = useState<'All' | 'Dummy' | 'Real'>('All');
  // Rows whose approval toggle is mid-request, so a double click can't race itself.
  const [approvalSaving, setApprovalSaving] = useState<Set<string>>(new Set());
  const [minAge, setMinAge] = useState('');
  const [maxAge, setMaxAge] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [minAnswers, setMinAnswers] = useState('');
  const [sortField, setSortField] = useState('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [showActionModal, setShowActionModal] = useState(false);
  const [selectedAction, setSelectedAction] = useState<'restrict' | 'permanent' | 'remove_restriction' | 'delete' | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<ProfileData | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [restrictDuration, setRestrictDuration] = useState(30);
  const [dismissDescription, setDismissDescription] = useState('');
  const [restrictReason, setRestrictReason] = useState('admin_restriction');
  const [restrictReasonDetail, setRestrictReasonDetail] = useState('');
  // Hard delete is irreversible, so it asks the admin to retype the account name.
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const formatAnswerValue = (value: number | null) => value ?? '-';

  const formatDate = useCallback((dateStr: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const year = d.getFullYear();
    return `${month}/${day}/${year}`;
  }, []);

  const normalizeAnswer = useCallback((value: number | null | undefined) => (
    typeof value === 'number' && Number.isFinite(value) ? value : null
  ), []);

  const fetchProfiles = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const users = await apiService.getAdminProfiles();

      // Transform API users to ProfileData format
      const transformedProfiles: ProfileData[] = users.map((user: ApiUser) => {
        const questionAnswers = user.question_answers || {};

        return {
          id: user.id,
          creationDate: formatDate(user.date_joined || ''),
          createdAt: user.date_joined || null,
          name: `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username,
          username: user.username,
          email: user.email || '',
          age: user.age ?? null,
          live: user.live || '',
          answers: user.questions_answered_count || 0,
          male: normalizeAnswer(questionAnswers['male']),
          female: normalizeAnswer(questionAnswers['female']),
          restrictionType: user.restriction_type === 'permanent' ? 'Banned'
            : user.restriction_type === 'temporary' ? 'Restricted'
            : user.is_banned ? 'Banned'
            : user.has_pending_reports ? 'Pending'
            : 'Active',
          restrictionReason: user.restriction_reason || undefined,
          restrictionReasonDetail: user.restriction_reason_detail || undefined,
          isDummy: !!user.is_dummy,
          // Server default is on, so a missing value means on.
          requireApproval: user.require_approval_for_likes !== false,
        };
      });

      setProfiles(transformedProfiles);
    } catch (err) {
      console.error('Error fetching profiles:', err);
      setError('Failed to fetch profiles');
    } finally {
      setLoading(false);
    }
  }, [formatDate, normalizeAnswer]);

  useEffect(() => {
    fetchProfiles();
  }, [fetchProfiles]);

  const handleApprovalToggle = async (profile: ProfileData) => {
    const adminUserId = localStorage.getItem('user_id');
    if (!adminUserId || approvalSaving.has(profile.id)) return;

    const next = !profile.requireApproval;
    const setRow = (value: boolean) =>
      setProfiles(prev => prev.map(p => (p.id === profile.id ? { ...p, requireApproval: value } : p)));

    setRow(next); // Optimistic, so the switch responds instantly.
    setApprovalSaving(prev => new Set(prev).add(profile.id));
    try {
      const result = await apiService.setUserApproval(adminUserId, profile.id, next);
      setRow(result.require_approval_for_likes);
    } catch (err) {
      console.error('Error updating approval setting:', err);
      setRow(profile.requireApproval); // Roll back so the UI can't claim a state the server rejected.
      alert('Failed to update approval setting');
    } finally {
      setApprovalSaving(prev => {
        const copy = new Set(prev);
        copy.delete(profile.id);
        return copy;
      });
    }
  };

  const [impostorLoading, setImpostorLoading] = useState(false);

  const handleImpostorLogin = async (targetUserId: string, profileName: string) => {
    if (impostorLoading) return;
    // Use the real admin ID — if we're in a stuck impostor state, restore admin first
    const storedAdminId = localStorage.getItem('impostor_admin_user_id');
    if (storedAdminId) {
      localStorage.setItem('user_id', storedAdminId);
      localStorage.setItem('is_admin', 'true');
      localStorage.removeItem('is_impostor');
      localStorage.removeItem('impostor_admin_user_id');
      localStorage.removeItem('impostor_target_name');
    }
    const adminUserId = localStorage.getItem('user_id');
    if (!adminUserId) return;

    setImpostorLoading(true);
    try {
      const data = await apiService.impostorLogin(adminUserId, targetUserId);
      localStorage.setItem('impostor_admin_user_id', adminUserId);
      const userData = data.user_data as Record<string, string> | undefined;
      localStorage.setItem('impostor_target_name', userData?.full_name || profileName);
      localStorage.setItem('user_id', data.user_id as string);
      localStorage.removeItem('is_admin');
      localStorage.setItem('is_impostor', 'true');
      // Hard redirect to avoid React re-renders triggering duplicate calls
      window.location.href = '/results';
    } catch (err) {
      console.error('Impostor login failed:', err);
      setImpostorLoading(false);
    }
  };

  const handleAction = (action: 'restrict' | 'permanent' | 'remove_restriction' | 'delete', profile: ProfileData) => {
    setSelectedAction(action);
    setSelectedProfile(profile);
    setRestrictDuration(30);
    setDismissDescription('');
    setRestrictReason('admin_restriction');
    setRestrictReasonDetail('');
    setDeleteConfirmText('');
    setShowActionModal(true);
  };

  const executeAction = async () => {
    if (!selectedAction || !selectedProfile) return;

    setActionLoading(true);
    try {
      if (selectedAction === 'restrict') {
        await apiService.restrictUser(selectedProfile.id, {
          restriction_type: 'temporary',
          duration: restrictDuration,
          reason: restrictReason,
          reason_detail: restrictReasonDetail
        });
        await fetchProfiles();
      } else if (selectedAction === 'permanent') {
        await apiService.restrictUser(selectedProfile.id, {
          restriction_type: 'permanent',
          duration: 0,
          reason: restrictReason,
          reason_detail: restrictReasonDetail
        });
        await fetchProfiles();
      } else if (selectedAction === 'remove_restriction') {
        await apiService.removeRestriction(selectedProfile.id, dismissDescription ? { description: dismissDescription } : undefined);
        // Refresh the profiles list
        await fetchProfiles();
      } else if (selectedAction === 'delete') {
        const adminUserId = localStorage.getItem('user_id');
        if (!adminUserId) {
          throw new Error('Could not identify the signed-in admin. Please sign in again.');
        }
        await apiService.deleteUser(selectedProfile.id, adminUserId);
        await fetchProfiles();
      }

      setShowActionModal(false);
      setSelectedAction(null);
      setSelectedProfile(null);
    } catch (err) {
      console.error('Error executing action:', err);
      setError(err instanceof Error ? err.message : 'Failed to execute action');
    } finally {
      setActionLoading(false);
    }
  };

  // Filter profiles
  const filteredProfiles = profiles.filter(profile => {
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch = term === '' ||
      [profile.name, profile.username, profile.email, profile.live]
        .some(field => field.toLowerCase().includes(term));

    const matchesStatus = statusFilter === 'All' || statusFilter === profile.restrictionType;

    const matchesAccountType = accountTypeFilter === 'All' ||
      (accountTypeFilter === 'Dummy') === profile.isDummy;

    const matchesMinAge = minAge === '' || (profile.age !== null && profile.age >= parseInt(minAge));
    const matchesMaxAge = maxAge === '' || (profile.age !== null && profile.age <= parseInt(maxAge));

    const matchesLocation = locationFilter === '' ||
      profile.live.toLowerCase().includes(locationFilter.toLowerCase());

    const matchesMinAnswers = minAnswers === '' || profile.answers >= parseInt(minAnswers);

    return matchesSearch && matchesStatus && matchesAccountType && matchesMinAge && matchesMaxAge && matchesLocation && matchesMinAnswers;
  });

  // Sort profiles
  const isMissingSortValue = (value: unknown) => (
    value === null ||
    value === undefined ||
    value === '' ||
    (typeof value === 'number' && Number.isNaN(value))
  );

  const getSortValue = (profile: ProfileData, field: string) => {
    if (field === 'creationDate') {
      return profile.createdAt ? new Date(profile.createdAt).getTime() : null;
    }
    const value = profile[field as keyof ProfileData];
    return typeof value === 'string' ? value.toLowerCase() : value;
  };

  const sortedProfiles = [...filteredProfiles].sort((a, b) => {
    if (!sortField) return 0;

    const aValue = getSortValue(a, sortField);
    const bValue = getSortValue(b, sortField);

    const aMissing = isMissingSortValue(aValue);
    const bMissing = isMissingSortValue(bValue);
    if (aMissing && bMissing) return 0;
    if (aMissing) return 1;
    if (bMissing) return -1;

    const comparison = typeof aValue === 'number' && typeof bValue === 'number'
      ? aValue - bValue
      : String(aValue).localeCompare(String(bValue));
    return sortDirection === 'asc' ? comparison : -comparison;
  });

  // Pagination
  const totalPages = Math.ceil(sortedProfiles.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentProfiles = sortedProfiles.slice(startIndex, endIndex);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('All');
    setAccountTypeFilter('All');
    setMinAge('');
    setMaxAge('');
    setLocationFilter('');
    setMinAnswers('');
    setSortField('');
    setSortDirection('asc');
    setCurrentPage(1);
  };

  const SortIcon = ({ field }: { field: string }) => {
    if (sortField !== field) {
      return <i className="fas fa-sort text-gray-400 ml-1"></i>;
    }
    return sortDirection === 'asc'
      ? <i className="fas fa-sort-up text-[#672DB7] ml-1"></i>
      : <i className="fas fa-sort-down text-[#672DB7] ml-1"></i>;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#672DB7]"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-800">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <nav className="text-sm text-gray-500 mb-2">
            <span>Profiles</span>
            <span className="mx-2">{'>'}</span>
            <span className="text-gray-900">All Profiles</span>
          </nav>
          <h1 className="text-3xl font-bold text-gray-900">Profiles</h1>
          <p className="text-gray-600 mt-2">View and manage user profiles</p>
        </div>
      </div>

      {/* Filters Section */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <h2 className="text-lg font-semibold text-gray-900">Filters</h2>
          <button
            onClick={resetFilters}
            className="text-red-600 hover:text-red-800 font-medium px-4 py-2 rounded-lg hover:bg-red-50 transition-colors duration-200 cursor-pointer"
          >
            Reset
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Search */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Search</label>
            <div className="relative">
              <i className="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
              <input
                type="text"
                placeholder="Name, username, email, or location..."
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#672DB7] focus:border-[#672DB7] cursor-text"
              />
            </div>
          </div>

          {/* Status */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#672DB7] bg-white cursor-pointer text-gray-900"
            >
              <option value="All">All</option>
              <option value="Active">Active</option>
              <option value="Banned">Banned</option>
              <option value="Restricted">Restricted</option>
              <option value="Pending">Pending</option>
            </select>
          </div>

          {/* Account type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Account Type</label>
            <select
              value={accountTypeFilter}
              onChange={(e) => { setAccountTypeFilter(e.target.value as 'All' | 'Dummy' | 'Real'); setCurrentPage(1); }}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#672DB7] bg-white cursor-pointer text-gray-900"
            >
              <option value="All">All</option>
              <option value="Real">Real</option>
              <option value="Dummy">Dummy</option>
            </select>
          </div>

          {/* Age Range */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Age Range</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                placeholder="Min"
                value={minAge}
                onChange={(e) => { setMinAge(e.target.value); setCurrentPage(1); }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#672DB7] text-gray-900"
              />
              <span className="text-gray-400">–</span>
              <input
                type="number"
                placeholder="Max"
                value={maxAge}
                onChange={(e) => { setMaxAge(e.target.value); setCurrentPage(1); }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#672DB7] text-gray-900"
              />
            </div>
          </div>

          {/* Min Answers */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Min Answers</label>
            <input
              type="number"
              placeholder="e.g. 10"
              value={minAnswers}
              onChange={(e) => { setMinAnswers(e.target.value); setCurrentPage(1); }}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#672DB7] text-gray-900"
            />
          </div>
        </div>
      </div>

      {/* Profiles Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <span className="sr-only">Row number</span>
                </th>
                <th
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('creationDate')}
                >
                  <div className="flex flex-col">
                    <span>Created</span>
                    <span className="mt-1"><SortIcon field="creationDate" /></span>
                  </div>
                </th>
                <th
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('name')}
                >
                  <div className="flex flex-col">
                    <span>Name</span>
                    <span className="mt-1"><SortIcon field="name" /></span>
                  </div>
                </th>
                <th
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('username')}
                >
                  <div className="flex flex-col">
                    <span>User</span>
                    <span className="mt-1"><SortIcon field="username" /></span>
                  </div>
                </th>
                <th
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('age')}
                >
                  <div className="flex flex-col">
                    <span>Age</span>
                    <span className="mt-1"><SortIcon field="age" /></span>
                  </div>
                </th>
                <th
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('live')}
                >
                  <div className="flex flex-col">
                    <span>Live</span>
                    <span className="mt-1"><SortIcon field="live" /></span>
                  </div>
                </th>
                <th
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('answers')}
                >
                  <div className="flex flex-col">
                    <span>Answers</span>
                    <span className="mt-1"><SortIcon field="answers" /></span>
                  </div>
                </th>
                <th
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('male')}
                >
                  <div className="flex flex-col">
                    <span>Male</span>
                    <span className="mt-1"><SortIcon field="male" /></span>
                  </div>
                </th>
                <th
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('female')}
                >
                  <div className="flex flex-col">
                    <span>Female</span>
                    <span className="mt-1"><SortIcon field="female" /></span>
                  </div>
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Approval
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {currentProfiles.map((profile, index) => (
                <tr 
                  key={profile.id} 
                  className="hover:bg-gray-50 cursor-pointer"
                  onClick={(e) => {
                    // Don't navigate if clicking on action buttons or their parent buttons
                    const target = e.target as HTMLElement;
                    if (target.closest('button') || target.tagName === 'BUTTON' || target.tagName === 'I') {
                      return;
                    }
                    router.push(`/dashboard/profiles/${profile.id}`);
                  }}
                >
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {startIndex + index + 1}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {profile.creationDate}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {profile.name}
                    {profile.isDummy && (
                      <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                        Dummy
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {profile.username}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {profile.age ?? '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {profile.live || '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {profile.answers}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {formatAnswerValue(profile.male)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {formatAnswerValue(profile.female)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                      profile.restrictionType === 'Active'
                        ? 'bg-green-100 text-green-800'
                        : profile.restrictionType === 'Banned'
                        ? 'bg-red-100 text-red-800'
                        : profile.restrictionType === 'Restricted'
                        ? 'bg-orange-100 text-orange-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {profile.restrictionType}
                    </span>
                    {profile.restrictionReason && profile.restrictionType !== 'Active' && (
                      <span className="ml-1">
                        <ReasonChip reason={profile.restrictionReason} description={profile.restrictionReasonDetail} />
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={profile.requireApproval}
                      aria-label={`Require approval for likes: ${profile.requireApproval ? 'on' : 'off'}`}
                      title={profile.requireApproval ? 'Likes require approval (click to turn off)' : 'Likes do not require approval (click to turn on)'}
                      onClick={() => handleApprovalToggle(profile)}
                      disabled={approvalSaving.has(profile.id)}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-wait ${
                        profile.requireApproval ? 'bg-[#672DB7]' : 'bg-gray-200'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                          profile.requireApproval ? 'translate-x-[18px]' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    <div className="flex items-center space-x-3">
                      {profile.restrictionType === 'Active' || profile.restrictionType === 'Pending' ? (
                        <button
                          onClick={() => router.push(`/dashboard/profiles/${profile.id}`)}
                          className="text-blue-600 hover:text-blue-800 transition-colors duration-200 cursor-pointer"
                          title="View Profile"
                        >
                          <i className="fas fa-eye"></i>
                        </button>
                      ) : null}
                      {profile.restrictionType !== 'Active' && (
                        <button
                          onClick={() => handleAction('remove_restriction', profile)}
                          className="text-gray-600 hover:text-gray-800 transition-colors duration-200 cursor-pointer"
                          title="Dismiss"
                        >
                          <i className="fas fa-times"></i>
                        </button>
                      )}
                      <button
                        onClick={() => handleAction('restrict', profile)}
                        className="text-orange-600 hover:text-orange-800 transition-colors duration-200 cursor-pointer"
                        title={profile.restrictionType === 'Restricted' ? 'Modify Suspension' : 'Temporary Restrict'}
                      >
                        <i className="fas fa-clock"></i>
                      </button>
                      <button
                        onClick={() => handleAction('permanent', profile)}
                        className="text-red-600 hover:text-red-800 transition-colors duration-200 cursor-pointer"
                        title="Make Permanent"
                      >
                        <i className="fas fa-ban"></i>
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleImpostorLogin(profile.id, profile.name); }}
                        className="text-purple-600 hover:text-purple-800 transition-colors duration-200 cursor-pointer"
                        title="Impostor Mode - Login as this user"
                      >
                        <i className="fas fa-user-secret"></i>
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleAction('delete', profile); }}
                        className="text-red-700 hover:text-red-900 transition-colors duration-200 cursor-pointer"
                        title="Delete user permanently"
                      >
                        <i className="fas fa-trash"></i>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination and Results Summary */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex items-center space-x-4">
          <span className="text-sm text-gray-900">
            Showing {startIndex + 1} to {Math.min(endIndex, sortedProfiles.length)} of {sortedProfiles.length} results
          </span>
          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-900">Per page</span>
            <select
              value={itemsPerPage}
              onChange={(e) => setItemsPerPage(Number(e.target.value))}
              className="px-3 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#672DB7] focus:border-[#672DB7] bg-white cursor-pointer text-gray-900"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center space-x-1">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <i className="fas fa-chevron-left"></i>
            </button>

            {Array.from({ length: Math.min(7, totalPages) }, (_, i) => {
              let pageNum;
              if (totalPages <= 7) {
                pageNum = i + 1;
              } else if (currentPage <= 4) {
                pageNum = i + 1;
              } else if (currentPage >= totalPages - 3) {
                pageNum = totalPages - 6 + i;
              } else {
                pageNum = currentPage - 3 + i;
              }

              return (
                <button
                  key={pageNum}
                  onClick={() => setCurrentPage(pageNum)}
                  className={`px-3 py-2 text-sm font-medium rounded-md cursor-pointer ${
                    currentPage === pageNum
                      ? 'bg-[#672DB7] text-white'
                      : 'text-gray-500 bg-white border border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}

            <button
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <i className="fas fa-chevron-right"></i>
            </button>
          </div>
        )}
      </div>

      {/* Action Modal */}
      {showActionModal && selectedProfile && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[200] flex items-center justify-center p-4" onClick={() => { setShowActionModal(false); setSelectedAction(null); setSelectedProfile(null); }}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="text-center mb-5">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3 ${
                selectedAction === 'restrict' ? 'bg-orange-50' :
                selectedAction === 'permanent' ? 'bg-red-50' :
                selectedAction === 'delete' ? 'bg-red-100' : 'bg-gray-100'
              }`}>
                <i className={`fas ${
                  selectedAction === 'restrict' ? 'fa-clock text-orange-600' :
                  selectedAction === 'permanent' ? 'fa-ban text-red-600' :
                  selectedAction === 'delete' ? 'fa-trash text-red-700' : 'fa-times text-gray-600'
                } text-xl`}></i>
              </div>
              <h3 className="text-lg font-semibold text-gray-900">
                {selectedAction === 'restrict' && (selectedProfile.restrictionType === 'Restricted' ? 'Modify Suspension' : 'Temporary Restriction')}
                {selectedAction === 'permanent' && 'Permanent Ban'}
                {selectedAction === 'remove_restriction' && 'Dismiss'}
                {selectedAction === 'delete' && 'Delete User'}
              </h3>
              <p className="text-sm text-gray-500 mt-1">
                {selectedAction === 'restrict' && (selectedProfile.restrictionType === 'Restricted' ? `Change the suspension duration for ${selectedProfile.name}.` : `Set a temporary suspension for ${selectedProfile.name}.`)}
                {selectedAction === 'permanent' && `Permanently ban ${selectedProfile.name}? This cannot be automatically reversed.`}
                {selectedAction === 'remove_restriction' && `Dismiss all restrictions and reports for ${selectedProfile.name}? Their status will be set to None.`}
                {selectedAction === 'delete' && `Permanently delete ${selectedProfile.name}. This cannot be undone.`}
              </p>
            </div>

            {selectedAction === 'delete' && (
              <div className="mb-5">
                <div className="mb-4 rounded-lg bg-red-50 border border-red-200 p-3">
                  <p className="text-sm text-red-800">
                    This erases the account and everything attached to it — answers,
                    pictures, results, conversations, messages, posts and reports.
                  </p>
                  <p className="mt-2 text-sm text-red-800">
                    To block the account instead while keeping its data, use{' '}
                    <span className="font-semibold">Permanent Ban</span>.
                  </p>
                </div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Type <span className="font-semibold text-gray-900">{selectedProfile.name}</span> to confirm
                </label>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder={selectedProfile.name}
                  autoComplete="off"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
            )}

            {selectedAction === 'remove_restriction' && (
              <div className="mb-5">
                <label className="block text-sm font-medium text-gray-700 mb-2">Description (optional)</label>
                <textarea
                  value={dismissDescription}
                  onChange={(e) => setDismissDescription(e.target.value)}
                  placeholder="Add a note about why this restriction is being dismissed..."
                  className="w-full h-20 px-3 py-2 border border-gray-300 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#672DB7]"
                />
              </div>
            )}

            {(selectedAction === 'restrict' || selectedAction === 'permanent') && (
              <div className="mb-5">
                <label className="block text-sm font-medium text-gray-700 mb-2">Reason</label>
                <select
                  value={restrictReason}
                  onChange={(e) => setRestrictReason(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#672DB7] bg-white cursor-pointer mb-3"
                >
                  {Object.entries(REPORT_REASONS).map(([key, { label }]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
                <label className="block text-sm font-medium text-gray-700 mb-2">Details (optional)</label>
                <textarea
                  value={restrictReasonDetail}
                  onChange={(e) => setRestrictReasonDetail(e.target.value)}
                  placeholder="Add details about the restriction reason..."
                  className="w-full h-20 px-3 py-2 border border-gray-300 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#672DB7]"
                />
              </div>
            )}

            {selectedAction === 'restrict' && (
              <div className="mb-5">
                <label className="block text-sm font-medium text-gray-700 mb-2">Duration</label>
                <div className="grid grid-cols-4 gap-2 mb-3">
                  {[7, 14, 30, 90].map(days => (
                    <button
                      key={days}
                      onClick={() => setRestrictDuration(days)}
                      className={`py-2 px-3 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
                        restrictDuration === days
                          ? 'bg-[#672DB7] text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {days}d
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={restrictDuration}
                    onChange={(e) => setRestrictDuration(Math.max(1, Math.min(365, parseInt(e.target.value) || 1)))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#672DB7]"
                  />
                  <span className="text-sm text-gray-500 whitespace-nowrap">days</span>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <button
                onClick={executeAction}
                disabled={
                  actionLoading ||
                  (selectedAction === 'delete' && deleteConfirmText.trim() !== selectedProfile.name)
                }
                className={`w-full py-2.5 text-white text-sm font-medium rounded-xl cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                  selectedAction === 'restrict' ? 'bg-orange-600 hover:bg-orange-700' :
                  selectedAction === 'permanent' ? 'bg-red-600 hover:bg-red-700' :
                  selectedAction === 'delete' ? 'bg-red-700 hover:bg-red-800' :
                  'bg-gray-600 hover:bg-gray-700'
                }`}
              >
                {actionLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <i className="fas fa-spinner fa-spin"></i> Processing...
                  </span>
                ) : (
                  selectedAction === 'restrict' ? (selectedProfile.restrictionType === 'Restricted' ? `Set to ${restrictDuration} days` : `Suspend for ${restrictDuration} days`) :
                  selectedAction === 'permanent' ? 'Permanently Ban' :
                  selectedAction === 'delete' ? 'Delete Permanently' :
                  'Dismiss'
                )}
              </button>
              <button
                onClick={() => { setShowActionModal(false); setSelectedAction(null); setSelectedProfile(null); }}
                disabled={actionLoading}
                className="w-full py-2.5 text-sm font-medium text-gray-600 hover:text-gray-900 cursor-pointer transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
