import PDFTool from "../../../components/pdf-converter";

export const metadata = {
  title: "Split PDF Into Individual Pages Online | DigiTool",
  description: "Use DigiTool to split pdf into individual pages online with a simple browser-based PDF utility. Process your PDF documents easily without installing additional software.",
};

export default function Page() {
  return <PDFTool tool="split-pdf-into-individual-pages" />;
}
