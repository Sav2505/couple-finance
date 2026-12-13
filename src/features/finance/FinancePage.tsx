import { Box, Button, CircularProgress, Skeleton, Stack, Typography } from '@mui/material';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import SavingsOutlinedIcon from '@mui/icons-material/SavingsOutlined';
import type { AppSettings, Wallet } from '@/types/finance';
import { formatMoney } from '@/utils/format';
import { WalletCard } from './WalletCard';

interface FinancePageProps {
  wallets: Wallet[];
  settings: AppSettings;
  loading: boolean;
  hasLoaded: boolean;
  isHome: boolean;
  onAdd: () => void;
  onOpen: (wallet: Wallet) => void;
  onEdit: (wallet: Wallet) => void;
  onQuickBalance: (wallet: Wallet) => void;
  onDelete: (wallet: Wallet) => Promise<boolean>;
  deleting: boolean;
  onCheckWithdrawal: () => void;
}

export function FinancePage({
  wallets,
  settings,
  loading,
  hasLoaded,
  isHome,
  onAdd,
  onOpen,
  onEdit,
  onQuickBalance,
  onDelete,
  deleting,
  onCheckWithdrawal,
}: FinancePageProps) {
  const regularWallets = wallets.filter((wallet) => wallet.type !== 'pensionFund');
  const pensionWallets = wallets.filter((wallet) => wallet.type === 'pensionFund');
  const total = regularWallets.reduce((sum, wallet) => sum + wallet.balance, 0);

  if (!hasLoaded) {
    return (
      <Box className="page-content finance-loading" role={loading ? 'status' : undefined} aria-label={loading ? 'טוען נתונים' : undefined}>
        {loading ? (
          <>
            {isHome ? (
              <Box className="summary-panel finance-loading__summary" aria-hidden="true">
                <Typography className="summary-panel__eyebrow">תמונת מצב משותפת</Typography>
                <Typography className="summary-panel__title" component="h1">מכינים את תמונת המצב</Typography>
                <Skeleton variant="rounded" width="48%" height={48} />
                <Skeleton variant="rounded" width="28%" height={14} />
              </Box>
            ) : (
              <Box className="page-heading">
                <Typography variant="h1" component="h1">הקופות שלנו</Typography>
                <Typography color="text.secondary">טוענים את הנתונים העדכניים.</Typography>
              </Box>
            )}
            {isHome && (
              <Box className="section-heading" aria-hidden="true">
                <Box>
                  <Typography variant="h2" component="h2">הקופות שלנו</Typography>
                  <Typography color="text.secondary">היתרות העדכניות שלכם</Typography>
                </Box>
              </Box>
            )}
            <Stack spacing={1.25} className="finance-loading__wallets" aria-hidden="true">
              {Array.from({ length: 2 }, (_, index) => (
                <Box className="finance-loading__wallet" key={index}>
                  <Skeleton variant="rounded" width={44} height={44} />
                  <Box className="finance-loading__wallet-copy">
                    <Skeleton variant="text" width="42%" height={24} />
                    <Skeleton variant="text" width="27%" height={18} />
                  </Box>
                  <Skeleton variant="rounded" width="18%" height={22} />
                </Box>
              ))}
            </Stack>
          </>
        ) : (
          <Box className="loading-state">
            <Typography color="text.secondary">לא הצלחנו לטעון את הקופות. אפשר לנסות שוב.</Typography>
          </Box>
        )}
      </Box>
    );
  }

  return (
    <Box className="page-content">
      {isHome ? (
        <Box className="summary-panel">
          <Typography className="summary-panel__eyebrow">תמונת מצב משותפת</Typography>
          <Typography className="summary-panel__title" component="h1">סך כל הכסף שלנו</Typography>
          <Typography className="summary-panel__total" dir="ltr">{formatMoney(total, settings.currency)}</Typography>
          <Typography className="summary-panel__caption">
            {regularWallets.length === 1 ? 'קופה אחת רשומה' : `${regularWallets.length} קופות רשומות`}
            {pensionWallets.length > 0 && ' · לא כולל קרנות פנסיה'}
          </Typography>
          {wallets.length > 0 && (
            <Button
              className="summary-panel__action"
              variant="outlined"
              color="inherit"
              startIcon={<SavingsOutlinedIcon />}
              onClick={onCheckWithdrawal}
            >
              בדיקת משיכת סכום
            </Button>
          )}
        </Box>
      ) : (
        <Box className="page-heading page-heading--row">
          <Box>
            <Typography variant="h1" component="h1">הקופות שלנו</Typography>
            <Typography color="text.secondary">כל החשבונות והחסכונות במקום אחד.</Typography>
          </Box>
          <Button variant="contained" startIcon={<AddOutlinedIcon />} onClick={onAdd}>הוספת קופה</Button>
        </Box>
      )}

      {isHome && wallets.length > 0 && <Box className="section-heading">
        <Box>
          <Typography variant="h2" component="h2">הקופות שלנו</Typography>
          <Typography color="text.secondary">היתרות העדכניות שלכם</Typography>
        </Box>
        <Button className="section-heading__add" variant="outlined" startIcon={<AddOutlinedIcon />} onClick={onAdd}>
          הוספת קופה
        </Button>
      </Box>}

      {loading && !hasLoaded ? (
        <Box className="loading-state" role="status" aria-label="טוען נתונים"><CircularProgress size={30} /></Box>
      ) : !hasLoaded ? (
        <Box className="loading-state">
          <Typography color="text.secondary">לא הצלחנו לטעון את הקופות. אפשר לנסות שוב.</Typography>
        </Box>
      ) : wallets.length === 0 ? (
        <Box className="empty-state">
          <Box className="empty-state__icon"><AccountBalanceWalletOutlinedIcon /></Box>
          <Typography variant="h2" component="h2">מתחילים עם קופה ראשונה</Typography>
          <Typography color="text.secondary">הוסיפו חשבון או חיסכון כדי לראות את תמונת המצב המשותפת.</Typography>
          <Button variant="contained" startIcon={<AddOutlinedIcon />} onClick={onAdd}>הוספת קופה ראשונה</Button>
        </Box>
      ) : (
        <>
          {regularWallets.length > 0 && (
            <Stack spacing={1.25} className="wallet-list">
              {regularWallets.map((wallet) => (
                <WalletCard
                  key={wallet.id}
                  wallet={wallet}
                  settings={settings}
                  onOpen={onOpen}
                  onEdit={onEdit}
                  onQuickBalance={onQuickBalance}
                  onDelete={onDelete}
                  deleting={deleting}
                />
              ))}
            </Stack>
          )}
          {pensionWallets.length > 0 && (
            <Box className="pension-section">
              <Box className="section-heading">
                <Box>
                  <Typography variant="h2" component="h2">קרנות פנסיה</Typography>
                  <Typography color="text.secondary">נכסים פנסיוניים, לא נכללים בסכום הכספי הכולל</Typography>
                </Box>
              </Box>
              <Stack spacing={1.25} className="wallet-list">
                {pensionWallets.map((wallet) => (
                  <WalletCard
                    key={wallet.id}
                    wallet={wallet}
                    settings={settings}
                    onOpen={onOpen}
                    onEdit={onEdit}
                    onQuickBalance={onQuickBalance}
                    onDelete={onDelete}
                    deleting={deleting}
                  />
                ))}
              </Stack>
            </Box>
          )}
        </>
      )}
    </Box>
  );
}