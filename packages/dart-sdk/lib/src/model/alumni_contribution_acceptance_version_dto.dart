//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_acceptance_version_dto.g.dart';

/// AlumniContributionAcceptanceVersionDto
///
/// Properties:
/// * [versionNo]
/// * [valuationPolicyVersionId]
/// * [custodyOutcome]
/// * [acceptedAt]
/// * [correctsVersionNo] - Version this record corrects; null for an acceptance
@BuiltValue()
abstract class AlumniContributionAcceptanceVersionDto
    implements
        Built<
          AlumniContributionAcceptanceVersionDto,
          AlumniContributionAcceptanceVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'valuation_policy_version_id')
  String get valuationPolicyVersionId;

  @BuiltValueField(wireName: r'custody_outcome')
  AlumniContributionAcceptanceVersionDtoCustodyOutcomeEnum get custodyOutcome;
  // enum custodyOutcomeEnum {  pending,  received,  partially_received,  not_received,  };

  @BuiltValueField(wireName: r'accepted_at')
  DateTime get acceptedAt;

  /// Version this record corrects; null for an acceptance
  @BuiltValueField(wireName: r'corrects_version_no')
  num? get correctsVersionNo;

  AlumniContributionAcceptanceVersionDto._();

  factory AlumniContributionAcceptanceVersionDto([
    void updates(AlumniContributionAcceptanceVersionDtoBuilder b),
  ]) = _$AlumniContributionAcceptanceVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionAcceptanceVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionAcceptanceVersionDto> get serializer =>
      _$AlumniContributionAcceptanceVersionDtoSerializer();
}

class _$AlumniContributionAcceptanceVersionDtoSerializer
    implements PrimitiveSerializer<AlumniContributionAcceptanceVersionDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionAcceptanceVersionDto,
    _$AlumniContributionAcceptanceVersionDto,
  ];

  @override
  final String wireName = r'AlumniContributionAcceptanceVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionAcceptanceVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'valuation_policy_version_id';
    yield serializers.serialize(
      object.valuationPolicyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'custody_outcome';
    yield serializers.serialize(
      object.custodyOutcome,
      specifiedType: const FullType(
        AlumniContributionAcceptanceVersionDtoCustodyOutcomeEnum,
      ),
    );
    yield r'accepted_at';
    yield serializers.serialize(
      object.acceptedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'corrects_version_no';
    yield object.correctsVersionNo == null
        ? null
        : serializers.serialize(
            object.correctsVersionNo,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionAcceptanceVersionDto object, {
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
    required AlumniContributionAcceptanceVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'valuation_policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.valuationPolicyVersionId = valueDes;
          break;
        case r'custody_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionAcceptanceVersionDtoCustodyOutcomeEnum,
                    ),
                  )
                  as AlumniContributionAcceptanceVersionDtoCustodyOutcomeEnum;
          result.custodyOutcome = valueDes;
          break;
        case r'accepted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.acceptedAt = valueDes;
          break;
        case r'corrects_version_no':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.correctsVersionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniContributionAcceptanceVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionAcceptanceVersionDtoBuilder();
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

class AlumniContributionAcceptanceVersionDtoCustodyOutcomeEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const AlumniContributionAcceptanceVersionDtoCustodyOutcomeEnum
  pending = _$alumniContributionAcceptanceVersionDtoCustodyOutcomeEnum_pending;
  @BuiltValueEnumConst(wireName: r'received')
  static const AlumniContributionAcceptanceVersionDtoCustodyOutcomeEnum
  received =
      _$alumniContributionAcceptanceVersionDtoCustodyOutcomeEnum_received;
  @BuiltValueEnumConst(wireName: r'partially_received')
  static const AlumniContributionAcceptanceVersionDtoCustodyOutcomeEnum
  partiallyReceived =
      _$alumniContributionAcceptanceVersionDtoCustodyOutcomeEnum_partiallyReceived;
  @BuiltValueEnumConst(wireName: r'not_received')
  static const AlumniContributionAcceptanceVersionDtoCustodyOutcomeEnum
  notReceived =
      _$alumniContributionAcceptanceVersionDtoCustodyOutcomeEnum_notReceived;

  static Serializer<AlumniContributionAcceptanceVersionDtoCustodyOutcomeEnum>
  get serializer =>
      _$alumniContributionAcceptanceVersionDtoCustodyOutcomeEnumSerializer;

  const AlumniContributionAcceptanceVersionDtoCustodyOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<AlumniContributionAcceptanceVersionDtoCustodyOutcomeEnum>
  get values =>
      _$alumniContributionAcceptanceVersionDtoCustodyOutcomeEnumValues;
  static AlumniContributionAcceptanceVersionDtoCustodyOutcomeEnum valueOf(
    String name,
  ) => _$alumniContributionAcceptanceVersionDtoCustodyOutcomeEnumValueOf(name);
}
