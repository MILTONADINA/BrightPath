//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jobs_moderation_dto.g.dart';

/// AlumniJobsModerationDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency)
/// * [decision]
/// * [reason]
/// * [expectedVersion] - Posting version the decision was made on (CAS)
@BuiltValue()
abstract class AlumniJobsModerationDto
    implements Built<AlumniJobsModerationDto, AlumniJobsModerationDtoBuilder> {
  /// Client intent id (idempotency)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'decision')
  AlumniJobsModerationDtoDecisionEnum get decision;
  // enum decisionEnum {  APPROVED,  REJECTED,  WITHDRAWN,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Posting version the decision was made on (CAS)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  AlumniJobsModerationDto._();

  factory AlumniJobsModerationDto([
    void updates(AlumniJobsModerationDtoBuilder b),
  ]) = _$AlumniJobsModerationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJobsModerationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJobsModerationDto> get serializer =>
      _$AlumniJobsModerationDtoSerializer();
}

class _$AlumniJobsModerationDtoSerializer
    implements PrimitiveSerializer<AlumniJobsModerationDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJobsModerationDto,
    _$AlumniJobsModerationDto,
  ];

  @override
  final String wireName = r'AlumniJobsModerationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJobsModerationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(AlumniJobsModerationDtoDecisionEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJobsModerationDto object, {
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
    required AlumniJobsModerationDtoBuilder result,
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
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniJobsModerationDtoDecisionEnum,
                    ),
                  )
                  as AlumniJobsModerationDtoDecisionEnum;
          result.decision = valueDes;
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJobsModerationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJobsModerationDtoBuilder();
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

class AlumniJobsModerationDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const AlumniJobsModerationDtoDecisionEnum APPROVED =
      _$alumniJobsModerationDtoDecisionEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const AlumniJobsModerationDtoDecisionEnum REJECTED =
      _$alumniJobsModerationDtoDecisionEnum_REJECTED;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const AlumniJobsModerationDtoDecisionEnum WITHDRAWN =
      _$alumniJobsModerationDtoDecisionEnum_WITHDRAWN;

  static Serializer<AlumniJobsModerationDtoDecisionEnum> get serializer =>
      _$alumniJobsModerationDtoDecisionEnumSerializer;

  const AlumniJobsModerationDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<AlumniJobsModerationDtoDecisionEnum> get values =>
      _$alumniJobsModerationDtoDecisionEnumValues;
  static AlumniJobsModerationDtoDecisionEnum valueOf(String name) =>
      _$alumniJobsModerationDtoDecisionEnumValueOf(name);
}
