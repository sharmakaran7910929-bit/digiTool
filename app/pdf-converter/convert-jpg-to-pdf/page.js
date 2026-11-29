import PDFTool from "../../../components/pdf-converter";

export const metadata = {
  title: "Convert JPG To PDF Online | DigiTool",
  description: "Use DigiTool to convert jpg to pdf online with a simple browser-based PDF utility. Process your PDF documents easily without installing additional software.",
};

export default function Page() {
  return <PDFTool tool="convert-jpg-to-pdf" />;
}
