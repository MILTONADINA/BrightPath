//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_exam_attempt_dto.g.dart';

/// RecordExamAttemptDto
///
/// Properties:
/// * [attemptKind] - Attempt kind
/// * [reason] - Reason for the additional attempt
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class RecordExamAttemptDto
    implements Built<RecordExamAttemptDto, RecordExamAttemptDtoBuilder> {
  /// Attempt kind
  @BuiltValueField(wireName: r'attempt_kind')
  RecordExamAttemptDtoAttemptKindEnum get attemptKind;
  // enum attemptKindEnum {  supplementary,  retake,  deferred,  };

  /// Reason for the additional attempt
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordExamAttemptDto._();

  factory RecordExamAttemptDto([void updates(RecordExamAttemptDtoBuilder b)]) =
      _$RecordExamAttemptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordExamAttemptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordExamAttemptDto> get serializer =>
      _$RecordExamAttemptDtoSerializer();
}

class _$RecordExamAttemptDtoSerializer
    implements PrimitiveSerializer<RecordExamAttemptDto> {
  @override
  final Iterable<Type> types = const [
    RecordExamAttemptDto,
    _$RecordExamAttemptDto,
  ];

  @override
  final String wireName = r'RecordExamAttemptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordExamAttemptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'attempt_kind';
    yield serializers.serialize(
      object.attemptKind,
      specifiedType: const FullType(RecordExamAttemptDtoAttemptKindEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordExamAttemptDto object, {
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
    required RecordExamAttemptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'attempt_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordExamAttemptDtoAttemptKindEnum,
                    ),
                  )
                  as RecordExamAttemptDtoAttemptKindEnum;
          result.attemptKind = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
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
  RecordExamAttemptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordExamAttemptDtoBuilder();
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

class RecordExamAttemptDtoAttemptKindEnum extends EnumClass {
  /// Attempt kind
  @BuiltValueEnumConst(wireName: r'supplementary')
  static const RecordExamAttemptDtoAttemptKindEnum supplementary =
      _$recordExamAttemptDtoAttemptKindEnum_supplementary;

  /// Attempt kind
  @BuiltValueEnumConst(wireName: r'retake')
  static const RecordExamAttemptDtoAttemptKindEnum retake =
      _$recordExamAttemptDtoAttemptKindEnum_retake;

  /// Attempt kind
  @BuiltValueEnumConst(wireName: r'deferred')
  static const RecordExamAttemptDtoAttemptKindEnum deferred_ =
      _$recordExamAttemptDtoAttemptKindEnum_deferred_;

  static Serializer<RecordExamAttemptDtoAttemptKindEnum> get serializer =>
      _$recordExamAttemptDtoAttemptKindEnumSerializer;

  const RecordExamAttemptDtoAttemptKindEnum._(String name) : super(name);

  static BuiltSet<RecordExamAttemptDtoAttemptKindEnum> get values =>
      _$recordExamAttemptDtoAttemptKindEnumValues;
  static RecordExamAttemptDtoAttemptKindEnum valueOf(String name) =>
      _$recordExamAttemptDtoAttemptKindEnumValueOf(name);
}
