#!/usr/bin/env python3
"""Generate dev/eurooffice/files/frame-*.docx: templates of a teacher with a top line and a large frame that the
assistant has to fill, one for every way such a frame is built:

  frame-cell     one table: the top line, below it one merged cell that empty paragraphs keep open over the page
  frame-table    a table of its own with a fixed height, text above and below it
  frame-textbox  a text box
  frame-shape    a shape that has no text yet

and frame-sheets, a document that is already in use: three sheets that follow each other without a page break, with lines to
write on in their frames, and a page with a task whose box to draw in is not a frame.

Uses only the Python standard library."""
import os
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
NS = " ".join(f'xmlns:{k}="{v}"' for k, v in {
    "w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "wp": "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing",
    "wps": "http://schemas.microsoft.com/office/word/2010/wordprocessingShape",
    "mc": "http://schemas.openxmlformats.org/markup-compatibility/2006",
}.items())
HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
PACKAGE = "http://schemas.openxmlformats.org/package/2006"
OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
MAIN = "application/vnd.openxmlformats-officedocument.wordprocessingml"
PARTS = {
    "[Content_Types].xml": f"""{HEAD}<Types xmlns="{PACKAGE}/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="{MAIN}.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="{MAIN}.styles+xml"/>
</Types>""",
    "_rels/.rels": f"""{HEAD}<Relationships xmlns="{PACKAGE}/relationships">
  <Relationship Id="rId1" Type="{OFFICE}/officeDocument" Target="word/document.xml"/>
</Relationships>""",
    "word/_rels/document.xml.rels": f"""{HEAD}<Relationships xmlns="{PACKAGE}/relationships">
  <Relationship Id="rId1" Type="{OFFICE}/styles" Target="styles.xml"/>
</Relationships>""",
    "word/styles.xml": f"""{HEAD}<w:styles {NS}><w:docDefaults><w:rPrDefault><w:rPr>
  <w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="22"/><w:lang w:val="de-DE"/></w:rPr></w:rPrDefault></w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
</w:styles>""",
}
SECTION = ('<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" '
           'w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>')
WIDTH = 9638  # of the text, in twentieths of a point
COLOR = "1F6FB2"
EMPTY = "<w:p/>"


def para(text, size=22):
    return f'<w:p><w:r><w:rPr><w:sz w:val="{size}"/></w:rPr><w:t xml:space="preserve">{text}</w:t></w:r></w:p>'


def cell(content, span=1, columns=1):
    grid = f'<w:gridSpan w:val="{span}"/>' if span > 1 else ""
    return f'<w:tc><w:tcPr><w:tcW w:w="{WIDTH * span // columns}" w:type="dxa"/>{grid}</w:tcPr>{content}</w:tc>'


def table(columns, *rows):
    sides = "".join(f'<w:{side} w:val="single" w:sz="12" w:space="0" w:color="{COLOR}"/>'
                    for side in ("top", "left", "bottom", "right", "insideH", "insideV"))
    grid = f'<w:gridCol w:w="{WIDTH // columns}"/>' * columns
    return (f'<w:tbl><w:tblPr><w:tblW w:w="{WIDTH}" w:type="dxa"/><w:tblBorders>{sides}</w:tblBorders>'
            f'<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>{grid}</w:tblGrid>{"".join(rows)}</w:tbl>')


def row(cells, height=None):
    exact = f'<w:trPr><w:trHeight w:val="{height}" w:hRule="exact"/></w:trPr>' if height else ""
    return f'<w:tr>{exact}{"".join(cells)}</w:tr>'


def shape(content=""):
    """A rounded frame of 17 x 21 cm; with content it is a text box."""
    size = 'cx="6120000" cy="7560000"'
    text = f"<wps:txbx><w:txbxContent>{content}</w:txbxContent></wps:txbx>" if content else ""
    return ('<w:p><w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing><wp:anchor distT="0" distB="0" '
            'distL="114300" distR="114300" simplePos="0" relativeHeight="251659264" behindDoc="0" locked="0" '
            'layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/>'
            '<wp:positionH relativeFrom="column"><wp:posOffset>0</wp:posOffset></wp:positionH>'
            '<wp:positionV relativeFrom="paragraph"><wp:posOffset>180000</wp:posOffset></wp:positionV>'
            f'<wp:extent {size}/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/>'
            '<wp:docPr id="2" name="Rahmen"/><wp:cNvGraphicFramePr/><a:graphic>'
            '<a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape">'
            f'<wps:wsp><wps:cNvSpPr/><wps:spPr><a:xfrm><a:off x="0" y="0"/><a:ext {size}/></a:xfrm>'
            '<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 4000"/></a:avLst></a:prstGeom><a:noFill/>'
            f'<a:ln w="19050"><a:solidFill><a:srgbClr val="{COLOR}"/></a:solidFill></a:ln></wps:spPr>{text}'
            '<wps:bodyPr lIns="180000" tIns="180000" rIns="180000" bIns="180000" anchor="t"/></wps:wsp>'
            '</a:graphicData></a:graphic></wp:anchor></w:drawing></mc:Choice></mc:AlternateContent></w:r></w:p>')


def writing_line():
    return ('<w:p><w:pPr><w:tabs><w:tab w:val="right" w:leader="underscore" w:pos="8500"/></w:tabs></w:pPr>'
            '<w:r><w:tab/></w:r></w:p>')


def sheet(title):
    content = para(title) + writing_line() * 5 + EMPTY * 48
    return table(3, row([cell(para(text, 28), columns=3) for text in FIELDS]), row([cell(content, 3, 3)])) + EMPTY


FIELDS = ("Name: ____________", "Mathematik", "Datum: __________")
TOP = row([cell(para(text), columns=3) for text in FIELDS])
TOP_LINE = table(3, TOP)
TEMPLATES = {
    # the text of the top line is larger than the default: new content has to take it over
    "frame-cell": table(3, row([cell(para(text, 28), columns=3) for text in FIELDS]), row([cell(EMPTY * 50, 3, 3)])) + EMPTY,
    "frame-table": TOP_LINE + EMPTY + table(1, row([cell(EMPTY)], 11500)) + para("Viel Erfolg!"),
    "frame-textbox": TOP_LINE + shape(EMPTY),
    "frame-shape": TOP_LINE + shape(),
    "frame-sheets": "".join(sheet(f"Blatt {letter}") for letter in "ABC")
                    + para("Aufgabe 1: Zeichne ein Haus.").replace("<w:p>", "<w:p><w:pPr><w:pageBreakBefore/></w:pPr>", 1)
                    + table(1, row([cell(EMPTY)], 6000)) + EMPTY,
}

for name, body in TEMPLATES.items():
    file = os.path.join(HERE, "files", name + ".docx")
    with zipfile.ZipFile(file, "w", zipfile.ZIP_DEFLATED) as z:
        for part, xml in PARTS.items():
            z.writestr(part, xml)
        z.writestr("word/document.xml", f"{HEAD}<w:document {NS}><w:body>{body}{SECTION}</w:body></w:document>")
    print(file)
