import { Box, Button, Card, CardActionArea, CardActions, Stack, Typography } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import type { AppSettings, Wallet } from '@/types/finance';
import { walletTypeLabels } from '@/constants/walletTypes';
import { formatDate, formatMoney } from '@/utils/format';
import { WalletIcon } from './WalletIcon';

interface WalletCardProps {
  wallet: Wallet;
  settings: AppSettings;
  onOpen: (wallet: Wallet) => void;
  onEdit: (wallet: Wallet) => void;
  onQuickBalance: (wallet: Wallet) => void;
}

export function getOwnerLabel(owner: Wallet['owner'], settings: AppSettings): string {
  if (owner === 'shared') return 'משותף';
  if (owner === 'partnerOne') return settings.partnerOneName.trim() || 'בן/בת זוג 1';
  return settings.partnerTwoName.trim() || 'בן/בת זוג 2';
}

export function WalletCard({ wallet, settings, onOpen, onEdit, onQuickBalance }: WalletCardProps) {
  const typeLabel = wallet.type === 'other' && wallet.customType
    ? wallet.customType
    : walletTypeLabels[wallet.type];
  const companyAndTrack = [wallet.company, wallet.track].filter(Boolean).join(' · ');

  return (
    <Card className="wallet-card" variant="outlined">
      <CardActionArea className="wallet-card__main" onClick={() => onOpen(wallet)} aria-label={`פרטי ${wallet.name}`}>
        <Box className="wallet-card__icon">
          <WalletIcon type={wallet.type} />
        </Box>
        <Box className="wallet-card__body">
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
            <Box minWidth={0}>
              <Typography className="wallet-card__name" component="h3">{wallet.name}</Typography>
              <Typography className="wallet-card__meta">
                {typeLabel} · {getOwnerLabel(wallet.owner, settings)}
              </Typography>
              {companyAndTrack && <Typography className="wallet-card__meta">{companyAndTrack}</Typography>}
            </Box>
            <Typography className="wallet-card__balance" dir="ltr">
              {formatMoney(wallet.balance, settings.currency)}
            </Typography>
          </Stack>
          <Typography className="wallet-card__updated">עודכן {formatDate(wallet.updatedAt)}</Typography>
        </Box>
      </CardActionArea>
      <CardActions className="wallet-card__actions">
        <Button size="small" onClick={() => onQuickBalance(wallet)}>עדכון סכום</Button>
        <Button size="small" startIcon={<EditOutlinedIcon />} onClick={() => onEdit(wallet)}>עריכה</Button>
      </CardActions>
    </Card>
  );
}