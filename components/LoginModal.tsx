import React, { useEffect, useState } from 'react';
import { X, Lock, AlertCircle, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import {
  AdminAuthStatus,
  fetchAdminAuthStatus,
  isUsingLocalFallback,
  login,
  loginWithGoogle,
  setupAdminAccount,
} from '../firebase';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const LoginModal: React.FC<LoginModalProps> = ({ isOpen, onClose }) => {
  const [email, setEmail] = useState('proviseur@lfjpsaly.org');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setPassword('');
    setConfirmPassword('');
    fetchAdminAuthStatus()
      .then((status) => {
        setAuthStatus(status);
        if (status.adminEmail) {
          setEmail(status.adminEmail);
        }
      })
      .catch((err) => {
        setAuthStatus(null);
        setError(err?.message || "Impossible de joindre le serveur d'authentification.");
      });
  }, [isOpen]);

  if (!isOpen) return null;

  const needsInitialSetup =
    authStatus !== null && !authStatus.configured && !authStatus.hasClaimedPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (needsInitialSetup) {
        if (password !== confirmPassword) {
          setError('Les deux mots de passe ne correspondent pas.');
          setLoading(false);
          return;
        }
        await setupAdminAccount(email, password);
      } else {
        await login(email, password);
      }
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Identifiants invalides.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await loginWithGoogle();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de la connexion Google.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-800 font-semibold">
            {needsInitialSetup ? (
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            ) : (
              <Lock className="w-4 h-4 text-blue-600" />
            )}
            <span>
              {needsInitialSetup
                ? 'Initialisation Espace Admin'
                : 'Connexion Administration'}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {needsInitialSetup && (
            <div className="text-xs bg-amber-50 text-amber-900 border border-amber-200 rounded-lg p-3 space-y-1">
              <p className="font-semibold">Première activation de l&apos;accès administrateur</p>
              <p>
                Définissez le mot de passe pour <strong>{authStatus?.adminEmail}</strong> pour cette session. Pour la production sur Vercel, renseignez aussi{' '}
                <code className="px-1 py-0.5 bg-amber-100 rounded">ADMIN_PASSWORD</code> et{' '}
                <code className="px-1 py-0.5 bg-amber-100 rounded">GITHUB_TOKEN</code> dans les variables d&apos;environnement du serveur.
              </p>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 text-xs bg-red-50 text-red-700 border border-red-200 rounded-lg p-3">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Email administrateur
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="proviseur@lfjpsaly.org"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Mot de passe
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 pr-10 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                title={showPassword ? 'Masquer' : 'Afficher'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {needsInitialSetup && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Confirmer le mot de passe
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            {loading
              ? 'Validation...'
              : needsInitialSetup
              ? 'Activer et se connecter'
              : 'Se connecter'}
          </button>

          {!isUsingLocalFallback() && (
            <>
              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200" />
                <span className="shrink mx-3 text-xs text-slate-400">ou</span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
              >
                Continuer avec Google
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  );
};

export default LoginModal;
