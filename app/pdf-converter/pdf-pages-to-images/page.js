import PDFTool from "../../../components/pdf-converter";

export const metadata = {
  title: "PDF Pages To Images Online | DigiTool",
  description: "Use DigiTool to pdf pages to images online with a simple browser-based PDF utility. Process your PDF documents easily without installing additional software.",
};

export default function Page() {
  return <PDFTool tool="pdf-pages-to-images" />;
}
