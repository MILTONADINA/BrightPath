//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_registration_course_outcome_dto.dart';
import 'package:brightpath_api/src/model/tertiary_registration_fee_outcome_dto.dart';
import 'package:brightpath_api/src/model/tertiary_registration_reservation_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_registration_commit_response_dto.g.dart';

/// TertiaryRegistrationCommitResponseDto
///
/// Properties:
/// * [status]
/// * [aggregateStatus]
/// * [aggregateId]
/// * [organizationId]
/// * [baseVersion]
/// * [allOrNone]
/// * [complete] - True only when every requested course was committed
/// * [reservations]
/// * [courseOutcomes]
/// * [fee]
@BuiltValue()
abstract class TertiaryRegistrationCommitResponseDto
    implements
        Built<
          TertiaryRegistrationCommitResponseDto,
          TertiaryRegistrationCommitResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'status')
  TertiaryRegistrationCommitResponseDtoStatusEnum get status;
  // enum statusEnum {  committed,  partial,  replayed,  };

  @BuiltValueField(wireName: r'aggregate_status')
  TertiaryRegistrationCommitResponseDtoAggregateStatusEnum get aggregateStatus;
  // enum aggregateStatusEnum {  committed,  partial,  };

  @BuiltValueField(wireName: r'aggregate_id')
  String get aggregateId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'all_or_none')
  bool get allOrNone;

  /// True only when every requested course was committed
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  @BuiltValueField(wireName: r'reservations')
  BuiltList<TertiaryRegistrationReservationDto> get reservations;

  @BuiltValueField(wireName: r'course_outcomes')
  BuiltList<TertiaryRegistrationCourseOutcomeDto> get courseOutcomes;

  @BuiltValueField(wireName: r'fee')
  TertiaryRegistrationFeeOutcomeDto get fee;

  TertiaryRegistrationCommitResponseDto._();

  factory TertiaryRegistrationCommitResponseDto([
    void updates(TertiaryRegistrationCommitResponseDtoBuilder b),
  ]) = _$TertiaryRegistrationCommitResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRegistrationCommitResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRegistrationCommitResponseDto> get serializer =>
      _$TertiaryRegistrationCommitResponseDtoSerializer();
}

class _$TertiaryRegistrationCommitResponseDtoSerializer
    implements PrimitiveSerializer<TertiaryRegistrationCommitResponseDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRegistrationCommitResponseDto,
    _$TertiaryRegistrationCommitResponseDto,
  ];

  @override
  final String wireName = r'TertiaryRegistrationCommitResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRegistrationCommitResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        TertiaryRegistrationCommitResponseDtoStatusEnum,
      ),
    );
    yield r'aggregate_status';
    yield serializers.serialize(
      object.aggregateStatus,
      specifiedType: const FullType(
        TertiaryRegistrationCommitResponseDtoAggregateStatusEnum,
      ),
    );
    yield r'aggregate_id';
    yield serializers.serialize(
      object.aggregateId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'all_or_none';
    yield serializers.serialize(
      object.allOrNone,
      specifiedType: const FullType(bool),
    );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
    yield r'reservations';
    yield serializers.serialize(
      object.reservations,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryRegistrationReservationDto),
      ]),
    );
    yield r'course_outcomes';
    yield serializers.serialize(
      object.courseOutcomes,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryRegistrationCourseOutcomeDto),
      ]),
    );
    yield r'fee';
    yield serializers.serialize(
      object.fee,
      specifiedType: const FullType(TertiaryRegistrationFeeOutcomeDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRegistrationCommitResponseDto object, {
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
    required TertiaryRegistrationCommitResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRegistrationCommitResponseDtoStatusEnum,
                    ),
                  )
                  as TertiaryRegistrationCommitResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'aggregate_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRegistrationCommitResponseDtoAggregateStatusEnum,
                    ),
                  )
                  as TertiaryRegistrationCommitResponseDtoAggregateStatusEnum;
          result.aggregateStatus = valueDes;
          break;
        case r'aggregate_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.aggregateId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'all_or_none':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.allOrNone = valueDes;
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        case r'reservations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryRegistrationReservationDto),
                    ]),
                  )
                  as BuiltList<TertiaryRegistrationReservationDto>;
          result.reservations.replace(valueDes);
          break;
        case r'course_outcomes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryRegistrationCourseOutcomeDto),
                    ]),
                  )
                  as BuiltList<TertiaryRegistrationCourseOutcomeDto>;
          result.courseOutcomes.replace(valueDes);
          break;
        case r'fee':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRegistrationFeeOutcomeDto,
                    ),
                  )
                  as TertiaryRegistrationFeeOutcomeDto;
          result.fee.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRegistrationCommitResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRegistrationCommitResponseDtoBuilder();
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

class TertiaryRegistrationCommitResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'committed')
  static const TertiaryRegistrationCommitResponseDtoStatusEnum committed =
      _$tertiaryRegistrationCommitResponseDtoStatusEnum_committed;
  @BuiltValueEnumConst(wireName: r'partial')
  static const TertiaryRegistrationCommitResponseDtoStatusEnum partial =
      _$tertiaryRegistrationCommitResponseDtoStatusEnum_partial;
  @BuiltValueEnumConst(wireName: r'replayed')
  static const TertiaryRegistrationCommitResponseDtoStatusEnum replayed =
      _$tertiaryRegistrationCommitResponseDtoStatusEnum_replayed;

  static Serializer<TertiaryRegistrationCommitResponseDtoStatusEnum>
  get serializer => _$tertiaryRegistrationCommitResponseDtoStatusEnumSerializer;

  const TertiaryRegistrationCommitResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryRegistrationCommitResponseDtoStatusEnum> get values =>
      _$tertiaryRegistrationCommitResponseDtoStatusEnumValues;
  static TertiaryRegistrationCommitResponseDtoStatusEnum valueOf(String name) =>
      _$tertiaryRegistrationCommitResponseDtoStatusEnumValueOf(name);
}

class TertiaryRegistrationCommitResponseDtoAggregateStatusEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'committed')
  static const TertiaryRegistrationCommitResponseDtoAggregateStatusEnum
  committed =
      _$tertiaryRegistrationCommitResponseDtoAggregateStatusEnum_committed;
  @BuiltValueEnumConst(wireName: r'partial')
  static const TertiaryRegistrationCommitResponseDtoAggregateStatusEnum
  partial = _$tertiaryRegistrationCommitResponseDtoAggregateStatusEnum_partial;

  static Serializer<TertiaryRegistrationCommitResponseDtoAggregateStatusEnum>
  get serializer =>
      _$tertiaryRegistrationCommitResponseDtoAggregateStatusEnumSerializer;

  const TertiaryRegistrationCommitResponseDtoAggregateStatusEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryRegistrationCommitResponseDtoAggregateStatusEnum>
  get values =>
      _$tertiaryRegistrationCommitResponseDtoAggregateStatusEnumValues;
  static TertiaryRegistrationCommitResponseDtoAggregateStatusEnum valueOf(
    String name,
  ) => _$tertiaryRegistrationCommitResponseDtoAggregateStatusEnumValueOf(name);
}
