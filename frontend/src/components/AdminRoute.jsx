import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../i18n';

const AdminRoute = ({ children }) => {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const { t } = useTranslation();

  if (loading) {
    return (
      <div style={{ padding: '4rem 2rem', textAlign: 'center' }}>
        <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>
          {t('adminRoute.validatingCredentials', 'Validating Administrator Credentials...')}
        </div>
        <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
          {t('adminRoute.verifyingAuthority', 'Verifying multi-sig disaster management authority')}
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return (
      <div id="dc-admin-restricted" className="dc-page-shell" style={{ maxWidth: '580px', margin: '3rem auto', textAlign: 'center' }}>
        <div className="glass-card" style={{ padding: '2.25rem 1.75rem', borderColor: '#FECACA', background: '#FFFFFF' }}>
          <div style={{ display: 'inline-flex', width: 52, height: 52, borderRadius: 12, background: '#FEE2E2', color: '#DC2626', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
            <ShieldAlert size={26} />
          </div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#DC2626', marginBottom: '0.5rem' }}>
            {t('adminRoute.accessRestricted', 'Administrator Access Restricted')}
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.5rem', lineHeight: 1.6 }}>
            {t('adminRoute.accessRestrictedDesc', 'You are signed in as a standard citizen account. Administrator privileges are required to modify disaster relief queues, configure shelters, or manage alerts.')}
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/" className="btn btn-primary">
              {t('adminRoute.returnDashboard', 'Return to Home')}
            </Link>
            <Link to="/profile" className="btn btn-outline">
              {t('adminRoute.viewAccount', 'View My Account')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
};

export default AdminRoute;
