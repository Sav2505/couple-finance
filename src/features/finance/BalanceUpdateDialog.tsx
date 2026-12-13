import { useEffect, useState, type FormEvent } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import type { Wallet } from '@/types/finance';
import { formatMoney } from '@/utils/format';

interface BalanceUpdateDialogProps {
  wallet: Wallet | null;
  currency: string;
  saving: boolean;
  onClose: () => void;
  onSubmit: (balance: number) => Promise<boolean>;
}

export function BalanceUpdateDialog({ wallet, currency, saving, onClose, onSubmit }: BalanceUpdateDialogProps) {
  const [balanceInput, setBalanceInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setBalanceInput(wallet ? String(wallet.balance) : '');
    setFormError(null);
  }, [wallet]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const balance = Number(balanceInput);
    if (!balanceInput.trim() || !Number.isFinite(balance)) {
      setFormError('צריך להזין סכום תקין.');
      return;
    }
    if (wallet && balance === wallet.balance) {
      onClose();
      return;
    }
    setFormError(null);
    if (await onSubmit(balance)) onClose();
  }

  return (
    <Dialog open={Boolean(wallet)} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="balance-dialog-title">
      <form onSubmit={handleSubmit}>
        <DialogTitle id="balance-dialog-title">עדכון סכום</DialogTitle>
        <DialogContent>
          <TextField
            label={wallet?.name ?? 'סכום חדש'}
            type="number"
            value={balanceInput}
            onChange={(event) => setBalanceInput(event.target.value)}
            inputProps={{ step: '0.01', inputMode: 'decimal' }}
            helperText={wallet ? `הסכום הקודם: ${formatMoney(wallet.balance, currency)}` : undefined}
            fullWidth
            autoFocus
            sx={{ mt: 1 }}
          />
          {formError && <p className="form-error" role="alert">{formError}</p>}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>ביטול</Button>
          <Button type="submit" variant="contained" disabled={saving}>{saving ? 'שומר…' : 'שמירת סכום'}</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}