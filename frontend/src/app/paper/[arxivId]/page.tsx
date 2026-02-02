"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, ExternalLink, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";

interface PaperPageProps {
    params: Promise<{
        arxivId: string;
    }>;
}

export default function PaperPage({ params }: PaperPageProps) {
    const router = useRouter();
    const { arxivId } = use(params);
    const decodedArxivId = decodeURIComponent(arxivId);

    const pdfUrl = `https://arxiv.org/pdf/${decodedArxivId}.pdf`;
    const arxivUrl = `https://arxiv.org/abs/${decodedArxivId}`;

    const [isLoading, setIsLoading] = useState(true);

    return (
        <div className="bg-black" style={{ minHeight: "100dvh" }}>
            {/* Header */}
            <motion.header
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="sticky top-0 z-50 flex items-center justify-between h-14 px-4 bg-black/80 backdrop-blur-xl border-b border-white/10"
            >
                <div className="flex items-center">
                    <button
                        onClick={() => router.back()}
                        className="p-2 -ml-2 hover:bg-white/10 rounded-full transition-colors"
                    >
                        <ArrowLeft className="w-6 h-6 text-white" />
                    </button>
                    <h1 className="ml-4 text-[17px] font-semibold text-white truncate max-w-[200px]">
                        arXiv:{decodedArxivId}
                    </h1>
                </div>

                <div className="flex items-center gap-1">
                    <a
                        href={pdfUrl}
                        download
                        className="p-2 hover:bg-white/10 rounded-full transition-colors"
                        title="Download PDF"
                    >
                        <Download className="w-5 h-5 text-white" />
                    </a>
                    <a
                        href={arxivUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 hover:bg-white/10 rounded-full transition-colors"
                        title="Open on arXiv"
                    >
                        <ExternalLink className="w-5 h-5 text-white" />
                    </a>
                </div>
            </motion.header>

            {/* PDF Viewer */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 }}
                className="relative"
                style={{ height: "calc(100dvh - 56px)" }}
            >
                {isLoading && (
                    <div className="absolute inset-0 flex justify-center items-center bg-black z-10">
                        <div className="flex flex-col items-center gap-3">
                            <Loader2 className="w-8 h-8 animate-spin text-white" />
                            <p className="text-white/50 text-sm">Loading PDF...</p>
                        </div>
                    </div>
                )}

                <iframe
                    src={`${pdfUrl}#toolbar=0&navpanes=0&scrollbar=1&view=FitH`}
                    className="w-full h-full bg-neutral-900"
                    title={`Paper ${decodedArxivId}`}
                    style={{ border: "none" }}
                    onLoad={() => setIsLoading(false)}
                />
            </motion.div>
        </div>
    );
}
