"""Score KnowFlow AI on detailed_handbook.pdf.  Run:  python evaluate.py"""
import re
import time

import rag

DOC = "detailed_handbook.pdf"
# (question, patterns that must all appear in the answer, page); page None = not in document
CASES = [
    ("How many employees does the company have?", [r"\b240\b"], 1),
    ("What are the office timings?", [r"9:30", r"6:30"], 2),
    ("What happens if I am late three times in a month?", [r"half"], 2),
    ("How many earned leaves can be carried forward?", [r"\b30\b"], 3),
    ("How many days of maternity leave are there?", [r"\b182\b"], 3),
    ("When can a new employee work from home?", [r"\b(3|three) months"], 4),
    ("What is the health insurance cover?", [r"\b(5|five) lakh|5,00,000"], 5),
    ("How often must I change my password?", [r"\b90\b"], 6),
    ("What is the hotel limit in a metro city?", [r"4,?500"], 7),
    ("What is the notice period after confirmation?", [r"\b60\b"], 8),
    ("I am on probation and want to resign. What notice must I give?", [r"\b30\b"], 8),
    ("Does the company provide free lunch?", [], None),
]


def main():
    if DOC not in rag.list_documents():
        raise SystemExit(f"Upload {DOC} in the app first.")
    passed = 0
    for number, (question, patterns, page) in enumerate(CASES, start=1):
        start = time.time()
        result = rag.ask(question)
        seconds = time.time() - start
        answer = result["answer"]
        if page is None:
            ok, found = rag.NOT_FOUND in answer, "n/a"
        else:
            ok = all(re.search(p, answer, re.IGNORECASE) for p in patterns)
            metas = rag.get_collection().query(
                query_texts=[question], n_results=rag.TOP_K)["metadatas"][0]
            found = "yes" if any(m["source"] == DOC and m["page"] == page for m in metas) else "NO"
        passed += ok
        print(f"{number:2}. {'PASS' if ok else 'FAIL'} | right page retrieved: {found} | {seconds:.1f}s | {question}")
        if not ok:
            print(f"    Answer: {answer}")
    print(f"\nScore: {passed}/{len(CASES)}  (model: {rag.MODEL})")


if __name__ == "__main__":
    main()
