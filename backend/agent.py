import os
import json
import re
import time
from bs4 import BeautifulSoup
from google import genai
from google.genai import types
from sqlalchemy.orm.attributes import flag_modified
from database import SessionLocal
import models
from dotenv import load_dotenv

load_dotenv()

# ============================================================
# Configuration
# ============================================================
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = "gemini-2.5-flash"
THROTTLE_SECONDS = 0

def get_gemini_client():
    if not GEMINI_API_KEY:
        print("WARNING: GEMINI_API_KEY not set")
        return None
    return genai.Client(api_key=GEMINI_API_KEY)

def call_llm(prompt: str) -> str:
    client = get_gemini_client()
    if not client:
        return json.dumps({"answer": {"ai_summary": "Mocked Final Summary due to missing API Key", "comments_summary": "Mocked Sentiment"}})
    
    if THROTTLE_SECONDS > 0:
        time.sleep(THROTTLE_SECONDS)
        
    response = client.models.generate_content(model=GEMINI_MODEL, contents=prompt)
    return response.text

def merge_links(db_link_data: dict, incoming_link_data: dict) -> dict:
    """Uses LLM to intelligently merge two conflicting link records."""
    client = get_gemini_client()
    if not client:
        return incoming_link_data
        
    prompt = f"""
    I have two records for the same URL. I need you to intelligently merge them into a single record.
    Preserve all non-empty fields, merge tags and lists (without duplicates), and combine summaries intelligently without losing important details.
    
    Record 1 (Database):
    {json.dumps(db_link_data, indent=2)}
    
    Record 2 (Incoming JSON):
    {json.dumps(incoming_link_data, indent=2)}
    
    Return the merged record strictly as valid JSON exactly matching the original JSON object structure. Do not output anything other than JSON.
    """
    try:
        if THROTTLE_SECONDS > 0:
            time.sleep(THROTTLE_SECONDS)
        response = client.models.generate_content(
            model=GEMINI_MODEL, 
            contents=prompt,
            config=types.GenerateContentConfig(response_mime_type="application/json")
        )
        return json.loads(response.text)
    except Exception as e:
        print(f"Agent Merge error: {e}")
        return incoming_link_data

# ============================================================
# Tools
# ============================================================
tools_registry = {}

def tool(func):
    """Decorator that registers a function as a tool"""
    tools_registry[func.__name__] = func
    return func

@tool
def fetch_youtube_transcripts(url: str) -> str:
    """Fetch transcript for a YouTube video."""
    return json.dumps({"transcript": "Mock Transcript: In this video, we talk about the latest tech trends... This is an insightful analysis."})

@tool
def fetch_youtube_comments(url: str) -> str:
    """Fetch comments for a YouTube video."""
    return json.dumps({"comments": "Mock Comments: Great video! | I totally disagree with point 2. | This helped me a lot, thanks."})

@tool
def fetch_instagram_video_link(url: str) -> str:
    """Fetch the actual video content link from an Instagram post."""
    return json.dumps({"video_link": "https://instagram.com/p/mocked_video.mp4", "description": "Mocked description of the video content."})

@tool
def fetch_instagram_comments(url: str) -> str:
    """Fetch comments for an Instagram post."""
    return json.dumps({"comments": "Mock Comments: Love this post! ❤️ | So aesthetic ✨ | Where did you buy that?"})

# ============================================================
# System Prompt
# ============================================================
system_prompt = """You are an intelligent agent responsible for analyzing web links and summarizing them.

You have access to the following tools:

1. fetch_youtube_transcripts(url: str) -> str
   Get the transcript for a YouTube video URL.
   
2. fetch_youtube_comments(url: str) -> str
   Get the comments for a YouTube video URL.

3. fetch_instagram_video_link(url: str) -> str
   Get the video content link and description for an Instagram post URL.

4. fetch_instagram_comments(url: str) -> str
   Get the comments for an Instagram post URL.

You must respond in ONE of these two JSON formats:

If you need to use a tool:
{"tool_name": "<name>", "tool_arguments": {"<arg_name>": "<value>"}}

If you have all the information you need and are ready to provide the final answer, provide it in this format exactly:
{"answer": {"ai_summary": "<summary of the content>", "comments_summary": "<summary of comments sentiment>"}}

IMPORTANT RULES:
- Respond with ONLY the JSON. No other text. No markdown code fences.
- Use tools when you need real data from the links.
- After receiving a tool result, either use another tool or provide your final answer.
- Always gather both content (transcript/video_link) and comments before formulating your final answer.
"""

