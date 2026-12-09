//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_in_kind_complete_response_dto.g.dart';

/// AlumniContributionInKindCompleteResponseDto
///
/// Properties:
/// * [id]
/// * [completionId]
/// * [state]
/// * [acceptanceVersion]
/// * [custodyOutcome]
@BuiltValue()
abstract class AlumniContributionInKindCompleteResponseDto
    implements
        Built<
          AlumniContributionInKindCompleteResponseDto,
          AlumniContributionInKindCompleteResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'completion_id')
  String? get completionId;

  @BuiltValueField(wireName: r'state')
  AlumniContributionInKindCompleteResponseDtoStateEnum get state;
  // enum stateEnum {  CUSTODY_CONFIRMED,  };

  @BuiltValueField(wireName: r'acceptance_version')
  num get acceptanceVersion;

  @BuiltValueField(wireName: r'custody_outcome')
  AlumniContributionInKindCompleteResponseDtoCustodyOutcomeEnum
  get custodyOutcome;
  // enum custodyOutcomeEnum {  received,  partially_received,  };

  AlumniContributionInKindCompleteResponseDto._();

  factory AlumniContributionInKindCompleteResponseDto([
    void updates(AlumniContributionInKindCompleteResponseDtoBuilder b),
  ]) = _$AlumniContributionInKindCompleteResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionInKindCompleteResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionInKindCompleteResponseDto>
  get serializer => _$AlumniContributionInKindCompleteResponseDtoSerializer();
}

class _$AlumniContributionInKindCompleteResponseDtoSerializer
    implements
        PrimitiveSerializer<AlumniContributionInKindCompleteResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionInKindCompleteResponseDto,
    _$AlumniContributionInKindCompleteResponseDto,
  ];

  @override
  final String wireName = r'AlumniContributionInKindCompleteResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionInKindCompleteResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'completion_id';
    yield object.completionId == null
        ? null
        : serializers.serialize(
            object.completionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        AlumniContributionInKindCompleteResponseDtoStateEnum,
      ),
    );
    yield r'acceptance_version';
    yield serializers.serialize(
      object.acceptanceVersion,
      specifiedType: const FullType(num),
    );
    yield r'custody_outcome';
    yield serializers.serialize(
      object.custodyOutcome,
      specifiedType: const FullType(
        AlumniContributionInKindCompleteResponseDtoCustodyOutcomeEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionInKindCompleteResponseDto object, {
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
    required AlumniContributionInKindCompleteResponseDtoBuilder result,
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
        case r'completion_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.completionId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionInKindCompleteResponseDtoStateEnum,
                    ),
                  )
                  as AlumniContributionInKindCompleteResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'acceptance_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.acceptanceVersion = valueDes;
          break;
        case r'custody_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionInKindCompleteResponseDtoCustodyOutcomeEnum,
                    ),
                  )
                  as AlumniContributionInKindCompleteResponseDtoCustodyOutcomeEnum;
          result.custodyOutcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniContributionInKindCompleteResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionInKindCompleteResponseDtoBuilder();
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

class AlumniContributionInKindCompleteResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CUSTODY_CONFIRMED')
  static const AlumniContributionInKindCompleteResponseDtoStateEnum
  CUSTODY_CONFIRMED =
      _$alumniContributionInKindCompleteResponseDtoStateEnum_CUSTODY_CONFIRMED;

  static Serializer<AlumniContributionInKindCompleteResponseDtoStateEnum>
  get serializer =>
      _$alumniContributionInKindCompleteResponseDtoStateEnumSerializer;

  const AlumniContributionInKindCompleteResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<AlumniContributionInKindCompleteResponseDtoStateEnum>
  get values => _$alumniContributionInKindCompleteResponseDtoStateEnumValues;
  static AlumniContributionInKindCompleteResponseDtoStateEnum valueOf(
    String name,
  ) => _$alumniContributionInKindCompleteResponseDtoStateEnumValueOf(name);
}

class AlumniContributionInKindCompleteResponseDtoCustodyOutcomeEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'received')
  static const AlumniContributionInKindCompleteResponseDtoCustodyOutcomeEnum
  received =
      _$alumniContributionInKindCompleteResponseDtoCustodyOutcomeEnum_received;
  @BuiltValueEnumConst(wireName: r'partially_received')
  static const AlumniContributionInKindCompleteResponseDtoCustodyOutcomeEnum
  partiallyReceived =
      _$alumniContributionInKindCompleteResponseDtoCustodyOutcomeEnum_partiallyReceived;

  static Serializer<
    AlumniContributionInKindCompleteResponseDtoCustodyOutcomeEnum
  >
  get serializer =>
      _$alumniContributionInKindCompleteResponseDtoCustodyOutcomeEnumSerializer;

  const AlumniContributionInKindCompleteResponseDtoCustodyOutcomeEnum._(
    String name,
  ) : super(name);

  static BuiltSet<AlumniContributionInKindCompleteResponseDtoCustodyOutcomeEnum>
  get values =>
      _$alumniContributionInKindCompleteResponseDtoCustodyOutcomeEnumValues;
  static AlumniContributionInKindCompleteResponseDtoCustodyOutcomeEnum valueOf(
    String name,
  ) => _$alumniContributionInKindCompleteResponseDtoCustodyOutcomeEnumValueOf(
    name,
  );
}
