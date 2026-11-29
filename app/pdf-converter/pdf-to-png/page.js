import PDFTool from "../../../components/pdf-converter";

export const metadata = {
  title: "PDF To PNG Online | DigiTool",
  description: "Use DigiTool to pdf to png online with a simple browser-based PDF utility. Process your PDF documents easily without installing additional software.",
};

export default function Page() {
  return <PDFTool tool="pdf-to-png" />;
}
