import * as pdfjsLib from 'pdfjs-dist';

// Define the version explicitly to match index.html
const PDFJS_VERSION = '5.4.530';

// Configure the worker to use the ES Module version from UNPKG
// This avoids issues with dynamic imports that occur with the standard script version
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${PDFJS_VERSION}/build/pdf.worker.min.mjs`;

export const extractTextFromPDF = async (file: File): Promise<string> => {
    try {
        const arrayBuffer = await file.arrayBuffer();
        
        // Load the document
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const pdf = await loadingTask.promise;
        
        let fullText = '';
        
        // Loop through all pages
        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            
            // Extract text items and add spacing
            const pageText = textContent.items
                .map((item: any) => item.str)
                .join(' ');
            
            fullText += `\n--- Page ${i} ---\n${pageText}`;
        }

        if (fullText.length < 50) {
            console.warn("PDF extraction resulted in very little text. Is it a scanned image?");
        }

        return fullText;
    } catch (error: any) {
        console.error("PDF Extraction Context:", error);
        
        // Detailed error handling
        let msg = "Could not read PDF.";
        if (error.name === 'MissingPDFException') {
            msg = "Invalid or corrupted PDF file.";
        } else if (error.message?.includes("worker")) {
            msg = "PDF Worker failed to load. Please reload the page.";
        }
        
        throw new Error(`${msg} (Details: ${error.message})`);
    }
};