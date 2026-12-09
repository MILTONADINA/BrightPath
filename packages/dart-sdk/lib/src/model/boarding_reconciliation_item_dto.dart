//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/boarding_reconciliation_latest_resolution_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/boarding_reconciliation_observation_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_reconciliation_item_dto.g.dart';

/// BoardingReconciliationItemDto
///
/// Properties:
/// * [id] - Use with POST .../{id}/resolve
/// * [kind]
/// * [detailKind] - Typed sub-kind (e.g. RETURN_WITHOUT_DEPARTURE, DEPARTURE_AFTER_RETURN)
/// * [status]
/// * [version] - Current version; send it as base_version when resolving
/// * [learnerId]
/// * [dormitoryId]
/// * [leaveId]
/// * [openedAt]
/// * [expectedReturnAt] - Expected return time for an overdue return: an expectation, never an observed arrival
/// * [observations]
/// * [resolutionOptions]
/// * [latestResolution]
@BuiltValue()
abstract class BoardingReconciliationItemDto
    implements
        Built<
          BoardingReconciliationItemDto,
          BoardingReconciliationItemDtoBuilder
        > {
  /// Use with POST .../{id}/resolve
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  BoardingReconciliationItemDtoKindEnum get kind;
  // enum kindEnum {  UNCERTAIN_OCCUPANCY,  TRANSITION_OUT_OF_ORDER,  RETURN_DISCREPANCY,  RETURN_OVERDUE,  };

  /// Typed sub-kind (e.g. RETURN_WITHOUT_DEPARTURE, DEPARTURE_AFTER_RETURN)
  @BuiltValueField(wireName: r'detail_kind')
  String? get detailKind;

  @BuiltValueField(wireName: r'status')
  BoardingReconciliationItemDtoStatusEnum get status;
  // enum statusEnum {  OPEN,  ESCALATED,  };

  /// Current version; send it as base_version when resolving
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'dormitory_id')
  String get dormitoryId;

  @BuiltValueField(wireName: r'leave_id')
  String? get leaveId;

  @BuiltValueField(wireName: r'opened_at')
  DateTime get openedAt;

  /// Expected return time for an overdue return: an expectation, never an observed arrival
  @BuiltValueField(wireName: r'expected_return_at')
  DateTime? get expectedReturnAt;

  @BuiltValueField(wireName: r'observations')
  BuiltList<BoardingReconciliationObservationDto> get observations;

  @BuiltValueField(wireName: r'resolution_options')
  BuiltList<BoardingReconciliationItemDtoResolutionOptionsEnum>
  get resolutionOptions;
  // enum resolutionOptionsEnum {  CONFIRMED_PRESENT,  CONFIRMED_ELSEWHERE_BY_PROCEDURE,  ESCALATED_TO_PHYSICAL_PROCEDURE,  };

  @BuiltValueField(wireName: r'latest_resolution')
  BoardingReconciliationLatestResolutionDto? get latestResolution;

  BoardingReconciliationItemDto._();

  factory BoardingReconciliationItemDto([
    void updates(BoardingReconciliationItemDtoBuilder b),
  ]) = _$BoardingReconciliationItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingReconciliationItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingReconciliationItemDto> get serializer =>
      _$BoardingReconciliationItemDtoSerializer();
}

class _$BoardingReconciliationItemDtoSerializer
    implements PrimitiveSerializer<BoardingReconciliationItemDto> {
  @override
  final Iterable<Type> types = const [
    BoardingReconciliationItemDto,
    _$BoardingReconciliationItemDto,
  ];

  @override
  final String wireName = r'BoardingReconciliationItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingReconciliationItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(BoardingReconciliationItemDtoKindEnum),
    );
    yield r'detail_kind';
    yield object.detailKind == null
        ? null
        : serializers.serialize(
            object.detailKind,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(BoardingReconciliationItemDtoStatusEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'dormitory_id';
    yield serializers.serialize(
      object.dormitoryId,
      specifiedType: const FullType(String),
    );
    yield r'leave_id';
    yield object.leaveId == null
        ? null
        : serializers.serialize(
            object.leaveId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'opened_at';
    yield serializers.serialize(
      object.openedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'expected_return_at';
    yield object.expectedReturnAt == null
        ? null
        : serializers.serialize(
            object.expectedReturnAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'observations';
    yield serializers.serialize(
      object.observations,
      specifiedType: const FullType(BuiltList, [
        FullType(BoardingReconciliationObservationDto),
      ]),
    );
    yield r'resolution_options';
    yield serializers.serialize(
      object.resolutionOptions,
      specifiedType: const FullType(BuiltList, [
        FullType(BoardingReconciliationItemDtoResolutionOptionsEnum),
      ]),
    );
    yield r'latest_resolution';
    yield object.latestResolution == null
        ? null
        : serializers.serialize(
            object.latestResolution,
            specifiedType: const FullType.nullable(
              BoardingReconciliationLatestResolutionDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingReconciliationItemDto object, {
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
    required BoardingReconciliationItemDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BoardingReconciliationItemDtoKindEnum,
                    ),
                  )
                  as BoardingReconciliationItemDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'detail_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.detailKind = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BoardingReconciliationItemDtoStatusEnum,
                    ),
                  )
                  as BoardingReconciliationItemDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'dormitory_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dormitoryId = valueDes;
          break;
        case r'leave_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.leaveId = valueDes;
          break;
        case r'opened_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.openedAt = valueDes;
          break;
        case r'expected_return_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.expectedReturnAt = valueDes;
          break;
        case r'observations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BoardingReconciliationObservationDto),
                    ]),
                  )
                  as BuiltList<BoardingReconciliationObservationDto>;
          result.observations.replace(valueDes);
          break;
        case r'resolution_options':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        BoardingReconciliationItemDtoResolutionOptionsEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    BoardingReconciliationItemDtoResolutionOptionsEnum
                  >;
          result.resolutionOptions.replace(valueDes);
          break;
        case r'latest_resolution':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      BoardingReconciliationLatestResolutionDto,
                    ),
                  )
                  as BoardingReconciliationLatestResolutionDto?;
          if (valueDes == null) continue;
          result.latestResolution.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingReconciliationItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingReconciliationItemDtoBuilder();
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

class BoardingReconciliationItemDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UNCERTAIN_OCCUPANCY')
  static const BoardingReconciliationItemDtoKindEnum UNCERTAIN_OCCUPANCY =
      _$boardingReconciliationItemDtoKindEnum_UNCERTAIN_OCCUPANCY;
  @BuiltValueEnumConst(wireName: r'TRANSITION_OUT_OF_ORDER')
  static const BoardingReconciliationItemDtoKindEnum TRANSITION_OUT_OF_ORDER =
      _$boardingReconciliationItemDtoKindEnum_TRANSITION_OUT_OF_ORDER;
  @BuiltValueEnumConst(wireName: r'RETURN_DISCREPANCY')
  static const BoardingReconciliationItemDtoKindEnum RETURN_DISCREPANCY =
      _$boardingReconciliationItemDtoKindEnum_RETURN_DISCREPANCY;
  @BuiltValueEnumConst(wireName: r'RETURN_OVERDUE')
  static const BoardingReconciliationItemDtoKindEnum RETURN_OVERDUE =
      _$boardingReconciliationItemDtoKindEnum_RETURN_OVERDUE;

  static Serializer<BoardingReconciliationItemDtoKindEnum> get serializer =>
      _$boardingReconciliationItemDtoKindEnumSerializer;

  const BoardingReconciliationItemDtoKindEnum._(String name) : super(name);

  static BuiltSet<BoardingReconciliationItemDtoKindEnum> get values =>
      _$boardingReconciliationItemDtoKindEnumValues;
  static BoardingReconciliationItemDtoKindEnum valueOf(String name) =>
      _$boardingReconciliationItemDtoKindEnumValueOf(name);
}

class BoardingReconciliationItemDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OPEN')
  static const BoardingReconciliationItemDtoStatusEnum OPEN =
      _$boardingReconciliationItemDtoStatusEnum_OPEN;
  @BuiltValueEnumConst(wireName: r'ESCALATED')
  static const BoardingReconciliationItemDtoStatusEnum ESCALATED =
      _$boardingReconciliationItemDtoStatusEnum_ESCALATED;

  static Serializer<BoardingReconciliationItemDtoStatusEnum> get serializer =>
      _$boardingReconciliationItemDtoStatusEnumSerializer;

  const BoardingReconciliationItemDtoStatusEnum._(String name) : super(name);

  static BuiltSet<BoardingReconciliationItemDtoStatusEnum> get values =>
      _$boardingReconciliationItemDtoStatusEnumValues;
  static BoardingReconciliationItemDtoStatusEnum valueOf(String name) =>
      _$boardingReconciliationItemDtoStatusEnumValueOf(name);
}

class BoardingReconciliationItemDtoResolutionOptionsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONFIRMED_PRESENT')
  static const BoardingReconciliationItemDtoResolutionOptionsEnum
  CONFIRMED_PRESENT =
      _$boardingReconciliationItemDtoResolutionOptionsEnum_CONFIRMED_PRESENT;
  @BuiltValueEnumConst(wireName: r'CONFIRMED_ELSEWHERE_BY_PROCEDURE')
  static const BoardingReconciliationItemDtoResolutionOptionsEnum
  CONFIRMED_ELSEWHERE_BY_PROCEDURE =
      _$boardingReconciliationItemDtoResolutionOptionsEnum_CONFIRMED_ELSEWHERE_BY_PROCEDURE;
  @BuiltValueEnumConst(wireName: r'ESCALATED_TO_PHYSICAL_PROCEDURE')
  static const BoardingReconciliationItemDtoResolutionOptionsEnum
  ESCALATED_TO_PHYSICAL_PROCEDURE =
      _$boardingReconciliationItemDtoResolutionOptionsEnum_ESCALATED_TO_PHYSICAL_PROCEDURE;

  static Serializer<BoardingReconciliationItemDtoResolutionOptionsEnum>
  get serializer =>
      _$boardingReconciliationItemDtoResolutionOptionsEnumSerializer;

  const BoardingReconciliationItemDtoResolutionOptionsEnum._(String name)
    : super(name);

  static BuiltSet<BoardingReconciliationItemDtoResolutionOptionsEnum>
  get values => _$boardingReconciliationItemDtoResolutionOptionsEnumValues;
  static BoardingReconciliationItemDtoResolutionOptionsEnum valueOf(
    String name,
  ) => _$boardingReconciliationItemDtoResolutionOptionsEnumValueOf(name);
}
