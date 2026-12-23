import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserCheck, Users, Lock, User, ArrowRight, ShieldCheck } from 'lucide-react';
import illustrationImg from '../assets/illustration.png';
import adiShaktiLogo from '../assets/adi-shakti-logo.png';
import api from '../services/api';

const themes = [
  { background: "#1A1A2E", color: "#FFFFFF", primaryColor: "#0F3460" },
  { background: "#461220", color: "#FFFFFF", primaryColor: "#E94560" },
  { background: "#192A51", color: "#FFFFFF", primaryColor: "#967AA1" },
  { background: "#F7B267", color: "#000000", primaryColor: "#F4845F" },
  { background: "#F25F5C", color: "#000000", primaryColor: "#642B36" },
  { background: "#231F20", color: "#FFF", primaryColor: "#BB4430" }
];

export default function Login() {
  const navigate = useNavigate();
  const [currentTheme, setCurrentTheme] = useState(themes[0]);
  const [hoveredTheme, setHoveredTheme] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Mode: standard common login (false) or dedicated Admin mode (true)
  const [isAdminMode, setIsAdminMode] = useState(false);

  // Input credentials: One common form for all users
  const [credentials, setCredentials] = useState({
    userId: '',
    password: ''
  });

  const handleChange = (e) => {
    setCredentials({
      ...credentials,
      [e.target.name]: e.target.value
    });
  };

  // Verify credentials with backend API & automatic dashboard redirection
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!credentials.userId.trim() || !credentials.password.trim()) {
      setErrorMessage("Please enter both Login ID / Employee Code and Password.");
      return;
    }

    try {
      setIsLoading(true);

      const response = await api.post('/auth/login', {
        identifier: credentials.userId.trim(),
        password: credentials.password
      });

      const { token, user, targetDashboard, accountType } = response.data;

      if (!token || !user) {
        throw new Error("Invalid server response.");
      }

      // If user specifically clicked Admin Login, verify they have admin access
      if (isAdminMode) {
        const isSystemAdmin =
          accountType === 'admin' ||
          (user.role === 'admin' && (user.loginId === '123654' || user.accountType === 'system_admin'));

        if (!isSystemAdmin) {
          setErrorMessage("This account does not have system administrator access.");
          return;
        }
      }

      // Save token and user info
      localStorage.setItem("token", token);
      localStorage.setItem("currentUser", JSON.stringify(user));

      // Automatic dashboard redirection based on authenticated account type
      const destination =
        targetDashboard ||
        user.targetDashboard ||
        (accountType === 'admin'
          ? "/admin/dashboard"
          : accountType === 'office_user'
          ? "/office/dashboard"
          : accountType === 'customer'
          ? "/customer/dashboard"
          : "/associate/dashboard");

      navigate(destination);
    } catch (error) {
      const serverMessage = error.response?.data?.message;
      let displayMessage = serverMessage;

      if (!displayMessage) {
        if (error.message === "Network Error" || error.code === "ERR_NETWORK") {
          displayMessage = "Network Error: Server se connect nahi ho pa raha hai. Kripya check karein ki Backend server (port 5001) running hai.";
        } else {
          displayMessage = error.message || "Login failed. Please verify credentials.";
        }
      }

      setErrorMessage(displayMessage);
    } finally {
      setIsLoading(false);
    }
  };

