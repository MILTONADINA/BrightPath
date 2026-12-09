//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_in_kind_accept_response_dto.g.dart';

/// AlumniContributionInKindAcceptResponseDto
///
/// Properties:
/// * [id]
/// * [acceptanceId]
/// * [acceptanceVersion]
/// * [state]
/// * [custodyOutcome]
/// * [monetaryAmount]
@BuiltValue()
abstract class AlumniContributionInKindAcceptResponseDto
    implements
        Built<
          AlumniContributionInKindAcceptResponseDto,
          AlumniContributionInKindAcceptResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'acceptance_id')
  String get acceptanceId;

  @BuiltValueField(wireName: r'acceptance_version')
  num get acceptanceVersion;

  @BuiltValueField(wireName: r'state')
  AlumniContributionInKindAcceptResponseDtoStateEnum get state;
  // enum stateEnum {  ACCEPTED,  };

  @BuiltValueField(wireName: r'custody_outcome')
  String get custodyOutcome;

  @BuiltValueField(wireName: r'monetary_amount')
  AlumniContributionInKindAcceptResponseDtoMonetaryAmountEnum?
  get monetaryAmount;
  // enum monetaryAmountEnum {  ,  };

  AlumniContributionInKindAcceptResponseDto._();

  factory AlumniContributionInKindAcceptResponseDto([
    void updates(AlumniContributionInKindAcceptResponseDtoBuilder b),
  ]) = _$AlumniContributionInKindAcceptResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionInKindAcceptResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionInKindAcceptResponseDto> get serializer =>
      _$AlumniContributionInKindAcceptResponseDtoSerializer();
}

class _$AlumniContributionInKindAcceptResponseDtoSerializer
    implements PrimitiveSerializer<AlumniContributionInKindAcceptResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionInKindAcceptResponseDto,
    _$AlumniContributionInKindAcceptResponseDto,
  ];

  @override
  final String wireName = r'AlumniContributionInKindAcceptResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionInKindAcceptResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'acceptance_id';
    yield serializers.serialize(
      object.acceptanceId,
      specifiedType: const FullType(String),
    );
    yield r'acceptance_version';
    yield serializers.serialize(
      object.acceptanceVersion,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        AlumniContributionInKindAcceptResponseDtoStateEnum,
      ),
    );
    yield r'custody_outcome';
    yield serializers.serialize(
      object.custodyOutcome,
      specifiedType: const FullType(String),
    );
    yield r'monetary_amount';
    yield object.monetaryAmount == null
        ? null
        : serializers.serialize(
            object.monetaryAmount,
            specifiedType: const FullType.nullable(
              AlumniContributionInKindAcceptResponseDtoMonetaryAmountEnum,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionInKindAcceptResponseDto object, {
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
    required AlumniContributionInKindAcceptResponseDtoBuilder result,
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
        case r'acceptance_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.acceptanceId = valueDes;
          break;
        case r'acceptance_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.acceptanceVersion = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionInKindAcceptResponseDtoStateEnum,
                    ),
                  )
                  as AlumniContributionInKindAcceptResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'custody_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.custodyOutcome = valueDes;
          break;
        case r'monetary_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AlumniContributionInKindAcceptResponseDtoMonetaryAmountEnum,
                    ),
                  )
                  as AlumniContributionInKindAcceptResponseDtoMonetaryAmountEnum?;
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
  AlumniContributionInKindAcceptResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionInKindAcceptResponseDtoBuilder();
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

class AlumniContributionInKindAcceptResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const AlumniContributionInKindAcceptResponseDtoStateEnum ACCEPTED =
      _$alumniContributionInKindAcceptResponseDtoStateEnum_ACCEPTED;

  static Serializer<AlumniContributionInKindAcceptResponseDtoStateEnum>
  get serializer =>
      _$alumniContributionInKindAcceptResponseDtoStateEnumSerializer;

  const AlumniContributionInKindAcceptResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<AlumniContributionInKindAcceptResponseDtoStateEnum>
  get values => _$alumniContributionInKindAcceptResponseDtoStateEnumValues;
  static AlumniContributionInKindAcceptResponseDtoStateEnum valueOf(
    String name,
  ) => _$alumniContributionInKindAcceptResponseDtoStateEnumValueOf(name);
}

class AlumniContributionInKindAcceptResponseDtoMonetaryAmountEnum
    extends EnumClass {
  static Serializer<AlumniContributionInKindAcceptResponseDtoMonetaryAmountEnum>
  get serializer =>
      _$alumniContributionInKindAcceptResponseDtoMonetaryAmountEnumSerializer;

  const AlumniContributionInKindAcceptResponseDtoMonetaryAmountEnum._(
    String name,
  ) : super(name);

  static BuiltSet<AlumniContributionInKindAcceptResponseDtoMonetaryAmountEnum>
  get values =>
      _$alumniContributionInKindAcceptResponseDtoMonetaryAmountEnumValues;
  static AlumniContributionInKindAcceptResponseDtoMonetaryAmountEnum valueOf(
    String name,
  ) => _$alumniContributionInKindAcceptResponseDtoMonetaryAmountEnumValueOf(
    name,
  );
}
