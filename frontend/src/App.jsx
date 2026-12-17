import { useState, useEffect, useCallback } from 'react'
import './App.css'

const API_URL = 'http://localhost:5000'

const CATEGORIES = [
  'Food',
  'Travel',
  'Shopping',
  'Bills',
  'Education',
  'Entertainment',
  'Other'
]

const money = value =>
  `₹${Number(value || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2
  })}`

function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '')

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || 'null')
    } catch {
      return null
    }
  })

  const [page, setPage] = useState('dashboard')

  const [isRegister, setIsRegister] = useState(false)
  const [authView, setAuthView] = useState('login')
  const [resetToken, setResetToken] = useState('')
  const [forgotEmail, setForgotEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [changeCurrentPassword, setChangeCurrentPassword] = useState('')
  const [changeNewPassword, setChangeNewPassword] = useState('')
  const [changeConfirmPassword, setChangeConfirmPassword] = useState('')
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [authName, setAuthName] = useState('')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)

  const [transactions, setTransactions] = useState([])
  const [budgets, setBudgets] = useState([])

  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('Food')
  const [type, setType] = useState('expense')

  const [budgetCategory, setBudgetCategory] = useState('Food')
  const [budgetAmount, setBudgetAmount] = useState('')
  const [budgetLoading, setBudgetLoading] = useState(false)

  const [profileName, setProfileName] = useState(user?.name || '')

  const [showNotifications, setShowNotifications] = useState(false)
  const [showProfileMenu, setShowProfileMenu] = useState(false)

  const notificationStorageKey = `expenseEaseReadNotifications:${user?.email || 'guest'}`
  const [readNotificationIds, setReadNotificationIds] = useState([])
  const [notificationsLoadedFor, setNotificationsLoadedFor] = useState('')

  useEffect(() => {
    if (!token || !user?.email) {
      setReadNotificationIds([])
      setNotificationsLoadedFor('')
      return
    }

    try {
      const saved = JSON.parse(localStorage.getItem(notificationStorageKey) || '[]')
      setReadNotificationIds(Array.isArray(saved) ? saved : [])
    } catch {
      setReadNotificationIds([])
    }
    setNotificationsLoadedFor(user.email)
  }, [token, user?.email, notificationStorageKey])

  useEffect(() => {
    if (notificationsLoadedFor === user?.email && token) {
      localStorage.setItem(notificationStorageKey, JSON.stringify(readNotificationIds))
    }
  }, [readNotificationIds, notificationsLoadedFor, notificationStorageKey, token, user?.email])

  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()

  const monthName = now.toLocaleString('en-IN', {
    month: 'long'
  })

  const getHeaders = useCallback(() => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  }), [token])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const verifyToken = params.get('verifyToken')
    const reset = params.get('resetToken')

    if (verifyToken) {
      fetch(`${API_URL}/api/auth/verify-email/${encodeURIComponent(verifyToken)}`)
        .then(response => {
          if (!response.ok) {
            throw new Error('Verification link is invalid or expired.')
          }

          setAuthView('login')
          setAuthNotice('Your email has been verified successfully. You can now log in.')
          window.history.replaceState({}, document.title, window.location.pathname)
        })
        .catch(error => {
          setAuthView('login')
          setAuthError(error.message)
          window.history.replaceState({}, document.title, window.location.pathname)
        })
    } else if (params.get('verified') === 'success') {
      setAuthView('login')
      setAuthNotice('Your email has been verified successfully. You can now log in.')
      window.history.replaceState({}, document.title, window.location.pathname)
    }

    if (reset) {
      setResetToken(reset)
      setAuthView('reset')
      window.history.replaceState({}, document.title, window.location.pathname)
    }
  }, [])

  // SAVE LOGIN SESSION
  const saveSession = data => {
    localStorage.setItem('token', data.token)
    localStorage.setItem('user', JSON.stringify(data.user))

    setToken(data.token)
    setUser(data.user)
    setProfileName(data.user?.name || '')
  }

  // LOGOUT
  const logout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')

    setToken('')
    setUser(null)
    setTransactions([])
    setBudgets([])
    setPage('dashboard')
    setMessage('')

    setShowNotifications(false)
    setShowProfileMenu(false)
    setReadNotificationIds([])
    setNotificationsLoadedFor('')
  }

  // LOGIN AND REGISTER
  const handleAuth = async e => {
    e.preventDefault()
    setAuthError('')
    setAuthNotice('')
    setAuthLoading(true)

    try {
      const registering = authView === 'register'

      const response = await fetch(
        `${API_URL}/api/auth/${registering ? 'register' : 'login'}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            registering
              ? {
                  name: authName.trim(),
                  email: authEmail.trim(),
                  password: authPassword
                }
              : {
                  email: authEmail.trim(),
                  password: authPassword
                }
          )
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Authentication failed')
      }

      if (registering) {
        setAuthNotice(
          data.message ||
          'Account created. Check your Gmail inbox and verify your email before logging in.'
        )

        setAuthView('login')
        setIsRegister(false)
        setAuthPassword('')
      } else {
        saveSession(data)
      }
    } catch (error) {
      setAuthError(error.message || 'Unable to connect to the server.')
    } finally {
      setAuthLoading(false)
    }
  }

  // RESEND VERIFICATION EMAIL
  const resendVerification = async () => {
    setAuthError('')
    setAuthNotice('')

    try {
      const response = await fetch(
        `${API_URL}/api/auth/resend-verification`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: authEmail.trim() })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not resend verification email')
      }

      setAuthNotice(data.message)
    } catch (error) {
      setAuthError(error.message)
    }
  }

  // FORGOT PASSWORD
  const requestPasswordReset = async e => {
    e.preventDefault()
    setAuthError('')
    setAuthNotice('')
    setAuthLoading(true)

    try {
      const response = await fetch(
        `${API_URL}/api/auth/forgot-password`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: forgotEmail.trim() })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not request password reset')
      }

      setAuthNotice(data.message)
    } catch (error) {
      setAuthError(error.message)
    } finally {
      setAuthLoading(false)
    }
  }

  // RESET PASSWORD
  const submitPasswordReset = async e => {
    e.preventDefault()
    setAuthError('')
    setAuthNotice('')

    if (newPassword !== confirmPassword) {
      setAuthError('Passwords do not match.')
      return
    }

    setAuthLoading(true)

    try {
      const response = await fetch(
        `${API_URL}/api/auth/reset-password/${encodeURIComponent(resetToken)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ newPassword })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not reset password')
      }

      setAuthView('login')
      setNewPassword('')
      setConfirmPassword('')
      setResetToken('')
      setAuthNotice(data.message || 'Password reset successfully. You can now log in.')
    } catch (error) {
      setAuthError(error.message)
    } finally {
      setAuthLoading(false)
    }
  }

  // CHANGE PASSWORD
  const changePassword = async e => {
    e.preventDefault()
    setMessage('')

    if (changeNewPassword !== changeConfirmPassword) {
      setMessage('New passwords do not match.')
      return
    }

    setPasswordLoading(true)

    try {
      const response = await fetch(
        `${API_URL}/api/auth/change-password`,
        {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify({
            currentPassword: changeCurrentPassword,
            newPassword: changeNewPassword
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not change password')
      }

      setMessage(data.message || 'Password changed successfully.')
      setChangeCurrentPassword('')
      setChangeNewPassword('')
      setChangeConfirmPassword('')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setPasswordLoading(false)
    }
  }

  // FETCH TRANSACTIONS
  const fetchTransactions = useCallback(async () => {
    if (!token) return

    setLoading(true)

    try {
      const response = await fetch(
        `${API_URL}/api/transactions`,
        {
          headers: getHeaders()
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not load transactions')
      }

      setTransactions(Array.isArray(data) ? data : [])
    } catch (error) {
      setMessage(error.message)

      if (
        error.message.toLowerCase().includes('token') ||
        error.message.includes('Access denied')
      ) {
        logout()
      }
    } finally {
      setLoading(false)
    }
  }, [token, getHeaders])

  // FETCH BUDGETS
  const fetchBudgets = useCallback(async () => {
    if (!token) return

    try {
      const response = await fetch(
        `${API_URL}/api/budgets`,
        {
          headers: getHeaders()
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not load budgets')
      }

      setBudgets(Array.isArray(data) ? data : [])
    } catch (error) {
      setMessage(error.message)
    }
  }, [token, getHeaders])

  useEffect(() => {
    if (token) {
      fetchTransactions()
      fetchBudgets()
    }
  }, [token, fetchTransactions, fetchBudgets])

  // FINANCIAL CALCULATIONS
  const income = transactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0)

  const expenses = transactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0)

  const balance = income - expenses

  const monthlyTransactions = transactions.filter(t => {
    const date = new Date(t.date)

    return (
      date.getMonth() + 1 === currentMonth &&
      date.getFullYear() === currentYear
    )
  })

  const monthlyIncome = monthlyTransactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0)

  const monthlyExpenses = monthlyTransactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0)

  const categoryTotals = CATEGORIES.map(c => ({
    name: c,
    total: monthlyTransactions
      .filter(t => t.type === 'expense' && t.category === c)
      .reduce((sum, t) => sum + Number(t.amount || 0), 0)
  })).filter(c => c.total > 0)

  const maxCategoryTotal = Math.max(
    ...categoryTotals.map(c => c.total),
    1
  )

  // ADD TRANSACTION
  const addTransaction = async e => {
    e.preventDefault()
    setMessage('')

    try {
      const response = await fetch(
        `${API_URL}/api/transactions`,
        {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify({
            title,
            amount: Number(amount),
            category,
            type,
            date: new Date().toISOString().split('T')[0]
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not add transaction')
      }

      setTransactions(prev => [data, ...prev])
      setTitle('')
      setAmount('')
      setCategory('Food')
      setType('expense')
      setMessage('Transaction added successfully.')
    } catch (error) {
      setMessage(error.message)
    }
  }

  // DELETE TRANSACTION
  const deleteTransaction = async id => {
    if (!window.confirm('Are you sure you want to delete this transaction?')) {
      return
    }

    try {
      const response = await fetch(
        `${API_URL}/api/transactions/${id}`,
        {
          method: 'DELETE',
          headers: getHeaders()
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not delete transaction')
      }

      setTransactions(prev => prev.filter(t => t._id !== id))
      setMessage('Transaction deleted successfully.')
    } catch (error) {
      setMessage(error.message)
    }
  }

  // ADD OR UPDATE BUDGET
  const saveBudget = async e => {
    e.preventDefault()
    setMessage('')
    setBudgetLoading(true)

    try {
      const response = await fetch(
        `${API_URL}/api/budgets`,
        {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify({
            category: budgetCategory,
            amount: Number(budgetAmount),
            month: currentMonth,
            year: currentYear
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not save budget')
      }

      await fetchBudgets()
      setBudgetAmount('')
      setMessage('Budget saved successfully.')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setBudgetLoading(false)
    }
  }

  // DELETE BUDGET
  const deleteBudget = async id => {
    if (!window.confirm('Are you sure you want to delete this budget?')) {
      return
    }

    try {
      const response = await fetch(
        `${API_URL}/api/budgets/${id}`,
        {
          method: 'DELETE',
          headers: getHeaders()
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not delete budget')
      }

      setBudgets(prev => prev.filter(b => b._id !== id))
      setMessage('Budget deleted successfully.')
    } catch (error) {
      setMessage(error.message)
    }
  }

  // PROFILE NAME UPDATE
  const saveProfile = () => {
    const updatedUser = {
      ...user,
      name: profileName.trim()
    }

    localStorage.setItem('user', JSON.stringify(updatedUser))
    setUser(updatedUser)
    setMessage('Profile name updated successfully.')
  }

  // BUDGET SPENDING
  const getBudgetSpent = budget => {
    return monthlyTransactions
      .filter(t =>
        t.type === 'expense' &&
        t.category === budget.category
      )
      .reduce((sum, t) => sum + Number(t.amount || 0), 0)
  }

  // BUDGET NOTIFICATIONS (80% warning and exceeded alerts)
  const notifications = budgets
    .map(budget => {
      const limit = Number(budget.amount || 0)
      const spent = getBudgetSpent(budget)
      const percentage = limit > 0 ? (spent / limit) * 100 : 0

      if (!limit || percentage < 80) return null

      const status = percentage > 100 ? 'exceeded' : 'warning'
      const id = `${budget._id || budget.category}-${currentYear}-${currentMonth}-${status}`

      return {
        id,
        category: budget.category,
        limit,
        spent,
        percentage,
        status,
        excess: Math.max(spent - limit, 0)
      }
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'exceeded' ? -1 : 1
      return b.percentage - a.percentage
    })

  const unreadNotificationCount = notifications.filter(
    notification => !readNotificationIds.includes(notification.id)
  ).length

  const markNotificationAsRead = id => {
    setReadNotificationIds(previous =>
      previous.includes(id) ? previous : [...previous, id]
    )
  }

  const markAllNotificationsAsRead = () => {
    setReadNotificationIds(previous => [
      ...new Set([...previous, ...notifications.map(notification => notification.id)])
    ])
  }

  // AUTH SCREEN
  if (!token) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <h1 className="auth-logo">ExpenseEase</h1>

          {authError && (
            <div className="alert error-alert">{authError}</div>
          )}

          {authNotice && (
            <div className="alert success-alert">{authNotice}</div>
          )}

          {authView === 'login' && (
            <>
              <h2>Welcome Back</h2>
              <p className="auth-subtitle">Login to manage your finances.</p>

              <form className="standard-form" onSubmit={handleAuth}>
                <label>
                  Gmail Address
                  <input
                    type="email"
                    placeholder="Enter your Gmail address"
                    value={authEmail}
                    onChange={e => setAuthEmail(e.target.value)}
                    required
                  />
                </label>

                <label>
                  Password
                  <input
                    type="password"
                    placeholder="Enter your password"
                    value={authPassword}
                    onChange={e => setAuthPassword(e.target.value)}
                    required
                  />
                </label>

                <button
                  className="primary-button full-button"
                  type="submit"
                  disabled={authLoading}
                >
                  {authLoading ? 'Please wait...' : 'Login'}
                </button>
              </form>

              <div className="auth-extra-actions">
                <button
                  type="button"
                  onClick={() => {
                    setAuthView('forgot')
                    setAuthError('')
                    setAuthNotice('')
                  }}
                >
                  Forgot Password?
                </button>

                <button type="button" onClick={resendVerification}>
                  Resend Verification Email
                </button>
              </div>

              <p className="auth-switch">
                Don't have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthView('register')
                    setAuthError('')
                    setAuthNotice('')
                  }}
                >
                  Create Account
                </button>
              </p>
            </>
          )}

          {authView === 'register' && (
            <>
              <h2>Create Account</h2>
              <p className="auth-subtitle">Register using your Gmail address.</p>

              <form className="standard-form" onSubmit={handleAuth}>
                <label>
                  Full Name
                  <input
                    type="text"
                    placeholder="Enter your full name"
                    value={authName}
                    onChange={e => setAuthName(e.target.value)}
                    required
                  />
                </label>

                <label>
                  Gmail Address
                  <input
                    type="email"
                    placeholder="example@gmail.com"
                    value={authEmail}
                    onChange={e => setAuthEmail(e.target.value)}
                    required
                  />
                </label>

                <label>
                  Password
                  <input
                    type="password"
                    placeholder="Create a password"
                    minLength="6"
                    value={authPassword}
                    onChange={e => setAuthPassword(e.target.value)}
                    required
                  />
                </label>

                <button
                  className="primary-button full-button"
                  type="submit"
                  disabled={authLoading}
                >
                  {authLoading ? 'Creating Account...' : 'Register'}
                </button>
              </form>

              <p className="auth-switch">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthView('login')
                    setAuthError('')
                    setAuthNotice('')
                  }}
                >
                  Login
                </button>
              </p>
            </>
          )}

          {authView === 'forgot' && (
            <>
              <h2>Forgot Password</h2>
              <p className="auth-subtitle">
                Enter your registered Gmail address. We'll send you a password reset link.
              </p>

              <form className="standard-form" onSubmit={requestPasswordReset}>
                <label>
                  Gmail Address
                  <input
                    type="email"
                    placeholder="Enter your Gmail address"
                    value={forgotEmail}
                    onChange={e => setForgotEmail(e.target.value)}
                    required
                  />
                </label>

                <button
                  className="primary-button full-button"
                  type="submit"
                  disabled={authLoading}
                >
                  {authLoading ? 'Sending...' : 'Send Reset Link'}
                </button>
              </form>

              <p className="auth-switch">
                Remember your password?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthView('login')
                    setAuthError('')
                    setAuthNotice('')
                  }}
                >
                  Back to Login
                </button>
              </p>
            </>
          )}

          {authView === 'reset' && (
            <>
              <h2>Reset Password</h2>
              <p className="auth-subtitle">
                Create a new password for your account.
              </p>

              <form className="standard-form" onSubmit={submitPasswordReset}>
                <label>
                  New Password
                  <input
                    type="password"
                    minLength="6"
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    required
                  />
                </label>

                <label>
                  Confirm New Password
                  <input
                    type="password"
                    minLength="6"
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    required
                  />
                </label>

                <button
                  className="primary-button full-button"
                  type="submit"
                  disabled={authLoading}
                >
                  {authLoading ? 'Resetting...' : 'Reset Password'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    )
  }

  // MAIN APPLICATION
  return (
    <div className="app-container">

      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="logo">
  <img
    src="/expenseease-logo.svg"
    alt="ExpenseEase Logo"
    className="logo-icon"
  />
  <span>
  <span className="logo-expense">Expense</span><span className="logo-ease">Ease</span>
</span>
</div>

        <nav className="sidebar-nav">
          <button
            className={`nav-link ${page === 'dashboard' ? 'active' : ''}`}
            onClick={() => setPage('dashboard')}
          >
            <span className="nav-icon">▦</span>
            Dashboard
          </button>

          <button
            className={`nav-link ${page === 'transactions' ? 'active' : ''}`}
            onClick={() => setPage('transactions')}
          >
            <span className="nav-icon">↔</span>
            Transactions
          </button>

          <button
            className={`nav-link ${page === 'budget' ? 'active' : ''}`}
            onClick={() => setPage('budget')}
          >
            <span className="nav-icon">◷</span>
            Budget
          </button>

          <button
            className={`nav-link ${page === 'analytics' ? 'active' : ''}`}
            onClick={() => setPage('analytics')}
          >
            <span className="nav-icon">▥</span>
            Analytics
          </button>

          <button
            className={`nav-link ${page === 'settings' ? 'active' : ''}`}
            onClick={() => setPage('settings')}
          >
            <span className="nav-icon">⚙</span>
            Settings
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="profile">
            <div className="avatar">
              {(user?.name || 'U').charAt(0).toUpperCase()}
            </div>

            <div className="profile-copy">
              <h4>{user?.name || 'User'}</h4>
              <p>{user?.email}</p>
            </div>
          </div>

          <button className="logout-button" onClick={logout}>
            Logout
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">

        {/* TOP BAR */}
        <header className="topbar">
          <div>
            <h1>
              {page === 'dashboard' && 'Dashboard'}
              {page === 'transactions' && 'Transactions'}
              {page === 'budget' && 'Budget'}
              {page === 'analytics' && 'Analytics'}
              {page === 'settings' && 'Settings'}
            </h1>

            <p className="subtitle">
              Welcome back, {user?.name || 'User'}!
            </p>
          </div>

          <div className="topbar-actions">

            {/* NOTIFICATIONS */}
            <div className="notification-wrapper">
              <button
                className="notification-button"
                onClick={() => {
                  setShowNotifications(!showNotifications)
                  setShowProfileMenu(false)
                }}
                aria-label={`Notifications${unreadNotificationCount ? `, ${unreadNotificationCount} unread` : ''}`}
                aria-expanded={showNotifications}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                  <path d="M10 21h4" />
                </svg>
                {unreadNotificationCount > 0 && (
                  <span className="notification-badge">
                    {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="notification-dropdown">
                  <div className="notification-heading">
                    <div>
                      <h3>Notifications</h3>
                      <p>
                        {unreadNotificationCount
                          ? `${unreadNotificationCount} unread alert${unreadNotificationCount === 1 ? '' : 's'}`
                          : 'You are all caught up'}
                      </p>
                    </div>
                    {notifications.length > 0 && unreadNotificationCount > 0 && (
                      <button
                        className="mark-all-read"
                        type="button"
                        onClick={markAllNotificationsAsRead}
                      >
                        Mark All as Read
                      </button>
                    )}
                  </div>

                  {notifications.length > 0 ? (
                    <div className="notification-list">
                      {notifications.map(notification => {
                        const isRead = readNotificationIds.includes(notification.id)

                        return (
                          <button
                            type="button"
                            key={notification.id}
                            className={`notification-item ${notification.status} ${isRead ? 'read' : 'unread'}`}
                            onClick={() => markNotificationAsRead(notification.id)}
                          >
                            <span className="notification-indicator" />
                            <span className="notification-copy">
                              <strong>
                                {notification.status === 'exceeded'
                                  ? `${notification.category} budget exceeded`
                                  : `${notification.category} budget warning`}
                              </strong>
                              <span>
                                {notification.status === 'exceeded'
                                  ? `Spent ${money(notification.spent)} of ${money(notification.limit)}. You are over by ${money(notification.excess)}.`
                                  : `You have used ${Math.round(notification.percentage)}% of your ${money(notification.limit)} budget (${money(notification.spent)} spent).`}
                              </span>
                              <small>{isRead ? 'Read' : 'Tap to mark as read'}</small>
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="notification-empty">
                      <span className="notification-empty-icon">✓</span>
                      <strong>No budget alerts</strong>
                      <p>We'll let you know when a budget reaches 80% of its limit.</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* PROFILE MENU */}
            <div className="profile-menu-wrapper">
              <button
                className="profile-menu-button"
                onClick={() => {
                  setShowProfileMenu(!showProfileMenu)
                  setShowNotifications(false)
                }}
              >
                <span className="topbar-avatar">
                  {(user?.name || 'U').charAt(0).toUpperCase()}
                </span>

                <span className="profile-menu-name">
                  {user?.name || 'User'}
                </span>

                <span>⌄</span>
              </button>

              {showProfileMenu && (
                <div className="profile-dropdown">
                  <button
                    onClick={() => {
                      setPage('settings')
                      setShowProfileMenu(false)
                    }}
                  >
                    Account Settings
                  </button>

                  <button onClick={logout}>
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {message && (
          <div className="alert success-alert">
            {message}
            <button onClick={() => setMessage('')}>×</button>
          </div>
        )}

        {/* DASHBOARD */}
        {page === 'dashboard' && (
          <>
            <section className="summary-cards">

              <div className="stat-card">
                <p>Total Balance</p>
                <h2>{money(balance)}</h2>
                <span>Income minus expenses</span>
              </div>

              <div className="stat-card income-card">
                <p>Total Income</p>
                <h2>{money(income)}</h2>
                <span>All recorded income</span>
              </div>

              <div className="stat-card expense-card">
                <p>Total Expenses</p>
                <h2>{money(expenses)}</h2>
                <span>All recorded expenses</span>
              </div>

              <div className="stat-card">
                <p>This Month's Expenses</p>
                <h2>{money(monthlyExpenses)}</h2>
                <span>{monthName} {currentYear}</span>
              </div>

            </section>

            <section className="dashboard-grid">

              <TransactionForm
                title={title}
                setTitle={setTitle}
                amount={amount}
                setAmount={setAmount}
                type={type}
                setType={setType}
                category={category}
                setCategory={setCategory}
                onSubmit={addTransaction}
              />

              <div className="panel">
                <h2>Monthly Overview</h2>

                <p className="subtitle">
                  Your income and expenses for {monthName}
                </p>

                <div className="overview-item">
                  <span>Monthly Income</span>
                  <strong className="income">
                    {money(monthlyIncome)}
                  </strong>
                </div>

                <div className="overview-item">
                  <span>Monthly Expenses</span>
                  <strong className="expense">
                    {money(monthlyExpenses)}
                  </strong>
                </div>

                <div className="overview-item">
                  <span>Monthly Savings</span>
                  <strong>
                    {money(monthlyIncome - monthlyExpenses)}
                  </strong>
                </div>
              </div>
            </section>

            <section className="panel dashboard-budget-preview">
              <div className="panel-heading">
                <div>
                  <h2>Budget Overview</h2>
                  <p className="subtitle">
                    Track your monthly spending limits
                  </p>
                </div>

                <button
                  className="text-button"
                  onClick={() => setPage('budget')}
                >
                  View All
                </button>
              </div>

              {budgets.length ? (
                <div className="budget-preview-grid">
                  {budgets.slice(0, 3).map(budget => (
                    <BudgetCard
                      key={budget._id}
                      budget={budget}
                      spent={getBudgetSpent(budget)}
                      onDelete={deleteBudget}
                      compact
                    />
                  ))}
                </div>
              ) : (
                <p className="empty-state">
                  No budgets created yet.
                </p>
              )}
            </section>

            <section className="panel">
              <h2>Recent Transactions</h2>

              <p className="subtitle">
                Your latest financial activities
              </p>

              <TransactionList
                transactions={transactions.slice(0, 5)}
                loading={loading}
                onDelete={deleteTransaction}
              />
            </section>
          </>
        )}

        {/* TRANSACTIONS */}
        {page === 'transactions' && (
          <>
            <TransactionForm
              title={title}
              setTitle={setTitle}
              amount={amount}
              setAmount={setAmount}
              type={type}
              setType={setType}
              category={category}
              setCategory={setCategory}
              onSubmit={addTransaction}
            />

            <section className="panel">
              <h2>All Transactions</h2>

              <p className="subtitle">
                Manage your income and expenses
              </p>

              <TransactionList
                transactions={transactions}
                loading={loading}
                onDelete={deleteTransaction}
              />
            </section>
          </>
        )}

        {/* BUDGET */}
        {page === 'budget' && (
          <section className="budget-page">

            <div className="section-intro">
              <h2>Monthly Budget Planner</h2>
              <p className="subtitle">
                Set spending limits and monitor your expenses.
              </p>
            </div>

            <form className="budget-form panel" onSubmit={saveBudget}>
              <label>
                Category
                <select
                  value={budgetCategory}
                  onChange={e => setBudgetCategory(e.target.value)}
                >
                  {CATEGORIES.map(c => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>

              <label>
                Budget Amount (₹)
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  placeholder="Enter budget amount"
                  value={budgetAmount}
                  onChange={e => setBudgetAmount(e.target.value)}
                  required
                />
              </label>

              <button
                className="primary-button budget-submit"
                type="submit"
                disabled={budgetLoading}
              >
                {budgetLoading ? 'Saving...' : 'Save Budget'}
              </button>
            </form>

            <div className="budget-list-heading">
              <h2>Your Budgets</h2>
            </div>

            {budgets.length ? (
              <div className="budget-grid">
                {budgets.map(budget => (
                  <BudgetCard
                    key={budget._id}
                    budget={budget}
                    spent={getBudgetSpent(budget)}
                    onDelete={deleteBudget}
                  />
                ))}
              </div>
            ) : (
              <p className="empty-state">
                You haven't created any budgets yet.
              </p>
            )}
          </section>
        )}

        {/* ANALYTICS */}
        {page === 'analytics' && (
          <>
            <section className="summary-cards analytics-summary">

              <div className="stat-card income-card">
                <p>Monthly Income</p>
                <h2>{money(monthlyIncome)}</h2>
                <span>{monthName} {currentYear}</span>
              </div>

              <div className="stat-card expense-card">
                <p>Monthly Expenses</p>
                <h2>{money(monthlyExpenses)}</h2>
                <span>{monthName} {currentYear}</span>
              </div>

              <div className="stat-card">
                <p>Monthly Savings</p>
                <h2>{money(monthlyIncome - monthlyExpenses)}</h2>
                <span>Income minus expenses</span>
              </div>

            </section>

            <section className="analytics-grid">

              <div className="panel">
                <h2>Expenses by Category</h2>

                <p className="subtitle">
                  Breakdown of your spending this month
                </p>

                {categoryTotals.length ? (
                  <div className="category-chart">
                    {categoryTotals.map(item => (
                      <div
                        className="category-row"
                        key={item.name}
                      >
                        <div className="category-label">
                          <span>{item.name}</span>
                          <strong>{money(item.total)}</strong>
                        </div>

                        <div className="chart-track">
                          <div
                            className="chart-fill"
                            style={{
                              width: `${(item.total / maxCategoryTotal) * 100}%`
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="empty-state">
                    Add expense transactions to see your category breakdown.
                  </p>
                )}
              </div>

              <div className="panel">
                <h2>Income vs Expenses</h2>

                <p className="subtitle">
                  Current month comparison
                </p>

                <div className="comparison-chart">

                  <div className="comparison-column">
                    <div
                      className="comparison-bar income-bar"
                      style={{
                        height: `${
                          Math.max(monthlyIncome, monthlyExpenses)
                            ? Math.max(
                                8,
                                monthlyIncome /
                                Math.max(monthlyIncome, monthlyExpenses) * 170
                              )
                            : 8
                        }px`
                      }}
                    />

                    <strong>{money(monthlyIncome)}</strong>
                    <span>Income</span>
                  </div>

                  <div className="comparison-column">
                    <div
                      className="comparison-bar expense-bar"
                      style={{
                        height: `${
                          Math.max(monthlyIncome, monthlyExpenses)
                            ? Math.max(
                                8,
                                monthlyExpenses /
                                Math.max(monthlyIncome, monthlyExpenses) * 170
                              )
                            : 8
                        }px`
                      }}
                    />

                    <strong>{money(monthlyExpenses)}</strong>
                    <span>Expenses</span>
                  </div>

                </div>
              </div>
            </section>

            <section className="panel">
              <h2>Recent Activity</h2>

              <p className="subtitle">
                Latest transactions across your account
              </p>

              <TransactionList
                transactions={transactions.slice(0, 8)}
                loading={loading}
                onDelete={deleteTransaction}
              />
            </section>
          </>
        )}

        {/* SETTINGS */}
        {page === 'settings' && (
          <section className="panel settings-panel">

            <h2>Account Settings</h2>

            <p className="subtitle">
              Update the display name shown in your ExpenseEase sidebar.
            </p>

            <form
              className="settings-form"
              onSubmit={e => {
                e.preventDefault()
                saveProfile()
              }}
            >
              <label>
                Full Name
                <input
                  value={profileName}
                  onChange={e => setProfileName(e.target.value)}
                  required
                />
              </label>

              <label>
                Email Address
                <input
                  value={user?.email || ''}
                  readOnly
                />
              </label>

              <button
                className="primary-button"
                type="submit"
              >
                Save Changes
              </button>
            </form>

            <div className="password-settings">
              <h2>Change Password</h2>

              <p className="subtitle">
                Update the password for your ExpenseEase account.
              </p>

              <form
                className="settings-form"
                onSubmit={changePassword}
              >
                <label>
                  Current Password
                  <input
                    type="password"
                    value={changeCurrentPassword}
                    onChange={e => setChangeCurrentPassword(e.target.value)}
                    required
                  />
                </label>

                <label>
                  New Password
                  <input
                    type="password"
                    minLength="6"
                    value={changeNewPassword}
                    onChange={e => setChangeNewPassword(e.target.value)}
                    required
                  />
                </label>

                <label>
                  Confirm New Password
                  <input
                    type="password"
                    minLength="6"
                    value={changeConfirmPassword}
                    onChange={e => setChangeConfirmPassword(e.target.value)}
                    required
                  />
                </label>

                <button
                  className="primary-button"
                  type="submit"
                  disabled={passwordLoading}
                >
                  {passwordLoading ? 'Updating...' : 'Change Password'}
                </button>
              </form>
            </div>

            <button
              className="danger-outline"
              onClick={logout}
            >
              Logout from this account
            </button>
          </section>
        )}

        <footer>
          © {currentYear} ExpenseEase. Manage your money smarter.
        </footer>

      </main>
    </div>
  )
}

// TRANSACTION FORM
function TransactionForm({
  title,
  setTitle,
  amount,
  setAmount,
  type,
  setType,
  category,
  setCategory,
  onSubmit
}) {
  return (
    <div className="panel add-panel">
      <h2>Add Transaction</h2>

      <p className="subtitle">
        Record your income or expenses
      </p>

      <form
        className="standard-form"
        onSubmit={onSubmit}
      >
        <label>
          Transaction Type
          <select
            value={type}
            onChange={e => setType(e.target.value)}
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
        </label>

        <label>
          Description
          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="e.g. Grocery Shopping"
            required
          />
        </label>

        <label>
          Amount (₹)
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="Enter amount"
            required
          />
        </label>

        <label>
          Category
          <select
            value={category}
            onChange={e => setCategory(e.target.value)}
          >
            {CATEGORIES.map(c => (
              <option key={c}>{c}</option>
            ))}

            <option>Income</option>
          </select>
        </label>

        <button
          className="primary-button full-button"
          type="submit"
        >
          + Add Transaction
        </button>
      </form>
    </div>
  )
}

// TRANSACTION LIST
function TransactionList({
  transactions,
  loading,
  onDelete
}) {
  if (loading) {
    return (
      <p className="empty-state">
        Loading transactions...
      </p>
    )
  }

  if (!transactions.length) {
    return (
      <p className="empty-state">
        No transactions yet.
      </p>
    )
  }

  return (
    <div className="transaction-list">
      {transactions.map(t => (
        <div
          className="transaction-row"
          key={t._id}
        >
          <div
            className={`transaction-symbol ${
              t.type === 'income'
                ? 'symbol-income'
                : 'symbol-expense'
            }`}
          >
            {t.type === 'income' ? '↙' : '↗'}
          </div>

          <div className="transaction-info">
            <h4>{t.title}</h4>
            <p>{t.category} · {t.date}</p>
          </div>

          <div className="transaction-actions">
            <strong className={t.type}>
              {t.type === 'income' ? '+' : '-'}
              {money(t.amount)}
            </strong>

            <button
              className="delete-text"
              onClick={() => onDelete(t._id)}
            >
              Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

// BUDGET CARD
function BudgetCard({
  budget,
  spent,
  onDelete,
  compact = false
}) {
  const limit = Number(budget.amount || 0)

  const percent = limit > 0
    ? (spent / limit) * 100
    : 0

  const exceeded = spent > limit

  return (
    <div
      className={`budget-card ${
        compact ? 'compact-budget-card' : ''
      }`}
    >
      <div className="budget-card-top">
        <div>
          <h3>{budget.category}</h3>

          <p>
            {money(spent)} spent of {money(limit)}
          </p>
        </div>

        <button
          className="delete-budget"
          onClick={() => onDelete(budget._id)}
        >
          Delete
        </button>
      </div>

      <div className="progress-track">
        <div
          className={`progress-fill ${
            exceeded ? 'over-budget' : ''
          }`}
          style={{
            width: `${Math.min(percent, 100)}%`
          }}
        />
      </div>

      <p
        className={`budget-status ${
          exceeded ? 'over-text' : ''
        }`}
      >
        {exceeded
          ? `Budget exceeded by ${money(spent - limit)}`
          : `${Math.round(percent)}% of budget used`}
      </p>
    </div>
  )
}

export default App