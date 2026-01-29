
import { jsPDF } from "jspdf";
import { UserProfile, Session, Note } from "../types";

const MARGIN = 25;
const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const EMERALD = [16, 185, 129];
const SLATE_DARK = [15, 23, 42];
const SLATE_TEXT = [71, 85, 105];

export const generatePDFReport = (
    user: UserProfile, 
    sessionData: Session, 
    insights: { summary: string, insights: string[], strengths: string[], weaknesses: string[] }
) => {
    const doc = new jsPDF();
    let cursorY = 0;

    // Header Background
    doc.setFillColor(1, 10, 8); 
    doc.rect(0, 0, PAGE_WIDTH, 50, "F");
    
    // Emerald Accent
    doc.setFillColor(EMERALD[0], EMERALD[1], EMERALD[2]);
    doc.rect(MARGIN, 15, 2, 20, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(255, 255, 255);
    doc.text("Tutoring Analytics", MARGIN + 8, 30);
    
    doc.setFontSize(10);
    doc.setTextColor(EMERALD[0], EMERALD[1], EMERALD[2]);
    doc.text("ECHOLERN INTELLIGENT ENGINE", MARGIN + 8, 38);

    cursorY = 70;
    doc.setTextColor(SLATE_DARK[0], SLATE_DARK[1], SLATE_DARK[2]);
    doc.setFontSize(14);
    doc.text(`Learner: ${user.full_name}`, MARGIN, cursorY);
    cursorY += 8;
    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184);
    doc.text(`Generated on ${new Date().toLocaleDateString()}`, MARGIN, cursorY);

    cursorY += 25;
    // Score Cards
    doc.setFillColor(248, 250, 252); 
    doc.roundedRect(MARGIN, cursorY, 50, 30, 4, 4, "F");
    doc.roundedRect(MARGIN + 60, cursorY, 50, 30, 4, 4, "F");
    doc.roundedRect(MARGIN + 120, cursorY, 50, 30, 4, 4, "F");

    doc.setFontSize(18);
    doc.setTextColor(EMERALD[0], EMERALD[1], EMERALD[2]);
    doc.text(`${sessionData.clarity_score}%`, MARGIN + 10, cursorY + 15);
    doc.text(`${sessionData.depth_score}%`, MARGIN + 70, cursorY + 15);
    doc.text(`${sessionData.confidence_score}%`, MARGIN + 130, cursorY + 15);

    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text("CLARITY", MARGIN + 10, cursorY + 23);
    doc.text("DEPTH", MARGIN + 70, cursorY + 23);
    doc.text("CONFIDENCE", MARGIN + 130, cursorY + 23);

    cursorY += 50;
    doc.setFontSize(14);
    doc.setTextColor(SLATE_DARK[0], SLATE_DARK[1], SLATE_DARK[2]);
    doc.text("Knowledge Synthesis", MARGIN, cursorY);
    cursorY += 10;
    doc.setFontSize(11);
    doc.setTextColor(SLATE_TEXT[0], SLATE_TEXT[1], SLATE_TEXT[2]);
    const splitSummary = doc.splitTextToSize(insights.summary, PAGE_WIDTH - MARGIN * 2);
    doc.text(splitSummary, MARGIN, cursorY);
    
    cursorY += (splitSummary.length * 6) + 15;
    doc.setFontSize(14);
    doc.setTextColor(SLATE_DARK[0], SLATE_DARK[1], SLATE_DARK[2]);
    doc.text("Professor Insights", MARGIN, cursorY);
    cursorY += 10;
    doc.setFontSize(10);
    insights.insights.forEach(insight => {
        const splitInsight = doc.splitTextToSize(`• ${insight}`, PAGE_WIDTH - MARGIN * 2 - 10);
        doc.text(splitInsight, MARGIN + 5, cursorY);
        cursorY += (splitInsight.length * 5) + 5;
    });

    doc.save(`EchoLearn_Report_${new Date().getTime()}.pdf`);
};

