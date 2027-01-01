using System;
using System.Collections.Generic;
using UnityEngine;

namespace NodeEditorFramework
{
	public class NodeKnob
	{
		public Node body;
		public string name, typeID;
		public bool isConnected;
		internal Node linked;

		public Node GetNodeAcrossConnection() => linked;
		public T GetCustomNodeAcrossConnection<T>() where T : Node => (T)linked;
	}

	public class NodeInput : NodeKnob
	{
		internal int output;

		public NodeOutput connection => linked == null ? null : linked.Outputs[output];
	}

	public class NodeMultiInput : NodeInput { }

	public class NodeOutput : NodeKnob { }

	public abstract class Node : ScriptableObject
	{
		[SerializeField] private KnobNames _knobNames;
		[SerializeField] private Node[] _linked;
		[SerializeField] private byte[] _links;

		[NonSerialized] protected NodeCanvas parentCanvas;
		[NonSerialized] protected int index = -1;
		[NonSerialized] private List<NodeInput> inputs;
		[NonSerialized] private List<NodeOutput> outputs;

		public NodeCanvas ParentCanvas
		{
			get => parentCanvas;
			set => parentCanvas = value;
		}

		public List<NodeInput> Inputs
		{
			get
			{
				if (inputs == null)
				{
					MakeKnobs();
				}
				return inputs;
			}
		}

		public List<NodeOutput> Outputs
		{
			get
			{
				if (outputs == null)
				{
					MakeKnobs();
				}
				return outputs;
			}
		}

		public abstract string GetID { get; }

		private void MakeKnobs()
		{
			inputs = new List<NodeInput>();
			outputs = new List<NodeOutput>();
			for (int i = 0; i < _links.Length; i++)
			{
				NodeKnob knob;
				if (i < _knobNames.inputs)
				{
					NodeInput input = _knobNames.multi[i] ? new NodeMultiInput() : new NodeInput();
					input.output = _links[i] >> 1;
					inputs.Add(input);
					knob = input;
				}
				else
				{
					NodeOutput output = new NodeOutput();
					outputs.Add(output);
					knob = output;
				}
				knob.body = this;
				knob.name = _knobNames.names[i];
				knob.typeID = _knobNames.types[i];
				knob.isConnected = (_links[i] & 1) == 1;
				knob.linked = _linked[i];
			}
		}

		public void SetNodeNumber(NodeCanvas canvas)
		{
			index = GetNodeNumber(force: false, canvas);
		}

		protected int GetNodeNumber(bool force = false, NodeCanvas canvas = null)
		{
			if (canvas == null || index != -1 && !force)
			{
				return index;
			}
			int found = canvas.nodes.IndexOf(this);
			return found < 0 ? index : found;
		}

		protected void OnEnable()
		{
			NodeEnable();
		}

		protected virtual void NodeEnable()
		{
		}
	}
}
