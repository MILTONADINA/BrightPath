//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_engagement_transition_response_dto.g.dart';

/// AlumniContributionEngagementTransitionResponseDto
///
/// Properties:
/// * [id]
/// * [family]
/// * [state]
/// * [transitionVersion] - Append-only transition version
/// * [scheduledAt]
/// * [completionEvidenceRef]
/// * [settled]
/// * [custody]
/// * [monetaryAmount]
@BuiltValue()
abstract class AlumniContributionEngagementTransitionResponseDto
    implements
        Built<
          AlumniContributionEngagementTransitionResponseDto,
          AlumniContributionEngagementTransitionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'family')
  AlumniContributionEngagementTransitionResponseDtoFamilyEnum get family;
  // enum familyEnum {  engagement,  };

  @BuiltValueField(wireName: r'state')
  AlumniContributionEngagementTransitionResponseDtoStateEnum get state;
  // enum stateEnum {  SCHEDULED,  COMPLETED_EVIDENCED,  };

  /// Append-only transition version
  @BuiltValueField(wireName: r'transition_version')
  num get transitionVersion;

  @BuiltValueField(wireName: r'scheduled_at')
  DateTime? get scheduledAt;

  @BuiltValueField(wireName: r'completion_evidence_ref')
  String? get completionEvidenceRef;

  @BuiltValueField(wireName: r'settled')
  bool get settled;

  @BuiltValueField(wireName: r'custody')
  bool get custody;

  @BuiltValueField(wireName: r'monetary_amount')
  AlumniContributionEngagementTransitionResponseDtoMonetaryAmountEnum?
  get monetaryAmount;
  // enum monetaryAmountEnum {  ,  };

  AlumniContributionEngagementTransitionResponseDto._();

  factory AlumniContributionEngagementTransitionResponseDto([
    void updates(AlumniContributionEngagementTransitionResponseDtoBuilder b),
  ]) = _$AlumniContributionEngagementTransitionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniContributionEngagementTransitionResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionEngagementTransitionResponseDto>
  get serializer =>
      _$AlumniContributionEngagementTransitionResponseDtoSerializer();
}

class _$AlumniContributionEngagementTransitionResponseDtoSerializer
    implements
        PrimitiveSerializer<AlumniContributionEngagementTransitionResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionEngagementTransitionResponseDto,
    _$AlumniContributionEngagementTransitionResponseDto,
  ];

  @override
  final String wireName = r'AlumniContributionEngagementTransitionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionEngagementTransitionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(
        AlumniContributionEngagementTransitionResponseDtoFamilyEnum,
      ),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        AlumniContributionEngagementTransitionResponseDtoStateEnum,
      ),
    );
    yield r'transition_version';
    yield serializers.serialize(
      object.transitionVersion,
      specifiedType: const FullType(num),
    );
    yield r'scheduled_at';
    yield object.scheduledAt == null
        ? null
        : serializers.serialize(
            object.scheduledAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'completion_evidence_ref';
    yield object.completionEvidenceRef == null
        ? null
        : serializers.serialize(
            object.completionEvidenceRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'settled';
    yield serializers.serialize(
      object.settled,
      specifiedType: const FullType(bool),
    );
    yield r'custody';
    yield serializers.serialize(
      object.custody,
      specifiedType: const FullType(bool),
    );
    yield r'monetary_amount';
    yield object.monetaryAmount == null
        ? null
        : serializers.serialize(
            object.monetaryAmount,
            specifiedType: const FullType.nullable(
              AlumniContributionEngagementTransitionResponseDtoMonetaryAmountEnum,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionEngagementTransitionResponseDto object, {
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
    required AlumniContributionEngagementTransitionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'family':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionEngagementTransitionResponseDtoFamilyEnum,
                    ),
                  )
                  as AlumniContributionEngagementTransitionResponseDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionEngagementTransitionResponseDtoStateEnum,
                    ),
                  )
                  as AlumniContributionEngagementTransitionResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'transition_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.transitionVersion = valueDes;
          break;
        case r'scheduled_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.scheduledAt = valueDes;
          break;
        case r'completion_evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.completionEvidenceRef = valueDes;
          break;
        case r'settled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.settled = valueDes;
          break;
        case r'custody':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.custody = valueDes;
          break;
        case r'monetary_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AlumniContributionEngagementTransitionResponseDtoMonetaryAmountEnum,
                    ),
                  )
                  as AlumniContributionEngagementTransitionResponseDtoMonetaryAmountEnum?;
          if (valueDes == null) continue;
          result.monetaryAmount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniContributionEngagementTransitionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionEngagementTransitionResponseDtoBuilder();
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

