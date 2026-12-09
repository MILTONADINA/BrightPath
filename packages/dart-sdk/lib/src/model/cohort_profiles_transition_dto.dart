//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cohort_profiles_signature_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_transition_dto.g.dart';

/// CohortProfilesTransitionDto
///
/// Properties:
/// * [intentId] - Stable intent id; a replay with a different body is refused
/// * [targetState]
/// * [expectedState] - State the caller decided from (compare-and-set)
/// * [signatures] - Signatures over \"<manifest_digest>:<expected_state>-><target_state>:<intent_id>\"
@BuiltValue()
abstract class CohortProfilesTransitionDto
    implements
        Built<CohortProfilesTransitionDto, CohortProfilesTransitionDtoBuilder> {
  /// Stable intent id; a replay with a different body is refused
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'target_state')
  CohortProfilesTransitionDtoTargetStateEnum get targetState;
  // enum targetStateEnum {  ACTIVE,  SUSPENDED,  REVOKED,  };

  /// State the caller decided from (compare-and-set)
  @BuiltValueField(wireName: r'expected_state')
  CohortProfilesTransitionDtoExpectedStateEnum get expectedState;
  // enum expectedStateEnum {  ADMITTED,  ACTIVE,  SUSPENDED,  REVOKED,  SUPERSEDED,  };

  /// Signatures over \"<manifest_digest>:<expected_state>-><target_state>:<intent_id>\"
  @BuiltValueField(wireName: r'signatures')
  BuiltList<CohortProfilesSignatureDto> get signatures;

  CohortProfilesTransitionDto._();

  factory CohortProfilesTransitionDto([
    void updates(CohortProfilesTransitionDtoBuilder b),
  ]) = _$CohortProfilesTransitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesTransitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesTransitionDto> get serializer =>
      _$CohortProfilesTransitionDtoSerializer();
}

class _$CohortProfilesTransitionDtoSerializer
    implements PrimitiveSerializer<CohortProfilesTransitionDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesTransitionDto,
    _$CohortProfilesTransitionDto,
  ];

  @override
  final String wireName = r'CohortProfilesTransitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesTransitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'target_state';
    yield serializers.serialize(
      object.targetState,
      specifiedType: const FullType(CohortProfilesTransitionDtoTargetStateEnum),
    );
    yield r'expected_state';
    yield serializers.serialize(
      object.expectedState,
      specifiedType: const FullType(
        CohortProfilesTransitionDtoExpectedStateEnum,
      ),
    );
    yield r'signatures';
    yield serializers.serialize(
      object.signatures,
      specifiedType: const FullType(BuiltList, [
        FullType(CohortProfilesSignatureDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesTransitionDto object, {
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
    required CohortProfilesTransitionDtoBuilder result,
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
        case r'target_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesTransitionDtoTargetStateEnum,
                    ),
                  )
                  as CohortProfilesTransitionDtoTargetStateEnum;
          result.targetState = valueDes;
          break;
        case r'expected_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesTransitionDtoExpectedStateEnum,
                    ),
                  )
                  as CohortProfilesTransitionDtoExpectedStateEnum;
          result.expectedState = valueDes;
          break;
        case r'signatures':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CohortProfilesSignatureDto),
                    ]),
                  )
                  as BuiltList<CohortProfilesSignatureDto>;
          result.signatures.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesTransitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesTransitionDtoBuilder();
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

class CohortProfilesTransitionDtoTargetStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const CohortProfilesTransitionDtoTargetStateEnum ACTIVE =
      _$cohortProfilesTransitionDtoTargetStateEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const CohortProfilesTransitionDtoTargetStateEnum SUSPENDED =
      _$cohortProfilesTransitionDtoTargetStateEnum_SUSPENDED;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const CohortProfilesTransitionDtoTargetStateEnum REVOKED =
      _$cohortProfilesTransitionDtoTargetStateEnum_REVOKED;

  static Serializer<CohortProfilesTransitionDtoTargetStateEnum>
  get serializer => _$cohortProfilesTransitionDtoTargetStateEnumSerializer;

  const CohortProfilesTransitionDtoTargetStateEnum._(String name) : super(name);

  static BuiltSet<CohortProfilesTransitionDtoTargetStateEnum> get values =>
      _$cohortProfilesTransitionDtoTargetStateEnumValues;
  static CohortProfilesTransitionDtoTargetStateEnum valueOf(String name) =>
      _$cohortProfilesTransitionDtoTargetStateEnumValueOf(name);
}

class CohortProfilesTransitionDtoExpectedStateEnum extends EnumClass {
  /// State the caller decided from (compare-and-set)
  @BuiltValueEnumConst(wireName: r'ADMITTED')
  static const CohortProfilesTransitionDtoExpectedStateEnum ADMITTED =
      _$cohortProfilesTransitionDtoExpectedStateEnum_ADMITTED;

  /// State the caller decided from (compare-and-set)
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const CohortProfilesTransitionDtoExpectedStateEnum ACTIVE =
      _$cohortProfilesTransitionDtoExpectedStateEnum_ACTIVE;

  /// State the caller decided from (compare-and-set)
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const CohortProfilesTransitionDtoExpectedStateEnum SUSPENDED =
      _$cohortProfilesTransitionDtoExpectedStateEnum_SUSPENDED;

  /// State the caller decided from (compare-and-set)
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const CohortProfilesTransitionDtoExpectedStateEnum REVOKED =
      _$cohortProfilesTransitionDtoExpectedStateEnum_REVOKED;

  /// State the caller decided from (compare-and-set)
  @BuiltValueEnumConst(wireName: r'SUPERSEDED')
  static const CohortProfilesTransitionDtoExpectedStateEnum SUPERSEDED =
      _$cohortProfilesTransitionDtoExpectedStateEnum_SUPERSEDED;

  static Serializer<CohortProfilesTransitionDtoExpectedStateEnum>
  get serializer => _$cohortProfilesTransitionDtoExpectedStateEnumSerializer;

  const CohortProfilesTransitionDtoExpectedStateEnum._(String name)
    : super(name);

  static BuiltSet<CohortProfilesTransitionDtoExpectedStateEnum> get values =>
      _$cohortProfilesTransitionDtoExpectedStateEnumValues;
  static CohortProfilesTransitionDtoExpectedStateEnum valueOf(String name) =>
      _$cohortProfilesTransitionDtoExpectedStateEnumValueOf(name);
}
