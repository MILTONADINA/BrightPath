//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/security_ops_typed_reference_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_ops_incident_evidence_dto.g.dart';

/// SecurityOpsIncidentEvidenceDto
///
/// Properties:
/// * [intentId]
/// * [description]
/// * [personsInvolved]
/// * [witnesses]
/// * [typedReferences]
/// * [reason] - Why this version exists
@BuiltValue()
abstract class SecurityOpsIncidentEvidenceDto
    implements
        Built<
          SecurityOpsIncidentEvidenceDto,
          SecurityOpsIncidentEvidenceDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'description')
  String get description;

  @BuiltValueField(wireName: r'persons_involved')
  BuiltList<String>? get personsInvolved;

  @BuiltValueField(wireName: r'witnesses')
  BuiltList<String>? get witnesses;

  @BuiltValueField(wireName: r'typed_references')
  BuiltList<SecurityOpsTypedReferenceDto>? get typedReferences;

  /// Why this version exists
  @BuiltValueField(wireName: r'reason')
  String get reason;

  SecurityOpsIncidentEvidenceDto._();

  factory SecurityOpsIncidentEvidenceDto([
    void updates(SecurityOpsIncidentEvidenceDtoBuilder b),
  ]) = _$SecurityOpsIncidentEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityOpsIncidentEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityOpsIncidentEvidenceDto> get serializer =>
      _$SecurityOpsIncidentEvidenceDtoSerializer();
}

class _$SecurityOpsIncidentEvidenceDtoSerializer
    implements PrimitiveSerializer<SecurityOpsIncidentEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    SecurityOpsIncidentEvidenceDto,
    _$SecurityOpsIncidentEvidenceDto,
  ];

  @override
  final String wireName = r'SecurityOpsIncidentEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityOpsIncidentEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    if (object.personsInvolved != null) {
      yield r'persons_involved';
      yield serializers.serialize(
        object.personsInvolved,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.witnesses != null) {
      yield r'witnesses';
      yield serializers.serialize(
        object.witnesses,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.typedReferences != null) {
      yield r'typed_references';
      yield serializers.serialize(
        object.typedReferences,
        specifiedType: const FullType(BuiltList, [
          FullType(SecurityOpsTypedReferenceDto),
        ]),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityOpsIncidentEvidenceDto object, {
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
    required SecurityOpsIncidentEvidenceDtoBuilder result,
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
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'persons_involved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.personsInvolved.replace(valueDes);
          break;
        case r'witnesses':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.witnesses.replace(valueDes);
          break;
        case r'typed_references':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SecurityOpsTypedReferenceDto),
                    ]),
                  )
                  as BuiltList<SecurityOpsTypedReferenceDto>;
          result.typedReferences.replace(valueDes);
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityOpsIncidentEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityOpsIncidentEvidenceDtoBuilder();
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
