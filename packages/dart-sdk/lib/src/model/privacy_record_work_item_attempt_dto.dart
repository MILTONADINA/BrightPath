//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_record_work_item_attempt_dto.g.dart';

/// PrivacyRecordWorkItemAttemptDto
///
/// Properties:
/// * [attemptId] - Stable attempt id; replaying it changes nothing
/// * [outcome]
@BuiltValue()
abstract class PrivacyRecordWorkItemAttemptDto
    implements
        Built<
          PrivacyRecordWorkItemAttemptDto,
          PrivacyRecordWorkItemAttemptDtoBuilder
        > {
  /// Stable attempt id; replaying it changes nothing
  @BuiltValueField(wireName: r'attempt_id')
  String get attemptId;

  @BuiltValueField(wireName: r'outcome')
  PrivacyRecordWorkItemAttemptDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  DONE,  FAILED,  };

  PrivacyRecordWorkItemAttemptDto._();

  factory PrivacyRecordWorkItemAttemptDto([
    void updates(PrivacyRecordWorkItemAttemptDtoBuilder b),
  ]) = _$PrivacyRecordWorkItemAttemptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyRecordWorkItemAttemptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyRecordWorkItemAttemptDto> get serializer =>
      _$PrivacyRecordWorkItemAttemptDtoSerializer();
}

class _$PrivacyRecordWorkItemAttemptDtoSerializer
    implements PrimitiveSerializer<PrivacyRecordWorkItemAttemptDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyRecordWorkItemAttemptDto,
    _$PrivacyRecordWorkItemAttemptDto,
  ];

  @override
  final String wireName = r'PrivacyRecordWorkItemAttemptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyRecordWorkItemAttemptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'attempt_id';
    yield serializers.serialize(
      object.attemptId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(PrivacyRecordWorkItemAttemptDtoOutcomeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyRecordWorkItemAttemptDto object, {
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
    required PrivacyRecordWorkItemAttemptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'attempt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attemptId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyRecordWorkItemAttemptDtoOutcomeEnum,
                    ),
                  )
                  as PrivacyRecordWorkItemAttemptDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyRecordWorkItemAttemptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyRecordWorkItemAttemptDtoBuilder();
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

class PrivacyRecordWorkItemAttemptDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DONE')
  static const PrivacyRecordWorkItemAttemptDtoOutcomeEnum DONE =
      _$privacyRecordWorkItemAttemptDtoOutcomeEnum_DONE;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const PrivacyRecordWorkItemAttemptDtoOutcomeEnum FAILED =
      _$privacyRecordWorkItemAttemptDtoOutcomeEnum_FAILED;

  static Serializer<PrivacyRecordWorkItemAttemptDtoOutcomeEnum>
  get serializer => _$privacyRecordWorkItemAttemptDtoOutcomeEnumSerializer;

  const PrivacyRecordWorkItemAttemptDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<PrivacyRecordWorkItemAttemptDtoOutcomeEnum> get values =>
      _$privacyRecordWorkItemAttemptDtoOutcomeEnumValues;
  static PrivacyRecordWorkItemAttemptDtoOutcomeEnum valueOf(String name) =>
      _$privacyRecordWorkItemAttemptDtoOutcomeEnumValueOf(name);
}