export const generateNotePDF = async (user: UserProfile, note: Note) => {
    const doc = new jsPDF();
    let cursorY = 25;

    // Initial Branding Line
    doc.setDrawColor(EMERALD[0], EMERALD[1], EMERALD[2]);
    doc.setLineWidth(1.5);
    doc.line(MARGIN, cursorY, PAGE_WIDTH - MARGIN, cursorY);
    cursorY += 15;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(28);
    doc.setTextColor(SLATE_DARK[0], SLATE_DARK[1], SLATE_DARK[2]);
    
    // Split title if it's too long
    const splitTitle = doc.splitTextToSize(note.title, PAGE_WIDTH - MARGIN * 2);
    doc.text(splitTitle, MARGIN, cursorY);
    cursorY += (splitTitle.length * 12) + 5;
    
    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184);
    doc.text(`EchoLearn Manuscript • Author: ${user.full_name} • ${new Date().toLocaleDateString()}`, MARGIN, cursorY);
    cursorY += 20;

    // Executive Summary Section
    doc.setFillColor(248, 250, 252);
    const summarySplit = doc.splitTextToSize(note.summary, PAGE_WIDTH - MARGIN * 2 - 10);
    const summaryHeight = (summarySplit.length * 5) + 15;
    doc.rect(MARGIN, cursorY, PAGE_WIDTH - MARGIN * 2, summaryHeight, "F");
    doc.setFont("helvetica", "bold");
    doc.setTextColor(EMERALD[0], EMERALD[1], EMERALD[2]);
    doc.setFontSize(9);
    doc.text("EXECUTIVE BRIEF", MARGIN + 5, cursorY + 7);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(SLATE_TEXT[0], SLATE_TEXT[1], SLATE_TEXT[2]);
    doc.setFontSize(10);
    doc.text(summarySplit, MARGIN + 5, cursorY + 14);
    cursorY += summaryHeight + 20;

    // Insert Image summary if it exists
    if (note.visual_url && note.visual_url.startsWith('data:image')) {
        try {
            const imgWidth = PAGE_WIDTH - (MARGIN * 2);
            const imgHeight = (imgWidth * 9) / 16;
            
            // Check if we need a new page for the image
            if (cursorY + imgHeight > PAGE_HEIGHT - MARGIN) {
                doc.addPage();
                cursorY = MARGIN;
            }

            doc.setFillColor(SLATE_DARK[0], SLATE_DARK[1], SLATE_DARK[2]);
            doc.rect(MARGIN - 2, cursorY - 2, imgWidth + 4, imgHeight + 4, "F");
            doc.addImage(note.visual_url, 'JPEG', MARGIN, cursorY, imgWidth, imgHeight);
            cursorY += imgHeight + 25;
        } catch (e) {
            console.warn("Could not add image to PDF", e);
        }
    }

    const content = note.structured_content || note.content;
    const lines = content.split('\n');

    const checkPageWrap = (heightNeeded: number) => {
        if (cursorY + heightNeeded > PAGE_HEIGHT - MARGIN) {
            doc.addPage();
            cursorY = MARGIN;
            return true;
        }
        return false;
    };

    lines.forEach(line => {
        const trimmed = line.trim();
        if (!trimmed) {
            cursorY += 8;
            return;
        }

        const cleanLine = trimmed.replace(/\$/g, '');

        if (trimmed.startsWith('# ')) {
            checkPageWrap(30);
            cursorY += 10;
            doc.setFont("helvetica", "bold");
            doc.setFontSize(22);
            doc.setTextColor(EMERALD[0], EMERALD[1], EMERALD[2]);
            doc.text(cleanLine.replace('# ', ''), MARGIN, cursorY);
            cursorY += 18;
            doc.setDrawColor(241, 245, 249);
            doc.line(MARGIN, cursorY - 5, PAGE_WIDTH - MARGIN, cursorY - 5);
        } 
        else if (trimmed.startsWith('## ')) {
            checkPageWrap(20);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(16);
            doc.setTextColor(SLATE_DARK[0], SLATE_DARK[1], SLATE_DARK[2]);
            doc.text(cleanLine.replace('## ', ''), MARGIN, cursorY);
            cursorY += 14;
        }
        else if (trimmed.startsWith('### ')) {
            checkPageWrap(15);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(12);
            doc.setTextColor(100, 116, 139);
            doc.text(cleanLine.replace('### ', '').toUpperCase(), MARGIN, cursorY);
            cursorY += 10;
        }
        else if (trimmed.startsWith('- ')) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(11);
            doc.setTextColor(SLATE_TEXT[0], SLATE_TEXT[1], SLATE_TEXT[2]);
            const split = doc.splitTextToSize(`• ${cleanLine.replace('- ', '')}`, PAGE_WIDTH - MARGIN * 2 - 10);
            checkPageWrap(split.length * 6);
            doc.text(split, MARGIN + 5, cursorY);
            cursorY += (split.length * 6) + 3;
        }
        else if (trimmed.startsWith('> ')) {
            doc.setFont("helvetica", "italic");
            doc.setFontSize(11);
            doc.setTextColor(EMERALD[0], EMERALD[1], EMERALD[2]);
            const split = doc.splitTextToSize(cleanLine.replace('> ', ''), PAGE_WIDTH - MARGIN * 2 - 15);
            const boxHeight = split.length * 6 + 10;
            checkPageWrap(boxHeight + 10);
            doc.setFillColor(236, 253, 245);
            doc.rect(MARGIN, cursorY - 5, PAGE_WIDTH - MARGIN * 2, boxHeight, "F");
            doc.setDrawColor(EMERALD[0], EMERALD[1], EMERALD[2]);
            doc.setLineWidth(0.5);
            doc.line(MARGIN, cursorY - 5, MARGIN, cursorY - 5 + boxHeight);
            doc.text(split, MARGIN + 7, cursorY + 2);
            cursorY += boxHeight + 10;
        }
        else {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(11);
            doc.setTextColor(SLATE_TEXT[0], SLATE_TEXT[1], SLATE_TEXT[2]);
            const split = doc.splitTextToSize(cleanLine, PAGE_WIDTH - MARGIN * 2);
            checkPageWrap(split.length * 6);
            doc.text(split, MARGIN, cursorY);
            cursorY += (split.length * 6) + 4;
        }
    });

    // Footer on last page
    doc.setFontSize(8);
    doc.setTextColor(203, 213, 225);
    doc.text("END OF MANUSCRIPT - SYNTHESIZED BY ECHOLERN AI", PAGE_WIDTH / 2, PAGE_HEIGHT - 15, { align: "center" });

    doc.save(`${note.title.replace(/\s+/g, '_')}_Manuscript.pdf`);
};
