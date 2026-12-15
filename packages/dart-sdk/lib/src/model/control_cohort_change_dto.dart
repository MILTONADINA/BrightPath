//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'control_cohort_change_dto.g.dart';

/// ControlCohortChangeDto
///
/// Properties:
/// * [actorRef]
/// * [document] - Exact signed cohort-change envelope string.
/// * [membership] - Exact canonical membership bytes whose sha256 is membership_digest.
/// * [intentId] - Readable cohortChangeIdempotencyKey of this signed document, target and revision; also used for elevation and intent lookup.
@BuiltValue()
abstract class ControlCohortChangeDto
    implements Built<ControlCohortChangeDto, ControlCohortChangeDtoBuilder> {
  @BuiltValueField(wireName: r'actor_ref')
  String get actorRef;

  /// Exact signed cohort-change envelope string.
  @BuiltValueField(wireName: r'document')
  String get document;

  /// Exact canonical membership bytes whose sha256 is membership_digest.
  @BuiltValueField(wireName: r'membership')
  String get membership;

  /// Readable cohortChangeIdempotencyKey of this signed document, target and revision; also used for elevation and intent lookup.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  ControlCohortChangeDto._();

  factory ControlCohortChangeDto(
          [void updates(ControlCohortChangeDtoBuilder b)]) =
      _$ControlCohortChangeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ControlCohortChangeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ControlCohortChangeDto> get serializer =>
      _$ControlCohortChangeDtoSerializer();
}

class _$ControlCohortChangeDtoSerializer
    implements PrimitiveSerializer<ControlCohortChangeDto> {
  @override
  final Iterable<Type> types = const [
    ControlCohortChangeDto,
    _$ControlCohortChangeDto
  ];

  @override
  final String wireName = r'ControlCohortChangeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ControlCohortChangeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'actor_ref';
    yield serializers.serialize(
      object.actorRef,
      specifiedType: const FullType(String),
    );
    yield r'document';
    yield serializers.serialize(
      object.document,
      specifiedType: const FullType(String),
    );
    yield r'membership';
    yield serializers.serialize(
      object.membership,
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
    ControlCohortChangeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ControlCohortChangeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'actor_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.actorRef = valueDes;
          break;
        case r'document':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.document = valueDes;
          break;
        case r'membership':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.membership = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  ControlCohortChangeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ControlCohortChangeDtoBuilder();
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
