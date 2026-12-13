import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { heIL } from '@mui/x-date-pickers/locales';
import dayjs, { type Dayjs } from 'dayjs';
import 'dayjs/locale/he';
import type { AppSettings, Wallet } from '@/types/finance';
import { formatMoney } from '@/utils/format';
import { calculateWithdrawal } from '@/utils/withdrawal';
import { getWalletDisplayName, getWalletLiquidityLabel } from '@/utils/wallet';

interface WithdrawalCheckDialogProps {
  open: boolean;
  wallets: Wallet[];
  settings: AppSettings;
  currency: string;
  onClose: () => void;
}

export function WithdrawalCheckDialog({ open, wallets, settings, currency, onClose }: WithdrawalCheckDialogProps) {
  const [amountInput, setAmountInput] = useState('');
  const [withdrawalWhen, setWithdrawalWhen] = useState('');
  const [customDate, setCustomDate] = useState<Dayjs | null>(null);
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('sm'));
  const requestedAmount = amountInput.trim() ? Number(amountInput) : 0;
  const isValidAmount = Number.isFinite(requestedAmount) && requestedAmount >= 0.01 && Math.abs(requestedAmount * 100 - Math.round(requestedAmount * 100)) < 1e-7;
  const today = dayjs().startOf('day');
  const withdrawalDate = withdrawalWhen === 'today' ? today
    : withdrawalWhen === 'week' ? today.add(1, 'week')
      : withdrawalWhen === 'month' ? today.add(1, 'month')
        : withdrawalWhen === 'year' ? today.add(1, 'year')
          : withdrawalWhen === 'date' ? customDate : null;
  const isValidDate = withdrawalWhen !== 'date'
    || Boolean(customDate?.isValid() && !customDate.startOf('day').isBefore(today));
  const plan = isValidAmount && isValidDate
    ? calculateWithdrawal(requestedAmount, wallets, withdrawalDate?.toDate()) : null;

  function resetAndClose() {
    setAmountInput('');
    setWithdrawalWhen('');
    setCustomDate(null);
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={resetAndClose}
      fullScreen={mobile}
      fullWidth
      maxWidth="sm"
      aria-labelledby="withdrawal-check-title"
    >
      <DialogTitle id="withdrawal-check-title">בדיקת משיכת סכום</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            autoFocus={!mobile}
            label="כמה רוצים למשוך?"
            type="number"
            value={amountInput}
            onChange={(event) => setAmountInput(event.target.value)}
            inputProps={{ min: 0.01, step: '0.01', inputMode: 'decimal' }}
            helperText={amountInput.trim() && !isValidAmount ? 'יש להזין סכום חיובי בדיוק של עד שתי ספרות אחרי הנקודה.' : undefined}
            fullWidth
          />
          <TextField
            select
            label="מתי תרצו למשוך? (לא חובה)"
            value={withdrawalWhen}
            onChange={(event) => setWithdrawalWhen(event.target.value)}
            fullWidth
          >
            <MenuItem value="">ללא הגבלת מועד</MenuItem>
            <MenuItem value="today">היום</MenuItem>
            <MenuItem value="week">עוד שבוע</MenuItem>
            <MenuItem value="month">עוד חודש</MenuItem>
            <MenuItem value="year">עוד שנה</MenuItem>
            <MenuItem value="date">לפי תאריך</MenuItem>
          </TextField>
          {withdrawalWhen === 'date' && (
            <LocalizationProvider
              dateAdapter={AdapterDayjs}
              adapterLocale="he"
              localeText={heIL.components.MuiLocalizationProvider.defaultProps.localeText}
            >
              <DatePicker
                label="תאריך המשיכה"
                value={customDate}
                onChange={setCustomDate}
                format="DD/MM/YYYY"
                disablePast
                slotProps={{ textField: { fullWidth: true, required: true, error: Boolean(customDate) && !isValidDate, helperText: customDate && !isValidDate ? 'יש לבחור תאריך תקין מהיום ואילך.' : undefined } }}
              />
            </LocalizationProvider>
          )}
          <Typography variant="body2" color="text.secondary">
            הבדיקה מבוססת על יתרות נוכחיות חיוביות ואינה מנכה חובות או חוזה שינויים ביתרות עד למועד המשיכה. היא אינה מבצעת משיכה.
          </Typography>

          {isValidAmount && plan && (
            <Box className="withdrawal-result" aria-live="polite">
              {plan.remainingAmount === 0 && plan.liquidityWallet ? (
                <Alert severity="success">
                  אפשר להגיע לסכום בנזילות {getWalletLiquidityLabel(plan.liquidityWallet)}.
                </Alert>
              ) : (
                <Alert severity="warning">
                  לא ניתן להגיע לסכום לפי הקופות ורמות הנזילות שהוגדרו. זמינים עד {formatMoney(plan.availableAmount, currency)}; חסרים {formatMoney(plan.remainingAmount, currency)}.
                </Alert>
              )}

              {plan.excludedWalletCount > 0 && (
                <Alert severity="info" sx={{ mt: 1.5 }}>
                  {plan.excludedWalletCount === 1 ? 'קופה אחת ללא נזילות זמינה לא נכללה.' : `${plan.excludedWalletCount} קופות ללא נזילות זמינה לא נכללו.`}
                </Alert>
              )}

              {plan.notYetAvailableCount > 0 && (
                <Alert severity="info" sx={{ mt: 1.5 }}>
                  {plan.notYetAvailableCount === 1 ? 'קופה אחת אינה נזילה עד למועד שנבחר.' : `${plan.notYetAvailableCount} קופות אינן נזילות עד למועד שנבחר.`}
                </Alert>
              )}

              {plan.allocations.length > 0 && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 0.5 }}>
                    {plan.remainingAmount === 0 ? 'חלוקת המשיכה' : 'הסכום הזמין לפי קופה'}
                  </Typography>
                  <Stack component="ol" className="withdrawal-allocation-list" spacing={0}>
                    {plan.allocations.map(({ wallet, amount }) => (
                      <li key={wallet.id} className="withdrawal-allocation-list__item">
                        <Box>
                          <Typography fontWeight={700}>{getWalletDisplayName(wallet, settings)}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            נזילות {getWalletLiquidityLabel(wallet)}
                          </Typography>
                        </Box>
                        <Typography dir="ltr" fontWeight={700}>
                          {formatMoney(amount, currency)}
                        </Typography>
                      </li>
                    ))}
                  </Stack>
                </Box>
              )}
            </Box>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={mobile ? { pb: 'calc(8px + env(safe-area-inset-bottom))' } : undefined}>
        <Button onClick={resetAndClose}>סגירה</Button>
      </DialogActions>
    </Dialog>
  );
}