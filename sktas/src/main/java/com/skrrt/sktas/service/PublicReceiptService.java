package com.skrrt.sktas.service;

import com.skrrt.sktas.model.AuditAction;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.awt.Graphics2D;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;
import java.util.Locale;

@Service
public class PublicReceiptService {
    private static final int MAX_BYTES = 5 * 1024 * 1024;
    private static final long MAX_PIXELS = 12_000_000L;
    private final JdbcTemplate jdbc;
    private final AuditService auditService;

    public PublicReceiptService(JdbcTemplate jdbc, AuditService auditService) {
        this.jdbc = jdbc;
        this.auditService = auditService;
    }

    // The public list exposes IDs of published copies only, never original metadata.
    @Transactional(readOnly = true)
    public List<Long> list(Long expenseId) {
        return jdbc.queryForList("""
            SELECT p.receipt_id FROM public_receipts p
            JOIN receipts r ON r.receipt_id = p.receipt_id
            WHERE r.expense_id = ? ORDER BY p.receipt_id DESC
            """, Long.class, expenseId);
    }

    public record PublicFile(String fileName, String contentType, byte[] data) {}

    @Transactional(readOnly = true)
    public PublicFile download(Long receiptId) {
        return jdbc.query("""
            SELECT file_name, content_type, file_data FROM public_receipts
            WHERE receipt_id = ?
            """, (rs, row) -> new PublicFile(rs.getString(1), rs.getString(2), rs.getBytes(3)),
            receiptId).stream().findFirst().orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Public receipt not found"));
    }

    @Transactional
    public void publish(Long receiptId, Long actorId, MultipartFile file, boolean confirmed) {
        if (!confirmed) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Review confirmation required");
        }
        PublicFile image = sanitizeImage(receiptId, file);
        lockOriginal(receiptId);
        // Only the separate public copy is inserted or replaced.
        jdbc.update("""
            INSERT INTO public_receipts
              (receipt_id, published_by, file_name, content_type, file_size, file_data)
            VALUES (?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE published_by = ?, file_name = ?, content_type = ?,
              file_size = ?, file_data = ?, published_at = CURRENT_TIMESTAMP
            """, receiptId, actorId, image.fileName(), image.contentType(), image.data().length,
            image.data(), actorId, image.fileName(), image.contentType(), image.data().length, image.data());
        auditService.recordAction(actorId, AuditAction.PUBLIC_RECEIPT_PUBLISHED, receiptId,
                "Chairperson published or replaced a reviewed public receipt copy.");
    }

    @Transactional
    public void withdraw(Long receiptId, Long actorId) {
        lockOriginal(receiptId);
        int deleted = jdbc.update("DELETE FROM public_receipts WHERE receipt_id = ?", receiptId);
        if (deleted == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Public receipt not found");
        }
        auditService.recordAction(actorId, AuditAction.PUBLIC_RECEIPT_WITHDRAWN, receiptId,
                "Chairperson withdrew the public copy. Original receipt retained.");
    }

    private void lockOriginal(Long receiptId) {
        if (jdbc.queryForList("SELECT receipt_id FROM receipts WHERE receipt_id = ? FOR UPDATE",
                Long.class, receiptId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Original receipt not found");
        }
    }

    // Decode and re-encode pixels, discarding original metadata and filenames.
    // Visible sensitive information still MUST be manually redacted before upload.
    private PublicFile sanitizeImage(Long id, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Image required");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "Maximum 5 MiB");
        }
        try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(file.getBytes()))) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw invalidImage();
            ImageReader reader = readers.next();
            try {
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                boolean png = format.equals("png");
                if (!png && !format.equals("jpeg") && !format.equals("jpg")) throw invalidImage();
                reader.setInput(input, true, true);
                int width = reader.getWidth(0), height = reader.getHeight(0);
                if (width <= 0 || height <= 0 || (long) width * height > MAX_PIXELS
                        || width > 6000 || height > 6000) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Image dimensions too large");
                }
                BufferedImage decoded = reader.read(0);
                // Flatten transparency against white; encode only rendered pixels.
                BufferedImage clean = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
                Graphics2D graphics = clean.createGraphics();
                try {
                    graphics.setColor(Color.WHITE);
                    graphics.fillRect(0, 0, width, height);
                    graphics.drawImage(decoded, 0, 0, null);
                } finally { graphics.dispose(); }
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                if (!ImageIO.write(clean, png ? "png" : "jpeg", out)) throw invalidImage();
                byte[] data = out.toByteArray();
                if (data.length == 0 || data.length > MAX_BYTES) {
                    throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "Encoded image exceeds 5 MiB");
                }
                return new PublicFile("public-receipt-" + id + (png ? ".png" : ".jpg"),
                        png ? "image/png" : "image/jpeg", data);
            } finally { reader.dispose(); }
        } catch (IOException | IllegalArgumentException e) {
            throw invalidImage();
        }
    }

    private ResponseStatusException invalidImage() {
        return new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Valid JPEG or PNG required");
    }
}
