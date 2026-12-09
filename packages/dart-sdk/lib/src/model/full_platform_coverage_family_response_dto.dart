//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'full_platform_coverage_family_response_dto.g.dart';

/// FullPlatformCoverageFamilyResponseDto
///
/// Properties:
/// * [familyId]
/// * [state]
/// * [outstandingOutcome] - Count of outstanding (unmapped) required outcomes
/// * [evidenceRefs] - Retained evidence references (at most 100)
@BuiltValue()
abstract class FullPlatformCoverageFamilyResponseDto
    implements
        Built<
          FullPlatformCoverageFamilyResponseDto,
          FullPlatformCoverageFamilyResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'familyId')
  String get familyId;

  @BuiltValueField(wireName: r'state')
  FullPlatformCoverageFamilyResponseDtoStateEnum get state;
  // enum stateEnum {  EVIDENCED,  ENABLED_IN_PROFILE,  DISABLED_RUNTIME,  LATER_TRANCHE,  };

  /// Count of outstanding (unmapped) required outcomes
  @BuiltValueField(wireName: r'outstandingOutcome')
  num get outstandingOutcome;

  /// Retained evidence references (at most 100)
  @BuiltValueField(wireName: r'evidenceRefs')
  BuiltList<String> get evidenceRefs;

  FullPlatformCoverageFamilyResponseDto._();

  factory FullPlatformCoverageFamilyResponseDto([
    void updates(FullPlatformCoverageFamilyResponseDtoBuilder b),
  ]) = _$FullPlatformCoverageFamilyResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FullPlatformCoverageFamilyResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FullPlatformCoverageFamilyResponseDto> get serializer =>
      _$FullPlatformCoverageFamilyResponseDtoSerializer();
}

class _$FullPlatformCoverageFamilyResponseDtoSerializer
    implements PrimitiveSerializer<FullPlatformCoverageFamilyResponseDto> {
  @override
  final Iterable<Type> types = const [
    FullPlatformCoverageFamilyResponseDto,
    _$FullPlatformCoverageFamilyResponseDto,
  ];

  @override
  final String wireName = r'FullPlatformCoverageFamilyResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FullPlatformCoverageFamilyResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'familyId';
    yield serializers.serialize(
      object.familyId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        FullPlatformCoverageFamilyResponseDtoStateEnum,
      ),
    );
    yield r'outstandingOutcome';
    yield serializers.serialize(
      object.outstandingOutcome,
      specifiedType: const FullType(num),
    );
    yield r'evidenceRefs';
    yield serializers.serialize(
      object.evidenceRefs,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FullPlatformCoverageFamilyResponseDto object, {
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
    required FullPlatformCoverageFamilyResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'familyId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.familyId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FullPlatformCoverageFamilyResponseDtoStateEnum,
                    ),
                  )
                  as FullPlatformCoverageFamilyResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'outstandingOutcome':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.outstandingOutcome = valueDes;
          break;
        case r'evidenceRefs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.evidenceRefs.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FullPlatformCoverageFamilyResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FullPlatformCoverageFamilyResponseDtoBuilder();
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

class FullPlatformCoverageFamilyResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EVIDENCED')
  static const FullPlatformCoverageFamilyResponseDtoStateEnum EVIDENCED =
      _$fullPlatformCoverageFamilyResponseDtoStateEnum_EVIDENCED;
  @BuiltValueEnumConst(wireName: r'ENABLED_IN_PROFILE')
  static const FullPlatformCoverageFamilyResponseDtoStateEnum
  ENABLED_IN_PROFILE =
      _$fullPlatformCoverageFamilyResponseDtoStateEnum_ENABLED_IN_PROFILE;
  @BuiltValueEnumConst(wireName: r'DISABLED_RUNTIME')
  static const FullPlatformCoverageFamilyResponseDtoStateEnum DISABLED_RUNTIME =
      _$fullPlatformCoverageFamilyResponseDtoStateEnum_DISABLED_RUNTIME;
  @BuiltValueEnumConst(wireName: r'LATER_TRANCHE')
  static const FullPlatformCoverageFamilyResponseDtoStateEnum LATER_TRANCHE =
      _$fullPlatformCoverageFamilyResponseDtoStateEnum_LATER_TRANCHE;

  static Serializer<FullPlatformCoverageFamilyResponseDtoStateEnum>
  get serializer => _$fullPlatformCoverageFamilyResponseDtoStateEnumSerializer;

  const FullPlatformCoverageFamilyResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<FullPlatformCoverageFamilyResponseDtoStateEnum> get values =>
      _$fullPlatformCoverageFamilyResponseDtoStateEnumValues;
  static FullPlatformCoverageFamilyResponseDtoStateEnum valueOf(String name) =>
      _$fullPlatformCoverageFamilyResponseDtoStateEnumValueOf(name);
}
