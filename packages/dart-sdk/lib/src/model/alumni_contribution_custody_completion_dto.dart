//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_custody_completion_dto.g.dart';

/// AlumniContributionCustodyCompletionDto
///
/// Properties:
/// * [acceptanceVersionNo]
/// * [evidenceReference] - Independent custody evidence reference
/// * [custodyOutcome]
/// * [completedAt]
@BuiltValue()
abstract class AlumniContributionCustodyCompletionDto
    implements
        Built<
          AlumniContributionCustodyCompletionDto,
          AlumniContributionCustodyCompletionDtoBuilder
        > {
  @BuiltValueField(wireName: r'acceptance_version_no')
  num get acceptanceVersionNo;

  /// Independent custody evidence reference
  @BuiltValueField(wireName: r'evidence_reference')
  String get evidenceReference;

  @BuiltValueField(wireName: r'custody_outcome')
  AlumniContributionCustodyCompletionDtoCustodyOutcomeEnum get custodyOutcome;
  // enum custodyOutcomeEnum {  received,  partially_received,  };

  @BuiltValueField(wireName: r'completed_at')
  DateTime get completedAt;

  AlumniContributionCustodyCompletionDto._();

  factory AlumniContributionCustodyCompletionDto([
    void updates(AlumniContributionCustodyCompletionDtoBuilder b),
  ]) = _$AlumniContributionCustodyCompletionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionCustodyCompletionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionCustodyCompletionDto> get serializer =>
      _$AlumniContributionCustodyCompletionDtoSerializer();
}

class _$AlumniContributionCustodyCompletionDtoSerializer
    implements PrimitiveSerializer<AlumniContributionCustodyCompletionDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionCustodyCompletionDto,
    _$AlumniContributionCustodyCompletionDto,
  ];

  @override
  final String wireName = r'AlumniContributionCustodyCompletionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionCustodyCompletionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'acceptance_version_no';
    yield serializers.serialize(
      object.acceptanceVersionNo,
      specifiedType: const FullType(num),
    );
    yield r'evidence_reference';
    yield serializers.serialize(
      object.evidenceReference,
      specifiedType: const FullType(String),
    );
    yield r'custody_outcome';
    yield serializers.serialize(
      object.custodyOutcome,
      specifiedType: const FullType(
        AlumniContributionCustodyCompletionDtoCustodyOutcomeEnum,
      ),
    );
    yield r'completed_at';
    yield serializers.serialize(
      object.completedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionCustodyCompletionDto object, {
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
    required AlumniContributionCustodyCompletionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'acceptance_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.acceptanceVersionNo = valueDes;
          break;
        case r'evidence_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceReference = valueDes;
          break;
        case r'custody_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionCustodyCompletionDtoCustodyOutcomeEnum,
                    ),
                  )
                  as AlumniContributionCustodyCompletionDtoCustodyOutcomeEnum;
          result.custodyOutcome = valueDes;
          break;
        case r'completed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.completedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniContributionCustodyCompletionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionCustodyCompletionDtoBuilder();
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

class AlumniContributionCustodyCompletionDtoCustodyOutcomeEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'received')
  static const AlumniContributionCustodyCompletionDtoCustodyOutcomeEnum
  received =
      _$alumniContributionCustodyCompletionDtoCustodyOutcomeEnum_received;
  @BuiltValueEnumConst(wireName: r'partially_received')
  static const AlumniContributionCustodyCompletionDtoCustodyOutcomeEnum
  partiallyReceived =
      _$alumniContributionCustodyCompletionDtoCustodyOutcomeEnum_partiallyReceived;

  static Serializer<AlumniContributionCustodyCompletionDtoCustodyOutcomeEnum>
  get serializer =>
      _$alumniContributionCustodyCompletionDtoCustodyOutcomeEnumSerializer;

  const AlumniContributionCustodyCompletionDtoCustodyOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<AlumniContributionCustodyCompletionDtoCustodyOutcomeEnum>
  get values =>
      _$alumniContributionCustodyCompletionDtoCustodyOutcomeEnumValues;
  static AlumniContributionCustodyCompletionDtoCustodyOutcomeEnum valueOf(
    String name,
  ) => _$alumniContributionCustodyCompletionDtoCustodyOutcomeEnumValueOf(name);
}
