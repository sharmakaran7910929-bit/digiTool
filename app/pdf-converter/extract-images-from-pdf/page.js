import PDFTool from "../../../components/pdf-converter";

export const metadata = {
  title: "Extract Images From PDF Online | DigiTool",
  description: "Use DigiTool to extract images from pdf online with a simple browser-based PDF utility. Process your PDF documents easily without installing additional software.",
};

export default function Page() {
  return <PDFTool tool="extract-images-from-pdf" />;
}
