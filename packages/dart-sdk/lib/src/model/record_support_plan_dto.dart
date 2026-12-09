//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_support_plan_dto.g.dart';

/// RecordSupportPlanDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [studentId]
/// * [planBody]
@BuiltValue()
abstract class RecordSupportPlanDto
    implements Built<RecordSupportPlanDto, RecordSupportPlanDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'plan_body')
  String get planBody;

  RecordSupportPlanDto._();

  factory RecordSupportPlanDto([void updates(RecordSupportPlanDtoBuilder b)]) =
      _$RecordSupportPlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordSupportPlanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordSupportPlanDto> get serializer =>
      _$RecordSupportPlanDtoSerializer();
}

class _$RecordSupportPlanDtoSerializer
    implements PrimitiveSerializer<RecordSupportPlanDto> {
  @override
  final Iterable<Type> types = const [
    RecordSupportPlanDto,
    _$RecordSupportPlanDto,
  ];

  @override
  final String wireName = r'RecordSupportPlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordSupportPlanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'plan_body';
    yield serializers.serialize(
      object.planBody,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordSupportPlanDto object, {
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
    required RecordSupportPlanDtoBuilder result,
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'plan_body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.planBody = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordSupportPlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordSupportPlanDtoBuilder();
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
