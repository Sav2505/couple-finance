import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import type { AppSettings, WalletLiquidity, Wallet } from '@/types/finance';
import { walletLiquidityLabels } from '@/constants/walletTypes';
import { formatMoney } from '@/utils/format';
import { calculateWithdrawal } from '@/utils/withdrawal';
import { getWalletDisplayName } from '@/utils/wallet';

interface WithdrawalCheckDialogProps {
  open: boolean;
  wallets: Wallet[];
  settings: AppSettings;
  currency: string;
  onClose: () => void;
}

export function WithdrawalCheckDialog({ open, wallets, settings, currency, onClose }: WithdrawalCheckDialogProps) {
  const [amountInput, setAmountInput] = useState('');
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('sm'));
  const requestedAmount = amountInput.trim() ? Number(amountInput) : 0;
  const isValidAmount = Number.isFinite(requestedAmount) && requestedAmount > 0;
  const plan = isValidAmount ? calculateWithdrawal(requestedAmount, wallets) : null;

  function resetAndClose() {
    setAmountInput('');
    onClose();
  }

  const liquidityLabel = (liquidity: WalletLiquidity | null) =>
    liquidity ? walletLiquidityLabels[liquidity] : '';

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
            helperText={amountInput.trim() && !isValidAmount ? 'יש להזין סכום חיובי.' : undefined}
            fullWidth
          />
          <Typography variant="body2" color="text.secondary">
            הבדיקה מדמה מאילו קופות ניתן להגיע לסכום. היא לא מבצעת משיכה ולא משנה יתרות.
          </Typography>

          {isValidAmount && plan && (
            <Box className="withdrawal-result" aria-live="polite">
              {plan.remainingAmount === 0 ? (
                <Alert severity="success">
                  אפשר להגיע לסכום בנזילות {liquidityLabel(plan.liquidity)}.
                </Alert>
              ) : (
                <Alert severity="warning">
                  לא ניתן להגיע לסכום לפי הקופות ורמות הנזילות שהוגדרו. זמינים עד {formatMoney(plan.availableAmount, currency)}; חסרים {formatMoney(plan.remainingAmount, currency)}.
                </Alert>
              )}

              {plan.excludedWalletCount > 0 && (
                <Alert severity="info" sx={{ mt: 1.5 }}>
                  {plan.excludedWalletCount === 1 ? 'קופה אחת ללא נזילות מוגדרת לא נכללה.' : `${plan.excludedWalletCount} קופות ללא נזילות מוגדרת לא נכללו.`}
                </Alert>
              )}

              {plan.allocations.length > 0 && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 0.5 }}>
                    {plan.remainingAmount === 0 ? 'חלוקת המשיכה' : 'הסכום הזמין לפי קופה'}
                  </Typography>
                  <Stack component="ol" className="withdrawal-allocation-list" spacing={0}>
                    {plan.allocations.map(({ wallet, amount, liquidity }) => (
                      <li key={wallet.id} className="withdrawal-allocation-list__item">
                        <Box>
                          <Typography fontWeight={700}>{getWalletDisplayName(wallet, settings)}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            נזילות {liquidityLabel(liquidity)}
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
      <DialogActions>
        <Button onClick={resetAndClose}>סגירה</Button>
      </DialogActions>
    </Dialog>
  );
}