import { useState } from 'react';
import { Alert, Box, Button, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, Skeleton, Stack, Tooltip, Typography } from '@mui/material';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import SavingsOutlinedIcon from '@mui/icons-material/SavingsOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import type { AppSettings, Wallet } from '@/types/finance';
import { authTokenKey } from '@/services/api';
import { formatMoney } from '@/utils/format';
import { getWalletDisplayName } from '@/utils/wallet';
import { WalletCard } from './WalletCard';

function getSelectionKey() {
    try {
        const token = localStorage.getItem(authTokenKey);
        const payload = token?.split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
        if (!payload) return null;
        const bytes = Uint8Array.from(atob(payload), (character) => character.charCodeAt(0));
        const session = JSON.parse(new TextDecoder().decode(bytes));
        return typeof session.username === 'string' ? `couple-finance:summary-excluded:${session.username}` : null;
    } catch {
        return null;
    }
}

function readExcludedWallets(key: string | null): number[] {
    try {
        const stored: unknown = key ? JSON.parse(localStorage.getItem(key) ?? '[]') : [];
        return Array.isArray(stored) ? stored.filter((id): id is number => Number.isSafeInteger(id)) : [];
    } catch {
        return [];
    }
}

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
    const [selectionKey] = useState(getSelectionKey);
    const [excludedWallets, setExcludedWallets] = useState(() => readExcludedWallets(selectionKey));
    const [draftExcludedWallets, setDraftExcludedWallets] = useState<number[]>([]);
    const [selectionOpen, setSelectionOpen] = useState(false);
    const [selectionError, setSelectionError] = useState(false);
    const regularWallets = wallets.filter((wallet) => wallet.type !== 'pensionFund');
    const pensionWallets = wallets.filter((wallet) => wallet.type === 'pensionFund');
    const includedWallets = regularWallets.filter((wallet) => !excludedWallets.includes(wallet.id));
    const total = includedWallets.reduce((sum, wallet) => sum + wallet.balance, 0);

    function saveSelection() {
        try {
            if (!selectionKey) throw new Error('Missing account');
            localStorage.setItem(selectionKey, JSON.stringify(draftExcludedWallets));
            setExcludedWallets(draftExcludedWallets);
            setSelectionOpen(false);
        } catch {
            setSelectionError(true);
        }
    }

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
                    <Box className="summary-panel__title-row">
                        <Typography className="summary-panel__title" component="h1">סך כל הכסף שלנו</Typography>
                        <Tooltip title="בחירת קופות לסכום הכולל">
                            <IconButton
                                aria-label="בחירת קופות לסכום הכולל"
                                color="inherit"
                                size="small"
                                onClick={() => {
                                    setDraftExcludedWallets(excludedWallets);
                                    setSelectionError(false);
                                    setSelectionOpen(true);
                                }}
                            >
                                <TuneOutlinedIcon sx={{ fontSize: "20px" }} />
                            </IconButton>
                        </Tooltip>
                    </Box>
                    <Typography className="summary-panel__total" dir="ltr">{formatMoney(total, settings.currency)}</Typography>
                    <Typography className="summary-panel__caption">
                        {includedWallets.length === 1 ? 'קופה אחת בסכום' : `${includedWallets.length} קופות בסכום`}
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

            <Dialog open={selectionOpen} onClose={() => setSelectionOpen(false)} dir="rtl" fullWidth maxWidth="xs" aria-labelledby="summary-selection-title">
                <DialogTitle id="summary-selection-title">בחירת קופות לסכום הכולל</DialogTitle>
                <DialogContent>
                    {regularWallets.length === 0 ? (
                        <Typography color="text.secondary">אין קופות לבחירה.</Typography>
                    ) : (
                        <Stack>
                            {regularWallets.map((wallet) => (
                                <FormControlLabel
                                    key={wallet.id}
                                    label={getWalletDisplayName(wallet, settings)}
                                    control={(
                                        <Checkbox
                                            checked={!draftExcludedWallets.includes(wallet.id)}
                                            onChange={(event) => setDraftExcludedWallets((current) => event.target.checked
                                                ? current.filter((id) => id !== wallet.id)
                                                : [...current, wallet.id])}
                                        />
                                    )}
                                />
                            ))}
                        </Stack>
                    )}
                    {selectionError && <Alert severity="error">לא ניתן לשמור את הבחירה במכשיר הזה.</Alert>}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setSelectionOpen(false)}>ביטול</Button>
                    <Button variant="contained" onClick={saveSelection}>שמירה</Button>
                </DialogActions>
            </Dialog>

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