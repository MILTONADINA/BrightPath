//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_evidence_component_dto.g.dart';

/// LearnerMembershipEvidenceComponentDto
///
/// Properties:
/// * [key] - Component key named by the policy version
/// * [state]
/// * [versionRef] - Opaque reference to the evidence version
@BuiltValue()
abstract class LearnerMembershipEvidenceComponentDto
    implements
        Built<
          LearnerMembershipEvidenceComponentDto,
          LearnerMembershipEvidenceComponentDtoBuilder
        > {
  /// Component key named by the policy version
  @BuiltValueField(wireName: r'key')
  String get key;

  @BuiltValueField(wireName: r'state')
  LearnerMembershipEvidenceComponentDtoStateEnum get state;
  // enum stateEnum {  approved,  unpublished,  contested,  missing,  };

  /// Opaque reference to the evidence version
  @BuiltValueField(wireName: r'version_ref')
  String get versionRef;

  LearnerMembershipEvidenceComponentDto._();

  factory LearnerMembershipEvidenceComponentDto([
    void updates(LearnerMembershipEvidenceComponentDtoBuilder b),
  ]) = _$LearnerMembershipEvidenceComponentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipEvidenceComponentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipEvidenceComponentDto> get serializer =>
      _$LearnerMembershipEvidenceComponentDtoSerializer();
}

class _$LearnerMembershipEvidenceComponentDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipEvidenceComponentDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipEvidenceComponentDto,
    _$LearnerMembershipEvidenceComponentDto,
  ];

  @override
  final String wireName = r'LearnerMembershipEvidenceComponentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipEvidenceComponentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'key';
    yield serializers.serialize(
      object.key,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        LearnerMembershipEvidenceComponentDtoStateEnum,
      ),
    );
    yield r'version_ref';
    yield serializers.serialize(
      object.versionRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipEvidenceComponentDto object, {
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
    required LearnerMembershipEvidenceComponentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.key = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipEvidenceComponentDtoStateEnum,
                    ),
                  )
                  as LearnerMembershipEvidenceComponentDtoStateEnum;
          result.state = valueDes;
          break;
        case r'version_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.versionRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipEvidenceComponentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipEvidenceComponentDtoBuilder();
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

class LearnerMembershipEvidenceComponentDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approved')
  static const LearnerMembershipEvidenceComponentDtoStateEnum approved =
      _$learnerMembershipEvidenceComponentDtoStateEnum_approved;
  @BuiltValueEnumConst(wireName: r'unpublished')
  static const LearnerMembershipEvidenceComponentDtoStateEnum unpublished =
      _$learnerMembershipEvidenceComponentDtoStateEnum_unpublished;
  @BuiltValueEnumConst(wireName: r'contested')
  static const LearnerMembershipEvidenceComponentDtoStateEnum contested =
      _$learnerMembershipEvidenceComponentDtoStateEnum_contested;
  @BuiltValueEnumConst(wireName: r'missing')
  static const LearnerMembershipEvidenceComponentDtoStateEnum missing =
      _$learnerMembershipEvidenceComponentDtoStateEnum_missing;

  static Serializer<LearnerMembershipEvidenceComponentDtoStateEnum>
  get serializer => _$learnerMembershipEvidenceComponentDtoStateEnumSerializer;

  const LearnerMembershipEvidenceComponentDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipEvidenceComponentDtoStateEnum> get values =>
      _$learnerMembershipEvidenceComponentDtoStateEnumValues;
  static LearnerMembershipEvidenceComponentDtoStateEnum valueOf(String name) =>
      _$learnerMembershipEvidenceComponentDtoStateEnumValueOf(name);
}
