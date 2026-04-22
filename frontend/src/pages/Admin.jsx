import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/apiClient';

export default function Admin() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiClient.get('/admin/dashboard');
        setStats(res.data.statistics);
        setRecent(res.data.recentLogins || []);
      } catch (e) {
        navigate('/dashboard');
      }
    })();
  }, [navigate]);

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <button onClick={() => navigate('/dashboard')} className="text-blue-600 font-semibold">← Back</button>
          <h1 className="text-2xl font-bold">Admin Dashboard</h1>
          <div />
        </div>
      </nav>

      <div className="max-w-7xl mx-auto p-8 space-y-8">
        {stats && (
          <div className="grid md:grid-cols-4 gap-4">
            {[
              { label: 'Total Users', value: stats.totalUsers },
              { label: 'Active Users', value: stats.activeUsers },
              { label: 'Verified Users', value: stats.verifiedUsers },
              { label: '2FA Enabled', value: stats.twoFactorEnabled },
            ].map((s) => (
              <div key={s.label} className="bg-white rounded-lg shadow p-6 text-center">
                <div className="text-3xl font-extrabold text-blue-700">{s.value}</div>
                <div className="text-gray-600 mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        )}

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-bold mb-4">Recent Logins</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-4 py-2 text-left">User</th>
                  <th className="px-4 py-2 text-left">IP</th>
                  <th className="px-4 py-2 text-left">Location</th>
                  <th className="px-4 py-2 text-left">Time</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((r, idx) => (
                  <tr key={idx} className="border-t">
                    <td className="px-4 py-2">{r.userId?.email || '-'}</td>
                    <td className="px-4 py-2">{r.details?.ipAddress || '-'}</td>
                    <td className="px-4 py-2">{r.details?.locationData?.city || 'Unknown'}, {r.details?.locationData?.country || ''}</td>
                    <td className="px-4 py-2">{new Date(r.timestamp).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