class AlumniContributionEngagementTransitionResponseDtoFamilyEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'engagement')
  static const AlumniContributionEngagementTransitionResponseDtoFamilyEnum
  engagement =
      _$alumniContributionEngagementTransitionResponseDtoFamilyEnum_engagement;

  static Serializer<AlumniContributionEngagementTransitionResponseDtoFamilyEnum>
  get serializer =>
      _$alumniContributionEngagementTransitionResponseDtoFamilyEnumSerializer;

  const AlumniContributionEngagementTransitionResponseDtoFamilyEnum._(
    String name,
  ) : super(name);

  static BuiltSet<AlumniContributionEngagementTransitionResponseDtoFamilyEnum>
  get values =>
      _$alumniContributionEngagementTransitionResponseDtoFamilyEnumValues;
  static AlumniContributionEngagementTransitionResponseDtoFamilyEnum valueOf(
    String name,
  ) => _$alumniContributionEngagementTransitionResponseDtoFamilyEnumValueOf(
    name,
  );
}

class AlumniContributionEngagementTransitionResponseDtoStateEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHEDULED')
  static const AlumniContributionEngagementTransitionResponseDtoStateEnum
  SCHEDULED =
      _$alumniContributionEngagementTransitionResponseDtoStateEnum_SCHEDULED;
  @BuiltValueEnumConst(wireName: r'COMPLETED_EVIDENCED')
  static const AlumniContributionEngagementTransitionResponseDtoStateEnum
  COMPLETED_EVIDENCED =
      _$alumniContributionEngagementTransitionResponseDtoStateEnum_COMPLETED_EVIDENCED;

  static Serializer<AlumniContributionEngagementTransitionResponseDtoStateEnum>
  get serializer =>
      _$alumniContributionEngagementTransitionResponseDtoStateEnumSerializer;

  const AlumniContributionEngagementTransitionResponseDtoStateEnum._(
    String name,
  ) : super(name);

  static BuiltSet<AlumniContributionEngagementTransitionResponseDtoStateEnum>
  get values =>
      _$alumniContributionEngagementTransitionResponseDtoStateEnumValues;
  static AlumniContributionEngagementTransitionResponseDtoStateEnum valueOf(
    String name,
  ) =>
      _$alumniContributionEngagementTransitionResponseDtoStateEnumValueOf(name);
}

class AlumniContributionEngagementTransitionResponseDtoMonetaryAmountEnum
    extends EnumClass {
  static Serializer<
    AlumniContributionEngagementTransitionResponseDtoMonetaryAmountEnum
  >
  get serializer =>
      _$alumniContributionEngagementTransitionResponseDtoMonetaryAmountEnumSerializer;

  const AlumniContributionEngagementTransitionResponseDtoMonetaryAmountEnum._(
    String name,
  ) : super(name);

  static BuiltSet<
    AlumniContributionEngagementTransitionResponseDtoMonetaryAmountEnum
  >
  get values =>
      _$alumniContributionEngagementTransitionResponseDtoMonetaryAmountEnumValues;
  static AlumniContributionEngagementTransitionResponseDtoMonetaryAmountEnum
  valueOf(String name) =>
      _$alumniContributionEngagementTransitionResponseDtoMonetaryAmountEnumValueOf(
        name,
      );
}
