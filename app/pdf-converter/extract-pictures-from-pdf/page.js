import PDFTool from "../../../components/pdf-converter";

export const metadata = {
  title: "Extract Pictures From PDF Online | DigiTool",
  description: "Use DigiTool to extract pictures from pdf online with a simple browser-based PDF utility. Process your PDF documents easily without installing additional software.",
};

export default function Page() {
  return <PDFTool tool="extract-pictures-from-pdf" />;
}
