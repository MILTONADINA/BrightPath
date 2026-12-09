//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'discard_registration_draft_dto.g.dart';

/// DiscardRegistrationDraftDto
///
/// Properties:
/// * [organizationId]
/// * [studentId] - Learner the draft belongs to
/// * [programmeKey]
/// * [periodKey]
/// * [intentId] - Idempotency key for this discard
/// * [baseVersion] - Draft version discarded
@BuiltValue()
abstract class DiscardRegistrationDraftDto
    implements
        Built<DiscardRegistrationDraftDto, DiscardRegistrationDraftDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Learner the draft belongs to
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'programme_key')
  String get programmeKey;

  @BuiltValueField(wireName: r'period_key')
  String get periodKey;

  /// Idempotency key for this discard
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Draft version discarded
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  DiscardRegistrationDraftDto._();

  factory DiscardRegistrationDraftDto([
    void updates(DiscardRegistrationDraftDtoBuilder b),
  ]) = _$DiscardRegistrationDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DiscardRegistrationDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DiscardRegistrationDraftDto> get serializer =>
      _$DiscardRegistrationDraftDtoSerializer();
}

class _$DiscardRegistrationDraftDtoSerializer
    implements PrimitiveSerializer<DiscardRegistrationDraftDto> {
  @override
  final Iterable<Type> types = const [
    DiscardRegistrationDraftDto,
    _$DiscardRegistrationDraftDto,
  ];

  @override
  final String wireName = r'DiscardRegistrationDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DiscardRegistrationDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'programme_key';
    yield serializers.serialize(
      object.programmeKey,
      specifiedType: const FullType(String),
    );
    yield r'period_key';
    yield serializers.serialize(
      object.periodKey,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DiscardRegistrationDraftDto object, {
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
    required DiscardRegistrationDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'programme_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programmeKey = valueDes;
          break;
        case r'period_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodKey = valueDes;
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DiscardRegistrationDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DiscardRegistrationDraftDtoBuilder();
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
