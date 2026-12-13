import { useEffect, useState, type ReactNode } from 'react';
import {
  Alert,
  Box,
  BottomNavigation,
  BottomNavigationAction,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Snackbar,
  Tooltip,
  Typography,
} from '@mui/material';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined';
import type { Wallet, WalletInput } from '@/types/finance';
import { authTokenKey, api } from '@/services/api';
import { LoginPage } from '@/features/auth/LoginPage';
import { FinancePage } from '@/features/finance/FinancePage';
import { SettingsPage } from '@/features/finance/SettingsPage';
import { PlanningPage } from '@/features/finance/PlanningPage';
import { WalletFormDialog } from '@/features/finance/WalletFormDialog';
import { BalanceUpdateDialog } from '@/features/finance/BalanceUpdateDialog';
import { WalletDetailsDrawer } from '@/features/finance/WalletDetailsDrawer';
import { WithdrawalCheckDialog } from '@/features/finance/WithdrawalCheckDialog';
import { useFinanceData } from '@/features/finance/useFinanceData';
import { walletPlanningUpdate } from '@/utils/planning';

type AppTab = 'home' | 'wallets' | 'planning' | 'settings';

const navigationItems: { value: AppTab; label: string; icon: ReactNode }[] = [
  { value: 'home', label: 'ראשי', icon: <HomeOutlinedIcon /> },
  { value: 'wallets', label: 'קופות', icon: <AccountBalanceWalletOutlinedIcon /> },
  { value: 'planning', label: 'תכנון', icon: <TimelineOutlinedIcon /> },
  { value: 'settings', label: 'הגדרות', icon: <SettingsOutlinedIcon /> },
];