// Apply CSS variables to root/container when theme changes
  const containerStyle = {
    '--background': currentTheme.background,
    '--color': currentTheme.color,
    '--primary-color': currentTheme.primaryColor,
    backgroundColor: currentTheme.background,
    color: currentTheme.color,
  };

  return (
    <div style={containerStyle} className="login-page-wrapper">
      <section className="container">
        <div className="login-container">
          <div className="circle circle-one" style={{ background: currentTheme.primaryColor }}></div>
          
          <div className="form-container">
            <img 
              src={illustrationImg} 
              alt="illustration" 
              className="illustration"
              onError={(e) => {
                e.target.onerror = null;
                e.target.src = "https://raw.githubusercontent.com/hicodersofficial/glassmorphism-login-form/master/assets/illustration.png";
              }} 
            />
            
            <div className="flex justify-center mb-2">
              <img
                src={adiShaktiLogo}
                alt="Adi Shakti"
                className="w-16 h-16 object-contain rounded-xl bg-white/95 p-1.5 shadow-md"
              />
            </div>

            <h1 className="opacity login-title">
              {isAdminMode ? 'ADMIN LOGIN' : 'LOGIN'}
            </h1>

            {/* If Admin mode: Show Admin badge */}
            {isAdminMode && (
              <div className="admin-access-badge-wrap">
                <div 
                  className="admin-access-badge"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.08)',
                    borderColor: currentTheme.primaryColor
                  }}
                >
                  <ShieldCheck size={18} style={{ color: currentTheme.primaryColor }} />
                  <span>ADMINISTRATOR PANEL</span>
                </div>
              </div>
            )}
            
            {/* Common Login Form for all users */}
            <form onSubmit={handleSubmit}>
              <div className="input-group">
                <input 
                  type="text" 
                  name="userId"
                  placeholder={isAdminMode ? "ADMIN USER ID / EMAIL" : "LOGIN ID / EMPLOYEE CODE"} 
                  value={credentials.userId}
                  onChange={handleChange}
                  required
                  style={{ color: currentTheme.color }} 
                />
              </div>

              <div className="input-group">
                <input 
                  type="password" 
                  name="password"
                  placeholder={isAdminMode ? "ADMIN PASSWORD" : "PASSWORD"} 
                  value={credentials.password}
                  onChange={handleChange}
                  required
                  style={{ color: currentTheme.color }} 
                />
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  style={{
                    color: "#ff6b6b",
                    fontSize: "12px",
                    marginBottom: "10px",
                    textAlign: "center"
                  }}
                >
                  {errorMessage}
                </div>
              )}
              <button 
                type="submit" disabled={isLoading} 
                className="opacity submit-btn" 
                style={{ backgroundColor: currentTheme.primaryColor, color: currentTheme.color }}
              >
                {isLoading ? 'PLEASE WAIT...' : (isAdminMode ? 'LOGIN TO ADMIN DASHBOARD' : 'LOGIN')}
              </button>

              {/* Existing Minimal Admin Login Option below the login button */}
              <div className="admin-login-wrapper">
                {isAdminMode ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAdminMode(false);
                      setCredentials({ userId: '', password: '' });
                      setErrorMessage('');
                    }}
                    className="admin-link-btn"
                    style={{ color: currentTheme.color }}
                  >
                    <span>&larr; Back to Login</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAdminMode(true);
                      setCredentials({ userId: '', password: '' });
                      setErrorMessage('');
                    }}
                    className="admin-link-btn"
                    style={{ color: currentTheme.color }}
                  >
                    <ShieldCheck size={13} />
                    <span>Admin Login</span>
                  </button>
                )}
              </div>
            </form>
            
            <div className="login-footer opacity">
              <a href="#" style={{ color: currentTheme.color }}>FORGOT PASSWORD?</a>
            </div>
          </div>
          
          <div className="circle circle-two" style={{ background: currentTheme.primaryColor }}></div>
        </div>

        {/* Theme Button Container */}
        <div className="theme-btn-container">
          {themes.map((theme, index) => (
            <div
              key={index}
              className="theme-btn"
              onClick={() => setCurrentTheme(theme)}
              onMouseEnter={() => setHoveredTheme(index)}
              onMouseLeave={() => setHoveredTheme(null)}
              style={{
                background: theme.background,
                width: hoveredTheme === index ? '40px' : '25px',
                height: '25px',
                cursor: 'pointer',
                borderRadius: '4px',
                transition: 'width 0.3s ease',
                boxShadow: '0 2px 5px rgba(0,0,0,0.2)'
              }}
            />
          ))}
        </div>
      </section>

      {/* Scoped CSS Styles matching your design */}
      <style>{`
        * {
          box-sizing: border-box;
        }
        .login-page-wrapper {
          margin: 0;
          font-family: "Poppins", sans-serif;
          letter-spacing: 1px;
          transition: background 0.3s ease, color 0.3s ease;
          min-height: 100vh;
          width: 100vw;
          overflow-y: auto;
        }
        .login-page-wrapper a {
          text-decoration: none;
        }
        .login-title {
          font-size: 1.8rem;
          margin: 0 0 1.2rem 0;
          letter-spacing: 1.5px;
          font-weight: 700;
        }
        .container {
          display: flex;
          justify-content: center;
          align-items: center;
          min-height: 100vh;
          width: 100%;
          padding: 2rem 0;
        }
        .login-container {
          position: relative;
          width: 25rem;
          max-width: 92vw;
        }
        .form-container {
          border: 1px solid hsla(0, 0%, 65%, 0.158);
          box-shadow: 0 0 36px 1px rgba(0, 0, 0, 0.2);
          border-radius: 12px;
          backdrop-filter: blur(20px);
          z-index: 99;
          padding: 2.2rem 2rem;
          background: rgba(255, 255, 255, 0.02);
        }
        .role-button-group {
          display: flex;
          gap: 10px;
          margin-bottom: 1.25rem;
          width: 100%;
        }
        .admin-access-badge-wrap {
          margin-bottom: 1.25rem;
          display: flex;
          justify-content: center;
        }
        .admin-access-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 18px;
          border-radius: 20px;
          border-width: 1px;
          border-style: solid;
          font-size: 11.5px;
          font-weight: 700;
          letter-spacing: 1px;
          backdrop-filter: blur(10px);
        }
        .role-btn {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 10px 8px;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          letter-spacing: 0.5px;
          transition: all 0.25s ease;
          border-width: 1px;
          border-style: solid;
        }
        .role-btn:hover {
          filter: brightness(1.15);
          transform: translateY(-1px);
        }
        .role-btn.active {
          transform: scale(1.02);
        }
        .login-container form input {
          display: block;
          padding: 12px 14px;
          width: 100%;
          margin: 1rem 0;
          outline: none;
          background-color: #9191911f;
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 6px;
          font-weight: 500;
          letter-spacing: 0.8px;
          font-size: 14px;
          backdrop-filter: blur(15px);
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .login-container form input:focus {
          box-shadow: 0 0 16px 1px rgba(0, 0, 0, 0.2);
          border-color: rgba(255, 255, 255, 0.3);
          animation: wobble 0.3s ease-in;
        }
        .submit-btn {
          display: block;
          padding: 13px;
          border-radius: 6px;
          outline: none;
          font-size: 14px;
          letter-spacing: 1.5px;
          font-weight: bold;
          width: 100%;
          cursor: pointer;
          margin: 1.5rem 0 1rem 0;
          transition: all 0.2s ease-in-out;
          border: none;
        }
        .submit-btn:hover {
          box-shadow: 0 0 14px 2px rgba(0, 0, 0, 0.25);
          transform: scale(1.02);
        }
        .admin-login-wrapper {
          text-align: center;
          margin-top: 0.6rem;
          margin-bottom: 0.3rem;
        }
        .admin-link-btn {
          background: none;
          border: none;
          cursor: pointer;
          font-size: 11.5px;
          letter-spacing: 0.6px;
          opacity: 0.7;
          transition: all 0.2s ease;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 8px;
          border-radius: 4px;
        }
        .admin-link-btn:hover {
          opacity: 1;
          text-decoration: underline;
        }
        .circle {
          width: 8rem;
          height: 8rem;
          border-radius: 50%;
          position: absolute;
          transition: background 0.3s ease;
        }
        .illustration {
          position: absolute;
          top: -14%;
          right: -2px;
          width: 90%;
          pointer-events: none;
        }
        .circle-one {
          top: 0;
          left: 0;
          z-index: -1;
          transform: translate(-45%, -45%);
        }
        .circle-two {
          bottom: 0;
          right: 0;
          z-index: -1;
          transform: translate(45%, 45%);
        }
        .login-footer {
          margin: 1rem 0 0 0;
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 12px;
        }
        .role-indicator-badge {
          font-size: 11px;
          padding: 2px 8px;
          border-radius: 12px;
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.15);
        }
        .opacity {
          opacity: 0.85;
        }
        .theme-btn-container {
          position: absolute;
          left: 2rem;
          bottom: 2rem;
          display: flex;
          gap: 8px;
          z-index: 100;
        }
        @keyframes wobble {
          0% { transform: scale(1.025); }
          25% { transform: scale(1); }
          75% { transform: scale(1.025); }
          100% { transform: scale(1); }
        }
      `}</style>
    </div>
  );
}



