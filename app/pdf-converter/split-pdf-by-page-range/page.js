import PDFTool from "../../../components/pdf-converter";

export const metadata = {
  title: "Split PDF By Page Range Online | DigiTool",
  description: "Use DigiTool to split pdf by page range online with a simple browser-based PDF utility. Process your PDF documents easily without installing additional software.",
};

export default function Page() {
  return <PDFTool tool="split-pdf-by-page-range" />;
}
