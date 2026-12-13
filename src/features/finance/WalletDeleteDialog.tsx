import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import type { Wallet } from '@/types/finance';

interface WalletDeleteDialogProps {
  wallet: Wallet | null;
  displayName: string;
  open: boolean;
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function WalletDeleteDialog({ wallet, displayName, open, deleting, onClose, onConfirm }: WalletDeleteDialogProps) {
  return (
    <Dialog open={open && Boolean(wallet)} onClose={onClose} dir="rtl" aria-labelledby="delete-wallet-title">
      <DialogTitle id="delete-wallet-title">למחוק את הקופה?</DialogTitle>
      <DialogContent>
        <Typography>הקופה{wallet ? ` „${displayName}”` : ''} והיסטוריית הסכומים שלה יימחקו.</Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={deleting}>ביטול</Button>
        <Button color="error" variant="contained" onClick={onConfirm} disabled={deleting}>
          {deleting ? 'מוחק…' : 'מחיקה'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}