//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'toggle_automation_workflow_dto.g.dart';

/// ToggleAutomationWorkflowDto
///
/// Properties:
/// * [enabled] - New enabled state for the workflow
@BuiltValue()
abstract class ToggleAutomationWorkflowDto
    implements
        Built<ToggleAutomationWorkflowDto, ToggleAutomationWorkflowDtoBuilder> {
  /// New enabled state for the workflow
  @BuiltValueField(wireName: r'enabled')
  bool get enabled;

  ToggleAutomationWorkflowDto._();

  factory ToggleAutomationWorkflowDto([
    void updates(ToggleAutomationWorkflowDtoBuilder b),
  ]) = _$ToggleAutomationWorkflowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ToggleAutomationWorkflowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ToggleAutomationWorkflowDto> get serializer =>
      _$ToggleAutomationWorkflowDtoSerializer();
}

class _$ToggleAutomationWorkflowDtoSerializer
    implements PrimitiveSerializer<ToggleAutomationWorkflowDto> {
  @override
  final Iterable<Type> types = const [
    ToggleAutomationWorkflowDto,
    _$ToggleAutomationWorkflowDto,
  ];

  @override
  final String wireName = r'ToggleAutomationWorkflowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ToggleAutomationWorkflowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'enabled';
    yield serializers.serialize(
      object.enabled,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ToggleAutomationWorkflowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ToggleAutomationWorkflowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enabled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ToggleAutomationWorkflowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ToggleAutomationWorkflowDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
