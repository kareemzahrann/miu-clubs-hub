import { useState } from 'react';
import { FileText } from 'lucide-react';
import { APPLICATION_STATUS_LABEL, type Application, type ApplicationStatus, type Club } from '../../types';
import { Avatar, Card, EmptyState, StatusBadge } from '../ui/Display';
import { Button } from '../ui/Button';
import { SearchInput, Select } from '../ui/Form';
import { formatDate } from '../../lib/utils';

/** Club Manager Dashboard, Applications tab: every application to the club, with filters (SR-14). */
export function ApplicationsTab({ club, apps, setReviewId }: { club: Club; apps: Application[]; setReviewId: (id: string) => void }) {
  const [appQ, setAppQ] = useState('');
  const [appStatus, setAppStatus] = useState<ApplicationStatus | ''>('');
  const [appDept, setAppDept] = useState('');
  const filteredApps = apps.filter(
    (a) => (!appStatus || a.status === appStatus) && (!appDept || a.department === appDept) && (!appQ || `${a.name} ${a.email} ${a.studentId}`.toLowerCase().includes(appQ.toLowerCase())),
  );
  return (
  <Card className="overflow-hidden">
    <div className="grid gap-2 border-b border-line p-4 md:grid-cols-[1fr_200px_220px]">
      <SearchInput id="ca-app-q" value={appQ} onChange={setAppQ} placeholder="Search by name, email, or student ID" />
      <Select id="ca-app-status" value={appStatus} onChange={(e) => setAppStatus(e.target.value as ApplicationStatus | '')} aria-label="Filter by status">
        <option value="">All statuses</option>
        {(['submitted', 'under_review', 'shortlisted', 'interview_scheduled', 'accepted', 'rejected'] as ApplicationStatus[]).map((s) => (
          <option key={s} value={s}>
            {APPLICATION_STATUS_LABEL[s]}
          </option>
        ))}
      </Select>
      <Select id="ca-app-dept" value={appDept} onChange={(e) => setAppDept(e.target.value)} aria-label="Filter by department">
        <option value="">All departments</option>
        {club.recruitment.departments.map((d) => (
          <option key={d}>{d}</option>
        ))}
      </Select>
    </div>
    {filteredApps.length === 0 ? (
      <div className="p-6">
        <EmptyState icon={FileText} title="No applications match" body="Change the filters or wait for new applications to arrive." />
      </div>
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-surface text-left text-[12px] uppercase tracking-wider text-ink-faint">
            <tr>
              <th className="px-5 py-2.5 font-semibold">Applicant</th>
              <th className="px-3 py-2.5 font-semibold">Department</th>
              <th className="px-3 py-2.5 font-semibold">Submitted</th>
              <th className="px-3 py-2.5 font-semibold">Interview</th>
              <th className="px-3 py-2.5 font-semibold">Status</th>
              <th className="px-5 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filteredApps.map((a) => (
              <tr key={a.id} className="hover:bg-surface/60">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={a.name} size={32} />
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{a.name}</p>
                      <p className="text-[12px] text-ink-faint">
                        {a.faculty} · {a.year.split(' ')[0]}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3 text-ink-muted">{a.department}</td>
                <td className="px-3 py-3 text-ink-muted">{formatDate(a.submittedAt, { day: 'numeric', month: 'short' })}</td>
                <td className="px-3 py-3 text-[13px]">
                  {a.interview ? `${formatDate(a.interview.date + 'T00:00', { day: 'numeric', month: 'short' })}, ${a.interview.startTime}` : a.invitedAt ? <span className="text-gold-700">Invited, not booked</span> : <span className="text-ink-faint">Not invited</span>}
                  {a.interviewScore !== undefined && <span className="block text-[12px] text-ink-faint">Score {a.interviewScore}/10</span>}
                </td>
                <td className="px-3 py-3">
                  <StatusBadge status={a.status} />
                </td>
                <td className="px-5 py-3 text-right">
                  <Button size="sm" variant="secondary" onClick={() => setReviewId(a.id)}>
                    Review
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </Card>
  );
}
