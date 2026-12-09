//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_intent_dto.g.dart';

/// WorkLeaveIntentDto
///
/// Properties:
/// * [intentId]
@BuiltValue()
abstract class WorkLeaveIntentDto
    implements Built<WorkLeaveIntentDto, WorkLeaveIntentDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  WorkLeaveIntentDto._();

  factory WorkLeaveIntentDto([void updates(WorkLeaveIntentDtoBuilder b)]) =
      _$WorkLeaveIntentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveIntentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveIntentDto> get serializer =>
      _$WorkLeaveIntentDtoSerializer();
}

class _$WorkLeaveIntentDtoSerializer
    implements PrimitiveSerializer<WorkLeaveIntentDto> {
  @override
  final Iterable<Type> types = const [WorkLeaveIntentDto, _$WorkLeaveIntentDto];

  @override
  final String wireName = r'WorkLeaveIntentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveIntentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveIntentDto object, {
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
    required WorkLeaveIntentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveIntentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveIntentDtoBuilder();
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
