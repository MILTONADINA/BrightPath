//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_learner_relationship_revoke_dto.g.dart';

/// IdentityLearnerRelationshipRevokeDto
///
/// Properties:
/// * [intentId] - Client intent id (zero-or-one effect)
/// * [expectedVersion] - Version the caller last read (compare-and-set)
/// * [evidenceRef] - Opaque evidence reference for this transition
@BuiltValue()
abstract class IdentityLearnerRelationshipRevokeDto
    implements
        Built<
          IdentityLearnerRelationshipRevokeDto,
          IdentityLearnerRelationshipRevokeDtoBuilder
        > {
  /// Client intent id (zero-or-one effect)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the caller last read (compare-and-set)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// Opaque evidence reference for this transition
  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  IdentityLearnerRelationshipRevokeDto._();

  factory IdentityLearnerRelationshipRevokeDto([
    void updates(IdentityLearnerRelationshipRevokeDtoBuilder b),
  ]) = _$IdentityLearnerRelationshipRevokeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityLearnerRelationshipRevokeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityLearnerRelationshipRevokeDto> get serializer =>
      _$IdentityLearnerRelationshipRevokeDtoSerializer();
}

class _$IdentityLearnerRelationshipRevokeDtoSerializer
    implements PrimitiveSerializer<IdentityLearnerRelationshipRevokeDto> {
  @override
  final Iterable<Type> types = const [
    IdentityLearnerRelationshipRevokeDto,
    _$IdentityLearnerRelationshipRevokeDto,
  ];

  @override
  final String wireName = r'IdentityLearnerRelationshipRevokeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityLearnerRelationshipRevokeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    if (object.evidenceRef != null) {
      yield r'evidence_ref';
      yield serializers.serialize(
        object.evidenceRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityLearnerRelationshipRevokeDto object, {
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
    required IdentityLearnerRelationshipRevokeDtoBuilder result,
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityLearnerRelationshipRevokeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityLearnerRelationshipRevokeDtoBuilder();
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