function FinanceApp({ onLogout }: { onLogout: () => void }) {
  const {
    wallets,
    history,
    settings,
    loading,
    hasLoaded,
    saving,
    error,
    refresh,
    saveWallet,
    removeWallet,
    saveSettings,
    savePlanning,
    setError,
  } = useFinanceData();
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [formOpen, setFormOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [selectedWallet, setSelectedWallet] = useState<Wallet | null>(null);
  const [balanceWallet, setBalanceWallet] = useState<Wallet | null>(null);
  const [withdrawalCheckOpen, setWithdrawalCheckOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  function openCreateForm() {
    setError(null);
    setEditingWallet(null);
    setFormOpen(true);
  }

  function openEditForm(wallet: Wallet) {
    setError(null);
    setSelectedWallet(null);
    setEditingWallet(wallet);
    setFormOpen(true);
  }

  function openBalanceDialog(wallet: Wallet) {
    setSelectedWallet(null);
    setBalanceWallet(wallet);
  }

  async function handleSaveWallet(input: WalletInput, wallet?: Wallet, annualReturn?: number): Promise<boolean> {
    let planningSaved = false;
    let planning;
    try {
      planning = wallet ? walletPlanningUpdate(settings.planning, wallet, input.monthlyContribution, annualReturn) : undefined;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'נתוני ההפקדה אינם תקינים.');
      return false;
    }
    if (planning) {
      planningSaved = await savePlanning(planning);
      if (!planningSaved) return false;
    }
    const saved = await saveWallet(input, wallet);
    if (!saved && planningSaved) setError('נתוני התכנון נשמרו, אך פרטי הקופה לא נשמרו. אפשר לנסות שוב.');
    if (saved) setNotice(wallet ? 'פרטי הקופה עודכנו.' : 'הקופה נוספה.');
    return saved;
  }

  async function handleSaveBalance(balance: number): Promise<boolean> {
    if (!balanceWallet) return false;
    const currentWallet = wallets.find((wallet) => wallet.id === balanceWallet.id);
    if (!currentWallet) return false;
    const input: WalletInput = {
      name: currentWallet.name,
      type: currentWallet.type,
      customType: currentWallet.customType,
      balance,
      owner: currentWallet.owner,
      liquidity: currentWallet.liquidity,
      liquidityDate: currentWallet.liquidityDate,
      company: currentWallet.company,
      track: currentWallet.track,
      monthlyContribution: currentWallet.monthlyContribution,
      managementFeeFromBalance: currentWallet.managementFeeFromBalance,
      managementFeeFromDeposit: currentWallet.managementFeeFromDeposit,
      notes: currentWallet.notes,
    };
    const saved = await saveWallet(input, currentWallet);
    if (saved) setNotice('הסכום עודכן וההיסטוריה נשמרה.');
    return saved;
  }

  async function handleDeleteWallet(wallet: Wallet): Promise<boolean> {
    const deleted = await removeWallet(wallet.id);
    if (deleted) setNotice('הקופה נמחקה.');
    return deleted;
  }

  async function handleSaveSettings(input: Parameters<typeof saveSettings>[0]): Promise<boolean> {
    return saveSettings(input);
  }

  return (
    <Box className="app-shell">
      <header className="app-header">
        <Box className="app-header__brand">
          <Box className="brand-mark" aria-hidden="true"><AccountBalanceWalletOutlinedIcon /></Box>
          <Box>
            <Typography className="brand-name" component="div">הכסף שלנו</Typography>
            <Typography className="brand-caption" component="div">תמונת מצב זוגית</Typography>
          </Box>
        </Box>
        <Box component="nav" className="desktop-navigation" aria-label="ניווט ראשי">
          {navigationItems.map((item) => (
            <Button
              key={item.value}
              className={activeTab === item.value ? 'desktop-navigation__item is-active' : 'desktop-navigation__item'}
              startIcon={item.icon}
              onClick={() => setActiveTab(item.value)}
              aria-current={activeTab === item.value ? 'page' : undefined}
            >
              {item.label}
            </Button>
          ))}
        </Box>
        <Box className="app-header__status" aria-label={loading ? 'טוען נתונים' : 'הנתונים מעודכנים'}>
          <span className={loading ? 'status-dot is-loading' : 'status-dot'} />
          <span>{loading ? 'טוען' : 'מעודכן'}</span>
          <Tooltip title="יציאה מהחשבון">
            <IconButton aria-label="יציאה מהחשבון" size="small" onClick={() => setLogoutDialogOpen(true)}>
              <LogoutOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </header>

      <main className="app-main">
        {error && (
          <Alert
            severity="error"
            className="app-error"
            action={(
              <Box className="error-actions">
                <Button color="inherit" size="small" onClick={() => void refresh()}>ניסיון חוזר</Button>
                <IconButton aria-label="סגירת הודעת שגיאה" color="inherit" size="small" onClick={() => setError(null)}>
                  <CloseOutlinedIcon />
                </IconButton>
              </Box>
            )}
          >
            {error}
          </Alert>
        )}

        {activeTab === 'settings' ? (
          <SettingsPage settings={settings} saving={saving} onSave={handleSaveSettings} />
        ) : activeTab === 'planning' ? (
          hasLoaded ? <PlanningPage wallets={wallets} settings={settings} saving={saving} onSave={savePlanning} /> : (
            <Box className="loading-state" role="status">{loading ? 'טוען נתונים' : 'לא הצלחנו לטעון את הנתונים.'}</Box>
          )
        ) : (
          <FinancePage
            wallets={wallets}
            settings={settings}
            loading={loading}
            hasLoaded={hasLoaded}
            isHome={activeTab === 'home'}
            onAdd={openCreateForm}
            onOpen={setSelectedWallet}
            onEdit={openEditForm}
            onQuickBalance={openBalanceDialog}
            onDelete={handleDeleteWallet}
            deleting={saving}
            onCheckWithdrawal={() => setWithdrawalCheckOpen(true)}
          />
        )}
      </main>

      <BottomNavigation
        className="mobile-navigation"
        value={activeTab}
        onChange={(_event, value: AppTab) => setActiveTab(value)}
        showLabels
        component="nav"
        aria-label="ניווט ראשי"
      >
        {navigationItems.map((item) => (
          <BottomNavigationAction key={item.value} value={item.value} label={item.label} icon={item.icon} />
        ))}
      </BottomNavigation>

      {formOpen && (
        <WalletFormDialog
          key={editingWallet?.id ?? 'new-wallet'}
          open={formOpen}
          wallet={editingWallet}
          partnerOneName={settings.partnerOneName}
          partnerTwoName={settings.partnerTwoName}
          annualReturn={editingWallet ? settings.planning?.wallets?.[editingWallet.id]?.annualReturn : undefined}
          monthlyContribution={editingWallet ? settings.planning?.wallets?.[editingWallet.id]?.monthlyContribution ?? editingWallet.monthlyContribution : undefined}
          saveError={error}
          saving={saving}
          onClose={() => { setFormOpen(false); setEditingWallet(null); }}
          onSubmit={handleSaveWallet}
        />
      )}
      <BalanceUpdateDialog
        wallet={balanceWallet}
        currency={settings.currency}
        saving={saving}
        onClose={() => setBalanceWallet(null)}
        onSubmit={handleSaveBalance}
      />
      <WalletDetailsDrawer
        wallet={selectedWallet}
        history={history}
        settings={settings}
        saving={saving}
        onClose={() => setSelectedWallet(null)}
        onEdit={openEditForm}
        onQuickBalance={openBalanceDialog}
        onDelete={handleDeleteWallet}
      />
      <WithdrawalCheckDialog
        open={withdrawalCheckOpen}
        wallets={wallets}
        settings={settings}
        currency={settings.currency}
        onClose={() => setWithdrawalCheckOpen(false)}
      />
      <Dialog
        open={logoutDialogOpen}
        onClose={() => setLogoutDialogOpen(false)}
        dir="rtl"
        aria-labelledby="logout-dialog-title"
      >
        <DialogTitle id="logout-dialog-title">האם ברצונך להתנתק?</DialogTitle>
        <DialogContent>היציאה מהחשבון תעביר אותך למסך ההתחברות.</DialogContent>
        <DialogActions>
          <Button onClick={() => setLogoutDialogOpen(false)}>ביטול</Button>
          <Button color="error" variant="contained" onClick={onLogout}>התנתקות</Button>
        </DialogActions>
      </Dialog>
      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={3200}
        onClose={() => setNotice(null)}
        message={notice}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        className="app-snackbar"
      />
    </Box>
  );
}

export default function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;
    const handleUnauthorized = () => {
      if (active) setAuthenticated(false);
    };

    window.addEventListener('couple-finance:unauthorized', handleUnauthorized);
    const token = localStorage.getItem(authTokenKey);

    if (!token) {
      setCheckingSession(false);
    } else {
      void api.get('/auth/session')
        .then(() => { if (active) setAuthenticated(true); })
        .catch((error: unknown) => {
          if (!active) return;
          if (error instanceof Error && 'response' in error) {
            const response = (error as { response?: { status?: number } }).response;
            if (response?.status === 401) localStorage.removeItem(authTokenKey);
            setAuthenticated(response?.status !== 401);
          } else {
            setAuthenticated(true);
          }
        })
        .finally(() => { if (active) setCheckingSession(false); });
    }

    return () => {
      active = false;
      window.removeEventListener('couple-finance:unauthorized', handleUnauthorized);
    };
  }, []);

  if (checkingSession) {
    return <Box className="auth-loading" role="status" aria-label="בודק התחברות"><CircularProgress size={30} /></Box>;
  }

  if (!authenticated) {
    return <LoginPage onAuthenticated={() => setAuthenticated(true)} />;
  }

  return (
    <FinanceApp onLogout={() => {
      localStorage.removeItem(authTokenKey);
      setAuthenticated(false);
    }} />
  );
}
