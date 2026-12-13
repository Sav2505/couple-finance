import { useState } from 'react';
import { Box, Button, Card, CardActionArea, CardActions, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import type { AppSettings, Wallet } from '@/types/finance';
import { walletLiquidityLabels, walletTypeLabels } from '@/constants/walletTypes';
import { formatDate, formatMoney } from '@/utils/format';
import { getOwnerLabel, getWalletDisplayName } from '@/utils/wallet';
import { WalletIcon } from './WalletIcon';
import { WalletDeleteDialog } from './WalletDeleteDialog';

interface WalletCardProps {
    wallet: Wallet;
    settings: AppSettings;
    onOpen: (wallet: Wallet) => void;
    onEdit: (wallet: Wallet) => void;
    onQuickBalance: (wallet: Wallet) => void;
    onDelete: (wallet: Wallet) => Promise<boolean>;
    deleting: boolean;
}

export function WalletCard({ wallet, settings, onOpen, onEdit, onQuickBalance, onDelete, deleting }: WalletCardProps) {
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
    const displayName = getWalletDisplayName(wallet, settings);
    const typeLabel = wallet.type === 'other' && wallet.customType
        ? wallet.customType
        : walletTypeLabels[wallet.type];
    const companyAndTrack = [wallet.company, wallet.track].filter(Boolean).join(' · ');
    const liquidityLabel = wallet.type === 'pensionFund'
        ? walletLiquidityLabels.other
        : wallet.liquidity ? walletLiquidityLabels[wallet.liquidity] : 'לא הוגדרה';

    return (
        <Card className={`wallet-card${wallet.type === 'pensionFund' ? ' wallet-card--pension' : ''}`} variant="outlined">
            <CardActionArea className="wallet-card__main" onClick={() => onOpen(wallet)} aria-label={`פרטי ${displayName}`}>
                <Box className="wallet-card__icon">
                    <WalletIcon type={wallet.type} />
                </Box>
                <Box className="wallet-card__body">
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                        <Box minWidth={0}>
                            <Typography className="wallet-card__name" component="h3">{displayName}</Typography>
                            {wallet.name.trim() && (
                                <Typography className="wallet-card__meta">
                                    {typeLabel} · {getOwnerLabel(wallet.owner, settings)}
                                </Typography>
                            )}
                            {companyAndTrack && <Typography className="wallet-card__meta">{companyAndTrack}</Typography>}
                        </Box>
                        <Typography className="wallet-card__balance" dir="ltr">
                            {formatMoney(wallet.balance, settings.currency)}
                        </Typography>
                    </Stack>
                    <Typography className="wallet-card__meta">נזילות {liquidityLabel}</Typography>
                    <Typography className="wallet-card__updated">עודכן {formatDate(wallet.updatedAt)}</Typography>
                </Box>
            </CardActionArea>
            <CardActions className="wallet-card__actions">
                <Button size="small" onClick={() => onQuickBalance(wallet)}>עדכון סכום</Button>
                <Button size="small" startIcon={<EditOutlinedIcon />} onClick={() => onEdit(wallet)}>עריכה</Button>
                <Tooltip title="מחיקת קופה">
                    <IconButton
                        aria-label={`מחיקת ${displayName}`}
                        color="error"
                        onClick={() => setConfirmDeleteOpen(true)}
                        disabled={deleting}
                        size="small"
                    >
                        <DeleteOutlineOutlinedIcon sx={{ fontSize: "20px" }} />
                    </IconButton>
                </Tooltip>
            </CardActions>
            <WalletDeleteDialog
                wallet={wallet}
                            displayName={displayName}
                open={confirmDeleteOpen}
                deleting={deleting}
                onClose={() => setConfirmDeleteOpen(false)}
                onConfirm={async () => {
                    if (await onDelete(wallet)) setConfirmDeleteOpen(false);
                }}
            />
        </Card>
    );
}