
package com.skrrt.sktas.service;

import com.skrrt.sktas.model.Receipt;
import com.skrrt.sktas.model.AuditAction;
import com.skrrt.sktas.dto.ReceiptResponse;
import com.skrrt.sktas.repository.ReceiptRepository;
import com.skrrt.sktas.repository.ExpenseRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.io.IOException;
import java.util.List;
import java.util.Locale;

@Service
public class ReceiptService {

    private static final long MAX_FILE_SIZE =
            5L * 1024 * 1024;

    private final ReceiptRepository receiptRepository;
    private final ExpenseRepository expenseRepository;
    private final AuditService auditService;

    public ReceiptService(
            ReceiptRepository receiptRepository,
            ExpenseRepository expenseRepository,
            AuditService auditService) {

        this.receiptRepository = receiptRepository;
        this.expenseRepository = expenseRepository;
        this.auditService = auditService;
    }

    // Upload a supporting receipt
    @Transactional
    public ReceiptResponse uploadReceipt(
            Long expenseId,
            Long uploadedBy,
            MultipartFile file) {

        if (file == null || file.isEmpty()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Receipt file is required"
            );
        }

        if (file.getSize() > MAX_FILE_SIZE) {

            throw new ResponseStatusException(
                    HttpStatus.CONTENT_TOO_LARGE,
                    "File must not exceed 5 MiB"
            );
        }

        String fileName =
                file.getOriginalFilename();

        if (fileName == null ||
                !fileName.matches(
                    "[A-Za-z0-9][A-Za-z0-9 ._()-]{0,254}"
                )) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid receipt filename"
            );
        }

        byte[] fileData;

        try {

            fileData = file.getBytes();

        } catch (IOException exception) {

            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Unable to read receipt file"
            );
        }

        if (fileData.length == 0 ||
                fileData.length > MAX_FILE_SIZE) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid receipt file size"
            );
        }

        String contentType =
                validateFileType(fileName, fileData);

        // Find and lock the associated expense
        expenseRepository.findByIdForUpdate(expenseId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Expense not found"
                        )
                );

        Receipt receipt = new Receipt(
                expenseId,
                uploadedBy,
                fileName,
                contentType,
                fileData
        );

        Receipt savedReceipt =
                receiptRepository.save(receipt);

        // Record receipt upload
        auditService.recordAction(
                uploadedBy,
                AuditAction.RECEIPT_UPLOADED,
                savedReceipt.getReceiptId(),
                "Receipt uploaded. Expense ID: "
                        + expenseId
                        + "; Type: " + contentType
                        + "; Size: "
                        + fileData.length + " bytes"
        );

        return toResponse(savedReceipt);
    }

    // Retrieve receipts associated with an expense
    @Transactional(readOnly = true)
    public List<ReceiptResponse> getReceiptsByExpense(
            Long expenseId) {

        if (!expenseRepository.existsById(expenseId)) {

            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Expense not found"
            );
        }

        return receiptRepository
                .findReceiptsByExpenseId(expenseId);
    }

    // Retrieve an individual receipt
    @Transactional(readOnly = true)
    public Receipt getReceipt(Long receiptId) {

        return receiptRepository.findById(receiptId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Receipt not found"
                        )
                );
    }

    // Validate file extension and signature
    private String validateFileType(
            String fileName,
            byte[] data) {

        String name =
                fileName.toLowerCase(Locale.ROOT);

        if (name.endsWith(".pdf") &&
                startsWith(data,
                    0x25, 0x50, 0x44, 0x46, 0x2D)) {

            return "application/pdf";
        }

        if ((name.endsWith(".jpg") ||
                name.endsWith(".jpeg")) &&
                startsWith(data, 0xFF, 0xD8, 0xFF)) {

            return "image/jpeg";
        }

        if (name.endsWith(".png") &&
                startsWith(data,
                    0x89, 0x50, 0x4E, 0x47,
                    0x0D, 0x0A, 0x1A, 0x0A)) {

            return "image/png";
        }

        throw new ResponseStatusException(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                "Only PDF, JPEG and PNG files are allowed"
        );
    }

    // Check file signature
    private boolean startsWith(
            byte[] data,
            int... signature) {

        if (data.length < signature.length) {

            return false;
        }

        for (int i = 0; i < signature.length; i++) {

            if ((data[i] & 0xFF) != signature[i]) {

                return false;
            }
        }

        return true;
    }

    // Convert entity into response DTO
    private ReceiptResponse toResponse(Receipt receipt) {

        return new ReceiptResponse(
                receipt.getReceiptId(),
                receipt.getExpenseId(),
                receipt.getUploadedBy(),
                receipt.getFileName(),
                receipt.getContentType(),
                receipt.getFileSize(),
                receipt.getUploadedAt()
        );
    }
}
