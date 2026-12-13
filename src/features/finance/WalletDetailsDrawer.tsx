import { useState } from 'react';
import {
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import type { AppSettings, Wallet, WalletHistory } from '@/types/finance';
import { walletLiquidityLabels, walletTypeLabels } from '@/constants/walletTypes';
import { formatDate, formatDateTime, formatMoney } from '@/utils/format';
import { getOwnerLabel, getWalletDisplayName } from '@/utils/wallet';
import { WalletIcon } from './WalletIcon';
import { WalletDeleteDialog } from './WalletDeleteDialog';

interface WalletDetailsDrawerProps {
  wallet: Wallet | null;
  history: WalletHistory[];
  settings: AppSettings;
  saving: boolean;
  onClose: () => void;
  onEdit: (wallet: Wallet) => void;
  onQuickBalance: (wallet: Wallet) => void;
  onDelete: (wallet: Wallet) => Promise<boolean>;
}

export function WalletDetailsDrawer({
  wallet,
  history,
  settings,
  saving,
  onClose,
  onEdit,
  onQuickBalance,
  onDelete,
}: WalletDetailsDrawerProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('sm'));
  const typeLabel = wallet?.type === 'other' && wallet.customType
    ? wallet.customType
    : wallet ? walletTypeLabels[wallet.type] : '';
  const displayName = wallet ? getWalletDisplayName(wallet, settings) : '';
  const entries = history
    .filter((entry) => entry.walletId === wallet?.id)
    .sort((first, second) => second.updatedAt.localeCompare(first.updatedAt));

  async function handleDelete() {
    if (!wallet) return;
    if (await onDelete(wallet)) {
      setConfirmDelete(false);
      onClose();
    }
  }

  return (
    <>
      <Drawer
        anchor={mobile ? 'bottom' : 'left'}
        open={Boolean(wallet)}
        onClose={onClose}
        PaperProps={{ className: 'wallet-details-drawer', dir: 'rtl' }}
      >
        {wallet && (
          <Box className="wallet-details">
            <Stack direction="row" justifyContent="space-between" alignItems="center" gap={2}>
              <Box className="wallet-details__heading">
                <Box className="wallet-card__icon"><WalletIcon type={wallet.type} /></Box>
                <Box minWidth={0}>
                  <Typography variant="h5" component="h2">{displayName}</Typography>
                  {wallet.name.trim() && <Typography color="text.secondary">{typeLabel}</Typography>}
                </Box>
              </Box>
              <IconButton aria-label="סגירה" onClick={onClose}><CloseOutlinedIcon /></IconButton>
            </Stack>

            <Box className="wallet-details__balance">
              <Typography variant="body2" color="text.secondary">הסכום הנוכחי</Typography>
              <Typography variant="h3" dir="ltr">{formatMoney(wallet.balance, settings.currency)}</Typography>
              <Typography variant="body2" color="text.secondary">עודכן {formatDate(wallet.updatedAt)}</Typography>
            </Box>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <Button variant="contained" onClick={() => onQuickBalance(wallet)} disabled={saving}>עדכון סכום</Button>
              <Button variant="outlined" startIcon={<EditOutlinedIcon />} onClick={() => onEdit(wallet)}>עריכת פרטים</Button>
            </Stack>

            <Divider />
            <Stack spacing={1.5} className="wallet-details__fields">
              <Detail label="בעלות" value={getOwnerLabel(wallet.owner, settings)} />
              <Detail label="נזילות" value={wallet.type === 'pensionFund' ? walletLiquidityLabels.other : wallet.liquidity ? walletLiquidityLabels[wallet.liquidity] : 'לא הוגדרה'} />
              <Detail label="שם חברה / גוף מנהל" value={wallet.company || 'לא הוגדר'} />
              <Detail label="מסלול" value={wallet.track || 'לא הוגדר'} />
              <Detail label="הפקדה חודשית" value={(settings.planning?.wallets?.[wallet.id]?.monthlyContribution ?? wallet.monthlyContribution) === undefined ? 'לא הוגדרה' : formatMoney(settings.planning?.wallets?.[wallet.id]?.monthlyContribution ?? wallet.monthlyContribution ?? 0, settings.currency)} />
              <Detail label="דמי ניהול מצבירה לשנה" value={formatFee(wallet.managementFeeFromBalance)} />
              <Detail label="דמי ניהול מהפקדה" value={formatFee(wallet.managementFeeFromDeposit)} />
              {wallet.notes && <Detail label="הערות" value={wallet.notes} />}
              <Detail label="נוספה למערכת" value={formatDate(wallet.createdAt)} />
            </Stack>

            <Divider />
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                <HistoryOutlinedIcon color="action" />
                <Typography variant="h6" component="h3">היסטוריית סכומים</Typography>
              </Stack>
              {entries.length === 0 ? (
                <Typography color="text.secondary">עדיין אין עדכוני סכום לקופה הזו.</Typography>
              ) : (
                <Stack component="ol" className="history-list" spacing={0}>
                  {entries.map((entry) => (
                    <li key={entry.id} className="history-list__item">
                      <Box>
                        <Typography fontWeight={700} dir="ltr">{formatMoney(entry.newBalance, settings.currency)}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          לפני העדכון: {formatMoney(entry.previousBalance, settings.currency)}
                        </Typography>
                      </Box>
                      <Typography variant="caption" color="text.secondary">{formatDateTime(entry.updatedAt)}</Typography>
                    </li>
                  ))}
                </Stack>
              )}
            </Box>

            <Button
              color="error"
              startIcon={<DeleteOutlineOutlinedIcon />}
              onClick={() => setConfirmDelete(true)}
              className="wallet-details__delete"
            >
              מחיקת קופה
            </Button>
          </Box>
        )}
      </Drawer>

      <WalletDeleteDialog
        wallet={wallet}
        displayName={displayName}
        open={confirmDelete}
        deleting={saving}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <Stack direction="row" justifyContent="space-between" gap={2}>
      <Typography color="text.secondary">{label}</Typography>
      <Typography textAlign="left" sx={{ overflowWrap: 'anywhere' }}>{value}</Typography>
    </Stack>
  );
}

function formatFee(value: number | undefined): string {
  if (value === undefined) return 'לא הוגדרו';
  return `${new Intl.NumberFormat('he-IL', { maximumFractionDigits: 20 }).format(value)}%`;
}