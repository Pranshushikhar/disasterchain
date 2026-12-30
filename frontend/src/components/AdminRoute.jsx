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
        <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--dc-text, #1E2725)' }}>
          {t('adminRoute.validatingCredentials', 'Validating Administrator Credentials...')}
        </div>
        <div style={{ fontSize: '0.85rem', color: 'var(--dc-text-secondary, #65706B)', marginTop: '0.5rem' }}>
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
      <div id="dc-admin-restricted" className="page-body" style={{ maxWidth: '600px', margin: '4rem auto', textAlign: 'center' }}>
        <div className="glass-card" style={{ padding: '2.5rem 2rem', background: 'var(--dc-surface, #F8F5EE)', borderColor: 'rgba(201, 75, 75, 0.4)' }}>
          <div style={{ display: 'inline-flex', width: 54, height: 54, borderRadius: 12, background: 'rgba(201, 75, 75, 0.12)', color: 'var(--dc-emergency, #C94B4B)', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
            <ShieldAlert size={26} />
          </div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--dc-emergency, #C94B4B)', marginBottom: '0.5rem' }}>
            {t('adminRoute.accessRestricted', 'Administrator Access Restricted')}
          </h2>
          <p style={{ color: 'var(--dc-text-secondary, #65706B)', fontSize: '0.9rem', marginBottom: '1.5rem', lineHeight: 1.6 }}>
            {t('adminRoute.accessRestrictedDesc', 'You are signed in as a standard citizen / student account. Administrator privileges are required to modify disaster relief queues, configure shelters, or trigger ledger distributions.')}
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/dashboard" className="btn btn-primary">
              {t('adminRoute.returnDashboard', 'Return to Dashboard')}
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
