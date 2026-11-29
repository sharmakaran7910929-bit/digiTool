import PDFTool from "../../../components/pdf-converter";

export const metadata = {
  title: "Reduce PDF Size Online | DigiTool",
  description: "Use DigiTool to reduce pdf size online with a simple browser-based PDF utility. Process your PDF documents easily without installing additional software.",
};

export default function Page() {
  return <PDFTool tool="reduce-pdf-size" />;
}
