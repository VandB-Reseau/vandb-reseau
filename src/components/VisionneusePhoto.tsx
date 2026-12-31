import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Modal from '@mui/material/Modal'
import CloseOutlined from '@mui/icons-material/CloseOutlined'

// Photo en grand par-dessus la page (compte rendu, Mon journal, pièces jointes) : se ferme par la croix, Échap ou un
// clic à côté. Modal plutôt que Dialog : le thème des Dialog ouvre un panneau à droite sur PC.
export default function VisionneusePhoto({ src, alt, onClose }: { src: string | null; alt: string; onClose: () => void }) {
  return (
    <Modal open={!!src} onClose={onClose}
      slotProps={{ backdrop: { sx: { bgcolor: 'rgba(0, 0, 0, 0.88)' } } }}>
      <Box role="dialog" aria-modal="true" aria-label={alt} onClick={onClose} sx={{ position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', p: { xs: 1, md: 4 }, outline: 'none' }}>
        {src && <Box component="img" src={src} alt={alt} onClick={(e) => e.stopPropagation()}
          sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 1, boxShadow: 8, bgcolor: 'common.white' }} />}
        <IconButton aria-label="Fermer la photo" onClick={onClose}
          sx={{ position: 'fixed', top: { xs: 8, md: 16 }, right: { xs: 8, md: 16 }, width: 48, height: 48, color: 'common.white', bgcolor: 'rgba(0, 0, 0, 0.5)', '&:hover': { bgcolor: 'rgba(0, 0, 0, 0.7)' } }}>
          <CloseOutlined />
        </IconButton>
      </Box>
    </Modal>
  )
}