# ============================================================
# Parser
# ============================================================
def parse_llm_response(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        lines = text.split("\n")
        lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
        if text.startswith("json"):
            text = text[4:].strip()

    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    json_match = re.search(r'\{.*\}', text, re.DOTALL)
    if json_match:
        try:
            return json.loads(json_match.group())
        except json.JSONDecodeError:
            pass

    raise ValueError(f"Could not parse LLM response: {text[:200]}")

# ============================================================
# Agent Loop
# ============================================================
def run_agent_loop(link_id: int, debug: bool = False):
    if debug:
        import pdb
        pdb.set_trace()
        
    db = SessionLocal()
    try:
        link = db.query(models.Link).filter(models.Link.id == link_id).first()
        if not link:
            return
        
        link.status = "processing"
        db.commit()

        user_query = f"Please analyze this {link.platform} link: {link.url}"
        
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_query},
        ]
        
        log = models.AgentLog(link_id=link_id, step="Initialize Agent", action="Start Loop", result=user_query)
        db.add(log)
        db.commit()

        max_iterations = 6
        for iteration in range(max_iterations):
            
            # Build prompt
            prompt = ""
            for msg in messages:
                if msg["role"] == "system":
                    prompt += msg["content"] + "\n\n"
                elif msg["role"] == "user":
                    prompt += f"User: {msg['content']}\n\n"
                elif msg["role"] == "assistant":
                    prompt += f"Assistant: {msg['content']}\n\n"
                elif msg["role"] == "tool":
                    prompt += f"Tool Result: {msg['content']}\n\n"

            log_llm = models.AgentLog(link_id=link_id, step=f"Iteration {iteration+1}", action="LLM Call", result="Calling LLM...")
            db.add(log_llm)
            db.commit()

            response_text = call_llm(prompt)
            
            try:
                parsed = parse_llm_response(response_text)
            except ValueError as e:
                log_err = models.AgentLog(link_id=link_id, step=f"Iteration {iteration+1}", action="Parse Error", result=str(e))
                db.add(log_err)
                db.commit()
                messages.append({"role": "assistant", "content": response_text})
                messages.append({"role": "user", "content": "Please respond with valid JSON only. No markdown, no extra text."})
                continue

            if "answer" in parsed:
                ans = parsed["answer"]
                log_ans = models.AgentLog(link_id=link_id, step=f"Iteration {iteration+1}", action="Final Answer", result=json.dumps(ans))
                db.add(log_ans)
                
                current_data = dict(link.data) if link.data else {}
                current_data["ai_summary"] = ans.get("ai_summary", "")
                current_data["comments_summary"] = ans.get("comments_summary", "")
                link.data = current_data
                flag_modified(link, "data")
                link.status = "done"
                db.commit()
                return

            if "tool_name" in parsed:
                tool_name = parsed["tool_name"]
                tool_args = parsed.get("tool_arguments", {})
                
                log_tool = models.AgentLog(link_id=link_id, step=f"Iteration {iteration+1}", action=f"Tool Call: {tool_name}", result=json.dumps(tool_args))
                db.add(log_tool)
                db.commit()

                if tool_name not in tools_registry:
                    error_msg = json.dumps({"error": f"Unknown tool: {tool_name}. Available: {list(tools_registry.keys())}"})
                    messages.append({"role": "assistant", "content": response_text})
                    messages.append({"role": "tool", "content": error_msg})
                    continue

                tool_result = tools_registry[tool_name](**tool_args)
                
                log_res = models.AgentLog(link_id=link_id, step=f"Iteration {iteration+1}", action=f"Tool Result: {tool_name}", result=tool_result)
                db.add(log_res)
                db.commit()

                messages.append({"role": "assistant", "content": response_text})
                messages.append({"role": "tool", "content": tool_result})

        # Max iterations reached
        log_max = models.AgentLog(link_id=link_id, step="Agent End", action="Max Iterations", result="Agent could not complete the task in the given iterations.")
        db.add(log_max)
        link.status = "error"
        db.commit()
        
    except Exception as e:
        if link:
            link.status = "error"
            db.commit()
        print(f"Error in agent loop: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    import argparse
    from database import SessionLocal
    
    parser = argparse.ArgumentParser(description="Test Agent Standalone")
    parser.add_argument("--link-id", type=int, help="Link ID from database to run the agent against")
    parser.add_argument("--mock-youtube", action="store_true", help="Run a mock Youtube agent loop")
    parser.add_argument("--mock-instagram", action="store_true", help="Run a mock Instagram agent loop")
    parser.add_argument("--pdb", action="store_true", help="Drop into pdb debugger before running the agent")
    args = parser.parse_args()
    
    if args.pdb:
        print("[*] Note: --pdb passed, execution will pause inside run_agent_loop()")
    
    if args.link_id:
        print(f"[*] Running agent for existing Link ID: {args.link_id}")
        run_agent_loop(args.link_id, debug=args.pdb)
        print("[*] Done.")
    elif args.mock_youtube or args.mock_instagram:
        db = SessionLocal()
        try:
            platform = "youtube" if args.mock_youtube else "instagram"
            url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ" if args.mock_youtube else "https://www.instagram.com/p/mock123/"
            
            mock_link = models.Link(
                url=url,
                title=f"Mock {platform.capitalize()} Link",
                platform=platform,
                status="unprocessed"
            )
            db.add(mock_link)
            db.commit()
            db.refresh(mock_link)
            
            print(f"[*] Created mock {platform} link with ID: {mock_link.id}")
            run_agent_loop(mock_link.id, debug=args.pdb)
            print("[*] Finished running agent.")
            
            # Print the resulting data
            db.refresh(mock_link)
            print("[*] Resulting Link Data:")
            print(json.dumps(mock_link.data, indent=2))
        finally:
            db.close()
    else:
        parser.print_help()
