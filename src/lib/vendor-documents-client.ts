/**
 * Vendor document transport. Documents are private: the route authorizes the
 * current shop member before streaming, so the UI only needs a viewing URL.
 */
export const vendorDocumentsClient = {
  profileDocumentUrl: (documentId: string) =>
    `/api/vendor/documents/profile/${encodeURIComponent(documentId)}`,
};
