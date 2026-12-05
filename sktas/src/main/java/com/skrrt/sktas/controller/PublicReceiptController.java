package com.skrrt.sktas.controller;

import com.skrrt.sktas.security.SktasUserDetails;
import com.skrrt.sktas.service.PublicReceiptService;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.util.List;

@RestController
@RequestMapping("/api/public-receipts")
public class PublicReceiptController {
    private final PublicReceiptService service;
    public PublicReceiptController(PublicReceiptService service) { this.service = service; }

    @GetMapping("/expense/{expenseId}")
    public ResponseEntity<List<Long>> list(@PathVariable Long expenseId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.list(expenseId));
    }

    @GetMapping("/{receiptId}/view")
    public ResponseEntity<byte[]> view(@PathVariable Long receiptId) {
        var file = service.download(receiptId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .contentLength(file.data().length)
                .cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.inline().filename(file.fileName()).build().toString())
                .header("X-Content-Type-Options", "nosniff")
                .body(file.data());
    }

    @PostMapping(value = "/{receiptId}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Void> publish(@PathVariable Long receiptId,
            @RequestParam("file") MultipartFile file,
            @RequestParam("confirmed") boolean confirmed,
            @AuthenticationPrincipal SktasUserDetails principal) {
        service.publish(receiptId, principal.getUserId(), file, confirmed);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{receiptId}")
    public ResponseEntity<Void> withdraw(@PathVariable Long receiptId,
            @AuthenticationPrincipal SktasUserDetails principal) {
        service.withdraw(receiptId, principal.getUserId());
        return ResponseEntity.noContent().build();
    }
}
