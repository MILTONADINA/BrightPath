//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/learner_membership_evidence_component_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_evidence_dto.g.dart';

/// LearnerMembershipEvidenceDto
///
/// Properties:
/// * [snapshotRef] - Opaque reference to the frozen evidence snapshot
/// * [components]
@BuiltValue()
abstract class LearnerMembershipEvidenceDto
    implements
        Built<
          LearnerMembershipEvidenceDto,
          LearnerMembershipEvidenceDtoBuilder
        > {
  /// Opaque reference to the frozen evidence snapshot
  @BuiltValueField(wireName: r'snapshot_ref')
  String get snapshotRef;

  @BuiltValueField(wireName: r'components')
  BuiltList<LearnerMembershipEvidenceComponentDto> get components;

  LearnerMembershipEvidenceDto._();

  factory LearnerMembershipEvidenceDto([
    void updates(LearnerMembershipEvidenceDtoBuilder b),
  ]) = _$LearnerMembershipEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipEvidenceDto> get serializer =>
      _$LearnerMembershipEvidenceDtoSerializer();
}

class _$LearnerMembershipEvidenceDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipEvidenceDto,
    _$LearnerMembershipEvidenceDto,
  ];

  @override
  final String wireName = r'LearnerMembershipEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'snapshot_ref';
    yield serializers.serialize(
      object.snapshotRef,
      specifiedType: const FullType(String),
    );
    yield r'components';
    yield serializers.serialize(
      object.components,
      specifiedType: const FullType(BuiltList, [
        FullType(LearnerMembershipEvidenceComponentDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipEvidenceDto object, {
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
    required LearnerMembershipEvidenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'snapshot_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.snapshotRef = valueDes;
          break;
        case r'components':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LearnerMembershipEvidenceComponentDto),
                    ]),
                  )
                  as BuiltList<LearnerMembershipEvidenceComponentDto>;
          result.components.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipEvidenceDtoBuilder();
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
