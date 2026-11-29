import PDFTool from "../../../components/pdf-converter";

export const metadata = {
  title: "Reorder PDF Pages Online | DigiTool",
  description: "Use DigiTool to reorder pdf pages online with a simple browser-based PDF utility. Process your PDF documents easily without installing additional software.",
};

export default function Page() {
  return <PDFTool tool="reorder-pdf-pages" />;
}
