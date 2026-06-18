import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const endpoint = isLogin ? '/auth/login' : '/auth/register';
    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000'; // Match backend port
    
    try {
      const response = await fetch(`${baseUrl}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name }),
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Authentication failed');
      }
      
      localStorage.setItem('token', data.token);
      localStorage.setItem('userId', data.userId);
      if(data.name) localStorage.setItem('userName', data.name);
      
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Hero / Main Layout */}
      <main className="flex-grow flex items-center justify-center px-6">
        <div className="w-full max-w-sm flex flex-col items-center">
          {/* Centered Brand Logo */}
          <div className="mb-12 text-center">
            <div className="flex items-center justify-center mb-4">
              <span className="material-symbols-outlined text-primary text-[40px]" style={{ fontVariationSettings: "'FILL' 0, 'wght' 300, 'GRAD' 0, 'opsz' 24" }}>grid_view</span>
            </div>
            <h2 className="font-headline-sm text-headline-sm font-semibold tracking-tighter text-primary uppercase">ARCHITECT</h2>
          </div>

          {/* Card */}
          <div className="w-full">
            <div className="mb-12 text-center">
              <h1 className="font-headline-sm text-headline-sm text-on-background mb-2">
                {isLogin ? 'Sign in to your account' : 'Create your account'}
              </h1>
              <p className="font-body-md text-body-md text-on-surface-variant">
                {isLogin ? 'Enter your credentials to access the console.' : 'Sign up to get started with Architect.'}
              </p>
            </div>

            {error && (
              <div className="mb-6 p-4 bg-error-container text-on-error-container border border-error/50 rounded text-sm font-body-md text-center">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {!isLogin && (
                <div className="space-y-2">
                  <label className="font-label-md text-label-md text-on-surface-variant uppercase tracking-widest block" htmlFor="name">Full Name</label>
                  <input 
                    className="w-full bg-surface border border-outline-variant text-on-surface font-body-md text-body-md px-4 py-3 focus:outline-none focus:border-primary transition-all duration-200 placeholder:text-on-surface-variant/50" 
                    id="name" 
                    name="name" 
                    placeholder="Jane Doe" 
                    required 
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              )}

              {/* Email Input */}
              <div className="space-y-2">
                <label className="font-label-md text-label-md text-on-surface-variant uppercase tracking-widest block" htmlFor="email">Email Address</label>
                <input 
                  className="w-full bg-surface border border-outline-variant text-on-surface font-body-md text-body-md px-4 py-3 focus:outline-none focus:border-primary transition-all duration-200 placeholder:text-on-surface-variant/50" 
                  id="email" 
                  name="email" 
                  placeholder="name@company.com" 
                  required 
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              {/* Password Input */}
              <div className="space-y-2 relative">
                <div className="flex justify-between items-center">
                  <label className="font-label-md text-label-md text-on-surface-variant uppercase tracking-widest block" htmlFor="password">Password</label>
                  {isLogin && (
                    <a className="font-label-md text-label-md text-on-surface-variant hover:text-primary transition-colors duration-200" href="#">Forgot password?</a>
                  )}
                </div>
                <input 
                  className="w-full bg-surface border border-outline-variant text-on-surface font-body-md text-body-md px-4 py-3 focus:outline-none focus:border-primary transition-all duration-200 placeholder:text-on-surface-variant/50" 
                  id="password" 
                  name="password" 
                  placeholder="••••••••" 
                  required 
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              {/* CTA Button */}
              <button 
                className="w-full bg-primary text-background font-label-md text-label-md uppercase tracking-widest py-4 hover:opacity-90 transition-opacity duration-200 focus:outline-none disabled:opacity-50" 
                type="submit"
                disabled={loading}
              >
                {loading ? 'Processing...' : (isLogin ? 'Continue' : 'Create account')}
              </button>
            </form>

            {/* Footer Link */}
            <div className="mt-12 text-center">
              <p className="font-body-md text-body-md text-on-surface-variant">
                {isLogin ? "Don't have an account? " : "Already have an account? "}
                <button 
                  onClick={() => setIsLogin(!isLogin)}
                  className="text-primary hover:underline underline-offset-4 decoration-1 transition-all"
                >
                  {isLogin ? 'Sign up' : 'Log in'}
                </button>
              </p>
            </div>
            
            {!isLogin && (
               <div className="mt-8 text-center">
                  <p className="font-body-md text-xs text-on-surface-variant opacity-70">
                      By clicking 'Create account', you agree to our Terms of Service
                  </p>
               </div>
            )}
            
          </div>
        </div>
      </main>

      {/* Shared Footer Component */}
      <footer className="w-full bottom-0 border-t border-outline-variant bg-background">
        <div className="flex flex-col md:flex-row justify-between items-center px-6 py-6 w-full max-w-7xl mx-auto gap-4">
          <div className="font-label-md text-[10px] uppercase tracking-widest text-on-surface-variant">
            © 2026 ARCHITECT SYSTEMS. ALL RIGHTS RESERVED.
          </div>
          <div className="flex items-center gap-8">
            <a className="font-label-md text-[10px] text-on-surface-variant hover:text-primary transition-colors duration-200 uppercase tracking-widest" href="#">Privacy</a>
            <a className="font-label-md text-[10px] text-on-surface-variant hover:text-primary transition-colors duration-200 uppercase tracking-widest" href="#">Terms</a>
            <a className="font-label-md text-[10px] text-on-surface-variant hover:text-primary transition-colors duration-200 uppercase tracking-widest" href="#">Security</a>
          </div>
        </div>
      </footer>
      
      {/* Background Atmospheric Elements (Subtle) */}
      <div className="fixed inset-0 pointer-events-none opacity-[0.02] z-[-1]">
          <div className="absolute top-0 left-0 w-full h-full" style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '48px 48px' }}></div>
      </div>
    </div>
  );
}
